// Both lethal damage paths (including planetary pulses) meet at leaveBody.
// The concluded deployment stays in the combat report, separate from its token.
function evacuateElite(u){
  const side=u.side,pile=side?state.enemyLibrary:state.library,hand=side?state.enemyHand:state.hand;
  u.disabledAt=u.boardAt=u.recalledAt=u.removedAt=state.elapsed;
  u.live=false;u.moving=false;u.route=[];u.commands=[];u.windup=u.ultimatePlan=u.guardFocus=null;
  state.castQueue=state.castQueue.filter(c=>c.unit!==u&&c.target!==u);
  state.formationDirty=true;state.boarders.push(u);state.hatchAt[side]=state.elapsed;
  audio('return/'+u.faction,u);queueMotionCue(.53,'boarding',u,side);
  // An isolated random stream keeps a replay repeatable without changing
  // weather, AI rolls or the opponent's draws. Never mint a scenario-only card.
  if(!state.squadIds[side].includes(u.id)||hand.includes(u.id)||pile.includes(u.id))return;
  const seeds=state.evacuationSeeds??=[state.environment.seed^0x9e3779b9,state.environment.seed^0x4f1bbcdc];
  pile.push(u.id);
  shuffle(pile,()=>{
    seeds[side]=(Math.imul(seeds[side],1664525)+1013904223)>>>0;
    return seeds[side]/4294967296;
  });
}

export async function install779(patch,one){
  for(const path of ['territos/battle-v15.js','campaign-study.js'])await patch(path,s=>{
    s=one(s,'function leaveBody(unit,source) {',evacuateElite+'\nfunction leaveBody(unit,source) {');
    s=one(s,'  unit.fell=true;','  unit.fell=true;\n  if(unit.id)return evacuateElite(unit);');
    return one(s,'cp.id===id&&!cp.live&&cp.curhp<=0','cp.id===id&&!cp.live&&cp.curhp<=0&&cp.disabledAt==null');
  });
  await patch('territos/v17/tactics.js',s=>{
    s=one(s,"killed?' 전사':' 철수'","killed?' 전투 불능 · 캐리어 귀환':' 철수'");
    return s.replace("dead?' · 전사'","dead?' · 전투 불능'").replace("u.live?'선택':'전사'","u.live?'선택':'귀환 중'");
  });
  await patch('territos/v17/shell.js',s=>one(s,"fallen:'전사'","fallen:'전투 불능 · 귀환'").replace('title="엘리트 처치">처치','title="엘리트 전투 불능">제압'));
  await patch('territos/v17/expedition.js',s=>one(s,"['즉시 철수',",
    "['전투 불능','체력이 0이 된 엘리트는 캐리어로 자동 귀환합니다. 토큰은 덱에 다시 섞이고, 이후 무작위로 뽑히면 원래 비용으로 체력을 모두 회복해 출격합니다.'],\n        ['즉시 철수',")
    .replaceAll('전사해도','전투 불능이 돼도').replace('전사하면 다른 엘리트','귀환해도 다른 엘리트').replace('표적이 떠나거나 전사하면','표적이 사라지면'));
}
