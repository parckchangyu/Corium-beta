// One shared simulation clock for local battles, both friend seats and LAB.
// A special is queued like any real cast. Only a successful release spends its charge.
const CoriumEnergy=(()=>{
  const skill=EnergyRoster.skill;
  function enabled(){return !!state?.energyCombat}
  const controls={
    C01:['적중한 엘리트 0.9초 기절',.9],
    C04:['한 칸 밀린 엘리트 0.65초 기절',.65],
    FB01:['끌려온 엘리트 0.45초 기절',.45],
    SM02:['중심 칸 엘리트 1.2초 기절',1.2],
    SU01:['포격 중심 칸 엘리트 0.8초 기절',.8],
    FB02:['폭발 중심 칸 엘리트 0.6초 기절',.6],
    FU03:['표식 또는 기절한 적에게 위력 1.5배'],
    C05:['적 이동 또는 운반 중 속박'],
    C07:['사거리 안에서 위협을 받으면 보호막'],
    C08:['교전 중 공격력 강화']
  };
  const detail=id=>controls[id]?.[0]||'';
  const value=u=>Math.max(0,Math.min(100,u?.energy??0));
  const casting=u=>!!state?.castQueue?.some(r=>r.unit===u);
  const stunned=u=>!!u?.live&&state?.phase==='action'&&u.stunEnd>state.elapsed+1e-8;
  function stun(target,s,at){
    const seconds=controls[s.id]?.[1];
    if(!seconds||!target?.id||!target.live||!enabled()||state.phase!=='action'||
       at&&dist(target,at)||baseImmune(target)||target.stunImmune>state.elapsed)return;
    target.stunEnd=state.elapsed+seconds;
    // A displacement or stun cannot be chained into an indefinite lock.
    target.stunImmune=target.stunEnd+1;
    target.windup=null;
    target.feedback={at:state.elapsed,text:'기절',color:'#ffe17c'};
    state.castQueue=state.castQueue.filter(r=>r.unit!==target);
  }
  function gain(u,n){
    if(!u?.live||!u.id||n<=0||casting(u))return;
    u.energy=Math.min(100,value(u)+n);
  }
  function contact(hit,loss){
    if(!enabled()||state.phase!=='action'||!(loss>0)||hit.source?.side===hit.target.side)return;
    const u=hit.source,t=hit.target;
    // Count one attack only once, even if cover shares damage with a second recipient.
    if(u?.id&&u.energyContact!==state.elapsed&&!hit.skill&&!hit.steelwing&&!hit.spread&&hit.result){
      gain(u,48/attackCount(u));u.energyContact=state.elapsed;
    }
    if(t?.id)gain(t,60*loss/Math.max(1,t.hp));
  }
  function fixed(u){return u.order?.kind==='guard'||u.order?.kind==='attack'&&!u.order.autoAdvance}
  function displaced(s){return ['dash','breakthrough','swap','heist','backstep'].includes(s.effect)}
  function canCast(u,s){
    if(!u?.live||!s||!enabled()||state.phase!=='action'||state.winner!==null||state.pause||stunned(u)||
       value(u)<100||casting(u)||u.commands?.includes('withdraw')||currentCommand(u)==='move')return false;
    if(displaced(s)&&(fixed(u)||!u.autoMoveLeft||u.motion?.freeAimCancelled||inHomeBerth(u)))return false;
    return true;
  }
  function allowed(u,s,t){
    if(!t||!s)return false;
    // Revalidate the fixed tile on release too. A moving target cannot pull
    // a queued cast off a predicted cell or outside the guard perimeter.
    if(fixed(u)&&['area','enemy'].includes(s.target)&&!['grove','cover'].includes(s.effect)){
      const focus=u.order.kind==='guard'?findGuardTarget(u):foeAt(u,u.order.to);
      if(!focus||dist(t,focus))return false;
    }
    if(displaced(s)){
      const p=s.effect==='heist'?SeasonActives.landing(s.effect,u,t):t;
      if(dist(u,p)>u.autoMoveLeft)return false;
    }
    if(['swap','rescue','evac'].includes(s.effect)&&t!==u&&
       (fixed(t)||t.motion?.freeAimCancelled||currentCommand(t)==='move'||t.commands?.includes('withdraw')))return false;
    return true;
  }
  function target(u,s){
    const enemies=[...state.captains,...state.troops].filter(v=>v.side!==u.side&&targetAlive(v)&&!baseImmune(v));
    const choices=s.target==='self'?[u]:s.target==='enemy'?enemies:s.target==='ally'?
      [...state.captains,...state.troops].filter(v=>v.side===u.side&&targetAlive(v)):attackCells(u,s.range);
    let best=null,top=0;
    for(const t of choices){
      if(!allowed(u,s,t)||!FieldAbilities.valid(u.side,u,t,s.id))continue;
      let rank=SeasonActives.score(u,s,t,enemies);
      if(s.effect==='relay'&&t.shotsFired&&t.autoShotsLeft>0&&t.order?.autoAdvance)rank=2;
      if(s.id==='C01')rank=(t.id?3:1)+1/(1+(t.curhp??t.hp));
      if(s.id==='FU03'&&stunned(t))rank+=4;
      if(s.id==='SA01'&&u.curhp===u.hp)rank=1;
      if(s.id==='C05'&&!SeasonActives.current(t,'bind')&&t.id&&t.locomotion)rank+=2;
      if(s.id==='FB01'&&rank>0&&SeasonActives.chainTarget(u,t,s))rank+=6;
      if(s.target==='enemy'&&rank>0&&t.id)rank+=.1;
      if(s.target==='area'&&rank>0&&foeAt(u,t)?.id&&s.effect!=='grove')rank+=.2;
      if(rank>top){top=rank;best=t}
    }
    return best;
  }
  function attempt(u){
    const id=skill(u);
    if(!id||!enabled())return false;
    const s=FieldAbilities.skillFor(u,id);
    if(!canCast(u,s)||FieldAbilities.status(u,id).name!=='READY')return false;
    const delay=['orbital','bell','bomb','fuse','flash'].includes(s.effect)?s.duration:0;
    if(state.time+BATTLE_STEP+(s.castTime||0)+delay>state.actionDeadline+1e-8)return false;
    const t=target(u,s);
    if(!t)return false;
    SeasonActives.feedback(u,t,s,'cast');
    const point=s.target==='area'||s.target==='tile'?tilePosition(t):t;
    state.castQueue.push({side:u.side,unit:u,target:point,id,round:state.round,autoEnergy:true,at:state.elapsed+(s.castTime||0)});
    return true;
  }
  function step(dt){
    for(const u of state.captains){
      if(!u.live||!skill(u))continue;
      if(stunned(u)){
        if(u.actionAt!=null)u.actionAt+=dt;
        if(u.nextMoveAt!=null)u.nextMoveAt+=dt;
        continue;
      }
      // Cooldown tiers retain their different cadence as charge rates.
      const slow=FieldAbilities.skillFor(u,skill(u))?.cooldownRounds>=3;
      gain(u,dt*(slow?3.6:4.8));
      if(value(u)<100||u.energyNext>state.elapsed||casting(u))continue;
      u.energyNext=state.elapsed+.2;
      attempt(u);
    }
  }
  function released(u,s,t,from){
    if(s.id==='C09'){
      state.castQueue=state.castQueue.filter(r=>r.unit!==u);
      u.energyNext=state.elapsed+.4;return;
    }
    if(displaced(s))u.autoMoveLeft=Math.max(0,(u.autoMoveLeft||0)-dist(from,u));
    u.energy=0;
    u.energyPulse=['trap','snare'].includes(s.effect)?{at:state.elapsed,id:s.id}:{at:state.elapsed,id:s.id,x:t.x,y:t.y};
    if(['C01','C04','FB01'].includes(s.id))stun(t,s);
    if(state.matchMode==='training-mock'&&!u.side)u.trainingCasts=(u.trainingCasts||0)+1;
  }
  return {enabled,skill,value,casting,stunned,detail,contact,attempt,step,released,stun,allowed,gain};
})();
