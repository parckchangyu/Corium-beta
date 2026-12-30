Shader "CORIUM/V2/Tidal water"
{
    Properties
    {
        _Shore ("Shore distance",2D) = "white" {}
        _Wave ("Ripple detail",2D) = "gray" {}
        _Wind ("Wind XY, speed, phase",Vector) = (1,0,1,0)
        _Daylight ("Sun",Vector) = (1,.95,.87,1)
        _FieldClock ("Battle seconds",Float) = 0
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
            float4 _Wind,_Daylight;
            float _FieldClock;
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
                float2 p=floor(i.p*42+.5)/42;
                float coast=4*tex2D(_Shore,p/16+.5).r-2;
                float t=_FieldClock;
                float2 wind=_Wind.xy*float2(1,-1);
                float2 drift=wind*(_Wind.z*t*.033);
                float2 q=float2(dot(p,wind),dot(p,float2(wind.y,-wind.x)));
                float swell=tex2D(_Wave,p*.129-drift*.58).r;
                float ripple=tex2D(_Wave,p*.39-drift).r;
                float glint=tex2D(_Wave,q*float2(.94,.32)+float2(-t*.051,t*.013)).r;
                float shallow=1-smoothstep(.04,1.8,coast+.24*(swell-.5));
                float3 deep=lerp(float3(.037,.186,.321),float3(.068,.314,.422),swell);
                float3 color=lerp(deep,float3(.196,.624,.644),shallow)*(.85+.31*ripple);
                color+=float3(.038,.11,.093)*smoothstep(.51,.72,swell)*shallow;
                color*=lerp(float3(1,1,1),_Daylight.rgb,.39);

                // Parallel, wind-stretched highlights are broken up by longer
                // swells. They stay much dimmer than the foam hitting the rocks.
                float glimmer=smoothstep(.70,.85,glint)*smoothstep(.46,.74,ripple);
                color+=_Daylight.rgb*glimmer*(.10+.20*swell);
                if(coast<1.27)
                {
                    float depth=coast+.077*(ripple-.5);
                    float tide=.81*t+dot(q,float2(.66,.34))+_Wind.w;
                    float curl=.068+.081*sin(tide);
                    float wash=(1-smoothstep(.017,.12,abs(depth-curl)))*smoothstep(-.113,.02,coast);
                    float phase=frac(t*(.107+.055*_Wind.z)+.071*swell+.028*q.y+_Wind.w);
                    // A long breaker gathers near shore, then disperses into
                    // patches on the retreating water instead of a white outline.
                    float crest=1.04*(1-phase)+.12*(glint-.5);
                    float strength=smoothstep(.04,.47,phase)*(1-smoothstep(.73,1.0,phase));
                    float breakage=smoothstep(.29,.67,ripple+.18*swell);
                    float roller=1-smoothstep(.018,.079,abs(depth-crest));
                    float trail=1-smoothstep(.031,.16,abs(depth-crest-.152));
                    float lace=1.-smoothstep(.014,.061,abs(depth-crest-.32+.12*(ripple-.5)));
                    color+=float3(.074,.232,.221)*lace*strength*breakage;
                    float foam=wash*(.48+.38*ripple)+strength*breakage*(.69*roller+.31*trail*glint);
                    color=lerp(color,float3(.86,.96,.92),saturate(foam));
                }
                #ifndef UNITY_COLORSPACE_GAMMA
                color=GammaToLinearSpace(saturate(color));
                #endif
                return fixed4(color,1);
            }
            ENDCG
        }
    }
}
