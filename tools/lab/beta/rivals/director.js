// The existing policy chooses its opening before we build the opponent.
// This is blind to the player's deck and orders. Later tactical pivots and
// terrain rules still belong to FieldStudy and RegionEnvironment.
const RivalDirector=(()=>{
  const names={
    union:['전진 보급대','강철 교두보','돌격 공병대','방패 호송단'],
    black_comet:['밀수 선단','광맥 약탈단','갑판 습격대','화물 경비대'],
    astra:['새싹 원정대','뿌리 방벽','가시 사냥단','생명의 수호자'],
    monarch:['정찰 기병대','은빛 창진','왕실 결사대','계승 근위대']
  };
  const weights=[
    {지원:6,돌격:4,제어:3},
    {제어:6,수호:5,저격:4},
    {돌격:6,화력:5,저격:3},
    {수호:6,지원:5,제어:3}
  ];
  const affinity={
    union:['수호','화력'],black_comet:['돌격','제어'],
    astra:['지원','제어'],monarch:['돌격','저격']
  };
  // A fraction of opponents deliberately field a pair from the squad guide.
  // The captain still comes from the full faction, and no skill is added here.
  const pairings={
    union:[['FU02','FU04'],['FU01','FU03'],['FU05','돌격'],['FU02','SU02']],
    black_comet:[['FB03','C05'],['SB02','FB01'],['FB04','C01'],['FB05','FB01']],
    astra:[['FA04','FA03'],['FA01','SA02'],['FA05','C04'],['FA01','수호']],
    monarch:[['FM05','FM02'],['FM01','FM02'],['FM03','FM04'],['FM02','SM01']]
  };
  const fits=(unit,key)=>unit.role===key||unit.activeSkills?.includes(key);
  function title(team,choice){return names[team]?.[choice]||FieldStudy.labels[choice]}
  function formation(team,choice,random=Math.random){
    let pool=FactionRegistry.roster(team).slice();
    const picked=[],pair=random()<.42?pairings[team]?.[choice]:null;
    while(picked.length<DECK_SIZE){
      const range=unit=>unit.rng===1;
      const last=picked.length===DECK_SIZE-1;
      const needed=last&&picked.every(u=>range(u)===range(picked[0]));
      let options=pool.filter(u=>!needed||range(u)!==range(picked[0]));
      if(!options.length)options=pool;
      if(pair&&picked.length>0&&picked.length<=2){
        const a=picked.find(u=>fits(u,pair[0]));
        const b=picked.find(u=>u!==a&&fits(u,pair[1]));
        if(!a||!b){
          const key=a?pair[1]:pair[0],partners=options.filter(u=>fits(u,key));
          if(partners.length)options=partners;
        }
      }
      const scores=options.map(u=>{
        const repeats=picked.filter(p=>p.role===u.role).length;
        const fit=weights[choice]?.[u.role]??1;
        const trait=affinity[team]?.includes(u.role)?1.45:1;
        const pace=choice===0&&u.cost<=170||choice===2&&u.mov>=4?1.6:1;
        return fit*trait*pace/(1+repeats*repeats*2);
      });
      let roll=random()*scores.reduce((a,b)=>a+b,0);
      const next=options[scores.findIndex(weight=>(roll-=weight)<=0)]||options.at(-1);
      picked.push(next);
      pool=pool.filter(u=>u.id!==next.id);
    }
    return picked.map(u=>u.id);
  }
  const drawSeed=()=>Math.floor(Math.random()*4294967296);
  function stream(seed){
    let value=seed>>>0;
    return ()=>((value=(Math.imul(value,1664525)+1013904223)>>>0)/4294967296);
  }
  // Only store initial seeds, never callables, in a resumable field checkpoint.
  // Each new attempt gets a fresh receipt and resolves AI actions on the live board.
  function seed(){
    return {home:Math.floor(Math.random()*4),terrain:drawSeed(),hands:[drawSeed(),drawSeed()]};
  }
  function settings(keys){
    const {home,terrain,hands}=keys;
    return {sites:[home,(home+2)%4],environmentSeed:terrain,deckRandom:hands.map(stream)};
  }
  function begin(options,keys=seed(),prior=null){
    start({...options,...settings(keys),encounter:{keys,prior}});
  }
  function score(s){
    return {round:s.round,winner:s.winner,ore:Math.round(s.corium[0]-s.corium[1]),
      hull:Math.round(s.carrierHP[0]),rich:Math.round(s.richDeposits[0]),squad:s.squadIds[0].slice()};
  }
  const same=(a,b)=>a.length===b.length&&a.every((item,i)=>item===b[i]);
  function current(s){
    const a=s?.attempt;
    return !!(s===state&&menu==='result'&&s.matchMode==='campaign'&&s.phase==='ended'&&s.encounter?.keys&&
      a&&!a.test&&a.profile===activeProfile&&a.epoch===profileData.rewardBook.epoch&&a.faction===prefFaction&&
      !!a.fragmentsOnly===!!profileData.master&&s.teams[0]===prefFaction&&
      (s.rival||accessStage(s.stageId)&&same(s.squadIds[1],CampaignMissions.plan(s.stageId,s.teams[1]).deck)));
  }
  function canRepeat(s){return current(s)&&same(deck,s.squadIds[0])&&!joiningAI&&canLaunch()}
  function repeat(s,next=s.squadIds[0]){
    if(!current(s)||!same(deck,next)||!canLaunch()||joiningAI)return false;
    const teams=s.teams.slice(),enemyDeck=s.squadIds[1].slice();
    const options=s.rival?{arenaLayout:s.stageId,rival:{...s.rival,picks:s.rival.picks.slice()}}:{campaignMission:true};
    arenaOpen=!!s.rival;
    if(arenaOpen)arenaRegion=Math.floor((s.stageId-1)/5);
    else stage=s.stageId;
    showMenu('stages');
    begin({mode:'campaign',teams,enemyDeck,...options},s.encounter.keys,score(s));
    if(state===s)return false;
    BattleCinema.begin('launch');
    $('fieldName').textContent=s.rival?'AI 대전 · '+sectorFor(s.stageId).name:missionTitle(s.stageId);
    return true;
  }
  return {title,formation,seed,settings,begin,score,current,canRepeat,repeat};
})();
