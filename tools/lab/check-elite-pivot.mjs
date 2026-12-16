// From the repository root, pass the same unpacked Three.js directory as
// check-elite-gait.mjs. Exercise the actual skinned soles and combat clock.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {basicRange} from '../../dist/territos/v17/basic-attacks.js';
import {selectEliteMotion} from '../../dist/territos/v17/elite-motion-events.js';
import {isolateFootWeights} from '../../dist/territos/v17/elite-performance.js';
import {ROSTER_MOTION,makePoseRig,motionMemory,applyPolishedPose} from '../../dist/territos/v17/union-action-polish.js';

const moduleAt=path=>import(pathToFileURL(resolve(process.argv[2]||'node_modules/three',path)));
const T=await moduleAt('build/three.module.js');
const {GLTFLoader}=await moduleAt('examples/jsm/loaders/GLTFLoader.js');
const loader=new GLTFLoader(),v=new T.Vector3();
const position=vm.runInNewContext(await readFile('dist/territos/v17/combat-art.js','utf8')+'\nCombatArt.position');

async function actor(id){
 const folder=id[0]==='M'?'monarch':'roster-v4';
 const bytes=await readFile('source-assets/three/'+folder+'/'+id+'.glb');
 // Omit textures only. Keep the original animation curves and skin data.
 const size=bytes.readUInt32LE(12),json=JSON.parse(bytes.subarray(20,20+size));
 delete json.textures;delete json.images;delete json.samplers;
 json.materials=json.materials.map(()=>({}));
 bytes.write(JSON.stringify(json).padEnd(size,' '),20,size);
 const {scene,animations}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
 const body=new T.Group(),g=new T.Group();
 g.scale.setScalar(.96);g.userData.unitArt={};g.add(body);body.add(scene);
 scene.traverse(m=>{if(m.isSkinnedMesh)isolateFootWeights(m.geometry,id)});
 const clips=new Map(animations.map(c=>[c.name,c]));
 const durations=Object.fromEntries(animations.map(c=>[c.name,c.duration]));
 const polish=makePoseRig(T,scene,clips,id);
 const row={body,g,external:{polish,durations}};
 const {mesh}=polish.feet[0],{position:p,skinIndex:j,skinWeight:w}=mesh.geometry.attributes;
 // Independent measurement, not the runtime's support-point cache.
 const soles=['right_foot','left_foot'].map(name=>{
   const foot=mesh.skeleton.bones.findIndex(b=>b.name===name);
   const points=[];
   for(let i=0;i<p.count;i++)for(let k=i*4;k<i*4+4;k++){
     if(j.array[k]===foot&&w.array[k]>.85)points.push(i);
   }
   const floor=Math.min(...points.map(i=>p.getY(i)));
   const patch=points.filter(i=>p.getY(i)<floor+.012);
   assert.ok(patch.length,id+' '+name);
   return ()=>{
     let x=0,y=Infinity,z=0;
     for(const i of patch){
       mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld);
       x+=v.x;z+=v.z;y=Math.min(v.y,y);
     }
     return new T.Vector3(x/patch.length,y,z/patch.length);
   };
 });
 const rng=basicRange(id),melee=rng===1;
 const reset=()=>Object.assign(polish,{memory:motionMemory(),transition:null,stepBlend:null,key:null,time:null});
 const grip=()=>['chest','head','left_hand','right_hand'].map(k=>polish.nodes.get(k).getWorldQuaternion(new T.Quaternion()));
 return yaw=>{
   const u={id,live:true,rng,curhp:500,side:0,deployment:1,serial:1,entryAt:-10,sx:2,x:2,sy:1,y:2,
     stepAt:1.5,stepDuration:.5,locomotion:{at:1.5,entry:false,exit:false,index:0},motion:{status:'done'}};
   const battle={phase:'action',captains:[u],economy:{tactics:{predicted:2}}};
   const pose=(i,field=true)=>{
     const time=2+i/60;
     if(i===0)u.strike={at:2,sx:2,sy:2,tx:2+Math.sin(yaw)*rng,ty:2+Math.cos(yaw)*rng,melee,
       duration:melee?.31:.26,beat:0,take:0,result:'hit',interval:null};
     const step={...position(u,time),field};
     if(i<0)step.turn=0;
     g.position.z=step.y;g.rotation.y=i<0?0:yaw;
     const motion=selectEliteMotion(u,step,time,battle,durations,{});
     assert.ok(applyPolishedPose(T,row,u,step,time,battle,motion,{}),id);
     if(i===0)assert.equal(motion.name,'attack',id);
     return soles.map(sample=>sample());
   };
   reset();
   let previous;
   for(let i=-13;i<0;i++)previous=pose(i);
   const result={id,yaw,first:0,other:0,settle:0,ground:0};
   for(let i=0;i<=14;i++){
     const feet=pose(i),dist=feet.map((v,k)=>v.distanceTo(previous[k]));
     if(!i){result.first=Math.min(...dist);result.other=Math.max(...dist)}
     else result.settle=Math.max(result.settle,Math.min(...dist));
     result.ground=Math.max(result.ground,Math.abs(Math.min(...feet.map(v=>v.y))));
     assert.ok(feet[0].distanceTo(feet[1])>.09,id+' boots');
     previous=feet;
   }
   // A direct seek to impact with and without the arriving footwork
   // must leave the attacker's gaze and both world-space grips untouched.
   reset();pose(0);
   const held=grip();
   reset();pose(0,false);
   grip().forEach((q,i)=>assert.ok(1-Math.abs(q.dot(held[i]))<1e-10,id+' grip '+i));
   const why=JSON.stringify(result);
   assert.ok(result.first<.15&&result.other<.46&&result.settle<.10&&result.ground<.012,why);
   return result;
 };
}

const results=[],ids=Object.keys(ROSTER_MOTION);
assert.equal(ids.length,80);
const angles=[0,90,-90,135,-135,180,-180];
for(const id of ids){
 const pose=await actor(id);
 for(const angle of angles)results.push({...pose(angle*Math.PI/180),angle});
}
for(const angle of angles){
 const subset=results.filter(s=>s.angle===angle);
 const stats={angle,models:subset.length};
 for(const key of ['first','other','settle','ground']){
   const values=subset.map(r=>r[key]).sort((a,b)=>a-b);
   stats[key]={median:(values[39]+values[40])/2,max:values.at(-1)};
 }
 console.log(JSON.stringify(stats));
}
