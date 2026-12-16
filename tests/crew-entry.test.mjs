import test from 'node:test';
import assert from 'node:assert/strict';
import {crewAwareness,poseCrew} from '../dist/territos/v17/crew-motion.js';
import {poseSquire} from '../dist/territos/v17/monarch-squire.js';

const crews=['T-union','T-black_comet','T-astra','T-monarch'];
const vec=()=>({x:0,y:0,z:0,set(x,y,z){Object.assign(this,{x,y,z})},setScalar(k){this.set(k,k,k)}});
const part=()=>({position:vec(),rotation:vec(),visible:true});
const worker=(serial,patch={})=>Object.freeze({serial,hp:35,side:0,mode:'to',x:3,y:3,carry:0,
 get route(){assert.fail('read a future route')},...patch});
const dock=[{g:{position:{x:-3,z:-.5}}},{g:{position:{x:2,z:-.5}}}];
function scene(id,troops,state={}){
 const actors=new Map(troops.map(u=>{
   const row={art:{u:{id}},g:{...part(),userData:{unitArt:{id}}},cargo:part(),body:part()};
   row.g.position.set(u.x-3.5,0,u.y-3.5);
   if(id==='T-monarch')row.squire={eye:{...part(),material:{color:vec()}},wings:[part(),part()],clamps:[part(),part()]};
   else{
     const names=['head','chest','left_thigh','left_shin','left_foot','left_upper_arm','left_forearm'];
     row.external={scene:{},joints:new Map(names.map(n=>[n,part()])),durations:{idle:2,walk:.6,attack:.4,hit:.3,heal:.8}};
   }
   return [u,row];
 }));
 const battle=Object.freeze({phase:'command',troops:Object.freeze(troops),...state});
 return (age,reduced=false,low=false)=>{
   const time=10+age;
   for(const [u,row] of actors){
     row.body.rotation.set(0,0,0);row.body.position.set(0,0,0);
     const p={moving:!!u.stepAt,progress:.25};
     if(row.squire)poseSquire(row,u,p,time,reduced);
     else poseCrew(row,u,p,time,reduced,null,()=>{
       // A clip change in the mixer rewrites the underlying pose.
       if(row.time!==time)for(const bone of row.external.joints.values())bone.rotation.set(0,0,0);
       row.time=time;
     });
   }
   crewAwareness(battle,time,actors,reduced,dock,low);
   return troops.map(u=>{
     const row=actors.get(u),info=row.g.userData.unitArt;
     const joint=n=>row.external.joints.get(n).rotation;
     assert.deepEqual([row.g.position.x,row.g.position.y,row.g.position.z,row.g.rotation.y],[u.x-3.5,0,u.y-3.5,0]);
     return {beat:info.crewBeat,motion:info.motion,cargo:row.cargo.visible,
       x:row.body.position.x,y:row.body.position.y,
       pitch:row.squire?row.body.rotation.x:joint('head').x,
       flex:row.squire?row.squire.wings[0].rotation.z:joint('left_upper_arm').x,
       foot:row.squire?0:['left_thigh','left_shin','left_foot'].reduce((a,k)=>a+joint(k).x,0)};
   });
 };
}
test('Workers and replacement chiefs leave the actual berth with four distinct landings',()=>{
 const heights=new Set();
 for(const id of crews){
   const units=[worker(3,{crewSpawnAt:10}),worker(5,{crewSpawnAt:10,side:1,foreman:true}),worker(0)];
   const frame=scene(id,units);
   const first=frame(.04);
   assert.deepEqual(first.map(v=>v.beat),['step-off','foreman-return',null]);
   assert.ok(first[0].x<-.45&&first[1].x>.45);
   const land=frame(.31);
   heights.add(land[0].y);
   assert.notEqual(first[0].flex,land[0].flex);
   for(const v of land)assert.ok(Math.abs(v.foot)<1e-9);
   assert.equal(frame(.31,false,true)[0].beat,'step-off');
   for(const sample of [frame(-.01),frame(.4,true),frame(.71)])assert.ok(sample.every(v=>!v.beat));
   assert.deepEqual(frame(.31),land);
   assert.deepEqual(frame(.04),first);
 }
 assert.equal(heights.size,4);
});
test('An actual step, a hit, a shot or a transfer takes priority over entry',()=>{
 for(const id of crews)for(const patch of [{impact:{at:10.01}},{strike:{at:10,duration:.13}},
    {stepAt:10.05},{loadedAt:10,carry:10},{unloadedAt:10},{hidden:true},{hp:0}]){
   const frame=scene(id,[worker(3,{crewSpawnAt:10,...patch})]);
   assert.equal(frame(.12)[0].beat,null);
   if(patch.impact||patch.strike)assert.equal(frame(.42)[0].beat,null);
 }
});
const result={phase:'ended',endReason:'ore-goal',winner:0,elapsed:10};
test('Only the goal-crossing delivery and one close crewmate salute, including a simultaneous deposit heal',()=>{
 for(const id of crews){
   const last=worker(7,{goalAt:10,unloadedAt:10,healedAt:10});
   const other=worker(9,{unloadedAt:10,x:4}),peer=worker(5,{x:2,carry:10});
   const foes=[worker(0,{side:1,unloadedAt:10,goalAt:10}),worker(1,{hp:0}),worker(2,{hidden:true})];
   const frame=scene(id,[other,last,peer,...foes],result);
   assert.ok(frame(.3).every(v=>!v.beat));
   assert.deepEqual(frame(.61).slice(0,3).map(v=>v.beat),[null,'bank-goal',null]);
   const both=frame(1.03);
   assert.deepEqual(both.map(v=>v.beat),[null,'bank-goal','bank-answer',null,null,null]);
   assert.equal(both[2].cargo,true);assert.equal(both[1].cargo,false);
   assert.deepEqual(frame(1.03,false,true).map(v=>v.beat),both.map(v=>v.beat));
   assert.ok(frame(1.03,true).every(v=>!v.beat));
   assert.deepEqual(frame(1.03),both);
   assert.deepEqual(frame(1.25),frame(1.25));
   assert.deepEqual(scene(id,[peer,last,other],result)(1.03),both.slice(0,3).reverse());
 }
});
test('No fabricated finish on ties, hull loss, score wins, stale receipts or casualties',()=>{
 for(const patch of [{winner:2},{endReason:'carrier-destroyed'},{endReason:'round-score'},{phase:'action'},{elapsed:10.05}]){
   assert.ok(scene(crews[0],[worker(0,{unloadedAt:10,goalAt:10}),worker(1)],{...result,...patch})(1.14).every(v=>!v.beat));
 }
 for(const patch of [{},{goalAt:9},{goalAt:10,hp:0},{goalAt:10,carry:10}]){
   assert.ok(scene(crews[0],[worker(0,{unloadedAt:10,...patch}),worker(1)],result)(1.14).every(v=>!v.beat));
 }
 const distant=scene(crews[0],[worker(0,{unloadedAt:10,goalAt:10}),worker(1,{x:6})],result);
 assert.deepEqual(distant(1).map(v=>v.beat),['bank-goal',null]);
});
