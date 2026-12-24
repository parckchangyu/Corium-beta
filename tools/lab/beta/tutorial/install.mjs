import {readFile} from 'node:fs/promises';

// Apply to the browser after the study worker has been built. The simulation
// and ordinary battles never run on the instructor's clock.
export async function installTutorial(patch,one){
  const load=name=>readFile(new URL(name,import.meta.url),'utf8');
  const scripts=['intro','lessons','tactics','advanced','mock','challenge','districts','training'];
  const styles=['training','advanced','mock'];
  const code=await Promise.all(scripts.map(name=>load(name+'.js')));
  const css=await Promise.all(styles.map(name=>load(name+'.css')));
  await patch('beta-portal.js',s=>[s,...code].join('\n;'));
  await patch('beta-portal.css',s=>[s,...css].join('\n'));
  await patch('territos/v17/shell.js',s=>one(s,'function showOutcomePopup(){',`function showOutcomePopup(){
  if(state?.matchMode==='training-mock')return globalThis.TrainingMock.report();
  if(state?.matchMode==='tutorial')return;`));
  await patch('territos/factions/actives.js',s=>one(s,'function react(u,enemies){',
    "function react(u,enemies,roundStage=stage){const stage=state.matchMode==='training-mock'?state.stageId:roundStage;"));
  const release='release(side,u,target,s,hits);settleHits(hits);';
  await patch('territos/factions/abilities.js',s=>one(s,release,release+
    "if(state.matchMode==='training-mock'&&!side)u.trainingCasts=(u.trainingCasts||0)+1;"));
  await patch('territos/battle-v15.js',s=>{
    // Default parameters read the outer profile bindings before the function
    // body runs. A drill supplies a roster without mutating that profile.
    s=one(s,'function start(scenario = {},campaignStage=stage){',
      'function start(scenario = {},campaignStage=stage,squad={deck,prefFaction}){\n  const {deck,prefFaction}=squad;');
    s=one(s,"return side===1&&state.matchMode==='campaign'&&state.campaignDifficulty;",
      "return side===1&&['campaign','training-mock'].includes(state.matchMode)&&state.campaignDifficulty;");
    const order='if(cp.order)recordCommand(cp,cp.order.kind);';
    s=one(s,order,order+"if(state.matchMode==='training-mock'&&!cp.side&&cp.commands.length>1)cp.trainingChains=(cp.trainingChains||0)+1;");
    s=one(s,'function deploymentCell(side,t){',
      "function deploymentCell(side,t){\n  if(state.matchMode==='tutorial'&&!side&&!Training.berth(t))return false;");
    s=one(s,'frameRemainder+=dt>.25?0:dt;',
      "if(state.matchMode==='tutorial'){frameRemainder=Training.playing()?frameRemainder+Training.frameSeconds(dt):0}\n    else frameRemainder+=dt>.25?0:dt;");
    return one(s,'frameRemainder-BATTLE_STEP);tick(BATTLE_STEP);',
      "frameRemainder-BATTLE_STEP);\n      if(state.matchMode==='tutorial')Training.step(BATTLE_STEP);else tick(BATTLE_STEP);");
  });
  // Keep the text on a long press, a locked button and the skill book in sync.
  const timing="s.effect==='evade'?'액션 중 즉시 시전만 가능 · 예약 불가':'커맨드 예약 시전 · 액션 중 즉시 시전'";
  await patch('territos/v17/skill-book.js',s=>{
    s=one(s,"'액션 중 직접 사용하면 즉시 발동'",timing);
    return one(s,'facts.textContent=SkillCatalog.facts(s)',"facts.textContent=("+timing+")+' · '+SkillCatalog.facts(s)");
  });
  await patch('territos/v17/tactics.js',s=>{
    s=one(s,"s.castTime?'시전 '+s.castTime+'초':''","s.castTime?'예약 시전 '+s.castTime+'초':'',"+timing);
    // A guided pause freezes the readout queue as well as the battle. Show
    // the actual evasion / pursuit receipt ahead of the caster's skill cue.
    const purge='while(q.length&&!visible(q[0],1.8))q.shift();';
    s=one(s,purge,purge+`
      if(state.matchMode==='tutorial'&&q.length){
        const i=q.findIndex(e=>e.kind==='evade'||e.kind==='relock');
        if(i!==-1){feed.current=q.splice(i,1)[0];feed.since=state.elapsed}
      }`);
    s=one(s,"const clock=live?", "const clock=state.matchMode==='tutorial'&&!action?'제한 없음':live?");
    s=one(s,'const phaseText=`R', "const phaseText=state.matchMode==='tutorial'?(action?'액션':'커맨드'):`R");
    return one(s,"if(!action&&state.phase==='command'&&state.round===2&&defenseHintMatch",
      "if(!action&&state.matchMode!=='tutorial'&&state.phase==='command'&&state.round===2&&defenseHintMatch");
  });
}
