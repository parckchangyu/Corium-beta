Shader "CORIUM/V2/Facets"
{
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
            struct v2f { float4 pos:SV_POSITION; half3 col:COLOR0; };
            v2f vert(appdata_full v)
            {
                v2f o;
                float3 p=mul(unity_ObjectToWorld,v.vertex).xyz;
                float3 normal=UnityObjectToWorldNormal(v.normal);
                float phase=1.93*_Time.y+p.x*2.13+p.z*1.2;
                float wave=sin(phase);
                p.xz+=float2(.11,.05)*v.texcoord.y*wave;
                o.pos=mul(UNITY_MATRIX_VP,float4(p,1));
                float sun=saturate(dot(normal,float3(-.428,.806,-.407)));
                float rim=saturate(dot(normal,float3(.58,.378,.719)));
                float grain=frac(sin(dot(p.xz,float2(41.33,63.11)))*4387.53);
                float3 light=.65+.43*sun+.07*grain+rim*float3(.06,.098,.15);
                float flux=v.texcoord.x*(.88+.12*wave);
                float3 c=v.color.rgb*(light+flux*.53)+flux*float3(.056,.056,.105);
                c*=lerp(.56,1.0,smoothstep(-1.08,.08,p.y));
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
