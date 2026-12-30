using System.Collections.Generic;
using UnityEngine;

namespace Corium.V2
{
    public sealed partial class Battlefield
    {
        struct Landmark
        {
            public Transform root;
            public Vector2 cell;
            public bool mine;
        }
        readonly List<Landmark> features = new List<Landmark>();
        static readonly int[] Stone = {0x846f55,0xa04d35,0x754636,0x423953};
        static readonly int[] Leaves = {0xb5ab55,0xe39449,0x559d61,0xff7838};
        static readonly int[] Ember = {0x66eeff,0x63edff,0xfb72cd,0xff8529};
        static Color Ink(int hex) => new Color32((byte)(hex>>16),(byte)(hex>>8),(byte)hex,255);
        static Color Value(Color color,float k) => new Color(color.r*k,color.g*k,color.b*k,1);
        static Vector3 Wheel(float a,float d) => new Vector3(Mathf.Sin(a)*d,0,Mathf.Cos(a)*d);

        // This PRNG is local to one sculpt. Cosmetic variation never consumes a
        // simulation seed, nor does the addition of new rocks alter older ones.
        sealed class Sculpt
        {
            public readonly Geometry mesh=new Geometry();
            readonly System.Random dice;
            public Sculpt(int seed){dice=new System.Random(seed);}
            public float Range(float lo,float hi) => Mathf.Lerp(lo,hi,(float)dice.NextDouble());

            public void Column(Vector3 origin,float radius,float height,int tone,int sides,bool jewel=false)
            {
                var shade=Ink(tone);
                var foot=new Vector3[sides];
                var belt=new Vector3[sides];
                var cap=new Vector3[sides];
                float start=Range(0,6.28f);
                var tilt=Wheel(start,Range(.08f,.36f)*radius);
                for(int i=0;i<sides;++i)
                {
                    var r=Wheel(start+6.2831853f*i/sides,Range(.83f,1.09f)*radius);
                    foot[i]=origin+r*.86f-Vector3.up*Mathf.Min(.17f,height*.28f);
                    belt[i]=origin+r+tilt*.3f+Vector3.up*height*(jewel?.24f:Range(.16f,.53f));
                    cap[i]=origin+r*(jewel?.84f:Range(.49f,.91f))+tilt
                        +Vector3.up*height*(jewel?.73f:Range(.61f,.94f));
                }
                var peak=origin+tilt+Vector3.up*height;
                for(int i=0;i<sides;i++)
                {
                    int j=(i+1)%sides;
                    var side=Value(shade,Range(.76f,1.1f));
                    var top=Value(shade,Range(.9f,1.23f));
                    Plain(foot[i],foot[j],belt[j],belt[i],Value(side,.64f),jewel?.13f:0);
                    Plain(belt[i],belt[j],cap[j],cap[i],side,jewel?Range(.17f,.54f):0);
                    mesh.Face(cap[i],cap[j],peak,jewel?Color.Lerp(top,Color.white,Range(.17f,.53f)):top,jewel?.62f:0);
                    if(!jewel)continue;
                    // Narrow glints follow one side of each cut prism.
                    var lip=Color.Lerp(shade,Color.white,.55f);
                    mesh.Face(belt[i],Vector3.Lerp(cap[i],cap[j],.093f),cap[i],lip,.93f);
                }
            }

            void Plain(Vector3 a,Vector3 b,Vector3 c,Vector3 d,Color color,float light)
            {
                mesh.Face(a,b,c,color,light);
                mesh.Face(a,c,d,Value(color,Range(.87f,1.06f)),light);
            }

            public void Tuft(Vector3 p,float height,int tone,int count,bool petals=false)
            {
                for(int i=0;i<count;i++)
                {
                    float a=i*2.4f+Range(-.18f,.18f);
                    var across=Wheel(a+1.571f,height*(petals?.205f:.112f));
                    var dir=Wheel(a,height*Range(.45f,1.0f));
                    var root=p+dir*.13f-Vector3.up*.018f;
                    var crown=p+dir*.52f+Vector3.up*height*Range(.3f,.59f);
                    var tip=p+dir+Vector3.up*height*Range(.37f,1.12f);
                    var c=Value(Ink(tone),Range(.68f,1.2f));
                    mesh.Face(root,crown+across,crown-across,Value(c,.67f),petals?.27f:0);
                    mesh.Face(crown-across,crown+across,tip,c,petals?.55f:0,height);
                }
            }

            // Broad, layered silhouettes bring the edge of the painted plate
            // into relief. All rings stay outside the playable square.
            public void Terrace(Vector3 p,float width,float h,bool volcanic)
            {
                int count=volcanic?6:8;
                float azimuth=Range(0,6.28f);
                Vector3 axis=Wheel(azimuth,width*.13f);
                var body=Ink(volcanic?0x342d44:0x783d32);
                var cap=Ink(volcanic?0x574a63:0xb06041);
                var seam=Ink(volcanic?0xe95626:0xce8051);
                float cut=Range(.29f,.62f);
                var top=p+axis+Vector3.up*h;
                for(int i=0;i<count;++i)
                {
                    var a=Wheel(azimuth+i*6.2831853f/count,width);
                    var b=Wheel(azimuth+(i+1)*6.2831853f/count,width);
                    var x=p+a*.95f-Vector3.up*.38f;
                    var y=p+b*.95f-Vector3.up*.38f;
                    var u=top+a*(volcanic?.94f:.77f);
                    var v=top+b*(volcanic?.94f:.77f);
                    var ridgeA=Vector3.Lerp(x,u,cut);
                    var ridgeB=Vector3.Lerp(y,v,cut);
                    var lip=Vector3.up*(volcanic?.047f:.087f);
                    float shade=Range(.82f,1.11f);
                    Plain(x,y,ridgeB,ridgeA,Value(body,shade*.66f),0);
                    Plain(ridgeA,ridgeB,ridgeB+lip,ridgeA+lip,Value(seam,shade),volcanic?.38f:0);
                    Plain(ridgeA+lip,ridgeB+lip,v,u,Value(body,shade),0);
                    mesh.Face(u,v,top+Vector3.up*.057f,Value(cap,shade));
                }
            }

            public void Canopy(Vector3 p,float size)
            {
                Column(p,.21f*size,1.21f*size,0x392c40,7);
                for(int branch=0;branch<5;branch++)
                {
                    var at=p+Wheel(branch*2.4f,(branch==0?0:.48f)*size)
                        +Vector3.up*(branch==0?1.15f:Range(.55f,.91f))*size;
                    float radius=Range(.44f,.64f)*size;
                    int tone=branch==0?0x286960:branch%2==0?0x214e55:0x28455c;
                    Column(at,radius,radius*.83f,tone,7);
                    Tuft(at+Vector3.up*radius*.61f,radius*.53f,branch==0?0x45866f:0x34726a,6);
                }
            }

            public void Ore(bool rich)
            {
                var h=rich?.78f:.48f;
                Column(Vector3.zero,rich?.399f:.294f,.18f,0x433152,7);
                for(int i=0;i<10;i++)
                {
                    var at=Wheel(2.4f*i,Range(.25f,.364f)*(rich?1:.8f));
                    Column(at,Range(.046f,.113f),Range(.08f,.185f),i%3==0?0x825ab9:0x463954,5);
                }
                Column(Vector3.zero,h*.168f,h,0xad60fa,6,true);
                for(int i=0;i<(rich?7:4);i++)
                {
                    var p=Wheel(i*2.4f,h*Range(.22f,.37f));
                    Column(p,h*Range(.093f,.143f),h*Range(.45f,.85f),i%2==0?0x9650fe:0xce81ff,5,true);
                }
            }

            public void Cover(int id)
            {
                int tint=Stone[id];
                if(id==2)
                {
                    // Weathered stump with split roots and emerging moss.
                    Column(Vector3.zero,.263f,.52f,tint,8);
                    for(int i=0;i<6;i++)
                        Column(Wheel(i*1.047f,.22f),.104f,Range(.15f,.34f),tint,5);
                    Tuft(new Vector3(0,.435f,0),.17f,0x88b958,9);
                }
                else
                {
                    bool basalt=id==3;
                    Column(Vector3.zero,basalt?.219f:.343f,Range(.43f,.60f),tint,basalt?6:8);
                    for(int i=0;i<4;i++)
                        Column(Wheel(i*1.6f,.213f),Range(.109f,.184f),Range(.18f,basalt?.5f:.36f),tint,6);
                    if(basalt)Column(new Vector3(.155f,.04f,.23f),.058f,.16f,Ember[3],5,true);
                    else Tuft(new Vector3(.12f,0,.265f),.11f,Leaves[id],7);
                }
                for(int i=0;i<5;i++)Column(Wheel(i*1.256f,.346f),Range(.03f,.084f),Range(.05f,.109f),tint,4);
            }
        }

        void Populate()
        {
            features.Clear();
            for(int i=0;i<marks.Length;i++)
            {
                bool ore=marks[i].g>0;
                if(!ore && marks[i].b==0)continue;
                int x=i%Size,y=i/Size;
                var sculpt=new Sculpt(stage*1031+i);
                if(ore)sculpt.Ore(marks[i].g==255);else sculpt.Cover(region);
                string kind=ore?"Corium deposit":"Cover";
                var item=Draw(kind+" ["+x+","+y+"]",sculpt.mesh.Mesh(kind),detail,props,true);
                item.position=Point(x,y);
                features.Add(new Landmark { root=item,cell=new Vector2(x,y),mine=ore });
            }
            var scenery=new Sculpt(3103*stage);
            // The middle four columns of every side stay open for the fleet.
            for(int s=0;!frontierEnabled && s<4;s++)
            {
                float a=s*1.5707963f;
                var outward=Wheel(a,1);var lateral=Wheel(a+1.5707963f,1);
                for(int sign=-1;sign<=1;sign+=2)
                {
                    var site=outward*5.89f+lateral*(sign*3.94f);
                    if(region!=0)
                    {
                        // Fixed depth layers give parallax when the camera orbits.
                        // Keep the near layer low enough to clear the corner cells.
                        for(int k=0;k<3;++k)
                        {
                            var p=site+outward*(1.58f+k*.99f)+lateral*scenery.Range(-.68f,.68f);
                            if(region==2)scenery.Canopy(p,scenery.Range(.66f,.79f)+.18f*k);
                            else
                            {
                                p.y=region==1?-.25f-.23f*k:0;
                                scenery.Terrace(p,scenery.Range(.53f,.86f),
                                    scenery.Range(.61f,1.17f)+k*.27f,region==3);
                            }
                        }
                        for(int k=0;k<9;k++)
                        {
                            var p=site+outward*scenery.Range(-.34f,.66f)+lateral*scenery.Range(-.98f,.98f);
                            if(region==2)
                            {
                                scenery.Tuft(p,scenery.Range(.35f,.76f),0x357669,9);
                                if(k%4==0)scenery.Tuft(p+Vector3.up*.27f,.32f,Ember[2],7,true);
                            }
                            else scenery.Column(p,scenery.Range(.21f,.49f),scenery.Range(.32f,1.01f),Stone[region],6);
                        }
                    }
                    // Outlying crystals are beyond the shore, deliberately
                    // smaller and a different colour from the five deposits.
                    if((s+stage+(sign>0?1:0))%2==0)continue;
                    if(region==0)site+=outward*1.69f;
                    if(region==0 || region==1)site.y=-.95f;
                    for(int k=0;k<5;k++)
                    {
                        var p=site+Wheel(k*2.4f,.24f);
                        scenery.Column(p,.29f,region<2?1.27f:.66f,region==0?0x38455a:Stone[region],6);
                    }
                    site.y=region<2?.13f:.43f;
                    for(int k=0;k<4;k++)
                        scenery.Column(site+Wheel(k*2.4f,.22f),.126f,scenery.Range(.26f,.67f),Ember[region],5,true);
                }
            }
            for(int j=0;j<(region==2?215:93);j++)
            {
                float x=scenery.Range(.055f,8.94f),y=scenery.Range(.055f,8.94f);
                // Keep the ground under unit bases clear of grass and stones.
                float dx=x-Mathf.RoundToInt(x),dy=y-Mathf.RoundToInt(y);
                if(dx*dx+dy*dy<.082f)continue;
                int i=Mathf.RoundToInt(x)+Size*Mathf.RoundToInt(y);
                if(marks[i].r>0 || marks[i].g>0 || marks[i].b>0)continue;
                float t=scenery.Range(.04f,region==2?.183f:.113f);
                var p=Point(x,y);
                if(region==2 || region==0 && j%2==0)scenery.Tuft(p,t,Leaves[region],6);
                else scenery.Column(p,t*.48f,t*.6f,Stone[region],5);
            }
            Draw("Vegetation and district outcrops",scenery.mesh.Mesh("District margins"),detail,props);
        }

        void Reveal(BattleFrame frame)
        {
            // Lower the obstructing silhouette, never the troops or their grid.
            var f=Camera.transform.forward;
            var dir=new Vector2(-f.x,f.z).normalized;
            var across=new Vector2(dir.y,-dir.x);
            float blend=1-Mathf.Exp(-18*Time.unscaledDeltaTime);
            foreach(var v in features)
            {
                float target=1;
                if(frame.actors!=null)foreach(var actor in frame.actors)
                {
                    if(actor==null||actor.hp<=0)continue;
                    var d=v.cell-new Vector2(actor.x,actor.y);
                    float gap=Vector2.Dot(d,dir);
                    if(gap<=.13f||gap>1.56f)continue;
                    float offset=Mathf.Abs(Vector2.Dot(d,across));
                    if(offset<.58f)target=Mathf.Min(target,Mathf.SmoothStep(v.mine?.55f:.44f,1,(offset-.22f)/.36f));
                }
                float actual=v.root.localScale.y;
                if(actual==target)continue;
                float value=Mathf.Abs(actual-target)<.01f?target:Mathf.Lerp(actual,target,blend);
                v.root.localScale=new Vector3(1,value,1);
            }
        }
    }
}
