// The approved player exports the ground material at WebGL link time. Insert
// our albedo before relief lighting, native shadows, mining labels and focus.
// Do not touch the binary, the Unity source textures or global GL prototypes.
function coriumGroundSource(source){
  const light='u_xlat0.xyz = u_xlat1.xyz * vec3(vs_TEXCOORD2);';
  if(source.includes('sampler2D coriumBed;')||!source.includes('_StageGrid')||!source.includes('_ShadowMapTexture')||
      !source.includes('_Cells')||!source.includes('_ViewA')||!source.includes('_ViewB')||
      !source.includes('vs_TEXCOORD4')||!source.includes('uniform mediump sampler2D _MainTex;')||
      !source.includes('void main()')||source.split(light).length!==2)return source;
  return source.replace('void main()',`uniform mediump sampler2D coriumBed;
void main()`).replace(light,`
    vec2 bedPoint=vs_TEXCOORD4.xy;
    // Fold the material back over the break in slope before dissolving
    // into the distant painted plate. This keeps the terraces connected.
    vec2 wrapped=sign(bedPoint)*(5.-abs(5.-abs(bedPoint)));
    vec2 uvBed=wrapped*.1+.5;
    vec4 bed=texture(coriumBed,uvBed,-.63);
    float rim=max(abs(bedPoint.x),abs(bedPoint.y));
    float lightEdge=1.-smoothstep(4.92,_Region<.5?5.40:6.07,rim);
    // Carry through some of the native baked relief. Outside the rim the
    // original coastal surf and volcanic background keep their own clocks.
    float stain=_Region<.5?.89:.76;
    vec2 shoulder=abs(bedPoint);
    float hollow=smoothstep(2.42,5.18,min(shoulder.x,shoulder.y));
    float edgeShade=smoothstep(3.7,5.24,rim)*(.075+.21*hollow)
      +.26*smoothstep(4.98,5.44,rim);
    bed.rgb*=1.-edgeShade;
    bed.rgb+=vec3(.022,.06,.085)*hollow;
    // The core's hot interior stains the exposed lower lip of the basalt.
    if(_Region>2.5)bed.rgb+=vec3(.33,.067,.006)*smoothstep(5.04,5.64,rim);
    // Recover the steep lip of a sunlit plate across the distance transition.
    vec2 texel=1./vec2(textureSize(coriumBed,0));
    vec3 rough=bed.rgb-texture(coriumBed,uvBed+texel*vec2(1.,1.),-.43).rgb;
    bed.rgb+=clamp(rough,vec3(-.09),vec3(.07))*.46;
    u_xlat1.xyz=mix(u_xlat1.xyz,bed.rgb,stain*bed.a*lightEdge);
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
        const next=coriumGroundSource(raw);
        if(next!==raw){
          ground=shader;
          gl.shaderSource=submit;
          return submit.call(gl,shader,next);
        }
      }
      return submit.call(gl,shader,raw);
    };
    gl.linkProgram=function(program){
      const result=link.call(gl,program);
      if(!ground||!gl.getAttachedShaders(program)?.includes(ground))return result;
      gl.linkProgram=link;
      // The player enumerates its samplers immediately after linkProgram,
      // assigning all custom names to its default unit. Bind after setup.
      window.coriumFinishGround=()=>{
        delete window.coriumFinishGround;
        // A new match owns its own iframe and its own material. Use one spare
        // texture unit (Unity's terrain uses 0–4). Upload exactly once, then
        // restore the previously active program, unit and pixel unpack state.
        const current=gl.getParameter(gl.CURRENT_PROGRAM),active=gl.getParameter(gl.ACTIVE_TEXTURE);
        const flip=gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL),slot=14;
        gl.activeTexture(gl.TEXTURE0+slot);
        const previous=gl.getParameter(gl.TEXTURE_BINDING_2D);
        try{
          if(previous||!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('Ground layout');
          const map=gl.createTexture(),key=gl.getUniformLocation(program,'coriumBed');
          if(!map||!key)throw Error('Ground texture');
          gl.bindTexture(gl.TEXTURE_2D,map);
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
          gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
          gl.generateMipmap(gl.TEXTURE_2D);
          gl.useProgram(program);gl.uniform1i(key,slot);
          window.coriumBedReady=true;
          release=()=>gl.deleteTexture(map);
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
