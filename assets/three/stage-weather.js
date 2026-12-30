// Render-side history only. Coordinates are grid x/y until vertices are emitted.
import {firstBoot,bootBeats,retreatPrint} from './walk-cycle.js?rev=77b4dbadfd2e38395822bad0ef871338489042de';
import {breeze} from './battle-life.js?rev=77b4dbadfd2e38395822bad0ef871338489042de';
const {sin,cos,PI,abs}=Math;
const clamp=x=>Math.min(1,Math.max(0,x));
const fract=x=>x-Math.floor(x);
const noise=n=>fract(sin(n*127.1+41.81)*43758.5453);
// Grid centers stop at 0 and 7. The outside boot still lands inside its tile.
const valid=(p,margin=0)=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&
  p.x>=-margin&&p.x<=9+margin&&p.y>=-margin&&p.y<=9+margin;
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
function recordFalls(state,logical,seen,add){
  for(const c of state.environment?.cues||[]){
    if(seen.has(c)||!(c.type==='fall'||c.type==='break'))continue;
    const at=c.at+(c.type==='fall'?.74:0);
    if(!(at<=logical))continue;
    add('talus',c,at,{broken:c.type==='break'});
    seen.add(c);
  }
}
function mineralScar(mark,round,t,region,stain,lift,air){
  const {kind,x,y,seed}=mark;
  const fade=[1,.58,.23][round-mark.round]||0;
  const elapsed=t-(mark.contactAt??mark.at);
  if(!fade||elapsed<0)return;
  if(kind==='talus'){
    for(let j=0;j<9;j++){
      const a=seed+j*2.4,d=.21+.202*Math.abs(Math.cos(j*1.86));
      const u=x+d*Math.cos(a),v=y+d*Math.sin(a);
      stain(u,v,.062,.035,a,0x502e36,.47*fade);
      stain(u-.013,v-.011,.031,.02,a,j%2?0xe19154:0xa96149,.71*fade);
      if(air&&elapsed<.69&&j%2===0){
        const f=elapsed/.69,r=.063+.116*f;
        lift(u+.11*f,v+.04*f,.075+.254*f,r,r*.57,0xe4a372,.52*(1-f),a);
      }
    }
    return;
  }
  if(kind!=='wear')return;
  const hue=[0xebc384,0xc37847,0x89a773,0xc57d61][region];
  const scale=.7+mark.count*.1;
  for(let j=0;j<mark.count;j++){
    const a=(mark.bearing??seed)+.39*Math.sin(seed+j*1.17);
    const dx=Math.cos(a),dy=Math.sin(a),distance=.21+.039*j;
    const u=x+dx*distance-dy*.123*Math.sin(j*2.4);
    const v=y+dy*distance+dx*.123*Math.sin(j*2.4);
    stain(u,v,.077*scale,.034*scale,a,0x282431,fade*.62);
    stain(u+.086*dx,v+.086*dy,.033,.02,a,hue,.57*fade);
    if(air&&j===0&&elapsed<.33){
      const q=elapsed/.33;
      lift(u+.17*q*dx,v+.17*q*dy,.027+.164*Math.sin(q*Math.PI),.037,.023,hue,.86*(1-q),4*q+a);
    }
  }
}
function activityWeather(i,s,t,region,stain,lift,wind){
  const {sin,cos,PI}=Math;
  const color=[0xe5c08e,0xe5915e,0x80c78c,0xfa9754][region];
  for(let side=0;side<2;side++){
    const ship=i.ships[side];
    if(!ship?.g?.visible||!(s.carrierHP?.[side]>0))continue;
    const thrust=ship.visual?.flight?.thrust||ship.thrust||0;
    const age=t-(s.hullHits?.[side]?.at??-100);
    const pulse=age>=0&&age<.56?1-age/.56:0;
    const power=Math.min(1,thrust+pulse*.76);
    if(!(power>.08))continue;
    const p=ship.g.position;
    for(let j=0;j<5;j++){
      const q=(t*1.69+.41*j)%1,d=.48+q*.45,a=2.4*j+side;
      const x=p.x+((i.boardSize??8)-1)/2+cos(a)*d,y=p.z+((i.boardSize??8)-1)/2+sin(a)*d;
      // The coastal sea plane is lower than a cell. Skip off-field samples.
      if(x<-.46||y<-.46||x>(i.boardSize??8)-.54||y>(i.boardSize??8)-.54)continue;
      lift(x,y,.07+.19*q,.084,.043,color,power*.65*sin(q*PI),a+.25);
    }
  }
  for(const u of s.troops||[]){
    const age=t-u.chippedAt,tile=s.mines?.[u.mine];
    if(!(u.hp>0&&age>=.19&&age<.88&&tile)||u.hidden)continue;
    const q=(age-.19)/.69;
    const start=Math.atan2(u.y-tile[1],u.x-tile[0]);
    for(let j=0;j<3;j++){
      const a=start+(j-1)*.46,d=.22+.183*q;
      const x=tile[0]+d*cos(a),y=tile[1]+d*sin(a);
      stain(x,y,.051,.021,a,j===1?0xe2bbff:color,.53*(1-q));
      lift(x+q*.086*wind.x,y+q*.086*wind.z,.037+.097*sin(q*PI),.035,.021,
        j===1?0xd8a1ef:color,.65*(1-q),a+q*3);
    }
  }
}
function marginWeather(region,stage,t,wind,fleck){
  const {sin,cos,PI}=Math;
  const fract=x=>x-Math.floor(x);
  for(let j=0;j<16;j++){
    const phase=j*.618+stage*.37,q=fract(t*(.23+.052*sin(j))+phase);
    const drift=.42*(q-.5)*wind.power;
    const a=(j%4)*PI*.5,d=4.62+.79*fract(phase*7.12);
    const u=(j%2?1:-1)*(2.69+1.253*fract(j*.789+stage*.23));
    const x=d*cos(a)-u*sin(a)+drift,z=d*sin(a)+u*cos(a)+drift*.46;
    const alpha=sin(PI*q)*(.46+wind.power*.38);
    if(region===0){
      fleck(x,-.85+.38*sin(PI*q),z,.021,.064,0xccf6ef,alpha*.85,.83+.21*q);
    }else if(region===1){
      const r=.057+.113*q;
      fleck(x,.14+.246*q,z,r,r*.48,0xf2a771,alpha*.47,.22+.16*sin(phase));
    }else if(region===2){
      fleck(x,.52+.237*sin(2*PI*q),z,.045,.024,j%3?0x9ce3ce:0xddabef,alpha,phase+3*q);
    }else{
      fleck(x,.133+.58*q,z,.021,.043,j%3?0xff9952:0xffcf76,alpha,.34*sin(phase+t));
    }
  }
}
export function groundHistory(){
  let scene,clock=-Infinity,round=-1,seen,walked;
  const traces=[],steps=[];
  function reset(){
    seen=new WeakSet();walked=new WeakMap();traces.length=steps.length=0;
  }
  function add(kind,p,at,extra={}){
    const step=kind==='step',pool=step?steps:traces;
    if(!valid(p,step?.25:0)||!Number.isFinite(at))return;
    if(pool.length>=(step?LIMITS.steps:LIMITS.traces))pool.shift();
    pool.push({kind,x:p.x,y:p.y,at,round,seed:at*13+p.x*41+p.y*83,...extra});
  }
  function footprints(stamp,t){
    // Invert CombatArt.position's short ease ramps at the two boot contacts.
    const {sx,sy,dx,dy,len,angle,at,d,entry,exit,passing}=stamp;
    const start=entry?0:.045,end=exit?0:.045;
    while(stamp.count<2){
      const f=stamp.count?stamp.rear:stamp.front,contact=at+d*(start+f*(1-start-end));
      if(t+1e-7<contact)break;
      const boot=stamp.count?-stamp.lead:stamp.lead,side=.074*boot+(passing?.22*sin(PI*f):0);
      stamp.count++;
      add('step',{x:sx+dx*(f+.10)-side*dy/len,y:sy+dy*(f+.10)+side*dx/len},
        contact,{angle,boot,brake:stamp.count===2&&!exit});
    }
  }
  function sample(state,t){
    const logical=state.elapsed??t;
    if(scene!==state||logical<clock-1e-6||state.round<round)reset();
    scene=state;clock=logical;round=state.round||0;
    for(let j=steps.length-1;j>=0;j--)if(t-steps[j].at>2.35)steps.splice(j,1);
    for(let j=traces.length-1;j>=0;j--)if(round-traces[j].round>=3)traces.splice(j,1);
    recordFalls(state,logical,seen,add);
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
          const bearing=Math.atan2(at.y-hit.sy,at.x-hit.sx);
          const contact={contactAt:hit.at,bearing:Number.isFinite(bearing)?bearing:undefined};
          if(m){m.count=Math.min(4,m.count+1);m.round=round;Object.assign(m,contact)}
          else add('wear',at,hit.at,{count:1,...contact});
        }
      }
      // Evades and skill relocations explicitly clear the walking chain.
      // Legacy replays may have no locomotion field at all.
      const chain=u.locomotion;
      if(chain===null||chain&&chain.at!==u.stepAt||state.phase==='command'&&!chain?.regroup){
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
        stamp={at:u.stepAt,round,count:0,lead:firstBoot(u.id),...bootBeats(u),sx,sy,x,y,dx,dy,len,d,angle:Math.atan2(dy,dx),
          passing,entry:chain?.entry,exit:chain?.exit,index:chain?.index};
        walked.set(u,stamp);
      }
      if(stamp.round===round&&stamp.count<2){
        if(!stamp.count&&retreatPrint(u)){
          stamp.lead=-firstBoot(u.id);stamp.angle=Math.atan2(-stamp.dy,-stamp.dx);
        }
        footprints(stamp,t);
      }
    }
    return {traces,steps};
  }
  return {sample,reset};
}

// The sole, displaced material and settling fragments share one contact clock.
// Offsets are in tiles. Keep scatter on the outside of each boot and throw
// material forward on braking, backwards on push-off. No simulation RNG.
const contactLife=[.34,.42,.55,.46];
export function surfaceContact(mark,age,region,wind,stain,lift,low=false){
  if(!(age>=0&&age<contactLife[region]))return;
  const {x,y,boot,angle,brake,seed}=mark;
  const t=age/contactLife[region],fade=1-t,force=brake?1:.77;
  const a=angle+boot*((brake?.57:2.17)+.42*noise(seed));
  const dx=cos(a),dy=sin(a),reach=force*(.22+.09*noise(seed+1));
  if(region===0){
    // Broken, spreading wet rim. Droplets land before its last glint fades.
    const r=force*(.062+.18*t*(2-t));
    for(let j=-1;j<=1;j++){
      const b=a+j*.79;
      stain(x+r*cos(b),y+r*sin(b),.017,.32*r,b,0xade5e7,.76*fade);
    }
    const q=t/.77;
    if(q<1){
      const h=4*q*(1-q)*force;
      lift(x+dx*reach*q,y+dy*reach*q,.03+.16*h,.025,.035,0xc4f5ff,.89*(1-q*q),q*2);
      if(brake&&!low)lift(x+dy*.16*q,y-dx*.16*q,.03+.09*h,.022,.025,0x8ed8eb,.78*(1-q),-q);
    }
  }else if(region===1){
    // Two arcs with a common touchdown, then a short skid on the rubble.
    const arc=clamp(t/.59),skip=clamp((t-.59)/.25),roll=clamp((t-.84)/.16);
    const r=reach*(.71*arc+.21*skip+.08*roll),px=x+dx*r,py=y+dy*r;
    const h=force*(.56*arc*(1-arc)+.13*skip*(1-skip));
    stain(px,py,.044,.026,a,0x452e2b,.48*(1-roll));
    lift(px,py,.03+h,.037,.027,0xe3b180,.91*(1-roll),seed+t*6);
    if(brake&&!low){
      stain(x+dx*.064,y+dy*.064,.11,.024,a,0xce9562,.55*fade);
      lift(x-dy*.19*t,y+dx*.19*t,.028+.28*t*fade,.031,.023,0x866050,.86*fade,seed-t*5);
    }
  }else if(region===2){
    // Pressed blades recover in place. The loose leaf rolls edge-on in the gust.
    const flex=sin(PI*Math.sqrt(t)),sway=sin(PI*t),r=.062+reach*flex;
    for(let j=0;j<2;j++){
      const b=a+boot*(j-.5)*(.44+.94*flex);
      stain(x+.107*cos(b),y+.107*sin(b),.068,.022,b,0x8eb76c,.71*flex);
    }
    lift(x+r*dx+.16*t*wind.x,y+r*dy+.16*t*wind.z,
      .032+(.17+.08*wind.power)*sway*force,.053,.009+.021*abs(cos(t*8)),
      boot>0?0xc0dd83:0xd9b4f1,.92*(1-t*t),a+boot*t*4);
  }else{
    // Cooling hairline in the dark crust and one ascending ember.
    const r=force*.11*(1-fade**3),heat=fade*fade;
    stain(x+dx*r,y+dy*r,r,.022,a,0xfb773d,.96*heat);
    stain(x+dx*2*r,y+dy*2*r,.055,.016,a+boot*.81,0xffc967,.79*heat);
    lift(x+dx*.09+.11*t*wind.x,y+dy*.09+.11*t*wind.z,
      .036+.27*t*(2-t)*force,.027-.014*t,.046-.023*t,0xffbc63,fade,.26*sin(t*6+seed));
  }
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
function batch(T,group,capacity,name,air,mid=3.5){
  const geo=new T.BufferGeometry(),indices=[];
  const xyz=new T.BufferAttribute(new Float32Array(capacity*12),3).setUsage(T.DynamicDrawUsage);
  const rgba=new T.BufferAttribute(new Float32Array(capacity*16),4).setUsage(T.DynamicDrawUsage);
  for(let i=0;i<capacity*4;i+=4)indices.push(i,i+1,i+2,i,i+2,i+3);
  geo.setAttribute('position',xyz);geo.setAttribute('color',rgba);geo.setIndex(indices);
  const mat=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false});
  mat.forceSinglePass=true;
  const mesh=new T.Mesh(geo,mat);mesh.name=name;mesh.frustumCulled=false;mesh.renderOrder=air?4:1;
  mesh.userData.ownGeometry=mesh.userData.ownMaterial=true;group.add(mesh);
  if(!air&&group.scale)mesh.scale.set(1/group.scale.x,1,1/group.scale.z);
  let count=0;const col=new T.Color();
  function quad(x,y,z,ax,ay,az,bx,by,bz,color,opacity,ground){
    if(count>=capacity||opacity<.018)return;
    const k=count++*4;col.setHex(color);
    for(let j=0;j<4;j++){
      const u=j===0||j===3?-1:1,v=j<2?-1:1;
      const px=x+ax*u+bx*v,pz=z+az*u+bz*v;
      xyz.setXYZ(k+j,px,y+ay*u+by*v+(ground?ground(px+mid,pz+mid):0),pz);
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
  const mid=((i.boardSize??8)-1)/2;
  // Air shares miniature depth so a vent above the hull stays visible. The
  // ground color pass is composited underneath every opaque actor pixel.
  const record=groundHistory(),haze=batch(T,i.actors,LIMITS.air,'Drift and exhaust',true);
  const ink=batch(T,i.ground,1450,'Battle wear',false,mid),r=new T.Vector3(),up=new T.Vector3(),point=new T.Vector3();
  const wind=i.wind;
  let report={},used=0,cap;
  const stain=(x,y,w,h,a,c,o)=>{
    const u=cos(a),v=sin(a);
    ink.quad(x-mid,.014,y-mid,w*u,0,w*v,-h*v,0,h*u,c,o,ground);
  };
  function fleck(x,y,z,w,h,c,alpha,a=0){
    if(used>=cap||alpha<.025)return;
    const u=cos(a),v=sin(a);
    haze.quad(x,y,z,w*(r.x*u+up.x*v),w*(r.y*u+up.y*v),w*(r.z*u+up.z*v),
      h*(up.x*u-r.x*v),h*(up.y*u-r.y*v),h*(up.z*u-r.z*v),c,alpha);
    used++;
  }
  function lift(x,y,altitude,w,h,c,alpha,a){
    if(used<cap)fleck(x-mid,ground(x,y)+altitude,y-mid,w,h,c,alpha,a);
  }
  function drawTrace(m,round,t,region){
    const {x,y,at,seed,kind}=m,age=t-at;
    if(age<0)return;
    const fade=[1,.62,.29][round-m.round]??0;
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
      globalThis.audio('field/'+kind,{x:p.x+mid,y:p.z+mid,faction});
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
      i.stageSteps=visible?steps:null;i.stageWind=w;
      r.setFromMatrixColumn(i.camera.matrixWorld,0);up.setFromMatrixColumn(i.camera.matrixWorld,1);
      if(i.water?.uniforms.gust)i.water.uniforms.gust.value=on?w.power:0;
      sound(s,t,w);
      if(visible)for(let side=0;side<2;side++)if(i.ships[side])ship(i.ships[side],s,side,t,w,low);
      if(on){
        const detailed=!low&&!(i.pacing?.step>0);
        for(const m of traces){
          if(m.kind!=='talus')drawTrace(m,s.round,t,region);
          if(detailed)mineralScar(m,s.round,t,region,stain,lift,visible);
        }
        if(detailed&&visible)activityWeather(i,s,t,region,stain,lift,w);
        for(const m of steps){
          const age=t-m.at;
          if(age>=0)stain(m.x,m.y,m.brake?.105:.071,.035,m.angle,soil[region],.48*clamp(1-age/2.35));
        }
        // Fresh contacts get first claim on the remaining air slots. Stains
        // and particles still use the two existing batches at both qualities.
        if(visible)for(let j=steps.length-1;j>=0;j--){
          const m=steps[j];
          surfaceContact(m,t-m.at,region,w,stain,lift,low);
        }
      }
      if(visible){
        const count=low?6:16;
        for(let j=0;j<count;j++){
          const q=fract(j*.618+t/(3.2+noise(j)*2.5)),x=noise(j+1)*2*mid+q*1.15-.55,z=noise(j+82)*2*mid+q*.53;
          const a=region===2?.026:.019;
          fleck(x-mid,ground(x,z)+.076+sin(PI*q)*(.11+.22*noise(j)),z-mid,a*(1+w.power),a*.61,dust[region],
            (.29+.58*w.power)*sin(PI*q),region===2?7*q:sin(q*4+j)*.46);
        }
      }
      if(visible&&!low&&!(i.pacing?.step>0))marginWeather(region,e.stage,t,w,(x,y,z,...args)=>fleck(x*i.boardSize/8,y,z*i.boardSize/8,...args));
      report={history:traces.length,footfalls:steps.length,gust:w.power};
    }else{record.reset();report={}}
    report.ground=ink.flush();report.air=haze.flush();
  }
  return {step,info:()=>report};
}
