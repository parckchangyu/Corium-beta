import test from 'node:test';
import assert from 'node:assert/strict';
import {poseHandoff,handoffWeight,motionMemory,planMotion,ROSTER_MOTION} from '../dist/territos/v17/union-action-polish.js';
import {selectEliteMotion} from '../dist/territos/v17/elite-motion-events.js';
import {basicRange} from '../dist/territos/v17/basic-attacks.js';

const legs=['pelvis','left_thigh','left_shin','left_foot','right_thigh','right_shin','right_foot'];
const arms=['left','right'].flatMap(s=>['upper_arm','forearm','hand'].map(k=>s+'_'+k));
const upper=['head','chest',...arms];
const d={walk:.6,attack:.52,critical:.68,dodge:.38,idle:2.4};
const cue=Object.freeze({id:'C09',phase:'release',effect:'evade',at:8,side:0,caster:1});
const battle={phase:'action',winner:null,skillCues:[cue]};

test('a short windup after movement finishes by contact, even if first seen late',()=>{
 for(const from of ['walk','dodge','relock']){
   const u=Object.freeze({windup:{at:8,duration:.063}});
   const h=poseHandoff(from,{phase:'windup'},u,{},8.018);
   const [eyes,chest,hand]=upper.map(k=>handoffWeight(h,k,8.018,.4));
   assert.ok(eyes>chest&&chest>hand&&hand>0);
   for(const k of upper)assert.equal(handoffWeight(h,k,8.063,.95),1);
   for(const k of legs)assert.equal(handoffWeight(h,k,8.018,.4),.4);
 }
});

test('attack to dodge keeps the push-off and takes both arms together on all 80 elites',()=>{
 for(const id of Object.keys(ROSTER_MOTION)){
   const u=Object.freeze({id,deployment:1,side:0,live:true,hp:100,curhp:100,rng:basicRange(id),
     sx:2,sy:3,x:3,y:3,stepAt:8,stepDuration:.19,entryAt:0,
     strike:{at:7.88,result:'hit',beat:0,duration:.26}});
   const p={field:true,moving:true,travel:0,progress:0,yaw:0};
   const m=selectEliteMotion(u,p,8,battle,d);
   const plan=planMotion(id,u,p,8,battle,m,d,motionMemory());
   assert.equal(plan.name,'dodge');
   const h=poseHandoff('attack',plan,u,m,8.03);
   assert.equal(h.at,cue.at);
   for(const k of legs)assert.equal(handoffWeight(h,k,8,.9),.9);
   const mix=t=>upper.map(k=>handoffWeight(h,k,t,.9));
   const first=mix(8),next=mix(8.03);
   assert.ok(first[0]>first[1]&&first[1]>first[2]&&first[2]>0);
   assert.ok(next.every((v,i)=>v>first[i]&&v<=1));
   assert.equal(new Set(next.slice(2)).size,1);
   assert.deepEqual(mix(8.03),next);
   assert.ok(mix(8.09).every(v=>v===1));
   const after={...u,strike:{at:8.2,result:'hit',beat:1,duration:.26}};
   const stay={field:true,travel:1,moving:false,yaw:Math.PI};
   const attack=selectEliteMotion(after,stay,8.2,battle,d);
   const hit=planMotion(id,after,stay,8.2,battle,attack,d,motionMemory());
   assert.equal(hit.phase,'impact');
   for(const from of ['relock','dodge','walk']){
     const land=poseHandoff(from,hit,after,attack,8.2);
     for(const k of ['chest',...arms,...legs])assert.equal(handoffWeight(land,k,8.2,.9),.9);
     assert.ok(handoffWeight(land,'head',8.2,.9)<.9);
     assert.equal(handoffWeight(land,'head',8.25,1),1);
   }
 }
});

test('recovery follows through in the arms after the gaze settles, without bleeding into unrelated actions',()=>{
 const idle={phase:'idle',name:'idle'};
 const tail=poseHandoff('critical',idle,{}, {},9);
 assert.equal(handoffWeight(tail,'head',9.1,1),1);
 assert.ok(handoffWeight(tail,'chest',9.1,1)>handoffWeight(tail,'left_hand',9.1,1));
 for(const k of upper)assert.equal(handoffWeight(tail,k,9.17,1),1);
 for(const from of ['hit','deploy','retreat','guard','idle',null]){
   assert.equal(poseHandoff(from,idle,{}, {},9),undefined);
 }
 assert.equal(poseHandoff('attack',{name:'skill'},{},{skillId:'C07'},9),undefined);
 assert.equal(handoffWeight(null,'head',9,.32),.32);
});
