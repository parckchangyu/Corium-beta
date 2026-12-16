import assert from 'node:assert/strict';
import test from 'node:test';
import {arrivalStep} from '../dist/territos/v17/combat-footwork.js';

function settle(angle,elapsed=0,{shot=false,heading=0}={}){
 const u=Object.freeze({stepAt:1,stepDuration:.5,sx:3,sy:4,x:3+Math.sin(heading),y:4+Math.cos(heading),
   locomotion:Object.freeze({at:1,entry:true,exit:false}),strike:Object.freeze({at:1.5})});
 const p=Object.freeze({field:true,yaw:heading-angle});
 return arrivalStep({name:'attack',delivery:{attack:true,shot}},u,p,1.5+elapsed);
}

test('a tight pivot distributes the turn between the hips and boots without twisting through the body',()=>{
 for(const shot of [false,true])for(const heading of [0,Math.PI/2,Math.PI,-Math.PI/4]){
   for(let i=0;i<=36;i++){
     const a=Math.PI*i/36,forward=settle(a,0,{shot,heading}),back=settle(-a,0,{shot,heading});
     for(const s of [forward,back]){
       assert.ok(Math.abs(s.hipYaw)<=1.12&&Math.abs(s.toeYaw)<=.69);
       assert.ok(s.pivot>=0&&s.pivot<=1);
       if(a<1.12){
         assert.equal(s.pivot,0);
         assert.equal(s.toeYaw,0);
         assert.equal(s.hipYaw,s.turn);
       }
       if(a>=Math.PI/2)assert.equal(s.pivot,1);
     }
     assert.ok(Math.abs(forward.pivot-back.pivot)<1e-10);
     // Both signed representations of a half turn are valid.
     if(i<36){
       assert.ok(Math.abs(forward.hipYaw+back.hipYaw)<1e-10);
       assert.ok(Math.abs(forward.toeYaw+back.toeYaw)<1e-10);
     }
   }
 }
});

test('the pivot eases out on the combat clock, including skipped or repeated frames',()=>{
 for(const shot of [false,true])for(const angle of [-Math.PI,Math.PI*.75,Math.PI/2]){
   const sample=t=>settle(angle,t,{shot});
   const start=sample(0),middle=sample(.07);
   assert.equal(start.pivot,1);
   let prior=start;
   for(let i=1;i<=36;i++){
     const pose=sample(i/180);
     if(!pose)break;
     assert.ok(pose.pivot<prior.pivot);
     assert.ok(Math.abs(pose.toeYaw)<Math.abs(prior.toeYaw));
     assert.ok(pose.load>prior.load);
     prior=pose;
   }
   assert.ok(prior.pivot<.02);
   assert.equal(sample(.2),undefined);
   assert.deepEqual(sample(.07),middle);
   assert.deepEqual(sample(0),start);
 }
});
