import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import vm from 'node:vm';
import {seeded,shippedDist} from './sim.mjs';

const root=process.argv[2]||shippedDist;
const read=file=>readFileSync(join(root,file),'utf8');
const factions=[...read('index.html').matchAll(/<script src="\.\/(territos\/factions\/[a-z0-9_]+\.js)(?:\?[^"]*)?"><\/script>/g)].map(m=>m[1]);
assert.ok(factions.length);
const code=['territos/captains.js',...factions,'territos/v17/season.js',
  'territos/v17/environment.js','territos/v17/combat-art.js','territos/battle-v15.js'].map(read).join('\n;\n');

function suite(){
  mute=true;Math.random=seeded(1412);
  const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,`${x} vs ${y}`);
  function setup(team,enemy='union',ai=[]){
    stage=1;prefFaction=team;deck=SQUAD_STARTERS[team].slice();
    const enemyDeck=SQUAD_STARTERS[enemy].slice();
    start({mode:'campaign',sites:[0,2],enemyDeck,skillSides:ai});
    state.round=9;
    state.hand=deck.slice(0,3);state.library=deck.slice(3);
    state.enemyHand=enemyDeck.slice(0,3);state.enemyLibrary=enemyDeck.slice(3);
    state.corium=[1900,1900];
    for(const side of [0,1])for(const [i,id] of state.squadIds[side].slice(0,2).entries())
      assert.ok(deployElite(side,id,border(state.site[side])[i+1]));
    const [u,v]=state.captains;
    assert.ok(CaptainOrders.owner(u));assert.ok(!CaptainOrders.owner(v));
    assert.ok(!CaptainOrders.issue(u,{x:3,y:4}));
    state.round=10;
    assert.ok(!CaptainOrders.issue(v,{x:3,y:4}));
    state.ready[0]=true;assert.ok(!CaptainOrders.available(u));assert.ok(!canWithdraw(u));state.ready[0]=false;
    state.pause=true;assert.ok(!CaptainOrders.available(u));state.pause=false;
    return state.captains.slice();
  }
  const cast=(u,p)=>{
    const initial=state.corium[0];
    assert.ok(CaptainOrders.issue(u,p)&&hasFieldOrder(u));
    assert.ok(CaptainOrders.issue(u,p)&&!hasFieldOrder(u));
    assert.ok(CaptainOrders.issue(u,p));phaseAction();
    assert.ok(CaptainOrders.owner(u).spent&&!CaptainOrders.issue(u,p));near(state.corium[0],initial);
  };
  {
    const [u,v,w,z]=setup('union');
    assert.ok(!CaptainOrders.issue(u,{x:0,y:0}));
    cast(u,{x:3,y:4});const [a,b,c]=state.wings[0].tiles;
    assert.equal(new Set([a,b,c].map(cellKey)).size,3);
    Object.assign(w,a);Object.assign(v,b);Object.assign(z,c);
    const t=activeTroops(1).find(t=>!t.foreman),chief=activeTroops(1).find(t=>t.foreman);
    Object.assign(t,c);if(chief)Object.assign(chief,c);
    state.elapsed+=1.95;CaptainOrders.tick();assert.ok(v.live&&w.live&&z.live&&t.hp);
    z.y=0;state.elapsed+=.05;CaptainOrders.tick();
    assert.ok(!v.live&&!w.live&&z.live&&!t.hp&&(!chief||chief.hp>0));assert.equal(state.winner,null);
    assert.ok(!state.wings.length);assert.equal(u.eliteKills,1);
  }
  {
    const [u]=setup('black_comet');
    state.corium[1]=1003;cast(u);near(state.corium[1],753);
    assert.ok(withdrawElite(0,u));commandStart();assert.ok(deployElite(0,u.id,border(0)[1]));
    const again=state.captains.at(-1);assert.ok(!CaptainOrders.available(again));
    assert.equal(recallRemaining(again),2);
  }
  {
    const [u,,w,z]=setup('astra','monarch');
    w.curhp=90;state.cooldowns['1/'+w.id+'/C09']={round:12};
    const crew=activeTroops(1);for(const t of crew){t.x=t.y=4;t.carry=5}
    assert.ok(CaptainOrders.issue(w));cast(u);
    assert.ok(!w.live&&!z.live&&!manifestFallen(1,w.id));assert.equal(state.winner,null);
    assert.ok(!canRedeploy(1,w.id));assert.ok(crew.every(t=>inHomeBerth(t)&&t.carry===5));
    commandStart();assert.ok(canRedeploy(1,w.id));assert.equal(deployCost(1,w.id),0);
    state.corium[1]=0;assert.ok(deployElite(1,w.id,border(2)[1]));
    assert.equal(state.captains.at(-1).curhp,270);assert.equal(state.cooldowns['1/'+w.id+'/C09'].round,12);
  }
  {
    const [u,v]=setup('monarch');
    const initial=u.hp,other=v.hp;u.curhp=initial/2;phaseAction();
    assert.ok(CaptainOrders.issue(u));near(u.hp,initial*3);near(u.curhp,initial*1.5);near(v.hp,other);
    near(FieldAbilities.stat(u,'atk'),u.atk*3);near(FieldAbilities.stat(u,'defense'),Math.min(1,u.defense*3));
    commandStart();commandStart();assert.equal(CaptainOrders.remaining(u),1);commandStart();
    near(u.hp,initial);near(u.curhp,initial/2);near(FieldAbilities.stat(u,'atk'),u.atk);assert.ok(!CaptainOrders.issue(u));
  }
  {
    const [u]=setup('union','monarch',[1]);
    phaseAction();assert.ok(state.commanders[1].spent);assert.ok(!state.commanders[0].spent);
    settleHits([{source:state.captains[2],target:u,steelwing:true,damage:u.curhp}]);
    assert.ok(!CaptainOrders.available(u)&&!CaptainOrders.available(state.captains[1]));assert.equal(state.winner,null);
  }
  for(const fail of [true,false]){
    const [u]=setup('astra');
    const home={x:u.x,y:u.y};u.y--;
    assert.ok(planMove(u,home)&&planWithdraw(u));cancelCommand(u,'move');
    assert.ok(!hasFieldOrder(u));assert.ok(planMove(u,home)&&planWithdraw(u));phaseAction();
    if(fail)u.motion.failure='blocked';
    for(let i=0;i<300&&state.phase==='action';i++)battleStep(.05);
    assert.equal(u.live,fail);
  }
}
const el={classList:{add(){},remove(){}},addEventListener(){},getContext(){return {}},style:{}};
vm.runInNewContext(`(function(){
  function updateHUD(){} function renderMenu(){} function uiSound(){}
  ${seeded}
  ${code}
  (${suite})();
})()`,{assert,document:{getElementById:()=>el},performance:{now:()=>0},setTimeout(){},window:{}});
console.log('PASS · captain match rules, simultaneous actions, death, withdrawal, redeployment, expiry and AI');
