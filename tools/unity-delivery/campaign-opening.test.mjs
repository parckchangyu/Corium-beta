import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {runInNewContext} from 'node:vm';
import {createEngine} from '../lab/beta/friends/engine.mjs';

const read=file=>readFileSync(join(process.env.CORIUM_PLAYER||'.',file),'utf8');
const host={structuredClone};
runInNewContext(read('unity-beta/battle.js'),host,{contextCodeGeneration:{strings:false,wasm:false}});
const game=host.CoriumGame;
const snapshot=()=>JSON.parse(game.Snapshot());
const order=op=>game.Order(JSON.stringify(op));
const units=JSON.parse(game.Lobby()).units;

test('any opening pair is playable at list price on either seat',()=>{
  assert.equal(units.length,80);
  assert.equal(Math.max(...units.map(u=>u.cost)),270);
  const source=read('campaign-study.js');
  for(const faction of ['astra','monarch','black_comet','union']){
    const squad=units.filter(u=>u.faction===faction).sort((a,b)=>b.cost-a.cost)
      .slice(0,5).map(u=>({id:u.id,level:1}));
    const players=[0,1].map(()=>({faction,captain:squad[0].id,squad}));
    const e=createEngine({source,stage:1,seed:42,players}),s=e.state();
    assert.deepEqual(s.corium,[270,270]);
    for(const side of [0,1]){
      const hand=side?s.enemyHand:s.hand,id=hand[0],cost=units.find(u=>u.id===id).cost;
      assert.ok(e.act(side,{type:'deploy',id,x:4,y:side?9:0}));
      assert.equal(s.corium[side],270-cost);
    }
  }
});

test('all 20 campaign missions can start without mining a single tick or reading player orders',()=>{
  for(let stage=1;stage<=20;stage++){
    for(const seed of [42,2000]){
      game.Start(JSON.stringify({stage,faction:'union',seed}));
      const opening=snapshot();
      assert.deepEqual(opening.houses.map(h=>h.ore),[270,270]);
      game.Tick(4.1);
      const plan=snapshot(),foe=plan.actors.find(u=>u.side===1&&u.id);
      assert.ok(foe,'AI skipped deployment on stage '+stage);
      assert.equal(plan.clock,0);
      assert.equal(plan.phase,'command');
      assert.ok(plan.houses[1].ore>=0&&plan.houses[1].ore<=270-units.find(u=>u.id===foe.id).cost);
      assert.ok(order({type:'ready',phase:'command',round:1}));
      game.Tick(.5);
      assert.equal(snapshot().phase,'action','Idle opening on stage '+stage);
      assert.ok(snapshot().actors.some(u=>u.side===1&&u.id&&u.moving));
    }
  }
});

test('an idle player still gets a full action and a new command each campaign round',()=>{
  game.Start(JSON.stringify({stage:17,faction:'union',seed:42}));
  let last=0;
  for(let round=1;round<=8;round++){
    assert.ok(order({type:'ready',phase:'command',round}));
    game.Tick(4.1);
    // Leave space for a skill or voyage committed near the deadline.
    for(let i=0;i<160&&snapshot().phase==='action';i++)game.Tick(.25);
    const frame=snapshot();
    assert.equal(frame.round,round+1);
    assert.equal(frame.phase,'command');
    assert.ok(frame.clock-last>=30-1e-7,'action cut short at round '+round);
    last=frame.clock;
  }
});
