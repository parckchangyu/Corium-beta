import test from 'node:test';
import assert from 'node:assert/strict';
import {selectEliteMotion} from '../dist/territos/v17/elite-motion-events.js';
import {planMotion,motionMemory,ROSTER_MOTION} from '../dist/territos/v17/union-action-polish.js';

const d={guard:.36,idle:2.4,attack:.52,critical:.68,hit:.24,deploy:.7,walk:.6,skill:.62,dodge:.36};
const watch=Object.freeze({id:'U01',side:0,live:true,actionIndex:0,actionAt:1,commands:['guard'],order:{kind:'guard'}});
const field={phase:'action',time:2};
const pose=(u,now,battle=field,opts={},p={})=>{
 const motion=selectEliteMotion(u,p,now,battle,d,opts);
 return planMotion(u.id,u,p,now,battle,motion,d,motionMemory(),opts);
};
test('guard order is visible to the local commander only, then to both sides on activation',()=>{
 const planning={phase:'command'},opponent={...watch,side:1};
 assert.equal(pose(watch,3,planning).name,'guard');
 assert.equal(pose(opponent,3,planning).name,'idle');
 assert.equal(pose(opponent,3).name,'guard');
 assert.equal(pose({...watch,order:null},3,planning).name,'idle');
 assert.equal(pose({...watch,actionIndex:1},3).name,'idle');
 assert.equal(pose(watch,3,field,{showcase:true}).name,'idle');
 assert.equal(pose(watch,3,field,{},{moving:true}).name,'walk');
 assert.equal(pose(watch,3,{phase:'ended'}).name,'idle');
});
test('80 guards stay low, keep looking after the clip ends and use a still pose in reduced motion',()=>{
 for(const id of Object.keys(ROSTER_MOTION)){
   const u=Object.freeze({...watch,id});
   const a=pose(u,3),b=pose(u,4.27),g=a.delivery.brace;
   assert.ok(g.depth>.12&&g.depth<.18,id);
   assert.ok(a.offsets.pelvis[0]+a.offsets.chest[0]>25,id);
   assert.notDeepEqual(a.offsets.head,b.offsets.head,id);
   assert.deepEqual(a,pose(u,3),id);
   const fixed=pose(u,3,field,{reduced:true});
   assert.equal(fixed.blend,0);assert.ok(fixed.delivery.brace.depth>.12);
   assert.deepEqual(fixed,pose(u,6,field,{reduced:true}),id);
 }
});
test('overwatch remains planted during a reaction and yields to active skills or a terminal clip',()=>{
 for(const [cue,kind] of [[{strike:{at:3}},'attack'],[{impact:{at:3}},'hit']]){
   const u={...watch,...cue};
   const reaction=pose(u,3.02);
   assert.equal(reaction.name,kind);assert.ok(reaction.delivery.brace.depth>.09);
   assert.equal(pose(u,3.65).name,'guard');
   assert.ok(!pose({...u,commands:['attack']},3.02).delivery?.brace);
 }
 const skill={side:0,id:'C09',caster:1,at:3,phase:'release',effect:'evade'};
 const dodge=pose({...watch,deployment:1},3.1,{...field,skillCues:[skill]});
 assert.equal(dodge.name,'dodge');assert.ok(!dodge.delivery?.brace);
 assert.equal(pose(watch,3.2,field,{terminal:{name:'death',at:3}}).name,'death');
});
