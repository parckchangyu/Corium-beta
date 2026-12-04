import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../dist/engine.js';
import {CAPTAINS,gates} from '../dist/config.js';

const catalog=CAPTAINS.filter(c=>c.faction==='union').map(c=>c.id);
function match(options={}){
  const g=new Game({seed:17,ai:false,config:{startMoney:1200,trooperInitial:0,productionSeconds:1e6},...options});
  g.start();
  return g;
}
function beginAction(g){
  assert.ok(g.setReady(0).ok);
  assert.ok(g.setReady(1).ok);
  g.step(.05);
  assert.equal(g.state.phase,'action');
}

test('a supplied roster stays independent, unique and complete through the opening draw',()=>{
  const selected=catalog.slice(2),g=match({decks:[selected],ai:true});
  selected.reverse();
  for(const p of g.state.players){
    assert.equal(p.hand.length,2);
    assert.equal(p.deck.length,6);
    assert.equal(new Set(p.roster).size,8);
    assert.deepEqual([...p.hand,...p.deck].sort(),[...p.roster].sort());
  }
  assert.deepEqual(g.state.players[0].roster,catalog.slice(2));
  assert.ok(!g.state.events.some(e=>e.type==='draw'));
  for(const invalid of [[],catalog,catalog.slice(0,7),[...catalog.slice(0,7),catalog[0]],[...catalog.slice(0,7),'unknown']]){
    assert.throws(()=>new Game({decks:[invalid]}),RangeError);
  }
});

test('both ready commits on a tick, can be revoked, and resets after 15 action seconds',()=>{
  const g=match();
  g.setReady(0);g.step(5);
  assert.equal(g.state.phase,'command');
  g.setReady(1);g.setReady(0,false);g.step(.05);
  assert.equal(g.state.phase,'command');
  g.setPaused(true);assert.equal(g.setReady(0).ok,false);g.step(5);
  g.setPaused(false);beginAction(g);
  assert.equal(g.setReady(0,false).ok,false);
  assert.ok(g.upgrade(0,'mining').ok);
  g.step(14.95);assert.equal(g.state.phase,'action');
  g.step(.05);assert.equal(g.state.phase,'command');
  for(const p of g.state.players){assert.equal(p.ready,false);assert.equal(p.hand.length,3);}
});

test('ready player freezes editable orders and reservations while opponent may continue',()=>{
  const g=match(),p=g.state.players[0],gate=gates(0)[0],id=p.hand[0];
  assert.ok(g.queueDeploy(0,id,gate.x,gate.y).ok);
  beginAction(g);g.step(15);
  const captain=g.units(0,'captain')[0],second=p.hand[0],other=gates(0)[1];
  assert.ok(g.queueWithdraw(0,captain.id).ok);
  assert.ok(g.queueDeploy(0,second,other.x,other.y).ok);
  g.setReady(0);
  const before=g.snapshot();
  const results=[g.cancelDeploy(0,second),g.cancelOrder(0,captain.id),g.orderHold(0,captain.id),
    g.orderMove(0,captain.id,gate.x,gate.y),g.orderGuard(0,captain.id,gate.x,gate.y),
    g.queueDeploy(0,p.hand[0],other.x,other.y),g.queueWithdraw(0,captain.id),
    g.shuffleHand(0),g.queueCarrier(0,1),g.setMines(0,[false,false,false]),g.upgrade(0,'capacity')];
  assert.ok(results.every(r=>!r.ok));
  assert.equal(g.canWithdraw(0,captain.id),false);assert.equal(g.canDeploy(0,p.hand[0]),false);
  assert.deepEqual(g.snapshot(),before);
  assert.ok(g.setMines(1,[false,true,false]).ok);
  g.setReady(0,false);
  assert.ok(g.cancelDeploy(0,second).ok);assert.ok(g.cancelOrder(0,captain.id).ok);
});

test('AI plans and readies during command, remains locked, and honors human early or deadline',()=>{
  const g=match({ai:true}),enemy=g.state.players[1];
  g.step(2);assert.equal(enemy.ready,true);assert.ok(enemy.deployments.length);
  const orders=structuredClone(enemy.deployments);g.step(5);assert.deepEqual(enemy.deployments,orders);
  assert.equal(g.state.phase,'command');g.setReady(0);g.step(.05);
  assert.equal(g.state.phase,'action');assert.ok(g.state.elapsed<30);
  const waiting=match();waiting.setReady(0);waiting.step(29.95);assert.equal(waiting.state.phase,'command');
  waiting.step(.05);assert.equal(waiting.state.phase,'action');
});

test('whole-hand shuffle charges once, redraws every held tag deterministically and preserves reservations',()=>{
  function shuffle(){
    const g=match(),p=g.state.players[0];
    beginAction(g);g.step(15);
    const reserved=p.hand[0],gate=gates(0)[0];
    assert.ok(g.queueDeploy(0,reserved,gate.x,gate.y).ok);
    const priorEvents=g.state.events.length,money=p.money,spent=p.stats.spent;
    assert.ok(g.shuffleHand(0).ok);
    assert.equal(g.state.events.slice(priorEvents).filter(e=>e.type==='draw').length,2);
    assert.equal(p.hand.length,2);
    assert.equal(p.money,money-50);assert.equal(p.stats.spent,spent+50);
    assert.equal(p.deployments[0].captainId,reserved);assert.equal(p.reserved,g.getCaptain(reserved).cost);
    assert.deepEqual([...p.hand,...p.deck,reserved].sort(),[...p.roster].sort());
    p.money=p.reserved+49;
    const before=g.snapshot();assert.equal(g.shuffleHand(0).ok,false);assert.deepEqual(g.snapshot(),before);
    return [...p.hand,...p.deck];
  }
  assert.deepEqual(shuffle(),shuffle());
  for(const empty of ['deck','hand']){
    const g=match();g.state.players[0][empty]=[];
    const before=g.snapshot();
    assert.equal(g.shuffleHand(0).ok,false);assert.deepEqual(g.snapshot(),before);
  }
});
