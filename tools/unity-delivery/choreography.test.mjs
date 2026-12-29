import assert from 'node:assert/strict';
import test from 'node:test';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import './choreography.js';
import './combat-motion.js';

const base=process.env.CORIUM_PLAYER||'.';
const {planMotion,motionMemory}=await import(pathToFileURL(join(base,'assets/three/stage-action.js')));
const roster=Object.values(globalThis.CoriumChoreography);
const {pose}=globalThis.CoriumCombatMotion;
function sample(key,cast,t){
  const joints={},root=[];
  const variant=pose(key,cast,t,{arms:[1,1]},(k,x,y=0,z=0)=>joints[k]=[x,y,z],v=>root.push(...v));
  assert.equal(Object.keys(joints).length,15,key);
  const data=[...root,...Object.values(joints).flat()];
  assert.ok(data.every(Number.isFinite),key);
  return {variant,data};
}
test('all 80 elite skills use distinct complete gestures with continuous release',()=>{
  assert.equal(roster.length,80);
  const gestures=new Set();
  for(const {id,skill:key} of roster){
    const load=sample(key,true,1),start=sample(key,false,0);
    assert.ok(load.data.every((v,i)=>Math.abs(v-start.data[i])<1e-6),id);
    assert.ok(sample(key,false,1).data.every(v=>Math.abs(v)<1e-6),id);
    gestures.add(JSON.stringify([.13,.31,.55].map(t=>sample(key,false,t).data)));
  }
  assert.equal(gestures.size,80);
});
test('packaged battle planner uses the matching pose for cast and skill clips',()=>{
  for(const {id,skill:skillId,range:rng,effect} of roster){
    const u={id,live:true,x:3,y:3,hp:100,curhp:100,entryAt:0,side:0,rng};
    const p={x:3,y:3,moving:false,field:true};
    const battle={phase:'action',captains:[u],troops:[],elapsed:1.25};
    for(const name of ['cast','skill']){
      const motion={name,skillId,time:.25,startedAt:1,effect};
      const plan=planMotion(id,u,p,1.25,battle,motion,{skill:.5,cast:.5},motionMemory(),{showcase:true});
      assert.equal(plan.variant,sample(skillId,name==='cast',.5).variant,id+' '+name);
      assert.equal(Object.keys(plan.offsets).length,15);
    }
  }
});
