import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ROSTER_MOTION,planMotion,motionMemory} from '../dist/territos/v17/union-action-polish.js';
import {finishField,returnPath} from '../dist/territos/v17/field-finish.js';
import {transferBeat} from '../dist/territos/v17/crew-motion.js';

const houses={U:'union',B:'black_comet',A:'astra',M:'monarch'};
const unit=id=>({id,faction:houses[id[0]],x:1,y:1,side:0,deployment:8,live:true});
function sample(u,name,time,config={}){
 const {now=12,battle={},pose={},memory=motionMemory(),terminal}=config;
 const a=planMotion(u.id,u,pose,now,battle,{name,time,startedAt:config.startedAt,skillId:name==='dodge'?'C09':undefined},{[name]:1},memory,{terminal});
 assert.ok([...a.shift,...Object.values(a.offsets).flat()].every(Number.isFinite),u.id+' '+name);
 return a;
}
test('Every elite can signal for its own deployment without commandeering a new one or interrupting an exit',()=>{
 const ids=Object.keys(ROSTER_MOTION);
 assert.equal(ids.length,80);
 for(const id of ids){
   const u=Object.freeze(unit(id)),cue={side:0,caster:8,owner:id,at:11.73,faction:u.faction};
   const battle={ultimateCues:[cue]};
   assert.equal(sample(u,'idle',.27,{battle}).accent,'command-'+id[0]);
   assert.ok(!sample({...u,deployment:9},'idle',.27,{battle}).accent?.startsWith('command'));
   assert.ok(!sample(u,'idle',.27,{battle,now:13}).accent?.startsWith('command'));
   assert.equal(sample(u,'heal',.44).accent,'renew-'+id[0]);
   const options={battle,terminal:{at:11.8,name:'retreat'}};
   assert.equal(sample(u,'retreat',.27,options).accent,'return-'+id[0]);
   assert.equal(sample({...u,recalledAt:11.8},'retreat',.27,options).accent,'recall');
   const lost=(sx,result)=>sample({...u,lastHit:{result,sx,sy:1}},'death',.23,{terminal:{at:11.8,name:'death'}});
   assert.notDeepEqual(lost(0,'hit').shift,lost(2,'hit').shift);
   assert.notDeepEqual(lost(0,'predicted').offsets,lost(0,'graze').offsets);
 }
});
test('Footwork follows route continuity, with a separate plant after the last step and reset on rewind',()=>{
 const memory=motionMemory(),u={...unit('B08'),sx:1,sy:0};
 const walk=(at,progress,entry,exit,yaw=0)=>sample({...u,stepAt:at,locomotion:{at,entry,exit}},'walk',progress,
   {memory,pose:{yaw,progress},now:at+progress*.43});
 assert.equal(walk(12,.13,false,true).accent,'push');
 assert.equal(walk(12,.91,false,true).accent,'stride');
 u.sx=0;u.sy=1;
 assert.equal(walk(12.43,.14,true,false,1.57).accent,'pivot');
 assert.equal(walk(12.43,.91,true,false,1.57).accent,'brake');
 assert.equal(sample(u,'idle',0,{now:12.87,memory}).accent,'plant');
 assert.notEqual(sample(u,'idle',0,{now:1,memory}).accent,'plant');
 const enemy={x:2,y:1,side:1,live:true};
 assert.equal(sample(u,'guard',.45,{battle:{captains:[u,enemy]}}).accent,'track');
 assert.notEqual(sample(u,'guard',.45,{battle:{captains:[u,{...enemy,live:false}]}}).accent,'track');
});
class Point{
 constructor(x,y,z){Object.assign(this,{x,y,z})}
 clone(){return new Point(this.x,this.y,this.z)}
}
function trace(time,cue,u,reduced=false,skillCues=[]){
 const items=[],point=(x,z,y)=>new Point(x,y,z);
 const actors=u?[[u,{g:{position:point(2,3,0),visible:true,rotation:{y:0}}}]]:[];
 finishField({ultimateCues:cue?[cue]:[],skillCues},time,{point,particles:true,reduced},actors,
  (key,p,scale,...angles)=>{
   assert.ok([p.x,p.y,p.z,scale,...angles].flat().every(Number.isFinite),key);items.push(key);
  });
 return items;
}
test('Four ultimate silhouettes respect actual impact, visibility and expiration',()=>{
 const tiles=[{x:4,y:3},{x:3,y:4},{x:5,y:4}];
 const wing={at:0,faction:'union',side:0,tiles,x:1,y:2};
 const names=(t,key)=>trace(t,wing).filter(k=>k===key).length;
 assert.equal(names(1.79,'reticle'),3);assert.equal(names(1.79,'bomb'),3);
 assert.equal(names(1.66,'escort'),2);
 assert.equal(names(1.79,'steelwing'),1);assert.equal(names(1.99,'fire'),0);
 assert.equal(names(2,'reticle'),0);assert.ok(names(2.09,'fire')>=3);
 assert.deepEqual(trace(1.65,wing,null,true),Array(3).fill('reticle'));
 assert.deepEqual(trace(2.8,wing),[]);
 assert.ok(trace(.4,{...wing,faction:'black_comet'}).includes('breaker'));
 assert.ok(trace(.32,{...wing,faction:'black_comet'}).includes('clampBand'));
 assert.ok(trace(.4,{...wing,faction:'astra'}).includes('arbor'));
 assert.equal(trace(.25,{...wing,faction:'astra'}).filter(k=>k==='bough').length,2);
 const king={...unit('M01'),ascended:true},crown={...wing,faction:'monarch'};
 assert.ok(trace(.38,crown,king).includes('diadem'));
 assert.deepEqual(trace(5,null,king),[...Array(6).fill('vane'),'diadem','pauldron','pauldron']);
 assert.deepEqual(trace(5,null,{...king,ascended:false}),[]);
 assert.deepEqual(trace(.1,null,null,false,[{id:'SB02',at:0,side:1,phase:'release',src:{x:2,y:3}}]),[]);
});
test('Four carrier paths, forced returns and cargo transfer never replay at rest',()=>{
 const paths=new Set();
 for(const faction of Object.values(houses)){
   const path=t=>returnPath(faction,false,t);
   paths.add(JSON.stringify(path(.22)));
   assert.equal(path(0).travel,0);assert.equal(path(.58).travel,1);
   assert.deepEqual(returnPath(faction,true,.3),returnPath('astra',false,.3));
 }
 assert.equal(paths.size,4);
 const full={carry:30,loadedAt:1,faction:'monarch'},empty={...full,carry:0,unloadedAt:3};
 assert.equal(transferBeat(full,1.22).phase,'load');assert.equal(transferBeat(empty,3.24).phase,'unload');
 assert.equal(transferBeat(empty,3.24,true),null);assert.equal(transferBeat(full,1.22,false,{}),null);
 assert.equal(transferBeat(full,3),null);assert.equal(transferBeat(empty,4),null);
 assert.ok(trace(3.2,null,empty).includes('freight'));assert.deepEqual(trace(4,null,empty),[]);
});

test('Four performances per unit and action, stable on repeated samples and reversible on rewind',()=>{
 for(const id of Object.keys(ROSTER_MOTION)){
   const memory=motionMemory();
   for(const name of ['dodge','heal','retreat']){
     const render=at=>sample({...unit(id),healedAt:at},name,.32,{
       now:at+.16,memory,startedAt:at,terminal:name==='retreat'?{at,name}:undefined
     });
     const choices=[],shapes=new Set();
     for(let j=0;j<5;j++){
       const at=10+j,pose=render(at);
       assert.equal(render(at).variation,pose.variation);
       choices.push(pose.variation);shapes.add(JSON.stringify(pose.offsets));
     }
     assert.equal(new Set(choices).size,4,id+' '+name);
     assert.equal(shapes.size,4,id+' '+name);
     assert.equal(choices[4],choices[0]);
     assert.equal(render(10).variation,choices[0]);
   }
 }
});

test('All rigs resolve impact in their own facing space and settle into the corresponding pose',()=>{
 for(const id of Object.keys(ROSTER_MOTION)){
   const u=unit(id);
   for(const yaw of [0,1.27,-2.46]){
     for(const [kind,angle,take] of [['kneel',0,1],['sit',0,0],['back',0,0],['side',1.56,0],['forward',Math.PI,0]]){
       const lastHit={sx:u.x+Math.sin(yaw+angle),sy:u.y+Math.cos(yaw+angle),result:kind==='back'?'predicted':'hit',take:(take+Number(id.slice(1)))%2};
       const p=sample({...u,lastHit},'death',.99,{pose:{yaw},terminal:{at:11,name:'death'}});
       assert.equal(p.weight,0);assert.equal(p.ground,false);
       assert.equal(p.collapse,id[0]==='M'?'shutdown':kind,id+' '+kind);
       assert.ok(p.settle>.95);
     }
   }
 }
});

test('A mining strike sends two fragments to the current carrier without replaying after contact',()=>{
 for(const faction of Object.values(houses)){
   const u={faction,mode:'mining',chippedAt:22};
   for(const t of [22.001,22.16,22.319])assert.deepEqual(trace(t,null,u),['splinter','splinter']);
   for(const t of [21,22,22.33])assert.deepEqual(trace(t,null,u),[]);
   assert.deepEqual(trace(22.16,null,u,true),[]);
 }
});
