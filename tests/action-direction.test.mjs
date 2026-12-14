import {test} from 'node:test';
import assert from 'node:assert/strict';
import '../dist/territos/v17/action-direction.js';
import {attackBeat,planMotion,motionMemory,ROSTER_MOTION} from '../dist/territos/v17/union-action-polish.js';
const director=globalThis.CoriumDirection;
const camera=()=>({dx:0,dy:0,zoom:null});
const scene=()=>({phase:'action',winner:null,round:4,captains:[],site:[0,2],left:8});
const flare=(x,y,at=1,result='hit')=>({x,y,live:true,impact:{sx:x,sy:y+1,at,result}});
const shot=()=>({at:0,faction:'union',tiles:[{x:4,y:3},{x:3,y:4},{x:5,y:4}]});
const sample=(s,t,c,lock=false,reduce=false,cinema=false)=>{
 director.advance(s,t,c,844,390,lock,reduce,cinema);
 return director.view(s,c,1.42);
};
test('No hidden trap, unissued plan, pending impact, or standing target attracts attention',()=>{
 const s=scene();
 s.captains.push({...flare(3,3,12),order:{to:{x:2,y:1}}});
 s.skillCues=[{id:'SB02',effect:'trap',side:1,at:1,phase:'release',x:3,y:3}];
 assert.deepEqual(director.read(s,1.1),{lead:undefined,second:undefined,peak:0,incoming:0});
 s.ultimateCues=[shot()];
 assert.equal(director.read(s,1.98).peak,0);
 assert.ok(director.read(s,2.05).peak>.94);
 assert.ok(!director.read(s,2.95).lead);
});
test('Simultaneous exchanges preserve both subjects. A critical hit overrides a minor exchange.',()=>{
 const s=scene();
 s.captains=[flare(1,1),flare(6,5,1,'predicted'),flare(5,5)];
 const {lead,second}=director.read(s,1.05);
 assert.equal(lead.kind,'critical');assert.equal(lead.x,6);assert.equal(second.x,1);
 s.captains.reverse();assert.deepEqual(director.read(s,1.05).lead,lead);
});
test('Automatic framing is bounded and freezes while aiming. Projection reads are side-effect free.',()=>{
 const c=Object.freeze(camera()),s=Object.freeze({...scene(),ultimateCues:[shot()]});
 const before=JSON.stringify(s);
 let frame;
 for(let i=0;i<=55;i++){
   frame=sample(s,i/30,c);
   assert.ok((frame.zoom||1.42)<=1.42*1.121);
   assert.ok(Math.abs(frame.dx)<=32&&Math.abs(frame.dy)<20);
 }
 assert.ok(frame.zoom>1.48);
 for(let i=56;i<78;i++){
   const held=sample(s,i/30,c,true);
   assert.deepEqual(held,frame);
   assert.deepEqual(director.view(s,c,1.42),frame);
 }
 assert.equal(JSON.stringify(s),before);
 assert.equal(sample(s,.1,c),c);
 assert.equal(sample(s,.2,c,false,true),c);
 assert.equal(sample(s,.3,c,false,false,true),c);
});
test('Manual framing and command views hold across the whole screen, including on round change',()=>{
 const s={...scene(),ultimateCues:[shot()]};
 for(const c of [{...camera(),zoom:2.33},{...camera(),orbit:.7},{...camera(),dy:25}]){
   for(let i=0;i<66;i++)assert.equal(sample(s,i/30,c),c);
 }
 const c=camera();
 sample(s,0,c);sample(s,.9,c);
 s.phase='command';assert.equal(sample(s,1,c),c);assert.equal(director.frame(s),undefined);
 s.phase='action';s.round++;assert.equal(sample(s,1,c),c);
});
test('Local contact holds resolve on schedule with four distinct follow-through timings on 80 rigs',()=>{
 for(const critical of [false,true]){
   const span=critical?.55:.31;
   const curves=new Set();
   for(let j=0;j<4;j++){
     const q=Array.from({length:101},(_,i)=>attackBeat(j,span*i/100,span,critical));
     assert.equal(q[0],0);assert.equal(q.at(-1),1);assert.equal(q[3],0);
     assert.ok(q.every((v,i)=>!i||q[i-1]<=v));
     curves.add(q.join(','));
   }
   if(!critical)assert.equal(curves.size,4);
 }
 for(const id of Object.keys(ROSTER_MOTION)){
   const mem=motionMemory();
   for(let j=0;j<4;j++){
     const u={id,x:2,y:1,strike:{at:1+j,duration:.26},side:0,deployment:1};
     const read=t=>planMotion(id,u,{},1+j+t,{}, {name:'attack',time:t},{attack:.48},mem);
     const pose=read(0);
     assert.equal(pose.phase,'impact');
     assert.equal(read(.01).t,pose.t);
     assert.equal(read(.31).phase,'recover');
   }
 }
});
