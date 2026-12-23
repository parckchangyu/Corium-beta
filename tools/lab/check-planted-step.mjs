// Lower-body regression study. From the repository root, with the unpacked
// three@0.180.0 used by the Pages builder (no network, browser or changes on disk):
//   export CORIUM_THREE_DIR=/path/to/three/package
//   node tools/lab/check-planted-step.mjs
//   node tools/lab/check-planted-step.mjs --bank
// Optional readout for the same inputs and a trusted historical solver:
//   git show dba43a4:dist/territos/v17/walk-cycle.js > /tmp/walk-1550.mjs
//   node tools/lab/check-planted-step.mjs /tmp/walk-1550.mjs
// Current runs enforce tolerances. Historical runs report without enforcing them.
// Measurements track the fitted sole edges and joints, before whole-model
// grounding or clip blending. Distances are in tiles for drift, local rig
// units for widths and IK error. Each time sample starts with fresh pose memory.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {isolateFootWeights} from '../../dist/territos/v17/elite-performance.js';
import {ROSTER_MOTION,makePoseRig,planMotion,motionMemory} from '../../dist/territos/v17/union-action-polish.js';
import {selectEliteMotion} from '../../dist/territos/v17/elite-motion-events.js';
import {basicRange} from '../../dist/territos/v17/basic-attacks.js';
import * as current from '../../dist/territos/v17/walk-cycle.js';

const vendor=process.env.CORIUM_THREE_DIR||'node_modules/three';
const moduleAt=path=>import(pathToFileURL(resolve(vendor,path)));
const T=await moduleAt('build/three.module.js');
const {GLTFLoader}=await moduleAt('examples/jsm/loaders/GLTFLoader.js');
const loader=new GLTFLoader();
const args=process.argv.slice(2);
const slope=args.includes('--bank')?.10:0;
const [prior]=args.filter(x=>x!=='--bank');
const solver=prior?await import(pathToFileURL(resolve(prior))):current;
const position=vm.runInNewContext(readFileSync('dist/territos/v17/combat-art.js','utf8')+'\nCombatArt.position');

async function load(id){
 const folder=id[0]==='M'?'monarch':'roster-v4';
 const bytes=readFileSync('source-assets/three/'+folder+'/'+id+'.glb');
 // As in check-elite-gait, only omit texture decoding in Node.
 const size=bytes.readUInt32LE(12),json=JSON.parse(bytes.subarray(20,20+size));
 delete json.textures;delete json.images;delete json.samplers;
 json.materials=json.materials.map(()=>({}));
 bytes.write(JSON.stringify(json).padEnd(size,' '),20,size);
 const {scene}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
 scene.traverse(m=>{if(m.isSkinnedMesh)isolateFootWeights(m.geometry,id)});
 return makePoseRig(T,scene,new Map(),id);
}
const {atan2,sin,cos,PI,hypot,abs,max}=Math;
const scale=.96*1.115;
const scene={phase:'action'};
const durations={idle:2.4,walk:.6,skill:.62,cast:.42,hit:.24};
const quat=new T.Quaternion(),v=new T.Vector3();
function probe(r,deg,duration,f,{diag=false,entry=true,exit=true,passing=false,reverse=false}){
 const id=r.id,u={id,passing,live:true,deployment:4,side:0,rng:basicRange(id),sx:2,sy:2,x:diag?3:2,y:3,stepAt:1,stepDuration:duration,locomotion:{at:1,index:2,entry,exit}};
 const progress=f===1?.999999:f;
 const now=1+progress*duration;
 const p=position(u,now),origin=atan2(u.x-u.sx,u.y-u.sy)-deg*PI/180;
 const arc=atan2(u.x-p.x,u.y-p.y)-origin,t=Math.min(1,p.progress/.32);
 p.turn=atan2(sin(arc),cos(arc));p.yaw=origin+p.turn*t*t*(3-2*t);p.field=true;
 if(reverse){p.backStep=true;p.yaw=PI;}
 const motion=selectEliteMotion(u,p,now,scene,durations,{});
 const plan=planMotion(id,u,p,now,scene,motion,durations,motionMemory());
 const hip=r.nodes.get('pelvis');
 let g=plan.gait;
 assert.ok(g,id+' missing walking pose');
 if(prior){
   // Hold the body pose, route and load fixed while changing stride and IK.
   const copy={delivery:plan.delivery,temperament:plan.temperament,stride:plan.stride};
   const seed=Number(id.slice(1))*7+u.deployment*11+id.charCodeAt(0);
   solver.stridePose(copy,u,p,progress,now,seed,false,0,()=>{});
   for(const key of ['push','compression','nearYaw','lift'])copy.gait[key]=g[key];
   g=copy.gait;
 }
 hip.position.copy(r.rest.get('pelvis').p);hip.position.x+=plan.shift[0];hip.position.z+=plan.shift[1];
 hip.quaternion.setFromEuler(r.euler.set(...plan.offsets.pelvis.map(x=>x*PI/180),'XYZ'));
 const c=cos(p.yaw),s=sin(p.yaw);
 const relief=slope?(x,z)=>slope*(c*x+s*z):null;
 solver.placeFeet(T,r,g,scale,relief);
 const legs=[r.walk.right,r.walk.left];
 const data=legs.map(l=>{
   const q=quat.copy(hip.quaternion);
   const top=v.copy(l.thigh.position).applyQuaternion(q).add(hip.position);
   const joint=l.shin.position.clone().applyQuaternion(q.multiply(l.thigh.quaternion)).add(top);
   const ankle=l.foot.position.clone().applyQuaternion(q.multiply(l.shin.quaternion)).add(joint);
   const err=ankle.distanceTo(l.goal);
   q.multiply(l.foot.quaternion);
   const contact=(z)=>new T.Vector3(l.offset,-l.h,z).applyQuaternion(q).add(ankle);
   const mid=contact(.5*(l.toe+l.heel)),heel=contact(l.heel),toe=contact(l.toe);
   const y0=Math.min(...[heel,toe].map(pt=>pt.y-(relief?.(pt.x,pt.z)||0)));
   const toWorld=v=>[p.x+scale*(c*v.x+s*v.z),p.y+scale*(-s*v.x+c*v.z)];
   return {x:mid.x,ankle:ankle.x,knee:joint.x,err,mid:toWorld(mid),heel:toWorld(heel),toe:toWorld(toe),y0};
 });
 if(g.lead<0)data.reverse();
 return {...p,hip:hip.position.y,lead:g.lead,beats:g.beats,front:data[0],rear:data[1]};
}

const summary={};
const dist=(a,b)=>hypot(a[0]-b[0],a[1]-b[1]);
function stat(name,value,path){
 if(!Number.isFinite(value))throw Error(name);
 const record=summary[name]??={n:0,total:0,lo:Infinity,hi:-Infinity,zero:0};
 record.n++;record.total+=value;record.zero+=value<=0?1:0;
 if(value<record.lo){record.lo=value;record.min=path}
 if(value>record.hi){record.hi=value;record.max=path}
}
const ids=Object.keys(ROSTER_MOTION);
assert.equal(ids.length,80);
for(const id of ids){
 const r=await load(id);
 for(const [degrees,o] of [[0,{}],[45,{}],[-45,{}],[90,{}],[-90,{}],[135,{}],[-135,{}],[180,{}],[-180,{}],
  [0,{entry:false,exit:false}],[135,{entry:false,exit:false}],[-135,{entry:false,exit:false}],
  [0,{passing:true,entry:false,exit:false}],[0,{reverse:true,entry:false,exit:false}],
  [0,{diag:true}],[135,{diag:true}],[-135,{diag:true}]]){
  const duration=o.diag?.31:.5;
  const loc=o.reverse?'back':o.passing?'passing':o.diag?'diag':o.entry===false?'start':degrees?'corner':'linear';
  const caseid=id+'/'+loc+'/'+degrees;
  let at,heel,flat,trail,plant,prev;
  for(let k=0;k<=50;k++){
    const t=k/50,path=caseid+'/'+t;
    const pose=probe(r,degrees,duration,t,o),{front:a,rear:b,hip,lead,travel:f,beats}=pose;
    for(const [leg,sign] of [[a,-lead],[b,lead]]){
      stat('midline',sign*leg.x,path);
      stat('ankle',sign*leg.ankle,path);
      stat('knee',sign*leg.knee,path);
      stat('jointErr',leg.err,path);
      stat('soleMinY',leg.y0,path);
    }
    stat('separation',lead*(b.x-a.x),path);
    stat('height',hip,path);
    if(prev){
      stat('hipDelta',abs(prev.hip-hip),path);
      stat('legDelta',max(dist(prev.front.mid,a.mid),dist(prev.rear.mid,b.mid)),path);
    }
    if(f>=beats.front-1e-9&&f<=beats.front+.16){
      at??=a.mid;heel??=a.heel;
      stat('frontDrift/'+loc,dist(at,a.mid),path);
      stat('heelDrift/'+loc,dist(heel,a.heel),path);
    }
    if(f>=beats.front+.11&&f<=beats.front+.205){
      flat??=a.mid;stat('flatDrift/'+loc,dist(flat,a.mid),path);
    }
    if(f>=beats.rear-1e-9&&f<=beats.rear+.16){
      plant??=b.mid;stat('endDrift/'+loc,dist(plant,b.mid),path);
    }
    if(f<.053){trail??=b.toe;stat('trailDrift/'+loc,dist(trail,b.toe),path)}
    prev=pose;
  }
 }
}
console.log('Solver',prior||'current','slope',slope);
console.log('metric mean minimum maximum nonpositive/count minCase maxCase');
for(const [k,row] of Object.entries(summary)){
 const {n,total,lo,hi,min,max,zero}=row;
 console.log(k,+(total/n).toFixed(6),+lo.toFixed(6),+hi.toFixed(6),zero+'/'+n,min,max);
}
if(!prior){
 assert.equal(summary.ankle.n,80*17*51*2);
 for(const key of ['ankle','midline','knee'])assert.equal(summary[key].zero,0,key+' crossing');
 assert.ok(summary.separation.lo>.10,'sole clearance');
 assert.ok(summary.jointErr.hi<1e-6,'ankle reach');
 assert.ok(summary.soleMinY.lo>-.001,'sole below grade');
 assert.ok(summary['heelDrift/corner'].hi<.025,'corner heel contact');
 assert.ok(summary['heelDrift/passing'].hi<.004,'lane heel contact');
 assert.ok(summary['endDrift/back'].hi<.065,'backward brake');
 assert.ok(summary.legDelta.hi<.11,'swing displacement');
}
