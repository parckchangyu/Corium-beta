// Render-side history only. Coordinates are grid x/y until vertices are emitted.
import {breeze} from './battle-life.js?rev=74ca4d07511ec3f76694bf1bf306dcc51e0f06ba';
const {sin,cos,PI,abs}=Math,TAU=2*PI;
const clamp=x=>Math.min(1,Math.max(0,x));
const fract=x=>x-Math.floor(x);
const noise=n=>fract(sin(n*127.1+41.81)*43758.5453);
const valid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.x<=7&&p.y>=0&&p.y<=7;
// Linear-light gains on the lower part of the sculpt. Neutral on display stands.
// The hemi affects lit materials. The hem tint also reaches baked, unlit GLBs.
const reflected=[
  {ground:0x526e72,gain:[-.045,.128,.158]}, // sea
  {ground:0x86604b,gain:[.155,.049,-.052]}, // iron
  {ground:0x656183,gain:[.061,-.026,.164]}, // grove
  {ground:0x915141,gain:[.215,.028,-.082]}  // core
];
export function groundLight(stage){
  return reflected[Math.floor((stage-1)/5)]??{ground:0x6b6859,gain:[0,0,0]};
}
const soil=[0x865634,0x5c3526,0x403336,0x352537];
const dust=[0xeeca89,0xc58f67,0xb3c97b,0xffaf52];
const hullTint={union:0x92dcff,black_comet:0xffaa5a,astra:0x9cf9cd,monarch:0xffdf8a};
const parts={union:0x778390,black_comet:0x984932,astra:0x7c973d,monarch:0xb4ac98};
export const LIMITS=Object.freeze({traces:28,steps:30,air:54,lowAir:23});

// Track resolved, public events, never a command, cast, hidden trap or preview.
// Keep rare events separate so a column of marching units cannot evict a crater.
export function groundHistory(){
  let scene,clock=-Infinity,round=-1,seen,walked;
  const traces=[],steps=[];
  function reset(){
    seen=new WeakSet();walked=new WeakMap();traces.length=steps.length=0;
  }
  function add(kind,p,at,extra={}){
    if(!valid(p)||!Number.isFinite(at))return;
    const step=kind==='step',pool=step?steps:traces;
    if(pool.length>=(step?LIMITS.steps:LIMITS.traces))pool.shift();
    pool.push({kind,x:p.x,y:p.y,at,round,seed:at*13+p.x*41+p.y*83,...extra});
  }
  function footprints(stamp,t){
    // Invert CombatArt.position's short ease ramps at the two boot contacts.
    const {sx,sy,dx,dy,len,angle,at,d,entry,exit,passing}=stamp;
    const start=entry?0:.045,end=exit?0:.045;
    while(stamp.count<2){
      const f=stamp.count?.75:.25,contact=at+d*(start+f*(1-start-end));
      if(t+1e-7<contact)break;
      const j=stamp.count++,side=(j?-.074:.074)+(passing?.22*sin(PI*f):0);
      add('step',{x:sx+dx*(f+.10)-side*dy/len,y:sy+dy*(f+.10)+side*dx/len},
        contact,{angle,brake:j===1&&!exit});
    }
  }
  function sample(state,t){
    const logical=state.elapsed??t;
    if(scene!==state||logical<clock-1e-6||state.round<round)reset();
    scene=state;clock=logical;round=state.round||0;
    for(let j=steps.length-1;j>=0;j--)if(t-steps[j].at>2.35)steps.splice(j,1);
    for(let j=traces.length-1;j>=0;j--)if(round-traces[j].round>=3)traces.splice(j,1);
    for(const c of state.ultimateCues||[]){
      // Steelwing resolves after its two-second flight. Never scorch a telegraph.
      if(c.faction!=='union'||seen.has(c)||logical+1e-7<c.at+2)continue;
      for(const p of c.tiles||[])add('burn',p,c.at+2);
      seen.add(c);
    }
    for(const c of state.skillCues||[]){
      if(seen.has(c)||logical<c.at||!valid(c))continue;
      if(c.phase==='release'&&['dash','breakthrough'].includes(c.effect)&&valid(c.src)){
        add('furrow',c,c.at,{sx:c.src.x,sy:c.src.y});
      }else if(c.phase==='impact'&&['bomb','orbital','burst'].includes(c.effect)){
        add('burn',c,c.at,{small:true});
      }
      seen.add(c);
    }
    for(const u of state.fallen||[]){
      if(!u.id||seen.has(u)||logical<u.at+.5)continue;
      add('scraps',u,u.at+.5,{faction:u.faction});seen.add(u);
    }
    for(const u of state.captains||[]){
      if(!u.live||u.hidden||!valid(u))continue;
      // Compact repeated heavy blows in a tile into one scuffed patch.
      const hit=u.impact;
      if(hit&&hit.at<=logical&&!seen.has(hit)){
        seen.add(hit);
        if(['hit','predicted'].includes(hit.result)){
          const at=valid(hit)?hit:u;
          const m=traces.find(a=>a.kind==='wear'&&Math.hypot(a.x-at.x,a.y-at.y)<.25);
          if(m){m.count=Math.min(4,m.count+1);m.round=round}
          else add('wear',at,hit.at,{count:1});
        }
      }
      // Evades and skill relocations explicitly clear the walking chain.
      // Legacy replays may have no locomotion field at all.
      const chain=u.locomotion;
      if(chain===null||chain&&chain.at!==u.stepAt||state.phase==='command'){
        walked.delete(u);continue;
      }
      const d=u.stepDuration,q=(t-u.stepAt)/d;
      if(!Number.isFinite(u.stepAt)||!(d>0&&q>=0&&q<1.5)||!Number.isFinite(u.sx)||!Number.isFinite(u.sy))continue;
      let stamp=walked.get(u);
      if(stamp?.at!==u.stepAt){
        const {sx,sy,x,y,passing}=u,dx=x-sx,dy=y-sy,len=Math.hypot(dx,dy);
        if(len<.1||len>1.5)continue;
        // A fast handoff can replace the old tile before its second print
        // was rendered. Only finish an observed, contiguous step on this route.
        if(stamp?.exit&&chain?.entry&&stamp.round===round&&stamp.index+1===chain.index&&
           stamp.x===sx&&stamp.y===sy){
          const gap=u.stepAt-stamp.at-stamp.d;
          if(gap>=-1e-7&&gap<=.05+1e-7)footprints(stamp,t);
        }
        stamp={at:u.stepAt,round,count:0,sx,sy,x,y,dx,dy,len,d,angle:Math.atan2(dy,dx),
          passing,entry:chain?.entry,exit:chain?.exit,index:chain?.index};
        walked.set(u,stamp);
      }
      if(stamp.round===round&&stamp.count<2)footprints(stamp,t);
    }
    return {traces,steps};
  }
  return {sample,reset};
}

// The wind front bends the tips in world space. The root is fixed.
// Ten positions cover the five active elites on each side.
export function grassUniforms(T){
  return {windTime:{value:0},windOn:{value:0},feet:{value:Array.from({length:10},()=>new T.Vector2(99,99))}};
}
export const grassGLSL=`
  uniform float windTime,windOn;
  uniform vec2 feet[10];
  vec3 sweepGrass(vec2 tuft,float stem){
    float phase=.93*windTime-dot(tuft,vec2(.53,.24))+.38*sin(.47*windTime);
    float power=.16+.69*smoothstep(-.1,1.,sin(phase))+.11*sin(2.7*phase+1.);
    float a=.38+.19*sin(.29*windTime);
    vec2 bend=vec2(cos(a),sin(a))*.086*power;
    float press=0.;
    for(int j=0;j<10;j++){
      vec2 d=tuft-feet[j];
      float amount=1.-smoothstep(.012,.14,dot(d,d));
      press=max(press,amount);
      bend+=d*amount*.32;
    }
    return vec3(bend.x,-.071*press,bend.y)*stem*windOn;
  }
`;
export function bendTufts(material,uniforms){
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader=grassGLSL+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 offset=sweepGrass(instanceMatrix[3].xz,smoothstep(0.,.124,position.y));
      transformed+=vec3(dot(instanceMatrix[0].xyz,offset),offset.y,dot(instanceMatrix[2].xyz,offset));
    `);
  };
}

// Two reusable batches. Each quad follows the ground at all four corners or
// lies in the camera plane. No new canvas, scene pass, texture or per-mark draw.
function batch(T,group,capacity,name,air){
  const geo=new T.BufferGeometry(),indices=[];
  const xyz=new T.BufferAttribute(new Float32Array(capacity*12),3).setUsage(T.DynamicDrawUsage);
  const rgba=new T.BufferAttribute(new Float32Array(capacity*16),4).setUsage(T.DynamicDrawUsage);
  for(let i=0;i<capacity*4;i+=4)indices.push(i,i+1,i+2,i,i+2,i+3);
  geo.setAttribute('position',xyz);geo.setAttribute('color',rgba);geo.setIndex(indices);
  const mat=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false});
  mat.forceSinglePass=true;
  const mesh=new T.Mesh(geo,mat);mesh.name=name;mesh.frustumCulled=false;mesh.renderOrder=air?4:1;
  mesh.userData.ownGeometry=mesh.userData.ownMaterial=true;group.add(mesh);
  let count=0;const col=new T.Color();
  function quad(x,y,z,ax,ay,az,bx,by,bz,color,opacity,ground){
    if(count>=capacity||opacity<.018)return;
    const k=count++*4;col.setHex(color);
    for(let j=0;j<4;j++){
      const u=j===0||j===3?-1:1,v=j<2?-1:1;
      const px=x+ax*u+bx*v,pz=z+az*u+bz*v;
      xyz.setXYZ(k+j,px,y+ay*u+by*v+(ground?ground(px+3.5,pz+3.5):0),pz);
      rgba.setXYZW(k+j,col.r,col.g,col.b,clamp(opacity));
    }
  }
  function flush(){
    mesh.visible=count>0;
    geo.setDrawRange(0,count*6);
    if(count)for(const attr of [xyz,rgba]){
      attr.clearUpdateRanges();attr.addUpdateRange(0,count*4*attr.itemSize);attr.needsUpdate=true;
    }
    const n=count;count=0;return n;
  }
  return {quad,flush};
}

export function createWeather(T,i,ground){
  // Air shares miniature depth so a vent above the hull stays visible. The
  // ground color pass is composited underneath every opaque actor pixel.
  const record=groundHistory(),haze=batch(T,i.actors,LIMITS.air,'Drift and exhaust',true);
  const ink=batch(T,i.ground,1450,'Battle wear',false),r=new T.Vector3(),up=new T.Vector3(),point=new T.Vector3();
  const wind=i.wind;
  let report={},used=0,cap;
  const stain=(x,y,w,h,a,c,o)=>{
    const u=cos(a),v=sin(a);
    ink.quad(x-3.5,.014,y-3.5,w*u,0,w*v,-h*v,0,h*u,c,o,ground);
  };
  function fleck(x,y,z,w,h,c,alpha,a=0){
    if(used>=cap||alpha<.025)return;
    const u=cos(a),v=sin(a);
    haze.quad(x,y,z,w*(r.x*u+up.x*v),w*(r.y*u+up.y*v),w*(r.z*u+up.z*v),
      h*(up.x*u-r.x*v),h*(up.y*u-r.y*v),h*(up.z*u-r.z*v),c,alpha);
    used++;
  }
  function drawTrace(m,round,t,region){
    const {x,y,at,seed,kind}=m,age=t-at;
    if(age<0)return;
    const fade=[1,.62,.29][round-m.round]??0;
    if(kind==='step'){
      const w=m.brake?.105:.071;
      stain(x,y,w,.035,m.angle,soil[region],.48*clamp(1-age/2.35));
      if(age<.33){
        const q=age/.33;
        for(let j=0;j<(m.brake?4:1);j++){
          const a=m.angle+sin(j*4)*.95,b=q*(.11+.054*j);
          fleck(x-3.5+b*cos(a),ground(x,y)+.04+.11*sin(q*PI),y-3.5+b*sin(a),
            .026+.016*q,.024,dust[region],.68*(1-q),a);
        }
      }
      return;
    }
    if(kind==='burn'){
      const scale=m.small?.65:1,k=fade*clamp(age/.26);
      // Irregular burnt centre, lighter displaced dirt and a broken ash rim.
      for(let j=0;j<34;j++){
        const a=2.4*j+seed,d=.42*Math.sqrt(j/34)*scale,b=.71+.39*noise(seed+j);
        const w=(j<14?.097:.066)*b*scale;
        stain(x+d*cos(a),y+d*sin(a),w,w*.84,a,j<16?0x30272a:0x613d2d,k*(j<16?.64:.4));
        if(j%4===0)stain(x+.44*scale*cos(a),y+.44*scale*sin(a),w*.77,.019,a+PI*.5,dust[region],k*.46);
      }
    }else if(kind==='furrow'){
      const dx=x-m.sx,dy=y-m.sy,a=Math.atan2(dy,dx);
      for(let j=0;j<9;j++){
        const q=(j+.5)/9,s=(j%2?1:-1)*.08;
        stain(m.sx+q*dx-s*sin(a),m.sy+q*dy+s*cos(a),.126,.026,a,soil[region],fade*.62);
      }
    }else{
      const scrap=kind==='scraps',n=scrap?6:m.count*3;
      for(let j=0;j<n;j++){
        const a=seed+j*2.4,b=.11+.29*noise(seed-j);
        stain(x+b*cos(a),y+b*sin(a),scrap?.047:.085,scrap?.025:.032,a+.6,
          scrap?(j%2?parts[m.faction]??0x667582:0x302f32):soil[region],fade*(scrap?.83:.31));
      }
    }
  }
  function ship(row,state,side,t,wind,low){
    const g=row.g,ratio=state.carrierHP?.[side]/state.carrierMaxHP;
    if(!(ratio>0))return;
    const tint=hullTint[row.faction]??0xa8cfff;
    const thrust=row.visual?.flight?.thrust||row.thrust||0;
    g.updateMatrixWorld(true);
    const {x,y,z}=row.size;
    // Baked hulls face +Z. Use the loaded ship's own bounds, including scale.
    const at=(a,b,c)=>point.set(x*a,y*b,z*c).applyMatrix4(g.matrixWorld);
    for(const sign of [-1,1]){
      const q=fract(t*1.65+sign*.23+side),p=at(.17*sign,-.03,-.46-q*(.09+.15*thrust));
      fleck(p.x,p.y,p.z,.044+.021*thrust,.038+.027*thrust,tint,(1-q)*(.48+thrust*.4));
    }
    if(ratio<.56){
      const severe=ratio<.27;
      for(let k=0;k<(low?3:severe?8:5);k++){
        const q=fract(t*.79+k*.38197),p=at(.09,.46,-.15);
        const a=.038+.075*q;
        fleck(p.x+q*wind.x*.49+.035*sin(10*q+k),p.y+.62*q,p.z+q*wind.z*.49,a,a*.92,
          severe?0x302e34:0x6f7279,.58*(1-q),k+.56*q);
      }
      if(severe){
        const p=at(.09,.485,-.15);
        for(let j=0;j<3;j++)fleck(p.x+.054*(j-1),p.y+.023*sin(t*11+j),p.z,.037,.047+.022*sin(t*14+j),j===1?0xffdb82:0xf48642,.88,.74);
      }
    }
    const dt=t-row.unload;
    if(dt>=.28&&dt<.72){
      const p=at(0,.48,0),q=(dt-.28)/.44;
      for(const s of [-1,1])fleck(p.x+s*(1-q)*.23,p.y+.11*sin(q*PI),p.z,.063,.024,tint,sin(q*PI)*.92);
    }
  }
  // Only cue a sound at a rising edge, including on displays skipping frames.
  // No timers. All layers use the existing spatial mixer and voice limits.
  function sound(s,t,w){
    const audible=!s.pause&&s.winner==null&&['command','action'].includes(s.phase);
    const emit=(kind,p,faction)=>{
      if(!audible||typeof globalThis.audio!=='function')return;
      globalThis.audio('field/'+kind,{x:p.x+3.5,y:p.z+3.5,faction});
    };
    if(audible)globalThis.CoriumAudio?.weather?.(t,w.power,r.x*w.x+r.z*w.z);
    for(const [u,row] of i.actorsByUnit){
      if(!u.id||!u.live||u.hidden||!row.g.visible)continue;
      const pose=row.g.userData.unitArt?.motionPolish;
      const gesture=pose?.habit||(['adjust','check','servo','calibrate'].includes(pose?.accent)&&pose.accent);
      if(gesture&&!row.gesture)emit('gear',row.g.position,u.faction||s.teams?.[u.side]);
      row.gesture=gesture;
    }
    for(const [side,row] of i.ships.entries()){
      if(!row||!(s.carrierHP?.[side]>0))continue;
      const age=t-row.unload,cycle=Math.floor((t+3.73*side)/8.78);
      if(age>=.32&&age<.65&&row.received!==row.unload){
        row.received=row.unload;
        emit('bay',row.g.position);
      }
      if(row.vent!=null&&row.vent<cycle&&s.phase==='command')emit('vent',row.g.position);
      row.vent=cycle;
    }
  }
  function step(e,s,t,low,showcase){
    const on=!showcase&&!e.preview&&!e.reduced;
    wind.windOn.value=on?1:0;wind.windTime.value=on?t:0;
    let n=0;
    if(on)for(const [u,row] of i.actorsByUnit){
      if(!u.id||!u.live||u.hidden||!row.g.visible||row.appearance||n>=10)continue;
      const p=row.g.position;wind.feet.value[n++].set(p.x,p.z);
    }
    while(n<10)wind.feet.value[n++].set(99,99);
    const region=Math.min(3,Math.max(0,Math.floor((e.stage-1)/5)));
    const w=breeze(t),visible=on&&globalThis.CORIUM_VIEW?.particles!==false;
    used=0;cap=visible?(low?LIMITS.lowAir:LIMITS.air):0;
    if(!showcase&&!e.preview){
      const {traces,steps}=record.sample(s,t);
      r.setFromMatrixColumn(i.camera.matrixWorld,0);up.setFromMatrixColumn(i.camera.matrixWorld,1);
      if(i.water?.uniforms.gust)i.water.uniforms.gust.value=on?w.power:0;
      sound(s,t,w);
      if(visible)for(let side=0;side<2;side++)if(i.ships[side])ship(i.ships[side],s,side,t,w,low);
      if(on){
        for(const m of traces)drawTrace(m,s.round,t,region);
        for(const m of steps)drawTrace(m,s.round,t,region);
      }
      if(visible){
        const count=low?6:16;
        for(let j=0;j<count;j++){
          const q=fract(j*.618+t/(3.2+noise(j)*2.5)),x=noise(j+1)*7+q*1.15-.55,z=noise(j+82)*7+q*.53;
          const a=region===2?.026:.019;
          fleck(x-3.5,ground(x,z)+.076+sin(PI*q)*(.11+.22*noise(j)),z-3.5,a*(1+w.power),a*.61,dust[region],
            (.29+.58*w.power)*sin(PI*q),region===2?7*q:sin(q*4+j)*.46);
        }
      }
      report={history:traces.length,footfalls:steps.length,gust:w.power};
    }else{record.reset();report={}}
    report.ground=ink.flush();report.air=haze.flush();
  }
  return {step,info:()=>report};
}
