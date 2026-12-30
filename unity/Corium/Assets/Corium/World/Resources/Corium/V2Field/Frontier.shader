Shader "CORIUM/V2/DistrictFrontier"
{
    Properties
    {
        _Mineral ("Cliff strata",2D) = "gray" {}
        _District ("District",Float) = 0
        _RimSeconds ("Environment seconds",Float) = 0
        _RimLights ("Catch lights",Float) = 1
        _RimProjection ("Board projection",Vector) = (1,1,0,0)
        _RimBounce ("Underlight",Vector) = (.08,.54,.55,0)
        _DockA ("First carrier",Vector) = (100,100,1,1)
        _DockB ("Second carrier",Vector) = (100,100,1,1)
        _KeelA ("First bearing",Vector) = (1,0,0,0)
        _KeelB ("Second bearing",Vector) = (1,0,0,0)
    }
    SubShader
    {
        Tags { "Queue"="Transparent-80" "RenderType"="Transparent" "DisableBatching"="True" }
        Pass
        {
            Cull Off
            Blend SrcAlpha OneMinusSrcAlpha
            ZWrite On
            ZTest LEqual
            // The compressed rock wall is in front of the terrain plate.
            // Leave visible fighters, elite rims and hulls untouched, even
            // when a tall unit's head projects beyond the 10×10 square.
            Stencil { Ref 0 ReadMask 96 WriteMask 0 Comp Equal }
            CGPROGRAM
            #pragma target 3.0
            #pragma vertex vert
            #pragma fragment frag
            #include "UnityCG.cginc"

            sampler2D _Mineral;
            float4 _DockA,_DockB,_KeelA,_KeelB,_RimProjection,_RimBounce;
            float _RimSeconds,_District,_RimLights;
            struct v2f
            {
                float4 pos : SV_POSITION;
                float3 paint : COLOR0;
                float3 world : TEXCOORD0;
                float2 plane : TEXCOORD1;
                float tag : TEXCOORD2;
            };

            float2 turn(float2 p,float radians)
            {
                float s=sin(radians),c=cos(radians);
                return float2(c*p.x-s*p.y,s*p.x+c*p.y);
            }
            float3 firefly(float seed,float t)
            {
                float a=seed*68.;
                return float3(.18*cos(a+t*1.18),.16*sin(a+t*1.53),.19*cos(a-t*.86));
            }
            float3 billboard(float2 uv,float scale)
            {
                float3 eye=normalize(float3(_RimProjection.x,1.,_RimProjection.y));
                float3 right=normalize(float3(eye.z,0.,-eye.x));
                float3 up=cross(eye,right);
                return scale*(right*uv.x+up*uv.y+eye*.51);
            }
            // This emitter is defined on the picking plane rather than in
            // screen coordinates, so the halo follows pan, pinch and orbit.
            float sparkAge(float j)
            {
                float rate=_District>2.5?.32:(_District>1.5?.12:.18);
                return frac(j*.618034+_RimSeconds*rate);
            }
            float3 animateRim(float3 p,float k,float3 paint)
            {
                float t=_RimSeconds;
                if(k<.5)return p;
                if(k>19.99)
                {
                    float j=round((k-20.)*64.);
                    float age=sparkAge(j);
                    float dir=j-floor(j/8.)*8.;
                    float a=age*(_District>=1.5&&_District<2.5?.27:.73)+.19*sin(j*2.39996+t);
                    float b=.13*cos(j*2.39996+t*1.32);
                    p.xz+=sign(p.xz)*(dir<4.?float2(a,b):float2(b,a));
                    float size=(.84+.53*sin(j))*(_District>2.5?.96:1.36)*.043;
                    p+=billboard(2.*paint.xy-1.,size);
                }
                else if(k>14.99)
                {
                    p+=billboard(2.*paint.xy-1.,paint.z);
                    if(k>=18.)p+=firefly(k-18.,t);
                }
                else if(k>13.5)p.y+=.066*sin(t*1.72);
                else if(k>12.5)
                {
                    float2 pivot=float2(-6.05,4.96);
                    p.xz=pivot+turn(p.xz-pivot,-.88*t);
                }
                else if(k>9.5&&k<10.99)p+=firefly(k-10.,t);
                else if(k>8.5&&k<9.5)p.y+=.51*sin(t*.77);
                else if(k>7.99&&k<8.5)
                {
                    // The spoke, every tooth and the cap rotate on the
                    // same axle. Deflecting each vertex would squash it.
                    float3 axle=float3(-5.56,1.77,5.78);
                    float3 right=float3(.70710678,0.,-.70710678);
                    float3 rel=p-axle;
                    float2 xy=float2(dot(rel,right),rel.y);
                    float2 delta=turn(xy,.68*t)-xy;
                    p+=right*delta.x+float3(0.,delta.y,0.);
                }
                else if(k>=6.&&k<7.99)
                {
                    float age=frac(t*.54+k);
                    p.y+=.89*age;
                    p.xz+=float2(.14*age+.063*sin(7.*age+k),.086*age);
                }
                else if(k==1.)
                {
                    float gust=sin(t*1.56+dot(p.xz,float2(1.13,.63)));
                    float tip=clamp(p.y+.12,0.,1.3);
                    p.x+=tip*(.039*gust+.011*sin(t*3.32+p.z*4.3));
                    p.z+=.016*tip*sin(t*1.31+p.x);
                }
                else if(k==3.)p.y+=.066*sin(t*1.54+sign(p.z)*1.9+sign(p.x)*.8);
                else if(k==4.)
                {
                    float phase=t*1.84+dot(p.xz,float2(2.7,1.81));
                    p.xz+=sign(p.xz)*.058*sin(phase);
                    p.y+=.017*cos(phase);
                }
                return p;
            }

            v2f vert(appdata_full v)
            {
                v2f o;
                float k=v.texcoord.x;
                float3 p=animateRim(float3(v.vertex.x,v.vertex.y,-v.vertex.z),k,v.color.rgb);
                o.plane=p.xz-_RimProjection.xy*p.y;
                o.paint=v.color.rgb;
                o.world=p;
                o.tag=k;
                // Painted terrain extends out to the horizon. Reserve a
                // shallow depth band for the silhouette so its lower wall
                // stays visible below the datum. Orthographic XY is unchanged.
                float3 eye=UnityObjectToViewPos(float3(p.x,p.y,-p.z));
                eye.z=eye.z*.126-1.;
                o.pos=mul(UNITY_MATRIX_P,float4(eye,1.));
                return o;
            }

            float clearOf(float2 plane,float4 h,float2 axis)
            {
                float2 gap=plane-h.xy;
                float2 q=abs(float2(dot(gap,axis),dot(gap,float2(-axis.y,axis.x))))/h.zw;
                return lerp(max(q.x,q.y),length(q),.34);
            }
            float grain(float3 p)
            {
                p=frac(p*float3(.1031,.1030,.0973));
                p+=dot(p,p.yxz+33.33);
                return frac((p.x+p.y)*p.z);
            }

            float4 catchLight(float2 uv,float k)
            {
                if(_RimLights<.5)discard;
                float j=round((k-20.)*64.);
                float age=sparkAge(j);
                float alpha=sin(age*UNITY_PI);
                float3 color=_District<.5?float3(.63,.996,.96):_District<1.5?float3(1.,.88,.66):
                    _District<2.5?float3(.89,1.,.62):float3(1.,.67,.28);
                if(_District>2.5)uv.y*=.5;
                float core=1.-smoothstep(.12,.40,length(uv));
                float halo=1.-smoothstep(.23,1.,length(uv));
                float flare=fmod(j,3.)<.5&&alpha>.79?1.-smoothstep(0.,.15,min(abs(uv.x),abs(uv.y))):0.;
                float a=alpha*alpha*saturate(.77*core+.19*halo+.60*flare*halo);
                if(a<.035)discard;
                return float4(color,a);
            }

            // Negative material codes carry the cliff normal and flow layer.
            float4 coast(float3 world,float3 pigment,float kind,float ships,float gap)
            {
                float side=fmod(floor(-kind+.5)-1.,4.);
                float2 normal=side<.5 ? float2(1.,0.) : side<1.5 ? float2(0.,1.) :
                            side<2.5 ? float2(-1.,0.) : float2(0.,-1.);
                if(dot(normal,_RimProjection.xy)<=.001)discard;
                // Guard both carrier projections including the level shelf
                // beneath a hull during approach, recoil and transit.
                float dock=smoothstep(.90,1.055,ships);
                if(dock<.01)discard;
                float w=dot(world.xz,float2(1.,1.)),d=-world.y;
                if(kind< -4.5){
                  float glint=sin(w*22.+sin(w*7.5)+_RimSeconds*2.1);
                  float3 flow=pigment;
                  float density=dock;
                  if(kind< -12.5){
                    float foam=sin(w*8.4+_RimSeconds*1.94+.6*sin(w*12.3-_RimSeconds));
                    density*=.47+.36*foam;
                    flow+=float3(.16,.135,.086)*max(glint,0.);
                  }else if(kind< -8.5){
                    float speed=_District>2.5?2.7:9.6;
                    float pulse=sin(sqrt(max(.001,d))*17.-speed*_RimSeconds+1.35*sin(13.*w));
                    float core=smoothstep(.19,.96,.65*pulse+.49*glint);
                    flow+=_District>2.5?float3(.39,.27,.035)*core:float3(.39,.41,.44)*core;
                    density*=_District>2.5?.97:.78+.16*pulse;
                  }else{
                    flow+=float3(.35,.42,.34)*smoothstep(.89,1.,glint)*smoothstep(.19,.69,pigment.g);
                  }
                  return float4(flow,density);
                }
                float2 uv=float2(.49*w,.84*d+.068*sin(w*2.2));
                float rock=sqrt(tex2D(_Mineral,uv).r);
                float pores=grain(floor(world*float3(24.,49.,24.)));
                float split=sin(d*36.+.93*sin(w*5.+rock)+sin(w*.83)*3.2+rock);
                float3 stone=pigment*(.703+.58*rock+.074*pores+.062*split);
                float tide=.5+.5*sin(5.1*w+1.45*_RimSeconds+1.74*sin(3.18*w-_RimSeconds*.77));
                float band=smoothstep(.81,1.38,d+.057*tide);
                float stratum=smoothstep(.84,.993,split);
                stone+=float3(.054,.043,.032)*stratum*rock;
                float ledge=smoothstep(.36,.93,rock+.14*split+.08*pores);
                stone*=.91+.18*ledge-.28*smoothstep(.46,1.15,d);
                stone+=float3(.052,.063,.082)*(1.-ledge)*smoothstep(.42,1.13,d);
                if(_District<.5){
                  float breaker=smoothstep(.7,1.,.65*tide+.55*rock);
                  stone+=float3(.014,.31,.34)*band*(.38+.83*tide);
                  stone+=float3(.38,.52,.5)*breaker*band*band;
                  float kelp=smoothstep(.53,.84,rock+.18*sin(8.43*w)-d*.37);
                  stone=lerp(stone,float3(.191,.323,.18)*(.51+.72*rock),.53*kelp);
                  float spray=1.-smoothstep(.014,.087,abs(d-.982-.09*tide-.078*rock));
                  stone+=float3(.31,.65,.63)*spray*breaker;
                }else if(_District<1.5){
                  float ore=smoothstep(.52,.82,rock)*smoothstep(.28,.64,d);
                  float seam=.5+.5*sin(51.*d+1.83*w+6.*rock+2.1*sin(w*1.7));
                  stone*=.87+.183*seam;
                  stone+=float3(.21,.113,.053)*stratum*(.42+ore);
                  stone+=float3(.12,.41,.45)*ore*stratum*(.75+.25*tide);
                }else if(_District<2.5){
                  float hanging=sin(13.8*w+.74*sin(4.8*d+w*2.2));
                  float moss=smoothstep(.22,.75,rock+.18*hanging-d*.67);
                  float root=smoothstep(.905,.99,hanging)*(1.-smoothstep(.23,.81,d+.23*sin(3.8*w)));
                  stone=lerp(stone,float3(.24,.432,.115)*(.64+rock),.82*moss);
                  stone=lerp(stone,float3(.144,.193,.062)+float3(.08,.13,.02)*rock,.68*root);
                  stone+=_RimBounce.xyz*band*(.58+.39*tide);
                }else{
                  float fire=smoothstep(.45,.82,rock+.21*tide)*smoothstep(.25,.91,d);
                  float fissure=1.-smoothstep(.006,.079,abs(sin(3.04*w+rock+d*.46+.08*split)));
                  stone+=float3(1.,.24,.018)*(fire*(.49*stratum+fissure)+band*(.45+fire));
                  stone+=float3(.4,.38,.04)*band*fire;
                }
                float edgeAA=smoothstep(.0,.16,gap);
                return float4(stone,dock*edgeAA);
            }

            float4 detail(float3 world,float3 pigment,float kind,float ships,float gap)
            {
              float3 c=pigment;
              float opacity=1.;
              float n=grain(floor(world*float3(11.,24.,11.)))*.055-.026;
              float seam=sin(16.*world.y+world.z*1.7+sin(world.x*3.));

              if(kind>7.99){
                if(kind>14.99){
                  float2 uv=pigment.xy*2.-1.;
                  float d=dot(uv,uv);
                  if(d>=1.)discard;
                  float light=1.-sqrt(d);
                  float pulse=.88+.12*cos(_RimSeconds*1.77);
                  c=kind<15.5?float3(.31,1.,.96):kind<16.5?float3(1.,.84,.51):
                    kind<17.5?float3(1.,.43,.09):float3(.87,1.,.43);
                  if(kind>=18.)pulse=.57+.43*sin(_RimSeconds*2.6+(kind-8.)*131.);
                  opacity=light*light*pulse*.75;
                  if(kind<15.5){
                    float ray=.5+.5*cos(_RimSeconds*1.34);
                    opacity+=.31*ray*light*(1.-smoothstep(.0,.068,abs(uv.y)));
                  }
                }else if(kind<9.5){
                  float glint=sin(_RimSeconds*1.28+world.y*4.4+world.x*2.3);
                  c*=1.05+.17*pow(max(0.,glint),6.);
                }else if(kind<10.99){
                  float flash=.5+.5*sin(_RimSeconds*2.6+kind*131.);
                  c+=float3(.16,.22,.06)*flash;
                  opacity=.21+.79*flash;
                }else if(kind<11.5){
                  c+=float3(.21,.19,.12)*(.72+.28*cos(_RimSeconds*1.62+world.y*2.6));
                }else if(kind<12.5){
                  opacity=.43+.18*cos(_RimSeconds*2.);
                }else if(kind<13.5){
                  c+=float3(.25,.16,.06)*max(0.,sin(world.x*4.-_RimSeconds*2.));
                }else{
                  c+=float3(.41,.30,.11)*(.45+.55*sin(world.y*6.-_RimSeconds*2.4));
                }
              }else if(kind<.5){
                float2 uv=float2(dot(world.xz,float2(.48,-.36)),.28*(world.z+world.x)+world.y*.43);
                float textureLight=sqrt(tex2D(_Mineral,uv).r);
                c*=.72+.61*textureLight+n+.062*seam;
                c+=float3(.084,.045,.014)*max(0.,sin(world.x*1.73-world.z*.65+world.y*1.7))*.9;
                c+=float3(.04,.038,.039)*smoothstep(.92,1.,seam);
              }else if(kind<1.5){
                c*=1.+.06*sin(dot(world.xz,float2(.5,1.3))+_RimSeconds)+n;
              }else if(kind>=6.){
                float age=frac(_RimSeconds*.54+kind);
                opacity=sin(age*3.141593);
                c*=1.32-.53*age;
              }else if(kind>5.35){
                // Eroded limestone, iron seams, moss and columnar basalt.
                float2 uv=world.xz*float2(.71,.65)+world.y*float2(.31,.92);
                float weather=sqrt(tex2D(_Mineral,uv).r);
                float3 edgeN=cross(ddx(world),ddy(world));
                edgeN*=rsqrt(max(1.e-14,dot(edgeN,edgeN)));
                float crown=abs(edgeN.y);
                c*=.64+.51*weather+n+.14*crown+.043*seam;
                c+=float3(.043,.055,.056)*(1.-crown);
              }else if(kind>4.5){
                // Stationary joinery, metal and ore. Only the exposed top
                // edges catch light, never animate the opacity of a beam.
                float brass=smoothstep(.24,.62,pigment.r-pigment.b);
                float facet=smoothstep(.66,.94,pigment.r);
                c*=1.+n+.045*seam;
                c+=float3(.124,.095,.043)*brass*facet;
              }else if(kind>3.5){
                opacity=.68+.26*sin(_RimSeconds*1.84+dot(world.xz,float2(2.7,1.81)));
                c*=1.14;
              }else{
                float t=_RimSeconds*(kind>2.5?3.6:1.8);
                float spark=.5+.5*sin(t+world.y*6.+dot(world.xz,float2(1.4,2.7)));
                c+=spark*spark*float3(.18,.104,.043);
              }
              float foot=smoothstep(-.32,.12,world.y+.036*seam);
              if(kind>3.5&&kind<4.5&&world.y<-.15)foot=max(foot,.54);
              float air=smoothstep(6.6,10.2,max(abs(world.x),abs(world.z)));
              // Colour reflected by surf, ferric dust, moss or lava, strongest on
              // the exposed underside and kept off the playable ground.
              float rimLight=(.6+.4*sin(world.z*3.3+world.y+.86*_RimSeconds))*(1.-smoothstep(-.83,.58,world.y));
              c+=_RimBounce.xyz*rimLight*.37;
              c+=float3(.08,.13,.14)*(1.-foot);
              c*=.67+.33*smoothstep(-.08,.45,world.y);
              c=lerp(c,float3(.081,.123,.218),air*.52);
              float alpha=opacity*smoothstep(.012,.116,gap)*smoothstep(1.,1.32,ships)*foot;
              if(alpha<.025)discard;
              return float4(c,alpha);
            }

            float4 frag(v2f i) : SV_Target
            {
                float gap=max(abs(i.plane.x),abs(i.plane.y))-5.;
                if(gap<.012)discard;
                float ships=min(clearOf(i.plane,_DockA,_KeelA.xy),clearOf(i.plane,_DockB,_KeelB.xy));
                if(i.tag<-.5)return coast(i.world,i.paint,i.tag,ships,gap);
                if(ships<1.)discard;
                if(i.tag>19.99)return catchLight(i.paint.xy*2.-1.,i.tag);
                return detail(i.world,i.paint,i.tag,ships,gap);
            }
            ENDCG
        }
    }
}
