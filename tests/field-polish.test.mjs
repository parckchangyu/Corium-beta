import {test} from 'node:test';
import assert from 'node:assert/strict';
import {crewTraffic} from '../dist/territos/v17/crew-motion.js';
import {wake} from '../dist/territos/v17/field-finish.js';
import {planMotion,motionMemory,ROSTER_MOTION} from '../dist/territos/v17/union-action-polish.js';
import '../dist/territos/v17/action-direction.js';

test('Resolved contact, chained strikes, and recovery across every elite stay local to the visual plan',()=>{
 const ids=Object.keys(ROSTER_MOTION);
 assert.equal(ids.length,80);
 for(const id of ids){
   const memory=motionMemory(),timing={idle:1,attack:.45};
   const read=(t,at,result,hp=100,name='attack',options={})=>{
     const u=Object.freeze({id,x:2,y:3,curhp:hp,hp:100,deployment:3,side:0,
       strike:Object.freeze({at,result,melee:true,tx:3,ty:3,duration:.31})});
     return planMotion(id,u,{},t,{}, {name,time:t-at},timing,memory,options);
   };
   const a=read(1,1,'graze'),b=read(1.25,1.25,'predicted');
   assert.ok(a.exchange.shock<0&&b.exchange.shock>0&&b.exchange.carry>0);
   assert.deepEqual(b.offsets,read(1.25,1.25,'predicted').offsets);
   assert.equal(read(.1,.1,'hit').exchange.carry,0);
   const idle=hp=>read(3,1,'hit',hp,'idle');
   assert.ok(idle(14).strain>idle(40).strain&&idle(98).strain===0);
   assert.notDeepEqual(idle(14).offsets,idle(98).offsets);
   assert.equal(read(3,1,'hit',14,'idle',{reduced:true}).strain,undefined);
 }
});
test('Crew offsets vanish at tile boundaries, share neither positions nor orders, and cross on opposite sides',()=>{
 const a=Object.freeze({x:1,y:1,ix:0,iy:1,stepAt:0,stepDuration:1,hp:35,serial:0,side:0});
 const b=Object.freeze({...a,x:0,ix:1,side:1}),c=Object.freeze({...a,serial:1});
 assert.equal(crewTraffic([a,b],0).size+crewTraffic([a,b],1).size,0);
 const lanes=crewTraffic([a,b],.5);
 assert.equal(lanes.get(a).y,-lanes.get(b).y);
 assert.ok(lanes.get(a).y>0&&lanes.get(a).y<.13);
 assert.deepEqual(crewTraffic([a,c],.5).get(a),crewTraffic([c,a],.5).get(a));
 assert.equal(crewTraffic([a,{...b,hp:0}],.5).size,0);
 const p={x:0,y:0,z:0,clone(){return {...this}}},marks=[];
 for(let j=0;j<4;j++)assert.ok(wake(a,p,.25,j,key=>marks.push(key)));
 assert.deepEqual(marks,['veil','rock','leafChip','cinderChip']);
 assert.equal(wake({...a,mode:'mining'},p,.25,1,null),false);
});
test('Wide engagements relax before command and do not move the view under a finger',()=>{
 const d=globalThis.CoriumDirection,cam={},s={phase:'action',round:1,site:[0,2],captains:[1,6].map(x=>({live:true,x,y:x,impact:{at:1,result:'predicted'}}))};
 for(let i=0;i<=10;i++){s.left=2-i/20;d.advance(s,1+i/50,cam,844,390)}
 const state=d.frame(s);
 assert.ok(state.spread>.8&&state.decay>0);
 const frozen=d.view(s,cam,1);
 d.advance(s,1.32,cam,844,390,true);assert.deepEqual(d.view(s,cam,1),frozen);
 for(let i=0;i<=30;i++){s.left=1-i/30;d.advance(s,1.4+i/30,cam,844,390)}
 assert.equal(state.release,0);assert.ok(state.scale<1.002);
});
