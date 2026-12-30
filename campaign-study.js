const element={classList:{add(){},remove(){}},style:{},getContext(){return {}},addEventListener(){}};
  const document={getElementById:()=>element},window={};
  function renderMenu(){} function updateHUD(){} function uiSound(){}
  function seeded(seed){
  return ()=>{
    let n=seed+=0x6D2B79F5;
    n=Math.imul(n^n>>>15,n|1);
    n^=n+Math.imul(n^n>>>7,n|61);
    return ((n^n>>>14)>>>0)/4294967296;
  };
}
  function driveMatch(options) {
  let study,originalAIplan,allowPlanning=false;
  const originalRandom=Math.random;
  Math.random=seeded(options.seed);
  try{
    mute=true;prefFaction=options.teams[0];deck=options.decks[0].slice(0,typeof DECK_SIZE==='number'?DECK_SIZE:8);stage=options.stage;
    study=options.eliteStudy&&typeof settleHits==='function'&&typeof FieldAbilities!=='undefined'?installEliteObserver():null;
    const launch=typeof startBase==='function'?startBase:start;
    launch({campaignMission:options.campaignDifficulty===true,environmentSeed:options.seed,skillSides:[0,1],teams:options.teams,economy:options.economy,campaignDifficulty:options.campaignDifficulty??false,tacticalStudy:options.tacticalStudy,enemyDeck:options.decks[1],sites:options.sites,deckRandom:options.deckSeeds.map(seeded)});
    if(options.studyOpening){
      // Controlled three-unit lineup. Keep the normal hand/library partition and pay live costs.
      for(const side of [0,1]){
        const hand=side?state.enemyHand:state.hand,library=side?state.enemyLibrary:state.library;
        state.corium[side]=1500;
        for(const id of options.decks[side].slice(0,3)){
          const berth=border(state.site[side]).find(cell=>deploymentCell(side,cell));
          if(!berth||state.captains.filter(c=>c.side===side&&c.live).length>=3)break;
          if(!hand.includes(id)){
            const at=library.indexOf(id);if(at<0)continue;
            library.splice(at,1);hand.push(id);
          }
          if(!deployElite(side,id,berth))throw Error('Invalid study opening '+id);
        }
      }
    }
    // Keep the real engine's command clock and all continuous mining/combat ticks.
    // Only the LAB controller's decision timing changes; live players still ready early.
    const requested=options.commandSeconds??CFG.command;
    if(!Number.isInteger(requested)||requested<4||requested>CFG.command)throw Error('Invalid LAB command duration');
    const commandSeconds=Math.min(CFG.command,requested);
    const commandThreshold=CFG.command-commandSeconds+BATTLE_STEP+1e-8;
    if(commandSeconds>4){
      originalAIplan=AIplan;
      AIplan=function(...args){if(allowPlanning)return originalAIplan(...args)};
    }
    const commandWindows={completed:0,minSeconds:null,maxSeconds:null};
    let commandTicks=0;
    const snapshots=[];
    function checkpoint(tickIndex){
      const summary=[tickIndex,state.phase,state.round,state.left,state.elapsed,state.winner,state.corium,state.site,state.spawns,
        state.upgrades,state.hand,state.enemyHand,state.library,state.enemyLibrary,state.ready,
        state.captains.map(u=>[u.id,u.side,u.x,u.y,u.curhp,u.live,u.order?.kind,u.order?.target?.id,u.order?.to,u.guard,...(u.route?[u.route,u.walkIndex,u.shotsFired]:[])]),
        state.troops.map(t=>[t.side,t.x,t.y,t.hp,t.carry,t.mine,t.progress,t.move,t.mode]),state.events];
      if(state.environment)summary.push(state.environment.seed,state.environment.current,state.environment.warning,state.environment.rocks.map(r=>[r.x,r.y,r.hp]),state.carrierHP);
      if(state.mineNextSide)summary.push(state.mineNextSide,state.troops.filter(t=>t.mode==='waiting').map(t=>[t.side,t.serial,t.waitAt]),
        state.captains.map(c=>[c.walkSlots,c.order?.target?.serial]));
      if(state.mineWorkers)summary.push(state.captains.map(c=>[c.walkSlots,c.order?.target?.serial]));
      if(state.nextStep!=null&&state.captains.some(c=>c.motion))summary.push(state.nextStep,state.repairing,
        state.captains.map(c=>{const m=c.motion;return m&&[m.start,m.goal,m.path,m.actual,m.remaining,m.status,m.arrived,
          m.adjusted,m.failure,[...m.banned],m.replans,m.waits,c.waitLeft,c.waitSince,c.attackClosed]}));
      if(state.captains.some(c=>c.counterAttackers))summary.push(state.captains.map(c=>[c.counterFocus?.serial,
        [...(c.counterAttackers||[])].map(t=>t.serial).sort((a,b)=>a-b),c.lastCounterAt]));
      if(state.withdrawals?.some(side=>Object.keys(side).length))summary.push(state.withdrawals);
      if(state.redeployRound?.some(locks=>Object.keys(locks).length))summary.push(state.redeployRound);
      if(state.economy?.tactics)summary.push(state.captains.map(c=>[c.order,c.intercepts,[...(c.watch||[])].map(FieldAbilities.key)]));
      if(state.captains.some(c=>c.nextGuardAt!=null))summary.push(state.captains.map(c=>[c.nextGuardAt,c.guardFocus&&FieldAbilities.key(c.guardFocus)]));
      if(state.cooldowns)summary.push(state.teams,state.cooldowns,state.passiveMetrics,state.captains.map(u=>[u.lastResonance,u.teamBonus]));
      if(state.skillMetrics)summary.push(state.skillMetrics,state.zones.map(z=>[z.s.id,z.x,z.y,z.until,...(z.expiresRound!=null?[z.expiresRound,z.createdAt]:[])]),state.captains.map(u=>u.activeEffects));
      if(typeof currentCommand==='function')summary.push(state.captains.map(u=>[
        u.commands,u.actionIndex,u.actionAt,u.skillStarted,
        Object.entries(u.skillTargets||{}).map(([key,t])=>[key,t.x,t.y,t.deployment??t.serial])
      ]));
      const bytes=JSON.stringify(summary);let hash=2166136261;
      for(let i=0;i<bytes.length;i++)hash=Math.imul(hash^bytes.charCodeAt(i),16777619);
      snapshots.push([tickIndex,(hash>>>0).toString(16).padStart(8,'0')]);
    }
    // Controlled economic trials use identical spending policies except for buying elites.
    // Each decision uses the live prices, capacity, legal berths and existing tactical AI.
    function economicOrders(side,policy){
      if(state.ready[side])return;
      const crew=()=>activeTroops(side).length,up=state.upgrades[side];
      const elites=()=>state.captains.filter(c=>c.live&&c.side===side);
      const funds=()=>state.corium[side],recruit=state.economy.recruitCost;
      if(crew()<2)produceTrooper(side);
      if(policy==='combined'){
        const hand=side?state.enemyHand:state.hand;
        const available=hand.filter(id=>canRedeploy(side,id)).sort((a,b)=>(typeof deployCost==='function'?deployCost(side,a)-deployCost(side,b):unitById(a).cost-unitById(b).cost)||a.localeCompare(b));
        const berth=border(state.site[side]).find(p=>deploymentCell(side,p));
        if(elites().length<2&&available.length&&berth)deployElite(side,available[0],berth);
        for(const cp of elites().sort((a,b)=>a.id.localeCompare(b.id)))orderEliteAI(cp,true);
        if(!elites().length&&available.length){state.ready[side]=true;return}
      }
      if(options.investment==='bank'){
        // A lean opening stops spending once ore starts to accumulate.
        if(crew()<3||state.round<=3&&crew()<5)produceTrooper(side);
        if(state.round<=6&&up[1]<2&&funds()>=troopUpgradePrice(side,1)+recruit)applyTrooperUpgrade(side,1);
        if(state.round<=5&&up[0]<1&&funds()>=troopUpgradePrice(side,0)+recruit)applyTrooperUpgrade(side,0);
        state.ready[side]=true;return;
      }
      const military=options.investment==='combat',maxCrew=military?8:10;
      if(funds()<CFG.goal*.70){
        if(crew()<Math.min(5,troopCapacity(side)))produceTrooper(side);
        const levels=military?[4,2]:[2,4];
        const preference=military?[0,1]:[1,0];
        for(const i of preference)if(up[i]<levels[i]&&funds()>=troopUpgradePrice(side,i)+recruit)applyTrooperUpgrade(side,i);
        if(crew()>=troopCapacity(side)&&crew()<maxCrew&&funds()>=(troopUpgradePrice(side,2)??Infinity)+recruit)applyTrooperUpgrade(side,2);
        if(crew()<maxCrew)produceTrooper(side);
      }
      state.ready[side]=true;
    }
    function pickOrders(side){
      if(options.commanders&&options.commanders[side]!=='campaign'){economicOrders(side,options.commanders[side]);return}
      if(typeof orderEliteAI==='function'){
        AIplan(side,options.policy!=='campaign-ai');return;
      }
      AIplan(side);
      if(options.policy==='campaign-ai')return;
      // Supply interdiction is a second scripted play style, issuing the same legal orders as a touch user.
      const friend=state.captains.filter(c=>c.live&&c.side===side),foes=state.captains.filter(c=>c.live&&c.side!==side);
      for(const c of friend){
        const foe=foes.slice().sort((a,b)=>dist(c,a)-dist(c,b))[0];
        if(foe&&dist(c,foe)<=c.rng){c.order={kind:'attack',target:foe,move:null};continue}
        const miner=state.troops.filter(t=>t.hp>0&&t.side!==side&&(typeof findGuardTarget==='function'?attackDistance(c,t)===1:typeof guardEntries==='function'?dist(c,t)===1:dist(c,t)<=c.rng))
          .sort((a,b)=>b.carry-a.carry||a.hp-b.hp)[0];
        if(miner){c.order=typeof findGuardTarget==='function'||typeof guardEntries==='function'?{kind:'guard'}:{kind:'guard',to:{x:miner.x,y:miner.y}};continue}
        const mine=state.mines[(friend.indexOf(c)+state.round)%state.mines.length];
        const goal=foe||neighbors(...mine).filter(p=>valid(p.x,p.y)).sort((a,b)=>dist(c,a)-dist(c,b))[0];
        if(!goal)continue;
        let to={x:c.x,y:c.y};
        for(let step=0;step<c.mov;step++){
          const next=shortest(to,goal);
          if(!next||state.captains.some(u=>u.live&&u.x===next.x&&u.y===next.y))break;
          to=next;
          if(foe&&dist(to,foe)<=c.rng)break;
        }
        if(dist(c,to)>0)c.order={kind:'move',to};
      }
    }
    const scriptedGuardian=state.captains.some(u=>u.boss);
    checkpoint(0);
    const maxTicks=Math.ceil(options.maxSeconds/BATTLE_STEP);
    let ticks=0;
    while(state.winner===null && ticks<maxTicks){
      const wasCommand=state.phase==='command';
      if(wasCommand&&state.left<=commandThreshold){
        allowPlanning=true;
        try{pickOrders(options.firstSide);pickOrders(1-options.firstSide)}finally{allowPlanning=false}
      }
      tick(BATTLE_STEP);ticks++;
      if(wasCommand){
        commandTicks++;
        if(state.phase==='action'){
          const seconds=Math.round(commandTicks*BATTLE_STEP*1000)/1000;
          commandWindows.completed++;
          commandWindows.minSeconds=commandWindows.minSeconds==null?seconds:Math.min(commandWindows.minSeconds,seconds);
          commandWindows.maxSeconds=commandWindows.maxSeconds==null?seconds:Math.max(commandWindows.maxSeconds,seconds);
          commandTicks=0;
        }
      }
      if(ticks===120||ticks===600)checkpoint(ticks);
    }
    checkpoint(ticks);
    const reached=state.corium.map(n=>n>=CFG.goal);
    const timeout=state.winner===null||(!state.endReason&&!reached[0]&&!reached[1]);
    const draw=state.winner===2||(!state.endReason&&!timeout&&reached[0]&&reached[1]&&state.corium[0]===state.corium[1]);
    const outcome=timeout?'timeout':draw?'draw':state.winner===0?'win':'loss';
    return {commandSeconds,commandWindows,outcome,scriptedGuardian,winner:timeout||draw?null:state.winner,engineWinner:state.winner,
      reason:state.endReason||(state.winner===null?'time-budget':timeout?'round-limit':draw?'simultaneous-equal-goal':'ore-goal'),
      ...(options.commanders?{investment:state.upgrades.map(a=>a.slice()),crewBought:state.spawns.map(n=>n-3),
        eliteCounts:[0,1].map(side=>state.captains.filter(c=>c.side===side&&!c.boss).length)}:{}),
      ...(state.carrierHP?{carrierHP:state.carrierHP.slice()}:{}),
      ...(state.skillMetrics?{skills:state.skillMetrics}:{}),
      ...(study?{study:study.result()}:{}),
      snapshots,round:state.round,seconds:ticks*BATTLE_STEP,corium:state.corium.slice(),deployed:state.captains.map(c=>c.id),
      ...(state.tacticalStats?{tactics:state.tacticalStats}:{}),
      ...(state.passiveMetrics?{passives:state.passiveMetrics,
        survival:state.captains.map(c=>({id:c.id,role:c.role,seconds:(c.removedAt??state.elapsed)-c.deployedAt})),
        deposits:state.deposits||[0,0],lostCargo:state.lostCargo||0}:{}),
      engineVersion:state.engineVersion,balanceVersion:state.balanceVersion};
  }finally{if(originalAIplan)AIplan=originalAIplan;study?.restore();Math.random=originalRandom}
}
globalThis.CORIUM_RELEASE=Object.freeze({"economy":{"skills":{"C01":{"range":1,"radius":0,"power":1.2,"duration":0,"castTime":0.25,"cooldownRounds":3},"C03":{"range":2,"radius":0,"power":0,"duration":0,"castTime":0.1,"cooldownRounds":2},"C04":{"range":1,"radius":0,"power":0,"duration":0,"castTime":0.15,"cooldownRounds":2},"C05":{"range":3,"radius":0,"power":0,"duration":5,"castTime":0.15,"cooldownRounds":2},"C07":{"range":0,"radius":0,"power":0.85,"duration":4,"castTime":0.15,"cooldownRounds":2},"C08":{"range":0,"radius":0,"power":0.5,"duration":1,"castTime":0.15,"cooldownRounds":2},"FU01":{"range":3,"radius":0,"power":0.2,"duration":4,"castTime":0.25,"cooldownRounds":2},"FU02":{"range":0,"radius":1,"power":0.22,"duration":4,"castTime":0.15,"cooldownRounds":2},"FB01":{"range":3,"radius":0,"power":0,"duration":0,"castTime":0.25,"cooldownRounds":2},"FB02":{"range":3,"radius":1,"power":0.85,"duration":0.8,"castTime":0.2,"cooldownRounds":2},"FA01":{"range":3,"radius":1,"power":0.27,"duration":3,"castTime":0.25,"cooldownRounds":2},"FA02":{"range":3,"radius":0,"power":0,"duration":2,"castTime":0.25,"cooldownRounds":2},"SU01":{"range":5,"radius":1,"power":1.25,"duration":1.1,"castTime":0.35,"cooldownRounds":3},"SU02":{"range":3,"radius":0,"power":0,"duration":0,"castTime":0.3,"cooldownRounds":3},"SB01":{"range":0,"radius":0,"power":0.55,"duration":4,"castTime":0.15,"cooldownRounds":2},"SB02":{"range":2,"radius":0,"power":1.3,"duration":8,"castTime":0.25,"cooldownRounds":2},"SA01":{"range":2,"radius":0,"power":0.8,"duration":0,"castTime":0.25,"cooldownRounds":2},"SA02":{"range":3,"radius":0,"power":0,"duration":0,"castTime":0.2,"cooldownRounds":2},"C09":{"range":1,"radius":0,"power":0,"duration":0,"castTime":0,"cooldownRounds":3},"FU03":{"range":3,"radius":0,"power":0.85,"duration":0,"castTime":0.22,"cooldownRounds":2},"FU04":{"range":3,"radius":0,"power":0.54,"duration":3,"castTime":0.15,"cooldownRounds":3},"FB03":{"range":2,"radius":0,"power":0.5,"duration":0,"castTime":0.2,"cooldownRounds":3},"FB04":{"range":1,"radius":0,"power":0.68,"duration":4,"castTime":0.2,"cooldownRounds":2},"FA03":{"range":3,"radius":0,"power":0.56,"duration":0,"castTime":0.18,"cooldownRounds":2},"FA04":{"range":0,"radius":2,"power":0.68,"duration":0,"castTime":0.25,"cooldownRounds":3},"FM03":{"range":3,"radius":0,"power":0,"duration":0,"castTime":0.18,"cooldownRounds":3},"FM04":{"range":1,"radius":0,"power":0.76,"duration":0,"castTime":0.16,"cooldownRounds":2},"FU05":{"range":3,"radius":1,"power":0,"duration":0.6,"castTime":0.2,"cooldownRounds":3},"FB05":{"range":3,"radius":1,"power":0.6,"duration":1.5,"castTime":0.25,"cooldownRounds":3},"FA05":{"range":3,"radius":0,"power":0.65,"duration":8,"castTime":0.15,"cooldownRounds":3},"FM05":{"range":2,"radius":1,"power":0.55,"duration":0,"castTime":0.15,"cooldownRounds":3}},"recruitCost":50,"mineCrowdingPercent":10,"deliveryHealPercent":30,"trooperCombat":{"hpPerLevel":3,"contactDamage":16,"eliteDamageTakenPercent":100,"attackPercent":60},"rolePassives":{"sacrifice":1,"splash":0.25,"suppression":1,"aid":0.03},"tactics":{"hit":1,"predicted":2,"graze":0.5,"intercept":0.3,"evade":0,"guardRange":1,"guardUses":1,"steelwing":1},"capacity":[3,5,7,9,11,13,15,17,19,21],"expansionCost":[150,200,270,370,500,670,910,1230,1650],"factions":{"union":{"perAlly":0.3,"maxBonus":0.5},"black_comet":{"cargoRate":0.8},"astra":{"healRate":0.04},"monarch":{"stride":10,"inherit":20}},"strategies":{"union":{"formation":1.25},"black_comet":{"cargo":2.4},"astra":{"survival":2},"monarch":{}},"environment":{"rockfall":{"period":3,"count":1,"hits":1,"max":7},"vein":{"period":3,"multiplier":2},"pulse":{"period":3,"size":2,"damage":30}},"carrierHP":800},"engineVersion":"1.798","balanceVersion":"c5f1dd9c89d9eba168bce94a88c776c7296435fb95ec0de9051bd12613ae4b28"});
const UNITS = [
  {
    "id": "U01",
    "name": "존 머서",
    "faction": "union",
    "role": "수호",
    "attack_type": "근접",
    "hp": 440,
    "atk": 85,
    "rng": 1,
    "mov": 2,
    "spd": 124,
    "defense": 0.35,
    "cost": 190,
    "art": "짙은 파랑 규격 중장갑을 입은 48세의 거구 남성 병사. 밝고 따뜻한 피부, 회녹색 눈, 회갈색 짧은 머리와 수염을 가진 인물이며 헬멧의 좁은 창과 열린 턱 부분에서 얼굴 일부가 보인다. 대형 직사각 방패와 낮게 벌린 다리로 단단한 실루엣을 만들고, 배선과 식별 번호는 정돈된 군용 규격으로 표현한다.",
    "personalPassives": [
      "brace"
    ],
    "activeSkills": [
      "C09",
      "C04",
      "FU04"
    ],
    "growthModifiers": {},
    "specialty": "방패 교두보",
    "tactics": "좁은 길을 먼저 점거해 뒤쪽 사수를 지킨다",
    "weakness": "먼 사격에 대응하기 어렵다"
  },
  {
    "id": "U02",
    "name": "아다 오코예",
    "faction": "union",
    "role": "수호",
    "attack_type": "근접",
    "hp": 410,
    "atk": 90,
    "rng": 1,
    "mov": 4,
    "spd": 152,
    "defense": 0.32,
    "cost": 195,
    "art": "파란 군용 장갑과 정돈된 검정 내피를 착용한 33세의 탄탄한 여성 병사. 깊은 갈색 피부와 짧은 검은 곱슬머리, 짙은 갈색 눈이 개방형 헬멧 사이로 드러난다. 넓은 전완 방호 투사기를 아군 쪽으로 겨누고 장비는 기능에 따라 배치한 정식 보급품으로 표현한다.",
    "personalPassives": [
      "shell"
    ],
    "activeSkills": [
      "C09",
      "C07",
      "FU02"
    ],
    "growthModifiers": {},
    "specialty": "기동 호위",
    "tactics": "운반대와 같은 길로 전진해 엄호막을 씌운다",
    "weakness": "단독 공격력이 낮다"
  },
  {
    "id": "U03",
    "name": "서진혁",
    "faction": "union",
    "role": "수호",
    "attack_type": "근접",
    "hp": 435,
    "atk": 98,
    "rng": 1,
    "mov": 3,
    "spd": 164,
    "defense": 0.34,
    "cost": 185,
    "art": "두꺼운 파란 목 보호대와 사각 팔 장갑을 갖춘 55세의 한국 출신 남성 병사. 햇볕에 그을린 피부와 회색이 섞인 짧은 검은 머리, 짙은 갈색 눈을 가진 얼굴을 헬멧 없이 보여준다. 낮고 단단한 자세로 양손 제압봉을 들고 가슴과 허벅지에는 동일 규격의 군용 잠금장치를 반복한다.",
    "personalPassives": [],
    "activeSkills": [
      "C09",
      "C04"
    ],
    "growthModifiers": {},
    "specialty": "근접 순찰",
    "tactics": "초반에 제압봉을 광산 입구에 세워 반복 접촉을 받는다",
    "weakness": "후열에 개입하기 어렵다"
  },
  {
    "id": "U04",
    "name": "나디아 누르",
    "faction": "union",
    "role": "수호",
    "attack_type": "원거리",
    "hp": 450,
    "atk": 102,
    "rng": 2,
    "mov": 2,
    "spd": 136,
    "defense": 0.3,
    "cost": 195,
    "art": "파란색과 짙은 회색 방폭 장갑을 입은 키 큰 37세 여성 병사. 투명한 헬멧 앞면으로 밝은 올리브빛 피부와 짧은 검은 곱슬머리, 갈녹색 눈이 보인다. 등의 규격 방열판은 부채꼴 실루엣을 만들고 한 손의 방호 투사기를 바닥으로 향하게 한다.",
    "personalPassives": [
      "shell"
    ],
    "activeSkills": [
      "C09",
      "C05",
      "FU02"
    ],
    "growthModifiers": {},
    "specialty": "방폭 전초",
    "tactics": "방열판을 앞세워 원거리 적과 광산 사이에 선다",
    "weakness": "근접 돌파에는 장갑 이점이 줄어든다"
  },
  {
    "id": "U05",
    "name": "루카스 리마",
    "faction": "union",
    "role": "돌격",
    "attack_type": "근접",
    "hp": 270,
    "atk": 118,
    "rng": 1,
    "mov": 3,
    "spd": 215,
    "defense": 0.17,
    "cost": 195,
    "art": "파란 돌파 장갑을 입은 29세의 근육질 남성 병사. 따뜻한 갈색 피부와 짧은 검은 곱슬머리, 갈색 눈을 가진 인물로 부분 개방한 바이저에서 얼굴 일부가 드러난다. 오른쪽 전완의 긴 군용 충격 주먹과 반대손의 작은 방패를 앞으로 밀며 정식 보급 장비의 단단한 연결 구조를 보여준다.",
    "personalPassives": [
      "drill"
    ],
    "activeSkills": [
      "C09",
      "C01"
    ],
    "growthModifiers": {},
    "specialty": "대장갑 돌파",
    "tactics": "충격 주먹으로 수호의 두꺼운 장갑을 공략한다",
    "weakness": "연약한 운반대에는 파쇄 보너스가 없다"
  },
  {
    "id": "U06",
    "name": "후지타 나오",
    "faction": "union",
    "role": "돌격",
    "attack_type": "근접",
    "hp": 245,
    "atk": 130,
    "rng": 1,
    "mov": 4,
    "spd": 239,
    "defense": 0.12,
    "cost": 165,
    "art": "밝은 파란 장갑 조각을 경량 군복 위에 착용한 26세의 작은 여성 정찰 병사. 밝은 베이지색 피부와 짧은 검은 직모, 짙은 갈색 눈이 낮은 개방형 헬멧 아래 보인다. 몸 가까이 쌍날을 역수로 들고 표준 파우치와 매끈한 군용 연결부를 사용한다.",
    "personalPassives": [],
    "activeSkills": [
      "C09",
      "C03"
    ],
    "growthModifiers": {},
    "specialty": "쌍날 정찰",
    "tactics": "값싼 출격과 긴 이동으로 빈 광산을 선점한다",
    "weakness": "집중 공격을 버티기 어렵다"
  },
  {
    "id": "U07",
    "name": "아르준 메논",
    "faction": "union",
    "role": "돌격",
    "attack_type": "근접",
    "hp": 285,
    "atk": 113,
    "rng": 1,
    "mov": 3,
    "spd": 170,
    "defense": 0.19,
    "cost": 205,
    "art": "작은 키와 단단한 하체를 가진 31세 남성이 파란 군용 추진 부츠와 무릎 장갑을 착용한다. 중간 갈색 피부, 짧은 검은 머리와 콧수염, 짙은 갈색 눈이 개방형 헬멧 아래 드러난다. 굵은 해머를 양손으로 들고 착지 직후의 낮은 자세를 취하며 하체 노즐은 규격 부품으로 정돈한다.",
    "personalPassives": [
      "charge"
    ],
    "activeSkills": [
      "C09",
      "C01"
    ],
    "growthModifiers": {},
    "specialty": "해머 돌입",
    "tactics": "두 칸 이상 달릴 통로를 잡고 사선 밖에서 돌입한다",
    "weakness": "제자리 교전에서 충격 보너스가 끊긴다"
  },
  {
    "id": "U08",
    "name": "잉가 달",
    "faction": "union",
    "role": "제어",
    "attack_type": "근접",
    "hp": 300,
    "atk": 108,
    "rng": 1,
    "mov": 3,
    "spd": 196,
    "defense": 0.18,
    "cost": 190,
    "art": "파란 흉부 장갑과 규격 다리 보호대를 착용한 34세의 장신 여성 군인. 주근깨가 있는 밝은 피부와 녹색 눈, 뒤로 단정하게 묶은 붉은 금발을 드러낸다. 긴 군용 장창을 몸 옆에 세우고 연결부와 손목 단말에 동일한 보급 규격을 반복한다.",
    "personalPassives": [
      "linked"
    ],
    "activeSkills": [
      "C09",
      "C05",
      "FU05"
    ],
    "growthModifiers": {},
    "specialty": "장창 길목 봉쇄",
    "tactics": "속박으로 진입로 한쪽을 닫고 옆길로 들어올 엘리트를 예측 공격한다",
    "weakness": "아군과 멀어지면 교차 조준을 잃는다"
  },
  {
    "id": "U09",
    "name": "클라라 볼프",
    "faction": "union",
    "role": "저격",
    "attack_type": "원거리",
    "hp": 212,
    "atk": 164,
    "rng": 3,
    "mov": 1,
    "spd": 146,
    "defense": 0.1,
    "cost": 220,
    "art": "몸에 맞는 파란 경량 장갑을 입은 32세의 마른 여성 사수. 밝고 따뜻한 피부와 짙은 갈색 머리, 회색 눈을 가진 얼굴에 작은 군용 관측 렌즈를 배치한다. 긴 정밀 소총을 낮게 견착하고 머리는 낮게 묶어 장비와 간섭하지 않게 하며 정밀 가공된 군용 지지대를 사용한다.",
    "personalPassives": [
      "sight"
    ],
    "activeSkills": [
      "C09",
      "C08",
      "SU01"
    ],
    "growthModifiers": {},
    "specialty": "정밀 저격",
    "tactics": "수송로 건너편에서 긴 직선 총열의 사거리를 살린다",
    "weakness": "근접 교전에 취약하다"
  },
  {
    "id": "U10",
    "name": "마테오 레온",
    "faction": "union",
    "role": "화력",
    "attack_type": "원거리",
    "hp": 300,
    "atk": 151,
    "rng": 2,
    "mov": 2,
    "spd": 219,
    "defense": 0.15,
    "cost": 200,
    "art": "넓은 어깨와 굵은 몸통을 가진 42세 남성이 파란 중화기 장갑을 입는다. 중간 밝기의 갈색 피부와 짧은 검은 곱슬머리, 단정한 수염을 가진 얼굴에 자신 있는 미소를 준다. 두꺼운 기관총을 수평으로 받치고 급탄 통로와 큰 허리 지지대는 덮개가 맞물리는 규격 장비로 표현한다.",
    "personalPassives": [],
    "activeSkills": [
      "C09",
      "C03",
      "FU03"
    ],
    "growthModifiers": {},
    "specialty": "기관총 호송",
    "tactics": "운반대 옆에서 빠른 반격으로 트루퍼 교전을 정리한다",
    "weakness": "장거리 저격을 맞받기 어렵다"
  },
  {
    "id": "U11",
    "name": "린 메이전",
    "faction": "union",
    "role": "화력",
    "attack_type": "원거리",
    "hp": 260,
    "atk": 198,
    "rng": 2,
    "mov": 1,
    "spd": 122,
    "defense": 0.12,
    "cost": 210,
    "art": "작고 단단한 체형의 64세 여성 포격수가 파란 정규군 장비를 착용한다. 따뜻한 베이지색 피부와 짧은 회색 머리, 짙은 갈색 눈, 자연스러운 얼굴 주름을 드러낸다. 높은 단일 곡사포를 등 뒤에 배치하고 양손의 조준 단말과 정밀 군용 허리 프레임으로 장비를 제어한다.",
    "personalPassives": [
      "sight"
    ],
    "activeSkills": [
      "C09",
      "C08"
    ],
    "growthModifiers": {},
    "specialty": "고정 곡사포",
    "tactics": "광산에서 두 칸 떨어진 자리를 먼저 잡고 접근하는 적을 노린다",
    "weakness": "전선 이동을 따라가기 어렵다"
  },
  {
    "id": "U12",
    "name": "사미르 알리",
    "faction": "union",
    "role": "저격",
    "attack_type": "원거리",
    "hp": 245,
    "atk": 180,
    "rng": 3,
    "mov": 2,
    "spd": 176,
    "defense": 0.11,
    "cost": 205,
    "art": "파란 표준 전투복과 얇은 흉부 장갑을 착용한 30세의 장신 남성 병사. 중간 밝기의 올리브빛 피부와 짧은 검은 곱슬머리, 짙은 갈색 눈이 투명 바이저 너머로 보인다. 세로형 밀폐 축전 배낭과 넓고 납작한 광학 총열을 대비시키고 청색 표시등과 정돈된 연결부를 반복한다.",
    "personalPassives": [
      "drill"
    ],
    "activeSkills": [
      "C09",
      "C08",
      "FU03"
    ],
    "growthModifiers": {},
    "specialty": "장갑 정밀 사격",
    "tactics": "전열 너머의 중장갑 엘리트를 우선 조준한다",
    "weakness": "빠른 경장병에게 효과가 줄어든다"
  },
  {
    "id": "U13",
    "name": "니아 키마니",
    "faction": "union",
    "role": "화력",
    "attack_type": "원거리",
    "hp": 215,
    "atk": 137,
    "rng": 2,
    "mov": 3,
    "spd": 180,
    "defense": 0.12,
    "cost": 220,
    "art": "파란 관측 장비를 착용한 35세의 가는 체형 여성 병사. 깊고 따뜻한 갈색 피부와 가늘게 땋아 뒤로 모은 검은 머리를 보여주고 한쪽 눈에 큰 군용 관측 렌즈를 배치한다. 얇은 어깨 관측 장대와 앞으로 든 표적 지시기를 강조하고 케이블은 군용 장비 홈 안에 정돈한다.",
    "personalPassives": [
      "linked"
    ],
    "activeSkills": [
      "C09",
      "C03",
      "SU01"
    ],
    "growthModifiers": {},
    "specialty": "기동 포격 관측",
    "tactics": "돌진으로 사선을 잡고 밀집한 적을 직접 맞혀 확산 피해를 준다",
    "weakness": "흩어진 적에게는 확산과 위성 포격의 효율이 떨어진다"
  },
  {
    "id": "U14",
    "name": "파리드 아민",
    "faction": "union",
    "role": "수호",
    "attack_type": "원거리",
    "hp": 430,
    "atk": 109,
    "rng": 2,
    "mov": 2,
    "spd": 156,
    "defense": 0.28,
    "cost": 190,
    "art": "넓고 단단한 체형의 46세 남성이 두꺼운 파란 작업 장갑과 정규군 흉부 장갑을 입는다. 중간 밝기의 올리브빛 피부와 회색이 섞인 짧은 검은 머리 및 수염, 갈색 눈이 개방형 보호모 아래 드러난다. 어깨의 U자형 코일과 양손의 자기 소거기를 크게 배치하고 배선은 밀폐된 군용 덮개로 정리한다.",
    "personalPassives": [
      "drill",
      "shell"
    ],
    "activeSkills": [
      "C09",
      "C07"
    ],
    "growthModifiers": {},
    "specialty": "장갑 전초",
    "tactics": "아군과 나란히 서서 보호막으로 후열에 향한 기본 공격을 대신 받는다",
    "weakness": "공격자의 시야에서 벗어나면 동료를 지킬 수 없다"
  },
  {
    "id": "U15",
    "name": "알마 세라노",
    "faction": "union",
    "role": "제어",
    "attack_type": "원거리",
    "hp": 240,
    "atk": 98,
    "rng": 2,
    "mov": 3,
    "spd": 199,
    "defense": 0.12,
    "cost": 150,
    "art": "작은 체형의 25세 여성이 파란 전자전 병과 군복을 입는다. 따뜻한 중간 베이지색 피부와 짧은 검은 웨이브 머리, 갈색 눈을 보여주고 얇은 군용 헤드셋을 착용한다. 등에서 대각선으로 벌어지는 규격 안테나를 크게 배치하고 가슴 앞의 단말을 조작하는 자세로 표현한다.",
    "personalPassives": [],
    "activeSkills": [
      "C09",
      "C05",
      "FU05"
    ],
    "growthModifiers": {},
    "specialty": "통신 정찰",
    "tactics": "저비용으로 빈 전선의 사격 각을 확보한다",
    "weakness": "두 번째 집중 사격을 버티기 어렵다"
  },
  {
    "id": "U16",
    "name": "쩐 민득",
    "faction": "union",
    "role": "제어",
    "attack_type": "근접",
    "hp": 240,
    "atk": 92,
    "rng": 1,
    "mov": 3,
    "spd": 185,
    "defense": 0.16,
    "cost": 180,
    "art": "마른 체형의 28세 남성 공병이 파란 정규군 장비를 입고 낮게 몸을 숙인다. 햇볕에 그을린 따뜻한 피부와 짧은 검은 직모, 짙은 갈색 눈이 작은 개방형 헬멧 아래 보인다. 넓은 바닥 탐지기와 납작한 허리 장비함으로 하단 실루엣을 만들고 짧은 카빈을 몸 가까이 고정한다.",
    "personalPassives": [
      "mine"
    ],
    "activeSkills": [
      "C09",
      "C01",
      "FU01"
    ],
    "growthModifiers": {},
    "specialty": "광산 공병",
    "tactics": "탐지기를 광산 가장자리에 놓고 채굴로를 엄호한다",
    "weakness": "광산을 벗어나면 화력이 내려간다"
  },
  {
    "id": "U17",
    "name": "노라 베넷",
    "faction": "union",
    "role": "지원",
    "attack_type": "원거리",
    "hp": 320,
    "atk": 94,
    "rng": 2,
    "mov": 3,
    "spd": 178,
    "defense": 0.17,
    "cost": 160,
    "art": "작은 체형의 30세 여성 의무병이 파란 군용 장갑과 밝은 회색 의료 장비를 착용한다. 중간 정도의 짙은 갈색 피부와 촘촘한 검은 곱슬머리를 뒤로 묶은 모습, 갈색 눈을 맨얼굴로 보여준다. 의료 배낭과 전완 회복 도구를 크게 배치하고 무릎을 살짝 굽혀 아군에게 집중하는 자세를 취한다.",
    "personalPassives": [
      "workshop"
    ],
    "activeSkills": [
      "C09",
      "C07",
      "SU02"
    ],
    "growthModifiers": {},
    "specialty": "야전 의무",
    "tactics": "손상된 전열 옆에서 라운드를 마쳐 동료를 회복시킨다",
    "weakness": "단독 채굴로 습격에는 부적합하다"
  },
  {
    "id": "U18",
    "name": "엘리 아사레",
    "faction": "union",
    "role": "수호",
    "attack_type": "근접",
    "hp": 410,
    "atk": 101,
    "rng": 1,
    "mov": 2,
    "spd": 166,
    "defense": 0.29,
    "cost": 175,
    "art": "마른 체형의 45세 남성이 파란 정규군 기술 장갑을 착용한다. 깊고 짙은 갈색 피부와 촘촘한 짧은 검은 머리, 회색이 섞인 수염을 열린 헬멧 아래 보여준다. 높은 세로형 축전 배낭과 짧은 보호막 투사기를 대비시키고 전력 연결부는 굵지만 깔끔하게 밀폐된 군용 부품으로 정리한다.",
    "personalPassives": [
      "brace",
      "shell"
    ],
    "activeSkills": [
      "C09",
      "C04",
      "FU04"
    ],
    "growthModifiers": {},
    "specialty": "반발 방벽",
    "tactics": "전열 옆에서 첫 타격을 대신 받고 넉백으로 적을 밀어낸다",
    "weakness": "상대 뒤에 빈칸이 없으면 간격을 벌리기 어렵다"
  },
  {
    "id": "U19",
    "name": "마르타 노박",
    "faction": "union",
    "role": "지원",
    "attack_type": "근접",
    "hp": 355,
    "atk": 96,
    "rng": 1,
    "mov": 3,
    "spd": 171,
    "defense": 0.21,
    "cost": 155,
    "art": "단단하고 넓은 체형의 51세 여성이 파란 군용 작업 장갑과 공구 허리띠를 착용한다. 밝고 따뜻한 피부와 짧은 회색 머리, 파란 눈을 맨얼굴로 드러낸다. 등의 접이식 작업 팔과 손의 진단 단말은 동일한 보급 체계의 규격 정비 장비로 표현한다.",
    "personalPassives": [
      "workshop"
    ],
    "activeSkills": [
      "C09",
      "C03",
      "SU02"
    ],
    "growthModifiers": {},
    "specialty": "광산 정비",
    "tactics": "장비 팔의 정비 범위에 채굴 트루퍼가 남게 움직인다",
    "weakness": "엘리트의 상처는 정비할 수 없다"
  },
  {
    "id": "U20",
    "name": "뤼크 모렐",
    "faction": "union",
    "role": "지원",
    "attack_type": "근접",
    "hp": 305,
    "atk": 99,
    "rng": 1,
    "mov": 3,
    "spd": 195,
    "defense": 0.18,
    "cost": 175,
    "art": "곧은 자세의 54세 남성 장교가 파란 지휘 장갑 위에 짧고 각진 군용 코트를 입는다. 밝은 올리브빛 피부와 뒤로 정돈한 회갈색 머리, 회갈색 눈, 면도한 얼굴을 드러낸다. 한 손으로 지휘 단말을 확인하고 다른 손에 정밀 권총을 낮게 들며 독자적인 단순 군용 표식을 사용한다.",
    "personalPassives": [
      "linked"
    ],
    "activeSkills": [
      "C09",
      "C07",
      "FU01"
    ],
    "growthModifiers": {},
    "specialty": "전방 지휘",
    "tactics": "전열과 한 칸 거리를 두고 사격하며 부상자를 돌본다",
    "weakness": "동료 없는 후방에서는 투자 대비 화력이 낮다"
  },
  {
    "id": "B01",
    "name": "통뼈",
    "faction": "black_comet",
    "role": "수호",
    "attack_type": "근접",
    "hp": 360,
    "atk": 102,
    "rng": 1,
    "mov": 3,
    "spd": 168,
    "defense": 0.28,
    "cost": 165,
    "art": "파손된 우주선 해치를 왼팔에 용접한 낮고 다부진 성인 남성 해적. 붉은 덧칠 아래 연합군 장비의 파란 도장이 드문드문 남아 있고 무릎 유압관이 노출되어 있다. 방패를 비스듬히 세운 채 곤봉을 뒤로 당긴 자세.",
    "personalPassives": [
      "brace"
    ],
    "activeSkills": [
      "C09",
      "C04"
    ],
    "growthModifiers": {},
    "specialty": "해치 방패",
    "tactics": "초반 좁은 통로에 비스듬히 서서 근접 타격을 받아낸다",
    "weakness": "원거리 화력에 노출된다"
  },
  {
    "id": "B02",
    "name": "누더기",
    "faction": "black_comet",
    "role": "돌격",
    "attack_type": "근접",
    "hp": 270,
    "atk": 122,
    "rng": 1,
    "mov": 4,
    "spd": 219,
    "defense": 0.14,
    "cost": 155,
    "art": "큰 체격의 중년 여성 해적이 크기도 형태도 다른 연합군 폐장갑을 겹겹이 묶어 입었다. 빨간 천과 끊어진 안전벨트가 틈을 묶고, 한쪽 어깨 뒤로 낡은 견인 릴이 솟아 있다. 기계 손으로 케이블을 쥔 호위 자세.",
    "personalPassives": [
      "cargo"
    ],
    "activeSkills": [
      "C09",
      "C03",
      "SB01"
    ],
    "growthModifiers": {},
    "specialty": "화물 급습",
    "tactics": "돌진으로 귀환로에 붙어 적재 중인 트루퍼를 노리고 남는 타격을 잇는다",
    "weakness": "빈 운반로에서 과부하를 쓰면 체력만 낭비한다"
  },
  {
    "id": "B03",
    "name": "콧김",
    "faction": "black_comet",
    "role": "화력",
    "attack_type": "근접",
    "hp": 275,
    "atk": 150,
    "rng": 1,
    "mov": 3,
    "spd": 188,
    "defense": 0.12,
    "cost": 165,
    "art": "붉은 폐보일러를 등에 짊어진 구부정한 노년 해적, 한쪽 종아리는 난방 배관으로 개조되어 있다. 길이가 다른 배기관과 누런 보온재가 어설프게 튀어나오고 얼굴에는 낡은 용접 안경을 썼으며 목깃의 배기관에서 김이 샌다. 배관 지팡이를 짚으며 반대 손의 작은 패널을 펼치는 자세.",
    "personalPassives": [
      "mine"
    ],
    "activeSkills": [
      "C09",
      "C08",
      "FB05"
    ],
    "growthModifiers": {},
    "specialty": "보일러 방출",
    "tactics": "광산 옆에서 격노를 켜고 서로 붙은 운반대에 확산 피해를 준다",
    "weakness": "광산을 떠나거나 표적이 흩어지면 화력이 줄어든다"
  },
  {
    "id": "B04",
    "name": "큰입",
    "faction": "black_comet",
    "role": "수호",
    "attack_type": "근접",
    "hp": 365,
    "atk": 116,
    "rng": 1,
    "mov": 2,
    "spd": 199,
    "defense": 0.25,
    "cost": 155,
    "art": "넓은 턱 보조장치와 굵은 기계 목을 가진 성인 해적이 붉은 경고등을 단 확성기를 어깨에 멨다. 한쪽 팔은 노획한 군용 팔 장갑을 철사로 묶은 형태이며 장비 곳곳에 눌린 철판과 낙서가 보인다. 충격봉으로 바닥을 짚고 상체를 앞으로 내민 자세.",
    "personalPassives": [],
    "activeSkills": [
      "C09",
      "C04"
    ],
    "growthModifiers": {},
    "specialty": "충격봉 선봉",
    "tactics": "수송로 두 갈래 사이에서 공격을 받아내며 방향을 전환한다",
    "weakness": "사거리가 짧다"
  },
  {
    "id": "B05",
    "name": "왕손",
    "faction": "black_comet",
    "role": "돌격",
    "attack_type": "근접",
    "hp": 230,
    "atk": 124,
    "rng": 1,
    "mov": 4,
    "spd": 229,
    "defense": 0.12,
    "cost": 190,
    "art": "굵은 리벳 기계를 오른팔에 붙인 건장한 여성 해적, 허리는 녹슨 보조 프레임으로 받쳐져 있다. 몸에는 작은 붉은 장갑판만 남기고 팔에는 노획한 연합군 부품의 각진 형상이 드러난다. 거대한 기계팔을 아래에서 들어 올리는 공격 준비 자세.",
    "personalPassives": [
      "drill",
      "finish"
    ],
    "activeSkills": [
      "C09",
      "C01",
      "FB04"
    ],
    "growthModifiers": {},
    "specialty": "리벳 파쇄",
    "tactics": "장갑이 두꺼운 부상자를 골라 기계팔로 끝낸다",
    "weakness": "초반 경장 목표에 쓸 보너스가 적다"
  },
  {
    "id": "B06",
    "name": "히죽",
    "faction": "black_comet",
    "role": "돌격",
    "attack_type": "근접",
    "hp": 207,
    "atk": 133,
    "rng": 1,
    "mov": 5,
    "spd": 272,
    "defense": 0.09,
    "cost": 165,
    "art": "팔다리가 길고 마른 성인 해적의 두 팔에 서로 다른 폐유압 가위가 붙어 있다. 붉은 테이프와 노출된 배선이 얇은 역관절 다리를 감싸고, 녹슨 가위 날에는 오래된 군용 일련번호 조각이 남았다. 한쪽 입꼬리를 올린 채 가위를 열어 X자 윤곽을 만드는 낮은 자세.",
    "personalPassives": [
      "lone"
    ],
    "activeSkills": [
      "C09",
      "C03",
      "FB03"
    ],
    "growthModifiers": {},
    "specialty": "가위 기습",
    "tactics": "본대와 다른 길에서 혼자 경량 트루퍼를 노린다",
    "weakness": "퇴로가 막히면 생존이 어렵다"
  },
  {
    "id": "B07",
    "name": "장다리",
    "faction": "black_comet",
    "role": "돌격",
    "attack_type": "근접",
    "hp": 220,
    "atk": 128,
    "rng": 1,
    "mov": 5,
    "spd": 240,
    "defense": 0.1,
    "cost": 170,
    "art": "폐착륙장치로 만든 길고 뾰족한 기계 다리를 가진 성인 여성 해적, 상체는 가벼운 붉은 천과 폐흉갑으로 감쌌다. 다리의 서로 다른 유압통과 덜렁이는 호스가 어설픈 개조 흔적을 드러낸다. 말뚝 다리를 넓게 벌리고 짧은 창을 낮춰 요격하는 자세.",
    "personalPassives": [
      "cargo"
    ],
    "activeSkills": [
      "C09",
      "C05",
      "FB01"
    ],
    "growthModifiers": {},
    "specialty": "말뚝 창 요격",
    "tactics": "적 운반대가 돌아오는 길목에 붙어 적재한 트루퍼를 노린다",
    "weakness": "적재하지 않은 적에게 추가 피해가 없다"
  },
  {
    "id": "B08",
    "name": "성깔",
    "faction": "black_comet",
    "role": "돌격",
    "attack_type": "근접",
    "hp": 230,
    "atk": 122,
    "rng": 1,
    "mov": 4,
    "spd": 211,
    "defense": 0.11,
    "cost": 175,
    "art": "작은 체구의 성인 해적 양팔에 몸통만 한 폐엔진 피스톤이 붙었다. 붉은 방열 천과 임시 클램프가 금 간 엔진을 묶고, 검게 그을린 노즐의 크기가 제각각이다. 한쪽 주먹을 뒤로 크게 당겨 다음 일격을 준비하는 자세.",
    "personalPassives": [
      "rage",
      "charge"
    ],
    "activeSkills": [
      "C09",
      "C01",
      "SB01"
    ],
    "growthModifiers": {},
    "specialty": "과부하 돌파",
    "tactics": "이동 뒤 강타로 고립된 적을 몰아붙이고 체력에 여유가 있을 때 과부하를 쓴다",
    "weakness": "접근에 실패하면 강타를 쓰기 어렵다"
  },
  {
    "id": "B09",
    "name": "돌부처",
    "faction": "black_comet",
    "role": "저격",
    "attack_type": "원거리",
    "hp": 198,
    "atk": 204,
    "rng": 3,
    "mov": 2,
    "spd": 151,
    "defense": 0.06,
    "cost": 210,
    "art": "길게 용접한 장총을 오른팔 대신 단 마른 중년 해적이 낮은 기계 무릎 받침으로 몸을 지탱한다. 붉은 헝겊이 총열 중간을 감싸고 깨진 조준경에는 다른 기종의 렌즈가 덧붙어 있다. 한쪽 눈을 조준경에 붙인 비대칭 저격 자세.",
    "personalPassives": [
      "sight",
      "lone"
    ],
    "activeSkills": [
      "C09",
      "C08"
    ],
    "growthModifiers": {},
    "specialty": "고철 장총",
    "tactics": "측면 먼 거리에 단독 저격 위치를 먼저 잡는다",
    "weakness": "전선이 바뀌면 위치를 옮기기 어렵다"
  },
  {
    "id": "B10",
    "name": "납작코",
    "faction": "black_comet",
    "role": "돌격",
    "attack_type": "원거리",
    "hp": 203,
    "atk": 125,
    "rng": 2,
    "mov": 3,
    "spd": 236,
    "defense": 0.11,
    "cost": 190,
    "art": "낮고 넓은 체형에 납작한 콧등을 가진 성인 여성 해적이 짧은 산탄 장치를 양팔에 덧대었다. 빨간 방탄 조끼는 군용 조끼를 잘라 묶은 모양이며 팔꿈치 급탄통에는 못과 금속 조각이 가득하다. 발을 넓게 벌리고 두 총구를 앞쪽으로 모은 자세.",
    "personalPassives": [],
    "activeSkills": [
      "C09",
      "C01"
    ],
    "growthModifiers": {},
    "specialty": "밀착 산탄",
    "tactics": "짧은 총구 두 개로 전열 틈을 파고들어 반격한다",
    "weakness": "세 칸 밖에서 공격하는 적에게는 먼저 접근해야 한다"
  },
  {
    "id": "B11",
    "name": "뻥쟁이",
    "faction": "black_comet",
    "role": "화력",
    "attack_type": "원거리",
    "hp": 216,
    "atk": 178,
    "rng": 2,
    "mov": 1,
    "spd": 138,
    "defense": 0.11,
    "cost": 185,
    "art": "통통한 체격의 중년 해적이 허리에 노획한 반동 프레임을 두르고 등에 짧고 굵은 폐함포를 얹었다. 빨간 깡통 탄통이 옆으로 매달리고, 접합부마다 철사와 용접 자국이 보인다. 기계 다리를 벌려 포격 반동을 버티는 자세.",
    "personalPassives": [],
    "activeSkills": [
      "C09",
      "C08",
      "FB02"
    ],
    "growthModifiers": {},
    "specialty": "폐함포 포대",
    "tactics": "긴 포격로가 열리는 위치에서 교전을 시작한다",
    "weakness": "운반대가 경로를 바꾸면 추격이 느리다"
  },
  {
    "id": "B12",
    "name": "까칠",
    "faction": "black_comet",
    "role": "화력",
    "attack_type": "근접",
    "hp": 185,
    "atk": 135,
    "rng": 1,
    "mov": 4,
    "spd": 230,
    "defense": 0.08,
    "cost": 215,
    "art": "한쪽 팔 전체가 폐발전기 코일로 바뀐 마른 성인 여성 해적. 척추를 따라 금 간 절연체가 삐죽 솟고, 붉은 전원 상자는 검은 테이프로 어설프게 고정되어 있다. 코일 팔을 들어 올리고 남은 손으로 떨리는 손목을 받치는 자세.",
    "personalPassives": [
      "drill"
    ],
    "activeSkills": [
      "C09",
      "C03",
      "FB02"
    ],
    "growthModifiers": {},
    "specialty": "코일 방전",
    "tactics": "중장갑 적에게 바짝 붙어 코일 방전을 집중한다",
    "weakness": "근접 기습을 오래 버티지 못한다"
  },
  {
    "id": "B13",
    "name": "거머리",
    "faction": "black_comet",
    "role": "제어",
    "attack_type": "근접",
    "hp": 255,
    "atk": 108,
    "rng": 1,
    "mov": 3,
    "spd": 197,
    "defense": 0.13,
    "cost": 160,
    "art": "긴 크레인형 기계팔을 단 구부정한 해적이 짧은 군용 의족으로 균형을 잡는다. 팔꿈치의 붉은 견인 릴과 녹슨 갈고리에는 뜯겨 나온 화물 표식이 붙어 있다. 케이블을 느슨하게 늘어뜨린 채 갈고리를 앞으로 내미는 자세.",
    "personalPassives": [
      "cargo",
      "brace"
    ],
    "activeSkills": [
      "C09",
      "C04",
      "FB01"
    ],
    "growthModifiers": {},
    "specialty": "견인 갈고리",
    "tactics": "갈고리 사거리 안으로 지나는 운반대를 노린다",
    "weakness": "광산 간 재배치가 느리다"
  },
  {
    "id": "B14",
    "name": "잔챙이",
    "faction": "black_comet",
    "role": "제어",
    "attack_type": "근접",
    "hp": 195,
    "atk": 101,
    "rng": 1,
    "mov": 5,
    "spd": 226,
    "defense": 0.1,
    "cost": 215,
    "art": "낮게 웅크린 성인 해적의 다리가 여러 번 접히는 낡은 기계식 지지대로 개조되었다. 허리에는 크기가 다른 붉은 스프링 덫과 깨진 경고등이 매달려 있다. 한 손으로 바닥에 덫을 내려놓고 다른 손에는 짧은 고철 발사기를 든 자세.",
    "personalPassives": [
      "mine"
    ],
    "activeSkills": [
      "C09",
      "C07",
      "SB02"
    ],
    "growthModifiers": {},
    "specialty": "고물 덫 경계",
    "tactics": "먼저 광산 옆에 도착해 낮은 비용으로 교전을 연다",
    "weakness": "사격 대결에서 밀린다"
  },
  {
    "id": "B15",
    "name": "입방정",
    "faction": "black_comet",
    "role": "제어",
    "attack_type": "근접",
    "hp": 222,
    "atk": 103,
    "rng": 1,
    "mov": 4,
    "spd": 206,
    "defense": 0.11,
    "cost": 140,
    "art": "낡은 무전기를 가슴에 층층이 묶은 성인 여성 해적의 귀 뒤로 노출 배선이 연결되어 있다. 머리 뒤의 안테나는 길이가 제각각이고 붉은 송신기에는 깨진 다이얼과 테이프가 덕지덕지 붙었다. 손가락 개조 단자로 다이얼을 돌리는 자세.",
    "personalPassives": [
      "cargo"
    ],
    "activeSkills": [
      "C09",
      "C05",
      "FB03"
    ],
    "growthModifiers": {},
    "specialty": "도청 추격",
    "tactics": "기동하면서 수송로에 사격을 집중한다",
    "weakness": "장갑 엘리트와의 정면전이 약하다"
  },
  {
    "id": "B16",
    "name": "뺀질이",
    "faction": "black_comet",
    "role": "제어",
    "attack_type": "근접",
    "hp": 195,
    "atk": 114,
    "rng": 1,
    "mov": 3,
    "spd": 184,
    "defense": 0.08,
    "cost": 140,
    "art": "서로 다른 노획 조준경을 한쪽 눈 주변에 겹쳐 단 마른 노년 해적. 붉은 조사기와 긁힌 군용 렌즈는 철사로 묶였으며 어깨의 관측 거치대가 고개 위로 삐져나온다. 렌즈 머리를 기울이고 손목 사격 장치를 낮게 겨눈 자세.",
    "personalPassives": [
      "finish"
    ],
    "activeSkills": [
      "C09",
      "C07",
      "SB02"
    ],
    "growthModifiers": {},
    "specialty": "약점 조준",
    "tactics": "아군이 체력을 깎은 적을 측면 조준경으로 정리한다",
    "weakness": "건강한 수호를 상대하기 어렵다"
  },
  {
    "id": "B17",
    "name": "잔소리",
    "faction": "black_comet",
    "role": "지원",
    "attack_type": "근접",
    "hp": 286,
    "atk": 91,
    "rng": 1,
    "mov": 3,
    "spd": 196,
    "defense": 0.16,
    "cost": 135,
    "art": "작은 체구의 노년 여성 해적이 등에 길이가 다른 폐정비 공구팔을 달았다. 붉은 작업 조끼에 응급 상자와 녹슨 볼트 통이 주렁주렁 매달리고 손목에는 직접 만든 못 발사기가 붙어 있다. 한 손으로 수리 토치를 들고 다른 손으로 붕대를 꺼내는 자세.",
    "personalPassives": [
      "workshop"
    ],
    "activeSkills": [
      "C09",
      "C03",
      "FB04"
    ],
    "growthModifiers": {},
    "specialty": "야전 수리",
    "tactics": "광산 뒤에서 공구팔로 살아 돌아온 트루퍼를 수리한다",
    "weakness": "호위할 트루퍼가 흩어지면 효율이 낮다"
  },
  {
    "id": "B18",
    "name": "약팔이",
    "faction": "black_comet",
    "role": "제어",
    "attack_type": "원거리",
    "hp": 230,
    "atk": 102,
    "rng": 2,
    "mov": 3,
    "spd": 220,
    "defense": 0.11,
    "cost": 165,
    "art": "키가 큰 성인 해적의 등에 폐의무 수액 거치대와 산업 펌프가 비뚤게 결합되어 있다. 붉은 관은 기계 팔의 주입 단자에 연결되고 병과 펌프는 헝겊과 철사로 고정되어 있다. 한 손으로 다트 장치를 들고 다른 기계 손으로 관의 밸브를 조절하는 자세.",
    "personalPassives": [
      "finish"
    ],
    "activeSkills": [
      "C09",
      "C04",
      "FB05"
    ],
    "growthModifiers": {},
    "specialty": "퇴로 교란",
    "tactics": "넉백으로 호위를 밀어내고 체력이 낮은 적의 퇴로를 예측해 막는다",
    "weakness": "상대가 물러날 빈칸이 없으면 호위를 떼기 어렵다"
  },
  {
    "id": "B19",
    "name": "딴죽",
    "faction": "black_comet",
    "role": "제어",
    "attack_type": "원거리",
    "hp": 220,
    "atk": 102,
    "rng": 2,
    "mov": 3,
    "spd": 213,
    "defense": 0.1,
    "cost": 155,
    "art": "긴 개조 단자 손가락을 가진 성인 여성 해적이 깨진 군용 진단 단말기를 가슴 앞에 멨다. 붉은 낙서와 수리 테이프가 단말기를 덮고, 한쪽 팔에는 서로 다른 규격의 손목 부품이 이어져 있다. 화면을 비스듬히 들고 손가락 단자를 뻗는 자세.",
    "personalPassives": [
      "screen"
    ],
    "activeSkills": [
      "C09",
      "C05"
    ],
    "growthModifiers": {},
    "specialty": "단말 교란",
    "tactics": "속박으로 운반병을 세우고 호위 엘리트가 향할 칸을 예측 공격한다",
    "weakness": "아군과 떨어지면 엄호막을 살리기 어렵다"
  },
  {
    "id": "B20",
    "name": "짠돌이",
    "faction": "black_comet",
    "role": "지원",
    "attack_type": "근접",
    "hp": 260,
    "atk": 91,
    "rng": 1,
    "mov": 4,
    "spd": 184,
    "defense": 0.15,
    "cost": 140,
    "art": "마른 성인 해적의 허리 양쪽에 찌그러진 폐배터리가 달리고 한쪽 팔은 굵은 전원 집게로 바뀌었다. 붉은 케이블과 타버린 절연 테이프가 몸을 감싸고 배터리 덮개 아래 낡은 연합군 부품이 보인다. 몸을 기울여 무거운 배터리를 버티며 집게 팔을 들어 올린 자세.",
    "personalPassives": [
      "linked",
      "workshop"
    ],
    "activeSkills": [
      "C09",
      "C07"
    ],
    "growthModifiers": {},
    "specialty": "배터리 중계",
    "tactics": "보호막을 켜고 후퇴하는 아군과 트루퍼 곁에서 구호와 정비를 잇는다",
    "weakness": "아군이 흩어지면 회복 대상을 놓친다"
  },
  {
    "id": "A01",
    "name": "아르바녹",
    "faction": "astra",
    "role": "수호",
    "attack_type": "근접",
    "hp": 609,
    "atk": 115,
    "healingReceived": 0.8,
    "rng": 1,
    "mov": 2,
    "spd": 131,
    "defense": 0.32,
    "cost": 250,
    "art": "건장한 중년 남성 엘프형 외계인으로, 이마 앞부분에서 굵은 사슴가지형 뿔이 부채처럼 뻗는다. 두꺼운 흑갈색 수피판을 겹친 중장갑과 세로로 긴 목재 방패를 구조의 중심으로 삼고, 나무결과 틈의 녹색 수액빛을 선명하게 표현한다. 얼굴과 손의 피부는 드러내고 방패를 바닥에 댄 묵직한 자세를 취한다.",
    "personalPassives": [
      "root"
    ],
    "activeSkills": [
      "C09",
      "C04",
      "FA02"
    ],
    "growthModifiers": {},
    "specialty": "성채 착근",
    "tactics": "광산 입구에 방패를 뿌리내려 반복 교전을 받는다",
    "weakness": "자리를 비우면 추가 회복이 끊긴다"
  },
  {
    "id": "A02",
    "name": "베실리아",
    "faction": "astra",
    "role": "수호",
    "attack_type": "근접",
    "hp": 478,
    "atk": 97,
    "rng": 1,
    "mov": 3,
    "spd": 160,
    "defense": 0.28,
    "cost": 225,
    "art": "키가 작고 어깨와 팔이 단단한 여성 엘프형 외계인이다. 이마의 짧고 촘촘한 사슴가지형 뿔과 양팔의 넓은 반월형 목질 완갑을 강조하며, 밝은 수피가 여러 층으로 포개진 단면을 보여준다. 양손을 바깥으로 펴 녹색 장막을 펼치고 짙은 목질 섬유 하의를 입힌다.",
    "personalPassives": [
      "mine"
    ],
    "activeSkills": [
      "C09",
      "C01"
    ],
    "growthModifiers": {},
    "specialty": "반월 호위",
    "tactics": "광산 옆에서 아군에게 향한 공격을 대신 받고 파고든 적에게 강타를 쓴다",
    "weakness": "광산 밖에서 원거리 공격을 받으면 강타로 대응하기 어렵다"
  },
  {
    "id": "A03",
    "name": "오르사네온",
    "faction": "astra",
    "role": "수호",
    "attack_type": "원거리",
    "hp": 566,
    "atk": 125,
    "rng": 2,
    "mov": 2,
    "spd": 140,
    "defense": 0.27,
    "cost": 250,
    "art": "매우 큰 키의 노년 남성 엘프형 외계인으로, 이마에서 위로 갈라지는 긴 사슴가지형 뿔을 갖는다. 세로 나무결이 드러난 목질 장갑과 등 뒤의 큰 나이테 환판으로 기둥 같은 실루엣을 만든다. 녹색 공명핵을 품은 가지형 방사기를 비스듬히 짚고, 긴 로브 대신 분할된 목질 섬유 패널을 착용한다.",
    "personalPassives": [],
    "activeSkills": [
      "C09",
      "C08",
      "FA04"
    ],
    "growthModifiers": {},
    "specialty": "수피 방사기",
    "tactics": "전선이 모이는 광산을 멀리서 지키며 공명을 누적한다",
    "weakness": "재배치가 매우 느리다"
  },
  {
    "id": "A04",
    "name": "세르카엘",
    "faction": "astra",
    "role": "수호",
    "attack_type": "근접",
    "hp": 492,
    "atk": 106,
    "rng": 1,
    "mov": 3,
    "spd": 180,
    "defense": 0.3,
    "cost": 240,
    "art": "넓고 단단한 어깨와 상체를 가진 성인 여성 엘프형 외계인이다. 이마의 사슴가지형 뿔은 옆으로 넓게 퍼지고 짙은 갈색 머리는 길게 땋는다. 아이보리와 딥그린 직물 위에 부분 방호 장갑을 착용하고, 오른손에 압축 심재 한손 전투망치를 낮게 든다. 왼팔에는 넓고 강화된 방호 완갑을 착용하며 허리의 목질 공명 고리에서 손목까지 이어지는 물리적 뿌리 연결선을 유지한다. 자연스럽고 안정적인 대기 자세, 아스트라 공통 심볼과 고체 녹색 공명 소재를 적용하며 투사 이펙트와 추가 무장은 넣지 않는다.",
    "personalPassives": [
      "medic"
    ],
    "activeSkills": [
      "C09",
      "C01"
    ],
    "growthModifiers": {},
    "specialty": "전투망치 호위",
    "tactics": "부상자가 있는 쪽으로 붙어 전투망치와 방호 완갑으로 전선을 유지한다",
    "weakness": "적 후열에 닿기 어렵다"
  },
  {
    "id": "A05",
    "name": "루네비르",
    "faction": "astra",
    "role": "돌격",
    "attack_type": "근접",
    "hp": 248,
    "atk": 114,
    "rng": 1,
    "mov": 4,
    "spd": 244,
    "defense": 0.13,
    "cost": 265,
    "art": "가벼운 근육질의 젊은 여성 엘프형 외계인으로, 이마에서 뒤로 흐르는 날렵한 사슴가지형 뿔을 갖는다. 몸에 맞게 포갠 짙은 목질 섬유 경갑과 길이가 다른 단단한 가지 쌍검을 사용하고, 검의 결에서 녹색 광날이 흐르게 한다. 한쪽 무릎을 낮추고 허리를 비튼 결투 자세로 표현한다.",
    "personalPassives": [
      "finish"
    ],
    "activeSkills": [
      "C09",
      "C03",
      "SA01"
    ],
    "growthModifiers": {},
    "specialty": "잔향 결투",
    "tactics": "전선 밖으로 빠지는 부상자를 쌍날로 마무리한다",
    "weakness": "긴 집중 사격을 감당하기 어렵다"
  },
  {
    "id": "A06",
    "name": "타르마에스",
    "faction": "astra",
    "role": "제어",
    "attack_type": "근접",
    "hp": 365,
    "atk": 124,
    "rng": 1,
    "mov": 3,
    "spd": 196,
    "defense": 0.14,
    "cost": 255,
    "art": "매우 큰 키에 마른 근육을 가진 남성 엘프형 외계인이다. 이마의 사슴가지형 뿔을 세로로 길게 뻗게 하고, 밝은 심재 장창과 가지처럼 갈라진 창촉을 몸과 나란히 세운다. 드러난 어깨 아래에 목질 흉갑과 정강이판을 두고 창 끝에서 녹색 빛을 모아 긴 실루엣을 강조한다.",
    "personalPassives": [
      "lone"
    ],
    "activeSkills": [
      "C09",
      "C05",
      "FA05"
    ],
    "growthModifiers": {},
    "specialty": "측면 차단",
    "tactics": "혼자 측면을 지키며 속박과 예측 공격으로 본대가 회복할 시간을 번다",
    "weakness": "아군과 붙어 싸우면 단독 습격의 이득이 사라진다"
  },
  {
    "id": "A07",
    "name": "이브락",
    "faction": "astra",
    "role": "돌격",
    "attack_type": "근접",
    "hp": 378,
    "atk": 139,
    "rng": 1,
    "mov": 2,
    "spd": 170,
    "defense": 0.18,
    "cost": 240,
    "art": "키가 작고 몸통과 팔이 두꺼운 성인 남성 엘프형 외계인이다. 이마의 짧고 굵은 사슴가지형 뿔과 거대한 옹이 권갑을 강조하고, 권갑 안쪽에 꼬인 뿌리 완충층을 보이게 한다. 갈라진 수피 사이로 녹색 공명이 울리며 양발을 넓게 벌린 권투 자세를 취한다.",
    "personalPassives": [
      "rage"
    ],
    "activeSkills": [
      "C09",
      "C04",
      "SA01"
    ],
    "growthModifiers": {},
    "specialty": "옹이 권갑",
    "tactics": "반격을 받으며 광산 근처의 근접전을 오래 지속한다",
    "weakness": "빠른 원거리 적을 쫓기 어렵다"
  },
  {
    "id": "A08",
    "name": "나이세라",
    "faction": "astra",
    "role": "지원",
    "attack_type": "근접",
    "hp": 426,
    "atk": 115,
    "rng": 1,
    "mov": 2,
    "spd": 213,
    "defense": 0.17,
    "cost": 230,
    "art": "어깨가 넓고 허리가 유연한 성인 여성 엘프형 외계인이다. 이마에서 비대칭으로 갈라지는 사슴가지형 뿔과 굽은 가지로 짠 대형 반월 장병기를 사용하며, 날틀 가장자리에 녹색 빛을 모은다. 수피 겹편 갑주와 짧은 목질 섬유 망토를 입고 장병기를 옆으로 휘두르기 직전의 자세를 취한다.",
    "personalPassives": [
      "linked"
    ],
    "activeSkills": [
      "C09",
      "C04",
      "FA03"
    ],
    "growthModifiers": {},
    "specialty": "반월 엄호",
    "tactics": "아군 곁에서 근접한 적을 밀어내고 액션이 끝날 때 동료를 회복한다",
    "weakness": "대신 맞아 줄 수 없어 집중 공격을 받는 동료를 구하기 어렵다"
  },
  {
    "id": "A09",
    "name": "엘루미안",
    "faction": "astra",
    "role": "저격",
    "attack_type": "원거리",
    "hp": 287,
    "atk": 190,
    "rng": 3,
    "mov": 2,
    "spd": 198,
    "defense": 0.1,
    "cost": 265,
    "art": "길고 곧은 팔다리의 성인 여성 엘프형 외계인이다. 이마에 좁고 길게 갈라지는 사슴뿔을 두고, 매끈한 가지를 여러 겹 휜 큰 활대와 한쪽 눈의 수액 조준막을 배치한다. 짙은 목질 섬유 전투복을 입힌 뒤 녹색 광시위를 당긴 옆선 자세로 표현한다.",
    "personalPassives": [
      "sight"
    ],
    "activeSkills": [
      "C09",
      "C08"
    ],
    "growthModifiers": {},
    "specialty": "광시위 사수",
    "tactics": "먼 길목을 지키며 전선을 넘어 운반대를 겨눈다",
    "weakness": "인접한 적에게 거리 보정이 없다"
  },
  {
    "id": "A10",
    "name": "바르카논",
    "faction": "astra",
    "role": "화력",
    "attack_type": "원거리",
    "hp": 378,
    "atk": 211,
    "rng": 2,
    "mov": 1,
    "spd": 121,
    "defense": 0.14,
    "cost": 270,
    "art": "육중한 체격의 남성 엘프형 외계인으로, 이마에서 낮고 넓게 퍼지는 굵은 사슴가지형 뿔을 갖는다. 등에서 한쪽 어깨 위로 뻗는 거대한 중공 가지 포신과 수피 받침대를 장비 구조의 중심으로 삼고, 포신의 녹색 공명핵이 나무결을 따라 빛나게 한다. 몸의 중장갑도 두꺼운 수피판으로 구성해 큰 목재 병기를 짊어진 인상을 준다.",
    "personalPassives": [],
    "activeSkills": [
      "C09",
      "C05"
    ],
    "growthModifiers": {},
    "specialty": "수피 중포",
    "tactics": "중장갑 포대를 길목에 미리 올리고 공명 회복을 받는다",
    "weakness": "바뀐 수송로 대응이 느리다"
  },
  {
    "id": "A11",
    "name": "시아레트",
    "faction": "astra",
    "role": "화력",
    "attack_type": "근접",
    "hp": 270,
    "atk": 149,
    "rng": 1,
    "mov": 3,
    "spd": 227,
    "defense": 0.13,
    "cost": 230,
    "art": "키가 작고 날렵한 젊은 남성 엘프형 외계인이다. 이마에 촘촘한 작은 사슴가지형 뿔을 두고, 양손 사이에 층상 수피 테두리를 가진 크고 작은 나이테 원반을 겹쳐 든다. 짧은 목질 섬유 재킷과 가벼운 하체 장비를 입히며, 원반 홈의 녹색 광륜을 통해 둥근 실루엣을 강조한다.",
    "personalPassives": [
      "finish"
    ],
    "activeSkills": [
      "C09",
      "C07",
      "SA02"
    ],
    "growthModifiers": {},
    "specialty": "분광 원반",
    "tactics": "기동하면서 체력이 빠진 트루퍼를 연달아 노린다",
    "weakness": "건강한 중장갑에 약하다"
  },
  {
    "id": "A12",
    "name": "노르에실",
    "faction": "astra",
    "role": "저격",
    "attack_type": "원거리",
    "hp": 304,
    "atk": 205,
    "rng": 3,
    "mov": 1,
    "spd": 156,
    "defense": 0.1,
    "cost": 255,
    "art": "긴 팔다리의 성인 여성 엘프형 외계인으로, 이마의 사슴가지형 뿔이 앞쪽으로 완만하게 굽는다. 가슴 높이로 든 긴 심재 투사창에 가지 마디가 여러 겹의 수액 렌즈를 붙잡도록 만들고, 렌즈마다 녹색 빛이 모이게 한다. 얇은 목질 어깨틀과 몸에 맞는 섬유 전투복으로 정밀 장비 사용자의 인상을 준다.",
    "personalPassives": [
      "lone",
      "drill"
    ],
    "activeSkills": [
      "C09",
      "C08"
    ],
    "growthModifiers": {},
    "specialty": "심재 관통",
    "tactics": "전열과 떨어져 적의 중장갑 측면에 화력을 모은다",
    "weakness": "밀집 전열과 경장 상대에는 이점이 줄어든다"
  },
  {
    "id": "A13",
    "name": "메르바인",
    "faction": "astra",
    "role": "제어",
    "attack_type": "원거리",
    "hp": 348,
    "atk": 113,
    "rng": 2,
    "mov": 2,
    "spd": 178,
    "defense": 0.15,
    "cost": 240,
    "art": "등을 약간 숙인 중년 엘프형 외계인으로, 이마에서 촘촘하게 얽힌 사슴가지형 뿔을 갖는다. 허리의 여러 뿌리 다발 끝에 녹색 수액을 품은 옹이추를 달고 손의 목질 매듭 제어구로 연결한다. 짧은 수피 상의와 넓은 섬유 바지로 낮고 복잡한 장비 실루엣을 만든다.",
    "personalPassives": [
      "mine",
      "root"
    ],
    "activeSkills": [
      "C09",
      "C05",
      "FA02"
    ],
    "growthModifiers": {},
    "specialty": "뿌리 광맥지기",
    "tactics": "광산 옆 타일을 지키며 피해와 회복을 함께 얻는다",
    "weakness": "광산 사이 공터에서는 두 효과가 사라진다"
  },
  {
    "id": "A14",
    "name": "에사리엘",
    "faction": "astra",
    "role": "지원",
    "attack_type": "원거리",
    "hp": 335,
    "atk": 102,
    "rng": 2,
    "mov": 2,
    "spd": 204,
    "defense": 0.15,
    "cost": 220,
    "art": "곧고 긴 체형의 성인 여성 엘프형 외계인이다. 이마에서 높게 갈라지는 사슴가지형 뿔과 양팔의 얇은 반투명 목질판으로 날카로운 실루엣을 만들고, 판 단면에는 나무결 층을 드러낸다. 목재 손가락 고리와 굴절판 사이에 녹색 수액막을 펼치며 한 손을 정면으로 뻗는다.",
    "personalPassives": [
      "screen"
    ],
    "activeSkills": [
      "C09",
      "C03"
    ],
    "growthModifiers": {},
    "specialty": "굴절판 호위",
    "tactics": "돌진으로 부상한 아군 옆에 붙어 엄호막을 펼치고 액션 종료 시 구호를 잇는다",
    "weakness": "직선 경로가 막히면 동료에게 제때 닿기 어렵다"
  },
  {
    "id": "A15",
    "name": "카르에바",
    "faction": "astra",
    "role": "제어",
    "attack_type": "원거리",
    "hp": 392,
    "atk": 116,
    "rng": 2,
    "mov": 2,
    "spd": 150,
    "defense": 0.18,
    "cost": 230,
    "art": "상체가 넓고 하체가 짧은 성인 남성 엘프형 외계인이다. 이마의 사슴가지형 뿔은 왕관처럼 여러 갈래로 갈라지고, 등에는 원목을 휘어 만든 한쪽이 열린 큰 고리를 고정한다. 나이테가 드러난 고리 안쪽에 녹색 빛을 흐르게 하고 짧은 가지 조율봉을 앞으로 내민다.",
    "personalPassives": [
      "mine"
    ],
    "activeSkills": [
      "C09",
      "C04",
      "FA05"
    ],
    "growthModifiers": {},
    "specialty": "나이테 거점",
    "tactics": "광산 옆에서 조율봉으로 교전 지역을 압박한다",
    "weakness": "이동이 긴 전투에서 지연된다"
  },
  {
    "id": "A16",
    "name": "로에니크",
    "faction": "astra",
    "role": "제어",
    "attack_type": "근접",
    "hp": 265,
    "atk": 105,
    "rng": 1,
    "mov": 3,
    "spd": 218,
    "defense": 0.11,
    "cost": 205,
    "art": "가벼운 하체와 긴 상체를 가진 젊은 엘프형 외계인이다. 이마의 낮은 사슴가지형 뿔 아래에 얇은 수피 계측판을 두고, 결이 갈라진 공명봉 두 개를 사선으로 교차해 든다. 짧은 목질 갑주와 긴 허리 섬유 장비에 녹색 진동선을 더해 X자 실루엣을 강조한다.",
    "personalPassives": [],
    "activeSkills": [
      "C09",
      "C03",
      "SA02"
    ],
    "growthModifiers": {},
    "specialty": "계측 정찰",
    "tactics": "값싼 기동 사수로 전투 초반 가장 먼 노선을 선점한다",
    "weakness": "피해 교환이 길어지면 취약하다"
  },
  {
    "id": "A17",
    "name": "아일메라",
    "faction": "astra",
    "role": "지원",
    "attack_type": "원거리",
    "hp": 370,
    "atk": 99,
    "rng": 2,
    "mov": 3,
    "spd": 172,
    "defense": 0.16,
    "cost": 215,
    "art": "둥글고 단단한 체형의 중년 여성 엘프형 외계인으로, 이마에서 균형 있게 갈라진 사슴가지형 뿔을 갖는다. 가슴 앞에서 씨방 모양 목질 껍질이 감싼 타원형 회복핵을 두 손으로 들고, 틈의 녹색 수액빛이 얼굴과 뿔에 은은하게 닿도록 한다. 짧은 목질 섬유 케이프와 실용적인 바지를 입힌다.",
    "personalPassives": [
      "root"
    ],
    "activeSkills": [
      "C09",
      "C07",
      "FA01"
    ],
    "growthModifiers": {},
    "specialty": "광맥 치료사",
    "tactics": "광산 옆에 부상한 전열을 두고 서로 회복 시간을 번다",
    "weakness": "광산이 없는 열린 길에서 본인 회복량이 줄어든다"
  },
  {
    "id": "A18",
    "name": "벨루가스",
    "faction": "astra",
    "role": "지원",
    "attack_type": "근접",
    "hp": 435,
    "atk": 98,
    "rng": 1,
    "mov": 2,
    "spd": 130,
    "defense": 0.2,
    "cost": 225,
    "art": "넓은 등과 굵은 팔을 가진 성인 남성 엘프형 외계인이다. 이마에서 여러 짧은 가지로 갈라지는 굵은 사슴뿔을 유지하고, 양손의 커다란 뿌리 격자 직조판을 좌우로 펼친다. 목질 섬유가 격자 사이를 잇고 그 위로 녹색 장막이 여러 겹 형성되며, 작업복처럼 정돈된 섬유 전투복을 입힌다.",
    "personalPassives": [
      "screen",
      "workshop"
    ],
    "activeSkills": [
      "C09",
      "C07",
      "FA03"
    ],
    "growthModifiers": {},
    "specialty": "수피 직조",
    "tactics": "장막과 트루퍼 회복으로 밀집 채굴대를 유지한다",
    "weakness": "직접 화력이 낮다"
  },
  {
    "id": "A19",
    "name": "이오베나",
    "faction": "astra",
    "role": "지원",
    "attack_type": "원거리",
    "hp": 300,
    "atk": 91,
    "rng": 2,
    "mov": 3,
    "spd": 212,
    "defense": 0.14,
    "cost": 210,
    "art": "키가 작고 단정한 성인 여성 엘프형 외계인이다. 이마의 섬세한 사슴가지형 뿔이 앞쪽으로 갈라지고 한쪽 어깨에는 길이가 다른 속 빈 가지관을 묶어 단다. 목재 손목 조율구를 만지며 관의 마디 사이로 일정한 녹색 파장을 내보내고 짧은 섬유 상의와 분할 수피 하체 장비를 착용한다.",
    "personalPassives": [
      "workshop"
    ],
    "activeSkills": [
      "C09",
      "C01",
      "FA01"
    ],
    "growthModifiers": {},
    "specialty": "운반대 조율",
    "tactics": "채굴로를 따라 이동해 다친 트루퍼를 돌본다",
    "weakness": "엘리트 결투에는 기여하기 어렵다"
  },
  {
    "id": "A20",
    "name": "테라비온",
    "faction": "astra",
    "role": "지원",
    "attack_type": "원거리",
    "hp": 396,
    "atk": 112,
    "rng": 2,
    "mov": 2,
    "spd": 180,
    "defense": 0.17,
    "cost": 235,
    "art": "긴 팔다리의 장년 남성 엘프형 외계인으로, 이마에서 높고 넓게 갈라지는 사슴가지형 뿔을 갖는다. 길이가 다른 목재 조율봉을 양손에 들고 허리 뒤에 부채처럼 벌어진 가지 증폭판을 배치한다. 정돈된 목질 섬유 전투복과 수피 견갑의 결에 녹색 빛이 흐르며 한 팔을 높게 든 지휘 자세를 취한다.",
    "personalPassives": [
      "linked"
    ],
    "activeSkills": [
      "C09",
      "C08",
      "FA04"
    ],
    "growthModifiers": {},
    "specialty": "합주 지휘",
    "tactics": "후열에 머물며 전열의 체력과 사격 리듬을 유지한다",
    "weakness": "전열이 빠르게 전진하면 연결이 끊긴다"
  },
  {
    "id": "M01",
    "name": "제7대 아르덴",
    "faction": "monarch",
    "role": "수호",
    "attack_type": "근접",
    "hp": 323,
    "atk": 91,
    "defense": 0.29,
    "spd": 209,
    "mov": 4,
    "rng": 1,
    "cost": 240,
    "personalPassives": [
      "screen"
    ],
    "activeSkills": [
      "C09",
      "C07",
      "SM01"
    ],
    "growthModifiers": {},
    "specialty": "교대 호위",
    "tactics": "앞선 기사의 경로를 밟아 후속대의 진입을 지킨다",
    "weakness": "지원 범위에서 멀어지면 호위할 수 없다",
    "art": "날렵한 5등신 은색 기계 기사. 샴페인 골드 테두리, 앰버 동력축과 왕관·검·월계 문장. 왕관형 가로 눈금과 왼팔의 접이식 문장판 모양을 강조한다.",
    "memory": "일곱 번째 기체도 첫 호위 때 흠집 난 문장판을 물려받았다."
  },
  {
    "id": "M02",
    "name": "제4대 로웬",
    "faction": "monarch",
    "role": "수호",
    "attack_type": "근접",
    "hp": 320,
    "atk": 96,
    "defense": 0.28,
    "spd": 222,
    "mov": 4,
    "rng": 1,
    "cost": 225,
    "personalPassives": [
      "brace"
    ],
    "activeSkills": [
      "C09",
      "C04",
      "FM01"
    ],
    "growthModifiers": {},
    "specialty": "선두 기수",
    "tactics": "다음 기사가 진입할 빈칸을 깃발로 지정한다",
    "weakness": "표시한 칸을 적이 차지하면 교대가 막힌다",
    "art": "날렵한 5등신 은색 기계 기사. 샴페인 골드 테두리, 앰버 동력축과 왕관·검·월계 문장. 비대칭 망토와 어깨의 짧은 쌍기 모양을 강조한다.",
    "memory": "기수의 깃발은 대관식마다 한 줄씩 짧아진다."
  },
  {
    "id": "M03",
    "name": "제9대 발테르",
    "faction": "monarch",
    "role": "수호",
    "attack_type": "근접",
    "hp": 425,
    "atk": 103,
    "defense": 0.31,
    "spd": 198,
    "mov": 3,
    "rng": 1,
    "cost": 240,
    "personalPassives": [
      "shell"
    ],
    "activeSkills": [
      "C09",
      "C07",
      "FM03"
    ],
    "growthModifiers": {},
    "specialty": "행군 방벽",
    "tactics": "사격을 받아 내며 짧은 거리씩 전진한다",
    "weakness": "따로 전진한 돌격대를 따라잡기 어렵다",
    "art": "날렵한 5등신 은색 기계 기사. 샴페인 골드 테두리, 앰버 동력축과 왕관·검·월계 문장. 삼각 투구와 포개지는 날개형 장갑 모양을 강조한다.",
    "memory": "이전 여덟 대의 이동 기록이 오른쪽 날개 안에 남아 있다."
  },
  {
    "id": "M04",
    "name": "제2대 에크란",
    "faction": "monarch",
    "role": "수호",
    "attack_type": "근접",
    "hp": 300,
    "atk": 100,
    "defense": 0.26,
    "spd": 232,
    "mov": 4,
    "rng": 1,
    "cost": 210,
    "personalPassives": [
      "linked"
    ],
    "activeSkills": [
      "C09",
      "C03"
    ],
    "growthModifiers": {},
    "specialty": "측면 동행",
    "tactics": "측면으로 돌아 아군이 있는 길목에 합류한다",
    "weakness": "혼자 정면에 서면 연계가 끊어진다",
    "art": "날렵한 5등신 은색 기계 기사. 샴페인 골드 테두리, 앰버 동력축과 왕관·검·월계 문장. 낮은 이마선과 평행한 두 줄의 동력축 모양을 강조한다.",
    "memory": "짝을 잃은 첫 원정의 귀환 경로를 매번 가장 먼저 계산한다."
  },
  {
    "id": "M05",
    "name": "제6대 카이르",
    "faction": "monarch",
    "role": "돌격",
    "attack_type": "근접",
    "hp": 205,
    "atk": 107,
    "defense": 0.15,
    "spd": 248,
    "mov": 5,
    "rng": 1,
    "cost": 265,
    "personalPassives": [
      "charge"
    ],
    "activeSkills": [
      "C09",
      "C01",
      "FM02"
    ],
    "growthModifiers": {},
    "specialty": "선봉 기사",
    "tactics": "두 칸 이상 달려 적이 물러날 칸을 선점한다",
    "weakness": "진입로가 막히면 첫 공격 기회를 잃는다",
    "art": "날렵한 5등신 은색 기계 기사. 샴페인 골드 테두리, 앰버 동력축과 왕관·검·월계 문장. 앞으로 기운 뿔 하나와 뒤꿈치 가속기 모양을 강조한다.",
    "memory": "여섯 대가 남긴 최고 기록은 모두 후발대를 기다린 시간이다."
  },
  {
    "id": "M06",
    "name": "제3대 벨릭",
    "faction": "monarch",
    "role": "돌격",
    "attack_type": "근접",
    "hp": 215,
    "atk": 113,
    "defense": 0.13,
    "spd": 257,
    "mov": 4,
    "rng": 1,
    "cost": 220,
    "personalPassives": [
      "finish"
    ],
    "activeSkills": [
      "C09",
      "C03",
      "FM05"
    ],
    "growthModifiers": {},
    "specialty": "교대 추격",
    "tactics": "앞선 기사가 다치게 한 적의 퇴로로 이동한다",
    "weakness": "온전한 적을 혼자 상대하기 어렵다",
    "art": "날렵한 5등신 은색 기계 기사. 샴페인 골드 테두리, 앰버 동력축과 왕관·검·월계 문장. 갈라진 턱받이와 짧은 등 지느러미 모양을 강조한다.",
    "memory": "선대의 추격 명령서에는 늘 돌아올 길이 먼저 적혀 있다."
  },
  {
    "id": "M07",
    "name": "제8대 이솔트",
    "faction": "monarch",
    "role": "돌격",
    "attack_type": "근접",
    "hp": 230,
    "atk": 115,
    "defense": 0.17,
    "spd": 237,
    "mov": 4,
    "rng": 1,
    "cost": 235,
    "personalPassives": [
      "linked"
    ],
    "activeSkills": [
      "C09",
      "C08",
      "FM02"
    ],
    "growthModifiers": {},
    "specialty": "후속 돌파",
    "tactics": "표식을 이용해 먼저 들어간 아군 옆에 붙는다",
    "weakness": "동료가 먼저 이탈하면 화력이 떨어진다",
    "art": "날렵한 5등신 은색 기계 기사. 샴페인 골드 테두리, 앰버 동력축과 왕관·검·월계 문장. 긴 은색 술과 양쪽 허리의 회전 노즐 모양을 강조한다.",
    "memory": "동료와 같은 박자로 맞춘 관절음을 여덟 번째 몸에서도 지켰다."
  },
  {
    "id": "M08",
    "name": "제5대 제른",
    "faction": "monarch",
    "role": "돌격",
    "attack_type": "근접",
    "hp": 200,
    "atk": 113,
    "defense": 0.12,
    "spd": 246,
    "mov": 4,
    "rng": 1,
    "cost": 205,
    "personalPassives": [
      "lone"
    ],
    "activeSkills": [
      "C09",
      "C04"
    ],
    "growthModifiers": {},
    "specialty": "독립 전위",
    "tactics": "옆길로 우회해 뒤따르는 적을 분리한다",
    "weakness": "장시간 고립되면 철수하기 어렵다",
    "art": "날렵한 5등신 은색 기계 기사. 샴페인 골드 테두리, 앰버 동력축과 왕관·검·월계 문장. 모서리를 깎은 면갑과 비스듬한 편측 견갑 모양을 강조한다.",
    "memory": "사라진 선대가 보낸 마지막 좌표를 매 원정마다 경유한다."
  },
  {
    "id": "M09",
    "name": "제17대 트리스",
    "faction": "monarch",
    "role": "돌격",
    "attack_type": "근접",
    "hp": 250,
    "atk": 108,
    "defense": 0.19,
    "spd": 216,
    "mov": 3,
    "rng": 1,
    "cost": 245,
    "personalPassives": [
      "brace"
    ],
    "activeSkills": [
      "C09",
      "C01",
      "FM04"
    ],
    "growthModifiers": {},
    "specialty": "돌파 유지",
    "tactics": "첫 진입 뒤 다음 기사가 올 때까지 버틴다",
    "weakness": "먼 거리에서 체력을 잃으면 접근이 늦어진다",
    "art": "날렵한 5등신 은색 기계 기사. 샴페인 골드 테두리, 앰버 동력축과 왕관·검·월계 문장. 세로 홈이 난 금빛 면갑과 두꺼운 정강이 덮개 모양을 강조한다.",
    "memory": "동력축 안쪽에는 선대 열여섯 기의 서명이 남아 있다. 트리스는 후속대가 모두 돌아온 뒤에야 자기 이름을 새긴다."
  },
  {
    "id": "M10",
    "name": "제2대 레온",
    "faction": "monarch",
    "role": "돌격",
    "attack_type": "근접",
    "hp": 222,
    "atk": 125,
    "defense": 0.13,
    "spd": 240,
    "mov": 4,
    "rng": 1,
    "cost": 240,
    "personalPassives": [
      "drill"
    ],
    "activeSkills": [
      "C09",
      "C08"
    ],
    "growthModifiers": {},
    "specialty": "전열 분쇄",
    "tactics": "두꺼운 전열 한 곳에 집중해 틈을 낸다",
    "weakness": "빈칸으로 유인당하면 격노를 낭비한다",
    "art": "날렵한 5등신 은색 기계 기사. 샴페인 골드 테두리, 앰버 동력축과 왕관·검·월계 문장. 사자 갈기형 방열판과 금빛 턱선 모양을 강조한다.",
    "memory": "두 번째 몸으로 깨어나 가장 먼저 닳은 선대의 방열판을 찾았다."
  },
  {
    "id": "M11",
    "name": "제4대 오르트",
    "faction": "monarch",
    "role": "돌격",
    "attack_type": "근접",
    "hp": 195,
    "atk": 105,
    "defense": 0.12,
    "spd": 264,
    "mov": 4,
    "rng": 1,
    "cost": 190,
    "personalPassives": [
      "charge"
    ],
    "activeSkills": [
      "C09",
      "C03",
      "FM04"
    ],
    "growthModifiers": {},
    "specialty": "선행 정찰",
    "tactics": "다음 라운드의 진입선을 먼저 긋고 이탈한다",
    "weakness": "속박에 걸리면 생존하기 어렵다",
    "art": "날렵한 5등신 은색 기계 기사. 샴페인 골드 테두리, 앰버 동력축과 왕관·검·월계 문장. 바람을 가르는 매끈한 반월형 정수리 모양을 강조한다.",
    "memory": "가장 짧은 항로마다 뒤에 오는 기사를 위한 여백을 남긴다."
  },
  {
    "id": "M12",
    "name": "제3대 헤리온",
    "faction": "monarch",
    "role": "저격",
    "attack_type": "원거리",
    "hp": 190,
    "atk": 152,
    "defense": 0.1,
    "spd": 223,
    "mov": 2,
    "rng": 3,
    "cost": 265,
    "personalPassives": [
      "sight"
    ],
    "activeSkills": [
      "C09",
      "C08",
      "SM02"
    ],
    "growthModifiers": {},
    "specialty": "이동 관측",
    "tactics": "진입 지점 너머의 후열을 겨냥해 돌파를 돕는다",
    "weakness": "바로 옆에 적이 붙으면 거리 보정이 끊긴다",
    "art": "날렵한 5등신 은색 기계 기사. 샴페인 골드 테두리, 앰버 동력축과 왕관·검·월계 문장. 수평 관측창과 접히는 견갑 조준환 모양을 강조한다.",
    "memory": "세 번째 관측창 아래로 첫 전장의 수평선을 새겼다."
  },
  {
    "id": "M13",
    "name": "제3대 셀윈",
    "faction": "monarch",
    "role": "화력",
    "attack_type": "원거리",
    "hp": 205,
    "atk": 144,
    "defense": 0.12,
    "spd": 229,
    "mov": 3,
    "rng": 2,
    "cost": 240,
    "personalPassives": [
      "linked"
    ],
    "activeSkills": [
      "C09",
      "C04"
    ],
    "growthModifiers": {},
    "specialty": "근접 화력 지원",
    "tactics": "돌격대에 붙어 짧은 사선을 확보한다",
    "weakness": "밀어낼 공간이 없으면 이탈이 느리다",
    "art": "날렵한 5등신 은색 기계 기사. 샴페인 골드 테두리, 앰버 동력축과 왕관·검·월계 문장. 둥근 겹투구와 옆을 향한 앰버 렌즈 모양을 강조한다.",
    "memory": "선대가 쓰던 시야 보정값을 동료들의 눈높이에 맞춰 두었다."
  },
  {
    "id": "M14",
    "name": "제5대 라비엔",
    "faction": "monarch",
    "role": "제어",
    "attack_type": "근접",
    "hp": 250,
    "atk": 98,
    "defense": 0.17,
    "spd": 232,
    "mov": 4,
    "rng": 1,
    "cost": 230,
    "personalPassives": [
      "linked"
    ],
    "activeSkills": [
      "C09",
      "C05",
      "FM01"
    ],
    "growthModifiers": {},
    "specialty": "진입로 지정",
    "tactics": "옆길을 막고 빈칸에 후속대를 위한 표식을 남긴다",
    "weakness": "길이 갈라진 곳에서는 한쪽만 묶을 수 있다",
    "art": "날렵한 5등신 은색 기계 기사. 샴페인 골드 테두리, 앰버 동력축과 왕관·검·월계 문장. 길게 늘인 한 줄 기와 손목 신호등 모양을 강조한다.",
    "memory": "첫 깃발 끝자락에는 이제 없는 다리의 좌표가 박혀 있다."
  },
  {
    "id": "M15",
    "name": "제5대 타렌",
    "faction": "monarch",
    "role": "제어",
    "attack_type": "근접",
    "hp": 245,
    "atk": 90,
    "defense": 0.16,
    "spd": 218,
    "mov": 3,
    "rng": 1,
    "cost": 235,
    "personalPassives": [
      "brace"
    ],
    "activeSkills": [
      "C09",
      "C04",
      "SM02"
    ],
    "growthModifiers": {},
    "specialty": "진형 분리",
    "tactics": "적을 한 칸 밀어낸 뒤 모여드는 지점을 예고한다",
    "weakness": "예고 구역을 벗어나는 적에게 약하다",
    "art": "날렵한 5등신 은색 기계 기사. 샴페인 골드 테두리, 앰버 동력축과 왕관·검·월계 문장. 양 어깨의 동심원 공진판과 짧은 턱가리개 모양을 강조한다.",
    "memory": "기억을 넘길 때마다 울림의 길이가 한 박자씩 늘었다."
  },
  {
    "id": "M16",
    "name": "초대 니벨",
    "faction": "monarch",
    "role": "제어",
    "attack_type": "근접",
    "hp": 210,
    "atk": 93,
    "defense": 0.13,
    "spd": 249,
    "mov": 5,
    "rng": 1,
    "cost": 215,
    "personalPassives": [
      "lone"
    ],
    "activeSkills": [
      "C09",
      "C05",
      "FM05"
    ],
    "growthModifiers": {},
    "specialty": "외곽 봉쇄",
    "tactics": "바깥길을 먼저 잡아 상대의 합류를 늦춘다",
    "weakness": "주력 부대와 같이 움직이면 장점이 줄어든다",
    "art": "날렵한 5등신 은색 기계 기사. 샴페인 골드 테두리, 앰버 동력축과 왕관·검·월계 문장. 흠집 없는 무광 은색 면갑과 가느다란 안테나 모양을 강조한다.",
    "memory": "처음 깨어난 날, 계승 기록은 비어 있었다. 니벨이 직접 새긴 첫 경로는 동료들을 데리고 돌아온 길이다."
  },
  {
    "id": "M17",
    "name": "제2대 가렌스",
    "faction": "monarch",
    "role": "제어",
    "attack_type": "근접",
    "hp": 226,
    "atk": 96,
    "defense": 0.15,
    "spd": 230,
    "mov": 3,
    "rng": 1,
    "cost": 210,
    "personalPassives": [
      "finish"
    ],
    "activeSkills": [
      "C09",
      "C01"
    ],
    "growthModifiers": {},
    "specialty": "빈틈 차단",
    "tactics": "후퇴가 예상되는 칸을 먼저 공격하도록 예약한다",
    "weakness": "상대가 자리를 지키면 예측이 빗나간다",
    "art": "날렵한 5등신 은색 기계 기사. 샴페인 골드 테두리, 앰버 동력축과 왕관·검·월계 문장. 비스듬한 삼중 차광판과 검은 무릎 고리 모양을 강조한다.",
    "memory": "초대가 예측을 빗맞힌 칸만 따로 모아 매일 퇴로를 다시 계산한다."
  },
  {
    "id": "M18",
    "name": "제3대 브레아",
    "faction": "monarch",
    "role": "제어",
    "attack_type": "근접",
    "hp": 235,
    "atk": 101,
    "defense": 0.14,
    "spd": 241,
    "mov": 4,
    "rng": 1,
    "cost": 210,
    "personalPassives": [
      "shell"
    ],
    "activeSkills": [
      "C09",
      "C05"
    ],
    "growthModifiers": {},
    "specialty": "후열 차단",
    "tactics": "예측 사격과 속박을 다른 시점에 써서 퇴로를 닫는다",
    "weakness": "기동력이 낮은 적에게는 실익이 작다",
    "art": "날렵한 5등신 은색 기계 기사. 샴페인 골드 테두리, 앰버 동력축과 왕관·검·월계 문장. 옆으로 열린 월계형 수신기와 가느다란 팔 덮개 모양을 강조한다.",
    "memory": "이전 기체의 고장 난 수신기를 월계 장식으로 남겼다."
  },
  {
    "id": "M19",
    "name": "제4대 엘리온",
    "faction": "monarch",
    "role": "지원",
    "attack_type": "근접",
    "hp": 270,
    "atk": 85,
    "defense": 0.18,
    "spd": 229,
    "mov": 4,
    "rng": 1,
    "cost": 220,
    "personalPassives": [
      "medic"
    ],
    "activeSkills": [
      "C09",
      "C07",
      "SM01"
    ],
    "growthModifiers": {},
    "specialty": "궤도 정비",
    "tactics": "부상한 선봉과 함께 이동하며 보호막으로 교대 시간을 번다",
    "weakness": "지원 대상을 앞질러 나가면 수리하지 못한다",
    "art": "날렵한 5등신 은색 기계 기사. 샴페인 골드 테두리, 앰버 동력축과 왕관·검·월계 문장. 짧은 장갑 치마와 등 뒤의 접이식 정비 팔 모양을 강조한다.",
    "memory": "지난 세대가 끝내 고치지 못한 관절 하나를 늘 지니고 있다."
  },
  {
    "id": "M20",
    "name": "제2대 밀렌",
    "faction": "monarch",
    "role": "지원",
    "attack_type": "근접",
    "hp": 250,
    "atk": 90,
    "defense": 0.16,
    "spd": 238,
    "mov": 3,
    "rng": 1,
    "cost": 185,
    "personalPassives": [
      "workshop"
    ],
    "activeSkills": [
      "C09",
      "C03",
      "FM03"
    ],
    "growthModifiers": {},
    "specialty": "시종 호송",
    "tactics": "운반로로 빠르게 복귀해 시종과 후속대에 합류한다",
    "weakness": "혼자 길목을 지킬 화력이 부족하다",
    "art": "날렵한 5등신 은색 기계 기사. 샴페인 골드 테두리, 앰버 동력축과 왕관·검·월계 문장. 둥근 눈창 두 개와 등쪽의 공구 수납 날개 모양을 강조한다.",
    "memory": "구출한 시종들의 호출음을 출격 신호로 쓴다."
  }
];
const ART = {
  "union": "./territos/union.jpg",
  "black_comet": "./territos/black_comet.jpg",
  "astra": "./territos/astra.jpg"
};

;
// Roster IDs are stable save keys. Packages can reference the existing art without moving it.
const FactionRegistry = (() => {
  const packages = new Map(), identities = new Map();
  function register(p) {
    if (!/^[a-z][a-z0-9_]*$/.test(p.id) || packages.has(p.id)) throw Error('Invalid or duplicate faction: '+p.id);
    for (const key of ['n','english','lore','color','obj','kind','token','carrier','trooper','visuals','audio','ai','balance','passives','elites'])
      if (!p[key]) throw Error('Missing faction field: '+key);
    if (typeof p.active!=='boolean' || typeof p.released!=='boolean' || !Array.isArray(p.passives) ||
        !Array.isArray(p.elites) || !p.elites.length || new Set(p.elites).size!==p.elites.length ||
        p.elites.some(id=>identities.has(id)||!UNITS.some(u=>u.id===id&&u.faction===p.id))) throw Error('Invalid faction roster: '+p.id);
    if(!/^#[0-9a-f]{6}$/i.test(p.color)||!p.carrier.art||!p.trooper.art||!p.visuals.rig||!p.audio.flip||
        p.elites.some(id=>!(/^[A-Z][A-Z0-9_]*[0-9]$/.test(id)))||p.passives.some(id=>typeof id!=='string'))throw Error('Invalid faction assets or skills: '+p.id);
    p.elites.forEach((id,index)=>identities.set(id,index));
    packages.set(p.id,p);
  }
  const all = () => Array.from(packages.values());
  function validate(){
    for(const f of all()){
      if(f.active&&f.released&&f.elites.length<8)throw Error('Incomplete playable deck: '+f.id);
      for(const u of f.elites.map(id=>UNITS.find(row=>row.id===id))){
        const personal=u.personalPassives||[],active=u.activeSkills||[];
        if(new Set(personal).size!==personal.length||personal.some(id=>!FieldAbilities.hasPassive(id))||
          FieldAbilities.activeList(u).length!==active.length)throw Error('Invalid elite abilities: '+u.id);
      }
      if(f.passives.some(id=>!FieldAbilities.hasPassive(id)))throw Error('Missing passive in '+f.id);
    }
  }
  return {register,validate,all,index:id=>identities.get(id),active:()=>all().filter(f=>f.active&&f.released),get:id=>packages.get(id),
    roster:id=>packages.get(id)?.elites.map(key=>UNITS.find(u=>u.id===key))||[],
    defaults:()=>Object.fromEntries(all().map(p=>[p.id,{...p.balance}]))};
})();

;
// Shared by the player and pinned simulator. Presentation only consumes passive cues.
const FieldAbilities = (() => {
  const passives=new Map(), skills=new Map();
  const key=u=>u.side+'/'+(u.id||'trooper-'+u.serial);
  function list(u){
    const ids=[...FactionRegistry.get(u.faction).passives,RolePassives.get(u.role)?.id,];
    return [...new Set(ids)].map(id=>passives.get(id)).filter(p=>p?.enabled);
  }
  function settings(u){return state?.factionBalance?.[u.faction]||globalThis.CORIUM_RELEASE?.economy?.factions?.[u.faction]||FactionRegistry.get(u.faction).balance}
  function recoveryAmount(target,amount){
    const missing=target.id?target.hp-target.curhp:target.members?TrooperCorps.missing(target):target.maxhp-target.hp;
    return Math.max(0,Math.min(missing,amount*(target.skillId==='PA17'?1.25:1)*(target.healingReceived??1)*(1+CoriumLead.bonus(target,"heal"))));
  }
  function emit(event,u,detail){
    if(!u?.id)return;
    for(const id of FactionRegistry.get(u.faction).passives){const p=passives.get(id);if(p?.enabled)p.events?.[event]?.(u,detail)}
    RolePassives.get(u.role)?.events?.[event]?.(u,detail);
  }
  function modifier(u,name,sources){
    let sum=0;
    function add(id,delta){sum+=delta;if(delta&&sources)sources.push({id,delta})}
    for(const id of FactionRegistry.get(u.faction).passives){
      const rule=passives.get(id);
      if(rule?.enabled&&rule.modify)add(id,rule.modify(u,name));
    }
    for(const effect of u.modifiers||[])if(effect.stat===name)add(effect.source,(effect.flat||0)+u[name]*(effect.relative||0));
    return sum;
  }
  function defenseOnHit(u){
    return state.phase==='action'&&u.order?.kind==='guard'?stat(u,'defense'):0;
  }
  function stat(u,name,sources){
    let n=u[name]+modifier(u,name,sources)+CoriumLead.bonus(u,name,sources);
    if(name==='atk'){
      const bonus=SeasonActives.innate(u),loss=SeasonActives.current(u,'weaken')?.strength||0;
      if(bonus&&sources)sources.push({id:u.skillId,delta:n*bonus});
      n*=(1+bonus)*(1-loss);
    }
    const boost=name==='atk'&&u.activeEffects&&SeasonActives.current(u,'boost');
    if(boost){const delta=n*boost.strength;n+=delta;if(sources)sources.push({id:boost.id,delta})}
    if(name==='mov')return Math.max(0,RolePassives.movement(u,n,sources));
    return name==='defense'?Math.min(1,Math.max(0,n)):Math.max(0,n);
  }
  function metric(id,u,value){
    const row=state.passiveMetrics[id]??={count:0,total:0,roles:{}};
    row.count++;row.total+=value;
    const role=row.roles[u.role]??={count:0,total:0};role.count++;role.total+=value;
  }
  function cue(type,u,amount,from=u,protectedUnit=null){
    if(amount<=0)return;
    metric(type,u,amount);
    if(typeof DeploymentHUD!=='undefined'&&['aid','medic','root','resonance'].includes(type))DeploymentHUD.heal(from,amount);
    const rule=passives.get(type),personal=rule&&rule.scope!=='faction';
    if(personal){
      const last=u.lastPersonalCue??={};
      if(state.elapsed-(last[type]??-Infinity)<1.2)return;
      last[type]=state.elapsed;
    }
    if(state.passiveCues.length>=18)state.passiveCues.shift();
    if(type==='plunder')state.lastPlunder[u.side]=state.elapsed;
    state.passiveCues.push({type,at:state.elapsed,x:from.x,y:from.y,unit:u,amount,...(protectedUnit?{protectedAt:tilePosition(protectedUnit)}:{}),label:personal?passives.get(type).name:null});
    audio('passive/'+type,u);
  }
  function registerPassive(p){if(!p.id||passives.has(p.id))throw Error('Duplicate passive');passives.set(p.id,{enabled:true,scope:'faction',...p,icon:'skill-'+p.id})}
  function registerSkill(s){
    if(!s.id||skills.has(s.id)||!Number.isInteger(s.cooldownRounds)||s.cooldownRounds<1||
      !['self','ally','enemy','tile','area'].includes(s.target)||typeof s.apply!=='function')throw Error('Invalid skill');
    s.icon='skill-'+s.id;skills.set(s.id,s);
  }
  const activeList=u=>[...new Set([...(u.activeSkills||[]),u.skillId].filter(Boolean))].map(id=>skills.get(id)).filter(Boolean);
  function skillFor(u,id){
    const requested=id||u.skillId;
    // C09 is the existing movement resolver and animation key, not a roster skill.
    if(requested==='C09'&&u.actionCommands?.includes('evade'))return SeasonActives.configured(skills.get('C09'));
    const s=activeList(u).find(s=>!requested||requested===s.id);
    return s?.effect?SeasonActives.configured(s):s;
  }
  function impact(source,target,base,hit){
    if(!state?.captains)return base;
    let damage=base;
    const available=target.id?target.curhp:Math.max(0,target.hp);
    function apply(owner,id,rule){
      if(!rule)return;
      const multiplier=rule(owner,source,target);
      const next=damage*multiplier;
      if(hit&&(owner===source||multiplier>1))hit.potential*=multiplier;
      if(next!==damage){
        const amount=Math.abs(Math.min(available,next)-Math.min(available,damage));
        if(amount>0)FieldAbilities.cue(id,owner,amount,target);
        damage=next;
      }
    }
    // Only one allied screen covers a target, including a trooper sharing the provider's tile.
    let screen;
    for(const ally of state.captains){
      if(!ally.live||ally===target||ally.side!==target.side||attackDistance(ally,target)>1)continue;
    }
    if(screen)apply(screen,'screen',passives.get('screen').cover);
    return damage;
  }
  // Round-normalized progress remains monotonic even if an action overruns its estimate.
  function phaseClock(){
    const fraction=state.phase==='action'?.5+.5*Math.min(1,Math.max(0,state.time/(state.actionBudget||CFG.action))):.5*Math.min(1,Math.max(0,1-state.left/CFG.command));
    return state.cooldownClock=Math.max(state.cooldownClock||0,state.round+fraction);
  }
  function status(u,id,planning=false){
    if(waitingForCommand(u))return {name:'PHASE LOCKED'};
    if(CoriumEnergy.enabled()){
      if(CoriumEnergy.stunned(u))return {name:'PHASE LOCKED'};
      if(id!=='C09'){
        if(planning||id!==CoriumEnergy.skill(u))return {name:'PHASE LOCKED'};
        if(CoriumEnergy.value(u)<100)return {name:'CHARGING',progress:CoriumEnergy.value(u)/100};
      }
    }
    const s=skillFor(u,id);if(!s)return {name:'COMING SOON'};
    if(!u.live||state.winner!==null)return {name:'DISABLED'};
    const cd=state.cooldowns[key(u)+'/'+s.id];
    if(cd&&(state.round<cd.round||state.round===cd.round&&state.phase!=='action'&&!planning)){
      const progress=Math.max(0,Math.min(.999,(phaseClock()-cd.start)/(cd.round+.5-cd.start)));
      return {name:'COOLDOWN',remaining:Math.max(0,cd.round-state.round),progress};
    }
    if(['evade','dash','swap','breakthrough'].includes(s.effect)&&RolePassives.suppressed(u))return {name:'PHASE LOCKED'};
    if(s.effect==='heist'&&(RolePassives.suppressed(u)||SeasonActives.current(u,'bind')))return {name:'PHASE LOCKED'};
    if(isAutomatic(s.id)&&(planning||state.phase!=='action'||s.effect==='evade'&&SeasonActives.current(u,'bind')))return {name:'PHASE LOCKED'};
    const origin=planning?plannedOrigin(u,'skill/'+s.id):u;
    if(s.effect==='backstep'&&(RolePassives.suppressed(u)||SeasonActives.current(u,'bind')))return {name:'PHASE LOCKED'};
    if((s.effect==='snare'||s.effect==='backstep')&&(inOrderBerth(u,origin)||inOrderBerth({side:1-u.side},origin)))return {name:'BASE LOCKED'};
    if((planning?inOrderBerth(u,origin):inHomeBerth(u,origin))&&(s.target==='enemy'||s.effect==='flash'||['burst','bomb','orbital','trap','bell'].includes(s.effect)))return {name:'BASE LOCKED'};
    if(state.pause||(planning?state.phase==='command'&&!canPlan(u):state.phase!=='action')||s.window&&!planning&&!s.window(u))return {name:'PHASE LOCKED'};
    if(planning&&u.commands?.includes('skill/'+s.id))return {name:'QUEUED'};
    if(state.castQueue.some(r=>r.unit===u&&r.id===s.id))return {name:'CASTING'};
    return {name:u.mode==='skill'&&u.targetSkillId===s.id?'TARGETING':'READY'};
  }
  function valid(side,u,target,id,planning=false){
    const s=skillFor(u,id);
    if(!s||side!==u.side||!u.live||!state.captains.includes(u)||!['READY','TARGETING'].includes(status(u,id,planning).name))return false;
    const origin=planning?plannedOrigin(u,'skill/'+s.id):u;
    const caster=origin===u?u:{...u,x:origin.x,y:origin.y,planningUnit:u};
    const at=target===u?caster:target;
    if(s.target==='enemy'&&(!target||!lineOfSight(caster,at)))return false;
    if(s.target==='self'&&target!==u)return false;
    if(s.target==='ally'||s.target==='enemy'){
      if(!target||!state.captains.includes(target)&&!state.troops.includes(target)||
        !(target.id?target.live:target.hp>0)||(target.side===side)!==(s.target==='ally'))return false;
    }else if(!target||!Number.isInteger(target.x)||!Number.isInteger(target.y)||target.x<0||target.y<0||target.x>=fieldSize()||target.y>=fieldSize())return false;
    return attackDistance(caster,at)<=(s.range??Infinity)&&(!s.condition||s.condition(caster,at));
  }
  function request(side,u,target,id){
    if(CoriumEnergy.enabled()&&id!=='C09')return false;
    if(isAutomatic(id))return playerSkill(side,u,null,id);
    if(!valid(side,u,target,id))return false;
    const s=skillFor(u,id);

    if(s.effect)SeasonActives.feedback(u,target,s,'cast');
    state.castQueue.push({side,unit:u,target,id:s.id,round:state.round,at:state.elapsed+(s.castTime||0)});u.mode=null;u.targetSkillId=null;return true;
  }
  function orderSkill(side,u,target,id){
    if(CoriumEnergy.enabled()&&id!=='C09')return false;
    if(!valid(side,u,target,id,true))return false;
    const s=skillFor(u,id),cmd='skill/'+s.id;
    if(u.order?.kind==='guard')cancelCommand(u,'guard');
    (u.skillTargets??={})[cmd]=s.target==='area'||s.target==='tile'?tilePosition(target):target;
    recordCommand(u,cmd);revalidateWithdrawal(u);u.mode=null;u.targetSkillId=null;return true;
  }
  function release(side,unit,target,s,hits){
    const departure=tilePosition(unit);
    const startCell=cellKey(unit);
    s.apply(unit,target,hits);
    if(cellKey(unit)!==startCell&&(s.effect==='backstep'||['dash','evade','swap','breakthrough','heist'].includes(s.effect)))
      followAfterSkill(unit);
    if(CoriumEnergy.enabled())CoriumEnergy.released(unit,s,target,departure);
    if(!CoriumEnergy.enabled()||s.id==='C09')state.cooldowns[key(unit)+'/'+s.id]={round:state.round+s.cooldownRounds,start:phaseClock()};
    emit('skill',unit,{target});
  }
function isAutomatic(id){return id==='C09'||id==='C01'||id==='FA03'||id==='FB04'||id==='SA01'}
function evadeTarget(u){
  if(!u?.live||state.phase!=='action')return null;
  const cells=SeasonActives.evasionCells(u).filter(p=>valid(u.side,u,p,'C09'));
  if(!cells.length)return null;
  // Troopers attack other troopers only. Their bodies still occupy cells.
  const foes=state.captains.filter(v=>v.live&&v.side!==u.side&&!inHomeBerth(v))
    .map(v=>({v,range:stat(v,'rng')}));
  let best=null,margin=-Infinity,risk=Infinity;
  for(const p of cells){
    let gap=8,exposed=false;
    for(const {v,range} of foes){
      // Ignore the departing unit as a screen, including on sniper rays.
      if(basicAttackInRange(v,p,range)&&basicAttackSight(v,p,false,null,v,u)){
        exposed=true;break;
      }
      gap=Math.min(gap,attackDistance(v,p)-range);
    }
    if(exposed)continue;
    const danger=SeasonActives.evadeDanger(u,p,[]);
    if(danger<risk||danger===risk&&gap>margin){best=p;risk=danger;margin=gap}
  }
  // The caller elected to spend the skill. If every exit is exposed,
  // sample the full legal set exactly once using the match's own RNG.
  return best||cells[Math.floor(Math.random()*cells.length)];
}
function drainValue(u,v,raw,hp){
  const strength=k=>SeasonActives.current(v,k)?.strength||0;
  const armor=v.id?defenseOnHit(v):Math.min(.6,state.upgrades[v.side][0]*.02);
  const power=raw*(1-armor)*(v.id?1:state.economy.trooperCombat.eliteDamageTakenPercent/100);
  let loss=impact(u,v,power,null,true);
  if(v.id&&berthProtection(v))loss*=.5;
  loss*=1+strength('mark');
  loss*=1-strength('cover');
  return recoveryAmount(u,Math.max(0,Math.min(hp,loss-strength('shield')))*.5);
}
function quickTarget(u,id){
  if(!u?.live||state.phase!=='action'||!isAutomatic(id))return null;
  if(id==='C09')return evadeTarget(u);
  const skill=skillFor(u,id);
  if(!skill||!['READY','TARGETING'].includes(status(u,id).name))return null;
  const power=stat(u,'atk')*skill.power;
  let pick=null,top=-1,least=Infinity;
  for(const v of [...state.captains,...state.troops]){
    if(!valid(u.side,u,v,id))continue;
    const hp=v.id?v.curhp:v.hp;
    const rank=id==='FB04'?Math.min(power,SeasonActives.current(v,'shield')?.strength||0):
      id==='SA01'?drainValue(u,v,power,hp):id==='C01'?Number(!!v.id):
      Number(!!(SeasonActives.current(v,'bind')||SeasonActives.current(v,'mark')));
    const health=id==='FA03'?hp/Math.max(1,v.id?v.hp:v.maxhp):hp;
    if(rank>top||rank===top&&health<least){pick=v;top=rank;least=health}
  }
  return pick;
}
  function playerSkill(side,u,target,id){
    if(CoriumEnergy.enabled()&&id!=='C09')return false;
    if(isAutomatic(id)){
      if(side!==u?.side||state.phase!=='action')return false;
      target=quickTarget(u,id);
      if(!target)return false;
    }
    if(state.phase==='command')return orderSkill(side,u,target,id);
    if(state.phase!=='action'||!valid(side,u,target,id))return false;
    const s=skillFor(u,id),hits=[];
    if(s.effect)SeasonActives.feedback(u,target,s,'cast',true);
    release(side,u,target,s,hits);settleHits(hits);
    // Consume a later reservation for this same skill without interrupting the current move or volley.
    const command='skill/'+id,first=u.actionIndex||0,index=u.commands?.indexOf(command,first)??-1;
    if(index>=0){
      u.commands.splice(index,1);delete u.skillTargets?.[command];
      if(index===first){u.actionAt=null;u.skillStarted=false}
    }
    u.mode=null;u.targetSkillId=null;
    return true;
  }
  function flush(hits,units){
    if(!state.castQueue.length)return;
    const due=r=>r.at<=state.elapsed+1e-8&&(!units||units.includes(r.unit));
    const work=state.castQueue.filter(due).sort((a,b)=>a.at-b.at||key(a.unit).localeCompare(key(b.unit)));
    state.castQueue=state.castQueue.filter(r=>!due(r));
    for(const {side,unit,target,round,id} of work){
      if(round!==state.round||!valid(side,unit,target,id)||
         CoriumEnergy.enabled()&&!CoriumEnergy.allowed(unit,skillFor(unit,id),target)){
        const s=skillFor(unit,id);if(s?.effect)SeasonActives.row(s).failed++;continue;
      }
      release(side,unit,target,skillFor(unit,id),hits);
    }
  }
  function definitions(kind){return Array.from(kind==='active'?skills.values():passives.values(),s=>({...s}))}
  return {isAutomatic,evadeTarget,quickTarget,definitions,hasPassive:id=>passives.has(id),list,settings,recoveryAmount,stat,defenseOnHit,emit,metric,cue,key,registerPassive,registerSkill,activeList,skillFor,impact,status,valid,orderSkill,playerSkill,request,flush};
})();

// Personal traits alter settled attacks or issue one clamped recovery at an action boundary.
// They never schedule extra attacks, consume movement or advance a cooldown.
const EliteTraits=(()=>{
  function trait(id,name,icon,description,rules){
    FieldAbilities.registerPassive({id,name,icon,scope:'personal',describe:typeof description==='function'?description:()=>description,...rules});
  }
  function attack(id,name,description,bonus,when){
    trait(id,name,'strike',description,{outgoing:(u,s,t)=>when(u,t)?1+bonus:1});
  }
  function heal(id,name,description,amount,targets){
    trait(id,name,'sprout',description,{events:{actionEnd(u){
      if(!u.live||u.lastCare?.[id]===state.round)return;
      (u.lastCare??={})[id]=state.round;
      const pool=targets(u).filter(t=>t.id?t.live&&t.curhp<t.hp:t.hp>0&&t.hp<t.maxhp);
      const fraction=t=>t.id?t.curhp/t.hp:t.hp/t.maxhp;
      pool.sort((a,b)=>fraction(a)-fraction(b)||FieldAbilities.key(a).localeCompare(FieldAbilities.key(b)));
      const t=pool[0];if(!t)return;
      const actual=FieldAbilities.recoveryAmount(t,amount);
      if(t.id)t.curhp+=actual;else if(t.members)TrooperCorps.heal(t,actual);else t.hp+=actual;if(actual>0)t.healedAt=state.elapsed;
      FieldAbilities.cue(id,u,actual,t);
    }}});
  }
  const neighborsOf=u=>state.captains.filter(t=>t!==u&&t.side===u.side&&t.live&&attackDistance(u,t)<=1);
  const teamCrew=u=>state.troops.filter(t=>t.side===u.side&&attackDistance(t,u)<=2);
  const nearMine=u=>state.mines.some(([x,y])=>attackDistance(u,{x,y})<=1);
  trait('screen','엄호막','guard','주변 1칸 아군이 받는 피해를 12% 줄입니다 엄호막끼리는 중첩되지 않습니다',{cover:()=>.88});
  trait('brace','충격 분산','guard','1칸 이내에서 받는 피해를 15% 줄입니다',{incoming:(u,s)=>attackDistance(s,u)<=1?.85:1});
  trait('shell','원거리 장갑','guard','2칸 이상 떨어진 공격자에게 받는 피해를 22% 줄입니다',{incoming:(u,s)=>attackDistance(s,u)>=2?.78:1});
  attack('linked','교차 조준','주변 1칸에 아군 엘리트가 있으면 피해가 14% 증가합니다',.14,u=>neighborsOf(u).length>0);
  attack('drill','장갑 파쇄','기본 방어력이 28% 이상인 적 엘리트에게 피해가 24% 증가합니다',.24,(u,t)=>t.id&&t.defense>=.28);
  attack('charge','돌입 충격','이번 액션에 실제로 2칸 이상 이동한 뒤 피해가 22% 증가합니다',.22,u=>state.phase==='action'&&u.motion?.actual.length>=2);
  attack('sight','거리 보정','3칸 이상 떨어진 적에게 피해가 18% 증가합니다. 린 메이전은 2칸에서 적용됩니다',.18,(u,t)=>u.id==='U11'?attackDistance(u,t)===2:attackDistance(u,t)>=3);
  attack('cargo','화물 사냥','코리움을 운반 중인 적 트루퍼에게 피해가 38% 증가합니다',.38,(u,t)=>!t.id&&t.carry>0);
  attack('finish','틈새 포착','남은 체력이 40% 이하인 적에게 피해가 22% 증가합니다',.22,(u,t)=>(t.id?t.curhp/t.hp:t.hp/t.maxhp)<=.4);
  attack('lone','단독 습격','주변 1칸에 아군 엘리트가 없으면 피해가 16% 증가합니다',.16,u=>!neighborsOf(u).length);
  attack('mine','광맥 감응','광산 주변 1칸에서 공격하면 피해가 16% 증가합니다',.16,nearMine);
  attack('rage','역류','자신의 체력이 절반 이하일 때 피해가 28% 증가합니다',.28,u=>u.curhp<=u.hp*.5);
  heal('medic','응급 처치','액션 종료 시 주변 1칸 아군 엘리트 중 체력 비율이 가장 낮은 1기를 42 회복합니다',42,neighborsOf);
  heal('workshop','현장 정비','액션 종료 시 주변 2칸 아군 트루퍼 중 체력 비율이 가장 낮은 1기를 32 회복합니다',32,teamCrew);
  heal('root','광맥 착근',(settings,u)=>'광산 주변 1칸에서 액션을 마치면 자신의 체력을 '+30*(u?.healingReceived??1)+' 회복합니다',30,u=>nearMine(u)?[u]:[]);
  return {nearMine};
})();

;
// Season-one definitions are shared by the collection, player, AI and archived LAB engines.
const SeasonActives=(()=>{
  const entries=new Map(),briefs={"C01":"적 한 기에 강한 일격","C03":"빈칸까지 직선 돌진","C04":"적을 뒤로 한 칸 밀기","C05":"이동 봉쇄 · 공격은 가능","C07":"받는 피해를 보호막으로 흡수","C08":"이번 라운드 공격력 증가","C09":"주변 8방향 빈칸으로 즉시 회피","FU01":"표식이 찍힌 적에게 추가 피해","FU02":"주변 아군과 트루퍼 피해 감소","FU03":"아군과 사거리가 겹친 적 타격 · 표식 시 ×1.5","FU04":"아군 속박 해제 후 한 칸 당겨 보호막 부여","FU05":"적 엘리트의 기본 공격과 경계를 2초간 무력화","SU01":"예고한 구역을 위성으로 폭격","SU02":"아군 엘리트를 베이스로 후송","FB01":"적을 내 쪽으로 한 칸 당기기","FB02":"잠시 후 폭발하는 폭탄 투척","FB03":"화물 탈취 또는 엘리트 사격 후 한 칸 후퇴","FB04":"위력만큼 적 보호막을 빼앗은 뒤 타격","FB05":"적을 따라가며 폭발 · 한 명만 맞으면 피해 절반","SB01":"최대 체력 12%를 소모해 공격력 증가","SB02":"적이 밟으면 폭발하는 지뢰 설치","FA01":"구역 안 아군을 매초 회복","FA02":"장벽으로 양쪽의 이동 차단","FA03":"속박과 표식 제거 후 회복 · 제압은 유지","FA04":"최대 체력 10%를 써서 부상자 최대 2기 회복","FA05":"첫 적을 3초 속박 · 준 피해만큼 회복","SA01":"준 피해의 절반만큼 내 체력 회복","SA02":"다른 아군 엘리트와 자리 교환","FM01":"다른 아군 기사가 깃발을 밟으면 계승","FM02":"다른 아군의 표식까지 직선 돌파 후 계승","FM03":"다른 아군 기사 즉시 계승 · 이번 액션만","FM04":"참격 · 다음 라운드부터 표식 활성 · 계승 시 ×1.5","FM05":"주변 타격 후 후퇴 · 출발 칸에 즉시 표식","SM01":"아군 보호막과 반격 1회 · 계승 시 보호막 ×1.5","SM02":"예고한 구역을 타격 · 중심 피해 ×1.5"};
  function define(id,name,english,effect,target,range,radius,power,duration,castTime,cooldownRounds,description,policy,icon,sfx){
    const faction={U:'union',B:'black_comet',A:'astra',M:'monarch'}[id[1]];
    const tuning={range,radius,power,duration,castTime,cooldownRounds};
    const rule={id,name,english,effect,target,...tuning,description,policy,icon,sfx,faction,
      durationUnit:['C08','FA02','FM01'].includes(id)?'turn':'second',
      // Retain S-prefixed keys for saved cooldowns, tuning, sound and animation.
      category:faction?'세력 전용':'공통',
      condition:(u,t)=>legal(u,t,configured(rule)),apply:(u,t,hits)=>activate(u,t,configured(rule),hits)};
    rule.brief=briefs[id];entries.set(id,{rule,tuning});FieldAbilities.registerSkill(rule);
  }
  define('C01','강타','Heavy Strike','damage','enemy',1,0,1.20,0,.25,3,'적 한 기에 공격력 비례 피해를 줍니다','낮은 체력의 적','strike','slash');
  define('C03','돌진','Dash','dash','tile',2,0,0,0,.10,2,'빈칸까지 직선으로 돌진합니다','교전 거리 확보','speed','thrust');
  define('C04','넉백','Knockback','push','enemy',1,0,0,0,.15,2,'적을 반대 방향의 빈칸으로 한 칸 밀어냅니다','아군 주변의 적','move','impact');
  define('C05','속박','Bind','bind','enemy',3,0,0,5,.15,2,'대상의 이동을 제한합니다. 공격은 가능합니다','이동 중인 적과 운반병','lock','mineHit');
  define('C07','보호막','Barrier','shield','self',0,0,.85,4,.15,2,'자신에게 피해를 먼저 흡수하는 보호막을 부여합니다','피격 직전의 자신','guard','shield');
  define('C08','격노','Enrage','boost','self',0,0,.50,1,.15,2,'이번 라운드가 끝날 때까지 자신의 공격력을 높입니다','공격을 시작하기 직전의 자신','spark','recharge');
  define('C09','긴급 회피','Evasive Step','evade','tile',1,0,0,0,0,3,'액션 중 선택한 주변 8방향 빈칸으로 즉시 한 칸 이동합니다','공격 범위나 예고된 위험 구역에서 벗어날 때','speed','withdraw');
  define('FU01','집중 사격','Focus Fire','mark','enemy',3,0,.20,4,.25,2,'표식이 있는 적에게 가하는 피해가 증가합니다','아군 화망 안의 적','pin','shot');
  define('FU02','전술 엄호','Tactical Cover','cover','self',0,1,.22,4,.15,2,'주변 아군 엘리트와 트루퍼가 받는 피해를 줄입니다','교전 중인 호송대','cover','shield');
  define('FB01','고철 갈고리','Scrap Hook','pull','enemy',3,0,0,0,.25,2,'적을 자신 쪽의 빈칸으로 한 칸 끌어옵니다','적 운반병과 후열','hook','haul');
  define('FB02','고철 폭탄','Scrap Bomb','bomb','area',3,1,.85,.8,.20,2,'투척한 폭탄이 지연 후 주변에서 폭발합니다','광산 주변의 적 밀집','bomb','blast');
  define('FA01','생명의 씨앗','Seed of Life','grove','area',3,1,.27,3,.25,2,'지정 구역의 아군을 매초 회복합니다','부상자가 모인 칸','sprout','resonance');
  define('FA02','뿌리 장벽','Root Barrier','wall','tile',3,0,0,2,.25,2,'빈칸에 장벽을 세워 시전 라운드와 다음 라운드 종료까지 양측의 이동을 막습니다','적의 다음 진입 칸','wall','mineHit');
  define('SU01','위성 포격','Orbital Strike','orbital','area',5,1,1.25,1.1,.35,3,'표적을 예고한 뒤 궤도에서 폭격합니다','원거리 적 집결지','orbital','blast');
  define('SU02','긴급 후송','Emergency Evacuation','evac','ally',3,0,0,0,.30,3,'아군 엘리트를 아군 베이스의 빈칸으로 후송합니다','빈사 상태의 아군 엘리트','withdraw','departure');
  define('SB01','엔진 과부하','Engine Overdrive','overdrive','self',0,0,.55,4,.15,2,'최대 체력의 12%를 소모해 잠시 공격력을 높입니다','체력 여유가 있는 교전','engine','thrust');
  define('SB02','고물 지뢰','Scrap Mine','trap','tile',2,0,1.30,8,.25,2,'빈칸에 적이 진입하면 폭발하는 지뢰를 설치합니다','적 채굴·운반 동선','trap','blast');
  define('SA01','생명 흡수','Life Drain','drain','enemy',2,0,.80,0,.25,2,'실제 가한 피해의 절반만큼 자신을 회복합니다','부상 시 가까운 적','drain','resonance');
  define('SA02','공명 전이','Resonance Shift','swap','ally',3,0,0,0,.20,2,'다른 아군 엘리트와 위치를 교환합니다','위험한 아군을 안전한 칸으로','swap','recharge');

  define('FM01','왕의 깃발','Royal Standard','standard','tile',3,0,0,1,.15,2,'빈칸에 깃발 설치 · 다른 아군 기사가 밟을 때까지 유지','후속대가 들어갈 빈칸','pin','skill');
  define('FM02','기사단 돌파','Knightly Advance','breakthrough','tile',3,0,0,0,.1,2,'직선상의 빈 아군 기동 기록 또는 깃발까지 돌파해 계승합니다. 속박 중에는 쓸 수 없습니다.','막히지 않은 직선 경로','speed','thrust');
  define('SM01','왕실 호위','Royal Escort','oath','ally',2,0,.75,4,.15,2,'아군 엘리트에게 보호막 부여 · 계승 중 흡수량 ×1.5. 보호막으로 기본 공격이나 경계를 막으면 한 번 반격. 호위 기사 생존과 아군의 시야 필요','먼저 진입한 아군','guard','guard');
  define('SM02','심판의 종','Judgment Bell','bell','area',3,1,.70,1,.25,3,'지정 구역에 공진 신호를 예고합니다. 지연 후 중심의 적에게는 1.5배 피해를 줍니다.','이동 경로가 제한된 적','strike','impact');
  define(...["FU03","교차 포화","Crossfire","crossfire","enemy",3,0,0.85,0,0.22,2,"다른 아군 엘리트도 기본 공격할 수 있는 적을 함께 조준합니다. 집중 사격 표식이 남아 있으면 위력이 1.5배가 됩니다","먼저 아군의 사거리를 겹치고 표식을 남기세요","skill-FU03","shot"]);
  entries.get("FU03").rule.catalog={"tags":["공격","강화"],"revision":"1.570"};
  define(...["FU04","구조 와이어","Rescue Line","rescue","ally",3,0,0.54,3,0.15,3,"2~3칸 떨어진 아군 엘리트의 속박을 풀고 내 쪽으로 한 칸 당깁니다. 구조한 아군에게 보호막을 줍니다","아군이 끌려올 칸을 비우세요. 속박은 풀 수 있지만 제압된 아군은 당길 수 없습니다","skill-FU04","shield"]);
  entries.get("FU04").rule.catalog={"tags":["방어","이동"],"revision":"1.580"};
  define(...["FB03","털고 튀기","Hit and Run","heist","enemy",2,0,0.5,0,0.2,3,"적 트루퍼의 화물을 전부 빼앗거나 적 엘리트를 사격한 뒤 적 반대편으로 한 칸 빠집니다","등 뒤에 빈칸을 남기세요. 빈손인 트루퍼나 정박한 운반병은 노릴 수 없습니다","skill-FB03","haul"]);
  entries.get("FB03").rule.catalog={"tags":["공격","이동","약탈"],"revision":"1.580"};
  define(...["FB04","부품 뜯기","Salvage","strip","enemy",1,0,0.68,4,0.2,2,"적을 타격하기 전에 남은 보호막을 위력 한도까지 뜯어 자신의 보호막으로 사용합니다. 보호막이 없는 적도 타격합니다","상대가 보호막을 두른 직후 접근하세요. 내 보호막이 더 강하면 그대로 유지됩니다","skill-FB04","impact"]);
  entries.get("FB04").rule.catalog={"tags":["공격","방어"],"revision":"1.570"};
  define(...["FA03","이슬 정화","Dewfall","bloom","ally",3,0,0.56,0,0.18,2,"자신 또는 아군 한 기의 속박과 집중 사격 표식을 지우고 체력을 회복합니다. 병과의 제압은 해제되지 않습니다","속박된 선봉이나 운반병을 풀어 주세요. 부상만 입은 아군도 회복합니다","skill-FA03","resonance"]);
  entries.get("FA03").rule.catalog={"tags":["회복","방어"],"revision":"1.570"};
  define(...["FA04","수액 나눔","Sap Exchange","sap","self",0,2,0.68,0,0.25,3,"자신의 최대 체력 10%를 써서 주변의 다른 아군 중 체력 비율이 낮은 두 기까지 회복합니다","반경 안에 부상자가 있어야 합니다. 두 명이 다쳤을 때 효율이 높습니다","skill-FA04","resonance"]);
  entries.get("FA04").rule.catalog={"tags":["회복"],"revision":"1.570"};
  define(...["FM03","계승 칙령","Royal Writ","relay","ally",3,0,0,0,0.18,3,"다른 아군 기사에게 즉시 최대 계승 속도 부여 · 이번 액션까지","첫 타격 전에 전달하세요. 이미 발사한 공격의 횟수는 늘지 않습니다","skill-FM03","recharge"]);
  entries.get("FM03").rule.catalog={"tags":["이동","강화"],"revision":"1.570"};
  define(...["FM04","왕로 개척","Crown Trail","cleave","enemy",1,0,0.76,0,0.16,2,"적을 베고 그 칸에 표식 생성 · 다음 라운드부터 다른 아군이 밟을 때까지 유지 · 계승 중 위력 ×1.5","먼저 계승을 받고 길을 여세요","skill-FM04","slash"]);
  entries.get("FM04").rule.catalog={"tags":["공격","이동"],"revision":"1.570"};
  define(...["FU05","섬광탄","Flashbang","flash","area",3,1,0,0.6,0.2,3,"섬광이 터질 때 반경 안에 있는 적 엘리트는 2초간 기본 공격과 경계 타격을 놓칩니다. 이동과 스킬은 가능합니다","경계 중인 적의 발밑을 노린 뒤 섬광이 터지면 돌입하세요","skill-FU05","blast"]);
  entries.get("FU05").rule.catalog={"tags":["제어","설치"],"revision":"1.580"};
  define(...["FB05","도화선","Live Fuse","fuse","enemy",3,1,0.6,1.5,0.25,3,"회피해도 따라가는 폭탄을 붙입니다. 폭발 범위 안의 적 엘리트만 타격하며 한 명만 남으면 피해가 절반으로 줄어듭니다","합류 직전의 적에게 붙이세요. 폭탄이 붙었다면 동료에게서 떨어지세요","skill-FB05","blast"]);
  entries.get("FB05").rule.catalog={"tags":["공격","설치"],"revision":"1.580"};
  define(...["FA05","가시 덫","Briar Snare","snare","tile",3,0,0.65,8,0.15,3,"덫을 처음 밟은 적 한 기에게 피해를 주고 3초 동안 속박합니다. 시전자는 적이 잃은 체력만큼 회복합니다","퇴로를 예측해 덫을 깔거나, 적을 덫 위로 밀어내세요","skill-FA05","resonance"]);
  entries.get("FA05").rule.catalog={"tags":["설치","제어","공격","회복"],"revision":"1.580"};
  define(...["FM05","퇴로 각인","Royal Reversal","backstep","tile",2,1,0.55,0,0.15,3,"주변 타격 후 직선 이탈 · 출발 칸에 다른 아군 기사가 밟을 때까지 표식 유지","적이 선봉을 에워싸면 길을 열고 후속 기사를 진입시키세요","skill-FM05","thrust"]);
  entries.get("FM05").rule.catalog={"tags":["이동","공격","강화"],"revision":"1.580"};
  entries.get('SM01').rule.catalog={tags:['방어','공격'],revision:'1.590'};
  // Bind a single reaction to this exact shield, never to a unit's next shield.
  const escorts=new WeakMap();
  function canEscort(u,t,s){
    if(!t.id||t.id===u.id||t.side!==u.side)return false;
    const old=current(t,'shield');
    return !old||old.strength<=0||(!escorts.has(old)&&old.strength<=s.power*FieldAbilities.stat(u,'atk')*(Succession.speed(t)?1.5:1));
  }
  function riposte(hit,shield,hits){
    const escort=escorts.get(shield),enemy=hit.source,ally=hit.target;
    if(!escort||!hits||hit.skill||hit.spread||hit.protecting||!enemy?.id||enemy.side===ally.side)return;
    const {guard,deployment,inherited,s}=escort;
    if(!guard.live||guard.deployment!==deployment||!state.captains.includes(guard)||!targetAlive(enemy))return;
    const n=hits.length;
    // Use the protected tile's line of fire, and resolve in the same damage batch.
    deal(guard,enemy,s,hits,ally);
    if(hits.length===n)return;
    escorts.delete(shield);
    const cue=feedback(guard,enemy,s,'impact'),m=row(s);
    Object.assign(cue,{src:tilePosition(ally),riposte:true,inherited,label:'호위 반격'});
    m.ripostes=(m.ripostes||0)+1;
  }
  function defaults(){return Object.fromEntries([...entries].map(([id,e])=>[id,{...e.tuning}]))}
  function configured(rule,table=state?.economy?.skills||globalThis.CORIUM_RELEASE?.economy?.skills){
    const s={...rule,...table?.[rule.id]};
    // Historical seconds-based snapshots keep their archived engine; a legacy decimal duration on the new engine uses the new default.
    if(s.id==='FA02'&&s.durationUnit==='turn'&&(!Number.isInteger(s.duration)||s.duration<1))s.duration=rule.duration;
    return s;
  }
  const living=()=>[...state.captains.filter(u=>u.live),...state.troops.filter(u=>u.hp>0)];
  const hp=u=>u.id?u.curhp:u.hp,maxHP=u=>u.id?u.hp:u.maxhp;
  function vacancy(p,ignore){return valid(p.x,p.y)&&!living().some(v=>v!==ignore&&v.x===p.x&&v.y===p.y)}
  function shiftCell(u,t,pull){
    const a=pull?-1:1,dx=t.x-u.x,dy=t.y-u.y;
    const step=Math.abs(dx)>=Math.abs(dy)?{x:Math.sign(dx)*a,y:0}:{x:0,y:Math.sign(dy)*a};
    return {x:t.x+step.x,y:t.y+step.y};
  }
  const inArea=(p,t,n)=>attackDistance(p,t)<=n&&lineOfSight(p,t);
  function dock(t){return border(orderSite(t.side)).filter(p=>vacancy(p,t)).sort((a,b)=>dist(t,a)-dist(t,b)||cellKey(a)-cellKey(b))[0]}
  function vacantFor(u,p){return dist(u,p)>0&&vacancy(p,u.planningUnit)}
  function dashPath(u,t){if(u.x!==t.x&&u.y!==t.y||!dist(u,t))return false;
    for(let i=1;i<=dist(u,t);i++)if(!vacantFor(u,{x:u.x+Math.sign(t.x-u.x)*i,y:u.y+Math.sign(t.y-u.y)*i}))return false;
    return true;
  }

  function spotter(u,t){
    // A second, live elite with a clear basic shot. Preview shadows must not count as allies.
    return state.captains.find(v=>v.side===u.side&&v.live&&v.id!==u.id&&!inOrderBerth(v)&&
      basicAttackInRange(v,t,FieldAbilities.stat(v,'rng'))&&basicAttackSight(v,t,false,null,v,t));
  }
  function patients(u,s){
    return living().filter(v=>v.side===u.side&&v.id!==u.id&&hp(v)<maxHP(v)&&inArea(u,v,s.radius))
      .sort((a,b)=>hp(a)/maxHP(a)-hp(b)/maxHP(b)||FieldAbilities.key(a).localeCompare(FieldAbilities.key(b))).slice(0,2);
  }
  // Prediction and resolution use the same cell. Never pull an ally through
  // a sealed diagonal or let a planned step build a retreat through a body.
  function landing(effect,u,t){
    const start=effect==='rescue'?t:u;
    const dx=Math.sign(u.x-t.x),dy=Math.sign(u.y-t.y);
    return {x:start.x+dx,y:start.y+dy};
  }
  function freeStep(effect,u,t){
    const from=effect==='rescue'?t:u,p=landing(effect,u,t);
    return !!dist(from,p)&&vacancy(p,u.planningUnit)&&lineOfSight(from,p)&&
      !inOrderBerth(u,p)&&!inOrderBerth({side:1-u.side},p);
  }
  function haulable(t){return !t.id&&t.carry>0&&!t.raided&&!inOrderBerth(t)}
  const harmful=t=>current(t,'bind')||current(t,'mark');
  const shieldLeft=t=>current(t,'shield')?.strength||0;
  // Both ends of the dash and the whole corridor must be clear of docks.
  const atDock=p=>inOrderBerth({side:0},p)||inOrderBerth({side:1},p);
  function departureLane(u,t){
    if(atDock(u)||current(u,'bind')||RolePassives.suppressed(u)||!dashPath(u,t))return false;
    for(let i=1;i<=dist(u,t);i++){
      if(atDock({x:u.x+Math.sign(t.x-u.x)*i,y:u.y+Math.sign(t.y-u.y)*i}))return false;
    }
    return true;
  }
  function legal(u,t,s){
    if(s.faction&&s.faction!==u.faction)return false;
    if(!lineOfSight(u,t)||s.target==='enemy'&&baseImmune(t))return false;
    if(['swap','evac','push','pull'].includes(s.effect)&&RolePassives.suppressed(t))return false;
    if(['swap','evade','dash','breakthrough'].includes(s.effect)&&RolePassives.suppressed(u))return false;
    switch(s.effect){
      case 'crossfire':return !!spotter(u,t);
      case 'rescue':return !!t.id&&t.id!==u.id&&!inOrderBerth(t)&&!RolePassives.suppressed(t)&&attackDistance(u,t)>=2&&freeStep(s.effect,u,t);
      case 'heist':return (!!t.id||haulable(t))&&!current(u,'bind')&&!RolePassives.suppressed(u)&&freeStep(s.effect,u,t);
      case 'strip':case 'cleave':return true;
      case 'bloom':return !!harmful(t)||hp(t)<maxHP(t);
      case 'sap':return u.curhp>u.hp*.10&&patients(u,s).length>0;
      case 'relay':return !!t.id&&t.id!==u.id&&t.faction==='monarch'&&Succession.speed(t)<FieldAbilities.settings(t).inherit;
      case 'evade':return attackDistance(u,t)===1&&!current(u,'bind')&&vacancy(t);

      case 'dash':return dashPath(u,t);
      // Invisible enemy snares must not change placement legality or leak via AI.
      case 'snare':return !atDock(u)&&!atDock(t)&&vacantFor(u,t)&&
        !state.zones.some(z=>z.effect==='snare'&&z.source.side===u.side&&!dist(z,t));
      case 'backstep':return departureLane(u,t);
      case 'standard':return vacantFor(u,t)&&!inOrderBerth(u,t)&&!inHomeBerth({side:1-u.side},t)&&!Succession.active(u,t);
      case 'breakthrough':return !current(u,'bind')&&dashPath(u,t)&&Succession.active(u,t);
      case 'oath':return canEscort(u,t,s);
      case 'wall':return vacantFor(u,t)&&!border(orderSite(u.side)).concat(border(state.site[1-u.side])).some(p=>!dist(p,t))&&!state.zones.some(z=>!dist(z,t)&&(z.effect!=='snare'||z.source.side===u.side));
      case 'trap':return vacantFor(u,t)&&!state.zones.some(z=>z.effect==='trap'&&!dist(z,t));
      case 'push':case 'pull':return dist(u,t)>0&&vacantFor(u,shiftCell(u,t,s.effect==='pull'));
      case 'swap':return t!==u&&!!t.id&&vacancy(t,t)&&vacancy(u,u);
      case 'evac':return !!t.id&&!inOrderBerth(t)&&!!dock(t);

      case 'shield':case 'boost':return u===t;
      case 'fuse':return !!t.id&&!state.zones.some(z=>z.effect==='fuse'&&z.host===t);
      case 'overdrive':return u.curhp>u.hp*.12;
      default:return true;
    }
  }
  function row(s){return state.skillMetrics[s.id]??={casts:0,failed:0,damage:0,healing:0,absorbed:0,prevented:0,controlSeconds:0,moves:0,crewKills:0,cargoLost:0}}
  function feedback(u,t,s,phase,instant=false){
    const cues=state.skillCues;
    const cue={...(phase==='release'?{label:s.name}:{}),caster:u.deployment,tier785:Math.floor(((u.battleLevel||1)-1)/3),id:s.id,effect:s.effect,phase,at:state.elapsed,src:{x:u.x,y:u.y},x:t.x,y:t.y,side:u.side,radius:s.radius};
    // A concealed trap must not rotate a visible rig, displace a public cue or play audio.
    if(s.id==='FA05'&&u.side&&phase!=='impact')return cue;
    if(s.id==='SA02'&&phase==='release')cue.displaced=t.deployment;
    if(cues.length>=30)cues.shift();
    cues.push(cue);
    if(['FM01','FM02','SM01','SM02','FU04','FU05','FB03','FB05','FA05','FM05'].includes(s.id)){
      if(!(instant&&phase==='cast'))audio('cin/'+s.id+'/'+phase,phase==='cast'?u:t);
      return cue;
    }
    if(typeof SignatureFX!=='undefined'&&SignatureFX.observe(state,cue,s,u,t,instant))return cue;
    if(!(s.effect==='trap'&&u.side&&phase!=='impact')){
      const delayed=['burst','orbital','bomb','trap','grove'].includes(s.effect);
      if(phase!=='release'||!delayed||s.effect!=='burst')audio(phase==='cast'?'skill':delayed&&phase==='release'?'arming':s.sfx,t);
    }
    return cue;
  }
  function heal(u,t,amount,s,origin=u){if(!targetAlive(t))return;const n=FieldAbilities.recoveryAmount(t,amount);if(t.id)t.curhp+=n;else if(t.members)TrooperCorps.heal(t,n);else t.hp+=n;row(s).healing+=n;if(n){t.healedAt=state.elapsed;if(typeof DeploymentHUD!=='undefined')DeploymentHUD.heal(t,n);if(typeof SignatureFX!=='undefined')SignatureFX.heal(state,s.id,origin,t,n)}}
  function relocate(t,p){const from=CombatArt.position(t,state.elapsed);if(t.id){
      t.sx=from.x;t.sy=from.y;t.locomotion=null;if(t.motion&&currentCommand(t)==='move')stopMotion(t);
      if(!t.commands?.slice(t.actionIndex||0).includes('move'))t.route=[];t.passing=false;t.walkSlots=[];
    }else{t.ix=from.x;t.iy=from.y;if(t.mode==='mining'){t.mode='to';t.progress=0}}
    t.x=p.x;t.y=p.y;if(t.id&&t.faction==='monarch')Succession.enter(t,0);t.stepAt=state.elapsed;t.stepDuration=.28;state.formationDirty=true;
  }
  function evade(u,t,cue){
    if(CoriumEnergy.enabled())cancelFreeAim305(u);
    const from=CombatArt.position(u,state.elapsed),aim=u.order?.to||u.guardFocus;
    cue.src={x:from.x,y:from.y};
    cue.heading=aim&&dist(u,aim)?{x:aim.x-u.x,y:aim.y-u.y}:{x:0,y:u.side?1:-1};
    const first=u.actionIndex||0;
    if(currentCommand(u)==='move')u.actionAt=null;
    if(u.commands)u.commands=u.commands.filter((cmd,i)=>i<first||cmd!=='move');
    for(const ally of state.captains){
      if(ally!==u&&ally.exchangeLeader!==u)continue;
      ally.exchangeLeader=null;ally.exchangeAt=null;ally.route=[];ally.walkSlots=[];ally.walkIndex=0;ally.passing=false;
      if(ally.motion){stopMotion(ally);ally.motion.goal=null;ally.motion.arrived=false;ally.motion.remaining=0}
    }
    if(u.order)delete u.order.forecastUntil;
    u.locomotion=null;u.x=t.x;u.y=t.y;if(u.faction==='monarch')Succession.enter(u,0);u.sx=from.x;u.sy=from.y;u.stepAt=state.elapsed;u.stepDuration=.19;
    state.formationDirty=true;
  }
  function status(t,s){
    const effects=t.activeEffects??={};const old=effects[s.effect];
    const strength=s.effect==='shield'?s.power*FieldAbilities.stat(s.source,'atk'):s.power;
    if(old&&active(old)&&old.strength>strength)return;
    effects[s.effect]={id:s.id,strength,...(s.durationUnit==='turn'?{expiresRound:state.round+s.duration}:{until:state.elapsed+s.duration})};
    if(typeof SignatureFX!=='undefined')SignatureFX.applied(effects[s.effect]);
  }
  function active(effect,scene=state,time=scene.elapsed){
    return effect.expiresRound!=null?scene.round<effect.expiresRound:effect.until>time;
  }
  function current(t,kind){const e=t.activeEffects?.[kind];return e&&active(e)?e:null}
  function deal(u,t,s,hits,origin=u){
    if(baseImmune(t)||!lineOfSight(origin,t))return;
    const raw=FieldAbilities.stat(u,'atk')*s.power,armor=t.id?FieldAbilities.defenseOnHit(t):Math.min(.6,state.upgrades[t.side][0]*.02);
    const power=raw*(1-armor)*(t.id?1:state.economy.trooperCombat.eliteDamageTakenPercent/100);
    const hit={source:u,target:t,potential:raw,cue:s.sfx,skill:s.id};
    hit.damage=FieldAbilities.impact(u,t,power,hit);hits.push(hit);
  }
  function pulse(z,hits){
    const {source:u,s}=z;
    feedback(u,z,s,'impact');
    for(const t of living().filter(t=>inArea(z,t,s.radius))){
      if(s.effect==='grove'){if(t.side===u.side)heal(u,t,FieldAbilities.stat(u,'atk')*s.power,s,z)}
      else if(t.side!==u.side){
        const before=hits.length;
        deal(u,t,s.effect==='bell'&&!dist(t,z)?{...s,power:s.power*1.5}:s,hits,z);
        if(hits.length>before)CoriumEnergy.stun(t,s,z);
      }
    }
  }
  for(const [id,[chainName,chainText]] of Object.entries({"FU03":["표식 전파","표식이 남은 적과 인접한 다른 적 엘리트 하나에게 남은 시간만큼 전파"],"FB01":["지뢰 속박","아군 지뢰로 끌어온 적은 폭발과 함께 2초 속박"],"SA02":["즉시 개화","씨앗 범위 안으로 전이한 부상자를 즉시 한 번 추가 회복 · 구역당 1회"],"FM02":["교대 참격","퇴로 각인으로 남긴 칸에 돌파 시 인접 적 엘리트 한 기에 공격력의 50%로 참격 · 각인당 1회"]})){
    const rule=entries.get(id).rule;
    Object.assign(rule,{chainName,chainText,catalog:{...rule.catalog,revision:'1.600'}});
  }
function chainTarget(u,t,s){
  if(!u||!s||!t)return null;
  const adjacent=(at,unmarked=false)=>state.captains.filter(v=>v.live&&v.side!==u.side&&v!==at&&
    attackDistance(v,at)===1&&!baseImmune(v)&&(!unmarked||!current(v,'mark'))&&lineOfSight(at,v))
    .sort((a,b)=>a.curhp-b.curhp||a.deployment-b.deployment)[0];
  const field=(effect,p)=>state.zones.find(z=>z.effect===effect&&z.source.side===u.side&&
    z.until>state.elapsed+1e-8&&!z.followed&&(effect==='trap'?!dist(z,p):inArea(z,p,z.s.radius)));
  switch(s.id){
    case 'FU03':return current(t,'mark')&&adjacent(t,true);
    case 'FB01':{
      const p=shiftCell(u,t,true);
      // Returning a trooper to a docked carrier restores immunity on arrival.
      if(baseImmune(t)||(!t.id&&baseImmune({...p,side:t.side})))return null;
      return field('trap',p);
    }
    case 'SA02':return t!==u&&t.curhp<t.hp&&field('grove',u);
    case 'FM02':{
      const trail=state.royalMarks?.find(m=>m.follow&&m.owner!==u.id&&m.side===u.side&&
        !dist(m,t)&&m.round<=state.round);
      const enemy=trail&&adjacent(t);
      return enemy?{trail,enemy}:null;
    }
  }
  return null;
}
function chainHint(u,t,s){
  return chainTarget(u,t,s)?s.chainName:'';
}
function followUp(u,t,s,chain,cue,hits){
  switch(s.id){
    case 'FU03':{
      const mark=current(t,'mark');
      status(chain,{...s,id:mark.id,effect:'mark',duration:mark.until-state.elapsed,power:mark.strength,source:u});
      cue.link=tilePosition(chain);
      break;
    }
    case 'FB01':{
      // Resolve the real mine now and remove it before the next zone sweep.
      // A longer active bind always wins.
      if(dist(chain,t)||baseImmune(t))return;
      state.zones.splice(state.zones.indexOf(chain),1);
      pulse(chain,hits);
      cue.snag=true;
      if(typeof SignatureFX!=='undefined')SignatureFX.endZone(state,chain);
      if((current(t,'bind')?.until||0)<state.elapsed+2)
        status(t,{...s,effect:'bind',duration:2,power:0,source:u});
      break;
    }
    case 'SA02':{
      const before=t.curhp;
      heal(chain.source,t,FieldAbilities.stat(chain.source,'atk')*chain.s.power,s,chain);
      if(t.curhp<=before)return;
      chain.followed=true;
      cue.bloom=t.curhp-before;
      break;
    }
    case 'FM02':{
      const {enemy}=chain,n=hits.length;
      deal(u,enemy,{...s,power:.5},hits);
      if(hits.length===n)return;
      cue.link=tilePosition(enemy);
      audio('slash',enemy);
      break;
    }
    default:return;
  }
  cue.label=s.chainName;
  const m=row(s);m.chains=(m.chains||0)+1;
}
  function activate(u,t,s,hits){
    const chain=chainTarget(u,t,s);
    row(s).casts++;const cue=feedback(u,t,s,'release');
    const friends=living().filter(v=>v.side===u.side&&inArea(t,v,s.radius));
    switch(s.effect){
      case 'crossfire':{
        cue.partner=tilePosition(spotter(u,t));
        deal(u,t,{...s,power:s.power*(current(t,'mark')||CoriumEnergy.stunned(t)?1.5:1)},hits);
        break;
      }
      case 'rescue':{
        cue.landing=landing(s.effect,u,t);cue.displaced=t.deployment;
        if(t.activeEffects)delete t.activeEffects.bind;
        relocate(t,cue.landing);row(s).moves++;
        status(t,{...s,effect:'shield',source:u});
        cue.label='구조 성공';
        break;
      }
      case 'heist':{
        cue.landing=landing(s.effect,u,t);
        if(t.id){
          deal(u,t,s,hits);
          cue.label='이탈 사격';
        }else{
          const n=t.carry;
          t.carry=0;t.raided=true;t.cargoOrigin=null;
          state.corium[u.side]+=n;state.plundered[u.side]+=n;
          if(!u.side&&state.report)state.report.loot+=n;
          row(s).cargoLost+=n;cue.amount=n;cue.label='약탈 +'+n;
          FieldAbilities.cue('plunder',u,n,t);
        }
        relocate(u,cue.landing);row(s).moves++;
        break;
      }
      case 'strip':{
        const atk=FieldAbilities.stat(u,'atk'),n=Math.min(shieldLeft(t),atk*s.power);
        if(n>0){
          const old=t.activeEffects.shield;
          old.strength-=n;cue.salvage=n;
          if(old.strength===0)globalThis.CoriumThree?.recordShieldBreak?.(t,old,state.elapsed,u);
          status(u,{...s,effect:'shield',source:u,power:n/atk});
        }
        deal(u,t,s,hits);
        break;
      }
      case 'bloom':
        if(t.activeEffects){delete t.activeEffects.bind;delete t.activeEffects.mark}
        heal(u,t,FieldAbilities.stat(u,'atk')*s.power,s);
        break;
      case 'sap':{
        const group=patients(u,s),amount=FieldAbilities.stat(u,'atk')*s.power;
        u.curhp-=u.hp*.10;
        cue.links=group.map(v=>tilePosition(v));
        for(const v of group)heal(u,v,amount,s);
        break;
      }
      case 'relay':Succession.enter(t,0,true);break;
      case 'cleave':
        Succession.mark(u,t,1,'cleave');
        deal(u,t,{...s,power:s.power*(Succession.speed(u)?1.5:1)},hits);
        break;
      case 'damage':case 'drain':deal(u,t,s,hits);break;
      case 'flash':case 'fuse':{
        const z={source:u,s,effect:s.effect,x:t.x,y:t.y,createdAt:state.elapsed,until:state.elapsed+s.duration};
        if(s.effect==='fuse')z.host=t;
        state.zones.push(z);
        break;
      }
      case 'burst':pulse({source:u,s,x:t.x,y:t.y},hits);break;
      case 'heal':heal(u,t,FieldAbilities.stat(u,'atk')*s.power,s);break;
      case 'cover':for(const v of friends)status(v,{...s,source:u});break;
      case 'push':case 'pull':relocate(t,shiftCell(u,t,s.effect==='pull'));cue.arrival=tilePosition(t);row(s).moves++;break;
      case 'evac':relocate(t,dock(t));cue.arrival=tilePosition(t);row(s).moves++;break;
      case 'evade':evade(u,t,cue);row(s).moves++;break;

      case 'dash':relocate(u,t);row(s).moves++;break;
      case 'backstep':{
        const from=tilePosition(u);
        for(const foe of living()){
          if(foe.side!==u.side&&inArea(u,foe,s.radius))deal(u,foe,s,hits);
        }
        Succession.mark(u,from,0,'backstep').follow=state.round+1;
        relocate(u,t);row(s).moves++;
        break;
      }
      case 'standard':Succession.mark(u,t,0,'standard');break;
      case 'breakthrough':relocate(u,t);row(s).moves++;break;
      case 'oath':{
        const inherited=!!Succession.speed(t),old=current(t,'shield');
        status(t,{...s,effect:'shield',source:u,power:s.power*(inherited?1.5:1)});
        const shield=current(t,'shield');
        if(shield&&shield!==old)escorts.set(shield,{guard:u,deployment:u.deployment,inherited,s});
        break;
      }
      case 'swap':{const from={x:u.x,y:u.y};relocate(u,t);relocate(t,from);cue.arrival=from;row(s).moves+=2;break}
      case 'overdrive':u.curhp-=u.hp*.12;status(u,{...s,effect:'boost',source:u});break;
      case 'shield':case 'mark':case 'boost':case 'bind':status(t,{...s,source:u});break;
      default:{
        const z={source:u,s,x:t.x,y:t.y,effect:s.effect,until:state.elapsed+s.duration,next:state.elapsed+1};
        if(s.effect==='wall'&&s.durationUnit==='turn'){z.createdAt=state.elapsed;z.expiresRound=state.round+s.duration}
        state.zones.push(z);
        if(s.effect==='wall'){state.wallCells.add(cellKey(z));orePaths.delete(state)}
      }
    }
    if(chain)followUp(u,t,s,chain,cue,hits);
  }
  function removeWall(z){
    if(typeof SignatureFX!=='undefined')SignatureFX.endZone(state,z);
    state.wallCells.delete(cellKey(z));orePaths.delete(state);
  }
  function expireRoundZones(){
    state.zones=state.zones.filter(z=>{
      if(z.effect!=='wall'||z.expiresRound==null||state.round<z.expiresRound)return true;
      removeWall(z);return false;
    });
  }
  function tickZones(hits){
    if(typeof SignatureFX!=='undefined')SignatureFX.clock(state);
    if(!state.zones.length)return;
    state.zones=state.zones.filter(z=>{
      if(z.effect==='fuse'&&z.host){
        z.x=z.host.x;z.y=z.host.y;
        if(!z.host.live||!state.captains.includes(z.host))z.host=null;
      }
      const expired=z.expiresRound!=null?state.round>=z.expiresRound:state.elapsed+1e-8>=z.until;
      if(z.effect==='snare'&&!expired){
        const intruder=living().find(t=>t.side!==z.source.side&&!dist(t,z)&&!baseImmune(t));
        if(!intruder)return true;
        const cue=feedback(z.source,intruder,z.s,'impact');
        cue.drain=!!(z.source.live&&state.captains.includes(z.source));
        const old=current(intruder,'bind');
        if(!old||old.until<state.elapsed+3)
          status(intruder,{...z.s,effect:'bind',duration:3,power:0,source:z.source});
        deal(z.source,intruder,z.s,hits,z);
        if(typeof SignatureFX!=='undefined')SignatureFX.endZone(state,z);
        return false;
      }
      if(z.effect==='grove'&&state.elapsed+1e-8>=z.next){pulse(z,hits);z.next++}
      if(z.effect==='trap'&&!expired&&living().some(t=>t.side!==z.source.side&&!dist(t,z)&&!baseImmune(t))){pulse(z,hits);return false}
      if(expired){
        if(z.effect==='wall')removeWall(z);
        else if(typeof SignatureFX!=='undefined')SignatureFX.endZone(state,z);
        if(z.effect==='fuse'){
          const targets=areaTargets(z.source,z.s,z).filter(v=>v.id&&v.side!==z.source.side);
          const charge=targets.length===1?{...z.s,power:z.s.power/2}:z.s;
          feedback(z.source,z,charge,'impact');
          for(const v of targets)deal(z.source,v,charge,hits,z);
        }
        if(z.effect==='flash'){
          const cue=feedback(z.source,z,z.s,'impact');
          cue.links=[];
          for(const v of state.captains){
            if(!v.live||v.side===z.source.side||!inArea(z,v,z.s.radius))continue;
            status(v,{...z.s,duration:2,source:z.source});
            v.windup=null;
            cue.links.push(tilePosition(v));
          }
        }
        if(['orbital','bomb','bell'].includes(z.effect))pulse(z,hits);
      }
      return !expired;
    });
  }
  function mitigation(hit,hits){
    const mark=current(hit.target,'mark'),cover=current(hit.target,'cover'),shield=current(hit.target,'shield');
    if(mark){hit.damage*=1+mark.strength;hit.potential*=1+mark.strength}
    if(cover){const n=hit.damage*cover.strength;hit.damage-=n;row(cover).prevented+=n;if(typeof SignatureFX!=='undefined'&&hit.source)SignatureFX.response(state,cover.id,hit.target,hit.source,n)}
    if(shield){const n=Math.min(hit.damage,shield.strength);hit.damage-=n;shield.strength-=n;row(shield).absorbed+=n;if(n>0){riposte(hit,shield,hits);vfx('shield',hit.target.x,hit.target.y,hit.target.side);if(typeof SignatureFX!=='undefined'&&hit.source)SignatureFX.response(state,shield.id,hit.target,hit.source,n);else audio('absorb',hit.target)}}
  }
  function confirmed(hit,actual){
    const mark=current(hit.target,'mark');if(mark&&typeof SignatureFX!=='undefined'&&hit.source)SignatureFX.response(state,mark.id,hit.target,hit.source,actual);
    if(!hit.skill)return;const s=entries.get(hit.skill).rule;row(s).damage+=actual;
    if(actual>0&&typeof SignatureFX!=='undefined')SignatureFX.directHit?.(state,s.id,hit.source,hit.target,actual);
    if(s.effect==='snare'&&actual>0&&hit.source.live&&state.captains.includes(hit.source))
      heal(hit.source,hit.source,actual,s,hit.target);
    if(s.effect==='drain')heal(hit.source,hit.source,actual*.5,s,hit.target);
  }
  function areaTargets(u,s,t){return living().filter(v=>inArea(t,v,s.radius)&&(s.effect==='grove'||!baseImmune(v)))}
  // Only public, stationary warnings. A fuse travels with its host.
  function warned(u,p){
    return state.environment?.warning&&RegionEnvironment.inside(p,state.environment.warning)||
      state.zones.some(z=>z.source.side!==u.side&&['bomb','orbital','bell'].includes(z.effect)&&inArea(z,p,z.s.radius));
  }
  function rescueValue(u,t,risk){
    if(t.id===u.id||warned(u,u))return 0;
    const here=risk(u),there=risk(t),hazard=warned(u,t);
    const patient=t.curhp+shieldLeft(t),reserve=u.curhp+shieldLeft(u);
    if(here>there||reserve<patient*1.2||reserve<u.hp*.45)return 0;
    if(!hazard&&(here===there||patient>t.hp*.72))return 0;
    // Do not cancel an ally's own escape from a pulse.
    if(t.motion?.status==='moving'&&t.motion.path.length&&!warned(u,t.motion.path[0])&&risk(t.motion.path[0])<=here)return 0;
    return (hazard?6:0)+there-here+4*(1-patient/t.hp);
  }
  function advanceValue(u,t,enemies){
    if(warned(u,t))return 0;
    const goal=u.motion?.status==='moving'&&u.motion.goal;
    if(goal&&dist(goal,t))return 0;
    const aim=u.order?.kind==='attack'&&!u.attackClosed&&u.order.to;
    const range=FieldAbilities.stat(u,'rng');
    const reaches=(p,v)=>basicAttackInRange(p,v,range)&&basicAttackSight(p,v);
    if(aim&&reaches(u,aim)&&!reaches(t,aim))return 0;
    if(aim&&reaches(t,aim)&&!u.shotsFired)return 6;
    if(goal)return 4;
    const nearest=p=>Math.min(8,...enemies.map(v=>attackDistance(p,v)));
    return Math.max(0,nearest(u)-Math.max(range,nearest(t)));
  }
  function flagValue(u,t,enemies,departure=false){
    if(warned(u,t))return 0;
    let best=0;
    for(const v of state.captains){
      if(!v.live||v.side!==u.side||v.id===u.id||v.faction!=='monarch'||
        Succession.speed(v)>=FieldAbilities.settings(v).inherit||Succession.active(v,t))continue;
      const step=v.motion?.status==='moving'?v.motion.path.findIndex(p=>!dist(p,t)):-1;
      if(step>=0)best=Math.max(best,5-step+(v.order?.kind==='attack'&&!v.shotsFired?2:0));
      // On a backstep the old square becomes empty before the knight enters.
      if(!v.activeSkills?.includes('FM02')||current(v,'bind')||
        !dashPath(departure?{...v,planningUnit:u}:v,t))continue;
      const dash=FieldAbilities.skillFor(v,'FM02');
      if(attackDistance(v,t)<=dash.range&&FieldAbilities.status(v,dash.id).name==='READY')
        best=Math.max(best,advanceValue(v,t,enemies));
    }
    return best;
  }
  function reactToOpening(u,enemies){
    const id=u.activeSkills.find(k=>['FB03','SA02','FM01','FM02','FM05'].includes(k));
    if(!id||state.phase!=='action'||state.castQueue.some(q=>q.unit===u)||
      FieldAbilities.status(u,id).name!=='READY')return false;
    const cmd=currentCommand(u);
    // Idle raiders can steal with their usual order. Only pre-empt a queue
    // for cargo about to leave range, a rescue or a timely knight combo.
    if(id==='FB03'&&(!cmd||cmd.startsWith('skill/')))return false;
    if(id==='FM05'&&(!cmd||cmd==='move'||cmd.startsWith('skill/')||
      !warned(u,u)&&!flagValue(u,u,enemies,true)))return false;
    const skill=FieldAbilities.skillFor(u,id);
    const options=id==='FB03'?enemies.filter(haulable):id==='SA02'?state.captains:attackCells(u,skill.range);
    let best=null,value=0;
    for(const t of options){
      if(!FieldAbilities.valid(u.side,u,t,id))continue;
      const n=score(u,skill,t,enemies);
      if(n>value){best=t;value=n}
    }
    return best&&FieldAbilities.playerSkill(u.side,u,best,id);
  }
  function score(u,s,t,enemies){
    const nearest=p=>Math.min(8,...enemies.map(v=>attackDistance(p,v)));
    const risk=p=>enemies.filter(v=>v.id?basicAttackInRange(v,p,FieldAbilities.stat(v,'rng'))&&basicAttackSight(v,p):trooperCanReach(v,p)).length;
    const injury=t.id||t.serial!=null?1-hp(t)/maxHP(t):0;
    switch(s.effect){
      case 'crossfire':return 2+injury+(current(t,'mark')?5:0);
      case 'rescue':{
        const escape=risk(t)-risk(landing(s.effect,u,t));
        return current(t,'bind')?7:escape>0?3+escape:injury>.55&&risk(t)&&escape>=0?2:0;
      }
      case 'heist':{
        if(warned(u,landing(s.effect,u,t)))return 0;
        if(!t.id)return 10+Math.min(20,t.carry);
        // Give nearby miners a chance to load. Still take a finishing shot or retreat when hurt.
        if(t.curhp>FieldAbilities.stat(u,'atk')*s.power&&u.curhp>u.hp*.4&&
          enemies.some(v=>!v.id&&!v.raided&&(haulable(v)||v.mode==='mining')&&attackDistance(u,v)<=s.range+1))return 0;
        const relief=risk(u)-risk(landing(s.effect,u,t));
        return relief<0?0:1+relief+injury;
      }
      case 'strip':return 1+injury+(shieldLeft(t)?4:0);
      case 'bloom':return (harmful(t)?6:0)+injury*5;
      case 'sap':{
        const worth=patients(u,s).reduce((n,v)=>n+FieldAbilities.recoveryAmount(v,FieldAbilities.stat(u,'atk')*s.power),0);
        return u.curhp>u.hp*.32&&worth>u.hp*.1?worth:0;
      }
      case 'relay':return t.shotsFired?0:(t.order?.kind==='attack'?5:0)+risk(t);
      case 'cleave':return 1+injury+Number(t.carry>0);
      case 'heal':return FieldAbilities.recoveryAmount(t,FieldAbilities.stat(u,'atk')*s.power)/10;
      case 'evac':return injury>.57&&risk(t)?injury*10:0;
      case 'swap':{
        // A wounded caster can also rotate behind a fresh frontline ally.
        const rotate=t.rng===1&&!t.shotsFired&&!u.shotsFired&&u.curhp<u.hp*.4;
        return rescueValue(u,t,risk)||(rotate?rescueValue(t,u,risk):0)||flowerValue(u,t,s,risk);
      }
      case 'flash':return areaTargets(u,s,t).reduce((n,v)=>{
        if(!v.id||v.side===u.side||current(v,'flash'))return n;
        return n+(basicAttackInRange(v,u,FieldAbilities.stat(v,'rng'))&&basicAttackSight(v,u)?4:1)+(dist(t,v)===0 ? .25 : 0);
      },0);
      case 'fuse':return 1+injury+2*areaTargets(u,s,t).filter(v=>v.id&&v!==t&&v.side!==u.side).length;
      case 'grove':return areaTargets(u,s,t).filter(v=>v.side===u.side).reduce((n,v)=>n+Math.min(50,maxHP(v)-hp(v)),0)/10;
      case 'cover':return areaTargets(u,s,t).filter(v=>v.side===u.side&&risk(v)).length;
      case 'oath':return shieldLeft(t)?0:risk(t)*(1+injury+(Succession.speed(t)?0.5:0));
      case 'shield':return current(t,'shield')?0:risk(t)*(1+injury);
      case 'boost':return current(u,'boost')?0:Number(u.order?.kind==='attack'||u.order?.kind==='guard'||enemies.some(v=>basicAttackInRange(u,v,FieldAbilities.stat(u,'rng'))&&basicAttackSight(u,v)));
      case 'overdrive':return Number(u.curhp>u.hp*.4&&enemies.some(v=>basicAttackInRange(u,v,FieldAbilities.stat(u,'rng'))&&basicAttackSight(u,v))&&!current(u,'boost'));
      case 'snare':{
        let value=0;
        for(const e of enemies){
          if(dist(e,t)!==1||current(e,'bind'))continue;
          const inbound=dist(u,t)<dist(u,e);
          const hauling=e.carry>0&&border(state.site[e.side]).some(p=>dist(t,p)<dist(e,p));
          value=Math.max(value,hauling?4:inbound&&state.elapsed-e.stepAt<.7?3:inbound?1:0);
        }
        return value;
      }
      case 'backstep':{
        const nearby=enemies.filter(e=>!baseImmune(e)&&inArea(u,e,s.radius));
        if(!nearby.length||warned(u,t))return 0;
        const safer=risk(u)-risk(t),gap=nearest(t)-nearest(u);
        const counter=Succession.active(u,t)?2:0;
        const opening=flagValue(u,u,enemies,true);
        // Give a following knight room to enter. Avoid stepping into the
        // lane between the knight and the mark when alternatives exist.
        const blocks=opening&&state.captains.some(v=>v.live&&v.side===u.side&&v.id!==u.id&&
          v.activeSkills?.includes('FM02')&&dist(v,t)+dist(t,u)===dist(v,u));
        return Math.max(0,nearby.length+2*safer+gap+counter+(opening?(blocks?-2:2):0));
      }
      case 'standard':return flagValue(u,t,enemies);
      case 'breakthrough':return advanceValue(u,t,enemies)||(!warned(u,t)&&chainTarget(u,t,s)?2:0);
      case 'dash':return Math.max(0,nearest(u)-Math.max(u.rng,nearest(t)));
      case 'trap':return mineLine(u,t,enemies);
      case 'wall':return enemies.reduce((n,e)=>n+Number(attackDistance(e,t)===1&&(state.elapsed-e.stepAt<.7||e.carry>0)),0);
      case 'bell':case 'bomb':case 'orbital':case 'burst':return areaTargets(u,s,t).filter(v=>v.side!==u.side).reduce((n,e)=>n+1+(e.carry>0?.25:0),0);
      case 'bind':return current(t,'bind')?0:Number(t.carry>0||state.elapsed-t.stepAt<.7);
      case 'mark':return current(t,'mark')?0:1+risk(u);
      case 'pull':return chainTarget(u,t,s)?8:dist(u,t)>1?1+Number(t.carry>0):0;
      case 'drain':return (1-u.curhp/u.hp)*5;
      default:return 1+injury+Number(t.carry>0);
    }
  }
  function targetAt(u,s,p,body){
    if(s.target==='self')return u;
    if(s.target==='area'||s.target==='tile')return p;
    if(s.effect==='bloom'){
      const eligible=v=>v&&v.side===u.side&&targetAlive(v)&&(harmful(v)||hp(v)<maxHP(v));
      return eligible(body)?body:living().find(v=>eligible(v)&&!dist(v,p));
    }
    if(s.effect==='heist'){
      const loaded=v=>v&&v.side!==u.side&&v.hp>0&&haulable(v);
      // Explicit body tap on a different tile still selects that body.
      const tile=body?.side!==u.side&&body?body:p;
      if(loaded(body))return body;
      const victim=state.troops.find(v=>loaded(v)&&!dist(v,tile));
      if(victim)return victim;
      const eligible=v=>v?.id&&v.live&&v.side!==u.side;
      return eligible(body)?body:state.captains.find(v=>eligible(v)&&!dist(v,tile));
    }
    if(s.effect==='rescue'){
      const friend=v=>v?.id&&v.id!==u.id&&v.live&&v.side===u.side;
      return friend(body)?body:state.captains.find(v=>friend(v)&&!dist(v,p));
    }
    if(s.effect==='fuse'){
      const enemy=v=>v?.id&&v.live&&v.side!==u.side;
      return enemy(body)?body:state.captains.find(v=>enemy(v)&&!dist(v,p));
    }
    return [body,...living().filter(v=>!dist(v,p))].find(v=>v&&((v.side===u.side)===(s.target==='ally')));
  }
  function evadeDanger(u,p,enemies){
    let danger=state.environment?.warning&&RegionEnvironment.inside(p,state.environment.warning)?5:0;
    for(const z of state.zones){
      if(z.source.side===u.side)continue;
      if(z.effect==='flash'&&inArea(z,p,z.s.radius))danger+=4;
      if(z.effect==='fuse'){
        if(z.host===u)danger+=4*living().filter(v=>v.id&&v!==u&&v.side===u.side&&inArea(p,v,z.s.radius)).length;
        else if(inArea(z,p,z.s.radius))danger+=4;
      }
    }
    for(const z of state.zones)if(z.source.side!==u.side&&['bomb','orbital'].includes(z.effect)&&inArea(z,p,z.s.radius))danger+=4;
    for(const foe of enemies){
      if(inHomeBerth(foe)||!basicAttackSight(foe,p))continue;
      if(foe.id&&basicAttackInRange(foe,p,FieldAbilities.stat(foe,'rng')))danger+=attackDistance(foe,p)<=1?2:1;
      else if(!foe.id&&dist(foe,p)===1)danger+=.5;
    }
    return danger;
  }
  function evasionCells(u){
    // Preserve cardinal ordering when risks tie; diagonal destinations are also legal candidates.
    return [...neighbors(u.x,u.y),...[-1,1].flatMap(dx=>[-1,1].map(dy=>({x:u.x+dx,y:u.y+dy})))].filter(p=>p.x>=0&&p.x<fieldSize()&&p.y>=0&&p.y<fieldSize());
  }
  function react(u,enemies){
    if(state.phase!=='action'||state.elapsed<(u.nextEvasionThink||0)||FieldAbilities.status(u,'C09').name!=='READY')return;
    u.nextEvasionThink=state.elapsed+(stage<6?1.65:stage<16?1.15:.82)+(u.id.charCodeAt(2)%4)*.10;
    const risk=evadeDanger(u,u,enemies);if(risk<(stage<6?2.5:2))return;
    let best=null,lowest=risk;
    for(const t of evasionCells(u)){
      if(!FieldAbilities.valid(u.side,u,t,'C09'))continue;
      const value=evadeDanger(u,t,enemies);
      if(value<lowest){best=t;lowest=value}
    }
    if(best&&risk-lowest>=1)FieldAbilities.playerSkill(u.side,u,null,'C09');
  }
function reactToFollowUp(u,enemies){
  const id=u.activeSkills.find(key=>key==='FU03'||key==='FB01');
  if(!id||state.phase!=='action'||state.castQueue.some(c=>c.unit===u)||
    FieldAbilities.status(u,id).name!=='READY')return false;
  const skill=FieldAbilities.skillFor(u,id);
  let best=null,value=-1;
  for(const t of enemies){
    if(!FieldAbilities.valid(u.side,u,t,id)||!chainTarget(u,t,skill))continue;
    // A loaded carrier or a wounded target beats an empty runner. Skip this
    // interrupt entirely without an actual second mark / armed friendly mine.
    const n=(t.carry||0)>0?3:t.id?2-hp(t)/maxHP(t):0;
    if(n>value){best=t;value=n}
  }
  // Consume a later reservation for just this skill. The ongoing volley and
  // all unrelated commands keep their original order and costs.
  return !!best&&FieldAbilities.playerSkill(u.side,u,best,id);
}
function flowerValue(u,t,s,risk){
  const grove=chainTarget(u,t,s);
  if(!grove||warned(u,u)||warned(u,t)||inHomeBerth(t)||inHomeBerth(u))return 0;
  // Ordinary emergency rescues still take precedence. A discretionary heal
  // must not cancel an escape, interrupt a cast, or worsen the patient's cover.
  if(u.motion?.status==='moving'||t.motion?.status==='moving'||
    state.castQueue.some(c=>c.unit===t)||u.curhp+shieldLeft(u)<u.hp*.5)return 0;
  const here=risk(u),there=risk(t);
  if(here>there||there>1||here&&t.curhp<t.hp*.25)return 0;
  const raw=FieldAbilities.stat(grove.source,'atk')*grove.s.power;
  const amount=FieldAbilities.recoveryAmount(t,raw);
  if(amount<=0||amount<Math.min(raw*.5,t.hp*.05))return 0;
  if(there&&u.curhp+shieldLeft(u)<t.curhp+shieldLeft(t))return 0;
  return 1+amount/t.hp+there-here;
}
function mineLine(u,t,enemies){
  let value=0;
  for(const e of enemies){
    if(attackDistance(e,t)!==1||baseImmune(e))continue;
    const inward=e.carry>0&&border(state.site[e.side]).some(p=>dist(t,p)<dist(e,p));
    value+=inward?2:e.carry>0?1:0;
    // Only consult an allied hook carrier. The opponent's private route
    // cannot be used to decide where to plant a mine.
    if(state.captains.some(v=>v.side===u.side&&v.live&&v.activeSkills?.includes('FB01')&&
        !dist(t,shiftCell(v,e,true))&&FieldAbilities.valid(v.side,v,e,'FB01')))value+=4;
  }
  return value;
}
  function ai(){
    if(state.matchMode==='friend')return;
    if(state.elapsed<(state.nextSkillThink||0))return;state.nextSkillThink=state.elapsed+.65;
    for(const u of state.captains){
      if(!u.live||!state.skillSides.includes(u.side)||!u.activeSkills?.length)continue;
      const enemies=living().filter(v=>v.side!==u.side);
      if(CoriumEnergy.enabled()){
        if(state.phase==='action'&&u.actionCommands?.includes('evade')&&!CoriumEnergy.stunned(u))react(u,enemies);
        continue;
      }
      if(reactToFollowUp(u,enemies)||reactToOpening(u,enemies))continue;
      if(u.activeSkills.includes('C09'))react(u,enemies);
      if(u.commandComplete&&(state.phase!=='action'||
        !u.activeSkills.some(id=>id!=='C09'&&FieldAbilities.isAutomatic(id))))continue;
      // Slot order is for display. Check a situational faction skill before a repeatable self buff.
      for(const base of FieldAbilities.activeList(u).sort((a,b)=>Number(!!b.faction)-Number(!!a.faction))){
        if(FieldAbilities.isAutomatic(base.id)){
          if(base.id!=='C09'&&state.phase==='action'&&FieldAbilities.playerSkill(u.side,u,null,base.id))break;
          continue;
        }
        if(u.commandComplete)continue;
        if(FieldAbilities.status(u,base.id,true).name!=='READY')continue;
        const s=configured(base);
        if(state.phase==='action'&&['swap','standard','breakthrough'].includes(s.effect))continue;
        const future=['heist','backstep','snare'].includes(s.effect)?plannedOrigin(u,'skill/'+s.id):u;
        const position=future===u?u:{...u,...tilePosition(future),planningUnit:u};
        const targets=s.target==='self'?[u]:s.target==='area'||s.target==='tile'?attackCells(position,s.range):living();
        let best=null,value=0;
        for(const t of targets){if(!FieldAbilities.valid(u.side,u,t,s.id,true))continue;const n=score(position,s,t,enemies);if(n>value){value=n;best=t}}
        if(best){FieldAbilities.orderSkill(u.side,u,best,s.id);break}
      }
    }
  }
  // Owner, name, range, formation, action sequence, short player-facing rule.
// h damage, s shield, r repair and v siphon scale with ATK in hundredths.
// b boost, m mark, w weaken and c cover use percentage points. k is stun in tenths.
const signatures784=[
['U01','방패 전개',1,'guard','s85 c25','방패를 펼쳐 자신과 뒤쪽 아군을 4초간 보호'],
['U02','기동 엄호',3,'patient','join s90','가장 위태로운 아군에게 한 칸 접근해 보호막 부여'],
['U03','순찰 밀기',1,'sweep','h55 push','방패를 휘둘러 인접한 적들을 밖으로 밀기'],
['U04','방폭 격벽',2,'squad','c32 clean','근처 아군의 표식과 속박을 지우고 4초간 피해 감소'],
['U05','철갑 분쇄',1,'single','strip h120 k9','보호막을 파괴하고 120% 피해와 0.9초 기절'],
['U06','교차 발도',1,'pair','h70 h42','쌍날로 인접한 적 최대 둘을 두 번 베기'],
['U07','지반 파쇄',1,'blast','h78 k5','망치 충격파로 표적 주변까지 0.5초 기절'],
['U08','저지창',2,'line','h80 bind','직선상의 적을 꿰뚫고 2초간 발 묶기'],
['U09','숨 멎는 선',3,'far','h112 m25','가장 먼 적을 저격해 4초간 받는 피해 25% 증가'],
['U10','십자 탄막',2,'single','cross h105','기절하거나 표식이 있는 적에게 위력 1.5배'],
['U11','진지 사격',2,'cone','h65 w20','전방 부채꼴 제압 사격으로 공격력 20% 감소'],
['U12','철심 탄두',3,'line','strip h98','한 줄로 장갑을 뚫고 보호막 제거'],
['U13','이탈 사격',2,'pair','h85 retreat','두 표적에 사격 후 한 칸 후퇴'],
['U14','장갑 보강',2,'patient','s115 c20','체력 비율이 가장 낮은 아군에게 추가 장갑과 피해 감소'],
['U15','무전 차단',2,'blast','drain25 w25','적 무리의 에너지 25 차감과 공격력 25% 감소'],
['U16','채굴 봉쇄',2,'cargo','bind h90','운반 중인 적을 우선해 속박하고 타격'],
['U17','긴급 지혈',3,'patient','critical r105','가장 위급한 아군 치료. 체력 절반 미만이면 회복량 두 배'],
['U18','반발 장갑',1,'single','push wall h85 self75','적을 밀고 자신에게 보호막. 밀지 못하면 피해 두 배'],
['U19','현장 보급',2,'convoy','r55 s48','근처 트루퍼를 일괄 수리하고 보호막 부여. 없으면 자신에게 사용'],
['U20','돌입 신호',3,'lead','b42 e20','가장 전진한 다른 아군의 공격력 42% 증가와 에너지 20 지급'],
['B01','해치 잠금',0,'self','s125 count','주변 적 수에 따라 두꺼워지는 해치 보호막'],
['B02','화물 덮치기',2,'cargo','dash h110 steal','화물에 접근해 타격하고 보호막을 가로채기'],
['B03','증기 분출',1,'sweep','h66 w30','주변에 증기를 내뿜어 공격력 30% 감소'],
['B04','전기 곤봉',1,'single','h88 k12 drain15','충격봉으로 1.2초 기절시키고 에너지 15 차감'],
['B05','리벳 터뜨리기',1,'single','shatter h100 m15','보호막이 있으면 부수고 위력 두 배. 이후 약점 노출'],
['B06','끝가위',1,'weak','finish h95','가장 약한 적을 베어 체력 35% 이하면 피해 두 배'],
['B07','꼬치 꿰기',2,'line','h85 pull','일렬로 선 적들을 찍어 한 칸씩 당기기'],
['B08','과열 돌진',3,'far','dash h100 burn','최대 두 칸 돌진. 달려간 칸마다 피해 35% 증가'],
['B09','폐철 도탄',3,'chain','h82','장총 탄환이 인접한 적에게 최대 두 번 도탄'],
['B10','턱밑 산탄',2,'cone','close h73','부채꼴 산탄 발사. 인접한 적에게 피해 두 배'],
['B11','폐함 일제사',2,'blast','h96 push','포탄이 터지며 표적과 주변 적을 밀어냄'],
['B12','축전 방전',1,'chain','h64 drain20','최대 세 명을 잇는 방전으로 에너지 20 소거'],
['B13','끌어 뜯기',3,'far','pull h75 bind','먼 적에게 갈고리를 걸어 당긴 뒤 속박'],
['B14','발목 덫',1,'pair','bind m30','가까운 두 적의 발을 묶고 받는 피해 30% 증가'],
['B15','주파수 절도',2,'charged','drain35 h70','가장 충전된 적의 에너지 35 제거 후 타격'],
['B16','틈새 송곳',1,'weak','h88 m42','부상자 우선 타격 후 4초간 받는 피해 42% 증가'],
['B17','땜질',2,'patient','r73 stealguard','부상자를 수리하고 초과 회복분은 보호막으로 전환'],
['B18','후퇴 금지',2,'far','bind w35 h55','가장 먼 적의 발을 묶고 공격력 35% 약화'],
['B19','입력 오류',2,'charged','k8 push drain12','충전량이 높은 적을 밀어내고 0.8초 기절과 에너지 감소'],
['B20','비상 전지',3,'battery','e48 s45','충전량이 가장 낮은 다른 엘리트에게 에너지 48과 보호막'],
['A01','성채 뿌리',1,'sweep','bind self110','주변 적을 묶고 자신을 감싸는 뿌리 보호막 생성'],
['A02','반월 호위',1,'sweep','h70 team45','반월 궤도로 주변을 베고 인접 아군에게 보호막'],
['A03','나무껍질 비',2,'squad','s62','범위 안의 모든 아군에게 수피 보호막 부여'],
['A04','파수의 망치',1,'single','k8 h90 nurse55','망치로 적을 기절시키고 근처 부상자 한 명 회복'],
['A05','잔향',1,'single','h73 echo','참격 후 대상이 고립돼 있으면 같은 피해 반복'],
['A06','가시 울타리',1,'cone','bind h64 push','전방을 가시로 밀어내고 2초간 속박'],
['A07','옹이 난타',1,'single','h44 h44 h44 push','권갑으로 세 번 치고 마지막에 밀어내기'],
['A08','반달의 온기',2,'guard','r66 b22','자신과 뒤쪽 아군을 회복하고 공격력 22% 증가'],
['A09','별빛 활시위',3,'far','distance h66','먼 적 우선. 거리 한 칸마다 화살 위력 40% 증가'],
['A10','심재 포격',2,'blast','h82 m18','포탄에 맞은 적 무리에 4초간 약점 표식'],
['A11','분광 회전',1,'chain','h70 nurse35','원반이 적 사이를 튕길 때마다 근처 부상자를 치료'],
['A12','수액 화살',3,'line','h82 leech','직선으로 뚫은 적마다 공격력의 35%만큼 자신 회복'],
['A13','광맥 얽기',2,'blast','bind h58','밀집한 적 밑에 뿌리를 펼쳐 일제히 속박'],
['A14','빛 굴절',2,'patient','s86 b35','위태로운 아군에게 굴절막과 공격력 35% 부여'],
['A15','나이테 파동',2,'rim','h88 pull w18','두 칸 거리의 적을 안으로 끌며 약화'],
['A16','잔광 추적',2,'pair','m20 h63 reveal','두 적을 표식으로 드러내고 기존 표식은 피해 두 배'],
['A17','맥동',2,'squad','r58 clean','범위 내 아군을 회복하고 속박과 약점 해제'],
['A18','수피 엮기',2,'duo','s67 r35','부상이 큰 두 아군에게 수피를 엮어 보호하고 치료'],
['A19','꽃길',3,'convoy','clean r67 b25','운반대의 속박과 표식을 풀고 치료와 공격력 증폭'],
['A20','한목소리',2,'squad','b22 e12','함께 있는 아군 공격력 22% 증가와 다른 엘리트 충전'],
['M01','문장 교대',2,'patient','join s72 clean','부상자 쪽으로 이동해 약화 해제와 문장 보호막 부여'],
['M02','쌍기 진군',2,'guard','b32 c12','뒤따르는 아군과 자신에게 공격력 증가와 피해 감소'],
['M03','날개 방진',1,'squad','s58 count','인접 아군 전체에 적 수에 비례한 날개 장갑 전개'],
['M04','평행 동력',2,'duo','c25 e18','부상이 큰 두 아군에게 피해 감소와 동력 공급'],
['M05','가속 관통',3,'far','dash h95 push','가속기로 최대 두 칸 접근해 적을 밀어내기'],
['M06','물려받은 칼',2,'weak','dash h85 inherit','약한 적에게 접근해 참격. 근처 동료가 있으면 위력 1.6배'],
['M07','공전 참격',2,'single','dash h80 spin','한 칸 접근해 베고 착지점 주변 다른 적도 타격'],
['M08','단독 결투',1,'single','h95 alone','주위에 다른 아군이 없으면 위력 1.8배'],
['M09','금면 돌파',3,'single','dash h90 self65','최대 두 칸 접근 후 타격하고 돌파용 보호막 생성'],
['M10','사자 포효',1,'cone','h93 k6','전방에 방열파를 내뿜어 0.6초 기절'],
['M11','초승달 궤적',2,'weak','dash h105 retreat','약한 적에게 파고들어 베고 한 칸 이탈'],
['M12','조준환',3,'far','m22 h104 retreat','먼 적을 표식으로 조준해 쏜 뒤 후퇴'],
['M13','쌍안 포화',2,'pair','h60 h39','두 표적을 향해 주포와 보조포를 연속 발사'],
['M14','진입 금지',2,'line','push bind','가로 또는 세로 한 줄의 적을 밀고 속박'],
['M15','공진 분열',1,'sweep','push wall h61','사방으로 적을 밀고 밀리지 않는 적에게 피해 두 배'],
['M16','외곽 격리',2,'rim','bind m27','두 칸 거리의 적만 속박하고 약점 표시'],
['M17','삼중 차광',1,'sweep','w32 drain16','주변 적들의 공격력을 낮추고 에너지 16 제거'],
['M18','후열 침묵',3,'far','k10 drain24','가장 먼 엘리트의 충전을 깎고 1초 기절'],
['M19','궤도 복원',3,'lead','r85 e25 clean','전방 아군을 수리하고 에너지 공급과 속박 해제'],
['M20','시종 호송',2,'convoy','s72 c18','주변 트루퍼에 보호막과 피해 감소. 없으면 자신 보호']
];

// Registered inside SeasonActives. Reuse the same mitigation, initiative, board
// occupancy and feedback paths as basic combat. No DOM or random calls.
const archivedOrders=new Map(UNITS.map(u=>[u.id,Object.freeze(u.activeSkills.slice())]));
const intrinsic={
  B06:'적 엘리트 격파마다 공격력 +6% · 출격당 최대 5회',
  B01:'체력이 절반 아래일 때 기본 공격력 +20%',
  B08:'잃은 체력 10%마다 공격력 +3%',
  U09:'체력이 가득 찬 동안 공격력 +15%',
  U18:'보호막 유지 중 공격력 +18%',
  A05:'체력 30% 이하에서 공격력 +25%',
  A17:'자신이 받는 회복량 +25%',
  M08:'인접 아군이 없을 때 공격력 +15%',
  M12:'적 엘리트 격파마다 에너지 25 회수'
};
function innate(u){
  if(!u?.live||!u.skillId||u.skillId!=='P'+u.id)return 0;
  const life=u.curhp/u.hp;
  switch(u.id){
    case 'B06':return .06*Math.min(5,u.eliteKills||0);
    case 'B01':return life<.5?.2:0;
    case 'B08':return .03*Math.floor((1-life)*10+1e-8);
    case 'U09':return life>=1?.15:0;
    case 'U18':return current(u,'shield')?.strength>0?.18:0;
    case 'A05':return life<=.30?.25:0;
    case 'M08':return living().some(v=>v!==u&&v.side===u.side&&attackDistance(u,v)<=1)?0:.15;
    default:return 0;
  }
}
const proximity=(u,v)=>attackDistance(u,v);
const health=v=>hp(v)/maxHP(v);
const weakFirst=(a,b)=>health(a)-health(b);
const supply=new Set(['self','guard','patient','lead','battery','squad','duo','convoy']);
function candidates(u,s){
  const {shape,range}=s;
  if(shape==='self')return [u];
  const allies=supply.has(shape);
  const pool=living().filter(v=>(v.side===u.side)===allies&&(allies||!baseImmune(v))&&
    proximity(u,v)<=range&&(u===v||lineOfSight(u,v))&&
    (shape!=='rim'||proximity(u,v)===range)&&(shape!=='line'||u.x===v.x||u.y===v.y));
  const others=pool.filter(v=>v!==u&&v.id);
  const closest=(a,b)=>Number(!!b.id)-Number(!!a.id)||proximity(u,a)-proximity(u,b)||weakFirst(a,b);
  switch(shape){
    case 'guard':{
      const foes=living().filter(v=>v.side!==u.side).sort(closest),front=foes[0];
      return pool.filter(v=>!front||(v.x-u.x)*(front.x-u.x)+(v.y-u.y)*(front.y-u.y)<=0).sort((a,b)=>Number(b===u)-Number(a===u));
    }
    case 'convoy':return pool.some(v=>!v.id)?pool.filter(v=>!v.id):[u];
    case 'battery':return others.sort((a,b)=>(a.energy||0)-(b.energy||0));
    case 'lead':return (others.length?others:[u]).sort((a,b)=>Math.min(...border(orderSite(1-u.side)).map(p=>dist(p,a)))-Math.min(...border(orderSite(1-u.side)).map(p=>dist(p,b))));
    case 'patient':case 'duo':return pool.filter(v=>v.id).sort(weakFirst);
    case 'far':return pool.sort((a,b)=>Number(!!b.id)-Number(!!a.id)||proximity(u,b)-proximity(u,a));
    case 'charged':return pool.filter(v=>v.id).sort((a,b)=>(b.energy||0)-(a.energy||0));
    case 'cargo':return pool.sort((a,b)=>(b.carry||0)-(a.carry||0)||closest(a,b));
    case 'weak':return pool.sort(weakFirst);
    case 'blast':{
      const n=t=>pool.filter(v=>inArea(t,v,1)).length;
      return pool.sort((a,b)=>n(b)-n(a)||closest(a,b));
    }
    default:return pool.sort(closest);
  }
}
function targets784(u,t,s){
  const {shape}=s,rest=candidates(u,s).filter(v=>v!==t);
  const near=(p,v)=>v!==u&&v.side!==u.side&&!baseImmune(v)&&inArea(p,v,1);
  const dx=t.x-u.x,dy=t.y-u.y;
  switch(shape){
    case 'duo':case 'pair':return [t,...rest.slice(0,1)];
    case 'blast':return [t,...living().filter(v=>v!==t&&near(t,v))];
    case 'sweep':case 'guard':case 'squad':case 'rim':case 'convoy':return [t,...rest];
    case 'line':return [t,...rest.filter(v=>(v.x-u.x)*dx+(v.y-u.y)*dy>0)];
    case 'cone':return [t,...rest.filter(v=>{
      const x=v.x-u.x,y=v.y-u.y;return dx*x+dy*y>=Math.abs(dx*y-dy*x);
    })];
    case 'chain':{
      const chain=[t];
      while(chain.length<3){
        const next=living().find(v=>!chain.includes(v)&&near(chain.at(-1),v));
        if(!next)break;chain.push(next);
      }
      return chain;
    }
    default:return [t];
  }
}
function resolve784(u,t,s,hits){
  const group=targets784(u,t,s),cue=feedback(u,t,s,'release'),metric=row(s);
  metric.casts++;
  // Tier snapshots travel with the cue, even when the impact earns a level.
  const tier=cue.tier785??0,powerScale=1+tier*.15,controlScale=1+tier*.1;
  const ops=s.actions,atk=FieldAbilities.stat(u,'atk');
  const around=(p,side)=>living().filter(v=>v!==p&&v.side===side&&inArea(p,v,1));
  const affect=(v,effect,power,duration=4)=>status(v,{...s,effect,source:u,power:power*powerScale,duration});
  const shield=(v,n)=>affect(v,'shield',n/100);
  const step=(v,p)=>{
    if(v.id&&RolePassives.suppressed(v)||!vacancy(p,v)||!lineOfSight(v,p)||inHomeBerth(v,p)||inHomeBerth({side:1-v.side},p))return false;
    relocate(v,p);metric.moves++;return true;
  };
  const travel=(sign,n)=>{
    if(CoriumEnergy.enabled())return 0;
    if(u.order?.kind==='guard'||u.order?.kind==='attack'&&!u.order.autoAdvance||RolePassives.suppressed(u)||current(u,'bind')||inHomeBerth(u))return 0;
    let moved=0;
    while(moved<n&&(u.autoMoveLeft??2)>0&&dist(u,t)>(sign===1?1:0)){
      const p=shiftCell(t,u,sign===1);
      if(!step(u,p))break;
      u.autoMoveLeft=Math.max(0,(u.autoMoveLeft??2)-1);moved++;
    }
    if(moved)cue.arrival=tilePosition(u);
    return moved;
  };
  const path=group.map(v=>tilePosition(v));
  cue.points=path;cue.shape=s.shape;cue.glyph=s.glyph;
  const moved=ops.includes('dash')?travel(1,s.range-1):ops.includes('join')?travel(1,1):0;
  const count=around(u,1-u.side).length;
  for(const [i,v] of group.entries()){
    const start=tilePosition(v),origin=s.shape==='chain'&&i?path[i-1]:s.shape==='blast'&&i?path[0]:u;
    let mult=s.shape==='chain'?.8**i:1,blocked=false,overflow=0,last=0;
    const hit=n=>{last=n;deal(u,v,{...s,power:n*mult*powerScale/100},hits,origin)};
    const tagged=current(v,'mark');
    if(ops.includes('burn'))mult+=.35*moved;
    if(ops.includes('alone')&&!around(u,u.side).length)mult*=1.8;
    if(ops.includes('inherit')&&around(u,u.side).length)mult*=1.6;
    if(ops.includes('reveal')&&tagged)mult*=2;
    for(const op of ops){
      const [,kind,value]=/^([a-z]+)(\d*)$/.exec(op),n=Number(value);
      switch(kind){
        case 'h':hit(n);break;
        case 'e':if(v!==u&&v.id)CoriumEnergy.gain(v,n*powerScale);break;
        case 'drain':if(v.id)v.energy=Math.max(0,(v.energy||0)-n*powerScale);break;
        case 'r':overflow=Math.max(0,n*mult-(maxHP(v)-hp(v))*100/(atk*powerScale));heal(u,v,atk*n*mult*powerScale/100,s);break;
        case 'stealguard':if(overflow)shield(v,overflow);break;
        case 'critical':if(health(v)<.5)mult*=2;break;
        case 's':shield(v,n+(ops.includes('count')?count*23:0));break;
        case 'c':affect(v,'cover',n/100);break;
        case 'm':affect(v,'mark',n/100);break;
        case 'w':affect(v,'weaken',n/100);break;
        case 'b':affect(v,'boost',n/100);break;
        case 'k':CoriumEnergy.stun(v,{...s,stunSeconds:s.stunSeconds*controlScale});break;
        case 'bind':affect(v,'bind',0,2*controlScale);break;
        case 'clean':if(v.activeEffects)for(const key of ['mark','weaken','bind'])delete v.activeEffects[key];break;
        case 'team':if(!i)for(const a of around(u,u.side))shield(a,n);break;
        case 'self':if(!i)shield(u,n);break;
        case 'leech':heal(u,u,atk*.35*powerScale,s);break;
        case 'nurse':heal(u,[u,...around(u,u.side)].sort(weakFirst)[0],atk*n*powerScale/100,s);break;
        case 'pull':case 'push':blocked=!step(v,shiftCell(u,v,kind==='pull'));break;
        case 'wall':if(blocked)mult*=2;break;
        case 'strip':case 'shatter':case 'steal':{
          const old=current(v,'shield');
          if(old?.strength>0){
            if(kind==='shatter')mult*=2;
            if(kind==='steal')shield(u,100*old.strength/atk);
            delete v.activeEffects.shield;
          }
          break;
        }
        case 'cross':if(tagged||CoriumEnergy.stunned(v))mult*=1.5;break;
        case 'close':if(proximity(u,v)===1)mult*=2;break;
        case 'distance':mult+=.4*proximity(u,v);break;
        case 'finish':if(health(v)<=.35)mult*=2;break;
        case 'echo':if(!around(v,v.side).length)hit(last);break;
        case 'spin':for(const a of around(u,1-u.side))if(a!==t&&!baseImmune(a)){
          deal(u,a,{...s,power:.62*powerScale},hits);path.push(tilePosition(a));
        }break;
        case 'retreat':if(!i)travel(-1,1);break;
      }
    }
    if(dist(v,start))path[i].end=tilePosition(v);
  }
}
for(const [owner,name,range,shape,sequence,brief] of signatures784){
  const unit=UNITS.find(v=>v.id===owner);
  const id='P'+owner,actions=sequence.split(' '),friendly=supply.has(shape);
  const glyph=actions.some(k=>k.startsWith('r')&&k!=='retreat')?'heal':friendly?actions.some(k=>/^b\d/.test(k))?'boost':'shield':
    actions.includes('dash')?'dash':actions.includes('pull')?'pull':actions.includes('push')?'push':actions.includes('bind')?'bind':
    actions.some(k=>k.startsWith('drain'))?'drain':unit.rng===3?'shot':unit.rng===2?'burst':'slash';
  const icon={heal:'FA01',boost:'C08',shield:'C07',dash:'C03',pull:'FB01',push:'C04',bind:'C05',drain:'FB04',shot:'FU03',burst:'SU01',slash:'C01'}[glyph];
  const tuning={range,radius:['blast','chain','sweep'].includes(shape)?1:0,power:0,duration:0,castTime:glyph==='shot'?.32:.25,cooldownRounds:shape==='blast'||shape==='squad'?3:2};
  const description=brief+(intrinsic[owner]?' · 상시 효과 — '+intrinsic[owner]:'');
  const rule={id,owner,hasIntrinsic:!!intrinsic[owner],name,shape,actions,glyph,brief:description,description,category:'고유',faction:unit.faction,
    target:shape==='self'?'self':friendly?'ally':'enemy',effect:friendly?'heal':'damage',sfx:friendly?'shield':unit.rng>1?'shot':'slash',
    ...tuning,policy:'충전 후 조건에 맞으면 발동',durationUnit:'second',stunSeconds:Number(actions.find(k=>k.startsWith('k'))?.slice(1)||0)/10,
    condition:(u,t)=>u.id===owner&&candidates(u,rule).includes(t),
    apply:(u,t,hits)=>resolve784(u,t,rule,hits)};
  rule.catalog={tags:[friendly?'지원':'공격',...(/기절|밀어|당기|묶|속박|차감|약화/.test(description)?['제어']:[]),
    ...(actions.some(a=>['dash','join','retreat'].includes(a))?['이동']:[]),...(intrinsic[owner]?['상시 효과']:[])]};
  entries.set(id,{rule,tuning});
  FieldAbilities.registerSkill(rule);rule.baseIcon='skill-'+icon;
  unit.personalPassives=[];unit.activeSkills=[id];unit.actionCommands=['evade','pursue'];unit.skillId=id;
}

  return {archivedOrders,innate,candidates,entries,chainHint,chainTarget,score,defaults,configured,feedback,landing,row,active,current,mitigation,confirmed,tickZones,expireRoundZones,ai,targetAt,evasionCells,evadeDanger};
})();

;
// Role definitions share the passive registry and the match's pinned economic settings.
const RolePassives=(()=>{
  const byRole=new Map();
  function register(role,definition){
    if(byRole.has(role))throw Error('Duplicate role passive '+role);
    const passive={...definition,role,scope:'role'};
    byRole.set(role,passive);FieldAbilities.registerPassive(passive);
  }
  function settings(){return (typeof state!=='undefined'&&state?.economy?.rolePassives)||globalThis.CORIUM_RELEASE?.economy?.rolePassives||defaultTrooperEconomy().rolePassives}
  const pct=n=>Number((n*100).toFixed(2))+'%';
  const unitKey=u=>u.id?'E'+u.id+'/'+u.deployment:'T'+String(u.serial).padStart(6,'0');
  const compare=(a,b)=>unitKey(a).localeCompare(unitKey(b));
  function metric(name,amount){
    if(!state.tacticalStats)return;
    const data=state.tacticalStats.roles??={};data[name]=(data[name]||0)+amount;
  }
  function enemies(source){
    return [...state.captains,...state.troops].filter(t=>t.side!==source.side&&targetAlive(t)&&!baseImmune(t));
  }
  function nearbyTarget(source,origin,radius,exclude,fromSource,basic=false){
    return enemies(source).filter(t=>t!==exclude&&(basic?basicAttackInRange(origin,t,radius):attackDistance(origin,t)<=radius)&&lineOfSight(origin,t)&&(!fromSource||lineOfSight(source,t)))
      .sort((a,b)=>Number(!!b.id)-Number(!!a.id)||(b.carry||0)-(a.carry||0)||attackDistance(origin,a)-attackDistance(origin,b)||compare(a,b))[0];
  }
  register('수호',{id:'sacrifice',name:'희생',icon:'guard',sfx:'landing',
    describe:(_faction,_unit,values=settings())=>'인접한 아군 엘리트와 자신이 모두 공격자의 사거리와 시야 안에 있으면, 아군에게 향한 단일 기본공격 피해의 '+pct(values.sacrifice)+'를 대신 받습니다. 경계 중이면 수호 자신의 방어력을 적용합니다'});
  register('돌격',{id:'pursuit',name:'연쇄',icon:'move',sfx:'step',
    describe:()=>'기본공격 대상이 죽으면 남은 타격을 사거리와 시야 안의 다음 적에게 이어갑니다'});
  register('화력',{id:'splash',name:'확산',icon:'strike',sfx:'hit',
    describe:(_faction,_unit,values=settings())=>'직접 명중 시 대상 주변 8칸의 다른 적 하나에 해당 타격 위력의 '+pct(values.splash)+'를 가합니다'});
  register('저격',{id:'ricochet',name:'무시',icon:'ricochet',sfx:'tag',
    describe:()=>'기본 공격으로 앞을 가로막는 아군과 적군, 장애물을 넘어 목표를 맞힙니다. 중간에 있는 유닛은 피해를 받지 않습니다'});
  register('제어',{id:'suppression',name:'제압',icon:'stats',sfx:'tag',
    describe:()=>'예측 치명타를 받은 적 엘리트는 다음 액션 페이즈 동안 이동할 수 없습니다. 같은 라운드에는 중첩되지 않습니다.'});
  register('지원',{id:'aid',name:'구호',icon:'sprout',sfx:'recharge',
    describe:(_faction,_unit,values=settings())=>'액션 종료 시 인접 8칸에서 체력 비율이 가장 낮은 다른 아군 엘리트 하나에게 최대 체력의 '+pct(values.aid)+'를 회복합니다',
    events:{actionEnd(u){
      if(!u.live||u.lastAid===state.round)return;
      u.lastAid=state.round;
      const target=state.captains.filter(t=>t!==u&&t.side===u.side&&t.live&&t.curhp>0&&t.curhp<t.hp&&attackDistance(u,t)<=1)
        .sort((a,b)=>a.curhp/a.hp-b.curhp/b.hp||compare(a,b))[0];
      if(!target)return;
      const raw=target.hp*settings().aid*(target.healingReceived??1),actual=Math.min(raw,target.hp-target.curhp);
      if(actual<=0)return;
      target.curhp+=actual;metric('aidOverheal',raw-actual);FieldAbilities.cue('aid',u,actual,target);
    }}});
  function protector(target,source){
    if(!target.id||settings().sacrifice<=0)return null;
    const reachable=source.id
      ? u=>basicAttackInRange(source,u,FieldAbilities.stat(source,'rng'))&&lineOfSight(source,u)
      : u=>trooperCanReach(source,u);
    if(!reachable(target))return null;
    return state.captains.filter(u=>u!==target&&u.live&&u.side===target.side&&u.role==='수호'&&
      !baseImmune(u)&&attackDistance(u,target)<=1&&reachable(u))
      .sort((a,b)=>b.curhp/b.hp-a.curhp/a.hp||compare(a,b))[0];
  }
  function pursuit(source){
    const old=source.pursuitMark;
    if(source.role!=='돌격'||!old||!(old.id?old.curhp<=0:old.hp<=0))return;
    const next=nearbyTarget(source,source,FieldAbilities.stat(source,'rng'),old,false,true);
    if(!next){source.attackClosed=true;return}
    source.pursuitMark=next;
    source.pursuitAim={to:tilePosition(next),occupied:true,originalId:next.id||null,originalDeployment:next.deployment};
    FieldAbilities.cue('pursuit',source,1,next);
  }
  function confirmed(hit,actual){
    if(actual<=0)return;
    const {source,target}=hit;
    if(hit.protecting){FieldAbilities.cue('sacrifice',target,actual,target,hit.protecting);metric('protectedRaw',hit.protectedRaw*actual/hit.damage)}
    if(hit.spread)FieldAbilities.cue('splash',source,actual,target);
    if(hit.bypass&&source.order&&!source.order.bypassShown){
      source.order.bypassShown=true;
      FieldAbilities.cue('ricochet',source,actual,target);
    }
    if(hit.pursuing){metric('pursuitDamage',actual);metric('pursuitHits',1)}
    if(hit.suppress&&!hit.protecting&&target.id&&target.live&&target.curhp>0&&target.suppressedRound!==state.round+1&&settings().suppression>0){
      target.suppressedRound=state.round+1;FieldAbilities.cue('suppression',source,1,target);
    }
  }
  function suppressed(u){
    const round=typeof state==='undefined'?null:state?.round;
    return Number.isInteger(round)&&(u.suppressedRound===round||u.suppressionActive===round);
  }
  function movement(u,base,sources){
    if(!suppressed(u))return base;
    if(sources&&base)sources.push({id:'suppression',delta:-base});
    return 0;
  }
  return {get:role=>byRole.get(role),byRole,settings,metric,protector,pursuit,confirmed,movement,suppressed,
    splashTarget:(u,target)=>nearbyTarget(u,target,1,target,true)};
})();

;
FactionRegistry.register({
  "id": "union",
  "n": "연합군",
  "english": "Union",
  "lore": "정규군 원정대의 조직적인 연계 전술",
  "archive": ["군번줄과 청색 식별등은 같은 부대의 표식이다 캐리어의 규격형 격납고와 전개 램프는 원정대를 한 편제로 움직이게 한다", "테리토스에서는 인접한 엘리트들이 서로 엄호하며 경쟁 원정대로부터 수송로를 지킨다"],
  "color": "#59cce9",
  "obj": "군번줄",
  "kind": "tag",
  "token": "군번줄",
  "active": true,
  "released": true,
  "carrier": {
    "art": "union"
  },
  "trooper": {
    "art": "union"
  },
  "visuals": {
    "rig": "U",
    "heights": [44,42,41,44,44,38,40,46,42,44,41,44,42,44,40,40,39,44,42,44],
    "back": "union-back.webp",
    "hull": "union-hulls.webp"
  },
  "audio": {
    "flip": "tag",
    "passive": "confirm"
  },
  "passives": [
    "cooperation"
  ],
  "ai": {
    "formation": 1.25
  },
  "balance": {
    "perAlly": 0.25,
    "maxBonus": 0.5
  },
  elites: UNITS.filter(u=>u.faction==='union').map(u=>u.id)
});
function formationNeighbors(a,b){return Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y))===1}
function cooperationBonus(u){
  const s=FieldAbilities.settings(u);
  let allies=0;
  for(const ally of state.captains)if(ally.live&&ally.side===u.side&&formationNeighbors(ally,u))allies++;
  return Math.min(allies*s.perAlly,s.maxBonus);
}
FieldAbilities.registerPassive({
  id:'cooperation',name:'협동',icon:'link',
  describe:s=>'주변 8칸의 아군 엘리트 1기당 공격력과 방어력이 '+Number((s.perAlly*100).toFixed(2))+'% 증가합니다 최대 '+Number((s.maxBonus*100).toFixed(2))+'%까지 증가합니다',
  modify(u,stat){
    if(!u.live||!state||(stat!=='atk'&&stat!=='defense'))return 0;
    return u[stat]*cooperationBonus(u);
  },
  events:{formation(u){
    const bonus=cooperationBonus(u);
    if(bonus>(u.teamBonus||0))FieldAbilities.cue('cooperation',u,bonus);
    u.teamBonus=bonus;
  }}
});

;
FactionRegistry.register({
  "id": "black_comet",
  "n": "블랙코멧",
  "english": "Black Comet",
  "lore": "개조한 캐리어로 수송로를 노리는 고철 해적",
  "archive": ["노획 장갑을 덧대고 용접한 해적선에는 같은 모양의 추진부가 드물다 대원들은 생김새와 버릇을 딴 별명으로 서로를 부른다", "테리토스에서는 광산과 캐리어 사이를 오가는 경쟁 원정대의 화물을 노린다"],
  "color": "#e97e70",
  "obj": "해적주화",
  "kind": "coin",
  "token": "고철 해적 주화",
  "active": true,
  "released": true,
  "carrier": {
    "art": "black_comet"
  },
  "trooper": {
    "art": "black_comet"
  },
  "visuals": {
    "rig": "B",
    "heights": [44,45,43,44,43,43,46,40,42,40,45,43,43,40,43,42,40,45,41,43],
    "back": "black_comet-back.webp",
    "hull": "black_comet-hulls.webp"
  },
  "audio": {
    "flip": "coin",
    "passive": "plunder"
  },
  "passives": [
    "plunder"
  ],
  "ai": {
    "cargo": 2.4
  },
  "balance": {
    "cargoRate": 0.8
  },
  elites: UNITS.filter(u=>u.faction==='black_comet').map(u=>u.id)
});
FieldAbilities.registerPassive({
  id:'plunder',name:'약탈',icon:'loot',
  describe:s=>'적 트루퍼 처치 시 빈손이면 3코리움을 얻고, 운반 중이면 적재량의 '+Number((s.cargoRate*100).toFixed(2))+'%를 탈취합니다',
  events:{kill(killer,victim){
    if(victim.id||victim.side===killer.side)return;
    const amount=victim.carry?victim.carry*FieldAbilities.settings(killer).cargoRate:3;
    if(!amount)return;
    state.corium[killer.side]+=amount;
    if(state.plundered)state.plundered[killer.side]+=amount;
    if(state.report&&!killer.side)state.report.loot+=amount;
    FieldAbilities.cue('plunder',killer,amount,victim);
  }}
});

;
FactionRegistry.register({
  "id": "astra",
  "n": "아스트라",
  "english": "Astra",
  "lore": "살아 있는 목재와 코리움의 공명을 사용하는 원정대",
  "archive": ["사슴뿔과 수피 갑주, 수액빛 나뭇잎이 원정대의 표식이다 살아 있는 목재 방주의 가지 사이로 녹색 코어가 빛난다", "테리토스에서는 광맥 가까이에서 일어나는 공명을 이용해 채굴 지점을 지킨다"],
  "color": "#a4e69d",
  "obj": "나뭇잎",
  "kind": "leaf",
  "token": "수액 나뭇잎",
  "active": true,
  "released": true,
  "carrier": {
    "art": "astra"
  },
  "trooper": {
    "art": "astra"
  },
  "visuals": {
    "rig": "A",
    "heights": [49,46,51,48,46,51,43,49,49,48,45,49,46,50,49,47,46,48,45,51],
    "back": "astra-back.webp",
    "hull": "astra-hulls.webp"
  },
  "audio": {
    "flip": "leaf",
    "passive": "resonance"
  },
  "passives": [
    "resonance"
  ],
  "ai": {
    "survival": 2
  },
  "balance": {
    "healRate": 0.04
  },
  elites: UNITS.filter(u=>u.faction==='astra').map(u=>u.id)
});
FieldAbilities.registerPassive({
  id:'resonance',name:'공명',icon:'sprout',
  describe:(s,u)=>'액션 페이즈가 끝날 때 최대 체력의 '+Number((s.healRate*(u?.healingReceived??1)*100).toFixed(2))+'%를 회복합니다',
  events:{actionEnd(u){
    if(!u.live||u.curhp<=0||u.lastResonance===state.round)return;
    u.lastResonance=state.round;
    const amount=FieldAbilities.recoveryAmount(u,u.hp*FieldAbilities.settings(u).healRate);
    if(amount>0){u.curhp+=amount;u.healedAt=state.elapsed;FieldAbilities.cue('resonance',u,amount)}
  }}
});

;
const MonarchRoster=UNITS.filter(u=>u.faction==='monarch');
FactionRegistry.register({
  id:'monarch',n:'모나크',english:'Monarch',lore:'테리토스 외부에서 온 자율 지능 기계 기사단',
  archive:['왕실의 기사들은 기체가 바뀌어도 이름과 기동 기록을 물려받는다. 천공성채에서 출격한 시종은 코리움을 운반한다.','선봉의 이동을 기억해 후속 기사가 한발 앞서 진입한다. 길목이 막히면 교대가 끊어진다.'],
  color:'#e3cea0',obj:'인장',kind:'crown',token:'인장',active:true,released:true,recruitable:true,
  carrier:{art:'monarch'},trooper:{art:'monarch'},visuals:{rig:'M',heights:MonarchRoster.map(()=>49),back:'monarch-back.webp',hull:'monarch-hulls.webp'},
  audio:{flip:'metal',passive:'succession'},passives:['succession'],ai:{},balance:{stride:10,inherit:20},elites:MonarchRoster.map(u=>u.id)
});
// The catalog preview adds Monarch here. The BETA adapter registers it as a playable faction.
const reviewFactions=()=>FactionRegistry.active();
const Succession=(()=>{
  const same=(a,b)=>a.x===b.x&&a.y===b.y;
  const marks=()=>state.royalMarks??=[];
  // round is the first usable round, never an expiry. A record is local
  // to the issuing side, knight and square. Repeated passes do not stack.
  const eligible=(u,p,m)=>m.side===u.side&&m.owner!==u.id&&same(m,p)&&m.round<=state.round;
  const active=(u,p)=>marks().some(m=>eligible(u,p,m));
  function tint(u){
    if(u.royalTint!=null)return u.royalTint;
    // Fallback for isolated previews with no real deployment event.
    const peers=(state?.captains||[]).filter(v=>v.side===u.side&&v.live&&v.faction==='monarch');
    const used=peers.filter(v=>v.royalTint!=null).map(v=>v.royalTint);
    const free=[0,1,2].filter(i=>!used.includes(i));
    const i=peers.filter(v=>v.royalTint==null).indexOf(u);
    return free[Math.max(0,i)]??0;
  }
  function deployed(u){
    const used=new Set(state.captains.filter(v=>v!==u&&v.live&&v.side===u.side).map(v=>v.royalTint));
    const prior=marks().find(m=>m.side===u.side&&m.owner===u.id)?.tint;
    u.royalTint=prior!=null&&!used.has(prior)?prior:tint(u);
    // A returning knight may need a new slot. Keep their entire path
    // paired to the portrait without changing the identity check.
    for(const m of marks())if(m.owner===u.id&&m.side===u.side)m.tint=u.royalTint;
  }
  function mark(u,p,delay,kind='move'){
    const round=state.round+delay;
    const m=marks().find(m=>m.side===u.side&&m.owner===u.id&&same(m,p));
    if(m){
      m.round=Math.min(m.round,round);
      if(kind!=='move')m.kind=kind;
      return m;
    }
    const fresh={x:p.x,y:p.y,side:u.side,owner:u.id,round,kind,tint:tint(u)};
    marks().push(fresh);
    return fresh;
  }
  function speed(u){
    return state?.phase==='action'&&u.inheritedAt===state.round?u.inheritedSpeed||0:0;
  }
  function enter(u,steps,edict=false){
    if(state.phase!=='action'||!u.live||u.faction!=='monarch')return;
    const rules=FieldAbilities.settings(u),old=speed(u);
    // Consume on arrival even if a previous mark already granted max speed.
    // An edict applies directly to its recipient without stepping on the floor.
    const inherited=edict||active(u,u);
    if(inherited&&!edict)state.royalMarks=marks().filter(m=>!eligible(u,u,m));
    const gain=inherited?rules.inherit:steps>=2?rules.stride:0;
    if(gain<=old)return;
    u.inheritedAt=state.round;u.inheritedSpeed=gain;
    // One attack budget per order, fixed as soon as its first shot has fired.
    const order=u.order;
    if(order?.kind==='attack'&&!u.shotsFired&&!u.attackClosed)order.remaining=order.budget=attackCount(u);
    if(order?.kind==='guard'&&!u.intercepts)order.volleys=attackCount(u);
    FieldAbilities.cue('succession',u,gain-old);
  }
  function step(u){
    enter(u,u.motion.actual.length);
    mark(u,u,1);
  }
  return {active,mark,speed,enter,step,tint,deployed};
})();
FieldAbilities.registerPassive({
  id:'succession',name:'계승',english:'Succession',icon:'speed',
  catalog:{tags:['이동','강화'],tactic:'출격 초상화와 같은 색이 해당 기사의 표식입니다. 다른 아군 기사가 밟을 때까지 남습니다'},
  describe:s=>'일반 이동 2칸부터 속도 +'+s.stride+' · 다른 아군 표식을 밟으면 +'+s.inherit+'\n이동 표식은 다음 라운드부터 밟을 때까지 유지\n이번 액션에 가장 큰 효과만 적용',
  modify:(u,key)=>key==='spd'?Succession.speed(u):0,
  events:{acceptedStep:Succession.step,actionEnd(u){delete u.inheritedSpeed;delete u.inheritedAt}}
});

;
// Stable IDs, checked against the v1.400 revision 741237d. Each campaign
// column corresponds to a region, in the order used by SECTORS.
const TrainingRoutes={
  union:{start:['U01','U06','U10','U16','U17'],boss:['U02','U08','U13','U09']},
  black_comet:{start:['B01','B06','B12','B15','B20'],boss:['B07','B14','B02','B08']},
  astra:{start:['A02','A07','A11','A15','A17'],boss:['A01','A13','A05','A09']},
  monarch:{start:['M02','M06','M13','M16','M20'],boss:['M07','M19','M05','M12']}
};

// The final player switches to the asymmetric company rosters. Fixed lesson
// lineups and archived LAB snapshots continue using the original IDs above.
const TrainingStarters=Object.fromEntries(Object.entries(TrainingRoutes).map(([id,plan])=>[id,plan.start]));
const FieldRoutes={
  union:{start:['U01','U04','U06','U10','U17'],boss:['U02','U08','U13','U09']},
  black_comet:{start:['B06','B15','B12','B19','B20'],boss:['B09','B14','B02','B08']},
  astra:{start:['A17','A02','A11','A15','A14'],boss:['A01','A13','A05','A09']},
  monarch:{start:['M06','M02','M13','M16','M10'],boss:['M07','M19','M05','M12']}
};
const SeasonRoutes=FieldRoutes;

// Offsets in season order exclude the player. Each region uses all three
// rivals and consecutive stages never repeat, including across boundaries.
const seasonOpponents=[
  [2,1,3,1,2],
  [3,2,1,2,3],
  [1,3,2,3,1],
  [2,1,3,2,1]
].flat();
function seasonOpponent(faction,stage){
  const teams=Object.keys(SeasonRoutes);
  return teams[(teams.indexOf(faction)+seasonOpponents[stage-1])%teams.length];
}

// Stable global stage IDs are kept for saves, rewards, and archived operations. Only labels are regional.
const SECTORS = [
  {name:'해안 부두',terrain:'quay',mechanic:'none',music:'violet-tide',latin:'COASTAL DOCKS',stages:['STAGE 1','STAGE 2','STAGE 3','STAGE 4','STAGE 5'],rule:'소형 광산으로 보급을 확보하고 중앙 대형 광산의 두 배 채굴량을 노리세요'},
  {name:'적철 채석장',terrain:'quarry',mechanic:'rockfall',music:'oxide-freight',latin:'FERRIC QUARRY',stages:['STAGE 1','STAGE 2','STAGE 3','STAGE 4','STAGE 5'],rule:'불안정한 암반에서 낙석이 발생합니다 엘리트로 암석을 부수거나 우회하세요'},
  {name:'수액림',terrain:'grove',mechanic:'vein',music:'sapwood-echo',latin:'SAPWOOD GROVE',stages:['STAGE 1','STAGE 2','STAGE 3','STAGE 4','STAGE 5'],rule:'수액을 따라 공명이 세 광산을 순환합니다 다음 광맥으로 수송대를 보내세요'},
  {name:'행성핵 분지',terrain:'core',mechanic:'pulse',music:'core-watcher',latin:'CORE BASIN',stages:['STAGE 1','STAGE 2','STAGE 3','STAGE 4','STAGE 5'],rule:'액션이 끝나기 전에 맥동 위험 구역을 벗어나세요'}
];
const DECK_SIZE=5;
const SQUAD_STARTERS=Object.fromEntries(Object.entries(SeasonRoutes).map(([id,plan])=>[id,plan.start]));
const SEASON_COUNT=SECTORS.reduce((sum,zone)=>sum+zone.stages.length,0);
const sectorFor=n=>SECTORS[Math.floor((n-1)/5)];
const missionNumber=n=>(n-1)%5+1;
const missionName=n=>sectorFor(n).stages[missionNumber(n)-1];
const missionTitle=n=>sectorFor(n).name+' · '+missionName(n);
const padded=n=>String(n).padStart(2,'0');
const legacyMissions=[1,2,3,6,8,9,11,13,15,20];
const regionRules={rockfall:{period:3,count:1,hits:1,max:7},vein:{period:3,multiplier:2},pulse:{period:3,size:2,damage:30}};
// Scripted lessons only. Fixed per-stage deposits: #1 central high-yield, #2 C-side, #3 A-side.
 // No rotation or relocation when a carrier changes berth or the start is randomized.
const stageMines=[
  [[3,3],[5,2],[2,5]],
  [[4,3],[1,1],[6,6]],
  [[3,4],[1,1],[6,6]],
  [[3,4],[2,2],[5,5]],
  [[4,4],[5,2],[2,5]],
  [[4,3],[2,2],[5,5]],
  [[4,4],[5,2],[2,5]],
  [[3,4],[2,2],[5,5]],
  [[3,3],[5,2],[2,5]],
  [[4,3],[2,2],[5,5]],
  [[3,4],[2,2],[5,5]],
  [[3,3],[6,1],[1,6]],
  [[3,3],[1,1],[6,6]],
  [[4,3],[2,2],[5,5]],
  [[4,4],[6,1],[1,6]],
  [[3,4],[1,1],[6,6]],
  [[3,4],[1,1],[6,6]],
  [[4,3],[2,2],[5,5]],
  [[4,4],[5,2],[2,5]],
  [[3,4],[1,1],[6,6]]
];
function coriumMineYield(index){return index===0?20:10}
function coriumMineName(index){return (index===0?'대형':'소형')+' 광산 '+(index+1)}
// Paired cover and short breaks in each lane preserve approach and return paths.
const quayCover=[[1,3],[6,4]];
const stageObstacles=[
  quayCover,quayCover,quayCover,quayCover,quayCover,
  [],[],[],[],[],
  [[1,4],[6,3],[3,3]],
  [[2,2],[4,1],[4,5],[5,4],[1,4]],
  [[1,2],[1,3],[2,5],[5,1],[6,4],[6,5]],
  [[2,5],[5,2]],
  [[1,3],[2,3],[3,1],[4,6],[5,4],[6,4],[2,6]],
  [[2,2],[5,5],[1,4],[6,3]],
  [[1,2],[1,3],[2,5],[4,2],[5,5],[6,5]],
  [[3,2],[2,5],[4,5],[6,3],[6,2]],
  [[1,2],[2,2],[2,4],[4,1],[4,6],[5,6],[6,3]],
  [[2,3],[5,5]]
];
const coverPairs={"2":[[6,1],[1,6]],"3":[[6,1],[1,6]],"4":[[6,1],[1,6]],"5":[[2,3],[5,4]],"6":[[5,1],[2,6]],"7":[[2,1],[5,6]],"8":[[6,1],[1,6]],"9":[[1,1],[6,6]],"10":[[5,1],[2,6]],"11":[[6,1],[1,6]],"16":[[6,2],[1,5]],"20":[[6,1],[1,6]]};
function seasonMap(n,training=false){
  if(training&&n===1)return {boardSize:10,mines:[[3,3],[7,2],[2,7]],obstacles:[[1,3],[6,4]]};
  // The second mine is always west, the third east. Alternate NW–SE
  // and SW–NE across stages, keeping the two flanks a half-turn apart.
  const plans=[
    [44,32,73, [14,35]], [54,23,62,[41,15,36]], [45,32,73,[42,14,51]],
    [45,22,63,[14,24,52]], [55,23,72,[41,15,36,24]],
    [54,22,72,[15]], [55,32,73,[41,14]], [45,23,62,[14,52]],
    [44,22,63,[14,35]], [54,23,72,[14,24,52]],
    [45,22,72,[15,33,52]], [44,23,62,[41,15,36]],
    [44,32,73,[15,42,36,24]], [54,22,63,[14,52,24]],
    [55,23,72,[41,15,52,35]],
    [45,22,72,[15,33,52,24]], [45,23,62,[14,24,52,33]],
    [54,32,73,[41,15,36,24]], [55,22,63,[42,14,35,24]],
    [45,23,72,[14,24,52,33,41]]
  ];
  const [rich,nw,ne,cover]=plans[n-1];
  const flank=n%2?nw:99-ne;
  const cell=k=>[Math.floor(k/10),k%10];
  return {boardSize:10,mines:[rich,flank,99-flank].map(cell),
    obstacles:cover.flatMap(k=>[cell(k),cell(99-k)])};
}
function lessonLayout(n){
  const mines=stageMines[n-1];
  return {mines:mines.map(p=>p.slice()),obstacles:[...stageObstacles[n-1],...(coverPairs[n]||[])].map(p=>p.slice())};
}
function campaignFaction(stage){return seasonOpponent(prefFaction,stage)}
function defaultTrooperEconomy() {
  return {
    ...(typeof SeasonActives!=='undefined'?{skills:SeasonActives.defaults()}:{}),
    recruitCost:50,carrierHP:800,environment:JSON.parse(JSON.stringify(regionRules)),
    mineCrowdingPercent:10,
    deliveryHealPercent:30,
    trooperCombat:{hpPerLevel:3,contactDamage:16,eliteDamageTakenPercent:100,attackPercent:60},
    rolePassives:{sacrifice:1,splash:.25,suppression:1,aid:.03},
    tactics:{hit:1,predicted:2,graze:.5,intercept:.3,evade:0,guardRange:1,guardUses:1},
    capacity:Array.from({length:10},(_,level)=>3+2*level),
    expansionCost:Array.from({length:9},(_,level)=>Math.round(150*1.35**level/10)*10)
  };
}

;
// Match-owned terrain, deterministic on both seats and in the headless runner.
function coastCover(){
  const n=state.stageId,env=state.environment;
  if(!env||!(n>=1&&n<=5)||state.matchMode==='tutorial')return;
  const start=seasonMap(n).obstacles;
  const laid=([x,y])=>start.some(([a,b])=>a===x&&b===y);
  const tiles=state.obstacles.filter(laid);
  const rocks=env.rocks.filter(r=>r.at==null&&r.hp>0&&tiles.some(([x,y])=>r.x===x&&r.y===y));
  const kept=tiles.filter(([x,y])=>rocks.some(r=>r.x===x&&r.y===y));
  // A resumed board can carry a stale regional cue from a previous map.
  env.cues=env.cues.filter(e=>e.type!=='fall');
  env.kind='none';
  if(kept.length===state.obstacles.length&&rocks.length===env.rocks.length)return;
  state.obstacles=kept;env.rocks=rocks;env.revision++;
  orePaths.delete(state);
}
const RegionEnvironment=(()=>{
  function create(stage,seed,economy,obstacles=[]){
    const kind=sectorFor(stage).mechanic,rules={...regionRules[kind],...economy.environment?.[kind]};
    const durability=1;
    if(kind==='rockfall')rules.hits=durability;
    const rocks=obstacles.map(([x,y])=>({x,y,hp:durability,maxHP:durability}));
    return {kind,rules,seed:seed>>>0,roundSeen:0,resolved:0,rocks,durability,order:Array.from({length:state?.mines?.length||3},(_,i)=>i),
      current:null,next:null,warning:null,revision:0,cues:[]};
  }
  function pick(env,length){
    env.seed=(Math.imul(env.seed,1664525)+1013904223)>>>0;
    return Math.floor(env.seed/4294967296*length);
  }
  function cue(env,type,position){
    env.cues=env.cues.filter(c=>state.elapsed-c.at<1.2);
    env.cues.push({type,at:state.elapsed,...position});
    const sound={fall:'rockfall',break:'rockBreak',bloom:'vein',pulse:'corePulse'}[type];
    if(sound)audio(sound,position);
  }
  function connected(mines,obstacles,n=fieldSize()){
    const blocked=new Set([...mines,...obstacles].map(([x,y])=>y*n+x));
    let first=0;while(first<n*n&&blocked.has(first))first++;
    if(first===n*n)return false;
    const open=[first],seen=new Set(open);
    for(let i=0;i<open.length;i++){
      for(const {x,y} of neighbors(open[i]%n,Math.floor(open[i]/n))){
        const key=y*n+x;
        if(x<0||x>=n||y<0||y>=n||blocked.has(key)||seen.has(key))continue;
        open.push(key);seen.add(key);
      }
    }
    return seen.size===n*n-blocked.size&&mines.every(([a,b])=>neighbors(a,b).some(({x,y})=>x>=0&&x<n&&y>=0&&y<n&&seen.has(y*n+x)));
  }
  function drop(env){
    if(!(state.stageId>=6&&state.stageId<=10)||env.kind!=='rockfall')return false;
    if(env.rocks.filter(r=>r.at!=null).length>=env.rules.max)return false;
    const reserved=new Set([0,1,2,3].flatMap(border).map(cellKey));
    for(const cells of state.mineFaces||[])for(const p of cells)reserved.add(cellKey(p));
    for(const u of [...state.troops,...state.captains])if(targetAlive(u))reserved.add(cellKey(u));
    for(const k of state.wallCells)reserved.add(k);
    const n=fieldSize(),walls=Array.from(state.wallCells,k=>[k%n,Math.floor(k/n)]);
    const choices=[];
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      if(valid(x,y)&&!reserved.has(y*n+x))choices.push([x,y]);
    }
    while(choices.length){
      const [tile]=choices.splice(pick(env,choices.length),1);
      if(!connected(state.mines,[...state.obstacles,...walls,tile]))continue;
      const [x,y]=tile;
      env.rocks.push({x,y,hp:env.durability,maxHP:env.durability,at:state.elapsed});
      state.obstacles.push(tile);env.revision++;orePaths.delete(state);cue(env,'fall',{x,y});return true;
    }
    return false;
  }
  function begin(){
    coastCover();
    const env=state.environment,r=state.round;
    if(env.roundSeen===r)return;
    env.roundSeen=r;
    const rule=env.rules;
    if(env.kind==='rockfall'&&r%rule.period===0){
      for(let i=0;i<rule.count;i++)if(!drop(env))break;
    }else if(env.kind==='vein'){
      if(r===1)for(let i=env.order.length-1;i>0;i--){const j=pick(env,i+1);[env.order[i],env.order[j]]=[env.order[j],env.order[i]]}
      const i=Math.floor((r-1)/rule.period)%env.order.length;
      if(env.current!==env.order[i]){
        if(env.current!=null){const [x,y]=state.mines[env.current];cue(env,'ebb',{x,y})}
        env.current=env.order[i];env.next=env.order[(i+1)%env.order.length];
        const [x,y]=state.mines[env.current];cue(env,'bloom',{x,y});
      }
    }else if(env.kind==='pulse'&&r%rule.period===0){
      const size=rule.size;
      env.warning={x:pick(env,fieldSize()+1-size),y:pick(env,fieldSize()+1-size),size};
    }
  }
  function inside(p,area=state.environment.warning){
    return area&&p.x>=area.x&&p.y>=area.y&&p.x<area.x+area.size&&p.y<area.y+area.size;
  }
  function finish(){
    const env=state.environment,area=env.warning;
    if(!area||env.resolved===state.round)return;
    env.resolved=state.round;env.warning=null;cue(env,'pulse',area);
    const center={x:area.x+(area.size-1)/2,y:area.y+(area.size-1)/2},lost=new Set();
    for(const u of [...state.captains,...state.troops]){
      if(!targetAlive(u)||!inside(u,area))continue;
      const key=u.id?'curhp':'hp',before=u[key];
      if(u.members)TrooperCorps.hurt(u,env.rules.damage,center);else u[key]=Math.max(0,before-env.rules.damage);
      if(before===u[key])continue;
      u.impact={at:state.elapsed,sx:center.x,sy:center.y};
      damageReceipt(u).amount+=before-u[key];
      if(u.id)u.damageTaken=(u.damageTaken||0)+before-u[key];
      if(u[key]>0)continue;
      if(u.id){u.live=false;state.formationDirty=true}else{state.lostCargo+=u.carry;u.carry=0;lost.add(u.side)}
      u.removedAt=state.elapsed;leaveBody(u,center);
      if(state.report)state.report[u.side?'kills':'losses']++;
    }
    replenishCrew(lost);
    state.troops=state.troops.filter(u=>u.hp>0);
  }
  const rockAt=p=>state.environment?.rocks.find(r=>r.x===p.x&&r.y===p.y);
  function hitRock(rock){
    if(rock.hp<=0)return;
    rock.hp--;rock.hitAt=state.elapsed;
    if(rock.hp>0)return;
    const env=state.environment;
    env.rocks=env.rocks.filter(r=>r!==rock);
    state.obstacles=state.obstacles.filter(([x,y])=>x!==rock.x||y!==rock.y);
    env.revision++;orePaths.delete(state);cue(env,'break',tilePosition(rock));
  }
  function status(env,round){
    const period=env.rules.period,until=period-round%period;
    if(env.kind==='rockfall')return '낙석 · '+until+'라운드 후';
    if(env.kind==='vein')return '공명 '+(env.current+1)+' · 다음 '+(env.next+1)+' / '+(period-(round-1)%period)+'라운드 후';
    if(env.kind==='pulse')return env.warning?'맥동 경보 · 액션 종료 시':'맥동 · '+until+'라운드 후';
    return '';
  }
  return {create,begin,finish,inside,connected,rockAt,hitRock,status};
})();

;
// Profiles describe the equipment in each portrait. Timing comes from the resolved strike.
const EliteWeapons=(()=>{
  // Pelvis, shoulder, wrist, off hand, knee, muzzle height, hand reach; art pixels are at battlefield scale 1.
  const types={
    shield:[.30,-.38,.19,-.91,.78,20,10],field:[-.19,-.44,.35,.62,.30,22,12],
    baton:[.30,-1.02,.80,.32,.48,20,12],optic:[-.26,-.44,.40,.30,.33,26,17],
    fist:[.48,-.84,-.34,-.59,.72,21,11],twin:[.22,-1.04,.90,.86,.47,23,12],
    hammer:[.53,-1.18,.71,-.64,.88,24,13],spear:[.39,-.72,-.54,.55,.61,22,21],
    scope:[-.30,-.28,.18,.38,.56,29,23],auto:[-.21,-.40,.27,.51,.73,24,19],
    cannon:[-.44,-.31,.28,.71,.86,33,12],aim:[-.12,-.42,.25,.24,.24,27,14],
    coil:[-.25,-.68,.53,.47,.45,24,13],rifle:[-.16,-.32,.26,.38,.50,24,17],
    tool:[.16,-.45,.41,.27,.43,20,11],pistol:[-.14,-.57,.39,.11,.31,22,12],
    hook:[.39,-.89,.74,-.53,.64,22,15],dart:[-.13,-.50,.30,.18,.31,21,12],
    living:[.29,-.51,.46,-.49,.48,25,14],blade:[.36,-.93,.76,.27,.57,23,16],
    bow:[-.29,-.61,-.24,.83,.49,28,16],disc:[.28,-.91,.69,.37,.47,23,15],
    vine:[.34,-.73,.82,-.55,.55,23,17]
  };
  const names=new Map([["U01","shield"],["U02","shield"],["U03","fist"],["U04","optic"],["U05","fist"],["U06","blade"],["U07","hammer"],["U08","spear"],["U09","scope"],["U10","auto"],["U11","cannon"],["U12","scope"],["U13","optic"],["U14","auto"],["U15","field"],["U16","hammer"],["U17","pistol"],["U18","fist"],["U19","hammer"],["U20","fist"],["B01","shield"],["B02","spear"],["B03","spear"],["B04","fist"],["B05","fist"],["B06","hook"],["B07","spear"],["B08","fist"],["B09","scope"],["B10","pistol"],["B11","cannon"],["B12","fist"],["B13","hook"],["B14","fist"],["B15","baton"],["B16","baton"],["B17","fist"],["B18","field"],["B19","optic"],["B20","hook"],["A01","shield"],["A02","fist"],["A03","vine"],["A04","hammer"],["A05","twin"],["A06","spear"],["A07","fist"],["A08","spear"],["A09","bow"],["A10","cannon"],["A11","twin"],["A12","scope"],["A13","vine"],["A14","vine"],["A15","vine"],["A16","spear"],["A17","vine"],["A18","fist"],["A19","vine"],["A20","vine"],["M01","shield"],["M02","shield"],["M03","shield"],["M04","fist"],["M05","spear"],["M06","blade"],["M07","blade"],["M08","blade"],["M09","hammer"],["M10","fist"],["M11","blade"],["M12","scope"],["M13","pistol"],["M14","hammer"],["M15","shield"],["M16","shield"],["M17","fist"],["M18","fist"],["M19","spear"],["M20","fist"]]);
  function trace(g,type,s,t,weight,color,edge){
    g.strokeStyle=color;g.fillStyle=edge;g.lineWidth=s*weight*(1-t)+s*.7;
    const r=s*(6+11*t),a=1-t;
    if(type==='shield'||type==='fist'||type==='hammer'||type==='baton'){
      g.beginPath();g.ellipse(0,0,r*.65,r*(type==='hammer'?1.24:.83),0,-1.35,1.35);g.stroke();
      if(type==='hammer'||type==='fist')for(let i=-1;i<2;i++)g.fillRect(r*(.7-Math.abs(i)*.23),i*r*.77,3*s*a,2*s);
    }else if(type==='spear'||type==='dart'||type==='bow'){
      g.beginPath();g.moveTo(-r*1.9,-s*2);g.lineTo(r*.48,0);g.lineTo(-r*1.9,s*2);g.fill();
    }else if(['twin','blade','hook','disc'].includes(type)){
      g.beginPath();g.arc(-2*s,0,r,-1.32,.85);g.stroke();
      if(type==='twin'){g.beginPath();g.arc(-6*s,4*s,r*.78,-1.10,.76);g.stroke()}
    }else if(['field','optic','coil','living','tool','vine'].includes(type)){
      g.beginPath();g.moveTo(-r,0);g.bezierCurveTo(-r*.3,-r*.8,r*.2,r*.7,r*.62,0);g.stroke();
    }else{
      g.beginPath();g.moveTo(-r,0);g.lineTo(r*(type==='scope'?1.5:.6),0);g.stroke();
      if(type==='cannon'){g.beginPath();g.ellipse(0,0,r*.5,r,0,0,2*Math.PI);g.stroke()}
    }
  }
  return {type:id=>names.get(id),types,trace};
})();
// Combat effects use the match clock and world coordinates, including when the camera turns.
const CombatArt = (() => {
  const colors = {
    union:['#77dafb','#e4f8ff'], black_comet:['#ff9455','#fff0a5'], astra:['#7ee4b5','#f3ffd0']
  };
  const troopSize=.7;
  // A stable berth inside the tile follows each miner through movement, impacts and death.
  const lanes=Array.from({length:64},(_,i)=>{
    const angle=i*2.39996323,r=Math.sqrt(((i*23+9)%64+.5)/64);
    return [Math.cos(angle)*22*r,Math.sin(angle)*10*r];
  });
  const clamp = t => Math.max(0,Math.min(1,t));
  const smooth = t => {t=clamp(t);return t*t*(3-2*t)};
  // Every unit uses the same contact pose as its audio cue; offsets stagger a working crew.
  const miningContactPhase=.64;
  const miningCycles=(progress,variant)=>progress+((variant||0)%3)*.12;
  function position(unit, now) {
    const troop = !unit.id;
    if(unit.stepAt==null)return {x:unit.x,y:unit.y,moving:false};
    const t = clamp((now-unit.stepAt)/(unit.stepDuration || (troop ? .47 : .48)));
    const chain=!troop&&unit.locomotion?.at===unit.stepAt?unit.locomotion:null;
    if(!Number.isFinite(t))return {x:unit.x,y:unit.y,moving:false};
    if(t>=1){
      // A sub-tick handoff keeps the gait alive, without changing tile occupancy.
      const continuing=chain?.exit&&unit.motion?.status==='moving'&&now<unit.stepAt+unit.stepDuration+.051;
      return {x:unit.x,y:unit.y,moving:!!continuing,progress:1,travel:1};
    }
    const x = troop ? unit.ix : unit.sx, y = troop ? unit.iy : unit.sy;
    // Brake only at a real stop, not at every intervening tile center.
    const rampIn=chain?.entry?0:.09,rampOut=chain?.exit?0:.09;
    const length=1-(rampIn+rampOut)/2;
    const f=t<rampIn?t*t/(2*rampIn*length):t>1-rampOut?1-(1-t)**2/(2*rampOut*length):(t-rampIn/2)/length;
    const dx=unit.x-x,dy=unit.y-y;
    const lane=!troop&&unit.passing ? .22*Math.sin(Math.PI*f):0;
    return {x:x+dx*f-dy*lane,y:y+dy*f+dx*lane,moving:true,progress:t,travel:f};
  }
  function foot(e, x, y, lane) {
    if(lane!=null&&e.surface){
      // Lane offsets are projected from their real world positions, so a
      // trooper at either edge of a slope still stands on the surface.
      const [a,b]=lanes[lane%lanes.length];
      return e.point(x+a/84+b/46,y-a/84+b/46);
    }
    const p=e.point(x,y);
    if(lane!=null){const offset=lanes[lane%lanes.length],a=(e.rotation||0)*Math.PI/2,c=Math.cos(a),s=Math.sin(a);p.x+=(c*offset[0]+s*offset[1]*42/23)*e.scale;p.y+=(c*offset[1]-s*offset[0]*23/42)*e.scale}
    return p;
  }
  function motion(unit,e,now) {
    const beat=unit.strike,travel=position(unit,now);
    let dx=0,dy=0,tilt=0,facing=0;
    if(unit.windup){
      const aim=unit.windup,a=e.point(unit.x,unit.y),b=e.point(aim.tx,aim.ty);
      const vx=b.x-a.x,vy=b.y-a.y,len=Math.hypot(vx,vy)||1;
      const pull=smooth(clamp((now-aim.at)/aim.duration))*(unit.attack_type==='근접'?4:2);
      facing=Math.sign(vx)||1;dx-=vx/len*pull;dy-=vy/len*pull;tilt-=facing*pull*.018;
    }
    if(beat){
      const t=clamp((now-beat.at)/beat.duration);
      if(t<1){
        // Keep recoil in the original shot direction even if the next command
        // already moved the logical actor to another tile.
        const a=e.point(beat.sx??unit.x,beat.sy??unit.y),b=e.point(beat.tx,beat.ty);
        const vx=b.x-a.x,vy=b.y-a.y,len=Math.hypot(vx,vy)||1;
        const dir=Math.sign(vx)||1;
        const followingMove=unit.stepAt!=null&&unit.stepAt+1e-8>=beat.at;
        const weight=followingMove?(travel.moving?1-smooth(travel.progress/.62):0):1;
        if(!followingMove)facing=dir;
        const drive=(beat.melee ? Math.sin(t*Math.PI*1.3)*(1-t)*11 : -Math.sin(Math.min(1,t*2.4)*Math.PI)*(1-t)*4)*weight;
        dx+=vx/len*drive;dy+=vy/len*drive;tilt+=dir*(beat.melee?.15:-.09)*Math.sin(t*Math.PI*2)*(1-t)*weight;
      }
    }
    if(unit.impact){
      const t=clamp((now-unit.impact.at)/.22);
      if(t<1){
        const a=e.point(unit.impact.sx,unit.impact.sy),b=e.point(unit.x,unit.y);
        const vx=b.x-a.x,vy=b.y-a.y,len=Math.hypot(vx,vy)||1;
        const kick=Math.sin(t*Math.PI)*(1-t)*5;
        dx+=vx/len*kick;dy+=vy/len*kick;tilt+=Math.sign(vx)*kick*.024;
      }
    }
    return {dx:dx*e.scale,dy:dy*e.scale,tilt,facing};
  }
  // Screen-space heading contract for future directional rigs. 0=S (towards
  // camera), 4=E, 8=N, 12=W. Existing mirrored art remains unchanged.
  function heading16(dx,dy,fallback=0){
    const safe=Number.isFinite(fallback)?((Math.round(fallback)%16)+16)%16:0;
    if(!Number.isFinite(dx)||!Number.isFinite(dy)||Math.hypot(dx,dy)<1e-6)return safe;
    return (Math.round(Math.atan2(dx,dy)*8/Math.PI)+16)%16;
  }
  const directionMemory=new WeakMap();
  function visualHeading(unit,e,{moving=false,target=null,defaultFacing=1,showcase=false}={}){
    let vector=directionMemory.get(unit);
    const choose=(x,y,fromX=unit.x,fromY=unit.y)=>{
      if(![x,y,fromX,fromY].every(Number.isFinite))return false;
      const dx=x-fromX,dy=y-fromY;
      if(Math.hypot(dx,dy)<1e-6)return false;
      vector={dx,dy};return true;
    };
    const startX=unit.id?unit.sx:unit.ix,startY=unit.id?unit.sy:unit.iy;
    if(!showcase){
      if(moving)choose(unit.x,unit.y,startX,startY);
      else if(unit.windup&&choose(unit.windup.tx,unit.windup.ty)){}
      else if(target&&choose(target.x,target.y)){}
      else if(unit.strike&&unit.strike.at>=(unit.stepAt??-Infinity))choose(unit.strike.tx,unit.strike.ty);
      else if(unit.stepAt!=null)choose(unit.x,unit.y,startX,startY);
    }
    if(!vector)return defaultFacing<0?12:4;
    directionMemory.set(unit,vector);
    const project=e.plane||e.point,a=project(unit.x,unit.y),b=project(unit.x+vector.dx,unit.y+vector.dy);
    return heading16(b.x-a.x,b.y-a.y,defaultFacing<0?12:4);
  }
  const facingMemory=new WeakMap();
  function bodyPose(unit,now,moving,progress,settle,facing,travel=progress){
    let heading=facingMemory.get(unit);
    if(!heading){heading={from:facing,to:facing,at:-Infinity};facingMemory.set(unit,heading)}
    const shown=now-heading.at<.08?heading.from:heading.to;
    if(heading.to!==facing){heading.from=shown;heading.to=facing;heading.at=shown===facing?-Infinity:now}
    const turnTime=clamp((now-heading.at)/.16);
    const hitAge=now-unit.impact?.at,attackAge=now-unit.strike?.at;
    const recoil=clamp(attackAge/(unit.strike?.duration||.25));
    const chain=unit.id&&unit.locomotion?.at===unit.stepAt?unit.locomotion:null;
    const walk=moving?Math.min(1,chain?.entry?1:.12+progress*10,chain?.exit?1:.12+(1-progress)*10):0;
    if(chain){
      // Smoothly plant the last foot across the endpoint instead of starting a
      // separate, abrupt idle/landing pose after the movement has finished.
      const age=now-unit.stepAt-unit.stepDuration;
      settle=chain.exit?0:.38*(age<0?smooth((age+.10)/.10):1-smooth(age/.15));
    }
    const phase=unit.id?travel:1.5*travel+.5*((unit.ix+unit.iy)&1);
    const next=unit.commands?.[(unit.actionIndex||0)+1];
    const prep=moving&&chain&&!chain.exit&&unit.motion?.arrived&&next==='attack'?.30*smooth((progress-.70)/.30):0;
    const followMove=moving&&unit.stepAt!=null&&unit.strike&&unit.stepAt+1e-8>=unit.strike.at?1-smooth(progress/.72):1;
    return {phase,walk,facing:turnTime<.5?heading.from:heading.to,turn:turnTime<1?Math.sin(Math.PI*turnTime):0,settle,
      wind:Math.max(prep,unit.windup?smooth((now-unit.windup.at)/unit.windup.duration):0),
      strike:attackAge>=0&&recoil<1?(1-recoil)**2*Math.cos(3.7*recoil)*followMove:0,
      hit:hitAge>=0&&hitAge<.23?(1-hitAge/.23)**2:0,
      knee:settle*.25+(moving?Math.max(0,1-progress*8)*.24:0),
      attackAge,hitAge,deposit:(now-unit.unloadedAt)/.40};
  }
  function fallen(g,e,body,now) {
    const age=now-body.at,fall=clamp(age/.54);
    const p=foot(e,body.x,body.y,body.lane),source=e.point(body.sx,body.sy);
    const direction=Math.sign(p.x-source.x)|| (body.side?-1:1),s=e.scale*(body.id?1:troopSize);
    return {depth:p.y-.1*s,draw(){
      const alpha=1-smooth(clamp((age-body.hold)/(body.duration-body.hold)));
      if(alpha<=0)return;
      const ease=1-(1-fall)**2, bounce=fall<1?Math.sin(fall*Math.PI):0;
      g.save();g.globalAlpha=alpha;
      g.translate(p.x+direction*ease*4*s,p.y+ease*2*s);
      g.fillStyle='#0b1c236e';g.beginPath();g.ellipse(direction*ease*6*s,1.3*s,(body.id?12:7)*s,(body.id?3:2)*s,0,0,Math.PI*2);g.fill();
      if(age<1.12&&!e.reduced&&globalThis.CORIUM_VIEW?.particles!==false){
        const t=clamp(age/1.12),fleet=body.faction;
        g.save();g.scale(s,s);g.globalAlpha*=1-t;
        const count=body.id?8:3;
        if(!globalThis.CoriumPixi?.drawLocalVfx(g,'death-fragments',{t,faction:fleet,elite:!!body.id,direction,reduced:e.reduced,seed:body.at*1000},now))for(let i=0;i<count;i++){
          const a=i*2.4,dx=Math.cos(a)*(4+t*(body.id?21:9)),dy=Math.sin(a)*t*9;
          const rise=Math.sin(t*Math.PI)*(6+(i%4)*6),x=dx+direction*t*6,y=dy-rise;
          g.fillStyle=(colors[fleet]||colors.union)[i%2];
          if(fleet==='astra'){g.beginPath();g.moveTo(x-3,y);g.quadraticCurveTo(x,y-6,x+4,y-3);g.quadraticCurveTo(x+2,y,x-3,y);g.fill()}
          else if(fleet==='black_comet'){stroke(g,x,y,x-4*Math.cos(a),y-3*Math.sin(a),'#ffb168',1.8);g.fillRect(x,y,2.5,2)}
          else{g.save();g.translate(x,y);g.rotate(a*t);g.fillRect(-2,-1,4,2);g.restore()}
        }g.restore();
      }
      g.translate(0,-bounce*2*s);g.scale(1,1-.32*ease);
      g.rotate(direction*(.76*ease+.035*Math.sin(fall*Math.PI*2)));
      FigureArt.draw(g,{x:0,y:0,scale:s,unit:body.id?body:null,faction:body.faction,trooper:!body.id,
        variant:body.variant,side:body.side,facing:-direction,time:body.at,pose:{fall:ease,hit:(1-fall)*.8,knee:Math.sin(fall*Math.PI)},groundShadow:false});
      g.restore();
    }};
  }
  function stroke(g,x,y,tx,ty,color,width) {
    g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.moveTo(x,y);g.lineTo(tx,ty);g.stroke();
  }
  function drawStrike(g,e,sh,subtick=0) {
    const s=e.scale, t=clamp(1-(sh.life-subtick)/sh.duration), melee=sh.kind==='근접';
    const [color,light]=sh.result==='predicted'?['#ffbf5c','#fff5c6']:(colors[sh.faction]||colors.union);
    const type=EliteWeapons.type(sh.eliteId),weapon=EliteWeapons.types[type];
    const a=foot(e,sh.x,sh.y,sh.lane),b=foot(e,sh.tx,sh.ty,sh.targetLane);
    if(weapon)a.x+=Math.sign(b.x-a.x)*weapon[6]*s;
    a.y-=(weapon?weapon[5]:sh.lane==null?26:17*troopSize)*s;b.y-=(sh.targetLane==null?25:16*troopSize)*s;
    const vx=b.x-a.x,vy=b.y-a.y,distance=Math.max(s,Math.hypot(vx,vy));
    const nx=vx/distance,ny=vy/distance, weight=(sh.lane==null?1:.56)*(sh.result==='intercept'?.66:sh.result==='graze'?.55:1);
    const instant=!melee&&sh.lane==null;
    g.save();g.lineCap='round';
    if(weapon){
      const contact=melee?b:a;
      g.save();g.translate(contact.x,contact.y);g.rotate(Math.atan2(vy,vx));
      g.globalAlpha*=1-t;EliteWeapons.trace(g,type,s,t,weight,color,light);g.restore();
    }
    if(melee&&(!weapon||['twin','blade','baton','hook'].includes(type))){
      // A tapered blade ribbon sweeps across the space between the attacker and target.
      const reach=Math.min(distance*.55,22*s),cx=b.x-nx*reach*.55,cy=b.y-ny*reach*.55;
      const angle=Math.atan2(vy,vx),sweep=-1.22+2.35*t;
      g.translate(cx,cy);g.rotate(angle);g.scale(1,.77);
      g.globalAlpha=Math.min(1,(1-t)*2.2);g.fillStyle=color;
      g.beginPath();g.arc(0,0,reach+4*s*weight,-1.5,sweep);g.arc(0,0,Math.max(0,reach-s),sweep,-1.5,true);g.closePath();g.fill();
      g.strokeStyle=light;g.lineWidth=2.2*s;g.beginPath();g.arc(0,0,reach+4*s*weight,Math.max(-1.5,sweep-.78),sweep);g.stroke();
    }else if(!melee){
      const travel=instant?1:clamp(t/.63),tail=instant?clamp(t*2):Math.max(0,travel-.33);
      const sx=a.x+vx*tail,sy=a.y+vy*tail;
      const tx=a.x+vx*travel,ty=a.y+vy*travel;
      g.globalAlpha=clamp((1-t)*2.7);
      stroke(g,sx,sy,tx,ty,color,4.2*s*weight);stroke(g,sx,sy,tx,ty,light,1.5*s*weight);
      if(t<.40){
        const flash=(1-t/.40)*8*s*weight,ox=a.x+nx*4*s,oy=a.y+ny*4*s;
        g.fillStyle=light;g.beginPath();g.moveTo(ox+nx*flash*2,oy+ny*flash*2);
        g.lineTo(ox-ny*flash*.49,oy+nx*flash*.49);g.lineTo(ox-nx*flash*.4,oy-ny*flash*.4);
        g.lineTo(ox+ny*flash*.49,oy-nx*flash*.49);g.closePath();g.fill();
      }
    }
    g.restore();
    if(instant||t>.40){
      const f=instant?t:(t-.40)/.60,r=(2+f*10)*s*weight;
      g.save();g.globalAlpha=(1-f)*.9;g.strokeStyle=light;g.lineWidth=(2-f)*s;
      g.beginPath();g.arc(b.x,b.y,r,0,Math.PI*2);g.stroke();
      for(let i=0;i<4;i++){
        const angle=i*1.571+.55;stroke(g,b.x+Math.cos(angle)*r,b.y+Math.sin(angle)*r,b.x+Math.cos(angle)*r*1.55,b.y+Math.sin(angle)*r*1.55,color,1.5*s);
      }g.restore();
    }
  }
  // Glyphs use native art pixels at the target's reprojected world contact.
  function drawSkill(g,e,cue,time){
    const age=time-cue.at;
    if(age<0||age>=.74||cue.effect==='trap'&&cue.side&&cue.phase!=='impact')return;
    const t=clamp(age/.74),cast=cue.phase==='cast',s=e.scale;
    const moving=['dash','push','evac','swap','pull'].includes(cue.effect);
    const a=e.point(cue.src.x,cue.src.y),b=e.point(cue.x,cue.y);
    const target=cue.arrival?e.point(cue.arrival.x,cue.arrival.y):b;
    const at=cast?a:b,ink=cue.side?'#ffc2a0':'#b9eaff';
    g.save();g.translate(at.x,at.y);g.scale(s,s);g.globalAlpha=(1-t)*.95;
    g.lineWidth=1.7;g.strokeStyle=ink;g.fillStyle=ink;
    const line=(x,y,dx,dy)=>{g.beginPath();g.moveTo(x,y);g.lineTo(dx,dy);g.stroke()};
    const oval=(x,y,rx,ry)=>{g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.stroke()};
    const r=6+(e.reduced?3:11*t);
    if(cast){
      for(const sign of [-1,1]){
        const x=sign*(13-6*t);line(x,-15,x,-10);line(x,-10,x-sign*4,-10);
      }
    }else if(moving){
      const start=cue.effect==='dash'||cue.effect==='swap'?a:b;
      const x=(start.x-at.x)/s,y=(start.y-at.y)/s,dx=(target.x-start.x)/s,dy=(target.y-start.y)/s;
      const f=e.reduced?1:Math.min(1,t*3);
      if(cue.effect==='pull'){g.setLineDash([3,2]);line((a.x-at.x)/s,(a.y-at.y)/s-12,dx*f,-12+dy*f);g.setLineDash([])}
      for(const k of [-3,2])line(x+dx*Math.max(0,f-.4),y-9+k+dy*Math.max(0,f-.4),x+dx*f,y-9+k+dy*f);
      oval(x+dx,y+dy,r,4);
      if(cue.effect==='swap'||cue.effect==='evac')oval(x,y,r,4);
    }else if(['heal','grove','drain'].includes(cue.effect)){
      g.strokeStyle=cue.effect==='drain'?'#d7a5f3':'#a1efb8';
      if(cue.effect==='drain'){
        const dx=(a.x-b.x)/s,dy=(a.y-b.y)/s;
        for(let i=0;i<3;i++){const f=(t*1.7+i/3)%1;oval(dx*f,dy*f-17-4*Math.sin(Math.PI*f),2,2)}
      }else if(cue.effect==='heal'){
        line(-5,-16-t*6,5,-16-t*6);line(0,-21-t*6,0,-11-t*6);
      }else for(const sign of [-1,1]){line(0,0,sign*r,-r);line(sign*r,-r,sign*(r-4),-r)}
    }else if(['shield','cover','bind','wall'].includes(cue.effect)){
      if(cue.effect==='shield'){
        g.strokeStyle='#a3edf5';g.beginPath();g.moveTo(-9,-23);g.lineTo(9,-23);g.lineTo(7,-12);g.lineTo(0,-7);g.lineTo(-7,-12);g.closePath();g.stroke();
      }else if(cue.effect==='cover'){for(const x of [-14,0,14]){line(x-4,-4,x,-12);line(x,-12,x+4,-4)}}
      else if(cue.effect==='bind'){for(const y of [-7,-13,-19])oval(0,y,8,3)}
      else for(const x of [-9,0,9]){line(x,0,x+3,-r);line(x+3,-r,x,-r-5)}
    }else if(['boost','overdrive','mark'].includes(cue.effect)){
      if(cue.effect==='mark'){
        for(const k of [-1,1]){line(k*r,-23,k*(r-4),-23);line(k*r,-23,k*r,-18);line(k*r,-8,k*(r-4),-8)}
      }else for(const x of [-6,0,6]){
        const y=-9-r+(cue.effect==='overdrive'?Math.abs(x):0);
        line(x, y+8,x,y);line(x,y,x-2,y+3);
      }
    }else if(['bomb','orbital','trap'].includes(cue.effect)&&cue.phase!=='impact'){
      if(cue.effect==='bomb'){
        const f=Math.min(1,t*2.6);
        g.fillRect((a.x-b.x)/s*(1-f)-2,(a.y-b.y)/s*(1-f)-19*Math.sin(f*Math.PI)-3,5,4);
      }else if(cue.effect==='orbital'){oval(0,0,10,5);line(-13,0,-7,0);line(13,0,7,0)}
      else g.fillRect(-4,-3,8,3);
    }else if(cue.effect==='damage'){
      line(-11+t*8,-28,5+t*5,-9);line(-8,-25,8,-9);
    }else{
      if(cue.effect==='orbital'){line(7,-65,0,-2);line(11,-56,2,-3)}
      oval(0,0,4+23*t,3+10*t);
      for(let i=0;i<6;i++){
        const theta=i*Math.PI/3,reach=r*(cue.effect==='burst'?1.5:1);
        const x=Math.cos(theta)*reach,y=Math.sin(theta)*reach*.5;
        line(x,y,x*1.4,y*1.4-(cue.effect==='burst'?0:4));
      }
    }
    g.restore();
  }
  function drawParticles(g,e,list,subtick=0){
    const s=e.scale;
    g.save();
    const angle=(e.rotation||0)*Math.PI/2,cs=Math.cos(angle),sn=Math.sin(angle);
    for(const v of list){
      const t=clamp(1-(v.life-subtick)/v.max), p=foot(e,v.x,v.y,v.lane),z=v.lift*t-20*t*t;
      const vx=v.vx*cs+v.vy*sn*42/23,vy=v.vy*cs-v.vx*sn*23/42;
      const x=p.x+vx*t*s, y=p.y+(vy*t-z-v.height)*s;
      g.globalAlpha=Math.min(1,(1-t)*2);
      if(v.type==='deploy'&&v.ring){
        g.strokeStyle=v.color;g.lineWidth=(2-t)*s;g.beginPath();g.ellipse(p.x,p.y,(5+28*t)*s,(3+12*t)*s,0,0,Math.PI*2);g.stroke();
      }else if(v.type==='hit'){
        stroke(g,x,y,x-vx*.09*s,y-(vy-v.lift+40*t)*.09*s,v.color,Math.max(1,v.size*s));
      }else{
        g.fillStyle=v.color;g.fillRect(x,y,v.size*s,v.size*s);
      }
    }
    g.restore();
  }
  return {troopSize,bodyPose,position,foot,motion,heading16,visualHeading,fallen,drawStrike,drawSkill,drawParticles,miningCycles,miningContactPhase};
})();

;
function roundEliteCost(amount){
  return amount>0?Math.max(5,5*Math.round(amount/5)):0;
}
// Previously saved LAB snapshots may contain off-grid costs. Menus and battle share this roster.
for(const unit of UNITS)unit.cost=roundEliteCost(unit.cost);
FactionRegistry.validate();
const $=id=>document.getElementById(id); const c=$('stage');
const BATTLE_STEP=.05;
// The player may collapse the planning clock, never the simulation. Replay
// the same 50 ms steps (including delivery, combat and victory arbitration).
const SKILL_RESPONSE_SECONDS=3;
// Choose from the published assignments without changing the rules shared by the demos.
const EnergyRoster=Object.freeze({
  skill(u){
    const ids=u?.activeSkills||[];
    return ids.find(id=>id==='P'+u?.id)||ids.find(id=>id.startsWith('F')||id.startsWith('S'))||
      ids.find(id=>id.startsWith('C')&&id!=='C09')||'';
  }
});

;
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
    const seconds=s.stunSeconds||controls[s.id]?.[1];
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
    if(displaced(s)&&(enabled()||fixed(u)||!u.autoMoveLeft||u.motion?.freeAimCancelled||inHomeBerth(u)))return false;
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
       (t.id&&enabled()||waitingForCommand(t)||fixed(t)||t.motion?.freeAimCancelled||currentCommand(t)==='move'||t.commands?.includes('withdraw')))return false;
    return true;
  }
  function target(u,s){
    if(s.owner)return SeasonActives.candidates(u,s).find(v=>allowed(u,s,v)&&FieldAbilities.valid(u.side,u,v,s.id))||null;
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
  function attempt(u,probe=false){
    const id=skill(u);
    if(!id||!enabled())return false;
    const s=FieldAbilities.skillFor(u,id);
    if(!canCast(u,s)||FieldAbilities.status(u,id).name!=='READY')return false;
    const delay=['orbital','bell','bomb','fuse','flash'].includes(s.effect)?s.duration:0;
    if(state.time+BATTLE_STEP+(s.castTime||0)+delay>state.actionDeadline+1e-8)return false;
    const t=target(u,s);
    if(!t)return false;
    if(probe)return true;
    SeasonActives.feedback(u,t,s,'cast');
    const point=s.target==='area'||s.target==='tile'?tilePosition(t):t;
    state.castQueue.push({side:u.side,unit:u,target:point,id,round:state.round,autoEnergy:true,at:state.elapsed+(s.castTime||0)});
    return true;
  }
  function step(dt){
    for(const u of state.captains){
      if(!u.live||waitingForCommand(u)||!skill(u))continue;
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
      if(dist(from,u)){u.escapeRound=state.round;u.evadedAt=state.elapsed}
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

;
// Commanded fire always owns one coordinate. The reaction window stays open
// through the whole action; an absent enemy cannot burn a shot or bank a burst.
function tileFire305(cp,hits){
  const order=cp.order;
  if(!order||order.autoAdvance||!cp.live||cp.autoShotsLeft<=0)return;
  const aim=order.to;
  if(!aim)return;
  const impact=resolveTile(cp,order);
  // Report a change once, including after a successful shot. A vacant or
  // screened tile still waits, spending no attacks and banking no burst.
  if(impact.result==='evade'||impact.result==='blocked'){
    cp.windup=null;
    tacticalFeedback(cp,impact.result,aim,impact.target);
    return;
  }
  const ready=impact.result==='structure'||impact.target&&!baseImmune(impact.target);
  const gap=interval785(order.budget);
  const due=cp.tileNextAt??0;
  if(!ready){
    cp.windup=null;
    if(!cp.shotsFired&&state.time>=CFG.action-1e-8&&!cp.predictionExpired){
      cp.predictionExpired=true;
      if(!order.occupied)tacticalFeedback(cp,'miss',aim);
    }
    return;
  }
  if(state.time+1e-8<due){
    const at=impact.result==='graze'?impact.target:aim;
    if(due-state.time<=.18&&(!cp.windup||cp.windup.tx!==at.x||cp.windup.ty!==at.y))
      cp.windup={at:state.elapsed,duration:due-state.time,tx:at.x,ty:at.y};
    return;
  }
  cp.tileNextAt=(state.time-due<=BATTLE_STEP+1e-8?due:state.time)+gap;
  cp.shotsFired++;order.remaining=--cp.autoShotsLeft;
  if(impact.result==='structure'){
    if(flashDenies(cp))return;
    const target={...aim,side:1-cp.side};
    animateStrike(cp,target,false,aim);audio(weaponCue(cp,cp.attack_type==='근접'?'slash':'shot'),cp);
    const power=volleyPower(cp,order.budget);
    if(impact.rock){
      RegionEnvironment.hitRock(impact.rock);
      if(state.missionStats&&cp.side===0&&impact.rock.hp<=0)state.missionStats.rocks++;
      cp.attackClosed=true;cp.autoShotsLeft=0;
    }else damageCarrier(cp,impact.hull,power);
    return;
  }
  orderedStrike(cp,impact,aim,hits,volleyPower(cp,order.budget));
}

const CFG={openingCorium:270,command:30,action:30,actionSafety:60,goal:5000,tokenSwapCost:200,carrierMaxLevel:10,roundLimit:50,recallRounds:3}; let saved={};try{saved={}}catch{}let prefFaction=saved.faction||'union',deck=Array.isArray(saved.deck)?saved.deck:SQUAD_STARTERS.union.slice(),stage=saved.stage||1,unlocked=saved.unlocked||1,sound=saved.sound??true;const unitById=id=>UNITS.find(u=>u.id===id); let save=()=>{};
const rand=(x)=>{let n=Math.sin(x*113.7+(state?.stageId??stage)*17.6)*43758.545;return n-Math.floor(n)};function blocked(x,y){return state.wallCells?.has(y*fieldSize()+x)||state.obstacles.some(p=>p[0]===x&&p[1]===y)||state.mines.some(p=>p[0]===x&&p[1]===y)};const valid=(x,y)=>Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&x<fieldSize()&&y>=0&&y<fieldSize()&&!blocked(x,y);const dist=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);const border=(site)=>{
  const n=fieldSize(),out=[];
  for(let i=n/2-2;i<n/2+2;i++){
    if(site===0)out.push({x:i,y:n-1});
    if(site===1)out.push({x:n-1,y:i});
    if(site===2)out.push({x:i,y:0});
    if(site===3)out.push({x:0,y:i});
  }
  return out
};let W=0,H=0,DPR=1,scale=1,cam=defaultBattleCamera(),pointer={active:false,from:null,moved:false},state,selection=null,selectedTag=null,popup='',drawer=false,mute= !sound,last=performance.now(),particles=[],shots=[],fx=[],floaters=[],menu='stages';
let toastRevision=0,toastTimer;
function toast(message,kind='notice'){
  const el=$('toast'),revision=++toastRevision;
  if(toastTimer!=null&&typeof clearTimeout==='function')clearTimeout(toastTimer);
  if(el.dataset)el.dataset.kind=kind;
  if(el.textContent!==message)el.textContent=message;
  el.classList.add('show');
  toastTimer=setTimeout(()=>{if(revision===toastRevision){el.classList.remove('show');toastTimer=null}},kind==='error'?1850:1400);
}
function audio(kind,position=0){
  if(mute||(state?.settlingCommand&&state.phase==='command'))return;
  let spatial=position;
  if(position&&typeof position==='object'){
    spatial=0;
    if(Number.isFinite(position.x)&&Number.isFinite(position.y)){
      if(globalThis.CORIUM_SKILL_PREVIEW)spatial=globalThis.SkillDemo?.audioPosition(position)||0;
      else if(typeof TerritosWorld!=='undefined'&&W>0&&H>0&&state){
        const p=viewEnv().point(position.x,position.y);
        spatial={x:p.x,y:p.y,width:W,height:H};
      }
    }
  }
  FieldSound.play(kind,spatial,(kind==='step'&&position?.id)||kind==='field/gear'?position:null);
}
function rejectAction(message){uiSound('error');toast(message,'error')}
// A live match samples one of the four opposing site assignments once.
// Explicit site pairs remain authoritative for synchronized matches and LAB replay.
function initialCarrierSites(scenario={}){
  if(scenario.sites!=null)return scenario.sites.slice();
  const home=Math.floor((scenario.siteRandom??Math.random)()*4);
  return [home,(home+2)%4];
}
function statsFor(id,side=0){
  // Growth never changes role, basic range or movement. Older duel snapshots may still carry pre-patch values.
  const base=unitById(id);
  return {...(state?.eliteStats?.[side]?.[id]??base),personalPassives:[],activeSkills:base.activeSkills.slice(),skillId:base.skillId,role:base.role,rng:base.rng,mov:base.mov,attack_type:base.attack_type};
}
// Combat ranks are scoped to this match and keyed by seat, not by deployment.
function rank785(u,level){
  u.battleLevel=level;
  u.baseHealth785??=u.hp;
  u.baseAttack785??=u.atk;
  const factor=1+.03*(level-1);
  u.hp=Math.round(u.baseHealth785*factor)*(u.ascended?3:1);
  u.atk=u.baseAttack785*factor;
}
function credit785(source,target){
  if(!CoriumEnergy.enabled()||!source.id||source.side===target.side||!source.battleLevel)return;
  const books=state.ranks785??=[{},{}],book=books[source.side];
  const level=book[source.id]??source.battleLevel;
  if(level>=10)return;
  book[source.id]=level+1;
  const missing=source.hp-source.curhp;
  rank785(source,level+1);
  if(!source.live||source.curhp<=0)return;
  source.curhp=source.hp-missing;
  source.feedback={at:state.elapsed,text:'Lv.'+(level+1)+((level%3===0)?' · 스킬 강화':''),color:'#ffe089'};
}
// Reserve all valid positions together, including exchanged cells. Never let a
// fallback take another unit's post. Only explicit steps update the post.
function holdPositions(){
  for(const u of state.captains){
    u.rejoining=false;
    delete u.post785;delete u.idlePostAt;
    u.chase786=u.windup=null;
  }
}

// Each squad is one pathing and targeting participant. Individual soldiers
// keep independent wounds, attack clocks and mining cycles inside that squad.
// No wall clock, RNG, DOM or presentation data participates in these decisions.
const TrooperCorps=globalThis.TrooperCorps=(()=>{
  const specs={
    mining:  ['채굴',35,0,0,40],
    guard:   ['수호',48,3,1,55],
    rush:    ['돌격',36,6,1,50],
    fire:    ['화력',30,5,2,55],
    control: ['제어',32,4,2,60],
    support: ['지원',28,3,2,65],
    sniper:  ['저격',25,7,3,70]
  };
  const roles=Object.freeze(Object.keys(specs));
  const labels=Object.freeze(Object.fromEntries(roles.map(r=>[r,specs[r][0]])));
  const key=u=>u.id?roles.find(r=>labels[r]===u.role):u.role;
  const capacity=[1,3,5,7];
  // Tuning is per member. All houses share one reinforcement schedule.
  const profiles={
    union:{guard:{durability:1.12},fire:{cadence:.92}},
    black_comet:{control:{cadence:.91},guard:{durability:.94}},
    astra:{support:{durability:1.10},guard:{durability:1.06},mining:{work:1.07}},
    monarch:{rush:{durability:1.06},sniper:{cadence:.92}}
  };
  const profile=(side,role)=>profiles[state.teams[side]]?.[role]||{};
  function stats(side,role,tier){
    const [label,health,attack,range,cost]=specs[role],team=state.teams[side];
    const rate=team==='union'?.90:team==='astra'?1.08:1;
    const price=n=>n==null?null:Math.round(n*rate);
    const power=[0,1,1.90,4.50][tier],size=4-tier;
    const unit=profile(side,role);
    const hp=Math.round(health*power*(unit.durability??1)),atk=Math.round(attack*power*(team==='black_comet'?1.17:1))/2;
    return {role,tier,label,range,size,hp,atk,pace:1,
      cadence:(role==='sniper'?3.4:role==='control'?2.7:2.35)*(unit.cadence??1),work:unit.work??1,
      cost:price(cost*[0,1,1.22,1.52][tier]),tierCost:[null,500,1000,null][tier]};
  }
  const eligible=t=>!t.repairing&&t.hp>0&&t.hp*2<=t.maxhp;
  const list=(side,role)=>state.troops.filter(t=>t.side===side&&t.hp>0&&t.role===role);
  function info(side,role){
    if(!roles.includes(role))return null;
    const record=state?.corps?.[side]?.[role];if(!record)return null;
    const {tier,level,targets}=record,assigned=targets.map(()=>0);
    const rows=list(side,role);let returnable=0,repairing=0;
    for(const t of rows){
      if(eligible(t))returnable++;
      if(t.repairing)repairing++;
      else if(t.mine!=null)assigned[t.mine]++;
    }
    return {...stats(side,role,tier),level,cap:capacity[level],capCost:[70,140,240,null][level],
      count:rows.length,targets:targets.slice(),assigned,returnable,repairing};
  }
  function init(){
    const set=state.mineSelection;
    state.corps=[0,1].map(side=>Object.fromEntries(roles.map(role=>[role,{
      tier:1,level:0,targets:[...set[side].map(on=>role==='mining'&&on),false]
    }])));
    for(const side of [0,1])spawn(side,'mining',true);
  }
  function members(t,stat){
    // Changing scale keeps the exact remaining health fraction of this squad.
    // Increasing the cap never changes any existing squad.
    const ratio=t.maxhp?t.hp/t.maxhp:1;
    t.tier=stat.tier;t.rng=stat.range;t.pace=stat.pace;t.cadence=stat.cadence;t.extraction=stat.work;
    t.attack_type=t.rng===1?'근접':'사격';
    t.maxhp=stat.hp*stat.size;
    const left=Math.min(t.maxhp,Math.max(1,t.maxhp*ratio));
    t.members=Array.from({length:stat.size},(_,index)=>({
      index,hp:Math.min(stat.hp,Math.max(0,left-index*stat.hp)),maxhp:stat.hp,
      atk:stat.atk,nextAt:state.elapsed+.14+index*.19,progress:0
    }));
    t.hp=left;
  }
  function spawn(side,role,opening=false){
    const stat=info(side,role);
    if(!stat||stat.count>=stat.cap||state.carrierHP[side]<=0)return false;
    const berth=border(state.site[side]).filter(p=>valid(p.x,p.y));
    if(!berth.length)return false;
    const siblings=activeTroops(side),lanes=new Set(siblings.map(t=>t.lane));
    let lane=0;while(lanes.has(lane))lane++;
    const preferred=state.corps[side][role].preferred;
    const target=role==='mining'&&individualRoutes(side)?nearestMine(side):
      stat.targets[preferred]?preferred:stat.targets.findIndex(Boolean);
    const steps=target<0?null:distances(side,target);
    const cost=p=>siblings.filter(t=>!dist(t,p)).length*3+(steps?steps[cellKey(p)]:0);
    berth.sort((a,b)=>cost(a)-cost(b));
    const p=berth[0],serial=state.spawns[side]++;
    const t={side,role,faction:state.teams[side],serial,lane,foreman:false,variant:(serial+1)%7,
      x:p.x,y:p.y,ix:p.x,iy:p.y,carry:0,progress:0,mode:'to',mine:null,move:0,hit:0,repairing:false,directive:-1};
    if(!opening){if(state.phase==='command')t.awaitLaunch=true;else t.crewSpawnAt=state.elapsed}
    members(t,stat);
    // Launch from the berth on the next simulation step, keeping normal travel time.
    if(!opening&&state.phase==='action')t.move=speed(t);
    state.troops.push(t);allocate(side,role);
    return true;
  }
  const carrier=()=>state.mines.length;
  function destinations(side,index){
    if(index===carrier())return border(state.site[1-side]);
    return state.mineFaces[index]||[];
  }
  function distances(side,index){
    const end=index===carrier()?'dock'+state.site[1-side]:'access'+index;
    return oreDistance(end,destinations(side,index));
  }
  function resetWork(t){
    t.progress=0;t.workRate=0;t.face=null;delete t.chippedAt;
    for(const m of t.members){m.progress=0;delete m.chippedAt}
    if(!t.repairing)t.mode=t.carry?'back':'to';
  }
  // The serial is scoped to its owner. Never accept a troop object, HP,
  // route or target position from a network peer.
  function canOrderSquad(side,serial,index){
    if((side!==0&&side!==1)||!Number.isSafeInteger(serial)||serial<0||
       !Number.isInteger(index)||index< -1||index>4||!canManageField()||
       !state.corps||state.winner!==null||state.carrierHP[side]<=0||
       state.phase==='command'&&state.ready[side])return false;
    const t=state.troops.find(t=>t.side===side&&t.serial===serial);
    if(!t?.members||!(t.hp>0)||t.repairing||t.directive===index)return false;
    if(index===4)return t.hp<t.maxhp;
    if(index===3)return t.role!=='mining'&&state.carrierHP[1-side]>0;
    return index===-1||!!state.mineFaces[index]?.length;
  }
  function refit(t){
    t.resumeDirective=t.directive??-1;
    t.resumeMine=t.mine;
    t.directive=4;t.repairing=true;t.mine=null;t.mode='return';t.move=0;
    resetWork(t);forgetPost(t);state.nextFrontAt=0;
  }
  function applySquad(side,serial,index){
    if(!canOrderSquad(side,serial,index))return false;
    const t=state.troops.find(t=>t.side===side&&t.serial===serial);
    state.nextFrontAt=0;
    if(index===4)refit(t);
    else{
      t.directive=index;
      if(t.role!=='mining'){
        forgetPost(t);
        t.mine=index===-1?0:index;
        t.mode='to';
      }else{
        // A loaded crew finishes its current delivery even if the next
        // destination is changed. Do not lose work on an unchanged face.
        const next=index===-1?nearestMine(side):index;
        if(t.mine!==next){t.mine=next;resetWork(t)}
      }
    }
    if(t.role==='mining')allocate(side,'mining');
    return true;
  }
  function orderSquad(side,serial,index){
    if(state?.matchMode==='friend'&&typeof FriendField!=='undefined'){
      return !side&&canOrderSquad(side,serial,index)&&FriendField.send({type:'squad',serial,index});
    }
    return applySquad(side,serial,index);
  }
  function nearestMine(side){
    const steps=mineDistancesFromDock(side),best=Math.min(...steps);
    return Number.isFinite(best)?steps.indexOf(best):null;
  }
  function individualRoutes(side){
    return !state.corps[side].mining.legacyRoutes&&
      (side===0||state.matchMode==='friend');
  }
  function allocate(side,role){
    const {targets:slots,preferred}=state.corps[side][role];
    state.nextFrontAt=0;
    if(role!=='mining'){
      // Batch new orders at the next simulation step, even during setup.
      for(const t of list(side,role))if(!t.repairing&&t.mine==null)t.mine=0;
      return;
    }
    const all=list(side,role).filter(t=>!t.repairing);
    if(individualRoutes(side)){
      // Existing squads keep their job when a sibling spawns or returns.
      for(const t of all)if(t.mine==null)t.mine=t.directive>=0?t.directive:nearestMine(side);
      const selected=state.mines.map((_,i)=>all.some(t=>t.mine===i));
      state.mineSelection[side]=selected;
      state.corps[side].mining.targets=[...selected,false];
      return;
    }
    // The economy AI and older clients can still allocate unpinned crews.
    state.mineSelection[side]=slots.slice(0,carrier()).map((on,i)=>on||all.some(t=>t.directive===i));
    const choices=slots.flatMap((on,i)=>on?[i]:[]);
    const rows=all.filter(t=>t.directive===-1);
    // Preserve work and accepted orders wherever possible. Distribute the
    // remainder to already busy objectives, then prefer the shorter route.
    const groups=choices.map(i=>({i,rows:rows.filter(t=>t.mine===i),d:distances(side,i)}));
    const idle=rows.filter(t=>!choices.includes(t.mine));
    const nearest=g=>Math.min(...rows.map(t=>g.d[cellKey(t)]<0?Infinity:g.d[cellKey(t)]));
    // If the player has selected more locations than squads, include the
    // newest objective first, even when the first squad is still in repair.
    const requested=g=>Number(groups.length>rows.length&&g.i===preferred);
    groups.sort((a,b)=>requested(b)-requested(a)||b.rows.length-a.rows.length||nearest(a)-nearest(b)||a.i-b.i);
    const free=[];
    for(const [rank,g] of groups.entries()){
      const quota=Math.floor(rows.length/groups.length)+Number(rank<rows.length%groups.length);
      g.rows.sort((a,b)=>Number(b.mode==='mining')-Number(a.mode==='mining')||
        b.progress-a.progress||g.d[cellKey(a)]-g.d[cellKey(b)]||a.serial-b.serial);
      idle.push(...g.rows.slice(quota));
      for(let n=g.rows.length;n<quota;n++)free.push(g);
    }
    for(const t of idle){
      const step=g=>g.d[cellKey(t)]<0?Infinity:g.d[cellKey(t)];
      free.sort((a,b)=>step(a)-step(b)||a.i-b.i);
      const index=free.shift()?.i??null;
      if(t.mine===index)continue;
      t.mine=index;resetWork(t);
    }
  }
  function canOrder(side,action){
    return state.phase==='command'?!state.ready[side]:state.phase==='action'&&
      ['buy','cap','tier','target','recall'].includes(action);
  }
  function apply(side,role,action,index,on){
    if(!state?.corps||!(side===0||side===1)||!roles.includes(role)||state.winner!=null||
       !canOrder(side,action)||state.pause||state.settlingCommand||state.carrierHP[side]<=0)return false;
    const record=state.corps[side][role],data=info(side,role);
    if(action==='target'){
      if(role!=='mining'||!Number.isInteger(index)||index<0||index>=carrier()||
         typeof on!=='boolean'||record.targets[index]===on)return false;
      record.legacyRoutes=true;record.targets[index]=on;
      if(on)record.preferred=index;
      else if(record.preferred===index)delete record.preferred;
      allocate(side,role);return true;
    }
    if(action==='recall'){
      const returning=list(side,role).filter(t=>eligible(t)&&t.directive===-1);
      if(!returning.length)return false;
      for(const t of returning)refit(t);
      if(role==='mining')allocate(side,role);
      // Other squads keep their current positions and accepted destinations.
      return true;
    }
    const cost=action==='buy'?data.cost:action==='tier'?data.tierCost:action==='cap'?data.capCost:null;
    if(cost==null||!(state.corium[side]>=cost))return false;
    if(action==='buy'){
      if(!spawn(side,role))return false;
    }else if(action==='cap')record.level++;
    else{
      record.tier++;
      const next=stats(side,role,record.tier);
      for(const t of list(side,role)){
        members(t,next);
        resetWork(t);
      }
    }
    spendCorium(side,cost,action==='buy'?0:3);
    return true;
  }
  function order(side,role,action,index,on){
    if(!canManageField()||!canOrder(side,action))return false;
    if(action==='target'&&role!=='mining')return false;
    if(state.matchMode==='friend'&&typeof FriendField!=='undefined')
      return !side&&FriendField.send({type:'corps',role,action,...(action==='target'?{index,on}:{})});
    return apply(side,role,action,index,on);
  }
  function missing(t){
    return t.members.reduce((total,m)=>total+(m.hp>0?m.maxhp-m.hp:0),0);
  }
  function heal(t,amount,repair=false){
    let rest=amount;
    // Treat wounds first. Rebuild empty positions only at the dock.
    for(const m of t.members){
      if(rest<=0)break;
      if(!(m.hp>0))continue;
      const n=Math.min(rest,m.maxhp-m.hp);
      m.hp+=n;rest-=n;
    }
    if(repair)for(const m of t.members){
      if(rest<=0)break;
      if(m.hp>0)continue;
      m.hp=Math.min(rest,m.maxhp);rest-=m.hp;
      m.nextAt=state.elapsed+.22*m.index;delete m.fellAt;delete m.impact;delete m.strike;
    }
    t.hp=t.members.reduce((n,m)=>n+m.hp,0);
    if(amount>rest)t.healedAt=state.elapsed;
    return amount-rest;
  }
  function hurt(t,total,source){
    if(!t.members){t.hp=Math.max(0,t.hp-total);return}
    let rest=total;
    for(const m of t.members){
      if(rest<=0)break;
      if(!m.hp)continue;
      const loss=Math.min(m.hp,rest);
      m.hp-=loss;rest-=loss;
      if(source)m.impact={at:state.elapsed,sx:source.x,sy:source.y};
      if(m.hp<=1e-8){m.hp=0;m.fellAt=state.elapsed;m.progress=0}
    }
    t.hp=t.members.reduce((n,m)=>n+m.hp,0);
  }
  function perish(u){
    u.live=u.moving=false;u.route=[];u.commands=[];u.order=u.windup=u.ultimatePlan=u.guardFocus=null;
    state.formationDirty=true;
    state.castQueue=state.castQueue.filter(c=>c.unit!==u&&c.target!==u);
    const side=u.side;
    const records=state.eliteLosses??=[[],[]];
    if(!records[side].includes(u.id))records[side].push(u.id);
    for(const pool of side?[state.enemyLibrary,state.enemyHand]:[state.library,state.hand])
      for(let i=pool.length-1;i>=0;i--)if(pool[i]===u.id)pool.splice(i,1);
    delete state.commanders?.[side]?.returns?.[u.id];
  }
  function fallen(side,id){
    return !!state.eliteLosses?.[side]?.includes(id)||
      state.captains.some(cp=>cp.side===side&&cp.id===id&&!cp.live&&cp.curhp<=0);
  }
  function recoverMiner(side){
    // Scripted lessons have fixed rosters and score the loss of a convoy.
    if(state.matchMode==='tutorial'||state.winner!=null||!(state.carrierHP[side]>0)||
       state.troops.some(t=>t.side===side&&t.role==='mining'&&t.hp>0))return false;
    // spawn uses the current tier, a fresh serial and the regular launch
    // route. Only a requested purchase goes through the spending ledger.
    return spawn(side,'mining');
  }
  function replenish(lost){
    if(lost&&!lost.size)return;
    const rolesLost=state.troops.filter(t=>t.hp<=0);
    if(!rolesLost.length)return;
    state.troops=state.troops.filter(t=>t.hp>0);
    // Resolve the entire hit/pulse batch before launching any replacements.
    for(const side of new Set(rolesLost.map(t=>t.side))){
      for(const role of new Set(rolesLost.filter(t=>t.side===side).map(t=>t.role))){
        if(role==='mining'&&recoverMiner(side))continue;
        if(roles.includes(role))allocate(side,role);
      }
    }
    countMineWorkers();
  }
  // These preferences apply to automatic targeting only. A human's fixed
  // attack, guard and pursuit keep their own coordinates and conditions.
  const priorities={
    guard:   ['rush','fire','control','guard','sniper','support','mining'],
    rush:    ['support','sniper','fire','mining','control','rush','guard'],
    fire:    ['guard','rush','fire','control','sniper','support','mining'],
    control: ['rush','guard','fire','sniper','control','support','mining'],
    support: ['rush','fire','guard','sniper','control','support','mining'],
    sniper:  ['support','sniper','fire','control','mining','rush','guard']
  };
  function rank(u,v){
    const order=priorities[key(u)],index=order?.indexOf(key(v))??-1;
    const remaining=v.id?v.curhp/v.hp:v.hp/v.maxhp;
    let score=(index<0?6:index)+(remaining||0)*.45-(v.id?.55:0);
    if(v.carry>0&&(key(u)==='rush'||key(u)==='sniper'))score-=2.55;
    if(key(u)==='guard'&&[...state.troops,...state.captains].some(a=>
      a.side===u.side&&a!==u&&targetAlive(a)&&attackDistance(a,v)<=1))score-=2.2;
    return score;
  }
  function speed(t){
    return FIELD_STEP_SECONDS*(t.slowUntil>state.elapsed?1.5:1);
  }
  function move(t,goals,field){
    const d=field[cellKey(t)];
    if(!(d>0))return;
    const nexts=neighbors(t.x,t.y).filter(p=>valid(p.x,p.y));
    const blockedBy=v=>v.side!==t.side&&targetAlive(v)&&!baseImmune(v);
    const at=p=>state.captains.some(v=>blockedBy(v)&&!dist(p,v))||
        state.troops.some(v=>v.role!=='mining'&&blockedBy(v)&&!dist(p,v));
    const combat=t.role!=='mining'&&!t.repairing;
    const traffic=combat?new Uint8Array(fieldSize()**2):null;
    if(combat){
      // Prefer a clear exit. A second squad can pass through a one-tile
      // choke. A third must find another route or hold its position.
      for(const a of state.troops)if(a!==t&&a.side===t.side&&a.hp>0&&a.role!=='mining')
        traffic[cellKey(a)]++;
      const cost=p=>Number(inHomeBerth(t,p))*6+Number(p.x===t.ix&&p.y===t.iy)*2+
        3*traffic[cellKey(p)];
      nexts.sort((a,b)=>cost(a)-cost(b)||cellKey(a)-cellKey(b));
    }
    const clear=p=>!at(p)&&(!combat||traffic[cellKey(p)]<2);
    let next=nexts.find(p=>field[cellKey(p)]===d-1&&clear(p));
    if(!next){
      const walls=new Set([...state.captains,...state.troops].filter(v=>blockedBy(v)&&v.role!=='mining').map(cellKey));
      if(combat)for(let k=0;k<traffic.length;k++)if(traffic[k]>=2)walls.add(k);
      walls.delete(cellKey(t));
      const alt=buildOreDistances(goals,walls),gap=alt[cellKey(t)];
      if(gap>0)next=nexts.find(p=>alt[cellKey(p)]===gap-1);
    }
    if(!next)return;
    if(combat&&t.directive===-1&&next.x===t.ix&&next.y===t.iy&&
       state.elapsed-t.stepAt<2.5*speed(t)){
      // Prefer an equal route. A deliberate retreat under fire is urgent.
      const alt=nexts.find(p=>p!==next&&field[cellKey(p)]===d-1&&clear(p));
      if(alt)next=alt;
      else if(!tactical.get(t)?.reposition)return;
    }
    if(t.role==='mining'&&t.mine!=null&&!t.repairing&&!t.carry&&cellKey(next)===t.face&&rivalAtFace(t,next,true))return;
    if(t.carry>0&&!t.haulStarted){t.haulStarted=true;audio('haul',t)}
    Object.assign(t,{stepAt:state.elapsed,stepDuration:speed(t),ix:t.x,iy:t.y,x:next.x,y:next.y,hit:.12});
  }
  function deposit(t){
    if(!(t.carry>0))return;
    const side=t.side,n=t.carry;
    state.deliveryCues.push({at:state.elapsed,x:t.x,y:t.y,lane:t.lane,amount:n});
    if(t.cargoOrigin===0)state.richDeposits[side]+=n;
    if(state.missionStats&&!side&&Number.isInteger(t.cargoOrigin))state.missionStats.origins.add(t.cargoOrigin);
    if(state.tacticalStats){
      const row=state.tacticalStats.sides[side];row.arrivals++;
      if(t.cargoOrigin===0)row.central+=n;
    }
    state.deposits[side]+=n;state.corium[side]+=n;t.unloadedAt=state.elapsed;
    globalThis.CoriumFieldUX?.delivered(state,t);
    if(state.corium[side]>=CFG.goal&&state.corium[side]-n<CFG.goal)t.goalAt=state.elapsed;
    else audio('deposit',t);
    vfx('cash',t.x,t.y,side);t.carry=0;t.cargoOrigin=null;t.face=null;
  }
  function dig(t,dt){
    if(!miningCellAt(t)||miningBlocked(t,t)||rivalAtFace(t,t)){resetWork(t);return}
    const env=state.environment;
    const rate=t.extraction*mineTileFactor(state,t.side,t.mine,t)*(env.kind==='vein'&&env.current===t.mine?env.rules.multiplier:1);
    const live=t.members.filter(m=>m.hp>0);
    t.workRate=rate;t.progress+=dt*rate;
    let ready=0;
    for(const m of live){
      const end=5-(t.members.length-1-m.index)*.18;
      const before=m.progress;
      m.progress=Math.min(end,before+dt*rate);
      if(Math.floor((before+m.index*.19)/.86)<Math.floor((m.progress+m.index*.19)/.86)){
        m.chippedAt=t.chippedAt=state.elapsed;audio('mineHit',t);
      }
      if(m.progress+1e-8>=end)ready++;
    }
    if(ready!==live.length)return;
    const load=coriumMineYield(t.mine)*[0,3,4,5][t.tier];
    t.carry=Math.round(load*ready/t.members.length);t.raided=false;
    if(state.missionStats&&!t.side&&env.kind==='vein'&&t.mine===env.current)state.missionStats.resonance.add(t.mine);
    if(state.tacticalStats){const a=state.tacticalStats.sides[t.side];a.loads++;a.mined+=t.carry}
    t.cargoOrigin=t.mine;resetWork(t);t.face=cellKey(t);t.loadedAt=state.elapsed;t.haulStarted=false;
    audio('pickup',t);vfx('mine',t.x,t.y,t.side);
  }
  function repair(t,dt){
    const n=heal(t,dt*t.maxhp/8,true);
    if(t.hp>=t.maxhp-1e-8){
      for(const m of t.members)m.hp=m.maxhp;
      t.hp=t.maxhp;
      t.repairing=false;t.mode='to';t.move=0;
      t.directive=t.resumeDirective??-1;t.mine=t.resumeMine??null;
      delete t.resumeDirective;delete t.resumeMine;
      resetWork(t);
      allocate(t.side,t.role);
    }
    return n;
  }
  function recordStrike(t,m,v){
    m.strike={at:state.elapsed,x:t.x,y:t.y,sx:t.x,sy:t.y,tx:v.x,ty:v.y,duration:t.rng===1?.31:.22,melee:t.rng===1};
  }
  function queue(t,v,raw,hits,extra={}){
    const hit={source:t,target:v,potential:raw,cue:t.rng===1?'slash':'rifle',corps:true,...extra};
    const armor=v.id?FieldAbilities.defenseOnHit(v):v.role==='guard'?.18:0;
    hit.damage=FieldAbilities.impact(t,v,raw*(1-armor),hit);
    hits.push(hit);
  }
  function canReach(t,v){
    return basicAttackInRange(t,v,t.rng)&&(t.role==='sniper'||lineOfSight(t,v,false,null,t,v));
  }
  function fire(t,target,m,hits,hull){
    recordStrike(t,m,target);
    const team=state.teams[t.side];
    const formation=team==='union'&&state.troops.some(v=>v!==t&&v.side===t.side&&v.hp>0&&attackDistance(t,v)<=1);
    const power=m.atk*(formation?1.1:1);
    if(hull){
      animateStrike(t,{...target},false,target);audio('rifle',t);
      damageCarrier(t,1-t.side,power);
      return;
    }
    queue(t,target,power,hits,{bypass:t.role==='sniper'&&!lineOfSight(t,target,false,null,t,target)});
    if(t.role==='fire'){
      const other=state.troops.find(v=>v!==target&&v.hp>0&&v.side!==t.side&&!baseImmune(v)&&
        attackDistance(v,target)<=1&&canReach(t,v));
      if(other)queue(t,other,power*.2,hits);
    }
  }
  // Contact reports for the current formation only.
  // Weak keys keep observations out of the opposing seat and replays.
  const tactical=new WeakMap();
  const vision={guard:4,rush:4,fire:3,control:4,sniper:5,support:3,mining:2};
  function observed(a,v){
    const r=a.id?Math.max(3,a.rng||1):vision[a.role]||3;
    return attackDistance(a,v)<=r&&lineOfSight(a,v,false,null,a,v);
  }
  function triage(a){
    const wound=missing(a);
    if(!wound)return 0;
    // Weight living members' most serious wound, rather than counting
    // the absent as patients or ranking by a heavy squad's max health.
    let critical=0;
    for(const m of a.members)if(m.hp>0)critical=Math.max(critical,1-m.hp/m.maxhp);
    return critical*8+Math.min(1,wound/a.maxhp)*3+
      (a.carry>0?1.5:0)+(a.hp/a.maxhp<.4?2:0);
  }
  function assist(t,m){
    let patient=null,loss=0;
    for(const a of state.troops){
      if(a.side!==t.side||a===t||a.hp<=0||a.repairing||!a.members||!canReach(t,a))continue;
      const n=triage(a);
      if(n>loss){patient=a;loss=n}
    }
    if(!patient)return false;
    const n=heal(patient,m.atk*(state.teams[t.side]==='astra'?1.35:1));
    if(!n)return false;
    recordStrike(t,m,patient);globalThis.CoriumVitals?.add(state,patient,n);
    FieldAbilities.cue('aid',patient,n,t);
    return true;
  }
  function hullAim(t,side){
    const site=dockedSite(state,side);
    if(t.role==='mining'||t.mine!==carrier()||!t.hp||site==null||side===t.side)return null;
    return hullCells[site].find(p=>basicAttackInRange(t,p,t.rng)&&
      (t.role==='sniper'||lineOfSight(t,p,false,null,t,null,true)));
  }
  function engage(t,hits){
    if(t.mine==null)return false;
    let best=null,value=Infinity;
    for(const enemies of state.phase==='action'?[state.captains,state.troops]:[state.troops]){
      for(const v of enemies){
        if(v.side===t.side||!targetAlive(v)||baseImmune(v)||!canReach(t,v))continue;
        const report=tactical.get(t);
        if(t.role==='sniper'&&!lineOfSight(t,v,false,null,t,v)&&
           (!report?.contacts.has(v)||report.contacts.get(v)!==cellKey(v)))continue;
        const assigned=t.duty==='intercept'&&t.focusKey===focusId(v);
        const lane=attackDistance(t,v),hp=v.id?v.curhp:v.hp;
        let inbound=0;
        for(const h of hits)if(h.target===v&&h.source?.side===t.side)inbound+=h.damage||0;
        const pressure=report?.pressure.get(v)||0;
        // Avoid overkill and leave the screen to intercept, but engage a
        // nearby threat immediately even before the next formation update.
        let score=rank(t,v)+lane*.24-(assigned?2:0)+(inbound>=hp?32:0);
        if(pressure>=2&&t.role!=='rush')score-=1.7;
        if(t.role==='control'&&v.role==='rush')score-=1.2;
        if(t.role==='sniper'&&lane>1)score-=1;
        if(t.role==='fire'&&report?.clusters.has(v))score-=2;
        if(t.directive===-1&&hp-inbound>0&&hp-inbound<=t.members[0].atk)score-=1.1;
        if(score<value){best=v;value=score}
      }
    }
    const raid=t.directive===-1&&t.duty==='push'&&t.role==='rush'&&t.hp>=t.maxhp*.4;
    const aim=(!best||t.directive===3||raid)&&hullAim(t,1-t.side);
    if(aim)best=null;
    let busy=!!(best||aim);
    const interval=t.cadence;
    // Stagger the first salvo and keep each surviving soldier's cadence
    // independent. Long marches do not build up an instant burst.
    if(!t.engaged){
      for(const m of t.members)m.nextAt=Math.max(m.nextAt,state.elapsed+m.index*.17);
    }
    for(const m of t.members){
      if(m.hp<=0||m.nextAt>state.elapsed+1e-8)continue;
      if(t.role==='support'&&!(aim&&t.directive===3)&&assist(t,m))busy=true;
      else if(best||aim)fire(t,best||aim,m,hits,!!aim);
      else continue;
      m.nextAt=state.elapsed+interval;
    }
    t.engaged=busy;
    return busy;
  }
  // One commander's view per side. Read current public positions only: no
  // enemy orders, hidden route bits, random choices or real-time timers.
  const focusId=v=>v.id?'e'+v.deployment:'t'+v.serial;
  const postCell=k=>({x:k%fieldSize(),y:Math.floor(k/fieldSize())});
  const postField=p=>oreDistance('post'+cellKey(p),[p]);
  function forgetPost(t){
    delete t.post;delete t.duty;delete t.focusKey;tactical.delete(t);
    t.engaged=false;t.scanAt=0;
  }
  function plan(){
    if(!state?.corps)return;
    state.nextFrontAt=state.elapsed+.5;
    state.frontPhase=state.phase;
    const scene=[...state.troops,...state.captains].filter(targetAlive);
    for(const side of [0,1])line(side,scene);
  }
  function line(side,scene){
    const friends=scene.filter(v=>v.side===side&&!v.repairing&&v.returnedRound!==state.round);
    const troops=friends.filter(v=>v.members&&v.role!=='mining');
    if(!troops.length)return;
    const allies=friends.filter(v=>(v.id||v.role==='mining')&&!inHomeBerth(v));
    const home=border(state.site[side]);
    const own=oreDistance('dock'+state.site[side],home),foe=distances(side,carrier());
    const tasks=[],open=new Set(troops.filter(t=>t.directive===-1)),count=open.size;
    const add=(priority,duty,v=null)=>tasks.push({priority,duty,v,index:tasks.length});
    // Scouts share only observed coordinates. No projected path, selected
    // destination, or knowledge of a hidden unit can influence these posts.
    const enemies=scene.filter(v=>v.side!==side&&!baseImmune(v)&&(!v.id||state.phase==='action')&&
      (friends.some(a=>observed(a,v))||home.some(p=>attackDistance(p,v)<=3&&lineOfSight(p,v,false,null,null,v))));
    const contacts=new Map(enemies.map(v=>[v,cellKey(v)]));
    const pressure=new Map(),clusters=new Set(),alarm=new Map();
    const cells=[],occupied=new Set([...friends,...enemies].map(cellKey));
    const risk=new Uint16Array(fieldSize()**2);
    for(const v of enemies){
      const miner=v.role==='mining',r=v.rng||1;
      const hull=!miner&&home.some(p=>attackDistance(v,p)<=r);
      const contact=troops.some(t=>attackDistance(t,v)<=t.rng);
      let danger=hull?3:0;
      if(!miner){
        for(const a of allies){
          const d=attackDistance(a,v);
          if(d>r+1)continue;
          const urgency=d<=r?3:2;
          danger=Math.max(danger,urgency);
          if(!alarm.has(a)||d<attackDistance(a,alarm.get(a)))alarm.set(a,v);
        }
        // Shared influence map: avoid a melee rush or overlapping weapons.
        // Bound work to weapon reach rather than rescanning for every bid.
        for(let y=Math.max(0,v.y-r-1);y<=Math.min(fieldSize()-1,v.y+r+1);y++)
          for(let x=Math.max(0,v.x-r-1);x<=Math.min(fieldSize()-1,v.x+r+1);x++){
            const p={x,y},d=attackDistance(p,v);
            if(d<=r&&!basicAttackInRange(v,p,r))continue;
            risk[cellKey(p)]+=d<=1?5:d<=r?3:1;
          }
      }
      if(enemies.some(w=>w!==v&&attackDistance(w,v)<=1))clusters.add(v);
      pressure.set(v,danger);
      const forward=own[cellKey(v)]<=foe[cellKey(v)]+1;
      add(hull?121:danger===3?111:danger?98:contact?79:miner?v.carry?64:49:forward?69:57,'intercept',v);
      if(danger===3&&count>=5)add(73,'intercept',v);
    }
    for(const a of allies){
      // A threatened miner and an exposed commander may each have an escort.
      add(alarm.has(a)?88:a.carry?78:a.id?67:63,'escort',a);
    }
    for(const a of friends)if(a.members&&!inHomeBerth(a)){
      const need=triage(a);
      if(need)add(76+need*3,'aid',a);
    }
    const pushes=Math.max(1,Math.ceil(count/4));
    for(let i=0;i<pushes;i++)add(i?41:count>=3?66:53,'push');
    tasks.sort((a,b)=>b.priority-a.priority||a.index-b.index);

    const protectedCells=new Set([...state.mineFaces.flat(),...allies].map(cellKey));
    const hostile=new Set(enemies.map(cellKey));
    const reserved=new Set(),density=new Uint8Array(fieldSize()**2);
    for(let k=0;k<density.length;k++){
      const p=postCell(k);
      if(own[k]<1||foe[k]<0||!valid(p.x,p.y))continue;
      cells.push({...p,k});
    }
    const intercepts=[],covered=new Set();
    function assign(t,duty,v){
      const origin=cellKey(t),reach=postField(t),melee=t.rng===1;
      const auto=t.directive===-1,prior=tactical.get(t);
      const focus=v?focusId(v):null,same=t.duty===duty&&t.focusKey===focus;
      const danger=risk[origin]>=5;
      const flank=t.role==='rush'&&(duty==='push'||duty==='intercept');
      const file=state.site[side]%2?'y':'x';
      const wing=t[file]<(fieldSize()-1)*.5?-1:1;
      const cover=alarm.get(v);
      const room=t.role==='sniper'?1.1:t.role==='support'?1.2:t.role==='fire'?.85:.62;
      let best=null,cost=Infinity;
      for(const p of cells){
        const k=p.k;
        if(reach[k]<0)continue;
        // Use distinct cells and leave mine faces open whenever possible.
        let n=(reserved.has(k)?180:0)+(hostile.has(k)?90:0)+
          (protectedCells.has(k)?8:0)+(occupied.has(k)&&origin!==k?1.5:0)+
          (t.post===k?-1.8:0)+reach[k]*.42;
        const depth=own[k]-foe[k];
        if(auto){
          if(same&&t.post===k)n-=2.2;
          if(k===origin&&(!danger||melee))n-=2.1;
          if(p.x===t.ix&&p.y===t.iy&&state.elapsed-t.stepAt<1.7*speed(t))n+=2;
          if(!melee)n+=Math.min(12,risk[k])*room;
          else if(t.role==='guard')n+=Math.max(0,risk[k]-7)*.32;
          if(flank){
            // Rush squads approach on their nearer wing. A second runner
            // reserves a different lane without changing a manual assault.
            const lateral=p[file]-(v?v[file]:(fieldSize()-1)*.5);
            n+=Math.max(0,1-wing*lateral)*1.25+density[k]*.9;
          }
        }
        if(duty==='protect'){
          const gap=distances(side,t.directive)[k];
          if(gap<0)continue;
          // Defend access to the deposit from adjacent clear ground.
          // Leave all work faces unobstructed, including the centre pair.
          n+=Math.abs(gap-(melee?1:2))*7+density[k]*1.3;
          if(!gap)n+=28;
        }else if(duty==='front'){
          // A band across the actual traversable routes. Melee holds the
          // forward edge while ranged units cover it from one row back.
          n+=Math.abs(depth-(melee?1:-2))*1.8+density[k]*3.4;
        }else if(duty==='push'){
          const gun=melee?0:t.rng-1;
          n+=Math.abs(foe[k]-gun)*4+density[k]*1.3;
          if(foe[k]<=gun&&!hullCells[state.site[1-side]].some(q=>
            basicAttackInRange(p,q,t.rng)&&(t.role==='sniper'||lineOfSight(p,q,false,null,t,null,true))))n+=12;
        }else{
          const d=attackDistance(p,v),escort=duty==='escort';
          const range=escort?1:t.rng;
          n+=Math.abs(d-range)*3+density[k]*.9;
          if(!d)n+=22;
          if(!escort&&(!basicAttackInRange(p,v,range)||
            (t.role!=='sniper'&&!lineOfSight(p,v,false,null,t,v))))n+=20;
          if(escort){
            n+=(melee?-1:1)*depth*.55;
            if(cover&&t.role==='guard')n+=attackDistance(p,cover)*2.4;
          }
          if(auto&&duty==='intercept'&&!melee&&d<t.rng)n+=(t.rng-d)*3;
          if(auto&&duty==='aid')n+=Math.max(0,depth)*.45;
          if(t.directive>=0&&t.directive<3){
            const gap=distances(side,t.directive)[k];
            if(gap<0)continue;
            n+=Math.max(0,gap-2)*9;
          }
        }
        if(n<cost){best=p;cost=n}
      }
      if(!best)return;
      tactical.set(t,{contacts,clusters,pressure,
        since:same&&prior?prior.since:state.elapsed,
        reposition:auto&&!melee&&danger&&risk[best.k]+2<risk[origin]});
      open.delete(t);
      reserved.add(best.k);
      for(const p of cells)if(attackDistance(best,p)<=1)density[p.k]++;
      t.post=best.k;t.duty=duty;t.focusKey=v?focusId(v):null;
      // Preserve the legacy numeric sector for the map and carrier checks.
      let sector=0;
      if(duty==='push')sector=carrier();
      else for(let i=1;i<carrier();i++)
        if(distances(side,i)[best.k]<distances(side,sector)[best.k])sector=i;
      t.mine=t.directive>=0?t.directive:sector;
      if(v&&duty==='intercept'){
        intercepts.push(v);
        for(const a of allies)if(attackDistance(a,v)<=2)covered.add(a);
      }
    }
    // Give explicit assignments first choice of posts. The regular
    // planner fills uncovered tasks with the remaining autonomous squads.
    for(const t of troops){
      if(t.directive===3)assign(t,'push',null);
      else if(t.directive>=0&&t.directive<3){
        const faces=state.mineFaces[t.directive];
        let threat=null,score=Infinity;
        for(const v of enemies){
          const gap=Math.min(...faces.map(p=>attackDistance(p,v)));
          if(gap>2)continue;
          const n=gap*3+rank(t,v)+attackDistance(t,v)*.25;
          if(n<score){threat=v;score=n}
        }
        assign(t,threat?'intercept':'protect',threat);
      }
    }
    const escortLimit=Math.max(1,Math.ceil(count/3));
    let escorts=0,raids=0;
    const patrolLimit=Math.max(1,Math.floor(count/3));
    // Preserve a usable assignment until a genuine change in the fight.
    // Relieve a damaged runner, but let a healthy one finish the flank.
    const emergency=tasks.some(job=>job.priority>=110);
    let assault=0;
    for(const t of [...open]){
      const last=tactical.get(t);
      if(!last)continue;
      const age=state.elapsed-last.since;
      if(t.duty==='push'&&t.role==='rush'&&t.hp>=t.maxhp*.4&&
         (!emergency||count>=4)&&assault<pushes){
        assign(t,'push',null);assault++;continue;
      }
      const unit=t.duty==='intercept'?enemies.find(v=>focusId(v)===t.focusKey):
        t.duty==='aid'||t.duty==='escort'?friends.find(v=>focusId(v)===t.focusKey):null;
      if(!unit)continue;
      if(t.duty==='intercept'&&(age<1.65||canReach(t,unit)||pressure.get(unit)>=2)){
        assign(t,'intercept',unit);
      }else if(t.duty==='aid'&&missing(unit)>0&&(age<2||canReach(t,unit))){
        assign(t,'aid',unit);
      }else if(t.duty==='escort'&&!inHomeBerth(unit)&&escorts<escortLimit&&
        (alarm.has(unit)||!emergency&&age<2.4)){
        assign(t,'escort',unit);covered.add(unit);escorts++;
      }
    }
    for(const {duty,v,priority} of tasks){
      if(duty==='push'&&assault>=pushes)continue;
      if(duty==='aid'&&troops.some(t=>!open.has(t)&&t.duty==='aid'&&t.focusKey===focusId(v)))continue;
      if(!open.size)break;
      if(duty==='escort'&&(escorts>=escortLimit||covered.has(v)&&count<5))continue;
      if(duty==='intercept'&&priority<60&&raids>=patrolLimit)continue;
      if(duty==='push'&&count>=3&&open.size===1&&intercepts.length>1)continue;
      if(duty==='intercept'){
        // Adjacent raiders are one skirmish, even if each is a viable mark.
        if(intercepts.filter(a=>!dist(a,v)).length>=(count>=5&&pressure.get(v)===3?2:1))continue;
        if(intercepts.filter(a=>attackDistance(a,v)<=1).length>=Math.ceil(count/2))continue;
      }
      const field=v?postField(v):foe;
      let best=null,cost=Infinity;
      for(const t of open){
        if(t===v||duty==='aid'&&t.role!=='support')continue;
        const d=field[cellKey(t)];
        if(d<0)continue;
        let n=Math.max(0,d-t.rng);
        const previous=tactical.get(t);
        if(t.duty===duty&&t.focusKey===(v?focusId(v):null))n-=3.5;
        else if(previous&&state.elapsed-previous.since<1.65&&priority<95)n+=3;
        if(duty!=='aid'&&t.role==='support'&&count>1)n+=3;
        if(duty==='push'&&t.hp<t.maxhp*.4)n+=6;
        if(duty==='escort'){
          if(t.role==='guard')n-=4;
          if(t.role==='rush')n+=4;
        }else if(duty==='push'){
          if(t.role==='rush')n-=5;
          if(t.role==='support'||t.role==='guard')n+=3;
        }else if(duty==='intercept'){
          if(t.role==='support'&&count>1)n+=3;
          if(priority>=95&&t.role==='guard')n-=6;
          if(v.role==='rush'&&t.role==='control')n-=3;
          if(clusters.has(v)&&t.role==='fire')n-=2;
          if(t.role==='sniper'&&(v.role==='support'||v.role==='fire'))n-=2;
          if(priority<60&&t.role==='rush')n-=4;
          if(v.role==='mining'&&(t.role==='rush'||t.role==='sniper'))n-=3;
          if(canReach(t,v))n-=4;
        }
        if(n<cost){best=t;cost=n}
      }
      if(!best)continue;
      if(duty==='escort'){
        if(best.role==='rush'&&count===1)continue;
        escorts++;
      }
      assign(best,duty,v);if(duty==='push')assault++;
      if(duty==='intercept'&&priority<60)raids++;
    }
    for(const t of [...open])assign(t,'front',null);
  }
  function step(t,dt,hits){
    if(!(t.hp>0)||t.returnedRound===state.round)return;
    if(t.repairing&&berthProtection(t)){
      deposit(t);t.mode='repair';repair(t,dt);return;
    }
    if(t.repairing)t.mode='return';
    const back=t.repairing||t.carry>0||t.mode==='back';
    if(!back&&t.role!=='mining'&&(state.frontPhase!==state.phase||!(state.nextFrontAt>state.elapsed)||t.post==null))plan();
    if(!back&&t.mine==null)return;
    if(!back&&t.mode==='mining'){dig(t,dt);return}
    const combat=t.role!=='mining'&&!back;
    if(combat){
      if((t.scanAt??0)<=state.elapsed){
        t.scanAt=state.elapsed+.095;
        const busy=engage(t,hits);
        t.mode=busy?'combat':'to';
      }
      if(t.mode==='combat'){
        // Leave a shared tile even while trading blows. Keep moving to
        // cover the assigned ally instead of being pinned by a decoy.
        const outOfPlace=t.post!=null&&t.post!==cellKey(t);
        const stacked=outOfPlace&&state.troops.some(a=>a.side===t.side&&a.hp>0&&
          !dist(a,t)&&a!==t&&(a.role==='mining'||a.serial<t.serial||a.post===cellKey(t)));
        const relief=outOfPlace&&(t.duty==='escort'||t.duty==='aid'||t.duty==='intercept')&&
          attackDistance(t,postCell(t.post))>2;
        const directed=outOfPlace&&t.directive>=0&&
          (t.directive!==3||!hullAim(t,1-t.side));
        // A ranged unit may back away while firing. Do not pull a
        // manual defender off its point or break an active hull attack.
        const reposition=outOfPlace&&t.directive===-1&&tactical.get(t)?.reposition;
        const raid=outOfPlace&&t.directive===-1&&t.duty==='push'&&t.role==='rush'&&
          t.hp>=t.maxhp*.4&&!hullAim(t,1-t.side);
        if(!stacked&&!relief&&!directed&&!reposition&&!raid){t.move=0;return}
      }
    }
    if(SeasonActives.current(t,'bind'))return;
    t.move+=dt;
    if(t.move+1e-8<speed(t))return;
    t.move=Math.max(0,t.move-speed(t));
    if(back){
      const site=state.site[t.side],berths=border(site);
      if(inHomeBerth(t)){
        if(dockedSite(state,t.side)!=null){deposit(t);resetWork(t)}
      }else move(t,berths,oreDistance('dock'+site,berths));
      return;
    }
    if(combat){
      if(t.post!=null){
        const p=postCell(t.post);
        move(t,[p],postField(p));
      }
      return;
    }
    const access=mineDestination(t);
    if(!access)return;
    t.face=cellKey(access);
    if(!dist(t,access)){
      if(miningCellAt(t)&&!miningBlocked(t,t)&&!rivalAtFace(t,t))t.mode='mining';
    }else move(t,[access],oreDistance('face'+t.face,[access]));
  }
  function carrierHit(u,side){
    if(!state.corps||state.carrierHP[side]<=0||u.side===side)return;
    const orders=state.carrierReply??=[null,null];
    if(orders[side])return;
    orders[side]={at:state.elapsed+.23,site:state.site[side],
      deployment:u.id?u.deployment:null,serial:u.id?null:u.serial};
  }
  function retaliation(hits){
    if(!state.carrierReply)return;
    for(const side of [0,1]){
      const reply=state.carrierReply[side];if(!reply||reply.at>state.elapsed)continue;
      state.carrierReply[side]=null;
      if(dockedSite(state,side)!==reply.site||state.carrierHP[side]<=0)continue;
      const target=reply.deployment!=null?state.captains.find(u=>u.live&&u.deployment===reply.deployment):
        state.troops.find(t=>t.side!==side&&t.serial===reply.serial&&t.hp>0);
      if(!target||baseImmune(target)||target.side===side)continue;
      const origin=hullCells[reply.site].slice().sort((a,b)=>dist(a,target)-dist(b,target))[0];
      if(attackDistance(origin,target)>3)continue;
      const gun={...origin,side,serial:-1,variant:0,lane:0,role:'carrier',rng:3,hp:state.carrierHP[side],attack_type:'사격'};
      queue(gun,target,6,hits,{counter:true});
    }
  }
  function ai(side){
    if(!state.corps||state.matchMode==='friend'||state.ready[side])return;
    const round=state.round,enemy=1-side,step=mineDistancesFromDock(side);
    const openings=step.map((n,i)=>({i,n,risk:0,friendly:0,miners:0}));
    for(const unit of [...state.troops,...state.captains]){
      if(!targetAlive(unit)||baseImmune(unit))continue;
      for(const lane of openings){
        if(!state.mineFaces[lane.i].some(p=>attackDistance(p,unit)<=2))continue;
        if(unit.side===side)lane.friendly++;
        else{lane.risk+=unit.id?3:1;if(unit.role==='mining')lane.miners++}
      }
    }
    const value=l=>l.n+(l.i===0?-1:0)+Math.max(0,l.risk-l.friendly)*2-
      (state.environment.kind==='vein'&&state.environment.current===l.i?2:0);
    const lanes=openings.filter(l=>Number.isFinite(l.n)).sort((a,b)=>value(a)-value(b)||a.i-b.i);
    if(!lanes.length)return;
    for(const r of roles)apply(side,r,'recall');
    const bank=state.corium[side]>=CFG.goal*.74;
    let miners=info(side,'mining');
    // A resumed AI game may predate the free last-crew replacement.
    if(!miners.count)recoverMiner(side);
    else if(!bank&&miners.count<Math.min(6,2+Math.floor(round/3))){
      if(miners.cap===miners.count&&state.corium[side]>=miners.capCost+miners.cost)apply(side,'mining','cap');
      apply(side,'mining','buy');
    }
    miners=info(side,'mining');
    const home=lanes.slice(0,Math.max(1,Math.ceil(miners.count/2))).map(x=>x.i);
    const record=state.corps[side].mining,next=record.targets.map((_,i)=>home.includes(i));
    if(next.some((v,i)=>v!==record.targets[i])){
      record.targets=next;allocate(side,'mining');
    }
    if(bank||!miners.count)return;
    const team=state.teams[side],favored={union:'guard',astra:'support',black_comet:'rush',monarch:'rush'}[team];
    const choices=[...new Set([favored,'fire','guard','rush','sniper','support','control'])];
    const limit=Math.min(11,1+Math.floor(round*.75));
    const troops=activeTroops(side).length-miners.count;
    if(troops<limit){
      const candidate=choices.map(r=>info(side,r)).sort((a,b)=>a.count-b.count)[0];
      if(candidate.count===candidate.cap&&state.corium[side]>=candidate.capCost+candidate.cost)
        apply(side,candidate.role,'cap');
      apply(side,candidate.role,'buy');
    }
    if(round>5&&state.corium[side]>280&&round%2===0){
      const r=['mining',...choices].map(r=>info(side,r)).filter(a=>a.count&&a.tier<3).sort((a,b)=>a.tier-b.tier)[0];
      if(r)apply(side,r.role,'tier');
    }
  }
  return Object.freeze({roles,labels,init,info,order,apply,allocate,plan,step,rank,heal,hurt,missing,perish,fallen,replenish,ai,
    hullAim,carrierHit,retaliation,canOrderSquad,orderSquad,applySquad});
})();

function makeCaptain(id,side,x,y){let u=statsFor(id,side);
  if(CoriumEnergy.enabled()){
    const chosen=CoriumEnergy.skill(u);
    u={...u,energy:20,activeSkills:[chosen].filter(Boolean),actionCommands:['evade','pursue'],skillId:chosen};
    rank785(u,state.ranks785?.[side]?.[id]??1);
  }
  return {...u,side,x,y,deployment:(state.nextEliteSerial=(state.nextEliteSerial||0)+1),deployedAt:state?.elapsed||0,curhp:u.hp,route:[],walkIndex:0,shotsFired:0,order:null,live:true,anim:0,displayhp:u.hp,dodge:0,actionTick:0,cool:0}}function start(scenario = {},campaignStage=stage){
  const stage=scenario.rival?scenario.arenaLayout??campaignStage:campaignStage;
  if(deck.length!==DECK_SIZE||new Set(deck).size!==DECK_SIZE||deck.some(id=>unitById(id)?.faction!==prefFaction)){toast(`동일 세력 ${DECK_SIZE}기를 편성하세요`);return}frameRemainder=0;lastSlots='';particles=[];shots=[]; $('pauseBtn').textContent='일시정지'; let settings=makeStage(stage,scenario.mode==='tutorial');
  const teams=[prefFaction,scenario.teams?.[1]||unitById(scenario.enemyDeck?.[0])?.faction||campaignFaction(stage)];
  if(scenario.enemyDeck!=null){
    const ids=Array.isArray(scenario.enemyDeck)?scenario.enemyDeck.slice(0,DECK_SIZE):[];
    if(ids.length!==DECK_SIZE||new Set(ids).size!==DECK_SIZE||ids.some(id=>unitById(id)?.faction!==teams[1])){
      toast('상대 스쿼드 편성을 확인하세요');return;
    }
  }
  const strategies=Object.fromEntries(FactionRegistry.all().map(p=>[p.id,p.ai]));
  state={teams,strategies:JSON.parse(JSON.stringify(scenario.economy?.strategies||globalThis.CORIUM_RELEASE?.economy?.strategies||strategies)),formationDirty:true,lastPlunder:[null,null],deposits:[0,0],lostCargo:0,cooldowns:{},castQueue:[],skillSides:scenario.skillSides||[1],skillMetrics:{},skillCues:[],zones:[],wallCells:new Set(),passiveMetrics:{},passiveCues:[],factionBalance:JSON.parse(JSON.stringify(scenario.economy?.factions||globalThis.CORIUM_RELEASE?.economy?.factions||FactionRegistry.defaults())),engineVersion:globalThis.CORIUM_RELEASE?.engineVersion || '1.241',balanceVersion:globalThis.CORIUM_RELEASE?.balanceVersion || 'shipped',round:1,phase:'command',left:CFG.command,corium:scenario.openingFunds?.slice() || [CFG.openingCorium,CFG.openingCorium],captains:[],troops:[],mineWorkers:settings.mines.map(()=>0),deliveryCues:[],damageCues:new Map(),mines:settings.mines,boardSize:settings.boardSize,obstacles:settings.obstacles,site:initialCarrierSites(scenario),spawns:[0,0],redeployRound:[{},{}],withdrawals:[{},{}],hand:[],library:deck.slice(),enemyLibrary:scenario.enemyDeck?.slice(0,DECK_SIZE) || (teams[1]==='monarch'?SQUAD_STARTERS.monarch.slice():FactionRegistry.roster(teams[1]).slice(0,DECK_SIZE).map(u=>u.id)),used:[],enemyHand:[],upgrades:[[0,0,0],[0,0,0]],mineSelection:[[],[]],ready:[false,false],carrierOrder:[null,null],time:0,elapsed:0,fallen:[],boarders:[],voyages:[null,null],hatchAt:[-10,-10],motionCues:[],economy:JSON.parse(JSON.stringify(scenario.economy||globalThis.CORIUM_RELEASE?.economy||defaultTrooperEconomy())),winner:null,events:[],killCount:0};
  state.strategies.monarch??={...strategies.monarch};
  state.factionBalance.monarch??={...FactionRegistry.get('monarch').balance};
  state.royalMarks=[];
  state.eliteStats=scenario.eliteStats;
  state.matchMode=scenario.mode??'campaign';
  // Empty skillSides explicitly disables autonomous skills for isolated
  // demonstration boards. The room authority has two human seats.
  state.energyCombat=scenario.energyCombat??(state.matchMode==='friend'||
    state.matchMode!=='tutorial'&&scenario.skillSides?.length!==0);state.stageId=stage;
  state.viewSide=state.matchMode==='duel'&&scenario.viewSide===1?1:0;
  state.squadIds=[state.library.slice(),state.enemyLibrary.slice()];CaptainOrders.init();
  state.coriumSpent=[0,0];state.handExchanges=[0,0];state.plundered=[0,0];
  if(scenario.campaignMission&&state.matchMode==='campaign'&&!scenario.rival){
    state.missionStats={front:0,safe:0,sails:0,guard:0,predictions:0,rocks:0,resonance:new Set(),convoy:0,origins:new Set()};
  }
  state.richDeposits=[0,0];state.compressedSeconds=0;state.settlingCommand=false;
  // Captain identity stays in squadIds[side][0]; all five cards share the opening shuffle.
  for(const [side,pile] of [state.library,state.enemyLibrary].entries()){
    shuffle(pile,scenario.deckRandom?.[side]);
  }
  const hull=state.economy.carrierHP??800;
  state.carrierMaxHP=hull;state.carrierHP=[hull,hull];state.hullHits=[null,null];state.hullImpacts=[[],[]];
  state.mineFaces=mineWorkTiles(state.mines,stage,state.site[0]);
  state.environment=RegionEnvironment.create(stage,scenario.environmentSeed??Math.floor(Math.random()*4294967296),state.economy,state.obstacles);
  RegionEnvironment.begin();
  // Establish supply from a nearby small mine before spawning either crew.
  for(const side of [0,1])state.mineSelection[side]=initialMineRoutes(side);
  state.economy.skills??=SeasonActives.defaults();
  state.economy.rolePassives={...defaultTrooperEconomy().rolePassives,...state.economy.rolePassives};
  state.economy.tactics={...defaultTrooperEconomy().tactics,...state.economy.tactics};
  if(scenario.tacticalStudy)state.tacticalStats={units:{},rounds:0,silent:0,damage:0};
  if(state.tacticalStats){state.tacticalStats.sides=[0,1].map(()=>({spent:0,deployments:[],deaths:0,crewKills:0,loads:0,mined:0,arrivals:0,central:0,centralTime:0,damage:[0,0,0]}));}

  state.campaignDifficulty=scenario.campaignDifficulty??true;
  state.economy.mineCrowdingPercent??=defaultTrooperEconomy().mineCrowdingPercent;
  state.economy.trooperCombat={...defaultTrooperEconomy().trooperCombat,attackPercent:100,...state.economy.trooperCombat};
  state.economy.deliveryHealPercent??=defaultTrooperEconomy().deliveryHealPercent;
  if(stage===1){
    for(const [side,pile] of [state.library,state.enemyLibrary].entries()){
      const affordable=id=>unitById(id).cost<=state.corium[side];
      if(pile.slice(0,2).some(affordable))continue;
      const next=pile.findIndex(affordable);
      if(next>=2)[pile[1],pile[next]]=[pile[next],pile[1]];
    }
  }
  for(let n=0;n<2;n++){draw(0);draw(1)}
  if(state.matchMode==='tutorial'&&!scenario.squadTraining){for(let side=0;side<2;side++)for(let i=0;i<3;i++)spawnTrooper(side,i===0)}else TrooperCorps.init();
  if(typeof SignatureFX!=='undefined')SignatureFX.ready().catch(()=>{});
  if(typeof EliteMotion!=='undefined'){
    for(const faction of new Set(teams)){
      if(faction==='monarch')continue;
      ShipArt.preload(FactionRegistry.get(faction).carrier.art);EliteMotion.preload(FactionRegistry.get(faction).visuals.rig);
      for(const v of [6,2,3])FigureArt.preloadCrew(FactionRegistry.get(faction).trooper.art,v);
    }
  }
  $('main').classList.add('hide');selection=null;drawer=false;hidePanels();cam=defaultBattleCamera();$('readyBtn').disabled=false;audio('deploy');updateHUD();}
function fieldSize(scene=state){
  return scene?.boardSize??10;
}
function makeStage(n,training=false){return seasonMap(n,training)}
function shuffle(a,random=Math.random){for(let i=a.length-1;i>0;i--){let j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}}function draw(side){let hand=side===0?state.hand:state.enemyHand,lib=side===0?state.library:state.enemyLibrary;if(hand.length<3&&lib.length)hand.push(lib.shift())};
// The opening axis sets the work tiles once. Swapping seats or moving
// a carrier never rotates the deposits, terrain or established work tiles.
function mineWorkTiles(mines,stageId,openingSite=0){
  const pattern=[
    'HNS','HNS','VEW','VNS','VNS',
    'VNS','VNS','VNS','VNS','VNS',
    'HNS','VWE','HEW','VNS','VNS',
    'HEW','HEW','VNS','HNS','HEW'
  ][stageId-1]||'HNS';
  const offsets={N:[0,-1],S:[0,1],W:[-1,0],E:[1,0]};
  // Run the work tiles across the opening axis in the central contests
  // and in Grove 2 and Basin 2, where the former second route was 6–8 steps.
  const mission=missionNumber(stageId);
  const cross=mission===3||mission===4||stageId===12||stageId===17;
  const center=cross?(openingSite%2?'NS':'WE'):(pattern[0]==='H'?'WE':'NS');
  return mines.map(([x,y],i)=>{
    const dirs=i===0?center:
      openingSite%2?(x<fieldSize()/2?'W':'E'):(y<fieldSize()/2?'N':'S');
    return [...dirs].map(d=>({x:x+offsets[d][0],y:y+offsets[d][1]}));
  });
}
// Mining is local to a marked tile. Travelling, hauling and opposing
// crews never slow it down. The map reports the busiest tile of each mine.
function mineTileFactor(match,side,index,tile){
  let working=0;
  for(const t of match.troops){
    if(t.hp>0&&t.side===side&&t.mine===index&&t.mode==='mining'&&t.x===tile.x&&t.y===tile.y)working++;
  }
  const excess=Math.max(0,working-3);
  return 1/(1+excess*match.economy.mineCrowdingPercent/100);
}
function mineLoad(match,side,index){
  const faces=match.mineFaces[index],capacity=faces.length;
  let assigned=0,factor=1;
  if(match.mineSelection[side][index]){
    for(const t of match.troops)if(t.hp>0&&t.side===side&&t.mine===index&&(!t.members||t.role==='mining'))assigned++;
    if(assigned>3)for(const p of faces)factor=Math.min(factor,mineTileFactor(match,side,index,p));
  }
  return {assigned,capacity,factor,loss:Math.round(100*(1-factor))};
}
function activeTroops(side){return state.troops.filter(t=>t.side===side&&t.hp>0)}
// Keep miners already at work whenever the new quotas allow it. Returning haulers
// reserve their next mine here and still finish their current delivery.
function distributeTroopers(side){
  if(state.corps)return TrooperCorps.allocate(side,'mining');
  const crew=activeTroops(side);
  const open=state.mines.map((_,i)=>i).filter(i=>state.mineSelection[side][i]);
  if(!open.length){
    for(const t of crew){t.mine=null;t.face=null;if(t.mode==='mining'){t.mode='to';t.progress=0}}
    return;
  }
  const groups=new Map(open.map(i=>[i,[]])),pending=[];
  for(const t of crew){
    const group=groups.get(t.mine);
    if(group)group.push(t);else pending.push(t);
  }
  const base=Math.floor(crew.length/open.length),extra=crew.length%open.length;
  const ranked=open.slice().sort((a,b)=>groups.get(b).length-groups.get(a).length||a-b);
  const vacancies=[];
  for(const [rank,i] of ranked.entries()){
    const group=groups.get(i),quota=base+Number(rank<extra);
    group.sort((a,b)=>Number(b.mode==='mining')-Number(a.mode==='mining')||b.progress-a.progress||
      Number(a.mode==='back')-Number(b.mode==='back')||a.serial-b.serial);
    pending.push(...group.slice(quota));
    for(let n=group.length;n<quota;n++)vacancies.push(i);
  }
  pending.sort((a,b)=>a.serial-b.serial);
  for(const t of pending){
    const nearest=vacancies.reduce((best,i)=>{
      const steps=k=>oreDistance('access'+k,state.mineFaces[k])[cellKey(t)];
      const a=steps(i),b=steps(best);
      return a>=0&&(b<0||a<b)?i:best;
    });
    vacancies.splice(vacancies.indexOf(nearest),1);t.mine=nearest;t.face=null;
    if(t.mode==='mining'){t.progress=0;t.mode='to'}
  }
}
function mineDistancesFromDock(side){
  const distance=buildOreDistances(border(state.site[side]));
  return state.mines.map((_,i)=>{
    let best=Infinity;
    for(const p of state.mineFaces[i]){
      if(!valid(p.x,p.y))continue;
      const steps=distance[cellKey(p)];
      if(steps>=0)best=Math.min(best,steps);
    }
    return best;
  });
}
function initialMineRoutes(side){
  // Index 0 is the contested large mine. Open it automatically only if
  // every small mine is unreachable. Manual and later AI orders stay free.
  const steps=mineDistancesFromDock(side);
  const small=Math.min(...steps.slice(1));
  const target=Number.isFinite(small)?steps.indexOf(small,1):0;
  return steps.map((n,i)=>i===target&&Number.isFinite(n));
}
function setMineRoute(side,i,on){
  if(state.corps)return TrooperCorps.order(side,'mining','target',i,on);
  if(state.settlingCommand)return;
  if(!state.mines[i]||state.mineSelection[side][i]===on)return;
  state.mineSelection[side][i]=on;
  for(const t of activeTroops(side))if(t.mode==='mining'){
    t.mode='to';t.progress=0;t.workRate=0;delete t.chippedAt;
  }
  distributeTroopers(side);
}
function troopCapacity(side){
  if(state.corps)return TrooperCorps.info(side,'mining').cap;return state.economy.capacity[state.upgrades[side][2]]}
function spawnTrooper(side,foreman=false){
  if(state.corps)return false;
  const living=activeTroops(side);
  if(living.length>=troopCapacity(side))return false;
  const berths=border(state.site[side]).filter(p=>valid(p.x,p.y));
  if(!berths.length)return false;
  const smallFaces=state.mineFaces?.slice(1).flat()||[];
  const approach=p=>Math.min(...smallFaces.map(face=>dist(p,face)));
  if(approach(berths[0])>approach(berths.at(-1)))berths.reverse();
  const serial=state.spawns[side]++,tile=berths[serial%berths.length];
  const lanes=new Set(living.map(t=>t.lane));
  let lane=0;while(lanes.has(lane))lane++;
  const maxhp=35+state.upgrades[side][0]*state.economy.trooperCombat.hpPerLevel;
  state.troops.push({side,serial,foreman,...tile,ix:tile.x,iy:tile.y,lane,variant:(serial+1)%7,hp:maxhp,maxhp,
    carry:0,progress:0,mode:'to',mine:null,move:0,hit:0});
  distributeTroopers(side);
  return true;
}
function replenishCrew(lostSides){
  if(state.corps)return TrooperCorps.replenish(lostSides);
  if(!lostSides.size)return;
  const deadChiefs=new Set(state.troops.filter(t=>t.foreman&&t.hp<=0).map(t=>t.side));
  state.troops=state.troops.filter(t=>t.hp>0);
  for(const side of lostSides){
    if(deadChiefs.has(side)&&state.carrierHP[side]>0&&!activeTroops(side).some(t=>t.foreman)
      &&spawnTrooper(side,true))continue;
    distributeTroopers(side);
  }
  if(state.mineWorkers)countMineWorkers();
}
function produceTrooper(side){
  if(state.corps)return TrooperCorps.order(side,'mining','buy');
  if(state?.phase!=='command')return false;
  if(!canManageField()||state.corium[side]<state.economy.recruitCost||!spawnTrooper(side))return false;
  spendCorium(side,state.economy.recruitCost,0);
  return true;
}
function cssPortrait(id){return PortraitArt.style(id)}
function hidePanels(){pointer.preview=null;if(selection)selection.mode=null;selection=null;drawer=false;$('drawer').classList.remove('open');$('modal').classList.remove('open');popup='';selectedTag=null}function showDrawer(){if(!canManageField())return;hidePanels();drawer=true;selection=null;uiSound('open');$('drawer').classList.add('open');renderDrawer()}
let lastSlots='';
function canManageField(){
  return !!state && !state.pause && !state.settlingCommand && (state.phase==='command'||state.phase==='action');
}
function isBaseCell(side,t){
  return t && valid(t.x,t.y) && border(state.site[side]).some(p=>dist(p,t)===0);
}
const carrierTransitSeconds=1.2;
function dockedSite(scene,side){
  const leg=scene.voyages?.[side];
  return leg&&scene.elapsed+1e-8<leg.at+carrierTransitSeconds?null:scene.site[side];
}
function berthProtection(u){return dockedSite(state,u.side)!=null&&inHomeBerth(u)}
function baseImmune(u){return !u.id&&berthProtection(u)}
function orderSite(side){
  if(state.phase==='command'){
    const trip=state.events?.filter(e=>e.type==='carrier'&&e.side===side).at(-1);
    if(trip)return trip.site;
  }
  return state.site[side];
}
function inOrderBerth(u,position=u){
  return inHomeBerth(u,position,orderSite(u.side));
}
function inHomeBerth(u,position=u,site=state.site[u.side]){
  const {x,y}=position;
  const n=fieldSize(),lo=n/2-2,hi=n/2+1;
  return site===0||site===2?(y===(site===0?n-1:0)&&x>=lo&&x<=hi):(x===(site===1?n-1:0)&&y>=lo&&y<=hi);
}
function canRedeploy(side,id){return !TrooperCorps.fallen(side,id)&&(state.redeployRound[side][id]||0)<=state.round}
function spendCorium(side,amount,kind){
  if(state.matchMode==='campaign'&&kind>=0&&kind<4){
    const ledger=state.spending250??=[[0,0,0,0],[0,0,0,0]];
    ledger[side][kind]+=amount;
  }
  state.corium[side]-=amount;
  state.coriumSpent[side]+=amount;
}
function deployCost(side,id){return unitById(id).cost}
function recallRemaining(cp){return Math.max(0,(state.withdrawals[cp.side][cp.id]?.nextRound||0)-state.round)}
function deploymentCell(side,t){
  return isBaseCell(side,t) &&
    !state.captains.some(cp=>cp.live && dist(cp,t)===0);
}
const CoriumLead=globalThis.CoriumLead=(function installOpeningRules(){
  const doctrine={
    '수호':['전열 고정','경계 방어력 +7%p','defense',.07,()=>true],
    '돌격':['선봉 신호','속도 +7','spd',7,()=>true],
    '화력':['일제 사격','공격력 +5%','atk',.05,()=>true],
    '저격':['정밀 관측','사거리 2 이상 공격력 +8%','atk',.08,u=>u.rng>=2],
    '제어':['근접 봉쇄','사거리 1 속도 +11','spd',11,u=>u.rng===1],
    '지원':['의무 지원','받는 회복량 +20%','heal',.2,()=>true]
  };
  const describe=id=>{
    const spec=doctrine[unitById(id)?.role];
    return spec?{name:spec[0],text:'첫 출격부터 2라운드 · 다른 아군 엘리트 '+spec[1]}:null;
  };
  function start(u){
    if(!u.isSquadCaptain||!['campaign','arena'].includes(state.matchMode))return;
    const c=state.commanders[u.side];
    if(c.leadUntil==null){c.leadStart=state.round;c.leadUntil=state.round+1}
  }
  function active(u){
    if(!u?.id||!u.live||!state?.captains?.includes(u))return;
    const c=state.commanders?.[u.side];
    if(!c||!(c.leadStart<=state.round&&c.leadUntil>=state.round)||u.id===c.id)return;
    const spec=doctrine[unitById(c.id)?.role];
    return spec?.[4](u)?spec:null;
  }
  function bonus(u,stat,sources){
    if(!['defense','spd','atk','heal'].includes(stat))return 0;
    const spec=active(u);
    if(!spec||spec[2]!==stat)return 0;
    const delta=stat==='atk'?u.atk*spec[3]:spec[3];
    if(sources)sources.push({id:spec[0],delta});
    return delta;
  }
  return Object.freeze({start,describe,active,bonus});
})();
function waitingForCommand(u){
  return !!u&&state.phase==='action'&&u.waitingRound===state.round;
}
function canDeployNow(side){
  return canManageField()&&state.winner===null&&(state.phase==='command'?!state.ready[side]:!!state.corps);
}
function deployElite(side,id,t){
  if(!canDeployNow(side))return false;
  const hand=side===0?state.hand:state.enemyHand, index=hand.indexOf(id);
  if(index<0 || !canRedeploy(side,id) || !deploymentCell(side,t) || state.captains.filter(cp=>cp.live&&cp.side===side).length>=3)return false;
  const cost=deployCost(side,id);
  if(state.corium[side]<cost)return false;
  const cp=makeCaptain(id,side,t.x,t.y);cp.deploymentCost=cost;
  if(state.phase==='action'){
    cp.waitingRound=state.round;cp.commands=[];cp.actionIndex=0;
    cp.autoMoveLeft=cp.autoShotsLeft=0;
    cp.motion=motionPlan(cp);cp.motion.fireBudget=0;
  }
  if(state.tacticalStats){const a=state.tacticalStats.sides[side];a.spent+=cost;a.deployments.push(id);}
cp.isSquadCaptain=state.squadIds[side][0]===id;CaptainOrders.deployed(cp);CoriumLead.start(cp);
  spendCorium(side,cost,1);hand.splice(index,1);state.captains.push(cp);if(cp.faction==='monarch')Succession.deployed(cp);
  state.formationDirty=true;if(state.phase==='command'){cp.awaitLaunch=true;cp.entryAt=state.elapsed-3}else cp.entryAt=state.hatchAt[side]=state.elapsed;
  state.boarders=state.boarders.filter(u=>u.side!==side||u.id!==id);
  audio('deploy',cp);queueMotionCue(({union:.58,black_comet:.58,astra:.58,monarch:.38})[cp.faction]??.45,'landing',cp,side,'deploy');
  if(side===0){hidePanels();toast(cp.name+(waitingForCommand(cp)?' 출격 · 다음 커맨드부터 명령 가능':' 출격'));updateHUD()}
  return true;
}
const cellKey=p=>p.y*fieldSize()+p.x;
function canPlan(cp){
  return canManageField() && state.phase==='command' && cp.live && !state.ready[cp.side];
}
function canPlanCarrier(side=0){
  if(!canManageField()||state.winner!==null||state.carrierHP[side]<=0)return false;
  if(!state.corps)return state.phase==='command'&&!state.ready[side];
  return (state.phase==='action'||!state.ready[side])&&dockedSite(state,side)!=null;
}
function sailDuringAction(side,site){
  if((side!==0&&side!==1)||state.phase!=='action'||!canPlanCarrier(side)||
     !Number.isInteger(site)||site<0||site>3||state.site.includes(site)||
     Math.abs(site-state.site[side])%2!==1)return false;
  startCarrierVoyage({side,site});
  state.nextFrontAt=0;
  state.formationDirty=true;
  return true;
}
function canReadySide(side){
  return (side===0||side===1)&&canToggleReady()&&state.matchMode!=='tutorial'&&
    state.left>1e-8&&state.carrierHP.every(n=>n>0)&&state.corium.every(n=>n<CFG.goal);
}
function readySide(side,cancel=false){
  if(typeof cancel!=='boolean'||!canReadySide(side)||state.ready[side]!==cancel)return false;
  // An acknowledgement is a fixed intent, not a toggle. A duplicate click
  // or retransmit cannot unlock the orders someone has just committed.
  state.ready[side]=!cancel;
  if(state.ready[0]&&state.ready[1])phaseAction();
  return true;
}
function canToggleReady(){
  return canManageField()&&state.phase==='command'&&state.winner===null;
}
function manifestFallen(side,id){
  return TrooperCorps.fallen(side,id);
}
// Each path excludes its origin. Planning, overlays and step resolution use the same cells.
function movementRoutes(cp,allowFriendlyTransit=true){
  const enemies=new Set(),occupied=new Set();
  for(const u of state.captains){
    if(!u.live||u===cp)continue;
    if(u.side!==cp.side||RolePassives.suppressed(u)||CoriumEnergy.enabled()&&['guard','attack'].includes(u.order?.kind)){enemies.add(cellKey(u));occupied.add(cellKey(u))}
    else if(!u.route.length)occupied.add(cellKey(u));
  }
  const routes=reachable(occupied);
  // A second plan can move the friendly occupant before this route needs the tile.
  if(allowFriendlyTransit&&occupied.size!==enemies.size)for(const [k,path] of reachable(enemies))if(!routes.has(k))routes.set(k,path);
  return routes;

  function reachable(blockers){
    const origin=plannedOrigin(cp,'move');
    const found=new Map([[cellKey(origin),[]]]),queue=[origin],movement=Math.floor(FieldAbilities.stat(cp,'mov'));
    for(let i=0;i<queue.length;i++){
      const at=queue[i],path=found.get(cellKey(at));
      if(path.length>=movement)continue;
      const next=neighbors(at.x,at.y);
      if(state.site[cp.side]>=2)next.reverse();
      for(const tile of next){
        const k=cellKey(tile);
        if(!valid(tile.x,tile.y)||blockers.has(k)||found.has(k))continue;
        found.set(k,[...path,tile]);queue.push(tile);
      }
    }
    return found;
  }
}
// Keep the order list on the deployed elite. A confirmed target creates one slot.
function recordCommand(cp,key,siege=false){
  if(!siege&&CoriumEnergy.enabled()&&state.phase==='command'&&['move','attack','guard'].includes(key)){
    // Validate the next order before committing. A bad target never erases the old one.
    if(key!=='move'){cp.route=[];cp.holdOrdered=false}
    if(key!=='attack'){cp.order=null;cp.pursuitAim=null;cp.pursuitMark=null}
    cp.commands=(cp.commands||[]).filter(k=>k===key||key==='move'&&k==='withdraw');
    cp.skillTargets={};
  }
  const keys=cp.commands??=[];
  if(!keys.includes(key)){
    // Boarding is terminal: new field orders must execute before it.
    const terminal=keys.indexOf('withdraw');
    if(terminal>=0&&key!=='withdraw')keys.splice(terminal,0,key);else keys.push(key);
  }
  if(typeof Feedback!=='undefined')Feedback.order(cp,'queue',key);
}
function cancelCommand(cp,key){
  const index=cp.commands?.indexOf(key)??-1;
  cp.commands=(cp.commands||[]).filter(k=>k!==key);
  if(typeof Feedback!=='undefined')Feedback.order(cp,'cancel',key);
  if(key==='move'){cp.route=[];cp.holdOrdered=false}
  else if(key==='attack'||key==='guard'){
    cp.order=null;cp.pursuitAim=null;cp.pursuitMark=null;
  }
  else if(cp.skillTargets)delete cp.skillTargets[key];
  if(state.phase!=='command'||index<0||key==='withdraw')return [];
  const moved=key==='move'||key.startsWith('skill/')&&changesPlannedPosition(FieldAbilities.skillFor(cp,key.slice(6))?.effect);
  const dropped=moved?reviewFollowingOrders(cp,index):[];
  revalidateWithdrawal(cp);
  return dropped;
}
function plannedOrigin(cp,key){
  if(CoriumEnergy.enabled()&&state.phase==='command'&&key!=='withdraw')return cp;
  let pos=cp;
  const keys=cp.commands||[],start=state.phase==='action'?(cp.actionIndex||0):0;
  for(const k of keys.slice(start)){
    if(k===key)break;
    if(k==='move')pos=cp.route.at(-1)||pos;
    else if(k.startsWith('skill/')){
      const target=cp.skillTargets?.[k],effect=FieldAbilities.skillFor(cp,k.slice(6))?.effect;
      if(target&&changesPlannedPosition(effect))pos=effect==='heist'?SeasonActives.landing(effect,pos,target):target;
    }
  }
  return pos;
}
function planMove(cp,tile){
  if(!canPlan(cp)||!valid(tile.x,tile.y))return false;
  const route=movementRoutes(cp).get(cellKey(tile));
  if(!route)return false;
  if(cp.order?.kind==='guard')cancelCommand(cp,'guard');
  recordCommand(cp,'move');cp.route=route;cp.holdOrdered=!route.length;
  reviewFollowingOrders(cp,cp.commands.indexOf('move')+1);
  revalidateWithdrawal(cp);
  return true;
}
function hasFieldOrder(cp){
  return Boolean(cp.ultimatePlan||cp.holdOrdered||cp.route.length||cp.order||cp.commands?.some(k=>k==='withdraw'||k.startsWith('skill/')));
}
function attackDistance(a,b){return Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y))}
function canBypassCover(shooter,target){
  return shooter?.role==='저격'&&valid(target.x,target.y);
}
function basicAttackSight(a,b,rock=false,contact=null,shooter=a.planningUnit??(a.id?a:null),intended=null){
  if(!rock&&canBypassCover(shooter,b))return true;
  return lineOfSight(a,b,rock,contact,shooter,intended);
}
function attackCells(origin,range,shooter=null,sight=lineOfSight){
  const cells=[],radius=Math.floor(range);
  for(let y=Math.max(0,origin.y-radius);y<=Math.min(fieldSize()-1,origin.y+radius);y++)
    for(let x=Math.max(0,origin.x-radius);x<=Math.min(fieldSize()-1,origin.x+radius);x++)if(sight(origin,{x,y},false,null,shooter))cells.push({x,y});
  return cells;
}
// Basic fire has its own footprint. Skills and area effects retain attackCells.
function basicAttackInRange(origin,target,range){
  const dx=Math.abs(origin.x-target.x),dy=Math.abs(origin.y-target.y);
  return Math.max(dx,dy)<=range&&(range<=2||dx===0||dy===0);
}
function basicAttackCells(origin,range,shooter=origin){return attackCells(origin,range,shooter,basicAttackSight).filter(p=>basicAttackInRange(origin,p,range))}
// A selected guard command previews precisely its eight-way line-of-sight footprint.
function guardPreview(cp){return !cp?.live?[]:attackCells(cp,1).filter(p=>attackDistance(cp,p)===1)}
// A single attack origin, derived only from orders committed before the attack slot.
function attackOrigin(cp){return plannedOrigin(cp,'attack')}
function attackPreview(cp){
  const origin=attackOrigin(cp),range=FieldAbilities.stat(cp,'rng');
  return {origin,cells:basicAttackCells(origin,range,cp),rocks:state.environment.rocks.filter(p=>basicAttackInRange(origin,p,range)&&lineOfSight(origin,p,true,null,cp))};
}
function targetAlive(u){return u.id?u.live:u.hp>0}
// Integer midpoint crossings keep sight symmetric, including exact corner ties.
function lineOfSight(a,b,rockEndpoint=false,contact=null,shooter=a.planningUnit??(a.id?a:null),intended=null,hull=false){
  const endpointValid=hull||valid(b.x,b.y)||rockEndpoint&&RegionEnvironment.rockAt(b);
  if(!endpointValid&&!contact)return false;
  const dx=Math.abs(b.x-a.x),dy=Math.abs(b.y-a.y);
  const sx=Math.sign(b.x-a.x),sy=Math.sign(b.y-a.y);
  let x=a.x,y=a.y,ix=0,iy=0;
  while(ix<dx||iy<dy){
    const cross=(2*ix+1)*dy-(2*iy+1)*dx;
    if(!cross){
      if(sightWall(x+sx,y)&&sightWall(x,y+sy)){
        if(contact)Object.assign(contact,{x:x+sx*.5,y:y+sy*.5});return false;
      }
      x+=sx;y+=sy;ix++;iy++;
    }else if(cross<0){x+=sx;ix++}else{y+=sy;iy++}
    // Both teams can screen a shot. Neither endpoint, a trooper, nor
    // the shooter still standing at its pre-move location is a screen.
    const end=x===b.x&&y===b.y;
    if((sightWall(x,y)&&!(rockEndpoint&&end))||
       (!end&&shooter&&state.captains.some(u=>u.live&&u!==shooter&&u!==intended&&u.x===x&&u.y===y))){
      if(contact)Object.assign(contact,{x,y});return false;
    }
  }
  return !!endpointValid;
}
function tilePosition(u){return {x:u.x,y:u.y}}
function foeAt(cp,to){
  const elite=state.captains.find(u=>u.live&&u.side!==cp.side&&dist(u,to)===0);
  if(elite)return elite;
  let choice=null;
  for(const t of state.troops){
    if(t.hp<=0||t.side===cp.side||dist(t,to))continue;
    if(!choice||t.carry>choice.carry||t.carry===choice.carry&&t.serial<choice.serial)choice=t;
  }
  return choice;
}
function sightWall(x,y){
  return x>=0&&x<fieldSize()&&y>=0&&y<fieldSize()&&blocked(x,y);
}
const hullCells=[0,1,2,3].map(site=>border(site).map(({x,y})=>({
  x:x+(site===1?1:site===3?-1:0),y:y+(site===0?1:site===2?-1:0)
})));
function carrierAim(cp,side,origin=attackOrigin(cp)){
  const site=dockedSite(state,side);
  if(!cp.live||side!==1-cp.side||site==null)return null;
  const range=FieldAbilities.stat(cp,'rng');
  let closest=null,distance=Infinity;
  for(const p of hullCells[site]){
    if(!basicAttackInRange(origin,p,range)||dist(origin,p)>=distance)continue;
    if(cp.role!=='저격'&&!lineOfSight(origin,p,false,null,cp,null,true))continue;
    closest=p;distance=dist(origin,p);
  }
  return closest&&tilePosition(closest);
}
function siegeOrigin785(){return null}
function planHullAttack(cp){
  if(!canPlan(cp))return false;
  const side=1-cp.side,to=carrierAim(cp,side,attackOrigin(cp));
  if(!to)return false;
  if(cp.order?.kind==='guard')cancelCommand(cp,'guard');
  recordCommand(cp,'attack');
  cp.pursuitMark=null;cp.pursuitAim=null;
  cp.order={kind:'attack',structure:'carrier',side,to,site:state.site[side],expected:tilePosition(attackOrigin(cp))};
  return true;
}
function changesPlannedPosition(effect){
  return effect==='backstep'||effect==='dash'||effect==='swap'||effect==='heist'||effect==='breakthrough';
}
function canReserveAttack(cp,origin,to,rock){
  return basicAttackInRange(origin,to,FieldAbilities.stat(cp,'rng'))&&basicAttackSight(origin,to,rock,null,cp);
}
function reviewBerthOrders(cp){
  // Only revisit rules affected by a berth change. A prior move or dash
  // may already have taken the shooter out of the new base at this slot.
  const labels=[],boarding=cp.commands?.includes('withdraw');
  for(const key of cp.commands?.slice()||[]){
    let label='';
    // A voyage never cancels a reserved shot or guard order.
    if(key.startsWith('skill/')){
      const id=key.slice(6),skill=FieldAbilities.skillFor(cp,id);
      if(FieldAbilities.status(cp,id,true).name==='BASE LOCKED'||
        (['backstep','snare'].includes(skill?.effect)&&
         (inOrderBerth(cp,cp.skillTargets[key])||inOrderBerth({side:1-cp.side},cp.skillTargets[key])))||
        (['wall','standard','evac'].includes(skill?.effect)&&inOrderBerth(cp,cp.skillTargets[key])))label=skill.name;
    }
    if(label){cancelCommand(cp,key);labels.push(label)}
  }
  revalidateWithdrawal(cp);
  if(boarding&&!cp.commands.includes('withdraw'))labels.push('철수');
  return labels;
}
function reviewFollowingOrders(cp,index){
  // Replay only the suffix against its retained prefix. Each validator sees
  // the position before its slot, never a later move or an already queued skill.
  const dropped=[];
  for(const key of cp.commands.splice(index)){
    let legal=true;
    if(key==='move'&&cp.route.length){
      const route=movementRoutes(cp).get(cellKey(cp.route.at(-1)));
      legal=!!route;
      if(legal){cp.route=route;cp.holdOrdered=!route.length}
    }else if(key.startsWith('skill/')){
      legal=FieldAbilities.valid(cp.side,cp,cp.skillTargets[key],key.slice(6),true);
    }else if(key==='attack'){
      const order=cp.order,origin=attackOrigin(cp);
      if(order.structure==='carrier'){
        if(order.siegeRound!=null){cancelCommand(cp,key);dropped.push(key);continue}
        const aim=carrierAim(cp,order.side,origin);
        legal=!!aim&&order.site===state.site[order.side];
        if(legal)order.to=aim;
      }else{
        // Keep the original tile and occupant metadata, even on predictions.
        legal=canReserveAttack(cp,origin,order.to,order.structure==='rock');
      }
      if(legal)order.expected=tilePosition(origin);
    }
    if(legal)cp.commands.push(key);
    else{cancelCommand(cp,key);dropped.push(key)}
  }
  return dropped;
}
function planAttack(cp,tile,target=null){
  if(!canPlan(cp)||target&&(!targetAlive(target)||target.side===cp.side))return false;
  const to=tilePosition(target||tile),origin=attackOrigin(cp);
  const rock=!target&&RegionEnvironment.rockAt(to);
  if(!canReserveAttack(cp,origin,to,!!rock))return false;
  if(cp.order?.kind==='guard')cancelCommand(cp,'guard');
  recordCommand(cp,'attack');
  if(rock){
    cp.pursuitMark=null;cp.pursuitAim=null;cp.order={kind:'attack',structure:'rock',to,expected:tilePosition(origin)};return true;
  }
  const occupant=foeAt(cp,to);
  cp.pursuitMark=cp.role==='돌격'?occupant:null;cp.pursuitAim=null;
  cp.order={kind:'attack',to,originalId:occupant?.id||null,originalDeployment:occupant?.deployment,originalSerial:occupant?.serial,
    occupied:Boolean(occupant),expected:tilePosition(origin)};
  return true;
}
function planGuard(cp){
  if(!canPlan(cp))return false;
  for(const key of [...(cp.commands||[])])cancelCommand(cp,key);
  cancelCommand(cp,'move');cancelCommand(cp,'attack');recordCommand(cp,'guard');cp.order={kind:'guard'};return true;
}
function plannedWithdrawalBase(cp){
  if(!cp.commands?.includes('move')||!cp.route.length)return false;
  const site=orderSite(cp.side);
  const endpoint=cp.route.at(-1),origin=plannedOrigin(cp,'withdraw');
  const atBase=p=>valid(p.x,p.y)&&border(site).some(t=>!dist(t,p));
  return atBase(endpoint)&&atBase(origin);
}
function revalidateWithdrawal(cp){
  if(!cp.commands?.includes('withdraw')||plannedWithdrawalBase(cp))return false;
  cancelCommand(cp,'withdraw');
  return true;
}
function canQueueWithdraw(cp){
  return canPlan(cp)&&state.captains.includes(cp)&&!recallRemaining(cp)&&plannedWithdrawalBase(cp);
}
function planWithdraw(cp){
  if(!canQueueWithdraw(cp))return false;
  recordCommand(cp,'withdraw');return true;
}
function canWithdraw(cp){
  if(waitingForCommand(cp))return false;
  return canManageField() && cp?.live && state.captains.includes(cp) && !recallRemaining(cp) && berthProtection(cp) && (state.phase!=='command'||!state.ready[cp.side]);
}
function resolveQueuedWithdrawals(){
  if(state.phase!=='action'||state.winner!==null)return;
  // Settle all simultaneous damage before taking a unit off the board. A
  // blocked route, forced displacement or carrier relocation cannot teleport it.
  for(const cp of state.captains.slice().sort((a,b)=>a.deployment-b.deployment)){
    if(!cp.live||currentCommand(cp)!=='withdraw')continue;
    if(cp.stepAt!=null&&state.elapsed+1e-8<cp.stepAt+cp.stepDuration)continue;
    if(cp.actionAt==null){cp.actionAt=state.time;if(typeof Feedback!=='undefined')Feedback.order(cp,'dispatch','withdraw')}
    const m=cp.motion;
    if(m?.arrived&&!m.failure&&dockedSite(state,cp.side)==null)continue;
    const permitted=m?.arrived&&!m.failure&&m.goal&&!dist(cp,m.goal)&&canWithdraw(cp);
    finishCommand(cp);
    if(permitted)withdrawElite(cp.side,cp);
    else motionNote(cp,'철수 불가');
  }
}
function withdrawElite(side,cp){
  if(cp?.side!==side||!canWithdraw(cp))return false;
  const hand=side===0?state.hand:state.enemyHand,library=side===0?state.library:state.enemyLibrary;
  if(hand.length>=3)library.unshift(hand.shift());
  hand.push(cp.id);
  state.withdrawals[side][cp.id]={nextRound:state.round+CFG.recallRounds};
  if(state.phase==='command')state.redeployRound[side][cp.id]=state.round+1;
  cp.live=false;cp.route=[];cp.order=null;cp.mode=null;cp.windup=null;
  cp.ultimatePlan=null;
  cp.removedAt=cp.boardAt=state.elapsed;
  state.formationDirty=true;state.boarders.push(cp);state.hatchAt[side]=state.elapsed;
  state.castQueue=state.castQueue.filter(r=>r.unit!==cp&&r.target!==cp);
  audio('return/'+cp.faction,cp);queueMotionCue(.53,'boarding',cp,side);
  return true;
}
// Individual regions can be entered in any order. Only the AI-controlled
// campaign seat uses these plans. Ordinary mirrored LAB runs keep their policy.
const campaignProfiles=[
  {level:1, escorts:1, crew:4,  review:0, accuracy:.53},
  {level:3, escorts:1, crew:3,  review:0, accuracy:.63},
  {level:5, escorts:2, crew:3,  review:4, accuracy:.76},
  {level:7, escorts:2, crew:5,  review:2, accuracy:.89},
  {level:10,escorts:2, crew:8,  review:1, accuracy:1}
];
function campaignProfile(){
  return StoryOrders.profile(campaignProfiles[missionNumber(state.stageId)-1]);
}
function campaignLevel(){return campaignProfile().level}
function campaignSeat(side){
  return side===1&&state.matchMode==='campaign'&&state.campaignDifficulty;
}
function undefendedCampaignDock(){
  return campaignSeat(1)&&campaignLevel()>=5&&!state.captains.some(u=>u.live&&u.side===0);
}
// Evaluate occupied cells only. Do not inspect hostile commands, hand,
// planned destinations, planned carrier orders or selected mining switches.
function assessCampaign(){
  const profile=campaignProfile(),level=profile.level;
  const enemies=state.captains.filter(u=>u.live&&u.side===0);
  const home=border(state.site[1]);
  const threat=level>=7&&enemies.some(u=>home.some(t=>attackDistance(u,t)<=2));
  const finish=level===10&&state.carrierHP[0]<=state.carrierMaxHP*.25;
  const raid=state.round>=3&&(undefendedCampaignDock()||finish&&!threat);
  const bank=state.round>3&&!raid&&!threat&&state.corium[1]>=CFG.goal*(!profile.mission&&level>=7 ? .65 : .82);
  const mode=threat?'defend':raid?'raid':bank?'bank':level>=5?'contest':'gather';
  const distances=mineDistancesFromDock(1);
  const lanes=state.mineFaces.map((faces,i)=>{
    const near=u=>Math.min(...faces.map(p=>attackDistance(u,p)));
    const risk=enemies.reduce((sum,u)=>sum+Math.max(0,3-near(u)),0);
    const blocked=faces.every(p=>enemies.some(u=>!dist(u,p)));
    const cargo=activeTroops(0).filter(u=>near(u)<=1).length;
    const resonance=state.environment.kind==='vein'&&i===state.environment.current;
    const yieldRate=coriumMineYield(i)*(resonance?state.environment.rules.multiplier:1);
    const value=yieldRate/(5+1.44*distances[i]);
    const penalty=level>=5?(blocked?10:risk*.32):0;
    return {i,risk,blocked,cargo,distance:distances[i],score:value-penalty+(state.mineSelection[1][i] ? .12 : 0)};
  }).filter(m=>Number.isFinite(m.distance));
  const route=lanes.slice().sort((a,b)=>b.score-a.score||a.i-b.i);
  const target=lanes.slice().sort((a,b)=>b.cargo-a.cargo||a.i-b.i)[0];
  return {profile,mode,route,target:target?.cargo?target.i:null};
}
function chooseCampaignRoutes(plan){
  const {profile,route}=plan;
  if(!route.length||profile.level<3)return;
  if(profile.mission){
    if(!StoryOrders.canReroute(plan))return;
  }else{
    if(profile.level===5&&state.round<16)return;
    if(profile.level===7&&state.round<10)return;
  }
  if(profile.level===3){
    if(state.round===20)setMineRoute(1,0,true);
    return;
  }
  const forced=route.some(m=>m.blocked&&state.mineSelection[1][m.i]);
  const resonance=state.environment.kind==='vein'&&(state.round-1)%state.environment.rules.period===0;
  if(state.round!==1&&!resonance&&!(profile.review&&(state.round%profile.review===0||forced)))return;
  // Compare actual transport distance, yield and visible pressure. Keep a
  // second lane for excess crew, but never send miners to a fully held face.
  const picks=[route[0].i];
  if(route[1]&&!route[1].blocked&&(profile.level>=7&&activeTroops(1).length>3||route[0].risk>0))
    picks.push(route[1].i);
  for(const i of picks)setMineRoute(1,i,true);
  for(const m of route)if(!picks.includes(m.i))setMineRoute(1,m.i,false);
}
// Only use visible enemy positions and friendly reservations.
function holdForAlly(cp,partners,opponents){
  if(cp.role!=='수호'||RegionEnvironment.inside(cp))return false;
  const adjacent=partners.filter(a=>attackDistance(cp,a)<=1&&
    attackDistance(cp,a.route?.at(-1)||a)<=1&&a.role!=='수호');
  if(!adjacent.length)return false;
  const defense=FieldAbilities.stat(cp,'defense');
  let threat=0;
  for(const e of opponents){
    const range=FieldAbilities.stat(e,'rng'); // Docked enemies can fire too.
    const sees=u=>basicAttackInRange(e,u,range)&&lineOfSight(e,u);
    if(!sees(cp))continue;
    const covered=adjacent.filter(sees);
    if(!covered.length)continue;
    const urgent=covered.some(a=>a.curhp<=a.hp*.55||['지원','저격','화력'].includes(a.role));
    threat+=FieldAbilities.stat(e,'atk')*(urgent?1.4:1);
  }
  return threat>0&&(threat*defense>=cp.atk*.48||threat>=cp.curhp);
}
function fieldPreference(cp,partners,opponents,miners){
  const aim=v=>v.route?.at(-1)||v;
  if(cp.faction==='union'){
    const shared=new Set(opponents.filter(t=>!baseImmune(t)&&partners.some(v=>{
      const p=aim(v);
      return basicAttackInRange(p,t,FieldAbilities.stat(v,'rng'))&&
        basicAttackSight(p,t,false,null,v,t);
    })));
    return (at,attack)=>shared.has(attack?.target) ? .55 : 0;
  }
  if(cp.faction==='black_comet'){
    const loaded=miners.filter(t=>t.carry>0&&!t.raided);
    return (at,attack,exposed)=>!loaded.length||exposed>1?0:
      attack?.kind==='suppress'&&loaded.some(t=>!dist(attack.to,t)) ? .85 :
      !attack&&loaded.some(t=>dist(t,at)<dist(t,cp)) ? .45 : 0;
  }
  if(cp.faction==='astra'){
    const wounded=partners.filter(v=>v.curhp<v.hp*.65);
    return (at,attack,exposed)=>-Math.min(2,exposed)*(1-cp.curhp/cp.hp)+
      Number(exposed<=1&&wounded.some(v=>attackDistance(aim(v),at)===1))*.8;
  }
  if(cp.faction==='monarch'){
    const relay=state.royalMarks.filter(m=>m.side===cp.side&&m.owner!==cp.id&&m.follow&&m.round<=state.round);
    return (at,attack,exposed)=>exposed<=1&&attack?.target&&relay.some(m=>!dist(m,at))?1:0;
  }
  return null;
}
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
          return Number(!!t&&partners.some(u=>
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

function orderEliteAI(cp,interdict=false,plan=null){
  if(state.matchMode==='friend')return;
  const range=FieldAbilities.stat(cp,'rng');
  const strategy=state.strategies[cp.faction];
  const press=cp.faction==='monarch'&&(!campaignSeat(cp.side)||!!state.rival);
  const opponents=state.captains.filter(u=>u.live&&u.side!==cp.side);
  const miners=state.troops.filter(t=>t.hp>0&&t.side!==cp.side&&!baseImmune(t));
  const allies=activeTroops(cp.side);
  const objective=plan?.mode==='contest'&&plan.target!==null?plan.target:plan?.route[0]?.i;
  const mine=state.mines[objective??state.environment.current??(cp.faction==='union'&&state.captains.some(u=>u.live&&u!==cp&&u.side===cp.side)?0:null)??((cp.id.charCodeAt(0)+FactionRegistry.index(cp.id)+1+state.round)%state.mines.length)];
  const mobilizeLead=cp.side===1&&state.corps&&storyBattle()&&!plan?.dockWatch&&
    (state.round===1||state.time<=BATTLE_STEP+1e-8)&&
    !state.captains.some(v=>v.live&&v.side===cp.side&&v.id<cp.id)&&
    !carrierAim(cp,0,cp)&&![...opponents,...miners].some(v=>
      basicAttackInRange(cp,v,range)&&basicAttackSight(cp,v));
  const raid=mobilizeLead&&state.round>1||(plan?plan.mode==='raid':cp.side===1&&state.round>=3&&undefendedCampaignDock());
  const intercept=plan?.mode==='defend'?oreDistance('defend'+state.site[1],border(state.site[1])):null;
  const dock=raid?oreDistance('raid'+state.site[0],border(state.site[0])):null;
  const faces=state.mineFaces[state.mines.indexOf(mine)]||[];
  const mineDistance=oreDistance('access'+state.mines.indexOf(mine),faces);
  const partners=state.captains.filter(u=>u.live&&u!==cp&&u.side===cp.side);
  const crowds=new Map([...opponents,...miners].map(u=>[u,[...opponents,...miners].filter(t=>t!==u&&attackDistance(t,u)<=1).length]));
  function roleValue(foe){
    if(cp.role==='화력')return crowds.get(foe)>.0?2:0;
    if(cp.role==='돌격')return (foe.id?foe.curhp:foe.hp)<cp.atk&&crowds.get(foe)?1.6:0;
    if(cp.role==='제어')return foe.id&&foe.mov>=3&&foe.suppressedRound!==state.round+1?1.5:0;
    return 0;
  }
  function targetValue(foe,at){
  if(state.corps)return 6-TrooperCorps.rank(cp,foe);
    if(cp.role==='저격'&&foe.id){
      const priority=({지원:2.6,저격:2.3,화력:2,제어:1.1})[foe.role]||0;
      return priority+(!lineOfSight(at,foe,false,null,cp)?1:0)+(foe.curhp<=cp.atk?1.3:0)+(1-foe.curhp/foe.hp);
    }
    if(press&&foe.id)return roleValue(foe)+2*(1-foe.curhp/foe.hp)+Number(foe.curhp<=cp.atk);
    const value=roleValue(foe);
    if(cp.role==='돌격'&&foe.curhp<cp.atk)return value+1;
    if(cp.role==='화력'&&crowds.get(foe)&&!opponents.concat(miners).some(t=>t!==foe&&attackDistance(foe,t)<=1&&lineOfSight(foe,t)&&lineOfSight(at,t,false,null,cp)))return 0;
    return value;
  }
  const preference=StageTactics.preference(state,cp,plan,allies,partners,miners,mineDistance)??
    ((!campaignSeat(cp.side)||state.rival)&&!raid&&!intercept&&!plan?.pressure&&!plan?.dockWatch
    ?fieldPreference(cp,partners,opponents,miners):null);
  const reservations=state.captains.filter(u=>u!==cp&&u.live&&u.side===cp.side&&u.route.length);
  const reservedGoals=new Set(reservations.map(u=>cellKey(u.route.at(-1))));
  const reservedPath=new Set(reservations.flatMap(u=>u.route.map(cellKey)));
  const approach=new Map(opponents.map(foe=>[foe,oreDistance('approach'+cellKey(foe)+'/'+range,basicAttackCells(foe,range,cp))]));
  let best=-Infinity,chosen;
  const routes=movementRoutes(cp,false);
  if(plan?.dockWatch)chosen=StoryOrders.coverDock(cp,plan.dockWatch,routes);
  for(const path of chosen?[]:routes.values()){
    const at=path.at(-1)||cp;
    const key=cellKey(at);
    let score=-(mineDistance[key]<0?fieldSize()**2:mineDistance[key])*(plan?.intercept?1.25:.45)-path.length*.08;
    if(intercept&&intercept[key]>=0)score-=Math.max(0,intercept[key]-1)*2;
    if(RegionEnvironment.inside(at))score-=cp.curhp<=state.environment.rules.damage?18:4;
    if(!plan?.intercept && allies.length && (cp.role==='수호'||cp.role==='지원'))score-=Math.min(...allies.map(t=>dist(t,at)))*.55;
    if(cp.role==='수호'||cp.role==='지원'){
      const adjacent=partners.filter(u=>attackDistance(u.route.at(-1)||u,at)<=1);
      if(cp.role==='수호'&&adjacent.some(u=>u.role==='화력'||u.role==='저격'||u.role==='지원'))score+=2.4;
      if(cp.role==='지원'&&adjacent.length)score+=Math.max(...adjacent.map(u=>(1-u.curhp/u.hp)*4));
    }
    if(reservedGoals.has(key))score-=5;
    score-=path.filter(p=>reservedPath.has(cellKey(p))).length*.35;
    const exposed=opponents.filter(e=>basicAttackInRange(e,at,FieldAbilities.stat(e,'rng'))&&basicAttackSight(e,at)).length;
    score-=exposed*(range>1?1.1:.35);
    if(cp.faction==='union'&&partners.length){
      // A guard can cover the gunner's intended position even while the
      // gunner is in transit. Ranged units prefer to finish behind a guard.
      const protectedLine=partners.some(u=>formationNeighbors(u.route?.at(-1)||u,at)&&
        (u.role==='수호'&&cp.rng>=2||cp.role==='수호'&&u.rng>=2));
      if(protectedLine)score+=1.15;
      if((cp.role==='화력'||cp.role==='저격')&&exposed>1)score-=.75;
    }
    if(cp.faction==='monarch'&&path.length){
      // Prefer relay paths that end in a legal attack. Do not reward
      // pointless loops or stepping out into several fields of fire.
      const arriving=opponents.some(u=>basicAttackInRange(at,u,range)&&basicAttackSight(at,u,false,null,cp));
      const inherited=path.some(p=>Succession.active(cp,p));
      if(arriving||mineDistance[key]>=0&&mineDistance[key]<mineDistance[cellKey(cp)])
        score+=(inherited?1.35:path.length>=2?.52:0)*(exposed>1?.25:1);
      if(cp.role==='돌격'&&arriving&&exposed===1)score+=.65;
    }
    if(strategy.formation)score+=strategy.formation*state.captains.filter(u=>u!==cp&&u.live&&u.side===cp.side&&formationNeighbors(u.route?.at(-1)||u,at)).length;
    if(exposed&&dist(cp,at)&&cp.curhp<cp.hp*.55)score+=1.0;
    if(strategy.survival)score-=strategy.survival*(1-cp.curhp/cp.hp)*exposed;
    if(raid&&dock[key]>=0){
      // Favor a legal shot, then a shorter path through the actual terrain.
      // Retain existing hazard, formation and friendly path penalties.
      const aim=carrierAim(cp,0,at);
      score+=aim?18:-3*dock[key];
      if(score>best){best=score;chosen={path,attack:aim?{kind:'carrier',to:aim}:null}}
      continue;
    }
    if(inHomeBerth(cp,at)&&![...opponents,...miners].some(v=>
      basicAttackInRange(at,v,range)&&basicAttackSight(at,v,false,null,cp))){
      // In a prolonged losing standoff, assess the same approach cost on
      // the dock as in the field. No funds, actions or damage are changed.
      if(mobilizeLead)score-=fieldSize()**2;
      if(plan?.breakout&&opponents.length){
        const foe=opponents.slice().sort((a,b)=>attackDistance(a,at)-attackDistance(b,at)||a.curhp-b.curhp||a.id.localeCompare(b.id))[0];
        if(!basicAttackInRange(at,foe,range)||!basicAttackSight(at,foe,false,null,cp)){
          const steps=approach.get(foe)[key];
          score-=Math.max(1,steps<0?fieldSize()**2:steps)*1.3;
        }
      }
      if(score>best){best=score;chosen={path,attack:null}}
      continue;
    }
    // One attack order: score a valid hull shot on its own, retaining
    // terrain, exposure and route costs. Do not add a second target's
    // value or the cost of pursuing it when we will fire on the hull.
    if(press){
      const hull=carrierAim(cp,1-cp.side,at);
      if(hull){
        score+=state.carrierHP[1-cp.side]<2*cp.atk?13:9;
        if(score>best){best=score;chosen={path,attack:{kind:'carrier',to:hull}}}
        continue;
      }
    }
    let attack=null;
    if(opponents.length){
      const ordered=opponents.slice().sort((a,b)=>attackDistance(a,at)-attackDistance(b,at)||a.curhp-b.curhp||a.id.localeCompare(b.id));
      const foe=ordered.filter(e=>basicAttackInRange(at,e,range)&&basicAttackSight(at,e,false,null,cp)).sort((a,b)=>targetValue(b,at)-targetValue(a,at))[0]||ordered[0],gap=attackDistance(at,foe);
      const steps=approach.get(foe)[key];
      const reachable=basicAttackInRange(at,foe,range)&&basicAttackSight(at,foe,false,null,cp);
      if(!reachable)score-=Math.max(1,steps<0?fieldSize()**2:steps)*1.3;
      if(reachable){score+=8+gap*.12+(cp.role==='저격'?Math.min(1.25,targetValue(foe,at)*.4):roleValue(foe));attack={kind:'attack',target:foe}}
    }
    const target=miners.filter(t=>basicAttackInRange(at,t,range)&&basicAttackSight(at,t,false,null,cp)).sort((a,b)=>(state.corps?TrooperCorps.rank(cp,a)-TrooperCorps.rank(cp,b):0)||b.carry-a.carry||roleValue(b)-roleValue(a)||a.hp-b.hp||a.lane-b.lane)[0];
    if(target && (plan?.pressure || !attack || state.corps&&attack.target&&TrooperCorps.rank(cp,target)<TrooperCorps.rank(cp,attack.target) || (!press||!attack?.target?.id)&&(interdict||strategy.cargo||cp.faction==='monarch')&&target.carry)){
      score+=plan?.pressure?(target.carry?16:12):target.carry?4+(strategy.cargo||0):2;
      attack={kind:'suppress',to:{x:target.x,y:target.y}};
    }
    if(!(plan?.profile?.mission===2&&storyBattle()&&!raid)&&(!attack||state.carrierHP[1-cp.side]<2*cp.atk)){
      const hull=carrierAim(cp,1-cp.side,at);
      if(hull){attack={kind:'carrier',to:hull};score+=!opponents.length||state.carrierHP[1-cp.side]<2*cp.atk?7:3}
    }
    if(!attack){
      const rock=state.environment.rocks.find(p=>basicAttackInRange(at,p,range)&&lineOfSight(at,p,true,null,cp)&&dist(at,p)<dist(at,{x:mine[0],y:mine[1]}));
      if(rock){attack={kind:'rock',to:tilePosition(rock)};score+=2}
    }
    if(!attack){
      const face=faces.filter(v=>basicAttackInRange(at,v,range)&&basicAttackSight(at,v,false,null,cp)).sort((a,b)=>dist(a,at)-dist(b,at))[0];
      if(face)attack={kind:'suppress',to:face};
    }
    if(preference&&attack?.kind!=='carrier')score+=preference(at,attack,exposed);
    if(plan?.mode==='escort'&&allies.length)
      score-=Math.max(0,Math.min(...allies.map(u=>attackDistance(u,at)))-1)*3.7;
    if(score>best){best=score;chosen={path,attack}}
  }
  // Difficulty is a campaign command policy. LAB can give both seats the full planner.
  const level=campaignSeat(cp.side)?campaignLevel():10;
  if(plan&&level>=7&&cp.curhp<=cp.hp*.23&&!raid&&!intercept&&!inHomeBerth(cp)&&!recallRemaining(cp)){
    const retreat=[...movementRoutes(cp,false).values()].find(p=>p.length&&inHomeBerth(cp,p.at(-1)));
    if(retreat&&planMove(cp,retreat.at(-1))&&planWithdraw(cp))return;
  }
  const roll=(salt)=>rand(state.round*97+FactionRegistry.index(cp.id)*23+salt+31*cp.side);
  const hullUnderFire=storyBattle()&&state.carrierHP[1]<state.carrierMaxHP&&plan?.dockWatch?.some(u=>u.firing);
  if(mobilizeLead&&chosen.path.length&&planMove(cp,chosen.path.at(-1)))return;
  if(campaignSeat(cp.side)&&!hullUnderFire&&roll(17)>(storyBattle()&&plan?.profile?.mission?plan.profile.accuracy:campaignProfile().accuracy)){
    // Spend a turn repositioning or watching the dock; no free attacks or resources.
    if(chosen.path.length&&roll(31)<.65)planMove(cp,chosen.path[0]);else planGuard(cp);
    return;
  }
  if(!plan?.dockWatch&&!raid&&chosen.attack?.kind!=='carrier'&&
      !(chosen.attack?.target?.curhp<=cp.atk)&&holdForAlly(cp,partners,opponents)&&planGuard(cp))return;
  // Fire immediately if we already have the same shot. A needless move
  // can be blocked, or put the weapon behind a new screen before firing.
  if(chosen.attack?.kind==='carrier'&&chosen.path.length&&carrierAim(cp,1-cp.side,cp))chosen.path=[];
  cp.route=chosen.path;if(cp.route.length)recordCommand(cp,'move');
  if(CoriumEnergy.enabled()&&cp.route.length){
    return;
  }
  if(chosen.attack?.kind==='cover'){planAttack(cp,chosen.attack.to);return}
  if(chosen.attack?.kind==='carrier'){planHullAttack(cp);return}
  if(chosen.attack?.kind==='rock'){planAttack(cp,chosen.attack.to);return}
  const target=chosen.attack?.target,aim=target||chosen.attack?.to,origin=cp.route.at(-1)||cp;
  if(!target&&!cp.route.length&&roll(19)<.45){planGuard(cp);return}
  if(!aim)return;
  const shared=state.captains.some(u=>u.side===cp.side&&u!==cp&&u.order?.to&&dist(u.order.to,aim)===0);
  const precise=cp.role==='저격'&&target&&targetValue(target,origin)>=2;
  if(target&&!precise&&(shared||roll(23)<(plan?.profile.level===5 ? .08 : .22))&&level>=4){
    const forward=target.sx==null?null:{x:target.x+Math.sign(target.x-target.sx),y:target.y+Math.sign(target.y-target.sy)};
    const choices=[forward,...neighbors(target.x,target.y).sort((a,b)=>dist(a,cp)-dist(b,cp))];
    const prediction=choices.find(t=>t&&dist(t,target)===1&&!foeAt(cp,t)&&basicAttackInRange(origin,t,range)&&basicAttackSight(origin,t,false,null,cp));
    if(prediction&&planAttack(cp,prediction))return;
  }
  planAttack(cp,aim);

}
function handPrice(side=0){
  return state.handExchanges?.[side]?CFG.tokenSwapCost:0;
}
function handEligible(side=0){
  if(state.phase!=='command')return false;
  const hand=side?state.enemyHand:state.hand,pile=side?state.enemyLibrary:state.library;
  return canManageField()&&state.winner===null&&!(state.phase==='command'&&state.ready[side])&&
    hand.length>=2&&pile.length>0&&state.corium[side]>=handPrice(side);
}
function swapFullHand(side,random=Math.random){
  if(!handEligible(side))return false;
  const cards=side?state.enemyHand:state.hand,pile=side?state.enemyLibrary:state.library;
  const price=handPrice(side),old=cards.splice(0);
  // Deal reserves first. The initial two are always different. A later
  // three-card hand can outnumber the remaining reserves, so refill only
  // the missing slots from the returned tokens. Preserve card identity.
  shuffle(pile,random);
  cards.push(...pile.splice(0,old.length));
  shuffle(old,random);
  const missing=old.length-cards.length;
  if(missing)cards.push(...old.splice(0,missing));
  pile.push(...old);
  spendCorium(side,price,2);
  state.handExchanges[side]++;
  return true;
}
function shuffleFieldHand(){
  if(!canManageField()||!state.hand.length)return false;
  if(!swapFullHand(0)){
    if(state.corium[0]<handPrice())rejectAction('코리움 부족');
    return false;
  }
  uiSound(FactionRegistry.get(state.teams[0]).audio.flip);updateHUD();return true;
}
function troopUpgradePrice(side,index){
  const level=state.upgrades[side][index];
  if(level>=CFG.carrierMaxLevel-1)return null;
  if(index===2)return state.economy.expansionCost[level]??null;
  if(index!==0&&index!==1)return null;
  return Math.round(100*1.35**level/10)*10;
}
function applyTrooperUpgrade(side,index){
  if(state.corps)return false;
  const cost=troopUpgradePrice(side,index);
  if(!canManageField()||cost==null||state.corium[side]<cost)return false;
  spendCorium(side,cost,3);state.upgrades[side][index]++;
  if(index===0)for(const troop of state.troops){
    if(troop.side===side&&troop.hp>0){troop.maxhp+=state.economy.trooperCombat.hpPerLevel;troop.hp+=state.economy.trooperCombat.hpPerLevel}
  }
  return true;
}
// A bounded, public-board snapshot at one command window. No player ID,
// private orders or end-of-game information enters the prediction features.
function campaignFeatures(){
  const ratio=n=>Math.min(1,Math.max(0,n));
  const sides=[0,1].flatMap(side=>[
    ratio(state.corium[side]/CFG.goal),
    ratio(state.carrierHP[side]/state.carrierMaxHP),
    ratio(activeTroops(side).length/12),
    ratio(state.captains.filter(u=>u.live&&u.side===side).length/3),
    ratio(state.richDeposits[side]/Math.max(1,state.deposits[side]))
  ]);
  return [missionNumber(state.stageId)/5,...sides];
}

function storyBattle(){
  return state.matchMode==='campaign'&&state.campaignDifficulty&&!!state.missionStats&&!state.rival;
}

function campaignRole250(role,faction,mode,field){
  // Only visible allies and the AI's own affordable hand affect deployment.
  if(mode==='defend'&&role==='수호')return 3;
  const has=key=>field.some(u=>u.role===key);
  if(faction==='union')return Number(role===(has('수호')?'화력':'수호'));
  if(faction==='black_comet')return Number(role===(mode==='raid'?'돌격':'제어'));
  if(faction==='astra')return Number(role==='지원'&&field.length>0&&!has('지원'));
  if(faction==='monarch')return Number(role==='돌격'&&!has('돌격'));
  return 0;
}
function convoyOrders250(plan,index){
  // R6–8: intercept exposed cargo. R9–11: one scout can make a raid.
  // The next six-round cycle requires a new public trigger. A local guard
  // stays with the convoy even when the other unit takes the opening.
  const r=state.round;
  if(plan.mode==='defend')return plan;
  if(!index&&r>=9&&plan.mode==='raid'&&(r-9)%6<3)return plan;
  if(!index&&r>=6&&plan.pressure&&(r-6)%6<3)return {...plan,mode:'contest'};
  return {...plan,mode:'escort',target:null,pressure:false,intercept:false};
}

  function regular260(){
    return state.matchMode==='campaign'&&!state.rival&&(storyBattle()||!state.campaignDifficulty);
  }
  function watch260(side){
    if(!regular260())return false;
    // A two-cell patrol is helpful against a committed raid. Recalling
    // a healthy raiding party to chase a distant miner exposes both lanes.
    const hostile=state.teams[1-side]==='monarch'&&state.round<=12;
    const weak=state.carrierHP[side]<=state.carrierMaxHP*.70;
    return state.teams[side]==='black_comet'&&(storyBattle()||weak)||hostile&&storyBattle();
  }
  function bank260(side){
    if(!regular260()||state.teams[side]!=='union'||state.round<16||activeTroops(side).length<4)return false;
    if(side===0&&storyBattle()&&state.stageId>=11&&state.stageId<=13&&
       state.environment.kind==='vein'&&activeTroops(side).length<8)return false;
    const amount=state.corium[side];
    if(storyBattle()&&activeTroops(side).length<6&&amount<CFG.goal*.52)return false;
    return amount>=CFG.goal*.52||amount>=CFG.goal*.30&&amount+6*state.deposits[side]/(state.round-1)>=CFG.goal;
  }
  function role260(side,id,field,guard){
    const u=unitById(id),same=field.filter(a=>a.role===u.role).length;
    const ranged=u.rng>1&&!field.some(a=>a.rng>1);
    const cover=u.role==='수호'||u.role==='제어';
    const breakLine=state.captains.some(a=>a.live&&a.side!==side&&a.role==='지원');
    return (guard&&cover?3:0)+(guard&&ranged?1:0)+(breakLine&&ranged?1:0)
      +(field.length&&ranged?.65:0)-(same?.8:0)-(u.role==='지원'&&!field.length?.6:0);
  }
  function trade260(side){
    if(state.phase!=='command'||!handEligible(side))return;
    const hand=side?state.enemyHand:state.hand,pile=side?state.enemyLibrary:state.library;
    const cash=state.corium[side],fee=handPrice(side);
    const field=state.captains.filter(u=>u.live&&u.side===side);
    if(field.length>=3||!border(state.site[side]).some(t=>deploymentCell(side,t)))return;
    const own=id=>canRedeploy(side,id)&&deployCost(side,id)<=cash;
    const guard=!!dockAlarm(side);
    const cover=id=>['수호','제어'].includes(unitById(id).role);
    const need=guard&&!field.some(u=>cover(u.id))&&!hand.some(id=>own(id)&&cover(id));
    if(hand.some(own)&&!need)return;
    // A paid exchange must expose a usable reserve and leave a recruit's
    // price untouched. At most one paid exchange per battle, never on spec.
    if(fee&&(state.handExchanges[side]>=2||!guard||state.corium[side]>=CFG.goal*.8||bank260(side)))return;
    if(pile.some(id=>own(id)&&(!need||cover(id))&&deployCost(side,id)+fee+(fee?state.economy.recruitCost:0)<=cash))
      swapFullHand(side);
  }
  // Arrival of the second escort, earliest supply interdiction, cap on
  // aim accuracy. The first lesson and the second mission retain their clocks.
  const pacing260=[
    [0,15,.53],[0,10,.60],[10,9,.68],[8,8,.76],[5,7,.87],
    [0,14,.53],[0,9,.60],[9,8,.70],[6,7,.80],[5,7,.86],
    [0,13,.49],[0,9,.58],[10,8,.66],[6,7,.77],[4,7,.88],
    [0,12,.53],[0,8,.60],[11,8,.64],[5,7,.82],[4,6,.90]
  ];
  function exposedLane301(route,freight){
  const totals=new Map();
  for(const t of freight){
    if(t.carry<=0||baseImmune(t))continue;
    let index=-1,near=2;
    for(const {i} of route){
      const gap=Math.min(...state.mineFaces[i].map(p=>attackDistance(t,p)));
      if(gap<near||gap===near&&i<index){index=i;near=gap}
    }
    if(index>=0)totals.set(index,(totals.get(index)||0)+t.carry);
  }
  let best=null,amount=0;
  for(const lane of route){
    const load=totals.get(lane.i)||0;
    if(load>amount){best=lane;amount=load}
  }
  return best;
}
  function pace260(plan){
    if(!storyBattle()||!plan.profile.mission)return plan;
    const step=pacing260[state.stageId-1];
    if(!step)return plan;
    const [second,cut,accuracy]=step,m=plan.profile.mission;
    const recovering301=m===4&&state.round>=cut&&state.captains.some(c=>
      c.live&&c.side===0&&!inHomeBerth(c)&&Number.isFinite(c.healedAt)&&
      c.healedAt<=state.elapsed&&state.elapsed-c.healedAt<=CFG.command+10);
    if(recovering301&&plan.mode!=='defend'){
      const home=border(state.site[1]);
      const nearby=state.captains.filter(c=>c.live&&c.side===0&&!inHomeBerth(c)&&
        home.some(p=>attackDistance(c,p)<=1));
      if(nearby.length){
        plan.mode='defend';
        plan.dockWatch=nearby.map(c=>({...tilePosition(c),aim:tilePosition(c),hp:c.curhp,
          aboard:home.some(p=>!dist(c,p)),firing:!!carrierAim(c,1,c)}));
        plan.profile.escorts=Math.max(2,plan.profile.escorts);
      }
    }
    if(m>1&&plan.mode!=='defend'&&watch260(1)){
      const alarm=dockAlarm(1);
      if(alarm){
        plan.mode='defend';plan.dockWatch=alarm.threats;
        plan.profile.escorts=Math.max(plan.profile.escorts,alarm.slots);
      }
    }
    if(plan.mode==='defend')return plan;
    plan.profile.accuracy=accuracy;
    if(second&&state.round<second)plan.profile.escorts=Math.min(plan.profile.escorts,1);
    // Leave room to withdraw before a second burst in the regional final.
    if(m===5&&state.round<cut&&plan.mode==='raid'&&state.captains.some(c=>c.side===0&&c.live))plan.mode='contest';
    const freight=activeTroops(0).filter(t=>t.carry>0&&!inHomeBerth(t));
    const ahead=state.corium[0]-state.corium[1]>=CFG.goal*.09;
    const support=state.captains.some(c=>c.live&&c.side===0&&c.role==='지원');
    // When a support formation has established a public economy lead,
    // contest its convoy and supply a fourth miner instead of chasing tanks.
    if(m>1&&support&&ahead&&state.round>=cut&&activeTroops(0).length>=4)
      plan.profile.crew=Math.max(4,plan.profile.crew);
    if(recovering301&&state.round<=20&&activeTroops(0).length>=4&&
       plan.mode!=='bank'&&plan.mode!=='raid')plan.profile.crew=Math.max(6,plan.profile.crew);
    if(state.round>=cut&&m>1&&freight.length&&(ahead||support&&freight.length>=2)&&
      plan.mode!=='raid'&&plan.mode!=='bank'&&(state.round-cut)%5<2){
      const lane=recovering301?exposedLane301(plan.route,freight):plan.route.find(l=>l.cargo>0);
      if(recovering301&&lane)plan.intercept=true;
      if(lane){plan.mode='contest';plan.target=lane.i;plan.pressure=true;plan.freight260=true}
    }
    return plan;
  }

function storyBudget(side){
  if(!storyBattle())return null;
  const balance=state.corium[side],income=state.deposits[side]/Math.max(1,state.round-1);
  // Never count carried ore as a deposit. Bank when four average rounds could
  // close the game, and keep paying for emergency cover at a threatened dock.
  const bank=bank260(side)||balance>=CFG.goal*.8||balance>=CFG.goal*.6&&balance+income*4>=CFG.goal;
  const grow=!bank&&state.round<=19&&balance<CFG.goal*.65;
  const overextended=state.round>=12&&balance<state.corium[1-side]&&state.deposits[side]<state.coriumSpent[side]+CFG.goal*.25;
  return {bank,grow:grow&&!overextended,crew:overextended?7:grow?13:11,overextended};
}
function campaignOrders(interdict){
  if(state.round===4&&!state.aiSample){
    state.aiSample=campaignFeatures();
    if(state.tacticalStats)state.tacticalStats.aiSample=state.aiSample;
  }
  const plan=pace260(StoryOrders.orders(assessCampaign())),{profile,mode}=plan;
  chooseCampaignRoutes(plan);
  const active=()=>state.captains.filter(c=>c.live&&c.side===1);
  const recruit=state.economy.recruitCost;
  if(!state.corps&&activeTroops(1).length<2)produceTrooper(1);
  // On the second mission, commit the last reserve once the library is empty.
  const lastReserve=!profile.mission&&profile.level===3&&!state.enemyLibrary.length&&state.enemyHand.length===1;
  const planned=Math.max(state.corps&&storyBattle()?1:0,
    (profile.level===1&&state.round<4?0:profile.escorts)+Number(lastReserve||profile.level===10&&mode==='raid'));
  // Near insolvency keep one intercepting squad in play and reserve a
  // recruit. Never limit an emergency screen or the finale's raid itself.
  const austere=storyBudget(1)?.overextended&&mode!=='defend'&&mode!=='raid';
  const slots=austere?Math.min(planned,1):plan.profile.mission===5&&storyBattle()&&mode!=='defend'&&state.round<pacing260[state.stageId-1][0]?Math.min(1,planned):planned;
  const hand=()=>state.enemyHand.filter(id=>canRedeploy(1,id));
  const save=mode==='bank'||(mode!=='defend'&&storyBudget(1)?.bank);
  if(storyBattle()&&!save&&active().length<slots)trade260(1);
  while(active().length<slots&&(!save||!active().length&&state.corium[1]<CFG.goal*.8)){
    const affordable=hand().filter(id=>deployCost(1,id)<=state.corium[1]);
    // A threatened home lane needs a screen, otherwise avoid a duplicate role.
    const score=id=>{
      const u=unitById(id);
      const cover=mode==='defend'&&u.role==='수호';
      return (cover?4:0)+(active().some(c=>c.role===u.role)?0:2)-deployCost(1,id)/500;
    };
    if(profile.level>=7)affordable.sort((a,b)=>score(b)-score(a));
    if(profile.mission&&state.matchMode==='campaign'&&!state.rival){
      const featured=id=>Number(unitById(id).role==='저격'&&!active().some(u=>u.role==='저격'))*2+
        Number(state.round>=8&&id===state.squadIds[1][0]);
      const affinity=id=>profile.mission>=3&&storyBattle()?
        campaignRole250(unitById(id).role,state.teams[1],mode,active()):0;
      const priority=id=>featured(id)*2+affinity(id)+(storyBattle()&&(mode==='defend'||profile.mission>=3&&active().length)?role260(1,id,active(),mode==='defend'):0);
      affordable.sort((a,b)=>priority(b)-priority(a));
    }
    const spot=border(state.site[1]).find(p=>deploymentCell(1,p));
    if(!spot||!affordable.length||!deployElite(1,affordable[0],spot))break;
  }
  if(state.rival){
    screenOrders(1,active().sort((a,b)=>a.id.localeCompare(b.id)),dockAlarm(1),
      interdict||mode==='contest'&&plan.target!==null,profile.level,plan);
  }else for(const [index,cp] of active().sort((a,b)=>a.id.localeCompare(b.id)).entries())
    orderEliteAI(cp,interdict||mode==='contest'&&plan.target!==null,StoryOrders.forUnit(plan,index));
  if(state.corps)TrooperCorps.ai(1);else if(!save&&!austere){
    const waiting=active().length<slots?hand():[];
    const reserve=waiting.length?Math.min(...waiting.map(id=>deployCost(1,id))):recruit;
    const budget=()=>state.corium[1]-reserve;
    const count=activeTroops(1).length;
    // Local haulers on the first two maps, staged expansion on the third.
    const goal=profile.level===1&&state.enemyHand.length ? 3:
      profile.crew;
    if(count<goal&&count>=troopCapacity(1)&&budget()>=(troopUpgradePrice(1,2)??Infinity)+recruit)
      applyTrooperUpgrade(1,2);
    if((profile.level>=5||state.round%2===0)&&count<goal&&budget()>=recruit)produceTrooper(1);
    if((!profile.mission&&profile.level>=7||plan.pressure&&profile.level>=5)&&count>=3&&state.round<=10&&active().length){
      const index=mode==='defend'||state.upgrades[1][1]>state.upgrades[1][0]+1?0:1;
      const price=troopUpgradePrice(1,index);
      if(price!=null&&budget()>=price+recruit&&state.upgrades[1][index]<(profile.level===10?3:1))
        applyTrooperUpgrade(1,index);
    }
  }
  state.ready[1]=true;
}

// Preserve the standard LAB policy for both seats outside a campaign and
// for the reference controller playing the human seat in comparative runs.
function dockAlarm(side){
  const home=border(state.site[side]),fleet=state.teams[side];
  const threats=[];
  for(const enemy of state.captains){
    if(!enemy.live||enemy.side===side||inHomeBerth(enemy))continue;
    const aim=home.reduce((a,b)=>attackDistance(enemy,b)<attackDistance(enemy,a)?b:a);
    const gap=attackDistance(enemy,aim);
    const canFire=!!carrierAim(enemy,side,enemy);
    if(gap>(watch260(side)?2:1)&&!canFire)continue;
    const firing=storyBattle()&&canFire;
    threats.push({x:enemy.x,y:enemy.y,hp:enemy.curhp,aim:firing?tilePosition(enemy):aim,aboard:gap===0,canFire,firing});
  }
  const landed=threats.filter(u=>u.aboard||u.canFire).length;
  if(!landed&&!(watch260(side)&&threats.length)&&!(fleet==='monarch'&&threats.length&&state.carrierHP[side]<=state.carrierMaxHP*.55))return null;
  // Don't commit the entire field or abandon a nearly secured ore win.
  const urgent=state.carrierHP[side]<=state.carrierMaxHP*.35;
  if(!urgent&&state.corium[side]>=CFG.goal*.94)return null;
  return {threats,slots:Math.min(2,Math.max(1,landed)+Number(urgent)),home};
}
function screenOrders(side,units,alarm,interdict,level,fallback=null){
  const picks=new Set();
  if(alarm){
    const response=u=>Math.min(...alarm.home.map(p=>attackDistance(p,u)))-u.rng-Math.min(2,u.mov)*.25;
    const nearest=units.filter(u=>!carrierAim(u,1-side,u)).sort((a,b)=>response(a)-response(b));
    for(const u of nearest.slice(0,alarm.slots))picks.add(u);
  }
  for(const cp of units){
    const plan=picks.has(cp)?{mode:'screen',route:[],profile:{level},dockWatch:alarm.threats}:fallback;
    orderEliteAI(cp,interdict,plan);
  }
}
function AIplan(side=1,interdict=false) {
  if(state.matchMode==='friend')return;
  if(state.ready[side])return;
  if(regular260()){
    if(!campaignSeat(side)){
      if(!storyBattle()&&state.round===1&&!handPrice(side)&&handEligible(side)&&
         !(side?state.enemyHand:state.hand).some(id=>deployCost(side,id)<=state.corium[side]))swapFullHand(side);
      else trade260(side);
    }
  }else if(state.round===1&&state.phase==='command'&&!handPrice(side)&&handEligible(side)&&
     !(side?state.enemyHand:state.hand).some(id=>deployCost(side,id)<=state.corium[side]))swapFullHand(side);
  if(campaignSeat(side))return campaignOrders(interdict);
  const level=state.campaignDifficulty?campaignLevel():10;
  const hand=side===0?state.hand:state.enemyHand;
  const recruit=state.economy.recruitCost;
  if(!state.corps&&activeTroops(side).length<2)produceTrooper(side);
  const alive=()=>state.captains.filter(c=>c.live&&c.side===side);
  if(state.round>=4&&state.round%4===0){
    const risk=state.mines.map((_,index)=>{
      const faces=state.mineFaces[index];
      let score=0;
      for(const e of state.captains)if(e.live&&e.side!==side)score+=Math.max(0,3-Math.min(...faces.map(p=>attackDistance(e,p))));
      return score;
    });
    const safest=Math.min(...risk);
    if(storyBudget(side)?.overextended){
      // When stuck in a losing reinvestment loop, keep a short lane instead of
      // distributing the whole crew across all mines under pressure.
      const steps=mineDistancesFromDock(side);
      const nearest=steps.indexOf(Math.min(...steps.slice(1)),1);
      const open=risk.map((r,i)=>Number.isFinite(steps[i])&&(i===nearest||r<=safest+1&&i===0));
      if(!open.some(Boolean))open[risk.indexOf(safest)]=true;
      for(const [i,on] of open.entries())setMineRoute(side,i,on);
    }else for(const [i,r] of risk.entries())setMineRoute(side,i,r<=safest+1);
  }
  if(state.environment.kind==='vein'&&(state.round-1)%state.environment.rules.period===0&&state.round>1){
    const active=state.environment.current,steps=mineDistancesFromDock(side);
    const closest=steps.indexOf(Math.min(...steps));
    for(let i=0;i<steps.length;i++)setMineRoute(side,i,i===active||i===closest);
  }
  const policy=storyBudget(side);
  const slots=Math.min(3,1+Math.floor(level/3)),crewGoal=policy?.crew??15;
  const alarm=dockAlarm(side);
  const bank=policy?.bank||bank260(side)||state.round>=20&&state.corium[side]>=1100;
  while(alive().length<slots&&(!bank||!alive().length&&state.corium[side]<1500||alarm&&alive().length<alarm.slots)){
    const legal=key=>canRedeploy(side,key)&&deployCost(side,key)<=state.corium[side];
    let id=hand.find(legal);
    if(regular260()&&!policy&&alarm&&state.carrierHP[side]<state.carrierMaxHP*.55){
      const rank=key=>role260(side,key,alive(),alarm);
      id=hand.filter(legal).sort((a,b)=>rank(b)-rank(a))[0];
    }else if(policy&&(alarm||policy.overextended)){
      const score=key=>campaignRole250(unitById(key).role,state.teams[side],alarm?'defend':'contest',alive())
        -deployCost(side,key)/(alarm?500:150);
      id=hand.filter(legal).sort((a,b)=>score(b)-score(a))[0];
    }
    const spot=border(state.site[side]).find(p=>deploymentCell(side,p));
    if(!id||!spot||!deployElite(side,id,spot))break;
  }
  screenOrders(side,alive().sort((a,b)=>a.id.localeCompare(b.id)),alarm,interdict,level);
  if(state.corps){TrooperCorps.ai(side);state.ready[side]=true;return}
  const escorts=alive().length,count=activeTroops(side).length;
  // With an open berth, bank the actual cost of a legal hand token.
  // Emergency recruiting above still protects the mining loop.
  const waiting=escorts<slots?hand.filter(id=>canRedeploy(side,id)):[];
  const reserve=waiting.length?Math.min(...waiting.map(id=>deployCost(side,id))):recruit;
  const budget=()=>state.corium[side]-reserve;
  if(!bank&&(!policy||policy.grow)&&count<crewGoal&&count>=troopCapacity(side)&&budget()>=(troopUpgradePrice(side,2)??Infinity)+recruit){
    applyTrooperUpgrade(side,2);
  }
  if((!policy||count<3||(!policy.bank&&(!bank||count<7)))&&count<Math.min(troopCapacity(side),crewGoal)&&budget()>=recruit)produceTrooper(side);
  if(!bank&&(!policy||policy.grow)&&escorts&&count>=3){
    const threatened=state.captains.some(c=>c.live&&c.side!==side&&activeTroops(side).some(t=>attackDistance(c,t)<=2));
    const index=threatened||state.upgrades[side][1]>state.upgrades[side][0]?0:1;
    const price=troopUpgradePrice(side,index);
    if(price!=null&&budget()>=price+recruit&&state.upgrades[side][index]<Math.min(index===1?3:2,1+Math.floor(level/2)))applyTrooperUpgrade(side,index);
  }
  state.ready[side]=true;
}
// Only a one-step move into an initially adjacent stationary ally can create a reciprocal exchange.
function assignAlliedExchanges(){
  if(CoriumEnergy.enabled())return new Set();
  const fleet=state.captains.filter(cp=>cp.live);
  const stationary=new Map(fleet.filter(cp=>!cp.route.length).map(cp=>[cellKey(cp),cp]));
  const receivers=new Set();
  for(const mover of fleet.filter(cp=>cp.route.length).sort((a,b)=>a.id.localeCompare(b.id))){
    const goal=cellKey(mover.route.at(-1)),ally=stationary.get(goal);
    if(!ally||ally.side!==mover.side||RolePassives.suppressed(ally)||mover.route.length!==1||dist(mover,ally)!==1)continue;
    if(fleet.some(cp=>cp!==mover&&cp.side===mover.side&&cp.route.length&&cellKey(cp.route.at(-1))===goal))continue;
    if(['skill/FM05','skill/FB03'].includes(ally.commands?.[0]))continue;
    ally.route=[tilePosition(mover)];
    ally.exchangeLeader=mover;receivers.add(ally);
  }
  return receivers;
}
function scheduleAlliedMoves(fleet){
  const units=fleet.filter(cp=>cp.route.length).sort((a,b)=>a.id.localeCompare(b.id));
  if(!units.length)return 0;
  const paths=units.map(cp=>[cp,...cp.route].map(cellKey));
  const stationary=new Set(fleet.filter(cp=>!cp.route.length).map(cellKey));
  const seen=new Set(stationary);
  let overlap=false;
  for(const path of paths)for(const cell of path){if(seen.has(cell))overlap=true;seen.add(cell)}
  for(const cp of units)cp.walkSlots=null;
  if(!overlap)return Math.max(...units.map(cp=>cp.route.length));

  // Find the shortest schedule that completes the most ordered steps. Following an ally
  // takes the next slot. A direct exchange uses two separate passing lanes in one slot.
  const start=units.map(()=>0),root={pos:start,score:0},queue=[root],visited=new Set([start.join()]);
  const goal=units.reduce((sum,cp)=>sum+cp.route.length,0);
  let best=root;
  for(let n=0;n<queue.length;n++){
    const node=queue[n],pos=node.pos;
    if(node.score>best.score)best=node;
    if(node.score===goal)break;
    const here=paths.map((path,i)=>path[pos[i]]);
    for(let mask=1;mask<(1<<units.length);mask++){
      const next=pos.slice(),targets=new Set();
      let score=node.score,ok=true;
      for(let i=0;i<units.length&&ok;i++){
        if(!(mask&(1<<i)))continue;
        const cell=paths[i][++next[i]],occupant=here.indexOf(cell);
        const exchange=occupant>=0&&(mask&(1<<occupant))&&paths[occupant][pos[occupant]+1]===here[i];
        ok=cell!=null&&!stationary.has(cell)&&!targets.has(cell)&&(occupant<0||exchange);
        targets.add(cell);score++;
      }
      const key=next.join();
      if(!ok||visited.has(key))continue;
      visited.add(key);queue.push({pos:next,score,parent:node,mask});
    }
  }
  const slots=[];
  for(let node=best;node.parent;node=node.parent)slots.push(node.mask);
  slots.reverse();
  units.forEach((cp,i)=>{cp.walkSlots=[];slots.forEach((mask,slot)=>{if(mask&(1<<i))cp.walkSlots.push(slot)})});
  return slots.length;
}
const FIELD_STEP_SECONDS=1;
const ELITE_TEMPO=1.5;
function troopTime785(){return FIELD_STEP_SECONDS}
function startCarrierVoyage(e){
  const from=state.site[e.side],delta=(e.site-from+6)%4-2;
  if(state.missionStats&&e.side===0&&e.site!==from)state.missionStats.sails++;
  state.site[e.side]=e.site;
  state.voyages[e.side]={from,delta,at:state.elapsed};
  audio('departure',border(state.site[e.side])[1]);
  queueMotionCue(.45,'thrust',null,e.side);
  queueMotionCue(1.1,'docking',null,e.side);
}
function phaseAction(){
  state.settlingCommand=false;
  state.phase='action';state.left=CFG.action;state.time=0;state.ready=[false,false];
  for(const u of [...state.captains,...state.troops])if(u.awaitLaunch){
    delete u.awaitLaunch;
    if(u.id)u.entryAt=state.hatchAt[u.side]=state.elapsed;
    else u.crewSpawnAt=state.elapsed;
  }
  for(const e of state.events)if(e.type==='carrier')startCarrierVoyage(e);
  state.events=[];
  if(state.tacticalStats){state.tacticalStats.rounds++;state.tacticalStats.damage=0}
  state.report={moved:0,blocked:0,kills:0,losses:0,loot:0};
  const exchanged=assignAlliedExchanges();
  for(const cp of state.captains){
    if(!cp.live)continue;
    cp.walkIndex=0;cp.shotsFired=0;cp.windup=null;cp.missReason=null;cp.attackClosed=false;
    if(CoriumEnergy.enabled()){
      cp.lastFoe786=cp.chase786=null;
      cp.autoShotsLeft=attackCount(cp);
      cp.tileNextAt=0;cp.predictionExpired=false;
      cp.pursuitMark=null;cp.pursuitAim=null;
      cp.energyNext=state.elapsed;
    }
    cp.motion=motionPlan(cp,exchanged.has(cp));
    if(CoriumEnergy.enabled()){delete cp.post785;cp.rejoining=false;delete cp.idlePostAt}
    if(CoriumEnergy?.enabled()){
      cp.autoMoveLeft=0;
      cp.motion.fireBudget=cp.autoShotsLeft;
    }
    cp.commands=(cp.commands||[]).filter(key=>key.startsWith('skill/')?cp.skillTargets?.[key]:
      key==='move'?cp.route.length||cp.holdOrdered:key==='withdraw'||cp.order?.kind===key);
    if(cp.route.length&&!cp.exchangeLeader&&!cp.commands.includes('move'))(cp.commands??=[]).unshift('move');
    if(cp.order)recordCommand(cp,cp.order.kind);
    cp.actionIndex=0;cp.actionAt=null;cp.exchangeAt=null;cp.skillStarted=false;cp.nextMoveAt=0;cp.commandTransition=null;
    if(cp.suppressedRound===state.round&&cp.motion.path.length>=cp.motion.budget)RolePassives.metric('suppressedBudgetUsed',1);
    if(state.tacticalStats){const row=state.tacticalStats.units[cp.id]??={moves:0,arrivals:0,guards:0,orders:0,landed:0,damage:0,guardDamage:0};if(cp.route.length)row.moves++;if(cp.order?.kind==='guard')row.guards++;if(cp.order?.kind==='attack')row.orders++}
    if(cp.order?.kind==='guard'){
      cp.guardFocus=null;cp.nextGuardAt=null;cp.intercepts=0;
    if(CoriumEnergy.enabled())cp.guardFocus=findGuardTarget(cp);
      cp.order.volleys=attackCount(cp);
      // Volleys define the cadence and damage of ten seconds of overwatch,
      // not a per-round ammunition limit. Actual phase duration limits firing.
    }
    if(cp.order?.kind==='attack'){cp.order.budget=attackCount(cp);cp.order.remaining=cp.order.budget}
  }
  // A guard stance does not extend finite orders; guard-only rounds last ten seconds.
  const queued=state.captains.filter(cp=>cp.live).map(cp=>cp.commands||[]);
  const onlyGuard=queued.some(keys=>keys.includes('guard'))&&queued.every(keys=>keys.every(key=>key==='guard'));
  // Keep a short, predictable window for reactive skills on moving or
  // attacking turns. Never delay an empty turn or add time between orders.
  const reactive=state.captains.some(cp=>cp.live&&(cp.route.length||cp.order?.kind==='attack'));
  state.responseWindow=reactive?SKILL_RESPONSE_SECONDS:0;
  state.actionMinimum=onlyGuard?volleyWindow:0;
  state.actionBudget=Math.max(volleyWindow,...state.captains.filter(cp=>cp.live).map(cp=>(cp.commands||[]).reduce((sum,key)=>sum+(key==='move'?3:key==='attack'?volleyWindow:key==='guard'||key==='withdraw'?0:Math.max(0,FieldAbilities.skillFor(cp,key.slice(6))?.castTime||0)+BATTLE_STEP)+2*BATTLE_STEP,0)));
  state.actionDeadline=Math.max(CFG.actionSafety,state.actionBudget+5);state.left=state.actionBudget;
  if(CoriumEnergy.enabled()){
    state.actionMinimum=0;state.pursuitWindowEnd=null;
    state.actionBudget=state.actionDeadline=state.left=CFG.action;
  }
  state.nextSkillThink=0;state.step=0;state.nextStep=0;state.repairing=false;
  [0,1].forEach(side=>scheduleAlliedMoves(state.captains.filter(cp=>cp.live&&cp.side===side)));
  state.stepTime=FIELD_STEP_SECONDS/ELITE_TEMPO;
  CaptainOrders.begin();
  phasePanels();updateHUD();
}
function phasePanels(){
  if(!selection?.live){hidePanels();return}
  selection.mode=null;pointer.preview=null;
  if(typeof renderCaptain==='function'){popup='captain';$('aimCancel').hidden=true;renderCaptain()}
}
function motionPlan(cp,exchanged=false){
  const start={x:cp.x,y:cp.y},goal=cp.route.at(-1);
  const budget=Math.max(exchanged?cp.route.length:0,Math.floor(FieldAbilities.stat(cp,'mov')));
  return {start,goal:goal&&{...goal},path:cp.route.slice(),actual:[],budget,remaining:budget,status:goal?'moving':'done',arrived:false,
    banned:new Set(),replans:0,contacts:0,waits:0,failure:null};
}
function motionNote(cp,text){
  if(cp.feedback?.text!==text||cp.feedbackRound!==state.round){
    cp.feedback={text,at:state.elapsed};cp.feedbackRound=state.round;
  }
}
function stopMotion(cp,reason){
  const m=cp.motion;
  m.status='done';m.path=[];cp.walkIndex=cp.route.length;
  if(reason&&!m.failure){
    m.failure=reason;motionNote(cp,reason);
    if(!cp.side)state.report.blocked++;
  }
}
// Breadth first search on the current occupancy. The first equally good path wins;
// the origin is also a candidate, so a fallback must actually improve the position.
function repairRoute(cp,occupied){
  const m=cp.motion,origin=cellKey(cp),queue=[{at:cp,path:[]}],seen=new Set([origin]);
  let best=queue[0],gap=dist(cp,m.goal);
  for(let n=0;n<queue.length;n++){
    const {at,path}=queue[n];
    if(path.length>=m.remaining)continue;
    for(const next of neighbors(at.x,at.y)){
      const key=cellKey(next),edge=cellKey(at)*fieldSize()**2+key;
      if(!valid(next.x,next.y)||seen.has(key)||occupied.has(key)||m.banned.has(edge))continue;
      seen.add(key);
      const item={at:next,path:[...path,next]},distance=dist(next,m.goal);
      if(!distance)return item.path;
      if(distance<gap){best=item;gap=distance}
      queue.push(item);
    }
  }
  return best.path;
}
// No inverse path is generated for a distant mover. Reserve one legal
// adjacent displacement at the moment of collision, not at planning time.
function directAlliedExchange(a,b){
  // Caller verified unique reciprocal intents on this tick.
  return a.side===b.side&&dist(a,b)===1&&!RolePassives.suppressed(a)&&!RolePassives.suppressed(b);
}
function alliedPushCell(mover,holder,occupied,claims,reserved){
  const dx=holder.x-mover.x,dy=holder.y-mover.y;
  // Try the two perpendicular cells, then forward. Never send the holder
  // backward into the entering unit's cell (that would be another swap).
  const cells=[{x:holder.x-dy,y:holder.y+dx},{x:holder.x+dy,y:holder.y-dx},{x:holder.x+dx,y:holder.y+dy}];
  if(holder.side===1)[cells[0],cells[1]]=[cells[1],cells[0]];
  return cells.find(p=>valid(p.x,p.y)&&!mover.motion.path.some(step=>!dist(step,p))&&!occupied.has(cellKey(p))&&!claims.has(cellKey(p))&&!reserved.has(cellKey(p)))||null;
}
function stepElites(movers,clock=state.elapsed){
  const live=state.captains.filter(c=>c.live);
  const occupied=new Map(live.map(c=>[cellKey(c),c])),intents=new Map(),claims=new Map();
  const allowed=new Set(movers);
  let retry=false;
  for(const cp of live){
    const m=cp.motion;
    if(!allowed.has(cp)||!m?.goal||clock+1e-8<cp.stepAt+cp.stepDuration||m.failure)continue;
    if(m.status==='done'||SeasonActives.current(cp,'bind'))continue;
    const scheduled=cp.walkSlots?.[cp.walkIndex];
    if(!m.replans&&scheduled!=null&&state.time+1e-8<scheduled*state.stepTime){
      m.status='waiting';motionNote(cp,'이동 대기');continue;
    }
    const next=m.path[0];
    if(!next||m.remaining<1){stopMotion(cp,'경로 차단');continue}
    const key=cellKey(next),intent={cp,next,key};
    const departing=occupied.get(key);
    if(departing?.side===cp.side&&state.castQueue?.some(r=>r.unit===departing&&(r.id==='FM05'||r.id==='FB03'))){
      m.status='waiting';motionNote(cp,'이동 대기');continue;
    }
    intents.set(cp,intent);
    if(!claims.has(key))claims.set(key,[]);
    claims.get(key).push(intent);
  }
  // Classify every request against the same pre-step board before changing any position.
  const accepted=[],blocked=[],pushed=new Map(),reserved=new Set();
  for(const intent of [...intents.values()].sort((a,b)=>a.cp.id.localeCompare(b.cp.id)||a.cp.side-b.cp.side)){
    const {cp,next,key}=intent,group=claims.get(key),holder=occupied.get(key);
    const opposed=group.some(i=>i.cp.side!==cp.side);
    const exchange=holder?.side===cp.side&&valid(cp.x,cp.y)&&intents.get(holder)?.key===cellKey(cp)&&
      group.length===1&&claims.get(cellKey(cp))?.length===1&&directAlliedExchange(cp,holder);
    const rank=i=>dist(i.cp.motion.moveStart||i.cp.motion.start,i.next);
    const nearest=opposed?group.filter(i=>rank(i)===Math.min(...group.map(rank))):group;
    const tiedAcrossSides=nearest.some(i=>i.cp.side!==nearest[0].cp.side);
    const winner=tiedAcrossSides?null:nearest.reduce((a,b)=>a.cp.id<b.cp.id?a:b);
    const terrain=!valid(next.x,next.y)||dist(cp,next)!==1;
    // An idle ally may yield one cell along the route or at the goal.
    // Already-arrived movers keep their contested destination.
    if(!CoriumEnergy.enabled()&&!terrain&&!opposed&&winner===intent&&holder?.side===cp.side&&!exchange&&!pushed.has(cp)&&!pushed.has(holder)&&
      !RolePassives.suppressed(holder)&&!SeasonActives.current(holder,'bind')&&!(clock+1e-8<holder.stepAt+holder.stepDuration)){
      const stationary=!intents.has(holder)&&!holder.route?.length&&(!holder.motion||holder.motion.status==='done');
      if(stationary&&!waitingForCommand(holder)&&!holder.motion?.forcedSteps?.length){
        const to=alliedPushCell(cp,holder,occupied,claims,reserved);
        if(to){pushed.set(holder,{to,mover:cp});reserved.add(cellKey(to));accepted.push({...intent,exchange:false});continue}
      }
    }
    if(terrain||winner!==intent||(holder&&!exchange)){
      const wait=!terrain&&!opposed&&((winner&&winner!==intent&&cellKey(winner.cp.motion.goal)!==key)||
        (holder?.side===cp.side&&holder.motion?.path.length&&cellKey(holder.motion.goal)!==key));
      blocked.push({cp,key,wait,opposed,illegal:dist(cp,next)!==1});
    }else accepted.push({...intent,exchange});
  }
  for(const {cp,key,wait,opposed,illegal} of blocked){
    if(pushed.has(cp))continue;
    const m=cp.motion;m.contacts++;
    const ally=occupied.get(key);
    const leaving=ally?.side===cp.side&&currentCommand(ally)==='move'&&ally.motion?.path.length&&
      !SeasonActives.current(ally,'bind')&&!RolePassives.suppressed(ally);
    // Fast followers may retry several times within a single step animation.
    // The move command still has its original three-second deadline.
    if(wait&&(m.waits++<2||leaving&&clock+1e-8<ally.nextMoveAt)){m.status='waiting';motionNote(cp,'이동 대기');retry=true;continue}
    if(opposed)m.banned.add(cellKey(cp)*fieldSize()**2+key);
    if(illegal||!m.remaining||m.replans>=4){stopMotion(cp,'경로 차단');continue}
    m.replans++;
    m.path=repairRoute(cp,occupied);
    if(!m.path.length){stopMotion(cp,'경로 차단');continue}
    m.alternateGoal=m.path.at(-1);
    m.status='rerouting';motionNote(cp,'우회 이동');retry=true;
  }
  if(retry)state.repairing=true;
  const interval=state.stepTime;
  // Commit displacement first, then the incoming step on the same board.
  // A pushed unit spends no reserved movement point and never teleports.
  for(const [holder,{to,mover}] of pushed){
    const from=tilePosition(holder);
    if(holder.motion){
      (holder.motion.forcedSteps??=[]).push({from,to:tilePosition(to),by:mover.id,at:clock});
      // A voluntary mover never enters this branch.
    }
    holder.passing=false;holder.stepAt=clock;holder.stepDuration=interval;holder.sx=from.x;holder.sy=from.y;
    holder.x=to.x;holder.y=to.y;holder.nextMoveAt=clock+interval;if(holder.faction==='monarch')Succession.enter(holder,0);
    holder.locomotion={at:clock,entry:false,exit:false,index:0};state.formationDirty=true;
    motionNote(holder,'길 양보');queueEliteStep(holder);
  }
  for(const {cp,next,exchange} of accepted){
    if(pushed.has(cp))continue;
    const m=cp.motion;
    const prior=cp.locomotion,previousEnd=cp.stepAt+cp.stepDuration;
    const entry=Boolean(m.actual.length&&prior?.at===cp.stepAt&&prior.exit&&clock+1e-8>=previousEnd&&clock-previousEnd<=BATTLE_STEP+1e-8);
    cp.passing=Boolean(exchange);cp.stepAt=entry?Math.min(clock,previousEnd):clock;cp.stepDuration=interval;
    cp.sx=cp.x;cp.sy=cp.y;cp.x=next.x;cp.y=next.y;
    
    cp.locomotion={at:cp.stepAt,entry,exit:false,index:m.actual.length};
    state.formationDirty=true;m.actual.push(next);m.remaining--;m.path.shift();m.waits=0;
    if(cp.faction==='monarch')FieldAbilities.emit('acceptedStep',cp);
    if(m.replans)m.repairedSteps=(m.repairedSteps||0)+1;
    cp.walkIndex=Math.min(cp.route.length,m.actual.length);
    if(cellKey(cp)===cellKey(m.goal)){
      m.arrived=true;if(state.tacticalStats)state.tacticalStats.units[cp.id].arrivals++;if(!cp.side)state.report.moved++;stopMotion(cp);
    }else if(!m.path.length&&m.alternateGoal){
      m.failure='목적지 도달 불가';stopMotion(cp);motionNote(cp,'우회 이동');
      if(!cp.side)state.report.blocked++;
    }else if(!m.path.length||!m.remaining)stopMotion(cp,'경로 차단');
    else m.status='moving';
    cp.locomotion.exit=m.status==='moving'&&m.path.length>0;
    queueEliteStep(cp);
  }
  for(const cp of movers){
    const end=cp.stepAt+cp.stepDuration;
    // When a movement skill is still animating, wait only for its actual end,
    // rather than inserting a whole extra movement slot before the next order.
    cp.nextMoveAt=Number.isFinite(end)&&clock+1e-8<end?end:clock+interval;
  }
}
function damageCarrier(source,side,power){
  if(!(source.members?TrooperCorps.hullAim(source,side):carrierAim(source,side,source)))return;
  const actual=Math.max(0,Math.min(state.carrierHP[side],power));
  if(!actual)return;
  state.carrierHP[side]-=actual;
  TrooperCorps.carrierHit(source,side);source.damageDealt=(source.damageDealt||0)+actual;
  const serial=(state.hullHits[side]?.serial||0)+1;
  const hit={at:state.elapsed,amount:actual,lost:0,serial,from:tilePosition(source)};
  state.hullHits[side]=hit;
  const impacts=state.hullImpacts[side];
  if(impacts.length>=16)impacts.shift();
  impacts.push(hit);
}
function commandStart(){holdPositions();if(['skill','ultimate'].includes(selection?.mode))hidePanels();state.round++;CaptainOrders.newRound();SeasonActives.expireRoundZones();RegionEnvironment.begin();state.phase='command';state.left=CFG.command;state.ready=[false,false];state.carrierOrder=[null,null];draw(0);draw(1);for(let cp of state.captains){cp.lastFoe786=cp.chase786=null;cp.suppressionActive=cp.suppressedRound===state.round?state.round:null;cp.commands=[];cp.skillTargets={};cp.exchangeLeader=null;cp.actionAt=null;cp.actionIndex=0;cp.order=null;cp.pursuitAim=null;cp.pursuitMark=null;cp.guardFocus=null;cp.route=[];cp.holdOrdered=false;cp.walkIndex=0;cp.moving=false}if(typeof focusPendingElite==='function')focusPendingElite(true);else phasePanels();updateHUD()}
function end(){
  if(state.winner!==null)return;
  const [home,away]=state.corium,reached=Math.max(home,away)>=CFG.goal;
  state.winner=home===away?2:home>away?0:1;
  state.endReason=reached?(home===away?'simultaneous-equal-goal':'ore-goal'):(home===away?'round-score-tie':'round-score');
  if(state.carrierHP.some(hp=>hp<=0)){
    state.winner=state.carrierHP.every(hp=>hp<=0)?2:state.carrierHP[0]<=0?1:0;
    state.endReason=state.winner===2?'both-carriers-lost':'carrier-destroyed';
  }
  state.settlingCommand=false;
  state.phase='ended';
  resultStarted=performance.now();
  if(state.carrierHP.some(hp=>hp<=0))audio('sinking');
  hidePanels();
  if(typeof showOutcomePopup==='function'){
    if(typeof BattleCinema!=='undefined')BattleCinema.begin('result',showOutcomePopup);else showOutcomePopup();
  }else showMenu('result');
  audio(state.winner===2?'drawResult':state.winner===state.viewSide?'win':'lossResult');
}
function neighbors(x,y){return [{x:x+1,y},{x:x-1,y},{x,y:y+1},{x,y:y-1}]};function shortest(from,to){if(from.x===to.x&&from.y===to.y)return null;let q=[from],visited=new Set([`${from.x},${from.y}`]),parents={};for(let i=0;i<q.length;i++){let v=q[i];for(let n of neighbors(v.x,v.y)){let k=`${n.x},${n.y}`;if(!valid(n.x,n.y)||visited.has(k))continue;visited.add(k);parents[k]=v;if(n.x===to.x&&n.y===to.y){let step=n;while(parents[`${step.x},${step.y}`]&&!(parents[`${step.x},${step.y}`].x===from.x&&parents[`${step.x},${step.y}`].y===from.y))step=parents[`${step.x},${step.y}`];return step}q.push(n)}}return null}
// Mines and terrain are fixed for a match. A reverse distance field routes every
// miner to the nearest reachable loading face or berth, independent of friendly traffic.
const orePaths=new WeakMap();
function oreDistance(key,goals){
  let fields=orePaths.get(state);if(!fields){fields=new Map();orePaths.set(state,fields)}
  if(!fields.has(key))fields.set(key,buildOreDistances(goals));
  return fields.get(key);
}
function buildOreDistances(goals,occupied){
  const d=new Int16Array(fieldSize()**2).fill(-1),queue=[];
  for(const p of goals)if(valid(p.x,p.y)&&!occupied?.has(cellKey(p))){d[cellKey(p)]=0;queue.push(p)}
  for(let i=0;i<queue.length;i++){
    const p=queue[i],distance=d[p.y*fieldSize()+p.x]+1;
    for(const n of neighbors(p.x,p.y)){
      const k=n.y*fieldSize()+n.x;
      if(valid(n.x,n.y)&&d[k]===-1&&!occupied?.has(k)){d[k]=distance;queue.push(n)}
    }
  }
  return d;
}
function canHoldTrooperContact(t){
  return t.hp>0;
}
function trooperCanReach(from,to){
  return dist(from,to)===1&&lineOfSight(from,to);
}
function damageTrooper(t,amount){
  if(t.members){if(!baseImmune(t))TrooperCorps.hurt(t,amount);return}
  if(t.hp>0&&!baseImmune(t))t.hp=Math.max(0,t.hp-amount);
}
const DELIVERY_CUE_SECONDS=.9;
// A marked cell belongs to one side at a time. Allied workers share it
// while keeping individual progress, cargo and return trips.
function miningCellAt(t){
  const mine=state.mines[t.mine];
  if(!mine||Math.abs(mine[0]-t.x)+Math.abs(mine[1]-t.y)!==1)return null;
  return state.mineFaces?.[t.mine]?.find(p=>p.x===t.x&&p.y===t.y&&valid(p.x,p.y));
}
function miningBlocked(t,p){
  return state.captains.some(u=>u.live&&u.side!==t.side&&u.x===p.x&&u.y===p.y);
}
function rivalAtFace(t,p,includeArrivals=false){
  // A team landing on the cell reserves it through the arrival animation.
  return state.troops.some(u=>u.side!==t.side&&u.hp>0&&u.mine===t.mine&&u.mode!=='back'&&
    u.x===p.x&&u.y===p.y&&(u.mode==='mining'||includeArrivals&&u.face===cellKey(p))&&!miningBlocked(u,p));
}
function countMineWorkers(){
  const counts=state.mineWorkers;counts.fill(0);
  for(const t of state.troops)if(t.hp>0&&t.mode==='mining'&&state.mineSelection[t.side][t.mine]&&miningCellAt(t))counts[t.mine]++;
  return counts;
}
function mineDestination(t){
  const cells=state.mineFaces[t.mine]||[];
  if(cells.length<2)return cells[0];
  const free=[];
  let contested=null,approach=Infinity;
  for(const p of cells){
    if(!valid(p.x,p.y)||miningBlocked(t,p))continue;
    const key=cellKey(p),distance=oreDistance('face'+key,[p])[cellKey(t)];
    if(distance<0)continue;
    if(rivalAtFace(t,p,true)){
      // Crews may still contest a mine when neither face is free.
      if(distance<approach){approach=distance;contested=p}
      continue;
    }
    // A chosen route remains stable until blocked or the delivery ends.
    if(t.face===key)return p;
    free.push({p,key,distance,assigned:0});
  }
  if(free.length<2)return free[0]?.p||contested;
  // Reserve a seat for the whole round trip. Only workers actually mining
  // affect extraction speed (mineTileFactor), never these route counts.
  const [a,b]=free;
  for(const u of state.troops){
    if(u===t||u.hp<=0||u.side!==t.side||u.mine!==t.mine)continue;
    const key=u.mode==='mining'?cellKey(u):u.face;
    if(key===a.key)a.assigned++;
    if(key===b.key)b.assigned++;
  }
  const current=free.find(f=>f.distance===0);
  if(a.assigned===b.assigned){
    if(current)return current.p;
    if(inHomeBerth(t)){
      const site=state.site[t.side],dock=oreDistance('dock'+site,border(site));
      if(dock[a.key]!==dock[b.key])return dock[a.key]<dock[b.key]?a.p:b.p;
    }
    return a.distance<=b.distance?a.p:b.p;
  }
  const [busy,spare]=a.assigned>b.assigned?[a,b]:[b,a];
  // Fill the first group of three, then the other. From 3+3 onward send
  // each additional trooper to the smaller group. Never interrupt a dig.
  if(busy.assigned>=3)return spare.p;
  return (current||busy).p;
}
const TROOP_CONTACT_SECONDS=.72;

// One reply per damaging salvo. Store only a deployment key so a fresh
// deployment of the same hero can never inherit an old retaliation.
function canReply785(t,u){
  return state.phase==='action'&&t.hp>0&&!baseImmune(t)&&u?.id&&u.live&&
    u.side!==t.side&&!inHomeBerth(u)&&attackDistance(t,u)===1&&lineOfSight(t,u);
}
function rememberHit785(t,group){
  let best=null;
  for(const h of group){
    if(h.steelwing||h.counter||!(h.damage>0)||!canReply785(t,h.source))continue;
    if(!best||h.damage>best.damage||h.damage===best.damage&&h.source.deployment<best.source.deployment)best=h;
  }
  if(!best)return;
  const prior=t.returnFire785;
  const at=prior?.round===state.round?prior.at:state.elapsed+.15;
  t.returnFire785={round:state.round,at,deployment:best.source.deployment};
}
function reply785(t,hits){
  const reply=t.returnFire785;
  if(!reply)return false;
  if(reply.round!==state.round||state.phase!=='action'){delete t.returnFire785;return false}
  if(state.elapsed+1e-8<reply.at)return false;
  delete t.returnFire785;
  const target=state.captains.find(u=>u.deployment===reply.deployment);
  if(!canReply785(t,target))return false;
  const raw=trooperAttackPower(18+state.upgrades[t.side][0]*2)/attackTempo785;
  const hit={source:t,target,potential:raw,cue:'rifle',counter:true,returnFire785:true};
  hit.damage=FieldAbilities.impact(t,target,raw*(1-FieldAbilities.defenseOnHit(target)),hit);
  hits.push(hit);
  return true;
}

function troopStep(t,dt,eliteHits,hits){
  if(t.members)return TrooperCorps.step(t,dt,hits);
  if(t.returnedRound===state.round)return;
  if(t.hp<=0)return;
  t.workRate=0;
  if(reply785(t,hits))return;
  const docks=border(state.site[t.side]),routes=state.mineSelection[t.side];
  if(t.mode!=='back'&&(t.mine==null||!routes[t.mine])){
    if(!routes.some(Boolean))return;
    distributeTroopers(t.side);
    if(t.mine==null)return;
  }
  const pan=t;
  if(t.mode==='mining'){
    if(!miningCellAt(t)||miningBlocked(t,t)||rivalAtFace(t,t)){
      t.mode='to';t.progress=0;t.face=null;delete t.chippedAt;return;
    }
    const attacker=state.troops.find(e=>e.side!==t.side&&canHoldTrooperContact(e)&&trooperCanReach(t,e));
    if(attacker){troopAttack(t,attacker,hits);return}
    // Enemy elites never interrupt mining by mere proximity.
    const old=t.progress;
    const efficiency=mineTileFactor(state,t.side,t.mine,t);
    t.workRate=(1+state.upgrades[t.side][1]*.12)*(state.environment.kind==='vein'&&t.mine===state.environment.current?state.environment.rules.multiplier:1)*efficiency;
    t.progress+=dt*t.workRate;
    const contact=CombatArt.miningContactPhase;
    if(Math.floor(CombatArt.miningCycles(t.progress,t.variant)-contact)>Math.floor(CombatArt.miningCycles(old,t.variant)-contact)){
      t.chippedAt=state.elapsed;
      audio('mineHit',pan);
    }
    if(t.progress>=5){
      t.carry=coriumMineYield(t.mine);t.raided=false;
      if(state.missionStats&&t.side===0&&state.environment.kind==='vein'&&t.mine===state.environment.current)state.missionStats.resonance.add(t.mine);
  if(state.tacticalStats){const a=state.tacticalStats.sides[t.side];a.loads++;a.mined+=t.carry;}
t.cargoOrigin=t.mine;t.face=cellKey(t);t.progress=0;t.mode='back';t.loadedAt=state.elapsed;
      t.haulStarted=false;audio('pickup',pan);vfx('mine',t.x,t.y,t.side);
    }
    return;
  }
  if(SeasonActives.current(t,'bind'))return;
  const contact=CoriumEnergy.enabled()&&state.phase==='action'?TROOP_CONTACT_SECONDS/attackTempo785:TROOP_CONTACT_SECONDS;
  const speed=troopTime785(),previous=t.move;
  t.move+=dt;
  const stepReady=t.move+1e-9>=speed;
  if(stepReady)t.move=Math.max(0,t.move-speed);
  else if(previous+1e-9>=contact||t.move+1e-9<contact||
    !state.troops.some(e=>e.side!==t.side&&canHoldTrooperContact(e)&&trooperCanReach(t,e)))return;
  const returning=t.mode==='back';
  const access=returning?null:mineDestination(t);
  if(!returning){
    if(!access){t.face=null;return}
    t.face=cellKey(access);
  }
  const goals=returning?docks:[access];
  const distances=oreDistance(returning?'dock'+state.site[t.side]:'face'+t.face,goals);
  const current=distances[t.y*fieldSize()+t.x];
  if(current===0){
    if(!stepReady)return;
    if(returning){
      if(t.carry>0){
        state.deliveryCues.push({at:state.elapsed,x:t.x,y:t.y,lane:t.lane,amount:t.carry});
        // A route change during the return leg must not reattribute this load.
        if(t.cargoOrigin===0)state.richDeposits[t.side]+=t.carry;
        if(state.missionStats&&t.side===0&&Number.isInteger(t.cargoOrigin))state.missionStats.origins.add(t.cargoOrigin);
  if(state.tacticalStats){if(t.cargoOrigin===0)state.tacticalStats.sides[t.side].central+=t.carry;}

        t.cargoOrigin=null;
        state.deposits[t.side]+=t.carry;state.corium[t.side]+=t.carry;t.unloadedAt=state.elapsed;
  if(state.tacticalStats){state.tacticalStats.sides[t.side].arrivals++;}

        const recovered=Math.min(t.maxhp-t.hp,t.maxhp*state.economy.deliveryHealPercent/100);
        if(recovered>0){t.hp+=recovered;t.healedAt=state.elapsed}
        audio('deposit',pan);vfx('cash',t.x,t.y,t.side);
      }
      t.carry=0;t.mode='to';t.progress=0;t.face=null;
    }else if(miningCellAt(t)&&!miningBlocked(t,t)&&!rivalAtFace(t,t)){
      t.mode='mining';t.progress=0;
    }
    return;
  }
  if(current<1)return;
  let next=neighbors(t.x,t.y).find(p=>p.x>=0&&p.x<fieldSize()&&p.y>=0&&p.y<fieldSize()&&distances[p.y*fieldSize()+p.x]===current-1);
  if(!next)return;
  {
    const enemies=state.troops.filter(e=>e.side!==t.side&&canHoldTrooperContact(e)&&trooperCanReach(t,e));
    const blockingTrooper=enemies.find(e=>cellKey(e)===cellKey(next));
    const foe=blockingTrooper||enemies[0];
    if(foe){
      if(!stepReady)t.move=Math.max(0,t.move-contact);
      troopAttack(t,foe,hits);return;
    }
    if(!stepReady)return;
    // In both phases, route around hostile elites rather than attack them.
    if(state.captains.some(u=>u.live&&u.side!==t.side&&!dist(u,next))){
      const occupied=new Set(state.captains.filter(u=>u.live&&u.side!==t.side).map(cellKey));
      occupied.delete(cellKey(t));
      const detour=buildOreDistances(goals,occupied),cost=detour[cellKey(t)];
      if(cost<1)return;
      next=neighbors(t.x,t.y).find(p=>valid(p.x,p.y)&&detour[cellKey(p)]===cost-1);
      if(!next)return;
    }
  }
  // Contact resolves first. Friendly miners never queue behind one another.
  if(access&&cellKey(next)===t.face&&rivalAtFace(t,next,true))return;
  if(t.carry>0&&!t.haulStarted){t.haulStarted=true;audio('haul',pan)}
  t.stepDuration=speed;t.stepAt=state.elapsed;t.ix=t.x;t.iy=t.y;t.x=next.x;t.y=next.y;t.hit=.12;
  if(t.foreman&&!t.carry)queueMotionCue(speed*.50,'step',t,t.side);
}
function factionOf(unit) {
  return unit.faction || (state.teams[unit.side]);
}
function weaponCue(source,fallback,guard=false){
  const type=source.id&&typeof EliteWeapons!=='undefined'&&EliteWeapons.type(source.id);
  return type?(guard?'guard/':'weapon/')+type:guard?(fallback==='slash'?'guardBlade':'guardShot'):fallback;
}
// Presentation history only. Do not include cadence in saves or game stats.
const contactHistory=new WeakMap();
function animateStrike(source,target,counter=false,aim=null,result=null,spread=false) {
  const now=state.elapsed, kind=source.attack_type || '사격';
  if(!source.id && now-source.strike?.at<.09)return;
  const duration=kind==='근접' ? .31 : source.id ? .26 : .19;
  const a=CombatArt.position(source,now),b=aim||CombatArt.position(target,now);
  if(!spread||source.strike?.at!==now){
    // Stamp the public strike once. A dropped render frame or a second
    // recipient of the same hit cannot advance the animation sequence.
    const prev=source.strike,gap=now-prev?.at;
    // Slow attacks still rotate through all stances. Only recovery uses
    // the elapsed interval to decide how much momentum carries over.
    const beat=gap===0?prev.beat:gap>0?((prev.beat||0)+1)%12:0;
    source.strike={at:now,sx:a.x,sy:a.y,tx:b.x,ty:b.y,duration,melee:kind==='근접',result,
      take:gap===0?prev.take??0:gap>0?(prev.take??0)+1:0,
      beat:beat??0,interval:gap===0?prev.interval:gap>0?gap:null};
  }
  target.impact={at:now,sx:a.x,sy:a.y};
  if(shots.length>=96)shots.shift();
  shots.push({eliteId:source.id,rng:source.rng,take:source.strike?.take,deployment:source.deployment,x:a.x,y:a.y,tx:b.x,ty:b.y,side:source.side,faction:factionOf(source),
    lane:source.id?null:(source.lane??source.variant),targetLane:target.id?null:(target.lane??target.variant),
    life:duration,duration,kind,counter,result});
  const impact=result==='graze'?b:CombatArt.position(target,now);vfx('hit',impact.x,impact.y,source.side,target.lane);
}
function leaveBody(unit,source) {
  if(unit.fell)return;
  unit.fell=true;
  if(unit.id)TrooperCorps.perish(unit);
  const pos=CombatArt.position(unit,state.elapsed),from=CombatArt.position(source,state.elapsed);
  state.fallen.push({x:pos.x,y:pos.y,sx:from.x,sy:from.y,at:state.elapsed,
    lastHit:unit.impact?.at===state.elapsed?{...unit.impact}:null,serial:unit.serial,
    duration:unit.id?4.2:3.2,hold:unit.id?2.05:1.4,id:unit.id,side:unit.side,
    role:unit.role,attack_type:unit.attack_type,faction:factionOf(unit),
    variant:unit.variant,...(unit.members?{members:unit.members,tier:unit.tier}:{}),lane:unit.id?null:(unit.lane??unit.variant)});
  vfx('death',pos.x,pos.y,unit.side);
  if(unit.id){
    audio('finish/'+factionOf(unit),pos);
    queueMotionCue(.50,'settle/'+factionOf(unit),pos,unit.side);
  }else queueMotionCue(.23,'fall/'+factionOf(unit),pos,unit.side);
}
// Impacts collected in one fixed tick share the same living participants and death settlement.
function queueHit(hits,source,target,damage,cue,counter=false,rawPower=damage){
  if(!source.id&&target.id||baseImmune(target))return;
  const bypass=!lineOfSight(source,target);
  if(bypass&&(!canBypassCover(source,target)||!basicAttackInRange(source,target,FieldAbilities.stat(source,'rng'))))return;
  const hit={source,target,potential:rawPower,cue,counter,bypass};
  hit.damage=FieldAbilities.impact(source,target,damage,hit);
  if(hits)hits.push(hit);else settleHits([hit]);
}
function damageReceipt(unit){
  let receipt=state.damageCues.get(unit);
  if(receipt?.at!==state.elapsed){
    receipt={...CombatArt.position(unit,state.elapsed),at:state.elapsed,amount:0};
    state.damageCues.set(unit,receipt);
  }
  return receipt;
}
function settleHits(hits){
  const groups=new Map(),lostCrew=new Set();
  for(const hit of hits){
    const {source,target,cue,counter}=hit;
    let group=groups.get(target);
    if(!source.id&&target.id&&!hit.corps&&!hit.returnFire785||(!hit.steelwing&&baseImmune(target))||target.fell||(target.id?!target.live:target.hp<=0))continue;
    if(!group){group=[];groups.set(target,group)}
    hit.potential??=hit.damage;
    if(hit.steelwing){group.push(hit);continue}
    if(target.id&&berthProtection(target))hit.damage*=.5;
    SeasonActives.mitigation(hit,hits);group.push(hit);
    if(hit.damage>0){if(hit.skill){target.impact={at:state.elapsed,sx:source.x,sy:source.y};vfx('hit',target.x,target.y,target.side,target.lane)}
      else {animateStrike(source,target,counter,hit.aim,hit.result,hit.spread);audio(weaponCue(source,cue,hit.result==='intercept'),source)}}
  }
  for(const [target,group] of groups){
    const damage=group.reduce((sum,hit)=>sum+hit.damage,0);
    const hpBefore=target.id?target.curhp:target.hp;
    let dead;
    if(target.id){
      target.curhp=Math.max(0,target.curhp-damage);target.dodge=.18;
      dead=target.curhp===0;target.live=!dead;
    }else{if(target.members)TrooperCorps.hurt(target,damage,group[0].source);else if(group.some(h=>h.steelwing))target.hp=Math.max(0,target.hp-damage);else damageTrooper(target,damage);dead=target.hp===0}
    const lost=hpBefore-(target.id?target.curhp:target.hp);
    if(target.id){
      target.damageTaken=(target.damageTaken||0)+lost;
      const potential=group.reduce((sum,h)=>sum+h.potential,0);
      target.damageBlocked=(target.damageBlocked||0)+Math.max(0,Math.min(hpBefore,potential)-lost);
    }
    let directLoss=0;
    for(const hit of group){
      const actual=damage>0?lost*hit.damage/damage:0;
      if(typeof DeploymentHUD!=='undefined')DeploymentHUD.strike(hit,actual);
      if(state.missionStats&&actual>0&&hit.source.side===0&&target.side===1){
        if(hit.result==='intercept')state.missionStats.guard++;
        if(hit.result==='predicted'&&hit.source.id&&!hit.spread)state.missionStats.predictions++;
      }
      if(hit.source.id&&hit.source.side!==target.side)hit.source.damageDealt=(hit.source.damageDealt||0)+actual;
      if(hit.protecting){
        const receipt=damageReceipt(target);
        receipt.sacrifice=(receipt.sacrifice||0)+actual;
        if(hit.fullyRedirected)damageReceipt(hit.protecting).protected=true;
      }else if(actual>0){
        directLoss+=actual;
        const receipt=damageReceipt(target);
        const kind=hit.result==='predicted'&&hit.source.id&&!hit.spread&&state.economy.tactics.predicted>1?'predicted':
          hit.result==='intercept'||hit.result==='graze'?hit.result:'hit';
        // Same-tick crossfire may contain several different outcomes.
        const parts=receipt.parts??={};
        parts[kind]=(parts[kind]||0)+actual;
        // Keep the resolved category, even for a fatal hit. A secondary
        // splash is not another direct prediction.
        const contacts=receipt.contacts??={};
        let beat=contactHistory.get(target);
        if(!beat||beat.at!==receipt.at){
          beat={at:receipt.at,take:beat&&beat.at<receipt.at?(beat.take+1)%4:0};
          contactHistory.set(target,beat);
        }
        const rank={intercept:1,graze:2,hit:3,predicted:4};
        if(!contacts[kind]||contacts[kind].loss<actual){
          const pos=CombatArt.position(hit.source,state.elapsed);
          contacts[kind]={at:receipt.at,take:beat.take,result:kind,sx:pos.x,sy:pos.y,x:receipt.x,y:receipt.y,
            lane:target.id?null:(target.lane??target.variant),loss:actual,serial:hit.source.deployment};
        }
        // All parts keep their VFX. One body plays the strongest reaction.
        target.impact=Object.values(contacts).reduce((a,b)=>rank[b.result]>rank[a.result]?b:a);
      }
      if(lost>0&&!hit.steelwing){CoriumEnergy.contact(hit,actual);RolePassives.confirmed(hit,actual);SeasonActives.confirmed(hit,actual)}
    }
    if(!target.id&&!dead&&lost>0){if(!target.members)rememberHit785(target,group);else if(group.some(h=>h.damage>0&&h.source.role==='control'))target.slowUntil=state.elapsed+1.6;}
    if(directLoss>0){
      const receipt=damageReceipt(target);
      // Mixed or redirected damage must not label the entire number as a critical.
      const critical=state.economy.tactics.predicted>1&&
        group.every(h=>h.protecting||h.damage<=0||h.result==='predicted'&&!h.spread);
      if(critical&&(!receipt.amount||receipt.critical))receipt.critical=true;
      else if(receipt.critical)delete receipt.critical;
      receipt.amount+=directLoss;
    }
    if(lost>0&&target.id)audio(berthProtection(target)?'armorHit':'receive/'+(target.impact?.at===state.elapsed?target.impact.result||'hit':'hit'),target);
    if(lost>0&&state.tacticalStats&&state.phase==='action'){
      state.tacticalStats.damage+=lost;
  if(state.tacticalStats){for(const h of group)if(h.source.id&&h.source.side!==target.side)state.tacticalStats.sides[h.source.side].damage[state.round<=5?0:state.round<=15?1:2]+=lost*h.damage/damage;}

      for(const hit of group)if(hit.result){const u=state.tacticalStats.units[hit.source.id];const actual=lost*hit.damage/damage;u.damage+=actual;if(hit.result==='intercept')u.guardDamage+=actual;else if(!hit.source.order.landed){hit.source.order.landed=true;u.landed++}}
    }
    if(!dead)continue;
    const totals=new Map();
    for(const hit of group)totals.set(hit.source,(totals.get(hit.source)||0)+Math.max(0,hit.damage));
    const source=[...totals].sort(([a,x],[b,y])=>y-x||(FieldAbilities.key(a)<FieldAbilities.key(b)?-1:1))[0][0];
    if(state.missionStats&&source.side===0&&target.side===1&&!target.id&&target.carry>0)state.missionStats.convoy++;
    if(source.id&&target.id&&source.side!==target.side){
      source.eliteKills=(source.eliteKills||0)+1;
      if(source.skillId==='PM12')CoriumEnergy.gain(source,25);
      if(source.skillId==='PB06'&&source.eliteKills<=5)
        source.feedback={at:state.elapsed,text:'공격력 +'+source.eliteKills*6+'%',color:'#ffbe6e'};
    }
    if(target.id)state.formationDirty=true;else lostCrew.add(target.side);
    target.removedAt=state.elapsed;
  if(state.tacticalStats){const a=state.tacticalStats.sides;if(target.id)a[target.side].deaths++;else if(source.side!==target.side)a[source.side].crewKills++;}

    // Only prolong a pose for a resolved direct strike by this attacker.
    if(target.id&&source.id&&source.strike?.at===state.elapsed&&
       group.some(h=>h.source===source&&h.damage>0&&!h.spread&&!h.skill&&!h.steelwing&&!h.protecting))
      source.strike.finishing=true;
    credit785(source,target);
    leaveBody(target,source);
    if(state.report)state.report[target.side?'kills':'losses']++;
    const skillKill=group.find(h=>h.source===source&&h.skill&&h.damage>0);
    if(!target.id&&skillKill){const metric=SeasonActives.row({id:skillKill.skill});metric.crewKills++;metric.cargoLost+=target.carry||0}
    const before=state.corium[source.side];
    if(source.side!==target.side)FieldAbilities.emit('kill',source,target);
    if(!target.id){state.lostCargo+=Math.max(0,target.carry-(state.corium[source.side]-before));target.carry=0}
  }
  replenishCrew(lostCrew);
}
// Legacy entry point retained for simulation/test callers; proximity alone never initiates combat with an elite.
function contactElite(t,elite,batch,hits){return false}
function trooperAttackPower(base){return base*state.economy.trooperCombat.attackPercent/100}
function troopAttack(t,enemy,hits){
  if(enemy.id||!trooperCanReach(t,enemy))return;
  const rate=CoriumEnergy.enabled()&&state.phase==='action'?attackTempo785:1;
  const damage=trooperAttackPower(18+state.upgrades[t.side][0]*2)/rate*(1-Math.min(.65,state.upgrades[enemy.side][0]*.02));
  queueHit(hits,t,enemy,damage,'rifle');
}
function strikeTrooper(elite,trooper,power,hits){
  const armor=Math.min(.6,state.upgrades[trooper.side][0]*.02);
  queueHit(hits,elite,trooper,power*(1-armor)*state.economy.trooperCombat.eliteDamageTakenPercent/100,elite.attack_type==='근접'?'slash':'shot');
}
// Never settle trooper-to-elite contact, even if a caller supplies an old batch.
function resolveTrooperHits(eliteHits,batch){return false}
let effectSeed=8542;
function effectRandom(){
  effectSeed=(Math.imul(effectSeed,1664525)+1013904223)>>>0;
  return effectSeed/4294967296;
}
const particlePalette={
  predicted:['#fff3ad','#ffca55','#ff922e'],graze:['#b2dbdc','#e9f7f4'],miss:['#b1c9cf','#7da2ac'],
  blocked:['#d6b998','#95847c'],shield:['#bef4ff','#77abc5'],hit:['#fff4c7','#ffc16a','#ed7844'],death:['#62544c','#96867a','#c0ac8c'],
  mine:['#fbd6ff','#d797fa','#bc69cf'],cash:['#e9b5ff','#fff1cf'],withdraw:['#cce5e8','#8fafc3']
};
function vfx(type,x,y,side=0,lane){
  if(state?.settlingCommand)return;
  if(globalThis.CORIUM_VIEW?.particles===false)return;
  const tones=particlePalette[type]||(side?['#ffac7e','#ffe9ac']:['#84e5db','#e6fbdb']);
  const lean=globalThis.CORIUM_VIEW?.quality==='low'||globalThis.CORIUM_VIEW?.reduceMotion;
  const count=Math.ceil((type==='deploy'?20:type==='death'?11:type==='hit'?5:8)*(lean?.5:1));
  if(particles.length+count>240)particles.splice(0,particles.length+count-240);
  for(let i=0;i<count;i++){
    const angle=effectRandom()*Math.PI*2,speed=7+effectRandom()*(type==='deploy'?27:19);
    const max=(type==='hit'?.16:.34)+effectRandom()*.29;
    particles.push({type,x,y,lane,life:max,max,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed*.48,
      lift:8+effectRandom()*25,height:type==='hit'?16:2,size:1+effectRandom()*(type==='death'?3:1.8),
      color:tones[i%tones.length],ring:i===0});
  }
}
// At 50ms fixed ticks v0.32 landed 33 volleys at ATK / 35 in a full round.
// ATK is the full unmodified basic-attack budget.
const roundAttackFactor=1;
const attackTempo785=1.5;
function attackCount(cp){
  const normal=Math.max(1,Math.round(FieldAbilities.stat(cp,'spd')/10));
  return CoriumEnergy.enabled()?Math.ceil(normal*attackTempo785):normal;
}
function interval785(budget){
  const original=Math.round(budget/attackTempo785);
  return CFG.action/(Math.max(1,original)*attackTempo785*ELITE_TEMPO);
}
const volleyWindow=10;
function volleyPower(cp,volleys){return FieldAbilities.stat(cp,'atk')*roundAttackFactor/volleys}
const tacticalLabel={hit:'타격',predicted:'적중',graze:'스침',evade:'회피',miss:'불발',
  blocked:'차단',intercept:'경계',protected:'기지 보호'};
function followAfterSkill(u){
  if(CoriumEnergy.enabled()&&!u.order?.autoAdvance)return;
  const order=u.order, aim=u.pursuitAim||order;
  if(!u.live||state.phase!=='action'||currentCommand(u)!=='attack'||u.attackClosed||
     order?.kind!=='attack'||!order.remaining||!aim.followWindow)return;
  const enemy=state.captains.find(v=>v.live&&v.side!==u.side&&v.id===aim.originalId&&
    v.deployment===aim.originalDeployment);
  // Only the caster can reacquire. Lock a new cell once, never track the unit.
  if(!enemy||dist(u,enemy)!==1||!lineOfSight(u,enemy))return;
  aim.to=tilePosition(enemy);aim.occupied=true;aim.followWindow=false;
  order.result=null;u.windup=null;delete order.forecastUntil;
}
function fixedTileOutcome(cp,order,occupant,range){
  const tile=order.to;
  if(occupant){
    if(!basicAttackInRange(cp,tile,range)||!basicAttackSight(cp,tile))return {result:'blocked'};
    // An occupied order always prefers the current occupant. Prediction is
    // reserved for a tile ordered empty and never attaches to an individual.
    return {result:order.occupied?'hit':'predicted',target:occupant};
  }
  const original=order.occupied&&resolveFoe786(cp,{
    round:state.round,id:order.originalId,deployment:order.originalDeployment,serial:order.originalSerial
  });
  if(original&&(original.escapeRound===state.round||!basicAttackInRange(cp,original,range)))
    return {result:'evade',target:original};
  // The departing enemy can step between us and the original tile. It
  // cannot be its own screen. Cover on either ray still blocks a graze.
  if(!basicAttackInRange(cp,tile,range)||!basicAttackSight(cp,tile,false,null,cp,original)||
     original&&!basicAttackSight(cp,original))return {result:'blocked'};
  return original?{result:'graze',target:original}:{result:'miss'};
}
function resolveTile(cp,order=cp.pursuitAim||cp.order){
  if(order.structure==='carrier'){
    if(order.siegeRound!=null&&(order.siegeRound!==state.round||dist(cp,order.expected)||
      !inHomeBerth(cp,cp,order.site)||currentCommand(cp)!=='attack'||
      cp.stepAt!=null&&state.elapsed+1e-8<cp.stepAt+cp.stepDuration))return {result:'spent'};
    return order.site===state.site[order.side]&&carrierAim(cp,order.side,cp)
      ?{result:'structure',hull:order.side}:{result:'spent'};
  }
  const to=order.to,range=FieldAbilities.stat(cp,'rng');
  if(order.structure==='rock'){
    const rock=RegionEnvironment.rockAt(to);
    if(!rock||!basicAttackInRange(cp,to,range))return {result:'spent'};
    return lineOfSight(cp,to,true)?{result:'structure',rock}:{result:'blocked'};
  }
  const occupant=foeAt(cp,to);
  if(CoriumEnergy.enabled()&&!order.autoAdvance)return fixedTileOutcome(cp,order,occupant,range);
  const old=!occupant&&order.occupied&&resolveFoe786(cp,{
    round:state.round,id:order.originalId,deployment:order.originalDeployment,serial:order.originalSerial
  });
  if(!occupant&&!old&&(order.occupied||order.originalId||cp.shotsFired))return {result:'spent'};
  if(!old&&!basicAttackInRange(cp,to,range))return {result:'spent'};
  // The original elite can step towards us without becoming its own screen.
  if(!basicAttackSight(cp,to,false,null,cp,old))return {result:'blocked'};
  if(old){
    if(!basicAttackInRange(cp,old,range))return {result:'evade',target:old};
    if(!basicAttackSight(cp,old))return {result:'blocked'};
    return {result:'graze',target:old};
  }
  if(!occupant)return {result:'miss'};
  return {result:order.occupied?'hit':'predicted',target:occupant};
}
function closeVolley(cp){
  cp.windup=null;cp.attackClosed=true;cp.order.remaining=0;
  (cp.pursuitAim||cp.order).followWindow=false;
  return false;
}
function tacticalFeedback(cp,result,to,target){
  if(cp.order.result===result)return;
  cp.order.result=result;
  globalThis.CoriumThree?.recordMiss?.(cp,result,state.elapsed,to);
  if(result==='evade'&&target&&target.escapeRound!==state.round)target.evadedAt=state.elapsed;
  if(result==='predicted')audio('predicted',to);
  if(result==='predicted'||result==='graze')vfx(result,to.x,to.y,cp.side);
  if(['miss','blocked','protected'].includes(result))
    cp.feedback={at:state.elapsed,text:tacticalLabel[result],color:'#B0B8C4'};
}
// One defense evaluation at the actual recipient. Split pieces use the same tick and kill ledger.
function roleImpact(source,target,power,hits,meta){
  if(!source.id&&target.id||power<=0||baseImmune(target))return;
  const start=hits.length;
  if(target.id)queueHit(hits,source,target,power*(1-FieldAbilities.defenseOnHit(target)),source.id&&source.attack_type==='근접'?'slash':source.id?'shot':'rifle',false,power);
  else strikeTrooper(source,target,power,hits);
  if(hits.length>start)Object.assign(hits[start],meta);
}
function normalImpact(source,target,power,hits,meta){
  if(!source.id&&target.id||baseImmune(target))return;
  const ward=RolePassives.protector(target,source);
  if(!ward){roleImpact(source,target,power,hits,meta);return}
  const share=RolePassives.settings().sacrifice;
  roleImpact(source,ward,power*share,hits,{...meta,aim:tilePosition(ward),protecting:target,fullyRedirected:share===1,protectedRaw:power*share*(1-FieldAbilities.defenseOnHit(target))});
  roleImpact(source,target,power*(1-share),hits,meta);
}
function flashDenies(cp){
  const blind=SeasonActives.current(cp,'flash');
  if(!blind)return false;
  const metric=SeasonActives.row(blind);
  metric.deniedShots=(metric.deniedShots||0)+1;
  cp.windup=null;
  cp.feedback={at:state.elapsed,text:'실명',color:'#ffedad'};
  return true;
}
function orderedStrike(cp,outcome,to,hits,power){
  if(power>0&&outcome.target&&outcome.result!=='evade'&&flashDenies(cp))return;
  const {target}=outcome;
  const result=outcome.result;
  const aimed=cp.pursuitAim||cp.order;
  aimed.followWindow=!!(cp.order.remaining&&target?.id&&(result==='evade'||result==='graze'));
  if(target&&baseImmune(target)){
    tacticalFeedback(cp,'protected',to);
    const row=state.tacticalStats?.units[cp.id];if(row)row.protected=(row.protected||0)+1;return;
  }
  // Keep the original tile for prediction. Wind-up, impact and particles
  // must converge on just the recipient's final tile on a graze.
  if(result==='graze'&&target)to=tilePosition(target);
  tacticalFeedback(cp,result,to,target);
  const row=state.tacticalStats?.units[cp.id];
  if(row)row[result]=(row[result]||0)+1;
  if(!target||result==='evade')return;
  power*=state.economy.tactics[result];
  if(power<=0)return;
  if(result==='hit'||result==='predicted'||result==='graze'){
    if(CoriumEnergy.enabled())cp.lastFoe786=foeRef786(target);
    normalImpact(cp,target,power,hits,{result,aim:to,suppress:cp.role==='제어'&&result==='predicted'&&state.economy.tactics.predicted>1,pursuing:!!cp.pursuitAim});
    if(cp.role==='화력'&&result!=='graze'&&RolePassives.settings().splash>0){
      const other=RolePassives.splashTarget(cp,target);
      if(other)roleImpact(cp,other,power*RolePassives.settings().splash,hits,{spread:true,aim:tilePosition(other)});
    }
    return;
  }
  const n=hits.length;
  if(target.id)queueHit(hits,cp,target,power*(1-FieldAbilities.defenseOnHit(target)),cp.attack_type==='근접'?'slash':'shot',false,power);
  else strikeTrooper(cp,target,power,hits);
  if(hits.length>n){hits[n].aim=to;hits[n].result=result}
}
function findGuardTarget(cp){
  const eligible=u=>u&&u.side!==cp.side&&targetAlive(u)&&!baseImmune(u)&&
    attackDistance(cp,u)===1&&lineOfSight(cp,u);
  if(eligible(cp.guardFocus))return cp.guardFocus;
  const rank=u=>state.corps?TrooperCorps.rank(cp,u):u.id?0:u.carry>0?1:2;
  let best=null;
  for(const group of [state.captains,state.troops])for(const u of group){
    if(!eligible(u))continue;
    if(!best||rank(u)<rank(best)||rank(u)===rank(best)&&(u.id?u.id.localeCompare(best.id)<0:u.serial<best.serial))best=u;
  }
  return best;
}
function commandIntercepts(hits,units=state.captains){
  if(state.phase!=='action')return;
  for(const cp of units){
    if(!cp.live||cp.order?.kind!=='guard'||(cp.nextGuardAt!=null&&state.time+1e-8<cp.nextGuardAt))continue;
    const modern=CoriumEnergy.enabled();
    if(modern&&(CoriumEnergy.stunned(cp)||cp.autoShotsLeft<=0))continue;
    cp.guardFocus=findGuardTarget(cp);
    if(!cp.guardFocus)continue;
    // A new target inherits the weapon clock. Time without a target
    // never banks extra shots, even after a kill.
    const volleys=cp.order.volleys,due=cp.nextGuardAt;
    const firedAt=due!=null&&state.time-due<BATTLE_STEP+1e-8?due:state.time;
    cp.intercepts++;
    if(modern)cp.autoShotsLeft--;
    cp.nextGuardAt=firedAt+(modern?interval785(volleys):volleyWindow/volleys);
    orderedStrike(cp,{result:'intercept',target:cp.guardFocus},tilePosition(cp.guardFocus),hits,volleyPower(cp,volleys));
  }
}
// The current haul/mining itinerary can cross an empty reserved tile. This only
// keeps its existing shot clock alive; it cannot select a different coordinate.
function inboundElite(cp,aim){
  return state.captains.some(u=>u.live&&u.side!==cp.side&&u.motion?.path.some(p=>!dist(p,aim)));
}
function crewCanReach(cp,to){
  const seconds=Math.max(0,(cp.actionAt??state.time)+volleyWindow-state.time);
  for(const t of state.troops){
    if(t.side===cp.side||t.hp<=0||dist(t,to)>1+seconds/troopTime785())continue;
    let at=t,mode=t.mode,remaining=seconds+t.move;
    for(let step=0;step<25&&remaining>=0;step++){
      if(!dist(at,to))return true;
      if(mode==='mining'){remaining-=(step===0?Math.max(0,5-t.progress):5)/Math.max(.1,t.workRate||1);mode='back'}
      const returning=mode==='back',mine=state.mines[t.mine];
      if(!returning&&(!mine||!state.mineSelection[t.side][t.mine]))break;
      const field=returning?oreDistance('dock'+state.site[t.side],border(state.site[t.side])):oreDistance('mine'+t.mine,neighbors(...mine));
      const d=field[cellKey(at)];
      remaining-=troopTime785();
      if(d<0)break;
      if(!d){mode=returning?'to':'mining';continue}
      if(state.captains.some(u=>u.side!==t.side&&u.live&&trooperCanReach(at,u))||
        state.troops.some(u=>u.side!==t.side&&canHoldTrooperContact(u)&&trooperCanReach(at,u)))break;
      const next=neighbors(at.x,at.y).find(p=>valid(p.x,p.y)&&field[cellKey(p)]===d-1);
      if(!next)break;
      at=next;
    }
  }
  return false;
}
// The two engines share these functions. Never store a live target reference
// in an order: an elite can return from the deck under the same roster ID.
function foeRef786(v){
  return v.id?{round:state.round,id:v.id,deployment:v.deployment}:{round:state.round,serial:v.serial};
}
function resolveFoe786(u,ref){
  if(!ref||ref.round!==state.round)return null;
  const v=ref.id?state.captains.find(e=>e.deployment===ref.deployment&&e.id===ref.id):
    ref.serial!=null&&state.troops.find(e=>e.side!==u.side&&e.serial===ref.serial);
  return v&&v.side!==u.side&&targetAlive(v)&&!baseImmune(v)?v:null;
}
function pursuitTarget786(u){
  if(u.lastFoe786)return resolveFoe786(u,u.lastFoe786);
  // A manually designated enemy can leave before the first shot. Empty
  // prediction cells, terrain and hull orders never confer a target lock.
  const o=u.order;
  if(!o?.occupied||o.structure||o.autoAdvance||o.kind!=='attack')return null;
  return resolveFoe786(u,{round:state.round,id:o.originalId,deployment:o.originalDeployment,serial:o.originalSerial});
}
function pursuitLeft786(u){
  const until=state.cooldowns[FieldAbilities.key(u)+'/pursue']?.round;
  return Math.max(0,(until||0)-state.round);
}
function canPursue786(u){
  if(waitingForCommand(u))return false;
  return !!(CoriumEnergy.enabled()&&state.phase==='action'&&state.winner===null&&!state.pause&&
    u?.live&&u.actionCommands?.includes('pursue')&&u.motion?.status==='done'&&
    !inHomeBerth(u)&&!u.order?.structure&&u.order?.kind!=='guard'&&
    (!currentCommand(u)||currentCommand(u)==='attack')&&!u.commands?.includes('withdraw')&&
    u.autoShotsLeft>0&&u.mov>0&&!pursuitLeft786(u)&&
    !CoriumEnergy.stunned(u)&&!SeasonActives.current(u,'bind')&&!RolePassives.suppressed(u)&&
    pursuitTarget786(u));
}
function pursue786(u){
  if(!canPursue786(u))return false;
  const v=pursuitTarget786(u),m=u.motion;
  // Switch from fixed fire to the shared movement scheduler. Preserve
  // initiative, the original hit budget, and the energy charge.
  if(currentCommand(u)==='attack'){
    m.nextShot=u.tileNextAt;
    m.didEngage=true;
    u.commands=[];u.actionIndex=0;u.actionAt=null;
  }
  m.freeAimCancelled=false;
  u.rejoining=false;delete u.idlePostAt;u.chase786=foeRef786(v);u.autoMoveLeft=Math.floor(u.mov);
  u.order=u.windup=u.pursuitAim=u.pursuitMark=null;
  state.cooldowns[FieldAbilities.key(u)+'/pursue']={round:state.round+3};
  u.feedback={text:'추격',at:state.elapsed,color:'#72e6ff'};
  return true;
}
function chaseAim786(u,origin,range){
  const v=resolveFoe786(u,u.chase786);
  if(!v||!basicAttackInRange(origin,v,range)||!basicAttackSight(origin,v,false,null,u))return null;
  return !v.id&&foeAt(u,v)!==v?null:v;
}

function cancelFreeAim305(u){
  u.chase786=null;
  if(u.motion){
    // Do not walk back into the danger just escaped. Return fire from safety.
    u.motion.freeAimCancelled=true;
    u.motion.autoMove=false;
  }
  if(u.order?.autoAdvance){
    u.order=null;
    u.pursuitMark=u.pursuitAim=u.windup=null;
  }
}
function freeReady305(u){
  const m=u.motion;
  if(u.rejoining||!u.live||!m||state.phase!=='action'||state.time>CFG.action+1e-8||
     !u.autoShotsLeft||m.status!=='done'||currentCommand(u)||
     u.order&&!u.order.autoAdvance||u.commands.some(k=>k!=='move')||
     CoriumEnergy.stunned(u)||state.castQueue.some(r=>r.unit===u))return false;
  if(u.stepAt!=null&&state.elapsed+1e-8<u.stepAt+u.stepDuration)return false;
  m.autoMove=false;
  return true;
}
function freeLock305(u,v){
  const o=u.order;
  return o?.autoAdvance&&(v.id?v.deployment===o.originalDeployment:v.serial===o.originalSerial);
}
// Pure campaign policy. A command and line of sight always beat doctrine.
function doctrine400(s,u){
  if(s.matchMode!=='campaign'||s.rival||!s.energyCombat)return null;
  if(!u.side)return s.orders400?.[u.id]||null;
  if(!s.campaignDifficulty)return null;
  const faction=s.teams?.[1],leader=s.squadIds?.[1]?.[0];
  const behind=s.corium[0]-s.corium[1]>1200;
  const focus=behind?'cargo':faction==='black_comet'?'troop':faction==='monarch'?'weak':'elite';
  const posture=behind?'press':faction==='astra'&&u.curhp<u.hp*.45?'hold':
    faction==='union'?'line':u.id===leader?'line':'press';
  return {focus,posture};
}
function preference400(policy,u,v,s){
  const hp=v.id?v.curhp:v.hp;
  const kind=v.id?0:v.carry>0?1:2;
  if(policy.focus==='troop')return v.id?2:v.carry>0?0:1;
  if(policy.focus==='cargo')return !v.id&&v.carry>0?0:v.id?1:2;
  if(policy.focus==='weak')return hp;
  if(policy.focus==='assist'){
    for(const a of s.captains){
      if(a===u||!a.live||a.side!==u.side||Math.max(Math.abs(a.x-u.x),Math.abs(a.y-u.y))>2)continue;
      if(a.order?.kind==='attack'&&a.order.to?.x===v.x&&a.order.to?.y===v.y)return -1;
    }
  }
  return kind;
}
function follow400(s,u,policy,p){
  if(!policy||policy.posture==='press')return true;
  if(policy.posture==='hold')return false;
  const w=s.environment?.warning;
  if(w&&p.x>=w.x&&p.y>=w.y&&p.x<w.x+w.size&&p.y<w.y+w.size)return false;
  if(policy.posture!=='line')return true;
  const gap=(a,b)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y));
  let closest=Infinity,next=Infinity;
  for(const a of s.captains){
    if(a===u||!a.live||a.side!==u.side||a.hidden)continue;
    closest=Math.min(closest,gap(a,u));next=Math.min(next,gap(a,p));
  }
  return !Number.isFinite(closest)||next<=2||next<closest;
}

function freeTarget305(u,origin,range){
  if(u.chase786)return chaseAim786(u,origin,range);
  const policy=doctrine400(state,u);
  // Resolve a stacked tile to the same recipient as a basic attack.
  let best=null,rank=Infinity,gap=Infinity;
  for(const group of [state.captains,state.troops]){
    for(const v of group){
      if(v.side===u.side||!targetAlive(v)||baseImmune(v)||!basicAttackInRange(origin,v,range))continue;
      const priority=state.corps?TrooperCorps.rank(u,v)+(policy&&!u.side?Math.min(1,preference400(policy,u,v,state))*.2:0):policy&&!u.side?preference400(policy,u,v,state):v.id?0:v.carry>0?1:2,d=attackDistance(origin,v);
      if(!v.id&&foeAt(u,v)!==v||!basicAttackSight(origin,v,false,null,u))continue;
      if(!state.corps&&origin===u&&freeLock305(u,v))return v;
      if(priority>rank||priority===rank&&d>gap)continue;
      if(priority===rank&&d===gap&&(v.id?best.id&&v.id>=best.id:best.id||v.serial>=best.serial))continue;
      best=v;rank=priority;gap=d;
    }
    if(!state.corps&&best&&(!policy||policy.focus==='elite'))return best;
  }
  return best;
}
function freeFire305(u,hits){
  if(!freeReady305(u))return;
  if(u.chase786&&!resolveFoe786(u,u.chase786)){
    u.chase786=u.order=u.windup=null;
    u.motion.freeAimCancelled=true;
  }
  const m=u.motion,v=freeTarget305(u,u,FieldAbilities.stat(u,'rng'));
  if(!v){
    u.windup=null;
    if(u.order?.autoAdvance)u.order=null;
    u.pursuitAim=null;
    return;
  }
  if(!freeLock305(u,v)){
    const old=u.pursuitMark;
    u.order={kind:'attack',autoAdvance:true,occupied:true,actual:tilePosition(u),
      to:tilePosition(v),originalId:v.id||null,originalDeployment:v.deployment,originalSerial:v.serial,
      budget:m.fireBudget,remaining:u.autoShotsLeft};
    if(!m.didEngage&&state.tacticalStats)state.tacticalStats.units[u.id].orders++;
    m.didEngage=true;
    u.pursuitAim=u.windup=null;
    if(u.role==='돌격'&&old&&(old.id?old.curhp:old.hp)<=0){
      u.pursuitAim=u.order;
      FieldAbilities.cue('pursuit',u,1,v);
    }
    if(u.role==='돌격')u.pursuitMark=v;
  }
  const o=u.order;
  if(dist(o.to,v)||dist(o.actual,u)){
    o.to=tilePosition(v);o.actual=tilePosition(u);u.windup=null;
  }
  // A late arrival, an interrupted windup and a new target all keep one
  // cadence. Rounding back by at most one physics tick avoids cumulative drift.
  const due=m.nextShot??state.time,delay=due-state.time;
  if(delay>1e-8){
    if(delay<=.18&&!u.windup&&!SeasonActives.current(u,'flash'))
      u.windup={at:state.elapsed,duration:delay,tx:v.x,ty:v.y};
    return;
  }
  m.nextShot=(delay>=-BATTLE_STEP-1e-8?due:state.time)+interval785(m.fireBudget);
  u.windup=null;
  u.shotsFired++;
  o.remaining=--u.autoShotsLeft;
  o.freeDone=!o.remaining;
  orderedStrike(u,{result:'hit',target:v},o.to,hits,volleyPower(u,m.fireBudget));
}
function freeStep305(u,occupied,range){
  // Initial approach stays autonomous. Following an escaping opponent
  // after contact requires an explicit command, even in press formation.
  if(!u.chase786&&resolveFoe786(u,u.lastFoe786))return null;
  const policy=u.chase786?null:doctrine400(state,u);
  if(policy?.posture==="hold")return null;
  // Search for a legal firing cell, even if the whole path costs more than
  // this phase allows. Only its first orthogonal step is ever committed.
  const queue=[{at:u,first:null}],seen=new Set(occupied);
  // Yield the remaining path of a friendly command, never an enemy plan.
  for(const ally of state.captains){
    if(ally.live&&ally.side===u.side&&currentCommand(ally)==='move')
      for(const p of ally.motion.path)seen.add(cellKey(p));
  }
  for(let i=0;i<queue.length;i++){
    const {at,first}=queue[i];
    for(const p of neighbors(at.x,at.y)){
      if(!valid(p.x,p.y)||seen.has(cellKey(p))||inHomeBerth(u,p)||!follow400(state,u,policy,p))continue;
      seen.add(cellKey(p));
      if(freeTarget305(u,p,range))return first||p;
      queue.push({at:p,first:first||p});
    }
  }
  return null;
}
function freeWalk305(){
  // Explicit movement has already settled. All autonomous claims use the
  // same resulting board. No swaps, displacement or occupancy races here.
  const clock=state.elapsed,claims=new Map();
  let occupied;
  for(const u of state.captains){
    if(!u.chase786||!(u.autoMoveLeft>0)||u.motion?.freeAimCancelled||u.order||!freeReady305(u)||clock+1e-8<u.nextMoveAt||
       SeasonActives.current(u,'bind'))continue;
    if(!state.captains.some(v=>v.side!==u.side&&v.live)&&
       !state.troops.some(v=>v.side!==u.side&&v.hp>0&&!baseImmune(v)))continue;
    const range=FieldAbilities.stat(u,'rng');
    if(freeTarget305(u,u,range))continue;
    occupied??=new Set([...state.captains,...state.troops].filter(targetAlive).map(cellKey));
    const next=freeStep305(u,occupied,range);
    if(!next){u.nextMoveAt=clock+.25;continue}
    const key=cellKey(next),other=claims.get(key),speed=FieldAbilities.stat(u,'spd');
    if(!other||speed>other.speed||speed===other.speed&&(u.id<other.u.id||u.id===other.u.id&&u.side<other.u.side))
      claims.set(key,{u,next,speed});
  }
  for(const {u,next} of claims.values()){
    const m=u.motion,steps=m.autoSteps??=[];
    const strideEnd=u.stepAt+u.stepDuration;
    const continuous=steps.length&&clock>=strideEnd&&clock-strideEnd<=BATTLE_STEP+1e-8;
    u.passing=false;u.stepAt=continuous?strideEnd:clock;u.stepDuration=state.stepTime;
    u.sx=u.x;u.sy=u.y;u.x=next.x;u.y=next.y;u.nextMoveAt=u.stepAt+u.stepDuration;
    u.locomotion={at:u.stepAt,entry:false,exit:false,index:steps.length};
    state.formationDirty=true;
    m.autoMove=true;steps.push(next);u.autoMoveLeft--;
    u.order=null;u.windup=u.pursuitAim=null;
    if(u.faction==='monarch')FieldAbilities.emit('acceptedStep',u);
    queueEliteStep(u);
  }
}
function currentCommand(cp){return cp.commands?.[cp.actionIndex]}
function finishCommand(cp){
  const from=currentCommand(cp);if(typeof Feedback!=='undefined')Feedback.order(cp,'complete',from);
  cp.actionIndex++;cp.actionAt=null;cp.skillStarted=false;
  if(from==='attack'){
    cp.windup=null;
    if(cp.order?.kind==='attack'&&cp.order.remaining>0)closeVolley(cp);
  }
  const to=currentCommand(cp);
  cp.commandTransition=to?{from,to,at:state.elapsed}:null;
}
function canContinueElite(u){
  if(!u.live||waitingForCommand(u))return false;
  const cmd=currentCommand(u),m=u.motion;
  if(u.stepAt!=null&&state.elapsed+1e-8<u.stepAt+u.stepDuration)return true;
  if(cmd==='move'||cmd==='withdraw'||cmd?.startsWith('skill/')||
     u.exchangeLeader&&m?.status!=='done')return true;
  // The last hit may have filled the gauge after this tick's cast pass.
  // Use exactly the caster's eligibility and targeting, without casting.
  if(CoriumEnergy.value(u)>=100&&CoriumEnergy.attempt(u,true))return true;
  if(!(u.autoShotsLeft>0))return false;
  const beforeEnd=at=>(at??0)<=state.actionDeadline+1e-8;
  if(cmd==='guard')return beforeEnd(u.nextGuardAt)&&!!findGuardTarget(u);
  if(cmd==='attack'&&!u.order?.autoAdvance){
    if(!u.order?.to||u.attackClosed||!beforeEnd(u.tileNextAt))return false;
    const shot=resolveTile(u,u.order);
    return shot.result==='structure'||!!(shot.target&&shot.result!=='evade'&&
      shot.result!=='blocked'&&targetAlive(shot.target)&&!baseImmune(shot.target));
  }
  if(cmd||!m||m.status!=='done'||u.rejoining||u.order&&!u.order.autoAdvance||
     u.commands?.some(k=>k!=='move')||!beforeEnd(m.nextShot))return false;
  const range=FieldAbilities.stat(u,'rng');
  if(freeTarget305(u,u,range))return true;
  if(!u.chase786||!(u.autoMoveLeft>0)||m.freeAimCancelled||!resolveFoe786(u,u.chase786))return false;
  const occupied=new Set([...state.captains,...state.troops].filter(targetAlive).map(cellKey));
  return !!freeStep305(u,occupied,range);
}
function fieldActionsPending(){
  if(state.time+1e-8>=CFG.action)return false;
  // Scripted playback (including the three-second delivery exercise)
  // owns its observation time. Actual practice matches use normal rules.
  if(state.matchMode==='tutorial')return true;
  if(state.castQueue.some(r=>r.unit?.live&&!waitingForCommand(r.unit)&&
      (r.round==null||r.round===state.round))||state.wings?.length||
     state.zones?.some(z=>['flash','fuse','bomb','bell','orbital'].includes(z.effect)))return true;
  if(state.carrierReply?.some((r,side)=>r?.deployment!=null&&state.captains.some(u=>
       u.live&&u.side!==side&&u.deployment===r.deployment)))return true;
  if(state.captains.some(canContinueElite)){
    state.pursuitWindowEnd=null;
    return true;
  }
  // Keep the real-time pursuit button usable on contact loss, once only.
  // Merely having movement points, a skill cooldown or a troop never waits.
  if(state.captains.some(canPursue786)){
    state.pursuitWindowEnd??=state.time+.65;
    if(state.time+1e-8<state.pursuitWindowEnd)return true;
  }
  return false;
}
function settlePredictions(){
  for(const u of state.captains){
    if(!u.live||waitingForCommand(u)||u.shotsFired||u.predictionExpired||
       currentCommand(u)!=='attack'||!u.order?.to||u.order.autoAdvance||
       u.order.occupied||u.order.structure)continue;
    if(resolveTile(u,u.order).result!=='miss')continue;
    u.predictionExpired=true;
    tacticalFeedback(u,'miss',u.order.to);
  }
}
function eliteActionsPending(){
  if(CoriumEnergy.enabled())return fieldActionsPending();
  // Keep the visible countdown on the action clock, including skill-only turns.
  if(state.zones?.some(z=>z.effect==='flash'||z.effect==='fuse'))return true;
  if(state.wings?.length)return true;
  if(state.time+1e-8<(state.responseWindow||0)&&state.captains.some(cp=>cp.live))return true;
  if(state.time+1e-8<(state.actionMinimum||0)&&state.captains.some(cp=>cp.live&&cp.order?.kind==='guard'))return true;
  return state.castQueue.some(r=>r.unit.live)||state.captains.some(cp=>cp.live&&cp.exchangeLeader&&
    (cp.motion.status!=='done'||state.elapsed+1e-8<cp.stepAt+cp.stepDuration))||state.captains.some(cp=>cp.live&&currentCommand(cp)&&currentCommand(cp)!=='guard');
}
function engagement(hits,units=state.captains,localClock=null){
  for(const cp of units){
    const clock=localClock??state.time-3;
    const order=cp.order;
    if(!cp.live||order?.kind!=='attack'||cp.attackClosed)continue;
    const volleys=order.budget||attackCount(cp);
    if(cp.shotsFired>=volleys)continue;
    order.actual??=tilePosition(cp);
    const remaining=(cp.shotsFired+.5)*volleyWindow/volleys-clock;
    if(remaining>.18)continue;
    RolePassives.pursuit(cp);
    if(cp.attackClosed)continue;
    const outcome=resolveTile(cp),aim=outcome.result==='graze'?outcome.target:cp.pursuitAim?.to||order.to;
    if(outcome.result==='spent'){
      if(!volleyMayResume(cp,'spent')){closeVolley(cp);continue}
      outcome.result='miss';
    }
    if(remaining>1e-8){
      if(SeasonActives.current(cp,'flash')){cp.windup=null;continue}
      if(outcome.result==='evade'){cp.windup=null;continue}
      if((outcome.target||outcome.result==='structure')&&!cp.windup)cp.windup={at:state.elapsed,duration:remaining,tx:aim.x,ty:aim.y};
      continue;
    }
    cp.windup=null;cp.shotsFired++;order.remaining=volleys-cp.shotsFired;
    const power=volleyPower(cp,volleys);
    if(order.structure){
      if(outcome.result!=='structure'){tacticalFeedback(cp,outcome.result,aim);order.remaining=0;cp.attackClosed=true;continue}
      if(flashDenies(cp))continue;
      const target={...aim,side:1-cp.side};
      animateStrike(cp,target,false,aim);audio(weaponCue(cp,cp.attack_type==='근접'?'slash':'shot'),cp);
      if(outcome.rock){
        RegionEnvironment.hitRock(outcome.rock);
        if(state.missionStats&&cp.side===0&&outcome.rock.hp<=0)state.missionStats.rocks++;
        cp.attackClosed=true;order.remaining=0;
      }
      else {
        damageCarrier(cp,outcome.hull,power);
      }
      continue;
    }
    orderedStrike(cp,outcome,aim,hits,power);
    if(!outcome.target&&!volleyMayResume(cp,outcome.result))closeVolley(cp);
  }
}
// Losing one firing opportunity must not discard a live target or the
// rest of a predicted volley. No extra time, extra damage or free retarget.
function volleyMayResume(cp,result){
  if(cp.order.structure)return false;
  const aim=cp.pursuitAim||cp.order;
  if(result==='blocked'){
    const original=aim.originalId&&state.captains.find(u=>u.live&&u.side!==cp.side&&
      u.id===aim.originalId&&u.deployment===aim.originalDeployment);
    return !!(foeAt(cp,aim.to)||original||inboundElite(cp,aim.to))&&
      (cp.shotsFired>0||lineOfSight(cp,aim.to,false,null,null));
  }
  if(result!=='spent'&&result!=='miss')return false;
  if(!basicAttackInRange(cp,aim.to,FieldAbilities.stat(cp,'rng')))return false;
  if(inboundElite(cp,aim.to))return true;
  if(aim.originalId)return false;
  if(cp.order.forecastUntil==null||state.time>=cp.order.forecastUntil){
    cp.order.forecast=crewCanReach(cp,aim.to);cp.order.forecastUntil=state.time+.3;
  }
  return cp.order.forecast;
}
function attackCanContinue(cp){
  if(cp.attackClosed||cp.shotsFired>=cp.order.budget)return false;
  const aim=cp.pursuitAim?.to||cp.order.to,outcome=resolveTile(cp);
  if(outcome.result==='structure'||outcome.target&&!baseImmune(outcome.target))return true;
  if(outcome.result!=='blocked'&&cp.role==='돌격'&&cp.pursuitMark&&!targetAlive(cp.pursuitMark)){
    RolePassives.pursuit(cp);if(!cp.attackClosed)return true;
  }
  if(!cp.attackClosed&&volleyMayResume(cp,outcome.result))return true;
  if(outcome.result==='spent'){
    if(!cp.order.structure&&cp.shotsFired<cp.order.budget)
      cp.feedback={at:state.elapsed,text:'표적 이탈',color:'#B0B8C4'};
    return closeVolley(cp);
  }
  if(!cp.shotsFired){orderedStrike(cp,outcome,aim,[],0);cp.shotsFired++}
  else tacticalFeedback(cp,outcome.result,aim);
  return closeVolley(cp);
}
// Complete a finite order and dispatch its successor on the same simulation tick.
// An active cast, a real movement step or an attack cadence still owns its time.
// Damage is settled by the original initiative batch, never by animation callbacks.
function advanceQueuedCommand(cp,hits,movers,deferredAttacks){
  if(CoriumEnergy.enabled()){
    if(CoriumEnergy.stunned(cp))return;
    if(currentCommand(cp)==='attack'&&!cp.order?.autoAdvance){tileFire305(cp,hits);return}
  }
  const limit=(cp.commands?.length||0)+1;
  for(let pass=0;pass<limit&&cp.live;pass++){
    if(!currentCommand(cp)&&CoriumEnergy?.enabled())freeFire305(cp,hits);
    const cmd=currentCommand(cp);if(!cmd)return;
    if(cp.actionAt==null){
      cp.actionAt=state.time;
      if(typeof Feedback!=='undefined')Feedback.order(cp,'dispatch',cmd);
    }
    const age=state.time-cp.actionAt;
    if(cmd==='attack'){
      const aim=cp.pursuitAim?.to||cp.order?.to;
      if(aim&&!cp.shotsFired&&!cp.order.occupied&&!cp.order.structure&&resolveTile(cp).result==='miss'&&inboundElite(cp,aim)){
        deferredAttacks.push(cp);return;
      }
      if(attackCanContinue(cp)){
        engagement(hits,[cp],age+volleyWindow/(2*cp.order.budget));
        if(cp.shotsFired<cp.order.budget&&!cp.attackClosed)return;
      }
    }else if(cmd==='move'){
      if(!age)cp.motion.moveStart=tilePosition(cp);
      if(!age&&dist(cp,cp.motion.start)&&cp.motion.path.length&&dist(cp,cp.motion.path[0])!==1){
        const occupied=new Map(state.captains.filter(u=>u.live&&u!==cp).map(u=>[cellKey(u),u]));
        cp.motion.path=repairRoute(cp,occupied);cp.motion.replans++;
        if(!cp.motion.path.length)stopMotion(cp,'경로 차단');
      }
      if(cp.motion.status!=='done'&&age>=6*FIELD_STEP_SECONDS-1e-8)stopMotion(cp,'경로 차단');
      if(cp.motion.status!=='done'){
        if(state.elapsed+1e-8>=cp.nextMoveAt)movers.push(cp);
        return;
      }
      if(cp.stepAt!=null&&state.elapsed+1e-8<cp.stepAt+cp.stepDuration)return;
    }else if(cmd==='guard'){
      commandIntercepts(hits,[cp]);return;
    }else if(cmd==='withdraw'){
      // The terminal boarding command is settled after all this tick's damage.
      return;
    }else{
      const id=cmd.slice(6);
      if(!cp.skillStarted)cp.skillStarted=FieldAbilities.request(cp.side,cp,cp.skillTargets[cmd],id);
      if(cp.skillStarted&&state.castQueue.some(r=>r.unit===cp&&r.id===id))return;
    }
    finishCommand(cp);
    // A second damaging order must see the first order's settled outcome.
    // Movement already commits after this batch; other orders use the next
    // fixed tick if a hit is awaiting settlement. The visual handoff is immediate.
    if(currentCommand(cp)!=='move'&&hits.some(hit=>hit.source===cp&&hit.damage>0))return;
  }
}
function battleTick(dt){
  state.time+=dt;
  // Attacks and skills retain initiative; movement claims share one pre-move board.
  const groups=new Map();
  for(const cp of state.captains){
    if(!cp.live)continue;
    if(waitingForCommand(cp))continue;
    const speed=FieldAbilities.stat(cp,'spd');
    if(!groups.has(speed))groups.set(speed,[]);
    groups.get(speed).push(cp);
  }
  const pendingMoves=new Set(),deferredAttacks=[];
  for(const speed of [...groups.keys()].sort((a,b)=>b-a)){
    const group=groups.get(speed).filter(cp=>cp.live),hits=[],movers=[];
    FieldAbilities.flush(hits,group);
    for(const cp of group){
      const leader=cp.exchangeLeader;
      if(leader&&cp.motion.status!=='done'){
        if(!leader.live||leader.motion.failure||cp.exchangeAt!=null&&state.time-cp.exchangeAt>=6*FIELD_STEP_SECONDS)stopMotion(cp,'경로 차단');
        else if(currentCommand(leader)==='move'||leader.motion.arrived){
          cp.exchangeAt??=state.time;
          if(state.elapsed+1e-8>=cp.nextMoveAt)movers.push(cp);
        }
      }
      advanceQueuedCommand(cp,hits,movers,deferredAttacks);
    }
    // Resolve zero-duration queued skills and dispatch their successors in the
    // same initiative batch. Only completed casts are revisited: no second
    // shot, extra step, cooldown reset or unrestricted recursion.
    const handoffs=group.reduce((n,u)=>n+(u.commands?.length||0),0);
    for(let pass=0;pass<=handoffs;pass++){
      FieldAbilities.flush(hits,group);
      const ready=group.filter(cp=>cp.live&&cp.skillStarted&&currentCommand(cp)?.startsWith('skill/')&&
        !state.castQueue.some(r=>r.unit===cp&&r.id===currentCommand(cp).slice(6)));
      if(!ready.length)break;
      for(const cp of ready)advanceQueuedCommand(cp,hits,movers,deferredAttacks);
    }
    for(const cp of movers)pendingMoves.add(cp);
    settleHits(hits);if(state.winner!==null)return;
  }
  const movers=[...pendingMoves].filter(cp=>cp.live&&!CoriumEnergy.stunned(cp)&&cp.motion?.status!=='done'&&!SeasonActives.current(cp,'bind')&&(currentCommand(cp)==='move'||cp.exchangeLeader));
  // All opposing claims share one board. Reciprocal allied crossings stay atomic.
  for(const cp of movers.slice()){
    const to=cp.motion.path[0];if(!to)continue;
    const ally=state.captains.find(u=>u.live&&u.side===cp.side&&u!==cp&&!dist(u,to)&&
      (currentCommand(u)==='move'||u.exchangeLeader===cp)&&u.motion?.path[0]&&!dist(u.motion.path[0],cp)&&
      !CoriumEnergy.stunned(u)&&!SeasonActives.current(u,'bind')&&state.elapsed+1e-8>=u.nextMoveAt);
    if(ally&&!movers.includes(ally))movers.push(ally);
  }
  if(movers.length){
    const movementClock=state.elapsed-(state.time<=BATTLE_STEP+1e-8?dt:0);
    stepElites(movers,movementClock);
    for(const u of movers)if(currentCommand(u)==='move'&&u.motion.status==='done'&&(u.stepAt==null||state.elapsed+1e-8>=u.stepAt+u.stepDuration))finishCommand(u);
  }
  if(CoriumEnergy?.enabled())freeWalk305();
  // Resolve empty-tile forecasts after simultaneous moves, with the original
  // shot clock, target coordinate, and same-speed damage batch intact.
  for(const speed of [...groups.keys()].sort((a,b)=>b-a)){
    const hits=[];
    for(const cp of groups.get(speed)){
      if(!cp.live||!deferredAttacks.includes(cp)||currentCommand(cp)!=='attack')continue;
      if(attackCanContinue(cp)){
        engagement(hits,[cp],state.time-cp.actionAt+volleyWindow/(2*cp.order.budget));
        if(cp.shotsFired<cp.order.budget&&!cp.attackClosed)continue;
      }
      finishCommand(cp);
    }
    if(hits.length)settleHits(hits);
    if(state.winner!==null)return;
  }
}
// Short-lived cosmetic work on the match clock. No delayed callback can change its outcome.
function queueMotionCue(delay,kind,unit,side,effect){
  state.motionCues.push({at:state.elapsed+delay,kind,unit,side,effect});
}
function bootBeats(u){
 const {id,locomotion}=u;
 if(!locomotion||locomotion.at!==u.stepAt||typeof id!=='string')return {front:.25,rear:.75};
 const group='UBAM'.indexOf(id[0]),n=Number(id.slice(1));
 if(group<0||!(n>0&&n<=20))return {front:.25,rear:.75};
 const key=20*group+n-1+29*(u.side||0);
 return {front:.235+((key*31+7)%80-39.5)*.0009,rear:.76+((key*53+17)%80-39.5)*.0006};
}
function queueEliteStep(unit){
  // Match groundHistory's second print (the braking boot on arrival).
  // The first action tick may have started this step one tick in the past.
  const start=unit.locomotion.entry?0:.045,end=unit.locomotion.exit?0:.045;
  const contact=start+bootBeats(unit).rear*(1-start-end);
  const at=unit.stepAt+unit.stepDuration*contact;
  state.motionCues.push({at,kind:'step',unit,side:unit.side,stepAt:unit.stepAt});
}
function advanceMotionCues(){
  const pending=state.motionCues;
  for(let i=pending.length-1;i>=0;i--){
    const e=pending[i];if(e.at>state.elapsed)continue;
    pending.splice(i,1);
    const u=e.unit;
    if(e.kind==='boarding'&&!state.boarders.includes(u))continue;
    if(e.kind==='landing'&&(!u.live||u.stepAt!=null||u.impact||u.strike))continue;
    if(e.kind==='step'&&(u.id?!u.live||u.locomotion?.at!==e.stepAt:u.hp<=0))continue;
    audio(e.kind,u||border(state.site[e.side??0])[1]);
    if(e.effect)vfx(e.effect,u.x,u.y,e.side);
  }
  if(state.boarders.length)state.boarders=state.boarders.filter(u=>state.elapsed-u.boardAt<1.04);
}
// Both sides ready: settle the remaining command time in this tick. Keep
// fixed steps for mining, movement, hits and wins. Stop before action time.
// A smaller limit is available to the simulation replay tests.
function tick(dt,limit=CFG.command/BATTLE_STEP){
  if(!state||state.pause||state.winner!==null||!(dt>0))return;
  battleStep(dt);
  for(let n=1;n<limit&&state.settlingCommand&&state.phase==='command'&&!state.pause&&state.winner===null;n++){
    state.compressedSeconds=(state.compressedSeconds||0)+BATTLE_STEP;
    battleStep(BATTLE_STEP);
  }
}
function planTick(dt){
  state.left=Math.max(0,state.left-dt);
  // Resolve an already terminal snapshot, without simulating a new hit.
  if(state.corps&&state.troops.some(t=>t.hp<=0))TrooperCorps.replenish();
  if(state.carrierHP.some(h=>h<=0)||state.corium.some(n=>n>=CFG.goal)){end();return}
  if(state.left<CFG.command-4&&!state.ready[1])AIplan();
  if(state.left<=1e-8||state.matchMode!=='tutorial'&&state.ready[0]&&state.ready[1])phaseAction();
  else if(!state.settlingCommand)updateHUD();
}
function battleStep(dt){if(!state||state.winner!==null||state.pause)return;dt=Math.min(dt,BATTLE_STEP);if(state.phase==='command')return planTick(dt);state.elapsed+=dt;state.left-=dt;state.fallen=state.fallen.filter(body=>state.elapsed-body.at<body.duration);
  advanceMotionCues();
  for(const [unit,cue] of state.damageCues)if(state.elapsed-cue.at>=.58)state.damageCues.delete(unit);
  const hits=[],eliteHits=new Map();
  for(const elite of state.captains){
    elite.dodge=Math.max(0,elite.dodge-dt);
    elite.displayhp+=(elite.curhp-elite.displayhp)*Math.min(1,dt*9);
  }
  CaptainOrders.tick();
  SeasonActives.tickZones(hits);
  if(state.phase==='action'){SeasonActives.ai();if(CoriumEnergy.enabled())CoriumEnergy.step(dt);battleTick(dt);if(state.winner!==null)return}
  if(state.skillCues.length)state.skillCues=state.skillCues.filter(c=>state.elapsed-c.at<(c.label?1.45:.85));
  for(const u of [...state.captains,...state.troops]){
    const blind=u.live&&SeasonActives.current(u,'flash');
    if(blind&&state.phase==='action')SeasonActives.row(blind).controlSeconds+=dt;
    const bind=SeasonActives.current(u,'bind');if(bind&&targetAlive(u))SeasonActives.row(bind).controlSeconds+=dt;
  }
  for(const trooper of state.troops)troopStep(trooper,dt,eliteHits,hits);
  TrooperCorps.retaliation(hits);
  countMineWorkers();
  resolveTrooperHits(eliteHits,hits);
  if(state.tacticalStats){
    let mask=0;
    for(const t of state.troops)if(t.hp>0&&t.mine===0&&t.mode==='mining'&&state.mineSelection[t.side][0]&&miningCellAt(t))mask|=1<<t.side;
    if(mask===1||mask===2)state.tacticalStats.sides[mask-1].centralTime+=dt;}
settleHits(hits);if(state.winner!==null)return;
  if(state.deliveryCues.length&&state.elapsed-state.deliveryCues[0].at>=DELIVERY_CUE_SECONDS){
    state.deliveryCues=state.deliveryCues.filter(c=>state.elapsed-c.at<DELIVERY_CUE_SECONDS);
  }
  if(state.formationDirty){
    for(const cp of state.captains)if(cp.live)FieldAbilities.emit('formation',cp);
    state.formationDirty=false;
  }
  if(state.passiveCues.length&&state.elapsed-state.passiveCues[0].at>1.1)state.passiveCues=state.passiveCues.filter(c=>state.elapsed-c.at<=1.1);
  // Direct damage outside the normal hit queue also settles once per tick.
  if(state.corps){
    if(state.troops.some(t=>t.hp<=0))TrooperCorps.replenish();
  }else state.troops=state.troops.filter(t=>t.hp>0);
  if(state.carrierHP.some(hp=>hp<=0)||state.corium.some(v=>v>=CFG.goal)){end();return}
  resolveQueuedWithdrawals();
  if(state.phase==='action'&&(state.time+1e-8>=(state.actionDeadline??CFG.actionSafety)||!eliteActionsPending())){
    if(CoriumEnergy.enabled())settlePredictions();
    for(const cp of state.captains)if(cp.live)FieldAbilities.emit('actionEnd',cp);
    if(state.tacticalStats&&!state.tacticalStats.damage)state.tacticalStats.silent++;
    state.castQueue.length=0;
    if(state.missionStats){
      const allies=state.captains.filter(u=>u.live&&u.side===0);
      const front=allies.filter(u=>!inHomeBerth(u)).length;
      state.missionStats.front=Math.max(state.missionStats.front,front);
      if(front&&state.environment.warning&&!allies.some(u=>RegionEnvironment.inside(u)))state.missionStats.safe++;
    }
    RegionEnvironment.finish();
    if(state.round>=CFG.roundLimit){end();return}
    commandStart();
  }
  if(state.phase==='action'){
    state.actionBudget??=CFG.action;
    if(state.time+1e-8>=state.actionBudget&&eliteActionsPending())state.actionBudget=Math.min(state.actionDeadline??CFG.actionSafety,state.time+1);
    state.left=Math.max(0,state.actionBudget-state.time);
  }
  for(let p of particles)p.life-=dt;particles=particles.filter(p=>p.life>0);
  for(let sh of shots)sh.life-=dt;shots=shots.filter(sh=>sh.life>0);
  if(!state.settlingCommand)updateHUD()
}
// Normal quality uses a denser world backing buffer on Retina phones.
// Low quality remains a deliberately inexpensive 1x render surface.
function battleRenderRatio(width,height,deviceRatio,quality){
  if(quality==='low')return 1;
  const areaBudget=height<=540?1350000:2200000;
  return Math.min(Math.max(1,deviceRatio||1),2,Math.max(1,Math.sqrt(areaBudget/Math.max(1,width*height))));
}
function resize() {
  const width = c.clientWidth, height = c.clientHeight;
  if (!width || !height) return false;
  const ratio=battleRenderRatio(width,height,devicePixelRatio,globalThis.CORIUM_VIEW?.quality);
  cam.pixelRatio=ratio;
  if (width !== W || height !== H || ratio !== DPR) {
    W = width; H = height; DPR = ratio;
    // Preserve the input element's pixel geometry without creating a drawing context.
    c.width = Math.round(W * DPR);
    c.height = Math.round(H * DPR);
  }
  return true;
}
c.addEventListener('contextrestored', () => { W = 0; resize(); });
// A null zoom tracks the default framing when the mobile viewport changes size.
function defaultBattleCamera() { return {zoom:null, dx:0, dy:0,pixelRatio:DPR||1}; }
function resetBattleCamera(){cam=defaultBattleCamera()}
function currentZoom() { return Math.max(TerritosWorld.camera(W,H).defaultZoom,cam.zoom??0); }
function clampPan() {
  const margin = currentZoom() - 1;
  const x = W * .42 * margin, y = H * .50 * margin;
  cam.dx = Math.max(-x, Math.min(x, cam.dx));
  cam.dy = Math.max(-y, Math.min(y, cam.dy));
}
function viewEnv(){return TerritosWorld.tacticalView(TerritosWorld.envFor(W,H,state,state.stageId,false,cam,cam.paintedAt??state.elapsed))}
function worldPoint(x,y){return viewEnv().point(x,y)}
function localPoint(x,y){
  const env=viewEnv();
  return selectedTag||selection?.mode?env.pickGrid(x,y):env.pick(x,y);
}
function onCarrierHull(x,y,side=0) {
  const e=viewEnv(),p=TerritosWorld.pose(e,side);if(p.visual)return globalThis.CoriumThree.carrierHit(p,x,y);const dx=(x-p.x)/e.scale,dy=((y-p.y)/e.scale+14+p.lift)*42/23;
  const co=Math.cos(p.yaw),si=Math.sin(p.yaw);
  const length=(dx*co+dy*si)/Math.SQRT2,width=(-dx*si+dy*co)/Math.SQRT2;
  return Math.abs(length)<96&&Math.abs(width)<23;
}
let lastScenePaint=0,frameRemainder=0,resultStarted=-Infinity;
function frame(now) {
  const stage=state?.stageId;
  requestAnimationFrame(frame);
  const dt = Math.max(0, (now - last) / 1000);
  last = now;
  const reel=typeof BattleCinema!=='undefined'?BattleCinema.frame(now):null;
  if (document.hidden || LandscapeGate.blocked()) { frameRemainder=0; return; }
  if(reel){
    frameRemainder=0;
    if(resize()){cam.paintedAt=state.elapsed+reel.age;TerritosWorld.render(c,W,H,state,stage,cam,cam.paintedAt,false,DPR)}
    return;
  }
  const showcase = !state || !$('main').classList.contains('hide');
  if(typeof PhaseCue!=='undefined')PhaseCue.frame(showcase);
  if((!showcase||menu==='result')&&now-resultStarted<850&&state?.phase==='ended'){
    if(resize()){cam.paintedAt=state.elapsed+(now-resultStarted)/1000;TerritosWorld.render(c,W,H,state,stage,cam,cam.paintedAt,false,DPR)}
    frameRemainder=0;return;
  }
  if (showcase) { frameRemainder=0; return; }
  // A rotation can reveal the canvas after the last browser resize event.
  if (!resize()) { frameRemainder=0; return; }
  if (state.winner!==null) frameRemainder=0;
  else if(!state.pause){
    // Rendering is independent of battle time. Ignore long gaps from a suspended mobile tab.
    frameRemainder+=dt>.25?0:dt;
    while(frameRemainder+1e-9>=BATTLE_STEP){
      const phaseBefore=state.phase,roundBefore=state.round;
      frameRemainder=Math.max(0,frameRemainder-BATTLE_STEP);tick(BATTLE_STEP);
      globalThis.PresentationBridge?.sync(state,stage);
      if(typeof PhaseCue!=='undefined'&&(state.phase!==phaseBefore||state.round!==roundBefore||state.winner!==null))PhaseCue.frame(false);
      if(state.winner!==null){frameRemainder=0;break}
    }
  }
  if(globalThis.CORIUM_VIEW?.fps===30&&now-lastScenePaint<32)return;
  if (!state.pause || now-lastScenePaint>=80) {
    cam.paintedAt=state.elapsed+frameRemainder;
    if(state?.phase==='ended'&&state.carrierHP.some(hp=>hp<=0))cam.paintedAt=state.elapsed+1.25;
    TerritosWorld.render(c,W,H,state,stage,cam,cam.paintedAt,showcase,DPR);
    lastScenePaint = now;
  }
}
function pixel(x,y){let r=c.getBoundingClientRect();return{x:x-r.left,y:y-r.top}}function finishTargeting(cp){
  cp.mode=null;cp.targetSkillId=null;pointer.preview=null;selection=cp;popup='captain';
  $('aimCancel').hidden=true;
  if(typeof renderCaptain==='function')renderCaptain();
  updateSlots();uiSound('confirm');
}
function plannedUnitAt(x,y,tile){
  if(state.phase!=='command'||selection?.mode||selectedTag||popup==='carrier')return null;
  const owners=state.captains.filter(u=>u.live&&!u.side&&u.commands?.includes('move')&&u.route?.length);
  for(const u of owners){
    const end=u.route.at(-1);
    if(end.x===tile.x&&end.y===tile.y)return u;
  }
  return globalThis.CoriumThree?.ghostHit?.(x,y,owners)||null;
}
function fieldBodyAt(x,y){
  const env=viewEnv();
  const body=state.captains.filter(cp=>cp.live).map(cp=>{const at=CombatArt.position(cp,state.elapsed+frameRemainder);const age=env.time-cp.entryAt;const visible=age>=0&&age<.58&&!env.reduced&&!cp.impact&&!cp.strike&&cp.stepAt==null?TerritosWorld.passagePoint(env,cp,env.time,true,age):env.point(at.x,at.y);return {cp,p:visible}})
    .sort((a,b)=>b.p.y-a.p.y).find(({p})=>{
      const dx=(x-p.x)/(17*env.scale),dy=(y-p.y+19*env.scale)/(23*env.scale);
      return dx*dx+dy*dy<=1;
    })?.cp;
  return body;
}
function handleTap(x,y) {
  if (!state || LandscapeGate.blocked() || state.winner!==null || selectedTag) return;
  if(selection?.mode==='ultimate'){CaptainHUD.target(selection,localPoint(x,y));return}
  const env=viewEnv(),body=fieldBodyAt(x,y);
  if(selection?.mode==='skill'){
    const tile=localPoint(x,y),s=FieldAbilities.skillFor(selection,selection.targetSkillId);
    const target=SeasonActives.targetAt(selection,s,tile,body);
    const unit=selection;
    if(!FieldAbilities.playerSkill(0,unit,target,unit.targetSkillId))rejectAction('유효한 스킬 대상을 선택하세요');else if(state.winner===null)finishTargeting(unit);
    return;
  }
  const tile=localPoint(x,y);
  if(!body){
    const ghost=plannedUnitAt(x,y,tile);
    if(ghost){showCaptain(ghost);return}
    if(!selection?.mode&&onCarrierHull(x,y)){showCarrier();return}
    if(!selection?.mode&&onCarrierHull(x,y,1)){inspectEnemyCarrier();return}
  }
  if (popup==='carrier' && canPlanCarrier()) {
    for (let site=0;site<4;site++) {
      if (site===state.site[0] || site===state.site[1] || Math.abs(site-state.site[0])===2) continue;
      const marks=border(site).map(p=>env.gridPoint(p.x,p.y));
      const mid=marks.reduce((sum,p)=>({x:sum.x+p.x/4,y:sum.y+p.y/4}),{x:0,y:0});
      if (Math.hypot(mid.x-x,mid.y-y)<Math.max(20,22*viewEnv().scale)) {
        state.events=state.events.filter(event=>event.type!=='carrier'||event.side!==0);
        state.events.push({type:'carrier',side:0,site});
        const cancelled=[];
        for(const cp of state.captains){
          if(!cp.live||cp.side!==0)continue;
          const labels=reviewBerthOrders(cp);
          if(labels.length)cancelled.push(cp.name+' '+labels.join('·'));
        }
        hidePanels();updateSlots();uiSound('confirm');
        const order='부두 '+'ABCD'[site]+' 이동 예약';
        if(cancelled.length)toast(order+' · '+cancelled.join(', ')+' 예약 취소','error');
        else toast(order);
        return;
      }
    }
  }
  const cp=body||state.captains.find(e=>e.live&&e.x===tile.x&&e.y===tile.y);
  if (selection?.mode && state.phase==='command' && selection.side===0) {
    const unit=selection,mode=unit.mode;
    if(mode==='move'){
      const destination=body&&body!==unit&&body.side===unit.side?tilePosition(body):tile;
      if(cp?.side===1||!planMove(unit,destination)){rejectAction('파란 이동 범위 안의 칸을 선택하세요');return}
      finishTargeting(unit);return;
    }
    if(mode==='attack'&&!body&&onCarrierHull(x,y,1)){
      if(!planHullAttack(unit)){rejectAction('적 정박지 4칸 안에서만 캐리어를 공격할 수 있습니다');return}
      finishTargeting(unit);return;
    }
    const enemyTroops=state.troops.filter(t=>t.side!==unit.side&&t.hp>0);
    const tapped=enemyTroops.map(t=>{
      const pos=CombatArt.position(t,env.time),p=CombatArt.foot(env,pos.x,pos.y,t.lane);
      const dx=(x-p.x)/(9*env.scale),dy=(y-p.y+11*env.scale)/(14*env.scale);
      return {t,d:dx*dx+dy*dy};
    }).filter(hit=>hit.d<=1).sort((a,b)=>a.d-b.d)[0];
    const target=cp?.side===1?cp:foeAt(unit,tile)|| (tapped?foeAt(unit,tapped.t):null);
    if(!planAttack(unit,tile,target)){
      rejectAction('주황색 공격 범위에서 선택하세요');return;
    }
    finishTargeting(unit);return;
  }
  if (cp) {showCaptain(cp);return}
  hidePanels();
}
function showMenu(which){menu=which;$('main').classList.remove('hide');renderMenu()}
let down=null;
if(!globalThis.CORIUM_SKILL_PREVIEW){
// The field owns each touch through pointer capture. After a second finger
// joins, neither release can fall through to a tap or a targeted skill.
const fingers=new Map();
let gesture=null;
// Keep pointer ownership inside the input block, including captured touches.
globalThis.CoriumFieldBusy=()=>!!(down||gesture||fingers.size||pointer.active||selection?.mode||selectedTag||(popup&&state?.phase!=='command'));
function clearFieldContact(){
  down=null;pointer.active=false;pointer.preview=null;
}
function cancelFieldGesture(){
  fingers.clear();gesture=null;clearFieldContact();
}
function fieldGesture(e){
  if(e.pointerType!=='touch')return false;
  const id=e.pointerId;
  if(e.type==='pointerup'||e.type==='pointercancel'||e.type==='lostpointercapture'){
    const captured=!!gesture;
    fingers.delete(id);
    if(captured)clearFieldContact();
    if(!fingers.size)gesture=null;
    else if(captured)gesture.blocked=true;
    return captured;
  }
  if(e.type==='pointerdown'){
    fingers.set(id,e);
    if(fingers.size<2)return false;
    clearFieldContact();
    if(gesture||fingers.size>2){gesture={blocked:true};return true}
  }else{
    if(!fingers.has(id))return !!gesture;
    fingers.set(id,e);
  }
  if(gesture?.blocked||fingers.size!==2)return !!gesture;
  const [a,b]=fingers.values(),x=b.clientX-a.clientX,y=b.clientY-a.clientY;
  // Distance only tells us when the direction is unreliable. Ignore a
  // crossing and start a fresh turn when the fingers separate again.
  const angle=Math.hypot(x,y)<12?null:Math.atan2(y,x);
  if(gesture&&gesture.view!==cam)return true;
  if(!gesture||angle===null||gesture.angle===null){
    gesture={view:cam,angle,twist:0,orbit:cam.orbit||0};
    return true;
  }
  const delta=angle-gesture.angle;
  gesture.angle=angle;
  gesture.twist+=Math.atan2(Math.sin(delta),Math.cos(delta));
  if(Math.abs(gesture.twist)>.05)gesture.turning=true;
  if(gesture.turning)cam.orbit=(gesture.orbit-gesture.twist/(Math.PI/2))%4;
  return true;
}
c.addEventListener('lostpointercapture',e=>{
  if(fingers.has(e.pointerId)){fieldGesture(e);clearFieldContact()}
});
globalThis.window?.addEventListener?.('blur',cancelFieldGesture);
document.addEventListener?.('visibilitychange',()=>{if(document.hidden)cancelFieldGesture()});

c.addEventListener('pointerdown',e=>{
  c.setPointerCapture(e.pointerId);
  if(fieldGesture(e))return;
  const aim=['move','skill','ultimate'].includes(selection?.mode)?selection:null;
  if(aim)pointer.preview=localPoint(e.offsetX,e.offsetY);
  down={x:e.offsetX,y:e.offsetY,cx:cam.dx,cy:cam.dy,aim,moved:false};
  if(!aim)down.board=CaptainHUD.pick(e.offsetX,e.offsetY);
  pointer.active=true;
});
c.addEventListener('pointermove',e=>{
  if(fieldGesture(e))return;
  if(['move','skill','ultimate'].includes(selection?.mode))pointer.preview=localPoint(e.offsetX,e.offsetY);
  if(!down||down.aim)return;
  const dx=e.offsetX-down.x,dy=e.offsetY-down.y;
  if(Math.hypot(dx,dy)>8)down.moved=true;
  if(down.moved&&down.board){CaptainHUD.drag(down.board,e.offsetX,e.offsetY);return}
  if(down.moved&&currentZoom()>1.01){cam.dx=down.cx+dx;cam.dy=down.cy+dy;clampPan()}
});
c.addEventListener('pointerup',e=>{
  if(fieldGesture(e))return;
  if(down?.moved&&down.board)CaptainHUD.drop(down.board,e.offsetX,e.offsetY);
  if(down&&!down.moved&&(!down.aim||down.aim===selection&&['move','skill','ultimate'].includes(selection.mode)))handleTap(e.offsetX,e.offsetY);
  down=null;pointer.active=false;
});
c.addEventListener('pointercancel',e=>{if(fieldGesture(e))return;if(selection?.targetSkillId==='C09')hidePanels();down=null;pointer.preview=null;pointer.active=false});
c.addEventListener('wheel',e=>e.preventDefault(),{passive:false});
if($('homeCam'))$('homeCam').onclick=()=>{resetBattleCamera();toast('기본 시점으로 복귀')};$('pauseBtn').onclick=()=>{if(!state)return;state.pause=!state.pause;if(popup==='captain'&&selection?.live)renderCaptain();updateHUD()};$('readyBtn').onclick=()=>{if(!canToggleReady())return;state.ready[0]=!state.ready[0];phasePanels();uiSound(state.ready[0]?'confirm':'close');updateHUD()};$('drawerClose').onclick=hidePanels;$('shuffleBtn').onclick=()=>{if(shuffleFieldHand())renderDrawer()};

$('menuPlay').onclick=()=>{if(!state||state.winner!==null)showMenu('stages');else $('main').classList.add('hide')};$('menuDeck').onclick=()=>showMenu('deck');$('menuStages').onclick=()=>showMenu('stages');$('menuSettings').onclick=()=>showMenu('settings');


$('lobbyBtn').onclick = () => {
  if (state && state.winner === null && confirm('진행 중인 작전을 종료하고 로비로 돌아갈까?')) {
    hidePanels();
    state = null;
    selection = null;
    particles = [];
    shots = [];
    showMenu('home');
  }
};

}

;// Campaign only. The repeatable opponent supplies its own profile in FieldStudy.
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
    const first=mission===2?(storyBattle()?4:regions[state.environment.kind].scout):step.first;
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
    if(m<2||m===2&&storyBattle()&&round<6||plan.mode==='bank'||plan.mode==='defend')return;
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
    // After the opening, an exposed group at the central crossing opens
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
    if(state.round>=(storyBattle()?18:5)&&crew.length>=5)plan.profile.escorts=2;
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
      const firing=mission>1&&!!carrierAim(u,1,u);
      if(gap>2&&!firing)continue;
      threats.push({x:u.x,y:u.y,hp:u.curhp,aim:firing?tilePosition(u):aim,aboard:gap===0,firing});
    }
    const landed=threats.filter(t=>t.aboard||t.firing&&state.carrierHP[1]<state.carrierMaxHP).length;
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
  // take priority. Defenders may fire from the dock.
  function coverDock(cp,threats,routes){
    const claimed=new Set(state.captains.filter(u=>u.live&&u.side===cp.side&&u!==cp)
      .map(u=>cellKey(u.route.at(-1)||u)));
    let best=-Infinity,chosen;
    for(const path of routes.values()){
      const at=path.at(-1)||cp;
      if(claimed.has(cellKey(at)))continue;
      for(const t of threats){
        const ready=canReserveAttack(cp,at,t.aim,false);
        const score=(ready?18:0)+(t.firing?16:t.aboard?13:0)-t.hp*.012-path.length*.17-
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
      const raidAt=mission===1?10:storyBattle()?9:7;
      if(mission===2&&(!storyBattle()||state.round>=6))scoutConvoy(plan,raidAt);
      // A deployed starter prevents the automatic raid. A prolonged
      // losing standoff can still trigger the conditional sortie above.
      const guarded=state.captains.some(u=>u.side===0&&u.live&&(mission===1||!inHomeBerth(u)));
      const standoff=mission===1&&plan.breakout&&plan.mode==='raid';
      if(state.round>=raidAt&&(plan.flank||!guarded||standoff)){
        plan.mode='raid';
        // Allow a second paid sortie four rounds after raids unlock.
        if(state.round>=raidAt+4&&(!storyBattle()||mission!==2))plan.profile.escorts=2;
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
    if(storyBattle()){
      const m=plan.profile.mission;
      if(plan.freight260&&index>0)return {...plan,mode:'escort',target:null,pressure:false,intercept:false};
      if(m===2)return convoyOrders250(plan,index);
      // Introduce a second front without doubling mine suppression.
      if(m===3&&index>0&&plan.mode==='contest'&&plan.pressure)
        return {...plan,mode:'escort',target:null,pressure:false,intercept:false};
      // A late probe by one scout is possible on an empty approach. Home
      // defence, active central pressure and the finale's clock take priority.
      if(m===4&&index===0&&plan.mode==='contest'&&!plan.pressure&&
        state.round>=12&&state.round%6<2){
        const dock=border(state.site[0]);
        if(!state.captains.some(u=>u.live&&u.side===0&&dock.some(p=>attackDistance(p,u)<=1)))
          return {...plan,mode:'raid'};
      }
    }
    // One independent flanker. Keep the other escort at the mine.
    if(plan.profile.mission!==5||index!==0||plan.mode!=='contest')return plan;
    const since=state.round-regions[state.environment.kind].push;
    return since>=0&&since%6<2?{...plan,mode:'raid'}:plan;
  }
  return {profile,orders,canReroute,forUnit,coverDock};
})();

;// Shared by the BETA and the offline research runner. Read the board only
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

;
// Executed in both the packaged battle and the simulation worker.
// The charge is a property of a side in a single match, never a roster stat.
const CaptainOrders=(()=>{
  const unlock=11, flight=2, reign=3;
  function steelwingRate(economy=globalThis.CORIUM_RELEASE?.economy){
    const rate=economy?.tactics?.steelwing??globalThis.CORIUM_RELEASE?.economy?.tactics?.steelwing??1;
    return Math.max(0,Math.min(1,rate));
  }
  const specials={
    union:{name:'스틸윙',icon:'skill-union',get text(){return '지정한 V자 3칸에 2초 뒤 폭격이 떨어집니다. 폭격 순간 그 칸에 있는 아군과 적군은 각각 현재 체력의 '+Math.round(steelwingRate()*100)+'%를 잃습니다'}},
    black_comet:{name:'깡통따기',icon:'skill-black_comet',text:'상대가 보유한 코리움의 25%를 없앤다. 사라진 코리움은 가져올 수 없다.'},
    astra:{name:'레보카 옴네르',icon:'skill-astra',text:'적군의 명령을 끊고 전원을 캐리어로 돌려보낸다. 엘리트는 체력을 유지하고 다음 라운드부터 기본 비용으로 다시 출격한다.'},
    monarch:{name:'M00.EXE',icon:'skill-monarch',text:'사용 라운드를 포함해 3라운드 동안 캡틴의 체력과 기본 공격력, 기본 방어력이 각각 200% 증가한다.'}
  };
  function init(){
    state.commanders=state.squadIds.map(ids=>({id:ids[0],spent:false,until:0,returns:{},castRound:null}));
    state.wings=[];state.ultimateCues=[];
  }
  function owner(u){
    const record=state?.commanders?.[u?.side];
    return u?.id&&record?.id===u.id&&u.faction===state.teams[u.side]?record:null;
  }
  function available(u){
  if(waitingForCommand(u))return false;
    const r=owner(u);
    return !!(r&&u.live&&state.captains.includes(u)&&!r.spent&&state.round>=unlock&&
      canManageField()&&state.winner===null&&(state.phase==='action'||!state.ready[u.side]));
  }
  function remaining(u){
    return u?.ascended?Math.max(0,(owner(u)?.until||0)-state.round):0;
  }
  function transform(u,on){
    if(!u.live||!!u.ascended===on)return;
    const factor=on?3:1/3;
    u.hp=Math.round(u.hp*factor);
    u.curhp=Math.min(u.hp,u.curhp*factor);
    u.displayhp=Math.min(u.hp,u.displayhp*factor);
    u.modifiers=(u.modifiers||[]).filter(m=>m.source!=='M00.EXE');
    if(on)for(const stat of ['atk','defense'])u.modifiers.push({source:'M00.EXE',stat,relative:2});
    u.ascended=on;
  }
  function deployed(u){
    const r=state.commanders?.[u.side];
    if(!r)return;
    if(owner(u))r.deployed=true;
    const stored=r.returns[u.id];
    if(stored){
      u.curhp=u.displayhp=Math.min(u.hp,stored.hp);
      delete r.returns[u.id];
    }
    if(owner(u)?.until>state.round)transform(u,true);
  }
  function newRound(){
    for(const u of state.captains){
      u.ultimatePlan=null;
      if(u.ascended&&!remaining(u))transform(u,false);
    }
  }
  // The point faces away from the launching carrier. At a boundary turn the
  // formation inward without shrinking it or translating the selected point.
  function wing(side,p){
    if(!p||![p.x,p.y].every(v=>Number.isInteger(v)&&v>=0&&v<fieldSize()))return null;
    for(let turn=0;turn<4;turn++){
      const [dx,dy]=[[0,1],[1,0],[0,-1],[-1,0]][(state.site[side]+turn)%4];
      const tiles=[{x:p.x,y:p.y},...[-1,1].map(n=>({x:p.x+dx+n*dy,y:p.y+dy-n*dx}))];
      if(tiles.every(t=>t.x>=0&&t.x<fieldSize()&&t.y>=0&&t.y<fieldSize()))return tiles;
    }
    return null;
  }
  function cue(u,detail,tiles=[]){
    const rival=u.faction==='black_comet'?state.captains.find(v=>v.live&&v.side!==u.side):null;
    state.ultimateCues.push({at:state.elapsed,side:u.side,faction:u.faction,detail,tiles,x:u.x,y:u.y,
      owner:u.id,caster:u.deployment,bank:rival?{x:rival.x,y:rival.y}:null});
    audio('ultimate/'+u.faction,u);
    // The extra beat is positional and runs on the pausable game clock.
    if(typeof queueMotionCue==='function'&&state.motionCues){
      const [delay,tag]=({union:[1.12,'flyby'],black_comet:[.37,'crush'],astra:[.58,'gate'],monarch:[.495,'lock']})[u.faction];
      const point=u.faction==='union'?tiles[0]:u.faction==='black_comet'?rival:u;
      queueMotionCue(delay,'ultimate/'+tag,{x:point?.x??u.x,y:point?.y??u.y},u.side);
    }
  }
  function recall(side){
    const victims=state.captains.filter(v=>v.live&&v.side===side);
    const crew=activeTroops(side);
    const points=[...victims,...crew].map(({x,y})=>({x,y}));
    for(const u of victims){
      // Return to reserve, preserving the original deployed HP fraction and
      // cooldowns. Do not trigger death, loot or voluntary withdrawal rewards.
      const r=state.commanders[side];
      r.returns[u.id]={hp:u.curhp/(u.ascended?3:1)};
      state.redeployRound[side][u.id]=state.round+1;
      const hand=side?state.enemyHand:state.hand,lib=side?state.enemyLibrary:state.library;
      if(hand.length>=3)lib.unshift(hand.shift());
      hand.push(u.id);
      Object.assign(u,{live:false,recalledAt:state.elapsed,removedAt:state.elapsed,boardAt:state.elapsed,route:[],order:null,
        commands:[],mode:null,windup:null,moving:false,ultimatePlan:null,skillTargets:{},exchangeLeader:null});
      state.boarders.push(u);
    }
    state.castQueue=state.castQueue.filter(r=>r.unit?.side!==side&&!victims.includes(r.target)&&!crew.includes(r.target));
    if(typeof hidePanels==='function'&&typeof selection!=='undefined'&&victims.includes(selection))hidePanels();
    state.formationDirty=true;state.hatchAt[side]=state.elapsed;
    const docks=border(state.site[side]);
    for(const [i,t] of crew.entries()){
      const {x,y}=docks[i%docks.length];
      Object.assign(t,{x,y,ix:x,iy:y,mode:t.carry?'back':'to',progress:0,move:0,hit:0,face:null,
        stepAt:null,workRate:0,returnedRound:state.round,strike:null});
      delete t.chippedAt;
    }
    return points.map((m,j)=>({...m,to:{x:docks[j%docks.length].x,y:docks[j%docks.length].y}}));
  }
  function issue(u,p){
    if(!available(u))return false;
    if(state.phase==='command'&&u.ultimatePlan){u.ultimatePlan=null;return true}
    const tiles=u.faction==='union'?wing(u.side,p):[];
    if(!tiles)return false;
    if(state.phase==='command')u.ultimatePlan={tiles};
    else apply(u,tiles);
    return true;
  }
  function apply(u,tiles){
    const r=owner(u),enemy=1-u.side;
    u.ultimatePlan=null;r.spent=true;r.castRound=state.round;
    switch(u.faction){
      case 'union':
        const eta=CoriumEnergy.enabled()?Math.min(flight,Math.max(0,CFG.action-state.time)):flight;
        state.wings.push({source:u,tiles,at:state.elapsed+eta});
        if(!CoriumEnergy.enabled())state.actionDeadline=Math.max(state.actionDeadline||0,state.time+flight+BATTLE_STEP);
        cue(u,eta<flight?'긴급 폭격':'2초 후 폭격',tiles);break;
      case 'black_comet':{
        const loss=Math.floor(state.corium[enemy]*.25);
        state.corium[enemy]-=loss;
        r.destroyed=loss;
        cue(u,(enemy?'적 ':'아군 ')+'코리움 −'+loss);break;
      }
      case 'astra':{
        const points=recall(enemy);cue(u,points.length+'기 강제 귀환',points);break;
      }
      case 'monarch':
        r.until=state.round+reign;transform(u,true);cue(u,'3라운드 강화');break;
    }
  }
  function targets(){return [...state.captains.filter(v=>v.live),...state.troops.filter(t=>t.hp>0)]}
  function impact({source,tiles}){
    const rate=steelwingRate(state.economy);
    const hits=targets().filter(t=>tiles.some(p=>p.x===t.x&&p.y===t.y)).map(target=>({
      source,target,steelwing:true,steelwingRate:rate,damage:(target.id?target.curhp:target.hp)*rate
    }));
    if(hits.length)settleHits(hits);
    for(const p of tiles)vfx('hit',p.x,p.y,source.side);
    audio('ultimate/impact',tiles[0]);
  }
  function tick(){
    if(!state.wings)return;
    for(const strike of state.wings)if(state.elapsed+1e-8>=strike.at)impact(strike);
    if(state.wings.length)state.wings=state.wings.filter(a=>a.at>state.elapsed+1e-8);
    if(state.ultimateCues.length)state.ultimateCues=state.ultimateCues.filter(a=>state.elapsed-a.at<2.8);
  }
  function decide(u){
    const foe=1-u.side;
    if(u.faction==='union'){
      const units=targets();let score=0,tiles=null;
      for(let y=0;y<fieldSize();y++)for(let x=0;x<fieldSize();x++){
        const cells=wing(u.side,{x,y});if(!cells)continue;
        let sum=0;
        for(const t of units)if(cells.some(p=>p.x===t.x&&p.y===t.y))
          sum+=(t.side===foe?1:-2)*(t.id?5:t.carry?1:.5);
        if(sum>score){score=sum;tiles=cells}
      }
      return score>=2||score>0&&state.round>=20?tiles:null;
    }
    if(u.faction==='black_comet')return state.corium[foe]>=CFG.goal*.45||state.round>=20&&state.corium[foe]>=4?[]:null;
    if(u.faction==='astra')return state.captains.some(v=>v.side===foe&&v.live&&!inHomeBerth(v))?[]:null;
    return [];
  }
  // Both sides commit from one snapshot. A simultaneous recall cannot silently
  // consume a charge that had already been launched by the other commander.
  function begin(){
    if(!state.commanders||state.round<unlock)return;
    const actions=[];
    for(const u of state.captains){
      if(!available(u))continue;
      const tiles=u.ultimatePlan?.tiles??(state.skillSides?.includes(u.side)?decide(u):null);
      if(tiles)actions.push({u,tiles});
    }
    actions.sort((a,b)=>Number(a.u.faction==='astra')-Number(b.u.faction==='astra'));
    for(const {u,tiles} of actions)apply(u,tiles);
  }
  return {specials,steelwingRate,unlock,init,owner,available,remaining,deployed,newRound,wing,issue,begin,tick};
})();

;
// The builder adds the exact runtime files, shared LAB driver and seed generator.
self.onmessage=({data:{unit,stat,percent,stage}})=>{
  try{
    const ref=UNITS.find(u=>u.id===unit);
    if(!ref||!['hp','atk'].includes(stat)||![5,10,-5,-10].includes(percent)||!Number.isInteger(stage)||stage<1||stage>SEASON_COUNT)throw Error();
    const old=ref[stat],value=Math.round(old*(100+percent)/100);
    const opponents=FactionRegistry.active().filter(f=>f.id!==ref.faction);
    const main=[unit,...SQUAD_STARTERS[ref.faction].filter(id=>id!==unit)].slice(0,DECK_SIZE);
    const result={unit,stat,percent,stage,old,value,baseline:0,trial:0,games:opponents.length*2,rows:[]};
    for(const [i,other] of opponents.entries())for(const seat of [0,1])for(const trial of [false,true]){
      const seed=14703+stage*100+i;
      const flip=v=>seat?v.reverse():v;
      const opts={stage,seed,teams:flip([ref.faction,other.id]),decks:flip([main,SQUAD_STARTERS[other.id]]),
        deckSeeds:flip([seed+1,seed+2]),sites:[i%4,(i+2)%4],firstSide:i%2,commandSeconds:CFG.command,maxSeconds:(CFG.command+CFG.actionSafety)*CFG.roundLimit+50,
        campaignDifficulty:false,policy:'campaign-ai'};
      ref[stat]=trial?value:old;
      const r=driveMatch(opts);
      if(r.outcome==='timeout')throw Error();
      if(r.winner===seat)result[trial?'trial':'baseline']++;
      result.rows.push({enemy:other.id,seat,seed,trial,winner:r.winner,round:r.round,reason:r.reason});
      postMessage({progress:'진영 교대 검증 '+result.rows.length+' / '+result.games*2});
    }
    ref[stat]=old;postMessage(result);
  }catch{postMessage({error:true})}
};
