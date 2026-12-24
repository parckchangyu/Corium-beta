import {characterFor} from './elite-character.js?rev=195534ffe731ea36c70d43a75358e2dd84fd0da4';

// Keep the local miniature's queued pose separate from the last public facing.
// A redraw at the same clock (including pause) must never advance this curve.
const arc=delta=>Math.atan2(Math.sin(delta),Math.cos(delta));
export function commandTurn(row,p,now,preview,enabled){
  const yaw=row.g.rotation.y;
  let turn=row.previewTurn;
  if(!enabled||!row.faced||!Number.isFinite(row.lastYaw)||turn&&now<turn.last){
    row.previewTurn=null;
    return;
  }
  if(!turn&&!preview)return;
  if(!turn||Math.abs(arc(yaw-turn.to))>1e-6){
    const from=row.lastYaw,delta=arc(yaw-from);
    turn=row.previewTurn={from,to:yaw,delta,at:now,span:.103+.083*Math.abs(delta)/Math.PI};
  }
  turn.last=now;
  const t=Math.min(1,(now-turn.at)/turn.span);
  if(t>=1||Math.abs(turn.delta)<1e-6){
    if(!preview)row.previewTurn=null;
    return;
  }
  row.g.rotation.y=turn.from+turn.delta*t*t*(3-2*t);
  // The eyes and shoulders arrive before the supporting leg.
  p.turnProgress=t;p.turn=turn.delta;
  p.turnStep={turn:turn.delta,progress:smooth(t)};
  p.lookAhead=Math.sin(Math.PI*t)*Math.max(-1,Math.min(1,turn.delta/1.57));
}

const smooth=t=>t<0?0:t>1?1:t*t*(3-2*t);
const limit=(angle,max)=>Math.max(-max,Math.min(max,angle));

// Store only the facing at the start of an actual public event. Repeated
// paints of the same frame never compound a turn. A hidden placement, a
// pending order or a self-buff cannot supply a target here.
export function fieldPivot(row,p,now,battle,u,cast,contact){
  const cue=cast||contact;
  if(!cue||!p.field||p.forced||p.relock||p.miss||battle.phase!=='action'||
     battle.winner!=null||!row.faced||!Number.isFinite(row.lastYaw)||u.live===false||
     u.hidden||u.side&&cue.id==='SB02'){
    row.fieldPivot=null;
    return;
  }
  const release=contact?.phase==='release';
  if(cast){
    if(cast.unit!==u||!cast.target||cast.target.x===u.x&&cast.target.y===u.y)return;
  }else{
    if(p.moving)return;
    if(release){
      if(contact.caster!==u.deployment||contact.side!==u.side||
         contact.src?.x===contact.x&&contact.src?.y===contact.y)return;
    }else if(contact.result!=='intercept')return;
  }
  let turn=row.fieldPivot;
  if(!turn||turn.cue!==cue){
    // Cast queue timestamps are deadlines. Recover the start from its
    // matching cue even if the first painted frame arrived late.
    const at=cast?battle.skillCues?.findLast(c=>c.phase==='cast'&&c.id===cast.id&&
      c.caster===u.deployment&&c.side===u.side&&c.at<=now)?.at:contact.at;
    if(!Number.isFinite(at))return;
    const from=row.lastYaw;
    const sweep=arc(row.g.rotation.y-from);
    const span=cast?cast.at-at:.112+.071*Math.abs(sweep)/Math.PI;
    turn=row.fieldPivot={cue,from,at,span,sweep};
  }
  const {from,at,span}=turn;
  if(!(span>0&&now>=at&&now<at+span))return;
  const t=(now-at)/span;
  if(cast){
    // A public target can move as the skill is being prepared. Unwrap
    // across +/-pi relative to the first bearing, not the camera.
    const delta=turn.sweep+arc(row.g.rotation.y-from-turn.sweep);
    if(Math.abs(delta)<.001)return;
    const body=smooth((t-.085)/.86);
    row.g.rotation.y=from+delta*body;
    const degrees=delta*180/Math.PI;
    const shoulder=limit(degrees*(smooth((t-.035)/.75)-body),30);
    const gaze=limit(degrees*(smooth(t/.58)-body)-shoulder,40);
    p.pivot={kind:'cast',shoulder,gaze};
  }else{
    // Guards and manual skills land immediately. Turn into the contact
    // on one planted boot without moving the target or delaying the cue.
    const back=-turn.sweep;
    if(Math.abs(back)<.07)return;
    // A reversal unwinds through the shoulders and pelvis together.
    // Cap their difference and allow the head to lead the shoulders.
    const hipYaw=limit(back*.88,1.89),excess=back-hipYaw;
    const shoulder=hipYaw-limit(hipYaw,1.04);
    const pivot=(1-t)**1.5*smooth(Math.abs(back)/1.34);
    p.pivot={kind:release?'release':'intercept',turn:back,hipYaw,shoulder,load:smooth(t),
      pivot,toeYaw:limit(excess,.69)*pivot};
  }
}

export function articulatePivot(plan,pivot){
  if(pivot.kind==='intercept'){
    if(plan.delivery?.brace&&plan.delivery.attack&&!plan.delivery.prep)plan.pivot=pivot;
  }else if(pivot.kind==='release'){
    if(plan.name==='skill')plan.pivot=pivot;
  }else if(plan.name==='cast'){
    const chest=plan.offsets.chest??=[0,0,0],head=plan.offsets.head??=[0,0,0];
    chest[1]+=pivot.shoulder;
    head[1]+=pivot.gaze;
    plan.pivot=pivot;
  }
}

// Sample each visible unit once at its painted position. In particular a
// moving opponent's destination is not its current bearing. This table is
// also used by the renderer for the actor itself, independent of draw order.
export function fieldPositions(live,terminal,time,position,statuses,teams){
  const points=new Map();
  for(const u of live){
    if(terminal.has(u))continue;
    // The root of an unloaded GLB already exists, but is still invisible.
    // Read the same frame's asset snapshot for both sides, before drawing.
    const model=statuses?.[u.id||'T-'+(u.faction||teams?.[u.side])];
    if(model&&model.status!=='ready')continue;
    points.set(u,position(u,time));
  }
  return points;
}

function visible(u,now){
  return !u.hidden&&u.live!==false&&!(u.hp<=0||u.curhp<=0)&&
    !(now-u.entryAt<.58||now-u.crewSpawnAt<.4);
}
function tieRank(a,b){
  if(!!a.id!==!!b.id)return a.id?-1:1;
  return (a.deployment??a.serial??0)-(b.deployment??b.serial??0)||
    (a.id<b.id?-1:a.id>b.id?1:0);
}
export function closestVisible(u,p,points,now,previous){
  let best,distance=Infinity;
  for(const [v,at] of points){
    if(v.side===u.side||!visible(v,now))continue;
    const dx=at.x-p.x,dz=at.y-p.y,d=dx*dx+dz*dz;
    if(!(d>.0001)||d>distance)continue;
    if(d===distance&&(best===previous||v!==previous&&tieRank(v,best)>=0))continue;
    best=v;distance=d;
  }
  return best;
}

function atRest(u,p,battle,now){
  if(p.moving||p.miss||p.relock||p.forced||p.pivot||!visible(u,now)||
     now-u.stepAt<(u.stepDuration||0)+.18||now-u.impact?.at<.45||
     now-u.strike?.at<.54||now-u.healedAt<.52)return false;
  if(!u.id)return !u.carry&&u.mode!=='mining'&&!(now-u.crewSpawnAt<.72||now-u.unloadedAt<.58);
  if(now-u.entryAt<1.26)return false;
  // Orders belonging to the opponent are private during planning.
  if(battle.phase==='action'){
    const current=u.commands?.[u.actionIndex];
    if(current&&current!=='guard')return false;
  }
  if(battle.castQueue?.some(c=>c.unit===u&&!(u.side&&c.id==='SB02')))return false;
  if(battle.skillCues?.some(c=>c.phase==='release'&&c.caster===u.deployment&&c.side===u.side&&
      !(u.side&&c.id==='SB02')&&c.at<=now&&now-c.at<.64))return false;
  return !battle.ultimateCues?.some(c=>c.side===u.side&&c.caster===u.deployment&&c.at<=now&&now-c.at<.87);
}

// A short, repeatable reaction per observer. Only the local presentation
// clock is used. A command preview or a real strike never waits for this.
const response={fiery:.004,tense:.008,precise:.011,veteran:.014,proud:.018,careful:.022};
function watchTurn(u,foe,from,goal,at,round,tracking=false){
  const faction=u.id?.[0],delta=arc(goal-from);
  const sample=((Number(u.id?.slice(1))||u.serial||0)*17+(u.deployment??0)*7+
      (foe.deployment??foe.serial??0)*11+(round||0)*3)%23;
  const lag=tracking?0:(response[characterFor(u.id)?.temper]??.015)+
    (faction==='A'?.014:faction==='U'?.008:faction==='B'?0:.004)+sample*.001;
  const pace=faction==='M'?.91:faction==='B'?.94:faction==='A'?1.06:1;
  return {foe,entry:u.entryAt,at,last:at,from,delta,lag,
    span:(.105+.167*Math.abs(delta)/Math.PI)*pace,tracking};
}

// No combat target is acquired. Only a renderer-owned row stores the look.
// Start on the last displayed heading and follow the shorter arc through
// the angle seam. A repeated draw of a paused frame cannot advance it.
export function faceNearest(row,u,p,battle,points,now,reduced,occupied){
  const prev=row.watch;
  const foe=points&&!occupied&&atRest(u,p,battle,now)&&
    closestVisible(u,p,points,now,prev?.foe);
  if(!foe){row.watch=null;return false}
  const at=points.get(foe),goal=Math.atan2(at.x-p.x,at.y-p.y);
  const from=Number.isFinite(row.lastYaw)?row.lastYaw:row.g.rotation.y;
  let w=prev;
  if(!w||w.foe!==foe||now<w.last||w.entry!==u.entryAt){
    w=watchTurn(u,foe,from,goal,now,battle.round);
  }else if(u.id&&w.settled&&!reduced){
    // A small bearing change needs only the neck. Measure from the last
    // planted heading, not from the previous sample, so walking gradually
    // around a sentry will eventually make it step around too.
    const gaze=arc(goal-from);
    if(Math.abs(gaze)<=Math.PI/10){
      p.watch={gaze:gaze*180/Math.PI,lag:w.lag,turning:false};
      row.g.rotation.y=from;w.last=now;
      return true;
    }
    w=watchTurn(u,foe,from,goal,w.last,battle.round,true);
  }
  row.watch=w;
  const age=now-w.at,t=reduced?1:Math.max(0,Math.min(1,(age-w.lag)/w.span));
  const delta=w.delta+arc(goal-w.from-w.delta);
  let yaw=t===1?goal:w.from+delta*smooth(t);
  if(!reduced&&Number.isFinite(row.lastYaw)){
    const step=arc(yaw-row.lastYaw);
    // An enemy crossing the observer's tile can reverse its bearing.
    const cap=18*Math.max(0,now-w.last);
    if(Math.abs(step)>cap)yaw=row.lastYaw+limit(step,cap);
    const remaining=arc(goal-yaw);
    const moving=t<1&&Math.abs(delta)>.035;
    // The eyes start before the chassis. On a threshold crossing they
    // already have a head start and continue looking at the same actor.
    const lead=w.tracking?1:smooth(age/(w.lag+.055));
    p.watch={gaze:limit(remaining*180/Math.PI,18)*lead*(1-smooth(t)),lag:w.lag,turning:moving};
    if(moving){
      p.turn=delta;p.turnProgress=t;
      const leadTime=u.id?.[0]==='M'?smooth((t-.035)/.86):t;
      p.lookAhead=Math.sin(Math.PI*leadTime)*limit(delta/1.57,1);
      p.turnStep={turn:delta,progress:Math.max(0,Math.min(1,1-remaining/delta))};
    }
  }
  w.settled=t===1&&Math.abs(arc(goal-yaw))<1e-6;
  w.last=now;
  row.g.rotation.y=yaw;
  return true;
}
