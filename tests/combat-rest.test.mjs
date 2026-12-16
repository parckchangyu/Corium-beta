import test from 'node:test';
import assert from 'node:assert/strict';
import {recordCombatBeat,layerCombatRest} from '../dist/territos/v17/combat-rest.js';
import {basicRange} from '../dist/territos/v17/basic-attacks.js';
import {joinedArms} from '../dist/territos/v17/armament.js';
import {motionMemory,planMotion,ROSTER_MOTION} from '../dist/territos/v17/union-action-polish.js';

const actor=(id='U01')=>({id,hp:100,curhp:100,x:3,y:4,side:0,deployment:1,entryAt:0,
  rng:basicRange(id),live:true,order:{kind:'attack',remaining:0},commands:['attack'],actionIndex:1});
const board={phase:'action',round:1,winner:null,skillCues:[],captains:[]};
const field={field:true,x:3,y:4,yaw:0};
function shoot(u,at,take=0,result='hit'){
  u.strike={at,take,result,sx:3,sy:4,tx:3,ty:5,duration:.31,beat:take%12};
  recordCombatBeat(u,at,'strike');
}
function hit(u,at,loss=4){
  u.impact={at,result:'hit',loss,take:0,sx:3,sy:5,x:3,y:4};
  recordCombatBeat(u,at,'impact');
}
function paint(u,now,opts={}){
  const plan={name:'idle',phase:'idle',offsets:{},rest:{air:.32,late:.28},...opts.plan};
  layerCombatRest(u.id,plan,u,{...field,...opts.p},now,opts.battle??board,opts.memory);
  return plan;
}

test('all 80 rigs stow a finished volley without a new strike, altered grip, step or root correction',()=>{
 const kinds=new Set();
 for(const id of Object.keys(ROSTER_MOTION)){
   const u=actor(id);
   shoot(u,4);
   const before=structuredClone(u);
   assert.equal(paint(u,4.4).combatRest,undefined);
   const plan=paint(u,4.96);
   assert.ok(plan.combatRest.gear,id);
   kinds.add(plan.combatRest.gear);
   assert.equal(plan.combatRest.effort,0);
   assert.deepEqual(paint(u,4.96),plan);
   assert.ok(Object.values(plan.offsets).flat().every(v=>Number.isFinite(v)&&Math.abs(v)<32));
   if(joinedArms(id))assert.deepEqual(Object.keys(plan.offsets),['chest','head']);
   const motion={name:'idle',time:.1},d={idle:2.4};
   const render=opts=>planMotion(id,u,field,4.96,board,motion,d,motionMemory(),opts);
   const full=render({});
   assert.equal(full.combatRest?.gear,plan.combatRest.gear,id);
   assert.equal(full.clip,'idle');assert.equal(full.t,0);
   assert.equal(render({reduced:true}).combatRest,undefined);
   assert.equal(render({showcase:true}).combatRest,undefined);
   assert.deepEqual(u,before);
   assert.equal(paint(u,8).combatRest,undefined);
 }
 for(const name of ['shield','spell','bow','shot','aim','slam'])assert.ok(kinds.has(name),name);
});

test('only the actual last shot can stow, including a round transition where a new enemy order is secret',()=>{
 const u=actor();
 u.order.remaining=1;shoot(u,2);
 assert.equal(paint(u,2.95).combatRest,undefined);
 u.order.remaining=0;shoot(u,2.8,1);
 u.side=1;
 for(const k of ['order','commands'])Object.defineProperty(u,k,{get(){throw Error(k)}});
 const command={...board,phase:'command'};
 assert.equal(paint(u,3.72,{battle:command}).combatRest.gear,'shield');
 const guard=actor();shoot(guard,4,0,'intercept');
 assert.equal(paint(guard,4.96).combatRest,undefined);
});

test('same-tick spread, real crossfire, skipped frames and long breaks give repeatable exertion',()=>{
 const make=(n,id)=>{
   const u=actor(id);
   for(let j=0;j<n;j++){
     const at=10-(n-j-1)*.6;
     shoot(u,at,j);shoot(u,at,j);
   }
   return u;
 };
 const brief=make(2),long=make(11);
 const short=paint(brief,11.39),tired=paint(long,11.39);
 assert.equal(short.combatRest.attacks,2);
 assert.equal(tired.combatRest.attacks,11);
 assert.ok(tired.combatRest.effort>short.combatRest.effort);
 assert.ok(tired.rest.air>short.rest.air);
 const machine=paint(make(11,'M04'),11.39);
 assert.ok(machine.combatRest.effort>0);
 assert.deepEqual(machine.rest,{air:.32,late:.28});
 hit(long,10);hit(long,10);
 const both=paint(long,11.65).combatRest;
 assert.equal(both.hits,1);assert.equal(both.attacks,11);assert.equal(both.gear,undefined);
 assert.equal(paint(long,9.9).combatRest,undefined);
 assert.deepEqual(paint(long,11.65).combatRest,both);
 hit(long,12);assert.equal(paint(long,13.65).combatRest,undefined);
 hit(long,12.4);assert.equal(paint(long,14.05).combatRest.hits,2);
 long.deployment++;assert.equal(paint(long,14.05).combatRest,undefined);
 hit(long,12.7);hit(long,13,0);
 assert.equal(paint(long,14.65).combatRest,undefined);
});

test('slow, medium and fast complete volleys retain distinct recovery loads for both participants',()=>{
 const loads=[12,16,27].map(n=>{
   const a=actor(),b=actor('B04');
   // Match the ten-second volley and erase the previous order, as
   // commandStart can run before there is even one more painted frame.
   for(let j=0;j<n;j++){
     const at=10-(n-1-j)*10/n;
     a.order.remaining=n-1-j;shoot(a,at,j);hit(b,at);
   }
   a.order=null;b.order=null;
   const effort=u=>{
     let total=0;
     for(let i=0;i<70;i++){
       const stamp=paint(u,10+i*.05,{battle:{...board,phase:'command'}}).combatRest;
       if(!stamp)continue;
       assert.equal(stamp.attacks+stamp.hits,n);
       total+=stamp.effort;
     }
     return total;
   };
   return [effort(a),effort(b)];
 });
 for(const side of [0,1])assert.ok(loads[0][side]>0&&loads[0][side]<loads[1][side]&&loads[1][side]<loads[2][side]);
});

test('busy poses retain priority and the next real beat supersedes an interrupted rest',()=>{
 const u=actor(),memory=motionMemory();shoot(u,6);
 for(const key of ['company','fieldStrain','status','personal','culture','habit','duel','pivot','turnStep','alert'])
   assert.equal(paint(u,6.9,{plan:{[key]:true}}).combatRest,undefined,key);
 for(const key of ['moving','miss','relock','forced','lookAhead','pivot'])
   assert.equal(paint(u,6.9,{p:{[key]:true}}).combatRest,undefined,key);
 assert.equal(paint(u,6.9,{p:{watch:{turning:true}}}).combatRest,undefined);
 assert.equal(paint(u,6.9,{battle:{...board,winner:0}}).combatRest,undefined);
 assert.equal(paint(u,6.9,{plan:{accent:'order-attack'}}).combatRest,undefined);
 assert.equal(paint(u,6.7,{memory,plan:{name:'skill'}}).combatRest,undefined);
 assert.equal(paint(u,6.9,{memory}).combatRest,undefined);
 shoot(u,7,1);
 assert.equal(paint(u,7.9,{memory}).combatRest.attacks,2);
 u.stepAt=7.6;assert.equal(paint(u,7.9,{memory}).combatRest,undefined);
});
