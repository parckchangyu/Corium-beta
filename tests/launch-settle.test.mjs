import test from 'node:test';
import assert from 'node:assert/strict';
import {ROSTER_MOTION,planMotion,motionMemory} from '../dist/territos/v17/union-action-polish.js';
import {selectEliteMotion} from '../dist/territos/v17/elite-motion-events.js';
import {fieldFacing,retreatStep} from '../dist/territos/v17/battle-life.js';
import {firstBoot,retreatPrint} from '../dist/territos/v17/walk-cycle.js';
import {groundHistory} from '../dist/territos/v17/field-weather.js';
import {basicRange} from '../dist/territos/v17/basic-attacks.js';
const ids=Object.keys(ROSTER_MOTION);
const spans={walk:.6,idle:2.4,attack:.45};
const walker=(id,entry=false,exit=false)=>Object.freeze({id,rng:basicRange(id),hp:300,curhp:300,side:0,live:true,
  sx:3,sy:3,x:3,y:4,stepAt:1,stepDuration:.5,locomotion:{at:1,index:0,entry,exit}});
const enemy={id:'M04',hp:200,curhp:200,x:3,y:2,live:true,side:1};
function pose(u,progress,memory=motionMemory(),patch={}){
 const p={progress,travel:progress,moving:progress<1,field:true,yaw:0,...patch};
 const now=1+.5*progress,scene={phase:'action',captains:[u]};
 const motion=selectEliteMotion(u,p,now,scene,spans,{});
 return planMotion(u.id,u,p,now,scene,motion,spans,memory);
}
test('launch, ankle extension and braking occur at separate times on real route ends',()=>{
 const loads=new Map();
 for(const id of ids){
   const u=walker(id),through=walker(id,true,true),memory=motionMemory();
   const coil=pose(u,.102,memory),push=pose(u,.223,memory);
   assert.ok(coil.gait.compression>push.gait.compression&&coil.gait.push<push.gait.push,id);
   assert.equal(pose(through,.102).gait.push,0);
   assert.equal(pose(through,.935).gait.compression,0);
   assert.ok(pose(u,.935,memory).gait.compression>.01,id);
   const trail=pose(u,1.42,memory);
   assert.deepEqual(trail,pose(u,1.42,memory));
   assert.ok(trail.inertia.trailing>0,id);
   loads.set(push.delivery.family,trail.inertia.trailing.toFixed(5));
   assert.equal(pose(u,2.12,memory).inertia,undefined);
 }
 assert.ok(new Set(loads.values()).size>=10);
});
test('backpedal is reserved for a short separation from a visible stationary rival',()=>{
 const u=walker('U03');
 const testStep=(actor,peer,yaw)=>{
   const p={moving:true},facing=fieldFacing({},actor);
   retreatStep(actor,p,{phase:'action',captains:[actor,peer]},facing,yaw,1.05);
   return p.backStep;
 };
 assert.ok(!testStep(u,enemy,0));
 assert.ok(!testStep(u,{...enemy,hidden:true},Math.PI));
 assert.ok(!testStep(u,{...enemy,stepAt:.91,stepDuration:.3},Math.PI));
 assert.ok(!testStep({...u,passing:true},enemy,Math.PI));
 assert.ok(!testStep(walker(u.id,false,true),enemy,Math.PI));
 assert.ok(!retreatPrint(u));
 for(const id of ids){
   const actor=walker(id),facing=fieldFacing({},actor),scene={phase:'action',captains:[actor,enemy]};
   const p={moving:true,yaw:Math.PI};
   retreatStep(actor,p,scene,facing,Math.PI,1.04);
   assert.ok(p.backStep&&retreatPrint(actor),id);
   const later={moving:true,yaw:Math.PI};
   retreatStep(actor,later,{phase:'action',captains:[actor]},facing,0,1.28);
   assert.equal(p.backStep,later.backStep);
   const poseAt=pose(actor,.44,motionMemory(),p);
   assert.ok(poseAt.gait.reverse&&!poseAt.gait.correction,id);
   assert.equal(poseAt.nearStride.kind,'backstep');
   const {steps}=groundHistory().sample({...scene,round:1,elapsed:1.5},1.5);
   assert.deepEqual(steps.map(s=>s.boot),[-firstBoot(id),firstBoot(id)]);
   assert.equal(Math.sin(steps[0].angle),-1);
 }
});
