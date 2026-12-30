// Vertex and fragment edits apply only to the approved Unity materials.
// The tenth cell still ends at 5. Only extend the last strip of sand, so
// waves and rocks can follow the painting beyond the movable part of the map.
function coriumShoreSource(s){
  if(!s.includes('void main()')||!s.includes('vs_TEXCOORD4')||
     !s.includes('in highp vec4 in_POSITION0;')||!s.includes('_StageGrid')||
     !s.includes('_AxisA')||!s.includes('_AxisB')||!s.includes('_Region')||
     !s.includes('out highp vec2 vs_TEXCOORD4;')||s.includes('vec4 tidalPoint=')||
     !s.includes('in_POSITION0.xz * vec2(1.0, -1.0)'))return s;
  // The lighting pass can split xzxz into an xz and xzz expression.
  // Match the grid interface, independent of that packing decision.
  const at=s.indexOf('{',s.indexOf('void main()'))+1;
  if(!at)return s;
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
          // These troops are single static meshes. A signed cut down the
          // centre splits equipment carried across the body, especially
          // when the first recoil frame overlaps a running step. Sample
          // one continuous rest-space pose for each coincident vertex.
          float width=abs(rest.x);
          float span=.195+.105*smoothstep(.035,.32,rest.y);
          float side=mix(clamp(rest.x/span,-1.,1.),2.*smoothstep(-span,span,rest.x)-1.,.14);
          float upper=smoothstep(.25,.69,rest.y);
          float head=smoothstep(.68,.92,rest.y)*(1.-smoothstep(.17,.43,width));
          float arm=smoothstep(.095,.415,width)*smoothstep(.24,.55,rest.y)
            *(1.-smoothstep(.71,.91,rest.y));
          float advance=_Step.x*side;
          float yaw=.18*_Step.z*inversesqrt(.85+_Step.z*_Step.z);
          float bend=-.5*yaw*yaw;
          // Couple the carried weapon to both shoulders. Limit combined
          // swing before rotating around the grip instead of stretching
          // the mesh by the sum of every action channel.
          float swing=-.072*advance+.057*_Action.x+.077*_Action.z+.046*_Action.w
            +.041*_Duty.x-.089*_Duty.y+.043*_Step.w
            +(.5+.5*side*_Duty.z)*(.047*_Travel.z-.036*_Travel.w)
            +.024*_Style.z*_Travel.y;
          float pitch=clamp(swing,-.125,.125)*arm;
          float dip=.009*_Step.y-.027*_Action.y-.021*_Action.w;
          u_xlat4.x=head*((rest.z-.03)*yaw+rest.x*bend)
            +arm*side*(.009*_Step.y+.011*_Action.x*_Duty.z)
            +_Style.x*upper*(.015*_Travel.y+.011*_Step.y);
          u_xlat4.y=rest.z*pitch+upper*dip+head*rest.z*(.048*_Step.y+.064*_Duty.y);
          u_xlat4.z=(.695-rest.y)*pitch+arm*.026*_Travel.z
            +upper*((rest.y-.49)*(.077*_Action.z-.068*_Action.y+.071*_Duty.y)+.013*_Travel.z)
            +head*((rest.z-.03)*bend-rest.x*yaw);
          // Monarch light walkers use the same clock as infantry. Keep
          // the mechanical casings rigid as the short struts transfer load.
          u_xlat4.xyz*=1.-.52*_Style.y;
          float fittedHeight=length(hlslcc_mtx4x4unity_ObjectToWorld[1].xyz)*_Size.y;
          float fittedDepth=length(hlslcc_mtx4x4unity_ObjectToWorld[2].xyz)*_Size.z;
          float rank=clamp((fittedHeight-.6696)/.3024,0.,2.);
          float mass=(1.+.13*rank)*(1.+.1*_Step.w);
          float reach=clamp(.109*sqrt(mass)/max(.001,fittedDepth),.105,.39);
          float flight=max(0.,_Travel.x*side);
          float lift=flight*flight*(2.-flight);
          float support=(1.-.62*_Style.y)*(1.-smoothstep(.032,.452,rest.y));
          u_xlat4.z+=support*reach*(advance+.14*smoothstep(.062,.23,rest.y)*lift);
          u_xlat4.y+=support*(.044*lift*clamp(.95-.42*rest.z,.8,1.1)+.008*advance*advance);
        }else if(_Gait<1.5){
          // The hind and front feet of a beast cross under its belly.
          // Bound the slope of their opposing travel below one so the
          // surface between them cannot fold back on itself.
          float d=max(.001,length(hlslcc_mtx4x4unity_ObjectToWorld[2].xyz)*_Size.z);
          float reach=clamp(.156/d,.165,.235);
          float lower=1.-smoothstep(.11,.48,rest.y);
          float oldPair=(1.-smoothstep(.16,.47,rest.y))*smoothstep(.018,.13,abs(rest.x))
            *sign(rest.x)*(1.-2.*smoothstep(-.109,.109,rest.z));
          float split=rest.z+.028*_Style.z;
          float pair=-lower*clamp(rest.x/.22,-1.,1.)*clamp(split/(1.52*reach),-1.,1.);
          u_xlat4.x*=.55;
          u_xlat4.z+=_Step.x*(reach*pair-.196*oldPair);
          u_xlat4.y+=.074*max(0.,pair*_Travel.x)-.107*max(0.,oldPair*_Travel.x);
        }else{
          // The stage supplies the chassis turn and the bank of a flier.
          // Let the vanes and turret follow with a smaller local flex.
          u_xlat4.xyz*=_Gait<2.5?.61:.44;
        }
        `;
  // The normalized Comet hull is fitted to 2.58 units by the pinned
  // player. Match the rigid model's world basis, independent of berth,
  // camera or yaw. Use the same keel pivot for depth, shadow and colour.
  s=s.replace(/(u_xlat[01]\.xyz) = in_POSITION0\.xyz;/, `
        $1 = in_POSITION0.xyz;
        float hullLength=length(hlslcc_mtx4x4unity_ObjectToWorld[2].xyz);
        if(abs(hullLength-2.58)<.0008){
          $1 = in_POSITION0.xyz*1.20+vec3(0.,.05789688,0.);
        }`);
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
  // Match the compiled tile-space chevron and final numeral blend as a
  // single ordered sequence. Temporary indices vary by fragment layout.
  const badge=/if\(u_xlatb\d+\.w\)\{\s*(u_xlat\d+)\s*=\s*u_xlat\d+\.x \* 255\.0[^{}]*?(u_xlat\d+)\.x = max\(abs\((u_xlat\d+)\.y\), abs\(\3\.x\)\);/g;
  const marks=Array.from(source.matchAll(badge));
  if(marks.length!==1)return source;
  const [head,digitReg,edge,coord]=marks[0];
  const i=marks[0].index+head.lastIndexOf(edge+'.x = max(');
  const stop=source.indexOf('}',i);
  const end=coord+'.x = '+edge+'.x + 0.0109999999;';
  const j=source.indexOf(end,i);
  if(j<=i||stop<j||!source.slice(i,j).includes('dot('+coord+'.xy, _Bearing.zw)'))return source;
  const finish=/u_xlat0\.xyz = vec3\((u_xlat\d+)\) \* (u_xlat\d+\.xzw) \+ u_xlat\d+\.xyz;/.exec(source.slice(j,stop));
  if(!finish||finish[1]!==digitReg)return source;
  const k=j+finish.index;
  const aaReg=source.slice(j,k).match(/u_xlat\d+\.x = (u_xlat\d+) \+ 0\.0139999986;/)?.[1];
  if(!aaReg&&coord!=='u_xlat24')return source;
  return source.slice(0,i)+`
            vec2 stamp=vec2(dot(${coord}.xy,_Bearing.xy),dot(${coord}.xy,_Bearing.zw)*.58);
            vec2 q=abs(stamp);
            float r=max(max(q.x*1.075,q.y),dot(q,vec2(.785,.785)));
            float aa=clamp(.51*${aaReg||'u_xlat34'},.005,.023);
            vec3 ink=${finish[2]};
            float ring=1.-smoothstep(.008,.008+aa,abs(r-.173));
            float bevel=.54+.32*clamp(-stamp.y*5.,-1.,1.);
            vec3 inset=mix(vec3(.052,.059,.107),ink,.055+.05*bevel);
            vec3 enamel=mix(inset,ink,ring*bevel);
            vec3 below=u_xlat0.xyz;
            ${coord}.xy*=1.23;
            `+source.slice(i,j)+`
            float digit=1.-smoothstep(.019-aa,.024+aa,${digitReg});
            float footprint=1.-smoothstep(.185-aa,.185+aa,r);
            // The numeral stays legible on bright sand and magma alike.
            float occupancy=smoothstep(.29,.76,occlusion);
            u_xlat0.xyz=mix(below,mix(enamel,ink,digit),footprint*(.91-.43*occupancy));
            `+source.slice(k+finish[0].length);
}
function coriumGroundSource(source,stage=1,low=false){
  const lightLine=/u_xlat0\.xyz = (u_xlat\d+\.xyz) \* vec3\(vs_TEXCOORD2\);/g;
  const matches=Array.from(source.matchAll(lightLine));
  if(matches.length!==1)return source;
  const [light,diffuse]=matches[0];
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
uniform highp vec4 coriumDeck;
// The grid projection is the same height-compensated plane used by Unity's
// selection stamp. Scene depth now occludes the entire marking, including
// when three adjacent miners, a crystal and a banner overlap on screen.
vec3 tacticalPaint(vec3 land,vec2 grid){
  vec2 pix=max(fwidth(grid),vec2(.001));
  vec2 edge=abs(grid);
  float limit=max(edge.x,edge.y);
  if(coriumDeck.z<.5||limit>5.)return land;
  vec2 cell=grid+5.;
  vec2 local=abs(fract(cell)-.5);
  vec2 dist=(.5-local)/pix;
  float d=min(dist.x,dist.y);
  float width=clamp(.012/max(pix.x,pix.y),.6,1.45);
  float line=1.-smoothstep(.01,width+.49,d);
  float rim=min((5.-edge.x)/pix.x,(5.-edge.y)/pix.y);
  float opacity=coriumDeck.z>2.5?.23:coriumDeck.z>1.5?.135:.177;
  vec3 ink=_Region>2.5?vec3(.91,.82,.72):vec3(.064,.085,.104);
  land=mix(land,ink,max(.32*(1.-smoothstep(.06,1.58,rim)),line*opacity));
  if(limit<4.||min(edge.x,edge.y)>=2.)return land;
  bool row=edge.y>=4.;
  float berth=row?(grid.y>0.?1.:3.):(grid.x>0.?2.:4.);
  bool ally=berth==coriumDeck.x;
  if(!ally&&berth!=coriumDeck.y)return land;
  float lane=(row?grid.x:grid.y)+2.;
  bool focus=coriumDeck.w>.5;
  bool available=ally&&coriumDeck.w>1.5&&mod(floor((coriumDeck.w-2.)/exp2(floor(lane))),2.)>.5;
  vec3 brass=ally?vec3(.25,.87,.79):vec3(1.,.45,.24);
  // Recessed twin bands at the waterline and a short cleat on each corner.
  float rail=1.-smoothstep(.014,.018+pix.x,abs(limit-4.864));
  float end=smoothstep(.22,.41,min(local.x,local.y));
  float cleat=(1.-smoothstep(.017,.029+pix.x,abs(max(local.x,local.y)-.415)))*end;
  float border=max(cleat,rail*.45);
  float wash=available?.25:focus?.115:.037;
  float trim=available?.94:focus?.73:.55;
  float edgeInk=available?.80:focus?.45:.10;
  vec3 enamel=mix(land,brass,max(wash,max(trim*border,edgeInk*line)));
  return enamel+vec3(.23,.19,.122)*cleat*(available?1.:.57);
}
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
// The face of a slab is cut in field coordinates. Only the material is
// displaced. Grid, depth, pick rays and the highlight pass stay planar.
vec3 districtStone(vec2 p,vec3 land,float wear,float relief,float t,float haze){
  vec2 a=abs(p);
  float r=max(a.x,a.y);
  vec2 cell=floor(p),v=fract(p)-.5,q=abs(v);
  float pick=vapour(cell*2.+.31);
  float grit=vapour(p*3.1+1.9);
  float damp=vapour(p*1.27-3.1);
  float randEdge=.029*(grit-.42)+.024*(wear-.42)+.011*relief;
  float hewn=.819+.095*pick+.073*wear;
  float cut=min(.5-max(q.x,q.y),.706*(hewn-q.x-q.y))+randEdge;
  float aa=clamp(fwidth(p.x)+fwidth(p.y),.006,.061);
  float joint=1.-smoothstep(.003,.003+aa*.55,cut);
  float bevel=smoothstep(.006,.016+aa*.23,cut)*(1.-smoothstep(.022,.05+aa*.35,cut));
  float edgeLight=q.x>q.y?(-v.x*1.75):(v.y*1.88);
  float rough=clamp(.47*wear+.3*grit+.36*damp-.075,.0,1.);
  float light=.76+.14*pick+.22*rough+.09*haze+relief*.53;
  float curb=smoothstep(4.64,4.84,r)*(1.-smoothstep(5.02,5.24,r));
  float d=length(p);
  vec2 sector=vec2(max(a.x,a.y),min(a.x,a.y));
  float diag=abs(sector.x-sector.y)*.7071;
  float axis=min(diag,sector.y);
  float vein=vapour(p*vec2(1.12,3.55)+vec2(6.,.6))+.24*relief;
  float broken=smoothstep(.27,.57,grit*.4+damp*.45+.28*wear);
  vec3 stone;
  vec3 metal;
  float fill,trim,signal;
  if(_Region<.5){
    // Sea-worn limestone causeways, salt-edged masonry and inlaid brass.
    float strand=sin(1.7*p.y+.61*p.x+1.2*damp);
    float pier=1.-smoothstep(.64,1.57,abs(diag-.28+.17*strand));
    float shelf=1.-smoothstep(1.5,2.08,d);
    float lane=smoothstep(3.93,4.86,r);
    fill=clamp(.95*pier+shelf+.74*lane+.46*pick+.35*grit-.58,.0,1.);
    fill=mix(fill,1.,curb);
    vec3 pale=mix(vec3(.49,.54,.47),vec3(.84,.763,.562),.26+.44*pick+.25*strand);
    stone=mix(pale,vec3(.27,.422,.381),.53*smoothstep(.36,.78,damp+.27*vein));
    stone=mix(stone,land,.22+.16*grit);
    land*=vec3(.85,.96,.934)*(.866+.216*rough);
    land+=vec3(.075,.046,.006)*max(.0,strand)*grit;
    metal=vec3(.955,.735,.367);
    trim=min(abs(d-1.81),abs(d-1.665));
    trim=min(trim,abs(r-4.81));
    trim=min(trim,max(abs(d-1.48)-.21,abs(axis-.53*(1.71-d))));
    signal=smoothstep(.82,1.,pick)*curb;
  }else if(_Region<1.5){
    // Veined iron flagstone with recessed brass survey rails.
    float strata=sin(5.2*p.x-2.3*p.y+grit*.81+sin(2.3*p.y)+2.1*damp);
    float rail=abs(min(abs(a.x-3.),abs(a.y-3.))-.115);
    float quarry=smoothstep(1.82,2.96,r);
    fill=clamp(.19+.44*pick+.4*quarry+.51*rough-.24*grit,.0,.94);
    stone=mix(vec3(.412,.234,.218),vec3(.86,.577,.311),.26+.45*pick+.27*damp);
    stone+=vec3(.08,.078,.057)*strata*vein;
    stone=mix(stone,land,.26);
    land*=vec3(.962,.876,.897);
    metal=vec3(1.,.759,.327);
    trim=min(rail,abs(r-4.85));
    trim=min(trim,max(abs(sector.x+sector.y-2.3)*.71,sector.x-1.83));
    signal=(1.-smoothstep(.012,.063,abs(vein-.46)))*smoothstep(.64,.96,grit)*quarry;
  }else if(_Region<2.5){
    // A submerged garden with greenstones and light in the water joints.
    float pond=smoothstep(.4,.835,damp+.11*sin(3.*d))*(.45+.55*wear);
    float path=1.-smoothstep(.14,.96,abs(d-2.72+.25*sin(p.x*.97+p.y*.8)));
    fill=clamp(.65*path+.47*pick+.46*pond+.36*grit-.36+curb*.31,.0,.93);
    stone=mix(vec3(.164,.335,.314),vec3(.555,.659,.408),.23+.43*pick+.21*grit);
    stone=mix(stone,land,.15+.24*rough);
    land=mix(land*vec3(.78,.957,.956),vec3(.108,.42,.389)+land*.33,pond*.8);
    metal=vec3(.577,.915,.635);
    float petal=abs(length(vec2(sector.x-1.51,sector.y))-.99);
    trim=min(petal,abs(d-2.55));
    trim=min(trim,abs(r-4.81));
    signal=pond*(.51+.26*sin(3.5*p.x-2.4*p.y+1.52*t));
  }else{
    // Segmented volcanic plates expose light from below at broken joints.
    float radial=abs(d-2.56);
    float spur=min(abs(diag-.31),abs(sector.y-.31));
    float seam=smoothstep(.36,.86,.53*grit+.47*wear+.22*vein);
    fill=clamp(.75+.24*pick+.09*wear-.32*seam,.0,.96);
    stone=mix(vec3(.177,.157,.238),vec3(.412,.338,.472),pick*.61+.36*rough);
    stone=mix(stone,land,.29);
    land*=vec3(.95,.88,.92);
    metal=vec3(1.,.406,.125);
    trim=min(abs(radial-.081),abs(r-4.82));
    trim=min(trim,max(spur,d-2.38));
    signal=seam*(.67+.26*sin(4.6*d+grit*1.7-1.4*t));
  }
  float exposure=smoothstep(.21,.63,rough+.09*pick+.14*curb);
  float amount=_Region<.5?.854:_Region<1.5?.684:_Region<2.5?.87:.94;
  fill*=amount*mix(.38,1.,exposure);
  vec3 ground=mix(land,stone*light,fill);
  float lip=max(fill,.18+.24*pick);
  ground*=1.-joint*(.04+.34*lip)*(.41+.59*broken);
  ground*=1.-(.02+.067*lip)*(1.-smoothstep(.014,.085,cut));
  float crack=abs(vein+.12*grit+.07*sin(p.x*8.+.2*p.y)-.596);
  float split=(1.-smoothstep(.002,.023,crack))*smoothstep(.52,.84,grit)*fill;
  ground*=1.-split*.53;
  ground+=lip*bevel*(.04+.115*edgeLight)*vec3(.98,.938,.81);
  float score=1.-smoothstep(.007,.02+aa*.67,trim);
  float socket=1.-smoothstep(.029,.05+aa*.4,trim);
  float face=(1.-joint)*(.16+.69*broken)*(.45+.5*exposure);
  ground=mix(ground,ground*vec3(.35,.33,.37),face*socket*.55);
  ground=mix(ground,metal*(.78+.27*grit),face*score*.81);
  vec3 coreLight=_Region<.5?vec3(.086,.634,.652):_Region<1.5?vec3(.125,.575,.551):
    _Region<2.5?vec3(.13,.567,.362):vec3(.966,.216,.02);
  ground+=coreLight*signal*(joint+.2*bevel);
  ground+=score*signal*metal*.18;
  if(_Region>2.5)ground+=vec3(.91,.223,.041)*split*(.62+.38*sin(t*.95+p.x));
  // Rounded and chipped corner plugs catch light on exposed paving.
  vec2 bolt=q-vec2(.403);
  float rivet=length(bolt);
  float rimStud=(1.-smoothstep(.027,.055,rivet))*fill*smoothstep(.61,.86,pick);
  ground=mix(ground,mix(metal,vec3(.076,.10,.107),smoothstep(.014,.035,rivet)),rimStud);
  ground+=vec3(.15,.133,.084)*max(.0,relief+.1)*broken;
  return mix(land,ground,1.-smoothstep(5.02,5.36,r));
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
    if(rim<5.4)bed=districtStone(p,bed,filigree,relief,t,haze);
    // The glow is cast by the three actual deposits. It remains coherent
    // across cell boundaries and does not tint selection and order marks.
    float dist2=min(.64*oreDist(p-coriumOre[0]),min(oreDist(p-coriumOre[1]),oreDist(p-coriumOre[2])));
    float glow=1.-smoothstep(.02,.96,dist2);
    float bounce=glow*glow*(.91+.09*sin(2.17*t+.58*face.y));
    bed=mix(bed,vec3(.295,.119,.486)+bed*.55,bounce*.83);
    bed+=vec3(.124,.065,.204)*bounce*(.5+.5*filigree);
    float canopy=sin(.53*face.x-.87*face.y+.21*t+sin(face.x*.74+t*.19));
    bed*=vec3(${sun})*(.986+.042*canopy);
    bed*=1.-.122*smoothstep(3.96,6.14,rim);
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
      vec2 current=face*vec2(.86,1.18)+.16*vec2(stream,swell);
      float shoal=vapour(current*.91+vec2(.051*t,0.));
      float drift=vapour(current*2.2+vec2(.13*t,-.052*t));
      float lace=abs(shoal+.31*drift+.056*swell-.725);
      float crest=1.-smoothstep(.01,.036,lace);
      wave+=vec3(.028,.14,.173)*shoal+vec3(.067,.245,.27)*drift*crest;
      fringe=mix(vec3(.017,.191,.268),wave,.18+.42*breath);
      float shoalBand=smoothstep(5.55,6.52,rim)*(1.-smoothstep(7.31,8.29,rim));
      bed+=vec3(.04,.245,.255)*shoalBand*(.15+shoal*drift);
      bed+=vec3(.323,.738,.685)*shoalBand*crest*smoothstep(.27,.82,drift);
    }else{
      fringe*=.71+.24*breath;
    }
    ${diffuse}=mix(mix(bed,fringe,horizon*.9),dusk,.53*horizon+.42*sea);
    // Shadows tint diffuse light only. The grade keeps a blue skylight
    // in shade, with a warmer reflected edge over the magma.
    float occlusion=texture(coriumContact,p*.0625+.5).r;
    vec3 shade=_Region>2.5?vec3(.37,.48,.46):vec3(.49,.455,.369);
    ${diffuse}=tacticalPaint(${diffuse},vs_TEXCOORD4.xy);
    ${diffuse}*=1.-shade*occlusion;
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
      if(!ground&&typeof raw==='string'){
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
        // Unity can defer compiling the instanced and shadow variants
        // until a squad changes tier, is hit, or re-enters the frustum.
        // Keep the actor transforms installed until this match is disposed.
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
          const deck=gl.getUniformLocation(program,'coriumDeck');
          const prior=new Float32Array(4);
          const paint=()=>{
            const value=source.deck;
            if(!value||deck==null||prior[0]===value[0]&&prior[1]===value[1]&&prior[2]===value[2]&&prior[3]===value[3])return;
            gl.uniform4fv(deck,value);
            prior.set(value);
            window.coriumDeckReady=true;
          };
          paint();
          window.coriumBedReady=true;
          const use=gl.useProgram,air=gl.getUniformLocation(program,'coriumAir');
          const select=gl.activeTexture;
          let previousTime=-1,currentSlot=active,seen=contacts.version;
          // Remember the active unit without forcing a GPU readback every frame.
          gl.activeTexture=function(unit){currentSlot=unit;select.call(gl,unit)};
          gl.useProgram=function(next){
            use.call(gl,next);
            if(next!==program)return;
            paint();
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
          release=()=>{gl.shaderSource=submit;gl.useProgram=use;gl.activeTexture=select;gl.deleteTexture(mask);gl.deleteTexture(map)};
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
