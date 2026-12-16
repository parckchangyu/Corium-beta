import test from 'node:test';
import assert from 'node:assert/strict';
import {fieldAlert} from '../dist/territos/v17/field-alert.js';
import {breeze} from '../dist/territos/v17/battle-life.js';
import {motionMemory,planMotion,ROSTER_MOTION} from '../dist/territos/v17/union-action-polish.js';

const actor=Object.freeze({id:'U01',side:1,x:3,y:3,live:true,curhp:85,entryAt:1});
const fall=Object.freeze({at:10,type:'fall',x:4,y:3});
const scene=(...cues)=>({phase:'command',environment:{kind:'rockfall',cues}});
function sample(now,battle=scene(),u=actor,p={}){
 const joints={};
 const alert=fieldAlert(u.id,u,p,now,battle,(key,x,y=0,z=0)=>{
   assert.ok(key==='head'||key==='chest',key);
   assert.ok([x,y,z].every(a=>Number.isFinite(a)&&Math.abs(a)<17),u.id);
   joints[key]=[x,y,z];
 });
 if(!alert){assert.deepEqual(joints,{});return}
 assert.ok(alert.strength>0&&alert.strength<=1);
 return {...alert,...joints};
}

test('all 80 rigs look up before the stone lands, then tuck and settle on the public clock',()=>{
 const battle=scene(fall),poses=new Set();
 for(const id of Object.keys(ROSTER_MOTION)){
   const u=Object.freeze({...actor,id});
   const rise=sample(10.21,battle,u),land=sample(10.45,battle,u);
   assert.equal(rise.kind,'fall');
   assert.ok(rise.head[0]<0&&rise.head[1]>0&&rise.chest[0]===0,id);
   assert.ok(land.head[0]>0&&land.chest[0]>0,id);
   assert.equal(sample(10.91,battle,u),undefined);
   assert.deepEqual(sample(10.45,{...battle,pause:true},u),land);
   poses.add(JSON.stringify([rise.head,land.chest]));
 }
 assert.equal(poses.size,80);
});

test('the same gust travels with grass and cloth, changing local side when an actor turns',()=>{
 const coast={phase:'action',environment:{kind:'none',cues:[]}};
 const east={...actor,x:6};
 assert.ok(breeze(8.12,-.5,-.5).power>.8&&breeze(8.12,2.5,-.5).power<.3);
 const a=sample(8.12,coast),b=sample(8.12,coast,actor,{yaw:Math.PI});
 assert.equal(a.kind,'gust');
 assert.ok(a.head[1]<0&&Math.abs(a.head[1]+b.head[1])<1e-8);
 assert.ok(Math.abs(a.chest[2]+b.chest[2])<1e-8);
 assert.equal(sample(8.12,coast,east),undefined);
 assert.equal(sample(10.1,coast,east).kind,'gust');
 assert.equal(sample(10.1,coast),undefined);
 assert.deepEqual(sample(8.12,coast),a);
});

test('the nearer cue wins a shower independent of draw order, with a soft falloff over three cells',()=>{
 const left={...fall,x:2},far={...fall,x:5},t=10.27;
 const one=sample(t,scene(fall));
 assert.deepEqual(sample(t,scene(left,fall)),sample(t,scene(fall,left)));
 assert.deepEqual(sample(t,scene(left,far)),sample(t,scene(left)));
 assert.ok(sample(t,scene(far)).strength<one.strength);
 assert.ok(sample(t,scene(fall),actor,{yaw:Math.PI}).head[1]<0);
 assert.equal(sample(t,scene({...fall,x:6})),undefined);
 assert.equal(sample(t,scene({...fall,type:'future'})),undefined);
});

test('a discharge uses the square centre, while the two ends of a vein arc have opposite pitches',()=>{
 const at=(type,t)=>sample(10+t,{phase:'command',environment:{
   kind:type==='pulse'?'pulse':type==='break'?'rockfall':'vein',
   cues:[type==='pulse'?{type,at:10,x:3,y:3,size:2}:{...fall,type}]
 }});
 assert.ok(at('pulse',.25).head[1]>0);
 assert.ok(at('bloom',.22).head[0]<0&&at('bloom',.55).head[0]>0);
 assert.ok(at('ebb',.22).head[0]>0&&at('ebb',.55).head[0]<0);
 for(const [kind,end] of [['pulse',.64],['break',.58],['bloom',.87],['ebb',.87]]){
   assert.equal(at(kind,.26).kind,kind);
   assert.equal(at(kind,end+.001),undefined);
 }
});

test('future and superseded cues, unavailable actors and non-field poses leave no offsets',()=>{
 const field=scene(fall),t=10.35;
 for(const now of [9.98,10,10.02])assert.equal(sample(now,field),undefined);
 for(const patch of [{hidden:true},{live:false},{curhp:0},{entryAt:10.1},{deployedAt:10.1},
   {stepAt:10.2},{impact:{at:10}}])assert.equal(sample(t,field,{...actor,...patch}),undefined);
 for(const p of [{field:false},{moving:true},{lookAhead:-.4},{miss:{}},{yaw:NaN}])
   assert.equal(sample(t,field,actor,p),undefined);
 for(const patch of [{winner:0},{phase:'ended'},{environment:null}])
   assert.equal(sample(t,{...field,...patch}),undefined);
});

test('enemy command and environment forecasts are never sampled, including after a seek',()=>{
 function protect(source,keys){
   for(const key of keys)Object.defineProperty(source,key,{get(){assert.fail('read '+key)}});
   return Object.freeze(source);
 }
 const u=protect({...actor},['order','commands','route','commandComplete','windup']);
 const environment=protect({kind:'rockfall',cues:Object.freeze([fall])},['seed','warning','next','order']);
 const battle=protect({phase:'command',environment},['ready','castQueue','skillCues','zones']);
 for(const t of [10.34,11.6,8.12,10.34])assert.deepEqual(sample(t,battle,u),sample(t,scene(fall)));
});

test('the field dispatcher preserves root and limbs, and yields to orders, actions and reduced motion',()=>{
 const pose=(u,{phase='action',name='idle',options={},active=true}={})=>
   planMotion(u.id,u,{field:true,yaw:0},10.45,{...scene(...(active?[fall]:[])),phase,captains:[u]},
     {name,time:.45},{[name]:1},motionMemory(),options);
 for(const id of Object.keys(ROSTER_MOTION)){
   const u={...actor,id,side:0,deployment:1};
   const watch=pose(u),quiet=pose(u,{active:false});
   assert.equal(watch.alert.kind,'fall');
   assert.deepEqual(watch.shift,quiet.shift);
   for(const key of new Set([...Object.keys(watch.offsets),...Object.keys(quiet.offsets)])){
     if(key!=='head'&&key!=='chest')assert.deepEqual(watch.offsets[key],quiet.offsets[key],id+' '+key);
   }
 }
 const local={...actor,side:0,deployment:1};
 assert.equal(pose(local,{phase:'command'}).alert.kind,'fall');
 assert.equal(pose({...local,order:{kind:'attack'}},{phase:'command'}).alert,undefined);
 for(const name of ['guard','attack','walk','cast','hit','heal','dodge'])
   assert.equal(pose(actor,{name}).alert,undefined,name);
 for(const options of [{reduced:true},{showcase:true}])
   assert.equal(pose(actor,{options}).alert,undefined);
});
