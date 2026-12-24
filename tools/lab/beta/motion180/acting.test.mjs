// CORIUM_PLAYER points to the assembled Three.js player.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const player=process.env.CORIUM_PLAYER;
const check=(name,fn)=>test(name,{skip:!player},fn);
const url=name=>pathToFileURL(resolve(player,'assets/three',name));
const load=name=>player&&import(url(name+'.js'));
const art=await load('union-action-polish');
const gear=await load('armament');
const events=await load('elite-motion-events');
const skills=await load('combat-choreography');
const durations={idle:1,walk:.5,attack:.45,hit:.31,guard:.36,skill:.5,cast:.35,critical:.56,death:.89,dodge:.51};
const strike={at:2,beat:0,take:0,result:'hit',sx:2,sy:3,tx:2,ty:4,duration:.26};
const impact={at:2,sx:2,sy:4,x:2,y:3,weaponId:'U06',stroke:0,result:'hit'};
const guard={commands:['guard'],actionIndex:0};
const terminal={terminal:{name:'death',at:2}};
function frame(id,dt,{unit={},position={},battle={},options={},skill,cast,clips=durations}={}){
  const now=2+dt;
  const u={id,x:2,y:3,side:0,hp:100,curhp:84,live:true,deployment:2,entryAt:0,
    rng:gear.attackFitting(id,0).range,role:'전사',strike,...unit};
  const state={elapsed:now,phase:'action',skillCues:[],captains:[u],troops:[],passiveCues:[],shots:[],
    left:8,site:[0,2],teams:['union','black_comet'],...battle};
  if(skill){
    state.skillCues.push({id:skill,phase:cast?'cast':'release',side:u.side,caster:u.deployment,at:2,
      effect:skill==='C09'?'evade':skill==='SB02'?'trap':undefined});
    if(cast)state.castQueue=[{id:skill,unit:u,at:2.25}];
  }
  const p={field:true,x:2,y:3,yaw:0,...position};
  const motion=events.selectEliteMotion(u,p,now,state,clips,options);
  return {u,p,now,state,motion,options};
}
function sample(id,dt,args){
  const {u,p,now,state,motion,options}=frame(id,dt,args);
  const input=[state,p,motion,options],before=JSON.stringify(input);
  const plan=art.planMotion(id,u,p,now,state,motion,durations,art.motionMemory(),options);
  assert.equal(JSON.stringify(input),before);
  for(const [k,v] of Object.entries(plan.offsets)){
    // A walking gesture inherits the step's untouched animation channels.
    if(motion.walk&&v===undefined&&/thigh|shin|foot/.test(k))continue;
    assert.ok(v.every(Number.isFinite),id+' '+k);
  }
  for(const q of Object.values(plan.delivery?.kineticGrip??{})){
    assert.ok(q.every(Number.isFinite),id);
    assert.ok(Math.hypot(...q.slice(0,3))<.16,id+' '+dt+' '+q);
  }
  return plan;
}

check('161 · last tile braking follows speed and approach, never a pending order or a through-step',()=>{
  const route=(duration,sx=1,exit=false)=>({sx,sy:3,stepAt:2-duration,stepDuration:duration,locomotion:{at:2-duration,exit}});
  const fast=sample('U01',.072,{unit:route(.31)});
  const slow=sample('U01',.072,{unit:route(.62)});
  const turned=sample('U01',.072,{unit:route(.31,3)});
  assert.ok(fast.approachLoad>slow.approachLoad);
  assert.notDeepEqual(fast.offsets.chest,turned.offsets.chest);
  assert.deepEqual(fast.balance,turned.balance);
  assert.equal(sample('U01',0,{unit:route(.31)}).approachLoad,undefined);
  assert.equal(sample('U01',.072,{unit:route(.31,1,true)}).approachLoad,undefined);
  const move={unit:{...route(.4),strike:null},position:{moving:true,progress:.8,travel:.8}};
  const walk=sample('U01',-.08,move);
  assert.ok(walk.approachLoad>0);
  const prepared={...route(.4),strike:null,windup:{at:2,duration:.18}};
  assert.ok(sample('U01',.065,{unit:prepared}).approachLoad>0);
  assert.equal(sample('U01',.065,{unit:prepared,position:{backStep:true}}).approachLoad,undefined);
});

check('162 · require a resolved melee receipt for guard deflection and mutual contact',()=>{
  const trade=sample('B04',.071,{unit:{impact}});
  assert.equal(trade.exchangeGesture,'clash');
  assert.equal(trade.reaction,'hit');
  assert.equal(sample('B04',.071,{unit:{impact:{...impact,sx:3}}}).exchangeGesture,'check');
  const defend=hit=>sample('U01',.071,{unit:{strike:null,impact:hit,...guard}});
  const block=defend(impact);
  assert.equal(block.exchangeGesture,'parry');
  assert.ok(block.delivery.brace);
  const ordinary=defend({...impact,weaponId:'U09'}).delivery.brace;
  assert.notEqual(block.delivery.brace.yaw,ordinary.yaw);
  assert.ok(block.delivery.brace.flinch>ordinary.flinch);
  assert.equal(block.delivery.brace.depth,ordinary.depth);
  assert.equal(block.delivery.kineticGrip,undefined);
  for(const incoming of [{weaponId:'U09'},{weaponId:null},{result:'graze'},{at:1},{sy:2}])
    assert.equal(defend({...impact,...incoming}).exchangeGesture,undefined);
  for(const result of ['miss','evade','structure'])
    assert.equal(sample('B04',.071,{unit:{strike:{...strike,result}}}).exchangeGesture,undefined);
  assert.equal(sample('B04',.071,{unit:{strike:{...strike,result:'graze'}}}).exchangeGesture,'glance');
});

check('163 · sight, recoil and support-hand return respect salvo spacing, bow and welded rigs',()=>{
  const sight={unit:{strike:null,windup:{at:2,duration:.18}}};
  assert.equal(sample('U09',.08,sight).weaponCycle,'sight');
  assert.equal(sample('U09',.04).weaponCycle,'recoil');
  assert.equal(sample('U09',.15).weaponCycle,'reload');
  const grip=sample('U09',.15).delivery.kineticGrip;
  assert.notDeepEqual(grip.lead,grip.other);
  assert.equal(sample('A09',.08,sight).weaponCycle,'draw');
  assert.equal(sample('A09',.15).weaponCycle,'nock');
  assert.equal(sample('A03',.15).weaponCycle,undefined);
  for(const id of ['U10','U14']){
    assert.notEqual(sample(id,.109).weaponCycle,'reload');
    assert.equal(sample(id,.193).weaponCycle,'reload');
    assert.equal(sample(id,.193).delivery.kineticGrip,undefined);
  }
  for(const id of Object.keys(art.ROSTER_MOTION)){
    for(let take=0;take<6;take++){
      const unit={strike:{...strike,take,beat:take}};
      for(const t of [.055,.12,.18,.24])sample(id,t,{unit});
      const finish=sample(id,.39,{unit});
      assert.equal(finish.weaponCycle,undefined);
      assert.equal(finish.exchangeGesture,undefined);
    }
  }
});

check('164 · strain alternates without changing boot targets and releases when HP returns',()=>{
  const unit={strike:null,sx:1,sy:3,stepAt:2,stepDuration:.4,locomotion:{at:2}};
  const step=(curhp,q)=>sample('B04',q*.4,{unit:{...unit,curhp},position:{moving:true,travel:q,progress:q}});
  const a=step(10,.25),b=step(10,.75),well=step(100,.25);
  assert.ok(a.injury>0&&b.injury>0&&a.injury!==b.injury);
  assert.deepEqual(a.gait,well.gait);
  assert.notDeepEqual(a.offsets.chest,well.offsets.chest);
  assert.equal(well.injury,undefined);
  for(const id of ['U10','B04','M13','A05']){
    const idle=curhp=>sample(id,.24,{unit:{strike:null,curhp}});
    assert.ok(idle(10).injury>idle(27).injury);
    assert.equal(idle(36).injury,undefined);
    assert.equal(sample(id,.07,{unit:{strike:null,impact,curhp:9}}).injury,undefined);
  }
});

check('165 · independent cast and release paths for all active skills, no concealed mine or displaced feet',()=>{
  const signatures=new Set();
  for(const skill of Object.keys(skills.SKILL_POSES)){
    const args={skill,unit:{strike:null,sx:1,sy:3}};
    const release=sample('B04',.12,args);
    if(skill==='C09'){
      assert.equal(release.technique,'slip');
      continue;
    }
    const cast=sample('B04',.12,{...args,cast:true});
    assert.equal(cast.technique,skill);
    assert.equal(release.technique,skill);
    const hands=[.12,.25].map(t=>sample('B04',t,args).delivery.kineticGrip.other);
    signatures.add(JSON.stringify(hands));
    assert.notDeepEqual(cast.delivery.kineticGrip.other,hands[0]);
    assert.equal(sample('U10',.12,args).delivery.kineticGrip,undefined);
  }
  assert.equal(signatures.size,34);
  assert.equal(sample('B04',.12,{skill:'SB02',unit:{side:1}}).technique,undefined);
  const walk={unit:{strike:null,sx:1,sy:3,stepAt:2,stepDuration:.4,locomotion:{at:2}},
    position:{moving:true,travel:.3,progress:.3}};
  const moving=sample('B04',.12,{...walk,skill:'FU03'}),plain=sample('B04',.12,walk);
  assert.equal(moving.technique,'FU03');
  assert.deepEqual(moving.gait,plain.gait);
  assert.deepEqual(moving.shift,plain.shift);
});

check('167 · actual fallen snapshot has no field flag, contact depends on direction and settles once',()=>{
  const fall=(id,dt,sx)=>sample(id,dt,{unit:{at:2,live:false,curhp:0,strike:null,sx,sy:3},
    position:{field:false},options:terminal});
  const a=fall('A05',.49,1),b=fall('A05',.49,3);
  assert.equal(a.collapse,'side');
  assert.equal(a.offsets.chest[2],-b.offsets.chest[2]);
  assert.ok(a.landingWeight>0);
  assert.equal(fall('M01',.49,3).collapse,'shutdown');
  assert.deepEqual(fall('A05',.49,1),a);
  assert.deepEqual(fall('A05',.82,1).offsets,fall('A05',1.11,1).offsets);
  assert.equal(fall('U07',.82,1).landingWeight,undefined);
});

check('command, preview, reduced motion, forced steps, hidden and ended actors get no extra gestures',()=>{
  for(const flags of [{options:{reduced:true}},{options:{showcase:true}},{position:{field:false}},
    {position:{forced:true}},{battle:{phase:'command'}},{battle:{winner:0}},{unit:{hidden:true}}]){
    assert.equal(sample('U09',.16,flags).weaponCycle,undefined);
    assert.equal(sample('B04',.16,flags).exchangeGesture,undefined);
    assert.equal(sample('U01',.16,{...flags,skill:'C07'}).technique,undefined);
  }
});

check('assembled GLBs articulate real joints, keep bone lengths and settle on the skinned support',async()=>{
  const T=await load('three.module.min');
  const {GLTFLoader}=await load('examples/jsm/loaders/GLTFLoader');
  const {isolateFootWeights}=await load('elite-performance');
  const loader=new GLTFLoader();
  for(const id of ['U09','U10','B04','A09','M06']){
    // Keep the original mesh, weights, bones and clips. The headless
    // Three.js loader has no browser image decoder.
    const bytes=readFileSync(url('elites/'+id+'.glb'));
    const n=bytes.readUInt32LE(12),json=JSON.parse(bytes.subarray(20,20+n));
    delete json.textures;delete json.images;delete json.samplers;
    json.materials=json.materials.map(()=>({}));
    bytes.write(JSON.stringify(json).padEnd(n,' '),20,n);
    const {scene,animations}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
    scene.traverse(mesh=>{if(mesh.isSkinnedMesh)isolateFootWeights(mesh.geometry,id)});
    const clips=Object.fromEntries(animations.map(a=>[a.name,a.duration]));
    const rig=art.makePoseRig(T,scene,new Map(animations.map(a=>[a.name,a])),id);
    const body=new T.Group(),g=new T.Group();
    body.add(scene);g.add(body);g.userData.unitArt={};
    const row={g,body,external:{polish:rig,durations:clips}};
    const pose=(dt,args)=>{
      const {u,p,now,state,motion,options}=frame(id,dt,{...args,clips});
      assert.ok(art.applyPolishedPose(T,row,u,p,now,state,motion,options));
      for(const [key,b] of rig.nodes){
        assert.ok(Math.abs(b.quaternion.length()-1)<1e-6,id+' '+key);
        assert.ok(b.matrixWorld.elements.every(Number.isFinite),id+' '+key);
        if(/hand|forearm|shin/.test(key))
          assert.ok(Math.abs(b.position.length()-rig.rest.get(key).p.length())<1e-5,id+' '+key);
      }
      return g.userData.unitArt.motionPolish;
    };
    const contact=pose(0);
    const follow=pose(.18);
    assert.notDeepEqual(contact.signature,follow.signature,id);
    if(gear.attackFitting(id,0).shot)assert.ok(['reload','nock'].includes(follow.weaponCycle),id);
    else assert.equal(follow.exchangeGesture,'check',id);
    const death={unit:{at:2,live:false,curhp:0,strike:null,sx:1,sy:3},position:{field:false},options:terminal};
    for(const t of [.06,.21,.38,.49,.6,.78,.87]){
      const fall=pose(t,death);
      assert.ok(Number.isFinite(fall.groundCorrection));
      if(t===.49)assert.ok(fall.landingWeight>0);
    }
    const seated=pose(.9,death);
    const limit=seated.collapse==='shutdown'?.235:.135;
    assert.ok(rig.nodes.get('pelvis').position.y<=limit+.002,id);
    assert.deepEqual(pose(1.13,death).signature,seated.signature);
  }
});
