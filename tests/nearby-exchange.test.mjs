import test from 'node:test';
import assert from 'node:assert/strict';
import {motionMemory,planMotion,ROSTER_MOTION} from '../dist/territos/v17/union-action-polish.js';
import {selectEliteMotion} from '../dist/territos/v17/elite-motion-events.js';

const actor=(id,x,y,deployment,side=0)=>({id,x,y,deployment,side,live:true,entryAt:0,hp:100,curhp:100});
const observer=actor('U01',3,3,1);
const hit=Object.freeze({at:4,x:4,y:3,sx:6,sy:3,result:'hit',loss:8,take:0});
const ally={...actor('U02',4,3,2),impact:hit};
const clips={idle:1,attack:.42,guard:.4,walk:.6,hit:.32,deploy:.6,heal:.54};
function pose(u=observer,v=ally,{now=4.29,extra=[],battle={},field={},options={},name,memory=motionMemory()}={}){
 const scene={phase:'action',captains:[u,v,...extra],...battle},p={field:true,yaw:0,...field};
 const motion=name?{name,time:.15}:selectEliteMotion(u,p,now,scene,clips,options);
 return planMotion(u.id,u,p,now,scene,motion,clips,memory,options);
}
const glances=(...args)=>pose(...args).company?.kind==='glance';

test('80 actors glance towards a light contact without moving hands, feet or root',()=>{
 for(const id of Object.keys(ROSTER_MOTION)){
   const u={...observer,id},v={...ally,id:id==='U02'?'U03':'U02'};
   const baseline=pose(u,{...v,impact:null}),right=pose(u,v);
   const left=pose(u,{...v,impact:{...hit,x:2}});
   assert.equal(right.company?.kind,'glance',id);
   assert.equal(left.company.peer,v.id);
   for(const k of ['head','chest']){
     const yaw=right.offsets[k][1]-baseline.offsets[k][1];
     assert.ok(yaw>0&&yaw<=20,id);
     assert.ok(Math.abs(left.offsets[k][1]-baseline.offsets[k][1]+yaw)<1e-9,id);
   }
   for(const [joint,offset] of Object.entries(right.offsets)){
     assert.ok(offset.every(Number.isFinite));
     if(joint!=='head'&&joint!=='chest')assert.deepEqual(offset,baseline.offsets[joint],id);
   }
   for(const k of ['shift','clip','ground','t','weight'])assert.deepEqual(right[k],baseline[k],id);
 }
});

test('one witness per contact, stable across draw order, mirrored sides, and simultaneous hits',()=>{
 const b=actor('B02',4,4,3),c={...actor('A01',2,3,4),impact:{...hit,x:2}};
 for(const captains of [[observer,b,ally],[b,ally,observer]]){
   const seen=captains.filter(u=>glances(u,ally,{battle:{captains}}));
   assert.deepEqual(seen,[observer]);
 }
 for(const captains of [[observer,ally,c],[c,ally,observer]])
   assert.equal(pose(observer,ally,{battle:{captains}}).company.peer,ally.id);
 assert.equal(pose(observer,ally,{extra:[{...c,impact:{...c.impact,at:4.05}}]}).company.peer,c.id);
 const u={...observer,side:1},v={...ally,side:1};
 const yaw=impact=>pose(u,{...v,impact},{field:{yaw:Math.PI}}).offsets.head[1];
 assert.ok(yaw(hit)<yaw(null));
 assert.ok(glances(observer,{...ally,x:7,y:7})); // A resolved contact stays at its recorded tile.
 assert.ok(!glances(observer,{...ally,impact:{...hit,x:6}}));
});

test('private or unresolved information cannot steer a head and heavy impacts retain the witness beat',()=>{
 for(const result of ['hit','graze','intercept'])assert.ok(glances(observer,{...ally,impact:{...hit,result}}));
 for(const impact of [{...hit,result:'predicted'},{...hit,loss:16}])
   assert.equal(pose(observer,{...ally,impact}).company.kind,'witness');
 for(const patch of [{hidden:true},{live:false},{curhp:0},{side:1},{entryAt:4.1},{deployedAt:4.1}])
   for(const pair of [[observer,{...ally,...patch}],[{...observer,...patch},ally]])
     assert.ok(!glances(...pair));
 for(const patch of [{at:4.5},{result:'miss'},{result:undefined},{loss:0},{loss:undefined},{x:NaN},{y:undefined}])
   assert.ok(!glances(observer,{...ally,impact:{...hit,...patch}}));
 const secret={get order(){throw Error('order')},get route(){throw Error('route')},
   impact:{...hit,get sx(){throw Error('source')},get sy(){throw Error('source')}}};
 const v=Object.freeze(Object.defineProperties({...ally},Object.getOwnPropertyDescriptors(secret)));
 assert.deepEqual(pose(observer,v),pose());
 assert.ok(!glances(observer,{...ally,hidden:true,get impact(){throw Error('hidden receipt')}}));
});

test('no secondary cue over active poses, gaze, footsteps, a public flash, or reduced settings',()=>{
 for(const name of ['attack','critical','walk','deploy','heal','hit','guard','cast','skill','dodge'])
   assert.ok(!glances(observer,ally,{name}),name);
 for(const field of [{moving:true},{lookAhead:.5},{miss:true},{field:false}])
   assert.ok(!glances(observer,ally,{field}));
 for(const patch of [{impact:{...hit,at:4.1}},{strike:{at:4.1}},{stepAt:3.8,stepDuration:.36},{healedAt:4.1}])
   assert.ok(!glances({...observer,...patch},ally,{name:'idle'}));
 const alert={kind:'rock',cues:[{type:'fall',x:3,y:3,at:4}]};
 const cue=pose(observer,ally,{battle:{environment:alert}});
 assert.equal(cue.alert.kind,'fall');assert.equal(cue.company,undefined);
 assert.ok(!glances(observer,ally,{extra:[actor('A01',3,5,3,1)]}));
 for(const battle of [{phase:'command'},{winner:0},{ultimateCues:[{at:4,side:0,caster:1,faction:'union'}]}])
   assert.ok(!glances(observer,ally,{battle}));
 for(const options of [{reduced:true},{showcase:true}])assert.ok(!glances(observer,ally,{options}));
 const view=globalThis.CORIUM_VIEW;
 try{globalThis.CORIUM_VIEW={quality:'low'};assert.ok(!glances())}
 finally{if(view===undefined)delete globalThis.CORIUM_VIEW;else globalThis.CORIUM_VIEW=view}
});

test('four takes follow battle time through pause, rewind, fatigue and a change in health',()=>{
 const memory=motionMemory(),sample=now=>pose(observer,ally,{now,memory});
 const frame=sample(4.29);
 assert.deepEqual(sample(4.29),frame);
 assert.equal(sample(4.72).company,undefined);
 assert.deepEqual(sample(4.29).offsets,frame.offsets);
 for(const t of [3.9,4,4.05])assert.equal(sample(t).company,undefined);
 const takes=[0,1,2,3].map(take=>pose(observer,{...ally,impact:{...hit,take}},{now:4.21}).offsets.head[1]);
 assert.equal(new Set(takes).size,4);
 const turn=u=>pose(u).offsets.head[1]-pose(u,{...ally,impact:null}).offsets.head[1];
 assert.ok(turn({...observer,curhp:16})<turn(observer));
 const late=pose(observer,{...ally,impact:{...hit,at:70}},{now:70.29,battle:{round:10}});
 assert.equal(late.fieldStrain.kind,'weathered');assert.equal(late.company.kind,'glance');
});
