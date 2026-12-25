import {fitting,joinedArms} from './armament.js?rev=431ca4be311867aae1e890568d9f9f4ff105a4fb';
import {hitSpan} from './impact-art.js?rev=431ca4be311867aae1e890568d9f9f4ff105a4fb';

const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const visible=(v,now)=>v.live!==false&&!v.hidden&&!(v.hp<=0||v.curhp<=0||
  v.deployedAt>now||now-v.entryAt<.58||now-v.crewSpawnAt<.4);
const recent=(now,at,span)=>at<=now&&now-at<span;
const fixed=(id,family)=>joinedArms(id)||['heavy','rifle','bow','mount'].includes(family);
function add(plan,key,pitch,yaw=0,roll=0){
  const o=plan.offsets[key]??=[0,0,0];
  o[0]+=pitch;o[1]+=yaw;o[2]+=roll;
}

// Pitch, shoulder angle, knee flexion and asymmetric lead. These are quiet
// poses under a nearby threat, independent of a reciprocal duel gesture.
const stance={U:[4,7,5,.19],B:[7,10,6,.32],A:[2,8,4,.24],M:[3,5,6,.08]};
function closeStance(id,plan,u,p,now){
  const sin=Math.sin(p.yaw),cos=Math.cos(p.yaw);
  let pressure=0;
  for(const [v,at] of p.nearby){
    if(v.side===u.side||!visible(v,now))continue;
    const dx=at.x-p.x,dz=at.y-p.y,d=Math.hypot(dx,dz);
    if(!(d>.02&&d<1.95))continue;
    const front=(dx*sin+dz*cos)/d;
    const q=ease((1.95-d)/1.04)*ease((front-.32)/.56);
    pressure=Math.max(pressure,q*(v.id?1:.63));
  }
  if(!pressure)return;
  const {hand,family}=fitting(id,0);
  const [pitch,turn,knee,bias]=stance[id[0]];
  const shield=family==='shield',long=family==='staff'||family==='pole';
  const q=pressure*(plan.focus?.follow!=null?1-.34*plan.focus.follow:1);
  const twist=-hand*(turn+(shield?5:0))*q;
  add(plan,'chest',pitch*q,twist,hand*bias*6*q);
  add(plan,'head',-(pitch*.75+1)*q,-twist,-hand*bias*5*q);
  for(const sign of [-1,1]){
    const limb=sign>0?'left_':'right_',bend=knee*q*(1+sign*hand*bias);
    // Bend about the ankle and close the chain without moving the root.
    add(plan,limb+'thigh',-bend);
    add(plan,limb+'shin',1.91*bend);
    add(plan,limb+'foot',-.91*bend);
  }
  if(!fixed(id,family)){
    const arm=hand>0?'left_':'right_';
    add(plan,arm+'upper_arm',-(shield?11:long?4:6)*q,0,-hand*2*q);
    add(plan,arm+'forearm',-(long?4:8)*q);
  }
  plan.presence={kind:'close',weight:q,side:hand};
}

// Use the part of each step already traversed. No next tile, command,
// predicted position or neighbour's pose enters this calculation.
function passAlly(id,plan,u,p,now){
  const f=p.travel??p.progress;
  if(!(f>0&&f<1))return;
  const sx=p.x-u.sx,sz=p.y-u.sy,speed=Math.hypot(sx,sz);
  if(!(speed>.001))return;
  const sin=Math.sin(p.yaw),cos=Math.cos(p.yaw);
  let left=0,right=0;
  for(const [v,at] of p.nearby){
    if(v===u||v.side!==u.side||!visible(v,now))continue;
    const dx=at.x-p.x,dz=at.y-p.y,d=Math.hypot(dx,dz);
    if(!(d<.94))continue;
    let lateral=dx*cos-dz*sin,flow=1;
    if(at.moving){
      const vx=at.x-(v.id?v.sx:v.ix),vz=at.y-(v.id?v.sy:v.iy),length=Math.hypot(vx,vz);
      if(!(length>.001))continue;
      // An escort walking alongside never needs to clear a shoulder.
      flow=ease((.88-(sx*vx+sz*vz)/(speed*length))/.55);
      // Hold the entering side across a perpendicular crossing. Direct
      // exchanges already have paired passing lanes in the stride solver.
      if(!u.passing)lateral-=vx*cos-vz*sin;
    }else if(Math.abs(lateral)<.06)continue;
    const q=flow*ease((.94-d)/.53)*(v.id?1:.72);
    const side=u.passing?1:Math.max(-1,Math.min(1,lateral/.20));
    left=Math.max(left,q*(1+side)/2);right=Math.max(right,q*(1-side)/2);
  }
  const peak=Math.max(left,right);
  if(!peak)return;
  const weight=peak*ease(f/.26)*ease((1-f)/.26);
  const side=(left-right)/peak;
  const {family,hand}=fitting(id,0),paired=fixed(id,family);
  const load=family==='shield'||family==='heavy'?1.22:family==='staff'||family==='pole'?1.1:1;
  // A direct swap already threads the near arm. Only add the weight of
  // the actual neighbour to that pose, keeping both hands on fused grips.
  const q=weight*load*(u.passing?.38:1)*(id[0]==='M'?.86:1);
  const thread=(paired?9:13)*side*q;
  add(plan,'chest',3*q,-thread,5*side*q);
  add(plan,'head',-2*q,.85*thread,-3.6*side*q);
  if(!paired)for(const sign of [-1,1]){
    const arm=sign>0?'left_':'right_',tuck=q*(1+sign*side)*.5*(sign===hand?1:.78);
    if(!tuck)continue;
    add(plan,arm+'upper_arm',6*tuck,-sign*7*tuck,-sign*5*tuck);
    add(plan,arm+'forearm',-10*tuck);
  }
  plan.presence={kind:'pass',weight,side};
}

export function layerPresence(id,plan,u,p,now,battle){
  if(!p.field||!p.nearby?.size||!Number.isFinite(p.yaw)||!visible(u,now)||
     battle?.winner!=null||!['command','action'].includes(battle?.phase)||
     p.forced||p.relock||p.pivot||p.lookAhead||p.watch?.turning||p.miss||p.backStep||
     plan.forced||plan.status||plan.pivot||plan.duel||plan.alert||plan.company||
     plan.fieldStrain||plan.culture||plan.personal||plan.habit||plan.nearStride||
     plan.inertia||plan.plantAge!=null||plan.combatRest||plan.volley||plan.recovery||plan.turnStep||
     plan.delivery?.attack||plan.accent?.startsWith('command-')||
     recent(now,u.impact?.at,hitSpan(u.impact))||recent(now,u.healedAt,.6))return;
  if(plan.name==='idle'&&plan.phase==='idle'&&!p.moving){
    if(plan.accent&&plan.accent!=='watch'||now-u.entryAt<1.26||
       recent(now,u.strike?.at,.6)||recent(now,u.stepAt,(u.stepDuration||0)+.32))return;
    closeStance(id,plan,u,p,now);
  }else if(plan.name==='walk'&&p.moving&&plan.gait&&battle.phase==='action'){
    passAlly(id,plan,u,p,now);
  }
}
