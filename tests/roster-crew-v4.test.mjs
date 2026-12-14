import test from 'node:test';
import assert from 'node:assert/strict';
import {crewEntries,poseCrew} from '../dist/territos/v17/crew-motion.js';

const crew=['T-union','T-black_comet','T-astra'].map(id=>({id,sha256:id}));
const catalog={troopers:crew};
const manifest={style:'miniature-5',models:[{id:'U01',sha256:'u1'}],troopers:crew};

test('the new crew is all or nothing and cannot borrow an elite mesh',()=>{
 assert.deepEqual(crewEntries({style:'miniature-3.5'},catalog),[]);
 assert.deepEqual(crewEntries(manifest,catalog),crew);
 for(const troopers of [crew.slice(0,2),[...crew.slice(0,2),crew[1]],crew.map((v,i)=>i?v:{...v,sha256:'u1'})])
   assert.throws(()=>crewEntries({...manifest,troopers},catalog));
 assert.throws(()=>crewEntries({...manifest,style:'miniature-3.5'},catalog));
});
test('worker motion reads the actual action, preserves cargo and stays still with reduced motion',()=>{
 for(const u of crew){
   const row={art:{u},external:{durations:{walk:.6,idle:2.4,attack:.57,death:.8}},body:{rotation:{}},cargo:{position:{set(){}},rotation:{}},g:{userData:{unitArt:{}}}};
   const run=(state,moving=false,reduced=false,terminal=null)=>{
     let clip;
     poseCrew(row,Object.freeze(state),{moving},2.1,reduced,terminal,(_,name,t)=>{assert(Number.isFinite(t));clip=name});
     return [row.g.userData.unitArt.motion,clip,row.cargo.visible];
   };
   assert.deepEqual(run({}),['idle','idle',false]);
   assert.deepEqual(run({},true),['walk','walk',false]);
   assert.deepEqual(run({mode:'mining'}),['mine','attack',false]);
   assert.deepEqual(run({carry:1},true),['haul','walk',true]);
   assert.deepEqual(run({carry:1},true,true),['haul','idle',true]);
   assert.equal(row.body.rotation.x,0);
   assert.deepEqual(run({carry:1},true,false,{name:'death',at:2}),['death','death',false]);
 }
});

test('crew interrupts work on contact, then resumes without losing cargo or replaying expired cues',()=>{
 for(const u of crew){
   const row={art:{u},external:{durations:{walk:.6,idle:2.4,attack:.57,hit:.24,heal:.8,death:.8}},
     body:{rotation:{}},cargo:{position:{set(){}},rotation:{}},g:{userData:{unitArt:{}}}};
   const worker={mode:'mining',carry:10,strike:{at:2,duration:.19},impact:{at:2.06},healedAt:1.9};
   function run(time,options={},reduced=false,terminal=null){
     let clip,at;
     poseCrew(row,Object.freeze({...worker,...options}),{},time,reduced,terminal,(_,c,t)=>{clip=c;at=t});
     assert(Number.isFinite(at)&&at>=0&&at<=row.external.durations[clip]);
     return [row.g.userData.unitArt.motion,clip,row.cargo.visible];
   }
   assert.deepEqual(run(1.8),['mine','attack',true]);
   assert.deepEqual(run(1.95),['heal','heal',true]);
   assert.deepEqual(run(2.03),['attack','attack',true]);
   assert.deepEqual(run(2.03,{foreman:true}),['heal','heal',true]);
   assert.deepEqual(run(2.1),['hit','hit',true]);
   assert.deepEqual(run(2.1,{impact:{at:2}}),['attack','attack',true]);
   assert.deepEqual(run(2.1,{},false,{name:'death',at:2.08}),['death','death',false]);
   assert.deepEqual(run(2.1,{},true),['mine','idle',true]);
   assert.deepEqual(run(2.32),['mine','attack',true]);
   assert.deepEqual(run(2.03),['attack','attack',true]);
 }
});

test('loaded crystal is seated at the top of each fitted pack, including in reduced motion',()=>{
 const mounts={'T-union':[.946,-.222],'T-black_comet':[1.035,-.253],'T-astra':[.907,-.223]};
 for(const u of crew){
   let point;
   const row={art:{u},external:{durations:{walk:.6,idle:2.4}},body:{rotation:{}},
     cargo:{position:{set(...p){point=p}},rotation:{}},g:{userData:{unitArt:{}}}};
   for(const reduced of [true,false]){
     poseCrew(row,{carry:10},{moving:true},1.3,reduced,null,()=>{});
     assert.deepEqual(point,[0,...mounts[u.id]]);
     assert.equal(row.cargo.visible,true);
     poseCrew(row,{carry:0},{moving:false},2,reduced,null,()=>{});
     assert.equal(row.cargo.visible,false);
     assert.equal(row.body.rotation.x,0);
   }
 }
});

test('crews retain their walk clock and cargo on contact, with four upper-body responses',()=>{
 for(const u of crew){
   const sample=impact=>{
     const chest=[],joints=new Map([['chest',{rotation:{set(...a){chest.push(...a)}}}],
       ['left_foot',{rotation:{set(){assert.fail('a moving hit interrupted a footfall')}}}]]);
     const row={art:{u},external:{durations:{walk:.6,idle:2.4,hit:.4},scene:{},joints},
       body:{rotation:{},position:{x:0,y:0,z:0}},cargo:{position:{set(){}},rotation:{}},
       g:{userData:{unitArt:{}},rotation:{y:.1}}};
     let tick;
     poseCrew(row,{serial:2,carry:10,impact},{moving:true},1.36,false,null,(_,name,t)=>{tick=[name,t]});
     assert.equal(row.cargo.visible,true);
     assert.equal(row.g.userData.unitArt.responseIndex,impact?.take);
     return {step:[...tick,row.cargo.rotation.z,row.body.position.y],chest};
   };
   const {step}=sample(null),variants=new Set();
   assert.equal(step[0],'walk');
   for(let take=0;take<4;take++){
     const pose=sample({at:1.31,result:'hit',sx:1,sy:2,take});
     assert.deepEqual(pose.step,step);variants.add(JSON.stringify(pose.chest));
   }
   assert.equal(variants.size,4);
 }
});
