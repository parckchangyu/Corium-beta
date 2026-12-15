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
