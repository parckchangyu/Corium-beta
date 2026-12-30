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

// Keep the current campaign opening and the same funds on both sides.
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
  if(s.includes('function committedActionsPending(){'))return s;
  function edit(from,to){
    if(s.split(from).length!==2)throw Error('Unexpected action clock: '+from);
    s=s.replace(from,()=>to);
  }
  // Upgrade both a previously assembled Pages worker and a clean package.
  if(s.includes('function fieldActionsPending(){')){
    const old=s.indexOf('function canContinueElite(u){');
    if(old<0||s.indexOf('function eliteActionsPending(){')<old)throw Error('Unexpected early exit rule');
    s=s.slice(0,old)+s.slice(s.indexOf('function eliteActionsPending(){'));
    edit('  function attempt(u,probe=false){','  function attempt(u){');
    edit('    if(probe)return true;\n','');
    edit('if(CoriumEnergy.enabled())return fieldActionsPending();',
      'if(CoriumEnergy.enabled())return state.time+1e-8<CFG.action;');
    edit(`if(CoriumEnergy.enabled()){
    state.actionMinimum=0;state.pursuitWindowEnd=null;
    state.actionBudget=state.actionDeadline=state.left=CFG.action;
  }`, 'if(CoriumEnergy.enabled())state.actionBudget=state.actionMinimum=state.actionDeadline=state.left=CFG.action;');
    edit('    if(CoriumEnergy.enabled())settlePredictions();\n','');
  }
  // Scripted demonstrations have a separate event driver. A real match
  // keeps its clock even if charge-based skills are disabled by the mode.
  edit('if(CoriumEnergy.enabled())state.actionBudget=state.actionMinimum=state.actionDeadline=state.left=CFG.action;',
       'if(fixedActionClock())state.actionBudget=state.actionMinimum=state.actionDeadline=state.left=CFG.action;');
  edit('if(CoriumEnergy.enabled())return state.time+1e-8<CFG.action;',
       'if(fixedActionClock())return state.time+1e-8<CFG.action;');
  edit('function eliteActionsPending(){',
    [fixedActionClock,committedActionsPending,finishCommittedActions,settlePredictions].join('\n')+'\nfunction eliteActionsPending(){');
  edit("    const delay=['orbital','bell','bomb','fuse','flash'].includes(s.effect)?s.duration:0;\n    if(state.time+BATTLE_STEP+(s.castTime||0)+delay>state.actionDeadline+1e-8)return false;",
    '    if(state.time+1e-8>=CFG.action)return false;');
  edit('if(!CoriumEnergy.enabled())state.actionDeadline=Math.max(state.actionDeadline||0,state.time+flight+BATTLE_STEP);',
       'if(!fixedActionClock())state.actionDeadline=Math.max(state.actionDeadline||0,state.time+flight+BATTLE_STEP);');
  edit('const eta=CoriumEnergy.enabled()?Math.min(flight,Math.max(0,CFG.action-state.time)):flight;',
    'const eta=flight;');
  edit("cue(u,eta<flight?'긴급 폭격':'2초 후 폭격',tiles);","cue(u,'2초 후 폭격',tiles);");
  edit("if(state.phase==='command')return planTick(dt);state.elapsed+=dt;state.left-=dt;",
    `if(state.phase==='command')return planTick(dt);
  const closing=fixedActionClock()&&state.time+1e-8>=CFG.action;
  state.elapsed+=dt;state.left=closing?0:Math.max(0,state.left-dt);`);
  edit("  SeasonActives.tickZones(hits);\n  if(state.phase==='action'){SeasonActives.ai();if(CoriumEnergy.enabled())CoriumEnergy.step(dt);battleTick(dt);if(state.winner!==null)return}",
    `  if(closing)finishCommittedActions(dt,hits);
  else {
    SeasonActives.tickZones(hits);
    if(state.phase==='action'){SeasonActives.ai();if(CoriumEnergy.enabled())CoriumEnergy.step(dt);battleTick(dt)}
  }
  if(state.winner!==null)return;`);
  edit('  for(const trooper of state.troops)troopStep(trooper,dt,eliteHits,hits);',
    '  if(!closing)for(const trooper of state.troops)troopStep(trooper,dt,eliteHits,hits);');
  edit('  resolveTrooperHits(eliteHits,hits);\n  if(state.tacticalStats){',
    '  resolveTrooperHits(eliteHits,hits);\n  if(!closing&&state.tacticalStats){');
  edit("  if(state.phase==='action'&&(state.time+1e-8>=(state.actionDeadline??CFG.actionSafety)||!eliteActionsPending())){",
    `  const timed=fixedActionClock();
  if(timed&&state.time+1e-8>=CFG.action){state.time=CFG.action;state.left=0}
  if(state.phase==='action'&&(timed?state.time>=CFG.action&&!committedActionsPending():
    state.time+1e-8>=(state.actionDeadline??CFG.actionSafety)||!eliteActionsPending())){
    if(timed)settlePredictions();`);
  edit("return !!state && !state.pause && !state.settlingCommand && (state.phase==='command'||state.phase==='action');",
    "return !!state && !state.pause && !state.settlingCommand && (state.phase==='command'||state.phase==='action'&&!(state.left<=1e-8));");
  edit("return !!(CoriumEnergy.enabled()&&state.phase==='action'&&state.winner===null&&!state.pause&&",
    "return !!(CoriumEnergy.enabled()&&state.phase==='action'&&state.left>1e-8&&state.winner===null&&!state.pause&&");
  edit("return state.phase==='command'?!state.ready[side]:state.phase==='action'&&\n      ['buy','cap','tier','target','recall'].includes(action);",
    "return state.phase==='command'?!state.ready[side]:state.phase==='action'&&!(state.left<=1e-8)&&\n      ['buy','cap','tier','target','recall'].includes(action);");
  return closeManualSkills(s);
}

export function closeManualSkills(s){
  return s.replace(/(  function (?:playerSkill|request)\(side,u,target,id\)\{\n)(?!    if\(state\?\.phase==='action'&&state.left<=1e-8\))/g,
    "$1    if(state?.phase==='action'&&state.left<=1e-8)return false;\n");
}

function fixedActionClock(){
  return CoriumEnergy.enabled()||!['tutorial','training-mock'].includes(state.matchMode);
}

// Thirty seconds of decisions. A 00:00 frame can only finish work already
// committed to the board. A guard, an unspent shot or a persistent ward
// never buys more action time. A step already owns its destination.
function committedActionsPending(){
  const stepping=u=>u.stepAt!=null&&state.elapsed+1e-8<u.stepAt+u.stepDuration;
  return state.voyages?.some(leg=>leg&&state.elapsed+1e-8<leg.at+carrierTransitSeconds)||
    state.castQueue.some(r=>r.unit?.live&&r.round===state.round)||
    !!state.wings?.length||state.carrierReply?.some(Boolean)||
    state.zones?.some(z=>['flash','fuse','bomb','bell','orbital'].includes(z.effect)&&Number.isFinite(z.until)&&z.expiresRound==null)||
    state.captains.some(u=>u.live&&stepping(u))||state.troops.some(t=>t.hp>0&&stepping(t));
}

function finishCommittedActions(dt,hits){
  // Freeze periodic healing, traps and long-lived terrain. Only an
  // already-armed detonation can produce another delayed skill hit.
  const keep=[],armed=[];
  for(const z of state.zones){
    if(['flash','fuse','bomb','bell','orbital'].includes(z.effect))armed.push(z);
    else {
      if(Number.isFinite(z.until))z.until+=dt;
      if(Number.isFinite(z.next))z.next+=dt;
      keep.push(z);
    }
  }
  state.zones=armed;
  SeasonActives.tickZones(hits);
  state.zones=keep.concat(state.zones);
  const groups=new Map();
  for(const r of state.castQueue){
    if(!r.unit?.live||r.round!==state.round||r.at>state.elapsed+1e-8)continue;
    const speed=FieldAbilities.stat(r.unit,'spd');
    if(!groups.has(speed))groups.set(speed,[]);
    groups.get(speed).push(r.unit);
  }
  for(const speed of [...groups.keys()].sort((a,b)=>b-a)){
    const batch=[];
    FieldAbilities.flush(batch,groups.get(speed));
    settleHits(batch);
    if(state.winner!==null)return;
  }
}
