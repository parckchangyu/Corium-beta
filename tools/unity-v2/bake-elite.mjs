// Rebuild checked-in offline motion samples with Node 22+ and the unpacked
// approved player's assets/three folder. No browser, GPU, textures or new art.
// node tools/unity-v2/bake-elite.mjs /path/to/player/assets/three
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
import {finishArms} from './arm-continuity.mjs';

const root=new URL('../../',import.meta.url);
const load=name=>import(pathToFileURL(resolve(process.argv[2],name)));
const T=await load('three.module.min.js');
const {GLTFLoader}=await load('examples/jsm/loaders/GLTFLoader.js');
const {makePoseRig,applyPolishedPose,motionMemory}=await load('union-action-polish.js');
const {isolateFootWeights}=await load('elite-performance.js');
const {basicRange}=await load('basic-attacks.js');
const {SKILL_POSES}=await load('combat-choreography.js');
const assets=new URL('unity/Corium/Assets/',root);
const lobby={},game=readFileSync(new URL('WebGLTemplates/Corium/CoriumGame.js',assets),'utf8');
runInNewContext(game.replace(/skills:FieldAbilities\.activeList\(u\)\.filter[^\n]+/,'skills:FieldAbilities.activeList(u).map(s=>s.id)'),lobby);
const roster=JSON.parse(lobby.CoriumGame.Lobby()).units;
const original=JSON.parse(readFileSync(resolve(process.argv[2],'unit-art-v1313.json'),'utf8')).units;
const bones='pelvis chest head right_upper_arm right_forearm right_hand left_upper_arm left_forearm left_hand right_thigh right_shin right_foot left_thigh left_shin left_foot'.split(' ');
const loader=new GLTFLoader();
async function rig(id){
  const folder=id[0]==='M'?'monarch':'roster-v4';
  const bytes=readFileSync(new URL('source-assets/three/'+folder+'/'+id+'.glb',root));
  const size=bytes.readUInt32LE(12),json=JSON.parse(bytes.subarray(20,20+size));
  delete json.textures;delete json.images;delete json.samplers;
  json.materials=json.materials.map(()=>({}));
  bytes.write(JSON.stringify(json).padEnd(size,' '),20,size);
  const {scene,animations}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
  const body=new T.Group(),g=new T.Group();
  g.scale.setScalar(.96);g.userData.unitArt={};g.add(body);body.add(scene);
  scene.traverse(m=>{if(m.isSkinnedMesh)isolateFootWeights(m.geometry,id)});
  const polish=makePoseRig(T,scene,new Map(animations.map(c=>[c.name,c])),id);
  return {body,g,external:{polish,durations:Object.fromEntries(animations.map(c=>[c.name,c.duration]))}};
}
// A 51-byte frame. Signed square-root quantization preserves the sub-degree
// breathing, eye-line and wrist accents near rest. Store log rotations so
// near-180 degree swings cannot suffer from a poorly conditioned omitted W.
function encode(out,rig){
  for(const name of bones){
    const q=rig.nodes.get(name).quaternion;
    const r=Math.hypot(q.x,q.y,q.z);
    const f=r>1e-10?Math.sign(q.w||1)*Math.atan2(r,Math.abs(q.w))*2/(r*Math.PI):0;
    for(const n of [q.x*f,q.y*f,q.z*f]){
      assert(Number.isFinite(n)&&Math.abs(n)<=1.00001);
      out.push(Math.round(127*Math.sign(n)*Math.sqrt(Math.abs(n))));
    }
  }
  for(const n of rig.nodes.get('pelvis').position.toArray()){
    assert(Number.isFinite(n)&&Math.abs(n)<3);
    const k=Math.round(n*10000);out.push(k&255,k>>8);
  }
}
for(const prefix of process.argv[3]||'UBAM'){
  const stream=[];
  const text=s=>stream.push(s.length,...Buffer.from(s));
  text('EM2');
  for(const spec of roster.filter(u=>u.id.startsWith(prefix))){
    const {id,role,hp,faction}=spec;
    const row=await rig(id),{polish:r,durations:d}=row.external;
    text(id);const header=stream.length;stream.push(0);
    function clip(key,name,count,seconds,extra={},skillId){
      text(key);stream.push(count);stream[header]++;
      Object.assign(r,{memory:motionMemory(),time:null,key:null,transition:null,stepBlend:null});
      const u={id,role,side:0,hp,curhp:hp,live:true,deployment:2,x:2,y:3,entryAt:0,rng:basicRange(id),faction,...extra};
      const battle={phase:'action',captains:[u],troops:[],shots:[],skillCues:[],passiveCues:[],site:[0,2],teams:[faction,'union'],left:8};
      const terminal=name==='death'||name==='retreat'?{name,at:2}:null;
      for(let i=0;i<count;i++){
        const f=i/(count-1),age=seconds*f,now=battle.elapsed=2+age;
        const p={x:2,y:3,field:true,yaw:0};
        if(name==='walk')Object.assign(p,{moving:true,travel:f,progress:f,y:2+f});
        const m={name,time:Math.min(d[name]-.00001,(skillId||name==='hit'||name==='walk')?d[name]*f:age)};
        if(skillId)Object.assign(m,{skillId,startedAt:2,effect:name==='dodge'?'evade':undefined});
        applyPolishedPose(T,row,u,p,now,battle,m,{terminal});
        encode(stream,r);
      }
    }
    clip('idle','idle',65,10);
    clip('walk','walk',19,.42,{sx:2,sy:2,stepAt:2,stepDuration:.42,locomotion:{at:2,entry:true,exit:true,index:1}});
    clip('guard','guard',8,.36,{commands:['guard'],actionIndex:0});
    for(let n=0;n<6;n++){
      const strike={at:2,take:n,beat:n,sx:2,sy:3,tx:2,ty:3+basicRange(id),result:'hit',duration:.30};
      clip('wind'+n,'idle',6,.18,{windup:{at:2,duration:.18},strike:n?{...strike,at:1,take:n-1,beat:n-1}:undefined});
      clip('attack'+n,'attack',11,.38,{strike});
    }
    clip('critical','critical',12,.516,{strike:{at:2,take:0,beat:0,sx:2,sy:3,tx:2,ty:4,result:'predicted',duration:.30}});
    for(const [result,span] of Object.entries({hit:.295,graze:.225,intercept:.16,predicted:.46})){
      clip(result,'hit',9,span,{impact:{at:2,sx:2,sy:4,x:2,y:3,result,take:0}});
    }
    // Keep the generic energy release as well as the former faction cues.
    clip('cast','cast',8,.42);
    clip('skill','skill',13,.62);
    const old=original.find(x=>x.id===id)?.skills??['FM01','FM02','FM03','FM04','FM05','SM01','SM02'];
    for(const skill of new Set([...spec.skills,...old])){
      if(!SKILL_POSES[skill]||skill==='C09')continue;
      clip('cast'+skill,'cast',8,.42,{},skill);
      clip('skill'+skill,'skill',13,.62,{},skill);
    }
    clip('dodge','dodge',12,.36,{},'C09');
    clip('death','death',18,.80,{live:false,curhp:0});
    clip('deploy','deploy',15,.7,{entryAt:2});
    clip('retreat','retreat',12,.58);
    clip('heal','heal',8,.4);
    assert(stream[header]>=27,id+' '+spec.skills);
  }
  const file=new URL('Corium/Actors/Resources/Corium/EliteMotion'+prefix+'.bytes',assets);
  writeFileSync(file,finishArms(Buffer.from(stream)));
  console.log(prefix,stream.length);
}
