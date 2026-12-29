Shader "Corium/ActorRim"
{
    Properties
    {
        _Color ("Rim", Color) = (0.7,0.94,1,0.45)
        _Width ("Width in pixels", Float) = 1
    }
    SubShader
    {
        // Reserve one stencil bit only where an actual elite is visible.
        // The floor, scenery and original character already own their depth.
        Tags { "Queue"="Geometry+50" "RenderType"="Opaque" "DisableBatching"="True" }
        Pass
        {
            Cull Off
            ZWrite Off
            ZTest LEqual
            ColorMask 0
            Stencil { Ref 32 ReadMask 32 WriteMask 32 Comp Always Pass Replace }
            CGPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #include "UnityCG.cginc"
            float4 vert(float4 pos : POSITION) : SV_POSITION { return UnityObjectToClipPos(pos); }
            fixed4 frag() : SV_Target { return 0; }
            ENDCG
        }
        Pass
        {
            Cull Front
            ZWrite Off
            ZTest LEqual
            Blend SrcAlpha OneMinusSrcAlpha
            Stencil { Ref 32 ReadMask 32 WriteMask 32 Comp NotEqual Pass Replace }
            CGPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #include "UnityCG.cginc"
            fixed4 _Color;
            float _Width;
            float4 vert(appdata_base v) : SV_POSITION
            {
                float4 p=UnityObjectToClipPos(v.vertex);
                float2 n=mul((float3x3)UNITY_MATRIX_V,UnityObjectToWorldNormal(v.normal)).xy;
                p.xy+=n*rsqrt(max(.0001,dot(n,n)))*(_Width*2.0)*p.w/_ScreenParams.xy;
                return p;
            }
            fixed4 frag() : SV_Target { return _Color; }
            ENDCG
        }
    }
}
