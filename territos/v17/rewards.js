// A private, bounded, cosmetic record. Gold, XP and first clears still use
// CampaignRewards. Never write player choices, taps or another profile's name.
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

const RivalRecord=(()=>{
  const day=86400000,weekOf=t=>Math.floor((t-4*day)/(7*day)); // Mon 00:00 UTC
  function stamp(time=Date.now()){
    const d=new Date(time);
    return {week:weekOf(time),month:d.getUTCFullYear()*100+d.getUTCMonth()+1};
  }
  const tasks=[
    ['중앙 운송대','중앙 입고 180',180,m=>m.richDeposits[0]],
    ['철벽 함대','선체 600 이상 유지',600,m=>m.carrierHP[0]],
    ['결정타','적 엘리트 1기 처치',1,m=>m.captains.reduce((s,c)=>s+(c.side===0?c.eliteKills||0:0),0)],
    ['포위망','적 선체 피해 120',120,m=>m.carrierMaxHP-m.carrierHP[1]]
  ];
  function goal(week,match){
    const [name,label,target,measure]=tasks[week%tasks.length];
    return {name,label,target,value:match?Math.floor(measure(match)+1e-8):0};
  }
  function snapshot(match){
    // The player may retry a failed save after the week or month has rolled over.
    const {week,month}=stamp(match.recordEndedAt??=Date.now());
    const {target,value}=goal(week,match);
    return {month,week,met:value>=target,foe:match.squadIds[1][0]};
  }
  const whole=(x,limit=1e8)=>Number.isSafeInteger(x)&&x>=0&&x<=limit;
  const monthKey=n=>whole(n,999912)&&n>=200001&&n%100>=1&&n%100<=12;
  const weekKey=n=>whole(n,500000)&&n>=1500;
  const blank=month=>({month,win:0,loss:0,draw:0,leaders:[]});
  function clean(source,receipts){
    const months=[],weeks=[],recent=[];
    if(Array.isArray(source?.months))for(const row of source.months){
      if(!monthKey(row?.month)||months.some(s=>s.month===row.month)||
        ![row.win,row.loss,row.draw].every(n=>whole(n)))continue;
      const leaders=Array.isArray(row.leaders)?[...new Set(row.leaders)].filter(id=>unitById(id)).slice(0,row.win):[];
      months.push({...blank(row.month),win:row.win,draw:row.draw,loss:row.loss,leaders});
      if(months.length===12)break;
    }
    if(Array.isArray(source?.weeks))for(const week of source.weeks){
      if(weekKey(week)&&!weeks.includes(week))weeks.push(week);
      if(weeks.length===53)break;
    }
    if(Array.isArray(source?.recent))for(const item of source.recent){
      if(!monthKey(item?.month)||typeof item.id!=='string'||!Object.hasOwn(receipts,item.id)||
          !whole(item.round,50)||!item.round||!unitById(item.leader)||!unitById(item.foe)||
          !['win','draw','loss'].includes(item.result)||recent.some(r=>r.id===item.id))continue;
      const {id,month,round,result,leader,foe}=item;
      recent.push({id,month,round,result,leader,foe});
      if(recent.length===8)break;
    }
    return {months,weeks,recent};
  }
  // Called inside the existing epoch + receipt guarded settlement transaction.
  function earn(data,a){
    const stats=a.engagement;
    if(!monthKey(stats?.month)||!weekKey(stats.week)||data.master||a.fragmentsOnly||a.test||
      !whole(a.round,50)||!a.round||!data.owned[a.faction]?.includes(a.leader)||
      !unitById(stats.foe)||unitById(stats.foe).faction===a.faction)return;
    const {month,week}=stats,book=data.rewardBook;
    const h=book.rivals??=clean(null,book.attempts);
    const row=h.months.find(m=>m.month===month)??blank(month);
    if(!h.months.includes(row)){
      h.months.push(row);
      h.months.sort((a,b)=>b.month-a.month);
      h.months.length=Math.min(h.months.length,12);
    }
    row[a.result]++;
    if(a.result==='win'){
      if(!row.leaders.includes(a.leader))row.leaders.push(a.leader);
      if(stats.met===true&&!h.weeks.includes(week)){
        h.weeks.push(week);h.weeks.sort((a,b)=>b-a);
        h.weeks.length=Math.min(h.weeks.length,53);
      }
    }
    h.recent.unshift({id:a.id,month,round:a.round,result:a.result,leader:a.leader,foe:stats.foe});
    if(h.recent.length>8)h.recent.pop();
  }
  function current(data,now=Date.now()){
    const h=data.rewardBook.rivals??clean(null,{}),{month,week}=stamp(now);
    const row=h.months.find(m=>m.month===month)??blank(month);
    return {...h,row,week,earned:h.weeks.includes(week),goal:goal(week)};
  }
  return {snapshot,goal,clean,earn,current,stamp};
})();

// Only account-owned, portable fields live here. No UI flags on the roster,
// master draft, active match, or individual battle receipts.
const TrainingLedger=(()=>{
  const ids=['01','02','03','04','05','06','07','08A','08B','08C','09A','09B','09C','09D','09E','10A','10B','10C','11'];
  const hints=['stages','archive','deck','elites','skills','shop','win','loss','captain','duplicate',
    'commander','up','promote','quarry','grove','core'];
  const validIndex=step=>Number.isInteger(step)&&step>=0&&step<=999;
  function cursor(value){
    if(!ids.includes(value?.id))return null;
    const step=value.step;
    if(validIndex(step)||
        typeof step==='string'&&/^[A-Za-z0-9_-]{1,64}$/.test(step))return {id:value.id,step};
    return null;
  }
  const known=(source,allowed)=>Array.isArray(source)?allowed.filter(id=>source.includes(id)):[];
  function syncCursor(book){
    const {cursor:current,completed,checkpoints}=book;
    for(const id of completed)delete checkpoints[id];
    if(!current)return;
    if(completed.includes(current.id))book.cursor=null;
    else if(validIndex(current.step))checkpoints[current.id]=current.step;
  }
  function clean(raw){
    const checkpoints={};
    for(const id of ids){
      const step=raw?.checkpoints?.[id];
      if(validIndex(step))checkpoints[id]=step;
    }
    const book={completed:known(raw?.completed,ids),cursor:cursor(raw?.cursor),checkpoints,claimed:raw?.claimed===true,
      guides:raw?.guides===true,seen:known(raw?.seen,hints)};
    // Older saves held just the last visited lesson. Zero is a valid start.
    syncCursor(book);
    return book;
  }
  function advance(book,patch){
    if(Array.isArray(patch?.completed))
      book.completed=ids.filter(id=>book.completed.includes(id)||patch.completed.includes(id));
    if(patch&&Object.hasOwn(patch,'cursor'))book.cursor=cursor(patch.cursor);
    syncCursor(book);
  }
  const graduated=book=>ids.every(id=>book?.completed?.includes(id));
  function commission(data,book,faction){
    if(data.rewardBook?.commission!=='pending'||book.claimed||!graduated(book)||
        !Object.hasOwn(CampaignRewards.starters,faction))return null;
    const roster=CampaignRewards.starters[faction].slice();
    if(roster.length!==5||new Set(roster).size!==5)return null;
    data.owned=Object.fromEntries(Object.keys(CampaignRewards.starters).map(f=>[f,f===faction?roster.slice():[]]));
    data.faction=faction;data.deck=roster;data.activePreset=1;
    data.presets={[faction+'|1']:roster.slice()};data.stage=1;
    data.rewardBook.commission=faction;book.claimed=true;book.cursor=null;
    return roster.slice();
  }
  function redeem(data,book,course){
    if(data.rewardBook?.commission)return null;
    if(book.claimed||course?.length!==ids.length||!ids.every(id=>course.includes(id)&&book.completed.includes(id)))return null;
    const pool=Supply.pools(data).find(p=>p.id==='mixed');
    if(!pool?.units.length)return null;
    // Free price, normal ownership and fragment rules, even in a master session.
    const results=drawPack(data,{...pool,unitCost:0},1,false);
    if(!results)return null;
    book.claimed=true;
    return results;
  }
  return {clean,advance,redeem,graduated,commission};
})();

// New campaigns and repeatable battles use the same atomic receipt ledger.
const CampaignRewards=(()=>{
  const version=2,starters=SQUAD_STARTERS,policy=new Map();
  const factions=FactionRegistry.active().map(f=>f.id);
  for(const f of factions){
    const plan=SeasonRoutes[f],roster=FactionRegistry.roster(f);
    if(!plan)throw Error('Missing season acquisition plan for '+f);
    const ids=[...plan.start,...plan.boss];
    if(new Set(ids).size!==9||!ids.every(id=>roster.some(u=>u.id===id)))throw Error('Invalid roster plan '+f);
    for(const u of roster){
      const boss=plan.boss.indexOf(u.id);
      policy.set(u.id,boss>=0?{kind:'campaign',stage:5*(boss+1)}:{kind:plan.start.includes(u.id)?'starter':'pack'});
    }
  }
  const valid=n=>Number.isInteger(n)&&n>=1&&n<=SEASON_COUNT;
  const key=(f,n)=>'s1/'+f+'/'+n;
  const eventKey=(n,id)=>'join-'+n+'-'+id.toLowerCase();
  const done=(d,f,n)=>!!d.rewardBook.first[key(f,n)];
  // A medal points to the first qualifying victory, including repeat
  // victories. A legacy clear alone is not proof of the optional objective.
  const medal=(d,f,n)=>d.rewardBook.medals?.[key(f,n)]||null;
  const medalCount=(d,f,start=1,length=SEASON_COUNT)=>{
    let count=0;
    for(let n=start;n<start+length;n++)if(medal(d,f,n))count++;
    return count;
  };
  // A regional clear is account-wide. Existing first-clear keys survive
  // reinstallation and migration, and are read before the current receipt.
  const hasRegion=d=>factions.some(f=>[5,10,15,20].some(n=>done(d,f,n)));
  const allowed=(d,f,n)=>valid(n)&&(missionNumber(n)===1||done(d,f,n-1));
  const next=(d,f,n)=>{
    if(!valid(n))return 1;
    let m=n-missionNumber(n)+1;
    while(m<n&&allowed(d,f,m+1))m++;
    return m;
  };
  function reward(n,f){
    const i=missionNumber(n)-1;
    return {first:[30,35,40,45,65][i],repeat:[12,14,16,18,24][i],
      xp:[60,70,80,90,120][i],repeatXP:[20,25,30,35,40][i],
      units:i===4?(f?[f]:factions).map(team=>SeasonRoutes[team].boss[Math.floor((n-1)/5)]):[]};
  }
  const arena={win:110,draw:55,loss:35,gold:32};
  const xpValue=x=>Number.isSafeInteger(x)&&x>=0&&x<=1000000000?x:0;
  function level(xp){
    let amount=xpValue(xp),lv=1;
    for(let cost=100;cost<300;cost+=20){
      if(amount<cost)return {lv,amount,cost};
      amount-=cost;lv++;
    }
    return {lv:lv+Math.floor(amount/300),amount:amount%300,cost:300};
  }
  const bonus=n=>n%5===0?120:80;
  // Keep every attempt ID, even on an old client that only recognises stageId.
  // First clears and joins are read directly by the journal. Repeat receipts
  // store the original amounts, not a reference to today's reward schedule.
  // The team order is part of the save format, independent of roster order.
  const receiptTeams=['union','black_comet','astra','monarch'];
  function pack(r){
    const team=receiptTeams.indexOf(r.faction);
    if(team<0||r.first||r.members.length||r.total!==r.base+r.extra)return r;
    const flags=(r.mode==='arena'?1:0)|(r.fragmentsOnly?2:0);
    return {stageId:r.stageId,r1:[team,flags,r.base,r.extra,r.xp,r.level,r.prior,r.captain||'']};
  }
  function validPacked(row){
    if(!Array.isArray(row)||row.length!==8)return false;
    const [team,flags,base,extra,xp,level,prior,captain]=row;
    return Number.isInteger(team)&&factions.includes(receiptTeams[team])&&
      Number.isInteger(flags)&&flags>=0&&flags<=3&&
      [base,extra,xp,level,prior].every(n=>xpValue(n)===n)&&
      (captain===''||policy.has(captain));
  }
  function readReceipt(r){
    if(!Array.isArray(r.r1))return r;
    const [team,flags,base,extra,xp,level,prior,captain]=r.r1;
    return {stageId:r.stageId,faction:receiptTeams[team],mode:flags&1?'arena':'campaign',
      first:false,base,extra,total:base+extra,xp,level,prior,members:[],
      ...(captain?{captain}:{}),...(flags&2?{fragmentsOnly:true}:{})};
  }
  function record(book,id,receipt){
    book.attempts[id]=pack(receipt);
    return receipt;
  }
  function normalize(data){
    const raw=data.rewardBook?.history300,expedition=data.rewardBook?.expedition300;
    const service=data.rewardBook?.service400;
    const result=normalizeRewards300(data);
    if(service)result.rewardBook.service400=Service400.clean(service);
    if(typeof expedition==='string'&&/^[A-Za-z0-9-]{1,100}$/.test(expedition))
      result.rewardBook.expedition300=expedition;
    if(raw&&typeof raw.profile==='string'&&raw.profile.length<=150&&raw.epoch===result.rewardBook.epoch&&Array.isArray(raw.games)){
      try{
        const games=globalThis.CoriumLog250?.verified?.(result.rewardBook,raw);
        if(games?.length)result.rewardBook.history300={profile:raw.profile,epoch:raw.epoch,games};
      }catch{/* Damaged optional rows cannot invalidate the campaign. */}
    }
    return result;
  }
  function normalizeRewards300(data){
    const clean=(ids,f)=>[...new Set(Array.isArray(ids)?ids:[])].filter(id=>unitById(id)?.faction===f);
    const faction=factions.includes(data.faction)?data.faction:factions[0];
    data.faction=faction;
    data.owned=Object.fromEntries(factions.map(f=>[f,[...new Set([...clean(data.owned?.[f],f),...(data.rewardBook?.commission?[]:starters[f])])]]));
    const old=data.rewardBook||{};
    const b=data.rewardBook={version,epoch:typeof old.epoch==='string'?old.epoch:'original',first:{},attempts:{},xp:xpValue(old.xp)};
    // Only paid faction draws count. Keep earned but unspent choices through
    // sync, account switches and chained draws in different browser tabs.
    if(old.recruitment){
      b.recruitment={};
      for(const team of factions){
        const row=old.recruitment[team],draws=xpValue(row?.draws);
        if(draws)b.recruitment[team]={draws,used:Math.min(Math.floor(draws/10),xpValue(row.used))};
      }
    }
    if(old.training)b.training=TrainingLedger.clean(old.training);
    if(old.commission){
      b.commission=factions.includes(old.commission)&&TrainingLedger.graduated(b.training)&&b.training.claimed?old.commission:'pending';
      if(b.commission==='pending'){
        for(const f of factions)data.owned[f]=[];
        data.deck=[];data.presets={};data.master=false;
      }
    }
    if(old.version===version){
      for(const f of factions)for(let n=1;n<=SEASON_COUNT;n++){
        const k=key(f,n),status=old.first?.[k];
        if((status==='paid'||status==='legacy')&&allowed(data,f,n))b.first[k]=status;
      }
    }else{
      // No faction existed on historical clears. Credit only the saved fleet,
      // keeping the old collection, never minting retroactive gold or XP.
      for(let n=1;n<=SEASON_COUNT;n++){
        if(n<data.unlocked||data.journal?.s1?.completed?.includes(n)||old.first?.['s1/'+n])
          b.first[key(faction,n)]='legacy';
      }
    }
    for(const [id,r] of Object.entries(old.attempts||{})){
      if(!/^[a-zA-Z0-9-]{1,100}$/.test(id)||!valid(r?.stageId))continue;
      if(validPacked(r.r1)){
        b.attempts[id]={stageId:r.stageId,r1:r.r1.slice()};
        continue;
      }
      record(b,id,{stageId:r.stageId,faction:factions.includes(r.faction)?r.faction:faction,
        first:r.first===true,mode:r.mode==='arena'?'arena':'campaign',base:xpValue(r.base),extra:xpValue(r.extra),
        total:xpValue(r.total),xp:xpValue(r.xp),level:xpValue(r.level),prior:xpValue(r.prior),
        ...(policy.has(r.captain)?{captain:r.captain}:{}),
        ...(r.first===true&&policy.has(r.regionCaptain)?{regionCaptain:r.regionCaptain}:{}),
        ...(r.fragmentsOnly===true?{fragmentsOnly:true}:{}),
        members:(Array.isArray(r.members)?r.members:[]).filter(m=>policy.has(m?.id)).map(m=>({id:m.id,status:m.status==='joined'?'joined':'record'}))});
    }
    if(old.rivals)b.rivals=RivalRecord.clean(old.rivals,b.attempts);
    if(old.version===version&&old.medals){
      for(const f of factions)for(let n=1;n<=SEASON_COUNT;n++){
        const k=key(f,n),id=old.medals[k];
        if(!b.first[k]||typeof id!=='string'||!Object.hasOwn(b.attempts,id))continue;
        const receipt=readReceipt(b.attempts[id]);
        if(receipt.stageId===n&&receipt.faction===f&&receipt.mode==='campaign'&&
            !receipt.fragmentsOnly&&receipt.base>0)(b.medals??={})[k]=id;
      }
    }
    for(const f of factions)for(const n of [5,10,15,20]){
      if(b.commission==='pending'||!done(data,f,n))continue;
      const id=reward(n,f).units[0];if(!data.owned[f].includes(id))data.owned[f].push(id);
    }
    // Optional identity for owned squads only. The token is cosmetic.
    for(const f of factions)for(const n of [1,2,3]){
      const k=f+'|'+n, row=old.hangar?.[k];
      if(!row)continue;
      const name=typeof row.name==='string'&&/^[가-힣A-Za-z0-9 _-]{1,10}$/.test(row.name)?row.name.trim():'';
      const token=data.owned[f].includes(row.token)?row.token:null;
      if(name||token)(b.hangar??={})[k]={name,token};
    }
    const seats=(ids,f)=>{
      const filtered=clean(ids,f).filter(id=>data.master||data.owned[f].includes(id));
      if(ids?.length>=DECK_SIZE&&filtered.length<DECK_SIZE)
        for(const id of starters[f])if((data.master||data.owned[f].includes(id))&&!filtered.includes(id))filtered.push(id);
      return filtered.slice(0,DECK_SIZE);
    };
    data.deck=seats(data.deck??starters[faction],faction);
    const presets={};
    for(const f of factions)for(const slot of [1,2,3]){
      const k=f+'|'+slot;if(Array.isArray(data.presets?.[k]))presets[k]=seats(data.presets[k],f);
    }
    data.presets=presets;
    data.credits=Number.isSafeInteger(data.credits)&&data.credits>=0?data.credits:350;
    // Retain the old scalar only as a serialization bound. Access uses first.
    data.unlocked=SEASON_COUNT;
    if(!data.master)data.stage=next(data,faction,data.stage);
    TreasuryBook.restore(data,old.treasury);
    return data;
  }
  function settle(d,a){
    if(!a||a.test||a.seasonId!=='s1'||a.version!==version||a.epoch!==d.rewardBook.epoch||
      !valid(a.stageId)||!factions.includes(a.faction)||!['campaign','arena'].includes(a.mode)||
      !['win','draw','loss'].includes(a.result)||!/^[a-zA-Z0-9-]{1,100}$/.test(a.id))return null;
    const b=d.rewardBook,n=a.stageId,f=a.faction,practice=a.mode==='arena',won=a.result==='win';
    if(Object.hasOwn(b.attempts,a.id))return readReceipt(b.attempts[a.id]);
    // Master battles can use borrowed captains and locked stages. Save only
    // the fragment and its receipt, including on retries after a reload.
    if(a.fragmentsOnly===true){
      const captain=a.captain;
      if(!won||!policy.has(captain)||unitById(captain)?.faction!==f)return null;
      EliteGrowth.credit(d,captain,1);
      return record(b,a.id,{stageId:n,faction:f,mode:a.mode,captain,fragmentsOnly:true,
        first:false,base:0,extra:0,total:0,xp:0,level:level(b.xp).lv,prior:level(b.xp).lv,members:[]});
    }
    if(!practice&&!allowed(d,f,n))return null;
    // Record the winning captain before a story unlock can change the roster.
    const captain=won&&d.owned[f].includes(a.captain)&&unitById(a.captain)?.faction===f?a.captain:null;
    if(captain)EliteGrowth.credit(d,captain,1);
    const first=!practice&&won&&!done(d,f,n),def=reward(n,f),members=[];
    // This grant is independent of the per-win deployed-captain fragment.
    // A reserve captain can receive the 10-fragment completion bonus only.
    const leader=a.leader||captain;
    const regionCaptain=first&&n%5===0&&!hasRegion(d)&&d.owned[f].includes(leader)&&
      unitById(leader)?.faction===f?leader:null;
    if(regionCaptain)EliteGrowth.credit(d,regionCaptain,10);
    const base=practice?(won?arena.gold:0):won?(first?def.first:def.repeat):0;
    const xp=!won&&a.round<4?0:practice?arena[a.result]:won?(first?def.xp:def.repeatXP):a.result==='draw'?15:10;
    RivalRecord.earn(d,a);
    const prior=level(b.xp).lv;
    b.xp+=xp;
    const lv=level(b.xp).lv;
    let extra=0;
    for(let l=prior+1;l<=lv;l++)extra+=bonus(l);
    if(first){
      b.first[key(f,n)]='paid';
      const log=d.journal.s1??={completed:[],unlocked:[],read:[]};
      if(!log.completed.includes(n))log.completed.push(n);
      for(const id of def.units){
        const owned=d.owned[f].includes(id);
        if(!owned)d.owned[f].push(id);
        members.push({id,status:owned?'record':'joined'});
      }
      const records=['intro','chapter-'+Math.ceil(n/5),'mission-'+n,...members.map(m=>eventKey(n,m.id))];
      if(log.completed.length===SEASON_COUNT)records.push('epilogue');
      for(const v of records)if(!log.unlocked.includes(v))log.unlocked.push(v);
    }
    if(!practice&&won&&!d.master&&a.objectiveMet===true&&!medal(d,f,n)){
      (b.medals??={})[key(f,n)]=a.id;
    }
    Service400.settle(b,a);
    TreasuryBook.win(d,a);
    d.credits+=base+extra;
    return record(b,a.id,{stageId:n,faction:f,mode:a.mode,first,base,extra,total:base+extra,members,xp,level:lv,prior,...(captain?{captain}:{}),...(regionCaptain?{regionCaptain}:{})});
  }
  return {version,starters,policy,reward,eventKey,normalize,settle,readReceipt,done,medal,medalCount,hasRegion,allowed,next,level,bonus,arena,opponent:seasonOpponent};
})();

// The ledger belongs to the same transaction as paid draws and match receipts.
// No reward, unlock, or unit modification is performed while rendering a view.
const TreasuryBook=(()=>{
  const series={
    union:{picks:['U16','U12','U05'],sets:[['집중 사격대','U16','U05','U04'],['철벽의 조준선','U02','U12','U17']]},
    black_comet:{picks:['B16','B13','B17'],sets:[['고철 덫','B16','B13','B15'],['불붙은 엔진','B02','B17','B12']]},
    astra:{picks:['A19','A12','A07'],sets:[['생명의 교차점','A19','A11','A02'],['광맥 파수꾼','A13','A12','A14']]},
    monarch:{picks:['M01','M15','M20'],sets:[['계승의 서약','M02','M06','M01'],['침묵의 종','M15','M16','M12']]}
  };
  const milestones=[[8,40],[12,60],[16,80],[20,120]];
  const has=(d,id)=>d?.owned?.[unitById(id)?.faction]?.includes(id)===true;
  const regular=id=>CampaignRewards.policy.get(id)?.kind==='pack';
  const book=d=>d.rewardBook.treasury;
  const units=f=>FactionRegistry.roster(f).map(u=>u.id);
  function offers(d,f){
    if(!Object.hasOwn(series,f)||book(d).picked)return [];
    return [...new Set([...series[f].picks,...units(f)])].filter(id=>
      unitById(id)?.faction===f&&regular(id)&&!has(d,id)).slice(0,3);
  }
  const ready=d=>!d.master&&!book(d).picked&&Object.keys(d.rewardBook.first).length>0;
  function choose(d,f,id){
    if(!ready(d)||!offers(d,f).includes(id))return null;
    d.owned[f].push(id);
    book(d).picked=id;
    removeWish(d,id);
    return {id,duplicate:false,fragments:0,practice:false,chosen:true};
  }
  function rewards(d,f){
    if(!Object.hasOwn(series,f))return [];
    const base=milestones.map(([need,gold])=>({key:f+'-'+need,need,count:d.owned[f].length,gold}));
    const sets=series[f].sets.map(([name,...ids],i)=>({
      name,ids,key:f+'-s'+i,count:ids.filter(id=>has(d,id)).length,need:ids.length,gold:20
    }));
    return [...base,...sets].map(row=>({...row,claimed:book(d).paid.includes(row.key),earned:row.count>=row.need}));
  }
  function claim(d,f,key){
    if(d.master)return false;
    const row=rewards(d,f).find(r=>r.key===key);
    if(!row?.earned||row.claimed||!Number.isSafeInteger(d.credits+row.gold))return false;
    d.credits+=row.gold;
    book(d).paid.push(key);
    return row.gold;
  }
  function removeWish(d,id){
    const row=book(d);
    if(row)row.wishes=row.wishes.filter(k=>k!==id);
  }
  function wish(d,id,value){
    if(d.master||!CampaignRewards.policy.has(id)||has(d,id)||typeof value!=='boolean')return false;
    const row=book(d);
    if(row.wishes.includes(id)===value)return true;
    if(value)row.wishes.push(id);else removeWish(d,id);
    return true;
  }
  function deployed(match){
    const squad=match.squadIds?.[0]||[];
    return [...new Set((match.captains||[]).filter(u=>u.side===0&&squad.includes(u.id)).map(u=>u.id))].slice(0,DECK_SIZE);
  }
  function win(d,a){
    if(d.master||a.result!=='win'||!Array.isArray(a.participants))return;
    const row=book(d);
    // Per elite, not per sortie. A recalled unit cannot earn two marks.
    for(const id of new Set(a.participants.slice(0,DECK_SIZE))){
      if(!d.owned[a.faction].includes(id))continue;
      row.wins[id]=Math.min(999999,(row.wins[id]||0)+1);
    }
    row.wishes=row.wishes.filter(id=>!has(d,id));
  }
  // Victories are historical records only. A single manual promotion owns
  // both the shard payment and the token shown across the player's screens.
  function mastery(d,id){
    const owned=has(d,id);
    const entry=EliteGrowth.status(owned||d?.master?d:null,id);
    const wins=owned?d.rewardBook?.treasury?.wins?.[id]||0:0;
    return {wins,rank:entry.rank,rarity:entry.rarity,goal:entry.next,
      remaining:entry.next?Math.max(0,entry.cost-entry.fragments):0};
  }
  const unlocked=(d,id)=>mastery(d,id).rank;
  function restore(d,old){
    const b=d.rewardBook;
    // Keep an empty field for older clients. Legacy choices are never read.
    const row=b.treasury={picked:null,paid:[],wishes:[],wins:{},finish:{}};
    if(!old)return;
    if(regular(old.picked)&&has(d,old.picked))row.picked=old.picked;
    for(const f of Object.keys(series)){
      for(const r of rewards(d,f))if(Array.isArray(old.paid)&&old.paid.includes(r.key))row.paid.push(r.key);
      for(const id of units(f)){
        if(!has(d,id)){
          if(Array.isArray(old.wishes)&&old.wishes.includes(id))row.wishes.push(id);
          continue;
        }
        const n=old.wins?.[id];
        if(Number.isSafeInteger(n)&&n>0)row.wins[id]=Math.min(999999,n);
      }
    }
  }
  return {offers,ready,choose,claim,rewards,has,wish,removeWish,deployed,win,restore,get finishes(){return EliteGrowth.ranks},mastery,unlocked};
})();
