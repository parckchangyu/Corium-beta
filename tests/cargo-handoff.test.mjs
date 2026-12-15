import {test} from 'node:test';
import assert from 'node:assert/strict';
import {poseCrew} from '../dist/territos/v17/crew-motion.js';
import {poseSquire} from '../dist/territos/v17/monarch-squire.js';
import {finishField} from '../dist/territos/v17/field-finish.js';

function vector(x=0,y=0,z=0){
 return {x,y,z,set(x,y,z){Object.assign(this,{x,y,z})},setScalar(s){this.set(s,s,s)},clone(){return vector(this.x,this.y,this.z)}};
}
const part=()=>({position:vector(),rotation:vector(),scale:vector(1,1,1),userData:{}});
test('Two-crystal packs brace all three crews without restarting a step or duplicating ore on rewind',()=>{
 for(const id of ['T-union','T-astra','T-black_comet']){
   const shards=[];
   const row={art:{u:{id}},external:{durations:{walk:.6,idle:2.4},scene:{},joints:new Map()},
     cargo:{...part(),isMesh:true,clone:part,add:o=>shards.push(o)},g:{...part(),userData:{unitArt:{id}}}};
   const sample=(carry,reduced=false,at=2)=>{
     let frame;
     row.body=part();
     poseCrew(row,Object.freeze({carry,serial:2}),{moving:true,progress:.38},at,reduced,null,(_,name,t)=>{frame=[name,t]});
     return [frame,row.body.rotation.x,row.cargo.position.x,row.cargo.rotation.y];
   };
   const light=sample(10),heavy=sample(20);
   assert.deepEqual(light[0],heavy[0]);
   assert.ok(heavy[1]>light[1]&&shards[0].visible);
   assert.deepEqual(sample(10),light);
   assert.equal(shards[0].visible,false);
   assert.deepEqual(sample(20),heavy);
   assert.deepEqual(sample(20,true),sample(20,true,10));
   assert.equal(shards.length,1);
   sample(0);
   assert.ok(!row.cargo.visible&&!shards[0].visible);
 }
});
test('Squire anchors heavy ore to its socket and opens its jaws without changing flight timing',()=>{
 const squire={ore:{...part(),clone:part},eye:{...part(),material:{color:vector()}},wings:[part(),part()],clamps:[part(),part()]};
 const row={squire,body:part(),cargo:{...part(),add(){}},g:{...part(),userData:{unitArt:{id:'T-monarch'}}}};
 const sample=(carry,t=1.3,reduced=false)=>{
   poseSquire(row,Object.freeze({serial:1,carry}),{moving:true,progress:.54},t,reduced);
   return [squire.ore.scale.y,squire.clamps[1].rotation.z,row.body.position.y];
 };
 const light=sample(10),heavy=sample(20);
 assert.ok(squire.extraOre.visible&&squire.extraOre.position.x>squire.ore.position.x);
 assert.ok(heavy[0]>light[0]&&heavy[1]>light[1]&&heavy[2]<light[2]);
 assert.deepEqual(sample(10),light);
 assert.equal(squire.extraOre.visible,false);
 assert.deepEqual(sample(20,8,true),sample(20,2,true));
 sample(0);
 assert.equal(row.cargo.visible,false);
});
test('A receipt follows its own lane and berth to a single bay even after the worker has turned',()=>{
 const u={side:0,x:2,y:7,lane:1,unloadedAt:3,faction:'union'};
 const paint={lanePoint:(x,y,lane)=>vector(x+lane*.1,.268,y),bay:()=>vector(4,1,8)};
 const sample=(worker,amount,t=3.2,reduced=false)=>{
   const state={deliveryCues:[{at:3,x:3,y:0,lane:1,amount:10},{at:3,x:2,y:7,lane:1,amount}]};
   const row={g:{visible:true,position:vector(worker.x,0,worker.y),rotation:{y:worker.x}}},out=[];
   finishField(state,t,{...paint,reduced},[[Object.freeze(worker),row]],(key,p,size)=>out.push([key,p.x,p.y,p.z,size]));
   return out;
 };
 const heavy=sample(u,20),light=sample(u,10);
 assert.equal(heavy.length,1);
 assert.equal(heavy[0][0],'freight');
 assert.ok(heavy[0][4]>light[0][4]&&heavy[0][2]<light[0][2]);
 assert.deepEqual(sample({...u,x:3,y:7,ix:2,iy:7},20),heavy);
 assert.deepEqual(sample(u,20,3.49)[0].slice(1,4),[4,1,8]);
 assert.deepEqual(sample(u,20,3.6),[]);
 assert.deepEqual(sample(u,20,3.2,true),[]);
});
