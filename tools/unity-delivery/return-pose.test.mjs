import test from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {readFileSync} from 'node:fs';
import './return-pose.js';
const base=process.env.CORIUM_PLAYER||'.';
const moduleAt=name=>import(pathToFileURL(join(base,'assets/three/'+name+'.js')));
const {planMotion,motionMemory}=await moduleAt('stage-action');
const {groundHistory,surfaceContact}=await moduleAt('stage-weather');
const {turn,tracks,body}=globalThis.CoriumFieldPolish;
const actor=id=>({id,live:true,hp:100,curhp:100,x:3,y:3,sx:3,sy:4,side:0,entryAt:0,deployment:2,
  stepAt:2,stepDuration:.5,locomotion:{at:2,entry:false,exit:false,index:0,regroup:true}});
const pose=(q,arc)=>({x:3,y:4-q,field:true,moving:true,yaw:0,progress:q,travel:q,turn:arc});
const match=(u,elapsed)=>({phase:'action',round:1,elapsed,captains:[u],troops:[],skillCues:[]});
test('all factions turn through the short arc and plant the first heel on the same return clock',()=>{
  const renderer=readFileSync(join(base,'territos/v17/stage-renderer.js'),'utf8');
  assert.match(renderer,/row.turnFrom\+p.turn\*\(regroup\?\?f\)/);
  for(const side of ['U','B','A','M'])for(let n=1;n<=20;n++){
    const u=actor(side+String(n).padStart(2,'0'));
    const small=pose(.25,.1),p=pose(.25,n%2?Math.PI:-Math.PI);
    const fraction=turn(u,p);
    assert.ok(fraction<turn(u,small)&&fraction>.45);
    let last=0;
    for(let j=0;j<=50;j++){
      const k=turn(u,pose(j/50,p.turn));
      assert.ok(k>=last&&k<=1&&k-last<.08);
      last=k;
    }
    assert.equal(last,1);
    const now=u.stepAt+p.progress*u.stepDuration;
    const plan=planMotion(u.id,u,p,now,match(u,now),{name:'walk',time:.25,stride:0},
      {walk:1,idle:1},motionMemory());
    const {bend,beats}=plan.gait;
    assert.equal(bend.turned,p.turn*fraction);
    assert.ok(Math.abs(bend.atHeel-p.turn*(1-turn(u,pose(.045+beats.front*.91,p.turn))))<1e-12);
    assert.ok(Object.values(plan.offsets).flat().every(Number.isFinite));
    assert.equal(u.stepDuration,.5);
  }
});
test('arrivals hand off to idle without an extra jump, strikes and displacements retain priority',()=>{
  const u=actor('U06'),p=pose(1,Math.PI);
  const sample=(name,t)=>{
    const plan={name,offsets:{}};
    body(plan,u,{...p,moving:name==='walk'},t);return plan.offsets;
  };
  assert.deepEqual(sample('walk',2.5),sample('idle',2.5));
  assert.ok(sample('idle',2.55).chest[0]>0);
  assert.deepEqual(sample('idle',2.68),{});
  assert.deepEqual(sample('attack',2.5),{});
  for(const item of [{backStep:true},{forced:true},{relock:{}},{moving:false},{field:false}])
    assert.equal(turn(u,{...p,...item}),undefined);
  u.locomotion.exit=true;
  assert.deepEqual(sample('walk',2.5),{});
  u.locomotion.regroup=false;
  assert.equal(turn(u,p),undefined);
});
test('shared boot samples survive a return into command and emit only short, bounded local effects',()=>{
  const u=actor('B04'),s=match(u,2.42),history=groundHistory();
  s.phase='command';
  const {steps}=history.sample(s,s.elapsed);
  assert.equal(steps.length,2);assert.ok(steps[1].brake);
  const wind={x:.2,z:.4,power:.25},i={w:640,h:390,stageWind:wind,stageSteps:steps};
  function draw(stage,time,opts={}){
    const calls=[];
    const g={save(){},restore(){},fillRect(...a){assert.ok(a.every(Number.isFinite));calls.push([this.fillStyle,...a])}};
    const e={stage,scale:1,point:(x,y)=>({x:x*44,y:y*33}),...opts};
    tracks(g,e,i,time,surfaceContact,false);
    return calls;
  }
  const frame=[1,6,11,16].map(stage=>draw(stage,2.42));
  assert.ok(frame.every(a=>a.length&&a.length<=14));
  assert.equal(new Set(frame.map(a=>JSON.stringify(a))).size,4);
  assert.deepEqual(draw(1,2.42),frame[0]);
  assert.deepEqual(draw(6,2.42,{reduced:true}),[]);
  assert.deepEqual(draw(1,2.01),[]);
  assert.deepEqual(draw(1,3.1),[]);
  u.hidden=true;assert.equal(groundHistory().sample(s,s.elapsed).steps.length,0);
  u.hidden=false;u.locomotion.regroup=false;
  assert.equal(groundHistory().sample(s,s.elapsed).steps.length,0);
});
