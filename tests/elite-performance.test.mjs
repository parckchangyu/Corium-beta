import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {PERFORMANCE} from '../dist/territos/v17/elite-performance.js';
import {ROSTER_MOTION,planMotion,motionMemory} from '../dist/territos/v17/union-action-polish.js';
import {COMMON_CLIPS} from '../dist/territos/v17/elite-motion-events.js';
import {drawStrike} from '../dist/territos/v17/strike-art.js';
import {drawSkill} from '../dist/territos/v17/skill-art.js';
import {actives} from '../tools/monarch/rules.mjs';
const ids=Object.keys(ROSTER_MOTION);
const d=Object.fromEntries(COMMON_CLIPS.map(k=>[k,1]));
class P{
 constructor(x,y,z){Object.assign(this,{x,y,z})}
 clone(){return new P(this.x,this.y,this.z)}
 lerp(p,t){for(const k of ['x','y','z'])this[k]+=(p[k]-this[k])*t;return this}
}
function trace(fn,settings={}){
 const ops=[];
 const add=(...args)=>ops.push(args);
 fn({particles:true,reduced:false,color:0x88eeff,point:(x,z,y)=>new P(x,y,z),pulse:add,spark:add,beam:add,
   ribbon:(p,...props)=>add(...[0,.25,.5,.75,1].map(p),...props),...settings});
 for(const v of ops.flat())for(const x of typeof v==='object'?Object.values(v):[v])assert(typeof x==='boolean'||Number.isFinite(x));
 return JSON.stringify(ops);
}
test('80 approved rigs move the core and legs and resolve personal contact shapes without changing the simulation',()=>{
 assert.deepEqual(Object.keys(PERFORMANCE).sort(),ids.slice().sort());
 const outputs=new Set(),shapes=new Set();
 for(const id of ids){
   const u=Object.freeze({id,x:0,y:0,strike:Object.freeze({at:3,duration:.31}),windup:{at:2.8,duration:.2}});
   const memory=motionMemory(),frames=[];
   for(const t of [-.18,-.05,0,.08,.15,.26,.49]){
     const plan=planMotion(id,u,{},3+t,{},t<0?{name:'idle',time:0}:{name:'attack',time:t},d,memory);
     assert.ok(plan.offsets.pelvis&&plan.offsets.chest&&plan.offsets.left_thigh&&plan.offsets.right_shin,id);
     assert.ok(plan.shift.every(v=>Number.isFinite(v)&&Math.abs(v)<.15),id);
     assert.ok(Object.values(plan.offsets).flat().every(Number.isFinite));
     frames.push([plan.shift,plan.offsets.pelvis,plan.offsets.right_thigh,plan.offsets.left_shin]);
   }
   assert.ok(new Set(frames.map(x=>JSON.stringify(x))).size>=5,id);
   outputs.add(JSON.stringify(frames));
   const sh=Object.freeze({x:0,y:1,tx:1,ty:2,eliteId:id,kind:'근접'});
   shapes.add(trace(p=>drawStrike(sh,.2,null,p)));
   for(const kind of ['근접','원거리']){
     const shot={...sh,kind,result:'predicted'};
     for(const t of [0,.17,.52,.96])trace(p=>drawStrike(shot,t,null,p));
     assert.equal(JSON.parse(trace(p=>drawStrike(shot,.2,null,p),{reduced:true})).length,1);
     assert.equal(trace(p=>drawStrike(shot,1,null,p)),'[]');
   }
 }
 assert.equal(outputs.size,80);assert.equal(shapes.size,80);
});
test('7 common skills share effects, with six uniform scores and five fitted evasion styles. All 16 house skills are distinct',()=>{
 const skills=[...actives(readFileSync('dist/territos/factions/actives.js','utf8')).matchAll(/define\('([A-Z0-9]+)','[^']+','[^']+','(\w+)'/g)];
 assert.equal(skills.length,23);
 const poses=new Set(),vfx=new Set();
 for(const [,id,effect] of skills){
   const cue={id,effect,phase:'release',side:0,src:{x:1,y:1},x:2,y:2,radius:1,arrival:{x:3,y:3}};
   const show=actorId=>trace(p=>drawSkill(cue,.11,p),{actorId});
   const pose=actorId=>{
     const {offsets:o,shift}=planMotion(actorId,{},{},3,{}, {name:id==='C09'?'dodge':'skill',time:.13,skillId:id,effect},d,motionMemory());
     return JSON.stringify([o.pelvis,o.chest,o.head,o.right_thigh,o.left_thigh,o.left_foot,o.right_shin,shift]);
   };
   const a=pose('U01'),b=show('U01');
   poses.add(a);vfx.add(b);
   if(id[0]==='C')for(const actor of ids){
     if(id!=='C09')assert.equal(pose(actor),a);
     assert.equal(show(actor),b);
   }
   if(id==='C09'){
     const styles=new Set(),fitted=new Set();
     for(const actor of ids){
       const m=planMotion(actor,{}, {},3,{}, {name:'dodge',time:.13,skillId:id,effect},d,motionMemory());
       const first=pose(actor);
       styles.add(m.accent);fitted.add(first);assert.equal(m.name,'dodge');
       assert.equal(pose(actor),first,'replay '+actor);
     }
     assert.deepEqual(styles,new Set(['brace','pivot','glide','slip','sidestep']));
     assert.ok(fitted.size>=5);
   }
   for(const phase of ['cast','release','impact'])for(const age of [0,.07,.13,.46,.98])trace(p=>drawSkill({...cue,phase},age,p));
   if(id==='SB02')for(const phase of ['cast','release'])assert.equal(trace(p=>drawSkill({...cue,phase,side:1},.08,p)),'[]');
 }
 assert.equal(poses.size,23);assert.equal(vfx.size,23);
});

import {isolateFootWeights} from '../dist/territos/v17/elite-performance.js';
import {inspectGlb} from '../tools/art/elite-glb-registry.mjs';
test('skin correction keeps signed positions intact and influences normalized on the deployed roster',()=>{
 const changed=[];
 for(const id of [...ids,'T-union','T-black_comet','T-astra']){
   const buf=readFileSync('source-assets/three/'+(id[0]==='M'?'monarch':'roster-v4')+'/'+id+'.glb');
   const {json}=inspectGlb(buf),primitive=json.meshes[0].primitives[0],bin=28+buf.readUInt32LE(12);
   function attribute(i){
     const a=json.accessors[i],v=json.bufferViews[a.bufferView];
     const array=new ({5123:Uint16Array,5126:Float32Array}[a.componentType])(buf.buffer,buf.byteOffset+bin+(v.byteOffset||0)+(a.byteOffset||0),a.count*({SCALAR:1,VEC3:3,VEC4:4}[a.type]));
     return {array,count:a.count,getX:i=>array[i*3],getY:i=>array[i*3+1],getZ:i=>array[i*3+2]};
   }
   const [position,skinWeight,skinIndex]=['POSITION','WEIGHTS_0','JOINTS_0'].map(k=>attribute(primitive.attributes[k]));
   const geometry={index:attribute(primitive.indices),attributes:{position,skinWeight,skinIndex}};
   const original=position.array.slice();
   if(isolateFootWeights(geometry))changed.push(id);
   assert.deepEqual(position.array,original);
   const w=skinWeight.array,j=skinIndex.array;
   for(let i=0;i<w.length;i+=4){
     assert.ok(Math.abs(w[i]+w[i+1]+w[i+2]+w[i+3]-1)<.00001,id);
     for(let k=i;k<i+4;k++)assert.ok(j[k]<15&&w[k]>=0&&w[k]<=1,id);
   }
 }
 for(const id of ['U10','U12','B08','T-union','T-black_comet','T-astra'])assert.ok(changed.includes(id),id);
});

import {drawPassive} from '../dist/territos/v17/skill-art.js';
test('all 13 clips on every fitted miniature support scrubbing without pose drift',()=>{
 for(const id of ids)for(const name of COMMON_CLIPS){
   const u=Object.freeze({id,x:2,y:3,entryAt:0,side:0});
   const pose=t=>planMotion(id,u,{},t,{}, {name,time:t,...(['cast','skill'].includes(name)?{skillId:'C07',effect:'shield'}:{})},d,motionMemory());
   for(const t of [0,.23,.56,.92]){
     const p=pose(t);
     assert.ok([...p.shift,...Object.values(p.offsets).flat()].every(Number.isFinite),id+'/'+name);
     assert.deepEqual(p.offsets,pose(t).offsets,id+'/'+name);
   }
 }
});
test('passives draw bounded accents and leave no trails after expiry or in reduced motion',()=>{
 const paths=['cooperation','plunder','resonance','succession','sacrifice','pursuit','splash','suppression','aid','screen'];
 for(const type of paths){
   const cue={type,x:2,y:3,unit:{id:'A08',x:3,y:4}};
   const draw=t=>paint=>drawPassive(cue,t,paint);
   assert.notEqual(trace(draw(.26)),trace(draw(.26),{ribbon:null}),type);
   assert.equal(trace(draw(.67)),'[]');
   assert.equal(JSON.parse(trace(draw(.19),{reduced:true})).length,1);
 }
});
test('Four houses use different follow-through geometry and keep prediction contrast off center',()=>{
 const shot={x:0,y:0,tx:1,ty:0,kind:'근접',result:'hit'};
 const render=(eliteId,where,kind='hit')=>JSON.parse(trace(p=>drawStrike(
   Object.freeze({...shot,eliteId,result:kind}),.18,null,p),{focus:where,receipts:true}));
 const close={x:1,y:0},distant={x:6,y:6};
 const main=['U01','B01','A01','M01'].map(id=>render(id,close));
 assert.equal(new Set(main.map(rows=>rows[1].at(-1))).size,4);
 const [leaf,crown]=main.slice(2);
 assert.deepEqual(leaf[1][0],leaf[2][0]);
 for(const k of ['x','y','z'])assert.ok(Math.abs(leaf[1][4][k]-leaf[2][4][k])<1e-9);
 assert.notDeepEqual(leaf[1][2],leaf[2][2]);
 for(const k of ['x','y','z'])assert.ok(Math.abs(crown[1][4][k]-crown[2][0][k])<1e-9);
 assert.ok(render('A01',distant)[0].at(-2)<leaf[0].at(-2));
 assert.deepEqual(render('M01',close,'predicted'),render('M01',distant,'predicted'));
});
