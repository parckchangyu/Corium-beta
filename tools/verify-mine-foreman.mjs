// The v1.320 authorized rule changes are explicit replacements from the v1.319 baseline.
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const base=process.argv[2];assert.match(base,/^[a-f0-9]{40}$/);
const read=f=>execFileSync('git',['show',base+':'+f],{encoding:'utf8'});
const replacements=[["t.carry=t.foreman?50:10;","t.carry=coriumMineYield(t.mine);"],["  // A foreman at the survival floor yields the lane so opponents can finish their routes.\n  return t.hp>(t.foreman?1:0);","  // Mining-only foremen never intercept, obstruct or attract combat.\n  return !t.foreman&&t.hp>0;"],["  if(t.hp>0&&!baseImmune(t))t.hp=Math.max(t.foreman?1:0,t.hp-amount);","  if(!t.foreman&&t.hp>0&&!baseImmune(t))t.hp=Math.max(0,t.hp-amount);"],["  if(source.id&&inHomeBerth(source)||!lineOfSight(source,target)||baseImmune(target))return;","  if(source.foreman||target.foreman||source.id&&inHomeBerth(source)||!lineOfSight(source,target)||baseImmune(target))return;"],["    if(baseImmune(target)||target.fell||(target.id?!target.live:target.hp<=0))continue;","    if(source.foreman||target.foreman||baseImmune(target)||target.fell||(target.id?!target.live:target.hp<=0))continue;"],["    if(hit.damage>0&&(target.id||!target.foreman||target.hp>1)){","    if(hit.damage>0){"],["  if(t.foreman||!trooperCanReach(t,enemy))return;","  if(t.foreman||enemy.foreman||!trooperCanReach(t,enemy))return;"],["  if(power<=0||baseImmune(target))return;","  if(source.foreman||target.foreman||power<=0||baseImmune(target))return;"],["  if(baseImmune(target))return;\n  const ward=RolePassives.protector(target,source);","  if(source.foreman||target.foreman||baseImmune(target))return;\n  const ward=RolePassives.protector(target,source);"],["    const enemyTroops=state.troops.filter(t=>t.side!==unit.side&&t.hp>0);","    const enemyTroops=state.troops.filter(t=>t.side!==unit.side&&t.hp>0&&!t.foreman);"],["    if(!target&&(tapped?.t.foreman||enemyTroops.some(t=>t.foreman&&!dist(t,tile)))){rejectAction('대장 트루퍼는 공격 대상으로 지정할 수 없습니다');return}\n",""],["    const aimed=tapped?.t||tile;\n    const target=cp?.side===1?cp:foeAt(unit,aimed);","    const target=cp?.side===1?cp:foeAt(unit,tile)|| (tapped?foeAt(unit,tapped.t):null);"]];
let expected=read('dist/territos/battle-v15.js');
for(const [a,b] of replacements){assert.equal(expected.split(a).length,2,'Missing/ambiguous approved rule '+a.slice(0,100));expected=expected.replace(a,()=>b)}
// v1.322 authorized rules, layered exactly over the previously approved source.
for(const [a,b] of [["function basicAttackCells(origin,range){return attackCells(origin,range).filter(p=>basicAttackInRange(origin,p,range))}","function basicAttackCells(origin,range){return attackCells(origin,range).filter(p=>basicAttackInRange(origin,p,range))}\n// A selected guard command previews precisely its eight-way line-of-sight footprint.\nfunction guardPreview(cp){return !cp?.live||inHomeBerth(cp)?[]:attackCells(cp,1).filter(p=>attackDistance(cp,p)===1)}"],["// Derive exchanges from the final command board, after either player can edit orders.","// Only a one-step move into an initially adjacent stationary ally can create a reciprocal exchange."],["    if(!ally||ally.side!==mover.side)continue;","    if(!ally||ally.side!==mover.side||mover.route.length!==1||dist(mover,ally)!==1)continue;"],["    ally.route=[tilePosition(mover),...mover.route.slice(0,-1)].reverse();","    ally.route=[tilePosition(mover)];"],["const exchange=occupant>=0&&(mask&(1<<occupant))&&paths[occupant][pos[occupant]+1]===here[i];","const exchange=occupant>=0&&paths[i].length===2&&paths[occupant].length===2&&pos[i]===0&&pos[occupant]===0&&(mask&(1<<occupant))&&paths[occupant][1]===here[i];"],["function stepElites(movers,clock=state.elapsed){","// No inverse path is generated for a distant mover. Reserve one legal\n// adjacent displacement at the moment of collision, not at planning time.\nfunction directAlliedExchange(a,b){\n  return a.side===b.side&&dist(a,b)===1&&a.route.length===1&&b.route.length===1&&\n    a.motion.actual.length===0&&b.motion.actual.length===0&&\n    dist(a.motion.start,b.motion.start)===1&&\n    cellKey(a.motion.goal)===cellKey(b.motion.start)&&cellKey(b.motion.goal)===cellKey(a.motion.start);\n}\nfunction alliedPushCell(mover,holder,occupied,claims,reserved){\n  const dx=holder.x-mover.x,dy=holder.y-mover.y;\n  // Try the two perpendicular cells, then forward. Never send the holder\n  // backward into the entering unit's cell (that would be another swap).\n  const cells=[{x:holder.x-dy,y:holder.y+dx},{x:holder.x+dy,y:holder.y-dx},{x:holder.x+dx,y:holder.y+dy}];\n  if(holder.side===1)[cells[0],cells[1]]=[cells[1],cells[0]];\n  return cells.find(p=>valid(p.x,p.y)&&!occupied.has(cellKey(p))&&!claims.has(cellKey(p))&&!reserved.has(cellKey(p)))||null;\n}\nfunction stepElites(movers,clock=state.elapsed){"],["  const accepted=[],blocked=[];\n  for(const intent of intents.values()){","  const accepted=[],blocked=[],pushed=new Map(),reserved=new Set();\n  for(const intent of [...intents.values()].sort((a,b)=>a.cp.id.localeCompare(b.cp.id)||a.cp.side-b.cp.side)){"],["      group.length===1&&claims.get(cellKey(cp))?.length===1;\n    const rank","      group.length===1&&claims.get(cellKey(cp))?.length===1&&directAlliedExchange(cp,holder);\n    const rank"],["    if(terrain||winner!==intent||(holder&&!exchange)){","    // An allied endpoint occupied by a genuinely stationary ally may be\n    // entered by displacing that ally one adjacent cell. For a distant\n    // head-on crossing, stable identity resolves which unit yields a cell.\n    // Already-arrived movers keep their contested destination.\n    if(!terrain&&!opposed&&winner===intent&&holder?.side===cp.side&&!exchange&&!pushed.has(cp)&&!pushed.has(holder)&&\n      !SeasonActives.current(holder,'bind')&&!(clock+1e-8<holder.stepAt+holder.stepDuration)){\n      const reciprocal=intents.get(holder)?.key===cellKey(cp)&&group.length===1&&claims.get(cellKey(cp))?.length===1;\n      const stationary=!intents.has(holder)&&!(holder.route?.length)&&(!holder.motion||holder.motion.status==='done')&&cellKey(cp.motion.goal)===key;\n      if(stationary||(reciprocal&&cp.id.localeCompare(holder.id)<0)){\n        const to=alliedPushCell(cp,holder,occupied,claims,reserved);\n        if(to){pushed.set(holder,{to,mover:cp});reserved.add(cellKey(to));accepted.push({...intent,exchange:false});continue}\n      }\n    }\n    if(terrain||winner!==intent||(holder&&!exchange)){"],["  for(const {cp,key,wait,opposed,illegal} of blocked){\n    const m=cp.motion;m.contacts++;","  for(const {cp,key,wait,opposed,illegal} of blocked){\n    if(pushed.has(cp))continue;\n    const m=cp.motion;m.contacts++;"],["  for(const {cp,next,exchange} of accepted){\n    const m=cp.motion;","  // Commit displacement first, then the incoming step on the same board.\n  // A pushed unit spends no reserved movement point and never teleports.\n  for(const [holder,{to,mover}] of pushed){\n    const from=tilePosition(holder);\n    if(holder.motion){\n      (holder.motion.forcedSteps??=[]).push({from,to:tilePosition(to),by:mover.id,at:clock});\n      if(holder.motion.status!=='done')stopMotion(holder,'충돌 밀림');\n    }\n    holder.passing=false;holder.stepAt=clock;holder.stepDuration=interval;holder.sx=from.x;holder.sy=from.y;\n    holder.x=to.x;holder.y=to.y;holder.nextMoveAt=clock+interval;\n    holder.locomotion={at:clock,entry:false,exit:false,index:0};state.formationDirty=true;\n    motionNote(holder,'충돌 밀림');queueMotionCue(interval*.50,'step',holder,holder.side);\n  }\n  for(const {cp,next,exchange} of accepted){\n    if(pushed.has(cp))continue;\n    const m=cp.motion;"],["    const enemyElite=state.phase==='action'&&!t.foreman&&state.captains.find(u=>u.live&&u.side!==t.side&&trooperCanReach(t,u));\n    if(enemyElite){\n      t.move+=dt;\n      if(t.move>=.72){t.move-=.72;contactElite(t,enemyElite,eliteHits,hits)}\n      return;\n    }\n","    // Enemy elites never interrupt mining by mere proximity.\n"],["    const elites=state.phase==='action'?state.captains.filter(e=>e.live&&e.side!==t.side&&trooperCanReach(t,e)):[];\n    const blockingTrooper=enemies.find(e=>cellKey(e)===cellKey(next));\n    const blockingElite=elites.find(e=>cellKey(e)===cellKey(next));\n    const foe=blockingTrooper||blockingElite||enemies[0]||elites[0];\n    if(foe){\n      if(foe.id)contactElite(t,foe,eliteHits,hits);\n      else troopAttack(t,foe,hits);\n      return;\n    }\n    // During planning the crew keeps working, but cannot attack or cross a hostile elite.\n    if(state.phase==='command'&&state.captains.some(u=>u.live&&u.side!==t.side&&!dist(u,next))){","    const blockingTrooper=enemies.find(e=>cellKey(e)===cellKey(next));\n    const foe=blockingTrooper||enemies[0];\n    if(foe){troopAttack(t,foe,hits);return}\n    // In both phases, route around hostile elites rather than attack them.\n    if(state.captains.some(u=>u.live&&u.side!==t.side&&!dist(u,next))){"],["  if(source.foreman||target.foreman||source.id&&inHomeBerth(source)||!lineOfSight(source,target)||baseImmune(target))return;","  if(source.foreman||target.foreman||!source.id&&target.id||source.id&&inHomeBerth(source)||!lineOfSight(source,target)||baseImmune(target))return;"],["    if(source.foreman||target.foreman||baseImmune(target)||target.fell||(target.id?!target.live:target.hp<=0))continue;","    if(source.foreman||target.foreman||!source.id&&target.id||baseImmune(target)||target.fell||(target.id?!target.live:target.hp<=0))continue;"],["function contactElite(t,elite,batch,hits){\n  if(state.phase!=='action')return;\n  const land=batch||new Map();\n  if(!land.has(elite))land.set(elite,[]);\n  land.get(elite).push(t);\n  if(!batch)resolveTrooperHits(land,hits);\n}\n","// Legacy entry point retained for simulation/test callers; troopers cannot damage elites.\nfunction contactElite(t,elite,batch,hits){return false}\n"],["  if(t.foreman||enemy.foreman||!trooperCanReach(t,enemy))return;\n  if(enemy.id){contactElite(t,enemy,null,hits);return}","  if(t.foreman||enemy.foreman||enemy.id||!trooperCanReach(t,enemy))return;"],["function resolveTrooperHits(eliteHits,batch){\n  // Trooper contact is autonomous only in action. Elites never generate an\n  // automatic return shot: use an ordered attack, overwatch, or an active skill.\n  if(state.phase!=='action')return;\n  const hits=batch||[];\n  for(const [elite,attackers] of eliteHits){\n    if(!elite.live)continue;\n    for(const t of attackers){\n      if(t.hp<=0||t.foreman||t.side===elite.side||!trooperCanReach(t,elite))continue;\n      normalImpact(t,elite,trooperAttackPower(state.economy.trooperCombat.contactDamage),hits,{});\n    }\n  }\n  if(!batch)settleHits(hits);\n}\n","// Never settle trooper-to-elite contact, even if a caller supplies an old batch.\nfunction resolveTrooperHits(eliteHits,batch){return false}\n"],["  if(source.foreman||target.foreman||power<=0||baseImmune(target))return;","  if(source.foreman||target.foreman||!source.id&&target.id||power<=0||baseImmune(target))return;"],["  if(source.foreman||target.foreman||baseImmune(target))return;\n  const ward","  if(source.foreman||target.foreman||!source.id&&target.id||baseImmune(target))return;\n  const ward"]]){assert.equal(expected.split(a).length,2,'Missing/ambiguous v1.322 rule '+a.slice(0,100));expected=expected.replace(a,()=>b)}
// v1.323 changes only the critical trigger and the movement of suppressed allies.
for(const [from,to] of [
  [
    "suppress:cp.role==='제어'&&result!=='graze'",
    "suppress:cp.role==='제어'&&result==='predicted'&&state.economy.tactics.predicted>1"
  ],
  [
    "if(!ally||ally.side!==mover.side||mover.route.length!==1",
    "if(!ally||ally.side!==mover.side||RolePassives.suppressed(ally)||mover.route.length!==1"
  ],
  [
    "!SeasonActives.current(holder,'bind')&&!(clock",
    "!RolePassives.suppressed(holder)&&!SeasonActives.current(holder,'bind')&&!(clock"
  ],
  [
    "if(u.side!==cp.side){enemies.add(cellKey(u));occupied.add(cellKey(u))}",
    "if(u.side!==cp.side||RolePassives.suppressed(u)){enemies.add(cellKey(u));occupied.add(cellKey(u))}"
  ]
]){
  assert.equal(expected.split(from).length,2);expected=expected.replace(from,to);
}
// Check the historical rule reconstruction and the reviewed tempo build separately.
const previousRelease='fd865b511cbe126c4982142895308dd24ff5048f';
const battleFile='dist/territos/battle-v15.js';
assert.equal(execFileSync('git',['show',previousRelease+':'+battleFile],{encoding:'utf8'}),expected,'Unexpected pre-tempo battle change');
const tempo='9c18bcd89e2500e50cf12e2cce0edb98460ae0e8';
assert.equal(createHash('sha256').update(execFileSync('git',['show',tempo+':'+battleFile])).digest('hex'),
  '3f68ed1f5a3a0411b10a251cd4f147fd1576eada430c4fd33f0f4ed8dc2002e2','Unexpected v1.344 tempo baseline');
const campaign='f2e998be9bb53195f4df7e15e0e38ef6982b332a';
assert.equal(createHash('sha256').update(execFileSync('git',['show',campaign+':'+battleFile])).digest('hex'),
  '9d9ab79b83a8bb4bc3509637416a1e7aaef8497573e3aad5f99766c84163df4c','Unexpected v1.345 campaign baseline');
const markedFaces='4ac4c06a09d163942ac1b8c10b08d29c96391d11';
assert.equal(createHash('sha256').update(execFileSync('git',['show',markedFaces+':'+battleFile])).digest('hex'),
  '5ac68f3b742bb05fe8e44015a66e70da63b188d1ea0045fc577d283e36654e37','Unexpected battle change since BETA v1.346');
const sharedFaces='261efa8569108cea1dc16d2ddb29fb6e88b3957a';
assert.equal(createHash('sha256').update(execFileSync('git',['show',sharedFaces+':'+battleFile])).digest('hex'),
  '1af47f11c696057626da95da63b59e795e2cec73f75eedb980cc82c5d35bac21','Unexpected battle change since BETA v1.349');
const regionalMaps='d52ac3ec26efd8e3d11dcf36f3766b3481b5dbd6';
const beforeAI=execFileSync('git',['show',regionalMaps+':'+battleFile],{encoding:'utf8'});
assert.equal(createHash('sha256').update(beforeAI).digest('hex'),
  '6c0c45a0c03c5d74bf17b17a5d39a9bc144d59f781821e9faa490745582374db','Unexpected battle change since BETA v1.350');
// Keep the shared-mining, settlement, traversal and timing rules pinned.
const campaignRelease='304cfaf163b17c16227b9827f0a190a1c55316d4';
const afterAI=execFileSync('git',['show',campaignRelease+':'+battleFile],{encoding:'utf8'});
function outsideAI(text,marker){
  const start=text.indexOf(marker),stop=text.indexOf('// Only a one-step move into an initially adjacent stationary ally');
  assert(start>0&&stop>start);
  return text.slice(0,start)+text.slice(stop);
}
assert.equal(outsideAI(afterAI,'// Individual regions can be entered'),outsideAI(beforeAI,'// Campaign-only response'));
assert.equal(createHash('sha256').update(afterAI).digest('hex'),
  '8b64d3700384b12f21f377ab7f6e5566880f11c2845570567acc135170e13062','Unexpected battle change since BETA v1.351');
// Only the initial choice of supply route changed after v1.351.
const openingRoutes=execFileSync('git',['show','0c1ce6fe7fa5b5ecc5665b7f79390890b899bddb:'+battleFile],{encoding:'utf8'});
assert.equal(createHash('sha256').update(openingRoutes).digest('hex'),
  'cb69d00ad92ca71088883331c13bff32be9c9836da6ffdefa62bca11b07b8362','Unexpected battle change since BETA v1.352');
// Only the tile load definition and the multiplier applied during mining change.
const current=execFileSync('git',['show','50e98435ba06232c257a219707dd1b6764ad2d0d:'+battleFile],{encoding:'utf8'});
const outsideMining=(src,marker)=>{
  const start=src.indexOf(marker),end=src.indexOf('function activeTroops',start);
  assert(start>0&&end>start);
  return src.slice(0,start)+src.slice(end);
};
assert.equal(outsideMining(current,'// Mining is local to a marked tile.'),
  outsideMining(openingRoutes,'// The route indicator and the workers').replace(
    'const efficiency=mineLoad(state,t.side,t.mine).factor;', 'const efficiency=mineTileFactor(state,t.side,t.mine,t);'));
assert.equal(createHash('sha256').update(current).digest('hex'),'247afff71bcf610565fe7a08926260cbd3c336fed0bb92ac1d6292b0c69c17e2','Unreviewed tile load rule');
// v1.404 changes the choice of loading face and reserves that face until unloading.
const routed=execFileSync('git',['show','e09e8b3c485fb534fe7c071f1bfe2916813823bb:'+battleFile],{encoding:'utf8'});
function withoutDestination(src){
  const start=src.indexOf('function mineDestination('),end=src.indexOf('function troopStep(',start);
  assert(start>0&&end>start);
  return src.slice(0,start)+src.slice(end);
}
assert.equal(withoutDestination(routed),withoutDestination(current).replace(
  't.cargoOrigin=t.mine;t.face=null;', 't.cargoOrigin=t.mine;t.face=cellKey(t);').replace(
  "t.carry=0;t.mode='to';t.progress=0;", "t.carry=0;t.mode='to';t.progress=0;t.face=null;"));
assert.equal(createHash('sha256').update(routed).digest('hex'),'bd8d75e1b9d5d2e8607a093ed93c534d54910aaed1ced3e3c316f8323dd8c22e','Unreviewed mine routing change');
// BETA v1.405 also reviews the line of sight, targeting and damage feedback changes.
const beforeInstant=execFileSync('git',['show','08d597235313519d323ebc9e0e0358d53fcb14f4:'+battleFile],{encoding:'utf8'});
assert.equal(createHash('sha256').update(beforeInstant).digest('hex'),
  'f75adb57a704eb18a43445f4d6460177d4b6d0dccd282f13421e9554d7cdeff7','Unreviewed battle changes after mine routing');
// v1.410 uses the existing full fixed-step settlement in the live player.
const instant=beforeInstant
  .replace('const COMMAND_PLAYBACK=16, SKILL_RESPONSE_SECONDS=3;','const SKILL_RESPONSE_SECONDS=3;')
  .replace(`// A headless caller can finish settlement in one call. The live player
// limits work per frame. No extra step may spill into the next phase.`,`// Both sides ready: settle the remaining command time in this tick. Keep
// fixed steps for mining, movement, hits and wins. Stop before action time.
// A smaller limit is available to the simulation replay tests.`)
  .replace("if(drawer||popup==='carrier'||selection?.mode)hidePanels();\n      updateHUD();",
    "if(drawer||popup==='carrier'||selection?.mode)hidePanels();")
  .replace('  updateHUD()\n}\n// Normal quality','  if(!state.settlingCommand)updateHUD()\n}\n// Normal quality')
  .replace('tick(BATTLE_STEP,COMMAND_PLAYBACK);','tick(BATTLE_STEP);');
assert.equal(readFileSync(battleFile,'utf8'),instant,'Unexpected battle rule changes outside immediate settlement');
let maps=read('dist/territos/v17/season.js');
for(const [a,b] of [["const districtMines=[\n  [[2,2],[5,3],[3,5]],null,[[2,2],[4,4],[5,5]],[[3,2],[5,4],[2,5]]\n];\nconst quarryMines=[\n  [[2,2],[5,3],[3,5]],[[4,2],[2,4],[5,5]],[[2,3],[4,4],[5,3]],\n  [[2,5],[3,2],[5,4]],[[3,5],[4,2],[5,5]]\n];\n","// Fixed per-stage deposits: #1 central high-yield, #2 C-side, #3 A-side.\n // No rotation or relocation when a carrier changes berth or the start is randomized.\nconst stageMines=[\n  [[3,3],[4,2],[3,5]],\n  [[4,3],[3,2],[4,5]],\n  [[3,4],[4,2],[4,5]],\n  [[3,4],[2,2],[5,5]],\n  [[3,3],[4,2],[3,5]],\n  [[4,3],[3,2],[3,5]],\n  [[4,4],[3,2],[3,5]],\n  [[3,4],[4,2],[4,5]],\n  [[3,3],[4,2],[4,5]],\n  [[4,3],[3,2],[3,5]],\n  [[3,4],[4,2],[3,5]],\n  [[3,3],[4,2],[2,5]],\n  [[3,3],[2,2],[5,5]],\n  [[4,3],[3,2],[3,5]],\n  [[4,4],[4,2],[3,5]],\n  [[3,4],[4,2],[4,5]],\n  [[3,4],[4,2],[4,5]],\n  [[4,3],[3,2],[4,5]],\n  [[4,4],[3,2],[3,5]],\n  [[3,4],[4,2],[4,5]]\n];\nfunction coriumMineYield(index){return index===0?20:10}\nfunction coriumMineName(index){return (index===0?'대형':'소형')+' 광산 '+(index+1)}\n"],["  const region=Math.floor((n-1)/5);\n  const mines=districtMines[region]||quarryMines[(n-1)%5];","  const mines=stageMines[n-1];"],["최초 상륙 거점에서 세 광산과 부두를 잇는 수송로를 확보하세요","소형 광산으로 보급을 확보하고 중앙 대형 광산의 두 배 채굴량을 노리세요"]]){assert.equal(maps.split(a).length,2);maps=maps.replace(a,()=>b)}
for(const [a,b] of [["const stageMines=[\n  [[3,3],[4,2],[3,5]],\n  [[4,3],[3,2],[4,5]],\n  [[3,4],[4,2],[4,5]],\n  [[3,4],[2,2],[5,5]],\n  [[3,3],[4,2],[3,5]],\n  [[4,3],[3,2],[3,5]],\n  [[4,4],[3,2],[3,5]],\n  [[3,4],[4,2],[4,5]],\n  [[3,3],[4,2],[4,5]],\n  [[4,3],[3,2],[3,5]],\n  [[3,4],[4,2],[3,5]],\n  [[3,3],[4,2],[2,5]],\n  [[3,3],[2,2],[5,5]],\n  [[4,3],[3,2],[3,5]],\n  [[4,4],[4,2],[3,5]],\n  [[3,4],[4,2],[4,5]],\n  [[3,4],[4,2],[4,5]],\n  [[4,3],[3,2],[4,5]],\n  [[4,4],[3,2],[3,5]],\n  [[3,4],[4,2],[4,5]]\n];","const stageMines=[\n  [[3,3],[5,2],[2,5]],\n  [[4,3],[1,1],[6,6]],\n  [[3,4],[1,1],[6,6]],\n  [[3,4],[2,2],[5,5]],\n  [[3,3],[5,2],[2,5]],\n  [[4,3],[2,2],[5,5]],\n  [[4,4],[5,2],[2,5]],\n  [[3,4],[2,2],[5,5]],\n  [[3,3],[5,2],[2,5]],\n  [[4,3],[2,2],[5,5]],\n  [[3,4],[2,2],[5,5]],\n  [[3,3],[6,1],[1,6]],\n  [[3,3],[1,1],[6,6]],\n  [[4,3],[2,2],[5,5]],\n  [[4,4],[6,1],[1,6]],\n  [[3,4],[1,1],[6,6]],\n  [[3,4],[1,1],[6,6]],\n  [[4,3],[2,2],[5,5]],\n  [[4,4],[5,2],[2,5]],\n  [[3,4],[1,1],[6,6]]\n];"]]){assert.equal(maps.split(a).length,2);maps=maps.replace(a,()=>b)}
// Clear one of the opposite faces without moving a mine or removing cover.
for(const [from,to] of [
  ['[[2,3],[3,2],[4,5],[5,4],[1,5]]','[[2,3],[4,2],[4,5],[5,4],[1,5]]'],
  ['[[4,2],[2,4],[3,5],[5,3],[6,2]]','[[3,2],[2,4],[3,5],[5,3],[6,2]]'],
  ['[[1,2],[2,2],[3,4],[4,1],[4,5],[5,6],[6,3]]','[[1,2],[2,2],[2,4],[4,1],[4,5],[5,6],[6,3]]']
]){
  assert.equal(maps.split(from).length,2);
  maps=maps.replace(from,to);
}
// Coastal stages share cover. Stage 5 has a distinct central mine.
for(const [from,to] of [
  ['  [[3,3],[5,2],[2,5]],\n  [[4,3],[2,2],[5,5]],\n  [[4,4],[5,2],[2,5]],','  [[4,4],[5,2],[2,5]],\n  [[4,3],[2,2],[5,5]],\n  [[4,4],[5,2],[2,5]],'],
  ['const stageObstacles=[\n  [[1,3],[6,4]],\n  [[2,1],[5,6],[1,4],[6,3],[4,4]],\n  [[2,4],[5,2],[5,5]],\n  [[1,2],[1,3],[2,4],[4,1],[5,4],[6,4],[6,5]],\n  [[2,1],[3,1],[4,6],[5,6]],\n','const quayCover=[[1,3],[6,4]];\nconst stageObstacles=[\n  quayCover,quayCover,quayCover,quayCover,quayCover,\n']
]){
  assert.equal(maps.split(from).length,2);
  maps=maps.replace(from,to);
}
// Shorten the Core Basin instruction without changing the pulse rules.
maps=maps.replace('분지 아래에서 낯선 맥동이 감지됩니다 액션이 끝나기 전에 위험 구역을 벗어나세요','액션이 끝나기 전에 맥동 위험 구역을 벗어나세요.');
assert.equal(readFileSync('dist/territos/v17/season.js','utf8'),maps,'Unexpected season change');
console.log('Exact authorized fixed map, haul and noncombatant rule changes verified');
