import assert from 'node:assert/strict';
import test from 'node:test';
import {join} from 'node:path';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import './choreography.js';
import './combat-motion.js';
import './elite-action.js';
import './bearing.js';
import './return-pose.js';

const base=join(process.env.CORIUM_PLAYER||'.','assets/three');
const load=file=>import(pathToFileURL(join(base,file)));
const {makePoseRig,applyPolishedPose,planMotion,motionMemory}=await load('stage-action.js');
const T=await load('three.module.min.js');
const {GLTFLoader}=await load('examples/jsm/loaders/GLTFLoader.js');
const manifest=JSON.parse(readFileSync(join(base,'elite-glb-manifest.json')));
const heights=new Map([...manifest.models,...manifest.monarch].map(v=>[v.id,v.height]));

function fixture(id){
  const spec=CoriumChoreography[id];
  const u={id,role:spec.role,rng:spec.range,live:true,side:0,x:3,y:3,sx:3,sy:2,
    hp:100,curhp:100,entryAt:0,deployment:3,stepAt:2,stepDuration:1,
    locomotion:{at:2,entry:false,exit:false,index:1}};
  const battle={phase:'action',winner:null,round:1,captains:[u],troops:[],skillCues:[]};
  const strike={at:3,duration:spec.melee?.31:.26,sx:3,sy:3,tx:3,ty:4,result:'hit',beat:0,take:0};
  return {u,battle,strike,spec};
}

test('all 80 fighters retain the same boot targets across the last landing sample',()=>{
  for(const id of Object.keys(CoriumChoreography))for(const yaw of [0,Math.PI/2]){
    const {u,battle,strike,spec}=fixture(id);
    u.strike=strike;
    const p={field:true,x:3,y:3,yaw,moving:false},memory=motionMemory();
    const end=(spec.melee?.127:.087)+.046*yaw/Math.PI;
    const sample=time=>{
      battle.elapsed=3+time;
      return planMotion(id,u,p,battle.elapsed,battle,{name:'attack',time},{attack:.41},memory);
    };
    const first=sample(end-.000001),next=sample(end+.000001);
    assert.ok(first.arrival&&!next.arrival,id);
    for(const key of ['front','back','width','lift','travel','depth'])
      assert.ok(Math.abs(first.balance[key]-next.balance[key])<.0001,id+' '+key);
  }
});

async function armature(id){
  // Run the shipped clips, rest bones, soles, floor correction and IK.
  // Only texture decoding is skipped for the headless test.
  const bytes=readFileSync(join(base,'elites',id+'.glb'));
  const size=bytes.readUInt32LE(12),meta=JSON.parse(bytes.toString('utf8',20,20+size));
  delete meta.images;delete meta.textures;meta.materials=meta.materials.map(()=>({}));
  const json=Buffer.from(JSON.stringify(meta));
  assert.ok(json.length<=size);
  bytes.fill(32,20,20+size);json.copy(bytes,20);
  const {scene,animations}=await new GLTFLoader().parseAsync(
    bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
  const clips=new Map(animations.map(c=>[c.name,c]));
  const durations=Object.fromEntries(animations.map(c=>[c.name,c.duration]));
  const g=new T.Group();g.userData.unitArt={};g.add(scene);
  const faction=CoriumChoreography[id].faction;
  g.scale.setScalar(.72*({astra:1.30,monarch:1.10}[faction]||1)/heights.get(id));
  return {g,body:g,external:{scene,durations,polish:makePoseRig(T,scene,clips,id)}};
}

test('real-scale walk, turn, landing and unsignalled strike keep bounded per-frame knee and boot changes',async()=>{
  for(const id of ['U06','B20','B16','A09','M09'])for(const mode of ['walk','turn','landing','auto','windup']){
    const {u,battle,strike}=fixture(id);
    const row=await armature(id),nodes=row.external.polish.nodes;
    const route=mode==='walk'||mode==='turn';
    if(mode==='walk')u.locomotion.entry=u.locomotion.exit=true;
    if(!route&&mode!=='landing')u.locomotion=null;
    if(mode==='auto')strike.result=null;
    let previous;
    for(let i=route?0:-14;i<=(route?60:23);i++){
      const t=i/60,now=route?2+t:3+t;
      const moving=route||mode==='landing'&&i<0,travel=route?t:1+t;
      const turn=mode==='turn'?Math.PI/2:0,f=Math.max(0,Math.min(t/.32,1));
      const yaw=turn*(f*f*(3-2*f)-1);
      const p={field:true,x:3,y:moving?2+travel:3,moving,progress:travel,travel,turn,yaw};
      row.g.rotation.y=yaw;row.g.position.z=p.y;
      const motion={name:moving?'walk':t<0?'idle':'attack',time:moving?travel:Math.max(t,0)};
      u.strike=!moving&&t>=0?strike:null;
      u.windup=mode==='windup'&&t<0&&t>-.18?{at:2.82,duration:.18,tx:3,ty:4}:null;
      battle.elapsed=now;
      applyPolishedPose(T,row,u,p,now,battle,motion,{});
      const at=id+' '+mode+' '+i;
      const joints=['left_','right_'].map(s=>({
        knee:nodes.get(s+'shin').quaternion.clone(),
        ankle:nodes.get(s+'foot').getWorldPosition(new T.Vector3())
      }));
      if(!route&&!i)assert.equal(row.g.userData.unitArt.motionPolish.phase,'impact',at);
      if(previous)for(const [j,{knee,ankle}] of joints.entries()){
        const limit=mode==='walk'?11:mode==='turn'?20:mode==='windup'?30:25;
        assert.ok(knee.angleTo(previous[j].knee)*180/Math.PI<limit,at+' knee');
        if(!route&&i>=0)assert.ok(ankle.distanceTo(previous[j].ankle)<.04,at+' ankle');
      }
      previous=joints;
    }
  }
});

const {selectEliteMotion}=await load('elite-motion-events.js');

// Three consecutive 40-frame tiles at 60 Hz, with a right turn on the
// third. Only the start and end of the route accelerate and brake.
function routeSample(u,i){
  const n=Math.min(2,Math.floor(i/40)),q=Math.min(1,(i-40*n)/40);
  const at=2+n*2/3,turn=n===2?Math.PI/2:0,f=Math.min(1,q/.32);
  Object.assign(u,{sx:2,sy:1+n,x:n===2?3:2,y:Math.min(3,n+2),
    stepDuration:2/3,stepAt:at,locomotion:{at,entry:n>0,exit:n<2,index:n}});
  const start=n===0?.09:0,end=n===2?.09:0,length=1-(start+end)/2;
  const travel=q<start?q*q/(2*start*length):
    q>1-end?1-(1-q)**2/(2*end*length):(q-start/2)/length;
  return {field:true,moving:i<120,x:u.sx+(u.x-u.sx)*travel,y:u.sy+(u.y-u.sy)*travel,
    turn,yaw:turn*f*f*(3-2*f),travel,progress:q};
}

test('live 1.5x pace bounds launch, turn, contact and guard recoil on consecutive GLB samples',async()=>{
  const parts=['upper_arm','forearm','hand','shin','foot'];
  for(const id of ['B01','B13','B16','A02','A07','A09','A15','A17','M11','U06'])for(const guard of [false,true]){
    const row=await armature(id),nodes=row.external.polish.nodes;
    const {u,battle,strike}=fixture(id);
    Object.assign(u,{stepAt:null,locomotion:null,commands:guard?['guard']:[],actionIndex:0});
    let previous;
    for(let i=guard?96:-10;i<219;i++){
      const now=battle.elapsed=2+i/60;
      const p=guard?{field:true,x:3,y:3,yaw:Math.PI/2,moving:false}:
        i<0?{field:true,x:2,y:1,yaw:0,moving:false}:routeSample(u,i);
      // First contact is immediate. Repeated attacks have a windup,
      // while guard intercepts remain reactive throughout.
      if(i>=120){
        const k=Math.floor((i-120)/36),at=4+k*.60;
        u.strike={...strike,at,tx:4,ty:3,take:k,beat:k,interval:k?.60:undefined,result:guard?'intercept':'hit'};
        u.windup=!guard&&now-at>.45?{at:at+.45,duration:.15,tx:4,ty:3}:null;
      }
      row.g.position.set(p.x,0,p.y);row.g.rotation.y=p.yaw;
      const motion=selectEliteMotion(u,p,now,battle,row.external.durations);
      applyPolishedPose(T,row,u,p,now,battle,motion,{});
      const label=id+' '+(guard?'guard':'route')+' frame '+i;
      if(i>=120&&(i-120)%36===0)assert.equal(row.g.userData.unitArt.motionPolish.phase,'impact',label);
      const sample={};
      for(const side of ['left_','right_'])for(const part of parts){
        const key=side+part,bone=nodes.get(key);
        const joint=sample[key]={q:bone.quaternion.clone(),v:bone.getWorldPosition(new T.Vector3())};
        if(!previous)continue;
        const delta=joint.v.distanceTo(previous[key].v);
        const angle=joint.q.angleTo(previous[key].q);
        if(part==='foot')assert.ok(delta<(p.moving ? .083 : .07),label+' '+key);
        else if(part==='shin'){
          if(p.moving)assert.ok(angle<(i<40 ? .44 : .35),label+' '+key);
        }else{
          assert.ok(angle<(p.moving ? .40 : .66),label+' '+key);
          if(part==='hand'&&i>=120&&i<124)assert.ok(delta<.20,label+' wrist travel');
        }
      }
      previous=sample;
    }
  }
});
