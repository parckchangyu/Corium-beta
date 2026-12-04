// Season one uses stable mission names for migrating the original ten operations.
const SECTORS = [
  {name:'해안 부두',terrain:'quay',mechanic:'none',music:'violet-tide',latin:'COASTAL DOCKS',stages:['해안 교두보','중계 부두','만조 감시소','폐쇄 화물창','외곽 방파제'],rule:'최초 상륙 거점에서 세 광산과 부두를 잇는 수송로를 확보하세요'},
  {name:'적철 채석장',terrain:'quarry',mechanic:'rockfall',music:'oxide-freight',latin:'FERRIC QUARRY',stages:['적철 진입로','노천 채굴장','굴착 회랑','붉은 절벽','심층 굴착지'],rule:'불안정한 암반에서 낙석이 발생합니다 엘리트로 암석을 부수거나 우회하세요'},
  {name:'수액림',terrain:'grove',mechanic:'vein',music:'sapwood-echo',latin:'SAPWOOD GROVE',stages:['수액림 입구','발광 군락지','뿌리 수로','고목의 공터','공명림 심층'],rule:'수액을 따라 공명이 세 광산을 순환합니다 다음 광맥으로 수송대를 보내세요'},
  {name:'행성핵 분지',terrain:'core',mechanic:'pulse',music:'core-watcher',latin:'CORE BASIN',stages:['분지 진입부','결정 황야','침식 지대','맥동의 근원','핵 감시자'],rule:'분지 아래에서 낯선 맥동이 감지됩니다 액션이 끝나기 전에 위험 구역을 벗어나세요'}
];
const DECK_SIZE=5;
const SQUAD_STARTERS={union:['U01','U06','U10','U15','U17'],black_comet:['B01','B06','B12','B15','B17'],astra:['A01','A07','A11','A16','A17']};
const SEASON_COUNT=SECTORS.reduce((sum,zone)=>sum+zone.stages.length,0);
const sectorFor=n=>SECTORS[Math.floor((n-1)/5)];
const missionName=n=>sectorFor(n).stages[(n-1)%5];
const padded=n=>String(n).padStart(2,'0');
const legacyMissions=[1,2,3,6,8,9,11,13,15,20];
const regionRules={rockfall:{period:3,count:1,hits:3,max:7},vein:{period:3,multiplier:2},pulse:{period:3,size:2,damage:30}};
const districtMines=[
  [[2,2],[5,3],[3,5]],null,[[2,2],[4,4],[5,5]],[[3,2],[5,4],[2,5]]
];
const quarryMines=[
  [[2,2],[5,3],[3,5]],[[4,2],[2,4],[5,5]],[[2,3],[4,4],[5,3]],
  [[2,5],[3,2],[5,4]],[[3,5],[4,2],[5,5]]
];
// Paired cover and short breaks in each lane preserve approach and return paths.
const stageObstacles=[
  [[1,3],[6,4]],
  [[2,1],[5,6],[1,4],[6,3],[4,4]],
  [[2,4],[5,2],[5,5]],
  [[1,2],[1,3],[2,4],[4,1],[5,4],[6,4],[6,5]],
  [[2,1],[3,1],[4,6],[5,6]],
  [],[],[],[],[],
  [[1,4],[6,3],[3,3]],
  [[2,3],[3,2],[4,5],[5,4],[1,5]],
  [[1,2],[1,3],[2,5],[5,2],[6,4],[6,5]],
  [[2,4],[5,3]],
  [[1,3],[2,3],[3,1],[4,6],[5,4],[6,4],[2,6]],
  [[2,2],[5,5],[1,4],[6,3]],
  [[1,2],[2,3],[3,5],[4,3],[5,5],[6,5]],
  [[4,2],[2,4],[3,5],[5,3],[6,2]],
  [[1,2],[2,2],[3,4],[4,1],[4,5],[5,6],[6,3]],
  [[2,3],[5,5]]
];
function seasonMap(n){
  const region=Math.floor((n-1)/5);
  const mines=districtMines[region]||quarryMines[(n-1)%5];
  return {mines:mines.map(p=>p.slice()),obstacles:stageObstacles[n-1].map(p=>p.slice())};
}
function campaignFaction(stage){
  const fleets=['astra','union','black_comet','union','black_comet','astra','black_comet','union','black_comet','astra','astra','black_comet','union','astra','black_comet','union','black_comet','astra','union','astra'];
  return fleets[stage-1];
}
function defaultTrooperEconomy() {
  return {
    ...(typeof SeasonActives!=='undefined'?{skills:SeasonActives.defaults()}:{}),
    recruitCost:50,carrierHP:1600,environment:JSON.parse(JSON.stringify(regionRules)),
    mineCrowdingPercent:10,
    deliveryHealPercent:30,
    trooperCombat:{hpPerLevel:10,contactDamage:16,eliteDamageTakenPercent:100,attackPercent:60},
    rolePassives:{sacrifice:1,splash:.25,suppression:1,aid:.03},
    tactics:{hit:1,predicted:1.5,graze:.5,intercept:.3,evade:0,guardRange:1,guardUses:1},
    capacity:Array.from({length:10},(_,level)=>3+2*level),
    expansionCost:Array.from({length:9},(_,level)=>Math.round(150*1.35**level/10)*10)
  };
}
