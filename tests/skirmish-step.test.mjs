import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {ROSTER_MOTION,planMotion,motionMemory} from '../dist/territos/v17/union-action-polish.js';
import {selectEliteMotion} from '../dist/territos/v17/elite-motion-events.js';
import {duelBeat} from '../dist/territos/v17/equipment-motion.js';

const source=readFileSync(new URL('../dist/territos/v17/combat-art.js',import.meta.url),'utf8');
globalThis.CombatArt=vm.runInNewContext(source+'\nCombatArt');
const elite=(id,side=0,x=3,y=3)=>({id,side,deployment:1+side,x,y,live:true,curhp:100,hp:100});
const walk=(u,x,y)=>({...u,sx:u.x,sy:u.y,x,y,stepAt:2,stepDuration:.5,
 locomotion:Object.freeze({at:2,index:0,entry:false,exit:false})});
const field=(...captains)=>({phase:'action',captains});
const durations={idle:2.6,walk:.6,guard:.45,skill:.68,hit:.32};
const stride=Object.freeze(walk(elite('U06'),3,4));
const flank=Object.freeze(elite('B01',1,4)),behind=Object.freeze(elite('B03',1,3,2));
const watcher=Object.freeze(elite('U01'));
const closing=Object.freeze(walk(elite('B08',1,3,5),3,4));
function pose(u,v,{extra=[],time=2.25,yaw=0,opt={},battle={},patch={},memory=motionMemory()}={}){
 const env={...field(u,v,...extra),...battle};
 const p=Object.freeze({...CombatArt.position(u,time),yaw,field:true,...patch});
 const motion=selectEliteMotion(u,p,time,env,durations,opt);
 return planMotion(u.id,u,p,time,env,motion,durations,memory,opt);
}

test('80 stances open to the visible flank or glance back without changing travel or grips',()=>{
 for(const id of Object.keys(ROSTER_MOTION)){
   const u=Object.freeze({...stride,id});
   const a=pose(u,flank),b=pose(u,{...flank,x:2}),back=pose(u,behind);
   const base=pose(u,{...flank,x:7});
   assert.equal(a.nearStride.kind,'sidestep',id);
   assert.equal(b.nearStride.kind,'sidestep',id);
   assert.equal(back.nearStride.kind,'withdraw',id);
   assert.equal(base.nearStride,undefined);
   assert.ok(a.gait.nearYaw>0&&b.gait.nearYaw===-a.gait.nearYaw);
   assert.ok(Math.abs(back.gait.nearYaw)>a.gait.nearYaw&&Math.abs(back.gait.nearYaw)<=.35);
   assert.ok(back.gait.lift<a.gait.lift&&a.gait.lift<base.gait.lift);
   assert.ok(a.offsets.chest[1]-b.offsets.chest[1]>40);
   assert.ok(back.shift[1]<base.shift[1]);
   for(const v of [a,b,back]){
     for(const key of ['f','lead','length','load','run','correction','beats'])assert.deepEqual(v.gait[key],base.gait[key]);
     for(const key of ['clip','weight','delivery','t','stride'])assert.deepEqual(v[key],base[key]);
     for(const [j,val] of Object.entries(v.offsets)){
       assert.ok(val.every(Number.isFinite));
       if(!['head','chest','pelvis'].includes(j))assert.deepEqual(val,base.offsets[j]);
     }
   }
 }
});

test('a visible approach shifts the feet of one defender and releases on the original clock',()=>{
 const u=watcher,peer=closing;
 const second=elite('A08',0,4,3);
 const base=pose(u,{...peer,sx:3,sy:4,y:5});
 const a=pose(u,peer,{extra:[second]});
 assert.deepEqual(a.duel,{kind:'meet',peer:peer.id});
 assert.notEqual(a.offsets.left_shin[0],base.offsets.left_shin[0]);
 assert.notEqual(a.offsets.right_thigh[0],base.offsets.right_thigh[0]);
 assert.notEqual(a.offsets.pelvis[1],base.offsets.pelvis[1]);
 assert.notEqual(pose(second,peer,{extra:[u]}).duel?.kind,'meet');
 for(const time of [1.94,2,2.5,2.75])assert.notEqual(pose(u,peer,{time}).duel?.kind,'meet');
 for(const id of Object.keys(ROSTER_MOTION)){
   const actual=pose({...u,id},peer);
   assert.equal(actual.duel?.kind,'meet',id);
   for(const offset of Object.values(actual.offsets))assert.ok(offset.every(Number.isFinite));
 }
});

test('no approach inference from queued paths, incomplete steps, hidden, distant or retreating rivals',()=>{
 const protect=v=>Object.freeze({...v,get route(){assert.fail('route')},get order(){assert.fail('order')},
   get motion(){assert.fail('motion')},get commands(){assert.fail('commands')}});
 assert.deepEqual(pose(stride,protect(behind)),pose(stride,behind));
 assert.deepEqual(pose(watcher,protect(closing)),pose(watcher,closing));
 for(const patch of [{hidden:true},{side:0},{live:false},{curhp:0},{entryAt:2.3},{stepAt:2.4},{x:7}]){
   assert.equal(pose(stride,{...flank,...patch}).nearStride,undefined);
   assert.notEqual(pose(watcher,{...closing,...patch}).duel?.kind,'meet');
 }
 for(const patch of [{sy:4,y:5},{passing:true},{locomotion:null},{strike:{at:2.2}},{impact:{at:2.1}}])
   assert.notEqual(pose(watcher,{...closing,...patch}).duel?.kind,'meet');
 const direct=(u,v,yaw)=>duelBeat(u.id,u,{field:true,yaw},2.25,field(u,v),()=>{});
 assert.equal(direct(watcher,closing,Math.PI),undefined);
 assert.equal(direct(watcher,protect(closing),0).kind,'meet');
});

test('active cues and public events have priority, pause and seek restore the same motion',()=>{
 for(const opts of [{opt:{reduced:true}},{opt:{showcase:true}},{patch:{field:false}},
    {battle:{phase:'command'}},{battle:{winner:1}},{battle:{ultimateCues:[{at:2,side:0,caster:1,faction:'union'}]}}]){
   assert.equal(pose(stride,behind,opts).nearStride,undefined);
   assert.notEqual(pose(watcher,closing,opts).duel?.kind,'meet');
 }
 assert.equal(pose({...stride,passing:true},flank).nearStride,undefined);
 assert.equal(pose(stride,flank,{patch:{progress:.1,turn:1.1}}).nearStride,undefined);
 assert.equal(pose(stride,flank,{patch:{moving:false}}).nearStride,undefined);
 for(const [u,v] of [[stride,behind],[watcher,closing]]){
   const memory=motionMemory(),at=time=>pose(u,v,{time,memory});
   const a=at(2.25);
   assert.deepEqual(at(2.25).offsets,a.offsets);
   at(2.49);assert.deepEqual(at(2.25).offsets,a.offsets);
 }
});

test('the flank opens once across a multi-tile route and balances between two rivals',()=>{
 const from={...stride,locomotion:{at:2,index:0,entry:false,exit:true},motion:{status:'moving'}};
 const into={...from,sy:4,y:5,stepAt:2.5,locomotion:{at:2.5,index:1,entry:true,exit:false}};
 const end=pose(from,flank,{time:2.5}),start=pose(into,flank,{time:2.5});
 assert.ok(end.gait.nearYaw>.2);
 assert.equal(end.gait.nearYaw,start.gait.nearYaw);
 assert.deepEqual(end.nearStride,start.nearStride);
 assert.equal(pose(from,flank,{time:2}).nearStride,undefined);
 assert.equal(pose(into,flank,{time:3}).nearStride,undefined);
 const other={...flank,id:'M12',x:2};
 assert.equal(pose(stride,flank,{extra:[other]}).nearStride,undefined);
 assert.equal(pose(stride,other,{extra:[flank]}).nearStride,undefined);
});

test('low quality and a live skill leave the contact and grip with their owner',()=>{
 const view=globalThis.CORIUM_VIEW;
 try{
   globalThis.CORIUM_VIEW={quality:'low'};
   assert.equal(pose(stride,behind).nearStride,undefined);
   assert.notEqual(pose(watcher,closing).duel?.kind,'meet');
 }finally{
   if(view===undefined)delete globalThis.CORIUM_VIEW;else globalThis.CORIUM_VIEW=view;
 }
 const battle={skillCues:[{at:2.16,phase:'release',side:0,caster:1,id:'C07',effect:'shield'}]};
 const cast=pose(stride,behind,{battle}),solo=pose(stride,{...behind,hidden:true},{battle});
 assert.equal(cast.name,'skill');
 assert.deepEqual(cast.gait,solo.gait);
 assert.deepEqual(cast.offsets,solo.offsets);
});
