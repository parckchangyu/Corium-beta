import assert from 'node:assert/strict';
import test from 'node:test';
import {join} from 'node:path';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import './choreography.js';
import './combat-motion.js';
import './elite-action.js';
import './poses.js';

const base=join(process.env.CORIUM_PLAYER||'.','assets/three');
const load=file=>import(pathToFileURL(join(base,file)));
const {planMotion,motionMemory,makePoseRig,applyPolishedPose}=await load('stage-action.js');
const roster=Object.values(CoriumChoreography);
const durations={attack:.41,critical:.68,cast:.42,skill:.62,idle:2.4};
const pose={field:true,yaw:0,x:3,y:3,moving:false};
function fixture(spec,t,take=0,result='hit'){
  const u={id:spec.id,rng:spec.range,role:spec.role,live:true,side:0,entryAt:0,
    hp:100,curhp:100,deployment:3,x:3,y:3};
  const battle={phase:'action',round:1,winner:null,elapsed:2+t,captains:[u],troops:[],skillCues:[]};
  const duration=spec.melee?.31:.26;
  if(t<0)u.windup={at:1.82,duration:.18,tx:3,ty:4};
  else u.strike={at:2,duration,result,beat:take,take,sx:3,sy:3,tx:3,ty:4};
  const motion={name:t<0?'idle':result==='predicted'?'critical':'attack',time:Math.max(0,t)};
  return {u,battle,motion,duration};
}
function sample(spec,t,take=0,result='hit'){
  const {u,battle,motion}=fixture(spec,t,take,result);
  return planMotion(u.id,u,pose,battle.elapsed,battle,motion,durations,motionMemory());
}

test('one extension, one recovery on every public elite strike, including criticals and dropped frames',()=>{
  const kinds=new Set();
  for(const spec of roster)for(let take=0;take<6;take++){
    const result=take%2?'predicted':'hit';
    let last=1;
    for(const t of [0,.032,.08,.124,.18,.216,.26,.295,.36,.409]){
      const plan=sample(spec,t,take,result),v=plan.delivery;
      kinds.add(v.kind);
      assert.equal(v.shot,!spec.melee);
      assert.equal(v.hand,spec.hands[v.i]);
      if(!t)assert.equal(v.drive,1);
      assert.ok(v.drive>=0&&v.drive<=last,spec.id+' '+t+' '+v.drive+' > '+last);
      assert.ok(Object.values(plan.offsets).flat().every(Number.isFinite));
      last=v.drive;
    }
    assert.equal(last,0);
  }
  assert.equal(kinds.size,11);
  for(const spec of roster){
    const before=sample(spec,-.16),middle=sample(spec,-.065),end=sample(spec,-.001);
    assert.ok(before.delivery.drive<=middle.delivery.drive&&middle.delivery.drive<=end.delivery.drive);
    assert.ok(end.delivery.drive>.98,spec.id+' '+end.delivery.drive);
  }
});

test('individual idle checks are clock-based, effects cannot alter orders or restart an interrupted pose',()=>{
  const looks=new Set();
  for(const spec of roster){
    const {u,battle}=fixture(spec,.02);
    delete u.strike;
    const before=structuredClone(battle);
    const idle=()=>planMotion(u.id,u,pose,2.02,battle,{name:'idle',time:2.02},durations,motionMemory());
    const standing=idle();assert.deepEqual(standing,idle());
    looks.add(JSON.stringify(standing.offsets.head));
    assert.deepEqual(battle,before);
    for(const data of [{forced:true},{backStep:true},{relock:{}},{moving:true},{pivot:{}}]){
      const plan=structuredClone(standing);
      CoriumEliteAction.apply(u.id,plan,u,{...pose,...data},2.02,battle,{name:'idle'});
      assert.deepEqual(plan,standing);
    }
    for(const name of ['cast','skill']){
      const plan={name,offsets:{},delivery:{t:.4,skill:true,casting:name==='cast'}};
      CoriumEliteAction.apply(u.id,plan,u,pose,2.02,battle,{name,skillId:spec.skill});
      assert.deepEqual(Object.keys(plan.offsets),spec.fused||spec.mounted?[]:['head']);
    }
  }
  assert.equal(looks.size,80);
});

// Use the shipped armature, skin and clips, skipping only texture decoding
// because there is no DOM in this CPU-side pose and Unity bridge check.
test('authored windup and contact reach the Unity palette through the real GLB and IK',async()=>{
  const T=await load('three.module.min.js');
  const {GLTFLoader}=await load('examples/jsm/loaders/GLTFLoader.js');
  for(const {id} of roster){
    const bytes=readFileSync(join(base,'elites',id+'.glb'));
    const size=bytes.readUInt32LE(12),meta=JSON.parse(bytes.toString('utf8',20,20+size));
    delete meta.images;delete meta.textures;meta.materials=meta.materials.map(()=>({}));
    const json=Buffer.from(JSON.stringify(meta));assert.ok(json.length<=size);
    bytes.fill(32,20,20+size);json.copy(bytes,20);
    const {scene,animations}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
    const clips=new Map(animations.map(c=>[c.name,c])),rig=makePoseRig(T,scene,clips,id);
    const g=new T.Group();g.userData.unitArt={};g.add(scene);
    const row={g,body:g,external:{polish:rig,scene,durations:Object.fromEntries(animations.map(c=>[c.name,c.duration]))}};
    const spec=CoriumChoreography[id],{u,battle}=fixture(spec,-.16);
    const view={actorsByUnit:new Map([[u,row]]),ships:[]};
    const frames=[];
    for(const t of [-.16,-.085,-.022,0,.048,.112,.164,.225,.318,.402]){
      const next=fixture(spec,t);
      u.strike=next.u.strike;u.windup=next.u.windup;
      battle.elapsed=next.battle.elapsed;
      assert.ok(applyPolishedPose(T,row,u,pose,battle.elapsed,battle,next.motion,{}));
      const [sent]=CoriumStagePoses(view,{boardSize:10});
      assert.equal(sent.joints.length,63);
      assert.ok(sent.joints.every(Number.isFinite));
      for(let j=0;j<60;j+=4)
        assert.ok(Math.abs(Math.hypot(...sent.joints.slice(j,j+4))-1)<1e-5);
      frames.push(new T.Quaternion().fromArray(sent.joints,4));
    }
    assert.ok(frames[1].angleTo(frames[4])>.085,id+' gather to contact');
    assert.ok(frames[4].angleTo(frames.at(-1))>.085,id+' recovery');
  }
});
