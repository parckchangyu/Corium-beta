import test from 'node:test';
import assert from 'node:assert/strict';
import {selectEliteMotion} from '../dist/territos/v17/elite-motion-events.js';
import {motionMemory,planMotion,ROSTER_MOTION} from '../dist/territos/v17/union-action-polish.js';
import {outcomePose} from '../dist/territos/v17/final-pose.js';
import {joinedArms} from '../dist/territos/v17/armament.js';

const ids=Object.keys(ROSTER_MOTION);
const actor=(id,extra)=>Object.freeze({id,side:0,live:true,hp:100,curhp:100,deployment:4,...extra});
const result=(winner=0,endReason='ore-goal')=>Object.freeze({phase:'ended',winner,endReason,elapsed:38});
const durations={idle:2.4,attack:.45,walk:.5,hit:.28,death:1.1,retreat:.58,skill:.6};
function sample(u,age,battle=result(),options={},p={}){
 const now=battle.elapsed+age;
 const clip=selectEliteMotion(u,p,now,battle,durations,options);
 return planMotion(u.id,u,p,now,battle,clip,durations,motionMemory(),options);
}
function overlay(u,age,battle=result()){
 const plan={name:'idle',phase:'idle',offsets:{}};
 outcomePose(u.id,plan,u,{},battle.elapsed+age,battle);
 return plan;
}

test('80 surviving elites distinguish the two wins, their own loss and neutral draws in the result reel',()=>{
 assert.equal(ids.length,80);
 const wins=new Set(),losses=new Set();
 for(const id of ids){
   const u=actor(id);
   const ore=sample(u,.7),hull=sample(u,.7,result(0,'carrier-destroyed')),loss=sample(u,.7,result(1));
   assert.equal(ore.outcome.result,'win',id);
   assert.equal(loss.outcome.result,'loss',id);
   wins.add(ore.outcome.style);losses.add(loss.outcome.style);
   assert.notDeepEqual(ore.offsets,loss.offsets,id);
   assert.notDeepEqual(sample(u,.33).offsets,sample(u,.33,result(0,'carrier-destroyed')).offsets,id);
   assert.ok(sample(u,.7,result(0,'round-score')).outcome.effort<ore.outcome.effort);
   assert.equal(sample(actor(id,{side:1}),.7,result(1)).outcome.result,'win');
   const draws=['round-score-tie','simultaneous-equal-goal','both-carriers-lost'].map(reason=>sample(u,.7,result(2,reason)));
   assert.ok(draws.every(a=>a.outcome.result==='draw'&&a.outcome.style==='pause'));
   for(const plan of [ore,hull,loss,...draws]){
     assert.ok(Object.values(plan.offsets).flat().every(Number.isFinite));
     assert.equal(plan.ground,true);
     assert.deepEqual(plan.shift,ore.shift);
   }
 }
 assert.equal(wins.size,4);assert.equal(losses.size,4);
});

test('joined scans keep their grip and wounded survivors lower their gesture without moving the tile',()=>{
 for(const id of ids){
   const u=actor(id),fresh=overlay(u,.8),hurt=overlay(actor(id,{curhp:9}),.8);
   assert.ok(hurt.outcome.effort<fresh.outcome.effort);
   assert.ok(hurt.offsets.left_shin[0]>fresh.offsets.left_shin[0]);
   assert.equal(Object.keys(fresh.offsets).some(key=>/arm|hand/.test(key)),!joinedArms(id));
   for(const leg of ['left_','right_']){
     const angle=part=>hurt.offsets[leg+part][0];
     assert.ok(Math.abs(angle('thigh')+angle('shin')+angle('foot'))<1e-8);
   }
   assert.deepEqual(overlay(u,1.25),overlay(u,3.2));
 }
});

test('the last blow, casualties, recalls, ongoing actions and reduced motion take priority over a result',()=>{
 const u=actor('B08'),strike=actor('B08',{strike:{at:38,beat:1,result:'hit'}});
 assert.equal(sample(strike,.34).name,'attack');
 assert.equal(sample(strike,.34).outcome,undefined);
 assert.equal(sample(strike,.8).outcome.style,'cheer');
 for(const options of [{reduced:true},{showcase:true},{terminal:{name:'death',at:38}},{terminal:{name:'retreat',at:38}}])
   assert.equal(sample(u,.47,result(),options).outcome,undefined);
 for(const flags of [{live:false},{curhp:0},{hidden:true}])
   assert.equal(sample(actor('B08',flags),.6).outcome,undefined);
 for(const patch of [{phase:'action'},{phase:'command'},{winner:null},{endReason:null}])
   assert.equal(sample(u,.6,{...result(),...patch}).outcome,undefined);
 assert.equal(sample(u,.6,result(),{},{moving:true}).outcome,undefined);
 assert.equal(sample(u,.4,{...result(),skillCues:[{id:'C07',phase:'release',effect:'shield',at:38,side:0,caster:4}]}).outcome,undefined);
});

test('the captain leads a staggered response, sampled independently of orders and prior frames',()=>{
 const captain=actor('A01',{isSquadCaptain:true}),troop=actor('A02');
 assert.equal(sample(captain,0).outcome,undefined);
 assert.equal(sample(captain,.07).outcome.style,'bloom');
 assert.equal(sample(troop,.07).outcome,undefined);
 const starts=new Set();
 for(let deployment=1;deployment<=5;deployment++){
   const u=actor('A02',{deployment});
   for(let i=0;i<30;i++)if(overlay(u,i*.01).outcome){starts.add(i);break}
 }
 assert.equal(starts.size,5);
 const enemy=actor('A02',{side:1}),at=sample(enemy,.68);
 sample(enemy,1.1);sample(enemy,.12);
 assert.deepEqual(sample({...enemy,order:{kind:'guard'},commands:['guard'],route:[{x:1,y:5}]},.68),at);
});
