import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {inspectGlb} from '../tools/art/elite-glb-registry.mjs';
import {isolateFootWeights} from '../dist/territos/v17/elite-performance.js';
import {poseCrew} from '../dist/territos/v17/crew-motion.js';

const mounts={'T-union':[.946,-.222],'T-black_comet':[1.035,-.253],'T-astra':[.907,-.223]};
const ids=Object.keys(mounts);
// Apply the same local Euler order as Object3D without a WebGL dependency.
function vector(x=0,y=0,z=0){
 return {x,y,z,order:'XYZ',
   set(x,y,z,order='XYZ'){Object.assign(this,{x,y,z,order});return this},
   add(v){this.x+=v.x;this.y+=v.y;this.z+=v.z;return this},
   applyEuler(r){
     for(let i=2;i>=0;i--){
       const axis=r.order[i],angle=r[axis.toLowerCase()];
       if(!angle)continue;
       const a=axis==='X'?'y':axis==='Y'?'z':'x',b=axis==='X'?'z':axis==='Y'?'x':'y';
       const c=Math.cos(angle),s=Math.sin(angle),t=this[a]*c-this[b]*s;
       this[b]=this[a]*s+this[b]*c;this[a]=t;
     }
     return this;
   }};
}
function world(bone,x=0,y=0,z=0){
 const p=vector(x,y,z);
 for(let b=bone;b;b=b.parent)p.applyEuler(b.rotation).add(b.position);
 return [p.x,p.y,p.z];
}
function crew(id){
 const bytes=readFileSync('source-assets/three/roster-v4/'+id+'.glb');
 const {json}=inspectGlb(bytes),bin=28+bytes.readUInt32LE(12);
 const body={position:vector(),rotation:vector()};
 const nodes=json.nodes.map(n=>({position:vector(...(n.translation||[])),rotation:vector(),parent:body}));
 json.nodes.forEach((n,i)=>n.children?.forEach(j=>nodes[j].parent=nodes[i]));
 const skin=json.skins[0].joints;
 const joints=new Map(skin.map(i=>[json.nodes[i].name,nodes[i]]));
 const mesh=json.meshes[0].primitives[0];
 const read=index=>{
   const a=json.accessors[index],v=json.bufferViews[a.bufferView];
   const Type=a.componentType===5123?Uint16Array:Float32Array;
   const size={SCALAR:1,VEC3:3,VEC4:4}[a.type];
   const array=new Type(bytes.buffer,bytes.byteOffset+bin+(v.byteOffset||0)+(a.byteOffset||0),a.count*size);
   return {array,count:a.count,getX:i=>array[i*3],getY:i=>array[i*3+1],getZ:i=>array[i*3+2]};
 };
 // Sample the bottom of each actual sole, excluding tools and blended cuffs.
 const [position,skinIndex,skinWeight]=['POSITION','JOINTS_0','WEIGHTS_0'].map(k=>read(mesh.attributes[k]));
 isolateFootWeights({index:read(mesh.indices),attributes:{position,skinIndex,skinWeight}});
 const pos=position.array,bones=skinIndex.array,weights=skinWeight.array;
 const rest=skin.map(i=>world(nodes[i]));
 const feet=['left_foot','right_foot'].map(name=>{
   const bone=joints.get(name),sole=[];
   for(let i=0;i<pos.length;i+=3){
     const k=i/3*4;
     if(pos[i+1]<.04&&nodes[skin[bones[k]]]===bone&&weights[k]>.95)sole.push(i);
   }
   assert.ok(sole.length>40,id);
   const bind=world(bone);
   const center=bind.map((v,j)=>sole.reduce((sum,i)=>sum+pos[i+j],0)/sole.length-v);
   return matrix=>{
     let floor=Infinity;
     for(const i of sole){
       let y=0;
       for(let k=i/3*4;k<i/3*4+4;k++){
         const m=matrix[bones[k]];
         y+=weights[k]*(m[0]*pos[i]+m[1]*pos[i+1]+m[2]*pos[i+2]+m[3]);
       }
       floor=Math.min(floor,y);
     }
     return {ankle:world(bone),center:world(bone,...center),floor};
   };
 });
 const cargo={position:vector(),rotation:vector()};
 const row={art:{u:{id}},g:{userData:{unitArt:{}}},body,cargo,
   external:{joints,scene:{},durations:{walk:.6,idle:2.4,hit:.3,heal:.8,death:.7}}};
 return (travel,options={},reduced=false,gap=0,footRelief,plane=footRelief)=>{
   const u=Object.freeze({serial:0,ix:0,iy:0,stepAt:2,stepDuration:.72,...options});
   const time=u.stepAt+travel*u.stepDuration+gap;
   body.position.set(0,0,0);body.rotation.set(0,0,0);
   // The mixer may leave unchanged keys alone, including after a scrub.
   let clip,phase;
   poseCrew(row,u,Object.freeze({moving:travel<1,travel,footRelief}),time,reduced,null,(_,name,t)=>{
     clip=name;phase=t/row.external.durations.walk;
   });
   // For a planar grade, signed height is affine in each bone space.
   const height=([x,y,z])=>y-(plane&&!reduced?plane(x,z):0);
   const matrix=skin.map((index,j)=>{
     const n=nodes[index],h=height(world(n)),[x,y,z]=rest[j];
     const a=height(world(n,1,0,0))-h,b=height(world(n,0,1,0))-h,c=height(world(n,0,0,1))-h;
     return [a,b,c,h-a*x-b*y-c*z];
   });
   const [l,r]=feet.map(sample=>sample(matrix));
   if(cargo.visible&&!reduced&&(clip==='walk'||clip==='heal')){
     const [h,z]=mounts[id],point=cargo.position;
     const socket=world(joints.get('chest'),u.carry>=20?-.056:0,h-.64,z);
     const ore=world(body,point.x,point.y,point.z);
     assert.ok(Math.hypot(...socket.map((v,i)=>v-ore[i]))<1e-6,id);
   }
   return {clip,phase,l,r,tool:joints.get('right_upper_arm').rotation.x,head:world(joints.get('head')),arm:world(joints.get('left_hand')),
     ore:[cargo.visible,cargo.position.x,cargo.position.y,cargo.position.z]};
 };
}
const range=a=>Math.max(...a)-Math.min(...a);
test('Fitted crew boots alternate in narrow lanes with a level gaze and a planted sole',()=>{
 for(const id of ids){
   const sample=crew(id);
   for(const carry of [0,10,20]){
     const frames=Array.from({length:60},(_,i)=>sample(i/60,{carry}));
     assert.ok(range(frames.map(f=>f.head[0]))<.020,id);
     assert.ok(range(frames.map(f=>f.head[1]))<.028,id);
     for(const {l,r,ore} of frames){
       assert.equal(ore[0],!!carry);
       assert.ok(Math.abs(Math.min(l.floor,r.floor))<.006,id);
       assert.ok(l.ankle[0]-r.ankle[0]<.24&&l.ankle[0]>0&&r.ankle[0]<0,id);
     }
     for(const foot of ['l','r']){
       assert.ok(range(frames.map(f=>f[foot].ankle[2]))>.35,id);
       assert.ok(Math.max(...frames.map(f=>f[foot].floor))>.055,id);
     }
     assert.ok(frames[10].arm[2]>frames[30].arm[2]&&frames[10].l.ankle[2]<frames[30].l.ankle[2]);
     // Mid-stance, the foot counters the actual board displacement.
     const planted=frames.slice(18,23).map(({r},i)=>i/60+.61*.70*r.ankle[2]);
     assert.ok(range(planted)<.005,id);
   }
 }
});
test('Turning, hauling, receiving a hit and scrubbing leave the travel clock intact',()=>{
 for(const id of ids){
   const sample=crew(id),u={carry:20},a=sample(.35,u);
   assert.deepEqual(sample(.35,{...u,stepAt:8.65}),a);
   assert.deepEqual(sample(1,u,false,.025),sample(0,{...u,ix:1,stepAt:2.75}));
   for(const cue of [{impact:{at:2.21,result:'hit',sx:1,sy:2,take:2}},{healedAt:2.1}]){
     const b=sample(.35,{...u,...cue});
     assert.equal(b.ore[0],true);
     // Impacts can displace the whole body but must not interrupt a leg.
     for(const foot of ['l','r'])assert.ok(Math.abs(b[foot].floor-a[foot].floor)<1e-7);
     for(let i=0;i<3;i++)assert.ok(Math.abs((a.l.ankle[i]-a.r.ankle[i])-(b.l.ankle[i]-b.r.ankle[i]))<1e-10);
   }
   const rest=sample(.42,u,true);
   assert.equal(rest.clip,'idle');
   assert.deepEqual(sample(.35,u),a);
   assert.deepEqual(sample(.88,u,true),rest);
 }
});

test('Consecutive berths separate the opening trio, even across corners and repeated draws',()=>{
 const sample=crew('T-union');
 for(const site of [0,1,2,3]){
   const trio=[0,1,2].map(serial=>{
     const fixed=site<2?7:0,n=2+serial;
     return {serial,ix:site%2?fixed:n,iy:site%2?n:fixed};
   });
   for(const travel of [0,.02,.17,.32,.54,.72,.96]){
     const phases=trio.map(u=>sample(travel,u).phase);
     for(let i=0;i<3;i++){
       const delta=Math.abs(phases[i]-phases[(i+1)%3]);
       assert.ok(Math.min(delta,1-delta)>(travel>.22&&travel<.78?.12:.018));
     }
   }
   for(const u of trio){
     const turn=sample(1,u,false,.025);
     const fresh={...u,ix:u.ix+(site%2===0?0:site===1?-1:1),iy:u.iy+(site%2?0:site===0?-1:1)};
     assert.deepEqual(sample(0,fresh),turn);
     assert.deepEqual(sample(1,u,false,.025),turn);
   }
 }
});

test('The last support pose stays near the resting and mining stances on either foot',()=>{
 const jump=(a,b)=>Math.max(...['l','r'].map(k=>
   Math.hypot(...a[k].center.map((v,i)=>v-b[k].center[i]))));
 for(const id of ids){
   const sample=crew(id);
   for(const serial of [0,1,2])for(const iy of [6,7]){
     const u={serial,ix:serial+2,iy};
     const rest=sample(1,u,false,.051);
     const hold=sample(1,u,false,.049);
     assert.ok(jump(hold,rest)<.20,id);
     assert.ok(jump(sample(0,u),rest)<.20,id);
     const dig=sample(1,{...u,mode:'mining',progress:0,variant:serial+1},false,.049);
     assert.ok(jump(hold,dig)<.23,id);
   }
 }
});

test('Each shifted mid-stance holds a world point, even under a heavy load',()=>{
 for(const id of ids){
   const sample=crew(id);
   for(const serial of [0,1,2]){
     const u={serial,ix:2+serial,iy:7,carry:20};
     let anchor,count=0;
     for(let i=0;i<=180;i++){
       const travel=i/180,frame=sample(travel,u,false,i===180?.01:0);
       const step=2*frame.phase;
       if(Math.abs(step-Math.round(step))>.10){anchor=null;continue}
       const foot=Math.round(step)%2?frame.r:frame.l;
       const z=travel+.61*.70*foot.ankle[2];
       anchor??=z;
       assert.ok(Math.abs(z-anchor)<.0001,id);
       assert.ok(Math.abs(foot.floor)<.006,id);
       count++;
     }
     assert.ok(count>=30,id);
   }
 }
});

test('Tool follow-through varies by equipment and load without moving the stride clock',()=>{
 const peaks=new Set();
 for(const id of ids){
   const sample=crew(id);
   const swings=[0,10,20].map(carry=>{
     const frames=Array.from({length:21},(_,i)=>sample(.16+i*.003,{carry}));
     const max=Math.max(...frames.map(f=>f.tool));
     return {peak:frames.findIndex(f=>f.tool===max),max,phase:frames[10].phase};
   });
   assert.equal(new Set(swings.map(s=>s.phase)).size,1);
   assert.ok(swings[0].peak<swings[1].peak&&swings[1].peak<swings[2].peak,id);
   assert.ok(swings[0].max>swings[1].max&&swings[1].max>swings[2].max,id);
   peaks.add(swings[0].peak);
 }
 assert.equal(peaks.size,3);
});

test('A planted boot follows ascending and descending grades, with no reduced-motion residue',()=>{
 for(const id of ids){
   const sample=crew(id),u={carry:20,serial:1};
   const base=sample(.35,u);
   for(const slope of [-.22,.22]){
     const ground=(x,z)=>slope*z;
     const error=correction=>Array.from({length:60},(_,i)=>{
       const f=sample(i/60,u,false,0,correction,ground);
       return Math.abs(Math.min(f.l.floor,f.r.floor));
     });
     const corrected=error(ground),flat=error(null),sum=a=>a.reduce((x,y)=>x+y);
     assert.ok(Math.max(...corrected)<Math.max(...flat),id);
     assert.ok(sum(corrected)<.5*sum(flat),id);
     assert.deepEqual(sample(.35,u),base);
     assert.deepEqual(sample(.35,u,true,0,()=>assert.fail('sampled terrain')),sample(.35,u,true));
   }
 }
});
