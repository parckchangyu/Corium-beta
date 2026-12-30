// CORIUM_PLAYER=/path/to/assembled/site node --test field-intel.test.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import test from 'node:test';
import {Script} from 'node:vm';
import {project} from '../lab/beta/friends/view.mjs';
import '../lab/beta/friends/codec.js';

const worker=readFileSync(join(process.env.CORIUM_PLAYER||'.','campaign-study.js'),'utf8');
const scout=readFileSync(new URL('./field-intel.js',import.meta.url),'utf8');
const battle=new Script(worker+'\n;'+scout+`
  ;mute=true;stage=1;Math.random=seeded(42);
  prefFaction='union';deck=SQUAD_STARTERS.union.slice();
  start({mode:'friend',teams:['union','union'],sites:[0,2],
    enemyDeck:SQUAD_STARTERS.union.slice(),campaignDifficulty:false});
  ({s:state,intel:globalThis.CoriumIntel,makeCaptain,planMove,planGuard,planAttack,
    phaseAction,tick,BATTLE_STEP,volleyPower,goal:CFG.goal})
`);
function room(overrides={}){
  const api=battle.runInNewContext({self:{},performance,setTimeout(){},clearTimeout(){},...overrides});
  const {s,makeCaptain}=api;
  s.obstacles=[];s.environment.rocks=[];s.wallCells.clear();
  function add(id,side,x,y){
    const u=makeCaptain(id,side,x,y);
    s.captains.push(u);
    return u;
  }
  return {...api,add};
}
const plain=value=>JSON.parse(JSON.stringify(value));
const tiles=cells=>Array.from(cells,p=>p.y*10+p.x).sort((a,b)=>a-b);
const has=(cells,x,y)=>cells.some(p=>p.x===x&&p.y===y);

test('scouting never reveals a move, guard or attack plan, including those of teammates',()=>{
  const {intel,s,add,planMove,planGuard,planAttack}=room();
  const u=add('U15',1,4,6),ally=add('U17',1,5,6),opponent=add('U10',0,4,7);
  const read=()=>['move','attack'].map(k=>tiles(intel.cells(s,u,k)));
  const baseline=read();
  assert.ok(baseline.every(a=>a.length>0));
  assert.ok(planMove(u,{x:2,y:6}));
  assert.ok(planGuard(ally));
  assert.ok(planAttack(opponent,u,u));
  assert.deepEqual(read(),baseline);
  assert.ok(planMove(ally,{x:5,y:7}));
  assert.deepEqual(read(),baseline);
  // Equality alone would not catch a helper that copied private orders first.
  for(const v of s.captains)for(const key of ['order','route','commands']){
    Object.defineProperty(v,key,{get(){throw Error('inspected '+key+' of '+v.id)}});
  }
  assert.deepEqual(read(),baseline);
});

test('move cells respect path cost and attack cells respect range, cover and the sniper exception',()=>{
  const {intel,s,add}=room();
  const u=add('U15',1,4,6);
  assert.equal(u.mov,3);assert.equal(u.rng,2);
  s.wallCells.add(65);
  const move=intel.cells(s,u,'move'),fire=intel.cells(s,u,'attack');
  assert.ok(has(move,1,6)&&has(move,3,5));
  assert.ok(!has(move,0,6)&&!has(move,5,6)&&!has(move,6,6)); // detouring takes four steps
  assert.ok(!has(move,4,4)); // mine
  assert.ok(has(fire,2,6)&&has(fire,3,7));
  assert.ok(!has(fire,1,6)&&!has(fire,6,6));
  const sniper=add('U09',1,3,6);
  const ray=intel.cells(s,sniper,'attack');
  assert.ok(has(ray,6,6)); // straight through an elite and the wall
  assert.ok(!has(ray,4,7)&&!has(ray,7,6));
});

test('opening both overlays preserves a queued normal shot and its full damage',()=>{
  const r=room(),{s,intel,add}=r;
  const shooter=add('U15',1,4,6),target=add('U17',0,2,6);
  assert.ok(r.planAttack(shooter,target,target));
  const original=plain(shooter.order);
  for(const k of ['move','attack'])intel.cells(s,shooter,k);
  intel.observe(s);
  assert.deepEqual(plain(shooter.order),original);
  assert.equal(s.elapsed,0);
  r.phaseAction();r.tick(r.BATTLE_STEP);
  assert.equal(shooter.order.result,'hit');
  assert.equal(shooter.shotsFired,1);
  const amount=r.volleyPower(shooter,shooter.order.budget);
  assert.ok(amount>0&&Math.abs(target.hp-target.curhp-amount)<1e-7);
});

test('history records completed enemy uses once, survives replacement frames, and resets for a new match',()=>{
  const {s,intel,add}=room();
  const u=add('U15',1,4,6);
  const empty={evade:[],pursue:[]};
  s.round=2;s.phase='action';s.elapsed=31;
  u.evadedAt=s.elapsed; // ordinary out-of-range avoidance is not a manual use
  s.cooldowns['0/U15/C09']={round:5};
  s.cooldowns['1/U15/PU15']={round:5};
  intel.observe(s);
  assert.deepEqual(plain(intel.history(s,u)),empty);
  s.cooldowns['1/U15/C09']={round:5};
  intel.observe(s);intel.observe(s);
  assert.deepEqual(plain(intel.history(s,u)),{evade:[2],pursue:[]});
  s.round=3;s.elapsed=62;
  s.cooldowns['1/U15/pursue']={round:6};
  intel.observe(s);
  // FriendField reconciles in place but replaces units and cooldown objects.
  const replacement={...u};
  s.captains=[replacement];s.round=6;s.elapsed=155;
  s.cooldowns={'1/U15/C09':{round:9},'1/U15/pursue':{round:9}};
  intel.observe(s);intel.observe(s);
  assert.deepEqual(plain(intel.history(s,replacement)),{evade:[2,6],pursue:[3,6]});
  const next={...s,round:1,elapsed:0,phase:'command',cooldowns:{}};
  intel.observe(next);
  assert.deepEqual(plain(intel.history(next,replacement)),empty);
});

test('friend seat projections select the opponent cooldown even with matching roster IDs',()=>{
  const {s,add,intel}=room();
  add('U15',0,4,6);add('U15',1,4,3);
  s.round=4;s.elapsed=93;s.phase='action';
  s.cooldowns={'0/U15/pursue':{round:7},'1/U15/C09':{round:6}};
  for(const seat of [0,1]){
    const view=FriendCodec.decode(plain(project(s,seat)));
    const enemy=view.captains.find(u=>u.side===1);
    intel.observe(view);
    assert.deepEqual(plain(intel.history(view,enemy)),seat?
      {evade:[],pursue:[4]}:{evade:[3],pursue:[]});
  }
});

test('cargo compares a single living haul to its own current bank, including spending and exact victory',()=>{
  const {s,intel,goal}=room();
  for(const side of [0,1]){
    const t=s.troops.find(t=>t.side===side);
    t.carry=0;
    assert.equal(intel.cargo(s,t),null);
    t.carry=48;
    s.corium[side]=goal-48;s.corium[1-side]=0;
    assert.deepEqual(plain(intel.cargo(s,t)),{amount:48,winning:true});
    s.corium[side]-=1;
    assert.deepEqual(plain(intel.cargo(s,t)),{amount:48,winning:false});
    s.corium[side]+=2;
    assert.deepEqual(plain(intel.cargo(s,t)),{amount:48,winning:true});
    t.hp=0;
    assert.equal(intel.cargo(s,t),null);
  }
});

test('a squad shows only its possible next step and combat range, without reading any orders',()=>{
  const {s,intel,add}=room();
  const t=s.troops.find(t=>t.side===1);
  Object.assign(t,{x:4,y:6,role:'mining',carry:60});
  s.troops=[t];
  for(const key of ['directive','post','face','mine','duty']){
    Object.defineProperty(t,key,{get(){throw Error('inspected '+key)}});
  }
  add('U17',0,4,7);s.wallCells.add(65);
  assert.deepEqual(tiles(intel.cells(s,t,'move')),[54,63]);
  assert.deepEqual(tiles(intel.cells(s,t,'attack')),[]);
  Object.assign(t,{role:'rush',rng:1,carry:0});
  assert.ok(has(intel.cells(s,t,'attack'),4,7));
  assert.ok(!has(intel.cells(s,t,'attack'),5,6));
});

test('cargo markers omit unloaded, hidden and ordinary allied squads and update when either team spends',()=>{
  const {s,intel,goal}=room({
    CoriumThree:{unitHud:t=>({hidden:!!t.hidden,bar:{x:60,y:77,width:16}})}
  });
  const friendly=s.troops.find(t=>!t.side),enemy=s.troops.find(t=>t.side);
  s.troops=[friendly,enemy];s.corium=[goal-60,goal-61];
  friendly.carry=enemy.carry=60;
  const captions=[];
  const g=new Proxy({measureText:()=>({width:25}),fillText:text=>captions.push(text)},{get:(o,k)=>o[k]??(()=>{})});
  const e={scale:1,gridPoint:(x,y)=>({x:110+x*20,y:125+y*20})};
  const draw=()=>{captions.length=0;intel.shipments(g,e,s,800,390);return captions.slice()};
  assert.deepEqual(draw(),['입고 시 승리 · 60','60']);
  s.corium[0]--;s.corium[1]++;
  assert.deepEqual(draw(),['입고 시 승리 · 60']);
  enemy.hidden=true;assert.deepEqual(draw(),[]);
  enemy.hidden=false;enemy.carry=0;assert.deepEqual(draw(),[]);
});
