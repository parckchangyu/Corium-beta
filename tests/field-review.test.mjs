import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

function load(name,key){
  const text=readFileSync(new URL('../tools/lab/beta/'+name+'.js',import.meta.url),'utf8'),scope={};
  new Function('globalThis','CFG','$',text)(scope,{roundLimit:50},()=>null);
  return scope[key];
}
const review=load('review','CoriumReview'),watch=load('watch','DockWatch');
const frame=()=>({matchMode:'campaign',viewSide:0,round:1,carrierHP:[800,800],corium:[300,300],
  deposits:[0,0],richDeposits:[0,0],plundered:[0,0],site:[0,2],mines:[[1,4]],obstacles:[[2,4]],
  coriumSpent:[0,0],troops:[],captains:[],wallCells:new Set()});
const zone=[2,3,4,5].map(x=>({x,y:7}));
function view(s,speed=3){
  return watch.predict(s,zone,s.captains.filter(u=>u.live&&u.side===1).map(unit=>({unit,speed})));
}
const hostile=(x,y)=>({live:true,side:1,x,y,id:'B01',curhp:220,hp:220,deployment:2});

test('Cargo indicators follow original loads until real deposits, never a changed route, enemy or defeated worker',()=>{
  const s=frame();s.stageId=15;s.missionStats={origins:new Set()};
  const carrier={side:0,hp:20,carry:10,mine:0,cargoOrigin:2};
  s.troops=[carrier,{...carrier,side:1,cargoOrigin:1},{...carrier,hp:0,cargoOrigin:0}];
  assert.deepEqual(watch.cargo(s),[0,0,1]);
  assert.equal(s.missionStats.origins.size,0);
  carrier.hp=0;assert.deepEqual(watch.cargo(s),[0,0,0]);
  carrier.hp=10;carrier.mine=1;assert.deepEqual(watch.cargo(s),[0,0,1]);
  s.missionStats.origins.add(2);assert.deepEqual(watch.cargo(s),[0,0,2]);
  carrier.cargoOrigin=0;assert.deepEqual(watch.cargo(s),[1,0,2]);
  s.stageId=7;assert.deepEqual(watch.cargo(s),[1,0,2]);
  s.stageId=11;assert.equal(watch.cargo(s),null);
  s.stageId=15;s.rival={};assert.equal(watch.cargo(s),null);
  s.rival=null;s.matchMode='duel';assert.equal(watch.cargo(s),null);
});

test('Review selects the last lead change for ore and the final round for sinking',()=>{
  const s=frame();review.init(s);
  review.shot(s,1,700);s.carrierHP[1]=100;
  for(const score of [[500,400],[510,540],[700,610],[830,800]]){
    s.corium=score;review.record(s);s.round++;
  }
  s.winner=0;s.endReason='round-score';
  assert.deepEqual(review.turningPoint(s),{i:2,label:'역전',graph:'ore',text:'아군 코리움 역전 · 90 우세'});
  s.carrierHP[1]=0;review.shot(s,1,100);review.record(s);s.endReason='carrier-destroyed';
  assert.deepEqual(review.turningPoint(s),{i:4,label:'격침',graph:'hull',text:'적군 캐리어 격침 · 선체 피해 100'});
});

test('Dock warning uses four-way movement, real terrain, living blockers and existing berths',()=>{
  const s=frame(),u=hostile(3,5);s.captains.push(u);
  assert.equal(view(s,1).level,0);
  const two=view(s,2);
  assert.equal(two.level,1);
  assert.deepEqual([...two.risk.keys()],[59]);
  assert.deepEqual(two.attackers[0].path,[{x:3,y:6},{x:3,y:7}]);
  assert.equal(view(s,3).risk.size,3);
  s.wallCells.add(51);assert.equal(view(s,2).level,0);
  s.wallCells.clear();s.obstacles.push([3,6]);assert.equal(view(s,2).level,0);
  s.obstacles.pop();s.mines.push([3,6]);assert.equal(view(s,2).level,0);
  s.mines.pop();s.captains.push({side:0,x:3,y:6,live:true});assert.equal(view(s,2).level,0);
  s.captains.at(-1).live=false;assert.equal(view(s,2).level,1);
  u.y=7;assert.equal(view(s,0).level,2);
  assert.deepEqual(view(s,0).attackers[0].path,[]);
  u.live=false;assert.equal(view(s,5).level,0);
});
test('Tactical sight never inspects orders, hand, target tile or enemy routes',()=>{
  const s=frame(),u=hostile(2,6);s.captains.push(u);
  for(const obj of [u,s])for(const k of ['route','order','commands','hand','enemyHand','events','ready']){
    Object.defineProperty(obj,k,{get(){throw Error('Should not read '+k)}});
  }
  assert.equal(view(s,3).level,1);
});
test('Checkpoints discard a partial round, retain only actual damage and do not duplicate the final snapshot',()=>{
  const first=frame();review.init(first);
  const u=hostile(3,7);first.captains.push(u);first.troops.push({x:3,y:6,side:0,hp:10,carry:20});
  first.corium[0]=265;first.coriumSpent[0]=175;first.deposits[0]=140;first.richDeposits[0]=60;
  review.record(first);first.round++;
  const restored=structuredClone(first);
  review.shot(first,0,12);
  restored.carrierHP[0]-=118;review.shot(restored,0,50);review.shot(restored,0,68);
  restored.captains[0].x=2;restored.troops[0].x=4;
  review.record(restored);review.record(restored);
  const log=restored.fieldRecord;
  assert.equal(log.rounds.length,2);assert.equal(log.base.people.length,0);
  assert.equal(log.rounds[0].after.people[0][2],59);assert.equal(log.rounds[0].after.crew[0][1],51);
  assert.deepEqual(log.rounds[0].shift,[-35,0]);assert.deepEqual(log.rounds[0].rich,[60,0]);
  assert.deepEqual(log.rounds[1].hit,[118,0]);assert.deepEqual(log.rounds[1].hits,[2,0]);
  assert.equal(review.pivotal(log),1);assert.match(review.explain(log.rounds[1]),/아군 캐리어 2회 피격/);
  assert.equal(log.rounds[1].after.hull[0],682);
  assert.deepEqual(restored.corium,[265,300]);
});
test('Full campaign recording stays bounded and private to that match',()=>{
  for(const matchMode of ['duel','training-mock','tutorial']){
    const m={...frame(),matchMode};review.init(m);review.shot(m,0,38);review.record(m);assert.equal(m.fieldRecord,undefined);
  }
  const s=frame();s.attempt={profile:'secret-account'};s.enemyHand=['secret-card'];
  review.init(s);
  for(let i=1;i<=53;i++){s.round=i;s.corium[1]+=i===18?125:23;review.record(s)}
  assert.equal(s.fieldRecord.rounds.length,50);assert.equal(review.pivotal(s.fieldRecord),17);
  const dump=JSON.stringify(s.fieldRecord);
  assert.doesNotMatch(dump,/secret-/);assert.ok(dump.length<32000);
  const other=frame();review.init(other);assert.equal(other.fieldRecord.rounds.length,0);
});
