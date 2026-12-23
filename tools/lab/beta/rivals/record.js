// A private, bounded, cosmetic record. Gold, XP and first clears still use
// CampaignRewards. Never write player choices, taps or another profile's name.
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
