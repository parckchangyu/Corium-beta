import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {actives} from '../tools/monarch/rules.mjs';
import {SKILL_POSES} from '../dist/territos/v17/combat-choreography.js';
import {ROSTER_MOTION,planMotion,motionMemory} from '../dist/territos/v17/union-action-polish.js';
import {COMMON_CLIPS,selectEliteMotion} from '../dist/territos/v17/elite-motion-events.js';
import {drawSkill,drawPassive} from '../dist/territos/v17/skill-art.js';
const skills=[...actives(readFileSync('dist/territos/factions/actives.js','utf8')).matchAll(/define\('([A-Z0-9]+)','[^']+','[^']+','(\w+)'/g)].map(([,id,effect])=>({id,effect}));
const d=Object.fromEntries(COMMON_CLIPS.map(x=>[x,1]));
const u={x:2,y:4,id:'B01',side:1,deployment:23};
const cue={phase:'cast',side:1,src:{x:2,y:4},at:3,id:'FB01',effect:'pull'};
test('real cast cues have no caster, match active queue entry and tile, suppress older release',()=>{
 const battle={castQueue:[{unit:u,id:'FB01',at:3.25}],skillCues:[{...cue,phase:'release',caster:23,id:'C07',at:2.85},cue,{...cue,at:3.08,src:{x:1,y:1}}]};
 const m=selectEliteMotion(u,{},3.125,battle,d);
 assert.equal(m.name,'cast');assert.equal(m.skillId,'FB01');assert.equal(m.time,.5);
 assert.equal(selectEliteMotion({...u,deployment:24},{},3.125,battle,d).name,'idle');
 assert.equal(selectEliteMotion(u,{},3.125,battle,d,{reduced:true}).name,'idle');
});
test('80 unique roster styles with three readable contacts and 23 skill gestures, all finite',()=>{
 const ids=JSON.parse(readFileSync('design/roster-v4/lineup.json')).units.map(x=>x.id);
 assert.equal(new Set(ids).size,60);
 ids.push(...JSON.parse(readFileSync('tools/monarch/models.json')).units.map(u=>u.id));
 assert.equal(new Set(ids).size,80);
 assert.deepEqual(Object.keys(ROSTER_MOTION).sort(),ids.sort());
 assert.equal(new Set(ids.map(id=>ROSTER_MOTION[id].style)).size,80);
 assert.equal(skills.length,23);
 assert.deepEqual(skills.map(x=>x.id).sort(),Object.keys(SKILL_POSES).sort());
 for(const id of ids){
   const memory=motionMemory(),poses=new Set();
   for(let at=1;at<=3;at++){
     const plan=planMotion(id,{...u,id,strike:{at}}, {},at,{}, {name:'attack',time:0},d,memory);
     poses.add(JSON.stringify(plan.offsets));
   }
   assert.equal(poses.size,3,id);
   const contacts=new Set();
   for(const skill of skills){
     const actor={...u,id,side:0};
     const battle={skillCues:[{...cue,...skill,side:0,caster:u.deployment,phase:'release'}]};
     for(const time of [0,.21,.5,.9999]){
       const motion=selectEliteMotion(actor,{},3+time,battle,d);
       const plan=planMotion(id,actor,{},3+time,battle,motion,d,memory);
       assert.equal(plan.variant,SKILL_POSES[skill.id][0]);
       assert.ok(Object.values(plan.offsets).flat().every(Number.isFinite));
       if(time===0)contacts.add(JSON.stringify(plan.offsets));
       if(time>.99)assert.ok(Object.values(plan.offsets).flat().every(x=>Math.abs(x)<.01));
     }
   }
   assert.equal(contacts.size,skills.length,id);
 }
});
class Point{
 constructor(x,y,z){Object.assign(this,{x,y,z})}
 clone(){return new Point(this.x,this.y,this.z)}
 lerp(p,t){for(const k of ['x','y','z'])this[k]+=(p[k]-this[k])*t;return this}
}
function exercise(skill,phase,side,age,extra={}){
 const parts=[],add=(...v)=>parts.push(v);
 drawSkill({...cue,...skill,phase,side,x:3,y:2,arrival:{x:1,y:2},radius:1},age,{
   point:(x,z,y)=>new Point(x,y,z),color:0xffffff,particles:true,beam:add,pulse:add,spark:add,...extra
 });
 for(const part of parts)for(const v of part)for(const n of typeof v==='object'?Object.values(v):[v])assert.ok(typeof n==='boolean'||Number.isFinite(n),skill.id);
 assert.ok(parts.length<=16,skill.id);return parts;
}
test('bounded skill art, reduced motion, no enemy trap leak and no premature burst',()=>{
 for(const skill of skills){
   const event=skill.effect==='burst'?'impact':'release';
   assert.ok(exercise(skill,event,0,.12).length>0,skill.id);
   assert.equal(exercise(skill,event,0,.12,{reduced:true}).length,1);
   assert.equal(exercise(skill,event,0,2).length,0);
   for(const p of ['cast','release','impact'])for(const age of [0,.09,.31,.57,.95])exercise(skill,p,0,age);
 }
 for(const p of ['cast','release'])assert.equal(exercise({id:'SB02',effect:'trap'},p,1,.08).length,0);
 assert.ok(exercise({id:'SB02',effect:'trap'},'impact',1,.1).length>0);
 assert.equal(exercise({id:'C02',effect:'burst'},'release',0,.08).length,1);
});

test('enemy mine placement does not change pose, all 23 passive cues draw separately',()=>{
 const battle={skillCues:[{...cue,id:'SB02',effect:'trap',phase:'release',caster:u.deployment}]};
 assert.equal(selectEliteMotion(u,{},3.1,battle,d).name,'idle');
 const types='cooperation plunder resonance sacrifice pursuit splash suppression aid screen brace shell linked drill charge sight cargo finish lone mine rage medic workshop root'.split(' ');
 const shapes=new Set();
 for(const type of types){
   const parts=[],record=(...v)=>parts.push(v);
   drawPassive({type,x:2,y:3,unit:u,protectedAt:{x:2,y:4}},.18,{point:(x,z,y)=>new Point(x,y,z),beam:record,spark:record,pulse:record,particles:true});
   assert.ok(parts.length>0&&parts.length<=5);shapes.add(JSON.stringify(parts));
 }
 assert.equal(shapes.size,23);
});
