// CORIUM_PLAYER=/path/to/assembled/site node --test tile-outcomes.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createEngine} from '../lab/beta/friends/engine.mjs';

const source=readFileSync(join(process.env.CORIUM_PLAYER||'.','campaign-study.js'),'utf8');
const players=[0,1].map(()=>({faction:'union',captain:'U06',
  squad:['U06','U17','U15','U01','U14'].map(id=>({id,level:1}))}));
const cell=u=>[u.x,u.y];
const distance=(a,b)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y));

// U15 has range two, no splash and no nearby allied bonus. The defenders
// neither guard nor redirect damage. Keep the test within the first few
// seconds so a charged skill cannot change the measured damage.
function duel({start=2,aim=2}={}){
  const e=createEngine({source,stage:1,seed:42,players}),s=e.state();
  s.corium=[1000,1000];
  function deploy(side,id,x,y){
    assert.ok(e.act(side,{type:'deploy',id,x:4,y:side?9:0}));
    return Object.assign(s.captains.at(-1),{x,y});
  }
  const shooter=deploy(0,'U15',1,6),target=deploy(1,'U17',start,6);
  assert.ok(e.act(0,{type:'attack',id:shooter.id,x:aim,y:6}));
  const order=shooter.order;
  function move(v,x,y){
    assert.ok(e.act(1,{type:'move',id:v.id,x,y}));
  }
  function advance(seconds){
    e.step(seconds);
    assert.equal(s.phase,'action');
    assert.deepEqual(cell(shooter),[1,6]);
    assert.equal(shooter.order,order);
    assert.deepEqual(cell(order.to),[aim,6]);
  }
  function begin(){
    e.step(30);
    advance(.25);
  }
  function patrol(){
    // Keep the observation window open while the reserved shot is impossible.
    const scout=deploy(0,'U06',9,0);
    assert.ok(e.act(0,{type:'move',id:scout.id,x:9,y:4}));
  }
  function checkVolley(v,result,factor){
    const hp=v.curhp,shots=shooter.shotsFired;
    // Sample the next real shot rather than hard-coding its tick.
    for(let i=0;i<40&&shots===shooter.shotsFired;i++)advance(.05);
    assert.equal(order.result,result);
    assert.equal(shooter.shotsFired,shots+1);
    const expected=shooter.atk/order.budget*factor;
    assert.ok(Math.abs(hp-v.curhp-expected)<1e-7,
      result+' damage '+(hp-v.curhp)+' expected '+expected);
  }
  return {e,shooter,target,order,deploy,move,begin,patrol,advance,checkVolley};
}

test('leaving the reserved tile yields repeated half damage in range, then full damage on re-entry',()=>{
  const {target,move,begin,checkVolley,order}=duel();
  move(target,2,7);
  begin();
  assert.ok(order.occupied);
  assert.deepEqual(cell(target),[2,7]);
  checkVolley(target,'graze',.5);
  checkVolley(target,'graze',.5);
  // Isolate a push back onto the original cell without requesting a new order.
  target.y=6;
  checkVolley(target,'hit',1);
});

test('walking beyond weapon range is an evade and stops damage',()=>{
  const {target,shooter,move,begin,patrol,advance,order}=duel({start:3,aim:3});
  patrol();
  move(target,4,6);
  begin();
  assert.ok(distance(shooter,target)>shooter.rng);
  const hp=target.curhp;
  advance(3);
  assert.equal(order.result,'evade');
  assert.equal(target.curhp,hp);
});

test('a genuine emergency evade to an exposed cell prevents all further grazes',()=>{
  const {e,target,shooter,begin,advance,order}=duel();
  begin();
  assert.equal(order.result,'hit');
  const hp=target.curhp;
  assert.ok(hp<target.hp);
  assert.ok(e.act(1,{type:'evade',id:target.id,deployment:target.deployment}));
  assert.notDeepEqual(cell(target),cell(order.to));
  assert.ok(distance(shooter,target)<=shooter.rng);
  advance(3);
  assert.equal(order.result,'evade');
  assert.equal(target.curhp,hp);
});

test('the new occupant takes ordinary hits in preference to grazing the original elite',()=>{
  const {target,deploy,move,begin,advance,checkVolley}=duel();
  const replacement=deploy(1,'U15',2,7);
  move(target,3,6);
  move(replacement,2,6);
  begin();
  advance(1);
  assert.deepEqual(cell(target),[3,6]);
  assert.deepEqual(cell(replacement),[2,6]);
  const hp=target.curhp;
  checkVolley(replacement,'hit',1);
  assert.equal(target.curhp,hp);
});

test('an initially empty prediction gives double damage on each contact and no off-tile graze',()=>{
  const {target,move,begin,advance,checkVolley,order,shooter}=duel({start:3});
  move(target,2,6);
  begin();
  assert.equal(order.occupied,false);
  assert.deepEqual(cell(target),[2,6]);
  checkVolley(target,'predicted',2);
  checkVolley(target,'predicted',2);
  target.y=7;
  assert.ok(distance(shooter,target)<=shooter.rng);
  const hp=target.curhp;
  advance(2);
  assert.equal(target.curhp,hp);
  target.y=6;
  checkVolley(target,'predicted',2);
});

test('a target can approach through the line of fire, but cover stops further grazes',()=>{
  const {e,target,shooter,move,begin,patrol,advance,order,checkVolley}=duel({start:3,aim:3});
  patrol();
  move(target,2,6);
  begin();
  assert.deepEqual(cell(target),[2,6]);
  checkVolley(target,'graze',.5);
  const s=e.state(),hp=target.curhp,remaining=shooter.autoShotsLeft;
  // Now a wall screens the target at its new location.
  Object.assign(target,{x:3,y:7});
  s.wallCells.add(62);
  advance(1.5);
  assert.equal(order.result,'blocked');
  assert.equal(shooter.autoShotsLeft,remaining);
  assert.equal(target.curhp,hp);
  s.wallCells.delete(62);
  checkVolley(target,'graze',.5);
});

test('an evasion is reported once, even before the first shot, and cannot expire into a misfire',()=>{
  const {e,target,shooter,order,advance}=duel({start:3,aim:3});
  e.step(30);
  target.x=4;
  advance(.1);
  assert.equal(order.result,'evade');
  const cue=target.evadedAt;
  assert.ok(Number.isFinite(cue));
  e.step(29.9);
  assert.equal(shooter.shotsFired,0);
  assert.equal(order.result,'evade');
  assert.equal(target.evadedAt,cue);
});
