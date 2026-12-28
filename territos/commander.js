// S1 records with a bounded, receipt-backed sync window. Never consulted for access, balance, pay or matchmaking.
globalThis.CoriumLog250=(()=>{
  const day=86400000,teams=['union','black_comet','astra','monarch'];
  const weekly=[
    ['무교대 작전','토큰 교체 없이 승리',s=>s.handExchanges[0]===0],
    ['철갑 방어선','선체 50% 이상으로 승리',s=>s.carrierHP[0]>=s.carrierMaxHP/2],
    ['중앙 돌파','중앙 입고 240 이상으로 승리',s=>s.richDeposits[0]>=240],
    ['소수 정예','엘리트 3종 이하 출격 후 승리',(_,units)=>units.length>0&&units.length<=3],
    ['무교대 수송','교체 없이 중앙 입고 240 후 승리',s=>!s.handExchanges[0]&&s.richDeposits[0]>=240],
    ['요새 수송대','선체 70% 이상 · 중앙 입고 120 후 승리',s=>s.carrierHP[0]>=s.carrierMaxHP*.7&&s.richDeposits[0]>=120],
    ['선봉대','엘리트 1~2종 · 선체 50% 이상으로 승리',(s,u)=>u.length>0&&u.length<=2&&s.carrierHP[0]>=s.carrierMaxHP/2],
    ['철벽 지휘','교체 없이 선체 75% 이상으로 승리',s=>!s.handExchanges[0]&&s.carrierHP[0]>=s.carrierMaxHP*.75]
  ];
  function schedule(time=Date.now()){
    const date=Math.floor(time/day),week=Math.floor((date-4)/7);
    const keys={home:week%4,terrain:(week*257+19)>>>0,hands:[week*61+7,week*97+11]};
    const [title,rule,clear]=weekly[week%weekly.length];
    // Rotate through all five missions per region. When the mission is
    // locked, offer the first sortie without granting access to later ones.
    const first=1+5*(date%4),candidate=first+Math.floor(date/4)%5;
    const today=typeof accessStage==='function'&&accessStage(candidate)?candidate:first;
    const [dailyRule,dailyClear]=[
      ['작전 승리',()=>true],['중앙 입고 120 후 승리',s=>s.richDeposits[0]>=120],
      ['선체 40% 이상으로 승리',s=>s.carrierHP[0]>=s.carrierMaxHP*.4],
      ['교체 1회 이하로 승리',s=>s.handExchanges[0]<=1],
      ['엘리트 출격 후 승리',(_,u)=>u.length>0]
    ][(date+Math.floor(date/5))%5];
    return {date,week,keys,title,rule,clear,today,dailyRule,dailyClear,special:1+5*((week+Math.floor(week/4))%4)};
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
        daily:victory&&a.stageId===plan.today&&plan.dailyClear(s,u),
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
  function paid(r,book=profileData.rewardBook){
    if(!r||typeof r.id!=='string'||!/^[a-zA-Z0-9-]{1,100}$/.test(r.id)||!Object.hasOwn(book.attempts,r.id))return false;
    const bill=CampaignRewards.readReceipt(book.attempts[r.id]);
    return !!(bill&&!bill.fragmentsOnly&&bill.mode===r.mode&&bill.faction===r.team&&bill.stageId===r.stage&&
      ['win','loss','draw'].includes(r.out)&&Number.isSafeInteger(r.at)&&r.at>=946684800000&&r.at<=8640000000000000&&Number.isSafeInteger(r.round)&&
      Number.isSafeInteger(r.value)&&Array.isArray(r.u)&&r.u.length<=5&&r.u.every(item=>
        Array.isArray(item)&&typeof item[0]==='string'&&/^[UBAM][0-9]{2}$/.test(item[0])&&unitById(item[0])?.faction===r.team&&
        item.length===4&&item.slice(1).every(n=>Number.isSafeInteger(n)&&n>=0)));
  }
  // Keep optional history separate from reward inputs and replay checks.
  // Copy only the fields shown in the desk. The envelope is bound to the same account key as the save.
  function verified(book,raw){
    if(!raw||raw.epoch!==book.epoch||!Array.isArray(raw.games))return [];
    const rows=new Map();
    for(const g of raw.games.slice(-100)){
      if(!paid(g,book)||g.round<1||g.round>50||g.value<0||g.stage<1||g.stage>20||!teams.includes(g.team))continue;
      const {id,at,stage,team,mode,out,round,value}=g;
      rows.set(id,{id,at,stage,team,mode,out,round,value,u:g.u.map(u=>u.slice()),
        met:g.met===true,hull:g.hull===true,daily:g.daily===true,weekly:g.weekly===true});
    }
    return [...rows.values()];
  }
  function archive(book,a,row){
    try{
      if(!row||!eligible(a)||book.epoch!==a.epoch||row.out!==a.result)return;
      const prior=book.history300?.profile===a.profile?verified(book,book.history300):[];
      if(prior.some(r=>r.id===a.id))return;
      const [g]=verified(book,{epoch:a.epoch,games:[{...row,id:a.id}]});
      if(g)book.history300={profile:a.profile,epoch:a.epoch,games:[...prior,g].sort((a,b)=>a.at-b.at).slice(-100)};
    }catch{/* Recording must never interfere with a reward. */}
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
    let rows=[];
    try{rows=await transaction(scope)}catch{failed.add(scope)}
    if(scope!==owner())return [];
    const book=profileData.rewardBook;
    const remote=book.history300?.profile===activeProfile?verified(book,book.history300):[];
    const games=new Map(remote.map(r=>[r.id,{...r,scope}]));
    for(const r of rows)if(paid(r))games.set(r.id,r);
    return [...games.values()].sort((a,b)=>a.at-b.at);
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
  return {owner,archive,verified,record,read,snapshot,schedule,weeklyKeys,summarize,failed};
})();

// Device-only diagnostics. No identifiers, recording, network traffic or storage.
globalThis.CoriumDisplayReport=(()=>{
  function actionPacing(){
  const size=120,head=new Float32Array(size),tail=new Float32Array(size);
  let n=0,last,round;
  function reset(){n=0;last=round=undefined}
  function interrupt(){last=undefined}
  function push(match,now){
    if(match.phase!=='action'||match.pause||match.matchMode==='tutorial'||match.settlingCommand){
      interrupt();return;
    }
    const dt=now-last;
    if(round===match.round&&dt>0&&dt<1000){
      if(n<size)head[n]=dt;
      tail[n++%size]=dt;
    }
    round=match.round;last=now;
  }
  function read(){
    if(n<size)return null;
    const p95=values=>Math.round(values.slice().sort()[Math.ceil(size*.95)-1]*10)/10;
    const rate=Math.round(1000*size/tail.reduce((sum,v)=>sum+v,0));
    return {window:size,count:n,first:n>=size*2?p95(head):null,recent:p95(tail),fps:rate,
      slow:tail.reduce((sum,v)=>sum+(v>50),0)};
  }
  return {read,push,reset,interrupt};
}
  const action=actionPacing();
  const ring=new Float32Array(600), names=['shadow','terrain','landscape','depth','actors','effects'];
  let active=null,start,trial,first,command,input,bytes,last,previous,order;
  let count=0,slow=0,submit=0,samples=0,steps=new Float64Array(6);
  function reset(){
    last=previous=order=undefined;
    count=slow=samples=submit=0;
    steps.fill(0);action.reset();
  }
  function enter(){
    start=performance.now();trial=true;active=null;input=command=first=undefined;
    bytes=performance.getEntriesByType('resource').reduce((n,r)=>n+(r.transferSize||0),0);
    reset();
  }
  function frame(match,timing){
    if(active!==match){
      if(!trial)start=first=command=input=bytes=undefined;
      active=match;trial=false;reset();
    }
    const now=performance.now();
    if(start!=null&&first==null)first=now-start;
    if(document.hidden||match.pause||match.phase==='ended'){last=undefined;action.interrupt();return}
    action.push(match,now);
    if(order!=null&&input==null){input=now-order;order=undefined}
    if(previous!==match.phase)last=undefined;
    if(last!=null&&now>last){
      const span=now-last;
      ring[count++%ring.length]=span;
      if(span>50)slow++;
    }
    previous=match.phase;last=now;
    if(timing&&timing.length===7){
      for(let i=0;i<6;i++)steps[i]+=timing[i+1]-timing[i];
      submit+=timing[6]-timing[0];samples++;
    }
  }
  function accepted(match,side){
    if(side!==0||active!==match||order!=null||command!=null||match.phase!=='command')return;
    order=performance.now();command=order-(start??order);
  }
  const ms=x=>x==null?null:Math.round(x*10)/10;
  function read(){
    const data=ring.slice(0,Math.min(count,ring.length)).sort();
    return {action:action.read(),preloadBytes:bytes??null,firstFrame:ms(first),firstOrder:start!=null?ms(command):null,
      orderToDraw:ms(input),intervals:count,window:data.length,over50:slow,
      median:ms(data[Math.ceil(data.length*.5)-1]),p95:ms(data[Math.ceil(data.length*.95)-1]),
      submitCPU:samples?ms(submit/samples):null,
      passesCPU:Object.fromEntries(names.map((k,i)=>[k,samples?ms(steps[i]/samples):null]))};
  }
  function label(){
    if(count<25)return '';
    const r=read();
    return '<p class="sceneStats">최근 전장 '+r.window+'프레임 · 중앙값 '+r.median+'ms · 상위 5% 경계 '+r.p95+'ms'+
      (r.orderToDraw!=null?' · 첫 명령 후 화면 갱신 '+r.orderToDraw+'ms':'')+'</p>';
  }
  globalThis.document?.addEventListener?.('visibilitychange',()=>{last=order=undefined;action.interrupt()});
  globalThis.document?.addEventListener?.('click',e=>{if(e.target?.closest?.('#guestConvoy'))enter()},true);
  globalThis.addEventListener?.('resize',action.interrupt);
  function details(){
    const r=read(),settings=globalThis.CORIUM_VIEW;
    const version=document.title.match(/v[0-9]+[.][0-9]+/)?.[0]||'BETA';
    const parts=['CORIUM '+version+' · '+innerWidth+'×'+innerHeight,
      (settings?.quality==='low'?'절전':'자동')+' · '+(settings?.fps===30?30:60)+' FPS 제한'];
    if(r.p95!=null)parts.push('화면 간격 P95 '+r.p95+'ms · '+r.window+'프레임');
    if(r.action){
      const a=r.action;
      parts.push('교전 '+a.window+'프레임 · '+a.fps+' FPS · 50ms 초과 '+a.slow+'회');
      parts.push('교전 P95 '+(a.first!=null?'초반 '+a.first+'ms → ':'')+'최근 '+a.recent+'ms');
    }
    if(r.firstFrame!=null)parts.push('첫 작전 준비 '+r.firstFrame+'ms');
    if(r.orderToDraw!=null)parts.push('첫 명령 후 화면 갱신 '+r.orderToDraw+'ms');
    return parts.join('\n');
  }
  return Object.freeze({frame,accepted,read,label,details});
})();

// Local overrides belong to this display, never to a squad, cloud revision or save.
// Keep inheriting each untouched option from the user's existing account settings.
const MobileDisplay=(()=>{
  const key='corium:beta:display:v1';
  const valid=(k,v)=>k==='fps'?[30,60].includes(v):k==='quality'?['auto','low'].includes(v):
    ['particles','reduceMotion','vibration','endurance'].includes(k)&&typeof v==='boolean';
  function read(){
    try{
      const stored=JSON.parse(localStorage.getItem(key));
      if(stored&&typeof stored==='object'&&!Array.isArray(stored))
        return Object.fromEntries(Object.entries(stored).filter(([k,v])=>valid(k,v)));
    }catch{}
    return {};
  }
  // Save the switch, never the effective overrides. Leaving endurance mode
  // restores independent choices, including inherited account defaults.
  const regular=new WeakMap();
  function endurance(p,enabled){
    if(enabled){
      if(!regular.has(p))regular.set(p,{fps:p.fps,quality:p.quality});
      Object.assign(p,{quality:'low',fps:30,endurance:true});
    }else{
      if(regular.has(p))Object.assign(p,regular.get(p));
      regular.delete(p);p.endurance=false;
    }
    return p;
  }
  function settings(account){
    const overrides=read();
    if(!('reduceMotion' in overrides)&&globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
      overrides.reduceMotion=true;
    return endurance({...account,...overrides},overrides.endurance===true);
  }
  function save(k,v){
    if(!valid(k,v))return false;
    try{localStorage.setItem(key,JSON.stringify({...read(),[k]:v}));return true}
    catch{return false}
  }
  return Object.freeze({settings,save,endurance});
})();

// Rarity is cosmetic. Neither the roster nor the battle attributes change.
const EliteGrowth=(()=>{
  const duplicate=10;
  const ranks=Object.freeze(['커먼','언커먼','레어','에픽','레전더리','울트라','인피니티']);
  const costs=Object.freeze([15,30,75,115,200,375]);
  const maxRank=ranks.length-1;
  // Stable wire values for older account saves and friend-room clients only.
  const slots=[1,2,4,8,13,20,30],cap=slots[maxRank];
  const spent=[0,0];
  for(let lv=1;lv<cap;lv++)spent.push(spent[lv]+15+5*Math.floor(lv/5));

  function clean(v={}){
    const tier=Number.isInteger(v.tier)&&v.tier>=1&&v.tier<=5?v.tier:1;
    const old=Number.isInteger(v.level)&&v.level>=1&&v.level<=cap?v.level:1;
    const rank=slots.findLastIndex(n=>n<=old),level=slots[rank];
    const fragments=Number.isSafeInteger(v.fragments)&&v.fragments>=0?v.fragments:0;
    // Pre-1.420 saves spent 1, 2, ... shards. Preserve discounted investments.
    // Return any progress between two tiers once, on normalization.
    const paid=Number.isInteger(v.invested)&&v.invested>=0&&v.invested<=spent[old]
      ?v.invested:old*(old-1)/2;
    const invested=Math.min(paid,spent[level]);
    return {tier,level,rarity:ranks[rank],fragments:fragments+(paid-invested),
      invested,promoted:v.promoted===true||rank===maxRank};
  }
  function status(data,id){
    const entry=clean(data?.growth?.[id]||{});
    const rank=ranks.indexOf(entry.rarity),cost=costs[rank]??null;
    return {...entry,rank,maxRank,next:ranks[rank+1]??null,maxLevel:cap,cost,
      ready:cost!==null&&entry.fragments>=cost};
  }
  function credit(data,id,amount){
    const entry=clean(data.growth?.[id]||{});
    if(!Number.isSafeInteger(amount)||amount<0||!Number.isSafeInteger(entry.fragments+amount))return;
    entry.fragments+=amount;
    (data.growth??={})[id]=entry;
  }
  function change(data,unit,expected,action,master=false){
    if(!master&&!data.owned?.[unit.faction]?.includes(unit.id))return false;
    const entry=clean(data.growth?.[unit.id]||{});
    if(expected!==entry.level&&expected!==entry.rarity)return false;
    let rank=ranks.indexOf(entry.rarity);
    if(action==='up'){
      const cost=costs[rank];
      if(cost==null||entry.fragments<cost)return false;
      entry.fragments-=cost;entry.invested+=cost;rank++;
      if(rank===maxRank)entry.promoted=true;
    }else if(action==='reset'&&rank>0){
      entry.fragments+=entry.invested;entry.invested=0;rank=0;
    }else return false;
    entry.rarity=ranks[rank];entry.level=slots[rank];
    (data.growth??={})[unit.id]=entry;
    return true;
  }
  const advance=(data,u,expected)=>change(data,u,expected,'up');
  const stats=(u,entry)=>({...u,promoted:entry?.promoted===true});
  function squad(data,ids){
    return Object.fromEntries(ids.map(id=>[id,stats(unitById(id),status(data,id))]));
  }
  return {status,clean,credit,duplicate,change,advance,stats,squad,ranks,costs};
})();

// CORIUM v0.15 extension: browser-local profiles, recruiting, bottom command dock.
const PROFILE_DB='beta_corium_profiles_v15', SESSION_KEY='beta_corium_session_v15';
const progressVersion=3;
const menuDefaults=()=>({musicVolume:100,sfxVolume:100,fps:60,quality:'auto',particles:true,reduceMotion:false,vibration:false});
function cleanExpedition(data={}){
  const prefs=data.menuPrefs||{},defaults=menuDefaults(),menuPrefs={...defaults};
  for(const k of ['musicVolume','sfxVolume'])if(Number.isFinite(prefs[k]))menuPrefs[k]=Math.min(100,Math.max(0,Math.round(prefs[k])));
  for(const k of ['particles','reduceMotion','vibration'])if(typeof prefs[k]==='boolean')menuPrefs[k]=prefs[k];
  if([30,60].includes(prefs.fps))menuPrefs.fps=prefs.fps;
  if(['auto','low'].includes(prefs.quality))menuPrefs.quality=prefs.quality;
  const journal={};
  for(const [id,record] of Object.entries(data.journal||{})){
    if(!/^s[1-9][0-9]{0,3}$/.test(id)||!record||typeof record!=='object')continue;
    const clean=(v,test)=>Array.isArray(v)?[...new Set(v.filter(test))].slice(0,400):[];
    journal[id]={completed:clean(record.completed,n=>Number.isInteger(n)&&n>0&&n<=999),
      unlocked:clean(record.unlocked,k=>typeof k==='string'&&/^[a-z0-9-]{1,45}$/.test(k)),
      read:clean(record.read,k=>typeof k==='string'&&/^[a-z0-9-]{1,45}$/.test(k))};
  }
  const growth={};
  for(const [id,v] of Object.entries(data.growth||{}))if(UNITS.some(u=>u.id===id)&&v&&Number.isInteger(v.level)&&v.level>=1&&v.level<=30&&Number.isInteger(v.tier)&&v.tier>=1&&v.tier<=5)growth[id]=EliteGrowth.clean(v);
  const old=(data.progressVersion||1)<3;
  const mapped=n=>legacyMissions[n-1];
  const bound=(n,max)=>Number.isInteger(n)?Math.max(1,Math.min(max,n)):1;
  const unlocked=old?mapped(bound(data.unlocked,10)):bound(data.unlocked,SEASON_COUNT);
  const stage=Math.min(unlocked,old?mapped(bound(data.stage,10)):bound(data.stage,SEASON_COUNT));
  if(old&&journal.s1){
    const log=journal.s1;
    log.completed=log.completed.map(mapped).filter(Boolean);
    const translate=key=>key.startsWith('mission-')?(mapped(Number(key.slice(8)))?'mission-'+mapped(Number(key.slice(8))):null):key;
    for(const list of ['unlocked','read'])log[list]=log[list].map(translate).filter(Boolean);
  }
  return {progressVersion,stage,unlocked,menuPrefs,journal,growth};
}
function missionLog(id='s1'){return profileData.journal[id]??={completed:[],unlocked:[],read:[]}}
function recordMission(stage,season='s1'){
  if(!Number.isInteger(stage)||stage<1||stage>999)return false;
  const log=missionLog(season);
  if(log.completed.includes(stage))return false;
  log.completed.push(stage);return true;
}
const SESSION_DEFAULT=()=>({...cleanExpedition(),faction:'union',deck:CampaignRewards.starters.union.slice(),stage:1,unlocked:1,sound:true,credits:350,owned:Object.fromEntries(FactionRegistry.active().map(f=>[f.id,(CampaignRewards.starters[f.id]||[]).slice()])),presets:{},rewardBook:{version:CampaignRewards.version,epoch:'original',first:{},attempts:{}},master:false});
let activeProfile=null,profileData=null,profileDb={},profileBaseline=null;
const copyData=value=>JSON.parse(JSON.stringify(value));
const sameData=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function profileShape(raw={}){
  return CampaignRewards.normalize({...SESSION_DEFAULT(),...raw,...cleanExpedition(raw)});
}
/* beta-access */
// Practice seats are tab-local and never replace the campaign formation in
// the durable profile. A session draft is read only after access is granted.
const practiceSquads=new WeakMap();
function squadFields({faction,activePreset,deck,presets,stage}){
  return copyData({faction,activePreset:[1,2,3].includes(activePreset)?activePreset:1,deck,presets,stage});
}
function setPracticeSquad(enabled){
  if(profileData.master===enabled)return;
  const current=squadFields({faction:prefFaction,activePreset,deck,presets:profileData.presets,stage});
  let next=current;
  if(enabled){
    const key=PROFILE_DB+'-practice-'+activeProfile;
    practiceSquads.set(profileData,{key,normal:current});
    try{
      const draft=JSON.parse(sessionStorage.getItem(key));
      if(draft?.epoch===profileData.rewardBook.epoch&&Array.isArray(draft.squad?.deck))next=squadFields(draft.squad);
    }catch{}
  }else{
    next=practiceSquads.get(profileData)?.normal??current;
    practiceSquads.delete(profileData);
  }
  // Recheck every preset against the actual roster. This also repairs old
  // full decks containing locked seats without filling intentional vacancies.
  const valid=profileShape({...profileData,...next,master:enabled});
  Object.assign(profileData,squadFields(valid),{master:enabled});
  prefFaction=profileData.faction;activePreset=profileData.activePreset;
  deck=profileData.deck.slice();stage=profileData.stage;
}
/* /beta-access */
function receiptId(){
  return globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)+'-'+Math.random().toString(36).slice(2);
}
function readProfiles() {
  const value = JSON.parse(localStorage.getItem(PROFILE_DB) || '{}');
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}
try { profileDb = readProfiles(); } catch {}
const sanitizeName = s => String(s || '').trim().replace(/[^\p{L}\p{N}_-]/gu,'').slice(0,18);
const profileToken = (name,pass,salt) => {
  let h = 2166136261;
  for (const c of (name + ':' + pass + ':' + salt).split('')) h = Math.imul(h ^ c.charCodeAt(0),16777619);
  return (h >>> 0).toString(16);
};
const hex = bytes => Array.from(bytes, byte => byte.toString(16).padStart(2,'0')).join('');
async function localVerifier(name, pass, salt) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(pass), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({
    name:'PBKDF2', hash:'SHA-256', iterations:210000, salt:encoder.encode(name+'|'+salt)
  }, key, 256);
  return hex(new Uint8Array(bits));
}

const LOCAL_COMMAND = ':field-command';
let volatileStorage = false;
// Only a committed local transaction is visible in profileDb. Account
// refreshes must also wait for the final rollback of a rejected formation.
const profileWrites=new Map();
function trackProfileWrite(name,write){
  if(!write?.then)return write;
  const pending=profileWrites.get(name)??new Set();
  profileWrites.set(name,pending);
  pending.add(write);
  const clear=()=>{
    pending.delete(write);
    if(!pending.size)profileWrites.delete(name);
  };
  write.then(clear,clear);
  return write;
}
async function waitForProfileWrites(name){
  while(profileWrites.has(name))await Promise.allSettled([...profileWrites.get(name)]);
}
// IndexedDB reads and writes the account in one transaction. Web Storage is the
// synchronous boot/export mirror and the source of records from older versions.
function profileWrite(name,edit){
  const prepare=prior=>{
    const raw=prior??readProfiles()[name]?.data;
    return raw&&edit(profileShape(raw));
  };
  function publish(entry,durable=false){
    if(!entry)return false;
    const {data,result,reload}=entry;
    let db;
    try{
      db=readProfiles();
      if(!Object.hasOwn(db,name))return false;
      db[name].data=data;localStorage.setItem(PROFILE_DB,JSON.stringify(db));
    }catch{
      if(!durable)return false;
      db=profileDb;db[name].data=data;
    }
    profileDb=db;
    if(reload&&name===activeProfile){volatileStorage=false;loadProfile(name)}
    else applySaved(data,name);
    return result;
  }
  if(!globalThis.indexedDB){
    try{return publish(prepare())}catch{return false}
  }
  return trackProfileWrite(name,new Promise(resolve=>{
    const open=indexedDB.open(PROFILE_DB+'-lock',1);
    open.onupgradeneeded=()=>open.result.createObjectStore('mutex');
    open.onerror=()=>resolve(false);
    open.onsuccess=()=>{
      const db=open.result,tx=db.transaction('mutex','readwrite'),store=tx.objectStore('mutex');
      let entry;
      const request=store.get(name);
      request.onsuccess=()=>{
        try{
          entry=prepare(request.result);
          if(entry&&!entry.replay)store.put(entry.data,name);
        }catch{tx.abort()}
      };
      tx.oncomplete=()=>{db.close();resolve(publish(entry,true))};
      tx.onabort=()=>{db.close();resolve(false)};
    };
  }));
}
function applySaved(data,name){
  if(name!==activeProfile)return;
  // Keep any settings/formation edits made while waiting for the storage lock.
  for(const key of ['credits','owned','rewardBook','journal','unlocked','growth']){
    if(sameData(profileData[key],profileBaseline[key])){
      profileData[key]=copyData(data[key]);profileBaseline[key]=copyData(data[key]);
    }
  }
  unlocked=profileData.unlocked;
}
function storeProfile(){
  if(!activeProfile||!profileData)return false;
  // A settings or stage change must not commit an unconfirmed squad.
  if(pendingSquad===profileData&&pendingSquadWrite){
    const profile=profileData;
    return pendingSquadWrite.then(()=>profileData===profile&&storeProfile());
  }
  Object.assign(profileData,{faction:prefFaction,deck:deck.slice(),stage,unlocked,sound,activePreset});
  const name=activeProfile,epoch=profileData.rewardBook.epoch,before=profileBaseline,requested=copyData(profileData);
  /* beta-access */
  const practice=practiceSquads.get(profileData),draft=practice&&squadFields(requested);
  if(practice)Object.assign(requested,practice.normal,{master:false});
  /* /beta-access */
  const keys=Object.keys(requested).filter(k=>!sameData(before[k],requested[k]));
  profileBaseline=copyData(requested);
  const write=profileWrite(name,data=>{
    if(data.rewardBook.epoch!==epoch)return {data,result:false,replay:true,reload:true};
    for(const k of keys){
      if(k==='journal'){
        for(const [season,record] of Object.entries(requested.journal)){
          const log=data.journal[season]??={completed:[],unlocked:[],read:[]};
          for(const key of ['completed','unlocked','read'])log[key]=[...new Set([...log[key],...record[key]])];
        }
      }else if(k==='presets'){
        for(const [slot,ids] of Object.entries(requested.presets))if(!sameData(before.presets?.[slot],ids))data.presets[slot]=ids;
      }else if(k==='unlocked')data.unlocked=Math.max(data.unlocked,requested.unlocked);
      else if(k!=='rewardBook')data[k]=requested[k];
    }
    return {data,result:true};
  });
  const finish=saved=>{
    /* beta-access */
    if(saved&&practice&&practiceSquads.get(profileData)===practice){
      try{sessionStorage.setItem(practice.key,JSON.stringify({epoch,squad:draft}))}catch{}
    }
    /* /beta-access */
    if(!saved&&activeProfile===name&&sameData(profileBaseline,requested))profileBaseline=before;
    return saved;
  };
  return write?.then?trackProfileWrite(name,write.then(finish,()=>finish(false))):finish(write);
}
save=storeProfile;
function replaceCurrentProfile(raw,expectedEpoch){
  const name=activeProfile;if(!name)return false;
  return profileWrite(name,prior=>{
    const restoring=expectedEpoch!==undefined;
    if(restoring&&(prior.rewardBook.epoch!==expectedEpoch||activeProfile!==name))
      return {data:prior,result:false,replay:true};
    const data=profileShape(raw),book=data.rewardBook;
    book.epoch=receiptId();
    if(restoring){
      book.expedition300=prior.rewardBook.expedition300||prior.rewardBook.epoch;
      if(book.history300?.profile===name)book.history300.epoch=book.epoch;
      else delete book.history300;
    }else{
      delete book.expedition300;delete book.history300;
    }
    return {data,result:true,reload:true};
  });
}
function academyProfile(previousTraining){
  const data=SESSION_DEFAULT();
  data.deck=[];
  for(const f of Object.keys(data.owned))data.owned[f]=[];
  const training=TrainingLedger.clean(previousTraining);
  training.claimed=false;
  Object.assign(data.rewardBook,{commission:'pending',epoch:receiptId(),training});
  return data;
}
function inAcademy(){return profileData?.rewardBook?.commission==='pending'}
function resetCurrentProfile(){return replaceCurrentProfile(profileData?.rewardBook?.commission?academyProfile(profileData.rewardBook.training):SESSION_DEFAULT())}
function loadProfile(name){
  activeProfile=name;
  profileData=profileShape(profileDb[name].data);
  profileBaseline=copyData(profileData);
  globalThis.CORIUM_VIEW=MobileDisplay.settings(profileData.menuPrefs);
  document.documentElement?.classList?.toggle?.('reduceFx',globalThis.CORIUM_VIEW.reduceMotion);
  prefFaction=profileData.faction;
  deck=profileData.deck.slice();
  stage = profileData.stage;
  unlocked = profileData.unlocked;
  sound = profileData.sound !== false;
  mute = !sound;
  activePreset = profileData.activePreset || 1;
  try { sessionStorage.setItem(SESSION_KEY,name); } catch {}
  if(!sameData(profileDb[name].data,profileData))storeProfile();
}
async function resumeOldProfile(name, password) {
  const db = readProfiles();
  const account = Object.hasOwn(db,name) && db[name];
  if (!account || !account.hash) return false;
  const hash = account.scheme === 'pbkdf2' ? await localVerifier(name,password,account.salt) : profileToken(name,password,account.salt);
  if (hash !== account.hash) return false;
  await storeProfile();
  profileDb = readProfiles();
  loadProfile(name);
  return true;
}
function openLocalCommand() {
  let restored;
  try { restored = sessionStorage.getItem(SESSION_KEY); } catch {}
  if (restored && Object.hasOwn(profileDb,restored)) return loadProfile(restored);
  if (!Object.hasOwn(profileDb,LOCAL_COMMAND)) {
    const previous = previousProgress();
    const inherit = previous && !Object.values(profileDb).some(entry=>entry?.inheritedBuild);
    profileDb[LOCAL_COMMAND] = {data:inherit ? inheritProgress(SESSION_DEFAULT(),previous) : SESSION_DEFAULT()};
    if (inherit) profileDb[LOCAL_COMMAND].inheritedBuild = previous.version;
    try { localStorage.setItem(PROFILE_DB,JSON.stringify(profileDb)); } catch { volatileStorage=true; }
  }
  loadProfile(LOCAL_COMMAND);
}
let activePreset = 1;
let pendingSquad=null,pendingSquadWrite=null;
function presetDeck(faction, slot) {
  if (faction === prefFaction && slot === activePreset) return deck;
  const stored = profileData.presets[faction + '|' + slot];
  if (Array.isArray(stored)) return stored.slice(0,DECK_SIZE);
  if (slot === 1) return starterDeck(faction);
  return null;
}
function usableRoster(faction){
  /* beta-access */ if(profileData.master)return FactionRegistry.roster(faction).map(u=>u.id); /* /beta-access */
  return profileData.owned[faction]||[];
}
function stageLimit(){
  /* beta-access */ if(profileData.master)return SECTORS.reduce((sum,s)=>sum+s.stages.length,0); /* /beta-access */
  return unlocked;
}
function starterDeck(faction) {
  const initial=CampaignRewards.starters[faction]||[];
  if(!profileData?.rewardBook?.commission||profileData.master)return initial.slice();
  const owned=usableRoster(faction);
  return [...new Set([...initial.filter(id=>owned.includes(id)),...owned])].slice(0,DECK_SIZE);
}
function selectPreset(slot, faction = prefFaction) {
  if(pendingSquad===profileData)return false;
  if (faction === prefFaction && slot === activePreset) return true;
  const profile=profileData;
  const prior={faction:prefFaction,activePreset,deck,stage,presets:copyData(profile.presets)};
  const nextDeck = presetDeck(faction, slot) ?? starterDeck(faction);
  // Older profiles may hold the current formation only in the active deck.
  profileData.presets[prefFaction + '|' + activePreset] = deck.slice();
  prefFaction = faction;
  if(!profileData.master)stage=CampaignRewards.next(profileData,faction,stage);
  activePreset = slot;
  deck = nextDeck.slice(0,DECK_SIZE);
  const result=commitSquadEdit(deck,storeProfile,()=>{
    prefFaction=prior.faction;activePreset=prior.activePreset;deck=prior.deck;stage=prior.stage;
    Object.assign(profile,prior,{deck:deck.slice()});
  });
  const finish=ok=>{
    if(profileData===profile){
      renderMenu();
      if(!ok)rejectAction('스쿼드를 변경하지 못했습니다\n이전 편성으로 돌아갑니다');
    }
    return ok;
  };
  if(result?.then){renderMenu();return result.then(finish)}
  return finish(result);
}
function changeFaction(faction) { return selectPreset(1, faction); }
function savePreset(){profileData.presets[prefFaction+'|'+activePreset]=deck.slice();return storeProfile()}
function commitSquadEdit(next,saveEdit,rollback){
  if(pendingSquad===profileData)return false;
  const profile=profileData,before=profileBaseline;
  pendingSquad=profile;pendingSquadWrite=null;
  deck=next;
  const finish=ok=>{
    if(pendingSquad===profile){pendingSquad=null;pendingSquadWrite=null}
    // A reload, account change or mode switch may have installed a new deck
    // while the storage lock was pending. Never revert that newer formation.
    if(!ok&&profileData===profile&&deck===next)rollback();
    return ok;
  };
  try{
    const saved=saveEdit();
    if(!saved?.then)return finish(saved);
    pendingSquadWrite=trackProfileWrite(activeProfile,saved.then(finish,()=>finish(false)));
    return pendingSquadWrite;
  }catch{
    if(profileData===profile)profileBaseline=before;
    return finish(false);
  }
}
function commitManualSquad(next){
  const profile=profileData,key=prefFaction+'|'+activePreset,previous=deck,stored=profile.presets[key];
  return commitSquadEdit(next,savePreset,()=>{
    deck=previous;
    profile.deck=previous.slice();
    if(stored)profile.presets[key]=stored;
    else delete profile.presets[key];
  });
}
// The saved deck stays a dense ID list with the captain first. Keep holes
// only in the editor, tied to that list so rollback restores the old seats.
const BoardingSeats=(()=>{
  const positions=new WeakMap();
  function row(ids){
    const current=positions.get(ids);
    if(current&&current.filter(Boolean).join('|')===ids.join('|'))return current.slice();
    return Array.from({length:DECK_SIZE},(_,i)=>ids[i]||null);
  }
  function edit(ids,id){
    const seats=row(ids),at=seats.indexOf(id);
    if(at<0){
      const empty=seats.indexOf(null);
      if(empty<0)return ids;
      seats[empty]=id;
    }else{
      seats[at]=null;
      if(at===0){
        // As before, the first remaining elite inherits command.
        const first=seats.findIndex(Boolean);
        if(first>0)[seats[0],seats[first]]=[seats[first],null];
      }
    }
    const next=seats.filter(Boolean);
    positions.set(next,seats);
    return next;
  }
  function promote(ids,id){
    const seats=row(ids),at=seats.indexOf(id);
    if(at<=0)return ids;
    [seats[0],seats[at]]=[seats[at],seats[0]];
    const next=seats.filter(Boolean);
    positions.set(next,seats);
    return next;
  }
  return {row,edit,promote};
})();

function selectSquadCaptain(id){
  const seat=deck.indexOf(id);
  if(seat<1||!usableRoster(prefFaction).includes(id))return false;
  const next=BoardingSeats.promote(deck,id);
  return commitManualSquad(next);
}
async function pickFighter(id){
  if(pendingSquad===profileData)return;
  const aboard=deck.includes(id);
  if(!aboard&&!usableRoster(prefFaction).includes(id))return toast('보유하지 않은 엘리트입니다');
  if(!aboard&&deck.length>=DECK_SIZE)return rejectAction(`탑승 ${DECK_SIZE}명 제한`);
  const saved=await commitManualSquad(BoardingSeats.edit(deck,id));renderMenu(true);
  if(!saved){rejectAction('편성을 이 기기에 저장할 수 없습니다');return}
  const slot=pane.querySelector('[data-pick="'+id+'"]');
  Feedback.enter(slot?.closest('.crewTile'));uiSound('formation');
  slot?.focus({preventScroll:true});
}
// Only released factions enter recruitment. An optional recruitment flag excludes a released display-only package.
// All changes run inside economicChange against the last persisted account.
// A voucher number binds the selection to the next *unspent* choice so a
// second tab cannot accidentally redeem the same choice for a different ID.
const Recruitment=(()=>{
  function status(data,team){
    const {draws=0,used=0}=data.rewardBook.recruitment?.[team]||{};
    return {progress:draws%10,available:Math.floor(draws/10)-used,serial:used+1};
  }
  function count(data,pool,quantity){
    if(pool.id==='mixed'||!SeasonRoutes[pool.id]||pool.unitCost<=0)return;
    const journal=data.rewardBook.recruitment??={};
    const row=journal[pool.id]??={draws:0,used:0};
    row.draws+=quantity;
  }
  function choose(data,team,id,serial){
    if(!Object.hasOwn(SeasonRoutes,team)||data.master)return null;
    const ticket=status(data,team);
    if(ticket.available<1||ticket.serial!==serial)return null;
    const pool=Supply.pools(data).find(p=>p.id===team);
    const owned=data.owned[team];
    if(!pool?.units.some(u=>u.id===id)||owned.includes(id))return null;
    owned.push(id);
    TreasuryBook.removeWish(data,id);
    data.rewardBook.recruitment[team].used++;
    return {id,duplicate:false,fragments:0,practice:false,chosen:true};
  }
  return {status,count,choose};
})();

const Supply={
  title:id=>(id==='mixed'?'통합':FactionRegistry.get(id).n)+' 상자',
  pools(data=profileData){
    const factions=FactionRegistry.active().filter(f=>f.recruitable!==false);
    const recruitable=f=>FactionRegistry.roster(f.id).filter(u=>CampaignRewards.policy.get(u.id)?.kind!=='campaign'||data.owned[f.id]?.includes(u.id));
    const units=factions.flatMap(recruitable);
    return [
      {id:'mixed',name:Supply.title('mixed'),material:'전체 세력',unitCost:80,units},
      ...factions.map(f=>({id:f.id,name:Supply.title(f.id),material:f.n+' '+f.obj,unitCost:120,units:recruitable(f)}))
    ].filter(pool=>pool.units.length);
  }
};
let supplyPending=false;
function economicChange(name,epoch,change,attemptId){
  return profileWrite(name,data=>{
    if(data.rewardBook.epoch!==epoch)return {data,result:false,replay:true};
    if(attemptId&&Object.hasOwn(data.rewardBook.attempts,attemptId)){
      const stored=data.rewardBook.attempts[attemptId];
      return {data,result:CampaignRewards.readReceipt?.(stored)??stored,replay:true};
    }
    const result=change(data);
    return {data,result,replay:!result};
  });
}
function drawPack(data,pool,quantity,practice=false){
  if(data.rewardBook?.commission==='pending')return null;
  if(![1,10].includes(quantity)||!pool?.units.length)return null;
  const total=pool.unitCost*quantity;
  if(!practice&&data.credits<total)return null;
  if(!practice)data.credits-=total;
  const results=[];
  for(let n=0;n<quantity;n++){
    const u=pool.units[Math.floor(Math.random()*pool.units.length)],ids=data.owned[u.faction];
    // Free draws keep their original within-pack duplicate rule without granting ownership.
    const duplicate=ids.includes(u.id)||(practice&&results.some(item=>item.id===u.id));
    if(duplicate)EliteGrowth.credit(data,u.id,EliteGrowth.duplicate);
    else if(!practice){ids.push(u.id);TreasuryBook.removeWish(data,u.id)}
    results.push({id:u.id,duplicate,practice,fragments:duplicate?EliteGrowth.duplicate:0});
  }
  if(!practice)Recruitment.count(data,pool,quantity);
  return results;
}
async function packOffer(faction,quantity=1){
  if(globalThis.Training?.claiming?.())return rejectAction('훈련 수료 보상을 먼저 확인하세요');
  if(supplyPending||globalThis.SupplyReveal?.busy||!activeProfile||![1,10].includes(quantity)||document.getElementById('recruitOverlay')?.classList?.contains?.('open'))return;
  const pool=Supply.pools().find(p=>p.id===faction);if(!pool)return;
  const total=pool.unitCost*quantity,name=activeProfile;
  let practice=false;
  /* beta-access */ practice=!!profileData.master; /* /beta-access */
  supplyPending=true;
  try{
  const results=await economicChange(name,profileData.rewardBook.epoch,data=>
    drawPack(data,Supply.pools(data).find(p=>p.id===faction),quantity,practice));
  if(!results||name!==activeProfile)return rejectAction('잔액과 저장 상태를 확인하세요');
  if(typeof updateCreditReadout==='function')updateCreditReadout();
  const offer=document.querySelector(`[data-pack="${faction}"][data-count="${quantity}"]`);
  Feedback.confirm(offer);
  if(!practice)Feedback.delta($('creditReadout').parentElement,-total,'◇');
  await globalThis.SupplyReveal.open(results,faction);
  if(name===activeProfile&&menu==='shop')renderMenu();
  }finally{supplyPending=false}
}
function canLaunch(){return !inAcademy()&&pendingSquad!==profileData&&deck.length===DECK_SIZE&&new Set(deck).size===DECK_SIZE&&deck.every(id=>unitById(id)?.faction===prefFaction&&usableRoster(prefFaction).includes(id))}
const startBase=start;
start=function(scenario={}){
  if(!canLaunch())return toast(`동일 세력 보유 엘리트 ${DECK_SIZE}명을 편성하세요`);
  const previous=state;
  if(scenario.mode==='campaign'&&!scenario.rival&&!profileData.master&&!CampaignRewards.allowed(profileData,prefFaction,stage))return;
  if(!scenario.rival)storeProfile();
  const squads=scenario.mode==='duel'?[...(scenario.eliteStats||[])]:[];
  squads[scenario.mode==='duel'&&scenario.viewSide===1?1:0]=EliteGrowth.squad(profileData,deck);
  startBase({...scenario,eliteStats:squads});
  if(!state||state===previous)return;
  let practice=false;
  /* beta-access */ practice=!!profileData.master; /* /beta-access */
  if(scenario.rival)state.rival=scenario.rival;
  state.attempt=Object.freeze({id:receiptId(),profile:activeProfile,leader:deck[0],epoch:profileData.rewardBook.epoch,
    mode:scenario.rival?'arena':state.matchMode,faction:state.teams[0],seasonId:'s1',stageId:state.stageId,version:CampaignRewards.version,
    fragmentsOnly:practice,test:!!(scenario.test||scenario.tacticalStudy||scenario.openingFunds||scenario.economy)||scenario.mode!=='campaign'||(!practice&&!scenario.rival&&!CampaignRewards.allowed(profileData,prefFaction,state.stageId))});
  if(scenario.encounter)state.encounter=scenario.encounter;
  if(state.matchMode==='campaign'&&!state.rival&&!state.attempt.test&&typeof FieldDesk400!=='undefined'){
    state.orders400=FieldDesk400.orders();
    state.shine400=deck.filter(id=>EliteGrowth.status(profileData,id).rank===6);
  }
  globalThis.CoriumRecovery?.saveRound(state);
};
const pendingKey=()=>PROFILE_DB+'-pending-'+activeProfile;
function cachePending(attempt,remove=false){
  const key=PROFILE_DB+'-pending-'+attempt.profile;
  try{
    const pending=JSON.parse(sessionStorage.getItem(key)||'{}');
    if(remove)delete pending[attempt.id];else pending[attempt.id]=attempt;
    sessionStorage.setItem(key,JSON.stringify(pending));
  }catch{}
}
function payAttempt(attempt,observation){
  return economicChange(attempt.profile,attempt.epoch,data=>{
    const receipt=CampaignRewards.settle(data,attempt);
    if(receipt&&!receipt.fragmentsOnly)globalThis.CoriumLog250?.archive?.(data.rewardBook,attempt,observation);
    return receipt;
  },attempt.id);
}
async function settleMatch(match){
  const attempt=match.attempt&&{...match.attempt,captain:match.commanders?.[0]?.deployed?match.commanders[0].id:null,result:['win','loss','draw'][match.winner],round:match.round};
  if(attempt?.fragmentsOnly&&(attempt.result!=='win'||!attempt.captain))return;
  if(!attempt?.result||!(match.carrierHP.some(hp=>hp<=0)||match.corium.some(ore=>ore>=CFG.goal)||match.round>=CFG.roundLimit)||!attempt||attempt.test||!['campaign','arena'].includes(attempt.mode)||match.settling||match.receipt)return;
  if(match.missionStats)attempt.objectiveMet=MissionHonors.qualified(match);
  if(attempt.result==='win'&&!attempt.fragmentsOnly)
    attempt.participants=TreasuryBook.deployed(match);
  match.settling=true;if(match.encounter&&!attempt.fragmentsOnly)attempt.engagement=RivalRecord.snapshot(match);
  if(!attempt.fragmentsOnly&&typeof Service400!=='undefined')attempt.service400=Service400.snapshot(match);
  const log250=globalThis.CoriumLog250?.snapshot(match,attempt);
  cachePending(log250?{...attempt,log250}:attempt);
  try{
    const receipt=await payAttempt(attempt,log250);
    if(receipt){match.receipt=receipt;cachePending(attempt,true);globalThis.CoriumLog250?.record(attempt,receipt,log250)}
    match.rewardFailed=!receipt;
  }finally{match.settling=false}
  if(state===match&&menu==='result')renderMenu();
}
const endBase=end;
end=function(){endBase();return settleMatch(state)};

openLocalCommand();
if(globalThis.indexedDB)storeProfile();
async function recoverSettlements(){
  let entries;
  try{entries=Object.values(JSON.parse(sessionStorage.getItem(pendingKey())||'{}'))}catch{return}
  for(const attempt of entries){
    if(attempt.profile!==activeProfile||attempt.epoch!==profileData.rewardBook.epoch){cachePending(attempt,true);continue}
    const {log250,...resume}=attempt,receipt=await payAttempt(resume,log250);
    if(receipt){cachePending(attempt,true);globalThis.CoriumLog250?.record(resume,receipt,log250)}
  }
}
recoverSettlements();
