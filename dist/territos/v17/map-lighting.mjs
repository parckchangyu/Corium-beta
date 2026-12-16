// Scene-linear material grades. Never grade HUD, silhouettes or tactical inks.
// The stage number is the only input. Restoring a match needs no extra state.
import {mountLandmarks} from './map-landmarks.mjs';
import {mountWildlife} from './map-wildlife.mjs';
import {inlay,size} from './ground-inlay.mjs';
import {breeze} from './battle-life.js';

const rows=[
  // name, ground RGB gains, key, reflected sky, air colour, haze, wind/heat, shadow reach
  ['clear-morning', [1.08,1.04,.93],0xffedc7,0x9deaff,0x8cdde7,.15,.34,.53],
  ['high-sun',      [.97,1.09,1.12],0xfffbeb,0x7cd8ff,0x8eeaf6,.08,.49,.26],
  ['overcast',      [.68,.83,1.01],0xd5ecff,0x9bb4e9,0x96b5c8,.32,.83,.29],
  ['sunset',        [1.32,.76,.54],0xffb879,0xdcabfa,0xffb675,.28,.58,.84],
  ['moon-tide',     [.41,.62,1.03],0xb7d9ff,0x8aa5ff,0x547da8,.19,.74,.63],
  ['red-dawn',      [1.15,.83,.72],0xffc89d,0xc4a8cf,0xfbbd9b,.22,.32,.66],
  ['iron-noon',     [1.11,1.07,.94],0xffe6b3,0xffccb4,0xffd29b,.14,.48,.24],
  ['crosswind',     [1.05,.97,.74],0xffd18c,0xd6a47b,0xd09a68,.49,.86,.43],
  ['copper-dusk',   [1.20,.58,.54],0xff995a,0xd995d8,0xd6745b,.31,.60,.89],
  ['dust-front',    [.82,.69,.59],0xffb57a,0xb87a75,0xb96541,.69,1,.35],
  ['dawn-mist',     [.76,.96,1.11],0xc2ebff,0x98eaff,0x80bece,.50,.28,.55],
  ['sun-canopy',    [1.13,1.16,.84],0xfff3bf,0x96f2dc,0xb2d8ac,.23,.43,.46],
  ['violet-spores', [.93,.73,1.22],0xe0c3ff,0xad92ff,0x9b75d1,.35,.78,.36],
  ['deep-night',    [.48,.57,.98],0xbdd5ff,0x82a2ff,0x4f5496,.19,.41,.69],
  ['full-bloom',    [1.02,.84,1.26],0xffd5fa,0xbb93ff,0x9b60d7,.28,1,.55],
  ['dormant',       [.77,.86,1.1],0xd0e1ff,0x9299d7,0x6d6491,.24,.25,.37],
  ['hairline',      [.89,.88,1.04],0xe8d9ff,0xb3a2e4,0x896281,.20,.42,.47],
  ['convection',    [1.07,.91,.98],0xffd6bf,0xff9674,0xc65f4d,.17,.64,.52],
  ['pre-eruption',  [.98,.70,.85],0xffaa84,0xfb755e,0x9b3e49,.24,.82,.74],
  ['core-overload', [1.20,.74,.72],0xffae73,0xff6562,0xe95835,.30,1,.82]
];
export const profiles=Object.freeze(rows.map(([name,tint,key,sky,fog,haze,strength,reach],n)=>
  Object.freeze({name,tint:Object.freeze(tint),key,sky,fog,haze,strength,reach,stage:n+1,region:Math.floor(n/5)})));

// A single indexed batch for raking shadows. Each end of the ellipse follows
// the actual relief. Airborne actors, hidden orders and ghosts never cast one.
function contactBatch(T,i,height,p){
  const capacity=144,sides=12,points=capacity*(sides+1);
  const xyz=new Float32Array(points*3),fade=new Float32Array(points),index=[];
  for(let n=0;n<capacity;n++){
    const j=n*(sides+1);
    for(let k=0;k<sides;k++)index.push(j,j+k+1,j+(k+1)%sides+1);
  }
  const geo=new T.BufferGeometry(),pos=new T.BufferAttribute(xyz,3),alpha=new T.BufferAttribute(fade,1);
  pos.setUsage(T.DynamicDrawUsage);alpha.setUsage(T.DynamicDrawUsage);
  geo.setAttribute('position',pos);geo.setAttribute('opacityAt',alpha);geo.setIndex(index);
  const mat=new T.ShaderMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,toneMapped:false,
    vertexShader:'attribute float opacityAt; varying float a; void main(){ a=opacityAt;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader:'varying float a; void main(){gl_FragColor=vec4(.045,.036,.087,a);}'});
  mat.forceSinglePass=true;
  const mesh=new T.Mesh(geo,mat);mesh.frustumCulled=false;mesh.renderOrder=1;mesh.name='Map / low sun contacts';i.ground.add(mesh);
  const disk=Array.from({length:sides},(_,n)=>[Math.cos(n*Math.PI*2/sides),Math.sin(n*Math.PI*2/sides)]);
  let count=0;
  function add(x,z,r,k){
    if(count>=capacity||Math.max(Math.abs(x),Math.abs(z))>3.94)return;
    const length=r*p.reach,offset=length*.84;
    const at=count++*(sides+1);
    function point(m,a,b){
      const dx=offset+a*(r+length),dz=b*r*.74;
      const X=x+.6*dx+.8*dz,Z=z-.8*dx+.6*dz;
      pos.setXYZ(at+m,X,height(X+3.5,Z+3.5)+.018,Z);
    }
    point(0,0,0);fade[at]=k;
    for(let m=0;m<sides;m++)point(m+1,disk[m][0],disk[m][1]);
  }
  // A second, tapered cast anchors miniatures. Project each station onto
  // the relief so a shadow can run up a bank without bridging a depression.
  // All silhouettes reuse the existing dynamic contact batch.
  function cast(x,z,r,length,weight){
    const distance=length*(.37+.74*p.reach);
    for(let band=0;band<3&&count<capacity;band++){
      const head=band===2,offset=distance*(head?.86:band?.48:.15);
      const half=distance*(head?.25:band?.38:.28),width=r*(head?.61:band?1:.69);
      const at=count++*(sides+1);
      for(let j=-1;j<sides;j++){
        const u=offset+(j<0?0:disk[j][0]*half),v=j<0?0:disk[j][1]*width;
        const X=x+u*.6+v*.8,Z=z-u*.8+v*.6;
        pos.setXYZ(at+1+j,X,height(X+3.5,Z+3.5)+.019,Z);
      }
      fade[at]=weight*(head?.77:1);
    }
  }
  function step(low){
    count=0;
    for(const [u,{g}] of i.actorsByUnit){
      if(!g.visible||u.hidden||u.live===false||(!u.id&&(!u.hp||low))||g.userData.dropHeight>.08)continue;
      const x=g.position.x,z=g.position.z;
      add(x,z,u.id?.34:.16,u.id?.46:.3);
      if(!low&&u.id)cast(x,z,.24,.77,.31);
    }
    for(const g of i.props.children){
      if(!g.visible)continue;
      if(g.position.y>height(g.position.x+3.5,g.position.z+3.5)+.14)continue;
      const rock=g.userData.rock?.body;
      if(rock?.position.y>.08)continue;
      const x=g.position.x,z=g.position.z,tier=g.userData.mineTier;
      const r=tier==='small'?.26:tier==='large'?.46:.4;
      add(x,z,r,.35);
      if(!low)cast(x,z,r*.88,tier==='small'?.45:tier==='large'?.94:.72*(rock?.scale.y??1),.29);
    }
    mesh.visible=count>0;geo.setDrawRange(0,count*sides*3);
    pos.needsUpdate=alpha.needsUpdate=true;
  }
  return {step,dispose(){mesh.removeFromParent();geo.dispose();mat.dispose()}};
}

// Start with neutral pigment. A stage switch can discard an unfinished
// worker without leaving a texture referenced by the following match.
export function groundStamp(T,stage){
  const map=new T.DataTexture(new Uint8Array([128,0,0,0]),1,1,T.RGBAFormat);
  map.magFilter=map.minFilter=T.NearestFilter;
  map.generateMipmaps=false;map.needsUpdate=true;
  let worker=null,closed=false;
  const uniform={value:map};
  function finish(data){
    if(closed||uniform.value!==map)return;
    worker?.terminate();worker=null;
    // Replacing a GPU texture avoids resizing its immutable allocation.
    const full=new T.DataTexture(data,size,size,T.RGBAFormat);
    full.magFilter=full.minFilter=T.NearestFilter;
    full.generateMipmaps=false;full.needsUpdate=true;
    uniform.value=full;map.dispose();
  }
  const fallback=()=>{if(!closed&&uniform.value===map)finish(inlay(stage))};
  try{
    worker=new Worker(new URL('./ground-inlay-worker.mjs',import.meta.url),{type:'module'});
    worker.onmessage=e=>finish(e.data);
    worker.onerror=e=>{e.preventDefault();fallback()};
    worker.postMessage(stage);
  }catch{fallback()}
  return {uniform,get ready(){return uniform.value!==map},
    dispose(){if(closed)return;closed=true;worker?.terminate();worker=null;uniform.value.dispose()}};
}

export function lighting(T,i,stage,height){
  const profile=profiles[stage-1];
  if(!profile)return null;
  const {tint,haze,sky,key,fog,strength}=profile;
  const reference=i.groundLight;
  i.groundLight={...reference,gain:reference.gain.map((g,j)=>g*(.84+.42*strength)+(tint[j]-1)*.088)};
  i.key.color.setHex(key).lerp(new T.Color(0xfff3dc),.43);
  i.rim.color.setHex(sky);i.rim.intensity=.66+strength*.29;
  i.hemi.color.setHex(sky).lerp(new T.Color(0xc7e8ff),.68);
  const stamp=groundStamp(T,stage);
  const uniforms={
    inlayMap:stamp.uniform,landTint:{value:new T.Vector3(...tint)},airColor:{value:new T.Color(fog)},
    airDensity:{value:haze},intensityMap:{value:strength},climateTime:{value:0},
    reducedCost:{value:0},thermal:{value:0},flux:{value:new T.Vector4()},
    surge:{value:-1},hotspot:{value:new T.Vector3(0,0,-1)}
  };
  const setup={stage,height,profile};
  const contacts=contactBatch(T,i,height,profile);
  const landmarks=mountLandmarks(T,i.ground,setup),wildlife=mountWildlife(T,i.ground,setup);
  let lastTime=null;
  function step(e,scene,time,low){
    const reduced=!!e.reduced,clock=reduced?0:time;
    const u=uniforms,env=scene.environment;
    const dt=lastTime===null?0:Math.max(0,Math.min(.1,time-lastTime));lastTime=time;
    u.climateTime.value=Math.floor(clock*(low?8:16))/(low?8:16);
    u.reducedCost.value=low||reduced?1:0;
    u.thermal.value=env?.warning?(reduced?.36:.53+.21*Math.sin(clock*(scene.phase==='action'?3.4:1.9))):0;
    u.surge.value=-1;u.hotspot.value.z=-1;
    if(!reduced&&env?.cues)for(const c of env.cues){
      const age=time-c.at;
      if(age<0||age>=1.2)continue;
      if(c.type==='pulse'){
        u.thermal.value=Math.max(u.thermal.value,1-age/1.2);
        const h=(c.size-1)/2-3.5;
        u.hotspot.value.set(c.x+h,c.y+h,age);
      }else if(c.type==='bloom'){
        const old=env.cues.find(d=>d.type==='ebb'&&d.at===c.at);
        if(old){
          u.flux.value.set(old.x-3.5,old.y-3.5,c.x-3.5,c.y-3.5);
          u.surge.value=age/1.2;
        }
      }
    }
    i.wind.windOn.value*=.76+.44*strength;
    const frame={time:clock,dt,scene,e,low,reduced,rotation:e.rotation||0,wind:breeze(clock),profile};
    contacts.step(low);landmarks.step(frame);wildlife.step(frame);
  }
  return {profile,uniforms,stamp,step,dispose(){stamp.dispose();contacts.dispose();landmarks.dispose();wildlife.dispose()}};
}
