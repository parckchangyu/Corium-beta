// Run against the shipped simulation, using real actors, cast queue and damage settlement.
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';

const source=readFileSync(join(process.env.CORIUM_PLAYER,'campaign-study.js'),'utf8');
const scenario=new Function('self','globalThis','Math','setTimeout','performance','assert',
  source+';return ('+exercise.toString()+')')({}, {},Object.create(Math),()=>{},{now:()=>0},assert);

function exercise(run){
  mute=true;stage=1;Math.random=seeded(305);
  prefFaction='union';deck=SQUAD_STARTERS.union.slice();
  AIplan=()=>{};
  start({mode:'campaign',campaignDifficulty:false,teams:['union','astra'],sites:[0,2],enemyDeck:SQUAD_STARTERS.astra.slice()});
  const s=state;
  assert.equal(s.energyCombat,true);
  s.troops=[];s.captains=[];s.obstacles=[];s.environment.rocks=[];s.wallCells.clear();s.mines=[];
  function add(id,x,y,side=0){
    const u=makeCaptain(id,side,x,y);
    assert.deepEqual(u.activeSkills,['C09',u.skillId]);
    s.captains.push(u);return u;
  }
  const advance=n=>{for(let i=0;i<n;i++)tick(BATTLE_STEP)};
  const begin=()=>{s.ready=[true,true];advance(1);assert.equal(s.phase,'action');assert.equal(s.left,30)};
  function target(x,y){
    const t=add('A03',x,y,1);
    t.hp=t.curhp=t.displayhp=10000;t.commands=['attack'];t.order={kind:'attack',to:{x,y:y-1},occupied:false};
    return t;
  }
  switch(run){
    case 'replace':{
      const u=add('U05',3,4);
      assert.ok(planMove(u,{x:4,y:4}));
      assert.equal(planAttack(u,{x:5,y:4}),false);
      assert.deepEqual(u.commands,['move']);assert.equal(u.route.length,1);
      assert.ok(planAttack(u,{x:4,y:4}));
      assert.deepEqual(u.commands,['attack']);assert.deepEqual(u.route,[]);
      assert.ok(planGuard(u));assert.deepEqual(u.commands,['guard']);
      assert.ok(planMove(u,{x:3,y:5}));assert.equal(u.order,null);
      assert.deepEqual(u.commands,['move']);
      assert.equal(FieldAbilities.orderSkill(0,u,u,'C01'),false);
      begin();assert.equal(u.autoMoveLeft,u.mov);assert.equal(u.autoShotsLeft,attackCount(u));
      break;
    }
    case 'fixed':{
      const u=add('U05',3,4),t=target(3,5),other=target(2,4);
      assert.ok(planAttack(u,{x:4,y:4}));
      begin();u.energy=100;const count=u.autoShotsLeft;
      advance(201);
      assert.equal(u.autoShotsLeft,count);assert.equal(t.curhp,t.hp);assert.equal(other.curhp,other.hp);
      assert.equal(u.energy,100);
      t.x=4;t.y=4;
      advance(1);assert.equal(u.autoShotsLeft,count-1);assert.ok(t.curhp<t.hp);
      assert.equal(resolveTile(u,u.order).result,'predicted');
      assert.equal(s.economy.tactics.predicted,2);
      const hp=t.curhp;
      t.y=5;advance(80);
      assert.equal(t.curhp,hp);assert.equal(u.energy,100);
      assert.equal(u.autoShotsLeft,count-1);assert.equal(other.curhp,other.hp);
      assert.deepEqual(u.order.to,{x:4,y:4});
      t.y=4;advance(20);
      assert.equal(s.skillMetrics.C01.casts,1);assert.ok(u.energy<10);
      break;
    }
    case 'guard':{
      const u=add('U05',3,4),t=target(5,4);
      assert.ok(planGuard(u));begin();const count=u.autoShotsLeft;
      advance(300);assert.equal(u.intercepts,0);t.x=4;advance(299);
      assert.ok(t.curhp<t.hp);assert.ok(u.intercepts>0&&u.intercepts<=Math.ceil(count/2));
      assert.equal(u.autoShotsLeft+u.intercepts,count);assert.deepEqual(tilePosition(u),{x:3,y:4});
      advance(1);assert.equal(s.phase,'command');assert.equal(s.round,2);assert.equal(s.left,30);
      break;
    }
    case 'charge':{
      const u=add('U05',3,4),t=target(4,4);
      assert.equal(u.energy,20);advance(59);assert.equal(u.energy,20);begin();
      advance(1);assert.ok(u.energy>20.18);assert.ok(t.energy>20+(FieldAbilities.skillFor(t,t.skillId).cooldownRounds>=3?3.6:4.8)*BATTLE_STEP);
      const after=u.energy;s.pause=true;advance(15);s.pause=false;
      assert.equal(u.energy,after);
      u.energy=100;
      assert.equal(FieldAbilities.playerSkill(0,u,t,'C01'),false);
      assert.equal(FieldAbilities.request(0,u,t,'C01'),false);
      advance(1);
      assert.equal(s.castQueue[0]?.unit,u);assert.equal(u.energy,100);
      advance(5);
      assert.equal(u.energy,0);assert.equal(s.cooldowns[FieldAbilities.key(u)+'/C01'],undefined);
      assert.ok(CoriumEnergy.stunned(t));
      const end=t.stunEnd;
      CoriumEnergy.stun(t,{id:'C04'});assert.equal(t.stunEnd,end);
      advance(19);assert.equal(CoriumEnergy.stunned(t),false);
      advance(574);assert.equal(s.phase,'command');assert.ok(u.energy>0&&u.energy<=100);
      const saved=u.energy;advance(20);assert.equal(u.energy,saved);begin();assert.equal(u.energy,saved);
      break;
    }
    case 'cancel':{
      const u=add('U05',3,4),t=target(4,4);
      begin();u.energy=100;advance(1);
      assert.ok(CoriumEnergy.casting(u));
      CoriumEnergy.stun(u,{id:'C01'});
      assert.ok(!CoriumEnergy.casting(u));advance(10);
      assert.equal(u.energy,100);assert.equal(t.curhp,t.hp);assert.ok(!s.skillMetrics.C01?.casts);
      advance(18);assert.equal(s.skillMetrics.C01.casts,1);assert.ok(t.curhp<t.hp);
      break;
    }
    case 'evade':{
      const u=add('U05',3,4);target(4,4);
      assert.equal(FieldAbilities.playerSkill(0,u,null,'C09'),false);
      begin();u.energy=100;advance(1);
      assert.ok(CoriumEnergy.casting(u));
      assert.ok(FieldAbilities.playerSkill(0,u,null,'C09'));
      assert.equal(u.energy,100);assert.equal(s.castQueue.length,0);
      assert.equal(s.cooldowns[FieldAbilities.key(u)+'/C09'].round,4);
      assert.equal(FieldAbilities.playerSkill(0,u,null,'C09'),false);
      break;
    }
    case 'chain':case 'base':{
      const u=add('U10',3,4),t=target(4,4);
      add('U05',4,5);
      begin();u.energy=100;
      if(run==='chain')CoriumEnergy.stun(t,{id:'C01'});
      advance(12);
      assert.equal(s.skillMetrics.FU03.casts,1);
      return s.skillMetrics.FU03.damage;
    }
    default:throw Error(run);
  }
}
test('A legal new order replaces the previous one, an invalid attack cannot use the ghost tile',()=>scenario('replace'));
test('A fixed shot waits, predicts, stops hitting a departed unit and fires on re-entry',()=>scenario('fixed'));
test('Guard remains planted in the second half with one shared shot count',()=>scenario('guard'));
test('Energy comes from action time, hits and wounds, freezes during command and carries into the next round',()=>scenario('charge'));
test('Stun interrupts a queued skill without spending its energy',()=>scenario('cancel'));
test('Emergency evasion interrupts a cast, keeps its charge and has its own three-round lock',()=>scenario('evade'));
test('Union crossfire follows a stunned target at 150% damage',()=>{
  const plain=scenario('base'),bonus=scenario('chain');
  assert.ok(plain>0&&Math.abs(bonus-plain*1.5)<1e-8);
});
