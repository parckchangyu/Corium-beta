// Shared by battle-v15.js and the authoritative campaign/friend simulation.
// The UI observes the new serial from the game state. It never orders a buy.
import assert from 'node:assert/strict';

export function recoverMiners(source){
  function once(anchor,replacement){
    const name=anchor.slice(0,70);
    if(source.includes(replacement)){
      assert.equal(source.split(replacement).length,2,'Repeated recovery patch '+name);
      assert(!source.replace(replacement,'').includes(anchor),'Partial recovery patch '+name);
      return;
    }
    assert.equal(source.split(anchor).length,2,'Missing or repeated recovery anchor '+name);
    source=source.replace(anchor,()=>replacement);
  }

  if(source.includes('globalThis.IntroTraining=function(h)')){
    once('전멸한 분대는 새로 생산해야 해요. 전사한 엘리트는 다음 경기부터 출격할 수 있어요.',
         '전멸한 전투 분대는 새로 생산하세요. 채굴 분대가 전멸하면 한 분대를 무료로 받아요.');
    return source;
  }
  if(source.includes('채굴 1분대로 시작합니다.')){
    once('전멸한 분대는 자동 충원되지 않습니다.',
         '채굴 분대가 전멸하면 캐리어에서 같은 등급 1분대가 무료로 출격합니다. 전투 분대는 직접 생산하세요.');
    return source;
  }

  once(`  function replenish(lost){
    if(!lost.size)return;
    const rolesLost=state.troops.filter(t=>t.hp<=0);
    state.troops=state.troops.filter(t=>t.hp>0);
    for(const side of lost)for(const role of new Set(rolesLost.filter(t=>t.side===side).map(t=>t.role)))
      if(roles.includes(role))allocate(side,role);
    countMineWorkers();
  }`,`  function recoverMiner(side){
    // Scripted lessons have fixed rosters and score the loss of a convoy.
    if(state.matchMode==='tutorial'||state.winner!=null||!(state.carrierHP[side]>0)||
       state.troops.some(t=>t.side===side&&t.role==='mining'&&t.hp>0))return false;
    // spawn uses the current tier, a fresh serial and the regular launch
    // route. Only a requested purchase goes through the spending ledger.
    return spawn(side,'mining');
  }
  function replenish(lost){
    if(lost&&!lost.size)return;
    const rolesLost=state.troops.filter(t=>t.hp<=0);
    if(!rolesLost.length)return;
    state.troops=state.troops.filter(t=>t.hp>0);
    // Resolve the entire hit/pulse batch before launching any replacements.
    for(const side of new Set(rolesLost.map(t=>t.side))){
      for(const role of new Set(rolesLost.filter(t=>t.side===side).map(t=>t.role))){
        if(role==='mining'&&recoverMiner(side))continue;
        if(roles.includes(role))allocate(side,role);
      }
    }
    countMineWorkers();
  }`);
  once(`  state.troops=state.troops.filter(t=>t.hp>0);
  if(state.carrierHP.some(hp=>hp<=0)||state.corium.some(v=>v>=CFG.goal))`,
    `  // Direct damage outside the normal hit queue also settles once per tick.
  if(state.corps){
    if(state.troops.some(t=>t.hp<=0))TrooperCorps.replenish();
  }else state.troops=state.troops.filter(t=>t.hp>0);
  if(state.carrierHP.some(hp=>hp<=0)||state.corium.some(v=>v>=CFG.goal))`);
  once(`    // Pay from the same account and observe the same cap as the player.
    // Losing the last crew never triggers a free replacement.
    if(!miners.count)apply(side,'mining','buy');`,
    `    // A resumed AI game may predate the free last-crew replacement.
    if(!miners.count)recoverMiner(side);`);
  return source;
}
