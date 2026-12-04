import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../dist/engine.js';
import {guardPlan} from '../dist/commands.js';

function board(){
  const g=new Game({ai:false,config:{trooperInitial:0}});
  g.start();
  const u={team:0,kind:'captain',captainId:'assault',id:'blue',hp:600,maxHp:600,x:2,y:4};
  g.state.units.push(u);
  return {g,u};
}

test('guardPlan retains an explicit move even when the current tile already covers the target',()=>{
  const {g,u}=board(),dest={x:3,y:4},target={x:2,y:3};
  assert.ok(g.orderMove(0,u.id,dest.x,dest.y).ok);
  const origin=guardPlan(g,u,target,dest);
  assert.deepEqual(origin,dest);
  assert.ok(g.orderGuard(0,u.id,target.x,target.y,origin).ok);
  assert.deepEqual(u.order.dest,dest);
  assert.deepEqual(u.order.target,target);
});

test('guardPlan never replaces an explicit out-of-range or captain-blocked origin with a valid alternative',()=>{
  const {g,u}=board(),target={x:5,y:4};
  assert.ok(guardPlan(g,u,target));
  assert.equal(guardPlan(g,u,target,{x:2,y:4}),null);
  g.state.units.push({...u,id:'red',team:1,x:3,y:4});
  assert.equal(guardPlan(g,u,target,{x:3,y:4}),null);
});

test('guardPlan uses shortest legal routes around occupied tiles and deterministic ties',()=>{
  const {g,u}=board(),target={x:5,y:4};
  assert.deepEqual(guardPlan(g,u,target),{x:3,y:4});
  g.state.units.push({...u,id:'red',team:1,x:3,y:4});
  assert.deepEqual(guardPlan(g,u,target),{x:4,y:3});
  assert.deepEqual(guardPlan(g,u,{x:2,y:4}),{x:2,y:4});
});

test('guardPlan rejects all blocked, off-board, unreachable and out-of-phase targets',()=>{
  const {g,u}=board();
  for(const target of [{x:2,y:2},{x:1,y:3},{x:8,y:4},{x:7,y:0},{x:2.5,y:4}]){
    assert.equal(guardPlan(g,u,target),null,JSON.stringify(target));
  }
  g._beginAction();
  assert.equal(guardPlan(g,u,{x:3,y:4}),null);
});
