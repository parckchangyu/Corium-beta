Shader "CORIUM/V2/Territos"
{
    Properties
    {
        _MainTex ("Coastal paint", 2D) = "white" {}
        _ViewA ("Baked view", 2D) = "white" {}
        _ViewB ("Adjacent baked view", 2D) = "white" {}
        _Mineral ("Shared rock grain", 2D) = "gray" {}
        _RimSeconds ("Environment time", Float) = 0
        _Cells ("Mining and cover", 2D) = "black" {}
        _Region ("Region", Float) = 0
        _FieldClock ("Battle seconds", Float) = 0
        _TerrainTint ("Operation light", Vector) = (1,1,1,0)
        _Selection ("Selected cell", Vector) = (-1,-1,0,0)
        _StageGrid ("Grid radius, scale, projection, host", Vector) = (5,1,0,0)
        _Bearing ("Camera basis", Vector) = (1,0,0,1)
        _AxisA ("View axis", Vector) = (1,0,0,0)
        _AxisB ("Adjacent axis", Vector) = (0,1,0,0)
        _Blend ("View interpolation", Range(0,1)) = 0
    }
    SubShader
    {
        Tags {"Queue"="Geometry" "RenderType"="Opaque"}
        Pass
        {
            Tags {"LightMode"="ForwardBase"}
            Cull Off
            CGPROGRAM
            #pragma target 3.0
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile_fwdbase nolightmap nodynlightmap nodirlightmap novertexlight
            #include "UnityCG.cginc"
            #include "AutoLight.cginc"
            sampler2D _MainTex, _ViewA, _ViewB, _Cells;
            float4 _AxisA, _AxisB, _Bearing, _Selection;
            float _Region, _Blend, _FieldClock;
            float4 _TerrainTint, _StageGrid;
            struct v2f
            {
                float4 pos : SV_POSITION;
                float4 uv : TEXCOORD0;
                float2 tile : TEXCOORD1;
                float shade : TEXCOORD2;
                float2 grid : TEXCOORD4;
                SHADOW_COORDS(3)
            };
            float2 plate(float2 p,float2 axis,float datum)
            {
                float u=dot(p,float2(axis.y,-axis.x));
                float v=-dot(p,axis)*(23.0/42.0)+datum*.836725;
                return .5+float2(u/28.0,v/18.0);
            }
            sampler2D _Mineral;
            float _RimSeconds;
            // The Web player binds the full-resolution bed and contact
            // texture in the fragment pass. Put the traveling illumination
            // on the height mesh, upstream of that pass and its glyphs.
            float districtLight(float2 p)
            {
                float r=max(abs(p.x),abs(p.y));
                float edge=smoothstep(2.35,5.2,r);
                float reach=(.26+.74*edge)*(1.-smoothstep(5.3,6.7,r));
                float t=_RimSeconds;
                float2 uv=float2(.123*p.x-.07*p.y,.096*p.y+.032*p.x);
                float bed=tex2Dlod(_Mineral,float4(uv,0.,2.)).r;
                float variation=clamp(bed-.21,-.13,.21);
                float grade=.21*variation;
                if(_Region<.5)
                {
                    float sun=sin(1.39*p.y+.65*p.x-.24*t+.52*sin(.94*p.x+.19*t));
                    float lap=sin(4.3*p.y+2.9*p.x+t*.95+1.83*bed);
                    float curl=sin(5.8*p.x-2.4*p.y-t*.83+lap);
                    float wet=1.-smoothstep(.065,.62,abs(lap+curl));
                    grade+=.067*sun+.118*wet*edge;
                }
                else if(_Region<1.5)
                {
                    float dip=dot(p,float2(.36,.91))+.15*sin(p.x*1.52)+.46*bed;
                    float stone=sin(6.4*dip+.32*sin(4.7*p.x));
                    grade+=.079*stone+.04*smoothstep(.5,.96,stone);
                }
                else if(_Region<2.5)
                {
                    float branch=sin(2.9*p.y+1.56*p.x+.38*sin(t*.64+p.y));
                    float canopy=sin(3.75*p.x-.86*p.y+1.35*branch+bed*3.+.26*sin(t*.83+p.x));
                    grade+=.182*smoothstep(.36,1.58,canopy+branch+variation*3.)-.047;
                }
                else
                {
                    float ember=.5+.5*sin(t*1.63-1.9*length(p)+bed*5.);
                    grade+=.14*ember*smoothstep(.16,.38,bed)-.028;
                }
                return 1.+reach*grade;
            }
            v2f vert(appdata_base v)
            {
                v2f o;
                o.pos=UnityObjectToClipPos(v.vertex);
                o.tile=float2(v.vertex.x,-v.vertex.z);
                // Project each terrain fragment onto the flat picking datum.
                // This keeps work pads straight even on sculpted hills.
                o.grid=o.tile*_StageGrid.y-v.vertex.y*_StageGrid.z*_Bearing.zw;
                float2 baked=o.tile*.8;
                o.uv.xy=_Region<.5?v.texcoord.xy:plate(baked,_AxisA.xy,v.texcoord.x);
                o.uv.zw=plate(baked,_AxisB.xy,v.texcoord.x);
                o.shade=1+clamp(dot(v.normal,float3(-.36,0,-.29)),-.135,.135);
                o.shade*=districtLight(o.tile);
                TRANSFER_SHADOW(o);
                return o;
            }
            // Segmented mine numerals are painted on the actual ground. Basis
            // vectors rotate with the camera to keep all four labels upright.
            float glyph(float2 p,float digit)
            {
                if(digit<1.5)
                {
                    float stem=length(float2(p.x,max(0,abs(p.y)-.133)));
                    float baseLine=length(float2(max(0,abs(p.x)-.084),p.y-.133));
                    float2 q=p-float2(0,-.133);
                    return min(min(stem,baseLine),length(q-float2(-.82,.57)*clamp(dot(q,float2(-.82,.57)),0,.098)));
                }
                float d=length(float2(max(0,abs(p.x)-.083),p.y));
                if(abs(digit-4)>.1)
                    d=min(d,length(float2(max(0,abs(p.x)-.083),abs(p.y)-.133)));
                float sideTop=digit>=3.5?-.083:.083;
                float sideBottom=digit>=2.5?.083:-.083;
                d=min(d,length(float2(p.x-sideTop,max(0,abs(p.y+.0665)-.0665))));
                d=min(d,length(float2(p.x-sideBottom,max(0,abs(p.y-.0665)-.0665))));
                if(abs(digit-4)<.1)d=min(d,length(float2(p.x-.083,max(0,abs(p.y)-.133))));
                return d;
            }
            float3 zoneColor(float3 c,float2 p)
            {
                float r=max(abs(p.x),abs(p.y));
                float margin=smoothstep(4.8,7.9,r);
                float t=_FieldClock;
                if(_Region<.5) return c*float3(1.04,1,.96);
                if(_Region<1.5)
                {
                    float gust=.5+.5*sin(dot(p,float2(.7,1.53))-t*.52+sin(p.x*.75-t*.33));
                    c=lerp(c,float3(1,.57,.37),margin*(.025+.109*gust));
                }
                else if(_Region<2.5)
                {
                    float wave=sin(1.7*p.x+1.39*p.y+sin(t*.83+p.y));
                    float shafts=smoothstep(.39,1,wave)*(.5+.5*sin(t*.53+p.x));
                    c*=1+shafts*(.05+margin*.13);
                    c+=float3(.046,.012,.079)*smoothstep(.1,.37,c.b-max(c.g,c.r))*(.66+.33*sin(t+p.x));
                }
                else
                {
                    float lava=smoothstep(.14,.57,c.r-c.b)*smoothstep(4.82,5.57,r);
                    float flow=sin(p.x*3.1+p.y*7.2+t*2.6+.86*sin(p.y*11.9+t));
                    c+=lava*(.46+.29*flow+.24*sin(t*1.5-length(p)))*float3(.27,.118,.016);
                }
                return c*(1-.13*smoothstep(7,13,r));
            }

            float3 markings(float3 color,float2 p,float px)
            {
                float2 cell=floor(p+_StageGrid.x);
                float2 local=p-cell+_StageGrid.x-.5;
                float2 edge=.5-abs(local);
                // The browser already draws its original straight grid on #stage.
                if(_StageGrid.w<.5)
                {
                    float seam=1-smoothstep(.003,.9*px+.006,min(edge.x,edge.y));
                    color=lerp(color,float3(.065,.087,.13),seam*.31);
                    float gridJoint=1-smoothstep(.024,.044+px,max(edge.x,edge.y));
                    color=lerp(color,float3(.94,.87,.64),gridJoint*.48);
                    float border=5-max(abs(p.x),abs(p.y));
                    color=lerp(color,float3(.96,.84,.62),.47*(1-smoothstep(.01,.022+px,border)));
                }
                float4 stamp=tex2Dlod(_Cells,float4((cell+.5)*.1,0,0));
                float3 info=stamp.rgb;
                if(stamp.a>.05)
                {
                    float3 accent=stamp.a>.8?float3(1,.34,.22):stamp.a>.45?float3(.22,.87,1):float3(1,.82,.36);
                    float orderRim=1-smoothstep(.012,.022+px,abs(min(edge.x,edge.y)-.065));
                    color=lerp(color,accent,.24+.59*orderRim);
                }
                float d2=dot(local,local);
                color*=1-max(info.b,info.g)*.38*saturate(1.1-3.8*d2);
                color+=info.g*float3(.21,.03,.31)*saturate(1.08-3*d2);
                if(info.r>.001)
                {
                    float num=floor(info.r*255+.5);
                    float3 tint=num<1.5?float3(1,.866,.5):float3(.964,.928,1);
                    float2 q=abs(local);
                    float corners=abs(max(q.x,q.y)-.366)+max(0,.214-min(q.x,q.y));
                    float2 upright=float2(dot(local,_Bearing.xy),dot(local,_Bearing.zw)*.58);
                    float letter=glyph(upright,num);
                    float lineDist=min(letter,corners+.011);
                    color=lerp(color,float3(.123,.064,.18),.88*(1-smoothstep(.032,.046+px,lineDist)));
                    color=lerp(color,tint,1-smoothstep(.012,.022+px*.59,lineDist));
                }
                if(all(cell==_Selection.xy))
                {
                    float pulse=.5+.5*sin(_FieldClock*5);
                    float rim=abs(min(edge.x,edge.y)-.045);
                    float corners=1-smoothstep(.19,.25,max(edge.x,edge.y));
                    float stripe=1-smoothstep(.018+corners*.02,.024+px+corners*.022,rim);
                    color=lerp(color,float3(.25,1,.91),saturate(.19+.085*pulse+stripe*.79));
                }
                return color;
            }
            fixed4 frag(v2f i) : SV_Target
            {
                float3 c;
                if(_Region<.5)c=tex2D(_MainTex,i.uv.xy).rgb;
                else c=lerp(tex2D(_ViewA,i.uv.xy).rgb,tex2D(_ViewB,i.uv.zw).rgb,_Blend);
                #ifndef UNITY_COLORSPACE_GAMMA
                c=LinearToGammaSpace(c);
                #endif
                c=zoneColor(c,i.tile)*i.shade*_TerrainTint.rgb;
                c*=lerp(.46,1.0,SHADOW_ATTENUATION(i));
                float pixelScale=clamp(length(ddx(i.grid)),.005,.066);
                if(max(abs(i.grid.x),abs(i.grid.y))<_StageGrid.x)c=markings(c,i.grid,pixelScale);
                #ifndef UNITY_COLORSPACE_GAMMA
                c=GammaToLinearSpace(saturate(c));
                #endif
                return fixed4(c,1);
            }
            ENDCG
        }
    }
}
