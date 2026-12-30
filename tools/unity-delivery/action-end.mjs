// Both seats share this predicate. It runs *after* this tick's shots, skill
// effects, deaths, movement and withdrawals have settled. An empty magazine,
// perpetual guard order or passive energy regeneration is not an action.
function canContinueElite(u){
  if(!u.live||waitingForCommand(u))return false;
  const cmd=currentCommand(u),m=u.motion;
  if(u.stepAt!=null&&state.elapsed+1e-8<u.stepAt+u.stepDuration)return true;
  if(cmd==='move'||cmd==='withdraw'||cmd?.startsWith('skill/')||
     u.exchangeLeader&&m?.status!=='done')return true;
  // The last hit may have filled the gauge after this tick's cast pass.
  // Use exactly the caster's eligibility and targeting, without casting.
  if(CoriumEnergy.value(u)>=100&&CoriumEnergy.attempt(u,true))return true;
  if(!(u.autoShotsLeft>0))return false;
  const beforeEnd=at=>(at??0)<=state.actionDeadline+1e-8;
  if(cmd==='guard')return beforeEnd(u.nextGuardAt)&&!!findGuardTarget(u);
  if(cmd==='attack'&&!u.order?.autoAdvance){
    if(!u.order?.to||u.attackClosed||!beforeEnd(u.tileNextAt))return false;
    const shot=resolveTile(u,u.order);
    return shot.result==='structure'||!!(shot.target&&shot.result!=='evade'&&
      shot.result!=='blocked'&&targetAlive(shot.target)&&!baseImmune(shot.target));
  }
  if(cmd||!m||m.status!=='done'||u.rejoining||u.order&&!u.order.autoAdvance||
     u.commands?.some(k=>k!=='move')||!beforeEnd(m.nextShot))return false;
  const range=FieldAbilities.stat(u,'rng');
  if(freeTarget305(u,u,range))return true;
  if(!u.chase786||!(u.autoMoveLeft>0)||m.freeAimCancelled||!resolveFoe786(u,u.chase786))return false;
  const occupied=new Set([...state.captains,...state.troops].filter(targetAlive).map(cellKey));
  return !!freeStep305(u,occupied,range);
}
function fieldActionsPending(){
  if(state.time+1e-8>=CFG.action)return false;
  // Scripted playback (including the three-second delivery exercise)
  // owns its observation time. Actual practice matches use normal rules.
  if(state.matchMode==='tutorial')return true;
  if(state.castQueue.some(r=>r.unit?.live&&!waitingForCommand(r.unit)&&
      (r.round==null||r.round===state.round))||state.wings?.length||
     state.zones?.some(z=>['flash','fuse','bomb','bell','orbital'].includes(z.effect)))return true;
  if(state.carrierReply?.some((r,side)=>r?.deployment!=null&&state.captains.some(u=>
       u.live&&u.side!==side&&u.deployment===r.deployment)))return true;
  if(state.captains.some(canContinueElite)){
    state.pursuitWindowEnd=null;
    return true;
  }
  // Keep the real-time pursuit button usable on contact loss, once only.
  // Merely having movement points, a skill cooldown or a troop never waits.
  if(state.captains.some(canPursue786)){
    state.pursuitWindowEnd??=state.time+.65;
    if(state.time+1e-8<state.pursuitWindowEnd)return true;
  }
  return false;
}
function settlePredictions(){
  for(const u of state.captains){
    if(!u.live||waitingForCommand(u)||u.shotsFired||u.predictionExpired||
       currentCommand(u)!=='attack'||!u.order?.to||u.order.autoAdvance||
       u.order.occupied||u.order.structure)continue;
    if(resolveTile(u,u.order).result!=='miss')continue;
    u.predictionExpired=true;
    tacticalFeedback(u,'miss',u.order.to);
  }
}

export function actionEnd(s){
  if(s.includes('function fieldActionsPending(){'))return s;
  function edit(from,to){
    if(s.split(from).length!==2)throw Error('Unexpected action clock: '+from);
    s=s.replace(from,()=>to);
  }
  edit('  function attempt(u){','  function attempt(u,probe=false){');
  edit("    if(!t)return false;\n    SeasonActives.feedback(u,t,s,'cast');",
       "    if(!t)return false;\n    if(probe)return true;\n    SeasonActives.feedback(u,t,s,'cast');");
  edit('if(CoriumEnergy.enabled())state.actionBudget=state.actionMinimum=state.actionDeadline=state.left=CFG.action;',
    `if(CoriumEnergy.enabled()){
    state.actionMinimum=0;state.pursuitWindowEnd=null;
    state.actionBudget=state.actionDeadline=state.left=CFG.action;
  }`);
  edit('function eliteActionsPending(){\n  if(CoriumEnergy.enabled())return state.time+1e-8<CFG.action;',
    [canContinueElite,fieldActionsPending,settlePredictions].join('\n')+
    '\nfunction eliteActionsPending(){\n  if(CoriumEnergy.enabled())return fieldActionsPending();');
  edit("    for(const cp of state.captains)if(cp.live)FieldAbilities.emit('actionEnd',cp);",
    "    if(CoriumEnergy.enabled())settlePredictions();\n    for(const cp of state.captains)if(cp.live)FieldAbilities.emit('actionEnd',cp);");
  return s;
}
