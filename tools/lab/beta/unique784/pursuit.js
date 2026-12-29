// The two engines share these functions. Never store a live target reference
// in an order: an elite can return from the deck under the same roster ID.
function foeRef786(v){
  return v.id?{round:state.round,id:v.id,deployment:v.deployment}:{round:state.round,serial:v.serial};
}
function resolveFoe786(u,ref){
  if(!ref||ref.round!==state.round)return null;
  const v=ref.id?state.captains.find(e=>e.deployment===ref.deployment&&e.id===ref.id):
    ref.serial!=null&&state.troops.find(e=>e.side!==u.side&&e.serial===ref.serial);
  return v&&v.side!==u.side&&targetAlive(v)&&!baseImmune(v)?v:null;
}
function pursuitTarget786(u){
  if(u.lastFoe786)return resolveFoe786(u,u.lastFoe786);
  // A manually designated enemy can leave before the first shot. Empty
  // prediction cells, terrain and hull orders never confer a target lock.
  const o=u.order;
  if(!o?.occupied||o.structure||o.autoAdvance||o.kind!=='attack')return null;
  return resolveFoe786(u,{round:state.round,id:o.originalId,deployment:o.originalDeployment,serial:o.originalSerial});
}
function pursuitLeft786(u){
  const until=state.cooldowns[FieldAbilities.key(u)+'/pursue']?.round;
  return Math.max(0,(until||0)-state.round);
}
function canPursue786(u){
  return !!(CoriumEnergy.enabled()&&state.phase==='action'&&state.winner===null&&!state.pause&&
    u?.live&&u.actionCommands?.includes('pursue')&&u.motion?.status==='done'&&
    !inHomeBerth(u)&&!u.order?.structure&&u.order?.kind!=='guard'&&
    (!currentCommand(u)||currentCommand(u)==='attack')&&!u.commands?.includes('withdraw')&&
    u.autoShotsLeft>0&&u.autoMoveLeft>0&&!pursuitLeft786(u)&&
    !CoriumEnergy.stunned(u)&&!SeasonActives.current(u,'bind')&&!RolePassives.suppressed(u)&&
    pursuitTarget786(u));
}
function pursue786(u){
  if(!canPursue786(u))return false;
  const v=pursuitTarget786(u),m=u.motion;
  // Switch from fixed fire to the shared movement scheduler. Preserve
  // initiative, the original hit budget, charge, and the regroup point.
  if(currentCommand(u)==='attack'){
    m.nextShot=u.tileNextAt;
    m.didEngage=true;
    u.commands=[];u.actionIndex=0;u.actionAt=null;
  }
  m.freeAimCancelled=false;
  u.chase786=foeRef786(v);
  u.order=u.windup=u.pursuitAim=u.pursuitMark=null;
  state.cooldowns[FieldAbilities.key(u)+'/pursue']={round:state.round+3};
  u.feedback={text:'추격',at:state.elapsed,color:'#72e6ff'};
  return true;
}
function chaseAim786(u,origin,range){
  const v=resolveFoe786(u,u.chase786);
  if(!v||!basicAttackInRange(origin,v,range)||!basicAttackSight(origin,v,false,null,u))return null;
  return !v.id&&foeAt(u,v)!==v?null:v;
}
