Shader "Corium/BattleInk" {
    SubShader {
        Tags { "Queue"="Transparent+14" "RenderType"="Transparent" "IgnoreProjector"="True" }
        Pass {
            Blend SrcAlpha OneMinusSrcAlpha
            Cull Off ZWrite Off ZTest LEqual
            CGPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #include "UnityCG.cginc"
            struct InkVertex {float4 pos:POSITION;half4 tint:COLOR;};
            struct InkOut {float4 pos:SV_POSITION;half4 tint:COLOR;};
            InkOut vert(InkVertex v) {
                InkOut o;
                o.pos=UnityObjectToClipPos(v.pos);
                o.tint=v.tint;
                #ifndef UNITY_COLORSPACE_GAMMA
                o.tint.rgb=GammaToLinearSpace(o.tint.rgb);
                #endif
                return o;
            }
            half4 frag(InkOut i):SV_Target {return i.tint;}
            ENDCG
        }
    }
}
