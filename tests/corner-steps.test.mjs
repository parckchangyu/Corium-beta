import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {bootBeats,firstBoot,footArc,supportCorrection} from '../dist/territos/v17/walk-cycle.js';

const source=readFileSync(new URL('../dist/territos/v17/combat-art.js',import.meta.url),'utf8');
const position=vm.runInNewContext(source+'\nCombatArt.position');
const {atan2,sin,cos,PI,hypot}=Math;
const travel=(a,b)=>hypot(a.x-b.x,a.z-b.z);

// Use the renderer's shortest turn and the live route's acceleration.
// Track representative sole centres in board coordinates, after yaw.
function sample(id,dx,dy,turn,passing,stepDuration,exit){
 const lead=firstBoot(id),from=atan2(dx,dy)-turn;
 const u=Object.freeze({id,sx:3,sy:3,x:3+dx,y:3+dy,passing,stepAt:0,stepDuration,
   locomotion:Object.freeze({at:0,entry:!passing,exit})});
 return (time,front)=>{
   const p=position(u,time*stepDuration),f=p.travel;
   const angle=atan2(u.x-p.x,u.y-p.y)-from,t=Math.min(1,p.progress/.32);
   p.turn=atan2(sin(angle),cos(angle));
   p.yaw=from+p.turn*t*t*(3-2*t);
   const correction=supportCorrection(u,Object.freeze(p),f,lead,turn);
   const sign=front?-lead:lead;
   const [x,z]=correction?.[sign>0?'left':'right']??[0,0];
   const run=Math.min(1,(.52-stepDuration)/.24);
   const arriving=passing&&!front&&f>=.75;
   const lateral=x+sign*(arriving?.147:.093);
   const forward=z+(arriving?1-f-.04:footArc(f,sign*lead,1,run,false,bootBeats(u)).z+.008);
   return {x:p.x+cos(p.yaw)*lateral+sin(p.yaw)*forward,
           z:p.y-sin(p.yaw)*lateral+cos(p.yaw)*forward};
 };
}

test('both supports stay planted through quarter turns, including a braking turn',()=>{
 for(const id of ['U03','B03'])for(const turn of [-PI/2,PI/2]){
   for(const d of [.5,.3])for(const exit of [true,false]){
     const point=sample(id,1,0,turn,false,d,exit);
     assert.ok(travel(point(0,false),point(.05,false))<.005);
     const start=point(.25,true);
     for(let i=26;i<=49;i++)assert.ok(travel(start,point(i/100,true))<.005);
   }
 }
});

test('a passing pair transfers weight along the actual curved lanes on either axis',()=>{
 for(const id of ['U03','B03'])for(const [x,y] of [[1,0],[-1,0],[0,1],[0,-1]]){
   const point=sample(id,x,y,0,true,.5,false);
   const plant=point(.30,true),last=point(.77,false);
   for(let i=31;i<=49;i++)assert.ok(travel(plant,point(i/100,true))<.006);
   assert.ok(travel(last,point(.97,false))<.006);
   assert.deepEqual(plant,point(.30,true));
 }
});

test('straight steps and completed turns skip correction, even after a reversal',()=>{
 const u={sx:1,sy:1,x:1,y:2};
 assert.equal(supportCorrection(u,{yaw:0},.1,1,0),null);
 assert.equal(supportCorrection(u,{yaw:0,progress:.32},.30,1,PI),null);
 for(let i=1;i<32;i++){
   const f=i/100,t=f/.32,yaw=PI*(1-t*t*(3-2*t));
   const {left,right}=supportCorrection(u,{yaw},f,-1,-PI);
   assert.ok(hypot(...left)<=.121&&hypot(...right)<=.121);
 }
});

test('early contacts support the turn as soon as the heel arrives',()=>{
 for(const id of ['U06','B04','A07','M03']){
   const beats=bootBeats({id,stepAt:0,locomotion:{at:0}});
   for(const turn of [-PI/2,0,PI/2]){
     const passing=turn===0,point=sample(id,1,0,turn,passing,.5,!passing);
     const at=passing?.045+.91*beats.front:beats.front;
     assert.ok(travel(point(at,true),point(at+.16,true))<.005,id);
   }
 }
});
