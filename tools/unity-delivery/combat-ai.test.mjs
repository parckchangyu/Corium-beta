// CORIUM_PLAYER=/path/to/assembled/site node --test combat-ai.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createEngine} from '../lab/beta/friends/engine.mjs';
import {improveCombatAI} from './combat-ai.mjs';

const source=readFileSync(join(process.env.CORIUM_PLAYER||'.','campaign-study.js'),'utf8');
const players=[['union','U'],['astra','A']].map(([faction,p])=>({
  faction,captain:p+'01',squad:[1,2,3,4,5].map(i=>({id:p+'0'+i,level:1}))
}));
function room(stage=1){
  const e=createEngine({source,stage,seed:42,players});
  const s=e.state();
  s.corium=[1500,1500];
  function buy(side,role,x,y){
    assert.ok(e.act(side,{type:'corps',action:'buy',role}));
    const t=s.troops.at(-1);
    if(x!=null)Object.assign(t,{x,y,ix:x,iy:y,move:0});
    return t;
  }
  const order=(t,index)=>e.act(t.side,{type:'squad',serial:t.serial,index});
  return {e,s,buy,order};
}

test('the packaged worker already contains the combat planner exactly once',()=>{
  assert.equal(source.split('// Contact reports for the current formation only.').length,2);
  assert.ok(improveCombatAI(source)===source);
});

test('no change of post in response to unseen troops or hidden orders',()=>{
  function plan(x){
    const {e,buy,order}=room();
    const guard=buy(0,'guard',5,1);
    const foe=buy(1,'rush',x,8);
    assert.ok(order(foe,x===1?1:2));
    e.step(.1);
    assert.equal(guard.focusKey,null);
    return [guard.post,guard.duty,guard.mine];
  }
  assert.deepEqual(plan(1),plan(8));
});

test('a raider near a miner draws a guard, leaving an independent flank and fire line',()=>{
  const {e,s,buy}=room();
  Object.assign(s.troops[0],{x:4,ix:4,y:2,iy:2});
  const guard=buy(0,'guard',4,1),rush=buy(0,'rush',5,1),gun=buy(0,'fire',5,2);
  const v=buy(1,'rush',4,3);
  e.step(.1);
  assert.equal(guard.duty,'intercept');
  assert.equal(guard.focusKey,'t'+v.serial);
  assert.equal(rush.duty,'push');
  assert.equal(gun.duty,'front');
  assert.equal(new Set([guard,rush,gun].map(t=>t.post)).size,3);
  assert.equal([guard,rush,gun].filter(t=>t.focusKey==='t'+v.serial).length,1);
});

test('a scoped unit opens distance while returning fire',()=>{
  const {e,buy}=room();
  const sniper=buy(0,'sniper',5,3);
  const rush=buy(1,'rush',5,4);
  e.step(1.05);
  assert.ok(sniper.members[0].strike);
  assert.ok(Math.max(Math.abs(sniper.x-rush.x),Math.abs(sniper.y-rush.y))>1);
  assert.equal(sniper.stepDuration,1);
});

test('medical triage protects a critically wounded soldier before routine damage',()=>{
  const {e,buy}=room();
  const medic=buy(0,'support',4,2),patient=buy(0,'sniper',4,3),heavy=buy(0,'guard',5,2);
  for(const m of heavy.members){m.hp-=11;heavy.hp-=11}
  patient.members[0].hp-=24;patient.hp-=24;
  const a=patient.hp,b=heavy.hp;
  e.step(.2);
  assert.equal(medic.duty,'aid');
  assert.equal(medic.focusKey,'t'+patient.serial);
  assert.ok(patient.hp>a);
  assert.equal(heavy.hp,b);
});

test('simultaneous salvos split when the first would already finish the victim',()=>{
  const {e,buy}=room();
  const fire=[buy(0,'fire',4,2),buy(0,'fire',5,2)];
  const first=buy(1,'guard',4,3);
  first.hp=1;first.members.forEach((m,i)=>m.hp=i?0:1);
  buy(1,'control',5,3);
  e.step(.2);
  assert.deepEqual(fire.map(t=>t.members[0].strike.tx).sort(),[4,5]);
});

test('a manual assault remains effective on every map, for all attack distances',()=>{
  for(let stage=1;stage<=20;stage++)for(const role of ['rush','support','sniper']){
    const {e,s,buy,order}=room(stage);
    const t=buy(0,role),before=s.carrierHP[1];
    assert.ok(order(t,3));
    // Allow the same twelve-tile approach plus the original firing window.
    for(let i=0;i<480&&s.carrierHP[1]===before;i++)e.step(.05);
    assert.ok(s.carrierHP[1]<before,'stage '+stage+' '+role);
    assert.equal(t.directive,3);
  }
});

test('refitting squads do not take assignments until full, then resume their chosen mine',()=>{
  const {e,buy,order}=room();
  const guard=buy(0,'guard');
  assert.ok(order(guard,2));
  const m=guard.members.at(-1);
  guard.hp-=m.hp;m.hp=0;
  assert.ok(order(guard,4));
  buy(1,'rush',3,1);
  e.step(.5);
  assert.equal(guard.directive,4);
  assert.equal(guard.post,undefined);
  assert.ok(guard.repairing&&guard.hp<guard.maxhp);
  e.step(2.5);
  assert.equal(guard.hp,guard.maxhp);
  assert.equal(guard.directive,2);
  assert.equal(guard.mine,2);
  assert.ok(Number.isInteger(guard.post));
});

test('deterministic split and maneuver across clock subdivisions',()=>{
  function play(steps){
    const {e,s,buy}=room(7);
    for(const side of [0,1])for(const role of ['guard','fire','rush','support','control','sniper'])buy(side,role);
    for(const step of steps)e.step(step);
    return {hp:s.carrierHP,troops:s.troops.map(t=>[t.serial,t.side,t.x,t.y,t.post,t.focusKey,t.duty,t.hp,t.mine])};
  }
  assert.deepEqual(play([15]),play(Array(60).fill(.25)));
});
