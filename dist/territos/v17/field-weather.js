// Render-side history only. Coordinates are grid x/y until vertices are emitted.
import {breeze} from './battle-life.js';
import {LAND,TOUCH} from './deployment.js';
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
// Light-catching edge of a wet sand ridge, iron flake, sap leaf or hot fissure.
const edge=[0xffe3ac,0xeaa079,0xcebafa,0xff8545];
const debris=[0xc99257,0x8b4734,0x6fc8a9,0x8f4532];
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
    // Match region-art's contact time. The warning alone never changes the floor.
    for(const c of state.environment?.cues||[]){
      const at=c.at+(c.type==='fall'?.32:0);
      if(seen.has(c)||!valid(c)||!(at<=logical))continue;
      if(c.type==='fall'||c.type==='break')add('rubble',c,at,{shattered:c.type==='break'});
      else if(c.type==='pulse'){
        const size=Math.min(8,c.size);
        for(let dy=0;dy<size;dy++)for(let dx=0;dx<size;dx++)
          add('fissure',{x:c.x+dx,y:c.y+dy},at);
      }
      seen.add(c);
    }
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
          if(m){m.count=Math.min(4,m.count+1);m.round=round;m.at=hit.at}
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
  // Use the contact time directly so a stopped clock freezes each fragment.
  // Gravel takes a short second hop, leaves tumble, cinders rise in the draft.
  function kick(x,y,seed,age,region,wind,power,heading){
    const life=region===2?.72:region===3?.61:.40;
    if(used>=cap||age<0||age>=life)return;
    const q=age/life,fan=heading!=null,dir=fan?heading:seed;
    const count=Math.ceil(power*(cap===LIMITS.lowAir?3:6));
    for(let j=0;j<count&&used<cap;j++){
      const a=dir+(fan?1.2*sin(seed+j*2.4):j*2.4);
      const weight=.65+.35*noise(seed+j),d=(.08+.52*q)*weight*power;
      let height=.036+.13*power*4*q*(1-q),drift=q*.1,w=.034,h=.024;
      let spin=a+q*3,color=j%2?debris[region]:dust[region];
      if(region===0){
        w+=.05*q;drift*=2.4;
      }else if(region===1){
        const b=q<.73?q/.73:(q-.73)/.27;
        height=.035+(q<.73?.81:.15)*b*(1-b)*power;drift=0;spin+=4*q;
      }else if(region===2){
        height=.04+.29*power*sin(PI*q);drift*=3.5;
        w=.052;h=.023*abs(cos(q*8+a))+.006;spin+=.77*sin(j+8*q);
      }else{
        height=.03+.39*q*power;drift*=2.1;w=.018;h=.046*(1-.65*q);
        color=q<.48?dust[3]:edge[3];spin=.4*sin(j+7*q);
      }
      const px=x+d*cos(a)+wind.x*drift,py=y+d*sin(a)+wind.z*drift;
      fleck(px-3.5,ground(px,py)+height,py-3.5,w*weight,h,color,.82*(1-q*q),spin);
    }
  }
  function landing(u,row,t,region,wind){
    const h=row.spawnFacing;
    if(!h?.ground||h.at!==u.entryAt||!u.live||u.hidden||!row.g.visible)return;
    const age=t-h.at-(h.faction==='monarch'?TOUCH:LAND);
    if(age<0||age>=1.55)return;
    const x=h.ground.x+3.5,y=h.ground.z+3.5;
    const q=clamp(age/.23),fade=1-age/1.55;
    // Ground response stays at the original landing even when the actor moves.
    for(let j=0;j<7;j++){
      const a=h.yaw+j*2.4,d=.17+q*(.09+.18*noise(h.at+j));
      stain(x+d*cos(a),y+d*sin(a),.081,.029,a,soil[region],.50*fade);
      stain(x+(d+.074)*cos(a),y+(d+.074)*sin(a),.047,.017,a+.6,edge[region],.51*fade*fade);
    }
    kick(x,y,h.yaw,age,region,wind,.83);
  }
  function drawTrace(m,round,t,region,wind){
    const {x,y,at,seed,kind}=m,age=t-at;
    if(age<0)return;
    const fade=[1,.62,.29][round-m.round]??0;
    if(kind==='step'){
      const w=m.brake?.105:.071,a=m.angle,u=cos(a),v=sin(a),k=clamp(1-age/2.35);
      stain(x,y,w,.035,a,soil[region],.48*k);
      if(region===0){
        // Compressed heel and a bright lip where the toe pushes the sand.
        stain(x-.081*u,y-.081*v,.024,.033,a,soil[0],.38*k);
        stain(x+w*u,y+w*v,.015,.044,a,edge[0],.64*k);
      }else if(region===1){
        stain(x+.063*v,y-.063*u,.051,.023,a+.32,debris[1],.52*k);
      }else if(region===2){
        const glow=clamp(1-age/.91);
        for(const s of [-1,1])stain(x+s*.066*v,y-s*.066*u,.067,.022,a+s*.52,
          s>0?edge[2]:debris[2],.72*glow);
      }else{
        stain(x,y,w,.015,a+.31,edge[3],.55*clamp(1-age/.46));
      }
      kick(x,y,seed,age,region,wind,m.brake?.59:.32,a+(m.brake?0:PI));
      return;
    }
    if(kind==='rubble'){
      // Tiny paired facets, kept below a foot's width so the broken obstacle
      // reads as passable. The falling rock still occupies the centre.
      const settle=clamp(age/.38),n=m.shattered?13:8;
      for(let j=0;j<n;j++){
        const a=seed+2.4*j,d=(m.shattered?.06:.26)+settle*(m.shattered?.36:.19)*noise(seed-j);
        const px=x+d*cos(a),py=y+d*sin(a),w=.032+.035*noise(seed+j);
        stain(px,py,w,w*.72,a,soil[region],.71*fade);
        stain(px-.01,py-.014,w*.74,w*.35,a,edge[region],.61*fade);
      }
      return;
    }
    if(kind==='fissure'){
      const heat=clamp(1-age/2.2),length=clamp(age/.35);
      // A discontinuous cooling seam inside each spent tile, never a border.
      for(let j=0;j<3;j++){
        const a=seed+j*2.23;
        let px=x,py=y;
        for(let l=0;l<3;l++){
          const b=a+.46*sin(seed+j+4*l),u=.067*cos(b)*length,v=.067*sin(b)*length;
          stain(px+u,py+v,.071*length,.033,b,soil[3],.73*fade);
          stain(px+u,py+v,.064*length,.017,b,edge[3],heat*heat*.85);
          px+=2*u;py+=2*v;
        }
      }
      return;
    }
    kick(x,y,seed,age,region,wind,kind==='burn'?1:.58);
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
  // Deflected exhaust sweeps the open shelf below the moving hull. Fade the
  // land response at corners and let the shoreline shader handle sea foam.
  function wash(side,state,t,wind,region,low){
    const row=i.ships[side],water=i.water?.uniforms?.carrierWash?.value?.[side];
    if(!cap||!row||!(state.carrierHP?.[side]>0)){
      water?.set(0,0,0);return;
    }
    const {x,z}=row.g.position,flight=row.visual?.flight;
    const power=.16+.84*clamp(Math.max(flight?.thrust||0,flight?.settle||0,row.thrust||0));
    water?.set(x,z,power);
    const distance=Math.max(abs(x),abs(z));
    if(distance<1||power<=.16||used>=cap)return;
    const nx=x/distance,nz=z/distance;
    const shelf=clamp((2.7-4*Math.min(abs(nx),abs(nz)))*1.6);
    if(shelf<=0)return;
    const count=low?3:7;
    for(let j=0;j<count&&used<cap;j++){
      const q=fract(2.8*t+j*.618+side*.33),d=4.41-.5*q;
      const spread=(j%2?1:-1)*(.24+.49*noise(j)+.34*q);
      const px=nx*d-nz*spread+.15*wind.x*q,pz=nz*d+nx*spread+.15*wind.z*q;
      const leaf=region===2,ember=region===3;
      const height=.038+(leaf?.26:.12)*sin(q*PI)+(ember?.21*q:0);
      fleck(px,height,pz,ember?.022:leaf?.049:.083,.025,j%2?edge[region]:dust[region],
        shelf*power*sin(PI*q)*.79,leaf?6*q:ember?1.5:.27*sin(4*q+j));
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
      for(let side=0;side<2;side++)wash(side,s,t,w,region,low);
      if(on){
        for(const [u,row] of i.actorsByUnit)if(u.id)landing(u,row,t,region,w);
        for(const m of traces)drawTrace(m,s.round,t,region,w);
        for(const m of steps)drawTrace(m,s.round,t,region,w);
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
    }else{
      for(const v of i.water?.uniforms?.carrierWash?.value||[])v.set(0,0,0);
      record.reset();report={};
    }
    report.ground=ink.flush();report.air=haze.flush();
  }
  return {step,info:()=>report};
}
