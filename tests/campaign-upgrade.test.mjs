import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext,runInNewContext} from 'node:vm';
import {movement,abilities,actives,one} from '../tools/monarch/rules.mjs';
import {battle,activate,plunder} from '../tools/monarch/battle.mjs';
import {tune} from '../tools/monarch/balance.mjs';
import {integrate} from '../tools/lab/beta/integrate.mjs';
import {installCaptain} from '../tools/lab/beta/captain.mjs';
import {installFieldUpdate} from '../tools/lab/beta/field-update.mjs';
import {installMineLayout} from '../tools/lab/beta/mine-layout.mjs';
import {installOrderValidation} from '../tools/lab/beta/order-validation.mjs';
import {installSniperRules} from '../tools/lab/beta/sniper-rules.mjs';
import {installCampaignUpgrade} from '../tools/lab/beta/campaign-upgrade.mjs';

const file=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const local=p=>file('tools/lab/beta/'+p);
const output=new Map(),read=p=>output.get(p)??file('dist/'+p),write=(p,s)=>output.set(p,s);
const patch=(p,fn)=>write(p,fn(read(p)));
write('territos/factions/monarch.js',activate(file('tools/monarch/monarch.js')));
patch('territos/battle-v15.js',s=>battle(movement(s)));
patch('territos/factions/abilities.js',abilities);
patch('territos/factions/actives.js',actives);
patch('territos/factions/black_comet.js',plunder);
for(const fn of [integrate,installCaptain,installFieldUpdate,installMineLayout,installOrderValidation,installSniperRules])
  await fn(read,write,local);
write('beta-portal.css','');
write('campaign-study.js',read('territos/battle-v15.js'));
await installCampaignUpgrade(patch,one);
assert.equal(read('campaign-study.js'),read('territos/battle-v15.js'));
const missions=runInNewContext(local('campaign-missions.js')+';CampaignMissions');
const {teams,opponent}=runInNewContext(local('routes.js')+';({teams:Object.keys(FieldRoutes),opponent:seasonOpponent})');
const units=runInNewContext(file('dist/territos/captains.js')+';UNITS');
units.push(...runInNewContext(file('tools/monarch/monarch.js').split('})();')[0]+'})();MonarchRoster'));
tune(units,{snipers:true});
const stages=Array.from({length:20},(_,i)=>i+1);

test('each faction faces 60 opponents, 20 distinct squads and exactly seven marksman encounters',()=>{
  const byId=id=>units.find(u=>u.id===id);
  for(const team of teams){
    const plans=stages.map(n=>missions.plan(n,team));
    assert.equal(new Set(plans.map(p=>p.deck[0])).size,20);
    assert.equal(new Set(plans.map(p=>[...p.deck].sort().join(','))).size,20);
    assert.equal(new Set(plans.map(p=>p.title)).size,20);
    assert.equal(new Set(plans.map(p=>p.hint)).size,20);
    for(const n of stages){
      const {deck}=plans[n-1];
      assert.equal(new Set(deck).size,5);
      assert.ok(deck.every(id=>byId(id).faction===team));
      const snipers=deck.filter(id=>byId(id).role==='저격');
      assert.equal(snipers.length,Number([4,8,10,13,15,18,19].includes(n)),team+' stage '+n);
      if(n===8)assert.equal(snipers[0],deck[0]);
    }
    const foes=stages.flatMap(n=>missions.plan(n,opponent(team,n)).deck);
    assert.ok(foes.every(id=>byId(id).faction!==team));
    assert.equal(new Set(foes).size,60);
  }
});

test('every optional objective tracks a single sortie, independently of victory and rewards',()=>{
  const samples=[
    s=>s.richDeposits[0]=60,(_,m)=>m.guard=3,(_,m)=>m.front=2,s=>s.carrierHP[1]-=120,s=>s.carrierHP[0]=600,
    (_,m)=>m.rocks=1,(_,m)=>m.origins=new Set([0,2]),s=>s.captains[0].eliteKills=1,(_,m)=>m.predictions=1,s=>s.commanders[0].spent=true,
    (_,m)=>m.resonance=new Set([1,2]),(_,m)=>m.convoy=2,s=>s.richDeposits[0]=240,s=>s.captains[0].eliteKills=2,(_,m)=>m.origins=new Set([0,1,2]),
    (_,m)=>m.safe=3,(_,m)=>m.sails=1,(_,m)=>m.front=3,s=>s.carrierHP[1]-=400,s=>s.carrierHP[1]=0
  ];
  for(const stageId of stages){
    const m={front:0,safe:0,guard:0,sails:0,rocks:0,predictions:0,convoy:0,origins:new Set([1]),resonance:new Set([0])};
    const s={stageId,missionStats:m,matchMode:'campaign',teams:['union',opponent('union',stageId)],winner:0,
      captains:[{side:0},{side:1,eliteKills:8}],commanders:[{spent:false}],carrierMaxHP:800,carrierHP:[599,800],richDeposits:[59,300]};
    assert.match(missions.result(s),/선택 목표 미달성/);
    const first=missions.counter(s);
    assert.equal(first.met,false);
    assert.equal(first.goal,missions.progress(s).goal);
    assert.doesNotMatch(first.text,/undefined|NaN/);
    if(stageId===5)assert.match(first.text,/599 < 600/);
    samples[stageId-1](s,m);
    assert.equal(missions.counter(s).met,stageId!==5);
    assert.match(missions.counter(s).text,stageId===5?/600 ≥ 600/:/^✓/);
    assert.equal(missions.counter({...s,rival:{}}),null);
    s.winner=1;
    const before=structuredClone(s);
    assert.match(missions.result(s),/선택 목표 달성/);
    assert.deepEqual(s,before);
    for(const excluded of [{rival:{}},{missionStats:null},{matchMode:'duel'}])assert.equal(missions.result({...s,...excluded}),'');
  }
});

test('a losing standstill must last three windows and a sortie three more before any new raid',()=>{
  const player={live:true,side:0,docked:true,get commands(){throw Error('commands are private')}};
  const cpu={live:true,side:1,docked:true};
  const state={captains:[player,cpu],site:[0,2],mineSelection:[[],[]],matchMode:'campaign',campaignDifficulty:true,corium:[220,100]};
  const orders=runInNewContext(local('story-orders.js')+';StoryOrders.orders',{
    state,inHomeBerth:u=>u.docked,border:()=>[{}],attackDistance:u=>u.distance??4
  });
  function decide(round,mode='gather'){
    state.round=round;
    return orders({mode,profile:{mission:1,escorts:1},route:[]});
  }
  for(const r of [4,4])assert.ok(!decide(r).breakout);
  cpu.docked=false;cpu.distance=1;
  assert.ok(!decide(5).breakout);
  cpu.docked=true;
  assert.ok(decide(6).breakout);
  cpu.docked=false;cpu.distance=4;
  for(const r of [7,8,9])assert.equal(decide(r).mode,'gather');
  assert.equal(decide(10,'defend').mode,'defend');
  assert.equal(decide(10).mode,'raid');
  assert.equal(decide(13).profile.escorts,1);
  assert.equal(decide(14).profile.escorts,2);
  player.docked=false;
  assert.ok(!decide(15).breakout);
  player.docked=cpu.docked=true;
  for(const r of [16,18,19])assert.ok(!decide(r).breakout);
  assert.ok(decide(20).breakout);
  state.corium[1]=220;
  assert.ok(!decide(21).breakout);
  state.corium[1]=100;
  state.rival={};
  for(const r of [22,23,24])assert.ok(!decide(r).breakout);
});

function fixture(){
  const src=['captains','factions/registry','factions/abilities','factions/actives','factions/roles',
    'factions/union','factions/black_comet','factions/astra','factions/monarch',
    'v17/season','v17/environment','v17/combat-art','battle-v15'].map(n=>read('territos/'+n+'.js')).join('\n;\n');
  const el={classList:{add(){},remove(){}},getContext(){return {}},addEventListener(){},style:{}};
  const ctx=createContext({document:{getElementById:()=>el},window:{},performance:{now:()=>0},
    tune,updateHUD(){},uiSound(){},setTimeout(){},clearTimeout(){}});
  const run=code=>runInContext(code,ctx);
  run(src+'\n;'+local('campaign-missions.js'));
  run(`tune(UNITS,{snipers:true});mute=true;
    function sortie(n){
      stage=n;prefFaction='union';deck=FieldRoutes.union.start.slice();
      const foe=seasonOpponent('union',n),enemyDeck=CampaignMissions.plan(n,foe).deck;
      start({mode:'campaign',teams:['union',foe],enemyDeck,campaignMission:true,sites:[0,2]});
      return state;
    }`);
  return run;
}

test('the engine fields the five previewed cards and resets mission counters on every start',()=>{
  const r=fixture();
  for(const n of stages){
    const s=r('sortie('+n+')');
    assert.deepEqual([...s.squadIds[1]],[...missions.plan(n,s.teams[1]).deck]);
    assert.equal(s.missionStats.origins.size,0);
    s.missionStats.origins.add(1);
  }
  assert.equal(r("start({mode:'duel',campaignMission:true});state.missionStats"),undefined);
  assert.equal(r("start({mode:'campaign'});state.missionStats"),undefined);
});

test('only real guard and precision damage, and kills on loaded hostile haulers count',()=>{
  const r=fixture();
  r(`sortie(8);state.obstacles=[];
    const a=makeCaptain('U10',0,2,3),b=makeCaptain('B01',1,3,3);
    state.captains=[a,b];
    function hit(target,result,damage=1,spread=false){
      settleHits([{source:a,target,damage,cue:'shot',result,spread}]);
    }
    hit(b,'predicted',1,true);hit(b,'intercept',0);`);
  assert.equal(r('state.missionStats.guard+state.missionStats.predictions'),0);
  r("hit(b,'predicted');hit(b,'intercept')");
  assert.equal(r('state.missionStats.guard'),1);
  assert.equal(r('state.missionStats.predictions'),1);
  r(`for(const carry of [0,60]){
    const t=state.troops.find(t=>t.side===1&&t.hp>0);
    Object.assign(t,{x:3,y:4,carry});hit(t,'hit',9999);
  }`);
  assert.equal(r('state.missionStats.convoy'),1);
});
