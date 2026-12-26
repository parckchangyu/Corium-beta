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
function districtSun(stage){
  const region=Math.max(0,Math.min(3,Math.floor((stage-1)/5)));
  const shift=[-.7,.35,0,.64,-.26][(stage-1)%5]||0;
  const [y,z,gain]=[[9.95,2.12,.83],[8.83,-.84,.91],[11.42,3.65,.72],[9.16,-2.76,.86]][region];
  return {x:-11.5,y:y+shift,z:z+.47*shift,gain};
}
export function createLighting(T,i){
  let seasonalGain=.88;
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
    const sun=districtSun(n);
    seasonalGain=sun.gain;
    light.position.set(sun.x,sun.y,sun.z);
    light.lookAt(0,0,0);light.updateMatrixWorld();
    matrix.multiplyMatrices(light.projectionMatrix,light.matrixWorldInverse);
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
            lit=mix(lit,lit*vec3(.28,.334,.477)+horizon,a*.25*sunGain);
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
    globals.sunGain.value=seasonalGain;mode='projected';
    const r=i.renderer,scene=i.scene;
    // Limit the additional skinned pass independently of the simulation.
    if(armed&&time>last&&time-last<.032)return;
    const original=r.getRenderTarget(),mat=scene.overrideMaterial,bg=scene.background;
    const groups=[i.ground,i.props,i.fx],visible=groups.map(g=>g.visible),hidden=[];
    try{
      groups.forEach(g=>g.visible=false);
      // The terrain never casts on itself. Only the raised headlands
      // contribute a static silhouette, without camera-dependent cutaways.
      const bank=i.headlands?.caster;
      if(bank?.visible){
        i.ground.visible=true;
        for(const o of i.ground.children)if(o!==bank&&o.visible){
          hidden.push(o);o.visible=false;
        }
      }
      // The same depth target grounds the ore and cover. Exclude contact
      // cards, guidance decals and all other transparent surfaces.
      if(i.props.children.length)i.props.visible=true;
      const omit=o=>{
        if(o.isPoints||o.isMesh && (o.material?.transparent||o.material?.depthWrite===false||o.userData.noCast)){
          hidden.push(o);o.visible=false;
        }
      };
      i.actors.traverseVisible(omit);i.props.traverseVisible(omit);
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
  const run=fitMachinery(T,row,ray);
  if(!vertices.length){
    row.runLights=(time,reduced,px,hp,max,thrust)=>run?.(time,reduced,thrust,hp/max);
    return;
  }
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
    run?.(time,reduced,thrust,hp/max);
    lamp.visible=hp>0;
    const fade=hp/max,dim=fade<.1?.31:fade<.25?.6:1;
    u.power.value=dim*(reduced?1:.92+.08*Math.sin(time*2.87)+.19*thrust);
    u.resolution.value=px*hull.scale.x;
  };
}

// Mechanical add-ons share one instanced batch per carrier. Hull dimensions,
// hit-testing, animation time and the approved carrier model remain unchanged.
function fitMachinery(T,row,ray) {
  const hull=row.g,size=row.size,key=row.faction,parts=[],anchors=[];
  const metal=0x8a99a5,brass=0xf8b654,steel=0x425268,black=0x1c2637;
  const point=new T.Vector3(),axis=new T.Vector3();
  const socket=(s,y,z)=>{
    point.set(s*size.x,y*size.y,z*size.z);
    ray.set(point,axis.set(-s,0,0));
    const hit=ray.intersectObject(hull,true)[0];
    if(!hit||s*hit.point.x<.13*size.x)return null;
    return hit.point.addScaledVector(axis,-.018);
  };
  const box=(p,x,y,z,w,h,l,c,rx=0,rz=0)=>{
    const part={x:p.x+x,y:p.y+y,z:p.z+z,w,h,l,c,rx,rz};
    parts.push(part);return part;
  };
  // A pin must meet the body under the rail even on a tapered hull. Ray
  // samples are taken before any hardware is attached, in hull coordinates.
  const bridge=(s,target,y,z,h,l)=>{
    const skin=socket(s,y,z);
    if(!skin)return;
    const gap=Math.max(0,(target.x-skin.x)*s);
    if(gap<.018)return;
    const base={x:target.x-s*(gap*.5+.022),y:skin.y,z:skin.z};
    box(base,0,0,0,gap+.055,h,l,steel);
    box(base,0,h*.4,0,gap+.055,h*.16,l*.85,metal);
  };
  const {sin,cos,PI}=Math;
  for(const s of [-1,1]){
    if(key==='union'){
      // Twin cranks driving one coupling rod. Pick the rail tangent with
      // two additional ray samples so neither end cuts into the boiler.
      const mid=socket(s,-.105,-.018);
      if(!mid)continue;
      const width=.29*size.z;
      for(const z of [-.16,.135]){
        const hit=socket(s,-.105,z);
        if(hit)mid.x=s*Math.max(s*mid.x,s*hit.x);
      }
      for(const z of [-.153,-.012,.119])bridge(s,mid,-.105,z,.105,.078);
      box(mid,0,0,0,.065,.145,width+.19,black);
      box(mid,.035*s,.064,0,.044,.028,width+.18,brass);
      const pins=[];
      for(const end of [-1,1]){
        const z=end*width*.5;
        box(mid,.04*s,0,z,.07,.171,.171,steel,.785);
        box(mid,.075*s,0,z,.04,.119,.119,metal,.785);
        pins.push(box(mid,.107*s,0,z,.04,.069,.069,brass));
      }
      const rod=box(mid,.09*s,0,0,.044,.047,width,0xffca79);
      anchors.push((t,drive,health)=>{
        const a=t*4.2+(s<0?PI/2:0),r=.043+.023*drive;
        rod.z=mid.z+sin(a)*r;rod.y=mid.y+cos(a)*r;
        pins.forEach((p,i)=>{p.z=rod.z+(i-.5)*width;p.y=rod.y;p.rx=a});
        rod.c=health<.27?0xca7549:0xffdc96;
      });
    }else if(key==='black_comet'){
      for(const [j,z] of [-.24,-.10,.09].entries()){
        const at=socket(s,j===1?-.04:-.062,z);if(!at)continue;
        const w=(j===1?.113:.088)*size.z,h=.13+.034*j;
        bridge(s,at,-.04,z,.056,w*.66);
        bridge(s,at,j===1?-.04:-.062,z+w*.22/size.z,.051,w*.43);
        box(at,0,.01,0,.057,.052,w+.045,0x372d2d);
        const plate=box(at,.036*s,-h*.46,0,.055,h,w,[0xa05b33,0x6d7983,0xbb764b][j]);
        const trim=box(at,.065*s,-h*.73,0,.019,.024,w*.87,j===1?0xffad54:0xd9c09b);
        anchors.push((t,drive,health)=>{
          const swing=s*(.12+.09*j+(.055+.18*drive+(1-health)*.09)*sin(t*(4.2+j)+j+s));
          plate.rz=trim.rz=swing;
          plate.x=at.x+s*.034+h*.46*sin(swing);plate.y=at.y-h*.46*cos(swing);
          trim.x=at.x+s*.066+h*.73*sin(swing);trim.y=at.y-h*.73*cos(swing);
        });
      }
    }else if(key==='astra'){
      for(let j=0;j<7;j++){
        const at=socket(s,.012+.061*sin(j*.89),-.285+.086*j);if(!at)continue;
        box(at,0,0,0,.054,.084,.138,0x613d2a,-.38*cos(j*.89));
        const bud=box(at,.035*s,0,0,.048,.034,.112,0xf1a94e,-.38*cos(j*.89));
        anchors.push((t,drive,health)=>{
          const flow=.5+.5*cos(3.15*t-j*.97);
          bud.h=.033+.031*flow;bud.c=health<=0?0x6e4d31:health<.25?0xb87137:flow>.81?0xffedaa:flow>.48?0xffb849:0xc97628;
        });
      }
    }else if(key==='monarch'){
      for(const z of [-.214,.167]){
        const at=socket(s,-.255,z)||socket(s,-.164,z);if(!at)continue;
        box(at,0,-.016,0,.145,.163,.205,0x4b5976);
        box(at,.039*s,-.092,0,.157,.04,.223,0xb2d0ff);
        for(const i of [-1,1]){
          const blade=box(at,.082*s,-.014,.069*i,.045,.158,.046,0xe5cc8b);
          anchors.push((t,drive)=>{blade.rx=i*(.22+.41*drive+.049*sin(t*3.2))});
        }
        const jet=box(at,.04*s,-.124,0,.077,.061,.12,0x70bdff);
        anchors.push((t,drive,health)=>{
          jet.h=health<=0?.001:.054+.109*drive+.014*sin(t*7.16+s);
          jet.y=at.y-.09-.5*jet.h;
          jet.c=health<.25?0xed885a:drive>.3?0xb7f7ff:0x57bdff;
        });
      }
    }
  }
  if(!parts.length)return null;
  const g=new T.BoxGeometry(1,1,1),a=g.attributes.normal,face=[];
  for(let k=0;k<a.count;k++){
    const brightness=.68+.32*a.getY(k)-.076*a.getZ(k);
    face.push(brightness,brightness,brightness);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(face,3));
  const material=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
  const batch=new T.InstancedMesh(g,material,parts.length);
  batch.userData.ownGeometry=batch.userData.ownMaterial=batch.userData.noCast=true;
  batch.name='Carrier drive / '+key;batch.frustumCulled=false;
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
  g.addEventListener('dispose',()=>batch.dispose());
  const pose=new T.Object3D(),ink=new T.Color();
  hull.add(batch);
  let stamp=-1,lastDrive=-1,lastHealth=-1;
  return (time,reduced,thrust,health)=>{
    batch.visible=globalThis.CORIUM_VIEW?.quality!=='low';
    if(!batch.visible)return;
    const drive=reduced||health<=0?0:Math.min(1,Math.max(0,thrust||row.visual?.flight?.thrust||0));
    const t=reduced?0:health<=0?Math.max(0,stamp):Math.floor(time*24)/24;
    if(stamp===t&&lastDrive===drive&&lastHealth===health)return;
    stamp=t;lastDrive=drive;lastHealth=health;
    for(const animate of anchors)animate(t,drive,health);
    let colors=false;
    parts.forEach((p,j)=>{
      pose.position.set(p.x,p.y,p.z);pose.rotation.set(p.rx,0,p.rz);
      pose.scale.set(p.w,p.h,p.l);pose.updateMatrix();
      batch.setMatrixAt(j,pose.matrix);
      if(p.tint!==p.c||p.offline!==(health<=0)){
        p.offline=health<=0;
        batch.setColorAt(j,ink.setHex(p.c).multiplyScalar(p.offline?.38:1));
        p.tint=p.c;colors=true;
      }
    });
    batch.instanceMatrix.needsUpdate=true;
    if(colors)batch.instanceColor.needsUpdate=true;
  };
}
