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
    if(max(abs(vs_TEXCOORD0.x),abs(vs_TEXCOORD0.z))>4.995)discard;`);
}
// Diffuse bounce and a narrow grazing light separate silhouettes from the
// painted ground. Keep Unity's flash, equipment, opacity and team insignia.
function coriumFigureSource(s,stage){
  const output='SV_Target0.xyz = vec3(u_xlat16_24) * u_xlat16_3.xyz;';
  if(!s.includes('_Action.yyy')||!s.includes('sampler2D _Sign;')||
     !s.includes('dot(vs_TEXCOORD2.xyz, vs_TEXCOORD2.xyz)')||
     !s.includes('hlslcc_mtx4x4unity_MatrixV[2].z')||!s.includes(output))return s;
  const rim=['.52,.88,1.','.99,.63,.34','.61,.94,.77','1.,.41,.22'][Math.floor((stage-1)/5)];
  return s.replace(output,output+`
    vec3 eye=vec3(hlslcc_mtx4x4unity_MatrixV[0].z,hlslcc_mtx4x4unity_MatrixV[1].z,
                  hlslcc_mtx4x4unity_MatrixV[2].z);
    vec3 normal=normalize(vs_TEXCOORD2.xyz);
    float rim=1.-smoothstep(.06,.49,abs(dot(normal,eye)));
    float keyLight=smoothstep(-.33,.84,dot(normal,vec3(-.43,.8,-.41)));
    vec3 ambient=vec3(${rim});
    vec3 coat=SV_Target0.xyz;
    vec3 light=ambient*(.048+.143*rim)*(.65+.35*keyLight);
    light+=vec3(1.,.95,.84)*.075*keyLight;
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
    vec3 dusk;
    if(_Region<.5){
      float water=smoothstep(.08,.30,bed.b-bed.r)*away;
      vec2 crest=vec2(swell,stream)*.0027*water;
      bed=mix(bed,texture(coriumBed,paintUV+crest,-.4).rgb,water);
      bed+=vec3(.18,.41,.4)*water*pow(max(0.,.52*swell+.48*stream),3.);
      dusk=vec3(.018,.133,.201);
    }else if(_Region<1.5){
      float wind=sin(.76*face.x-1.51*face.y-.59*t+breath);
      bed*=vec3(1.,1.04,1.065)*(.98+.05*wind);
      bed+=vec3(.19,.117,.058)*away*max(0.,wind);
      dusk=vec3(.166,.054,.095);
    }else if(_Region<2.5){
      float leaf=.55+.32*sin(3.2*face.x+.42*t+stream*.28)+.23*swell;
      bed*=vec3(.78,.955,1.18)*(.91+.12*leaf);
      bed+=vec3(.035,.055,.083)+vec3(.09,.092,.042)*leaf*breath;
      dusk=vec3(.025,.109,.119);
    }else{
      float vein=smoothstep(.11,.45,bed.r-bed.b);
      bed+=vec3(.29,.098,.013)*vein*(.32+breath+.28*stream);
      bed+=vec3(.073,.008,.046)*breath;
      dusk=vec3(.159,.027,.086);
    }
    vec3 detail=bed-texture(coriumBed,paintUV+1./vec2(textureSize(coriumBed,0)),-.41).rgb;
    bed+=clamp(detail,vec3(-.059),vec3(.046))*.46;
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
      return submit.call(gl,shader,coriumFigureSource(coriumRimSource(coriumShoreSource(raw)),source.stage));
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
