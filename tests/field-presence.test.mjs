import test from 'node:test';
import assert from 'node:assert/strict';
import {layerPresence} from '../dist/territos/v17/field-presence.js';
import {fitting,joinedArms} from '../dist/territos/v17/armament.js';

const roster=Array.from('UBAM').flatMap(f=>Array.from({length:20},(_,i)=>f+String(i+1).padStart(2,'0')));
const elite=(id='U01',side=0)=>({id,side,live:true,hp:140,curhp:140,entryAt:0,sx:3,sy:3});
const idle=()=>({name:'idle',phase:'idle',offsets:{},shift:[.01,-.02],clip:'idle',t:0});
const walk=()=>({...idle(),name:'walk',phase:'walk',clip:'walk',gait:{load:1},accent:'stride'});
const standing={x:3,y:3,yaw:0,moving:false,field:true};
const step={...standing,y:3.5,moving:true,travel:.5};
const enemy=[elite('B08',1),{x:3,y:4}];
function pose(u,peers,{plan=idle(),p=standing,battle={phase:'action'}}={}){
 const points=new Map([[u,p],...peers]);
 layerPresence(u.id,plan,u,{...p,nearby:points},10,battle);
 return plan;
}
const privateOrders=u=>{
 for(const key of ['x','y','commands','order','route','motion','skillTargets'])
   Object.defineProperty(u,key,{get(){throw Error('unpainted '+key)}});
 return u;
};

test('a visible close opponent loads the knees on both teams and phases without requiring a reciprocal duel',()=>{
 const poses=new Set();
 for(const id of roster){
   for(const phase of ['command','action'])for(const side of [0,1]){
     const u=privateOrders(elite(id,side)),v=privateOrders(elite('A04',1-side));
     const near=pose(u,[[v,{x:3,y:4}]],{battle:{phase}});
     assert.equal(near.presence.kind,'close');
     assert.ok(near.offsets.left_thigh[0]<0&&near.offsets.right_thigh[0]<0);
     for(const leg of ['left_','right_']){
       const angle=['thigh','shin','foot'].reduce((n,k)=>n+near.offsets[leg+k][0],0);
       assert.ok(Math.abs(angle)<1e-7);
     }
     assert.equal(near.offsets.chest[1],-near.offsets.head[1]);
     assert.deepEqual(near.shift,idle().shift);
     assert.ok(Object.values(near.offsets).flat().every(Number.isFinite));
     poses.add(JSON.stringify(near.offsets));
   }
 }
 assert.ok(poses.size>=12);
});

test('distance and bearing follow the drawn pose, using the strongest visible pressure once',()=>{
 const u=elite();
 const read=(d,yaw=0)=>pose(u,[[enemy[0],{x:3,y:3+d,moving:true}]],{p:{...standing,yaw}}).presence?.weight??0;
 assert.ok(read(1)>read(1.35)&&read(1.35)>read(1.7)&&read(1.7)>0);
 assert.ok(read(1)>read(1,.92)&&read(1,.92)>0);
 assert.equal(read(1,Math.PI),0);assert.equal(read(2),0);
 const troop=[{side:1,hp:35},{x:3,y:4}];
 assert.ok(pose(u,[troop]).presence.weight<read(1));
 assert.deepEqual(pose(u,[troop,enemy]),pose(u,[enemy,troop]));
 assert.deepEqual(pose(u,[enemy]),pose(u,[troop,enemy]));
 for(const hidden of [{hidden:true},{live:false},{curhp:0},{hp:0},{entryAt:9.9},{crewSpawnAt:9.9}]){
   assert.deepEqual(pose(u,[[{...enemy[0],...hidden},enemy[1]]]),idle());
 }
});

test('proximity leaves other gestures, directed poses, recent events and results alone',()=>{
 for(const key of ['alert','fieldStrain','duel','company','culture','personal','habit','turnStep','status',
   'combatRest','volley','inertia','recovery','pivot','forced']){
   const plan={...idle(),[key]:{}};
   const before=structuredClone(plan);
   assert.deepEqual(pose(elite(),[enemy],{plan}),before);
 }
 for(const key of ['lookAhead','miss','relock','pivot','forced'])
   assert.deepEqual(pose(elite(),[enemy],{p:{...standing,[key]:true}}),idle());
 assert.deepEqual(pose(elite(),[enemy],{p:{...standing,watch:{turning:true}}}),idle());
 for(const accent of ['order-ready','order-attack','scan','adjust','command-U']){
   const plan={...idle(),accent};
   assert.deepEqual(pose(elite(),[enemy],{plan}),{...idle(),accent});
 }
 for(const event of [{strike:{at:9.6}},{impact:{at:9.8,result:'hit'}},{healedAt:9.8},{stepAt:9.4,stepDuration:.5}])
   assert.deepEqual(pose({...elite(),...event},[enemy]),idle());
 for(const battle of [{phase:'ended'},{phase:'action',winner:0}]){
   assert.deepEqual(pose(elite(),[enemy],{battle}),idle());
 }
});

test('both passing lanes tuck, keeping every stride and paired grip intact across all 80 rigs',()=>{
 for(const id of roster){
   const u={...elite(id),passing:true},v={...elite('U12'),sy:4};
   const p={...step,x:2.78},at={...step,x:3.22};
   const plan=walk();Object.freeze(plan.gait);Object.freeze(plan.shift);
   const result=pose(u,[[v,at]],{plan,p});
   assert.equal(result.presence.kind,'pass');
   assert.ok(result.offsets.chest[1]<0);
   assert.deepEqual(result.gait,walk().gait);
   assert.deepEqual(result.shift,walk().shift);
   assert.deepEqual(result,pose(u,[[v,at]],{plan:walk(),p}));
   const other=pose(v,[[u,p]],{plan:walk(),p:{...at,yaw:Math.PI}});
   assert.ok(other.offsets.chest[1]<0);
   if(joinedArms(id)||['heavy','mount','rifle','bow'].includes(fitting(id,0).family)){
     for(const x of [result,pose(u,[enemy])]){
       assert.ok(Object.keys(x.offsets).every(k=>!k.includes('arm')&&!k.includes('hand')));
     }
   }
 }
});

test('a crew crossing the path pulls a shoulder inward, with no response to parallel marches or a vacant lane',()=>{
 const u=privateOrders(elite()),crew=privateOrders({side:0,hp:35,ix:4,iy:3.5});
 const read=(peers,p=step)=>pose(u,peers,{plan:walk(),p});
 const cross=[crew,{x:3,y:3.5,moving:true}];
 const pass=read([cross]);
 assert.equal(pass.presence.side,1);
 assert.ok(pass.offsets.left_forearm[0]<0);
 assert.equal(pass.offsets.right_forearm,undefined);
 const other=[{...crew,ix:2},cross[1]];
 assert.equal(read([other]).presence.side,-1);
 assert.deepEqual(read([other,cross]),read([cross,other]));
 assert.equal(read([other,cross]).offsets.chest[1],0);
 assert.deepEqual(read([]),walk());
 for(const peer of [
   [{...crew,ix:3.4,iy:3},{x:3.4,y:3.5,moving:true}],
   [crew,{x:4,y:3.5}], [{...crew,hp:0},cross[1]], [{...crew,side:1},cross[1]],
   [elite('U04'),{x:3,y:4}]
 ])assert.deepEqual(read([peer]),walk());
 for(const travel of [0,1])assert.deepEqual(read([cross],{...step,travel}),walk());
 assert.deepEqual(read([cross],{...step,backStep:true}),walk());
});
