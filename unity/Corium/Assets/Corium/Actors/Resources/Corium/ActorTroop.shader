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
        _Style ("Organic, geared, improvised, military", Vector) = (0,0,0,0)
        _Travel ("Foot lift, lag, drive, recovery", Vector) = (0,0,0,0)
        _Step ("Stride, breath, look, load", Vector) = (0,0,0,0)
        _Action ("Attack, hit, mining, guard", Vector) = (0,0,0,0)
        _Duty ("Aim, service, hand, fall", Vector) = (0,0,0,0)
        _Dim ("Selection proximity", Float) = 0
        _Inlay ("House enamel and rank", Vector) = (0,0,0,0)
        _Braid ("Armour seam", Float) = 0.6
    }
    SubShader
    {
        Tags { "Queue"="Geometry+100" "RenderType"="Opaque" "DisableBatching"="True" }
        CGINCLUDE
        #include "UnityCG.cginc"
        sampler2D _MainTex, _Sign;
        float4 _MainTex_ST, _Center, _Size, _Badge;
        half4 _Color, _Step, _Action, _Duty, _Style, _Travel;
        half _Dim, _Gait;
        #ifdef CORIUM_EXHIBIT
        half4 _Inlay;
        half _Braid;
        half3 uniformPaint(half3 cloth,half y)
        {
            half luma=dot(cloth,half3(.213,.715,.072));
            half chroma=max(cloth.r,max(cloth.g,cloth.b))-min(cloth.r,min(cloth.g,cloth.b));
            half metal=(1-smoothstep(.12,.46,chroma/max(.04,luma)))*smoothstep(.06,.34,luma);
            half cool=smoothstep(-.026,.022,max(cloth.g,cloth.b)-cloth.r)*smoothstep(.012,.18,luma);
            half seam=y-_Braid;
            half threadDist=abs(seam);
            if(_Inlay.w>1.5)threadDist=min(threadDist,abs(seam-.046));
            if(_Inlay.w>2.5)threadDist=min(threadDist,abs(seam+.046));
            half stitch=(1-smoothstep(.009,.017,threadDist))*step(.5,_Inlay.w);
            half panel=1-smoothstep(.012,.108,abs(seam));
            half3 glaze=_Inlay.rgb;
            if(_Inlay.w>3.5){
                half dye=(1-smoothstep(.02,.18,cloth.r-cloth.b))*smoothstep(.008,.09,chroma);
                cloth=lerp(cloth,cloth*(.56+glaze*1.65),.78*dye);
                cloth=lerp(cloth,luma*half3(1.49,.88,.29),metal*.93);
                glaze=half3(1.14,.67,.19);
                cool=max(cool,metal);
            }
            cloth+=cool*_Inlay.rgb*(.026+.22*luma)*(.42+panel);
            return lerp(cloth,glaze,.69*stitch*cool);
        }
        #endif

        float3 normalizedPoint(float3 p)
        {
            return (p-_Center.xyz)/max(_Size.xyz,.00001)+float3(0,.5,0);
        }

        // Bone envelopes are in normalized model space. The color pass and
        // the caster always use the same gait and exactly the same clock.
        float3 poseVertex(float3 p)
        {
            if (_Gait<-.5) return p; // GLB skeleton or carrier
            float3 q=normalizedPoint(p);
            float x=abs(q.x),s=sign(q.x),y=q.y,z=q.z;
            float stride=s*_Step.x, air=_Step.y, look=_Step.z;
            float fire=_Action.x, hit=_Action.y, work=_Action.z, brace=_Action.w;
            float aim=_Duty.x, weld=_Duty.y, hand=_Duty.z;
            float lift=s*_Travel.x,lag=_Travel.y,drive=_Travel.z,returning=_Travel.w;
            float organic=_Style.x,geared=_Style.y,scrap=_Style.z;
            float3 d=0;
            float high=smoothstep(.40,.66,y);
            if (_Gait>2.5)
            {
                // The axle and lower chassis remain rigid. Recoil travels
                // down the slide, and the upper boom pivots around its pin.
                float tower=smoothstep(.39,.68,y);
                float boom=smoothstep(.48,.74,y)*smoothstep(-.12,.24,z);
                float slew=look*.33+hand*(.063*fire+.066*scrap*returning);
                float pivot=geared*(.212*fire-.15*returning)+.054*aim-.21*work-.11*weld;
                d.x=tower*z*slew;
                d.y=tower*(z*pivot-.036*hit-.024*brace+.008*air)+boom*geared*returning*.046;
                d.z=tower*(drive*.083-q.x*slew)-boom*pivot*(y-.55);
            }
            else if (_Gait>1.5)
            {
                float wing=smoothstep(.19,.44,x);
                float angle=air*(.19+.18*organic)+lag*.23-.21*fire+.24*_Duty.w+.10*weld+.12*aim;
                d.x=-s*wing*(y-.68)*angle;
                d.y=wing*((x-.25)*angle+.039*air-.04*hit);
                d.z=wing*stride*.074+(1-wing)*high*(work*.10+.063*drive);
            }
            else if (_Gait>.5)
            {
                // Paired diagonals plant together. Beasts also flex their
                // spine and tail; the military walker keeps a rigid deck.
                float paw=(1-smoothstep(.16,.47,y))*smoothstep(.018,.13,x);
                float pair=1-2*smoothstep(-.109,.109,z);
                float neck=(1-paw)*smoothstep(.061,.31,z)*smoothstep(.30,.68,y);
                float tail=smoothstep(.16,.45,-z)*(1-paw);
                float spine=organic*(1-paw);
                d.z=paw*stride*pair*.196+neck*(.068*drive+.059*work);
                d.y=paw*max(0,lift*pair)*.107+neck*(work*-.124+.028*air-.054*fire)
                    +spine*(.019*abs(lag)+.029*z*_Travel.x)-high*.029*hit;
                d.x=neck*.104*look+spine*(.021*lag+tail*(.085*lag+.061*air));
            }
            else
            {
                float arm=smoothstep(.12,.32,x)*smoothstep(.15,.42,y)*(1-smoothstep(.73,.94,y));
                float leg=(1-arm)*(1-smoothstep(.22,.49,y))*smoothstep(.004,.116,x);
                float head=(1-arm-leg)*smoothstep(.739,.886,y);
                float torso=(1-arm-leg-head)*high;
                float flank=.5+.5*s*hand;
                float swing=-.21*stride+.21*fire+.31*work+.14*brace+.176*aim-.284*weld+.151*_Step.w;
                swing+=flank*(.18*drive-.14*returning)+scrap*.115*lag;
                d.z=(.47-y)*leg*.49*stride+arm*((.695-y)*swing+.093*drive)
                    +torso*(y-.49)*(.233*work-.19*hit+.20*weld);
                d.y=leg*.105*max(0,lift)+arm*z*swing
                    +torso*(.013*air-.029*hit-.046*brace+.022*abs(lag))
                    +head*z*(.09*air+.15*weld)+arm*flank*returning*.042;
                d.x=head*(z-.03)*look+arm*s*(.025*air+fire*hand*.048)
                    +organic*high*(.027*lag+.016*air);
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
            #ifdef CORIUM_EXHIBIT
            o.badge.y=q.y;
            #endif
            return o;
        }

        half3 paint(Input i)
        {
            // GLB albedo may have no mip chain. Filter within a bounded
            // fraction of the screen pixel; avoid cross-island UV bleeding.
            float2 dx=clamp(ddx(i.uv)*.22,-.0038,.0038);
            float2 dy=clamp(ddy(i.uv)*.22,-.0038,.0038);
            half3 albedo=(tex2D(_MainTex,i.uv+dx).rgb+tex2D(_MainTex,i.uv-dx).rgb+
                          tex2D(_MainTex,i.uv+dy).rgb+tex2D(_MainTex,i.uv-dy).rgb)*(.25*_Color.rgb);
            #ifndef UNITY_COLORSPACE_GAMMA
            albedo=LinearToGammaSpace(albedo);
            #endif
            #ifdef CORIUM_EXHIBIT
            albedo=uniformPaint(albedo,i.badge.y);
            #endif
            half3 n=normalize(i.normal);
            half light=dot(n,half3(-.428,.806,-.407))*.76+n.y*.24;
            half band=.166*smoothstep(-.38,-.26,light)+.21*smoothstep(.012,.142,light)
                +.19*smoothstep(.43,.57,light)+.103*smoothstep(.80,.91,light);
            half lum=dot(albedo,half3(.25,.62,.13));
            half tone=lerp(lum,floor(lum*13+.5)/13,.45);
            half3 lit=(albedo+(tone-lum))*(half3(.54,.58,.68)+band*half3(1.12,1.02,.84));
            half facing=abs(dot(n,UNITY_MATRIX_V[2].xyz));
            // A cool ink edge on the dark side; the top-facing rim catches
            // a narrow warm highlight. No camera-facing specular pinpricks.
            half edge=1-smoothstep(.08,.37,facing);
            lit*=1-.32*edge;
            lit+=half3(.17,.151,.106)*edge*smoothstep(.09,.64,light);
            #ifndef UNITY_COLORSPACE_GAMMA
            lit=GammaToLinearSpace(saturate(lit));
            #endif
            if (_Gait>-.5)
            {
                half4 crest=tex2D(_Sign,i.badge.xy);
                float2 bounds=abs(i.badge.xy-.5);
                half seal=1-smoothstep(.43,.50,max(bounds.x,bounds.y));
                lit=lerp(lit,crest.rgb,seal*crest.a*smoothstep(.25,.7,i.badge.z));
            }
            lit+=_Action.y*half3(.34,.128,.036);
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
            #pragma multi_compile_local __ CORIUM_EXHIBIT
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
            #pragma multi_compile_local __ CORIUM_EXHIBIT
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
