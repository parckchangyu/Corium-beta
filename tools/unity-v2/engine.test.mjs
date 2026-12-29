// Run with node --test engine.test.mjs after generating CoriumGame.js.
// CORIUM_JS and CORIUM_WORKER optionally point to files outside this folder.
import assert from 'node:assert/strict';
import test from 'node:test';
import {readCampaign} from './generate.mjs';
import {existsSync,readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {pathToFileURL} from 'node:url';

const here=name=>new URL(name,import.meta.url);
const script=process.env.CORIUM_JS?pathToFileURL(process.env.CORIUM_JS):here('../../unity/Corium/Assets/WebGLTemplates/Corium/CoriumGame.js');
const worker=process.env.CORIUM_WORKER||here('reference.js');
const code=readFileSync(script,'utf8');
const before=Math.random;
await import(script.href);
const game=globalThis.CoriumGame;
const lobby=JSON.parse(game.Lobby());
const launch=opts=>JSON.parse(game.Start(JSON.stringify(opts)));
const send=op=>game.Order(JSON.stringify(op));
const snap=()=>JSON.parse(game.Snapshot());
const config={faction:'union',stage:1,seed:25};

test('Public API is self-contained, with four rosters of 20 and five unique starters per side',()=>{
  const globals={};
  runInNewContext(code,globals,{contextCodeGeneration:{strings:false,wasm:false}});
  assert.deepEqual(Object.keys(globals),['CoriumGame']);
  assert.deepEqual(Object.keys(game),['Start','Tick','Order','Snapshot','Preview','Lobby']);
  assert.equal(lobby.goal,8000);assert.equal(lobby.units.length,80);
  assert.equal(new Set(lobby.units.map(u=>u.id)).size,80);
  assert.equal(lobby.starters.length,4);
  for(const {faction,ids} of lobby.starters){
    const all=lobby.units.filter(u=>u.faction===faction);
    assert.equal(all.length,20);assert.ok(all.every(u=>u.skills.length&&u.hp>0&&u.atk>0&&Number.isInteger(u.cost)));
    assert.equal(new Set(ids).size,5);
    assert.ok(ids.every(id=>all.some(u=>u.id===id)));
    const custom=all.slice(-5).map(u=>u.id),first=launch({faction,squad:custom});
    assert.ok(first.hand.every(id=>custom.includes(id)));
    assert.equal(first.houses[0].faction,faction);
  }
  assert.equal(Math.random,before);
});

test('Input rejection, carrier orders, single / repeated deployments and voluntary retreat',()=>{
  const f=launch(config);
  assert.equal(f.winner,-1);
  assert.equal(f.hand.length,2);
  assert.equal(f.actors.length,2);
  assert.ok(f.actors.every(t=>t.id===''&&t.role==='mining'&&t.members.length===3));
  assert.equal(game.Order('invalid'),false);
  assert.equal(send({type:'deploy',id:f.hand[0],x:-5,y:0}),false);
  assert.equal(send({type:'sail',index:f.houses[1].site}),false);
  assert.ok(send({type:'sail',index:(f.houses[0].site+1)%4}));
  assert.equal(snap().houses[0].berth,(f.houses[0].site+1)%4);
  assert.ok(send({type:'cancel',key:'sail'}));
  assert.equal(snap().houses[0].berth,-1);
  assert.ok(send({type:'shuffle'}));
  assert.ok(snap().hand.every(id=>!f.hand.includes(id)));
  assert.equal(snap().houses[0].ore,200);
  const {hand:[id]}=launch(config);
  assert.ok(send({type:'deploy',id,x:-1,y:-1}));
  assert.equal(send({type:'deploy',id}),false);
  assert.equal(send({type:'guard',id}),false);
  assert.ok(send({type:'withdraw',id}));
  assert.equal(send({type:'deploy',id}),false);
  assert.ok(snap().actors.some(a=>a.id===id&&a.motion==='retreat'));
  game.Tick(60.05);
  // The card is available next round, but the original fee still applies.
  assert.ok(snap().hand.includes(id));
  assert.equal(send({type:'deploy',id}),false);
  game.Tick(12);
  assert.ok(send({type:'deploy',id}));
});

test('Planning overlays show reachable tiles, preserve orders and exclude mirrored enemies',()=>{
  for(const faction of lobby.factions)for(let stage=1;stage<=20;stage++){
    const f=launch({faction,stage,seed:1});
    assert.notEqual(f.houses[0].faction,f.houses[1].faction);
  }
  const {hand:[id]}=launch(config);
  assert.ok(send({type:'deploy',id}));
  const before=snap(),first=JSON.parse(game.Preview(id));
  const live=before.actors.find(a=>a.id===id);
  assert.ok(live.atk>0&&live.mov>0&&live.rng>0&&Number.isInteger(live.defense));
  assert.deepEqual(snap(),before);
  assert.ok(first.move.some(p=>p.x===4&&p.y===1));
  assert.equal(first.attack.length,0);
  assert.ok(send({type:'move',id,x:4,y:1}));
  assert.deepEqual(JSON.parse(game.Preview(id)).path.at(-1),{x:4,y:1});
  assert.ok(send({type:'ready'}));
  assert.equal(JSON.parse(game.Preview(id)).move.length,0);
  game.Tick(35);
  const shots=JSON.parse(game.Preview(id)).attack;
  assert.ok(shots.length);
  assert.ok(send({type:'attack',id,...shots[0]}));
  assert.deepEqual(JSON.parse(game.Preview(id)).path,[shots[0]]);
});

test('Orders keep native phases and let an elite react during action, without a UI clock',()=>{
  const {hand:[id]}=launch(config);
  assert.ok(send({type:'deploy',id}));
  assert.ok(send({type:'move',id,x:4,y:1}));
  assert.ok(send({type:'cancel',id,key:'move'}));
  assert.ok(send({type:'move',id,x:4,y:1}));
  assert.ok(send({type:'ready'}));
  assert.equal(send({type:'move',id,x:4,y:2}),false);
  game.Tick(4.2);
  const walk=snap().actors.find(t=>t.id===id);
  assert.ok(walk.moving&&walk.step>0&&walk.step<1&&walk.y>0&&walk.y<1&&walk.cy===1);
  assert.ok(!send({type:'ready'}));
  assert.equal(snap().phase,'action');
  game.Tick(3);
  assert.ok(send({type:'skill',skill:'evade',id}));
  assert.ok(!send({type:'evade',id}));
  assert.equal(snap().actors.find(t=>t.id===id).motion,'dodge');
  game.Tick(27);
  assert.equal(snap().phase,'command');
  assert.ok(send({type:'guard',id}));
  const u=snap().actors.find(t=>t.id===id);
  assert.ok(u.commands.includes('guard'));
  assert.ok(send({type:'cancel',id,key:'guard'}));
  assert.ok(send({type:'attack',id,x:u.cx,y:u.cy+1}));
});

test('The Unity build uses the web troop engine for both hosts',()=>{
  const core=readFileSync(here('../lab/beta/trooper/core-runtime.js'),'utf8');
  assert.ok(code.includes(core));
  if(!process.env.CORIUM_JS)
    assert.equal(readFileSync(here('../../unity/Corium/Assets/Resources/Corium/Rules.txt'),'utf8'),code);
});

test('Only miners accept mine targets. All seven roles retain upgrades and reinforcement limits',()=>{
  for(const {role} of launch(config).corps){
    const p=launch(config).corps.find(r=>r.role===role);
    const cmd=(action,more={})=>send({type:'corps',action,role,...more});
    const before=snap();
    for(const index of [3,4,5])assert.equal(cmd('target',{index,on:true}),false);
    assert.equal(cmd('target',{index:0,on:true}),role==='mining');
    if(role!=='mining')assert.deepEqual(snap(),before);
    assert.ok(cmd('cap'));
    assert.ok(cmd('buy'));
    assert.equal(cmd('recall'),false);
    const f=snap(),r=f.corps.find(u=>u.role===role);
    assert.equal(r.count,role==='mining'?2:1);
    assert.equal(r.cap,3);
    if(role==='mining')assert.equal(r.assigned.reduce((x,y)=>x+y),r.count);
    else{
      for(let i=0;i<=f.mines.length;i++)
        assert.equal(cmd('target',{index:i,on:!r.targets[i]}),false);
      assert.deepEqual(snap(),f);
    }
    assert.equal(f.houses[0].ore,200-p.capCost-p.cost);
    game.Tick(60.05);
    assert.ok(cmd('tier'));
    assert.ok(snap().actors.filter(t=>!t.side&&t.role===role).every(t=>t.tier===2&&t.members.length===2));
  }
});

test('All six combat roles enter a fight on their own with every mine order disabled',()=>{
  const roles=launch(config).corps.map(c=>c.role).filter(r=>r!=='mining');
  assert.equal(roles.length,6);
  for(const role of roles){
    const f=launch(config);
    f.corps[0].targets.forEach((selected,index)=>{
      if(selected)assert.ok(send({type:'corps',role:'mining',action:'target',index,on:false}));
    });
    assert.ok(send({type:'corps',role,action:'buy'}));
    const own=s=>s.actors.find(a=>!a.side&&a.role===role);
    const start=own(snap());
    let hit;
    for(let n=0;n<30&&!hit;n++){
      game.Tick(1);
      const s=snap(),t=own(s);
      assert.ok(s.corps[0].targets.every(on=>!on));
      assert.ok(s.actors.find(a=>!a.side&&a.role==='mining').attackAt<0);
      if(t?.attackAt>0)hit=t;
    }
    assert.ok(hit,role+' never attacked');
    assert.notDeepEqual([hit.cx,hit.cy],[start.cx,start.cy]);
  }
});

test('Restart, fixed-step frame partition and frequent snapshots preserve replay',()=>{
  function play(chunk){
    const f=launch(config);
    const id=f.hand[0];
    assert.ok(send({type:'deploy',id}));
    assert.ok(send({type:'move',id,x:4,y:2}));
    if(chunk)for(let i=0;i<1440;i++){game.Tick(1/12);game.Snapshot()}
    else game.Tick(120);
    return snap();
  }
  assert.deepEqual(play(true),play(false));
});

test('Carrier stays off-board throughout the 1.2-second transit to its next site',()=>{
  const f=launch(config);
  const site=(f.houses[0].site+1)%4;
  assert.ok(send({type:'sail',index:site}));
  game.Tick(30);
  for(let i=0;i<24;i++){
    game.Tick(.05);
    const h=snap().houses[0];
    assert.equal(h.site,site);
    assert.ok(Math.max(Math.abs(h.x-4.5),Math.abs(h.y-4.5))>5);
  }
  assert.equal(snap().houses[0].x,-1);
});

test('An elite death is visible for 1.2 seconds and cannot be redeployed even next round',()=>{
  // Use a three-deposit operation where cash still covers the 200 ore redeploy.
  const f=launch({...config,stage:4}),id='U10';
  assert.ok(f.hand.includes(id)&&send({type:'deploy',id}));
  const own=u=>!u.side&&u.id===id;
  // The opposing patrol now decides when this encounter happens. Follow the
  // actual death event and check both edges of the 1.2 s animation window.
  let s=snap(),previousRound=s.round;
  for(let i=0;i<1200&&s.winner<0&&s.actors.find(own)?.hp>0;i++){
    previousRound=s.round;
    game.Tick(1);s=snap();
  }
  const fallen=s.actors.find(own);
  assert.equal(fallen?.hp,0);assert.equal(fallen.motion,'death');
  assert.ok(fallen.deathAt>s.time-1.01&&fallen.deathAt<=s.time+.001);
  game.Tick(fallen.deathAt+1.15-s.time);
  assert.equal(snap().actors.find(own)?.motion,'death');
  game.Tick(.1);s=snap();
  assert.ok(!s.actors.some(own));
  for(let i=0;i<2&&s.round===previousRound&&s.winner<0;i++){
    game.Tick(s.left+.05);s=snap();
  }
  assert.equal(s.phase,'command');assert.ok(s.round>previousRound);
  assert.ok(snap().houses[0].ore>200&&!snap().actors.some(own)&&!snap().hand.includes(id));
  assert.equal(send({type:'deploy',id}),false);
});

test('Captain special unlocks in round 11, supports a cancel and spends exactly once',()=>{
  const id='U01',command={type:'ultimate',id,x:3,y:3};
  launch(config);assert.ok(send({type:'deploy',id}));
  assert.equal(send(command),false);
  // An unattended carrier can now fall before R11. Keep two escorts in
  // service with normal purchases and no manual combat destinations.
  game.Tick(60.05);
  for(let round=2;round<11;round++){
    assert.equal(snap().round,round);
    assert.equal(send(command),false);
    for(const role of ['guard','sniper']){
      const f=snap(),r=f.corps.find(t=>t.role===role);
      if(!r.count&&f.houses[0].ore>=r.cost)assert.ok(send({type:'corps',role,action:'buy'}));
    }
    game.Tick(60);
  }
  assert.equal(snap().round,11);assert.ok(send(command));
  assert.ok(send({type:'cancel',id,key:'ultimate'}));
  assert.ok(send(command));
  game.Tick(30.1);
  assert.equal(snap().phase,'action');assert.equal(send(command),false);
  assert.equal(snap().actors.find(u=>u.id===id).skills.find(s=>s.id==='ultimate').cooldown,-1);
});

test('All 20 regional campaigns reach an actual result with an active enemy',()=>{
  const reasons={};
  for(let stage=1;stage<=20;stage++){
    const f=launch({faction:lobby.factions[(stage-1)%4],seed:60500+stage,stage});
    assert.equal(f.stage,stage);
    assert.equal(f.workFaces.length,4);
    assert.equal(f.mines.length,3);assert.equal(f.corps.length,7);
    assert.ok(f.houses.every(h=>[h.x,h.y].some(v=>v===-1||v===10)));
    assert.ok(f.workFaces.every(p=>p.x>=0&&p.x<10&&p.y>=0&&p.y<10));
    assert.ok(send({type:'corps',role:'guard',action:'buy'}));
    game.Tick(92);
    const m=snap();assert.ok(m.houses[1].ore!==200||m.actors.some(t=>t.side===1&&t.serial>0));
    game.Tick(4550);
    const r=snap();assert.ok(r.round<=50&&r.phase==='ended'&&r.winner>=0&&r.winner<=2);
    assert.ok(r.reason.length);
    reasons[r.reason]=(reasons[r.reason]||0)+1;
    assert.equal(send({type:'shuffle'}),false);
    game.Tick(5);
    assert.deepEqual(snap(),r);
  }
  console.log('20 campaigns',reasons);
});

// Run the full worker in a separate realm with its original study shims.
// Compare the same seed, campaign deck, commands and complete ledger.
test('Direct campaign worker agrees at completion in each region',{skip:!existsSync(worker)},async()=>{
  const missions=JSON.parse(readFileSync(here('missions.json'),'utf8'));
  const ref=runInNewContext(await readCampaign(worker)+`
    ;({stage:map,faction,seed,enemyDeck})=>{
      stage=map;prefFaction=faction;deck=SQUAD_STARTERS[faction].slice();
      mute=true;Math.random=seeded(seed);
      start({mode:'campaign',campaignDifficulty:true,campaignMission:true,
        teams:[faction,campaignFaction(map)],skillSides:[1],enemyDeck,environmentSeed:seed,
        deckRandom:[seeded(seed+1),seeded(seed+2)]});
      TrooperCorps.apply(0,'guard','buy');
      for(let n=0;n<91000&&state.winner===null;n++)tick(BATTLE_STEP);
      return JSON.stringify([state.winner,state.endReason,state.round,state.corium,state.carrierHP]);
    }`,{self:{},setTimeout(){},clearTimeout(){},performance:{now:()=>0}});
  for(const [i,stage] of [1,8,12,20].entries()){
    const opts={stage,faction:lobby.factions[i],seed:60500+stage};
    const f=launch(opts);
    assert.ok(send({type:'corps',role:'guard',action:'buy'}));
    game.Tick(4550);
    const r=snap();
    const original=ref({...opts,enemyDeck:missions[f.houses[1].faction][stage-1].split(' ')});
    assert.deepEqual([r.winner,r.reason,r.round,r.houses.map(h=>h.ore),r.houses.map(h=>h.hp)],JSON.parse(original));
  }
});

test('The opening lesson is affordable and playable for every faction on all 20 maps',()=>{
  for(const faction of lobby.factions)for(let stage=1;stage<=20;stage++){
    launch({faction,stage,seed:stage+2000});
    const order=(role,action,more={})=>send({type:'corps',role,action,...more});
    assert.ok(order('mining','cap')&&order('mining','buy'));
    const t=snap().corps[0].targets;
    const index=t.slice(0,3).findIndex(x=>!x);assert.ok(index>=0);
    assert.ok(order('mining','target',{index,on:true}));
    assert.ok(order('guard','buy'));
    // Real enemies can kill a mining squad before the first command phase ends.
    const f=snap();
    assert.equal(f.corps[0].count,2);assert.equal(f.corps[1].count,1);
    assert.equal(f.corps[0].assigned.reduce((n,a)=>n+a,0),2);
    assert.equal(f.corps[0].assigned[index],1);
    assert.ok(send({type:'ready'}));
    game.Tick(6);
    assert.equal(snap().phase,'action');
  }
});
