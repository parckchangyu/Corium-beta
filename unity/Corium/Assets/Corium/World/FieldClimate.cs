using UnityEngine;

namespace Corium.V2
{
    public sealed partial class Battlefield
    {
        Light sun;
        Material weather;
        static readonly int FieldClock = Shader.PropertyToID("_FieldClock");
        static readonly int TerrainTint = Shader.PropertyToID("_TerrainTint");

        // Each district starts in clear light. Later operations have a different
        // sky, length of cast shadows and prevailing wind. The key stays close to
        // the painted plates' northwest light so the two never cast against it.
        readonly struct Climate
        {
            public readonly Color key, sky, bounce;
            public readonly float elevation, azimuth, strength;
            public readonly Vector4 breeze;

            public Climate(int light, int skyLight, int reflected, int altitude,
                           int bearing, float intensity, int wind, float speed)
            {
                key = Ink(light);
                sky = Ink(skyLight);
                bounce = Ink(reflected);
                elevation = altitude;
                azimuth = bearing;
                strength = intensity;
                var axis = Wheel(wind * Mathf.Deg2Rad,1);
                breeze = new Vector4(axis.x,axis.z,speed,0);
            }
        }

        static readonly Climate[] Skies = {
            // Clearing sea mist, trade winds, noon, cold front, sundown.
            new Climate(0xffedd2,0xa5cbe1,0x675647,49,46,1.09f,  65, .76f),
            new Climate(0xfff4df,0x97c8e2,0x635646,55,48,1.11f,  31,1.26f),
            new Climate(0xfff8e5,0x9cbfdc,0x605848,62,53,1.13f, 110, .87f),
            new Climate(0xe0f6ff,0x94aecb,0x56605c,51,55,1.06f, 235,1.46f),
            new Climate(0xffd1a9,0xa1b5de,0x735548,40,60,1.14f,  80, .68f),
            // Terraced quarry. Warm strata beneath a steel-blue sky.
            new Climate(0xffe6c9,0xa5bddc,0x865443,52,49,1.12f,  60, .78f),
            new Climate(0xffdeb0,0xadb7d2,0x885045,59,46,1.13f,  94,1.18f),
            new Climate(0xffefca,0xa8c4df,0x905846,65,42,1.10f, 170, .89f),
            new Climate(0xffcf9f,0xa49eca,0x974d38,45,37,1.14f, 207,1.32f),
            new Climate(0xffc598,0x9697c2,0x824537,39,40,1.12f,  31,1.05f),
            // Canopy shade, sun breaks, dusk and blue hour.
            new Climate(0xfff8d8,0x8abed2,0x395f59,58,44,1.08f, 120, .66f),
            new Climate(0xe7fbe4,0x81b4d6,0x366652,60,39,1.05f,  72, .91f),
            new Climate(0xffe6a9,0x92c3da,0x4d7358,54,55,1.13f, 185,1.16f),
            new Climate(0xddeaff,0x91a8df,0x534b68,47,61,1.04f, 216, .74f),
            new Climate(0xbfdcff,0x859cd5,0x4d496b,42,52,1.09f, 277, .50f),
            // White-hot vents under a cool overhead light.
            new Climate(0xe3ecff,0x9da9d7,0xa7462a,57,44,1.07f,  57, .81f),
            new Climate(0xdee5ff,0x9999ce,0xad512f,51,54,1.09f, 146,1.09f),
            new Climate(0xffdfd0,0xa1a1c6,0xb2572c,59,48,1.09f, 215,1.28f),
            new Climate(0xd4ddff,0x9191c5,0xb24d30,50,46,1.14f, 291,1.04f),
            new Climate(0xffd6c1,0x9296c1,0xbc4624,42,39,1.15f, 335,1.40f)
        };

        void SetClimate()
        {
            var climate = Skies[stage-1];
            sun.transform.rotation = Quaternion.Euler(climate.elevation,climate.azimuth,0);
            sun.color = climate.key;
            sun.intensity = climate.strength;
            sun.shadowStrength = region == 2 ? .45f : .54f;
            RenderSettings.ambientSkyColor = climate.sky;
            RenderSettings.ambientEquatorColor = Color.Lerp(climate.sky,climate.bounce,.44f);
            RenderSettings.ambientGroundColor = climate.bounce;

            var key = -sun.transform.forward;
            detail.SetVector("_LightAxis",new Vector4(key.x,key.y,key.z,0));
            detail.SetVector("_Daylight",climate.key);
            detail.SetVector("_Skylight",climate.sky);
            detail.SetVector("_Bounce",climate.bounce);
            var wind = climate.breeze;
            wind.w = stage*1.73f;
            detail.SetVector("_Wind",wind);
            weather.SetVector("_Wind",wind);
            weather.SetFloat("_Region",region);
            if (region==0)
            {
                sea.SetVector("_Wind",wind);
                sea.SetVector("_Daylight",climate.key);
            }
            if (ground.HasProperty(TerrainTint))
            {
                var tint = Color.Lerp(Color.white,climate.key,.21f)*1.037f;
                ground.SetVector(TerrainTint,new Vector4(tint.r,tint.g,tint.b,0));
            }
            BuildWeather();
        }

        void UpdateClimate(float seconds)
        {
            // Game time stops in pause, portrait mode and the result overlay.
            ground.SetFloat(FieldClock,seconds);
            detail.SetFloat(FieldClock,seconds);
            weather.SetFloat(FieldClock,seconds);
            if (region==0) sea.SetFloat(FieldClock,seconds);
        }

        // One mesh per operation. Position is the emitter, normal holds the
        // local vertex offset, UV holds the animation phase and hinge weight.
        // No per-frame allocations, particle objects or additional lights.
        void BuildWeather()
        {
            var mesh = new Geometry();
            var shape = new Sculpt(7919+stage*13);
            void Triangle(Vector3 origin, float phase, Color color,
                          Vector3 a, Vector3 b, Vector3 c, float hinge=0)
            {
                int k=mesh.positions.Count;
                mesh.Add(origin,a,color,new Vector2(phase,0));
                mesh.Add(origin,b,color,new Vector2(phase,0));
                mesh.Add(origin,c,color,new Vector2(phase,hinge));
                mesh.Index(k,k+1,k+2);
            }
            if (region==0)
            {
                // Two loose skeins of terns circling the outer tidal shelf.
                for(int i=0; i<7; ++i)
                {
                    float phase=stage*.83f+(i>3?3.25f:0)+i*.094f;
                    var origin = new Vector3(shape.Range(9.5f,10.8f),shape.Range(.55f,1.28f),0);
                    for(int side=-1;side<=1;side+=2)
                    {
                        var chest = new Vector3(0,0,.084f);
                        var tail = new Vector3(0,.012f,-.12f);
                        var neck = new Vector3(side*.031f,.031f,.031f);
                        var elbow = new Vector3(side*.15f,.052f,.025f);
                        var wrist = new Vector3(side*.135f,.05f,-.042f);
                        var tip = new Vector3(side*.27f,.014f,-.08f);
                        Triangle(origin,phase,Ink(0x99b6c7),chest,tail,neck);
                        Triangle(origin,phase,Ink(0xe5e4cd),neck,tail,wrist);
                        Triangle(origin,phase,Ink(0xe5e4cd),neck,wrist,elbow);
                        Triangle(origin,phase,Ink(0x7695a4),elbow,wrist,tip,1);
                    }
                }
            }
            else
            {
                for (int i=0; i<72; ++i)
                {
                    var edge=Wheel((i%4)*Mathf.PI*.5f,1);
                    var along=Vector3.Cross(Vector3.up,edge);
                    float phase=shape.Range(0,1);
                    float side=(i/4)%2==0?-1:1;
                    var p=edge*shape.Range(6.82f,9.68f)+along*(side*shape.Range(2.68f,5.8f));
                    float radius=shape.Range(.028f,.065f);
                    if(region==1)
                    {
                        // Broken, faceted ribbons of ochre grit below the ledges.
                        p.y=shape.Range(.08f,.6f);
                        var sand=Ink(i%3==0?0xedaa63:0xffd69a);
                        sand.a=i%3==0?.26f:.15f;
                        var horizontal=Vector3.right*shape.Range(.25f,.94f);
                        var vertical=Vector3.up*radius;
                        Triangle(p,phase,sand,-horizontal,vertical,horizontal);
                        Triangle(p,phase,sand,-horizontal,-vertical,horizontal);
                    }
                    else if(region==2)
                    {
                        // Folded leaves catch light on just one side as they tumble.
                        p.y=shape.Range(.2f,.55f);
                        var leaf=Ink(i%5==0?0xd1acf3:i%2==0?0x7bcfab:0xbcdf79);
                        var tip=Vector3.forward*radius*1.7f;
                        var fold=Vector3.right*radius*.77f;
                        Triangle(p,phase,leaf,-tip,tip,fold+Vector3.up*.015f);
                        Triangle(p,phase,Value(leaf,.62f),-tip,tip,-fold);
                    }
                    else
                    {
                        // Hot cinders rising in little clusters from the basalt vents.
                        p=edge*(6.71f+(i%3)*.88f)+along*(side*(3.18f+(i%5)*.35f));
                        p.y=.29f;
                        var tip=Vector3.up*radius*1.86f;
                        var baseWidth=Vector3.right*radius*.49f;
                        Triangle(p,phase,Ink(0xff9d4c),-baseWidth,baseWidth,tip);
                        Triangle(p,phase,Ink(0xff5424),-baseWidth,baseWidth,-tip*.65f);
                    }
                }
            }
            var effect=mesh.Mesh("Wind and wildlife");
            // Include the full orbit and displacement of all vertex animations.
            effect.bounds=new Bounds(Vector3.zero,new Vector3(26,9,26));
            Draw("District air",effect,weather,land);
        }
    }
}
