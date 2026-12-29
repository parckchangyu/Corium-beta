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
  function setup(team,enemy='union',ai=[],eliteStats){
    stage=1;prefFaction=team;deck=SQUAD_STARTERS[team].slice();
    const enemyDeck=SQUAD_STARTERS[enemy].slice();
    start({mode:'campaign',sites:[0,2],enemyDeck,skillSides:ai,eliteStats});
    assert.ok(state.commanders.every(c=>!c.deployed));
    state.round=10;
    state.hand=deck.slice(0,3);state.library=deck.slice(3);
    state.enemyHand=enemyDeck.slice(0,3);state.enemyLibrary=enemyDeck.slice(3);
    state.corium=[1900,1900];
    for(const side of [0,1])for(const [i,id] of state.squadIds[side].slice(0,2).entries())
      assert.ok(deployElite(side,id,border(state.site[side])[i+1]));
    const [u,v]=state.captains;
    assert.ok(CaptainOrders.owner(u));assert.ok(!CaptainOrders.owner(v));
    assert.ok(state.commanders.every(c=>c.deployed));
    assert.ok(!CaptainOrders.issue(u,{x:3,y:4}));
    state.round=11;
    assert.ok(!CaptainOrders.issue(v,{x:3,y:4}));
    state.ready[0]=true;assert.ok(!CaptainOrders.available(u));assert.ok(!canWithdraw(u));state.ready[0]=false;
    state.pause=true;assert.ok(!CaptainOrders.available(u));state.pause=false;
    return state.captains.slice();
  }
  // Test both sides and same-tick arrivals against the BETA victory threshold.
  assert.equal(CFG.goal,8000);
  for(const [home,away,winner] of [[8000,7999,0],[7999,8000,1],[8000,8000,2]]){
    setup('union');
    state.corium=[4000,3999];
    battleStep(BATTLE_STEP);
    assert.equal(state.winner,null);
    state.corium=[5000,5000];
    battleStep(BATTLE_STEP);
    assert.equal(state.winner,null);
    state.corium=[7999,7999];
    battleStep(BATTLE_STEP);
    assert.equal(state.winner,null);
    state.corium=[home,away];
    battleStep(BATTLE_STEP);
    assert.equal(state.winner,winner);
    assert.equal(state.endReason,winner===2?'simultaneous-equal-goal':'ore-goal');
  }
  {
    const base=unitById('U01'),snapshot={...base,hp:572,atk:111,defense:.38,promoted:true};
    const [u,,w]=setup('union','union',[],[{U01:snapshot}]);
    assert.ok(u.id===w.id&&u.id===base.id);
    assert.ok(u.curhp===572&&u.hp===572&&u.atk===111&&u.defense===.38&&u.promoted);
    assert.ok(w.curhp===base.hp&&w.hp===440&&w.atk===85&&w.defense===.35&&!w.promoted);
    assert.ok(withdrawElite(0,u));commandStart();
    assert.ok(state.commanders[0].deployed);
    assert.ok(deployElite(0,u.id,border(0)[1]));
    assert.equal(state.captains.at(-1).hp,572);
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
    assert.ok(!v.live&&!w.live&&z.live&&!t.hp&&chief.hp===0&&activeTroops(1).filter(t=>t.foreman&&inHomeBerth(t)).length===1);assert.equal(state.winner,null);
    assert.ok(!state.wings.length);assert.equal(u.eliteKills,1);
  }
  // Play real skills during the existing five-strike clock. No mock damage.
  function duel(range=2){
    const [a,,b]=setup('union');
    Object.assign(state,{phase:'action',time:0,elapsed:1,pause:false,settlingCommand:false,
      obstacles:[],mines:[],troops:[],captains:[a,b],tacticalStats:null});
    Object.assign(a,{x:2,y:3,rng:range,atk:100,spd:50,teamBonus:0,personalPassives:[],
      activeSkills:['C03','C09','C08'],commands:['attack'],actionIndex:0,actionAt:0,
      attackClosed:false,shotsFired:0});
    Object.assign(b,{x:2+range,y:3,defense:0,teamBonus:0,personalPassives:[]});
    a.order={kind:'attack',occupied:true,originalId:b.id,originalDeployment:b.deployment,
      to:tilePosition(b),budget:5,remaining:5};
    function strike(){
      const hits=[];
      state.elapsed+=2;state.time=a.shotsFired*2;
      advanceQueuedCommand(a,hits,[],[]);
      settleHits(hits);
      return hits;
    }
    return {a,b,strike,move:(x,y,id='C03')=>FieldAbilities.playerSkill(a.side,a,{x,y},id)};
  }
  assert.deepEqual(['hit','predicted','graze','evade','blocked','miss'].map(k=>tacticalLabel[k]),
    ['타격','적중','스침','회피','차단','불발']);
  // Resolve real queued moves on a clear board, including the animation clock.
  function crossing(points,goals,prepare=()=>{}){
    setup('union','black_comet');
    const allies=points.map(([x,y],i)=>makeCaptain(['U01','U02','U03'][i],0,x,y));
    const enemy=makeCaptain('B02',1,6,6);
    Object.assign(state,{captains:[...allies,enemy],mines:[],troops:[],ready:[false,false],obstacles:[],skillSides:[]});
    state.environment.rocks=[];
    for(const u of allies)u.mov=3;
    for(const [i,g] of goals.entries())if(g)assert.ok(planMove(allies[i],{x:g[0],y:g[1]}));
    prepare(allies,enemy);
    phaseAction();
    for(let i=0;i<54;i++){
      battleStep(BATTLE_STEP);
      const live=state.captains.filter(u=>u.live);
      assert.equal(new Set(live.map(cellKey)).size,live.length);
      for(const u of allies){
        assert.ok(u.motion.remaining>=0);
        assert.ok(valid(u.x,u.y));
      }
    }
    return allies;
  }
  {
    const [a,b]=crossing([[2,3],[3,3]],[[4,3],null]);
    assert.ok(a.motion.arrived,'stationary ally blocking transit');
    assert.equal(b.motion.forcedSteps.length,1);
    assert.equal(dist(b,b.motion.start),1);
    assert.equal(b.feedback.text,'길 양보');
    assert.equal(state.report.blocked,0);
  }
  for(const [start,end] of [
    [[[2,3],[3,3]],[[3,3],[2,3]]],
    [[[2,3],[5,3]],[[5,3],[2,3]]],
    [[[2,3],[4,3]],[[4,3],[2,3]]],
    [[[2,3],[3,2]],[[4,3],[3,4]]],
    [[[1,3],[2,3],[3,3]],[[3,3],[4,3],[5,3]]]
  ]){
    const units=crossing(start,end);
    for(const [i,u] of units.entries()){
      assert.ok(u.motion.arrived,JSON.stringify({start,end,i,reason:u.motion.failure}));
      assert.equal(u.motion.actual.length,dist(u.motion.start,u));
      assert.equal(u.motion.budget-u.motion.remaining,u.motion.actual.length);
      assert.equal(currentCommand(u),undefined);
    }
  }
  {
    const [a,b]=crossing([[2,3],[3,3]],[[3,3],null]);
    assert.equal(a.x,3);assert.equal(b.x,2);
  }
  {
    const [a,b]=crossing([[2,3],[4,3]],[[3,3],[3,3]]);
    assert.equal([a,b].filter(u=>u.motion.arrived).length,1);
  }
  {
    const [a,b]=crossing([[2,3],[3,3]],[[4,3],null],([a,b])=>{b.suppressedRound=state.round});
    assert.equal(dist(b,b.motion.start),0);
    assert.ok(!b.motion.forcedSteps);
  }
  {
    const [a,b]=crossing([[2,3],[3,3]],[[4,3],null],()=>{
      state.obstacles=[[3,2],[3,4]];
    });
    assert.ok(!b.motion.forcedSteps&&!a.motion.arrived);
    assert.equal(dist(b,b.motion.start),0);
  }
  {
    const [a,b]=crossing([[2,3],[3,3]],[[4,3],null],([a,b])=>{b.side=1});
    assert.equal(dist(b,b.motion.start),0);
    assert.ok(!b.motion.forcedSteps&&!a.motion.arrived);
  }
  {
    const [a,b]=crossing([[2,3],[3,3]],[[4,3],null],([a],enemy)=>{
      enemy.x=5;enemy.y=3;
      assert.ok(planAttack(a,enemy,enemy));
    });
    assert.ok(a.motion.arrived&&a.shotsFired>0);
    assert.equal(b.motion.forcedSteps.length,1);
  }
  // Round 5, B12 at 23 strikes. A response timer expiring cannot cut off the volley.
  {
    setup('black_comet','union');
    const a=makeCaptain('B12',0,3,4),b=makeCaptain('U01',1,4,4);
    Object.assign(state,{round:5,captains:[a,b],troops:[],ready:[false,false],obstacles:[],skillSides:[]});
    state.environment.rocks=[];
    assert.ok(planAttack(a,b,b));
    phaseAction();
    const order=a.order;
    assert.equal(order.budget,23);
    for(let i=0;i<30;i++)battleStep(BATTLE_STEP);
    assert.equal(order.remaining,19);
    assert.equal(Math.ceil(state.responseWindow-state.time),2);
    for(let i=0;i<44;i++)battleStep(BATTLE_STEP);
    assert.equal(state.phase,'action');assert.ok(order.remaining>0);
    for(let i=0;i<240&&state.phase==='action';i++)battleStep(BATTLE_STEP);
    assert.equal(order.remaining,0);assert.equal(state.round,6);
    assert.ok(b.curhp<b.hp&&b.live);
  }
  // A moving screen blocks one scheduled hit, never the later ones.
  {
    const {a,b,strike}=duel();
    const first=strike()[0].damage;
    const screen=makeCaptain('B07',1,3,3);
    state.captains.push(screen);
    const hp=b.curhp;
    assert.equal(strike().length,0);
    near(b.curhp,hp);
    assert.equal(a.order.remaining,3);
    assert.equal(currentCommand(a),'attack');
    screen.y=4;
    for(let i=0;i<3;i++)near(strike()[0].damage,first);
    assert.equal(a.order.remaining,0);
    near(hp-b.curhp,first*3);
  }
  // Real incoming movers can occupy an empty reservation after a missed shot.
  {
    const {a,b,strike}=duel();
    a.order.originalId=null;a.order.occupied=false;
    b.y=4;b.motion={path:[{x:4,y:3}]};
    state.time=0;
    assert.ok(attackCanContinue(a));
    const hits=[];engagement(hits,[a],1);
    assert.equal(hits.length,0);assert.equal(a.order.remaining,4);
    b.y=3;b.motion.path=[];
    assert.equal(strike()[0].result,'predicted');
  }
  {
    const {a,b,strike}=duel();
    strike();b.live=false;
    strike();assert.equal(a.order.remaining,0);
    assert.equal(a.feedback.text,'표적 이탈');
    assert.notEqual(currentCommand(a),'attack');
  }
  {
    setup('union','black_comet');
    const tank=makeCaptain('U01',0,4,5),ally=makeCaptain('U09',0,5,5);
    const gun=makeCaptain('B11',1,4,3);
    Object.assign(state,{captains:[tank,ally,gun],troops:[],ready:[false,false],obstacles:[],skillSides:[]});
    state.environment.rocks=[];
    assert.ok(holdForAlly(tank,[ally],[gun]));
    orderEliteAI(tank);
    assert.equal(tank.order?.kind,'guard');
    assert.ok(!holdForAlly(tank,[],[gun]));
    const sniper=makeCaptain('U09',0,4,5),front=makeCaptain('B02',1,4,4),support=makeCaptain('B17',1,4,2);
    state.captains=[sniper,front,support];
    orderEliteAI(sniper);
    assert.equal(sniper.order.originalId,support.id);
  }
  // A defense stat remains visible for previews, but only protects the actual guarding recipient.
  for(const role of new Set(UNITS.map(u=>u.role))){
    for(const kind of ['move','attack','guard',null]){
      const {a,b}=duel(1);
      Object.assign(b,{role,defense:.37,order:kind?{kind}:null});
      const hits=[];
      normalImpact(a,b,100,hits,{});
      near(hits[0].damage,kind==='guard'?63:100);
      near(FieldAbilities.stat(b,'defense'),.37);
      state.phase='command';
      near(FieldAbilities.defenseOnHit(b),0);
    }
  }
  for(const guarding of [true,false]){
    const {a,b}=duel(2);
    const ward={...b,id:'U03',x:3,y:4,role:'수호',defense:.4,order:guarding?{kind:'guard'}:null};
    b.order=guarding?null:{kind:'guard'};b.defense=.2;
    state.captains.push(ward);
    const hits=[];
    normalImpact(a,b,100,hits,{});
    assert.equal(hits[0].target,ward);
    near(hits[0].damage,guarding?100*(1-FieldAbilities.stat(ward,'defense')):100);
  }
  for(const guarding of [false,true]){
    const {a,b}=duel(1);
    a.activeSkills=['C01'];
    b.defense=.25;
    b.order=guarding?{kind:'guard'}:null;
    const intercepted=[];
    orderedStrike(a,{result:'intercept',target:b},tilePosition(b),intercepted,100);
    near(intercepted[0].damage,guarding?22.5:30);
    const hp=b.curhp;
    assert.ok(FieldAbilities.playerSkill(0,a,b,'C01'));
    near(hp-b.curhp,guarding?90:120);
  }
  // Heavy Strike must block both reservations and immediate casts for two
  // intervening rounds. A turn boundary never grants an early action.
  {
    const {a,b}=duel(1);
    a.activeSkills=['C01'];
    assert.equal(SeasonActives.defaults().C01.cooldownRounds,3);
    assert.equal(globalThis.CORIUM_RELEASE.economy.skills.C01.cooldownRounds,3);
    assert.equal(FieldAbilities.skillFor(a,'C01').cooldownRounds,3);
    assert.equal(FieldAbilities.skillFor(a,'C01').power,1.2);
    const first=state.round;
    assert.ok(FieldAbilities.playerSkill(0,a,b,'C01'));
    for(let i=1;i<=3;i++){
      state.round=first+i;
      state.phase='command';
      assert.equal(FieldAbilities.valid(0,a,b,'C01',true),false);
      assert.equal(FieldAbilities.playerSkill(0,a,null,'C01'),false);
      state.phase='action';
      assert.equal(FieldAbilities.playerSkill(0,a,b,'C01'),i===3);
    }
  }
  // Sample the preparation frames too. A resolved strike clears windup even
  // when the renderer has already shown a swing at the abandoned cell.
  for(const range of [1,2,3]){
    const {a,b}=duel(range);
    const cues=[];
    globalThis.CoriumThree={recordMiss(u,result,at){if(u===a&&result==='evade')cues.push(at)}};
    function tick(time){
      state.time=time;state.elapsed=time+1;
      const hits=[];
      advanceQueuedCommand(a,hits,[],[]);
      settleHits(hits);
      return hits;
    }
    const [first]=tick(0),hp=b.curhp;
    tick(1.85);assert.ok(a.windup);
    b.x++; // Step out of basic attack range while the next strike is winding up.
    tick(1.95);assert.equal(a.windup,null);
    for(const time of [2,3.9,4,5.9,6]){
      assert.equal(tick(time).length,0);
      assert.equal(a.windup,null);
      assert.equal(a.order.result,'evade');
      assert.equal(b.evadedAt,3);
      assert.equal(b.curhp,hp);
    }
    assert.deepEqual(cues,[3]);
    assert.equal(a.order.remaining,1);assert.ok(a.order.followWindow);
    // Re-enter the attacker's footprint away from the reserved cell.
    if(range===3)b.x-=3;else {b.x--;b.y++}
    tick(7.9);assert.equal(a.windup.tx,b.x);assert.equal(a.windup.ty,b.y);
    const [last]=tick(8);assert.equal(last.result,'graze');near(last.damage,first.damage/2);
    assert.equal(a.order.remaining,0);
    delete globalThis.CoriumThree;
  }
  for(const result of ['graze','evade']){
    const {a,b,strike,move}=duel();
    const first=strike()[0];assert.equal(first.result,'hit');
    if(result==='evade')b.x=5;else b.y=4;
    const before=b.curhp;
    strike();
    assert.equal(a.order.result,result);assert.equal(a.order.remaining,3);
    near(before-b.curhp,result==='evade'?0:first.damage/2);
    const at=a.actionAt;
    assert.ok(move(4,3));
    assert.equal(a.actionAt,at);assert.equal(a.shotsFired,2);assert.equal(a.order.remaining,3);
    for(let i=3;i<=5;i++){
      const [hit]=strike();assert.equal(hit.result,'hit');assert.equal(hit.target,b);
      near(hit.damage,first.damage);assert.equal(a.shotsFired,i);
    }
    assert.equal(a.order.remaining,0);assert.notEqual(currentCommand(a),'attack');
  }
  {
    const {a,b,strike,move}=duel(1);
    b.y=4;strike();assert.equal(a.order.result,'graze');
    // Force the one legal exit next to the target. The dodge button no
    // longer carries coordinates, and the remaining shots stay ordered.
    state.obstacles=SeasonActives.evasionCells(a).filter(t=>!(t.x===2&&t.y===4)&&dist(t,b)).map(t=>[t.x,t.y]);
    assert.ok(FieldAbilities.playerSkill(0,a,null,'C09'));state.obstacles=[];
    assert.equal(strike()[0].result,'hit');
  }
  for(const end of [[2,5],[2,3]]){
    const {a,b,strike,move}=duel();
    b.x=5;strike();assert.equal(a.order.result,'evade');
    if(end[1]===3)assert.ok(FieldAbilities.playerSkill(0,a,a,'C08'));
    else assert.ok(move(...end));
    assert.equal(strike().length,0);assert.equal(a.order.result,'evade');
    assert.equal(a.order.remaining,3);
  }
  {
    const {a,b,strike,move}=duel();
    b.y=4;strike();assert.ok(move(3,3));  // Still diagonal, even with range two.
    assert.equal(strike()[0].result,'graze');
    const newcomer=makeCaptain('U02',1,4,3);
    state.captains.push(newcomer);assert.equal(resolveTile(a).target,newcomer);
    const [hit]=strike();assert.equal(hit.protecting,newcomer);assert.equal(hit.target,b);
  }
  {
    const {a,b,strike}=duel();
    a.order.occupied=false;a.order.originalId=null;
    assert.equal(strike()[0].result,'predicted');
  }
  for(const cause of ['block','empty']){
    const {a,b,strike,move}=duel();
    if(cause==='block')state.obstacles=[[3,3]];
    if(cause==='empty'){a.order.occupied=false;a.order.originalId=null;b.y=4}
    strike();assert.ok(a.attackClosed);assert.equal(a.order.remaining,0);
    assert.equal(a.feedback.text,cause==='block'?'차단':'불발');
    assert.ok(move(2,4));assert.equal(attackCanContinue(a),false);
  }
  {
    const [u,v,w,z]=setup('union');
    state.economy.tactics.steelwing=.5;
    cast(u,{x:3,y:4});const [a,b,c]=state.wings[0].tiles;
    const t=activeTroops(1).find(t=>!t.foreman);
    Object.assign(w,a,{curhp:80});Object.assign(v,b,{curhp:36});Object.assign(t,c,{hp:24});
    w.curhp=60;state.elapsed+=2;CaptainOrders.tick();
    near(w.curhp,30);near(v.curhp,18);near(t.hp,12);
    assert.ok(w.live&&v.live);
  }
  {
    const [u]=setup('black_comet');
    state.corium[1]=1003;cast(u);near(state.corium[1],753);
    assert.ok(withdrawElite(0,u));commandStart();assert.equal(deployCost(0,u.id),u.cost);assert.ok(deployElite(0,u.id,border(0)[1]));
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
    commandStart();assert.ok(canRedeploy(1,w.id));assert.equal(deployCost(1,w.id),w.cost);
    state.corium[1]=0;assert.ok(!deployElite(1,w.id,border(2)[1]));state.corium[1]=w.cost;assert.ok(deployElite(1,w.id,border(2)[1]));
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
  // Check the actual packaged stats and prices after the season builder runs.
  {
    const adjusted={
      U01:{atk:85,hp:440,defense:0.35,cost:190},
      U02:{atk:90,hp:410,defense:0.32,cost:195},
      U03:{atk:98,hp:435,defense:0.34,cost:185},
      U04:{atk:102,hp:450,defense:0.3,cost:195},
      U05:{atk:118,hp:270,defense:0.17,cost:195},
      U06:{atk:130,hp:245,defense:0.12,cost:165},
      U07:{atk:113,hp:285,defense:0.19,cost:205},
      U08:{atk:108,hp:300,defense:0.18,cost:190},
      U09:{atk:164,hp:212,defense:0.1,cost:220},
      U10:{atk:151,hp:300,defense:0.15,cost:200},
      U11:{atk:198,hp:260,defense:0.12,cost:210},
      U12:{atk:180,hp:245,defense:0.11,cost:205},
      U13:{atk:137,hp:215,defense:0.12,cost:220},
      U14:{atk:109,hp:430,defense:0.28,cost:190},
      U15:{atk:98,hp:240,defense:0.12,cost:150},
      U16:{atk:92,hp:240,defense:0.16,cost:180},
      U17:{atk:94,hp:320,defense:0.17,cost:160},
      U18:{atk:101,hp:410,defense:0.29,cost:175},
      U19:{atk:96,hp:355,defense:0.21,cost:155},
      U20:{atk:99,hp:305,defense:0.18,cost:175},
      B01:{atk:102,hp:360,defense:0.28,cost:165},
      B02:{atk:122,hp:270,defense:0.14,cost:155},
      B03:{atk:150,hp:275,defense:0.12,cost:165},
      B04:{atk:116,hp:365,defense:0.25,cost:155},
      B05:{atk:124,hp:230,defense:0.12,cost:190},
      B06:{atk:133,hp:207,defense:0.09,cost:165},
      B07:{atk:128,hp:220,defense:0.1,cost:170},
      B08:{atk:122,hp:230,defense:0.11,cost:175},
      B09:{atk:204,hp:198,defense:0.06,cost:210},
      B10:{atk:125,hp:203,defense:0.11,cost:190},
      B11:{atk:178,hp:216,defense:0.11,cost:185},
      B12:{atk:135,hp:185,defense:0.08,cost:215},
      B13:{atk:108,hp:255,defense:0.13,cost:160},
      B14:{atk:101,hp:195,defense:0.1,cost:215},
      B15:{atk:103,hp:222,defense:0.11,cost:140},
      B16:{atk:114,hp:195,defense:0.08,cost:140},
      B17:{atk:91,hp:286,defense:0.16,cost:135},
      B18:{atk:102,hp:230,defense:0.11,cost:165},
      B19:{atk:102,hp:220,defense:0.1,cost:155},
      B20:{atk:91,hp:260,defense:0.15,cost:140},
      A01:{atk:115,hp:609,defense:0.32,cost:250},
      A02:{atk:97,hp:478,defense:0.28,cost:225},
      A03:{atk:125,hp:566,defense:0.27,cost:250},
      A04:{atk:106,hp:492,defense:0.3,cost:240},
      A05:{atk:114,hp:248,defense:0.13,cost:265},
      A06:{atk:124,hp:365,defense:0.14,cost:255},
      A07:{atk:139,hp:378,defense:0.18,cost:240},
      A08:{atk:115,hp:426,defense:0.17,cost:230},
      A09:{atk:190,hp:287,defense:0.1,cost:265},
      A10:{atk:211,hp:378,defense:0.14,cost:270},
      A11:{atk:149,hp:270,defense:0.13,cost:230},
      A12:{atk:205,hp:304,defense:0.1,cost:255},
      A13:{atk:113,hp:348,defense:0.15,cost:240},
      A14:{atk:102,hp:335,defense:0.15,cost:220},
      A15:{atk:116,hp:392,defense:0.18,cost:230},
      A16:{atk:105,hp:265,defense:0.11,cost:205},
      A17:{atk:99,hp:370,defense:0.16,cost:215},
      A18:{atk:98,hp:435,defense:0.2,cost:225},
      A19:{atk:91,hp:300,defense:0.14,cost:210},
      A20:{atk:112,hp:396,defense:0.17,cost:235},
      M01:{atk:91,hp:323,defense:0.29,cost:240},
      M02:{atk:96,hp:320,defense:0.28,cost:225},
      M03:{atk:103,hp:425,defense:0.31,cost:240},
      M04:{atk:100,hp:300,defense:0.26,cost:210},
      M05:{atk:107,hp:205,defense:0.15,cost:265},
      M06:{atk:113,hp:215,defense:0.13,cost:220},
      M07:{atk:115,hp:230,defense:0.17,cost:235},
      M08:{atk:113,hp:200,defense:0.12,cost:205},
      M09:{atk:108,hp:250,defense:0.19,cost:245},
      M10:{atk:125,hp:222,defense:0.13,cost:240},
      M11:{atk:105,hp:195,defense:0.12,cost:190},
      M12:{atk:152,hp:190,defense:0.1,cost:265},
      M13:{atk:144,hp:205,defense:0.12,cost:240},
      M14:{atk:98,hp:250,defense:0.17,cost:230},
      M15:{atk:90,hp:245,defense:0.16,cost:235},
      M16:{atk:93,hp:210,defense:0.13,cost:215},
      M17:{atk:96,hp:226,defense:0.15,cost:210},
      M18:{atk:101,hp:235,defense:0.14,cost:210},
      M19:{atk:85,hp:270,defense:0.18,cost:220},
      M20:{atk:90,hp:250,defense:0.16,cost:185}
    };
    for(const [id,fields] of Object.entries(adjusted)){
      for(const [stat,value] of Object.entries(fields))assert.equal(unitById(id)[stat],value,id+' '+stat);
      for(const side of [0,1])assert.equal(deployCost(side,id),unitById(id).cost,id);
    }
  }
  // The approved rows run from 01 to 20. Exercise both the shipped roster
  // and a stale duel snapshot on an unobstructed four-direction board.
  {
    const steps={
      U:'24323433121232333233',B:'34324554231435433334',
      A:'23234322213122233232',M:'44345444344234353443'
    };
    setup('union');
    Object.assign(state,{troops:[],mines:[],obstacles:[]});
    state.environment.rocks=[];
    for(const [prefix,row] of Object.entries(steps))for(const [i,digit] of [...row].entries()){
      const id=prefix+String(i+1).padStart(2,'0'),base=unitById(id),mov=Number(digit);
      assert.equal(base.mov,mov,id);
      state.eliteStats=[{[id]:{...base,mov:mov===1?5:1,rng:4,attack_type:base.rng>1?'근접':'원거리',hp:base.hp+10}}];
      const u=makeCaptain(id,0,1,1);
      state.captains=[u];
      assert.equal(u.hp,base.hp+10,id);
      assert.equal(FieldAbilities.stat(u,'mov'),mov,id);
      assert.equal(u.rng,base.rng,id);
      assert.equal(u.attack_type,base.rng>1?'원거리':'근접',id);
      const routes=movementRoutes(u);
      for(let y=0;y<8;y++)for(let x=0;x<8;x++){
        const d=Math.abs(x-u.x)+Math.abs(y-u.y);
        assert.equal(routes.get(cellKey({x,y}))?.length,d<=mov?d:undefined,id+' '+x+','+y);
      }
      assert.ok(!planMove(u,{x:2+mov,y:1}),id);
      assert.ok(planMove(u,{x:1+mov,y:1}),id);
      assert.equal(motionPlan(u).budget,mov,id);
    }
  }
  // Confirm the published ranges, including upgrades, preview, orders and impact.
  {
    const two=new Set(['U04','U10','U11','U13','U14','U15','U17',
      'B10','B11','B18','B19','A03','A10','A13','A14','A15','A17','A19','A20','M13']);
    const three=new Set(['U09','U12','B09','A09','A12','M12']);
    assert.equal(UNITS.length,80);
    setup('union');
    Object.assign(state,{troops:[],mines:[],obstacles:[]});
    state.environment.rocks=[];
    for(const base of UNITS){
      const id=base.id,range=three.has(id)?3:two.has(id)?2:1;
      assert.equal(base.rng,range,id);
      assert.equal(base.role==='저격',three.has(id),id);
      if(three.has(id))assert.equal(RolePassives.get(base.role).id,'ricochet',id);
      const type=range===1?'근접':'원거리';
      assert.equal(base.attack_type,type,id);
      state.eliteStats=[{[id]:{...base,hp:base.hp+10,role:'화력',rng:4,attack_type:range===1?'사격':'근접'}}];
      const u=makeCaptain(id,0,3,3),target=makeCaptain('U01',1,3+range,3);
      state.captains=[u,target];
      assert.equal(u.hp,base.hp+10);
      assert.equal(u.attack_type,type,id);
      assert.equal(u.role,base.role,id);
      assert.equal(FieldAbilities.stat(u,'rng'),range,id);
      const outside={x:4+range,y:3},cells=attackPreview(u).cells;
      assert.ok(cells.some(p=>cellKey(p)===cellKey(target)),id);
      assert.ok(!cells.some(p=>cellKey(p)===cellKey(outside)),id);
      assert.equal(cells.some(p=>p.x===4&&p.y===4),range<3,id);
      assert.ok(!planAttack(u,outside),id);
      assert.equal(resolveTile(u,{to:outside}).result,'spent',id);
      assert.ok(planAttack(u,target,target),id);
      assert.equal(resolveTile(u).result,'hit',id);
      if(three.has(id)){
        // Insert both kinds of cover after planning. Only the rear unit is hit.
        const front=makeCaptain('U01',1,5,3);
        state.captains.push(front);state.obstacles=[[4,3]];
        assert.ok(!lineOfSight(u,target)&&attackPreview(u).cells.some(p=>!dist(p,target)),id);
        assert.ok(canReserveAttack(u,u,target,false),id);
        const outcome=resolveTile(u),hits=[];
        assert.equal(outcome.result,'hit',id);
        orderedStrike(u,outcome,u.order.to,hits,10);
        assert.equal(hits.length,1,id);
        assert.ok(hits[0].bypass&&hits[0].target===target,id);
        settleHits(hits);
        assert.ok(target.curhp<target.hp&&front.curhp===front.hp&&shots.at(-1).bypass,id);
        assert.deepEqual(state.obstacles,[[4,3]]);
        state.obstacles=[];
      }
    }
  }
  // Cancel only the invalid suffix. An earlier attack, a valid forecast and
  // unrelated skills retain their original targets and queue positions.
  function orderFixture(id='U04',x=2,y=3){
    setup(unitById(id).faction);
    const u=makeCaptain(id,0,x,y),v=makeCaptain('U01',1,5,3);
    Object.assign(state,{captains:[u,v],troops:[],mines:[],obstacles:[]});
    state.environment.rocks=[];
    return [u,v];
  }
  {
    const [u,v]=orderFixture();
    assert.ok(planMove(u,{x:3,y:3})&&planAttack(u,v,v));
    assert.deepEqual(cancelCommand(u,'move'),['attack']);
    assert.ok(!hasFieldOrder(u)&&!u.order&&!u.commands.length);
    phaseAction();
    assert.ok(!u.commands.length&&!u.order);
  }
  {
    const [u]=orderFixture(),to={x:4,y:4};
    assert.ok(planMove(u,{x:3,y:3})&&planAttack(u,to));
    const original=u.order;
    cancelCommand(u,'move');
    assert.ok(u.order===original&&!u.order.occupied&&!dist(u.order.expected,u)&&!dist(u.order.to,to));
    assert.ok(planMove(u,{x:1,y:3}));
    cancelCommand(u,'move');
    assert.deepEqual(u.commands,['attack']);
    assert.equal(u.order,original);
  }
  {
    const [u]=orderFixture();
    state.obstacles=[[3,3],[4,3]];state.environment.rocks=[{x:3,y:3},{x:4,y:3}];
    assert.ok(planMove(u,{x:3,y:4})&&planAttack(u,{x:4,y:3}));
    assert.equal(u.order.structure,'rock');
    assert.deepEqual(cancelCommand(u,'move'),['attack']); // sight blocked
  }
  {
    const [u]=orderFixture('U04',3,7);
    assert.ok(planMove(u,{x:3,y:6})&&planAttack(u,{x:4,y:6}));
    assert.deepEqual(cancelCommand(u,'move'),['attack']); // home berth
  }
  {
    const [u,v]=orderFixture('U10');
    u.activeSkills=['C03','C09'];
    assert.ok(FieldAbilities.playerSkill(0,u,{x:3,y:3},'C03')&&planAttack(u,v,v));
    assert.deepEqual(cancelCommand(u,'skill/C03'),['attack']);
    assert.ok(!hasFieldOrder(u)&&!u.pursuitMark);
    assert.ok(planMove(u,{x:3,y:3})&&FieldAbilities.playerSkill(0,u,{x:3,y:4},'C03')&&planAttack(u,v,v));
    assert.deepEqual(cancelCommand(u,'move'),['skill/C03','attack']);
    assert.ok(!hasFieldOrder(u)&&!u.skillTargets['skill/C03']);
    assert.ok(FieldAbilities.playerSkill(0,u,{x:4,y:3},'C03')&&planMove(u,{x:4,y:4})&&planAttack(u,v,v));
    assert.deepEqual(cancelCommand(u,'skill/C03'),['move','attack']);
    assert.ok(!u.route.length&&!hasFieldOrder(u));
  }
  {
    const [u,v]=orderFixture('M05'),landing={x:4,y:3};
    u.activeSkills=['FM02','C09'];
    Succession.mark(makeCaptain('M02',0,1,2),landing,0);
    assert.ok(FieldAbilities.playerSkill(0,u,landing,'FM02')&&planAttack(u,v,v));
    assert.deepEqual(cancelCommand(u,'skill/FM02'),['attack']);
    assert.ok(!hasFieldOrder(u));
  }
  {
    const [u,v]=orderFixture('A11'),ally=makeCaptain('A02',0,4,3);
    u.activeSkills=['SA02','C07','C09'];
    state.captains.push(ally);
    assert.ok(FieldAbilities.playerSkill(0,u,ally,'SA02')&&planAttack(u,v,v));
    assert.ok(FieldAbilities.playerSkill(0,u,u,'C07'));
    assert.deepEqual(cancelCommand(u,'skill/SA02'),['attack']);
    assert.deepEqual(u.commands,['skill/C07']);
    assert.equal(u.skillTargets['skill/C07'],u);
  }
  // One hull, four off-board cells. Exercise both sides and every basic weapon footprint.
  for(const site of [0,1,2,3])for(const side of [0,1]){
    const roster=setup('union'),u=roster.find(c=>c.side===side),foe=1-side;
    state.site[foe]=site;state.site[side]=(site+2)%4;
    Object.assign(state,{captains:[u],troops:[],mines:[],obstacles:[]});
    const dock=border(site);
    assert.equal(dock.length,4);
    const outward={x:site===1?1:site===3?-1:0,y:site===0?1:site===2?-1:0};
    const beyond=p=>({x:p.x+outward.x,y:p.y+outward.y});
    state.wallCells=new Set();state.environment.rocks=[];
    const hull=dock.map(beyond);
    for(const range of [1,2,3]){
      u.rng=range;
      for(let y=0;y<8;y++)for(let x=0;x<8;x++){
        const expected=hull.some(p=>Math.max(Math.abs(p.x-x),Math.abs(p.y-y))<=range&&
          (range<3||p.x===x||p.y===y));
        const aim=carrierAim(u,foe,{x,y});
        assert.equal(!!aim,expected,[side,site,x,y,range].join('/'));
        if(aim)assert.ok(hull.some(p=>!dist(aim,p))&&!valid(aim.x,aim.y));
      }
    }
    const inside=dock[1],outside={x:inside.x-outward.x,y:inside.y-outward.y};
    Object.assign(u,outside,{rng:2,role:'화력'});
    assert.ok(planAttack(u,inside));assert.notEqual(u.order.structure,'carrier');
    cancelCommand(u,'attack');
    assert.ok(!planAttack(u,beyond(inside)));
    assert.ok(planHullAttack(u));assert.deepEqual(u.order.to,beyond(inside));
    assert.equal(resolveTile(u).hull,foe);
    state.obstacles=dock.map(p=>[p.x,p.y]);
    assert.equal(resolveTile(u).result,'spent');
    damageCarrier(u,foe,44);assert.equal(state.carrierHP[foe],800);
    state.obstacles=[];
    Object.assign(u,{rng:3});
    state.captains.push({...inside,side:foe,live:true,id:'screen'});
    assert.equal(resolveTile(u).result,'spent');
    u.role='저격';assert.equal(resolveTile(u).hull,foe);
    state.captains.pop();cancelCommand(u,'attack');
    Object.assign(u,{rng:1,role:'돌격'});
    assert.ok(!planHullAttack(u));
    damageCarrier(u,foe,44);assert.equal(state.carrierHP[foe],800);
    assert.ok(planMove(u,inside));assert.ok(planHullAttack(u));
    assert.deepEqual(cancelCommand(u,'move'),['attack']);
    assert.ok(planMove(u,inside)&&planHullAttack(u));
    assert.equal(resolveTile(u).result,'spent'); // Occupancy blocked the first step.
    Object.assign(u,inside);assert.equal(resolveTile(u).hull,foe);
    assert.equal(carrierAim(u,side,u),null);
    state.voyages[foe]={at:state.elapsed};
    assert.equal(resolveTile(u).result,'spent');delete state.voyages[foe];
    state.site[foe]=(site+1)%4;
    assert.equal(resolveTile(u).result,'spent');
    state.site[foe]=site;
    Object.assign(u,{commands:['attack'],actionIndex:0,actionAt:0,shotsFired:0,attackClosed:false});
    Object.assign(u.order,{budget:3,remaining:3});
    Object.assign(state,{phase:'action',time:0});
    advanceQueuedCommand(u,[],[],[]);
    const after=state.carrierHP[foe];assert.ok(after<800);
    Object.assign(u,outside);state.time=4;
    advanceQueuedCommand(u,[],[],[]);
    assert.ok(u.attackClosed);assert.equal(u.order.remaining,0);
    assert.equal(u.feedback?.text,undefined);assert.equal(state.carrierHP[foe],after);
  }
  {
    const [u]=setup('union');
    assert.ok(state.carrierHP.every(h=>h===800));
    const stock=state.corium[1];
    Object.assign(u,border(state.site[1])[0]);
    damageCarrier(u,1,109);damageCarrier(u,1,22);
    assert.equal(state.carrierHP[1],669);assert.equal(state.corium[1],stock);
    assert.equal(state.hullHits[1].lost,0);
    const a=activeTroops(0).find(t=>t.foreman),b=activeTroops(1).find(t=>!t.foreman);
    state.mines=[];state.obstacles=[];
    Object.assign(a,{x:2,y:3});Object.assign(b,{x:3,y:3});Object.assign(u,{x:4,y:3});
    const hits=[];
    troopAttack(a,b,hits);troopAttack(b,a,hits);troopAttack(b,u,hits);
    assert.equal(hits.length,2);settleHits(hits);
    assert.ok(b.hp<b.maxhp&&a.hp<a.maxhp);
    const chief=activeTroops(1).find(t=>t.foreman);
    Object.assign(chief,{x:4,y:4});strikeTrooper(u,chief,9999);
    assert.equal(chief.hp,0);assert.equal(state.corium[1],stock);
    const replacements=activeTroops(1).filter(t=>t.foreman);
    assert.equal(replacements.length,1);assert.ok(inHomeBerth(replacements[0]));
  }
  {
    setup('union');
    const a=activeTroops(0).find(t=>t.foreman);
    const start=cellKey(a);
    troopStep(a,.72,[],[]);assert.equal(cellKey(a),start);
    troopStep(a,.72,[],[]);assert.notEqual(cellKey(a),start);near(a.stepDuration,1.44);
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

// Exercise the actual HUD clock expressions with no renderer or animation state.
const hud=read('territos/v17/tactics.js');
const clockLines=['executing','windowSeconds','left','remaining','live','clock','phaseName'].map(name=>{
  const line=hud.slice(hud.indexOf('function updateHUD(){')).split('\n').find(s=>s.startsWith('  const '+name+'='));
  assert.ok(line,name);
  return line;
});
function readClock(command,time,guard=0,energy=false){
  return vm.runInNewContext(clockLines.join('\n')+'\nphaseName+" "+clock',{
    action:true,EnergyHUD:{active:()=>energy},CFG:{command:30,action:30},currentCommand:()=>command,padded:n=>String(n).padStart(2,'0'),
    state:{time,captains:[{live:true}],responseWindow:guard?0:3,actionMinimum:guard}
  });
}
for(const command of ['move','attack','guard',null]){
  assert.equal(readClock(command,0,0,true),'액션 00:30');
  assert.equal(readClock(command,10.5,10,true),'액션 00:20');
  assert.equal(readClock(command,29.95,0,true),'액션 00:01');
}
assert.equal(readClock('attack',1.5),'액션 진행 중');
assert.equal(readClock('attack',3.1),'액션 진행 중');
assert.equal(readClock(null,1.5),'스킬 대응 00:02');
assert.equal(readClock('guard',1.5,10),'경계 00:09');
console.log('PASS · 80 elites, captain rules, AI, allied crossings and yielding, interrupted volleys, R05 B12 and HUD timing');
