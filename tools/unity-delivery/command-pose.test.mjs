import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';
import {effectClock} from './effect-clock.mjs';
import './pose-clock.js';
import './choreography.js';

globalThis.CoriumEffects=effectClock();
const {selectEliteMotion}=await import(pathToFileURL(join(process.env.CORIUM_PLAYER||'.','assets/three/elite-motion-events.js')));
const {sample,frame}=CoriumPoseClock;
const durations={attack:.43,skill:.66,hit:.26,guard:1.6,idle:2.13,walk:.65};
const p={x:3,y:2,field:true,moving:false};
test('all 80 elites finish attack, hit and skill clips, breathe and never reissue them',()=>{
  assert.equal(Object.keys(CoriumChoreography).length,80);
  for(const id of Object.keys(CoriumChoreography))for(const name of ['attack','hit','skill']){
    const s={phase:'command',elapsed:30,round:2,left:30,winner:null,skillCues:[],captains:[],troops:[]};
    const u={id,x:3,y:2,entryAt:0,side:0,live:true,curhp:100,deployment:4};
    const e={at:29.98,duration:.27,sx:3,sy:2,tx:4,ty:2};
    if(name==='skill')s.skillCues.push({...e,side:0,phase:'release',id:'P'+id,caster:4});
    else u[name==='hit'?'impact':'strike']=e;
    s.captains.push(u);
    const pose=()=>{
      const shown=sample(u,p,s.elapsed,s,frame(s))??{u,p,time:s.elapsed,battle:s};
      return selectEliteMotion(shown.u,shown.p,shown.time,shown.battle,durations);
    };
    assert.equal(pose().name,name);
    s.left=29.88;
    assert.ok(pose().time>.1);
    s.left=29.02;
    const rest=pose();assert.equal(rest.name,'idle');
    s.left=28.59;assert.notEqual(pose().time,rest.time);
    s.phase='action';s.left=30;
    assert.equal(pose().name,'idle');
    assert.equal(e.at,29.98);assert.equal(s.elapsed,30);
    u.strike={...e,at:30,beat:1};
    assert.equal(pose().name,'attack');
  }
});
test('short ready vote never teleports a landing or cancels an incoming cast',()=>{
  const s={phase:'command',elapsed:30,round:2,left:30,winner:null,skillCues:[]};
  const u={id:'B16',side:0,live:true,stepAt:29.6,stepDuration:.5,windup:{at:29.96}};
  const walk={...p,moving:true};
  const flying=sample(u,walk,30,s,frame(s));
  assert.equal(flying.p.moving,true);assert.equal(flying.u.windup,null);
  s.left=29.78;
  const landed=sample(u,walk,30,s,frame(s));
  assert.equal(landed.p.moving,false);assert.equal(landed.p.travel,1);
  assert.equal(walk.moving,true);assert.ok(u.windup);
  s.pause=true;const t=frame(s);
  assert.equal(frame(s),t);
  s.pause=false;s.phase='action';s.castQueue=[{unit:u,at:30.25}];
  assert.equal(frame(s),0);
  const now=sample(u,p,30,s,0);
  assert.equal(now?.battle.castQueue[0].unit??u,now?.u??u);
});
