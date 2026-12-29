Shader "CORIUM/V2/Weather"
{
    Properties
    {
        _Region ("District",Float) = 0
        _Wind ("Wind XY, speed, phase",Vector) = (1,0,1,0)
        _FieldClock ("Battle seconds",Float) = 0
    }
    SubShader
    {
        Tags { "Queue"="Transparent-40" "RenderType"="Transparent" "DisableBatching"="True" }
        Pass
        {
            ZWrite Off
            Cull Off
            Blend SrcAlpha OneMinusSrcAlpha
            CGPROGRAM
            #pragma target 3.0
            #pragma vertex vert
            #pragma fragment frag
            #include "UnityCG.cginc"

            float4 _Wind;
            float _FieldClock, _Region;
            struct v2f { float4 pos : SV_POSITION; half4 col : COLOR0; };

            v2f vert(appdata_full v)
            {
                v2f o;
                float t=_FieldClock;
                float3 p=v.vertex.xyz;
                float3 d=v.normal;
                float phase=v.texcoord.x;
                float speed=_Wind.z;
                half4 tint=v.color;
                if(_Region<.5)
                {
                    // Terns follow one tangent; a brief series of wingbeats
                    // alternates with a longer glide in the coastal updraft.
                    float a=phase+t*(.083+.025*speed);
                    float2 radial=float2(sin(a),cos(a));
                    float2 tangent=float2(radial.y,-radial.x);
                    float beats=smoothstep(-.09,.6,cos(1.4*t+phase*3.0));
                    float stroke=sin(14.2*t+phase*11.0)*beats;
                    d.y+=v.texcoord.y*(stroke*.117+.016);
                    float3 center=float3(radial.x*p.x,p.y+.117*sin(2.7*a+t),radial.y*p.x);
                    p=center+float3(radial.x*d.x+tangent.x*d.z,d.y,radial.y*d.x+tangent.y*d.z);
                }
                else
                {
                    float seed=frac(phase*43.87);
                    float rate=_Region<1.5?.21:(_Region<2.5?.124:.46);
                    float life=frac(phase+t*rate*(.7+.47*seed)*(.6+.4*speed));
                    float turn=6.2831853*(life+seed);
                    float2 side=float2(_Wind.y,-_Wind.x);
                    tint.a*=saturate(6.0*min(life,1.0-life));
                    if(_Region<1.5)
                    {
                        p.xz+=_Wind.xy*((life-.5)*3.4*speed+d.x);
                        p.xz+=side*(.12*sin(turn)+d.y*.78);
                        p.y+=.24*sin(3.141593*life)+d.y;
                    }
                    else if(_Region<2.5)
                    {
                        float tilt=turn*1.8;
                        float2 axis=float2(sin(turn),cos(turn));
                        p.xz+=_Wind.xy*((life-.5)*1.85*speed)+side*(.17*sin(turn*2.0));
                        p.xz+=axis*d.z+float2(axis.y,-axis.x)*d.x*cos(tilt);
                        p.y+=(1.0-life)*1.6+.09*sin(turn*2.3)+d.x*sin(tilt)+d.y;
                        tint.a*=.91;
                    }
                    else
                    {
                        p.y+=life*(1.3+seed*1.56)+d.y;
                        p.xz+=_Wind.xy*life*life*speed*.72+side*(.11*sin(turn*1.38));
                        p.xz+=float2(UNITY_MATRIX_MV[0][0],UNITY_MATRIX_MV[0][2])*d.x;
                        tint.gb*=1.0-.75*life;
                    }
                }
                // Leave actors and targeting cues clear, even while orbiting.
                float margin=max(abs(p.x),abs(p.z))-1.48*max(0.0,p.y);
                tint.a*=smoothstep(5.23,6.23,margin);
                o.pos=UnityObjectToClipPos(float4(p,1.0));
                #ifndef UNITY_COLORSPACE_GAMMA
                tint.rgb=GammaToLinearSpace(tint.rgb);
                #endif
                o.col=tint;
                return o;
            }
            fixed4 frag(v2f i) : SV_Target { return i.col; }
            ENDCG
        }
    }
}
