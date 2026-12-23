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
import {installGuard} from '../tools/lab/beta/guard.mjs';
import {installActionAI} from '../tools/lab/beta/action-ai.mjs';
import {installAlliedMovement} from '../tools/lab/beta/allied-movement.mjs';
import {installCampaignUpgrade} from '../tools/lab/beta/campaign-upgrade.mjs';

const file=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const local=p=>file('tools/lab/beta/'+p);
const hidden=()=>{throw Error('Private player information accessed')};
function scenario(){
  const raider=(x,y)=>Object.defineProperties({x,y,live:true,side:0,curhp:200},
    Object.fromEntries(['commands','route','order','skillTargets','ultimatePlan'].map(k=>[k,{get:hidden}])));
  const state={round:6,campaignDifficulty:true,matchMode:'campaign',missionStats:{},site:[2,0],
    captains:[raider(2,6)],corium:[500,450],mineSelection:[[],[]],environment:{kind:'none'},
    get hand(){return hidden()},get events(){return hidden()},get carrierOrder(){return hidden()}};
  const rules=runInNewContext(local('story-orders.js')+';StoryOrders',{state,activeTroops:()=>[],
    inHomeBerth:u=>u.y===0,border:()=>[2,3,4,5].map(x=>({x,y:7})),
    dist:(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y),
    attackDistance:(a,b)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y))});
  const decide=mission=>rules.orders({profile:{mission,escorts:1},mode:'gather',route:[]});
  return {state,raider,decide};
}
test('only an actual landing or multiple nearby attackers trigger the campaign response',()=>{
  const {state,raider,decide}=scenario();
  assert.ok(!decide(5).dockWatch);
  state.captains.push(raider(5,5));
  assert.ok(!decide(1).dockWatch);
  const plan=decide(2);
  assert.deepEqual(Array.from(plan.dockWatch,t=>[t.aim.x,t.aim.y]),[[2,7],[5,7]]);
  assert.equal(plan.profile.escorts,2);
  state.captains[0].y=7;
  assert.ok(!decide(1).dockWatch);
  state.captains[1].y=7;
  assert.equal(decide(1).dockWatch.length,2);
  assert.equal(decide(1).profile.escorts,1);
  state.captains[1].y=5;
  assert.equal(decide(2).profile.escorts,2);
  for(const m of [3,4,5])assert.equal(decide(m).profile.escorts,3);
  state.captains[0].live=false;
  assert.ok(!decide(5).dockWatch);
  state.captains[0]=raider(3,3);
  assert.ok(!decide(3).dockWatch);
  assert.deepEqual(state.corium,[500,450]);
});
test('a drill, arena, duel or noncampaign simulation never acquires a dock watch',()=>{
  for(const override of [{matchMode:'duel'},{matchMode:'training-mock'},{rival:{}},
    {campaignDifficulty:false},{missionStats:undefined}]){
    const {state,decide}=scenario();
    Object.assign(state,override);
    state.captains[0].y=7;
    assert.ok(!decide(5).dockWatch);
  }
});

// Assemble the same AI, movement, interception and order validators used in
// the worker. Exercise the normal paid deployment and tile-resolution paths.
const out=new Map(),read=p=>out.get(p)??file('dist/'+p),write=(p,s)=>out.set(p,s);
const patch=(p,fn)=>write(p,fn(read(p)));
write('territos/factions/monarch.js',activate(file('tools/monarch/monarch.js')));
patch('territos/battle-v15.js',s=>battle(movement(s)));
patch('territos/factions/abilities.js',abilities);
patch('territos/factions/actives.js',actives);
patch('territos/factions/black_comet.js',plunder);
for(const fn of [integrate,installCaptain,installFieldUpdate,installMineLayout,installOrderValidation,
  installSniperRules,installGuard,installActionAI,installAlliedMovement])await fn(read,write,local);
write('beta-portal.css','');
write('campaign-study.js',read('territos/battle-v15.js'));
await installCampaignUpgrade(patch,one);
assert.equal(read('campaign-study.js'),read('territos/battle-v15.js'));
const engine=['captains','factions/registry','factions/abilities','factions/actives','factions/roles',
  'factions/union','factions/black_comet','factions/astra','factions/monarch','v17/season',
  'v17/environment','v17/combat-art','battle-v15'].map(n=>read('territos/'+n+'.js')).join('\n;\n');

function fixture(){
  const element={classList:{add(){},remove(){}},getContext(){return {}},addEventListener(){},style:{}};
  const ctx=createContext({document:{getElementById:()=>element},window:{},performance:{now:()=>0},
    tune,updateHUD(){},uiSound(){},setTimeout(){},clearTimeout(){}});
  const run=s=>runInContext(s,ctx);
  run(engine);
  run(`tune(UNITS,{snipers:true});mute=true;stage=5;prefFaction='union';deck=FieldRoutes.union.start.slice();
    start({mode:'campaign',campaignMission:true,teams:['union','black_comet'],
      sites:[2,0],enemyDeck:['B01','B12','B15','B20','B06']});
    state.round=6;state.corium[1]=900;state.enemyHand=['B01','B12','B15'];state.enemyLibrary=[];
    state.obstacles=[];state.environment.rocks=[];
    const a=makeCaptain('U10',0,2,7),b=makeCaptain('U01',0,3,6);
    state.captains=[a,b];
    const defenders=()=>state.captains.filter(u=>u.side===1);`);
  return run;
}
test('defenders pay full card costs and never bypass berths, empty hands or cooldowns',()=>{
  for(const [setup,expected] of [['',3],['state.corium[1]=0',0],['state.enemyHand=[]',0],
    ['state.redeployRound[1].B01=7',2],['b.y=7',2]]){
    const r=fixture();
    r(setup+';const budget=state.corium[1];campaignOrders(false)');
    assert.equal(r('defenders().length'),expected,setup);
    assert.equal(r('defenders().reduce((n,u)=>n+deployCost(1,u.id),0)'),r('budget-state.corium[1]'));
    assert.equal(r('state.coriumSpent[1]'),r('budget-state.corium[1]'));
    assert.ok(r('defenders().every(u=>!state.enemyHand.includes(u.id)&&dist(u,a)>0&&dist(u,b)>0)'));
    assert.ok(r('state.carrierHP.every(h=>h===state.carrierMaxHP)&&!state.events.some(e=>e.type==="carrier")'));
  }
});
test('a predicted berth shot misses a feint and only hits an actual arrival',()=>{
  const r=fixture();
  r(`a.y=5;b.x=5;b.y=6;
    const cpu=makeCaptain('B15',1,2,6);
    state.captains.push(cpu);
    const plan=StoryOrders.orders(assessCampaign());
    const pick=StoryOrders.coverDock(cpu,plan.dockWatch,new Map([[cellKey(cpu),[]]]));`);
  assert.ok(r('pick.attack.kind==="cover"&&pick.attack.to.x===2&&pick.attack.to.y===7'));
  assert.ok(r('planAttack(cpu,pick.attack.to)'));
  assert.equal(r('resolveTile(cpu).result'),'miss');
  assert.equal(r('a.y=7;resolveTile(cpu).result'),'predicted');
  assert.ok(r('resolveTile(cpu).target===a'));
});
