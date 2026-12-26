// Shared fixed-step runtime. A fire solution lives only for the action phase.
// Neither approaching nor changing target submits another player command.
function cancelFreeAim305(u){
  if(u.motion){
    // Do not walk back into the danger just escaped. Return fire from safety.
    u.motion.freeAimCancelled=true;
    u.motion.autoMove=false;
  }
  if(u.order?.autoAdvance){
    u.order=null;
    u.pursuitMark=u.pursuitAim=u.windup=null;
  }
}

function freeReady305(u){
  const m=u.motion;
  if(!u.live||!m||state.phase!=='action'||state.time>CFG.action+1e-8||
     !u.autoShotsLeft||m.status!=='done'||currentCommand(u)||
     u.order&&!u.order.autoAdvance||u.commands.some(k=>k!=='move')||
     inHomeBerth(u)||globalThis.CoriumEnergy.stunned(u)||state.castQueue.some(r=>r.unit===u))return false;
  if(u.stepAt!=null&&state.elapsed+1e-8<u.stepAt+u.stepDuration)return false;
  m.autoMove=false;
  return true;
}

function freeLock305(u,v){
  const o=u.order;
  return o?.autoAdvance&&(v.id?v.deployment===o.originalDeployment:v.serial===o.originalSerial);
}

function freeTarget305(u,origin,range){
  // Resolve a stacked tile to the same recipient as a basic attack.
  let best=null,rank=Infinity,gap=Infinity;
  for(const group of [state.captains,state.troops]){
    for(const v of group){
      if(v.side===u.side||!targetAlive(v)||baseImmune(v)||!basicAttackInRange(origin,v,range))continue;
      const priority=v.id?0:v.carry>0?1:2,d=attackDistance(origin,v);
      if(!v.id&&foeAt(u,v)!==v||!basicAttackSight(origin,v,false,null,u))continue;
      if(origin===u&&freeLock305(u,v))return v;
      if(priority>rank||priority===rank&&d>gap)continue;
      if(priority===rank&&d===gap&&(v.id?v.id>=best.id:v.serial>=best.serial))continue;
      best=v;rank=priority;gap=d;
    }
    if(best)return best;
  }
  return null;
}

function freeFire305(u,hits){
  if(!freeReady305(u))return;
  const m=u.motion,v=freeTarget305(u,u,FieldAbilities.stat(u,'rng'));
  if(!v){
    u.windup=null;
    if(u.order?.autoAdvance)u.order=null;
    u.pursuitAim=null;
    return;
  }
  if(!freeLock305(u,v)){
    const old=u.pursuitMark;
    u.order={kind:'attack',autoAdvance:true,occupied:true,actual:tilePosition(u),
      to:tilePosition(v),originalId:v.id||null,originalDeployment:v.deployment,originalSerial:v.serial,
      budget:m.fireBudget,remaining:u.autoShotsLeft};
    if(!m.didEngage&&state.tacticalStats)state.tacticalStats.units[u.id].orders++;
    m.didEngage=true;
    u.pursuitAim=u.windup=null;
    if(u.role==='돌격'&&old&&(old.id?old.curhp:old.hp)<=0){
      u.pursuitAim=u.order;
      FieldAbilities.cue('pursuit',u,1,v);
    }
    if(u.role==='돌격')u.pursuitMark=v;
  }
  const o=u.order;
  if(dist(o.to,v)||dist(o.actual,u)){
    o.to=tilePosition(v);o.actual=tilePosition(u);u.windup=null;
  }
  // A late arrival, an interrupted windup and a new target all keep one
  // cadence. Rounding back by at most one physics tick avoids cumulative drift.
  const due=m.nextShot??state.time,delay=due-state.time;
  if(delay>1e-8){
    if(delay<=.18&&!u.windup&&!SeasonActives.current(u,'flash'))
      u.windup={at:state.elapsed,duration:delay,tx:v.x,ty:v.y};
    return;
  }
  m.nextShot=(delay>=-BATTLE_STEP-1e-8?due:state.time)+CFG.action/m.fireBudget;
  u.windup=null;
  u.shotsFired++;
  o.remaining=--u.autoShotsLeft;
  o.freeDone=!o.remaining;
  orderedStrike(u,{result:'hit',target:v},o.to,hits,volleyPower(u,m.fireBudget));
}

function freeStep305(u,occupied,range){
  // Search for a legal firing cell, even if the whole path costs more than
  // this phase allows. Only its first orthogonal step is ever committed.
  const queue=[{at:u,first:null}],seen=new Set(occupied);
  // Yield the remaining path of a friendly command, never an enemy plan.
  for(const ally of state.captains){
    if(ally.live&&ally.side===u.side&&currentCommand(ally)==='move')
      for(const p of ally.motion.path)seen.add(cellKey(p));
  }
  for(let i=0;i<queue.length;i++){
    const {at,first}=queue[i];
    for(const p of neighbors(at.x,at.y)){
      if(!valid(p.x,p.y)||seen.has(cellKey(p))||inHomeBerth(u,p))continue;
      seen.add(cellKey(p));
      if(freeTarget305(u,p,range))return first||p;
      queue.push({at:p,first:first||p});
    }
  }
  return null;
}

function freeWalk305(){
  // Explicit movement has already settled. All autonomous claims use the
  // same resulting board. No swaps, displacement or occupancy races here.
  const clock=state.elapsed,claims=new Map();
  let occupied;
  for(const u of state.captains){
    if(!(u.autoMoveLeft>0)||u.motion?.freeAimCancelled||u.order||!freeReady305(u)||clock+1e-8<u.nextMoveAt||
       SeasonActives.current(u,'bind'))continue;
    if(!state.captains.some(v=>v.side!==u.side&&v.live)&&
       !state.troops.some(v=>v.side!==u.side&&v.hp>0&&!baseImmune(v)))continue;
    const range=FieldAbilities.stat(u,'rng');
    if(freeTarget305(u,u,range))continue;
    occupied??=new Set([...state.captains,...state.troops].filter(targetAlive).map(cellKey));
    const next=freeStep305(u,occupied,range);
    if(!next){u.nextMoveAt=clock+.25;continue}
    const key=cellKey(next),other=claims.get(key),speed=FieldAbilities.stat(u,'spd');
    if(!other||speed>other.speed||speed===other.speed&&(u.id<other.u.id||u.id===other.u.id&&u.side<other.u.side))
      claims.set(key,{u,next,speed});
  }
  for(const {u,next} of claims.values()){
    const m=u.motion,steps=m.autoSteps??=[];
    u.passing=false;u.stepAt=clock;u.stepDuration=state.stepTime;
    u.sx=u.x;u.sy=u.y;u.x=next.x;u.y=next.y;u.nextMoveAt=clock+u.stepDuration;
    u.locomotion={at:clock,entry:false,exit:false,index:steps.length};
    state.formationDirty=true;
    m.autoMove=true;steps.push(next);u.autoMoveLeft--;
    u.order=null;u.windup=u.pursuitAim=null;
    if(u.faction==='monarch')FieldAbilities.emit('acceptedStep',u);
    queueEliteStep(u);
  }
}

export function autonomy(src){
  function replace(from,to){
    if(src.split(from).length!==2)throw Error('Autonomy adapter mismatch '+from);
    src=src.replace(from,()=>to);
  }
  const helpers=[cancelFreeAim305,freeReady305,freeLock305,freeTarget305,freeFire305,freeStep305,freeWalk305]
    .map(fn=>fn.toString()).join('\n');
  const start='cp.motion=motionPlan(cp,exchanged.has(cp));';
  replace(start,start+`
    if(globalThis.CoriumEnergy?.enabled()){
      cp.autoMoveLeft=Math.max(0,Math.floor(FieldAbilities.stat(cp,'mov')));
      cp.motion.fireBudget=cp.autoShotsLeft;
    }`);
  const anchor='function currentCommand(cp){return cp.commands?.[cp.actionIndex]}';
  replace(anchor,helpers+'\n'+anchor);
  const cmd='    const cmd=currentCommand(cp);if(!cmd)return;';
  replace(cmd,`    if(!currentCommand(cp)&&globalThis.CoriumEnergy?.enabled())freeFire305(cp,hits);
`+cmd);
  const step='  // Resolve empty-tile forecasts after simultaneous moves, with the original';
  replace(step,`  if(globalThis.CoriumEnergy?.enabled())freeWalk305();
`+step);
  return src;
}
