import test from 'node:test';
import assert from 'node:assert/strict';
import {bodyStyle,releaseTime} from '../dist/territos/v17/combat-footwork.js';
import {selectEliteMotion} from '../dist/territos/v17/elite-motion-events.js';
import {motionMemory,planMotion,ROSTER_MOTION} from '../dist/territos/v17/union-action-polish.js';

const d={attack:.52,critical:.68,idle:2.4,hit:.28,guard:.36,skill:.62,dodge:.36,walk:.6};
const field={phase:'action'};
const actor={id:'B08',role:'돌격',x:2,y:2,live:true,side:0,deployment:5};
function pose(u,now,battle=field,opts={},p={yaw:0}){
 const motion=selectEliteMotion(u,p,now,battle,d,opts);
 return planMotion(u.id,u,p,now,battle,motion,d,motionMemory(),opts);
}
const roles=['수호','돌격','화력','제어','지원'];

test('80 rigs step before pushing, recover to neutral and stay inside their own tile',()=>{
 for(const [index,id] of Object.keys(ROSTER_MOTION).entries()){
   const role=roles[index%5];
   const before=pose({...actor,id,role,windup:{at:1,duration:.2}},1.05);
   assert.ok(before.balance.support>0&&before.balance.support>before.balance.travel,id);
   const depths=[];
   for(let beat=0;beat<12;beat++){
     const u=Object.freeze({...actor,id,role,strike:Object.freeze({at:2,beat,result:'hit',duration:.31})});
     const a=pose(u,2),b=pose(u,2.09),c=pose(u,2.42);
     assert.equal(a.phase,'impact');assert.equal(c.phase,'recover');
     assert.equal(a.balance.support,1);
     assert.equal(c.balance.depth,0);assert.equal(c.balance.travel,0);
     assert.ok(b.balance.depth>=0&&b.balance.depth<=.164);
     assert.ok(b.shift[1]+b.balance.travel<=.446001,id);
     assert.deepEqual(b.balance,pose(u,2.09).balance);
     depths.push(a.balance.depth);
   }
   assert.ok(depths[4]<depths[0]&&depths[0]<depths[8],id);
 }
});

test('replant from the previous beat and hold fractional preparations only until the next tick',()=>{
 const u={...actor,strike:{at:1,duration:.31,beat:1},windup:{at:1.15,duration:.16}};
 const catchPose=pose(u,1.16);
 assert.ok(catchPose.balance.catchUp>.75);assert.ok(catchPose.balance.depth>.01);
 assert.equal(pose(u,1.34).phase,'windup');
 assert.equal(pose(u,1.34).rhythm,'drive');
 assert.notEqual(pose(u,1.37).phase,'windup');
 assert.equal(pose({...u,strike:{...u.strike,at:1.33,beat:2}},1.34).phase,'impact');
 assert.equal(pose({...u,strike:{...u.strike,at:.2}},1.16).balance.catchUp,0);
 assert.equal(pose({...actor,windup:u.windup},1.14).phase,'idle');
});

test('a later flank hit changes the shoulder and head but preserves the outgoing step',()=>{
 const u={...actor,strike:{at:1,beat:2,duration:.31,result:'hit'}};
 const a=pose(u,1.23);
 const hit=sx=>pose({...u,impact:{at:1.18,result:'hit',sx,sy:2}},1.23);
 const left=hit(1),right=hit(3);
 for(const b of [left,right]){
   assert.equal(b.reaction,'hit');assert.equal(b.name,'attack');
   assert.deepEqual(a.balance,b.balance);assert.deepEqual(a.shift,b.shift);
   assert.deepEqual(a.offsets.pelvis,b.offsets.pelvis);
   assert.notDeepEqual(a.offsets.head,b.offsets.head);
 }
 assert.notDeepEqual(left.offsets.chest,right.offsets.chest);
 const late={...u,impact:{at:1.42,sx:1,sy:2,result:'hit'}};
 assert.equal(pose(late,1.47).name,'hit');
 assert.equal(pose(late,1.47,field,{}, {moving:true}).name,'walk');
 assert.equal(pose(u,1.13,field,{reduced:true}).balance,undefined);
 assert.ok(!pose({...u,commands:['guard'],actionIndex:0},1.1).balance);
});

test('five class timings stay monotonic and share the same real contact and end frame',()=>{
 const mid=new Set();
 for(const role of roles){
   const style=bodyStyle(role);
   let prior=-1;
   for(let i=0;i<=100;i++){
     const q=releaseTime(i/100,style);
     assert.ok(q>prior&&q>=0&&q<=1);prior=q;
   }
   assert.equal(releaseTime(0,style),0);assert.equal(prior,1);
   const u={...actor,role,strike:{at:2,beat:1,duration:.26}};
   assert.equal(pose(u,2).phase,'impact');
   mid.add(pose(u,2.1).t);
 }
 assert.equal(mid.size,5);
});

test('attention leads the shoulders only for a visible nearby opponent during action',()=>{
 const enemy={side:1,live:true,x:3,y:3};
 const look=(other,phase='action')=>pose(actor,.11,{phase,captains:[other]});
 const a=look(enemy);
 assert.ok(a.focus.lock>a.focus.follow);assert.ok(a.focus.yaw>0);
 assert.deepEqual(a,look({...enemy,order:{kind:'attack',to:{x:1,y:1}}}));
 for(const other of [{hidden:true},{live:false},{curhp:0},{side:0},{x:2,y:1},{x:7}])
   assert.ok(!look({...enemy,...other}).focus);
 assert.ok(!look(enemy,'command').focus);
 assert.ok(!pose(actor,2,{...field,captains:[enemy]},{reduced:true}).focus);
});

test('new public attacks supersede an old skill tail, simultaneous releases and evasion retain priority',()=>{
 const u={...actor,strike:{at:1,beat:0,duration:.31,result:'hit'}};
 const sample=(at,effect='shield',now=1.03)=>pose(u,now,{...field,skillCues:[
   {phase:'release',at,side:0,caster:5,id:'C07',effect}
 ]});
 assert.equal(sample(.94).phase,'impact');
 assert.equal(sample(1).name,'skill');
 assert.equal(sample(.94,'evade').name,'dodge');
 assert.equal(sample(.94,'shield',1.54).name,'idle');
});
