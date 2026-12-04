import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../dist/engine.js';
import {STAGES,getStage} from '../dist/campaign.js';
import {CAPTAINS,CONFIG} from '../dist/config.js';

const roster=faction=>CAPTAINS.filter(c=>c.faction===faction).slice(0,8).map(c=>c.id);

function scenario(stageId,config={}){
  const g=new Game({stageId,ai:false,decks:[roster('union'),roster('blackcomet')],
    config:{trooperInitial:0,productionSeconds:1e6,...config}});
  g.start();
  return g;
}

function onField(g,team,id,x,y){
  const p=g.state.players[team],c=g.getCaptain(id);
  const source=p.hand.includes(id)?p.hand:p.deck;
  assert.ok(source.includes(id));
  source.splice(source.indexOf(id),1);
  const u={id:'field-'+id,team,x,y,kind:'captain',captainId:id,hp:c.hp,maxHp:c.hp};
  g.state.units.push(u);
  return u;
}

test('all ten missions apply their goals and single-faction enemy roster with the normal phase and economy rules',()=>{
  assert.equal(STAGES.length,10);
  assert.equal(STAGES[0].goal,1200);
  assert.equal(STAGES.at(-1).goal,5000);
  for(const [index,stage] of STAGES.entries()){
    assert.equal(stage.id,index+1);
    assert.equal(getStage(stage.id),stage);
    assert.ok(stage.name&&stage.description);
    if(index){
      assert.ok(stage.goal>STAGES[index-1].goal);
      assert.notEqual(stage.enemyFaction,STAGES[index-1].enemyFaction);
      assert.ok(stage.ai.planSeconds<STAGES[index-1].ai.planSeconds);
      assert.ok(stage.ai.economySeconds<STAGES[index-1].ai.economySeconds);
    }
    const g=new Game({stageId:stage.id});
    assert.equal(g.state.stageId,stage.id);
    assert.equal(g.config.goal,stage.goal);
    assert.equal(g.config.actionMinSeconds,15);
    assert.equal(g.config.commandSeconds,30);
    assert.deepEqual(g.state.players[0].roster,roster('union'));
    assert.equal(g.state.players[1].faction,stage.enemyFaction);
    for(const p of g.state.players){
      assert.ok(p.roster.every(id=>g.getCaptain(id).faction===p.faction));
      assert.equal(new Set(p.roster).size,8);
      assert.equal(p.hand.length,2);
      assert.equal(p.money,300);
    }
  }
  const base=new Game();
  assert.equal(base.config.goal,CONFIG.goal);
  assert.equal(base.state.stageId,null);
  assert.equal(base.state.players[1].faction,'blackcomet');
  assert.equal(new Game({stageId:3,config:{goal:999}}).config.goal,999);
  for(const id of [0,11,null,'2',1.5]){
    assert.equal(getStage(id),null);
    assert.throws(()=>new Game({stageId:id}),RangeError);
  }
});

test('explicit presets on either side require exactly eight unique captains of one faction',()=>{
  for(const team of [0,1]){
    const complete=roster('astra');
    const decksWith=ids=>team?[undefined,ids]:[ids];
    const g=new Game({decks:decksWith(complete)});
    assert.equal(g.state.players[team].faction,'astra');
    for(const invalid of [[],complete.slice(1),[...complete,'as_assassin'],[...complete.slice(1),complete[1]],
      [...complete.slice(1),'tank'],[...complete.slice(1),'missing'],null,Array(8)]){
      assert.throws(()=>new Game({decks:decksWith(invalid)}),RangeError);
    }
    assert.throws(()=>new Game({decks:decksWith(complete.slice(1)),config:{deckSize:7}}),RangeError);
  }
});

test('stages enforce different deployment limits and preparation times through normal commands',()=>{
  for(const id of [1,3,7,10]){
    const g=scenario(id,{startMoney:10000,goal:100000});
    g.ai=true;
    const ai=getStage(id).ai,p=g.state.players[1];
    g.setReady(0);
    g.step(ai.planSeconds-.05);
    assert.equal(p.ready,false);
    g.step(.05);
    assert.equal(g.state.phase,'action');
    assert.equal(g.units(1,'captain').length,Math.min(ai.captainCap,2));
    g.step(15);
    g.setReady(0);
    g.step(ai.planSeconds+.05);
    assert.equal(g.units(1,'captain').length,ai.captainCap);
  }
});

test('the action economy obeys stage upgrade caps, budgets and purchase intervals',()=>{
  for(const id of [1,2,6,10]){
    const g=scenario(id,{startMoney:10000,goal:100000,actionMinSeconds:600}),p=g.state.players[1],policy=getStage(id).ai;
    g.setReady(0);g.setReady(1);g.step(.05);
    g.ai=true;
    g.step(.05);
    for(let i=0;i<20;i++){
      const levels={...p.levels},due=p.aiNext;
      assert.ok(Math.abs(due-g.state.elapsed-policy.economySeconds)<.051);
      g.step(due-g.state.elapsed-.1);
      assert.deepEqual(p.levels,levels);
      g.step(.15);
      assert.ok(p.aiNext>due);
    }
    assert.equal(p.levels.mining,policy.upgradeCap);
    for(const level of Object.values(p.levels))assert.ok(level<=policy.upgradeCap);
    assert.equal(p.money,10000-p.stats.spent);
    const budget=scenario(id),enemy=budget.state.players[1];
    enemy.money=budget.upgradeCost(1,'capacity')+policy.upgradeReserve-1;
    budget._economyAI();
    assert.equal(enemy.levels.capacity,0);
  }
});

test('guards progressively watch nearby traffic and then prioritize visible cargo',()=>{
  for(const stage of [3,4,5]){
    const g=scenario(stage),a=onField(g,1,'bc_assault',2,4);
    Object.assign(g._spawn(0),{x:2,y:5,carry:0});
    Object.assign(g._spawn(0),{x:5,y:4,carry:10});
    g._planAI();
    if(stage===3)assert.equal(a.order.type,'move');
    else{
      assert.equal(a.order.type,'guard');
      assert.deepEqual(a.order.target,stage===4?{x:2,y:5}:{x:5,y:4});
    }
  }
});

test('advanced commanders withdraw a wounded captain, prioritize a kill, and shift a threatened carrier',()=>{
  for(const stage of [5,6]){
    const g=scenario(stage),u=onField(g,1,'bc_assault',3,0);
    u.hp=30;
    g._planAI();
    assert.equal(u.order?.type==='withdraw',stage===6);
  }
  for(const stage of [7,8]){
    const g=scenario(stage),u=onField(g,1,'bc_sniper',3,4);
    const tank=onField(g,0,'tank',2,4),wounded=onField(g,0,'assault',5,4);
    wounded.hp=30;
    g._planAI();
    assert.equal(u.order.type,'attack');
    assert.equal(u.order.targetId,stage===7?tank.id:wounded.id);
  }
  for(const stage of [8,9]){
    const g=scenario(stage),enemy=g.state.players[1];
    g.state.turn=3;
    enemy.money=0;
    onField(g,0,'sniper',2,0);
    g._planAI();
    assert.equal(enemy.move,stage===9?1:null);
  }
});

test('final-stage planner cannot inspect human inventories, command reservations or captain orders',()=>{
  const g=scenario(10);
  const cap=onField(g,0,'tank',3,1);
  onField(g,1,'bc_assault',3,0);
  g.state.turn=4;
  function hide(obj,fields){
    for(const field of fields)Object.defineProperty(obj,field,{get(){throw new Error('Hidden field read: '+field);}});
  }
  hide(g.state.players[0],['hand','deck','deployments','reserved','move','assignment','ready','withdrawReserved']);
  hide(cap,['order']);
  g._planAI();
  assert.equal(g.units(1,'captain')[0].order.targetId,cap.id);
});
