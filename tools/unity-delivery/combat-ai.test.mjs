import {coveringFlight} from './test-support.mjs';
// CORIUM_PLAYER=/path/to/assembled/site node --test combat-ai.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createEngine} from '../lab/beta/friends/engine.mjs';
import {improveCombatAI} from './combat-ai.mjs';

const source=readFileSync(join(process.env.CORIUM_PLAYER||'.','campaign-study.js'),'utf8');
const players=[['union','U'],['astra','A'],['black_comet','B'],['monarch','M']].map(([faction,p])=>({
  faction,captain:p+'01',squad:[1,2,3,4,5].map(i=>({id:p+'0'+i,level:1}))
}));
function room(stage=1,pair=0){
  const e=createEngine({source,stage,seed:42,players:players.slice(pair,pair+2)});
  const s=e.state();
  // Three expansions, seven squads and both rank upgrades (500 + 1000).
  s.corium=[2600,2600];
  // One command tick remains for setup. No combat fires until action.
  s.left=.05;coveringFlight(s);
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
  const battle=readFileSync(join(process.env.CORIUM_PLAYER||'.','territos/battle-v15.js'),'utf8');
  const stats=code=>code.match(/const TrooperCorps=globalThis\.TrooperCorps=[\s\S]*?function stats\(side,role,tier\)[\s\S]*?\n  }/)[0];
  assert.equal(stats(battle),stats(source),'local and authoritative squads must use identical stats');
});

test('each role starts with one slot, gains two per expansion and keeps half-point attacks at all tiers',()=>{
  const base={mining:0,guard:3,rush:6,fire:5,control:4,support:3,sniper:7};
  for(const pair of [0,2])for(const [role,atk] of Object.entries(base)){
    const {e,s}=room(1,pair);
    for(const side of [0,1]){
      const send=action=>e.act(side,{type:'corps',action,role});
      const troops=()=>s.troops.filter(t=>t.side===side&&t.role===role);
      assert.equal(troops().length,role==='mining'?1:0);
      for(const cap of [1,3,5,7]){
        if(cap>1)assert.ok(send('cap'));
        while(troops().length<cap)assert.ok(send('buy'));
        const bank=s.corium[side];
        assert.equal(send('buy'),false);
        assert.equal(troops().length,cap);
        assert.equal(s.corium[side],bank);
      }
      assert.equal(send('cap'),false);
      for(const power of [1,1.9,4.5]){
        if(power>1)assert.ok(send('tier'));
        const expected=Math.round(atk*power*(s.teams[side]==='black_comet'?1.17:1))/2;
        for(const t of troops())for(const m of t.members)assert.equal(m.atk,expected);
      }
    }
  }
});

test('one automatic shot against an elite or a squad retains half points and 20% splash',()=>{
  const {s,e,buy}=room();
  buy(0,'fire',4,2);
  assert.ok(e.act(1,{type:'deploy',id:s.enemyHand[0],x:4,y:9}));
  const elite=Object.assign(s.captains[0],{x:4,y:3}),hp=elite.curhp;
  s.left=.05;e.step(.2);
  assert.equal(hp-elite.curhp,2.5);
  const r=room();
  r.buy(0,'fire',4,2);
  const main=r.buy(1,'rush',4,3),nearby=r.buy(1,'support',5,3);
  r.e.step(.2);
  assert.equal(main.maxhp-main.hp,2.5);
  assert.equal(nearby.maxhp-nearby.hp,.5);
});

test('hull damage is halved while the carrier still counters for six',()=>{
  const {s,e,buy,order}=room();
  const fire=buy(0,'fire',4,8),hp=s.carrierHP[1];
  assert.ok(order(fire,3));
  e.step(.2);
  assert.equal(hp-s.carrierHP[1],2.5);
  e.step(.3);
  assert.equal(hp-s.carrierHP[1],5);
  assert.equal(fire.maxhp-fire.hp,6);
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
  assert.equal(patient.hp-a,1.5);
  assert.equal(heavy.hp,b);
});

test('simultaneous salvos split when the first would already finish the victim',()=>{
  const {e,buy}=room();
  assert.ok(e.act(0,{type:'corps',action:'cap',role:'fire'}));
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
