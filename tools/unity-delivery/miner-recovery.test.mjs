// CORIUM_PLAYER=/path/to/staged/player node --test miner-recovery.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {runInNewContext,Script} from 'node:vm';
import {createEngine} from '../lab/beta/friends/engine.mjs';
import {project} from '../lab/beta/friends/view.mjs';
import '../lab/beta/friends/codec.js';
import {recoverMiners} from './miner-recovery.mjs';

const read=file=>readFileSync(join(process.env.CORIUM_PLAYER||'.',file),'utf8');
const source=recoverMiners(read('campaign-study.js'));
function game(mode='campaign',board=1){
  return runInNewContext(source+`
    mute=true;stage=board;prefFaction='union';deck=SQUAD_STARTERS.union.slice();Math.random=seeded(391);
    const launchMatch=typeof startBase==='function'?startBase:start;
    launchMatch({mode,teams:['union','astra'],squadTraining:true,openingFunds:[2000,2000],
      campaignDifficulty:false,enemyDeck:SQUAD_STARTERS.astra.slice(),environmentSeed:391,
      deckRandom:[seeded(11),seeded(12)],sites:[0,2]});
    ({s:state,crew:TrooperCorps,settleHits,RegionEnvironment,tick,phaseAction,border})
  `,{self:{},performance,mode,board,setTimeout(){},clearTimeout(){}});
}
const miners=(s,side=0)=>s.troops.filter(t=>t.hp>0&&t.role==='mining'&&t.side===side);
const ledger=s=>JSON.stringify([s.corium,s.coriumSpent,s.deposits]);

test('packaged battle, worker, tutorial and handbook are safe to adapt twice',()=>{
  for(const file of ['campaign-study.js','territos/battle-v15.js','beta-portal.js','territos/v17/expedition.js']){
    const code=recoverMiners(read(file));
    assert.equal(recoverMiners(code),code);
    new Script(code,{filename:file});
    assert.match(code,/function recoverMiner\(side\)|채굴 분대가 전멸하면/);
  }
  assert.throws(()=>recoverMiners('not a battle script'),/anchor/);
});

for(const [mode,tier] of [['campaign',1],['arena',2],['duel',3]]){
  test(mode+': only the last loss launches a full, empty, same-tier squad at its own berth',()=>{
    const {s,crew,settleHits,phaseAction,border}=game(mode);
    for(let n=1;n<tier;n++)assert(crew.apply(0,'mining','tier'));
    assert(crew.apply(0,'mining','cap'));
    assert(crew.apply(0,'mining','buy'));
    assert(crew.apply(0,'mining','buy'));
    assert(crew.apply(0,'guard','buy'));
    if(tier>1)phaseAction();
    s.corium[0]=0;
    const before=ledger(s),serial=s.spawns[0],enemy=miners(s,1)[0];
    const [first,second,third]=miners(s);
    const guard=s.troops.find(t=>t.role==='guard');
    const hit=target=>({source:enemy,target,corps:true,damage:900,cue:'rifle'});
    Object.assign(first,{x:3,y:5});
    Object.assign(second,{x:4,y:5});
    Object.assign(third,{x:5,y:5,carry:31});
    Object.assign(guard,{x:6,y:5});
    settleHits([hit(first),hit(guard)]);
    assert.equal(miners(s).length,2);
    assert.equal(s.spawns[0],serial);
    assert.equal(crew.info(0,'guard').count,0);
    settleHits([hit(second),hit(third),hit(third)]);
    crew.replenish(new Set([0])); // duplicated settlement
    assert.equal(miners(s).length,1);
    const t=miners(s)[0];
    assert.equal(t.serial,serial);
    assert.equal(s.spawns[0],serial+1);
    assert.equal(t.tier,tier);
    assert.equal(t.members.length,4-tier);
    assert.equal(t.hp,t.maxhp);
    assert.equal(t.carry,0);
    assert.equal(t.directive,-1);
    assert(Number.isInteger(t.mine));
    assert(s.mineSelection[0][t.mine]);
    assert(s.fallen.some(c=>c.side===0&&c.serial===third.serial));
    assert.equal(s.lostCargo,31);
    assert(s.site[0]!=null&&border(s.site[0]).some(p=>p.x===t.x&&p.y===t.y));
    assert.equal(ledger(s),before);
    assert.equal(miners(s,1)[0],enemy);
  });
}

test('one regional pulse can wipe out both sides, including multiple squads per side',()=>{
  const {s,crew,RegionEnvironment}=game('campaign',16);
  for(const side of [0,1]){
    assert(crew.apply(side,'mining','cap'));
    assert(crew.apply(side,'mining','buy'));
  }
  const before=ledger(s);
  s.environment.warning={x:0,y:0,size:10};
  s.environment.rules={...s.environment.rules,damage:999};
  RegionEnvironment.finish();
  RegionEnvironment.finish();
  assert.equal(ledger(s),before);
  for(const side of [0,1]){
    assert.equal(miners(s,side).length,1);
    assert.equal(miners(s,side)[0].serial,2);
  }
});

test('even at the protected dock a lethal airstrike only replaces its original target',()=>{
  const {s,settleHits,tick,phaseAction}=game();
  phaseAction();
  const before=ledger(s),source=miners(s,1)[0];
  const payload={source,target:miners(s)[0],steelwing:true,damage:999};
  settleHits([payload]);
  settleHits([payload]);
  const replacement=miners(s)[0];
  assert.equal(replacement.serial,1);
  const {x,y}=replacement;
  tick(.05);
  assert(x!==replacement.x||y!==replacement.y,'the new squad should automatically depart');
  settleHits([{source,target:replacement,steelwing:true,damage:999}]);
  assert.equal(miners(s).length,1);
  assert.equal(miners(s)[0].serial,2);
  assert.equal(ledger(s),before);
});

test('a living squad away for repairs prevents a replacement, including during command settlement',()=>{
  const {s,crew,tick}=game();
  assert(crew.apply(0,'mining','cap'));
  assert(crew.apply(0,'mining','buy'));
  const [first,second]=miners(s);
  crew.hurt(first,10);
  assert(crew.orderSquad(0,first.serial,4));
  crew.hurt(second,900);
  s.ready=[true,true];s.settlingCommand=true;
  tick(.05,2);
  assert.equal(miners(s).length,1);
  assert.equal(miners(s)[0],first);
  assert.equal(s.spawns[0],2);
  crew.hurt(first,900);
  const before=ledger(s);
  tick(.05,3);
  assert.equal(miners(s).length,1);
  assert.equal(miners(s)[0].serial,2);
  assert.equal(ledger(s),before);
});

test('a sunk carrier, a finished game and scripted tutorial losses cannot start a new squad',()=>{
  for(const reason of ['sunk','ended','tutorial']){
    const {s,crew}=game(reason==='tutorial'?'tutorial':'campaign');
    if(reason==='sunk')s.carrierHP[0]=0;
    if(reason==='ended')s.winner=0;
    crew.hurt(miners(s)[0],999);
    crew.replenish(new Set([0]));
    assert.equal(miners(s).length,0,reason);
    assert.equal(s.spawns[0],1);
  }
});

test('the authority launches once for each friend seat and projects the new serial',()=>{
  const players=[['union','U'],['astra','A']].map(([faction,p])=>({
    faction,captain:p+'01',squad:[1,2,3,4,5].map(i=>({id:p+'0'+i,level:1}))
  }));
  const room=createEngine({source,stage:1,seed:42,players}),s=room.state();
  const before=ledger(s);
  for(const t of s.troops){t.hp=0;for(const m of t.members)m.hp=0}
  room.step(.1);
  assert.equal(ledger(s),before);
  for(const seat of [0,1]){
    const view=FriendCodec.decode(project(s,seat));
    assert.equal(view.troops.length,2);
    assert.equal(miners(view)[0].serial,1);
    assert.equal(miners(view)[0].directive,-1);
    assert.equal(miners(view,1)[0].serial,1);
    assert.equal(miners(view,1)[0].directive,undefined);
  }
});
