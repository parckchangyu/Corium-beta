Shader "CORIUM/V2/Tidal water"
{
    Properties
    {
        _Shore ("Shore distance",2D) = "white" {}
        _Wave ("Ripple detail",2D) = "gray" {}
    }
    SubShader
    {
        Tags {"Queue"="Geometry+3" "RenderType"="Opaque"}
        Pass
        {
            Cull Off
            CGPROGRAM
            #pragma target 3.0
            #pragma vertex vert
            #pragma fragment frag
            #include "UnityCG.cginc"
            sampler2D _Shore,_Wave;
            struct v2f { float4 pos:SV_POSITION; float2 p:TEXCOORD0; };
            v2f vert(appdata_base v)
            {
                v2f o;
                o.pos=UnityObjectToClipPos(v.vertex);
                o.p=float2(v.vertex.x,-v.vertex.z)*.8;
                return o;
            }
            fixed4 frag(v2f i):SV_Target
            {
                float2 p=floor(i.p*48+.5)/48;
                float coast=4*tex2D(_Shore,p/16+.5).r-2;
                float t=floor(_Time.y*15)/15;
                float ripple=tex2D(_Wave,p*.38+float2(.018,-.011)*t).r;
                float glint=tex2D(_Wave,p*.74-float2(.023,.014)*t).r;
                float shallow=1-smoothstep(.04,1.76,coast);
                float3 color=lerp(float3(.051,.225,.337),float3(.206,.66,.65),shallow)*(.8+.38*ripple);
                float dist=max(0,coast)+.065*(ripple-.5);
                float curl=.07+.066*sin(.81*t+dot(p,float2(.9,1.1)));
                float wash=(1-smoothstep(.023,.11,abs(dist-curl)))*smoothstep(-.093,.02,coast);
                float lace=1-smoothstep(.014,.087,abs(dist-.32-.097*sin(t*.69+p.x-.9*p.y)));
                float wave=frac(.175*t+.044*sin(dot(p,float2(.74,.59))));
                float drift=(1-smoothstep(.02,.095,abs(dist-.19-.53*wave-.08*glint)))*sin(wave*3.14159);
                float foam=wash*(.52+.27*ripple)+lace*.25*step(.37,ripple)+drift*.41*glint+.12*step(.87,glint);
                color=lerp(color,float3(.91,.98,.9),saturate(foam));
                #ifndef UNITY_COLORSPACE_GAMMA
                color=GammaToLinearSpace(color);
                #endif
                return fixed4(color,1);
            }
            ENDCG
        }
    }
}
