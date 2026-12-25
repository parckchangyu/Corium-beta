// 191. Light the side of the rig that took a confirmed hit. The same
// contact can survive on a fallen snapshot, but must never replay on spawn.
export function contactLight(axis,tint,unit,time,enabled){
  axis.w=0;
  if(!enabled)return;
  const hit=unit.lastHit??unit.impact,age=time-hit?.at;
  if(!(age>=0&&age<.205&&hit.loss>0)||hit.at<unit.entryAt)return;
  const dx=hit.sx-(hit.x??unit.x),dz=hit.sy-(hit.y??unit.y);
  const len=Math.hypot(dx,.24,dz);
  if(!Number.isFinite(len))return;
  let strength;
  switch(hit.result){
    case 'predicted':tint.setRGB(1,.22,.53);strength=.88;break;
    case 'intercept':tint.setRGB(.19,.62,1);strength=.36;break;
    case 'graze':tint.setRGB(1,.77,.17);strength=.31;break;
    case 'hit':tint.setRGB(1,.26,.14);strength=.55;break;
    default:return;
  }
  const t=age/(hit.result==='predicted'?.205:.143);
  if(t>=1)return;
  axis.set(dx/len,.24/len,dz/len,strength*(.62+.38*Math.min(1,hit.loss/40))*(1-t*t)**2);
}

// 192. Follow a nearby ally's collapse. 193. Duck under a nearby volley.
// A body can claim just one gesture. Sample published events in battle
// seconds only, without recording state or consulting queued enemy orders.
export function witness(plan,u,p,time,battle,rotate){
  if(plan.name!=='idle'||plan.phase!=='idle'||!p.field||p.moving||p.lookAhead||
     p.pivot||p.watch?.turning||plan.forced||plan.status||plan.reaction||
     plan.company||plan.combatRest||plan.alert||plan.inertia||plan.duel||
     plan.response?.kind==='flinch'||plan.plantAge!=null||plan.accent&&plan.accent!=='watch'||
     battle.phase!=='action'||battle.winner!=null||u.hidden||!u.live)return;
  const since=Math.max(u.entryAt??-Infinity,u.stepAt??-Infinity,u.strike?.at??-Infinity,u.impact?.at??-Infinity);
  let priority=0,turn=0,dip=0;
  function observe(point,dead){
    if(!point||point.hidden||point.at<since)return;
    const dx=point.x-p.x,dz=point.y-p.y,d=Math.hypot(dx,dz);
    if(!(d>.08&&d<(dead?2.7:1.9)))return;
    const t=(time-point.at-.043*d)/(dead?.72:.36);
    if(!(t>0&&t<1))return;
    const weight=Math.sin(Math.PI*Math.sqrt(t))**2*(1-.24*d);
    const score=weight*(dead?2:1);
    if(score<=priority)return;
    const bearing=Math.atan2(dx,dz)-(p.yaw||0);
    priority=score;
    turn=Math.atan2(Math.sin(bearing),Math.cos(bearing));
    turn=Math.max(-1,Math.min(1,turn))*weight*(dead?24:-8);
    dip=(dead?9:13)*weight;
  }
  for(const f of battle.fallen||[])if(f.id&&f.side===u.side&&!f.id.startsWith('T-'))observe(f,true);
  for(const other of battle.captains||[]){
    const h=other.impact;
    if(other!==u&&other.live&&!other.hidden&&h?.loss>0&&
       (h.result==='predicted'||h.result==='hit'))observe(h,false);
  }
  if(!priority)return;
  rotate(plan,'head',dip*.65,turn,-.12*turn);
  rotate(plan,'chest',dip*.54,.34*turn,.13*turn);
}

// 199. Heavier packs take a second, smaller compression after each foot
// plant. The original stance and contact times are retained. The Monarch
// shuttle banks on its independent stabilisers instead of imitating a walk.
export function carryBeat(row,u,p,time,reduced){
  if(reduced||u.id||!p.moving||!(u.carry>0)||!row.cargo?.visible||
     row.g.userData.unitArt?.motion!=='haul'||time-u.loadedAt<.44||
     !Number.isFinite(u.stepAt)||!(u.stepDuration>0))return;
  const t=(time-u.stepAt)/u.stepDuration;
  if(!(t>0&&t<1))return;
  const envelope=Math.sin(Math.PI*t)**2*Math.min(1,u.carry/20);
  const shift=Math.sin(2*Math.PI*t-.57)*envelope;
  if(row.squire){
    row.body.rotation.z+=.066*shift;
    row.cargo.position.y-=.024*envelope;
    return;
  }
  const chest=row.external?.joints?.get('chest');
  if(!chest||!row.external.crewBase?.length)return;
  const settle=envelope*(.5+.5*Math.cos(Math.PI*4*t-.55));
  chest.rotation.x+=.061*settle;
  chest.rotation.z+=.026*shift;
  row.cargo.position.y-=.053*settle;
  row.cargo.rotation.z-=.082*shift;
}

// 200. The first transient stays on the source. Make the existing late
// reflection wider and quieter up close. At depth retain more reflection
// but tuck distant repetitive sounds under the closest engagement.
export function depthMix(sp,kind,rank,density){
  if(!sp.world||rank>=3||!(kind.startsWith('weapon/')||kind.startsWith('guard/')||
    kind.startsWith('receive/')||kind==='step'||kind==='mineHit'))return;
  const distance=Math.min(1,sp.distance/1.45);
  const depth=distance*distance*(3-2*distance);
  const bed=kind==='step'||kind==='mineHit';
  sp.gain*=1-(bed?.32:.13)*depth*(.42+.58*density);
  sp.reflection=.085+.060*depth;
  sp.reflectedPan=-sp.pan*(.57-.27*depth);
}
