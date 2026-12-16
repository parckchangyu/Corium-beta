import test from 'node:test';
import assert from 'node:assert/strict';
import {fitting} from '../dist/territos/v17/armament.js';
import {commandTurn} from '../dist/territos/v17/field-direction.js';
import {turnWeight,duelBeat} from '../dist/territos/v17/equipment-motion.js';
import {ROSTER_MOTION,motionMemory,planMotion} from '../dist/territos/v17/union-action-polish.js';

const elite=(id,side=0)=>Object.freeze({id,side,x:3,y:3+side,deployment:1+side,live:true,curhp:90,hp:100});
const a=elite('U01'),b=elite('B01',1);
const action=(...captains)=>({phase:'action',captains});
function sample(fn,u,p,now,battle){
 const pose={};
 const cue=fn(u.id,u,p,now,battle,(key,x,y=0,z=0)=>{
   assert.ok(key==='chest'||key==='head',key);
   assert.ok([x,y,z].every(v=>Number.isFinite(v)&&Math.abs(v)<=(key==='head'?11:7)),u.id);
   pose[key]=[x,y,z];
 });
 if(!cue)assert.deepEqual(pose,{});
 else return {...cue,pose};
}
const turn=(u,progress,angle=Math.PI/2)=>sample(turnWeight,u,{moving:true,turn:angle,progress},progress,action(u));
const duel=(u,field=action(a,b),time=.74,p={})=>sample(duelBeat,u,p,time,field);

test('all carried fittings lag, counterturn and settle within a stride on all 80 rigs',()=>{
 const families=new Map(),ids=Object.keys(ROSTER_MOTION);
 assert.equal(ids.length,80);
 for(const id of ids){
   const u=elite(id),start=turn(u,.18),reverse=turn(u,.18,-Math.PI/2);
   assert.equal(start.kind,fitting(id,0).family);
   assert.ok(start.pose.chest[1]<0&&start.pose.head[1]>0,id);
   assert.equal(start.pose.chest[1],-reverse.pose.chest[1]);
   for(const t of [0,1])assert.equal(turn(u,t),undefined);
   assert.equal(turn(u,.18,0),undefined);
   let rebound=0,end=0;
   for(let i=1;i<100;i++){
     const pose=turn(u,i/100);
     if(!pose)continue;
     rebound=Math.max(rebound,pose.pose.chest[1]);end=i;
   }
   assert.ok(rebound>0&&end<99,id);
   assert.deepEqual(turn(u,.18),start);
   families.set(start.kind,end);
 }
 assert.equal(families.size,14);
 assert.ok(families.get('heavy')>families.get('shield')&&families.get('shield')>families.get('fist'));
});

test('only a local command turn can carry preview weight, including across the yaw seam',()=>{
 const row={g:{rotation:{y:-3}},faced:true,lastYaw:3},field={phase:'command'};
 const frame=t=>{
   row.g.rotation.y=-3;
   const p={};commandTurn(row,p,t,true,true);row.lastYaw=row.g.rotation.y;
   return p;
 };
 const preview=(u,p)=>sample(turnWeight,u,p,1,field);
 assert.equal(preview(a,frame(1)),undefined);
 const p=frame(1.04),mid=preview(a,p);
 assert.ok(p.turn>0&&p.turn<.3&&mid.pose.chest[1]<0);
 assert.deepEqual(preview(a,frame(1.04)),mid);
 assert.equal(preview(b,p),undefined);
 assert.equal(sample(turnWeight,a,p,1,action(a)),undefined);
 assert.equal(preview(a,frame(1.3)),undefined);
 assert.equal(turn({...a,hidden:true},.18),undefined);
 assert.equal(turn({...a,live:false},.18),undefined);
});

test('duels use a mutual nearest pair with two visible bearings and deterministic ties',()=>{
 const west={...b,x:2},east={...b,id:'B02',x:4,deployment:3};
 const field=action(east,a,west),first=duel(a,field);
 assert.equal(first.peer,west.id);
 assert.equal(duel(west,field).peer,a.id);
 assert.equal(duel(east,field),undefined);
 assert.deepEqual(duel(a,action(west,east,a)),first);
 assert.equal(duel(a,field,.74,{peerYaw:u=>u===west?0:Math.PI}).peer,east.id);
 assert.equal(duel(a,action(a,b),.74,{yaw:Math.PI}),undefined);
 assert.equal(duel(a,action(a,b),.74,{peerYaw:()=>0}),undefined);
 const right={...b,x:4,y:3};
 assert.ok(duel(a,action(a,right),.74,{yaw:Math.PI/2,peerYaw:()=>-Math.PI/2}));
 for(const patch of [{x:7},{y:2},{side:0},{hidden:true},{live:false},{curhp:0},{hp:0},
   {entryAt:.75},{stepAt:.5,stepDuration:.5},{stepAt:.02,stepDuration:.3},
   {windup:{at:.66}},{impact:{at:.7}},{strike:{at:.6}},{healedAt:.4}]){
   assert.equal(duel(a,action(a,{...b,...patch})),undefined,JSON.stringify(patch));
 }
});

test('private commands, hidden cues and future contacts cannot change an exchange',()=>{
 const protect=u=>Object.freeze({...u,get order(){assert.fail('order')},get commands(){assert.fail('commands')},
   get route(){assert.fail('route')},get motion(){assert.fail('motion')},get skillTargets(){assert.fail('skillTargets')}});
 const self=protect(a),peer=protect({...b,strike:{at:1,tx:6,ty:4},impact:{at:1}});
 const scene=Object.freeze({...action(self,peer),get castQueue(){assert.fail('castQueue')},
   skillCues:[{at:.54,side:1,phase:'cast',effect:'trap',src:b},{at:.64,side:1,phase:'release',id:'SB02',caster:2}]});
 const expected=duel(a);
 assert.ok(expected);
 assert.deepEqual(duel(self,scene),expected);
 assert.deepEqual(duel(peer,scene),duel(b));
 for(const patch of [{phase:'command'},{phase:'ended'},{winner:0},
   {skillCues:[{at:.6,side:1,phase:'release',caster:2,id:'C01'}]},
   {ultimateCues:[{side:1,faction:'black_comet',caster:2,at:.51}]}]){
   assert.equal(duel(a,{...action(a,b),...patch}),undefined);
 }
 for(const patch of [{moving:true},{miss:{}},{field:false}])assert.equal(duel(a,action(a,b),.74,patch),undefined);
});

test('a witness, recovering shoulder, captain signal or finishing release interrupts both halves',()=>{
 const t=20.74,ally={...b,id:'B03',x:4,deployment:3};
 const scene=(peer,patch={},v=ally)=>({...action(a,peer,v),elapsed:t,time:.74,...patch});
 assert.ok(duel(a,scene(b),t));
 for(const field of [
   scene({...b,impact:{at:t-1,result:'hit',sx:3,sy:3}}),
   scene({...b,strike:{at:t-1,finishing:true}}),
   scene(b,{ultimateCues:[{at:t-.4,side:1,caster:2,faction:'black_comet'}]}),
   scene(b,{}, {...ally,impact:{at:t-.45,result:'predicted'}})
 ]){
   for(const u of field.captains.slice(0,2))assert.equal(duel(u,field,t),undefined);
 }
});

test('the integrated idle, guard and walking layers preserve grip, shift and all other joints',()=>{
 const u=elite('U07'),field=action(u,b),now=.74;
 const pose=(name,p,opts={})=>planMotion(u.id,u,{field:true,yaw:0,...p},now,field,
   {name,time:.18},{idle:1,walk:1,guard:.35},motionMemory(),opts);
 for(const name of ['idle','guard','walk']){
   const step={moving:true,progress:.18};
   const p=name==='walk'?{...step,turn:Math.PI/2}:{peerYaw:()=>Math.PI};
   const base=pose(name,name==='walk'?step:{peerYaw:()=>0}),active=pose(name,p);
   const key=name==='walk'?'turnWeight':'duel';
   assert.ok(active[key],name);
   assert.equal(base[key],undefined);
   for(const opts of [{reduced:true},{showcase:true}])assert.equal(pose(name,p,opts)[key],undefined);
   assert.deepEqual(active.shift,base.shift);
   assert.deepEqual(active.delivery,base.delivery);
   for(const joint in active.offsets)if(joint!=='head'&&joint!=='chest')
     assert.deepEqual(active.offsets[joint],base.offsets[joint],joint);
 }
});

test('every elite gives and answers four staggered gestures, repeatable on pause and seek',()=>{
 for(const id of Object.keys(ROSTER_MOTION)){
   const u=elite(id),field=action(u,b),at=t=>duel(u,field,t);
   const start=at(.74),gestures=new Set();
   let first,wait,windows=0;
   for(let i=0;i<=480;i++){
     const t=i/20,one=at(t),two=duel(b,field,t);
     if(!one&&!two){first=wait=null;continue}
     if(!first){
       first=one||two;wait=t;windows++;
       assert.equal(first.answer,false,id);
     }
     if(one&&two){
       assert.ok(t-wait>.07,id);
       assert.equal(one.kind,two.kind);
       assert.notEqual(one.answer,two.answer);
       gestures.add(one.kind+one.answer);
     }
   }
   assert.ok(windows>=8,id);
   assert.equal(gestures.size,8,id);
   assert.deepEqual(at(.74),start);
   assert.deepEqual(at(.74),start);
 }
});
