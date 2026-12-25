// Device-only S1 records. Never consulted for access, balance, pay or matchmaking.
globalThis.CoriumLog250=(()=>{
  const day=86400000,teams=['union','black_comet','astra','monarch'];
  const weekly=[
    ['무교대 작전','토큰 교체 없이 승리',s=>s.handExchanges[0]===0],
    ['철갑 방어선','선체 50% 이상으로 승리',s=>s.carrierHP[0]>=s.carrierMaxHP/2],
    ['중앙 돌파','중앙 입고 240 이상으로 승리',s=>s.richDeposits[0]>=240],
    ['소수 정예','엘리트 3종 이하 출격 후 승리',(_,units)=>units.length>0&&units.length<=3]
  ];
  function schedule(time=Date.now()){
    const date=Math.floor(time/day),week=Math.floor((date-4)/7);
    const keys={home:week%4,terrain:(week*257+19)>>>0,hands:[week*61+7,week*97+11]};
    const [title,rule,clear]=weekly[week%4];
    return {date,week,keys,title,rule,clear,today:1+5*(date%4),special:1+5*((week+Math.floor(week/4))%4)};
  }
  function owner(){
    if(typeof activeProfile!=='string'||!activeProfile.startsWith(':beta:')||activeProfile.length<7||
      !profileData?.rewardBook||profileData.master||inAcademy())return null;
    return JSON.stringify([activeProfile,profileData.rewardBook.epoch,'s1']);
  }
  function eligible(a){
    return !!(a&&owner()&&!a.test&&!a.fragmentsOnly&&a.seasonId==='s1'&&
      a.profile===activeProfile&&a.epoch===profileData.rewardBook.epoch&&
      ['campaign','arena'].includes(a.mode)&&['win','loss','draw'].includes(a.result)&&
      teams.includes(a.faction)&&Number.isInteger(a.stageId)&&a.stageId>=1&&a.stageId<=20&&
      typeof a.id==='string'&&/^[a-zA-Z0-9-]{1,100}$/.test(a.id));
  }
  // Retries and settlement must agree on the current weekly field. Stage
  // alone is insufficient: the ordinary campaign can use the same stage.
  function weeklyKeys(s,plan=schedule()){
    const seed=s?.encounter?.keys,k=plan.keys;
    if(s?.matchMode==='campaign'&&!s.rival&&s.stageId===plan.special&&
       seed?.home===k.home&&seed.terrain===k.terrain&&Array.isArray(seed.hands)&&
       seed.hands.length===k.hands.length&&k.hands.every((v,i)=>v===seed.hands[i]))return k;
  }
  function snapshot(s,a){
    try{
      if(!eligible(a)||s.matchMode!=='campaign'||s.viewSide||s.teams[0]!==a.faction||
        s.stageId!==a.stageId||!!s.rival!==(a.mode==='arena')||s.attempt?.id!==a.id||
        a.result!==['win','loss','draw'][s.winner])return;
      const at=s.recordEndedAt??Date.now(),plan=schedule(at);
      const u=battleSummary(s,0).sides[0].roster.filter(r=>r.count)
        .map(r=>[r.id,r.count,Math.round(r.dealt),r.kills]);
      const mission=!s.rival&&s.missionStats&&CampaignMissions.progress(s);
      const victory=!!mission&&s.winner===0;
      return {at,u,stage:a.stageId,team:a.faction,mode:a.mode,out:a.result,round:s.round,
        value:mission?.value??0,met:!!mission?.done,hull:s.endReason==='carrier-destroyed',
        daily:victory&&a.stageId===plan.today,
        weekly:victory&&!!weeklyKeys(s,plan)&&plan.clear(s,u)};
    }catch{return}
  }
  // Each account + reset epoch gets a different partition. The receipt ID is
  // the primary key within it, even if two tabs recover the same pending game.
  function transaction(scope,entry){
    return new Promise((resolve,reject)=>{
      const req=indexedDB.open('corium-expedition-observations',1);
      req.onupgradeneeded=()=>{
        const store=req.result.createObjectStore('games',{keyPath:['scope','id']});
        store.createIndex('scope','scope');
      };
      req.onblocked=req.onerror=()=>reject();
      req.onsuccess=()=>{
        const db=req.result;
        try{
          const tx=db.transaction('games',entry?'readwrite':'readonly'),store=tx.objectStore('games');
          const query=entry?store.add(entry):store.index('scope').getAll(scope);
          if(entry)query.onerror=e=>{if(query.error.name==='ConstraintError')e.preventDefault()};
          tx.oncomplete=()=>resolve(entry?true:query.result);
          tx.onabort=()=>reject();
        }catch{reject()}finally{db.close()}
      };
    });
  }
  function paid(r){
    if(!r||!Object.hasOwn(profileData.rewardBook.attempts,r.id))return false;
    const bill=CampaignRewards.readReceipt(profileData.rewardBook.attempts[r.id]);
    return !!(bill&&!bill.fragmentsOnly&&bill.mode===r.mode&&bill.faction===r.team&&bill.stageId===r.stage&&
      ['win','loss','draw'].includes(r.out)&&Number.isSafeInteger(r.at)&&r.at>=946684800000&&r.at<=8640000000000000&&Number.isSafeInteger(r.round)&&
      Number.isSafeInteger(r.value)&&Array.isArray(r.u)&&r.u.length<=5&&r.u.every(item=>
        Array.isArray(item)&&typeof item[0]==='string'&&/^[UBAM][0-9]{2}$/.test(item[0])&&unitById(item[0])?.faction===r.team&&
        item.length===4&&item.slice(1).every(Number.isSafeInteger)));
  }
  const pending=new Map(),failed=new Set();
  function record(a,receipt,row){
    try{
      if(!row||!eligible(a)||!receipt||receipt.fragmentsOnly||receipt.faction!==a.faction||
        receipt.stageId!==a.stageId||receipt.mode!==a.mode||row.stage!==a.stageId||row.team!==a.faction||
        row.out!==a.result||row.mode!==a.mode)return;
      const scope=owner(),game={...row,scope,id:a.id};
      if(!paid(game))return;
      const task=transaction(scope,game).catch(()=>failed.add(scope));
      pending.set(scope,task);
      task.finally(()=>{if(pending.get(scope)===task)pending.delete(scope)});
    }catch{/* An optional record cannot reject settlement. */}
  }
  async function read(scope){
    if(!scope||scope!==owner())return [];
    await pending.get(scope);
    const rows=await transaction(scope);
    return scope===owner()?rows.filter(paid).sort((a,b)=>a.at-b.at):[];
  }
  function summarize(rows){
    const byTeam=Object.fromEntries(teams.map(t=>[t,{games:0,wins:0}]));
    const units=new Map(),months=new Map(),days=new Set(),weeks=new Set();
    let streak=0,best=0,wins=0,draws=0,hulls=0;
    for(const g of rows){
      const win=g.out==='win',t=byTeam[g.team],month=new Date(g.at).toISOString().slice(0,7);
      streak=win?streak+1:0;best=Math.max(best,streak);wins+=+win;draws+=+(g.out==='draw');
      hulls+=+(win&&g.hull);t.games++;t.wins+=+win;
      if(g.daily)days.add(schedule(g.at).date);
      if(g.weekly)weeks.add(schedule(g.at).week);
      if(!months.has(month))months.set(month,[0,0,0]);
      months.get(month)[win?0:g.out==='draw'?1:2]++;
      for(const [id,count,damage,kills] of g.u){
        const r=units.get(id)||{id,games:0,wins:0,count:0,damage:0,kills:0};
        r.games++;r.wins+=+win;r.count+=count;r.damage+=damage;r.kills+=kills;units.set(id,r);
      }
    }
    const colors=Object.values(byTeam).filter(f=>f.wins>0).length;
    const honors=[['첫 출항','승리',wins,1],['파죽지세','최고 연승',best,3],['침몰 사냥꾼','적 캐리어 격침 승리',hulls,5],
      ['네 깃발','승리한 세력',colors,4],['현장 지휘관','서로 다른 엘리트 출격',units.size,10],
      ['길잡이','일일 작전 완료',days.size,3],['특무대장','주간 전장 완료',weeks.size,1],['원정의 별','승리',wins,30]];
    return {byTeam,units,months,days,weeks,streak,best,wins,draws,honors};
  }
  return {owner,record,read,snapshot,schedule,weeklyKeys,summarize,failed};
})();
