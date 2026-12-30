Shader "Corium/ActorTroop"
{
    Properties
    {
        _MainTex ("Paint", 2D) = "white" {}
        _Color ("Base color factor", Color) = (1,1,1,1)
        _Center ("Mesh center", Vector) = (0,0,0,0)
        _Size ("Mesh dimensions", Vector) = (1,1,1,1)
        _Fitted ("World dimensions and rank", Vector) = (1,1,1,0)
        _Gait ("Locomotion", Float) = 0
        _CrewSurface ("Baked crew material and support", Float) = 0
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
        sampler2D _MainTex;
        float4 _MainTex_ST, _Center, _Size, _Fitted, _MainTex_TexelSize;
        half4 _CoriumDistrictLight;
        half4 _Color, _Step, _Action, _Duty, _Style, _Travel;
        half _Dim, _Gait, _CrewSurface;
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
        float3 poseVertex(float3 p,float supportChannel)
        {
            if (_Gait<-.5) return p; // GLB skeleton or carrier
            float3 q=normalizedPoint(p);
            float x=abs(q.x),y=q.y,z=q.z;
            // Grip, straps and armour cross the centre seam. Both halves must
            // have the same displacement there, even during recoil on the run.
            float span=.25+.065*smoothstep(.035,.32,y);
            float s=lerp(clamp(q.x/span,-1,1),2*smoothstep(-span,span,q.x)-1,.14);
            float stride=s*_Step.x, air=_Step.y, look=_Step.z;
            float fire=_Action.x, hit=_Action.y, work=_Action.z, brace=_Action.w;
            float aim=_Duty.x, weld=_Duty.y, hand=_Duty.z;
            float lag=_Travel.y,drive=_Travel.z,returning=_Travel.w;
            float organic=_Style.x,geared=_Style.y,scrap=_Style.z;
            float3 d=0;
            float high=smoothstep(.40,.66,y);
            if (_Gait>2.5)
            {
                // The axle and lower chassis remain rigid. Recoil travels
                // down the slide, and the upper boom pivots around its pin.
                float tower=smoothstep(.50,.77,y);
                float boom=smoothstep(.52,.78,y)*smoothstep(-.12,.24,z);
                float slew=look*.33+hand*(.063*fire+.066*scrap*returning);
                float pivot=geared*(.212*fire-.15*returning)+.054*aim-.21*work-.11*weld;
                d.x=tower*z*slew;
                d.y=tower*(z*pivot-.036*hit-.024*brace+.008*air)+boom*geared*returning*.046;
                d.z=tower*(drive*.083-q.x*slew)-boom*pivot*(y-.55);
                d*=.44;
            }
            else if (_Gait>1.5)
            {
                float wing=smoothstep(.19,.44,x);
                float angle=air*(.19+.18*organic)+lag*.23-.21*fire+.24*_Duty.w+.10*weld+.12*aim;
                d.x=-s*wing*(y-.68)*angle;
                d.y=wing*((x-.25)*angle+.039*air-.04*hit);
                d.z=wing*stride*.074+(1-wing)*high*(work*.10+.063*drive);
                d*=.52;
            }
            else if (_Gait>.5)
            {
                // Paired diagonals plant together. Beasts also flex their
                // spine and tail; the military walker keeps a rigid deck.
                float paw=(1-smoothstep(.16,.47,y))*smoothstep(.018,.13,x);
                // Limit opposing fore/hind travel so adjacent vertices
                // never reverse their depth order under the belly.
                float reach=clamp(.139/max(.001,_Fitted.z),.139,.202);
                float lower=1-smoothstep(.11,.48,y);
                float pair=-lower*clamp(q.x/.28,-1,1)*clamp((z+.028*scrap)/(2.20*reach),-1,1);
                float neck=(1-paw)*smoothstep(-.018,.373,z)*smoothstep(.30,.68,y);
                float tail=smoothstep(.16,.45,-z)*(1-paw);
                float spine=organic*(1-paw);
                d.z=_Step.x*reach*pair+neck*(.052*drive+.037*work-.024*hit);
                float pawLift=max(0,_Travel.x*pair);
                d.y=pawLift*pawLift*(2-pawLift)*.082+neck*(work*-.066+.022*air-.037*fire)
                    +spine*(.019*abs(lag)+.029*z*_Travel.x)-high*.029*hit;
                d.x=.55*(neck*.104*look+spine*(.021*lag+tail*(.085*lag+.061*air)));
            }
            else
            {
                float upper=smoothstep(.25,.69,y);
                float head=smoothstep(.68,.92,y)*(1-smoothstep(.17,.43,x));
                float arm=smoothstep(.095,.415,x)*smoothstep(.24,.55,y)*(1-smoothstep(.71,.91,y));
                float yaw=.18*look*rsqrt(.85+look*look);
                float bend=-.5*yaw*yaw;
                float swing=-.084*stride+.057*fire+.077*work+.046*brace+.041*aim-.089*weld+.043*_Step.w
                    +(.5+.5*s*hand)*(.047*drive-.036*returning)+.024*scrap*lag;
                float pitch=clamp(swing,-.125,.125)*arm;
                // A damped upper-body response rotates the shoulders around the
                // breastplate. Continuous masks keep straps and armour connected.
                float girdle=smoothstep(.29,.65,y)*(1-.51*head);
                float torsion=clamp(.058*lag+hand*(.116*drive-.044*returning)-.041*work,-.16,.16);
                float dip=.013*air-.027*hit-.021*brace;
                d.x=head*((z-.03)*yaw+q.x*bend)+arm*s*(.009*air+.011*fire*hand)
                    +organic*upper*(.015*lag+.011*air);
                d.y=z*pitch+upper*dip+head*z*(.048*air+.064*weld);
                d.z=(.695-y)*pitch+arm*.026*drive+upper*((y-.49)*(.077*work-.068*hit+.071*weld)+.013*drive)
                    +head*((z-.03)*bend-q.x*yaw);
                d.x+=(z-.02)*girdle*torsion;
                d.z+=girdle*(.024*drive-.019*hit-q.x*torsion);
                d.y+=girdle*(.011*returning-.009*abs(drive));
                d*=1-.46*geared;
                // Match stride to the fitted model. At the planted sole the
                // vertical channel stays flat until weight leaves that foot.
                float mass=(1+.13*_Fitted.w)*(1+.1*_Step.w);
                float lengthLimit=min(.103*sqrt(max(.01,mass)),.244*_Fitted.x);
                float reach=clamp(lengthLimit/max(.001,_Fitted.z),.075,.34);
                // A drill can extend all the way to the ground. A graph
                // mask pins the whole sole and leaves the hanging tool out
                // of both foot envelopes. 128 is neutral in the byte stream.
                float soleWeight=_CrewSurface*(1-smoothstep(.067,.25,y));
                float side=lerp(s,clamp((supportChannel*255-128)/127,-1,1),soleWeight);
                float swingStep=side*_Step.x;
                float flight=saturate(_Travel.x*side);
                float lift=flight*flight*(2-flight);
                float ankle=smoothstep(.095,.24,y);
                float support=(1-.54*geared)*(1-smoothstep(.095,.49,y));
                d.z+=support*reach*(swingStep+.18*ankle*lift);
                d.y+=support*(.057*lift+.006*swingStep*swingStep*ankle);
            }
            return p+_Size.xyz*d;
        }

        struct Input {
            float4 pos : SV_POSITION;
            float2 uv : TEXCOORD0;
            float height : TEXCOORD1;
            half3 normal : TEXCOORD2;
            half3 surface : TEXCOORD3;
            half3 localPanel : TEXCOORD4;
        };
        Input poseColor(appdata_full v)
        {
            Input o;
            float3 q=normalizedPoint(v.vertex.xyz);
            o.pos=UnityObjectToClipPos(float4(poseVertex(v.vertex.xyz,v.color.a),1));
            o.normal=UnityObjectToWorldNormal(v.normal);
            o.uv=TRANSFORM_TEX(v.texcoord,_MainTex);
            o.height=q.y;
            o.surface=lerp(half3(1,0,0),v.color.rgb,_CrewSurface);
            o.localPanel=half3(q.x,q.z,-v.normal.z);
            return o;
        }

        // The original glTF carries the front insignia. On the reverse, finish
        // the existing pack, shell or plate with a recessed fastening. The
        // mask lives in rest space so it follows the moving vertices exactly.
        // It fades before it can break into multiple subpixel streaks.
        half3 dorsal(half3 cloth,Input i)
        {
            float x=i.localPanel.x,ax=abs(x),y=i.height;
            float plane=smoothstep(.055,.51,i.localPanel.z);
            float back=plane*(1-smoothstep(.016,.18,i.localPanel.y));
            back*=1-smoothstep(.17,.34,ax);
            back*=smoothstep(.35,.54,y)*(1-smoothstep(.79,.90,y));
            float lineY=dot(_Style,half4(.75-.74*ax,.68-1.9*ax*ax,.615+.58*x,.57+.48*ax));
            float t=y-lineY;
            float aa=max(.003,.56*fwidth(t));
            float width=dot(_Style,half4(.029,.041,.041,.031));
            float inset=1-smoothstep(width-aa,width+aa,abs(t));
            float trim=1-smoothstep(width+.009-aa,width+.009+aa,abs(t));
            float ridge=1-smoothstep(.007-aa,.007+aa,abs(t-width+.009));
            float fine=1-smoothstep(.024,.084,aa);
            half3 lining=_Style.x*half3(.10,.28,.15)+_Style.y*half3(.43,.23,.08)
                        +_Style.z*half3(.29,.12,.065)+_Style.w*half3(.034,.13,.235);
            half3 thread=_Style.x*half3(.43,1,.68)+_Style.y*half3(1,.83,.39)
                        +_Style.z*half3(.98,.59,.26)+_Style.w*half3(.30,.9,1);
            half3 detail=cloth*(1-.66*trim);
            detail=lerp(detail,lining+.29*cloth,inset);
            detail=lerp(detail,thread,.89*ridge*fine);
            // The engraved clasp follows the same panel. Give the organic
            // crest a tapered point, the brass housing a round bezel, the
            // leather harness a buckle and the military plate clipped corners.
            float2 uv=float2(x*.79,y-dot(_Style,half4(.68,.684,.615,.695)));
            float2 box=abs(uv);
            float radius=dot(_Style,half4(box.x*1.66+box.y*.73,length(uv),
                max(box.x,box.y)*1.46,max(max(box.x,box.y),(box.x+box.y)*.67)));
            float blur=max(.004,.51*fwidth(radius));
            float caseMask=1-smoothstep(.078-blur,.078+blur,radius);
            float border=1-smoothstep(.065-blur,.065+blur,radius);
            float socket=1-smoothstep(.048-blur,.048+blur,radius);
            float core=1-smoothstep(.030-blur,.030+blur,radius);
            half3 lens=_Style.x*half3(.47,.97,.58)+_Style.y*half3(.60,.28,.99)
                    +_Style.z*half3(.67,.115,.069)+_Style.w*half3(.19,.76,1);
            detail=lerp(detail,.24*cloth,caseMask);
            detail=lerp(detail,thread*(.51+uv.y*2.6)+.14*cloth,border);
            detail=lerp(detail,.39*lining,socket);
            detail=lerp(detail,lens*(.9+uv.y*3.1),core);
            return lerp(cloth,detail,back*(.44+.56*fine));
        }

        half3 crewPaint(half3 c,Input i,float3 n)
        {
            // Separate pigments from bare metal without boosting isolated
            // blue, red or gold JPEG flecks along tiny UV island boundaries.
            half lum=dot(c,half3(.235,.648,.117));
            half blue=smoothstep(.039,.152,c.b-c.r);
            half green=smoothstep(.024,.144,c.g-c.r);
            half red=smoothstep(.093,.255,c.r-c.g);
            half gold=smoothstep(.108,.345,c.r-c.b)*smoothstep(.046,.197,c.g-c.b);
            half purple=smoothstep(.075,.205,c.b-c.g)*smoothstep(.015,.095,c.r-c.g);
            half3 base=lerp(half3(lum,lum,lum),c,1.16);
            base+=_Style.w*blue*half3(-.022,.098,.204);
            base+=_Style.x*green*half3(-.046,.128,.067);
            base+=_Style.z*red*half3(.15,-.022,-.031);
            base+=_Style.y*(gold*half3(.088,.018,-.054)+purple*half3(.18,.06,.34));
            base=max(half3(.021,.028,.037),base);
            base=dorsal(base,i);
            half visibility=i.surface.r;
            half bevel=i.surface.g;
            half recess=i.surface.b;
            half metal=1-.63*_Style.x-.36*_Style.z;
            float3 eye=UNITY_MATRIX_V[2].xyz;
            float3 sun=float3(-.43,.805,-.407);
            float3 h=eye+sun;
            h*=rsqrt(max(.00001,dot(h,h)));
            half facing=saturate(abs(dot(n,eye)));
            half key=smoothstep(-.42,.91,dot(n,sun));
            half sky=smoothstep(-.37,.91,n.y);
            half rim=1-smoothstep(.04,.53,facing);
            half relief=smoothstep(.68,.985,dot(n,h));
            half glint=relief*relief;
            half3 district=_CoriumDistrictLight.rgb;
            half3 daylight=half3(1,.942,.815);
            half3 light=half3(.55,.585,.685)+key*half3(.609,.537,.421)+.224*sky;
            half3 coat=base*light;
            // Ambient visibility and signed bend are baked across the welded
            // one-ring. Concave sockets stay dark even on a sun-facing normal.
            half ambient=lerp(.47,1.03,visibility)*(1-.395*recess);
            half wear=bevel*(.18+.82*key)*(.48+.52*metal);
            coat+=daylight*wear*.145;
            coat+=daylight*(.045+.095*metal)*glint*(.33+.67*smoothstep(.081,.51,lum));
            coat+=district*(.018+.047*sky)*(.43+.57*key);
            coat*=ambient*(.84+.16*smoothstep(.015,.26,i.height));
            coat*=1-.45*rim;
            coat+=district*rim*(.029+.105*sky)*visibility;
            coat*=1-.135*_Dim;
            half peak=max(coat.r,max(coat.g,coat.b));
            half hot=max(0,peak-.73);
            coat*=1-hot*hot/max(.001,peak*(.225+hot));
            #ifndef UNITY_COLORSPACE_GAMMA
            coat=GammaToLinearSpace(saturate(coat));
            #endif
            return coat+_Action.y*half3(.34,.128,.036);
        }

        half3 paint(Input i)
        {
            bool troop=_Gait>-.5;
            float2 dx=ddx(i.uv),dy=ddy(i.uv);
            half3 albedo;
            if(troop)
            {
                // Component-wise clamping can collapse both derivatives onto
                // one diagonal during a turn. Keep all six samples distinct
                // and within the narrow UV gutter at every camera distance.
                float2 u=dx*_MainTex_TexelSize.zw,v=dy*_MainTex_TexelSize.zw;
                float radius=clamp(.1768*sqrt(dot(u,u)+dot(v,v)),.42,1.68);
                float2 pixel=radius*abs(_MainTex_TexelSize.xy);
                float2 a=pixel*float2(1,0);
                float2 b=pixel*float2(.5,.8660254);
                float2 c=pixel*float2(-.5,.8660254);
                albedo=tex2Dlod(_MainTex,float4(i.uv,0,0)).rgb*.28;
                albedo+=.12*(tex2Dlod(_MainTex,float4(i.uv+a,0,0)).rgb+tex2Dlod(_MainTex,float4(i.uv-a,0,0)).rgb+
                             tex2Dlod(_MainTex,float4(i.uv+b,0,0)).rgb+tex2Dlod(_MainTex,float4(i.uv-b,0,0)).rgb+
                             tex2Dlod(_MainTex,float4(i.uv+c,0,0)).rgb+tex2Dlod(_MainTex,float4(i.uv-c,0,0)).rgb);
            }
            else
            {
                dx=clamp(dx*.22,-.0038,.0038);
                dy=clamp(dy*.22,-.0038,.0038);
                albedo=.25*(tex2D(_MainTex,i.uv+dx).rgb+tex2D(_MainTex,i.uv-dx).rgb+
                            tex2D(_MainTex,i.uv+dy).rgb+tex2D(_MainTex,i.uv-dy).rgb);
            }
            albedo*=_Color.rgb;
            #ifndef UNITY_COLORSPACE_GAMMA
            albedo=LinearToGammaSpace(albedo);
            #endif
            #ifdef CORIUM_EXHIBIT
            albedo=uniformPaint(albedo,i.height);
            #endif
            // Opposing interpolated facets may cancel on a tiny projected
            // triangle. A finite normal avoids sporadic hot pixels in motion.
            float3 nn=i.normal;
            half3 n=nn*rsqrt(max(1e-6,dot(nn,nn)));
            if(troop)return crewPaint(albedo,i,n);
            half light=dot(n,half3(-.428,.806,-.407))*.76+n.y*.24;
            half band=.166*smoothstep(-.38,-.26,light)+.21*smoothstep(.012,.142,light)
                +.19*smoothstep(.43,.57,light)+.103*smoothstep(.80,.91,light);
            half lum=dot(albedo,half3(.25,.62,.13));
            half tone=lerp(lum,floor(lum*13+.5)/13,.45);
            half3 lit=(albedo+(tone-lum))*(half3(.54,.58,.68)+band*half3(1.12,1.02,.84));
            half facing=abs(dot(n,UNITY_MATRIX_V[2].xyz));
            // A cool ink edge on the dark side; the top-facing rim catches
            // a narrow warm highlight. No camera-facing specular pinpricks.
            half edge=1-smoothstep(.045,.42,facing);
            lit*=1-.32*edge;
            lit+=half3(.17,.151,.106)*edge*smoothstep(.09,.64,light);
            #ifndef UNITY_COLORSPACE_GAMMA
            lit=GammaToLinearSpace(saturate(lit));
            #endif
            lit+=_Action.y*half3(.34,.128,.036);
            half weight=1-.32*_Dim;
            half rim=1-smoothstep(.06,.49,facing);
            half key=smoothstep(-.33,.84,dot(n,half3(-.43,.8,-.41)));
            half3 bounce=_CoriumDistrictLight.rgb*(.048+.143*rim)*(.65+.35*key)+half3(1,.95,.84)*.075*key;
            half3 coat=lit*weight;
            return coat*1.06+bounce*(1-coat)*weight;
        }
        half4 regular(Input i) : SV_Target { return half4(paint(i),1); }
        half4 overlap(Input i) : SV_Target { return half4(paint(i),lerp(.32,.16,_Dim)); }
        ENDCG

        Pass
        {
            ZWrite On
            ZTest LEqual
            // Test the elite silhouette (32) as before. Mark only fragments
            // surviving the depth test as occupied by an actor (64).
            Stencil { Ref 96 ReadMask 32 WriteMask 64 Comp NotEqual Pass Replace }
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
            ShadowOutput castVert(appdata_full v)
            {
                ShadowOutput o;
                v.vertex.xyz=poseVertex(v.vertex.xyz,v.color.a);
                TRANSFER_SHADOW_CASTER_NORMALOFFSET(o)
                return o;
            }
            float4 castFrag(ShadowOutput i) : SV_Target { SHADOW_CASTER_FRAGMENT(i) }
            ENDCG
        }
    }
}
