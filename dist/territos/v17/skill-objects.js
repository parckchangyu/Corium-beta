import {stageArrivals} from './deployment.js';
export {flight} from './deployment.js';
import {sculpture,surface} from './skill-sculptures.js';

// One draw per moving part type, including repeated links, petals and debris.
// Geometry and instance buffers belong to this view (field or skill theatre).
export function createSkillObjects(T,group){
  const meshes=new Map(),maps=new Map(),tmp=new T.Object3D(),seen=new WeakMap(),returns=new Set();
  function put(name,p,size=1,yaw=0,pitch=0,roll=0){
    if(!size)return;
    let m=meshes.get(name);
    if(!m){
      const opacity=({vapor:.49,shadow:.26,shell:.23,dust:.46,soot:.75,feather:.76})[name]??1;
      const finish=['heart','root','earth','bud','petal','sprig'].includes(name)?'wood':
        name==='plasma'?'plasma':['flare','fire','jet'].includes(name)?'fire':['stone','rock','dust','soot','slab'].includes(name)?'rock':
        ['exhaust','vapor','sigil','rosette','shadow','reticle','shell','rib','feather'].includes(name)?null:'metal';
      if(finish&&!maps.has(finish))maps.set(finish,surface(T,finish));
      const props={map:maps.get(finish)??null,vertexColors:true,side:T.DoubleSide,opacity,transparent:opacity<1,depthWrite:opacity===1};
      const lit=['exhaust','sigil','rosette','shadow','flare','plasma','jet','fire','rib','feather','shell','reticle'].includes(name);
      const material=lit?new T.MeshBasicMaterial({...props,toneMapped:false}):
        new T.MeshStandardMaterial({...props,flatShading:true,roughness:.69,metalness:.12});
      material.forceSinglePass=true;
      const count=['podCrown','podSkirt','vapor','rock','dust','link','slab','flare','plasma','soot','sprig','feather','shell','rib'].includes(name)?256:96;
      m=new T.InstancedMesh(sculpture(T,name),material,count);
      m.name='skill:'+name;m.count=0;m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      meshes.set(name,m);group.add(m);
    }
    if(m.count===m.instanceMatrix.count)return;
    tmp.position.copy(p);tmp.rotation.set(pitch,yaw,roll,'YXZ');
    if(Array.isArray(size))tmp.scale.set(...size);else tmp.scale.setScalar(size);
    tmp.updateMatrix();m.setMatrixAt(m.count++,tmp.matrix);
  }
  return {
    clearArrivals(){returns.clear()},
    draw(state,time,paint,actors){
      for(const m of meshes.values())m.count=0;
      stageSkills(state,time,paint,actors,put,seen);
      stageArrivals(time,paint,actors,put,returns);
      for(const m of meshes.values()){
        m.visible=m.count>0;
        if(m.visible){
          m.instanceMatrix.clearUpdateRanges();m.instanceMatrix.addUpdateRange(0,m.count*16);
          m.instanceMatrix.needsUpdate=true;
        }
      }
    },
    info(){return Object.fromEntries([...meshes].filter(([,m])=>m.count).map(([k,m])=>[k,m.count]))},
    dispose(){returns.clear();for(const m of meshes.values()){group.remove(m);m.dispose();m.geometry.dispose();m.material.dispose()}meshes.clear();for(const map of maps.values())map.dispose();maps.clear()}
  };
}

const {sin,cos,PI}=Math,TAU=2*PI,clamp=x=>Math.max(0,Math.min(x,1));
const ease=t=>1-(1-clamp(t))**3, smooth=t=>clamp(t)**2*(3-2*clamp(t));
const ice=0x81eaff,amber=0xffbd4a,jade=0x91ffbf,red=0xff6040;
const sidePair=[-1,1],valid=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y);
function offset(p,x,y,z){const q=p.clone();q.x+=x;q.y+=y;q.z+=z;return q}
const lift=(p,y)=>offset(p,0,y,0),radial=(p,a,r,h)=>offset(p,sin(a)*r,h,cos(a)*r);
const around=(n,fn)=>{for(let j=0;j<n;j++)fn(j*TAU/n,j)};
const active=(v,state,t)=>v.expiresRound!=null?state.round<v.expiresRound:v.until>t;

// Zones and live statuses own persistent models. Cues are only one-shot
// animation events and may have already aged out of the battle's short queue.
export function stageSkills(state,time,paint,actors,put,seen){
  const {point,reduced,particles,pulse,spark,ribbon}=paint;
  const motion=!reduced,detail=motion&&particles,clock=motion?time:0;
  const cues=state.skillCues||[],floor=p=>point(p.x,p.y,.027);
  const ageOf=o=>{
    const start=seen.get(o);
    if(start==null||start>time){seen.set(o,time);return 0}
    return time-start;
  };
  const grow=(age,span)=>motion?.08+.92*ease(age/span):1;
  const shadow=(p,r)=>put('shadow',p,r);
  function debris(p,t,r){
    if(!detail||t>=1)return;
    around(10,(a,j)=>{
      const v=clamp(t*(1+.19*sin(j*37)));
      put('rock',radial(p,a+.24,r*(.25+.7*v),4*v*(1-v)*(.19+.27*(j%3))),
          (.049+.028*sin(j*9))*(1-v*v),a+8*v,5*v);
    });
  }
  function wall(p,age){
    const k=grow(age,.24);
    shadow(p,.49*k);put('earth',p,[k,k,k]);
    around(5,(a,j)=>{
      const h=grow(age-j*.046,.43),r=.75+.21*sin(j*13+1);
      put('root',lift(p,-.16*(1-h)),[.78+.22*h,h*r,.78+.22*h],a+.29*(1-h),.09*cos(j*3));
    });
    put('heart',p,grow(age-.16,.48),-.61);
    if(age<.73){
      debris(p,age/.73,.65);
      if(detail)around(6,(a,j)=>put('sprig',radial(p,a,.47*age,.22+sin(age*4)*(.51+j*.08)),sin(PI*age/.73),a+age*4,age*3));
    }
  }
  function burst(p,age,r,blue){
    const t=age/.76,q=ease(t),col=blue?ice:amber,heat=blue?'plasma':'flare';
    pulse(lift(p,.033),col,.14+r*q,.83*(1-t));
    if(!motion)return;
    if(t<.36)spark(lift(p,.22),blue?0xc1ffff:0xffe496,(.58-t)*r,1-t*2);
    if(t<.48){
      const core=sin(PI*(.18+.82*t/.48))*r;
      put(heat,lift(p,.179+q*.18),[.25*core,.356*core,.25*core],t*3);
      if(detail)around(11,(a,j)=>{
        const h=.22+q*(.32+.41*cos(j*5));
        const at=radial(p,a+.24,(.22+.59*q)*r,h);
        spark(at,blue?ice:0xffdb7c,.031,.93-1.71*t);
      });
    }
    const n=detail?8:3;
    around(n,(a,j)=>{
      const front=radial(p,a,r*(.11+.42*q)*(.89+.17*cos(23*j)),.15+q*(.17+.122*sin(41*j)));
      if(t<.61){
        const s=.205*r*sin(PI*(.13+.87*t/.61))*(1+.19*cos(j*7));
        put(heat,front,[s,s*(1.26+.38*cos(17*j)),s],a+t*3,t*4);
        if(detail)spark(front,col,s*.85,1-t);
      }
      if(!detail)return;
      const u=clamp((t-.1)/.9),size=r*sin(PI*u)*(.141+.051*sin(j*5));
      put('soot',radial(p,a+.48,.51*r*q,.15+u*(.59+.29*cos(j*5))),size,a,t*2);
      if(t<.49)ribbon(f=>radial(p,a,r*(.13+f*.64)*q,.23+f*(.36+.21*sin(j*4))*q),.056*(1-t),col,1-t*2);
    });
    debris(p,t,r);
  }
  function chime(p,tilt,size){
    const pivot=lift(p,1.13);
    put('bell',pivot,size,.32,.22*tilt,tilt);
    put('clapper',pivot,size,.32,0,-tilt*.62);
  }
  for(const z of state.zones||[]){
    if(!valid(z)||!active(z,state,time))continue;
    const side=z.side??z.source?.side;
    if(z.effect==='trap'&&side)continue;
    const p=floor(z),duration=z.s?.duration;
    const start=z.createdAt??(z.until-duration);
    const age=Number.isFinite(start)?Math.max(0,time-start):ageOf(z);
    const t=duration>0?clamp(age/duration):1;
    switch(z.effect){
    case 'wall':
      if(!state.wallCells||state.wallCells.has(z.y*8+z.x))wall(p,age);
      break;
    case 'bomb':{
      const cue=cues.findLast(c=>c.phase==='release'&&c.id==='FB02'&&c.side===side&&c.x===z.x&&c.y===z.y&&c.at<=time);
      const a=valid(cue?.src)?lift(floor(cue.src),.57):lift(p,.57);
      const travel=f=>lift(a.clone().lerp(lift(p,.21),f),3.24*f*(1-f));
      const v=motion?clamp(t/.69):1,bounce=motion&&v===1?Math.abs(sin((t-.69)*19))*(1-t)*.52:0;
      const at=lift(travel(v),bounce);
      shadow(p,.236);put('bomb',at,1,.34,0,-v*TAU-.21-bounce*4);
      if(v<1&&detail)ribbon(f=>travel(Math.max(0,v-.25+f*.25)),.066,amber,.69);
      if(v===1)spark(lift(at,.26),red,.046+(motion?.024*sin(t*53):0),.92);
      break;
    }
    case 'trap':
      shadow(p,.308);put('mine',lift(p,.096),grow(age,.19),.17);
      spark(lift(p,.221),red,.049+.016*sin(clock*7),.88);break;
    case 'orbital':{
      const r=z.s?.radius||1;
      around(4,a=>put('beacon',radial(p,a,r*.79,0),grow(age,.12),a+PI));
      const f=motion?smooth((t-.56)/.44):1;
      if(f>0){
        const at=lift(p,.431+2.34*(1-f));
        put('orbiter',at,1,clock*4);
        if(detail)for(const s of sidePair)ribbon(u=>radial(at,.9+s*PI/2,.1+u*.04,u*1.02+.21),.088,ice,.81);
      }
      if(detail)around(4,a=>put('reticle',radial(p,a+PI/4,.68-.51*t,.042),1,a+PI/4));
      break;
    }
    case 'grove':{
      const k=grow(age,.43);
      put('bud',p,k);shadow(p,.31*k);
      around(7,(a,j)=>put('petal',lift(p,.292*k),grow(age-.09,.54),a,-.23+.21*sin(clock*3+j)));
      break;
    }
    case 'bell':
      chime(p,.46*sin(t*PI*2.6)*(motion?1:0),grow(age,.2));break;
    }
  }
  // A succession trail and a planted standard share a tile record. Remember
  // which marks came from FM01 after the short release cue disappears.
  for(const m of state.royalMarks||[]){
    if(m.round!==state.round||!valid(m))continue;
    const cue=cues.find(c=>c.id==='FM01'&&c.phase==='release'&&c.side===m.side&&c.x===m.x&&c.y===m.y&&time>=c.at);
    if(cue)seen.set(m,cue.at);
    if(!seen.has(m))continue;
    const age=time-seen.get(m),p=floor(m),k=grow(age,.22);
    if(age<0)continue;
    put('mast',p,[1,k,1],.46);put('standard',lift(p,.955*(k-1)),[grow(age,.4),k,1],.46+.11*sin(clock*5));
  }

  function equipment(u,scale){
    if(!u.activeEffects||!valid(u))return;
    const actor=actors?.get(u)?.g;
    if(actor?.visible===false)return;
    const p=actor?.position||floor(u),yaw=actor?.rotation?.y??0;
    for(const [kind,v] of Object.entries(u.activeEffects)){
      if(!v||!active(v,state,time)||(kind==='shield'&&v.strength<=0))continue;
      const age=ageOf(v),k=grow(age,.23),s=k*scale;
      switch(v.id){
      case 'C05':put('chain',p,[scale,s,scale],.28);break;
      case 'C07':
        around(8,a=>{
          const r=a+clock*.28;
          for(const name of ['shell','rib'])put(name,p,[scale,s,scale],r);
        });break;
      case 'C08':
        around(4,(a,j)=>{
          const r=a+clock*1.92,sz=.72+.21*sin(clock*9+j*2.31);
          put('fire',radial(p,r,.275*scale,.09*scale),[s,s*sz,s],r,.18);
        });break;
      case 'FU01':{
        const lock=motion?ease(age/.41):1;
        for(const d of sidePair){
          const a=d*PI/2+.39+.31*sin(clock*2);
          const at=radial(p,a,(.396+.28*(1-lock))*scale,.737*scale+.05*cos(clock*4+d));
          put('scanner',at,s*.746,a+PI,.58,d*.21);
          if(detail&&lock>.22)paint.beam(at,lift(p,.38*scale),red,.006,.51);
        }
        around(4,a=>put('reticle',radial(p,a+.4,(.36+.23*(1-lock))*scale,.079*scale),s,a+.4));
        break;
      }
      case 'FU02':
        around(4,a=>put('mantlet',radial(p,a+yaw,.34*scale,0),[scale,s,scale],a+yaw,-.13));break;
      case 'SB01':
        for(const d of sidePair){
          const a=yaw+d*2.05,at=radial(p,a,.286*scale,.463*scale);
          put('motor',at,s,a,-.51);
          put('jet',radial(at,a,.093*s,-.156*s),[s,s*(1.09+.33*sin(clock*27+d)),s],a,-.51);
        }break;
      case 'SM01':
        put('aegis',radial(p,yaw,.351*scale,.39*scale),s,yaw);break;
      }
    }
  }
  for(const u of state.captains||[])if(u.live!==false)equipment(u,1);
  for(const u of state.troops||[])if(u.hp>0)equipment(u,.72);

  for(const c of cues){
    const age=time-c.at;
    if(!(age>=0&&age<.76)||!valid(c)||c.phase==='cast')continue;
    const p=floor(c);
    if(c.phase==='impact'){
      if(c.id==='FB02'||c.id==='SB02'||c.id==='SU01')burst(p,age,c.radius||.64,c.id==='SU01');
      if(c.id==='SM02'&&age<.43)chime(p,motion?.4*cos(age*11):0,motion?1-smooth(age/.43):1);
      if(c.id==='FA01'&&detail)around(7,(a,j)=>put('sprig',radial(p,a+3*age,.221+age*.59,.11+age*(.82+.56*cos(j))),sin(age*PI/.76),a,age*4));
      continue;
    }
    if(c.phase!=='release')continue;
    if(reduced&&age>.19)continue;
    const src=valid(c.src)?floor(c.src):p,end=valid(c.arrival)?floor(c.arrival):p;
    const yaw=Math.atan2(p.x-src.x,p.z-src.z),t=clamp(age/.53),q=ease(t);
    const f=motion?smooth(age/.28):1;
    switch(c.id){
    case 'C01':
      if(t===1)break;
      around(7,(a,j)=>{
        const s=motion?sin(PI*(.16+.84*t)):.49;
        put('slab',radial(p,a,.16+.21*q,.049*s),s*(.96+.18*sin(j)),a,-.74*s);
      });
      debris(p,t,.69);break;
    case 'C03':case 'FM02':{
      if(age>.43)break;
      const at=src.clone().lerp(p,f),s=1-smooth((age-.21)/.22);
      for(const d of sidePair){
        if(c.id==='FM02')put(d>0?'wing':'wingLeft',radial(at,yaw+d*PI/2,.16,.145),s,yaw);
        else put('shock',radial(at,yaw+d*1.2,.192,.25),s*.71,yaw,0,d*.53);
        if(detail)for(let j=0;j<4;j++){
          const u=(age-j*.052)/.263;
          if(u>0&&u<1)put('dust',radial(src.clone().lerp(p,j*.224),yaw+d*1.66,.19+.118*u,.062+u*.09),.094*sin(PI*u),u,j);
        }
      }break;
    }
    case 'C04':
      if(t<1){
        put('shock',radial(p.clone().lerp(end,f),yaw,-.14,.328),1-q*.69,yaw);
        if(detail&&f===1)debris(end,(age-.28)/.26,.53);
      }break;
    case 'C09':
      if(age<.36){
        const h=age/.36;
        for(const d of sidePair)for(let j=0;j<3;j++){
          const u=motion?clamp(age/.19-j*.15):1;
          put('feather',radial(src.clone().lerp(p,u),yaw+d*1.59,.17+.15*h,.11+j*.103),1-h*h,yaw+d*.29);
          if(detail)put('dust',radial(src,yaw+d*(1.43+j*.6),h*.31,.091+j*.027),.112*sin(PI*h),h*3,j);
        }
      }break;
    case 'FB01':{
      if(age>.4)break;
      const a=lift(src,.47),b=lift(p.clone().lerp(end,f),.391);
      const n=Math.max(1,Math.round(a.distanceTo(b)/.099)),s=1-smooth((age-.29)/.11);
      for(let j=1;j<n;j++)put('link',lift(a.clone().lerp(b,j/n),-.062*sin(PI*j/n)),s,yaw-PI/2,j%2?1.57:0);
      put('hook',b,s,yaw,PI/2,.23+f*.46);
      break;
    }
    case 'SU02':{
      const size=grow(age,.07)*(1-smooth((age-.31)/.22));
      if(t<1)put('lift',lift(p.clone().lerp(end,f),.946+.104*sin(PI*f)),size,yaw,-.21*sin(PI*f));
      break;
    }
    case 'SA01':
      if(age<.59)for(let j=0;j<(detail?8:3);j++){
        const v=clamp((age-j*.025)/.407),s=sin(PI*v);
        const pos=radial(p.clone().lerp(src,v),v*8+j*2,s*.145,.39+.39*s);
        if(v>0&&v<1)put('sprig',pos,s*1.25,yaw+PI+v*3,v*4);
      }break;
    case 'SA02':
      if(t<1)for(const base of [src,p])around(6,a=>{
        put('petal',radial(base,a+f*1.86,.259,.031),sin(PI*t)*.81,a+f*1.86,-.78);
      });break;
    }
  }
}
