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
            struct v2f { float4 pos:SV_POSITION; half3 col:COLOR0; };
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
                float3 c=v.color.rgb*(light+flux*.51)+flux*float3(.056,.056,.105);
                c*=lerp(.55,1.0,smoothstep(-1.08,.08,p.y));
                // Keep distant outcrops in the sky palette, clear of cell contrast.
                float depth=smoothstep(6.75,10.7,max(abs(p.x),abs(p.z)));
                c=lerp(c,_Skylight.rgb*.37,depth*.30);
                #ifndef UNITY_COLORSPACE_GAMMA
                c=GammaToLinearSpace(saturate(c));
                #endif
                o.col=c;
                return o;
            }
            fixed4 frag(v2f i):SV_Target { return fixed4(i.col,1); }
            ENDCG
        }
        UsePass "Legacy Shaders/VertexLit/SHADOWCASTER"
    }
}
