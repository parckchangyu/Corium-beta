import {test} from 'node:test';
import assert from 'node:assert/strict';
import {motionMemory,planMotion,ROSTER_MOTION} from '../dist/territos/v17/union-action-polish.js';
import {selectEliteMotion} from '../dist/territos/v17/elite-motion-events.js';
import {finishField,landingFragments} from '../dist/territos/v17/field-finish.js';
const d={attack:.48,critical:.68,death:.8,idle:1,hit:.3};
const battle={phase:'action',skillCues:[]};
function sample(u,t,memory=motionMemory(),options={}){
 const p={yaw:0},m=selectEliteMotion(u,p,t,battle,d,options);
 return planMotion(u.id,u,p,t,battle,m,d,memory,options);
}
test('Twelve resolved attacks cross three weight transfers with four stances, independent of render sampling',()=>{
 for(const id of Object.keys(ROSTER_MOTION)){
   const poses=new Set(),memory=motionMemory();
   for(let beat=0;beat<12;beat++){
     const at=1+.35*beat;
     const u=Object.freeze({id,x:3,y:3,side:0,strike:Object.freeze({at,beat,interval:beat?.35:null,result:'hit',duration:.31})});
     const a=sample(u,at+.09,memory),fresh=sample(u,at+.09);
     assert.equal(a.variantIndex,beat%4,id);
     assert.deepEqual(a.offsets,fresh.offsets);
     assert.deepEqual(a.shift,fresh.shift);
     assert.equal(sample(u,at+.09,memory).rhythm,['plant','check','drive'][beat%3]);
     assert.ok(a.shift.every(n=>Number.isFinite(n)&&Math.abs(n)<=.14));
     poses.add(JSON.stringify([a.offsets.chest,a.offsets.pelvis,a.offsets.left_shin]));
   }
   assert.equal(poses.size,12,id);
 }
});
test('Slow attacks have time to settle but still prepare the next stance and accent',()=>{
 const u={id:'U06',side:0,x:1,y:1,strike:{at:1,beat:1,duration:.31},windup:{at:1.84,duration:.16}};
 const prep=sample(u,1.94);
 const hit=sample({...u,windup:null,strike:{at:2,beat:2,interval:1,duration:.31}},2.05);
 assert.equal(prep.phase,'windup');
 assert.equal(prep.rhythm,'drive');
 assert.equal(prep.rhythm,hit.rhythm);
 assert.equal(prep.variantIndex,2);
 assert.equal(prep.variant,hit.variant);
});
test('React and prepare on the same frame, preserve contact and release from a finish without an extra strike',()=>{
 const u={id:'U06',side:0,x:1,y:1,impact:{at:1.04,sx:0,sy:1,result:'hit'},strike:{at:1,result:'hit',duration:.31,beat:2,interval:.32}};
 const a=sample(u,1.055);
 assert.equal(a.name,'attack');assert.equal(a.reaction,'hit');
 u.windup={at:1.14,duration:.16};
 const b=sample(u,1.18);
 assert.equal(b.phase,'windup');assert.equal(b.reaction,'hit');assert.equal(b.rhythm,'plant');
 delete u.windup;delete u.impact;
 const normal=sample(u,1.068);
 u.strike.finishing=true;
 assert.equal(sample(u,1.068).t,sample(u,1).t);
 assert.notEqual(normal.t,sample(u,1.068).t);
 assert.equal(sample(u,1.068).rhythm,'finish');
 assert.equal(sample(u,1.41).phase,'recover');
 assert.equal(sample(u,1.05,motionMemory(),{reduced:true}).rhythm,undefined);
});
test('Elites land on the same clock regardless of clip duration and no debris survives its envelope',()=>{
 const base={x:0,y:0,z:0,clone(){return {...this}}};
 for(const [id,key,chip] of [['A05','astra','leafChip'],['M06','monarch','giltChip'],['U09','union','alloyChip'],['B08','black_comet','cinderChip']]){
   const u=Object.freeze({id,x:0,y:0,sx:0,sy:1,at:1,faction:key,lastHit:{sx:0,sy:1,result:'predicted'}});
   const pose=(t,duration)=>planMotion(id,u,{yaw:0},1+t,battle,{name:'death',time:t},{death:duration},motionMemory(),{terminal:{name:'death',at:1}});
   assert.deepEqual(pose(.51,.6).offsets,pose(.51,1.1).offsets);
   assert.ok(pose(.25,1).settle<.22&&pose(.51,1).settle>.9);
   for(const age of [-.01,.14,.31,.49,.55,.65,.85,1.01,1.16]){
     const parts=[];
     landingFragments(u,base,age,key,(...args)=>parts.push(args));
     if(age<.25||age>1.15)assert.equal(parts.length,0);
     if(age>.5&&age<.8)assert.ok(parts.some(v=>v[0]===chip));
     if(age<.50)assert.ok(parts.every(v=>v[0]!==chip));
     for(const [,p] of parts)assert.ok(p.y>=0&&Math.hypot(p.x,p.z)<.86);
   }
   const reduced=[];
   const actors=new Map([[u,{g:{visible:true,position:base},exit:{name:'death',at:1}}]]);
   finishField({},1.59,{particles:true,reduced:true},actors,k=>reduced.push(k));
   assert.deepEqual(reduced,[]);
 }
});
