import {test} from 'node:test';
import assert from 'node:assert/strict';
import {characterFor,characterPose} from '../dist/territos/v17/elite-character.js';
import {ROSTER_MOTION,planMotion,motionMemory} from '../dist/territos/v17/union-action-polish.js';

const ids=Object.keys(ROSTER_MOTION);
const sample=(id,state,args)=>{
 const joints={};
 characterPose(id,state,{seed:39,hand:-1,...args,add:(key,x=0,y=0,z=0)=>{
   assert.ok(key==='head'||key==='chest',key+' must stay untouched');
   assert.ok([x,y,z].every(v=>Number.isFinite(v)&&Math.abs(v)<=13),id);
   joints[key]=[x,y,z];
 }});
 return joints;
};

test('all eighty performers have a temperament, a favoured existing beat and distinct timing',()=>{
 const kinds=new Set(['signature','scan','check','shift','tilt','adjust']);
 const players=new Set();
 assert.equal(ids.length,80);
 for(const faction of 'UBAM'){
   const found=new Set();
   for(const id of ids.filter(id=>id[0]===faction)){
     const part=characterFor(id);
     assert.ok(Object.isFrozen(part),id);
     assert.ok(kinds.has(part.preferred),id);
     assert.ok(part.period>=2.5&&part.period<7,id);
     found.add(part.temper);players.add(JSON.stringify(part));
   }
   assert.deepEqual(found,new Set(['veteran','fiery','careful','proud','tense','precise']));
 }
 assert.equal(players.size,80);
 assert.equal(characterFor('unknown'),undefined);
 assert.deepEqual(sample('unknown','idle',{now:.77}),{});
});

test('preferred gesture has a second accent within its own slot without changing its boundaries',()=>{
 for(const id of ids){
   const {preferred}=characterFor(id);
   const beat=(kind,age,take=0)=>sample(id,'idle',{now:5.1,gesture:Object.freeze({kind,age,take})});
   const other=preferred==='scan'?'shift':'scan';
   for(const age of [0,1.72])
     assert.deepEqual(beat(preferred,age),sample(id,'idle',{now:5.1}),id+' '+age);
   for(const age of [.44,1.19])
     assert.notDeepEqual(beat(preferred,age),beat(other,age),id+' '+age);
   const takes=[0,1,2,3].map(i=>JSON.stringify(beat(preferred,.48,i)));
   assert.equal(new Set(takes).size,4,id);
   const frozen=beat(preferred,.76,3);
   beat(other,.31);
   assert.deepEqual(beat(preferred,.76,3),frozen,id);
 }
});

test('ready gestures include quiet gaps, use only local time and have no effect with reduced motion',()=>{
 for(const id of ids){
   let quiet=0,moving=0;
   for(let step=0;step<=128;step++){
     const now=step/10;
     const pose=sample(id,'ready',{now});
     if(pose.head)moving++;else quiet++;
     assert.deepEqual(pose,sample(id,'ready',{now,order:{kind:'attack'},ready:[true,true]}));
     assert.deepEqual(sample(id,'ready',{now,reduced:true}),{});
   }
   assert.ok(moving>0&&quiet>moving,id);
 }
});

test('recovery stays clear of contact, changes with the performer, and leaves no final offset',()=>{
 const shapes=new Set();
 for(const id of ids){
   for(const t of [-.1,0,.22,.28,1,1.25])assert.deepEqual(sample(id,'recover',{t}),{},id);
   const pose=[.41,.65,.84].map(t=>sample(id,'recover',{t}));
   assert.ok(pose.every(p=>p.head&&p.chest),id);
   shapes.add(JSON.stringify(pose));
   assert.deepEqual(sample(id,'recover',{t:.6,reduced:true}),{});
   for(const state of ['guard','windup','walk','death'])
     assert.deepEqual(sample(id,state,{now:2.3,t:.6}),{});
 }
 assert.equal(shapes.size,80);
});

test('the ready layer remains alive on each field rig without signalling a new order',()=>{
 for(const id of ids){
   const u=Object.freeze({id,side:0,x:2,y:2,live:true,curhp:100,deployment:5,holdOrdered:true});
   const scene={phase:'command',captains:[u]};
   const pose=(now,ready)=>planMotion(id,u,{},now,{...scene,ready:[ready,false]},
     {name:'idle',time:0},{idle:2.4},motionMemory());
   const tilt=new Set();
   for(let i=0;i<80;i++){
     const ready=pose(i/10,true),held=pose(i/10,false);
     assert.equal(ready.accent,'order-ready',id);
     assert.equal(ready.habit,undefined,id);
     // Remove common breathing and clip motion before counting head pitches.
     tilt.add(Math.round(10*(ready.offsets.head[0]-held.offsets.head[0])));
   }
   assert.ok(tilt.size>2,id);
 }
});
