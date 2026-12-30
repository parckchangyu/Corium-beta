Shader "CORIUM/V2/Facets"
{
    Properties
    {
        _LightAxis ("Key direction",Vector) = (-.428,.806,-.407,0)
        _Daylight ("Sun",Vector) = (1,.95,.87,1)
        _Skylight ("Sky",Vector) = (.66,.75,.88,1)
        _Bounce ("Ground reflection",Vector) = (.36,.31,.29,1)
        _Wind ("Wind XY, speed, phase",Vector) = (1,0,1,0)
        _FieldClock ("Battle seconds",Float) = 0
    }
    SubShader
    {
        Tags {"Queue"="Geometry" "RenderType"="Opaque"}
        Pass
        {
            Cull Off
            CGPROGRAM
            #pragma target 3.0
            #pragma vertex vert
            #pragma fragment frag
            #include "UnityCG.cginc"
            float4 _LightAxis, _Daylight, _Skylight, _Bounce, _Wind;
            float _FieldClock;
            struct v2f
            {
                float4 pos:SV_POSITION;
                half3 col:COLOR0;
                float3 world:TEXCOORD0;
                half2 stone:TEXCOORD1;
            };
            v2f vert(appdata_full v)
            {
                v2f o;
                float3 p=mul(unity_ObjectToWorld,v.vertex).xyz;
                float3 n=UnityObjectToWorldNormal(v.normal);
                float sway=v.texcoord.y;
                // Roots and rocks are stationary. The same passing gust reaches
                // neighbouring foliage with a short delay along the wind axis.
                if(sway>.001)
                {
                    float along=dot(p.xz,_Wind.xy);
                    float gust=sin(_FieldClock*_Wind.z*1.77-along*1.42+_Wind.w);
                    float flutter=sin(_FieldClock*4.31+p.x*4.16+p.z*2.88);
                    float bend=.36+.63*gust+.18*flutter;
                    p.xz+=_Wind.xy*(sway*.14*_Wind.z*bend);
                    p.y-=sway*.019*bend*bend;
                }
                o.pos=mul(UNITY_MATRIX_VP,float4(p,1));
                float sun=saturate(dot(n,_LightAxis.xyz));
                float sky=saturate(n.y*.5+.5);
                float rim=saturate(dot(n,float3(.58,.378,.719)));
                float3 fill=lerp(_Bounce.rgb,_Skylight.rgb,sky);
                float3 light=.449+.37*fill+(.34*sun+.12*smoothstep(.42,.61,sun))*_Daylight.rgb;
                light+=rim*_Skylight.rgb*.118;
                float flux=v.texcoord.x;
                if(flux>.001)
                {
                    float pulse=.89+.11*sin(_FieldClock*2.11+p.x*2.13+p.z*1.2);
                    flux*=pulse;
                }
                float3 c=v.color.rgb*(light+flux*.33)+flux*float3(.056,.056,.105);
                c*=lerp(.55,1.0,smoothstep(-1.08,.08,p.y));
                // Keep distant outcrops in the sky palette, clear of cell contrast.
                float depth=smoothstep(6.75,10.7,max(abs(p.x),abs(p.z)));
                c=lerp(c,_Skylight.rgb*.37,depth*.30);
                // Static ochre, sandstone and basalt. Keep the wind and
                // luminous mineral meshes clear of the sediment pattern.
                float rock=1-saturate(13*(v.color.g-v.color.r-.022));
                rock*=1-saturate(12*max(flux,sway));
                o.stone=half2(rock,1-saturate(n.y));
                o.world=p;
                o.col=c;
                return o;
            }
            // World-locked grains, continuous across the triangular faces.
            float grit(float3 q)
            {
                q=frac(q*float3(.1031,.11369,.13787));
                q+=dot(q,q.yzx+19.19);
                return frac((q.x+q.y)*q.z);
            }
            fixed4 frag(v2f i):SV_Target
            {
                half3 c=i.col;
                if(i.stone.x>.001)
                {
                    float3 p=i.world;
                    float3 cell=floor(p*18);
                    float grain=grit(cell);
                    float chip=grit(floor((cell+float3(0,1,2))*float3(.2,.333,.2)));
                    // Tilt the beds through the headlands. Each broken lip
                    // catches light immediately above its darker undercut.
                    float bed=frac(dot(cell,float3(.023,.184,-.014))+.14*chip+.054*grain);
                    float layers=step(.81,bed)*.116-step(bed,.17)*.178;
                    float slope=i.stone.y;
                    float foot=1-saturate(abs(p.y-.025)*4.3);
                    float seam=foot*(.04+.14*slope);
                    float fleck=(grain-.5)*.147+(chip-.5)*.169;
                    float shale=layers*(.21+.79*slope)+fleck;
                    // Scattered pale chips and cool recesses at the foot.
                    shale+=step(.89,grain)*step(.48,chip)*(.087+.084*foot);
                    c*=1+i.stone.x*(shale*half3(1.08,1,.87)-seam*half3(1.13,1,.76));
                }
                // Rock strata are locked to the surface. Only the crystal
                // emission and wind use the ambient presentation clock.
                float3 at=i.world;
                half violet=smoothstep(.092,.26,c.b-c.g)*smoothstep(.32,.66,c.b)*smoothstep(.045,.18,c.r-c.g);
                half stratum=sin(27*at.y+2.4*at.x+sin(5.1*at.z+at.x));
                half highFace=smoothstep(.06,.51,at.y);
                half glint=smoothstep(.81,.985,stratum);
                half3 slate=c*(.86+.25*highFace+.067*stratum)+half3(.051,.037,.025)*glint;
                half3 prism=c*half3(.99,.96,1.018)+half3(.042,.054,.11)*highFace;
                prism+=half3(.088,.105,.137)*smoothstep(.51,.95,c.g+glint*.11);
                c=lerp(slate,prism,violet);
                #ifndef UNITY_COLORSPACE_GAMMA
                c=GammaToLinearSpace(saturate(c));
                #endif
                return fixed4(c,1);
            }
            ENDCG
        }
        UsePass "Legacy Shaders/VertexLit/SHADOWCASTER"
    }
}
