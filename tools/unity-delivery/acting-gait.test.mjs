import test from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {runInNewContext} from 'node:vm';
import './choreography.js';
import './combat-motion.js';
import './elite-action.js';
import './bearing.js';
import './return-pose.js';

const root=process.env.CORIUM_PLAYER||'.';
const load=name=>import(pathToFileURL(join(root,'assets/three',name)));
const {planMotion,motionMemory}=await load('stage-action.js');
const {footArc}=await load('stage-walk.js');
function walker(spec){
  const u={id:spec.id,role:spec.role,rng:spec.range,live:true,side:0,x:3,y:3,sx:3,sy:2,
    hp:100,curhp:100,entryAt:0,deployment:3,stepAt:2,stepDuration:1,
    locomotion:{at:2,entry:true,exit:true,index:1}};
  const memory=motionMemory();
  const battle={phase:'action',winner:null,round:1,captains:[u],troops:[],skillCues:[]};
  function at(t){
    const p={field:true,x:3,y:u.sy+t,yaw:0,moving:true,progress:t,travel:t};
    battle.elapsed=u.stepAt+u.stepDuration*t;
    return planMotion(u.id,u,p,battle.elapsed,battle,{name:'walk',time:t,stride:1},{walk:1},memory);
  }
  return {u,battle,at};
}

test('80 healthy elites hold the horizon on a straight crossing without an alternating hip lurch',()=>{
  const roster=Object.values(CoriumChoreography);
  assert.equal(roster.length,80);
  for(const spec of roster)for(const duration of [1,2/3]){
    const {at,u}=walker(spec);
    u.stepDuration=duration;
    for(let j=0;j<=48;j++){
      const {gait,shift,offsets:{pelvis:h,chest:c,head:n}}=at(j/48);
      assert.equal(gait.run,duration===1?0:.25,spec.id);
      assert.ok(Math.abs(shift[0])<.005,spec.id);
      assert.ok(Math.abs(h[2]+c[2])<2.6,spec.id);
      assert.ok(Math.abs(h[2]+c[2]+n[2])<1,spec.id);
      assert.ok(Math.abs(h[0]+c[0]+n[0])<2.5,spec.id);
    }
  }
});

test('pursuit carries both support and stride through an intermediate tile and brakes within diagonal range',()=>{
  const {u,battle,at}=walker(Object.values(CoriumChoreography)[0]);
  Object.assign(u,{autoMoveLeft:3,rng:1,chase786:{round:1,serial:5},motion:{autoMove:true}});
  Object.assign(u.locomotion,{entry:false,exit:false});
  battle.troops=[{hp:24,side:0,serial:5,x:2,y:3},{hp:24,side:1,serial:5,x:4,y:5}];
  assert.equal(at(.01).gait.first,true);
  const next=at(.999).gait;
  assert.equal(next.last,false);
  assert.equal(next.load,1);
  Object.assign(u,{sy:3,y:4,stepAt:3,locomotion:{at:3,entry:false,exit:false,index:2}});
  const entry=at(.001).gait;
  assert.equal(entry.first,false);
  assert.equal(entry.load,1);
  assert.equal(entry.last,true);
  assert.ok(at(.99).gait.load<.01);
  assert.equal(u.locomotion.entry,false);
});

test('support travel cancels root translation on either foot including a running diagonal',()=>{
  for(const sign of [-1,1])for(const heavy of [true,false])
    for(const run of [0,1])for(const distance of [1,Math.SQRT2]){
      const start=sign<0?.25:.75;
      const heel=footArc(start,sign,distance,run,heavy);
      for(let frame=1;frame<=12;frame++){
        const t=frame/60,pose=footArc(start+t,sign,distance,run,heavy);
        assert.ok(Math.abs(pose.z+distance*t-heel.z)<1e-6);
        assert.ok(pose.y<1e-6);
      }
    }
});

test('a single stationary frame on a tile seam preserves Unity trooper support, then blends to rest',()=>{
  const text=readFileSync(join(root,'territos/v17/stage-renderer.js'),'utf8');
  const a=text.indexOf('function stageWalk('),b=text.indexOf('function footfall(',a);
  assert.ok(a>0&&b>a);
  const stageWalk=runInNewContext(text.slice(a,b)+'\nstageWalk',{clamp:t=>Math.max(0,Math.min(1,t))});
  for(const fps of [30,60,120]){
    const row={},u={};
    const at=(t,y,moving)=>stageWalk(row,u,{x:1,y,moving},t);
    at(0,1,true);at(1-1/fps,2-1/fps,true);at(1,2,false);
    assert.equal(row.stepClock.mix,1);
    at(1+1/fps,2+1/fps,true);at(2,3,false);
    assert.ok(Math.abs(row.stepClock.metres-2)<1e-7);
    at(2.2,3,false);
    assert.equal(row.stepClock.mix,0);
  }
});
