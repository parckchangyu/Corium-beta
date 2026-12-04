// Terrain art and rules use the same four sectors and the same 8×8 coordinate system.
const SECTORS = [
  {name:'해안 부두', music:'violet-tide', latin:'COASTAL DOCKS', stages:['해안 교두보','중계 부두','만조 감시소'], rule:'세 광산과 부두를 잇는 수송로를 확보하세요'},
  {name:'적철 채석장', music:'oxide-freight', latin:'FERRIC QUARRY', stages:['적철 진입로','굴착 회랑','붉은 절벽'], rule:'광석 한 짐은 15 코리움입니다 적재 시 느려지는 수송대를 호위하세요'},
  {name:'수액림', music:'sapwood-echo', latin:'SAPWOOD GROVE', stages:['수액림 입구','뿌리 수로','공명림 심층'], rule:'숲의 수액이 광맥을 옮겨 다닙니다 공명 광산의 채굴 속도가 빨라집니다'},
  {name:'행성핵 분지', music:'core-watcher', latin:'CORE BASIN', stages:['핵 감시자'], rule:'적의 정예 감시자가 중앙 광맥을 지킵니다 감시자를 견제하며 코리움을 선점하세요'}
];
const sectorFor = n => SECTORS[Math.min(3,Math.floor((n-1)/3))];
const missionName = n => sectorFor(n).stages[(n-1)%3];
const padded = n => String(n).padStart(2,'0');
function seasonMap(n) {
  const mines = [
    [[2,2],[5,3],[3,5]], [[2,3],[5,2],[5,5]], [[3,2],[4,4],[2,5]],
    [[2,2],[5,3],[3,5]], [[3,2],[5,4],[2,5]], [[2,3],[5,2],[4,5]],
    [[2,2],[5,3],[3,5]], [[2,3],[5,2],[5,5]], [[3,2],[4,4],[2,5]], [[2,2],[5,3],[3,5]]
  ][n-1];
  const props = [
    [[1,3],[6,4],[4,1],[5,6]], [[1,2],[3,5],[6,4],[4,1]], [[1,4],[5,2],[3,5],[6,6]],
    [[1,3],[2,3],[4,4],[5,4],[6,4]], [[1,3],[2,3],[4,3],[5,3],[5,5]], [[1,4],[2,4],[3,4],[5,3],[6,3],[5,5]],
    [[2,4],[4,4],[5,5],[1,2]], [[2,2],[4,3],[4,5],[6,4],[1,5]], [[1,2],[4,2],[2,4],[5,5],[6,3]], [[1,3],[2,4],[4,2],[5,4],[6,5]]
  ][n-1];
  return {mines,obstacles:props};
}

// Season One encounter order is authored independently of registry order.
function campaignFaction(stage){return ['astra','union','black_comet','astra','union','black_comet','astra','union','black_comet','astra'][stage-1]}
function defaultTrooperEconomy() {
  return {
    ...(typeof SeasonActives!=='undefined'?{skills:SeasonActives.defaults()}:{}),
    recruitCost:50,
    mineCrowdingPercent:10,
    deliveryHealPercent:30,
    trooperCombat:{hpPerLevel:10,contactDamage:16,eliteDamageTakenPercent:100,attackPercent:60},
    rolePassives:{sacrifice:1,splash:.25,suppression:1,aid:.03},
    tactics:{hit:1,predicted:1.5,graze:.5,intercept:.3,evade:0,guardRange:1,guardUses:1},
    capacity:Array.from({length:10},(_,level)=>5+2*level),
    expansionCost:Array.from({length:9},(_,level)=>Math.round(150*1.35**level/10)*10)
  };
}
