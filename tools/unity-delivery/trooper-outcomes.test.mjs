// CORIUM_PLAYER=path/to/assembled/site node --test trooper-outcomes.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {Script} from 'node:vm';
import {project} from '../lab/beta/friends/view.mjs';
import '../lab/beta/friends/codec.js';
import {tileOutcomes,tileOutcomeFeed,unityTileOutcomes} from './tile-outcomes.mjs';

const read=file=>readFileSync(join(process.env.CORIUM_PLAYER||'.',file),'utf8');
const worker=read('campaign-study.js'),unity=read('unity-beta/battle.js');
const setup=`
  stage=1;Math.random=seeded(42);
  prefFaction='union';deck=SQUAD_STARTERS.union.slice();
  start({mode:'friend',teams:['union','black_comet'],sites:[0,2],tacticalStudy:true,
    enemyDeck:['B06','B07','B08','B12','B15'],campaignDifficulty:false});
`;
const api=`({state,makeCaptain,planAttack,phaseAction,tick,BATTLE_STEP,
    volleyPower,TrooperCorps,resolveTile,snapshot:typeof Snapshot==='function'?Snapshot:null})`;
const simulation=new Script(worker+'\nmute=true;'+setup+api);
function room(script=simulation,id='U15'){
  const battle=script.runInNewContext({self:{},performance,Map,Set,setTimeout(){},clearTimeout(){}});
  const {state:s,makeCaptain,planAttack,phaseAction,tick,BATTLE_STEP,volleyPower,TrooperCorps}=battle;
  s.obstacles=[];s.environment.rocks=[];s.corium=[2000,2000];
  s.missionStats={guard:0,predictions:0,origins:new Set(),front:0,safe:0};
  // U15 has no splash or innate damage bonus. The original miner has
  // serial 0 on each seat. It must remain identifiable even after moving.
  const u=makeCaptain(id,0,1,6),t=s.troops.find(v=>v.side===1);
  s.captains.push(u);
  function place(v,x,y=6){Object.assign(v,{x,y,ix:x,iy:y,returnedRound:s.round});return v}
  function buy(side,role){
    assert.ok(TrooperCorps.apply(side,role,'buy'));
    return s.troops.at(-1);
  }
  function aim(x=2,y=6){assert.ok(planAttack(u,{x,y}));return u.order}
  function begin(){phaseAction();return volleyPower(u,u.autoShotsLeft)}
  function step(){tick(BATTLE_STEP)}
  function shot(target,kind,expected){
    const before=target.hp,n=u.shotsFired;
    for(let i=0;i<36&&u.shotsFired===n;i++)step();
    assert.equal(u.shotsFired,n+1);
    near(before-target.hp,expected);
    assert.equal(u.order.result,kind);
    assert.equal(target.impact.result,kind);
    const r=s.damageCues.get(target);
    near(r.parts[kind],expected);
    assert.equal(r.contacts[kind].serial,u.deployment);
    assert.equal(!!r.critical,kind==='predicted');
  }
  return {...battle,s,u,t,aim,place,buy,begin,step,shot};
}
function near(a,b){assert.ok(Math.abs(a-b)<1e-7,'expected '+b+', got '+a)}

test('empty reservation doubles each elite shot against a squad, including both friendly projections',()=>{
  const {s,u,place,buy,aim,begin,shot}=room();
  const t=buy(1,'guard'),order=aim();
  assert.equal(order.occupied,false);
  place(t,2);
  const power=begin();
  for(let n=1;n<=2;n++){
    shot(t,'predicted',power*2);
    assert.equal(s.missionStats.predictions,n);
    assert.equal(s.tacticalStats.units[u.id].predicted,n);
    near(s.tacticalStats.units[u.id].damage,n*power*2);
  }
  for(const seat of [0,1]){
    const frame=FriendCodec.decode(JSON.parse(JSON.stringify(project(s,seat))));
    const v=frame.troops.find(v=>v.serial===t.serial&&v.side===1-seat);
    const r=frame.damageCues.get(v);
    assert.equal(r.contacts.predicted.serial,u.deployment);
    near(r.parts.predicted,power*2);
    assert.equal(v.impact.result,'predicted');
  }
});

test('occupied order retains serial zero for a graze, gives priority to replacements and hits on return',()=>{
  const {s,u,t,buy,place,aim,begin,shot}=room();
  const replacement=buy(1,'rush');
  place(t,2);
  const order=aim();
  assert.equal(order.originalSerial,0);
  const power=begin();
  shot(t,'hit',power);
  place(t,2,7);
  shot(t,'graze',power*.5);
  const hp=t.hp;
  place(replacement,2);
  shot(replacement,'hit',power);
  assert.equal(t.hp,hp);
  place(replacement,5);
  place(t,2);
  shot(t,'hit',power);
  assert.equal(s.missionStats.predictions,0);
  assert.equal(s.tacticalStats.units[u.id].graze,1);
});

for(const kind of ['blocked','evade','miss'])test(kind+' against a trooper costs no shot or damage',()=>{
  const {s,u,t,place,aim,begin,step,BATTLE_STEP}=room();
  u.activeSkills=[]; // A full round can charge a separate skill.
  if(kind!=='miss')place(t,3);
  const order=aim(3),hp=t.hp;
  if(kind==='blocked')s.wallCells.add(62);
  if(kind==='evade')place(t,4);
  begin();
  const rounds=u.autoShotsLeft;
  // A blocked or evaded shot reports at once. An empty reservation remains
  // valid until the last tick, in case another squad enters its tile.
  step();
  assert.equal(order.result,kind==='miss'?undefined:kind);
  for(let i=1;i<Math.round(30/BATTLE_STEP);i++)step();
  assert.equal(s.phase,'command');
  assert.equal(order.result,kind);
  assert.equal(t.hp,hp);
  assert.equal(u.autoShotsLeft,rounds);
  assert.equal(s.missionStats.predictions,0);
  if(kind==='evade')assert.ok(Number.isFinite(t.evadedAt));
});

test('a previously empty reservation never grazes a squad after it leaves',()=>{
  const {u,t,place,aim,begin,shot,resolveTile}=room();
  aim();place(t,2);
  const power=begin();
  shot(t,'predicted',power*2);
  place(t,2,7);
  assert.equal(resolveTile(u).result,'miss');
});

test('an elite fire-class splash uses the same power ratio without earning a second prediction',()=>{
  const {s,t,buy,place,aim,begin,shot}=room(simulation,'U10');
  const other=buy(1,'guard');
  aim();place(t,2);place(other,2,7);
  const power=begin(),hp=other.hp;
  shot(t,'predicted',power*2);
  near(hp-other.hp,power*2*s.economy.rolePassives.splash);
  assert.equal(other.impact.result,'hit');
  assert.equal(s.missionStats.predictions,1);
});

test('a protected squad at its own dock takes no prediction damage',()=>{
  const {s,u,t,place,aim,begin,step}=room();
  Object.assign(u,{x:3,y:1});
  const hp=t.hp;
  place(t,3,2);aim(3,0);
  place(t,3,0);
  begin();step();
  assert.equal(t.hp,hp);
  assert.equal(u.shotsFired,0);
  assert.equal(s.missionStats.predictions,0);
});

test('the non-energy drill resolves the same squad by serial, never by another seat’s same number',()=>{
  const {s,u,t,place,aim,resolveTile}=room();
  s.energyCombat=false;
  place(t,2);aim();
  place(t,2,7);
  const result=resolveTile(u);
  assert.equal(result.result,'graze');
  assert.equal(result.target,t);
});

test('ordinary troop fire still uses the firing member’s normal attack value',()=>{
  const {s,t,buy,place,begin,step}=room();
  const shooter=buy(0,'rush');
  place(t,2);place(shooter,1);
  delete shooter.returnedRound;
  Object.assign(shooter,{mine:0,post:61});
  s.captains=[];
  shooter.members[0].nextAt=0;
  begin();
  const hp=t.hp;
  for(let i=0;i<10&&hp===t.hp;i++)step();
  near(hp-t.hp,shooter.members[0].atk);
  assert.equal(t.impact.result,'hit');
  assert.equal(s.missionStats.predictions,0);
});

test('the generated Unity bridge emits a predicted signal for the actual squad',()=>{
  // Open only the test instance of the generated match closure, preserving
  // the player’s actual event emitter, hit settlement and snapshot code.
  const end=unity.indexOf('return {Start,Tick,Order,Snapshot,Lobby,Preview');
  assert.ok(end>0);
  const fixture=new Script(unity.slice(0,end)+setup+'return '+api+';\n}\nreturn fresh();})(Math); CoriumGame');
  const {t,aim,place,begin,shot,snapshot}=room(fixture);
  aim();place(t,2);
  shot(t,'predicted',begin()*2);
  const frame=JSON.parse(snapshot());
  const target=v=>!v.id&&v.side===t.side&&v.serial===t.serial;
  assert.equal(frame.actors.find(target).impactResult,'predicted');
  assert.ok(frame.signals.some(v=>!v.elite&&target(v)&&v.kind==='predicted'));
});

test('a repeat build preserves worker, player, Unity and log rules',()=>{
  for(const [body,transform] of [[worker,tileOutcomes],[read('territos/battle-v15.js'),tileOutcomes],
      [unity,unityTileOutcomes],[read('territos/v17/tactics.js'),tileOutcomeFeed]])
    assert.ok(transform(body)===body);
});
