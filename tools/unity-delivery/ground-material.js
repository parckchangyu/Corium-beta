// Vertex and fragment edits apply only to the approved Unity materials.
// The tenth cell still ends at 5. Only extend the last strip of sand, so
// waves and rocks can follow the painting beyond the movable part of the map.
function coriumShoreSource(s){
  if(!s.includes('void main()')||!s.includes('vs_TEXCOORD4')||
     !s.includes('in highp vec4 in_POSITION0;')||!s.includes('_StageGrid')||
     !s.includes('_AxisA')||!s.includes('in_POSITION0.xzxz'))return s;
  const at=s.indexOf('{',s.indexOf('void main()'))+1;
  return s.slice(0,at)+`
    vec4 tidalPoint=in_POSITION0;
    if(_Region<.5){
      vec2 lip=step(vec2(4.99),abs(tidalPoint.xz));
      tidalPoint.xz+=sign(tidalPoint.xz)*lip*9.;
    }
    `+s.slice(at).replaceAll('in_POSITION0','tidalPoint');
}
// Retain native ore, interactive boulders and their shading. Retire the
// legacy perimeter meshes in favour of the new sculpted outcrops.
function coriumRimSource(s,stage){
  // Battlefield.Reveal shrinks the root of an obstructing mine to 55%
  // and a boulder to 44%. The shipped player also sends the inverse scale
  // to its lighting pass. Restore the same vertical axis for the surface,
  // normals and depth caster before projection. Do not change any other
  // transform, terrain relief, wind animation or crystal emission.
  const detail=s.includes('_FieldClock')&&s.includes('_Wind')&&s.includes('_Bounce')&&
    s.includes('out mediump vec3 vs_COLOR0;');
  const shadow=s.includes('unity_LightShadowBias')&&!s.includes('_Gait');
  const up='hlslcc_mtx4x4unity_ObjectToWorld[1]',normal='hlslcc_mtx4x4unity_WorldToObject[1]';
  if((detail||shadow)&&s.includes('in highp vec4 in_POSITION0;')&&s.includes(up)&&
     s.includes(normal)&&!s.includes('coriumUpright')){
    return s.replace(/(void main\(\)\s*\{)([\s\S]*)$/,(_,head,body)=>head+`
    ${detail&&stage>=1&&stage<=5?`
    // Only the origin-centred scatter batch can re-roll loose stones when
    // cover is destroyed. Keep grass and every individual rock and deposit.
    if(length(hlslcc_mtx4x4unity_ObjectToWorld[3].xz)<.001 &&
       abs(in_COLOR0.r*.841-in_COLOR0.g)<.012 && abs(in_COLOR0.r*.644-in_COLOR0.b)<.012){
      gl_Position=vec4(2.,2.,2.,1.);return;
    }`:''}
    vec4 coriumUpright=${up};
    vec4 coriumNormal=${normal};
    // The generic shadow pass is shared. Restrict this correction to an
    // upright, unrotated prop at the centre of a legal 10 by 10 cell.
    vec2 cell=hlslcc_mtx4x4unity_ObjectToWorld[3].xz+vec2(4.5);
    if(coriumUpright.y>=.4399 && coriumUpright.y<1.0 &&
       all(lessThanEqual(abs(cell-vec2(4.5)),vec2(4.501))) &&
       all(lessThan(abs(cell-floor(cell+.5)),vec2(.001))) &&
       all(lessThan(abs(hlslcc_mtx4x4unity_ObjectToWorld[0].xyz-vec3(1,0,0)),vec3(.0001))) &&
       all(lessThan(abs(hlslcc_mtx4x4unity_ObjectToWorld[2].xyz-vec3(0,0,1)),vec3(.0001))) &&
       all(lessThan(abs(coriumUpright.xz),vec2(.0001)))){
        coriumUpright.y=1.;
        coriumNormal.y=1.;
    }`+body.replaceAll(up,'coriumUpright').replaceAll(normal,'coriumNormal'));
  }
  if(!s.includes('0.00100000005<vs_TEXCOORD1.x;')||
     !s.includes('vs_COLOR0.xyz')||!s.includes('vs_TEXCOORD0.xyz * vec3(18.0'))return s;
  return s.replace(/void main\(\)\s*\{/,`void main(){
    if(max(abs(vs_TEXCOORD0.x),abs(vs_TEXCOORD0.z))>4.995)discard;`)
    .replace('SV_Target0.w = 1.0;',`
    vec3 geology=SV_Target0.rgb;
    vec3 at=vs_TEXCOORD0.xyz;
    float violet=smoothstep(.055,.24,geology.b-geology.g)*smoothstep(.24,.54,geology.b);
    float stratum=sin(27.*at.y+2.4*at.x+sin(5.1*at.z+at.x));
    float highFace=smoothstep(.06,.51,at.y);
    float glint=smoothstep(.81,.985,stratum);
    vec3 slate=geology*(.86+.25*highFace+.067*stratum)+vec3(.051,.037,.025)*glint;
    vec3 prism=geology*vec3(.99,.89,1.13)+vec3(.145,.152,.21)*highFace;
    prism+=vec3(.22,.25,.29)*smoothstep(.53,.91,geology.g+glint*.22);
    SV_Target0.rgb=mix(slate,prism,violet);
    SV_Target0.w = 1.0;`);
}
// All troop vertices share a continuous rest-space frame, including the
// boundaries between UV islands. Move the shadow and both colour passes by
// the same amount. A foot advances only on the positive half of its lift.
function coriumStrideSource(s){
  const anchor='_Size.xyz * u_xlat4.xyz + in_POSITION0.xyz;';
  if(!s.includes(anchor)||!s.includes('in highp vec4 in_POSITION0;')||
     !s.includes('hlslcc_mtx4x4unity_ObjectToWorld[4]')||
     !s.includes('_Gait')||!s.includes('_Travel')||!s.includes('_Style')||!s.includes('_Step'))return s;
  const color=s.includes('out highp vec3 vs_TEXCOORD1;')&&s.includes('_Badge');
  const pos=s.indexOf('u_xlat',s.lastIndexOf('\n',s.indexOf(anchor)));
  if(pos<0)return s;
  const code=`
        if(_Gait<.5){
          float width=abs(rest.x);
          // Blend across the upper legs more gradually than at the soles.
          float span=.126+.076*smoothstep(.055,.15,rest.y);
          float side=2.*smoothstep(-span,span,rest.x)-1.;
          float arm=smoothstep(.12,.32,width)*smoothstep(.15,.42,rest.y)*(1.-smoothstep(.73,.94,rest.y));
          float legs=(1.-arm)*(1.-smoothstep(.22,.49,rest.y))*smoothstep(.004,.116,width);
          float upper=1.-smoothstep(.17,.45,rest.y);
          // Subtract the lateral head shear. Rotate a bounded angle
          // around the neck so opposite sides of a helmet turn together.
          float head=(1.-arm-legs)*smoothstep(.739,.886,rest.y);
          float yaw=.36*_Step.z*inversesqrt(.63+_Step.z*_Step.z);
          float bend=-.5*yaw*yaw;
          u_xlat4.x+=head*((rest.z-.03)*(yaw-_Step.z)+rest.x*bend);
          u_xlat4.z+=head*((rest.z-.03)*bend-rest.x*yaw);
          float advance=_Step.x*side;
          float flight=max(0.,_Travel.x*side);
          float lift=flight*flight*(2.-flight);
          float knee=1.-smoothstep(.06,.23,abs(rest.y-.225));
          float heel=clamp(.95-.53*rest.z,.73,1.16);
          // Remove the original sharp split and large, depth-dependent arm
          // swing, retaining mining, aiming, recoil and repair in full.
          float oldSwing=-.21*sign(rest.x)*_Step.x;
          float change=-.115*advance-oldSwing;
          u_xlat4.y+=arm*rest.z*change;
          u_xlat4.z+=arm*(.695-rest.y)*change;
          u_xlat4.x-=.016*arm*sign(rest.x)*_Step.y;
          u_xlat4.z-=legs*(.47-rest.y)*.49*sign(rest.x)*_Step.x;
          u_xlat4.y-=legs*.105*max(0.,sign(rest.x)*_Travel.x);
          // Unity caps depth separately for each tier. Use the fitted
          // dimensions in cells, not the aspect of the source GLB. A
          // triangular step covers four reaches in one gait cycle.
          float fittedHeight=length(hlslcc_mtx4x4unity_ObjectToWorld[1].xyz)*_Size.y;
          float fittedDepth=length(hlslcc_mtx4x4unity_ObjectToWorld[2].xyz)*_Size.z;
          float rank=clamp((fittedHeight-.6696)/.3024,0.,2.);
          float mass=(1.+.13*rank)*(1.+.1*_Step.w);
          float reach=clamp(.109*sqrt(mass)/max(.001,fittedDepth),.105,.39);
          // Keep the original limb mask for subtracting Unity's movement
          // above. The new signed stride already eases across the midline.
          legs=(1.-arm)*(1.-smoothstep(.22,.49,rest.y));
          u_xlat4.z+=legs*reach*((.33+.67*upper)*advance+.26*knee*lift);
          u_xlat4.y+=legs*(.055*lift*heel+.010*advance*advance*upper);
        }else if(_Gait<1.5){
          // On broad beasts, a hard split through the belly pulls the
          // two diagonal pairs apart. Redistribute only the stride and
          // lift, preserving recoil, mining, tail and spine displacement.
          float h=max(.001,length(hlslcc_mtx4x4unity_ObjectToWorld[1].xyz)*_Size.y);
          float d=max(.001,length(hlslcc_mtx4x4unity_ObjectToWorld[2].xyz)*_Size.z);
          float broad=smoothstep(.83,1.05,d/h);
          float compact=1.-smoothstep(.52,.767,d);
          float reach=clamp(.156/d,.165,.235);
          float sx=.085+.031*broad*compact;
          float sz=.098+.044*compact+.026*broad+.014*compact*broad
            -.021*(1.-smoothstep(.05,.14,rest.y))*smoothstep(.70,.76,d)*(1.-smoothstep(.8,.91,d));
          float lower=1.-smoothstep(.16,.47,rest.y);
          float oldPair=lower*smoothstep(.018,.13,abs(rest.x))*sign(rest.x)*(1.-2.*smoothstep(-.109,.109,rest.z));
          // The Black Comet packs shift the saddle behind the limb centre.
          float split=rest.z+.028*_Style.z;
          float pair=lower*sign(-rest.x*split)*min(1.,min(abs(rest.x)/sx,abs(split)/sz));
          u_xlat4.z+=_Step.x*(reach*pair-.196*oldPair);
          u_xlat4.y+=.107*(max(0.,pair*_Travel.x)-max(0.,oldPair*_Travel.x));
        }
        `;
  return (s.slice(0,pos)+code+s.slice(pos)).replace(/void main\(\)\s*\{/, `
${color?'out highp vec3 coriumLocal;':''}
void main(){
    vec3 rest=_Gait<-.5?vec3(0.):(in_POSITION0.xyz-_Center.xyz)/max(_Size.xyz,vec3(.00001))+vec3(0.,.5,0.);
    ${color?'coriumLocal=rest;':''}`);
}
// Troopers and elites share a Unity program. Keep elite lighting, grading,
// opacity and hit feedback untouched. Troop GLBs have their own painted UV
// islands for equipment, insignia and faces. Sample inside them, even at
// distance, instead of assigning a material by height on the model.
function coriumEnamel(s){
  const point='u_xlat0.xyz = u_xlat0.xyz * u_xlat16_3.xyz;';
  if(!s.includes(point)||!s.includes('_Gait')||s.includes('in highp vec3 coriumLocal;'))return s;
  return s.replace('void main()',`
uniform mediump vec4 _Style;
in highp vec3 coriumLocal;
vec3 enamel(vec3 base){
  // Bound the footprint at atlas seams. LOD 0 is still bilinear and the
  // close-up colour of cloth, armour and the original badges is preserved.
  vec2 uv=vs_TEXCOORD0.xy;
  vec2 texel=1./vec2(textureSize(_MainTex,0));
  vec2 u=clamp(.255*dFdx(uv),-2.*texel,2.*texel);
  vec2 v=clamp(.255*dFdy(uv),-2.*texel,2.*texel);
  vec3 c=textureLod(_MainTex,uv,.0).rgb*.32;
  c+=.17*(textureLod(_MainTex,uv+u,.0).rgb+textureLod(_MainTex,uv-u,.0).rgb+
          textureLod(_MainTex,uv+v,.0).rgb+textureLod(_MainTex,uv-v,.0).rgb);
  vec3 cyan=vec3(.02,.51,.75);
  float blue=smoothstep(.02,.1,c.b-c.r);
  float green=smoothstep(.009,.115,c.g-c.r);
  float red=smoothstep(.071,.24,c.r-c.g);
  float purple=smoothstep(.04,.156,c.b-c.g)*smoothstep(.023,.12,c.r-c.g);
  float gold=smoothstep(.075,.30,c.r-c.b)*smoothstep(.032,.165,c.g-c.b);
  float luma=dot(c,vec3(.25,.63,.12));
  vec3 rgb=mix(vec3(luma),c,1.19);
  // Select painted pigments, never rectangular masks over the character.
  rgb+=_Style.w*(vec3(-.028,.074,.172)*blue+cyan*blue*green*.59);
  rgb+=_Style.z*red*vec3(.179,-.013,-.027);
  rgb+=_Style.y*(vec3(.051,.016,-.068)*gold+vec3(.35,.09,.60)*purple);
  rgb+=_Style.x*green*vec3(-.068,.102,.089);
  float shadow=1.-smoothstep(.01,.23,coriumLocal.y);
  rgb*=1.-.21*shadow;
  return max(vec3(.012,.019,.028),rgb);
}
void main()`).replace(point,point+`
    if(_Gait>-.5)u_xlat0.xyz=enamel(u_xlat0.xyz);`)
  // The insignia is already painted on each GLB. Projecting a second copy
  // across the front covers optics, weapons and skin on smaller models.
  .replace('u_xlat16_24 = u_xlat0.w * u_xlat6.x;', 'u_xlat16_24 = 0.;')
  // Keep the original tonal steps on elites. At troop scale a small
  // change of UV must not flip an entire armour panel to the next band.
  .replace('u_xlat16_11.xxx * vec3(0.449999988, 0.449999988, 0.449999988)',
           'u_xlat16_11.xxx * vec3(_Gait>-.5?.12:.449999988)')
  .replace('(-_Dim) * 0.319999993','(-_Dim) * (_Gait>-.5?.135:.32)');
}
function coriumSampling(s){
  // The framebuffer is already scaled to the device in the Unity host.
  // Avoid snapping moving armour to a second two-pixel lattice.
  const start=s.indexOf('void main()');
  if(start<0||!s.includes('u_xlat0.xy = u_xlat0.xy / vec2(_Pitch);')||
    !s.includes('u_xlat0.xy = vs_TEXCOORD0.xy * _MainTex_TexelSize.zw;'))return s;
  return s.slice(0,start)+s.slice(start).replaceAll('_Pitch','1.0');
}
// Diffuse bounce and a narrow grazing light separate silhouettes from the
// painted ground. Keep Unity's flash, equipment, opacity and painted insignia.
function coriumFigureSource(s,stage){
  const output='SV_Target0.xyz = vec3(u_xlat16_24) * u_xlat16_3.xyz;';
  if(!s.includes('_Action.yyy')||!s.includes('sampler2D _Sign;')||
     !s.includes('dot(vs_TEXCOORD2.xyz, vs_TEXCOORD2.xyz)')||
     !s.includes('hlslcc_mtx4x4unity_MatrixV[2].z')||!s.includes(output))return s;
  const rim=['.52,.88,1.','.99,.63,.34','.61,.94,.77','1.,.41,.22'][Math.floor((stage-1)/5)];
  return coriumEnamel(s).replace(output,output+`
    vec3 eye=vec3(hlslcc_mtx4x4unity_MatrixV[0].z,hlslcc_mtx4x4unity_MatrixV[1].z,
                  hlslcc_mtx4x4unity_MatrixV[2].z);
    vec3 normal=normalize(vs_TEXCOORD2.xyz);
    float rim=1.-smoothstep(.06,.49,abs(dot(normal,eye)));
    float keyLight=smoothstep(-.33,.84,dot(normal,vec3(-.43,.8,-.41)));
    vec3 ambient=vec3(${rim});
    vec3 coat=SV_Target0.xyz;
    vec3 light=ambient*(.048+.143*rim)*(.65+.35*keyLight);
    light+=vec3(1.,.95,.84)*.075*keyLight;
    if(_Gait>-.5){
      float top=smoothstep(.72,.98,normal.y);
      float bevel=smoothstep(.76,.985,dot(normal,vec3(-.53,.81,.249)));
      coat=mix(coat*.84,coat*1.045,keyLight);
      coat+=u_xlat16_24*(.062*top*ambient+vec3(.103,.087,.073)*bevel);
      // Keep bright metal and enamel hue visible under the key light.
      // Release the shoulder during the original impact flash.
      float peak=max(coat.r,max(coat.g,coat.b));
      float hot=max(0.,peak-.72);
      coat*=1.-(1.-clamp(_Action.y,0.,1.))*hot*hot/max(.001,peak*(.20+hot));
      coat*=1.-.31*rim;
      light*=.76;
    }
    SV_Target0.xyz=coat*1.06+light*(1.-coat)*u_xlat16_24;
  `);
}
// Keep Unity's number, assignment tint, camera basis and selection code.
// Retire the four large chevrons which looked like command pointers. Set
// each glyph in a small inset, on the ground behind passing models.
function coriumMineInlay(source){
  const start='u_xlat5.x = max(abs(u_xlat24.y), abs(u_xlat24.x));';
  const end='u_xlat24.x = u_xlat5.x + 0.0109999999;';
  const finish='u_xlat0.xyz = vec3(u_xlat33) * u_xlat3.xzw + u_xlat6.xyz;';
  const work=source.indexOf('if(u_xlatb8.w){');
  const i=source.indexOf(start,work),j=source.indexOf(end,i),k=source.indexOf(finish,j);
  if(work<0||i<=work||j<=i||k<=j||!source.slice(i,j).includes('dot(u_xlat24.xy, _Bearing.zw)')||
     !source.slice(work,i).includes('u_xlat7.x * 255.0'))return source;
  return source.slice(0,i)+`
            vec2 stamp=vec2(dot(u_xlat24.xy,_Bearing.xy),dot(u_xlat24.xy,_Bearing.zw)*.58);
            vec2 q=abs(stamp);
            float r=max(max(q.x*1.075,q.y),dot(q,vec2(.785,.785)));
            float aa=clamp(.51*u_xlat34,.005,.023);
            vec3 ink=u_xlat3.xzw;
            float ring=1.-smoothstep(.008,.008+aa,abs(r-.173));
            float bevel=.54+.32*clamp(-stamp.y*5.,-1.,1.);
            vec3 inset=mix(vec3(.052,.059,.107),ink,.055+.05*bevel);
            vec3 enamel=mix(inset,ink,ring*bevel);
            vec3 below=u_xlat0.xyz;
            u_xlat24.xy*=1.23;
            `+source.slice(i,j)+`
            float digit=1.-smoothstep(.019-aa,.024+aa,u_xlat33);
            float footprint=1.-smoothstep(.185-aa,.185+aa,r);
            // The numeral stays legible on bright sand and magma alike.
            float occupancy=smoothstep(.29,.76,occlusion);
            u_xlat0.xyz=mix(below,mix(enamel,ink,digit),footprint*(.91-.43*occupancy));
            `+source.slice(k+finish.length);
}
function coriumGroundSource(source,stage=1,low=false){
  const light='u_xlat0.xyz = u_xlat1.xyz * vec3(vs_TEXCOORD2);';
  if(source.includes('sampler2D coriumBed;')||!source.includes('_StageGrid')||!source.includes('_ShadowMapTexture')||
      !source.includes('_Cells')||!source.includes('_ViewA')||!source.includes('_ViewB')||
      !source.includes('vs_TEXCOORD4')||!source.includes('uniform mediump sampler2D _MainTex;')||
      !source.includes('void main()')||source.split(light).length!==2)return source;
  const variant=(stage-1)%5;
  const basis=['p','vec2(p.y,-p.x)','-p','vec2(-p.y,p.x)','vec2(p.x,-p.y)'][variant];
  const span=['15.10','15.32','14.88','15.18','15.05'][variant];
  const left=variant%2?'1.':'-1.';
  const sun=['1.,1.,1.','1.04,.99,.94','.92,.99,1.05','1.04,.97,.86','.88,.94,1.08'][variant];
  return coriumMineInlay(source).replace('void main()',`uniform mediump sampler2D coriumBed;
uniform mediump sampler2D coriumContact;
uniform highp float coriumAir;
uniform highp vec2 coriumOre[3];
float oreDist(vec2 v){return dot(v,v);}
// Smooth low-frequency noise in the original landscape coordinates. Its
// edges move with the weather, never with the screen or a camera pan.
float vapour(vec2 v){
  vec2 i=floor(v),f=fract(v);
  vec4 seed=vec4(i.x*17.+i.y*29.)+vec4(0.,17.,29.,46.);
  seed=fract(seed*.1237);
  seed=fract(seed*(seed+21.51)*8.71);
  f=f*f*(3.-2.*f);
  return mix(mix(seed.x,seed.y,f.x),mix(seed.z,seed.w,f.x),f.y);
}
void main()`).replace(light,`
    vec2 p=vs_TEXCOORD1.xy;
    vec2 face=${basis};
    float rim=max(abs(p.x),abs(p.y));
    float away=smoothstep(5.,7.6,rim);
    float t=coriumAir;
    float swell=sin(3.4*face.y+sin(face.x*3.14)+1.9*t);
    float stream=sin(6.7*face.x+4.3*face.y+swell-t);
    float breath=.5+.5*sin(face.x*.94+.82*face.y+.48*t+1.44*swell*.28);
    // Roll the distant horizon towards its vanishing colour. No UV seams
    // or mirrored patches on the board, even at oblique camera angles.
    float horizon=smoothstep(6.21,7.55,rim);
    vec2 warp=.062*vec2(sin(3.5*face.y+sin(2.3*face.x)),sin(face.x*2.9+face.y));
    vec2 farPoint=face+horizon*warp;
    vec2 paintUV=1.-abs(mod(farPoint/${span}+.5,2.)-1.);
    vec3 bed=texture(coriumBed,paintUV,-.54).rgb;
    vec2 lightUV=vec2(face.x-.48*face.y,face.y+.36*face.x);
    float cloud=vapour(.49*lightUV+vec2(.073*t,-.024*t));
    float filigree=vapour(lightUV*vec2(1.57,.62)+vec2(.081*t,.077*t));
    float haze=smoothstep(.34,.82,cloud*.75+filigree*.33);
    vec2 px=1./vec2(textureSize(coriumBed,0));
    vec2 gradStep=px*vec2(1.75,-1.12);
    ${low?`
    // Reuse the lit edge for the bevel and brush detail. Avoid two extra
    // trilinear landscape taps per fragment on the mobile economy tier.
    vec3 nearEdge=bed-texture(coriumBed,paintUV+gradStep,-.3).rgb;
    vec3 slope=nearEdge*1.46;`:`
    vec3 slope=texture(coriumBed,paintUV-gradStep,-.3).rgb-texture(coriumBed,paintUV+gradStep,-.3).rgb;`}
    float relief=clamp(dot(slope,vec3(.25,.55,.20)),-.16,.15);
    vec3 dusk;
    if(_Region<.5){
      float water=smoothstep(.08,.30,bed.b-bed.r)*away;
      vec2 crest=vec2(swell,stream)*.0027*water;
      bed=mix(bed,texture(coriumBed,paintUV+crest,-.4).rgb,water);
      bed+=vec3(.18,.41,.4)*water*pow(max(0.,.52*swell+.48*stream),3.);
      vec2 tide=face+vec2(.12*swell,.11*stream);
      float foam=sin(tide.x*9.3+tide.y*6.7-1.28*t)+sin(tide.y*10.2-tide.x*3.68+.87*t);
      float caustic=1.-smoothstep(.027,.35,abs(foam));
      float surge=.5+.5*sin(7.2*rim-1.14*t+3.14*cloud+.7*stream);
      float shoal=smoothstep(.045,.17,bed.g-bed.r)*smoothstep(4.84,5.65,rim);
      bed*=mix(vec3(.815,.894,.973),vec3(1.063,1.034,.98),haze);
      bed+=vec3(.145,.376,.369)*shoal*(.24+.65*surge+.59*caustic*surge);
      bed+=vec3(.585,.705,.661)*shoal*smoothstep(.88,.997,surge)*(.33+.58*caustic);
      dusk=vec3(.021,.143,.208);
    }else if(_Region<1.5){
      float wind=sin(.76*face.x-1.51*face.y-.59*t+breath);
      bed*=vec3(1.,1.04,1.065)*(.98+.05*wind);
      bed+=vec3(.19,.117,.058)*away*max(0.,wind);
      float sand=sin(2.6*lightUV.y-1.41*t+cloud*4.2+sin(.87*face.x-t*.64));
      float silica=smoothstep(.34,.64,bed.g)*smoothstep(.06,.13,relief);
      bed*=mix(vec3(.87,.804,.854),vec3(1.065,1.037,.988),haze);
      bed+=vec3(.21,.145,.064)*(silica*.72+away*haze*smoothstep(.21,.91,sand));
      bed+=vec3(.048,.029,.011)*smoothstep(.6,.94,sand)*filigree;
      dusk=vec3(.166,.054,.095);
    }else if(_Region<2.5){
      float leaf=.55+.32*sin(3.2*face.x+.42*t+stream*.28)+.23*swell;
      bed*=vec3(.78,.955,1.18)*(.91+.12*leaf);
      bed+=vec3(.035,.055,.083)+vec3(.09,.092,.042)*leaf*breath;
      float leaves=vapour(lightUV*vec2(4.5,3.9)+vec2(.105*swell,.12*stream));
      float rays=smoothstep(.38,.85,.72*filigree+.52*cloud+.143*leaves);
      float sunspot=smoothstep(.53,.83,.47*leaves+.36*cloud+.33*filigree);
      bed*=mix(vec3(.63,.79,.926),vec3(1.06,1.026,.96),rays);
      bed+=vec3(.188,.153,.05)*sunspot*haze;
      bed+=vec3(.014,.086,.085)*smoothstep(.09,.25,bed.b-bed.r)*max(0.,stream);
      dusk=vec3(.025,.109,.119);
    }else{
      float vein=smoothstep(.11,.45,bed.r-bed.b);
      bed+=vec3(.29,.098,.013)*vein*(.32+breath+.28*stream);
      bed+=vec3(.073,.008,.046)*breath;
      float hot=smoothstep(.14,.5,bed.r-bed.b);
      float crack=smoothstep(.68,.92,.29*swell+.14*stream+.68*cloud+.37*filigree);
      bed*=vec3(.84,.86,1.02)+vec3(.16,.07,.045)*haze;
      bed+=vec3(.27,.125,.023)*hot*(.28+.78*crack+.39*smoothstep(.29,.64,bed.g));
      bed+=vec3(.15,.033,.014)*smoothstep(3.3,5.36,rim)*filigree;
      dusk=vec3(.159,.027,.086);
    }
    vec3 detail=${low?'nearEdge':'bed-texture(coriumBed,paintUV+px,-.41).rgb'};
    bed+=clamp(detail,vec3(-.059),vec3(.046))*.46;
    bed+=relief*vec3(.263,.225,.167);
    // The glow is cast by the three actual deposits. It remains coherent
    // across cell boundaries and does not tint selection and order marks.
    float dist2=min(.64*oreDist(p-coriumOre[0]),min(oreDist(p-coriumOre[1]),oreDist(p-coriumOre[2])));
    float glow=1.-smoothstep(.02,.96,dist2);
    float bounce=glow*glow*(.91+.09*sin(2.17*t+.58*face.y));
    bed=mix(bed,vec3(.295,.119,.486)+bed*.55,bounce*.83);
    bed+=vec3(.124,.065,.204)*bounce*(.5+.5*filigree);
    float canopy=sin(.53*face.x-.87*face.y+.21*t+sin(face.x*.74+t*.19));
    bed*=vec3(${sun})*(.986+.042*canopy);
    bed*=1.-.17*smoothstep(3.66,6.04,rim);
    // Plant the nearest two sculptures. Their shadow stays in world space
    // as the camera turns and never crosses the playable boundary.
    vec2 axis=p*${left};
    vec2 crown=(axis-vec2(5.79,-${(4.61+.07*variant).toFixed(2)}))*vec2(1.44,.74);
    vec2 bank=(axis-vec2(-4.77,5.71))*vec2(.69,1.28);
    float shelter=max(1.-smoothstep(.05,1.63,dot(crown,crown)),1.-smoothstep(.04,1.4,dot(bank,bank)));
    bed*=1.-.44*shelter*smoothstep(4.95,5.35,rim);
    float sea=smoothstep(6.76,9.6,rim);
    vec3 fringe=bed;
    if(_Region<.5){
      vec3 wave=texture(coriumBed,vec2(.024,.22)+.016*vec2(swell,stream),.66).rgb;
      fringe=mix(vec3(.041,.25,.31),wave,.31+.21*breath);
    }else{
      fringe*=.71+.24*breath;
    }
    u_xlat1.xyz=mix(mix(bed,fringe,horizon*.9),dusk,.53*horizon+.42*sea);
    // Shadows tint diffuse light only. The grade keeps a blue skylight
    // in shade, with a warmer reflected edge over the magma.
    float occlusion=texture(coriumContact,p*.0625+.5).r;
    vec3 shade=_Region>2.5?vec3(.37,.48,.46):vec3(.49,.455,.369);
    u_xlat1.xyz*=1.-shade*occlusion;
    `+light);
}
function coriumGroundMaterial(canvas,source){
  if(!source)return;
  const context=canvas.getContext;
  let release;
  canvas.getContext=function(name,...args){
    const gl=context.call(this,name,...args);
    if(name!=='webgl2'||!gl||typeof gl.shaderSource!=='function')return gl;
    canvas.getContext=context;
    const submit=gl.shaderSource,link=gl.linkProgram;
    let ground;
    gl.shaderSource=function(shader,raw){
      if(typeof raw==='string'){
        const next=coriumGroundSource(raw,source.stage,source.low);
        if(next!==raw){
          ground=shader;

          return submit.call(gl,shader,next);
        }
      }
      const scene=coriumSampling(coriumStrideSource(coriumRimSource(coriumShoreSource(raw),source.stage)));
      return submit.call(gl,shader,coriumFigureSource(scene,source.stage));
    };
    gl.linkProgram=function(program){
      const result=link.call(gl,program);
      if(!ground||!gl.getAttachedShaders(program)?.includes(ground))return result;
      gl.linkProgram=link;
      // The player enumerates its samplers immediately after linkProgram,
      // assigning all custom names to its default unit. Bind after setup.
      window.coriumFinishGround=()=>{
        delete window.coriumFinishGround;
        gl.shaderSource=submit;
        // A new match owns its own iframe and material. Unity uses slots
        // 0–4. The landscape uploads once and the small contact map updates
        // only when something on the board moves.
        const current=gl.getParameter(gl.CURRENT_PROGRAM),active=gl.getParameter(gl.ACTIVE_TEXTURE);
        const flip=gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL),slot=14,contactSlot=13;
        gl.activeTexture(gl.TEXTURE0+slot);
        const previous=gl.getParameter(gl.TEXTURE_BINDING_2D);
        try{
          if(!source.pic.naturalWidth||previous||!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('Ground layout');
          const map=gl.createTexture(),key=gl.getUniformLocation(program,'coriumBed');
          if(!map||!key)throw Error('Ground texture');
          gl.bindTexture(gl.TEXTURE_2D,map);
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
          gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source.pic);
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
          gl.generateMipmap(gl.TEXTURE_2D);
          gl.useProgram(program);gl.uniform1i(key,slot);
          gl.uniform2fv(gl.getUniformLocation(program,'coriumOre[0]'),coriumMineLights(source.mines));
          const contacts=source.contacts,contactKey=gl.getUniformLocation(program,'coriumContact');
          gl.activeTexture(gl.TEXTURE0+contactSlot);
          if(!contacts||!contactKey||gl.getParameter(gl.TEXTURE_BINDING_2D))throw Error('Contact layout');
          const mask=gl.createTexture();
          if(!mask)throw Error('Contact texture');
          gl.bindTexture(gl.TEXTURE_2D,mask);
          gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,256,256,0,gl.RED,gl.UNSIGNED_BYTE,contacts.pixels);
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
          gl.uniform1i(contactKey,contactSlot);
          window.coriumBedReady=true;
          const use=gl.useProgram,air=gl.getUniformLocation(program,'coriumAir');
          const select=gl.activeTexture;
          let previousTime=-1,currentSlot=active,seen=contacts.version;
          // Remember the active unit without forcing a GPU readback every frame.
          gl.activeTexture=function(unit){currentSlot=unit;select.call(gl,unit)};
          gl.useProgram=function(next){
            use.call(gl,next);
            if(next!==program)return;
            if(seen!==contacts.version){
              select.call(gl,gl.TEXTURE0+contactSlot);
              gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,256,256,gl.RED,gl.UNSIGNED_BYTE,contacts.pixels);
              select.call(gl,currentSlot);seen=contacts.version;
            }
            if(previousTime!==source.air){
              gl.uniform1f(air,source.air);
              previousTime=source.air;
            }
          };
          release=()=>{gl.useProgram=use;gl.activeTexture=select;gl.deleteTexture(mask);gl.deleteTexture(map)};
        }catch{
          // Return this match to the regular Three player on a failed upload.
          window.coriumStageFailed=1;
        }finally{
          gl.useProgram(current);
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,flip);
          gl.activeTexture(active);
        }
      };
      return result;
    };
    return gl;
  };
  return ()=>release?.();
}
function coriumMineLights(mines){
  const out=new Float32Array(6).fill(24);
  for(let i=0;i<3;i++){
    const cell=mines?.[i];
    if(!Array.isArray(cell)||cell.length!==2||!cell.every(v=>Number.isInteger(v)&&v>=0&&v<10))continue;
    out[2*i]=cell[0]-4.5;out[2*i+1]=cell[1]-4.5;
  }
  return out;
}
