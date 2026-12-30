// CORIUM_PLAYER=/path/to/assembled/site node --test action-end.test.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import test from 'node:test';
import {createEngine} from '../lab/beta/friends/engine.mjs';
import {beforeActionEnd} from './test-support.mjs';

const source=readFileSync(join(process.env.CORIUM_PLAYER||'.','campaign-study.js'),'utf8');
const players=[0,1].map(()=>({faction:'union',captain:'U06',
  squad:['U06','U04','U10','U17','U14'].map(id=>({id,level:1}))}));

function room({troops=false}={}){
  const e=createEngine({source,stage:1,seed:42,players}),s=e.state();
  s.corium=[1500,1500];
  if(!troops)s.troops=[];
  function elite(side,x,y,id='U10'){
    assert.ok(e.act(side,{type:'deploy',id,x:4,y:side?9:0}));
    return Object.assign(s.captains.at(-1),{x,y});
  }
  function order(u,type,x,y){
    assert.ok(e.act(u.side,{type,id:u.id,x,y,queued:type==='withdraw'}),type);
  }
  function begin(){
    for(const side of [0,1])assert.ok(e.act(side,{type:'ready',round:s.round,phase:'command'}));
  }
  function nextCommand(round=2){
    // These scenarios have no pending work at 30 s.
    beforeActionEnd(e);
    e.step(.05);
    assert.deepEqual([s.phase,s.round,s.left,s.winner],['command',round,30,null]);
    assert.ok(Math.abs(s.elapsed-30)<1e-7);
    assert.deepEqual(s.ready,[false,false]);
    const at=s.elapsed;
    e.step(.5);
    assert.equal(s.elapsed,at);
    assert.ok(Math.abs(s.left-29.5)<1e-8);
  }
  return {s,step:e.step,act:e.act,elite,order,begin,nextCommand};
}

test('a completely empty battlefield still gives both seats the full 30 seconds',()=>{
  const {begin,nextCommand}=room();
  begin();
  nextCommand();
});

test('mining continues for all 30 seconds without any elites on the board',()=>{
  const {s,begin,nextCommand}=room({troops:true});
  assert.ok(s.troops.some(t=>t.hp>0));
  begin();
  nextCommand();
  assert.ok(s.deposits.every(n=>n>0));
});

for(const side of [0,1])test('the last stride on seat '+side+' completes even when the opponent is idle',()=>{
  const {s,step,elite,order,begin,nextCommand}=room();
  const walker=elite(side,1,6);
  order(walker,'move',3,6);
  begin();
  step(1.30); // final 50 ms tick before two 2/3-second strides settle
  assert.equal(s.phase,'action');
  assert.equal(walker.x,3);
  assert.ok(s.elapsed<walker.stepAt+walker.stepDuration);
  step(.05);
  assert.ok(s.elapsed+1e-8>=walker.stepAt+walker.stepDuration);
  assert.ok(walker.autoShotsLeft>0);
  nextCommand();
});

test('a queued withdrawal resolves before the action closes and a new arrival waits until next round',()=>{
  const {s,step,elite,order,begin,nextCommand}=room();
  const leaving=elite(0,4,1);
  order(leaving,'move',4,0);
  order(leaving,'withdraw');
  begin();
  const waiting=elite(1,4,9);
  assert.equal(waiting.waitingRound,1);
  step(.65);
  assert.ok(leaving.live);
  assert.equal(s.phase,'action');
  step(.05);
  assert.equal(leaving.live,false);
  nextCommand();
  assert.ok(s.hand.includes(leaving.id));
  order(waiting,'move',4,8);
});

for(const kind of ['attack','guard','auto'])test(kind+' fire resolves the final hit without shortening the action',()=>{
  const {s,step,elite,order,begin,nextCommand}=room();
  const shooter=elite(0,1,6),target=elite(1,2,6,'U04');
  if(kind!=='auto')order(shooter,kind,2,6);
  begin();
  // Isolate the last interval without changing the weapon's full-round cadence.
  shooter.autoShotsLeft=2;
  target.autoShotsLeft=0;
  step(.5);
  assert.equal(s.phase,'action');
  assert.equal(shooter.autoShotsLeft,1);
  const hp=target.curhp;
  assert.ok(hp<target.hp);
  step(.2);
  assert.equal(shooter.autoShotsLeft,0);
  assert.ok(target.curhp<hp);
  nextCommand();
});

test('an empty prediction stays open until timeout, while a distant guard spends no shots',()=>{
  const {step,elite,order,begin,nextCommand}=room();
  const shooter=elite(0,1,6),sentry=elite(1,7,6);
  order(shooter,'attack',2,6);
  order(sentry,'guard');
  const tile=shooter.order;
  begin();
  step(29.95);
  assert.equal(tile.result,undefined);
  nextCommand();
  assert.equal(tile.result,'miss');
  assert.equal(shooter.shotsFired,0);
  assert.equal(sentry.intercepts,0);
});

test('pursuit is still available long after contact loss during the same action',()=>{
  const {s,step,act,elite,begin,nextCommand}=room();
  const shooter=elite(0,1,6),target=elite(1,2,6,'U04');
  begin();
  target.autoShotsLeft=0;
  step(.05);
  assert.equal(shooter.shotsFired,1);
  target.x=7;
  step(5);
  assert.equal(s.phase,'action');
  assert.ok(act(0,{type:'pursue',id:shooter.id,deployment:shooter.deployment}));
  step(1);
  assert.ok(shooter.x>1);
  nextCommand();
});

test('a queued energy skill still casts when both normal attack budgets are empty',()=>{
  const {s,step,elite,begin,nextCommand}=room();
  const caster=elite(0,1,6),target=elite(1,2,6,'U04');
  caster.energy=100;
  begin();
  caster.autoShotsLeft=target.autoShotsLeft=0;
  step(.2);
  assert.equal(s.phase,'action');
  assert.equal(s.castQueue[0]?.unit,caster);
  assert.equal(target.curhp,target.hp);
  step(1);
  assert.equal(caster.energyPulse?.id,'PU10');
  assert.ok(target.curhp<target.hp);
  assert.equal(s.castQueue.length,0);
  nextCommand();
});

test('the last hull hit waits for the carrier countershot against the elite',()=>{
  const {s,step,elite,order,begin,nextCommand}=room();
  const shooter=elite(0,4,8),hull=s.carrierHP[1];
  order(shooter,'hull');
  begin();
  shooter.autoShotsLeft=1;
  step(.2);
  assert.equal(s.phase,'action');
  assert.ok(s.carrierHP[1]<hull);
  assert.equal(shooter.autoShotsLeft,0);
  assert.equal(shooter.curhp,shooter.hp);
  step(1);
  assert.equal(shooter.hp-shooter.curhp,6);
  nextCommand();
});

test('a final basic hit can fill the energy gauge and trigger a cast on the following tick',()=>{
  const {s,step,elite,begin,nextCommand}=room();
  const caster=elite(0,1,6),target=elite(1,2,6,'U04');
  caster.energy=99;
  begin();
  caster.autoShotsLeft=1;
  target.autoShotsLeft=0;
  step(.05);
  assert.equal(caster.autoShotsLeft,0);
  assert.equal(caster.energy,100);
  assert.equal(s.phase,'action');
  const hp=target.curhp;
  step(1);
  assert.equal(caster.energyPulse?.id,'PU10');
  assert.ok(target.curhp<hp);
  nextCommand();
});

test('Steelwing resolves without ending the action when the last elite dies',()=>{
  const {s,step,elite,order,begin,nextCommand}=room();
  s.round=11;
  const captain=elite(0,1,6,'U06');
  order(captain,'ultimate',1,6);
  begin();
  step(1.95);
  assert.equal(s.phase,'action');
  assert.ok(captain.live);
  assert.equal(s.wings.length,1);
  step(.1);
  assert.equal(s.wings.length,0);
  assert.equal(captain.live,false);
  nextCommand(12);
});

test('unused ammunition alone does not extend the action past 30 seconds',()=>{
  const {s,step,elite,begin}=room();
  const shooter=elite(0,1,6);
  elite(1,2,6,'U04');
  begin();
  s.time=s.elapsed=29.9;
  s.left=.1;
  step(.05);
  assert.equal(s.phase,'action');
  assert.ok(shooter.shotsFired>0&&shooter.autoShotsLeft>0);
  step(.05);
  assert.deepEqual([s.phase,s.round,s.left],['command',2,30]);
  assert.ok(Math.abs(s.elapsed-30)<1e-8);
});

test('the final empty action scores the match without opening a 51st command',()=>{
  const {s,step,begin}=room();
  s.round=50;
  begin();
  step(29.95);
  assert.deepEqual([s.phase,s.round,s.winner],['action',50,null]);
  step(.05);
  assert.deepEqual([s.phase,s.round,s.endReason],['ended',50,'round-score-tie']);
});
