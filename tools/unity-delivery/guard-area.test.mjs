// CORIUM_PLAYER=/path/to/assembled/site node --test guard-area.test.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import test from 'node:test';
import {Script} from 'node:vm';

const source=readFileSync(join(process.env.CORIUM_PLAYER||'.','campaign-study.js'),'utf8');
const battle=new Script(source+`
  mute=true;stage=1;Math.random=seeded(42);
  prefFaction='union';deck=SQUAD_STARTERS.union.slice();
  start({mode:'friend',teams:['union','black_comet'],sites:[0,2],
    enemyDeck:['B06','B07','B08','B12','B15'],campaignDifficulty:false});
  ({state,makeCaptain,planAttack,planGuard,phaseAction,tick,BATTLE_STEP,
    volleyPower,interval785,FieldAbilities})
`);
const close=(actual,expected,label)=>assert.ok(Math.abs(actual-expected)<1e-7,
  label+' expected '+expected+', got '+actual);

function setup({count=3,guard=true,returnFire=false}={}){
  const {state:s,makeCaptain,planAttack,planGuard,phaseAction,tick,BATTLE_STEP,
    volleyPower,interval785,FieldAbilities}=battle.runInNewContext({self:{},performance,setTimeout(){},clearTimeout(){}});
  s.obstacles=[];s.environment.rocks=[];
  // Three consecutive cells in front of a fire-class elite. An ordinary
  // direct attack here can splash onto a second enemy in the same row.
  const u=makeCaptain('U10',0,2,6);
  const foes=['B06','B07','B08'].slice(0,count).map((id,i)=>makeCaptain(id,1,i+1,5));
  s.captains.push(u,...foes);
  const [ally,miner]=[0,1].map(side=>s.troops.find(t=>t.side===side));
  function place(t,x,y){Object.assign(t,{x,y,ix:x,iy:y,returnedRound:s.round})}
  place(ally,2,7);place(miner,4,6);
  assert.ok(guard?planGuard(u):planAttack(u,{x:2,y:5}));
  for(const foe of foes){
    if(returnFire)assert.ok(planAttack(foe,{x:u.x,y:u.y}));
    else foe.stunEnd=Infinity; // isolate charge from outgoing hits
  }
  phaseAction();
  const budget=u.autoShotsLeft;
  return {s,u,foes,ally,miner,place,budget,step:()=>tick(BATTLE_STEP),dt:BATTLE_STEP,
    gap:interval785(budget),base:volleyPower(u,budget),armor:FieldAbilities.stat(u,'defense')};
}

function nextShot(room){
  const {u,s,gap,dt,step}=room;
  const before=u.intercepts,start=s.time;
  for(let i=0;i<=Math.ceil(gap/dt)&&u.intercepts===before;i++)step();
  assert.equal(u.intercepts,before+1);
  assert.ok(Math.abs(s.time-start-gap)<=dt+1e-8,'target changes must respect the normal attack interval');
}

test('guard fires at just one adjacent enemy for 30% each time, without splash',()=>{
  const a=setup(),single=setup({count:1}),empty=setup({count:0});
  const {u,ally,miner,foes,budget,base,gap,dt}=a;
  assert.equal(budget,33);
  close(gap,30/33/1.5,'faster guard cadence at the original U10 shot count');
  const step=()=>{for(const room of [a,single,empty])room.step()};
  step();
  const first=u.guardFocus;
  assert.ok(foes.includes(first));
  const check=n=>{
    assert.equal(u.guardFocus,first);
    assert.equal(u.intercepts,n);
    assert.equal(u.autoShotsLeft,budget-n);
    close(u.energy,single.u.energy,'one attack charge per shot');
    assert.ok(single.u.energy>empty.u.energy);
    close(first.hp-first.curhp,n*base*.30,'one target for every shot');
    assert.equal(first.impact.result,'intercept');
    for(const foe of foes)if(foe!==first)assert.equal(foe.curhp,foe.hp,foe.id+' must not take splash');
    assert.equal(ally.hp,ally.maxhp);
    assert.equal(miner.hp,miner.maxhp);
  };
  check(1);
  for(let n=1;n*dt<gap-1e-8;n++){step();check(1)}
  step();check(2);
  assert.equal(empty.u.intercepts,0);
  assert.equal(empty.u.autoShotsLeft,budget);
});

test('a kill does not damage the next enemy until the following guard shot',()=>{
  const room=setup({count:2});
  const {u,foes,budget,base}=room;
  room.step();
  const first=u.guardFocus,second=foes.find(v=>v!==first);
  first.curhp=base*.1;
  nextShot(room);
  assert.equal(first.live,false);
  assert.equal(second.curhp,second.hp);
  assert.equal(u.autoShotsLeft,budget-2);
  nextShot(room);
  assert.equal(u.guardFocus,second);
  assert.equal(second.impact.result,'intercept');
  assert.ok(second.curhp<second.hp);
  assert.equal(u.autoShotsLeft,budget-3);
});

test('an entering elite cannot interrupt guard fire on a miner until the miner leaves',()=>{
  const room=setup({count:1});
  const {s,u,foes:[elite],miner,place,step,base}=room;
  step();
  assert.equal(u.guardFocus,elite);
  const hp=elite.curhp,damage=base*.30*s.economy.trooperCombat.eliteDamageTakenPercent/100;
  elite.x=0;place(miner,3,6);
  nextShot(room);
  assert.equal(u.guardFocus,miner);
  assert.equal(elite.curhp,hp);
  close(miner.maxhp-miner.hp,damage,'one guard hit for the squad');
  elite.x=1;
  nextShot(room);
  assert.equal(u.guardFocus,miner);
  assert.equal(elite.curhp,hp);
  close(miner.maxhp-miner.hp,2*damage,'second shot stays on the miner');
  place(miner,4,6);
  nextShot(room);
  assert.equal(u.guardFocus,elite);
  close(hp-elite.curhp,base*.30,'switch back after the miner leaves');
  close(miner.maxhp-miner.hp,2*damage,'the miner is now out of reach');
});

test('guard applies the defender’s armor to simultaneous attacks without changing normal fire splash',()=>{
  const a=setup({returnFire:true}),normal=setup({guard:false,returnFire:true});
  a.step();normal.step();
  const raw=normal.u.hp-normal.u.curhp;
  assert.ok(raw>0&&a.armor>0);
  close(a.u.hp-a.u.curhp,raw*(1-a.armor),'guard mitigation');
  const losses=normal.foes.map(v=>v.hp-v.curhp);
  close(losses[1],normal.base,'direct fire');
  close(losses[0]+losses[2],normal.base*normal.s.economy.rolePassives.splash,'ordinary splash');
});
