Shader "Hidden/Corium/BattlePixels"
{
    Properties {
        _MainTex ("Battle", 2D) = "white" {}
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
            half luminanceAt(half3 c) {return dot(c,half3(.22,.70,.08));}
            half4 frag(v2f_img i):SV_Target {
                float2 d=abs(_MainTex_TexelSize.xy);
                float2 uv=i.uv;
                half3 c=tex2D(_MainTex,uv).rgb;
                half3 l=tex2D(_MainTex,uv-float2(d.x,0)).rgb;
                half3 r=tex2D(_MainTex,uv+float2(d.x,0)).rgb;
                half3 t=tex2D(_MainTex,uv+float2(0,d.y)).rgb;
                half3 b=tex2D(_MainTex,uv-float2(0,d.y)).rgb;
                // Only join high-contrast steps along the edge. A thin line
                // with similar neighbours on both sides keeps its centre.
                half gx=abs(luminanceAt(l-r)),gy=abs(luminanceAt(t-b));
                half softness=smoothstep(.115,.55,max(gx,gy));
                half3 along=lerp((l+r)*.5,(t+b)*.5,gx/(.002+gx+gy));
                half3 avg=(l+r+b+t)*.25;
                c=lerp(c,along,.29*softness);
                c+=clamp(c-avg,-.065,.065)*(.127*(1-softness));
                #ifndef UNITY_COLORSPACE_GAMMA
                c=LinearToGammaSpace(max(c,0.));
                #endif
                half lum=luminanceAt(c);
                c+=half3(.009,.018,.031)*(1-smoothstep(.0,.38,lum));
                c+=half3(.018,.007,.001)*smoothstep(.67,.99,lum);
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
