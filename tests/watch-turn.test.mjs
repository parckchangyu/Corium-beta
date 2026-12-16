import test from 'node:test';
import assert from 'node:assert/strict';
import {faceNearest,commandTurn} from '../dist/territos/v17/field-direction.js';
import {fitting} from '../dist/territos/v17/armament.js';
import {planMotion,motionMemory,ROSTER_MOTION} from '../dist/territos/v17/union-action-polish.js';

const rad=Math.PI/180;
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,x+' vs '+y);
const row=(angle=0)=>({lastYaw:angle,g:{rotation:{y:angle}},faced:true});
const actor=(id,side=0)=>({id,side,live:true,deployment:3,x:3,y:3,hp:100,curhp:100,entryAt:0});
function observer(id,side,phase,start=0){
 const u=Object.freeze(actor(id,side));
 const foe=Object.freeze({...actor(side?'U01':'B01',1-side),deployment:5,x:3,y:6});
 const field={phase,round:3,captains:[u,foe],troops:[]},r=row(start*rad);
 const read=(dt,angle,options={})=>{
   const t=10+dt;
   const p={field:true,x:u.x,y:u.y};
   const positions=new Map([[u,p],[foe,{x:u.x+3*Math.sin(angle*rad),y:u.y+3*Math.cos(angle*rad)}]]);
   const watching=faceNearest(r,u,p,field,positions,t,!!options.reduced,options.busy);
   r.lastYaw=p.yaw=r.g.rotation.y;
   const plan=planMotion(id,u,p,t,field,{name:'idle',time:t},{idle:2},motionMemory(),options);
   return {watching,yaw:p.yaw,weight:plan.turnWeight,step:plan.turnStep,watch:plan.watch,head:plan.offsets.head};
 };
 return {read,r};
}

test('both sides respond to public turns with the same fitted load in command and action',()=>{
 const delays=new Set();
 for(const id of Object.keys(ROSTER_MOTION)){
   const turns=[];
   for(const phase of ['command','action'])for(const side of [0,1]){
     const {read}=observer(id,side,phase);
     const first=read(0,90);near(first.yaw,0);
     const delay=first.watch.lag;
     assert.ok(delay>0&&delay<.061);
     delays.add(delay.toFixed(3));
     const eyes=read(delay*.8,90);
     assert.ok(eyes.watch.gaze>0&&eyes.yaw===0&&!eyes.step);
     const turn=read(.12,90);
     assert.deepEqual(read(.12,90),turn);
     assert.equal(turn.weight?.kind,fitting(id,0).family,id);
     near(turn.step.turn,Math.PI/2);
     near(turn.step.progress,turn.yaw/turn.step.turn);
     turns.push(turn.yaw);
     const end=read(.37,90);near(end.yaw,Math.PI/2);
     assert.ok(!end.step&&!end.weight&&!end.watch.turning);
   }
   assert.equal(new Set(turns).size,1);
 }
 assert.ok(delays.size>=18);
});

test('small bearing changes use the head until the cumulative angle warrants a new plant',()=>{
 for(const phase of ['command','action'])for(const side of [0,1]){
   const {read}=observer('U01',side,phase,174);
   read(0,174);read(.4,174);
   for(const [i,a] of [178,-179,-176,-172].entries()){
     const small=read(.5+.1*i,a);near(small.yaw,174*rad);
     near(small.watch.gaze,(a<0?360+a:a)-174);
     assert.ok(!small.step&&!small.weight&&!small.watch.turning);
   }
   const cross=read(.84,-148);
   assert.ok(cross.watch.turning&&cross.yaw>174*rad&&cross.step.turn>0);
   assert.deepEqual(read(.84,-148),cross);
   const settled=read(1.3,-148);near(settled.yaw,-148*rad);
   near(read(1.4,-152).watch.gaze,-4);
 }
});

test('a deliberate pivot is immediate, cancels observation, and has no reaction delay',()=>{
 const {read,r}=observer('A20',0,'command');
 read(0,180);
 assert.equal(read(.01,180,{busy:true}).watching,false);
 assert.equal(r.watch,null);
 const aim=t=>{
   const p={};r.g.rotation.y=-Math.PI/2;
   commandTurn(r,p,10+t,true,true);r.lastYaw=r.g.rotation.y;
   return p;
 };
 aim(.01);const mid=aim(.06);
 assert.ok(mid.turnStep.progress>0&&mid.turnStep.progress<1);
 near(r.g.rotation.y,mid.turnStep.progress*(-Math.PI/2));
 const instant=read(.08,146,{reduced:true});
 near(instant.yaw,146*rad);assert.ok(!instant.weight&&!instant.watch&&!instant.step);
 const rewind=read(0,-50);near(rewind.yaw,146*rad);
});
