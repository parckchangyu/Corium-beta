import {test} from 'node:test';
import assert from 'node:assert/strict';
import {crossBeat,recordMiss,missedBeat,habit,secondary,breeze} from '../dist/territos/v17/battle-life.js';
import {motionMemory,planMotion,ROSTER_MOTION} from '../dist/territos/v17/union-action-polish.js';

test('matched melee breaks the silhouette only on simultaneous visible exchanges',()=>{
  const pair=[0,1].map(side=>({side,live:true,strike:{melee:true,at:4+side*.04,sx:3+side,sy:4,tx:4-side,ty:4}}));
  const battle={phase:'action',captains:pair},before=structuredClone(battle);
  for(const view of [{x:1,z:1},{x:-1,z:1},{x:0,z:-1}]){
    const at=(u,t,p={})=>crossBeat(u,battle,p,t,view);
    assert.ok(Math.abs(at(pair[0],4.12))>.7);
    assert.equal(at(pair[0],4.12),-at(pair[1],4.12));
    assert.equal(at(pair[0],4.12,{moving:true}),0);
    for(const t of [4.02,4.35])assert.equal(at(pair[0],t),0);
  }
  assert.deepEqual(battle,before);
  pair[1].hidden=true;assert.equal(crossBeat(pair[0],battle,{},4.1,{x:1,z:1}),0);
});
test('non-contact receipts expire, cannot replace a new move and never manufacture a strike',()=>{
  for(const id of Object.keys(ROSTER_MOTION)){
    const u=Object.freeze({id,side:0,x:3,y:4,attack_type:'근접'}),states=new Set();
    for(const result of ['blocked','evade','miss']){
      recordMiss(u,result,1,{x:3,y:5});
      const p={field:true,miss:missedBeat(u,1.11)};
      const f=reduced=>planMotion(id,u,p,1.11,{phase:'action'},{name:'idle',time:.11},{idle:1},motionMemory(),{reduced});
      assert.equal(f(false).recovery,result);assert.equal(f(true).recovery,undefined);
      states.add(JSON.stringify(f(false).offsets));assert.equal(missedBeat(u,1.34),undefined);
      assert.equal(missedBeat({id},1.1),undefined);assert.equal(u.strike,undefined);
    }
    assert.equal(states.size,3);
  }
  const u={};recordMiss(u,'outside',1,{});u.stepAt=1.05;assert.equal(missedBeat(u,1.08),undefined);
});
test('house habits have a quiet interval and breeze remains in the same world direction after turning',()=>{
  const act=(f,t)=>habit(f,t,1,-1,()=>{});
  assert.equal(new Set([...'UBAM'].map(f=>act(f,4.41))).size,4);
  assert.equal(act('U',2.4),undefined);assert.equal(act('A',5.4),undefined);
  const p={x:2,y:3},a=secondary('A02',p,3,0),b=secondary('A02',p,3,Math.PI);
  assert.ok(Math.hypot(a[0]+b[0],a[1]+b[1])<1e-6);
  assert.deepEqual(a,secondary('A02',p,3,0));
  assert.notEqual(breeze(2,0,0).power,breeze(2,3,2).power);
});

import {groundHistory,LIMITS} from '../dist/territos/v17/field-weather.js';
import {resetBeat} from '../dist/territos/v17/crew-motion.js';
test('no preview marks, duplicate marks, invisible trap data, or residue in the next match',()=>{
 const record=groundHistory(),state={round:5,elapsed:11,ultimateCues:[{at:10,faction:'union',tiles:[{x:2,y:1},{x:1,y:2},{x:3,y:2}]}],
   skillCues:[{phase:'release',effect:'trap',at:9,x:3,y:3,side:1}],fallen:[]};
 const paint=()=>record.sample(state,state.elapsed).traces;
 assert.equal(paint().length,0);state.elapsed=12;
 const before=structuredClone(state);
 for(let j=0;j<10;j++)assert.equal(paint().length,3);
 assert.deepEqual(state,before);
 state.round+=2;state.ultimateCues=[];assert.equal(paint().length,3);
 state.round++;assert.equal(paint().length,0);
 state.skillCues.push({phase:'release',effect:'dash',at:12,src:{x:1,y:2},x:3,y:2});
 assert.equal(paint().length,1);state.elapsed=9;assert.equal(paint().length,0);
 const s={...state,elapsed:14,fallen:Array.from({length:80},(_,j)=>({x:3,y:3,id:'U01',at:j/10}))};
 assert.equal(record.sample(s,14).traces.length,LIMITS.traces);
 assert.equal(record.sample({elapsed:14,round:1},14).traces.length,0);
});
test('foot strikes and damage contacts use recorded coordinates and throttled deposition',()=>{
 const sample=groundHistory().sample;
 const u={id:'B02',live:true,x:3,y:4,sx:2,sy:4,stepAt:12,stepDuration:.4,impact:{x:2.4,y:4,at:12.1,result:'hit'}};
 const s={round:2,elapsed:12.4,captains:[u]};
 for(let j=0;j<5;j++){
   const {steps,traces}=sample(s,s.elapsed);
   assert.equal(steps.length,2);assert.equal(steps[1].brake,true);
   assert.equal(traces[0].x,2.4);assert.equal(traces[0].count,1);
 }
 s.elapsed=16;assert.equal(sample(s,16).steps.length,0);
});
test('haul release ends cleanly on another pickup, pause, defeat and reduced motion',()=>{
 const u={serial:1,unloadedAt:3};
 assert.ok(resetBeat(u,3.66)>.98);
 for(const t of [3,3.38,3.93,5])assert.equal(resetBeat(u,t),0);
 assert.equal(resetBeat(u,3.66,true),0);assert.equal(resetBeat(u,3.66,false,{}),0);
 assert.equal(resetBeat({...u,carry:10},3.66),0);
});
