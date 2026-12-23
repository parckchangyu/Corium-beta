// The actor pass and terrain use different pixel grids. A light-space depth
// texture gives baked, unlit terrain moving cast shadows without changing the
// geometry, collider, grid, or the timing of the animated skeleton.
const houses={union:0,black_comet:1,astra:2,monarch:3};
const palette=[
  [0xffdb9e,0xb2d6ff,0x90b7ff,3.52,1.93,1.32],
  [0xffcca0,0xffedda,0x7a9adc,3.36,1.86,1.53],
  [0xffedc0,0xc4d5ff,0xc992ff,3.00,1.84,1.82],
  [0xffd4a0,0xc7d6ff,0xff793b,2.86,1.90,2.18]
];
export function actorResolution(width,height,dpr,low,preview){
  if(preview||low)return Math.min(.96,dpr);
  // Keep more of each short screen's available samples. Align world and
  // character pixels at DPR 1. No upscaling over the native client buffer.
  const ceiling=height<=440?1.44:1.28;
  return Math.min(dpr,ceiling,Math.max(1,Math.sqrt(960000/Math.max(1,width*height))));
}
export function createLighting(T,i){
  const light=new T.OrthographicCamera(-7.6,7.6,7.6,-7.6,.1,36);
  light.position.set(-11.5,9,1.72);light.lookAt(0,0,0);light.updateMatrixWorld();
  const matrix=new T.Matrix4().multiplyMatrices(light.projectionMatrix,light.matrixWorldInverse);
  const globals={sunSpace:{value:matrix},sunDepth:{value:null},sunGain:{value:0},sunTexel:{value:1/768},
    fieldTone:{value:new T.Vector3(1,1,1)},horizon:{value:new T.Vector3()}};
  let depth,target,stage,last=-Infinity,frameCount=0,mode='off',armed=false;
  function season(n){
    if(stage===n)return;
    stage=n;
    const region=Math.max(0,Math.min(3,Math.floor((n-1)/5)));
    const [key,hemi,rim,strength,sky,edge]=palette[region];
    const variation=[0,.11,-.065,.06,-.1][(n-1)%5]||0;
    i.key.color.setHex(key);i.key.intensity=strength+variation;
    i.key.position.copy(light.position);
    i.hemi.color.setHex(hemi);i.hemi.intensity=sky;
    i.rim.color.setHex(rim);i.rim.intensity=edge;
    i.rim.position.set(3.4,3.1,-8);
    globals.fieldTone.value.fromArray([[1.08,.955,.855],[1.05,.95,.895],[.955,1.025,1.025],[.98,.96,1.065]][region]);
    globals.horizon.value.fromArray([[.067,.048,.066],[.048,.034,.081],[.06,.046,.086],[.065,.04,.06]][region]);
    last=-Infinity;
  }
  function receive(m){
    const before=m.onBeforeCompile,cache=m.customProgramCacheKey();
    m.customProgramCacheKey=()=>cache+'-dusk-cast-2';
    m.onBeforeCompile=function(s,r){
      before.call(this,s,r);
      if(!s.vertexShader.includes('#include <begin_vertex>')||!s.fragmentShader.includes('#include <colorspace_fragment>'))return;
      Object.assign(s.uniforms,globals);
      s.vertexShader='uniform mat4 sunSpace; varying vec3 crSun; varying vec2 crTerrain;\n'+s.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n vec4 crScene=modelMatrix*vec4(transformed,1.);crSun=(sunSpace*crScene).xyz*.5+.5;crTerrain=crScene.xz;');
      s.fragmentShader=`
        uniform sampler2D sunDepth;
        uniform float sunGain,sunTexel;
        uniform vec3 fieldTone,horizon;
        varying vec3 crSun;
        varying vec2 crTerrain;
        float crShadow(vec2 uv){
          return step(texture2D(sunDepth,uv).r+.00075,crSun.z);
        }
        vec3 gradeField(vec3 rgb){
          float edge=smoothstep(2.6,6.0,length(crTerrain));
          float angle=smoothstep(-4.5,4.5,crTerrain.x-.16*crTerrain.y);
          vec3 lit=rgb*fieldTone*mix(1.06,.945,angle);
          lit=mix(lit,vec3(dot(lit,vec3(.24,.63,.13))),.045*(1.-edge));
          lit=mix(lit,lit*vec3(.91,.93,1.02),edge);
          // Compare only the projected model surfaces. The floor is not a
          // caster, so a hill cannot shadow itself or darken a tactical glyph.
          if(sunGain>0. && max(abs(crSun.x-.5),abs(crSun.y-.5))<.496){
            vec2 d=vec2(sunTexel*.58,0.);
            float a=crShadow(crSun.xy+d.xy)+crShadow(crSun.xy-d.xy)
                    +crShadow(crSun.xy+d.yx)+crShadow(crSun.xy-d.yx);
            lit=mix(lit,lit*vec3(.374,.392,.499)+horizon,a*.25*sunGain);
          }
          return lit;
        }
      `+s.fragmentShader.replace('#include <colorspace_fragment>','#include <colorspace_fragment>\n gl_FragColor.rgb=gradeField(gl_FragColor.rgb);');
    };
  }
  function render(time,low){
    if(low){globals.sunGain.value=0;mode='contact';last=-Infinity;return}
    if(!target){
      depth=new T.MeshDepthMaterial({side:T.DoubleSide,colorWrite:false,depthWrite:true});
      target=new T.WebGLRenderTarget(768,768,{minFilter:T.NearestFilter,magFilter:T.NearestFilter,generateMipmaps:false});
      target.depthTexture=new T.DepthTexture(768,768,T.UnsignedIntType);
      target.depthTexture.magFilter=target.depthTexture.minFilter=T.NearestFilter;
      globals.sunDepth.value=target.depthTexture;
    }
    globals.sunGain.value=.88;mode='projected';
    const r=i.renderer,scene=i.scene;
    // Limit the additional skinned pass independently of the simulation.
    if(armed&&time>last&&time-last<.032)return;
    const original=r.getRenderTarget(),mat=scene.overrideMaterial,bg=scene.background;
    const groups=[i.ground,i.props,i.fx],visible=groups.map(g=>g.visible),hidden=[];
    try{
      groups.forEach(g=>g.visible=false);
      i.actors.traverseVisible(o=>{
        if(o.isPoints||o.isMesh && (o.material?.transparent||o.material?.depthWrite===false||o.userData.noCast)){
          hidden.push(o);o.visible=false;
        }
      });
      r.setRenderTarget(target);scene.overrideMaterial=depth;scene.background=null;
      r.render(scene,light);frameCount++;armed=true;last=time;
    }finally{
      hidden.forEach(o=>o.visible=true);groups.forEach((g,k)=>g.visible=visible[k]);
      scene.overrideMaterial=mat;scene.background=bg;r.setRenderTarget(original);
    }
  }
  return {season,receive,render,dispose(){target?.dispose();depth?.dispose()},
    info:()=>({mode,frameCount,stage,size:target?.width||0})};
}
// Existing materials may own the cloth deformation, dissolve, or promotion
// shader. Compose after those hooks. No extra texture fetches or GLB changes.
const styled=new WeakSet();
export function finishActor(group,faction,carrier=false){
  const index=houses[faction]??0;
  group.traverse(o=>{
    if(!o.isMesh)return;
    for(const m of Array.isArray(o.material)?o.material:[o.material]){
      if(!m?.isMeshStandardMaterial||styled.has(m))continue;
      styled.add(m);
      const prior=m.onBeforeCompile,prevKey=m.customProgramCacheKey();
      // Neutral steel catches narrow sun-lit highlights. Chromatic cloth,
      // wood and skin keep their broad diffuse response.
      const material=[.76,.57,.24,1][index],shine=carrier?1.32:1;
      const hullTone=['vec3(.54,.82,1.32)','vec3(1.07,.77,.60)','vec3(.85,.57,.41)','vec3(.89,.96,1.09)'][index];
      m.roughness=.72;m.metalness=.08;
      m.customProgramCacheKey=()=>prevKey+'-corium-metal-'+index+'-'+Number(carrier);
      m.onBeforeCompile=function(s,r){
        prior.call(this,s,r);
        if(s.fragmentShader.includes('float coriumSteel='))return;
        s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`
          #include <roughnessmap_fragment>
          vec3 texBase=diffuseColor.rgb;
          float crV=max(texBase.r,max(texBase.g,texBase.b));
          float crChroma=(crV-min(texBase.r,min(texBase.g,texBase.b)))/max(.02,crV);
          float coriumSteel=(1.-smoothstep(.22,.76,crChroma))*smoothstep(.015,.28,crV)*${material.toFixed(2)};
          roughnessFactor=mix(.79,.33,coriumSteel);
          ${carrier?'diffuseColor.rgb*=mix(vec3(1.),'+hullTone+',.86);':''}
          diffuseColor.rgb*=1.+.23*smoothstep(.014,.20,crV);
        `).replace('#include <metalnessmap_fragment>',`
          #include <metalnessmap_fragment>
          metalnessFactor=mix(.025,.46,coriumSteel);
        `).replace('#include <opaque_fragment>',`
          vec3 N=normalize(normal);
          float edge=1.-abs(N.z);
          float rim=smoothstep(.34,.84,edge);
          float lightSide=smoothstep(-.5,.85,dot(N,normalize(vec3(-.83,.74,.18))));
          vec3 reflection=mix(vec3(.28,.43,.68),vec3(1.,.72,.35),lightSide);
          outgoingLight+=diffuseColor.rgb*vec3(.094,.128,.16);
          outgoingLight+=reflection*rim*(.136+.37*coriumSteel)*${shine.toFixed(2)};
          outgoingLight+=vec3(.95,.84,.68)*coriumSteel*smoothstep(.82,.96,dot(N,normalize(vec3(-.48,.52,.76))))*.26;
          #include <opaque_fragment>
        `);
      };
      m.needsUpdate=true;
    }
  });
}

// Place the running lights on the approved hull, not a separate guessed
// bounding box. A handful of local rays run once, before the first voyage.
export function fitRunningLights(T,row){
  const hull=row.g;
  if(!hull.userData.externalCarrier)return;
  const size=row.size;
  const amber=0xffb34c,ice=0x49d9ff,leaf=0x54ffbb;
  const rigs={
    union:[amber,ice,.02,-.26,[.24,-.29]],
    black_comet:[0xff7938,amber,-.12,-.20,[.22,.07,-.21]],
    astra:[0xffdf79,leaf,-.05,-.09,[.23,.14,.05,-.04,-.13,-.22]],
    monarch:[ice,0xffc469,.04,-.20,[.21,.12,-.09,-.19]]
  };
  const [front,side,noseY,y,rails]=rigs[row.faction];
  const vertices=[],inks=[],widths=[],ray=new T.Raycaster(),rgb=new T.Color();
  hull.updateMatrixWorld(true);
  function put(x,h,z,dx,dz,tone,width){
    ray.set(new T.Vector3(x*size.x,h*size.y,z*size.z),new T.Vector3(dx,0,dz));
    const hit=ray.intersectObject(hull,true)[0];
    if(!hit)return;
    const p=hit.point.addScaledVector(ray.ray.direction,-.027);
    vertices.push(p.x,p.y,p.z);inks.push(...rgb.setHex(tone).toArray());widths.push(width);
  }
  put(0,noseY,1,0,-1,front,row.faction==='union'?.66:.30);
  for(const s of [-1,1])for(const z of rails){
    put(s,y,z,-s,0,side,row.faction==='astra'?.17:row.faction==='union'?.35:.24);
  }
  if(!vertices.length)return;
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setAttribute('lamp',new T.Float32BufferAttribute(inks,3));
  g.setAttribute('width',new T.Float32BufferAttribute(widths,1));
  const u={resolution:{value:1},power:{value:1}};
  const m=new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,
    vertexShader:`attribute vec3 lamp;attribute float width;uniform float resolution;varying vec3 ink;
      void main(){ink=lamp;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_PointSize=clamp(resolution*width,3.,56.);}`,
    fragmentShader:`uniform float power;varying vec3 ink;
      void main(){vec2 p=gl_PointCoord*2.-1.;float d=length(p);
        float halo=pow(max(0.,1.-d),3.);
        float core=1.-smoothstep(.19,.31,d);
        float opacity=clamp((halo*1.8+core)*power,0.,1.);
        if(opacity<.015)discard;
        gl_FragColor=vec4((ink*1.65+vec3(.54)*core)*power,opacity);}`});
  const lamp=new T.Points(g,m);lamp.name='Hull running lights';lamp.userData.ownGeometry=lamp.userData.ownMaterial=lamp.userData.noCast=true;
  hull.add(lamp);
  row.runLights=(time,reduced,px,hp,max,thrust)=>{
    lamp.visible=hp>0;
    const fade=hp/max,dim=fade<.1?.31:fade<.25?.6:1;
    u.power.value=dim*(reduced?1:.92+.08*Math.sin(time*2.87)+.19*thrust);
    u.resolution.value=px*hull.scale.x;
  };
}
