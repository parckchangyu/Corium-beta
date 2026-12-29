Shader "Hidden/Corium/BattlePixels"
{
    Properties {
        _MainTex ("Battle", 2D) = "white" {}
        _Pitch ("Pixel stride",Float) = 1
    }
    SubShader {
        Pass {
            ZWrite Off ZTest Always Cull Off
            CGPROGRAM
            #pragma target 3.0
            #pragma vertex vert_img
            #pragma fragment frag
            #include "UnityCG.cginc"
            sampler2D _MainTex;
            float4 _MainTex_TexelSize;
            float _Pitch;
            half4 frag(v2f_img i):SV_Target {
                float2 sz=_MainTex_TexelSize.zw;
                float2 uv=(floor(i.uv*sz/_Pitch)+.5)*_Pitch/sz;
                // Box-filter a cell before reducing the palette to prevent normal
                // map glitter. Keep fine lettering and thin range edges at 1x.
                float2 d=(_Pitch-1)*.31/sz;
                half3 c=tex2D(_MainTex,uv).rgb;
                half3 left=tex2D(_MainTex,uv-d).rgb;
                half3 right=tex2D(_MainTex,uv+d).rgb;
                c=lerp(c,(left+right)*.5,.42);
                #ifndef UNITY_COLORSPACE_GAMMA
                c=LinearToGammaSpace(c);
                #endif
                half lum=dot(c,half3(.22,.70,.08));
                // Snap luminance only. Hue, faction crests and ink stay intact.
                half shade=floor(lum*30+.5)/30.0;
                c+=(shade-lum)*.53;
                c+=half3(.012,.024,.037)*(1-smoothstep(.0,.43,lum));
                float2 farEdge=abs(i.uv*2-1);
                c*=1-.115*smoothstep(.65,1.8,dot(farEdge,farEdge));
                #ifndef UNITY_COLORSPACE_GAMMA
                c=GammaToLinearSpace(saturate(c));
                #endif
                return half4(saturate(c),1);
            }
            ENDCG
        }
    }
}
