import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {PERFORMANCE,settleUpperBody,isolateFootWeights} from '../dist/territos/v17/elite-performance.js';
import {makePoseRig,applyPolishedPose,motionMemory} from '../dist/territos/v17/union-action-polish.js';
import {attackFitting,attackPose} from '../dist/territos/v17/armament.js';
import {basicRange} from '../dist/territos/v17/basic-attacks.js';

// Capture the local XYZ rotations from a single fresh pose. No renderer or
// vendor dependency is needed for the always-on timing and ownership checks.
function angles(id,plan,u,now=7,p={},yaw=0){
 const log={};
 const r={id,euler:{set(x,y,z){this.xyz=[x,y,z]}},delta:{setFromEuler:value=>value.xyz},
   nodes:{get:key=>({quaternion:{multiply(v){log[key]=v;return this},normalize(){}}})}};
 settleUpperBody(null,r,plan,u,p,now,{rotation:{y:yaw}});
 return log;
}
const event=Object.freeze({at:7,sx:4,sy:3,x:3,y:3,result:'hit'});
const u=Object.freeze({x:3,y:3,impact:event});
const hit=Object.freeze({name:'hit',reaction:'hit'});
const swing=(t,prep=false)=>({name:'attack',delivery:{attack:true,hand:-1,t,prep,kind:'shield',shot:false}});

test('inhalation, attack and recovery run on the clip clock without residual rotations',()=>{
 for(const id of Object.keys(PERFORMANCE)){
   for(const prep of [true,false]){
     assert.deepEqual(angles(id,swing(0,prep),u),{});
     assert.deepEqual(angles(id,swing(1,prep),u),{});
   }
   const load=angles(id,swing(.46,true),u);
   assert.equal(load.chest[0]===0,id.startsWith('M'),'servo rigs do not inhale');
   const push=angles(id,swing(.26),u),settle=angles(id,swing(.63),u);
   assert.ok(push.chest[0]>0&&settle.chest[0]<0,id);
   assert.deepEqual(Object.keys(push),['chest','head']);
   assert.deepEqual(angles(id,swing(.26),u,22),push);
 }
});

test('a resolved flank hit turns the near shoulder first and the head catches up in local space',()=>{
 const pulse=(t,a=0)=>angles('A03',hit,u,7+t*.295,{},a);
 const near=pulse(.135),far=pulse(.135,Math.PI);
 assert.equal(near.chest[1],-far.chest[1]);
 assert.equal(near.chest[2],-far.chest[2]);
 assert.ok(near.head[0]<0&&pulse(.39).head[0]>0);
 assert.equal(pulse(.135,Math.PI/2).chest[1],0);
 assert.deepEqual(pulse(.135),near);
 assert.deepEqual(pulse(-.01),{});assert.deepEqual(pulse(1.01),{});
 for(const [reaction,span] of [['intercept',.16],['graze',.225],['hit',.295],['predicted',.46]]){
   const v=Object.freeze({...u,impact:Object.freeze({...event,result:reaction})});
   const at=t=>angles('B12',{...hit,reaction},v,7+span*t);
   assert.ok(at(.15).chest.every(Number.isFinite));
   assert.deepEqual(at(1.001),{});
 }
});

test('guard, cast, forced travel and missed contacts keep their original authored poses',()=>{
 const attack=swing(.27);
 for(const p of [{moving:true},{backStep:true},{miss:{}},{forced:{}}])
   assert.deepEqual(angles('U13',attack,u,7,p),{});
 for(const item of [{forced:{}},{gait:{}},{relock:{}},{delivery:{...attack.delivery,skill:true}},{delivery:{...attack.delivery,brace:{}}}])
   assert.deepEqual(angles('U13',{...attack,...item},u),{});
 for(const id of ['U10','U12','U14','M12','A09']){
   const plan={delivery:{...attackFitting(id,2),attack:true,t:.24}};
   assert.deepEqual(Object.keys(angles(id,plan,u)),['chest','head'],id);
 }
});

// Mirror the lab's external Three.js package convention without introducing
// a runtime dependency into npm test. Set CORIUM_THREE_DIR to its root.
if(process.env.CORIUM_THREE_DIR){
 const T=await import(pathToFileURL(resolve(process.env.CORIUM_THREE_DIR,'build/three.module.js')));
 const {GLTFLoader}=await import(pathToFileURL(resolve(process.env.CORIUM_THREE_DIR,'examples/jsm/loaders/GLTFLoader.js')));
 test('seven approved barrel fits face the recorded target across six shots and four actor headings',async()=>{
   const loader=new GLTFLoader();
   // Independent hand-space samples from the approved meshes. No target
   // object is present in this scene, only the public shot coordinates.
   const axes={U04:[-.382,-.798,.467],U09:[-.195,-.917,.347],U13:[.035,-.999,-.039],
     U17:[.206,-.934,.290],B09:[-.250,-.806,.537],B10:[-.217,-.823,.525],B19:[-.269,-.940,.208]};
   const tips={U04:[-.102,-.18,.131],U09:[-.057,-.355,.138],U13:[.015,-.431,-.017],
     U17:[.039,-.177,.055],B09:[-.065,-.282,.175],B10:[-.027,-.178,.169],B19:[-.054,-.217,.092]};
   const heights=[.035,-.071,.085,-.024,.066,-.052];
   for(const [id,axis] of Object.entries(axes)){
     // As in check-elite-gait, only omit texture decoding in Node.
     const bytes=readFileSync('source-assets/three/roster-v4/'+id+'.glb');
     const size=bytes.readUInt32LE(12),json=JSON.parse(bytes.subarray(20,20+size));
     delete json.textures;delete json.images;delete json.samplers;
     json.materials=json.materials.map(()=>({}));
     bytes.write(JSON.stringify(json).padEnd(size,' '),20,size);
     const {scene,animations}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
     const body=new T.Group(),g=new T.Group();
     g.userData.unitArt={};g.scale.setScalar(1.115*.96);body.add(scene);g.add(body);
     scene.traverse(mesh=>{if(mesh.isSkinnedMesh)isolateFootWeights(mesh.geometry,id)});
     const clips=new Map(animations.map(c=>[c.name,c]));
     const durations=Object.fromEntries(animations.map(c=>[c.name,c.duration]));
     const rig=makePoseRig(T,scene,clips,id);
     const row={g,body,external:{polish:rig,durations}};
     const rng=basicRange(id);
     for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2])for(let take=0;take<6;take++){
       g.rotation.y=yaw;
       rig.time=null;rig.memory=motionMemory();rig.transition=rig.stepBlend=null;
       const strike=Object.freeze({sx:0,sy:0,tx:rng*Math.sin(yaw),ty:rng*Math.cos(yaw),at:2,
         beat:take,take,result:'hit',duration:.26});
       const actor=Object.freeze({id,hp:220,curhp:220,side:0,live:true,deployment:2,entryAt:0,x:0,y:0,rng,strike});
       const pose=()=>applyPolishedPose(T,row,actor,{field:true},2,{phase:'action',captains:[actor],skillCues:[]},{name:'attack',time:0},{});
       assert.ok(pose());
       const i=attackPose(id,2,take),{hand}=attackFitting(id,i);
       const joint=rig.nodes.get(hand<0?'right_hand':'left_hand');
       const dir=new T.Vector3(...(id==='B10'&&hand>0?[.215,-.841,.497]:axis)).normalize();
       dir.applyQuaternion(joint.getWorldQuaternion(new T.Quaternion()));
       const target=new T.Vector3(0,.467+heights[i],rng-.15).applyQuaternion(g.quaternion);
       const muzzle=joint.localToWorld(new T.Vector3(...(id==='B10'&&hand>0?[.033,-.179,.160]:tips[id])));
       const angle=dir.angleTo(target.sub(muzzle))*180/Math.PI;
       assert.ok(angle<3.1,id+' stance '+i+' drifted '+angle+' degrees');
       for(const [key,b] of rig.nodes){
         assert.ok(Math.abs(b.quaternion.length()-1)<1e-6);
         if(key.endsWith('hand')||key.endsWith('forearm'))assert.ok(b.position.equals(rig.rest.get(key).p));
       }
       const scratch=rig.sight,rotation=joint.quaternion.clone();
       pose();assert.equal(rig.sight,scratch);assert.ok(rotation.angleTo(joint.quaternion)<1e-6);
     }
   }
 });
}
