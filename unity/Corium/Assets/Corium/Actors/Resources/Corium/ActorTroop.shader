Shader "Corium/ActorTroop"
{
    Properties
    {
        _MainTex ("Paint", 2D) = "white" {}
        _Sign ("House insignia", 2D) = "black" {}
        _Color ("Base color factor", Color) = (1,1,1,1)
        _Center ("Mesh center", Vector) = (0,0,0,0)
        _Size ("Mesh dimensions", Vector) = (1,1,1,1)
        _Badge ("Insignia projection", Vector) = (3,5,0.58,0)
        _Gait ("Locomotion", Float) = 0
        _Step ("Stride, breath, look, load", Vector) = (0,0,0,0)
        _Action ("Attack, hit, mining, guard", Vector) = (0,0,0,0)
        _Duty ("Aim, service, hand, fall", Vector) = (0,0,0,0)
        _Dim ("Selection proximity", Float) = 0
    }
    SubShader
    {
        Tags { "Queue"="Geometry+100" "RenderType"="Opaque" "DisableBatching"="True" }
        CGINCLUDE
        #include "UnityCG.cginc"
        sampler2D _MainTex, _Sign;
        float4 _MainTex_ST, _Center, _Size, _Badge;
        half4 _Color, _Step, _Action, _Duty;
        half _Dim, _Gait;

        float3 normalizedPoint(float3 p)
        {
            return (p-_Center.xyz)/max(_Size.xyz,.00001)+float3(0,.5,0);
        }

        // Bone envelopes are in normalized model space. The color pass and
        // the caster always use the same gait and exactly the same clock.
        float3 poseVertex(float3 p)
        {
            float3 q=normalizedPoint(p);
            float x=abs(q.x),s=sign(q.x),y=q.y,z=q.z;
            float stride=s*_Step.x, air=_Step.y, look=_Step.z;
            float fire=_Action.x, hit=_Action.y, work=_Action.z, brace=_Action.w;
            float aim=_Duty.x, weld=_Duty.y, hand=_Duty.z;
            float3 d=0;
            float high=smoothstep(.4,.66,y);
            if (_Gait>2.5)
            {
                // Only the upper assembly moves. Treads, wheels and the
                // rigid artillery chassis stay on a common suspension.
                float tower=smoothstep(.54,.861,y);
                d.x=tower*z*(look*.49+fire*hand*.085);
                d.y=tower*z*(.053*fire-.08*hit-.134*work+.055*aim-.071*weld);
                d.z=-.039*tower*fire;
            }
            else if (_Gait>1.5)
            {
                float arm=smoothstep(.24,.45,x);
                float open=.165*air-.18*fire+.28*_Duty.w+.09*weld+.11*aim+.08*work;
                d.x=-s*arm*(y-.695)*open;
                d.y=arm*((x-.289)*open+.022*air-.036*hit);
                d.z=arm*stride*.066+(1-arm)*high*work*.057;
            }
            else if (_Gait>.5)
            {
                float paw=(1-smoothstep(.198,.425,y))*smoothstep(.025,.159,x);
                float lead=lerp(stride,-stride,smoothstep(-.108,.108,z));
                float head=(1-paw)*smoothstep(.081,.331,z)*smoothstep(.36,.71,y);
                d.z=paw*lead*.099;
                d.y=paw*max(0,lead)*.061+head*(work*-.09+.031*air-.04*fire);
                d.x=head*.14*look;
            }
            else
            {
                float arm=smoothstep(.12,.31,x)*smoothstep(.17,.442,y)*(1-smoothstep(.765,.941,y));
                float leg=(1-arm)*(1-smoothstep(.23,.493,y))*smoothstep(.004,.117,x);
                float head=(1-arm-leg)*smoothstep(.739,.886,y);
                float torso=(1-arm-leg-head)*high;
                float swing=.144*stride+.19*fire+.212*work+.117*brace+.166*aim-.204*weld+.131*_Step.w;
                d.z=(.443-y)*leg*.31*stride+arm*((.695-y)*swing+.065*fire)
                    +torso*(y-.49)*(.181*work-.185*hit+.18*weld);
                d.y=leg*.055*max(0,stride)+arm*z*swing
                    +torso*(.011*air-.029*hit-.038*brace)+head*z*(.08*air+.12*weld);
                d.x=head*(z-.03)*look+arm*s*(.025*air+fire*hand*.053);
            }
            return p+_Size.xyz*d;
        }

        struct Input { float4 pos : SV_POSITION; float2 uv : TEXCOORD0; float3 badge : TEXCOORD1; half3 normal : TEXCOORD2; };
        Input poseColor(appdata_base v)
        {
            Input o;
            float3 q=normalizedPoint(v.vertex.xyz);
            o.pos=UnityObjectToClipPos(float4(poseVertex(v.vertex.xyz),1));
            o.normal=UnityObjectToWorldNormal(v.normal);
            o.uv=TRANSFORM_TEX(v.texcoord,_MainTex);
            o.badge=float3(q.x*_Badge.x+.5,(q.y-_Badge.z)*_Badge.y+.5,abs(v.normal.z));
            return o;
        }

        half3 paint(Input i)
        {
            half3 albedo=tex2D(_MainTex,i.uv).rgb*_Color.rgb;
            half3 normal=normalize(i.normal);
            half diffuse=saturate(dot(normal,normalize(half3(-.49,.76,-.43))));
            half sky=saturate(.48+.52*normal.y);
            half3 lit=albedo*(half3(.49,.53,.60)+sky*.26+diffuse*half3(.61,.57,.52));
            half4 crest=tex2D(_Sign,i.badge.xy);
            float2 bounds=abs(i.badge.xy-.5);
            half edge=1-smoothstep(.43,.50,max(bounds.x,bounds.y));
            lit=lerp(lit,crest.rgb,edge*crest.a*smoothstep(.25,.7,i.badge.z));
            lit+=_Action.y*half3(.36,.12,.035);
            return lit*(1-.32*_Dim);
        }
        half4 regular(Input i) : SV_Target { return half4(paint(i),1); }
        half4 overlap(Input i) : SV_Target { return half4(paint(i),lerp(.32,.16,_Dim)); }
        ENDCG

        Pass
        {
            ZWrite On
            ZTest LEqual
            Stencil { Ref 32 ReadMask 32 Comp NotEqual }
            CGPROGRAM
            #pragma target 3.0
            #pragma vertex poseColor
            #pragma fragment regular
            ENDCG
        }
        Pass
        {
            ZWrite On
            ZTest LEqual
            Blend SrcAlpha OneMinusSrcAlpha
            Stencil { Ref 32 ReadMask 32 Comp Equal }
            CGPROGRAM
            #pragma target 3.0
            #pragma vertex poseColor
            #pragma fragment overlap
            ENDCG
        }
        Pass
        {
            Tags { "LightMode"="ShadowCaster" }
            ZWrite On
            CGPROGRAM
            #pragma target 3.0
            #pragma vertex castVert
            #pragma fragment castFrag
            #pragma multi_compile_shadowcaster
            struct ShadowOutput { V2F_SHADOW_CASTER; };
            ShadowOutput castVert(appdata_base v)
            {
                ShadowOutput o;
                v.vertex.xyz=poseVertex(v.vertex.xyz);
                TRANSFER_SHADOW_CASTER_NORMALOFFSET(o)
                return o;
            }
            float4 castFrag(ShadowOutput i) : SV_Target { SHADOW_CASTER_FRAGMENT(i) }
            ENDCG
        }
    }
}
