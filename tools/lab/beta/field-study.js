// Shared by the BETA and the offline research runner. Read the board only
// after the action window. No clicks, queued orders, names or open hands.
const FieldStudy=(()=>{
  const labels=['채굴 확장','중앙 쟁탈','기지 압박','수송로 호위'];
  const period=n=>n<=5?0:n<=12?1:2;
  function observe(){
    if(!state||state.matchMode!=='campaign'||state.observedRound===state.round)return;
    state.observedRound=state.round;
    const records=state.patterns??=Array.from({length:2},()=>Array.from({length:3},()=>[0,0,0,0]));
    if(state.tacticalStats)state.tacticalStats.patterns=records;
    for(const side of [0,1]){
      const row=records[side][period(state.round)];
      const elites=state.captains.filter(c=>c.live&&c.side===side),crew=activeTroops(side);
      const targets=border(state.site[1-side]);
      const near=(unit,points,n)=>points.some(t=>dist(unit,t)<=n);
      if(crew.length>3||!elites.length)row[0]++;
      for(const u of elites){
        if(near(u,targets,2))row[2]++;
        else if(near(u,state.mineFaces[0],1))row[1]++;
        else if(near(u,crew,1)||near(u,border(state.site[side]),1))row[3]++;
        else row[1]++;
      }
    }
  }
  const begin=commandStart,finish=end;
  commandStart=function(...a){observe();return begin(...a)};
  end=function(...a){observe();return finish(...a)};
  // Only the explicitly launched repeatable mode opts into these profiles.
  const original=campaignProfile,assess=assessCampaign;
  campaignProfile=function(){
    if(!state.rival)return original();
    const tactic=state.rival.picks[period(state.round)];
    const ref=campaignProfiles[3];
    return {...ref,crew:[8,5,4,6][tactic],escorts:[1,2,2,2][tactic],review:1};
  };
  assessCampaign=function(){
    const plan=assess();
    if(!state.rival)return plan;
    const choice=state.rival.picks[period(state.round)];
    if(plan.mode==='defend'||plan.mode==='bank')return plan;
    if(choice===0){
      plan.mode=state.corium[1]>=CFG.goal*.55?'bank':'gather';
    }else if(choice===1){
      plan.mode='contest';plan.target=0;
      plan.route.sort((a,b)=>Number(!b.blocked&&b.i===0)-Number(!a.blocked&&a.i===0));
    }else if(choice===2){
      plan.mode=state.round>=3?'raid':'contest';
    }else{
      plan.mode=state.round%3===0?'defend':'gather';
      plan.route.sort((a,b)=>Number(a.blocked)-Number(b.blocked)||a.risk-b.risk||a.distance-b.distance);
    }
    return plan;
  };
  function schedule(policy,last,random=Math.random){
    // Sample the learned distribution with an exploration floor. Discourage
    // identical openings without discarding the learned signal.
    const picks=[];
    for(const weights of policy.weights){
      const w=weights.map((v,i)=>(.04+v)*(i===last&&picks.length===0?.25:1));
      let t=random()*w.reduce((a,b)=>a+b,0);
      const idx=w.findIndex(n=>(t-=n)<=0);
      picks.push(idx<0?3:idx);
    }
    return {picks,source:policy.source,revision:policy.revision};
  }
  return {labels,schedule,period};
})();
