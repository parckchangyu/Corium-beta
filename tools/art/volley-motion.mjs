// Reuse the receipt that already drives the portrait. In particular a
// pursuit opportunity without damage is not a successful retarget.
export async function installVolleyMotion(patch,one){
  const anchor='const presentation=BattleRead.receipt(hit,actual);';
  await patch('territos/battle-v15.js',s=>one(s,anchor,anchor+
    "\n      if(state.phase==='action'&&!globalThis.CORIUM_SKILL_PREVIEW)"+
    "globalThis.CoriumThree?.recordVolley?.(hit,actual,presentation,BattleRead.get(hit.source),state.elapsed);"));
}
