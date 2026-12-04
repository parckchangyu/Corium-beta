import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../dist/engine.js';
import { CONFIG, CAPTAINS, FACTIONS, MAP, gates, distance } from '../dist/config.js';

const pointKey = p => `${p.x},${p.y}`;
const allTags = (g, team) => {
  const p = g.state.players[team];
  return [...p.hand, ...p.deck, ...p.dead, ...p.deployments.map(d => d.captainId),
    ...g.state.units.filter(u => u.team === team && u.kind === 'captain').map(u => u.captainId)];
};
function advance(g, seconds, quantum = .05) {
  let remaining = seconds;
  while (remaining > 1e-8) { const dt = Math.min(quantum, remaining); g.step(dt); remaining -= dt; }
}
function until(g, predicate, seconds = 40) {
  let t = 0;
  while (!predicate() && t < seconds && g.state.phase !== 'ended') { g.step(.05); t += .05; }
  assert.ok(predicate(), `Condition not reached in ${seconds}s (phase=${g.state.phase}, turn=${g.state.turn})`);
}
function isolated(config = {}) {
  const g = new Game({ seed: 1234, ai: false, decks:[undefined,CAPTAINS.filter(c=>c.faction==='union').slice(0,8).map(c=>c.id)], config: {
    commandSeconds: 1, productionSeconds: 1e9, trooperInitial: 0,
    startMoney: 100000, goal: 1e8, ...config
  }});
  g.start();
  return g;
}
function giveHand(g, team, ids) {
  const p = g.state.players[team];
  p.roster = [...new Set([...ids,...p.roster])].slice(0,g.config.deckSize);
  p.hand = [...ids]; p.deck = p.roster.filter(id => !ids.includes(id)); p.dead = [];
}
function deployFixture(g, teams = [[CAPTAINS[0].id], [CAPTAINS[1].id]]) {
  teams.forEach((ids, team) => {
    giveHand(g, team, ids);
    ids.forEach((id, i) => {
      const gate = gates(g.state.players[team].site)[i];
      assert.equal(g.queueDeploy(team, id, gate.x, gate.y).ok, true);
    });
  });
  const turn = g.state.turn;
  until(g, () => g.state.turn > turn);
  return teams.map((ids, team) => ids.map(id => g.state.units.find(u => u.team === team && u.captainId === id)));
}
function assertInventory(g, team) {
  const tags = allTags(g, team);
  assert.deepEqual(tags.sort(), [...g.state.players[team].roster].sort());
  assert.equal(new Set(tags).size,g.config.deckSize);
}
const terrainBlocked = p => MAP.mines.some(m => m.x === p.x && m.y === p.y) || MAP.obstacles.some(o => o.x === p.x && o.y === p.y);
function troop(g,team,position,overrides={}) {
  const u=g._spawn(team);
  Object.assign(u,position,{mine:0,goal:{...position},route:[],routeKind:'outbound',moveAt:g.state.elapsed},overrides);
  return u;
}

test('8×8 map: 3 mines, 16 clear central gate tiles, all mines accessible', () => {
  assert.equal(MAP.size, 8); assert.equal(MAP.mines.length, 3);
  const all = [0,1,2,3].flatMap(gates);
  assert.equal(new Set(all.map(pointKey)).size, 16);
  for (const p of all) assert.equal(terrainBlocked(p), false, `Blocked gate ${pointKey(p)}`);
  for (const start of all) {
    const seen = new Set([pointKey(start)]), queue = [start];
    for (const p of queue) for (const [dx,dy] of [[0,-1],[-1,0],[1,0],[0,1]]) {
      const q = {x:p.x+dx,y:p.y+dy};
      if (q.x<0 || q.y<0 || q.x>=8 || q.y>=8 || terrainBlocked(q) || seen.has(pointKey(q))) continue;
      seen.add(pointKey(q)); queue.push(q);
    }
    for (const mine of MAP.mines) assert.ok(queue.some(q => distance(q,mine)===1), `No access from ${pointKey(start)} to mine ${mine.id}`);
  }
});

test('each of three factions has ten unique captains with the seven agreed numerical attributes', () => {
  assert.equal(CAPTAINS.length, 30); assert.equal(new Set(CAPTAINS.map(c=>c.id)).size, 30);
  assert.equal(FACTIONS.length,3);
  for(const faction of FACTIONS)assert.equal(CAPTAINS.filter(c=>c.faction===faction.id).length,10);
  for (const c of CAPTAINS) for (const k of ['hp','def','atk','rng','mov','spd','cost']) assert.ok(Number.isFinite(c[k]), `${c.id}.${k}`);
  for (const c of CAPTAINS) assert.ok(c.def>=0 && c.def<=80);
});

test('game starts with exactly two held tags and no bonus draw; every tag remains unique', () => {
  const g = new Game({seed:42,ai:false});
  for(const p of g.state.players) {assert.equal(p.hand.length,2);assert.equal(p.deck.length,6);}
  g.start();
  for (const p of g.state.players) {assert.equal(p.hand.length,2);assert.equal(p.deck.length,6);}
  for (const team of [0,1]) assert.equal(g.state.units.filter(u=>u.team===team&&u.kind==='trooper').length,3);
  const snapshot = g.snapshot(); g.start();
  assert.deepEqual(g.snapshot(), snapshot, 'Repeated START cannot redraw, reset, or spawn');
  assertInventory(g,0);assertInventory(g,1);
});

test('30 second command time remains fixed even without captain orders; troopers remain real time', () => {
  const g = new Game({seed:4,ai:false});g.start();g.setMines(0,[false,false,false]);g.setMines(1,[false,false,false]);
  advance(g,10.2);
  assert.equal(g.state.phase,'command');assert.equal(g.state.turn,1);
  assert.ok(Math.abs(g.state.timeLeft-19.8)<.11);
  assert.equal(g.state.units.filter(u=>u.team===0&&u.kind==='trooper').length,6);
  advance(g,19.5);assert.equal(g.state.phase,'command');assert.equal(g.state.turn,1);
  advance(g,.5);assert.ok(g.state.turn>=2 || g.state.phase==='action');
});

test('pause freezes economy, units and phase clock', () => {
  const g = new Game({seed:7,ai:false});g.start();advance(g,2);g.setPaused(true);
  const before=g.snapshot();advance(g,60);assert.deepEqual(g.snapshot(),before);
  g.setPaused(false);advance(g,.25);assert.ok(g.state.elapsed>before.elapsed);
});

test('deploy reservation holds money and a tag; cancellation restores without duplicates', () => {
  const g=isolated(), p=g.state.players[0], id=p.hand[0], c=CAPTAINS.find(c=>c.id===id), gate=gates(p.site)[0];
  const money=p.money,available=g.available(0);
  assert.equal(g.queueDeploy(0,id,gate.x,gate.y).ok,true);
  assert.equal(p.money,money);assert.equal(g.available(0),available-c.cost);assert.ok(!p.hand.includes(id));
  assertInventory(g,0);
  assert.equal(g.cancelDeploy(0,id).ok,true);assert.equal(g.available(0),available);assert.equal(p.hand.filter(v=>v===id).length,1);
  const again=g.cancelDeploy(0,id);assert.equal(again.ok,false);assert.equal(p.money,money);assertInventory(g,0);
});

test('cannot overspend reserved deployment money on a second deployment or upgrade', () => {
  const g=isolated(), cheapest=CAPTAINS.filter(c=>c.faction==='union').sort((a,b)=>a.cost-b.cost), p=g.state.players[0];
  giveHand(g,0,cheapest.slice(0,3).map(c=>c.id));p.money=cheapest[0].cost;
  const gates0=gates(p.site);assert.equal(g.queueDeploy(0,cheapest[0].id,gates0[0].x,gates0[0].y).ok,true);
  assert.equal(g.queueDeploy(0,cheapest[1].id,gates0[1].x,gates0[1].y).ok,false);
  assert.equal(g.upgrade(0,'combat').ok,false);assert.ok(g.available(0)>=0);
});

test('at most three captain slots including pending deployments', () => {
  const g=isolated(), ids=CAPTAINS.slice(0,4).map(c=>c.id);giveHand(g,0,ids);
  const gs=gates(0);
  for(let i=0;i<3;i++)assert.equal(g.queueDeploy(0,ids[i],gs[i].x,gs[i].y).ok,true);
  assert.equal(g.queueDeploy(0,ids[3],gs[3].x,gs[3].y).ok,false);assertInventory(g,0);
});

test('invalid deployment tiles reject without changing wallet, hand or reservations', () => {
  const g=isolated(), id=g.state.players[0].hand[0],before=JSON.stringify(g.state.players[0]);
  for(const p of [{x:-1,y:7},{x:3,y:3},{x:8,y:2},MAP.mines[0]])assert.equal(g.queueDeploy(0,id,p.x,p.y).ok,false);
  assert.equal(JSON.stringify(g.state.players[0]),before);
});

test('deployment occurs in action only and deployed captain cannot act on that same turn', () => {
  const g=isolated({commandSeconds:2}), id=g.state.players[0].hand[0], gate=gates(0)[0];
  assert.equal(g.queueDeploy(0,id,gate.x,gate.y).ok,true);advance(g,1);
  assert.ok(!g.state.units.some(u=>u.kind==='captain'));
  until(g,()=>g.state.turn===2);
  const c=g.state.units.find(u=>u.captainId===id);assert.ok(c);assert.equal(c.x,gate.x);assert.equal(c.y,gate.y);assert.equal(c.hp,c.maxHp);
  assertInventory(g,0);
});

test('hand full skips draws; opening a slot resumes drawing next command only', () => {
  const g=isolated();until(g,()=>g.state.turn===2);const p=g.state.players[0];assert.equal(p.hand.length,3);
  const deck=[...p.deck];until(g,()=>g.state.turn===3);assert.deepEqual(p.deck,deck);assert.equal(p.hand.length,3);
  const id=p.hand[0], gate=gates(0)[0];assert.equal(g.queueDeploy(0,id,gate.x,gate.y).ok,true);assert.equal(p.hand.length,2);
  until(g,()=>g.state.turn===4);assert.equal(p.hand.length,3);assert.equal(p.deck.length,deck.length-1);assertInventory(g,0);
});

test('retreat is queued, uses a free hand slot, restores tag and requires payment to redeploy', () => {
  const g=isolated(),[[u]]=deployFixture(g,[[CAPTAINS[0].id],[]]),p=g.state.players[0],money=p.money;
  u.hp=u.maxHp*.2;
  assert.equal(g.queueWithdraw(0,u.id).ok,true);assert.ok(g.state.units.includes(u));assert.equal(p.money,money);
  const turn=g.state.turn;until(g,()=>g.state.turn>turn);
  assert.ok(!g.state.units.some(v=>v.id===u.id));assert.ok(p.hand.includes(u.captainId));assertInventory(g,0);
  const gate=gates(p.site)[0],cost=CAPTAINS.find(c=>c.id===u.captainId).cost;
  assert.equal(g.queueDeploy(0,u.captainId,gate.x,gate.y).ok,true);const turn2=g.state.turn;until(g,()=>g.state.turn>turn2);
  const again=g.state.units.find(v=>v.captainId===u.captainId);assert.equal(again.hp,again.maxHp);assert.equal(p.money,money-cost);
});

test('retreat is blocked with full hand and away from current carrier gate', () => {
  const g=isolated(),[[u]]=deployFixture(g,[[CAPTAINS[0].id],[]]),p=g.state.players[0];
  while(p.hand.length<3&&p.deck.length)p.hand.push(p.deck.shift());
  assert.equal(g.canWithdraw(0,u.id),false);assert.equal(g.queueWithdraw(0,u.id).ok,false);
  p.deck.push(p.hand.pop());u.x=0;u.y=0;assert.equal(g.queueWithdraw(0,u.id).ok,false);assertInventory(g,0);
});

test('retreat and carrier move reservations are mutually exclusive in either input order', () => {
  const g=isolated(),[[u]]=deployFixture(g,[[CAPTAINS[0].id],[]]);
  assert.equal(g.queueWithdraw(0,u.id).ok,true);assert.equal(g.queueCarrier(0,1).ok,false);
  assert.equal(g.cancelOrder(0,u.id).ok,true);assert.equal(g.queueCarrier(0,1).ok,true);
  assert.equal(g.queueWithdraw(0,u.id).ok,false);assert.equal(g.queueCarrier(0,1).ok,true);assert.equal(g.state.players[0].move,null);
});

test('captain movement respects path length and rejects obstacles and outside-grid commands', () => {
  const g=isolated(),[[u]]=deployFixture(g,[[CAPTAINS[1].id],[]]);
  for(const p of [{x:-1,y:7},{x:7,y:-1},...MAP.mines,...MAP.obstacles])assert.equal(g.orderMove(0,u.id,p.x,p.y).ok,false);
  for(const p of g.reachable(u.id))assert.ok(distance(u,p)<=g.getCaptain(u.id).mov);
});

test('a move-only order never attacks or pursues a captain', () => {
  const g=isolated(),[[a],[b]]=deployFixture(g);
  a.x=2;a.y=7;b.x=4;b.y=7;const hp=b.hp;
  assert.equal(g.orderMove(0,a.id,3,7).ok,true);const t=g.state.turn;until(g,()=>g.state.turn>t);
  assert.equal(a.x,3);assert.equal(a.y,7);assert.equal(b.hp,hp);
});

test('captain direct attacks cannot target troopers and unreachable targets cannot be commanded', () => {
  const g=isolated(),[[a],[b]]=deployFixture(g);
  a.x=2;a.y=7;b.x=5;b.y=0;
  assert.equal(g.orderAttack(0,a.id,b.id).ok,false);
  g.state.units.push({id:'test-troop',team:1,kind:'trooper',x:3,y:7,hp:100,maxHp:100,carry:0,progress:0,status:'idle'});
  assert.equal(g.orderAttack(0,a.id,'test-troop').ok,false);
});

test('same moment captain movement into one empty tile stops both fairly', () => {
  const g=isolated(),[[a],[b]]=deployFixture(g,[[CAPTAINS[1].id],[CAPTAINS[1].id]]);
  a.x=2;a.y=7;b.x=4;b.y=7;
  assert.equal(g.orderMove(0,a.id,3,7).ok,true);assert.equal(g.orderMove(1,b.id,3,7).ok,true);
  const t=g.state.turn;until(g,()=>g.state.turn>t);assert.equal(a.x,2);assert.equal(b.x,4);
});

test('simultaneous lethal attacks resolve both damage before death cleanup', () => {
  const id=CAPTAINS[1].id,g=isolated(),[[a],[b]]=deployFixture(g,[[id],[id]]);
  a.x=2;a.y=7;b.x=3;b.y=7;a.hp=1;b.hp=1;
  assert.equal(g.orderAttack(0,a.id,b.id).ok,true);assert.equal(g.orderAttack(1,b.id,a.id).ok,true);
  const t=g.state.turn;until(g,()=>g.state.turn>t);
  assert.ok(!g.state.units.some(u=>u.id===a.id||u.id===b.id));assert.ok(g.state.players[0].dead.includes(id));assert.ok(g.state.players[1].dead.includes(id));
  assert.notEqual(g.state.phase,'ended');assertInventory(g,0);assertInventory(g,1);
});

test('faster lethal hit prevents slower captain attack and no dead attacker damage is applied', () => {
  const fast=[...CAPTAINS].sort((a,b)=>b.spd-a.spd)[0],slow=[...CAPTAINS].sort((a,b)=>a.spd-b.spd)[0];
  assert.ok(fast.spd>slow.spd);
  const g=isolated(),[[a],[b]]=deployFixture(g,[[fast.id],[slow.id]]);a.x=2;a.y=7;b.x=3;b.y=7;a.hp=1;b.hp=1;
  assert.equal(g.orderAttack(0,a.id,b.id).ok,true);assert.equal(g.orderAttack(1,b.id,a.id).ok,true);
  const t=g.state.turn;until(g,()=>g.state.turn>t);assert.ok(g.state.units.some(u=>u.id===a.id));assert.ok(!g.state.units.some(u=>u.id===b.id));
});

test('dead captain is permanently absent from later draws and cannot be redeployed', () => {
  const g=isolated(),[[u]]=deployFixture(g,[[CAPTAINS[0].id],[]]);u.hp=0;advance(g,.1);
  assert.ok(g.state.players[0].dead.includes(u.captainId));
  const t=g.state.turn;until(g,()=>g.state.turn>t+8,9*(g.config.commandSeconds+g.config.actionMinSeconds+1));
  assert.ok(!g.state.players[0].hand.includes(u.captainId));assert.ok(!g.state.players[0].deck.includes(u.captainId));
  const gate=gates(0)[0];assert.equal(g.queueDeploy(0,u.captainId,gate.x,gate.y).ok,false);assertInventory(g,0);
});

test('carrier routes are adjacent only; enemy occupied site cannot be planned even if enemy plans leaving', () => {
  const g=isolated();assert.equal(g.queueCarrier(0,0).ok,false);assert.equal(g.queueCarrier(0,2).ok,false);
  assert.equal(g.queueCarrier(1,1).ok,true);assert.equal(g.queueCarrier(0,2).ok,false);
  assert.equal(g.queueCarrier(0,3).ok,true);
});

test('same empty site carrier collision leaves both docked and preserves production clock', () => {
  const g=isolated();const p=g.state.players;assert.equal(g.queueCarrier(0,1).ok,true);assert.equal(g.queueCarrier(1,1).ok,true);
  const t=g.state.turn;until(g,()=>g.state.turn>t);
  assert.equal(p[0].site,0);assert.equal(p[1].site,2);assert.equal(p[0].transit,null);assert.equal(p[1].transit,null);
  assert.equal(p[0].money,100000);assert.equal(p[1].money,100000);assert.ok(p[0].production>0);
});

test('carrier movement starts in action only, pauses production and finishes before next command', () => {
  const g=isolated({commandSeconds:2,carrierSeconds:5});const p=g.state.players[0];
  assert.equal(g.queueCarrier(0,1).ok,true);advance(g,1);assert.equal(p.site,0);assert.equal(p.transit,null);assert.ok(p.production>.9);
  until(g,()=>p.transit!==null);assert.equal(g.state.phase,'action');const prod=p.production;
  advance(g,3);assert.equal(g.state.phase,'action');assert.ok(p.transit);assert.equal(p.production,prod);
  until(g,()=>g.state.turn===2);assert.equal(p.site,1);assert.equal(p.transit,null);
});

test('carrier cannot move while deployment is queued and canceling deployment unlocks it', () => {
  const g=isolated(),id=g.state.players[0].hand[0],gate=gates(0)[0];
  assert.equal(g.queueDeploy(0,id,gate.x,gate.y).ok,true);assert.equal(g.queueCarrier(0,1).ok,false);
  assert.equal(g.cancelDeploy(0,id).ok,true);assert.equal(g.queueCarrier(0,1).ok,true);
  assert.equal(g.queueDeploy(0,id,gate.x,gate.y).ok,false);
});

test('all mining routes can be unchecked; troops remain internal and count toward capacity', () => {
  const g=new Game({seed:11,ai:false});g.start();g.setMines(0,[false,false,false]);
  advance(g,20);const troops=g.state.units.filter(u=>u.kind==='trooper'&&u.team===0);
  assert.equal(troops.length,g.capacity(0));assert.ok(troops.every(u=>u.x===-1&&u.y===-1));
  g.setMines(0,[true,false,false]);advance(g,.2);assert.ok(troops.some(u=>u.x>=0));
});

test('level upgrades apply immediately, preserve health ratio and affect newly born troops', () => {
  const g=new Game({seed:11,ai:false,config:{startMoney:100000,goal:1e8}});g.start();g.setMines(0,[false,false,false]);
  const troops=g.state.units.filter(u=>u.kind==='trooper'&&u.team===0);const u=troops[0];u.hp=u.maxHp*.5;
  const base=g.trooperStats(0);assert.equal(g.upgrade(0,'combat').ok,true);const boosted=g.trooperStats(0);
  assert.ok(boosted.hp>base.hp&&boosted.atk>base.atk&&boosted.def>base.def);assert.ok(Math.abs(u.hp/u.maxHp-.5)<1e-8);
  advance(g,10.2);for(const v of g.state.units.filter(v=>v.kind==='trooper'&&v.team===0))assert.equal(v.maxHp,boosted.hp);
});

test('capacity upgrade increases maximum and reduces production time; all upgrades capped at 10', () => {
  const g=isolated(),baseCap=g.capacity(0),basePeriod=g.productionPeriod(0);
  assert.equal(g.upgrade(0,'capacity').ok,true);assert.ok(g.capacity(0)>baseCap);assert.ok(g.productionPeriod(0)<basePeriod);
  for(const key of ['combat','mining','capacity']) {
    let last=g.upgradeCost(0,key);
    while(g.state.players[0].levels[key]<10){assert.equal(g.upgrade(0,key).ok,true);const next=g.upgradeCost(0,key);if(g.state.players[0].levels[key]<10)assert.ok(next>last);last=next;}
    const money=g.state.players[0].money;assert.equal(g.upgrade(0,key).ok,false);assert.equal(g.state.players[0].money,money);
  }
});

test('trooper production partially fills capacity and is free', () => {
  const g=new Game({seed:15,ai:false,config:{trooperCapacity:5}});g.start();g.setMines(0,[false,false,false]);const money=g.state.players[0].money;
  advance(g,10.2);assert.equal(g.state.units.filter(u=>u.kind==='trooper'&&u.team===0).length,5);assert.equal(g.state.players[0].money,money);
});

test('economic goal alone determines victory and identical-time balances give draw', () => {
  const g=isolated({goal:1000000});g.state.players[0].money=1000000;advance(g,.1);assert.equal(g.state.winner,0);assert.equal(g.state.phase,'ended');
  const tie=isolated({goal:1000000});tie.state.players.forEach(p=>p.money=1000000);advance(tie,.1);assert.equal(tie.state.winner,'draw');
});

test('same seed and elapsed simulation time reproduce the same match', () => {
  const a=new Game({seed:56,ai:true}),b=new Game({seed:56,ai:true});a.start();b.start();
  advance(a,40,.05);advance(b,40,.05);assert.deepEqual(a.snapshot(),b.snapshot());
});

test('render frame size does not alter the deterministic fixed-tick simulation', () => {
  const a=new Game({seed:94,ai:true}),b=new Game({seed:94,ai:true});a.start();b.start();
  advance(a,8,.05);advance(b,8,.2);
  assert.deepEqual(a.snapshot(),b.snapshot());
});

test('mining checklist changes apply after the current mining and deposit mission', () => {
  const g=isolated({commandSeconds:100}),p=g.state.players[0];
  g.setMines(0,[true,false,false]);const u=g._spawn(0);advance(g,.05);
  assert.equal(u.mine,0);assert.ok(u.x>=0);
  g.setMines(0,[false,false,true]);
  until(g,()=>u.carry>0,20);assert.equal(u.mine,0);assert.equal(p.stats.mined,0);
  until(g,()=>p.stats.mined===g.config.carry,20);
  assert.equal(u.carry,0);advance(g,.05);assert.equal(u.mine,2);
});

test('mining progress pauses in combat and resumes without resetting', () => {
  const g=isolated({commandSeconds:100});
  const miner=troop(g,0,{x:4,y:3},{mine:1,progress:.4});
  const blocker=troop(g,1,{x:4,y:2},{mine:1,goal:{x:4,y:3},route:[{x:4,y:3}],moveAt:Infinity});
  advance(g,.5);assert.equal(miner.status,'fighting');assert.equal(miner.progress,.4);assert.ok(miner.hp<miner.maxHp);
  blocker.hp=0;advance(g,.5);assert.equal(miner.status,'mining');assert.ok(miner.progress>.4);assert.ok(miner.progress<.6);
});

test('cargo needs a live carrier deposit; returning troop fully heals and death loses cargo', () => {
  const g=isolated({commandSeconds:100}),p=g.state.players[0],money=p.money;
  g.setMines(0,[false,false,false]);
  const u=troop(g,0,{x:3,y:6},{hp:20,carry:10,returnSite:0,goal:{x:3,y:7},route:[{x:3,y:7}],routeKind:'returning'});
  advance(g,.05);assert.equal(p.money,money);assert.equal(u.hp,20);
  advance(g,.05);assert.equal(p.money,money+10);assert.equal(u.hp,u.maxHp);assert.equal(u.x,-1);assert.equal(u.carry,0);
  const dead=troop(g,0,{x:4,y:6},{carry:10,hp:0,returnSite:0,goal:{x:4,y:7},route:[{x:4,y:7}],routeKind:'returning'});
  advance(g,2);assert.ok(!g.units().includes(dead));assert.equal(p.money,money+10);
});

test('unreachable paths cannot trigger remote mining or remote deposits', () => {
  const map=JSON.parse(JSON.stringify(MAP));map.obstacles.push({x:0,y:1,type:'rock'},{x:1,y:0,type:'rock'});
  const g=new Game({ai:false,map,config:{commandSeconds:100,trooperInitial:0,productionSeconds:1e9,goal:1e8}});g.start();
  const p=g.state.players[0],money=p.money;
  const miner=troop(g,0,{x:0,y:0},{mine:0,goal:null});
  assert.equal(g.path(miner,{x:2,y:1}),null);
  advance(g,8);assert.equal(miner.progress,0);assert.equal(miner.carry,0);assert.equal(p.money,money);
  miner.carry=10;miner.goal=null;advance(g,8);
  assert.equal(miner.carry,10);assert.equal(p.money,money);assert.equal(miner.x,0);assert.equal(miner.y,0);
});

test('captain counters every attacking trooper at full counter strength while command timer runs', () => {
  const g=isolated(),[[cap]]=deployFixture(g,[[CAPTAINS[0].id],[]]);
  cap.x=2;cap.y=7;const before=cap.hp,c=g.getCaptain(cap.id),base=g.trooperStats(1);
  const attackers=Array.from({length:3},()=>troop(g,1,{x:3,y:7},{goal:{x:2,y:6},route:[{x:2,y:7},{x:2,y:6}],moveAt:Infinity}));
  advance(g,.05);assert.equal(g.state.phase,'command');assert.equal(cap.x,2);assert.equal(cap.y,7);
  for(const u of attackers)assert.ok(Math.abs(u.hp-(u.maxHp-c.atk*g.config.counterRate))<1e-7);
  assert.ok(Math.abs(cap.hp-(before-3*base.atk*(1-c.def/100)))<1e-7);
});

test('troopers focus lowest HP blocker first and prioritize troopers over a captain', () => {
  const g=isolated(),[[],[cap]]=deployFixture(g,[[],[CAPTAINS[0].id]]);cap.x=4;cap.y=7;cap.hp=1;
  const high=troop(g,1,{x:4,y:7},{hp:70,mine:1,cooldown:Infinity});
  const low=troop(g,1,{x:4,y:7},{hp:30,mine:1,cooldown:Infinity});
  troop(g,0,{x:3,y:7},{goal:{x:4,y:6},route:[{x:4,y:7},{x:4,y:6}],moveAt:Infinity});
  advance(g,.05);assert.equal(low.hp,10);assert.equal(high.hp,70);assert.equal(cap.hp,1);
});

test('troopers do not attack captains standing beside rather than on the mining route', () => {
  const g=isolated(),[[cap]]=deployFixture(g,[[CAPTAINS[0].id],[]]);cap.x=2;cap.y=6;
  const u=troop(g,1,{x:2,y:7},{goal:{x:4,y:7},route:[{x:3,y:7},{x:4,y:7}]});const hp=cap.hp;
  advance(g,.05);assert.equal(u.x,3);assert.equal(u.y,7);assert.equal(cap.hp,hp);assert.equal(u.hp,u.maxHp);
});

test('three friendly outbound and three returning troops exchange full tiles in one tick', () => {
  const g=isolated();
  const a=Array.from({length:3},()=>troop(g,0,{x:2,y:7},{goal:{x:4,y:6},route:[{x:3,y:7},{x:4,y:7},{x:4,y:6}]}));
  const b=Array.from({length:3},()=>troop(g,0,{x:3,y:7},{goal:{x:2,y:6},route:[{x:2,y:7},{x:2,y:6}]}));
  advance(g,.05);assert.ok(a.every(u=>u.x===3&&u.y===7));assert.ok(b.every(u=>u.x===2&&u.y===7));
});

test('busy depot reciprocal traffic must not be deadlocked by extra incoming troops', () => {
  const g=isolated({commandSeconds:100,trooperCapacity:30});
  // Extra low-ID incoming troops must not displace the only exchange which frees capacity.
  const queued=Array.from({length:3},()=>troop(g,1,{x:4,y:0},{goal:{x:5,y:2},route:[{x:5,y:0},{x:5,y:1},{x:5,y:2}]}));
  const leaving=Array.from({length:3},()=>troop(g,1,{x:5,y:0},{goal:{x:5,y:2},route:[{x:5,y:1},{x:5,y:2}]}));
  const returning=Array.from({length:3},()=>troop(g,1,{x:5,y:1},{carry:10,returnSite:2,goal:{x:5,y:0},route:[{x:5,y:0}],routeKind:'returning'}));
  advance(g,2);
  assert.ok(g.state.players[1].stats.mined>=30,'Returning convoy must pass the reciprocal gate, deposit and unblock the queue');
  assert.ok(leaving.some(u=>u.y>0));assert.equal(queued.length+leaving.length+returning.length,9);
});

test('opposing troopers competing for an empty tile never overlap and do not wait forever', () => {
  const g=isolated({commandSeconds:100});
  const a=troop(g,0,{x:2,y:7},{goal:{x:3,y:6},route:[{x:3,y:7},{x:3,y:6}]});
  const b=troop(g,1,{x:4,y:7},{goal:{x:3,y:6},route:[{x:3,y:7},{x:3,y:6}]});
  advance(g,.05);assert.equal([a,b].filter(u=>u.x===3&&u.y===7).length,1);
  assert.notEqual(pointKey(a),pointKey(b));advance(g,1);assert.ok(a.hp<a.maxHp||b.hp<b.maxHp||a.y!==7||b.y!==7);
});

test('trooper tile capacity is three when six friends converge simultaneously', () => {
  const g=isolated();
  for(const x of [2,4])for(let i=0;i<3;i++)troop(g,0,{x,y:7},{goal:{x:3,y:6},route:[{x:3,y:7},{x:3,y:6}]});
  advance(g,.05);assert.equal(g.at(3,7).filter(u=>u.kind==='trooper').length,3);
});

test('captain follows an escaping target only with remaining MOV and keeps failed chase movement', () => {
  const slow=CAPTAINS.find(c=>c.id==='tank'),fast=CAPTAINS.find(c=>c.id==='assassin');
  const g=isolated(),[[a],[b]]=deployFixture(g,[[slow.id],[fast.id]]);
  a.x=1;a.y=7;b.x=3;b.y=7;
  assert.equal(g.orderMove(0,a.id,2,7).ok,true);assert.equal(g.orderAttack(0,a.id,b.id).ok,true);
  assert.equal(g.orderMove(1,b.id,7,7).ok,true);const hp=b.hp,turn=g.state.turn;
  until(g,()=>g.state.turn>turn);
  assert.equal(b.x,7);assert.equal(a.x,3);assert.equal(a.y,7);assert.equal(b.hp,hp);
});

test('dead attack target never redirects the planned hit onto another enemy captain', () => {
  const g=isolated(),[[slow,fast],[target,other]]=deployFixture(g,[[CAPTAINS[0].id,CAPTAINS[9].id],[CAPTAINS[1].id,CAPTAINS[2].id]]);
  slow.x=2;slow.y=7;fast.x=3;fast.y=6;target.x=3;target.y=7;other.x=1;other.y=7;target.hp=1;
  const hp=other.hp;assert.equal(g.orderAttack(0,slow.id,target.id).ok,true);assert.equal(g.orderAttack(0,fast.id,target.id).ok,true);
  const t=g.state.turn;until(g,()=>g.state.turn>t);assert.ok(!g.units().includes(target));assert.equal(other.hp,hp);assert.equal(slow.x,2);assert.equal(slow.y,7);
});

test('multiple withdrawals reserve hand space and a cancelled withdrawal releases its space', () => {
  const ids=CAPTAINS.slice(0,3).map(c=>c.id),g=isolated(),[[a,b,c]]=deployFixture(g,[ids,[]]),p=g.state.players[0];
  while(p.hand.length<2)p.hand.push(p.deck.shift());
  assert.equal(g.queueWithdraw(0,a.id).ok,true);assert.equal(g.queueWithdraw(0,b.id).ok,false);
  assert.equal(g.cancelOrder(0,a.id).ok,true);assert.equal(g.queueWithdraw(0,b.id).ok,true);
  assert.equal(g.queueWithdraw(0,c.id).ok,false);const turn=g.state.turn;until(g,()=>g.state.turn>turn);
  assert.equal(p.hand.length,3);assert.ok(p.hand.includes(b.captainId));assertInventory(g,0);
});

test('late hostile occupation cancels queued deployment without losing money or dog tag', () => {
  const g=isolated({commandSeconds:2}),p=g.state.players[0],id=p.hand[0],gate=gates(0)[0],money=p.money;
  assert.equal(g.queueDeploy(0,id,gate.x,gate.y).ok,true);
  troop(g,1,gate,{cooldown:Infinity,progress:0});const turn=g.state.turn;until(g,()=>g.state.turn>turn);
  assert.ok(!g.units(0,'captain').length);assert.ok(p.hand.includes(id));assert.equal(p.reserved,0);assert.equal(p.money,money);assertInventory(g,0);
});

test('successful carrier move retargets cargo to the new dock and forbids deposit before docking', () => {
  const g=isolated({commandSeconds:1,carrierSeconds:5}),p=g.state.players[0],money=p.money;
  const u=troop(g,0,{x:4,y:4},{carry:10,returnSite:0,goal:{x:4,y:7},route:[{x:4,y:5},{x:4,y:6},{x:4,y:7}],routeKind:'returning',moveAt:Infinity});
  assert.equal(g.queueCarrier(0,1).ok,true);until(g,()=>p.transit!==null);
  assert.equal(u.goal.x,7);assert.ok(u.goal.y>=2&&u.goal.y<=5);assert.equal(u.returnSite,1);
  Object.assign(u,u.goal,{route:[]});advance(g,1);assert.equal(p.money,money);assert.equal(u.carry,10);assert.equal(u.status,'waiting');
  until(g,()=>p.transit===null);assert.equal(p.site,1);assert.equal(p.money,money+10);assert.equal(u.carry,0);
});

test('failed carrier destination conflict keeps cargo targeting the old gate', () => {
  const g=isolated(),p=g.state.players[0];
  const u=troop(g,0,{x:4,y:4},{carry:10,returnSite:0,goal:{x:4,y:7},route:[{x:4,y:5},{x:4,y:6},{x:4,y:7}],routeKind:'returning',moveAt:Infinity});
  assert.equal(g.queueCarrier(0,1).ok,true);assert.equal(g.queueCarrier(1,1).ok,true);const turn=g.state.turn;until(g,()=>g.state.turn>turn);
  assert.equal(p.site,0);assert.equal(u.returnSite,0);assert.equal(u.goal.y,7);assert.equal(u.carry,10);
});

test('deposit reaching the goal on command deadline wins before reserved deployment spends it', () => {
  const g=isolated({commandSeconds:1,goal:1000,startMoney:990}),p=g.state.players[0],id=p.hand[0],gate=gates(0)[0];
  assert.equal(g.queueDeploy(0,id,gate.x,gate.y).ok,true);advance(g,.95);
  troop(g,0,{x:4,y:7},{carry:10,returnSite:0,goal:{x:4,y:7},route:[],routeKind:'returning'});
  advance(g,.05);assert.equal(g.state.phase,'ended');assert.equal(g.state.winner,0);assert.equal(p.money,1000);assert.equal(p.stats.spent,0);
});

test('simultaneous deposits reaching both goals resolve as a draw', () => {
  const g=isolated({goal:1000,startMoney:990});
  for(const team of [0,1]){const gate=gates(g.state.players[team].site)[0];troop(g,team,gate,{carry:10,returnSite:g.state.players[team].site,goal:gate,route:[],routeKind:'returning'});}
  advance(g,.05);assert.equal(g.state.phase,'ended');assert.equal(g.state.winner,'draw');assert.equal(g.state.players[0].money,1000);assert.equal(g.state.players[1].money,1000);
});

test('a lethal hit completing at the withdrawal timestamp kills the captain without returning a tag', () => {
  const id=CAPTAINS[0].id,g=isolated({captainAttackBase:1}),[[retreat],[enemy]]=deployFixture(g,[[id],[id]]);
  retreat.x=2;retreat.y=7;retreat.hp=1;enemy.x=3;enemy.y=7;
  assert.equal(g.queueWithdraw(0,retreat.id).ok,true);assert.equal(g.orderAttack(1,enemy.id,retreat.id).ok,true);
  const turn=g.state.turn;until(g,()=>g.state.turn>turn);
  assert.ok(!g.units(0,'captain').includes(retreat));assert.ok(g.state.players[0].dead.includes(id));
  assert.ok(!g.state.players[0].hand.includes(id));assert.equal(g.state.players[0].withdrawReserved,0);assertInventory(g,0);
});

test('a faster withdrawal returns the captain before a slower lethal hit can land', () => {
  const fast=CAPTAINS[9],slow=CAPTAINS[0],g=isolated({captainAttackBase:1}),[[retreat],[enemy]]=deployFixture(g,[[fast.id],[slow.id]]);
  retreat.x=2;retreat.y=7;retreat.hp=1;enemy.x=3;enemy.y=7;
  assert.equal(g.queueWithdraw(0,retreat.id).ok,true);assert.equal(g.orderAttack(1,enemy.id,retreat.id).ok,true);
  const turn=g.state.turn;until(g,()=>g.state.turn>turn);
  assert.ok(g.state.players[0].hand.includes(fast.id));assert.ok(!g.state.players[0].dead.includes(fast.id));
  assert.equal(g.state.players[0].withdrawReserved,0);assertInventory(g,0);
});
