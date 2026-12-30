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
function coriumRimSource(s){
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
     !s.includes('_Gait')||!s.includes('_Travel')||!s.includes('_Style')||!s.includes('_Step'))return s;
  const color=s.includes('out highp vec3 vs_TEXCOORD1;')&&s.includes('_Badge');
  const pos=s.indexOf('u_xlat',s.lastIndexOf('\n',s.indexOf(anchor)));
  if(pos<0)return s;
  const code=`
        if(_Gait<.5){
          float width=abs(rest.x);
          float side=2.*smoothstep(-.085,.085,rest.x)-1.;
          float arm=smoothstep(.12,.32,width)*smoothstep(.15,.42,rest.y)*(1.-smoothstep(.73,.94,rest.y));
          float legs=(1.-arm)*(1.-smoothstep(.22,.49,rest.y))*smoothstep(.004,.116,width);
          float upper=1.-smoothstep(.17,.45,rest.y);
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
          float reach=clamp(.159*_Size.y/max(.001,_Size.z),.155,.335);
          u_xlat4.z+=legs*reach*((.33+.67*upper)*advance+.26*knee*lift);
          u_xlat4.y+=legs*(.055*lift*heel+.010*advance*advance*upper);
        }
        `;
  return (s.slice(0,pos)+code+s.slice(pos)).replace(/void main\(\)\s*\{/, `
${color?'out highp vec3 coriumLocal;':''}
void main(){
    vec3 rest=_Gait<-.5?vec3(0.):(in_POSITION0.xyz-_Center.xyz)/max(_Size.xyz,vec3(.00001))+vec3(0.,.5,0.);
    ${color?'coriumLocal=rest;':''}`);
}
// Keep panel boundaries stable when the camera rotates. At this scale the
// original trim covers several disconnected atlas islands per screen pixel.
function coriumEnamel(s){
  const point='u_xlat0.xyz = u_xlat0.xyz * u_xlat16_3.xyz;';
  if(!s.includes(point)||!s.includes('_Gait')||s.includes('in highp vec3 coriumLocal;'))return s;
  return s.replace('void main()',`
uniform mediump vec4 _Style;
in highp vec3 coriumLocal;
float strip(float h,float centre,float span,float aa){
  return 1.-smoothstep(span*.6,span+aa,abs(h-centre));
}
vec3 enamel(vec3 base){
  vec3 q=coriumLocal;
  float x=abs(q.x),y=q.y,z=abs(q.z);
  float aa=clamp(fwidth(y)*.49,.009,.059);
  vec3 shell=vec3(.082,.391,.336)*_Style.x+vec3(.58,.302,.082)*_Style.y
            +vec3(.488,.064,.088)*_Style.z+vec3(.155,.345,.51)*_Style.w;
  vec3 trim=vec3(.88,.91,.729)*_Style.x+vec3(.98,.8,.48)*_Style.y
           +vec3(.999,.677,.341)*_Style.z+vec3(.815,.89,.93)*_Style.w;
  vec3 lamp=vec3(.53,1.,.71)*_Style.x+vec3(.76,.57,1.)*_Style.y
           +vec3(1.,.39,.125)*_Style.z+vec3(.18,.92,1.)*_Style.w;
  vec3 joint=vec3(.068,.088,.131)+shell*.095;
  float edge=.60+.24*smoothstep(.13,.34,x)+.16*smoothstep(.11,.39,z);
  float shin=strip(y,.208,.084,aa);
  float hauberk=smoothstep(.42,.605,y)*(1.-smoothstep(.71,.832,y));
  float arm=smoothstep(.135,.26,x);
  float spaulder=arm*strip(y,.68-.24*(x-.24),.121,aa);
  float helmet=smoothstep(.75,.853,y);
  float pack=smoothstep(.30,.42,z)*hauberk;
  float metal=clamp(.7*shin+.23*strip(y,.35,.042,aa)+hauberk+helmet,0.,1.);
  float braid=.84*spaulder+.7*strip(y,.284,.016,aa)+.59*strip(y,.495+.14*x,.021,aa);
  float lens=strip(y,.843+.21*x,.028,aa)*(1.-arm)*smoothstep(.07,.19,z);
  if(_Gait>.5){
    // Mounts and airframes use a continuous carapace with an inset drive.
    metal=smoothstep(.19,.615,y);
    braid=strip(y+.19*z,.64,.049,aa)*smoothstep(.06,.32,x)+.46*strip(y,.87,.055,aa);
    lens=strip(y+.22*z,.675,.042,aa)*smoothstep(.23,.39,z);
    pack=.6*strip(y,.45,.053,aa);
  }
  vec3 body=mix(joint,shell,metal)*(.79+.26*edge);
  body=mix(body,trim,clamp(braid,0.,1.));
  body=mix(body,joint,.50*pack);
  if(_Gait<.5){
    float slot=strip(y,.834+.19*x,.059,aa)*(1.-arm);
    body=mix(body,joint,slot*.91);
    float crest=strip(q.x,0.,.041,aa)*smoothstep(.887,.957,y);
    float ridge=strip(x,.197,.022,aa)*smoothstep(.88,.967,y);
    body=mix(body,trim,.68*crest+.41*ridge);
    float glove=arm*(1.-smoothstep(.39,.465,y));
    body=mix(body,joint,.76*glove);
  }
  // The quarry and the forest share some hues with the armies. Break
  // those silhouette colours with dark joints and pale edge bands.
  if(_Gait>.5){
    float keel=y+.31*x-.25*z;
    float vent=strip(keel,.645,.046,aa);
    float strake=strip(keel,.72,.024,aa)*smoothstep(.045,.24,x);
    float nacelle=smoothstep(.19,.33,z)*smoothstep(.125,.274,x);
    float plate=strip(x-.142*z,.18,.055,aa)*smoothstep(.69,.92,y);
    body=mix(body,joint,clamp(vent*.87+nacelle*.78,0.,1.));
    body=mix(body,trim,max(plate*.74,strake*.91));
  }
  float darkTrim=strip(y,.603+.24*x,.024,aa)*arm;
  body=mix(body,joint,.74*darkTrim);
  // A bounded slice of the baked atlas keeps weapons and insignia readable
  // without scattering black pixels over the silhouettes of small squads.
  float val=dot(base,vec3(.24,.64,.12));
  body*=.72+.53*smoothstep(.12,.56,val);
  body+=clamp(base-vec3(val),-.17,.17)*.34;
  float optic=max(lens,.84*strip(y,.70,.03,aa)*pack);
  body=mix(body,lamp,optic*.84);
  return body;
}
void main()`).replace(point,point+`
    if(_Gait>-.5)u_xlat0.xyz=enamel(u_xlat0.xyz);`)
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
// painted ground. Keep Unity's flash, equipment, opacity and team insignia.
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
      coat=mix(coat*.84,coat*1.03,keyLight);
      coat+=u_xlat16_24*(.068*top*ambient+vec3(.108,.089,.083)*bevel);
      coat*=1.-.28*rim;
      light*=.76;
    }
    SV_Target0.xyz=coat*1.06+light*(1.-coat)*u_xlat16_24;
  `);
}
function coriumGroundSource(source,stage=1){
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
  return source.replace('void main()',`uniform mediump sampler2D coriumBed;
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
    vec3 slope=texture(coriumBed,paintUV-gradStep,-.3).rgb-texture(coriumBed,paintUV+gradStep,-.3).rgb;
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
    vec3 detail=bed-texture(coriumBed,paintUV+1./vec2(textureSize(coriumBed,0)),-.41).rgb;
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
        const next=coriumGroundSource(raw,source.stage);
        if(next!==raw){
          ground=shader;

          return submit.call(gl,shader,next);
        }
      }
      const scene=coriumSampling(coriumStrideSource(coriumRimSource(coriumShoreSource(raw))));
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
        // A new match owns its own iframe and its own material. Use one spare
        // texture unit (Unity's terrain uses 0–4). Upload exactly once, then
        // restore the previously active program, unit and pixel unpack state.
        const current=gl.getParameter(gl.CURRENT_PROGRAM),active=gl.getParameter(gl.ACTIVE_TEXTURE);
        const flip=gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL),slot=14;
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
          window.coriumBedReady=true;
          const use=gl.useProgram,air=gl.getUniformLocation(program,'coriumAir');
          let previousTime=-1;
          gl.useProgram=function(next){
            use.call(gl,next);
            if(next===program&&previousTime!==source.air){
              gl.uniform1f(air,source.air);
              previousTime=source.air;
            }
          };
          release=()=>{gl.useProgram=use;gl.deleteTexture(map)};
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
