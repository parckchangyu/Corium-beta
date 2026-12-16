import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {installMotionReceipts} from '../tools/art/motion-receipts.mjs';
import {forcedFrame} from '../dist/territos/v17/forced-motion.js';
import {groundHistory} from '../dist/territos/v17/field-weather.js';
import {selectEliteMotion} from '../dist/territos/v17/elite-motion-events.js';
import {joinedArms,fitting} from '../dist/territos/v17/armament.js';
import {planMotion,ROSTER_MOTION,motionMemory} from '../dist/territos/v17/union-action-polish.js';

const clips={idle:2.4,walk:.6,hit:.28,guard:.36,skill:.62,cast:.55,dodge:.36,attack:.52,death:.9};
const recipient=Object.freeze({id:'A09',side:0,live:true,deployment:11,x:4,y:3,sx:3,sy:3,hp:100,curhp:100,
  stepAt:5,stepDuration:.28,locomotion:null});
const push=Object.freeze({at:5,side:1,caster:4,id:'C04',effect:'push',phase:'release',displaced:11,
  x:3,y:3,src:{x:2,y:3},arrival:Object.freeze({x:4,y:3})});
const pull=Object.freeze({...push,id:'FB01',effect:'pull',src:{x:6,y:3}});
const scene=(...cues)=>Object.freeze({phase:'action',winner:null,skillCues:Object.freeze(cues)});
function pose(u,age,battle=scene(push),options={},yaw=-Math.PI/2,memory=motionMemory()){
 const p={field:true,moving:age<.28,yaw,progress:Math.min(1,age/.28)};
 const m=selectEliteMotion(u,p,5+age,battle,clips,options);
 return planMotion(u.id,u,p,5+age,battle,m,clips,memory,options);
}

test('real push and hook releases interrupt a stride without changing gameplay or printing a new step',async()=>{
 const source=path=>readFileSync(new URL('../dist/territos/'+path,import.meta.url),'utf8');
 const raw=source('factions/actives.js');
 let patched;
 await installMotionReceipts((path,fn)=>{
   if(path==='territos/factions/actives.js')patched=fn(raw);
 },(s,anchor,replacement)=>{
   assert.equal(s.split(anchor).length,2,anchor);
   return s.replace(anchor,()=>replacement);
 });
 const run=(code,cue,crew=false)=>{
   const target={...recipient,id:crew?undefined:'A09',x:3,y:3,sx:3,sy:2,ix:3,iy:2,
     stepAt:4.75,stepDuration:.5,locomotion:{at:4.75,index:1}};
   const caster={...cue.src,side:1,id:'B02',live:true,deployment:4};
   const state={phase:'action',round:2,elapsed:5,skillMetrics:{},skillCues:[],captains:crew?[]:[target],troops:crew?[target]:[]};
   const ctx={state,caster,target,key:cue.id,FieldAbilities:{registerSkill(){}},audio(){},tilePosition:({x,y})=>({x,y})};
   vm.runInNewContext(source('v17/combat-art.js')+'\n'+code+'\nSeasonActives.entries.get(key).rule.apply(caster,target,[])',ctx);
   return {state,target};
 };
 for(const c of [push,pull]){
   const {state,target}=run(patched,c);
   assert.equal(state.skillCues[0].displaced,target.deployment);
   assert.equal(run(patched,c,true).state.skillCues[0].displaced,null);
   assert.equal(target.sy,2.5);
   assert.equal(target.locomotion,null);
   assert.equal(pose(target,.12,state).forced.kind,c.effect);
   assert.equal(groundHistory().sample(state,5.26).steps.length,0);
   const resumed={...target,x:5,sx:4,stepAt:5.15,stepDuration:.5,locomotion:{at:5.15,index:0}};
   assert.equal(pose(resumed,.2,state).clip,'walk');
   const interrupted={...target,stepAt:5.17,stepDuration:.19};
   assert.equal(forcedFrame(interrupted,{},5.21,state),undefined);
   delete state.skillCues[0].displaced;
   assert.equal(JSON.stringify(state),JSON.stringify(run(raw,c).state));
 }
});

test('force needs the actual release, its recipient, destination and visible step',()=>{
 const sample=(cue=push,patch={},state={})=>forcedFrame({...recipient,...patch},{field:true},5.1,{...scene(cue),...state});
 for(const c of [push,pull]){
   assert.equal(sample(c).kind,c.effect);
   assert.equal(sample(c,{sx:2.57,sy:3.31}).kind,c.effect);
   assert.equal(sample({...c,displaced:undefined}).kind,c.effect);
   assert.equal(sample({...c,displaced:undefined},{sx:2.57}),undefined);
   for(const change of [{side:0},{displaced:null},{displaced:10},{phase:'cast'},{phase:'impact'},
     {at:4.95},{effect:'dash'},{id:'SA02'},{arrival:{x:5,y:3}},{arrival:null},{x:4}])
     assert.equal(sample({...c,...change}),undefined);
   for(const change of [{deployment:17},{live:false},{hidden:true},{curhp:0},{id:null},
     {entryAt:5.05},{locomotion:{at:5}},{stepAt:4.98}])
     assert.equal(sample(c,change),undefined);
   for(const b of [{winner:0},{phase:'command'},{phase:'ended'}])assert.equal(sample(c,{},b),undefined);
 }
 assert.equal(forcedFrame(recipient,{},4.99,scene(push)),undefined);
 assert.equal(forcedFrame(recipient,{field:false},5.1,scene(push)),undefined);
 assert.equal(forcedFrame(recipient,{},5.47,scene(push)),undefined);
 assert.equal(pose(recipient,.14,scene({...push,displaced:8})).clip,'walk');
});

test('80 recipients recoil or resist, slide and catch without stepping or separating fixed grips',()=>{
 const roster=Object.keys(ROSTER_MOTION),takes=new Set();
 assert.equal(roster.length,80);
 for(const id of roster){
   const u=Object.freeze({...recipient,id});
   const empty=pose(u,.06,scene(),{},-Math.PI/2);
   assert.equal(empty.clip,'walk');
   const hit=pose(u,.06),tug=pose(u,.06,scene(pull));
   takes.add(hit.forced.take);
   assert.equal(hit.forced.phase,'recoil');assert.equal(tug.forced.phase,'resist');
   assert.ok(hit.offsets.chest[0]<tug.offsets.chest[0],id);
   for(const c of [push,pull]){
     const b=scene(c);
     for(const [dt,phase] of [[.149,'slide'],[.235,'brace'],[.31,'settle']]){
       const p=pose(u,dt,b);
       assert.equal(p.forced.kind,c.effect);assert.equal(p.forced.phase,phase);
       assert.equal(p.clip,'idle');assert.equal(p.gait,undefined);
       assert.ok(p.shift.every(n=>Number.isFinite(n)&&Math.abs(n)<.14));
       assert.ok(p.offsets.left_shin[0]>0&&p.offsets.right_shin[0]>0);
       for(const a of Object.values(p.offsets))assert.ok(a.every(n=>Number.isFinite(n)&&Math.abs(n)<75),id);
     }
     const tail=pose(u,.32,b),idle=pose(u,.32,scene());
     assert.notDeepEqual(tail.offsets.chest,idle.offsets.chest);
     if(joinedArms(id)||['rifle','heavy','pole','twin','dual','bow','hammer','staff'].includes(fitting(id,0).family))
       for(const key of Object.keys({...idle.offsets,...tail.offsets}))
         if(/arm|hand/.test(key))assert.deepEqual(tail.offsets[key],idle.offsets[key],id+' '+key);
     assert.deepEqual(pose(u,.47,b),pose(u,.47,scene()),id);
   }
 }
 assert.equal(takes.size,4);
});

test('repeat activations vary and low quality preserves the slide and landing',()=>{
 const u={...recipient,id:'B04'};
 const frames=[1,2,3,4].map(round=>pose(u,.14,{...scene(pull),round}));
 assert.equal(new Set(frames.map(p=>p.forced.take)).size,4);
 for(const c of [push,pull])for(const dt of [.12,.26,.34]){
   const low=pose(u,dt,scene(c),{low:true}),full=pose(u,dt,scene(c));
   assert.deepEqual(low.forced,full.forced);
   assert.deepEqual(low.shift,full.shift);
   for(const key of ['head','chest','pelvis','left_thigh','right_shin'])
     assert.deepEqual(low.offsets[key],full.offsets[key]);
   assert.notDeepEqual(low.offsets.left_upper_arm,full.offsets.left_upper_arm);
 }
});

test('lateral contact, skipped frames and rewind use the same clock, active actions keep priority',()=>{
 const u=recipient,m=motionMemory(),b=scene(push);
 const at=(age,yaw=0)=>pose(u,age,b,{},yaw,m);
 const direct=at(.124);
 assert.ok(direct.offsets.chest[2]*at(.124,Math.PI).offsets.chest[2]<0);
 for(const age of [.175,.315,.124,.124,.46]){
   const v=at(age);
   assert.deepEqual(v.offsets,pose(u,age,b,{},0).offsets);
 }
 for(const options of [{reduced:true},{showcase:true},{terminal:{name:'death',at:5.01}}])
   assert.equal(pose(u,.1,b,options).forced,undefined);
 const skill=pose(u,.17,scene(push,{at:5.1,id:'C07',effect:'shield',phase:'release',side:0,caster:11}));
 assert.equal(skill.name,'skill');assert.equal(skill.forced,undefined);
 const attack=pose({...u,strike:{at:5.1,result:'hit',beat:2,duration:.26}},.15);
 assert.equal(attack.name,'attack');assert.equal(attack.forced,undefined);
 const struck=pose({...u,impact:{at:5.1,sx:3,sy:2,x:4,y:3,take:0,result:'graze'}},.13);
 assert.equal(struck.reaction,'graze');assert.equal(struck.gait,undefined);
 const guard=pose({...u,commands:['guard'],actionIndex:0},.31);
 assert.equal(guard.name,'guard');assert.equal(guard.forced,undefined);
});
