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
