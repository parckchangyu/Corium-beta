import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';
import './choreography.js';
import './combat-motion.js';
import './elite-action.js';
import './bearing.js';

const base=join(process.env.CORIUM_PLAYER||'.','assets/three');
const {planMotion,motionMemory}=await import(pathToFileURL(join(base,'stage-action.js')));
const specs=Object.values(CoriumChoreography);
const idle={name:'idle',time:.2};
const b={phase:'command',winner:null,round:3,skillCues:[],troops:[]};
const p={field:true,x:4,y:4,yaw:0};
const actor=spec=>({id:spec.id,side:0,live:true,curhp:100,hp:100,rng:spec.range,x:4,y:4,entryAt:0,deployment:2});
function offsets(spec,u,t,pose,exclude={}){
  const plan={phase:'idle',name:'idle',offsets:{},...exclude};
  CoriumBearing.apply(spec.id,plan,u,pose,t,b,idle);
  return plan.offsets;
}
test('idle gestures change within a deployment and repeat only when replaying the same clock',()=>{
  const fingerprints=new Set();
  for(const spec of specs){
    const u=actor(spec),before=structuredClone(u);
    const runs=[];
    for(let k=0;k<5;k++){
      const samples=[];
      for(let f=0;f<16;f++){
        const time=3+spec.period*(k+f/16);
        const pose=offsets(spec,u,time,p);
        assert.deepEqual(pose,offsets(spec,u,time,p));
        assert.ok(Object.values(pose).flat().every(Number.isFinite));
        samples.push(pose);
      }
      runs.push(JSON.stringify(samples));
    }
    assert.equal(new Set(runs).size,5,spec.id);
    fingerprints.add(runs[0]);
    assert.deepEqual(u,before);
    for(const name of ['reaction','delivery','collapse','status']){
      const flag=name==='delivery'?{attack:true}:true;
      assert.deepEqual(offsets(spec,u,4,p,{[name]:flag}),{});
    }
  }
  assert.equal(fingerprints.size,80);
});
test('eyes lead, shoulders absorb the turn, both directions brake and yield to grip IK',()=>{
  for(const spec of specs){
    const u=actor(spec);
    for(const sign of [-1,1]){
      const turn=sign*1.93;
      const sample=t=>offsets(spec,u,2.1,{...p,turnStep:{turn,progress:t}});
      assert.deepEqual(sample(0),{});assert.deepEqual(sample(1),{});
      assert.ok(sign*sample(.179).head[1]>sign*sample(.179).chest[1]);
      assert.ok(sign*sample(.43).chest[1]>0);
      assert.ok(sign*sample(.85).chest[1]<0);
      const aim=offsets(spec,u,2.1,{...p,sightTurn:{arc:turn,t:.24}});
      assert.deepEqual(Object.keys(aim).sort(),['chest','head']);
      const walking=offsets(spec,u,2.1,{...p,turn,moving:true,progress:.085});
      assert.ok(walking.head.every(Number.isFinite));
      const s={...p,turn,turnStep:{turn,progress:.41},turnProgress:.41,lookAhead:.6*sign};
      const field={...b,captains:[u],elapsed:2.1};
      const plan=planMotion(u.id,u,s,2.1,field,idle,{idle:2.4},motionMemory());
      assert.ok(Object.values(plan.offsets).flat().every(Number.isFinite));
      assert.deepEqual(plan.turnStep,s.turnStep);
    }
  }
});
