import test from 'node:test';
import assert from 'node:assert/strict';
import {planMotion,motionMemory} from '../dist/territos/v17/union-action-polish.js';
import {idleGesture,recordMiss} from '../dist/territos/v17/battle-life.js';

const unit=(id,n,side=0)=>({id,side,x:n+1,y:3,deployment:n,entryAt:0,hp:100,curhp:90,live:true});
const clips={idle:2,hit:.27,heal:.62,walk:.43,deploy:.62,skill:.62,cast:.4,attack:.42};
const pose=(u,b,t,p={},options={},name='idle')=>
 planMotion(u.id,u,{field:true,...p},t,b,{name,time:t%1},clips,motionMemory(),options);
const command=(...captains)=>({phase:'command',captains,commanders:[{id:'U01'}]});
const pair=r=>['signal','answer'].includes(r.company?.kind);

test('a busy, absent or interrupted participant cannot leave an orphaned response',()=>{
 for(const t of [4.6,15.1,25.6,36.1]){
   const a=unit('U01',1),b=unit('U03',2);
   const battle=command(a,b);
   assert.equal(pose(a,battle,t).company?.kind,'signal');
   assert.equal(pose(b,battle,t).company?.kind,'answer');
   for(const patch of [{order:{kind:'attack'}},{route:[{x:3,y:3}]},{commands:['move']},
      {holdOrdered:true},{commandComplete:true},{order:{kind:'guard'}},{stepAt:t-.15,stepDuration:.33},
      {impact:{result:'hit',at:t-.1}},{strike:{at:t-.14}},{windup:{at:t-.03,duration:.23}},
      {healedAt:t-.2},{entryAt:t-.8},{live:false},{hidden:true},{curhp:0}]){
     for(const [first,second] of [[{...a,...patch},b],[a,{...b,...patch}]]){
       const match=command(first,second);
       assert.ok(!pair(pose(first,match,t))&&!pair(pose(second,match,t)),JSON.stringify(patch));
     }
   }
   const rig=v=>v===a?null:clips;
   assert.ok(!pair(pose(b,battle,t,{companyFrame:{rig}})));
   assert.ok(!pair(pose(b,{...battle,ultimateCues:[{at:t-.2,side:0,faction:'union',caster:1}]},t)));
   assert.ok(!pair(pose(b,{...battle,skillCues:[{at:t-.2,id:'C01',phase:'release',side:0,caster:1}]},t)));
   recordMiss(a,'outside',t-.1,{x:2,y:4});
   assert.ok(!pair(pose(b,battle,t)));
 }
});

test('public performance never inspects a remote plan or exposes a concealed skill',()=>{
 const a=unit('U01',1,1),b=unit('U03',2,1),t=7.95;
 const field=command(a,b);
 const before=pose(b,field,t);
 assert.equal(before.company.kind,'answer');
 for(const u of [a,b])for(const key of ['order','route','commands','commandComplete','holdOrdered'])
   Object.defineProperty(u,key,{get(){assert.fail('remote '+key)}});
 field.skillCues=[{id:'SB02',effect:'trap',side:1,caster:1,at:7.8,phase:'release'}];
 field.ready=[false,true];
 assert.deepEqual(pose(b,field,t),before);
});

test('signal, independent answer and idle intervals vary without a frame counter',()=>{
 const a=unit('U01',1),b=unit('U03',2),field=command(a,b);
 const starts=[],answers=[],habits=[],takes=new Set();
 let calling=false,replying=false,active=false;
 for(let i=0;i<90*25;i++){
   const t=i/25,companyFrame={rig:()=>clips};
   const right=pose(b,field,t,{companyFrame}),left=pose(a,field,t,{companyFrame});
   const signal=left.company?.kind==='signal',answer=right.company?.kind==='answer';
   if(signal&&!calling)starts.push(i);
   if(answer&&!replying)answers.push(i);
   if(answer){
     assert.ok(signal);
     assert.equal(left.company.syncAge,right.company.syncAge);
     assert.equal(left.culture.kind,'hand-signal');
     assert.equal(right.culture.kind,'check-flank');
     takes.add(left.company.take);
   }
   const gesture=idleGesture(a,field,t,83);
   if(gesture&&!active)habits.push(i);
   calling=signal;replying=answer;active=!!gesture;
 }
 const spans=times=>new Set(times.slice(1).map((t,i)=>t-times[i]));
 assert.equal(starts.length,answers.length);
 assert.ok(starts.length>=8&&spans(starts).size>=4&&spans(habits).size>8);
 assert.equal(takes.size,4);
 const delays=answers.map((n,i)=>n-starts[i]);
 assert.ok(Math.min(...delays)>3&&new Set(delays).size>=3);
});

test('the field keeps a single idle action, prioritizes danger and preserves tracked targets',()=>{
 const a=unit('U01',1),b=unit('B01',2,1),v=unit('B02',3,1);
 const battle={phase:'action',captains:[a],round:15};
 const late=pose(a,battle,120);
 assert.equal(late.fieldStrain?.kind,'weathered');
 for(const opts of [{showcase:true},{reduced:true}])assert.equal(pose(a,battle,120,{},opts).fieldStrain,undefined);
 for(const name of ['attack','guard','walk','hit','cast','heal','dodge'])
   assert.equal(pose(a,battle,120,{}, {},name).fieldStrain,undefined);
 const encircled={...battle,captains:[a,b,{...v,x:a.x-1}]};
 const caught=pose(a,encircled,120);
 assert.equal(caught.fieldStrain.kind,'surrounded');
 assert.equal(caught.focus,undefined);
 const fall=pose(a,{...encircled,environment:{kind:'rockfall',cues:[{at:119.57,type:'fall',x:2,y:3}]}},120);
 assert.equal(fall.alert.kind,'fall');
 assert.equal(fall.fieldStrain,undefined);
 const ahead={...b,x:a.x,y:4},duel={...battle,captains:[a,ahead]};
 let count=0;
 for(let i=0;i<90;i++){
   const t=120+i/30;
   const p=pose(a,{...duel,elapsed:t,time:t-120},t);
   assert.ok(p.focus);
   assert.equal(p.fieldStrain,undefined);
   if(p.duel)count++;
 }
 assert.ok(count>0);
 const turn=pose(a,battle,120,{moving:true,turn:1.2,progress:.25},{},'walk');
 assert.ok(turn.turnWeight);
 assert.equal(turn.fieldStrain,undefined);
});
