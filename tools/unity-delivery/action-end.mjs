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

// A gather-only opener used to get thirty seconds of free mining. It gets
// one tick now. Use a real first deployment, paid for out of the same hand
// and balance as a human, before planning normal squad purchases.
function campaignOpening(s){
  if(s.includes('const mobilizeLead='))return s;
  function edit(from,to){
    if(s.split(from).length!==2)throw Error('Unexpected campaign planner: '+from);
    s=s.replace(from,()=>to);
  }
  edit("const planned=(profile.level===1&&state.round<4?0:profile.escorts)+Number(lastReserve||profile.level===10&&mode==='raid');",
    `const planned=Math.max(state.corps&&storyBattle()?1:0,
    (profile.level===1&&state.round<4?0:profile.escorts)+Number(lastReserve||profile.level===10&&mode==='raid'));`);
  // Only the lead takes initiative. Do not inspect opposing orders. Keep
  // existing firing positions, carrier defence and normal accuracy rolls.
  edit("const raid=plan?plan.mode==='raid':cp.side===1&&state.round>=3&&undefendedCampaignDock();",
    `const mobilizeLead=cp.side===1&&state.corps&&storyBattle()&&!plan?.dockWatch&&
    (state.round===1||state.time<=BATTLE_STEP+1e-8)&&
    !state.captains.some(v=>v.live&&v.side===cp.side&&v.id<cp.id)&&
    !carrierAim(cp,0,cp)&&![...opponents,...miners].some(v=>
      basicAttackInRange(cp,v,range)&&basicAttackSight(cp,v));
  const raid=mobilizeLead&&state.round>1||(plan?plan.mode==='raid':cp.side===1&&state.round>=3&&undefendedCampaignDock());`);
  edit('      if(plan?.breakout&&opponents.length){',
    '      if(mobilizeLead)score-=fieldSize()**2;\n      if(plan?.breakout&&opponents.length){');
  edit('  if(campaignSeat(cp.side)&&!hullUnderFire&&roll(17)>',
    '  if(mobilizeLead&&chosen.path.length&&planMove(cp,chosen.path.at(-1)))return;\n  if(campaignSeat(cp.side)&&!hullUnderFire&&roll(17)>');
  return s;
}

export function actionEnd(s){
  // Either opening hand must be playable without first earning mining income.
  // Scenario-specific funding (including scripted exercises) still wins.
  s=s.replace('const CFG={openingCorium:200,','const CFG={openingCorium:270,');
  if(!s.includes('const CFG={openingCorium:270,'))throw Error('Unexpected starting balance');
  s=campaignOpening(s);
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
