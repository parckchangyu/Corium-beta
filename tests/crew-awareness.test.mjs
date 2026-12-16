import test from 'node:test';
import assert from 'node:assert/strict';
import {crewAwareness,poseCrew} from '../dist/territos/v17/crew-motion.js';
import {poseSquire} from '../dist/territos/v17/monarch-squire.js';

const vec=(x=0,y=0,z=0)=>({x,y,z,set(x,y,z){Object.assign(this,{x,y,z})},setScalar(s){this.set(s,s,s)}});
const part=()=>({position:vec(),rotation:vec(),scale:vec(1,1,1),userData:{}});
const worker=(serial=0,extra={})=>Object.freeze({x:3,y:3,hp:35,serial,side:0,mode:'back',carry:10,...extra});
const stamp=(at=1,result='hit')=>Object.freeze({at,x:4,y:3,result});
const elite=(extra={})=>Object.freeze({id:'U01',x:4,y:3,side:0,live:true,
 get order(){assert.fail('read a planned order')},get commands(){assert.fail('read a command queue')},...extra});
function field(troops,captains,id='T-union'){
 const actors=new Map([...troops,...captains].map(u=>{
   const g={...part(),visible:true,userData:{unitArt:{id}}};
   g.position.set(u.x-3.5,0,u.y-3.5);
   const row={art:{u:{id}},g,cargo:{...part(),add(){}},body:part()};
   if(id==='T-monarch'){
     row.squire={eye:{...part(),material:{color:vec()}},wings:[part(),part()],clamps:[part(),part()]};
   }else{
     const joints=new Map(['head','chest','left_thigh','left_shin','left_foot'].map(name=>[name,part()]));
     row.external={joints,scene:{},durations:{idle:2.4,walk:.63,hit:.27,heal:.8}};
   }
   return [u,row];
 }));
 const battle=Object.freeze({troops:Object.freeze(troops),captains:Object.freeze(captains)});
 function sample(time,reduced=false,active=true){
   for(const u of troops){
     const row=actors.get(u),p={moving:true,progress:.37};
     row.body.position.set(0,0,0);row.body.rotation.set(0,0,0);
     if(row.squire)poseSquire(row,u,p,time,reduced);
     else poseCrew(row,u,p,time,reduced,null,(_,clip,t)=>{row.step=[clip,t]});
   }
   if(active)crewAwareness(battle,time,actors,reduced);
   return troops.map(u=>{
     const row=actors.get(u),joints=row.external?.joints;
     return {watch:row.g.userData.unitArt.awareness,root:[row.g.position.x,row.g.position.z,row.g.rotation.y],
       look:joints?.get('head').rotation.y??row.squire.eye.position.x,
       pitch:joints?.get('head').rotation.x??row.body.rotation.x,
       height:row.body.position.y,ore:row.cargo.visible,step:row.step,
       footPitch:joints&&['left_thigh','left_shin','left_foot'].reduce((s,n)=>s+joints.get(n).rotation.x,0)};
   });
 }
 return {actors,sample};
}
test('Four crews glance toward a visible allied escort and vary the nod with their own shift',()=>{
 for(const id of ['T-union','T-black_comet','T-astra','T-monarch']){
   const u=worker(),v=elite(),{actors,sample}=field([u],[v],id);
   const [a]=sample(.65),[b]=sample(2.08+.65);
   assert.equal(a.watch,'escort');assert.ok(a.look>0);
   assert.notEqual(a.pitch,b.pitch);
   assert.deepEqual(sample(.65),[a]);
   actors.get(u).g.rotation.y=Math.PI;
   assert.ok(sample(.65)[0].look<0);
   actors.get(v).g.visible=false;
   assert.equal(sample(.65)[0].watch,null);
   assert.equal(sample(.65)[0].look,0);
 }
 for(const v of [elite({side:1}),elite({hidden:true}),elite({live:false}),elite({x:7})]){
   assert.equal(field([worker()],[v]).sample(.65)[0].watch,null);
 }
});
test('An actual allied impact gets one loaded responder through a crossing, preserving root, stride and cargo',()=>{
 for(const id of ['T-union','T-black_comet','T-astra','T-monarch']){
   const a=worker(0),b=worker(1),v=elite({impact:stamp(1,'predicted')});
   const {sample,actors}=field([b,a],[v],id);
   const base=sample(1.24,false,false)[1],both=sample(1.24),duck=both[1];
   assert.deepEqual(both.map(r=>r.watch),[null,'duck']);
   assert.equal(duck.ore,true);assert.ok(duck.height<base.height);
   assert.deepEqual(duck.root,base.root);assert.deepEqual(duck.step,base.step);
   assert.equal(duck.footPitch,base.footPitch);
   assert.deepEqual(sample(1.24),both);
   actors.get(b).g.position.x=.4;
   assert.deepEqual(sample(1.42).map(r=>r.watch),[null,'duck']);
   assert.equal(sample(1.8)[1].watch,null);
   assert.equal(sample(1.24,true)[1].watch,null);
   assert.deepEqual(sample(1.24)[1],duck);
 }
});
test('No early warning, remote or light hit, dropped cargo, personal reaction or transfer can trigger a duck',()=>{
 const hit=elite({impact:stamp()});
 for(const [u,v,t] of [
   [worker(),hit,.99],[worker(),hit,1.03],[worker(),elite({impact:stamp(1,'graze')}),1.24],
   [worker(),elite({side:1,impact:stamp()}),1.24],[worker(),elite({hidden:true,impact:stamp()}),1.24],
   [worker(1,{x:1}),hit,1.24],[worker(2,{carry:0}),hit,1.24],[worker(3,{loadedAt:1.1}),hit,1.24],
   [worker(1,{impact:stamp()}),hit,1.24],[worker(0,{healedAt:1.1}),hit,1.24]
 ]){
   assert.notEqual(field([u],[v]).sample(t)[0].watch,'duck');
 }
});
