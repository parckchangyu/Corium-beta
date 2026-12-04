import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../dist/engine.js';
import { gates, distance } from '../dist/config.js';

const pointKey = u => `${u.x},${u.y}`;

function invariant(g) {
  const {state:s}=g;
  assert.ok(['command','action','ended'].includes(s.phase));
  assert.ok(s.timeLeft>=0 && s.timeLeft<=g.config.commandSeconds+1e-7);
  const occupiedCaptains=new Set(),troopTiles=new Map();
  for(const u of s.units) {
    assert.ok(Number.isFinite(u.hp) && u.hp>0 && u.hp<=u.maxHp+1e-6,`Invalid HP ${u.id}: ${u.hp}/${u.maxHp}`);
    assert.ok(Number.isFinite(u.progress) && u.progress>=0 && u.progress<=1);
    assert.ok(u.carry===0 || u.carry===g.config.carry);
    if(u.x<0){assert.equal(u.x,-1);assert.equal(u.y,-1);assert.equal(u.kind,'trooper');continue;}
    assert.ok(g.valid(u.x,u.y),`Invalid terrain occupation by ${u.id}: ${pointKey(u)}`);
    if(u.kind==='captain') {
      assert.ok(!occupiedCaptains.has(pointKey(u)),`Overlapping captains ${pointKey(u)}`);
      occupiedCaptains.add(pointKey(u));
    } else {
      const tile=troopTiles.get(pointKey(u))||{team:u.team,count:0};
      assert.equal(tile.team,u.team,`Opposing troops overlap ${pointKey(u)}`);
      tile.count++;assert.ok(tile.count<=3,`Tile over capacity ${pointKey(u)}: ${tile.count}`);troopTiles.set(pointKey(u),tile);
    }
  }
  s.players.forEach((p,team)=>{
    const caps=g.units(team,'captain'),troops=g.units(team,'trooper');
    assert.ok(caps.length+p.deployments.length<=3);
    assert.ok(troops.length<=g.capacity(team));
    const tags=[...p.hand,...p.deck,...p.dead,...p.deployments.map(d=>d.captainId),...caps.map(c=>c.captainId)];
    assert.deepEqual(tags.sort(),[...p.roster].sort(),`Inventory mismatch for team ${team}`);
    assert.ok(tags.every(id=>g.getCaptain(id).faction===p.faction));
    assert.equal(new Set(tags).size,8,`Duplicate tag for team ${team}`);
    assert.ok(p.hand.length+p.deployments.length+p.withdrawReserved<=g.config.handLimit);
    assert.equal(p.reserved,p.deployments.reduce((sum,d)=>sum+d.cost,0));
    assert.equal(p.withdrawReserved,caps.filter(c=>c.order?.type==='withdraw').length);
    assert.ok(p.money>=0 && p.money>=p.reserved && Number.isFinite(p.money));
    assert.equal(p.money,g.config.startMoney+p.stats.mined+p.stats.looted-p.stats.spent,`Currency conservation failed for team ${team}`);
    for(const level of Object.values(p.levels))assert.ok(Number.isInteger(level)&&level>=0&&level<=10);
  });
}

function runMatch(seed,controller,stageId) {
  const g=new Game({seed,ai:true,stageId});g.start();
  const samples=[],stalls=[{signature:'',since:0},{signature:'',since:0}];
  let priorTurn=0,nextEconomy=0,nextSample=120;
  while(g.state.phase!=='ended'&&g.state.elapsed<1800) {
    if(controller) {
      if(g.state.phase==='command'&&g.state.turn!==priorTurn){priorTurn=g.state.turn;controller.command(g);}
      if(g.state.elapsed>=nextEconomy){nextEconomy=g.state.elapsed+5;controller.economy(g);}
    }
    g.step(.5);invariant(g);
    for(const team of [0,1]) {
      const ts=g.units(team,'trooper').filter(u=>u.x>=0);
      const signature=ts.map(u=>`${u.id}@${u.x},${u.y}:${Math.round(u.hp*100)}:${u.carry}:${Math.round(u.progress*100)}`).join('|');
      const stall=stalls[team];
      if(signature!==stall.signature){stall.signature=signature;stall.since=g.state.elapsed;}
      if(ts.length && ts.every(u=>u.status==='waiting') && g.state.players[team].assignment.some(Boolean))
        assert.ok(g.state.elapsed-stall.since<30,`Team ${team} traffic deadlock seed ${seed} at ${g.state.elapsed.toFixed(1)}s; ${signature}`);
    }
    if(g.state.elapsed>=nextSample){samples.push({seconds:Math.round(g.state.elapsed),money:g.state.players.map(p=>p.money),mined:g.state.players.map(p=>p.stats.mined)});nextSample+=120;}
  }
  assert.equal(g.state.phase,'ended',`Seed ${seed} did not finish within 30 minutes`);
  const winner=g.state.winner;
  assert.ok(winner==='draw'||winner===0||winner===1);
  if(winner==='draw')assert.ok(g.state.players.every(p=>p.money>=g.config.goal));
  else assert.ok(g.state.players[winner].money>=g.config.goal);
  const end=g.snapshot();g.step(60);assert.deepEqual(g.snapshot(),end,'Ended games must stop all simulation');
  return {seed,seconds:+g.state.elapsed.toFixed(2),winner,turn:g.state.turn,players:g.state.players.map(p=>({money:p.money,levels:p.levels,...p.stats})),samples};
}

// Public-command-only automated player. It deliberately uses a modest fixed
// investment plan instead of reading AI queues or predicting hidden commands.
const activeCommander={
  command(g) {
    const p=g.state.players[0];
    const nearest=g.map.mines.map((m,i)=>({i,d:Math.min(...gates(p.site).map(v=>distance(v,m)))})).sort((a,b)=>a.d-b.d);
    g.setMines(0,g.map.mines.map((_,i)=>nearest.slice(0,2).some(m=>m.i===i)));
    for(const u of g.units(0,'captain')) {
      if(u.hp/u.maxHp<.3) {
        if(g.canWithdraw(0,u.id)){g.queueWithdraw(0,u.id);continue;}
        const choices=g.reachable(u.id).sort((a,b)=>Math.min(...gates(p.site).map(v=>distance(a,v)))-Math.min(...gates(p.site).map(v=>distance(b,v))));
        if(choices.length)g.orderMove(0,u.id,choices[0].x,choices[0].y);
        continue;
      }
      const enemies=g.units(1,'captain').sort((a,b)=>distance(u,a)-distance(u,b));
      let acted=false;
      for(const target of enemies) {
        const positions=g.attackPositions(u.id,target.id).sort((a,b)=>distance(u,a)-distance(u,b));
        if(positions.length){g.orderAttack(0,u.id,target.id,positions[0]);acted=true;break;}
      }
      if(acted)continue;
      const goal=g.units(1,'trooper').filter(v=>v.x>=0).sort((a,b)=>distance(u,a)-distance(u,b))[0]||g.map.mines[nearest[0].i];
      const places=g.reachable(u.id).sort((a,b)=>distance(a,goal)-distance(b,goal)||distance(u,a)-distance(u,b));
      if(places.length)g.orderMove(0,u.id,places[0].x,places[0].y);
    }
    // Exercise carrier rotation and gates in complete matches, without clearing
    // an existing withdrawal reservation to force the move through.
    if(g.state.turn>2&&g.state.turn%7===0&&g.queueCarrier(0,(p.site+1)%4).ok)return;
    for(const id of [...p.hand].sort((a,b)=>g.getCaptain(a).cost-g.getCaptain(b).cost)) {
      const gate=gates(p.site).find(v=>g.canDeploy(0,id,v.x,v.y));
      if(gate)g.queueDeploy(0,id,gate.x,gate.y);
    }
  },
  economy(g) {
    const p=g.state.players[0];
    if(p.money>g.config.goal*.6)return;
    const plan=[['capacity',2],['combat',2],['mining',3]];
    const item=plan.find(([key,level])=>p.levels[key]<level);
    if(item&&g.available(0)>=g.upgradeCost(0,item[0])+100)g.upgrade(0,item[0]);
  }
};

for(const seed of [7,42,1234])test(`complete passive-player versus AI match, seed ${seed}`,t=>{
  const result=runMatch(seed,null);t.diagnostic(JSON.stringify({mode:'passive',...result}));
});

for(const seed of [7,42,1234])test(`complete active-commander versus AI match, seed ${seed}`,t=>{
  const result=runMatch(seed,activeCommander);t.diagnostic(JSON.stringify({mode:'active',...result}));
});

for(const stageId of [1,5,10])test(`complete Territos stage ${stageId} versus active commander`,t=>{
  const result=runMatch(42,activeCommander,stageId);
  t.diagnostic(JSON.stringify({stageId,...result}));
});
