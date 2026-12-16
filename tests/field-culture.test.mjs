import test from 'node:test';
import assert from 'node:assert/strict';
import {fieldCulture} from '../dist/territos/v17/field-culture.js';
import {fitting,joinedArms} from '../dist/territos/v17/armament.js';
import {motionMemory,planMotion,ROSTER_MOTION} from '../dist/territos/v17/union-action-polish.js';

const actor=(id,patch={})=>Object.freeze({id,side:0,deployment:1,entryAt:0,x:3,y:3,live:true,hp:100,curhp:100,...patch});
const peer=(id,patch={})=>actor(id,{deployment:2,x:4,...patch});
const gesture=(kind,age=.57,take=0)=>({kind,age,take});
const signal=(v,age,kind='signal')=>({peer:v.id,kind,age,take:1,captain:true,syncAge:age});
function sample(u,captains,personal,company,p={},state={}){
 const pose={};
 const scene=Object.freeze({phase:'command',captains:Object.freeze(captains),...state});
 const cue=fieldCulture(u.id,u,p,10,scene,(k,x,y=0,z=0)=>{pose[k]=[x,y,z]},company,personal);
 if(cue)return {...cue,pose};
 assert.deepEqual(pose,{});
}

test('Union gives a short reply and checks opposite flanks in local facing space',()=>{
 const a=actor('U01'),b=peer('U02'),units=[a,b];
 const at=(u,t,yaw=0)=>sample(u,units,null,u===a?signal(b,t):signal(a,t,'answer'),{yaw});
 assert.equal(at(a,.31).kind,'hand-signal');
 assert.equal(at(b,.31).kind,'check-flank');
 assert.ok(at(a,.31).pose.left_upper_arm[0]<at(b,.31).pose.right_upper_arm[0]);
 assert.ok(at(a,1.08).pose.head[1]<0&&at(b,1.08).pose.head[1]>0);
 assert.ok(at(a,1.08,Math.PI).pose.head[1]>0);
 assert.deepEqual(at(b,1.08),sample(b,[b,a],null,signal(a,1.08,'answer')));
 for(const t of [-.1,0,1.58,2])assert.equal(at(a,t),undefined);
 assert.equal(sample(a,[a,{...b,hidden:true}],null,signal(b,.3)),undefined);
 assert.equal(sample(a,units,gesture('scan')),undefined);
});

test('Black Comet beckons twice only when a visible nearby rival is at a clear disadvantage',()=>{
 const u=actor('B04',{curhp:85}),v=peer('U01',{side:1,curhp:90,hp:200,y:4});
 const read=(age,patch={},self=u)=>sample(self,[self,{...v,...patch}],gesture('tilt',age));
 assert.equal(read(.51).kind,'taunt');
 assert.equal(read(.51).peer,v.id);
 assert.ok(read(.51).pose.left_hand[0]<read(.74).pose.left_hand[0]);
 assert.ok(read(.96).pose.left_hand[0]<read(.74).pose.left_hand[0]);
 for(const patch of [{live:false},{curhp:0},{hidden:true},{entryAt:11},{curhp:160},{side:0},{x:7},{y:1}])
   assert.equal(read(.5,patch),undefined);
 assert.equal(read(.5,{curhp:10},{...u,curhp:50}),undefined);
 assert.equal(sample(u,[u,v,peer('U02',{side:1})],gesture('shift')),undefined);
 assert.equal(sample(u,[u,v],gesture('signature')),undefined);
});

test('Astra assigns the low offer and return to one healthier neighbour, independent of draw order',()=>{
 const a=actor('A03'),b=peer('A02',{x:5}),c=peer('A01',{curhp:45,deployment:3});
 for(const units of [[a,b,c],[c,b,a]]){
   const offer=sample(a,units,gesture('scan',.68));
   assert.equal(offer.kind,'tend');assert.equal(offer.peer,c.id);
   assert.ok(offer.pose.head[1]>0);
   assert.ok(offer.pose.right_forearm[0]>sample(a,units,gesture('scan',1.14)).pose.right_forearm[0]);
   assert.equal(sample(b,units,gesture('scan')),undefined);
   assert.equal(sample(c,units,gesture('tilt')),undefined);
 }
 for(const patch of [{curhp:90},{curhp:0},{side:1},{hidden:true},{x:6},{deployedAt:11}])
   assert.equal(sample(a,[a,{...c,...patch}],gesture('tilt')),undefined);
});

test('Monarch locks on the captain’s clock and tests a damaged hinge in separate personal slots',()=>{
 const a=actor('M01'),b=peer('M02',{curhp:40}),units=[a,b];
 const lead=signal(b,.75),reply={...signal(a,.46,'answer'),syncAge:.75};
 const sync=sample(a,units,null,lead);
 assert.equal(sync.kind,'sync');
 assert.deepEqual(sync.pose,sample(b,units,null,reply).pose);
 for(const patch of [{syncAge:.1},{syncAge:1.51},{captain:false},{kind:'realign'}])
   assert.equal(sample(b,units,gesture('check'),{...reply,...patch}),undefined);
 const hinge=t=>sample(b,units,gesture('check',t));
 assert.equal(hinge(.28).kind,'joint-check');
 assert.ok(hinge(.47).pose.left_forearm[0]>hinge(.28).pose.left_forearm[0]);
 assert.ok(hinge(.78).pose.left_forearm[0]<hinge(.28).pose.left_forearm[0]);
 assert.equal(sample(a,units,gesture('adjust')),undefined);
 assert.equal(sample({...b,impact:{at:9.8,result:'predicted'}},units,gesture('check')),undefined);
});

test('all 80 rigs keep the ground, fitted hand and two-handed grips intact without reading orders',()=>{
 const protect=u=>Object.freeze({...u,get commands(){assert.fail('commands')},get route(){assert.fail('route')},
   get order(){assert.fail('order')},get skillTargets(){assert.fail('skillTargets')}});
 for(const id of Object.keys(ROSTER_MOTION)){
   const f=id[0],u=protect(actor(id,{curhp:f==='M'?40:100}));
   const v=protect(peer(f==='B'?'U01':f+(id.endsWith('01')?'02':'01'),{side:+(f==='B'),curhp:40}));
   const at=t=>sample(u,[u,v],gesture(f==='M'?'adjust':'tilt',t),f==='U'?signal(v,t):null);
   const {family,hand}=fitting(id,0),arm=hand>0?'right_':'left_';
   const fixed=joinedArms(id)||['heavy','rifle','bow','twin','dual','pole','hammer'].includes(family);
   const poses=at(.37);
   assert.ok(poses,id);assert.notDeepEqual(at(.82).pose,poses.pose,id);
   assert.deepEqual(at(.37),poses,id);
   for(const [key,angles] of Object.entries(poses.pose)){
     assert.ok(['head','chest'].includes(key)||!fixed&&key.startsWith(arm),id+' '+key);
     assert.ok(angles.every(x=>Number.isFinite(x)&&Math.abs(x)<50),id);
   }
   assert.equal(at(0),undefined);assert.equal(at(1.72),undefined);
 }
});

test('field integration keeps personal and shared cues out of orders, combat and reduced motion',()=>{
 const plan=(u,v,t,options={},p={},state={},name='idle')=>planMotion(u.id,u,{field:true,yaw:0,...p},t,
   {phase:'command',captains:[u,v],...state},{name,time:0},{idle:2.4},motionMemory(),options);
 const u=actor('B04'),v=peer('U01',{side:1,curhp:40,y:4});
 const shown=plan(u,v,5.1);
 assert.equal(shown.culture.kind,'taunt');
 assert.equal(shown.accent,undefined);
 assert.deepEqual(plan(u,{...v,order:{kind:'attack'},route:[{}],commands:['move']},5.1),shown);
 for(const options of [{showcase:true},{reduced:true}])assert.equal(plan(u,v,5.1,options).culture,undefined);
 for(const p of [{field:false},{moving:true},{lookAhead:.7}])assert.equal(plan(u,v,5.1,{},p).culture,undefined);
 for(const state of [{phase:'action'},{phase:'ended'},{ready:[true,false]}])
   assert.equal(plan(u,v,5.1,{},{},state).culture,undefined);
 assert.equal(plan({...u,order:{kind:'attack'}},v,5.1).culture,undefined);
 assert.equal(plan(u,v,5.1,{},{},{},'guard').culture,undefined);
 const a=actor('M01',{isSquadCaptain:true}),b=peer('M02');
 const lead=plan(a,b,4.8),reply=plan(b,a,4.8);
 assert.equal(lead.culture.kind,'sync');assert.equal(reply.culture.kind,'sync');
 assert.notEqual(lead.company.age,reply.company.age);
 assert.equal(lead.company.syncAge,reply.company.syncAge);
 assert.equal(plan(a,{...b,commandComplete:true},4.8).culture,undefined);
});
