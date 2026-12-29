import assert from 'node:assert/strict';
import test from 'node:test';
import {join} from 'node:path';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import './choreography.js';
import './combat-motion.js';
import './elite-action.js';
import './skill-strokes.js';
import './poses.js';

const base=join(process.env.CORIUM_PLAYER||'.','assets/three');
const load=file=>import(pathToFileURL(join(base,file)));
const {planMotion,motionMemory,makePoseRig,applyPolishedPose}=await load('stage-action.js');
const roster=Object.values(CoriumChoreography);
const durations={cast:.42,skill:.62,idle:2.4,walk:.5};
const pose={field:true,yaw:0,x:3,y:3,moving:false};
const strokes=globalThis.CoriumSkillStrokes;
function fixture(spec,name,t,stamp=2){
  const u={id:spec.id,rng:spec.range,role:spec.role,live:true,side:0,entryAt:0,
    hp:100,curhp:100,deployment:3,x:3,y:3};
  const startedAt=stamp-(name==='cast'?spec.castTime:0);
  const elapsed=startedAt+t*(name==='cast'?spec.castTime:durations.skill);
  const battle={phase:'action',round:1,winner:null,elapsed,captains:[u],troops:[],skillCues:[]};
  const motion={name,time:t*durations[name],skillId:spec.skill,startedAt,effect:spec.effect};
  return {u,battle,motion};
}
function sample(spec,name,t,stamp,options={},enabled=true){
  const {u,battle,motion}=fixture(spec,name,t,stamp);
  try{
    if(!enabled)globalThis.CoriumSkillStrokes=undefined;
    return planMotion(u.id,u,pose,battle.elapsed,battle,motion,durations,motionMemory(),options);
  }finally{globalThis.CoriumSkillStrokes=strokes;}
}

test('all 80 personal skills layer onto the shipped planner and match the exact splice',()=>{
  assert.equal(roster.length,80);
  const signatures=new Set();
  for(const spec of roster){
    const signature=[];
    for(const name of ['cast','skill']){
      for(const t of [0,1]){
        assert.deepEqual(sample(spec,name,t),sample(spec,name,t,2,{},false),spec.id);
      }
      for(const flag of ['showcase','reduced']){
        const opts={[flag]:true};
        assert.deepEqual(sample(spec,name,.38,2,opts),sample(spec,name,.38,2,opts,false),flag);
      }
      const first=sample(spec,name,.4),repeat=sample(spec,name,.4,7);
      assert.deepEqual(first,sample(spec,name,.4),spec.id+' deterministic');
      assert.notDeepEqual(first.offsets.chest,repeat.offsets.chest,spec.id+' takes');
      for(const t of [.13,.32,.61,.81]){
        const original=sample(spec,name,t,2,{},false),plan=sample(spec,name,t);
        const delta=plan.offsets.chest.map((n,i)=>n-original.offsets.chest[i]);
        signature.push(...delta.map(n=>n.toFixed(2)));
        assert.ok(delta.some(Math.abs),spec.id+' '+name+' '+t+' missing planner hook');
        assert.deepEqual({...original,offsets:null},{...plan,offsets:null});
        for(const [key,angles] of Object.entries(plan.offsets)){
          assert.ok(angles.every(Number.isFinite),spec.id+' '+key);
          if(/foot|thigh|shin/.test(key)||((spec.fused||spec.mounted||plan.delivery.aim)&&/arm|hand/.test(key)))
            assert.deepEqual(angles,original.offsets[key],spec.id+' '+key);
        }
      }
    }
    signatures.add(signature.join('/'));
  }
  assert.equal(signatures.size,80);
});
test('moving casters and simultaneous incoming hits keep stance, recoil and grasp',()=>{
  for(const spec of roster){
    const {u,battle,motion}=fixture(spec,'skill',.29);
    const raw=sample(spec,'skill',.29,2,{},false);
    const apply=(plan,p)=>strokes.apply(u.id,plan,u,p,battle.elapsed,battle,motion,.29);
    const walk=structuredClone(raw);
    apply(walk,{...pose,moving:true});
    assert.deepEqual(walk.offsets.pelvis,raw.offsets.pelvis);
    const impact=structuredClone(raw);
    impact.reaction='hit';
    apply(impact,pose);
    for(const [k,angles] of Object.entries(impact.offsets)){
      if(k!=='head'&&k!=='chest')assert.deepEqual(angles,raw.offsets[k]);
    }
    for(const flag of ['forced','turnStep','status','collapse']){
      const plan=structuredClone(raw);plan[flag]=true;
      apply(plan,pose);
      assert.deepEqual(plan.offsets,raw.offsets);
    }
  }
});

test('real GLBs retain the shoulder catch after IK and Unity skin export',async()=>{
  const T=await load('three.module.min.js');
  const {GLTFLoader}=await load('examples/jsm/loaders/GLTFLoader.js');
  for(const spec of roster){
    const {id}=spec;
    const bytes=readFileSync(join(base,'elites',id+'.glb'));
    const size=bytes.readUInt32LE(12),meta=JSON.parse(bytes.toString('utf8',20,20+size));
    delete meta.images;delete meta.textures;meta.materials=meta.materials.map(()=>({}));
    const json=Buffer.from(JSON.stringify(meta));assert.ok(json.length<=size);
    bytes.fill(32,20,20+size);json.copy(bytes,20);
    const {scene,animations}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
    const clips=new Map(animations.map(c=>[c.name,c])),rig=makePoseRig(T,scene,clips,id);
    const g=new T.Group();g.userData.unitArt={};g.add(scene);
    const row={g,body:g,external:{polish:rig,scene,durations:Object.fromEntries(animations.map(c=>[c.name,c.duration]))}};
    const {u,battle}=fixture(spec,'cast',0);
    const view={actorsByUnit:new Map([[u,row]]),ships:[]};
    const frames=[];
    for(const [name,t] of [['cast',.26],['cast',.57],['skill',0],['skill',.32],['skill',.78],['skill',.98]]){
      const next=fixture(spec,name,t);
      battle.elapsed=next.battle.elapsed;
      next.motion.time=t*row.external.durations[name];
      assert.ok(applyPolishedPose(T,row,u,pose,battle.elapsed,battle,next.motion,{}));
      const [sent]=CoriumStagePoses(view,{boardSize:10});
      assert.equal(sent.joints.length,63);
      assert.ok(sent.joints.every(Number.isFinite),id);
      frames.push(new T.Quaternion().fromArray(sent.joints,4));
    }
    assert.ok(frames[1].angleTo(frames[3])>.025,id+' cast and release');
    assert.ok(frames[3].angleTo(frames.at(-1))>.025,id+' recovery');
  }
});

test('public cues drive the same continuous pose after skipped frames',async()=>{
  const {selectEliteMotion}=await load('elite-motion-events.js');
  for(const spec of roster){
    const {u,battle}=fixture(spec,'cast',0);
    const cue={id:spec.skill,effect:spec.effect,side:u.side};
    battle.castQueue=[{id:spec.skill,unit:u,at:2}];
    battle.skillCues=[{...cue,phase:'cast',at:2-spec.castTime,src:{x:u.x,y:u.y}},
      {...cue,phase:'release',at:2,caster:u.deployment}];
    const measure=now=>{
      battle.elapsed=now;
      const motion=selectEliteMotion(u,pose,now,battle,durations);
      assert.equal(motion.skillId,spec.skill);
      const t=motion.time/durations[motion.name];
      const plan=sample(spec,motion.name,t,2,{},false);
      const original=structuredClone(plan.offsets);
      strokes.apply(u.id,plan,u,pose,now,battle,motion,t);
      return Object.keys(original).flatMap(k=>plan.offsets[k].map((a,j)=>a-original[k][j]));
    };
    const seek=measure(2.16);
    let last=measure(2-spec.castTime);
    for(let i=1;i<=108;i++){
      const next=measure(2-spec.castTime+i*(spec.castTime+.61999)/108);
      const jump=Math.max(...next.map((v,j)=>Math.abs(v-last[j])));
      assert.ok(jump<7,spec.id+' motion step '+jump);
      last=next;
    }
    assert.deepEqual(measure(2.16),seek);
    assert.ok(Math.max(...last.map(Math.abs))<.001,spec.id+' end');
  }
});
