import test from 'node:test';
import assert from 'node:assert/strict';
import {relockFrame} from '../dist/territos/v17/battle-life.js';
import {basicRange} from '../dist/territos/v17/basic-attacks.js';
import {selectEliteMotion} from '../dist/territos/v17/elite-motion-events.js';
import {motionMemory,planMotion,ROSTER_MOTION} from '../dist/territos/v17/union-action-polish.js';
import {joinedArms} from '../dist/territos/v17/armament.js';

const durations={idle:2.4,walk:.6,attack:.52,critical:.68,hit:.24,dodge:.38,cast:.42,skill:.62,death:.98};
const target=Object.freeze({id:'B01',side:1,deployment:2,live:true,x:3,y:4});
const order=Object.freeze({kind:'attack',remaining:2,budget:5,originalDeployment:2,to:{x:3,y:4}});
const unit=Object.freeze({id:'U10',side:0,deployment:1,x:3,y:3,sx:2,sy:3,live:true,stepAt:7,
 stepDuration:.19,order,locomotion:null,rng:2,curhp:100,hp:100});
const cue=Object.freeze({kind:'relock',target,order,at:7,x:3,y:4,sx:3,sy:3});
const release={id:'C09',effect:'evade',at:7,phase:'release',side:0,caster:1};
const battle={phase:'action',winner:null,skillCues:[release]};
const lock=(u=unit,c=cue,t=7.08,b=battle)=>relockFrame(u,c,t,b);
function pose(u,t,b,opt={},on=true){
 const relock=on?lock(u,cue,t,b):undefined;
 const travel=Math.min(1,(t-u.stepAt)/u.stepDuration);
 const p={field:true,relock,yaw:relock?.yaw??Math.PI/2,progress:travel,travel,moving:travel<1};
 const m=selectEliteMotion(u,p,t,b,durations,opt);
 return planMotion(u.id,u,p,t,b,m,durations,motionMemory(),opt);
}

test('eyes lead shoulders then feet, both sides land on the receipt cell without tracking',()=>{
 for(const stepDuration of [.19,.28]){
   const u={...unit,stepDuration};
   for(const sign of [1,-1]){
     const c={...cue,y:3+sign};
     const sample=t=>lock(u,c,7+stepDuration*t);
     assert.equal(sample(0).yaw,Math.PI/2);
     assert.ok(sample(.05).gaze*sign<0);
     assert.equal(Math.abs(sample(.05).shoulder),0);
     assert.ok(sample(.15).shoulder*sign<0);
     assert.equal(sample(.15).yaw,Math.PI/2);
     const mid=sample(.5);
     assert.ok((Math.PI/2-mid.yaw)*sign>0&&Math.abs(mid.gaze)<=50&&Math.abs(mid.shoulder)<=38);
     assert.ok(Math.abs(sample(1).yaw-(sign>0?0:Math.PI))<1e-7);
     assert.ok(sample(1).land>.9);
     assert.ok(lock(u,c,7+stepDuration+.017).land>.999);
     assert.deepEqual(sample(.5),mid);
     assert.deepEqual(lock(u,{...c,target:{...target,x:7,y:7}},7+stepDuration*.5),mid);
     assert.equal(lock(u,c,7+stepDuration+.221),undefined);
   }
 }
});

test('no receipt, replacement, command, terminal, interruption or later skill can borrow the lock',()=>{
 for(const c of [null,{...cue,kind:'predicted'},{...cue,order:{...order}},{...cue,target:{...target,live:false}},
  {...cue,target:{...target,hidden:true}},{...cue,target:{...target,deployment:3}},{...cue,at:6.99}])
   assert.equal(lock(unit,c),undefined);
 for(const change of [{live:false},{hidden:true},{attackClosed:true},{stepAt:7.06},{order:null},
  {windup:{at:7.07}},{impact:{at:7.04}},{strike:{at:7.08}}])assert.equal(lock({...unit,...change}),undefined);
 for(const b of [{winner:0},{phase:'command'},{castQueue:[{unit,at:7.18}]},
  {skillCues:[release,{...release,at:7.06}]}])assert.equal(lock(unit,cue,7.08,{...battle,...b}),undefined);
 const empty={...order,remaining:0};
 assert.equal(lock({...unit,order:empty},{...cue,order:empty}),undefined);
 assert.equal(lock(unit,cue,6.98),undefined);
 assert.deepEqual(lock({...unit,strike:{at:6.98}}),lock());
 assert.equal(pose(unit,7.08,battle,{reduced:true}).relock,undefined);
 assert.equal(pose(unit,7.08,battle,{showcase:true}).relock,undefined);
});

test('80 fittings keep clip time, footwork, bonded arms, attack budget and the next contact',()=>{
 const kinds=new Set();
 for(const id of Object.keys(ROSTER_MOTION)){
   const u=Object.freeze({...unit,id,rng:basicRange(id)});
   const base=pose(u,7.08,battle,{},false),p=pose(u,7.08,battle);
   kinds.add(p.relock.kind);
   assert.equal(p.name,'dodge');
   for(const k of ['t','clip','shift','effect','phase'])assert.deepEqual(p[k],base[k],id+' '+k);
   assert.notDeepEqual(p.offsets.head,base.offsets.head,id);
   for(const joint of Object.keys({...p.offsets,...base.offsets}))
     if(/shin|foot|pelvis|thigh/.test(joint)||joinedArms(id)&&/arm|hand/.test(joint))
       assert.deepEqual(p.offsets[joint],base.offsets[joint],id+' '+joint);
   for(const angles of Object.values(p.offsets))assert.ok(angles.every(Number.isFinite),id);
   const contact={...u,strike:{at:7.23,result:'hit',beat:3,duration:.26}};
   const shot=pose(contact,7.23,battle);
   assert.equal(shot.relock,undefined);
   assert.equal(shot.name,'attack');
   assert.deepEqual(shot,pose(contact,7.23,battle,{},false));
 }
 assert.ok(['bow','spell','shot','aim','close'].every(kind=>kinds.has(kind)));
 assert.equal(order.remaining,2);
});

test('the same receipt overlays only the caster for dash, swap and breakthrough',()=>{
 const u={...unit,stepDuration:.28};
 for(const [id,effect] of [['C03','dash'],['SA02','swap'],['FM02','breakthrough']]){
   const b={...battle,skillCues:[{...release,id,effect}]};
   const p=pose(u,7.17,b);
   assert.equal(p.name,'skill');
   assert.ok(p.relock.weight>0);
   assert.equal(lock(target,null,7.17,b),undefined);
 }
});
