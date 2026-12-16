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
  {
    const base=unitById('U01'),snapshot={...base,hp:572,atk:111,defense:.34,promoted:true};
    const [u,,w]=setup('union','union',[],[{U01:snapshot}]);
    assert.ok(u.id===w.id&&u.id===base.id);
    assert.ok(u.curhp===572&&u.hp===572&&u.atk===111&&u.defense===.34&&u.promoted);
    assert.ok(w.curhp===base.hp&&w.hp===440&&w.atk===85&&w.defense===.31&&!w.promoted);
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
  assert.deepEqual(['hit','predicted','graze','evade','blocked','miss','outside'].map(k=>tacticalLabel[k]),
    ['타격','적중','스침','회피','차단','불발','불발']);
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
    if(range===3)b.x-=2; // Stay on the straight firing line.
    else {b.x--;b.y++}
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
    b.x++; // The last strike can graze the original target again.
    tick(7.9);assert.equal(a.windup.tx,b.x);assert.equal(a.windup.ty,b.y);
    const [last]=tick(8);assert.equal(last.result,'graze');near(last.damage,first.damage/2);
    assert.equal(a.order.remaining,0);
    delete globalThis.CoriumThree;
  }
  for(const result of ['graze','evade']){
    const {a,b,strike,move}=duel();
    const first=strike()[0];assert.equal(first.result,'hit');
    b.y=4;if(result==='evade')b.x=3;
    const before=b.curhp;
    strike();
    assert.equal(a.order.result,result);assert.equal(a.order.remaining,3);
    near(before-b.curhp,result==='evade'?0:first.damage/2);
    const at=a.actionAt;
    assert.ok(move(result==='evade'?3:4,3));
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
    assert.ok(move(2,4,'C09'));assert.equal(strike()[0].result,'hit');
  }
  for(const end of [[2,5],[2,3]]){
    const {a,b,strike,move}=duel();
    b.x=3;b.y=4;strike();assert.equal(a.order.result,'evade');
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
  for(const cause of ['block','range','empty']){
    const {a,b,strike,move}=duel();
    if(cause==='block')state.obstacles=[[3,3]];
    if(cause==='range')b.x=5;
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
      A01:{atk:90,hp:656},
      A02:{atk:97,hp:529},
      A03:{atk:127,hp:606},
      A04:{atk:109,hp:547},
      A05:{cost:270,atk:117},
      A06:{atk:135,hp:445},
      A07:{atk:146,hp:482},
      A08:{atk:122,hp:464},
      A09:{atk:157,hp:339},
      A10:{atk:183,hp:485},
      A11:{atk:139,hp:336},
      A12:{atk:171,hp:382},
      A13:{atk:116,hp:413},
      A14:{atk:110,hp:370},
      A15:{atk:123,hp:490},
      A16:{atk:118,hp:332},
      A17:{atk:90,hp:369},
      A18:{atk:89,hp:538},
      A19:{atk:100,hp:351},
      A20:{atk:117,hp:457},
      B02:{atk:112,hp:252},
      B03:{atk:127,hp:257},
      B05:{atk:125,hp:218,cost:220},
      B06:{atk:128,hp:203},
      B07:{atk:125,hp:215},
      B08:{atk:128,hp:224,cost:200},
      B10:{atk:133,hp:201,cost:185},
      B11:{atk:153,hp:196},
      B12:{atk:126,hp:176,cost:215},
      B13:{atk:113,hp:240},
      B14:{atk:99,hp:186},
      B15:{atk:105,hp:204},
      B16:{atk:120,hp:174},
      B18:{atk:103,hp:209},
      B19:{atk:100,hp:189},
      B20:{atk:96,hp:237},
      M01:{atk:91,hp:323,cost:250},
      M02:{atk:98,hp:301,cost:235},
      M04:{atk:102,hp:274,cost:205},
      M05:{atk:110,hp:222,cost:265},
      M06:{atk:106,hp:210,cost:225},
      M07:{atk:111,hp:223,cost:245},
      M08:{atk:108,hp:192,cost:200},
      M09:{atk:103,hp:246,cost:270},
      M10:{atk:123,hp:218,cost:225},
      M11:{atk:100,hp:186,cost:185},
      M12:{atk:104,hp:186,cost:260},
      M13:{atk:111,hp:183,cost:220},
      M14:{atk:97,hp:250,cost:240},
      M15:{atk:95,hp:250,cost:240},
      M16:{atk:87,hp:203,cost:195},
      M17:{atk:98,hp:230,cost:220},
      M18:{atk:101,hp:229,cost:205},
      M19:{atk:86,hp:257,cost:235},
      M20:{atk:89,hp:219,cost:190},
      U01:{cost:215},
      U02:{cost:195,atk:92,hp:405},
      U03:{cost:185,atk:105,hp:433},
      U04:{cost:195,atk:103,hp:422},
      U06:{cost:145,atk:130,hp:250},
      U08:{cost:190,atk:120,hp:320},
      U10:{cost:200,atk:135,hp:318},
      U11:{cost:200,atk:183,hp:259},
      U12:{cost:205,atk:167,hp:260},
      U14:{cost:170,atk:107,hp:399},
      U15:{atk:99,hp:236},
      U17:{cost:140,atk:85,hp:269},
      U18:{cost:160,atk:99,hp:374},
      U19:{cost:140,atk:93,hp:317},
      U20:{cost:175,atk:114,hp:281}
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
      const type=range===1?'근접':'원거리';
      assert.equal(base.attack_type,type,id);
      state.eliteStats=[{[id]:{...base,hp:base.hp+10,rng:4,attack_type:range===1?'사격':'근접'}}];
      const u=makeCaptain(id,0,3,3),target=makeCaptain('U01',1,3+range,3);
      state.captains=[u,target];
      assert.equal(u.hp,base.hp+10);
      assert.equal(u.attack_type,type,id);
      assert.equal(FieldAbilities.stat(u,'rng'),range,id);
      const outside={x:4+range,y:3},cells=attackPreview(u).cells;
      assert.ok(cells.some(p=>cellKey(p)===cellKey(target)),id);
      assert.ok(!cells.some(p=>cellKey(p)===cellKey(outside)),id);
      assert.equal(cells.some(p=>p.x===4&&p.y===4),range<3,id);
      assert.ok(!planAttack(u,outside),id);
      assert.equal(resolveTile(u,{to:outside}).result,'outside',id);
      assert.ok(planAttack(u,target,target),id);
      assert.equal(resolveTile(u).result,'hit',id);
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
    Succession.mark(makeCaptain('M02',0,1,2),landing,0);
    assert.ok(FieldAbilities.playerSkill(0,u,landing,'FM02')&&planAttack(u,v,v));
    assert.deepEqual(cancelCommand(u,'skill/FM02'),['attack']);
    assert.ok(!hasFieldOrder(u));
  }
  {
    const [u,v]=orderFixture('A11'),ally=makeCaptain('A02',0,4,3);
    state.captains.push(ally);
    assert.ok(FieldAbilities.playerSkill(0,u,ally,'SA02')&&planAttack(u,v,v));
    assert.ok(FieldAbilities.playerSkill(0,u,u,'C07'));
    assert.deepEqual(cancelCommand(u,'skill/SA02'),['attack']);
    assert.deepEqual(u.commands,['skill/C07']);
    assert.equal(u.skillTargets['skill/C07'],u);
  }
  // Symmetric for both teams on all four sides, regardless of weapon range.
  for(const site of [0,1,2,3])for(const side of [0,1]){
    const roster=setup('union'),u=roster.find(c=>c.side===side),foe=1-side;
    state.site[foe]=site;state.site[side]=(site+2)%4;
    Object.assign(state,{captains:[u],troops:[],mines:[],obstacles:[]});
    const dock=border(site);
    assert.equal(dock.length,4);
    for(const range of [1,2,3,5]){
      u.rng=range;
      for(let y=0;y<8;y++)for(let x=0;x<8;x++){
        const expected=dock.some(p=>p.x===x&&p.y===y);
        assert.equal(!!carrierAim(u,foe,{x,y}),expected);
      }
    }
    const inside=dock[1],outside={x:inside.x,y:inside.y};
    if(site%2)outside.x=site===1?6:1;else outside.y=site===0?6:1;
    Object.assign(u,outside);
    assert.ok(!planHullAttack(u));
    damageCarrier(u,foe,44);assert.equal(state.carrierHP[foe],800);
    assert.ok(planMove(u,inside));assert.ok(planHullAttack(u));
    assert.deepEqual(cancelCommand(u,'move'),['attack']);
    assert.ok(planMove(u,inside)&&planHullAttack(u));
    assert.equal(resolveTile(u).result,'miss'); // Occupancy blocked the first step.
    Object.assign(u,inside);assert.equal(resolveTile(u).hull,foe);
    assert.equal(carrierAim(u,side,u),null);
    state.voyages[foe]={at:state.elapsed};
    assert.equal(resolveTile(u).result,'miss');delete state.voyages[foe];
    state.site[foe]=(site+1)%4;
    assert.equal(resolveTile(u).result,'miss');
    state.site[foe]=site;
    Object.assign(u,{commands:['attack'],actionIndex:0,actionAt:0,shotsFired:0,attackClosed:false});
    Object.assign(u.order,{budget:3,remaining:3});
    Object.assign(state,{phase:'action',time:0});
    advanceQueuedCommand(u,[],[],[]);
    const after=state.carrierHP[foe];assert.ok(after<800);
    Object.assign(u,outside);state.time=4;
    advanceQueuedCommand(u,[],[],[]);
    assert.ok(u.attackClosed);assert.equal(u.order.remaining,0);
    assert.equal(u.feedback.text,'불발');assert.equal(state.carrierHP[foe],after);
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
console.log('PASS · 80 elite movement and range checks, captain match rules, simultaneous actions, death, withdrawal, redeployment, expiry and AI');
