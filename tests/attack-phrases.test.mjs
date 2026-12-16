import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {attackFitting,attackPose} from '../dist/territos/v17/armament.js';
import {basicRange} from '../dist/territos/v17/basic-attacks.js';
import {planMotion,motionMemory,ROSTER_MOTION} from '../dist/territos/v17/union-action-polish.js';
import {drawStrike} from '../dist/territos/v17/strike-art.js';
import {effectCrowding} from '../dist/territos/v17/skill-objects.js';

const roster=Object.keys(ROSTER_MOTION);
test('a strike after redeployment uses the current rig and never borrows a different deployment',()=>{
 const source=readFileSync(new URL('../dist/territos/v17/three-renderer.js',import.meta.url),'utf8');
 const seen=[];
 const fx=vm.runInNewContext(source.slice(source.indexOf('function fx('),source.indexOf('const GRID_TONES'))+';fx',{
   fleet:{union:[0,0,0]},clamp:x=>Math.max(0,Math.min(1,x)),
   drawStrike(sh,t,row,paint){assert.ok(paint.crowding.get(sh)>0);seen.push(row);return true}
 });
 const scene={trails:{begin(){},end(){}},skillObjects:{crowding:effectCrowding,draw(){}},ships:[],effects:[]};
 for(const id of roster){
   const first={id,side:0,deployment:1,live:false},next={id,side:0,deployment:3,live:true};
   const other={id,side:1,deployment:2,live:true};
   const current={captains:[first,other,next],elapsed:4};
   const oldRig={deployment:1},newRig={deployment:3};
   scene.actorsByUnit=new Map([[first,oldRig],[other,{}],[next,newRig]]);
   const shot={eliteId:id,side:0,x:0,y:1,tx:1,ty:1,life:.2};
   seen.length=0;
   fx(scene,{preview:true,stage:1},current,4,[{...shot,deployment:3},{...shot,deployment:1},
      {...shot,deployment:2},{...shot,deployment:4}]);
   assert.equal(seen.length,4);
   assert.equal(seen[0],newRig,id);
   assert.equal(seen[1],oldRig,id);
   assert.equal(seen[2],undefined,id);
   assert.equal(seen[3],undefined,id);
 }
});
const d={attack:.52,critical:.68,idle:2.4};
function sample(u,now,memory=motionMemory(),name='attack',options={}){
 return planMotion(u.id,u,{},now,{phase:'action'},{name,time:Math.max(0,now-(u.strike?.at??now))},d,memory,options);
}
test('80 rigs cross six stances with three accents, keeping hands and preparation after skipped frames',()=>{
 assert.equal(roster.length,80);
 for(const [i,id] of roster.entries()){
   const actor={id,deployment:1+i%5,side:0,rng:basicRange(id)};
   const memory=motionMemory(),poses=[],accents=new Set(),signatures=new Set();
   let strike,hand;
   for(let take=0;take<24;take++){
     const at=1+take*.5;
     const prep=sample({...actor,strike,windup:{at:at-.16,duration:.16}},at-.04,memory,'idle');
     strike=Object.freeze({take,beat:take%12,at,duration:actor.rng===1?.31:.26,interval:take?.5:null,result:'hit'});
     const u=Object.freeze({...actor,strike});
     const hit=sample(u,at,memory),fresh=sample(u,at),tail=sample(u,at+.42,memory);
     assert.equal(prep.phase,'windup',id);
     assert.equal(hit.phase,'impact',id);
     assert.equal(hit.variant,prep.variant,id);
     assert.equal(hit.variant,tail.variant,id);
     assert.equal(hit.variantIndex,attackPose(id,actor.deployment,take));
     assert.equal(hit.delivery.hand,prep.delivery.hand,id);
     assert.equal(hit.delivery.hand,tail.delivery.hand,id);
     assert.equal(hit.delivery.shot,actor.rng>1,id);
     assert.equal(hit.balance.travel>0,actor.rng===1,id);
     assert.equal(tail.balance.travel,0,id);
     assert.equal(tail.balance.depth,0,id);
     assert.deepEqual(hit.offsets,fresh.offsets,id);
     assert.ok(Object.values(hit.offsets).flat().every(Number.isFinite),id);
     assert.notEqual(hit.variant,poses.at(-1),id);
     if(take&&['B10','M13','A05','A11','U03'].includes(id))assert.equal(hit.delivery.hand,-hand,id);
     hand=hit.delivery.hand;
     poses.push(hit.variant);
     if(take<18){
       accents.add(hit.variant+'/'+hit.rhythm);
       signatures.add(JSON.stringify([hit.offsets.chest,hit.offsets.pelvis,hit.balance]));
     }
     if(take%6===5)assert.equal(new Set(poses.slice(-6)).size,6,id);
   }
   assert.equal(accents.size,18,id);
   assert.equal(signatures.size,18,id);
   assert.notDeepEqual(poses.slice(0,12),poses.slice(12),id);
   for(let take=24;take<150;take++)
     assert.notEqual(attackPose(id,actor.deployment,take),attackPose(id,actor.deployment,take-1),id);
 }
});

test('neighbouring roster slots do not open a five-unit volley in lockstep',()=>{
 for(const faction of 'UBAM')for(let start=1;start<20;start+=5){
   const ids=Array.from({length:5},(_,i)=>faction+String(start+i).padStart(2,'0'));
   const openings=ids.map((id,i)=>attackPose(id,i+1,0));
   const orders=ids.map((id,i)=>Array.from({length:24},(_,k)=>attackPose(id,i+1,k)).join(''));
   assert.ok(new Set(openings).size>=4);
   assert.equal(new Set(orders).size,5);
 }
});

test('arrival, opening, volley and resolved finish shape the delivery without exposing a future finish',()=>{
 const u={id:'A03',deployment:3,rng:2,strike:{at:2,take:0,beat:0,duration:.26}};
 const landing={...u,locomotion:{at:1.5},stepDuration:.4};
 const volley={...u,strike:{...u.strike,take:1,beat:1,interval:.42}};
 const finish={...volley,strike:{...volley.strike,finishing:true}};
 const rows=[u,landing,volley,finish].map(a=>sample(a,2));
 assert.deepEqual(rows.map(r=>r.delivery.approach),['opening','arrival','volley','finish']);
 assert.equal(rows[0].variant,rows[1].variant);
 assert.equal(rows[2].variant,rows[3].variant);
 assert.equal(new Set(rows.map(r=>r.t)).size,1);
 assert.equal(new Set(rows.map(r=>JSON.stringify(r.offsets.chest))).size,4);
 assert.equal(sample({...finish,windup:{at:2.25,duration:.17}},2.36,motionMemory(),'idle').delivery.approach,'volley');
 assert.ok(!sample(landing,2,motionMemory(),'attack',{reduced:true}).delivery);
});

class Point{
 constructor(x,y,z){this.set(x,y,z)}
 set(x,y,z){return Object.assign(this,{x,y,z})}
 clone(){return new Point(this.x,this.y,this.z)}
 distanceTo(p){return Math.hypot(p.x-this.x,p.y-this.y,p.z-this.z)}
 lerp(p,t){for(const k of ['x','y','z'])this[k]+=(p[k]-this[k])*t;return this}
}
const point=(x,z,y)=>new Point(x,y,z);
test('six trails use the stamped hand and actual tip once, even if the actor has already turned',()=>{
 const calls=[];
 const joint=side=>({localToWorld(p){calls.push([side,p.clone()]);p.y+=.46;return p}});
 const rig={nodes:new Map([['left_hand',joint(1)],['right_hand',joint(-1)]]),memory:{index:0}};
 const row={external:{polish:rig},g:{position:point(0,0,0)}};
 const paint={point,particles:true,receipts:true,spark(){},ribbon:path=>{
   for(const t of [0,.5,1])assert.ok(Object.values(path(t)).every(Number.isFinite));
 }};
 for(const eliteId of 'A05 A11 B10 A06 A08 B02 B03 B07 U06 U08 M05 M06 M07 M08 M11'.split(' ')){
   for(let take=0;take<6;take++){
     const sh=Object.freeze({eliteId,deployment:5,take,x:0,y:0,tx:1,ty:0,result:'hit'});
     const fit=attackFitting(eliteId,attackPose(eliteId,5,take));
     calls.length=0;
     drawStrike(sh,0,row,paint);
     assert.deepEqual(calls.map(c=>c[0]),fit.family==='twin'?[fit.hand,-fit.hand]:[fit.hand],eliteId);
     assert.ok(calls.every(([,p])=>p.distanceTo(point(0,0,0))>.2),eliteId);
     calls.length=0;
     row.g.position.x=1;
     drawStrike(sh,.21,row,paint);
     drawStrike({...sh},.07,row,paint);
     assert.equal(calls.length,0,eliteId);
     row.g.position.x=0;
   }
 }
});
