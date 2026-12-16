import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {installMotionReceipts} from '../tools/art/motion-receipts.mjs';
import {layerStatus} from '../dist/territos/v17/status-motion.js';
import {recordShieldBreak,recordStatusStart} from '../dist/territos/v17/battle-life.js';
import {ROSTER_MOTION,planMotion,motionMemory} from '../dist/territos/v17/union-action-polish.js';
import {COMMON_CLIPS,selectEliteMotion} from '../dist/territos/v17/elite-motion-events.js';

const scene=Object.freeze({phase:'action',round:3});
const effect=(id,extra)=>{
 const active=Object.freeze({id,strength:1,...extra});
 recordStatusStart(active,5);
 return active;
};
const unit=(effects,id='U03',extra={})=>Object.freeze({id,x:2,y:2,deployment:7,live:true,curhp:30,
 activeEffects:Object.freeze(effects),...extra});
function sample(u,now,patch={},p={},battle={},options={}){
 const plan={name:'idle',phase:'idle',offsets:{},...patch};
 layerStatus(u.id,plan,u,{field:true,yaw:0,...p},now,{...scene,...battle},options);
 return plan;
}

test('bind cinches once, changes shoulder, releases on time and yields to an attack',()=>{
 const bind=effect('C05',{until:10,strength:0}),u=unit({bind});
 const first=sample(u,5.26);
 assert.equal(first.status,'bind');
 assert.ok(first.offsets.head[0]>8);
 assert.ok(sample(u,5.84).offsets.chest[1]*sample(u,7.21).offsets.chest[1]<0);
 assert.ok(Math.abs(sample(u,9.999).offsets.chest[0])<.01);
 for(const t of [4.99,10,10.04])assert.equal(sample(u,t).status,undefined);
 const attacking=sample(u,5.26,{phase:'windup',delivery:{attack:true,prep:true,t:.5}});
 assert.deepEqual(attacking.offsets,{});
 assert.deepEqual(sample(u,5.26),first);
});

test('shield expiry, replacement, non-depleting absorption and replay cannot imply a break',()=>{
 for(const id of ['C07','SM01']){
   for(const [strength,at] of [[3,6],[0,9],[0,9.01]]){
     const shield=effect(id,{strength,until:9}),u=unit({shield});
     recordShieldBreak(u,shield,at);
     assert.equal(sample(u,at+.1).status,undefined);
   }
   const shield=effect(id,{strength:0,until:9}),u=unit({shield}),from={x:3,y:2};
   assert.equal(sample(u,6.1).status,undefined);
   recordShieldBreak(u,shield,6,from);
   const hit=sample(u,6.1);
   assert.equal(hit.status,'shield-break');
   assert.ok(hit.offsets.chest[1]>0);
   assert.ok(sample(u,6.1,{}, {yaw:Math.PI}).offsets.chest[1]<0);
   from.x=1;
   recordShieldBreak(u,shield,6.05,from);
   assert.deepEqual(sample(u,6.1),hit);
   for(const at of [5.99,6.35,9.1])assert.equal(sample(u,at).status,undefined);
   for(const other of [unit({shield}),unit({shield:{...shield}}),unit({shield},u.id,{deployment:8})])
     assert.equal(sample(other,6.1).status,undefined);
 }
});

test('a fresh impact takes priority while damage through a shield keeps a smaller tuck',()=>{
 function hit(impact){
   const shield=effect('C07',{strength:0,until:9});
   const u=unit({shield},'M07',{impact});
   recordShieldBreak(u,shield,6);
   return sample(u,6.11,impact?{phase:'hit',name:'hit'}:{});
 }
 const real=hit({result:'hit',at:6}),alone=hit();
 assert.ok(real.offsets.chest[0]>0&&real.offsets.chest[0]<alone.offsets.chest[0]);
 assert.equal(hit({result:'hit',at:6.05}).status,undefined);
});

test('the player only stamps a break on the last absorbed point, preserving mitigation',async()=>{
 const path='territos/factions/actives.js';
 const original=await readFile(new URL('../dist/'+path,import.meta.url),'utf8');
 let player;
 await installMotionReceipts((key,patch)=>{if(key===path)player=patch(original)},
   (s,anchor,next)=>s.replace(anchor,()=>next));
 function exercise(src,reads){
   const owner={id:'U04',side:0,x:2,y:2,deployment:12},source={id:'B05',side:1,x:1,y:2};
   const state={...scene,elapsed:5,captains:[],troops:[],skillMetrics:{},skillCues:[]};
   const skills=runInNewContext(src+'\nSeasonActives',{state,vfx(){},audio(){},
     FieldAbilities:{registerSkill(){},stat:()=>100},
     CoriumThree:{recordStatusStart,recordShieldBreak(...args){reads.push(state.elapsed);recordShieldBreak(...args)}}});
   skills.entries.get('C07').rule.apply(owner,owner,[]);
   const half=owner.activeEffects.shield.strength/2;
   const remaining=[half,half,10].map(damage=>{
     const hit={target:owner,source,damage};
     state.elapsed+=.05;skills.mitigation(hit);return hit.damage;
   });
   assert.deepEqual(remaining,[0,0,10]);
   if(src===player)assert.equal(sample(owner,state.elapsed).status,'shield-break');
   skills.entries.get('C05').rule.apply(source,owner,[]);
   if(src===player)assert.equal(sample(owner,state.elapsed+.4).status,'bind');
   return JSON.stringify([owner,state]);
 }
 const stamps=[];
 assert.equal(exercise(original,[]),exercise(player,stamps));
 assert.equal(stamps.length,1);
 assert.ok(Math.abs(stamps[0]-5.1)<1e-10);
});

test('enrage and overdrive respect both clocks and keep the original contact pose',()=>{
 const rage=unit({boost:effect('C08',{expiresRound:4})});
 const motor=unit({boost:effect('SB01',{until:9})},'B03');
 assert.equal(sample(rage,7).status,'enrage');
 assert.equal(sample(motor,7).status,'overdrive');
 assert.equal(sample(rage,7,{}, {}, {round:4}).status,undefined);
 assert.equal(sample(motor,9).status,undefined);
 for(const u of [rage,motor]){
   const strike=(prep,t,shot=false)=>sample(u,7,{name:'attack',phase:prep?'windup':'follow-through',
     delivery:Object.freeze({attack:true,hand:1,prep,t,shot})});
   assert.ok(strike(true,.54).offsets.chest[0]<0);
   assert.ok(strike(false,.38).offsets.chest[0]>strike(false,.38,true).offsets.chest[0]);
   for(const [prep,t] of [[true,0],[true,1],[false,0],[false,1]])
     assert.deepEqual(strike(prep,t).offsets,{chest:[0,0,0],head:[0,0,0]});
   const both=unit({boost:u.activeEffects.boost,bind:effect('C05',{until:10})});
   assert.equal(sample(both,7).status,'bind');
   assert.equal(sample(both,7,{phase:'windup',delivery:{attack:true,prep:true,t:.5}}).status,sample(u,7).status);
 }
});

test('no residue on forced travel, skill poses, preview actors, silent settings or battle end',()=>{
 const u=unit({bind:effect('C05',{until:10})});
 for(const options of [{terminal:{name:'death'}},{showcase:true},{reduced:true}])
   assert.equal(sample(u,6,{}, {}, {},options).status,undefined);
 for(const p of [{moving:true},{field:false},{relock:{}},{miss:{}},{forced:{}}])
   assert.equal(sample(u,6,{},p).status,undefined);
 for(const state of [{winner:0},{phase:'command'},{phase:'ended'}])
   assert.equal(sample(u,6,{}, {},state).status,undefined);
 for(const phase of ['gather','release','deploy','dodge','heal','retreat','death'])
   assert.equal(sample(u,6,{phase,name:phase}).status,undefined);
 assert.equal(sample(u,6,{accent:'command-U'}).status,undefined);
 assert.equal(sample(u,6,{pivot:{kind:'intercept'}}).status,undefined);
});

test('all 80 fittings keep their grip and stance, with lower detail still conveying the status',()=>{
 const ids=Object.keys(ROSTER_MOTION);
 assert.equal(ids.length,80);
 for(const id of ids){
   for(const active of [{bind:effect('C05',{until:10})},{boost:effect('C08',{expiresRound:4})},
     {shield:effect('C07',{strength:0,until:9})}]){
     const u=unit(active,id);
     if(active.shield)recordShieldBreak(u,active.shield,6);
     const guard={name:'guard',phase:'guard',delivery:Object.freeze({brace:true})};
     const at=t=>sample(u,t,guard,{}, {},{low:true});
     const a=at(6.09);
     assert.ok(a.status,id);
     assert.deepEqual(Object.keys(a.offsets),['chest','head']);
     assert.ok(Object.values(a.offsets).flat().every(x=>Number.isFinite(x)&&Math.abs(x)<18));
     assert.deepEqual(a,at(6.09));
   }
 }
});

test('live rig plans for 80 elites keep feet, hands, travel, clip and contact time intact',()=>{
 const durations=Object.fromEntries(COMMON_CLIPS.map(n=>[n,n==='idle'?2.4:.62]));
 const p={field:true,moving:false,x:2,y:2,yaw:0};
 for(const id of Object.keys(ROSTER_MOTION)){
   for(const [key,receipt,status,patch] of [
     ['shield',{id:'C07',strength:0,until:9},'shield-break'],
     ['shield',{id:'SM01',strength:0,until:9},'shield-break'],
     ['bind',{id:'C05',strength:0,until:10},'bind'],
     ['boost',{id:'SB01',strength:.55,until:9},'overdrive'],
     ['boost',{id:'C08',strength:.5,expiresRound:4},'enrage'],
     ['boost',{id:'C08',strength:.5,expiresRound:4},'enrage',{windup:{at:6,duration:.18,tx:2,ty:3}}],
     ['boost',{id:'C08',strength:.5,expiresRound:4},'enrage',{strike:{at:6,duration:.31,result:'hit',beat:2,tx:2,ty:3}}]
   ]){
     const u=unit({[key]:receipt},id,{side:0,hp:40,...patch}),battle={...scene,captains:[u]};
     const at=t=>planMotion(id,u,p,t,battle,selectEliteMotion(u,p,t,battle,durations),durations,motionMemory());
     const before=at(6.11),contact=u.strike&&at(6);
     recordStatusStart(receipt,5);
     if(key==='shield')recordShieldBreak(u,receipt,6,{x:1,y:2});
     const after=at(6.11);
     assert.equal(after.status,status);
     for(const prop of ['clip','t','shift','delivery'])assert.deepEqual(after[prop],before[prop]);
     for(const [joint,v] of Object.entries(after.offsets)){
       if(joint!=='head'&&joint!=='chest')assert.deepEqual(v,before.offsets[joint]);
     }
     if(contact)assert.deepEqual(at(6).offsets,contact.offsets);
   }
 }
});
