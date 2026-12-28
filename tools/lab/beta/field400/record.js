// The reward transaction, including retry, is the sole writer. No power bonuses.
const Service400=(()=>{
  const fields=['matches','sorties','wins','kills','dealt','blocked','healed','mvp','best','survived'];
  const safe=n=>Number.isFinite(n)?Math.max(0,Math.min(1e9,Math.round(n))):0;
  function clean(rows){
    const book={};
    if(!rows||typeof rows!=='object')return book;
    for(const [id,item] of Object.entries(rows)){
      if(!/^[UBAM](0[1-9]|1\d|20)$/.test(id)||!item||!safe(item.matches))continue;
      const row=book[id]={};
      for(const key of fields)row[key]=safe(item[key]);
      for(const key of ['wins','mvp','survived'])row[key]=Math.min(row[key],row.matches);
      row.recent=Array.isArray(item.recent)?item.recent.slice(0,5).filter(n=>Number.isInteger(n)&&n>=1&&n<=60):[];
    }
    return book;
  }
  function snapshot(s){
    if(!s.squadIds?.[0]||!s.captains||typeof battleSummary!=='function'||typeof BattleMerit==='undefined')return [];
    const team=battleSummary(s,0).sides[0],best=BattleMerit.select(s,team);
    return team.roster.filter(r=>r.count).map(r=>({
      id:r.id,sorties:r.count,kills:r.kills,dealt:r.dealt,blocked:r.blocked,
      healed:globalThis.CoriumFieldUX?.healed?.(s,0,r.id)||0,
      mvp:Number(r.id===best?.id),survived:Number(!r.deaths)
    }));
  }
  function settle(b,a){
    if(!Array.isArray(a.service400)||!a.service400.length)return;
    const rows=b.service400??={},seen=new Set();
    for(const r of a.service400.slice(0,5)){
      if(!r||!/^([UBAM])(0[1-9]|1\d|20)$/.test(r.id)||seen.has(r.id)||!safe(r.sorties)||unitById(r.id)?.faction!==a.faction)continue;
      seen.add(r.id);
      const row=rows[r.id]??={};
      const gains={...r,matches:1,wins:Number(a.result==='win'),mvp:Number(r.mvp===1),survived:Number(r.survived===1)};
      for(const k of fields)if(k!=='best')row[k]=safe((row[k]||0)+safe(gains[k]));
      row.best=Math.max(row.best||0,safe(r.dealt));
      row.recent=[a.stageId+20*['win','draw','loss'].indexOf(a.result),...(row.recent||[])].slice(0,5);
    }
  }
  return {clean,snapshot,settle};
})();
