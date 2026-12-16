import test from 'node:test';
import assert from 'node:assert/strict';
import {groundHistory} from '../dist/territos/v17/field-weather.js';
import {bootBeats,footArc} from '../dist/territos/v17/walk-cycle.js';
import {basicRange} from '../dist/territos/v17/basic-attacks.js';
import {selectEliteMotion} from '../dist/territos/v17/elite-motion-events.js';
import {motionMemory,planMotion,ROSTER_MOTION} from '../dist/territos/v17/union-action-polish.js';

const durations={idle:2.4,walk:.6,skill:.62,cast:.42,hit:.24};
const field={phase:'action'};
function sample(id,travel,{duration=.5,entry=true,exit=true,index=2,diagonal=false,skill=false,passing=false}={}){
 const u=Object.freeze({id,passing,live:true,deployment:4,side:0,rng:basicRange(id),sx:2,sy:2,x:diagonal?3:2,y:3,
    stepAt:1,stepDuration:duration,locomotion:{at:1,index,entry,exit}});
 const p=Object.freeze({moving:true,progress:.45,travel,field:true,yaw:diagonal?Math.PI/4:0});
 const now=1+.45*duration;
 const battle=skill?{...field,skillCues:[{caster:4,side:0,id:'C07',phase:'release',effect:'shield',at:1.05}]}:field;
 const motion=selectEliteMotion(u,p,now,battle,durations,{});
 return planMotion(id,u,p,now,battle,motion,durations,motionMemory());
}

test('alternating steps lock the contact point against straight and diagonal travel',()=>{
 for(const length of [1,Math.SQRT2])for(const run of [0,.5,1])for(const heavy of [true,false]){
   for(const [sign,start] of [[-1,.25],[1,.75]]){
     const foot=f=>footArc(f,sign,length,run,heavy);
     const plant=foot(start);
     assert.ok(plant.pitch<0&&plant.z>0);
     for(let i=0;i<=18;i++){
       const step=i/100,held=foot(start+step);
       assert.ok(Math.abs(held.z+step*length-plant.z)<1e-6);
       assert.equal(held.y,0);
     }
     assert.ok(foot(start+.35).pitch>0);
     assert.ok(foot(start+.62).y>.035);
     for(let i=0;i<=100;i++){
       const f=i/100,a=foot(f),b=footArc(f+.5,-sign,length,run,heavy);
       for(const key of ['z','y','pitch'])assert.ok(Math.abs(a[key]-b[key])<1e-10);
       assert.ok(Math.abs(a.z)<.205&&a.y>=0&&a.y<.08);
     }
   }
 }
});

test('80 walking rigs respect actual travel, load and release while the upper body casts',()=>{
 for(const id of Object.keys(ROSTER_MOTION)){
   const a=sample(id,.25),b=sample(id,.75),casting=sample(id,.25,{skill:true});
   assert.equal(casting.name,'skill',id);
   assert.deepEqual(casting.gait,a.gait,id);
   assert.equal(a.gait.f,.25,id);
   assert.equal(b.gait.f,.75,id);
   assert.ok(Math.abs(a.shift[0]-b.shift[0])<.015,id);
   assert.ok(Math.abs(a.offsets.pelvis[2]-b.offsets.pelvis[2])<2,id);
   assert.ok(a.offsets.pelvis[1]*a.offsets.chest[1]<0,id);
   assert.ok(b.offsets.pelvis[1]*b.offsets.chest[1]<0,id);
   assert.equal(sample(id,0,{entry:false}).gait.load,0,id);
   assert.equal(sample(id,1,{exit:false}).gait.load,0,id);
   const fast=sample(id,.25,{diagonal:true,duration:.30});
   assert.equal(fast.gait.length,Math.SQRT2,id);
   assert.ok(fast.gait.run>a.gait.run,id);
   const last=sample(id,1),next=sample(id,0,{index:3});
   for(const name of ['pelvis','chest','head']){
     last.offsets[name].forEach((x,i)=>assert.ok(Math.abs(x-next.offsets[name][i])<1e-9,id));
   }
 }
});

test('staggered stances change the leading boot and the print, preserving the brake beat',()=>{
 const balance={},temperaments=new Set();
 for(const id of Object.keys(ROSTER_MOTION)){
   const u={id,live:true,sx:1,sy:2,x:2,y:2,stepAt:1,stepDuration:.5,
     locomotion:{at:1,index:1,entry:true,exit:false}};
   const {steps}=groundHistory().sample({phase:'action',round:1,captains:[u],elapsed:1.5},1.5);
   const pose=sample(id,.25),lead=pose.gait.lead;
   assert.equal(Math.abs(lead),1);
   if(['B03','U03','A09','A12','U19'].includes(id))assert.equal(lead,id==='U03'?1:-1);
   balance[id[0]]=(balance[id[0]]??0)+lead;
   temperaments.add(pose.temperament);
   assert.deepEqual(steps.map(s=>s.boot),[lead,-lead]);
   assert.deepEqual(steps.map(s=>s.brake),[false,true]);
   assert.ok(lead*(steps[0].y-steps[1].y)>0);
 }
 assert.deepEqual(balance,{U:0,B:0,A:0,M:0});
 assert.equal(temperaments.size,6);
});

test('each elite has repeatable carriage, moving the shoulders clear during a swap',()=>{
 const lifts=new Set(),styles=new Map();
 for(const id of Object.keys(ROSTER_MOTION)){
   const normal=sample(id,.46),passing=sample(id,.46,{passing:true});
   assert.deepEqual(sample(id,.46).gait,normal.gait,id);
   assert.equal(normal.gait.correction,null,id);
   assert.ok(passing.gait.correction,id);
   assert.equal(normal.gait.lift,passing.gait.lift,id);
   assert.ok(passing.offsets.chest[1]<normal.offsets.chest[1]-8,id);
   assert.ok(passing.offsets.head[1]>normal.offsets.head[1]+8,id);
   assert.deepEqual(sample(id,1,{passing:true}).offsets,sample(id,1).offsets,id);
   if(['heavy','rifle','mount','bow'].includes(normal.delivery.family)){
     for(const part of ['left_upper_arm','left_forearm','left_hand','right_hand']){
       assert.deepEqual(passing.offsets[part],normal.offsets[part],id+' '+part);
     }
   }
   lifts.add(normal.gait.lift.toFixed(4));
   if(!normal.gait.heavy)styles.set(normal.temperament,normal.offsets.chest[0].toFixed(3));
 }
 assert.ok(lifts.size>24);
 assert.equal(new Set(styles.values()).size,6);
});

test('each rig has its own pair of heel strikes, linked to the shoulder cycle and prints',()=>{
 const early=new Set(),late=new Set(),intervals=new Set();
 for(const id of Object.keys(ROSTER_MOTION)){
   const u={id,side:0,live:true,sx:2,sy:1,x:2,y:2,stepAt:1,stepDuration:.5,
     locomotion:{at:1,index:2,entry:true,exit:true}};
   const beats=bootBeats(u),{front,rear}=beats;
   early.add(front); late.add(rear); intervals.add((rear-front).toFixed(4));
   assert.ok(front>.19&&front<.29&&rear>.73&&rear<.79,id);
   assert.deepEqual(bootBeats({...u,stepAt:2,locomotion:{at:2,index:3,entry:true,exit:false}}),beats,id);
   assert.notDeepEqual(bootBeats({...u,side:1}),beats,id);
   const history=groundHistory(),state={phase:'action',round:1,captains:[u]};
   for(const [f,sign,phase,count] of [[front,-1,.25,1],[rear,1,.75,2]]){
     const {gait}=sample(id,f);
     assert.deepEqual(gait.beats,beats,id);
     assert.ok(Math.abs(gait.phase-phase)<1e-9,id);
     const foot=q=>footArc(q,sign,gait.length,gait.run,gait.heavy,beats);
     const heel=foot(f),held=foot(f+.18);
     assert.ok(heel.pitch<0&&heel.y===0&&held.y===0,id);
     assert.ok(Math.abs(heel.z-held.z-.18)<1e-8,id);
     const at=u.stepAt+u.stepDuration*f;
     assert.equal(history.sample(state,at-.0001).steps.length,count-1,id);
     const prints=history.sample(state,at).steps;
     assert.equal(prints.length,count,id);
     assert.equal(prints.at(-1).at,at,id);
     assert.equal(prints.at(-1).boot,-sign*gait.lead,id);
   }
   assert.deepEqual(history.sample(state,1.5).steps,
     groundHistory().sample(state,1.5).steps,id);
 }
 assert.equal(early.size,80);
 assert.equal(late.size,80);
 assert.ok(intervals.size>30);
});

test('legacy step events keep their original two contacts',()=>{
 const u={id:'U06',live:true,sx:2,sy:1,x:2,y:2,stepAt:1,stepDuration:.5};
 assert.deepEqual(bootBeats(u),{front:.25,rear:.75});
 const {steps}=groundHistory().sample({phase:'action',round:1,captains:[u]},1.5);
 assert.deepEqual(steps.map(p=>p.at),[.25,.75].map(f=>1+.5*(.045+f*.91)));
});
