import test from 'node:test';
import assert from 'node:assert/strict';
import {closestVisible,fieldPositions,faceNearest,fieldPivot,articulatePivot} from '../dist/territos/v17/field-direction.js';
import {motionMemory,planMotion,ROSTER_MOTION} from '../dist/territos/v17/union-action-polish.js';
import {selectEliteMotion} from '../dist/territos/v17/elite-motion-events.js';

const unit=(id,side,x,y,deployment)=>({id,side,x,y,deployment,live:true,hp:100,curhp:100,entryAt:0});
const actor=()=>unit('U01',0,4,4,1);
const row=(yaw=0)=>({faced:true,g:{rotation:{y:yaw}},lastYaw:yaw});
const close=(a,b)=>assert.ok(Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)))<1e-6,a+' vs '+b);
const points=units=>fieldPositions(units,new Map(),10,u=>({x:u.x,y:u.y}));
const move=(r,u,battle,others,t,opts={})=>{
 const p={field:true,x:u.x,y:u.y,...opts.p};
 const seen=faceNearest(r,u,p,battle,points([u,...others]),t,opts.reduced,opts.busy);
 r.lastYaw=r.g.rotation.y;
 return {yaw:r.lastYaw,look:p.lookAhead,seen};
};

test('both sides face the nearest living opponent, using public positions once, even behind them',()=>{
 const a=actor(),b=unit('B04',1,4,1,3),other=unit('M01',1,7,2,5);
 const closer=unit('A10',1,4,6,9),friend=unit('U17',0,4,3,10);
 const dead={...friend,side:1,curhp:0},hidden={...dead,curhp:20,hidden:true};
 const incoming={...dead,curhp:100,entryAt:9.9},exit={...dead,curhp:20};
 const live=[a,friend,other,b,closer,dead,hidden,incoming,exit];
 let calls=0;
 const table=fieldPositions(live,new Map([[exit,{}]]),10,u=>{
   calls++;return u===closer?{x:4,y:7.5}:{x:u.x,y:u.y};
 });
 assert.equal(calls,live.length-1);
 assert.equal(closestVisible(a,a,table,10),b);
 assert.equal(closestVisible(b,b,table,10),friend);
 for(const side of [0,1])for(const phase of ['command','action']){
   const x={...a,side},y={...b,side:1-side},r=row(),battle={phase};
   if(phase==='command'){
     for(const obj of [x,y])for(const k of ['order','commands','route','skillTargets'])
       Object.defineProperty(obj,k,{get(){throw Error(k)}});
   }else{ x.commands=['move'];x.actionIndex=1 }
   close(move(r,x,battle,[y],10).yaw,0);
   const mid=move(r,x,battle,[y],10.12);
   assert.ok(mid.yaw>0&&mid.yaw<Math.PI&&mid.look>0);
   assert.deepEqual(move(r,x,battle,[y],10.12),mid);
   close(move(r,x,battle,[y],10.36).yaw,Math.PI);
   assert.equal(move(r,x,battle,[],11).seen,false);
   close(r.lastYaw,Math.PI);
 }
});

test('loading or failed models cannot draw a gaze before the visible rig arrives',()=>{
 const a=actor(),b=unit('B08',1,2,4,2),crew={x:5,y:4,hp:35,side:1,serial:4};
 const status={B08:{status:'ready'},'T-black_comet':{status:'loading'}};
 const read=()=>closestVisible(a,a,fieldPositions([crew,b,a],new Map(),10,u=>u,status,['union','black_comet']),10);
 assert.equal(read(),b);
 status.B08.status='failed';assert.equal(read(),undefined);
 status['T-black_comet'].status='ready';assert.equal(read(),crew);
 crew.faction='monarch';assert.equal(read(),crew); // native actor
});

test('same-distance ties are stable and the closer moving crew takes precedence without revealing a route',()=>{
 const a=actor(),b=unit('B08',1,2,4,2),c=unit('B12',1,4,2,12);
 const crew={x:6,y:4,hp:35,side:1,serial:4};
 for(const units of [[b,c,crew],[crew,c,b],[c,b,crew]]){
   const table=points(units);
   assert.equal(closestVisible(a,a,table,10),b);
   assert.equal(closestVisible(a,a,table,10,c),c);
   assert.equal(closestVisible(a,a,table,10,crew),crew);
 }
 const r=row(),state={phase:'command'};
 move(r,a,state,[c],10);move(r,a,state,[c],10.3);
 crew.x=5;
 move(r,a,state,[c,crew],10.5);close(move(r,a,state,[c,crew],10.85).yaw,Math.PI/2);
 crew.hp=0;
 move(r,a,state,[c,crew],11);close(move(r,a,state,[c,crew],11.4).yaw,Math.PI);
 const reduced=row();
 const instant=move(reduced,a,state,[b],10,{reduced:true});
 close(instant.yaw,-Math.PI/2);assert.equal(instant.look,undefined);
});

test('an actual motion, aim, deployment, skill or harvest owns its own bearing',()=>{
 const a=actor(),b=unit('B08',1,2,4,2),battle={phase:'action'};
 const check=(u,opts={},state=battle)=>assert.equal(move(row(),u,state,[b],10,opts).seen,false);
 for(const entry of [{strike:{at:9.8}},{impact:{at:9.7}},{healedAt:9.96},{stepAt:9.7,stepDuration:.28},
   {entryAt:9},{commands:['attack'],actionIndex:0}])check({...a,...entry});
 for(const key of ['moving','forced','relock','miss','pivot'])check(a,{p:{[key]:true}});
 check(a,{busy:true});
 check(a,{}, {...battle,castQueue:[{unit:a,id:'C04'}]});
 check(a,{}, {...battle,skillCues:[{side:0,caster:1,phase:'release',at:9.7,id:'C08'}]});
 const t={side:0,x:4,y:4,serial:7,hp:35};
 for(const u of [{...t,carry:12},{...t,mode:'mining'},{...t,crewSpawnAt:9.7}])check(u);
 assert.equal(move(row(),t,battle,[b],10).seen,true);
 assert.equal(move(row(),{...a,commands:['guard'],actionIndex:0},battle,[b],10).seen,true);
});

test('directed casts turn in their own preparation window, never for a self cast or concealed mine',()=>{
 const u=actor(),b=unit('B08',1,4,2,2);
 const cast={unit:u,id:'C03',at:10.10,target:b};
 const state={phase:'action',skillCues:[{phase:'cast',id:'C03',caster:1,side:0,at:10}]};
 const r=row();
 function paint(t,goal=Math.PI,c=cast){
   const p={field:true};r.g.rotation.y=goal;
   fieldPivot(r,p,t,state,u,c);r.lastYaw=r.g.rotation.y;
   return [r.lastYaw,p.pivot];
 }
 close(paint(10)[0],0);
 const [yaw,early]=paint(10.003);close(yaw,0);assert.ok(early.gaze>0&&early.shoulder===0);
 const mid=paint(10.05);assert.ok(mid[0]>0&&mid[0]<Math.PI);
 assert.deepEqual(paint(10.05),mid);
 close(paint(10.11)[0],Math.PI);
 assert.equal(paint(10.04,1,{...cast,target:u})[1],undefined);
 const enemy={...u,side:1};
 const p={field:true};fieldPivot(r,p,10.05,state,enemy,{...cast,unit:enemy,id:'SB02'});
 assert.equal(p.pivot,undefined);
 const turn=row(Math.PI-.1);
 turn.g.rotation.y=-Math.PI+.1;fieldPivot(turn,{field:true},10.05,state,u,cast);
 assert.ok(Math.abs(turn.g.rotation.y-Math.PI)<.11);
});

test('guard and instant skills keep the contact bearing while the supporting leg turns, across all rigs',()=>{
 const d={guard:.36,idle:2.4,attack:.52,critical:.68,hit:.24,deploy:.7,walk:.6,skill:.62,dodge:.36};
 for(const id of Object.keys(ROSTER_MOTION)){
   for(const kind of ['release','intercept']){
     const u={...actor(),id,actionIndex:0,commands:['guard'],order:{kind:'guard'}};
     const instant=kind==='release',hit=instant?
       {at:10,caster:1,side:0,phase:'release',id:'C04',effect:'push',src:{x:4,y:4},x:4,y:3}:
       {at:10,duration:.31,beat:0,tx:4,ty:3,result:'intercept'};
     if(!instant)u.strike=hit;
     const battle={phase:'action',time:1,skillCues:instant?[hit]:[]},r=row();
     const read=t=>{
       const p={field:true,yaw:Math.PI};r.g.rotation.y=Math.PI;
       fieldPivot(r,p,t,battle,u,null,hit);
       close(r.g.rotation.y,Math.PI);r.lastYaw=r.g.rotation.y;
       const motion=selectEliteMotion(u,p,t,battle,d);
       const fn=x=>planMotion(id,u,x,t,battle,motion,d,motionMemory());
       const plan=fn(p),base=fn({...p,pivot:undefined});
       assert.equal(plan.t,base.t);assert.equal(plan.clip,base.clip);
       assert.deepEqual(plan.shift,base.shift);
       return plan.pivot;
     };
     const first=read(10);assert.equal(first.kind,kind);
     assert.ok(first.pivot>.99&&Math.abs(first.hipYaw-first.shoulder)<1.05);
     assert.deepEqual(first,read(10));
     assert.ok(read(10.07).load>first.load);
     assert.equal(read(10.2),undefined);
   }
 }
 const empty={name:'hit'};articulatePivot(empty,{kind:'release'});assert.equal(empty.pivot,undefined);
});
