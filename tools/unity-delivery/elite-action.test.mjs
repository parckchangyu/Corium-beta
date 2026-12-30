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
const {selectEliteMotion}=await load('elite-motion-events.js');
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

function contact(spec,options={}){
  const {u,battle}=fixture(spec,0);
  delete u.strike;
  u.impact={at:2,result:'hit',sx:3,sy:4,x:3,y:3,loss:14,take:0,
    serial:5,stroke:1,weaponId:'U07',...options.hit};
  if(options.brace){u.commands=['guard'];u.actionIndex=0}
  const now=2+(options.age??.057);
  battle.elapsed=now;
  const before=structuredClone(u);
  const plan=planMotion(spec.id,u,{...pose,yaw:options.yaw||0},now,battle,
    {name:'hit',time:now-2},{...durations,hit:.23},motionMemory());
  assert.deepEqual(u,before);
  return plan;
}
test('resolved flanks, hit strength, contact categories and raised shields select different load paths',()=>{
  const spec=CoriumChoreography.U06;
  const power=n=>contact(spec,{hit:{loss:n}}).balance.depth;
  assert.ok(power(25)>power(2));
  const front=contact(spec),rear=contact(spec,{yaw:Math.PI});
  assert.ok(front.shift[1]<0&&rear.shift[1]>0);
  assert.deepEqual(front,contact(spec));
  const shield=contact(CoriumChoreography.U01,{hit:{result:'intercept'},brace:true});
  assert.ok(shield.delivery.brace.flinch>0);
  assert.equal(shield.balance,undefined);
  const motions=new Set();
  for(const result of ['graze','intercept','hit','predicted']){
    for(let take=0;take<4;take++){
      const plan=contact(spec,{hit:{result,take,stroke:take}});
      assert.ok(plan.balance.support>.99);
      motions.add(JSON.stringify(plan.offsets.chest));
    }
  }
  assert.equal(motions.size,16);
  for(const hit of [{loss:0},{result:'evade'},{result:'miss'},{at:2.15},{at:-1}]){
    assert.equal(contact(spec,{hit}).balance,undefined);
  }
  const a=sample(spec,.135,0);
  const b=Array.from({length:6},(_,n)=>sample(spec,.135,n+6)).find(p=>p.delivery.i===a.delivery.i);
  assert.equal(a.delivery.i,b.delivery.i);
  assert.notEqual(a.delivery.drive,b.delivery.drive);
  const {u,battle}=fixture(spec,.07);
  delete u.strike;
  u.impact={result:'hit',sx:4,sy:3,x:3,y:3,loss:22,take:0,at:2};
  const hit=()=>planMotion(u.id,u,pose,2.07,battle,{name:'hit',time:.07},{hit:.23},motionMemory());
  const first=hit(),history=new WeakMap();
  const saved=globalThis.CoriumContact400;
  try{
    globalThis.CoriumContact400=history;
    history.set(u,[{loss:8,at:2},{loss:9,at:2.1}]);
    assert.deepEqual(first,hit());
    history.get(u).push({loss:11,at:1.91});
    const next=hit();
    assert.notDeepEqual(first.offsets.chest,next.offsets.chest);
    assert.deepEqual(next,hit());
  }finally{if(saved)globalThis.CoriumContact400=saved;else delete globalThis.CoriumContact400}
});
test('a live strike never overwrites a concurrent skill, forced motion or terminal pose',()=>{
  const {u,battle}=fixture(CoriumChoreography.U06,.055);
  u.impact={result:'hit',sx:4,sy:3,x:3,y:3,loss:19,at:2};
  const plan={name:'hit',reaction:'hit',offsets:{},shift:[0,0]};
  for(const opts of [{forced:true},{relock:{}},{backStep:true},{pivot:{}}]){
    const sample=structuredClone(plan);
    CoriumEliteAction.apply(u.id,sample,u,{...pose,...opts},battle.elapsed,battle,{name:'hit'});
    assert.deepEqual(sample,plan);
  }
  for(const name of ['death','retreat','cast','skill','dodge']){
    const base={...plan,name},sample=structuredClone(base);
    CoriumEliteAction.apply(u.id,sample,u,pose,battle.elapsed,battle,
      {name,skillId:name==='cast'||name==='skill'?'PU06':null});
    assert.deepEqual(sample,base);
  }
});

test('missed frames start from the public cue, cancelled and stale cues do not re-enter',()=>{
  const start=CoriumEliteAction.splice;
  const {u}=fixture(CoriumChoreography.B20,-.1);
  assert.equal(start({phase:'windup'},u,{},1.8,1.9),1.82);
  assert.equal(start({phase:'windup'},u,{},1.85,1.9),1.9);
  assert.equal(start({phase:'idle'},u,{},1.8,1.9),1.9);
  assert.equal(start({name:'hit'},{impact:{at:2.05}},{},2,2.1),2.05);
  assert.equal(start({name:'cast'},u,{skillId:'PB20',startedAt:2},1.98,2.12),2);
  assert.equal(start({gait:{}},{stepAt:2.05},{},2,2.09),2.05);
});

test('real attack, cast and travel plans keep separate foot contacts on all 80 rigs',()=>{
  for(const spec of roster){
    const stance=sample(spec,0).balance;
    assert.equal(stance.back,0,spec.id+' rear ankle');
    assert.equal(stance.width,0);
    assert.equal(stance.lift,0);
    assert.equal(stance.front>0,spec.melee);
    assert.equal(sample(spec,-.115).balance.lift>0,spec.melee);
    const {u,battle}=fixture(spec,0);
    u.impact={at:2,result:'hit',sx:4,sy:3,x:3,y:3,loss:12,take:0};
    const trade=planMotion(u.id,u,pose,2.05,battle,{name:'attack',time:.05},durations,motionMemory());
    assert.equal(trade.reaction,'hit');
    assert.equal(trade.balance.front,stance.front);
    assert.equal(trade.balance.back,0);
    delete u.impact;
    delete u.strike;
    function cast(name,t){
      const m={name,time:t,skillId:spec.skill,startedAt:2,effect:spec.effect};
      return planMotion(u.id,u,pose,2+t,battle,m,{cast:1,skill:1},motionMemory());
    }
    const plant=cast('cast',1).balance;
    assert.equal(plant.back,0);
    assert.equal(plant.front,0);
    assert.equal(plant.support,1);
    assert.ok(Math.abs(plant.depth-cast('skill',0).balance.depth)<1e-6);
    Object.assign(u,{sx:3,sy:2,stepAt:2,stepDuration:1,locomotion:{at:2,entry:true,exit:true,index:1}});
    const walk=t=>planMotion(u.id,u,{...pose,moving:true,progress:t,travel:t},2+t,battle,
      {name:'walk',time:t,stride:1},{walk:1},motionMemory());
    const middle=walk(.42);
    assert.equal(middle.gait.f,.42);
    assert.ok(middle.gait.compression>0);
    assert.equal(middle.balance,undefined);
    assert.deepEqual(middle,walk(.42));
  }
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
    const feet=['left_foot','right_foot'].map(name=>scene.getObjectByName(name));
    const origin=feet.map(b=>b.getWorldPosition(new T.Vector3()));
    if(['B20','B13','B06','A09'].includes(id)){
      // These specific elbow poles previously flipped by 137–179° in one
      // frame. Exercise the sampled output, including an identical redraw.
      const last=new Map();
      for(let i=-14;i<=24;i++){
        const t=i/60,next=fixture(spec,t);
        u.strike=next.u.strike;u.windup=t<-.18?null:next.u.windup;
        battle.elapsed=2+t;
        const render=()=>{
          applyPolishedPose(T,row,u,pose,battle.elapsed,battle,next.motion,{});
          return CoriumStagePoses(view,{boardSize:10})[0].joints;
        };
        const sent=render();
        for(let j=4;j<36;j+=4){
          const joint=new T.Quaternion().fromArray(sent,j);
          if(last.has(j))assert.ok(joint.angleTo(last.get(j))<.66,id+' joint '+j/4+' at '+t);
          last.set(j,joint);
        }
        if(i===-4||i===2)assert.deepEqual(render().slice(4,36),sent.slice(4,36));
      }
    }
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
    u.strike=null;
    const at=3;
    u.impact={at,x:3,y:3,sx:4,sy:3,loss:26,weaponId:'U07',result:'predicted',take:1,stroke:2,serial:7};
    const reaction=[];
    for(const t of [0,.055,.086,.183,.254,.301,.37,.421,.454]){
      battle.elapsed=at+t;
      const motion={name:'hit',time:row.external.durations.hit*t/.46};
      assert.ok(applyPolishedPose(T,row,u,pose,battle.elapsed,battle,motion,{}));
      const [sent]=CoriumStagePoses(view,{boardSize:10});
      assert.ok(sent.joints.every(Number.isFinite));
      reaction.push(new T.Quaternion().fromArray(sent.joints,4));
      for(const [i,bone] of feet.entries()){
        const delta=bone.getWorldPosition(new T.Vector3()).sub(origin[i]);
        assert.ok(Math.hypot(delta.x,delta.z)<.001,id+' catching foot at '+t);
      }
    }
    assert.ok(reaction[1].angleTo(reaction[4])>.09,id+' directional brace');
    assert.ok(reaction[4].angleTo(reaction.at(-1))>.09,id+' catch and release');

    // There are two display frames between a 2/3 s stride and the first
    // automatic attack at 0.70 s. The carry pose is already fitted, so
    // entering idle must not pull the equipped arm a second time.
    if(id==='A09'||id==='B16'){
      Object.assign(u,{impact:null,strike:null,windup:null,x:4,y:5,sx:3,sy:5,
        stepAt:4,stepDuration:2/3,locomotion:{at:4,entry:false,exit:false,index:0},autoShotsLeft:20});
      battle.captains=[u,{side:1,x:5,y:5,live:true,id:'U01',hp:440,curhp:440}];
      let prev;
      for(let n=26;n<=40;n++){
        const progress=n/40,t=4+n/60;
        const p={...pose,x:3+progress,y:5,yaw:Math.PI/2,moving:n<40,progress,travel:progress};
        g.position.set(p.x,0,p.y);g.rotation.y=p.yaw;battle.elapsed=t;
        const motion=selectEliteMotion(u,p,t,battle,row.external.durations);
        applyPolishedPose(T,row,u,p,t,battle,motion,{});
        const q=CoriumStagePoses(view,{boardSize:10})[0].joints;
        if(n===39)assert.ok(rig.approachGrip,id+' raised on approach');
        if(n===40){
          assert.equal(motion.name,'idle');
          for(let j=12;j<36;j+=4){
            const a=new T.Quaternion().fromArray(prev,j),b=new T.Quaternion().fromArray(q,j);
            assert.ok(a.angleTo(b)<.06,id+' handoff '+j/4);
          }
        }
        prev=q;
      }
    }
  }
});

test('a visible enemy ahead can raise a weapon on the last step, never trigger a hit',()=>{
  const {approach}=CoriumEliteAction;
  const walk={name:'walk',gait:{last:true}},r={};
  const u=Object.freeze({id:'B16',x:4,y:5,side:0,rng:1,stepAt:3,stepDuration:2/3,deployment:3});
  const foe={side:1,x:5,y:5,live:true},s={round:2,captains:[u,foe],troops:[]};
  const grip=(dt,plan=walk)=>approach(r,plan,u,s,3+2/3+dt,Math.PI/2);
  assert.equal(grip(-.18),0);
  assert.equal(grip(-.06,{...walk,gait:{last:false}}),0);
  assert.equal(grip(-.06,{...walk,reaction:'hit'}),0);
  for(const other of [{hidden:true},{moving:true},{live:false},{x:3},{x:6}]){
    s.captains[1]={...foe,...other};
    assert.equal(grip(-.05),0);
  }
  s.captains.length=1;s.troops.push(foe);
  assert.ok(Math.abs(grip(-.08)-.20)<1e-6);
  assert.ok(Math.abs(grip(.02,{name:'idle'})-.4)<1e-6);
  assert.equal(grip(.02,{name:'attack',delivery:{attack:true}}),0);
  assert.equal(grip(.05,{name:'idle'}),0);
  assert.equal(u.strike,undefined);
});

test('a long-range elite only readies a straight shot on approach',()=>{
  const u={id:'A09',x:3,y:3,side:0,rng:3,stepAt:4,stepDuration:2/3,deployment:1};
  const foe={x:5,y:4,side:1,hp:65};
  const battle={round:1,troops:[foe],captains:[u]};
  const prime=()=>CoriumEliteAction.approach({},{name:'walk',gait:{last:true}},u,battle,4.6,Math.PI/2);
  assert.equal(prime(),0);
  foe.y=3;
  assert.ok(prime()>0);
});
