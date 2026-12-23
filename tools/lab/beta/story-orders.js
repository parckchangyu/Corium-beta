// Campaign only. The repeatable opponent supplies its own profile in FieldStudy.
// Admission rounds are ceilings on simultaneous deployments, not free reinforcements.
// Accuracy selects a full plan or a reposition. It never changes a landed hit.
const StoryOrders=(()=>{
  const pacing=[
    {first:5,second:0, accuracy:.53,review:0,near:0, far:0},
    {first:2,second:0, accuracy:.60,review:0,near:0, far:0},
    {first:2,second:9, accuracy:.69,review:4,near:16,far:28},
    {first:1,second:5, accuracy:.81,review:3,near:12,far:24,expand:15},
    {first:1,second:2, accuracy:.94,review:2,near:8, far:20,expand:11}
  ];
  const regions={
    none:    {scout:2,push:7},
    rockfall:{scout:1,push:9},
    vein:    {scout:1,push:10},
    pulse:   {scout:4,push:7}
  };
  // With open ground and no terrain interruptions, the coast has an
  // earlier supply lead. Delay its reinforcements instead of changing income.
  function schedule(mission){
    const common=pacing[mission-1];
    if(state.environment.kind!=='none')return common;
    if(mission===4)return {...common,second:8,expand:0};
    if(mission===5)return {...common,second:3,expand:15};
    return common;
  }
  function profile(base){
    if(state.rival||!campaignSeat(1))return base;
    const mission=missionNumber(state.stageId),step=schedule(mission);
    const first=mission===2?regions[state.environment.kind].scout:step.first;
    const escorts=state.round<first?0:step.second&&state.round>=step.second?2:1;
    return {...base,mission,crew:3,escorts,accuracy:step.accuracy,review:step.review};
  }
  // A near small mine sustains an earlier move to the contested center.
  const nearby=plan=>plan.route.some(lane=>lane.i!==0&&lane.distance<=1);
  function canReroute(plan){
    const {mission}=plan.profile;
    if(mission<3||plan.central)return false;
    const short=nearby(plan);
    const step=schedule(mission);
    return state.round>=(short?step.near:step.far);
  }
  // Observe work already in progress, not a route switch, destination or order.
  // Four further command windows cover an ordinary return trip. Observation
  // belongs to this battle only. Normal schedules resume after it expires.
  function contestCenter(plan){
    const m=plan.profile.mission,round=state.round;
    if(m<2||plan.mode==='bank'||plan.mode==='defend')return;
    const miners=activeTroops(0).filter(t=>t.mode==='mining'&&t.mine===0);
    if(miners.length>=2)state.centralWatch=round+4;
    if(!state.centralWatch||state.centralWatch<round)return;
    const lane=plan.route.find(l=>l.i===0);
    if(!lane)return;
    plan.pressure=true;
    if(plan.mode!=='raid'){plan.mode='contest';plan.target=0}
    // Use ordinary paid deployment slots. Keep the initial small mine open.
    plan.profile.crew=m+1;
    if(m===5&&round>=4&&plan.mode!=='raid')plan.profile.escorts=3;
    if(m<4||lane.blocked||round<(m===4?8:4))return;
    setMineRoute(1,0,true);
    plan.central=true;
  }
  // Mission 2 teaches escorting. React to a cluster at a public mine,
  // never to a player's assignments, future destinations or queued orders.
  function scoutConvoy(plan,raidAt){
    if(state.round<3||plan.mode==='bank'||plan.mode==='defend'||plan.mode==='raid')return;
    const guards=state.captains.filter(u=>u.side===0&&u.live&&!inHomeBerth(u));
    const crew=activeTroops(0),visible=crew.filter(t=>!baseImmune(t));
    // From round seven, an exposed group at the central crossing opens
    // the way to the carrier. A close escort on either face holds the
    // crossing; a lone scout elsewhere still screens its own mine.
    const atCenter=u=>state.mineFaces[0].some(p=>attackDistance(u,p)<=1);
    if(state.round>=raidAt&&!guards.some(atCenter)&&visible.filter(atCenter).length>=2)plan.flank=true;
    let best=1;
    for(const {i,blocked} of plan.route){
      if(blocked)continue;
      const faces=state.mineFaces[i];
      if(guards.some(u=>faces.some(p=>attackDistance(u,p)<=2)))continue;
      const exposed=visible.filter(t=>faces.some(p=>attackDistance(t,p)<=1)).length;
      if(exposed<=best)continue;
      best=exposed;
      plan.target=i;
    }
    if(best<2)return;
    plan.mode='contest';
    plan.pressure=true;
    plan.intercept=true;
    // After the opening, an exposed expansion can draw a second paid
    // responder. No extra income, free deployment, or forced withdrawal.
    // The target lane was already checked above. A guard on a different
    // lane cannot protect this one just by being alive.
    if(state.round>=5&&crew.length>=5)plan.profile.escorts=2;
  }
  // Both garrisons are visible. A patrol pacing the first tile in front
  // of the AI berth still counts as a home guard. The player must actually
  // stay docked. Observe three consecutive windows while losing on ore.
  function breakout(){
    if(state.rival||state.matchMode!=='campaign'||!state.campaignDifficulty)return false;
    if(state.garrisonRound===state.round)return !!state.garrisonPush;
    const player=state.captains.filter(u=>u.live&&u.side===0);
    const ours=state.captains.filter(u=>u.live&&u.side===1);
    const trailing=state.corium[1]<state.corium[0]&&player.length>0&&player.every(u=>inHomeBerth(u));
    const atHome=ours.length>0&&ours.every(u=>inHomeBerth(u)||border(state.site[1]).some(p=>attackDistance(u,p)<=1));
    const previous=state.garrisonRound===state.round-1?state.garrisonWait:0;
    state.garrisonRound=state.round;
    state.garrisonWait=trailing&&atHome?previous+1:0;
    state.garrisonPush=trailing&&(!!state.garrisonPush||state.garrisonWait>=3);
    return state.garrisonPush;
  }
  // Watch only deployed elites on public tiles. A miner's lone escort
  // outside the dock does not count as an assault. Stop defending as soon
  // as the landing party leaves, with no persistent lock on a target.
  function defendDock(plan){
    if(!state.missionStats||state.rival||state.matchMode!=='campaign'||!state.campaignDifficulty)return false;
    const {mission}=plan.profile,home=border(state.site[1]);
    const threats=[];
    for(const u of state.captains){
      if(!u.live||u.side!==0||inHomeBerth(u))continue;
      const aim=home.reduce((a,b)=>dist(u,b)<dist(u,a)?b:a);
      const gap=attackDistance(u,aim);
      if(gap>2)continue;
      threats.push({x:u.x,y:u.y,hp:u.curhp,aim,aboard:gap===0});
    }
    const landed=threats.filter(t=>t.aboard).length;
    // Keep the opening lesson forgiving: two actual landings are needed
    // and the ordinary first deployment time and cap still apply.
    if(mission===1?landed<2:!landed&&threats.length<2)return false;
    plan.dockWatch=threats;
    plan.mode='defend';
    // This changes the cap only. The engine still checks the ordinary
    // hand, funds, free berths and deployment timers before charging.
    if(mission>1){
      const limit=mission===2?2:3;
      const slots=Math.min(limit,threats.length+Number(landed>0));
      plan.profile.escorts=Math.max(plan.profile.escorts,slots);
    }
    return true;
  }
  // A shot at an empty berth is a normal prediction. The attacker can
  // feint, change lanes, or stop short and leave it empty. Occupied berths
  // take priority. Never stand in our own berth to shoot.
  function coverDock(cp,threats,routes){
    const claimed=new Set(state.captains.filter(u=>u.live&&u.side===cp.side&&u!==cp)
      .map(u=>cellKey(u.route.at(-1)||u)));
    let best=-Infinity,chosen;
    for(const path of routes.values()){
      const at=path.at(-1)||cp;
      if(inOrderBerth(cp,at)||claimed.has(cellKey(at)))continue;
      for(const t of threats){
        const ready=canReserveAttack(cp,at,t.aim,false);
        const score=(ready?18:0)+(t.aboard?13:0)-t.hp*.012-path.length*.17-
          attackDistance(at,t.aim)*1.5-(RegionEnvironment.inside(at)?4:0);
        if(score<=best)continue;
        const to=ready?t.aim:canReserveAttack(cp,at,t,false)?{x:t.x,y:t.y}:null;
        best=score;
        chosen={path,attack:to?{kind:'cover',to}:null};
      }
    }
    return chosen;
  }
  function orders(plan){
    const {mission}=plan.profile;
    if(!mission)return plan;
    if(breakout()){
      plan.breakout=true;
      state.pressureStart??=state.round;
      // Give a sortie three rounds to close the gap. If the player remains
      // ahead and docked, threaten the carrier from round 10 onward.
      if(state.round>=state.pressureStart+3&&state.round>=10&&plan.mode!=='defend')plan.mode='raid';
    }else state.pressureStart=null;
    if(defendDock(plan))return plan;
    if(mission===1){
      const home=state.mineSelection[1];
      plan.route.sort((a,b)=>Number(home[b.i])-Number(home[a.i]));
    }
    contestCenter(plan);
    // Do not let the two opening missions reward unattended harvesting.
    if(mission<3){
      const raidAt=mission===1?10:7;
      if(mission===2)scoutConvoy(plan,raidAt);
      // A deployed starter prevents the automatic raid. A prolonged
      // losing standoff can still trigger the conditional sortie above.
      const guarded=state.captains.some(u=>u.side===0&&u.live&&(mission===1||!inHomeBerth(u)));
      const standoff=mission===1&&plan.breakout&&plan.mode==='raid';
      if(state.round>=raidAt&&(plan.flank||!guarded||standoff)){
        plan.mode='raid';
        // Allow a second paid sortie four rounds after raids unlock.
        if(state.round>=raidAt+4)plan.profile.escorts=2;
      }
      return plan;
    }
    const {expand}=schedule(mission);
    if(!plan.pressure&&expand&&state.round>=expand&&nearby(plan))plan.profile.crew=4;
    if(plan.mode!=='contest'||plan.central)return plan;
    // Only public terrain and occupied cells inform the escort objective.
    const {environment:env,round}=state;
    if(env.kind==='none'&&mission===3)plan.target=0;
    if(env.kind==='rockfall'&&round%env.rules.period===0){
      const clear=plan.route.find(lane=>!lane.blocked);
      if(clear)plan.target=clear.i;
    }
    if(env.kind==='vein')plan.target=mission===5&&round%env.rules.period===0?env.next:env.current;
    if(env.kind==='pulse'&&env.warning){
      const safe=plan.route.find(lane=>!lane.blocked&&
        !state.mineFaces[lane.i].some(tile=>RegionEnvironment.inside(tile)));
      if(safe)plan.target=safe.i;
    }
    return plan;
  }
  function forUnit(plan,index){
    // One independent flanker. Keep the other escort at the mine.
    if(plan.profile.mission!==5||index!==0||plan.mode!=='contest')return plan;
    const since=state.round-regions[state.environment.kind].push;
    return since>=0&&since%6<2?{...plan,mode:'raid'}:plan;
  }
  return {profile,orders,canReroute,forUnit,coverDock};
})();
