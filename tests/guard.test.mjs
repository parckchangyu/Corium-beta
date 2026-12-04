import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../dist/engine.js';

function match(config={}){
  const g=new Game({ai:false,config:{commandSeconds:30,trooperInitial:0,productionSeconds:1e6,...config}});
  g.start();return g;
}
function captain(g,id,team,x,y,tag='assault'){
  const c=g.getCaptain(tag),u={id,team,x,y,kind:'captain',captainId:tag,hp:c.hp,maxHp:c.hp};
  g.state.units.push(u);return u;
}
function troop(g,team,x,y,carry=0){
  const u=g._spawn(team);
  Object.assign(u,{x,y,carry,goal:{x,y},moveAt:1e6});
  return u;
}
const events=(g,type)=>g.state.events.filter(e=>e.type===type);

test('guard validates ownership, walkability, travel and range; blocked arrival cannot cover a distant tile',()=>{
  const g=match(),a=captain(g,'a',0,2,4),b=captain(g,'b',1,4,4);
  assert.equal(g.orderGuard(1,a.id,3,4).ok,false);
  assert.equal(g.orderGuard(0,a.id,2,2).ok,false);
  assert.equal(g.orderGuard(0,a.id,7,7).ok,false);
  assert.equal(g.orderGuard(0,a.id,7,7,{x:7,y:7}).ok,false);
  assert.ok(g.orderMove(0,a.id,3,4).ok);
  assert.ok(g.orderGuard(0,a.id,5,4).ok);
  assert.ok(g.orderMove(1,b.id,3,4).ok);
  g._beginAction();g.step(1.1);
  assert.equal(a.x,2);assert.ok(!a.guard);assert.equal(events(g,'guard').length,0);
  assert.equal(g.orderGuard(0,a.id,3,4).ok,false);
});

test('guard fires on enemy troopers entering its exact tile across phases, throttles volleys, and stops on executed hold',()=>{
  const g=match(),a=captain(g,'a',0,2,4),e=captain(g,'enemy',1,3,4);
  assert.ok(g.orderGuard(0,a.id,3,4).ok);
  g._beginAction();g.step(15);
  assert.equal(g.state.phase,'command');assert.equal(a.status,'guarding');
  const friend=troop(g,0,3,4),outside=troop(g,1,4,4),first=troop(g,1,3,4,12),second=troop(g,1,3,4,8);
  first.hp=60;
  const volley=()=>{const hits=[];g._guardShots(hits);g._applyHits(hits);};
  assert.ok(g.orderHold(0,a.id).ok);assert.ok(g.cancelOrder(0,a.id).ok);
  volley();volley();
  assert.equal(g.state.players[0].stats.looted,12);
  assert.equal(g.state.players[0].money,g.config.startMoney+12);
  assert.equal(g.state.players[1].money,g.config.startMoney);
  for(const u of [second,e,friend,outside])assert.equal(u.hp,u.maxHp);
  g.state.elapsed=a.guard.nextAt;volley();assert.equal(g.state.players[0].stats.looted,20);
  assert.ok(g.orderHold(0,a.id).ok);g._beginAction();assert.ok(!a.guard);
  troop(g,1,3,4,9);volley();assert.equal(events(g,'loot').length,2);
});

test('simultaneous kill credits highest damage then stable id; empty cargo, friendly fire and trooper kills give no reward',()=>{
  for(const reverse of [false,true]){
    const g=match(),a=captain(g,'a',0,2,4),b=captain(g,'b',0,4,4),other=troop(g,0,3,4);
    for(const [carry,sources,killer] of [
      [12,[[a,55],[b,55]],'a'],[8,[[b,65],[a,55]],'b'],
      [10,[[other,80],[a,30]],null],[0,[[a,110]],null]
    ]){
      const u=troop(g,1,3,4,carry),hits=sources.map(([source,amount])=>({source,target:u,amount,counter:true}));
      const count=events(g,'loot').length;
      g._applyHits(reverse?hits.reverse():hits);g._applyHits(hits);
      assert.equal(events(g,'loot').length,count+(killer?1:0));
      if(killer){const loot=events(g,'loot').at(-1);assert.equal(loot.unitId,killer);assert.equal(loot.counter,true);}
    }
    const ally=troop(g,0,3,4,20);g._applyHits([{source:a,target:ally,amount:200}]);
    assert.equal(ally.hp,ally.maxHp);assert.equal(g.state.players[0].stats.looted,20);
  }
});

test('action lasts at least 15s; engagement leads to exactly one real hit at the declared windup',()=>{
  const g=match(),a=captain(g,'a',0,2,4),b=captain(g,'b',1,4,4);
  assert.ok(g.orderAttack(0,a.id,b.id).ok);g._beginAction();
  const [e]=events(g,'engage');assert.equal(e.duration,2.1);assert.equal(e.fireAt,g.state.elapsed+2.1);
  g.step(2.05);assert.equal(b.hp,b.maxHp);g.step(.05);assert.equal(b.hp,480);
  g.step(12.85);assert.equal(g.state.phase,'action');g.step(.05);
  assert.equal(g.state.phase,'command');assert.equal(events(g,'hit').length,1);
  assert.ok(Math.abs(g.state.actionElapsed-15)<1e-6);
});

test('incoming courier is intercepted after movement and same-tick deposit and loot can draw',()=>{
  const g=match({goal:310}),a=captain(g,'a',0,3,2);
  const arriving=troop(g,1,4,3,10);
  Object.assign(arriving,{goal:{x:4,y:0},route:[{x:4,y:2},{x:4,y:1},{x:4,y:0}],returnSite:2,moveAt:0});
  const depositing=troop(g,1,3,0,10);depositing.returnSite=2;
  assert.ok(g.orderGuard(0,a.id,4,2).ok);
  g._beginAction();g.step(.05);
  assert.equal(g.state.winner,'draw');assert.equal(events(g,'loot')[0].targetId,arriving.id);
  assert.equal(g.state.players[1].stats.mined,10);
});

test('moving guard activates at its firing position and AI can designate observed cargo traffic',()=>{
  const g=match(),a=captain(g,'a',1,2,4);
  troop(g,0,5,4,10);
  g._planAI();assert.equal(a.order.type,'guard');assert.deepEqual(a.order.target,{x:5,y:4});
  g._beginAction();assert.ok(!a.guard);g.step(1);
  assert.equal(a.x,3);assert.deepEqual([a.guard.x,a.guard.y],[5,4]);
});
