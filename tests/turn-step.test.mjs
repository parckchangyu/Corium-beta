import test from 'node:test';
import assert from 'node:assert/strict';
import {openSync,readSync,closeSync} from 'node:fs';
import {applyTurnStep,turnFootfall,turnAnkle} from '../dist/territos/v17/turn-step.js';

test('a quarter turn lifts only the outside leg and a reversal transfers the load before lifting the other',()=>{
 for(const size of [65,90,115,125,135,150,180]){
   let first=0,second=0,grounded=false;
   for(let k=1;k<100;k++){
     const s=turnFootfall(size*Math.PI/180,k/100);
     assert.equal(s.open*s.catchUp,0);
     if(first>0&&!s.open&&!s.catchUp)grounded=true;
     if(s.catchUp)assert.ok(grounded);
     first=Math.max(first,s.open);second=Math.max(second,s.catchUp);
   }
   assert.ok(first>.99);
   if(size<=90)assert.equal(second,0);
   if(size>=150)assert.ok(second>.99);
 }
});

// Only the skeleton is needed here. Read the GLB's JSON chunk rather than
// decoding textures or requiring the external Three.js package in npm test.
function ankles(id){
 const path='source-assets/three/'+(id[0]==='M'?'monarch':'roster-v4')+'/'+id+'.glb';
 const fd=openSync(path,'r');
 const read=n=>{
   const out=Buffer.alloc(n);
   assert.equal(readSync(fd,out),n);
   return out;
 };
 let nodes;
 try{
   const header=read(20);
   nodes=JSON.parse(read(header.readUInt32LE(12))).nodes;
 }finally{closeSync(fd)}
 return [-1,1].map(sign=>{
   const prefix=sign>0?'left_':'right_';
   const [x,y,z]=['pelvis',prefix+'thigh',prefix+'shin',prefix+'foot']
     .map(key=>nodes.find(n=>n.name===key).translation)
     .reduce((a,b)=>a.map((v,i)=>v+b[i]));
   return {sign,start:{x,y,z},goal:{}};
 });
}

test('all 80 models pivot on a stable ankle, keep the opposite foot clear and never cross the centreline',()=>{
 for(const f of 'UBAM')for(let i=1;i<=20;i++){
   const id=f+String(i).padStart(2,'0'),legs=ankles(id);
   for(const turn of [Math.PI,-Math.PI,Math.PI/2,-Math.PI/2]){
     for(let k=1;k<40;k++){
       const step=turnFootfall(turn,k/40);
       for(const leg of legs){
         turnAnkle(leg,step);
         const {goal,start,sign}=leg;
         assert.ok(goal.x*sign>=.066&&Math.abs(leg.yaw)<.71,id);
         const first=sign*turn<0;
         if(first?!step.open:!step.catchUp)assert.equal(goal.y,start.y);
         else assert.ok(goal.y>start.y&&goal.y<start.y+.052,id);
         if((first&&k===34)||(!first&&k===6)){
           const a=turn*(step.progress-(first?1:0));
           const x=goal.x*Math.cos(a)+goal.z*Math.sin(a);
           const z=goal.z*Math.cos(a)-goal.x*Math.sin(a);
           assert.ok(Math.hypot(x-start.x,z-start.z)<.00001,id);
         }
       }
     }
   }
 }
});

test('no extra pose outside the turn, on small glances, or while the legs have another job',()=>{
 const r=Object.freeze({});
 for(const [turn,progress] of [[NaN,.5],[0,.6],[.4,.2],[2,0],[2,1],[2,-1],[2,Infinity]]){
   assert.equal(turnFootfall(turn,progress),undefined);
   applyTurnStep(null,r,{turnStep:{turn,progress}});
 }
 for(const key of ['gait','arrival','pivot','forced','relock'])
   applyTurnStep(null,r,{turnStep:{turn:2,progress:.5},[key]:{}});
});
