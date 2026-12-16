import test from 'node:test';
import assert from 'node:assert/strict';
import {planMotion,motionMemory,ROSTER_MOTION} from '../dist/territos/v17/union-action-polish.js';
import {joinedArms} from '../dist/territos/v17/armament.js';
import {maintenance} from '../dist/territos/v17/field-company.js';

const actor=(id,x,y,deployment,side=0)=>({id,x,y,side,deployment,live:true,hp:100,curhp:80,entryAt:0});
const pose=(u,battle,t,opts={},p={},mem=motionMemory(),name='idle')=>
 planMotion(u.id,u,p,t,battle,{name,time:t%1},{idle:1,guard:.35,walk:.6},mem,opts);
const scene=(...captains)=>({phase:'action',captains});
const hit=Object.freeze({at:12,x:4,y:4,sx:6,sy:4,result:'predicted',loss:10});

test('one idle neighbour answers a public heavy contact without turning a whole line',()=>{
 const a=actor('B01',3,4,1),b=actor('B02',4,3,2),c=actor('B03',4,2,3);
 const victim={...actor('B04',4,4,4),impact:hit},opponent=actor('U01',3,3,5,1);
 const battle=scene(a,b,c,victim,opponent),start=structuredClone(battle);
 for(const captains of [battle.captains,battle.captains.toReversed()]){
   const report=captains.filter(u=>pose(u,scene(...captains),12.35).company?.kind==='witness');
   assert.deepEqual(report,[a]);
 }
 assert.deepEqual(battle,start);
 for(const t of [11.9,12,12.02,12.94])assert.equal(pose(a,battle,t).company,undefined);
 assert.equal(pose(a,battle,12.35,{reduced:true}).company,undefined);
 assert.equal(pose(a,battle,12.35,{}, {moving:true}).company,undefined);
 for(const name of ['guard','walk','attack','hit','heal','cast','skill','dodge'])
   assert.equal(pose(a,battle,12.35,{}, {},motionMemory(),name).company,undefined);
 for(const patch of [{hidden:true},{live:false},{curhp:0},{impact:{...hit,result:'graze'}},
   {impact:{...hit,result:'hit',loss:5}},{impact:{...hit,result:'intercept'}}])
   assert.equal(pose(a,scene(a,{...victim,...patch}),12.35).company,undefined);
 assert.equal(pose(a,scene(a,{...victim,impact:{...hit,result:'hit',loss:23}}),12.35).company.peer,victim.id);
});

test('80 performers recover on the struck side and release a finishing pose only after contact',()=>{
 for(const id of Object.keys(ROSTER_MOTION)){
   const u=actor(id,4,4,1),sample=(patch,t=12.96)=>pose({...u,...patch},scene(),t);
   const right=sample({impact:hit}),left=sample({impact:{...hit,sx:2}});
   assert.equal(right.company.side,1,id);assert.equal(left.company.side,-1,id);
   assert.notDeepEqual(left.offsets.chest,right.offsets.chest);
   assert.deepEqual(left.shift,right.shift);
   assert.equal(sample({impact:hit},14.4).company,undefined);
   assert.equal(sample({impact:hit,healedAt:12.4}).company,undefined);
   assert.equal(sample({impact:hit,stepAt:12.4}).company,undefined);
   assert.equal(sample({strike:{at:12,finishing:true}}).company.kind,'release');
   assert.equal(sample({strike:{at:12,finishing:true}},12.1).company,undefined);
   if(joinedArms(id))for(const k of ['left_upper_arm','right_upper_arm','left_forearm','right_forearm'])
     assert.deepEqual(right.offsets[k],sample({}).offsets[k],id);
 }
});

test('maintenance pauses for a passing step, returns to the grip and never anticipates a future footfall',()=>{
 const u=actor('U03',3,3,1),v={stepAt:3.15,x:2,y:3,hp:35};
 const sample=(age,step=v)=>{
   const calls=[];
   const kind=maintenance(u,{troops:[step]},3+age,0,{age,take:0,kind:'check'},(...args)=>calls.push(args),false,1);
   return {kind,calls};
 };
 assert.equal(sample(.1).kind,undefined);
 assert.equal(sample(.38).kind,'footfall');
 assert.equal(sample(1.14).kind,'resume');
 assert.equal(sample(1.7).kind,undefined);
 assert.deepEqual(sample(.38,{...v,stepAt:4}),sample(.38,{...v,hidden:true}));
 assert.deepEqual(sample(.38,{...v,hp:0}),sample(.38,{...v,x:7}));
});

test('one pair exchanges delayed glances, including captain acknowledgment, independent of private orders',()=>{
 for(const side of [0,1]){
   const a=actor('A01',2,2,1,side),b=actor('A02',3,2,2,side),c=actor('A03',3,3,3,side);
   const field={phase:'command',captains:[c,b,a],commanders:{[side]:{id:a.id}}};
   const t=3.5*(1+side)+.95;
   const rows=field.captains.map(u=>pose(u,field,t));
   assert.equal(rows.filter(r=>r.company?.kind==='answer').length,1);
   assert.equal(rows[2].company.kind,'signal');
   assert.ok(rows[2].company.captain);
   const partner=field.captains.find(u=>u.id===rows[2].company.peer);
   const later=pose(partner,field,t+.29);
   assert.equal(later.company.peer,a.id);
   assert.notDeepEqual(later.offsets.head,pose(partner,field,t).offsets.head);
   const hidden=field.captains.map(u=>({...u,order:{kind:'attack'},commands:['guard'],route:[{}],commandComplete:true}));
   const patched={...field,captains:hidden,ready:[false,true]};
   if(side)assert.deepEqual(hidden.map(u=>pose(u,patched,t)),rows);
   else for(const u of hidden)assert.equal(pose(u,patched,t).company,undefined);
   assert.equal(pose(a,{...field,captains:[a,{...b,hidden:true}]},t).company,undefined);
 }
});

test('torso overshoot precedes elbow load on every final stop without dragging feet or altering aim',()=>{
 for(const id of Object.keys(ROSTER_MOTION)){
   const u={...actor(id,3,3,1),sx:2,sy:3,stepAt:10,stepDuration:.3},m=motionMemory();
   const at=(t,opts={},name='idle')=>pose(u,scene(),t,opts,{yaw:Math.PI/2},m,name);
   pose(u,scene(),10.27,{}, {progress:.9,moving:true,yaw:Math.PI/2},m,'walk');
   const early=at(10.39),repeat=at(10.39),late=at(10.51);
   assert.deepEqual(early,repeat);
   assert.ok(early.inertia.roll>late.inertia.roll&&early.inertia.trailing<late.inertia.trailing,id);
   assert.deepEqual(late.shift,pose(u,scene(),10.51,{}, {yaw:Math.PI/2}).shift);
   assert.equal(at(10.52,{},'attack').inertia,undefined);
   assert.equal(at(10.53,{reduced:true}).inertia,undefined);
   assert.equal(at(10.79).inertia,undefined);
   assert.equal(at(10.39).inertia,undefined);
 }
});
