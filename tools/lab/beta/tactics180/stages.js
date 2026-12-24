// The five missions in each region share a teaching goal. Secondary
// preferences vary by terrain. The order is also used in mission intel.
const StageTactics=(()=>{
  const names=['수송 호위','화물 차단','광산 선점','부상병 추격','협공'];
  const secondary=[
    [2,0,4,1,3],
    [4,2,3,0,1],
    [1,3,0,4,2],
    [3,4,1,2,0]
  ];
  function styles(stage){
    const primary=(stage-1)%5;
    return [primary,secondary[Math.floor((stage-1)/5)]?.[primary]];
  }
  function label(stage){
    return styles(stage).map(i=>names[i]).join(' · ');
  }
  function preference(s,cp,plan,allies,partners,miners,distances){
    if(s.matchMode!=='campaign'||!s.campaignDifficulty||s.rival||cp.side!==1||
      !plan?.profile?.mission||plan.pressure||plan.dockWatch||plan.intercept||plan.breakout||
      ['raid','defend','bank'].includes(plan.mode)||!Number.isInteger(s.stageId)||s.stageId<1||s.stageId>20)return null;
    const [primary,secondary]=styles(s.stageId);
    const loaded=allies.filter(t=>t.carry>0);
    const convoy=loaded.length?loaded:allies;
    const cargo=miners.filter(t=>t.carry>0);
    // Only public occupied cells, carried ore, visible health and distance
    // to a working face of the existing objective. No new attack or route.
    function fit(kind,at,attack){
      switch(kind){
        case 0:return Number(convoy.some(u=>dist(u,at)===1));
        case 1:return Number(attack?.kind==='suppress'&&cargo.some(u=>!dist(u,attack.to)));
        case 2:{
          const d=distances[cellKey(at)];
          return d===0?1:d===1?.5:0;
        }
        case 3:{
          const t=attack?.target;
          return t?.id&&t.hp>0?Math.max(0,1-t.curhp/t.hp):0;
        }
        case 4:{
          const t=attack?.target;
          return Number(!!t&&partners.some(u=>!inHomeBerth(u)&&
            basicAttackInRange(u,t,FieldAbilities.stat(u,'rng'))&&basicAttackSight(u,t)));
        }
      }
      return 0;
    }
    return (at,attack,exposed)=>exposed>1||attack?.kind==='carrier'?0:
      .9*fit(primary,at,attack)+.35*fit(secondary,at,attack);
  }
  return {label,preference};
})();
