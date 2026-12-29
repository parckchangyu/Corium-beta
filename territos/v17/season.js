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
  {name:'수액림',terrain:'grove',mechanic:'vein',music:'sapwood-echo',latin:'SAPWOOD GROVE',stages:['STAGE 1','STAGE 2','STAGE 3','STAGE 4','STAGE 5'],rule:'수액을 따라 공명이 다섯 광산을 순환합니다 다음 광맥으로 수송대를 보내세요'},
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
  if(training)return {...lessonLayout(n),boardSize:8};
  // Clockwise NW, NE, SE, SW. A half-turn exchanges the small mines in
  // pairs. The four middle cells alternate ownership of the rich deposit.
  // Each pair of cover positions is mirrored around the board centre.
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
  const cell=k=>[Math.floor(k/10),k%10];
  return {boardSize:10,mines:[rich,nw,ne,99-nw,99-ne].map(cell),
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
