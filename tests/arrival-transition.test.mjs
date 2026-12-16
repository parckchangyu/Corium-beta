import assert from 'node:assert/strict';
import test from 'node:test';
import {basicRange} from '../dist/territos/v17/basic-attacks.js';
import {recoverStrike} from '../dist/territos/v17/combat-footwork.js';
import {selectEliteMotion} from '../dist/territos/v17/elite-motion-events.js';
import {ROSTER_MOTION,motionMemory,planMotion} from '../dist/territos/v17/union-action-polish.js';

const clips={attack:.52,critical:.68,idle:2.4,hit:.28,guard:.36,skill:.62,dodge:.36,walk:.6};
const field={phase:'action',economy:{tactics:{predicted:2}}};
const route=Object.freeze({at:1.5,index:0,exit:false,entry:false});
function actor(id='B08',result='hit'){
 const rng=basicRange(id);
 return Object.freeze({id,rng,x:2,y:2,sx:2,sy:1,side:0,deployment:1,live:true,
   stepAt:1.5,stepDuration:.5,locomotion:route,
   strike:Object.freeze({at:2,take:0,beat:0,result,duration:rng===1?.31:.26})});
}
function pose(u,t,{p={},battle=field,opts={},memory=motionMemory()}={}){
 const position={field:true,yaw:0,...p};
 const m=selectEliteMotion(u,position,t,battle,clips,opts);
 return planMotion(u.id,u,position,t,battle,m,clips,memory,opts);
}

test('the landing keeps the exact attack frame, aim and equipment on all 80 rigs',()=>{
 const ids=Object.keys(ROSTER_MOTION);
 assert.equal(ids.length,80);
 for(const id of ids){
   const u=actor(id);
   const base=pose(u,2,{p:{field:false}});
   const start=pose(u,2);
   assert.equal(start.phase,'impact',id);
   for(const key of ['t','variant','shift','delivery','balance','offsets','focus'])
     assert.deepEqual(start[key],base[key],id+' '+key);
   assert.equal(start.arrival.t,0,id);
   assert.ok(start.arrival.load>0&&start.arrival.load<pose(u,2.05).arrival.load,id);
   assert.equal(pose(u,2.18).arrival,undefined,id);
 }
});

test('landing is clock based across turns, skipped frames, rewind and interruptions',()=>{
 const u=actor('B08','predicted'),p={yaw:Math.PI*1.5};
 const memory=motionMemory();
 const direct=pose(u,2.06,{p});
 assert.equal(direct.name,'critical');
 assert.ok(Math.abs(direct.arrival.turn-Math.PI/2)<1e-7);
 pose(u,1.97,{p:{moving:true,progress:.94,travel:.97},memory});
 for(const t of [2,2.02,2.04,2.06,2.23,2.06]){
   const a=pose(u,t,{p,memory});
   assert.deepEqual(a.arrival,pose(u,t,{p}).arrival);
 }
 assert.equal(pose(u,2.06,{opts:{reduced:true}}).arrival,undefined);
 assert.equal(pose(u,2.06,{opts:{showcase:true}}).arrival,undefined);
 assert.equal(pose(u,2.06,{p:{field:false}}).arrival,undefined);
 for(const locomotion of [{...route,exit:true},{...route,at:1.4},null])
   assert.equal(pose({...u,locomotion},2.03).arrival,undefined);
 assert.equal(pose({...u,strike:{...u.strike,at:2.1}},2.11).arrival,undefined);
 const battle={...field,skillCues:[{phase:'release',at:2,id:'SA01',side:0,caster:1}]};
 const skill=pose(u,2.03,{battle});
 assert.equal(skill.name,'skill');
 assert.equal(skill.arrival,undefined);
});

test('a moving impact carries the torso into a planted recoil without replaying it',()=>{
 for(const result of ['predicted','graze','hit','intercept']){
   const u={...actor('U01'),strike:null,impact:{at:1.95,sx:3,sy:2,x:2,y:2,take:0,result}};
   const walk=pose(u,1.98,{p:{moving:true,progress:.96,travel:.99}});
   assert.equal(walk.name,'walk');assert.equal(walk.reaction,result);
   assert.equal(walk.arrival,undefined);
   const a=pose(u,2),full=pose({...u,locomotion:null},2);
   assert.equal(a.name,'hit');assert.equal(a.reaction,result);
   assert.equal(a.arrival.carry,true);assert.equal(a.t,full.t);
   assert.notDeepEqual(a.offsets.chest,full.offsets.chest);
   const settled=pose(u,2.13);
   assert.equal(settled.arrival,undefined);
   assert.deepEqual(settled.offsets,pose({...u,locomotion:null},2.13).offsets);
   assert.equal(pose({...u,impact:{...u.impact,at:2}},2).arrival.carry,false);
 }
});

test('all fitted attacks have distinct recoveries without new hits or altered grips',()=>{
 const kinds=new Set(),poses=new Set();
 for(const id of Object.keys(ROSTER_MOTION)){
   const u=actor(id),delivery=pose(u,2).delivery;
   if(kinds.has(delivery.kind))continue;
   kinds.add(delivery.kind);
   const unwind=(t,result)=>{
     const plan={delivery:Object.freeze({...delivery,t}),offsets:{head:[0,0,0],chest:[0,0,0]}};
     recoverStrike(plan,actor(id,result));
     return plan.offsets;
   };
   for(const t of [0,.32,1])assert.deepEqual(unwind(t,'hit'),{head:[0,0,0],chest:[0,0,0]});
   const takes=['predicted','graze','hit','intercept'].map(result=>JSON.stringify(unwind(.65,result)));
   assert.equal(new Set(takes).size,4,delivery.kind);
   poses.add(takes[2]);
 }
 assert.equal(kinds.size,11);assert.equal(poses.size,kinds.size);
});
