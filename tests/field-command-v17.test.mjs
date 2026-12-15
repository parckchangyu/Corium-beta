import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {adaptThreeStrike} from '../tools/art/three-strike.mjs';
import {selectEliteMotion} from '../dist/territos/v17/elite-motion-events.js';
import {groundHistory} from '../dist/territos/v17/field-weather.js';

const root=new URL('../dist/',import.meta.url);
const read=name=>readFileSync(new URL(name,root),'utf8');
const source=name=>read('territos/'+name);
function storage(entries={}) {
  const values=new Map(Object.entries(entries));
  return {getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)};
}
function engine(local=storage(),session=storage(),adapt=s=>s){
  const elements=new Map();
  const el=id=>{
    if(!elements.has(id))elements.set(id,{clientWidth:844,clientHeight:390,hidden:id==='battleTools',style:{},classList:{add(){},remove(){}},
      addEventListener(){},getContext:()=>({setTransform(){}})});
    return elements.get(id);
  };
  const ctx=vm.createContext({performance,atob,localStorage:local,sessionStorage:session,document:{getElementById:el,addEventListener(){}},
    window:{addEventListener(){}},devicePixelRatio:1,requestAnimationFrame(){},setTimeout(){}});
  for(const file of ['captains.js','factions/registry.js','factions/abilities.js','factions/actives.js','factions/roles.js','factions/union.js','factions/black_comet.js','factions/astra.js','v17/season.js','v17/rewards.js','v17/environment.js','v17/combat-art.js','v17/sound.js','battle-v15.js','legacy.js','commander.js'])vm.runInContext(file==='battle-v15.js'?adapt(source(file)):source(file),ctx);
  // Existing coordinate fixtures are explicitly pinned to A/C. Random-start
  // coverage below exercises all four real placements through the launch path.
  vm.runInContext('function updateHUD(){};function renderMenu(){};mute=true;const realInitialCarrierSites=initialCarrierSites;initialCarrierSites=scenario=>realInitialCarrierSites({...scenario,siteRandom:scenario?.siteRandom??(()=>0)});',ctx);
  return expr=>vm.runInContext(expr,ctx);
}
test('each v0.17 elite has a stable material token, new portrait and matching figure atlas',()=>{
  const units=vm.runInNewContext(source('captains.js')+';UNITS');
  const webp=path=>assert.equal(readFileSync(new URL(path,root)).toString('ascii',8,12),'WEBP');
  for(const u of units){webp('territos/v17/tokens/'+u.id+'.webp');webp('territos/v17/portraits/'+u.id+'.webp')}
  for(const f of ['union','black_comet','astra'])webp('territos/v17/tokens/'+f+'-back.webp');
  for(const prefix of ['U','B','A'])webp('territos/v17/figures/'+prefix+'.webp');
});
test('all twenty missions leave every mine reachable from each carrier dock',()=>{
  const run=engine();
  assert.equal(run('SECTORS.map(s=>s.stages.length).join("/")'),'5/5/5/5');
  for(let n=1;n<=20;n++){
    run('stage='+n+';start()');
    assert.ok(run('state.mines.every(([mx,my])=>[0,1,2,3].every(s=>border(s).every(p=>neighbors(mx,my).some(g=>valid(g.x,g.y)&&(dist(p,g)===0||shortest(p,g))))))'),'mission '+n);
    assert.equal(run('state.corium[1]'),run('state.corium[0]'));
  }
});
test('the last mission starts with both squads aboard and charges the regular deployment cost',()=>{
  const r=engine();r(`stage=20;start({enemyDeck:['A01','A02','A03','A04','A05','A06'],deckRandom:[()=>.999,()=>.999]});`);
  assert.equal(r('state.captains.length'),0);
  assert.equal(r('state.enemyHand.concat(state.enemyLibrary).length'),5);
  assert.ok(r("state.enemyHand.includes('A01')&&deployElite(1,'A01',border(state.site[1])[0])"));
  assert.equal(r('state.captains[0].hp'),480);
  assert.equal(r("state.corium[1]"),r("300-unitById('A01').cost"));
});
test('a resonant grove mine accelerates mining for either team only in its active round',()=>{
  const run=engine();run('stage=11;start()');
  for(const side of [0,1]){
    run('state.round=2;state.troops=[];state.mineSelection=[[true,true,true],[true,true,true]]');
    const delta=run('(()=>{const t={side:'+side+',hp:100,...state.mineFaces[state.environment.current][0],mine:state.environment.current,mode:"mining",progress:0,variant:0};troopStep(t,1);return t.progress})()');
    assert.equal(delta,2);
  }
  run('stage=6;start();state.troops=[];state.mineSelection[0].fill(true)');
  assert.equal(run('(()=>{const t={side:0,hp:100,...state.mineFaces[1][0],mine:1,mode:"mining",progress:0,variant:0};troopStep(t,1);return t.progress})()'),1);
});
test('pre-v17 session preserves a partial preset, currency and stage without requiring game login',()=>{
  const old={scheme:'pbkdf2',data:{faction:'astra',deck:['A12'],owned:{astra:['A12']},presets:{'astra|2':['A12']},stage:7,unlocked:8,activePreset:2,credits:0,sound:false}};
  const db=storage({corium_profiles_v15:JSON.stringify({pilot:old})});
  const run=engine(db,storage({corium_session_v15:'pilot'}));
  assert.equal(run('[activeProfile,stage,unlocked,deck.join(),activePreset,profileData.credits,sound].join("/")'),'pilot/11/13/A12/2/0/false');
  run('save()');assert.deepEqual(JSON.parse(db.getItem('corium_profiles_v15')).pilot.data.presets,old.data.presets);
});
test('opening a local command without a session leaves stored named profiles intact',()=>{
  const previous={scheme:'pbkdf2',hash:'fixture',data:{credits:42}};
  const db=storage({corium_profiles_v15:JSON.stringify({pilot:previous})});
  const run=engine(db);run('profileData.credits=0;save()');
  assert.deepEqual(JSON.parse(db.getItem('corium_profiles_v15')).pilot,previous);
  assert.equal(engine(db)('profileData.credits'),0);
});
test('duplicate deployment input cannot double-charge the same hand token',()=>{
  const run=engine();run("stage=1;start();state.hand=['U05'];state.corium[0]=1000");
  assert.equal(run("deployElite(0,'U05',{x:2,y:7})"),true);
  assert.equal(run("deployElite(0,'U05',{x:3,y:7})"),false);
  assert.equal(run('state.corium[0]'),1000-run("unitById('U05').cost"));
});

test('regional mechanics share the same haul value and return speed',()=>{
  const run=engine();
  for(const [n,load] of [[1,20],[6,20],[11,20],[16,20]]){
    run('stage='+n+';start();state.troops=[];state.mineSelection[0].fill(true);globalThis.hauler={side:0,hp:100,...state.mineFaces[0][0],mine:0,mode:"mining",progress:4.99,move:0,variant:0}');
    run('troopStep(hauler,.02)');assert.equal(run('hauler.carry'),load);
    run('troopStep(hauler,.75)');assert.equal(run('hauler.move===.75'),load===15);
  }
});

test('the beachhead opening hand includes a deployable elite when the deck has one',()=>{
  const run=engine();run('stage=1');
  for(let i=0;i<40;i++){
    run('start()');
    assert.ok(run('state.hand.some(id=>unitById(id).cost<=state.corium[0])'));
    assert.ok(run('state.enemyHand.some(id=>unitById(id).cost<=state.corium[1])'));
    assert.equal(run('new Set([...state.hand,...state.library]).size'),5);
  }
});

test('a visible battlefield recovers from a zero-size portrait layout without another resize event', () => {
  const run = engine();
  run(`start(); $('main').classList.contains = () => true;
    globalThis.LandscapeGate = {blocked: () => false};
    globalThis.paints = 0;
    globalThis.TerritosWorld = {render() { paints++; }};
    c.clientWidth = c.clientHeight = 0;
    frame(1000);`);
  assert.equal(run('paints'), 0);
  assert.equal(run('state.left'), 40);
  run('c.clientWidth = 844; c.clientHeight = 390; frame(1060)');
  assert.equal(run('[W,H,c.width,c.height,paints].join()'), '844,390,844,390,1');
  assert.ok(run('state.left < 40'));
  run('LandscapeGate.blocked = () => true; frame(2000)');
  const paused = run('state.left');
  run('frame(3000)');
  assert.equal(run('state.left'), paused);
  run('LandscapeGate.blocked = () => false; frame(3060)');
  assert.ok(run('state.left < ' + paused));
});

test('preset switching restores the exact formation across factions, reload and deployment', () => {
  const db = storage();
  const session = storage();
  const run = engine(db, session);
  run(`deck.reverse(); profileData.presets['astra|2'] = profileData.owned.astra.slice().reverse();
    selectPreset(2,'astra');`);
  const target = run('profileData.owned.astra.slice().reverse().slice(0,5).join()');
  assert.equal(run('deck.join()'), target);
  assert.equal(run('profileData.presets["union|1"].join()'), run('profileData.owned.union.slice(0,5).reverse().join()'));
  const loaded = engine(db, session);
  assert.equal(loaded('[prefFaction,activePreset,deck.join()].join("/")'), 'astra/2/' + target);
  loaded('start()');
  assert.equal(loaded('[...state.hand,...state.library].sort().join()'), target.split(',').sort().join());
});

test('the preset chooser distinguishes unsaved slots, stored empty decks and partial active decks', () => {
  const run = engine();
  run("deck = ['U04','U02']; profileData.presets['black_comet|3'] = [];");
  assert.equal(run("presetDeck('astra',2)"), null);
  run("selectPreset(3,'black_comet')");
  assert.equal(run('deck.length'), 0);
  assert.equal(run('canLaunch()'), false);
  run("selectPreset(1,'union')");
  assert.equal(run('deck.join()'), 'U04,U02');
  assert.equal(run("presetDeck('black_comet',3).length"), 0);
  assert.equal(run("presetDeck('astra',1).length"), 5);
});

function contestedRoute(run, attackingSide, phase, count = 1) {
  const x = attackingSide === 0 ? 2 : 3;
  const y = attackingSide === 0 ? 5 : 2;
  const blockerY = attackingSide === 0 ? 6 : 1;
  run(`start();state.mines=[[3,3],[4,2],[3,5]];state.obstacles=[];state.phase='${phase}';state.captains=[];state.troops=[];
    globalThis.blocker=makeCaptain('U01',${1-attackingSide},${x},${blockerY});
    state.captains.push(blocker);
    for (let i=0;i<${count};i++) {
      spawnTrooper(${attackingSide});
      Object.assign(state.troops.at(-1),{x:${x},y:${y},mode:'back',carry:10,move:.71});
    }
    globalThis.attackers=state.troops.slice();`);
}

test('troopers cannot damage elites in either phase or seat and loaded crew detours',()=>{
  for(const side of [0,1])for(const phase of ['command','action']){
    const r=engine();contestedRoute(r,side,phase,3);
    r('const origins=attackers.map(cellKey);tick(.05)');
    assert.ok(r('attackers.every((t,i)=>t.hp===t.maxhp&&t.carry===10&&cellKey(t)!==cellKey(blocker)&&cellKey(t)!==origins[i])&&!shots.some(s=>s.eliteId||s.counter)&&blocker.curhp===blocker.hp'));
  }
});

test('every direct and batched entry point rejects trooper-to-elite damage',()=>{
  for(const phase of ['command','action']){
    const r=engine();contestedRoute(r,1,phase);
    r("const t=attackers[0],hp=t.hp,before=blocker.curhp,land=new Map(),hits=[];contactElite(t,blocker,land,hits);resolveTrooperHits(new Map([[blocker,[t]]]),hits);troopAttack(t,blocker,hits);queueHit(hits,t,blocker,999,'rifle');normalImpact(t,blocker,999,hits,{});roleImpact(t,blocker,999,hits,{});settleHits([{source:t,target:blocker,damage:999,cue:'rifle'}])");
    assert.ok(r('!land.size&&!hits.length&&blocker.live&&blocker.curhp===before&&t.hp===hp&&!state.damageCues.has(blocker)&&!shots.some(s=>s.eliteId||s.counter)'));
  }
});

test('loaded crew cannot kill a one-HP elite even at maximum combat upgrade',()=>{
  const r=engine();contestedRoute(r,1,'action',3);
  r('state.upgrades[1][0]=5;attackers[0].hp=1;attackers[1].hp=1;blocker.curhp=1;const wallet=state.corium[0];tick(.05)');
  assert.ok(r('blocker.live&&blocker.curhp===1&&state.troops.length===3&&state.corium[0]===wallet'));
  assert.ok(r('attackers[0].hp===1&&attackers[1].hp===1&&attackers.every(t=>t.carry===10)'));
});

test('miners keep mining beside enemy elites in both phases; loaded crew detours rather than attacking through them',()=>{
  for(const side of [0,1])for(const phase of ['command','action']){
    const r=engine();contestedRoute(r,side,phase);
    r('const t=attackers[0];state.obstacles=[];state.mines=[[t.x-1,t.y]];state.mineFaces=mineWorkTiles(state.mines,1);state.mineSelection=[[true],[true]];state.mineWorkers=[0];t.mine=0;t.mode="mining";t.progress=0;t.move=.71;const hp=blocker.curhp;troopStep(t,.05,new Map(),[])');
    assert.ok(r('t.progress>0&&blocker.curhp===hp'));
    r('t.mode="back";t.carry=10;t.move=.71;const origin=cellKey(t);troopStep(t,.05,new Map(),[])');
    assert.ok(r('cellKey(t)!==cellKey(blocker)&&blocker.curhp===hp&&cellKey(t)!==origin'));
  }
});

test('the mobile battle uses the closer 1.42 baseline and cannot zoom out below it', () => {
  const run = engine();
  run(source('v17/terrain/relief-data.js')+source('v17/terrain-relief.js')+source('v16/world.js'));
  run('start()');
  for (const [width,height] of [[1280,588],[844,390],[1024,768],[568,320]]) {
    run(`W=${width};H=${height};$('homeCam').onclick();`);
    const span=()=>run('(worldPoint(7.5,-.5).x-worldPoint(-.5,7.5).x)/W');
    assert.ok(Math.abs(span()-run('672*TerritosWorld.camera(W,H).scale*TerritosWorld.camera(W,H).defaultZoom/W'))<.0001);assert.equal(run('currentZoom()'),1.42);assert.ok(span()<.96);
    assert.equal(run("localPoint(worldPoint(2,7).x,worldPoint(2,7).y).y"),7);
    const original=span();run("setZoom(.8)");assert.equal(span(),original);
    run("setZoom(currentZoom()+.18)");const enlarged=span();assert.ok(enlarged>original);
    run("setZoom(currentZoom()+.18);cam.dx=16;cam.dy=-8;setZoom(currentZoom()-.18)");
    assert.ok(Math.abs(span()-enlarged)<1e-9);
    assert.ok(run("cam.dx>0&&cam.dx<16"));
    run("setZoom(.25)");assert.equal(span(),original);
    assert.ok(run("cam.zoom===null&&cam.dx===0&&cam.dy===0"));
    run("cam.dx=10;$('homeCam').onclick()");
    assert.ok(Math.abs(span()-run('672*TerritosWorld.camera(W,H).scale*TerritosWorld.camera(W,H).defaultZoom/W'))<.0001);assert.equal(run('currentZoom()'),1.42);assert.ok(span()<.96);
    assert.equal(run('cam.dx'),0);
  }
});

test('launch view holds the wide shot and eases to the exact interactive floor',()=>{
  const run=engine();
  run(source('v17/terrain/relief-data.js')+source('v17/terrain-relief.js')+source('v16/world.js'));
  run('start();W=844;H=390');
  const zoom=(age,reduced=false)=>run(`TerritosWorld.presentationZoom(TerritosWorld.camera(W,H),null,{kind:'launch',age:${age},span:2.35},${reduced})`);
  assert.equal(zoom(0),1);assert.equal(zoom(.55),1);
  assert.ok(zoom(1.2)>1&&zoom(1.2)<1.42);
  assert.equal(zoom(2.35),1.42);assert.equal(zoom(0,true),1.42);
  const center=(age,reduced=false)=>JSON.parse(run(`JSON.stringify(TerritosWorld.presentationCenter(TerritosWorld.camera(W,H),{kind:'launch',age:${age},span:2.35},${reduced}))`));
  const fit=JSON.parse(run('JSON.stringify(TerritosWorld.camera(W,H))'));
  assert.deepEqual(center(0),{x:fit.wideX,y:fit.wideY});
  assert.deepEqual(center(.55),center(0));
  assert.ok(center(1.2).y>center(0).y&&center(1.2).y<center(2.35).y);
  assert.deepEqual(center(2.35),{x:fit.x,y:fit.y});
  assert.deepEqual(center(0,true),center(2.35));
  assert.ok(fit.y-fit.wideY>8&&fit.y-fit.wideY<22);
  assert.ok(Math.abs(fit.y-((34+390-30)*.5-32*fit.scale)-13.65)<1e-8);
  assert.equal(run("TerritosWorld.presentationZoom(TerritosWorld.camera(W,H),.2,null)"),1.42);
  run("setZoom(2.25)");assert.equal(run("currentZoom()"),2.25);
  run("setZoom(99)");assert.equal(run("currentZoom()"),2.60);
  run("setZoom(.01)");assert.equal(run("currentZoom()"),1.42);
  assert.equal(run("battleRenderRatio(844,390,3,'low')"),1);
  assert.ok(run("battleRenderRatio(844,390,3,'normal')")>1.8);
  assert.ok(run("844*390*battleRenderRatio(844,390,3,'normal')**2")<=1350000.01);
  assert.equal(run("battleRenderRatio(844,390,1,'normal')"),1);
  for(const site of [0,1,2,3]){
    run(`state.site=[${site},${(site+2)%4}];cam.pixelRatio=1.83;cam.dx=12.4;cam.dy=-7.2;setZoom(2.60)`);
    assert.ok(run(`(()=>{const e=viewEnv();for(let y=0;y<8;y++)for(let x=0;x<8;x++){const p=e.gridPoint(x,y),q=e.pickGrid(p.x,p.y);if(q.x!==x||q.y!==y)return false}return true})()`));
  }
});

test('explicit elite attacks in the same batch leave one body per unit; rejected crew hits add no body', () => {
  const run=engine();
  contestedRoute(run,1,'action');
  run("blocker.curhp=1;attackers[0].hp=1;const hits=[],hitter=makeCaptain('A02',1,blocker.x+1,blocker.y);queueHit(hits,blocker,attackers[0],999,'shot');resolveTrooperHits(new Map([[blocker,[attackers[0]]]]),hits);queueHit(hits,hitter,blocker,999,'shot');settleHits(hits);tick(.05)");
  assert.equal(run('state.fallen.length'),2);
  assert.equal(run('state.troops.length'),0);
  assert.equal(run('blocker.live'),false);
  assert.equal(run('state.fallen.filter(b=>b.id===blocker.id).length'),1);
  assert.equal(run('state.fallen.filter(b=>!b.id&&b.faction==="astra").length'),1);
  run('leaveBody(blocker,attackers[0]);state.pause=true;for(let i=0;i<100;i++)tick(.05)');
  assert.equal(run('state.fallen.length'),2);
  run('state.pause=false;for(let i=0;i<70;i++)tick(.05)');
  assert.equal(run('state.fallen.length'),1);
  run('for(let i=0;i<20;i++)tick(.05)');
  assert.equal(run('state.fallen.length'),0);
});

test('trooper combat, guard and direct elite attack leave bodies; a successful withdrawal does not', () => {
  const run=engine();
  run(`start();const one=state.troops.find(t=>!t.side&&!t.foreman),two=state.troops[5];
    state.obstacles=[];state.mines=[];two.x=one.x;two.y=one.y-1;two.hp=1;troopAttack(one,two);
    const shooter=makeCaptain('U01',0,4,2),target=makeCaptain('A01',1,4,3);
    state.captains=[shooter,target];target.curhp=.01;shooter.cool=1;
    planAttack(shooter,target,target);phaseAction();state.time=4;battleTick(.05);
    const guardTarget=state.troops[4];Object.assign(guardTarget,{x:shooter.x+1,y:shooter.y,hp:1});state.troops=[guardTarget];shooter.order={kind:'guard',volleys:1,budget:1};shooter.intercepts=0;
    const guardHits=[];commandIntercepts(guardHits,[shooter]);settleHits(guardHits);
    Object.assign(shooter,border(0)[0]);withdrawElite(0,shooter);`);
  assert.equal(run('shooter.live'),false);
  assert.equal(run('state.fallen.length'),3);
  assert.equal(run('state.fallen.filter(b=>b.id).map(b=>b.id).join()'),'A01');
  assert.equal(run('state.fallen.filter(b=>!b.id).length'),2);
  run('start()');assert.equal(run('state.fallen.length+shots.length+particles.length'),0);
});

test('impact and death share the interpolated world position of a moving target', () => {
  const run=engine();
  run(`start();const u=state.troops[1],foe=state.troops.find(t=>t.side&&!t.foreman);Object.assign(u,{x:3,y:4,ix:2,iy:4,stepAt:0,hp:1});
    Object.assign(foe,{x:3,y:3});state.elapsed=.235;troopAttack(foe,u);`);
  assert.equal(run('state.fallen[0].x'),2.5);
  assert.equal(run('shots.at(-1).tx'),2.5);
});

test('the fixed battle clock advances equally on 30, 60, and 120 Hz displays and ignores suspended gaps',()=>{
  const clocks=[30,60,120].map(hz=>{
    const run=engine();
    run(`start(); $('main').classList.contains=()=>true;globalThis.LandscapeGate={blocked:()=>false};
      globalThis.TerritosWorld={render(){}};last=0;
      for(let i=1;i<=${hz}*2;i++)frame(i*1000/${hz});
      frame(10000);`);
    return run('state.elapsed');
  });
  assert.deepEqual(clocks,[clocks[0],clocks[0],clocks[0]]);
  assert.ok(Math.abs(clocks[0]-2)<1e-9);
});

test('one trooper work cycle sounds its contact, lift, first laden step and deposit, and pays once',()=>{
  const run=engine();
  const result=run(`(()=>{
    stage=1;start();
    const t=state.troops[0],mine=state.mines[t.mine];
    const cell=state.mineFaces[t.mine][0];
    Object.assign(t,cell,{mode:'mining',progress:0,carry:0,move:0});
    state.troops=[t];state.captains=[];
    const cues=[];audio=k=>cues.push(k);
    const before=state.corium[t.side];
    for(let i=0;i<800&&t.unloadedAt==null;i++){state.elapsed+=.05;troopStep(t,.05,new Map())}
    for(let i=0;i<5;i++){state.elapsed+=.05;troopStep(t,.05,new Map())}
    return JSON.stringify({cues: cues.filter(k=>['mineHit','pickup','haul','deposit'].includes(k)),
      amount:state.corium[t.side]-before,carrying:t.carry});
  })()`);
  assert.deepEqual(JSON.parse(result),{cues:[...Array(5).fill('mineHit'),'pickup','haul','deposit'],amount:10,carrying:0});
});

test('all 60 front faces show only artwork and the hand caption quotes the current battle price after the name',()=>{
  const rows=vm.runInNewContext(source('captains.js')+';UNITS');
  const code=source('v17/tactics.js').split('function displayAttackSpeed')[1];
  const context=vm.createContext({tokenUrl:u=>u.id,state:{hand:['a','b','c']},canRedeploy:()=>true,deployCost:()=>75});
  const {tokenFront,handToken}=vm.runInContext(code.slice(code.indexOf('function tokenFront'),code.indexOf('function tokenBack'))+';({tokenFront,handToken})',context);
  for(const u of rows){
    const face=tokenFront(u),hand=handToken(u,0);
    assert.equal(face.replace(/<[^>]+>/g,''),'');
    assert.ok(face.includes('src="'+u.id+'"'));
    assert.ok(hand.indexOf('class="handCaption"')>hand.indexOf(face));
    assert.ok(hand.includes('<span class="handName">'+u.name+'</span><span class="handCost"><i aria-hidden="true"></i>75</span>'));
    assert.ok(!hand.includes('class="handFlip"'));
  }
});

test('Arbanok standing beside an opposing elite receives no automatic command-phase guard shot',()=>{
  const r=engine();r(`stage=20;start();state.obstacles=[];state.mines=[];state.troops=[];
    const a=makeCaptain('A01',1,3,3),b=makeCaptain('U05',0,3,4);
    state.captains=[a,b];for(let i=0;i<20;i++)tick(.05);`);
  assert.ok(r("state.phase==='command'&&b.curhp===b.hp&&!b.impact"));
});
test('deployment pays once and enters the board immediately for either side in either phase',()=>{
  for(const phase of ['command','action'])for(const side of [0,1]){
    const run=engine();
    run(`startBase({openingFunds:[2000,2000]});if('${phase}'==='action')phaseAction();
      const side=${side},hand=side?state.enemyHand:state.hand,id=hand[0],price=unitById(id).cost,tile=border(state.site[side])[0]`);
    assert.equal(run('deployElite(side,id,{x:4,y:4})'),false);
    assert.ok(run('deployElite(side,id,tile) && !deployElite(side,id,tile)'));
    assert.ok(run('state.captains.some(u=>u.live&&u.side===side&&u.id===id&&dist(u,tile)===0)&&!hand.includes(id)&&state.corium[side]===2000-price'));
    run('commandStart();phaseAction()');
    assert.ok(run('state.captains.length===1 && !state.events.length && state.corium[side]===2000-price'));
  }
});

test('action hand shuffle excludes deployed elites and preserves the five-card deck; upgrades affect standing troopers',()=>{
  const run=engine();
  run("startBase({openingFunds:[2000,300]});phaseAction();const id=state.hand[0];deployElite(0,id,border(0)[0]);let ore=state.corium[0];");
  assert.ok(run('shuffleFieldHand() && state.corium[0]===ore-300 && !state.hand.includes(id) && new Set([...state.hand,...state.library,id]).size===5'));
  run('let live=state.troops[0],foe=state.troops[3];live.hp-=10;const old=live.hp;');
  assert.ok(run('applyTrooperUpgrade(0,0,100) && live.hp===old+3 && live.maxhp===38 && foe.maxhp===35'));
  assert.ok(run("applyTrooperUpgrade(0,1,100)&&applyTrooperUpgrade(0,2,150)&&state.upgrades[0].join()==='1,1,1'"));
  run('state.pause=true');assert.equal(run('shuffleFieldHand()||applyTrooperUpgrade(0,0,100)'),false);
});

test('both sides buy live crew at their current berth and expand without receiving free troops',()=>{
  for(const side of [0,1]){
    const run=engine();run('startBase({openingFunds:[30000,30000]});const side='+side);
    assert.equal(run('activeTroops(side).length'),3);
    run('state.site[side]=3;phaseAction();const funds=state.corium[side]');
    assert.ok(run('troopCapacity(side)===3&&!produceTrooper(side)&&state.corium[side]===funds'));
    for(let lv=1;lv<10;lv++){
      const price=Math.round(150*1.35**(lv-1)/10)*10;
      assert.equal(run('troopUpgradePrice(side,2)'),price);
      const before=run('state.corium[side]');
      assert.ok(run('applyTrooperUpgrade(side,2)'));
      assert.equal(run('state.corium[side]'),before-price);
      assert.equal(run('troopCapacity(side)'),3+2*lv);
      if(lv===1){
        assert.equal(run('activeTroops(side).length'),3);
        assert.ok(run('produceTrooper(side)&&produceTrooper(side)&&!produceTrooper(side)'));
        assert.ok(run('state.corium[side]===funds-250&&state.troops.at(-1).x===0'));
      }
      assert.equal(run('activeTroops(side).length'),5);
    }
    assert.ok(run('!applyTrooperUpgrade(side,2)'));
    run('state.corium[side]=49;const dead=activeTroops(side).find(t=>!t.foreman);dead.y=4;dead.x=4;damageTrooper(dead,9999)');
    assert.ok(run('!produceTrooper(side)&&state.corium[side]===49'));
    run('state.corium[side]=50;produceTrooper(side)');
    assert.ok(run('activeTroops(side).length===5&&state.corium[side]===0&&dead.hp===0'));
  }
});
test('BETA and custom LAB upgrade health use the pinned combat profile for veterans and recruits',()=>{
  for(const hpPerLevel of [10,8]){
    const r=engine();
    r(`const economy=defaultTrooperEconomy();economy.trooperCombat={hpPerLevel:${hpPerLevel},contactDamage:11,eliteDamageTakenPercent:125};
      startBase({economy,openingFunds:[5000,5000]});const miner=activeTroops(0)[1];
      applyTrooperUpgrade(0,2);miner.hp=30;applyTrooperUpgrade(0,0);applyTrooperUpgrade(0,0);produceTrooper(0);
      Object.assign(miner,{x:3,y:4});const foe=makeCaptain('B01',1,miner.x+1,miner.y);state.captains=[foe];
      const impacts=[];state.phase='action';resolveTrooperHits(new Map([[foe,[miner]]]),impacts);const contactCount=impacts.length;strikeTrooper(foe,miner,foe.atk,impacts)`);
    assert.ok(r(`miner.maxhp===35+2*${hpPerLevel}&&miner.hp===30+2*${hpPerLevel}&&state.troops.at(-1).maxhp===miner.maxhp`));
    assert.ok(r('contactCount===0&&impacts.length===1&&Math.abs(impacts[0].damage-foe.atk*.96*1.25)<1e-8'));
  }
});
test('ordinary trooper attacks use the pinned outgoing rate only against other troopers on both sides',()=>{
  for(const legacy of [false,true])for(const side of [0,1]){
    const r=engine();
    r(`const economy=defaultTrooperEconomy();if(${legacy})delete economy.trooperCombat.attackPercent;
      startBase({economy});state.obstacles=[];state.mines=[];
      const side=${side},t=activeTroops(side).find(u=>!u.foreman),other=activeTroops(1-side).find(u=>!u.foreman);
      Object.assign(t,{x:3,y:3});Object.assign(other,{x:3,y:4});
      state.upgrades[side][0]=3;state.upgrades[1-side][0]=2;
      const elite=makeCaptain('U03',1-side,4,3);state.phase='action';
      state.captains=[elite];const batch=[];troopAttack(t,other,batch);
      resolveTrooperHits(new Map([[elite,[t]]]),batch);
      economy.trooperCombat.attackPercent=1;`);
    const scale=legacy?1:.6;
    assert.equal(r('state.economy.trooperCombat.attackPercent'),scale*100);
    assert.equal(r('batch.length'),1);
    assert.ok(r(`Math.abs(batch[0].damage-24*.96*${scale})<1e-8`));
    assert.ok(r('batch[0].target===other&&elite.curhp===elite.hp'));
  }
});
test('elapsed time never replaces casualties when only the foremen and 49 ore remain',()=>{
  const run=engine();run(`startBase({openingFunds:[49,49]});state.mineSelection=[[false,false,false],[false,false,false]];
    for(let i=0;i<600;i++)tick(.05)`);
  assert.equal(run('state.spawns.join()'),'3,3');
  run('state.troops.forEach(t=>{t.x=t.y=4;damageTrooper(t,9999)});for(let i=0;i<2400;i++){state.ready[1]=true;tick(.05)}');
  assert.equal(run('state.spawns.join()'),'3,3');
  assert.ok(run('state.troops.length===2 && state.troops.every(t=>t.foreman&&t.hp===t.maxhp) && state.corium.every(n=>n===49) && !produceTrooper(0)'));
});
test('delivery heals upgraded HP once and loaded miners return even with all routes closed',()=>{
  const run=engine();run(`start();applyTrooperUpgrade(0,0);const t=activeTroops(0)[1];
    state.site[0]=1;state.mineSelection[0].fill(false);Object.assign(t,{x:6,y:3,carry:10,hp:2,move:0,mode:'back'});
    const cash=state.corium[0];troopStep(t,.72,new Map())`);
  assert.ok(run("t.x===7&&t.hp===2&&state.corium[0]===cash"));
  run('troopStep(t,.72,new Map())');
  assert.ok(run("Math.abs(t.hp-13.4)<1e-8&&t.maxhp===38&&t.healedAt===state.elapsed&&t.carry===0&&t.mode==='to'&&state.corium[0]===cash+10"));
  run("t.hp=1;t.mode='back';delete t.healedAt;troopStep(t,.72,new Map())");
  assert.ok(run('t.hp===1&&t.healedAt==null&&state.corium[0]===cash+10'));
  run("Object.assign(t,{hp:0,carry:10,mode:'back'});troopStep(t,.72,new Map())");
  assert.ok(run('t.hp===0&&state.corium[0]===cash+10'));
});
test('enabled mines divide each side independently, within one worker, after toggles, recruitment and deaths',()=>{
  const r=engine();
  r(`start();for(const side of [0,1])for(const i of [0,1,2])setMineRoute(side,i,true);function loads(side){return [0,1,2].map(i=>activeTroops(side).filter(t=>t.mine===i).length)}
    function balanced(side){const a=loads(side).filter((_,i)=>state.mineSelection[side][i]);
      return Math.max(...a)-Math.min(...a)<=1&&a.reduce((n,x)=>n+x,0)===activeTroops(side).length}
    const miner=activeTroops(0)[0];Object.assign(miner,{mode:'mining',progress:3});
    const old=miner.mine;state.upgrades[0][2]=5;
    for(let i=0;i<9;i++)spawnTrooper(0)`);
  assert.ok(r("loads(0).join()==='4,4,4'&&loads(1).join()==='1,1,1'&&miner.mine===old&&miner.progress===3"));
  r('setMineRoute(0,2,false)');assert.ok(r("loads(0).join()==='6,6,0'&&loads(1).join()==='1,1,1'"));
  r("const loss=activeTroops(0).find(t=>!t.foreman&&t.mine===0),attacker=activeTroops(1).find(t=>!t.foreman);Object.assign(loss,{x:4,y:4});Object.assign(attacker,{x:5,y:4});queueHit(null,attacker,loss,999,'rifle')");
  assert.ok(r('balanced(0)&&loads(0)[2]===0'));
  r('setMineRoute(0,1,false)');assert.ok(r("loads(0).join()==='11,0,0'"));
  r('setMineRoute(0,2,true);setMineRoute(0,1,true);spawnTrooper(0)');
  assert.ok(r("loads(0).join()==='4,4,4'"));
});
test('a real route toggle interrupts mining immediately, including retained assignments, but never interrupts loaded returns',()=>{
  const r=engine();r(`start();const [a,b,hauler]=activeTroops(0);Object.assign(a,{mode:'mining',progress:4.8,workRate:1});
    Object.assign(b,{mode:'mining',progress:2.1,workRate:1});Object.assign(hauler,{mode:'back',carry:10,move:.4});
    const dockPosition=[hauler.x,hauler.y];const foe=activeTroops(1)[0];Object.assign(foe,{mode:'mining',progress:2.5});
    setMineRoute(0,2,true)`);
  assert.ok(r("a.progress===4.8"));r("setMineRoute(0,2,false)");
  assert.ok(r("[a,b].every(t=>t.mode==='to'&&t.progress===0&&t.workRate===0)&&hauler.mode==='back'&&hauler.carry===10&&hauler.move===.4&&hauler.x===dockPosition[0]&&hauler.y===dockPosition[1]"));
  assert.ok(r("foe.mode==='mining'&&foe.progress===2.5&&activeTroops(0).every(t=>t.mine!==2)"));
});
test('closing every mine preserves cargo and the returning route; reopening redistributes idle workers',()=>{
  const r=engine();
  r(`start();const t=activeTroops(0)[0];Object.assign(t,{...border(0)[0],hp:10,carry:10,mode:'back'});
    for(const i of [0,1,2])setMineRoute(0,i,false);const cash=state.corium[0];troopStep(t,.72);
    const other=activeTroops(0)[1];const original=cellKey(other);troopStep(other,2);`);
  assert.ok(r("t.hp===20.5&&!t.carry&&state.corium[0]===cash+10&&cellKey(other)===original&&activeTroops(0).every(u=>u.mine===null)"));
  r('setMineRoute(0,1,true);setMineRoute(0,2,true)');
  assert.ok(r('activeTroops(0).every(u=>u.mine===1||u.mine===2)&&new Set(activeTroops(0).map(u=>u.mine)).size===2'));
});
test('delivery healing caps at maximum, uses the pinned rate and gives no recovery for empty cargo',()=>{
  const r=engine();
  r(`start();const t=activeTroops(1)[1];const dock=border(state.site[1])[0];
    function unload(hp,rate,carry){Object.assign(t,dock,{hp,move:0,carry,mode:'back'});state.economy.deliveryHealPercent=rate;
      delete t.healedAt;troopStep(t,.72);return t.hp}`);
  assert.equal(r('unload(31,30,10)'),35);assert.equal(r('unload(10,20,10)'),17);
  assert.equal(r('unload(10,0,10)'),10);assert.ok(r('t.healedAt==null'));
  assert.equal(r('unload(10,30,0)'),10);assert.ok(r('t.healedAt==null'));
});

test('a custom LAB capacity of 32 lets miners pass in opposite directions through the same two tiles without losing distinct visual positions',()=>{
  const run=engine();run(`start();state.troops=[];state.upgrades[0][2]=9;state.economy.capacity[9]=32;state.mineSelection[0]=[true,false,false];
    state.mines=[[2,2],[5,3],[3,5]];state.mineFaces=mineWorkTiles(state.mines,3);state.obstacles=[];state.site[0]=0;
    for(let i=0;i<32;i++){spawnTrooper(0);Object.assign(state.troops.at(-1),
      {x:2,y:i<16?5:6,mode:i<16?'back':'to',mine:0,face:cellKey(state.mineFaces[0][1]),carry:i<16?10:0})}
    for(const t of state.troops)troopStep(t,.72,new Map());`);
  assert.ok(run('state.troops.every((t,i)=>t.x===2&&t.y===(i<16?6:5))'));
  assert.equal(run("new Set(state.troops.map(t=>JSON.stringify(CombatArt.foot({point:()=>({x:0,y:0}),scale:1},2,6,t.lane)))).size"),32);
  run('state.troops.forEach(t=>{t.mode="to";t.x=2;t.y=4;t.mine=0;t.face=null;t.carry=0});for(let i=0;i<18000&&state.troops.some(t=>t.unloadedAt==null);i++){state.elapsed+=.05;for(const t of state.troops)troopStep(t,.05,new Map())}');
  assert.ok(run('state.troops.every(t=>t.unloadedAt!=null)'));
});
test('the campaign commander pays for crew and uses the same expansion price as the player',()=>{
  const run=engine();
  run("startBase({openingFunds:[5000,5000]});state.enemyHand=[];state.round=2;state.corium[1]=800;state.upgrades[1]=[0,0,0];AIplan(1)");
  assert.ok(run('activeTroops(1).length===4 && troopCapacity(1)===5 && state.corium[1]===600'));
  run("state.ready[1]=false;state.troops=[];state.corium[1]=49;AIplan(1)");
  assert.ok(run('activeTroops(1).length===0 && state.corium[1]===49'));
});

test('the first starting miner on each side survives troop hits with cargo intact',()=>{
  const run=engine();run('start();const starting=state.troops.slice()');
  for(const side of [0,1]){
    assert.equal(run(`activeTroops(${side}).map(t=>+t.foreman).join()`),'1,0,0');
    run(`(()=>{const chief=activeTroops(${side})[0],attacker=activeTroops(${1-side})[1],
      elite=makeCaptain('U01',${1-side},2,2);
      Object.assign(chief,{x:2,y:3,hp:2,carry:10});Object.assign(attacker,{x:3,y:3});state.mines=[];state.obstacles=[];state.captains=[elite];
      troopAttack(attacker,chief);resolveTrooperHits(new Map([[elite,[chief]]]));
    })()`);
    assert.ok(run(`activeTroops(${side})[0].hp===2 && activeTroops(${side})[0].carry===10 && !state.fallen.length`));
    run(`state.troops.find(t=>t.side===${side}&&!t.foreman).hp=0`);
    assert.ok(run(`produceTrooper(${side}) && !state.troops.at(-1).foreman && state.corium[${side}]===250`));
  }
  run('start()');assert.equal(run('state.troops.filter(t=>t.foreman).length'),2);
});
test('foremen on both sides work alongside enemies without attacking',()=>{
  for(const side of [0,1]){
    const r=engine();
    r(`start();const chief=state.troops.find(t=>t.foreman&&t.side===${side}),foe=state.troops.find(t=>!t.foreman&&t.side!==${side});
      setMineRoute(chief.side,0,true);const guard=makeCaptain('A01',1-chief.side,3,3);state.captains=[guard];state.troops=[chief,foe];
      Object.assign(chief,{mode:'mining',mine:0,x:2,y:3,progress:4.98});Object.assign(foe,{x:1,y:3});
      const enemyHP=foe.hp,hp=chief.hp;troopStep(chief,.05,new Map());troopAttack(chief,foe);
      resolveTrooperHits(new Map([[guard,[chief]]]));`);
    assert.ok(r("chief.mode==='back'&&chief.carry===20&&foe.hp===enemyHP&&guard.curhp===guard.hp&&chief.hp===hp&&!chief.strike"));
    r("troopAttack(foe,chief)");assert.ok(r('chief.hp===hp&&foe.hp===enemyHP'));
  }
});
test('an unarmed foreman detours around enemies and deposits ore without phasing through them',()=>{
  const r=engine();
  r(`start();state.mines=[[2,2],[5,3],[3,5]];state.obstacles=[];
    const chief=state.troops.find(t=>t.foreman&&!t.side),foe=state.troops.find(t=>!t.foreman&&t.side);
    Object.assign(chief,{x:2,y:5,mode:'back',carry:10});Object.assign(foe,{x:3,y:5});
    const guard=makeCaptain('B01',1,2,6);state.captains=[guard];state.troops=[chief,foe];
    const hits=[],eliteHits=new Map(),visited=[];
    for(let i=0;i<20&&chief.carry;i++){troopStep(chief,.72,eliteHits,hits);visited.push(cellKey(chief))}
  `);
  assert.ok(r("state.deposits[0]===10&&!chief.carry&&visited.every(k=>k!==cellKey(guard)&&k!==cellKey(foe))&&!hits.length&&!eliteHits.size"));
});
test('one-HP foremen cross, finish mining and recover 30 percent of maximum HP on unloading',()=>{
  const run=engine();
  run(`start();state.mines=[[2,2],[5,3],[3,5]];state.mineFaces=mineWorkTiles(state.mines,3);state.obstacles=[];state.mineSelection=[[true,false,false],[true,false,false]];state.troops=state.troops.filter(t=>t.foreman);const [a,b]=state.troops;a.mine=b.mine=0;
    Object.assign(a,{x:2,y:5,hp:1,carry:10,mode:'back'});
    Object.assign(b,{x:2,y:6,hp:1,carry:0,mode:'to',mine:0});
    troopStep(a,.72,new Map());troopStep(b,.72,new Map());`);
  assert.ok(run('a.y===6&&b.y===5&&a.hp===1&&b.hp===1'));
  run('troopStep(a,.72,new Map());troopStep(a,.72,new Map())');
  assert.ok(run("a.hp===1+a.maxhp*.3&&a.mode==='to'&&state.corium[0]===310"));
  run("Object.assign(a,{x:2,y:3,hp:1,mode:'mining',progress:4.98});Object.assign(b,{x:3,y:3,hp:1});troopStep(a,.05,new Map())");
  assert.ok(run("a.carry===coriumMineYield(a.mine)&&a.mode==='back'"));
});

function setupOrders(adapt) {
  const run=engine(undefined,undefined,adapt);
  run(`start();state.mines=[[2,1],[5,4],[6,5]];state.obstacles=[[2,2]];state.troops=[];
    const a=makeCaptain('U01',0,1,1),b=makeCaptain('B01',1,4,1);
    state.captains=[a,b];a.mov=4;a.rng=1;
    // Tactical timing fixtures isolate the shared volley formula from AI casts.
    state.skillSides=[];
    a.personalPassives=[];b.personalPassives=[];
    function advance(n){for(let i=0;i<n;i++){state.elapsed+=.05;battleTick(.05)}}
  `);
  return run;
}

test('allied paths cross in separate slots; the result and speed are independent of roster order',()=>{
  for(const reverse of [false,true]){
    const r=setupOrders();
    r(`state.mines=[];state.obstacles=[];a.x=1;a.y=3;b.side=0;b.x=2;b.y=2;
      a.route=[{x:2,y:3},{x:3,y:3}];b.route=[{x:2,y:3},{x:2,y:4}];
      if(${reverse})state.captains.reverse();phaseAction();const trace=[];
      for(let i=0;i<60;i++){tick(.05);trace.push([cellKey(a),cellKey(b)])}`);
    assert.ok(r("trace.every(([x,y])=>x!==y)&&a.x===3&&b.y===4&&state.report.moved===2&&!state.report.blocked"));
    assert.ok(r('a.walkSlots[0]!==b.walkSlots[0]'));
  }
});
test('a convoy follows vacated cells, allied exchanges pass separately, and a shared destination stays single-occupancy',()=>{
  const r=setupOrders();
  r(`state.obstacles=[];state.mines=[];a.y=b.y=4;a.x=2;b.x=3;b.side=0;
    planMove(a,{x:3,y:4});planMove(b,{x:4,y:4});phaseAction();tick(.05)`);
  assert.ok(r('b.x===4&&a.x===2'));r('for(let i=0;i<40;i++)tick(.05)');
  assert.ok(r('a.x===3&&b.x===4&&!state.report.blocked'));
  r("for(let i=0;i<19;i++)tick(.05)");assert.equal(r('state.phase'),'command');
  r('planMove(a,b);planMove(b,a);phaseAction();tick(.05)');
  assert.ok(r('a.x===4&&b.x===3&&a.passing&&b.passing&&CombatArt.position(a,a.stepAt+.25).y!==CombatArt.position(b,b.stepAt+.25).y'));
  r('commandStart();a.x=2;b.x=4;planMove(a,{x:3,y:4});planMove(b,{x:3,y:4});phaseAction();for(let i=0;i<61;i++)tick(.05)');
  assert.ok(r("a.x!==b.x&&[a,b].filter(c=>c.x===3).length===1&&state.phase==='command'"));
});
test('opposite factions sharing the large mine only receive congestion for their own face',()=>{
  const r=engine();
  r(`start();const [a,b,third]=activeTroops(0),enemy=activeTroops(1)[0];state.troops=[a,b,third,enemy];
    state.mineSelection=[[true,false,false],[true,false,false]];
    for(const t of state.troops)t.mine=0;
    Object.assign(a,state.mineFaces[0][0],{mode:'mining'});
    Object.assign(enemy,state.mineFaces[0][1],{mode:'mining'});
    troopStep(a,.05);troopStep(enemy,.05)`);
  assert.ok(r("a.workRate===1&&enemy.workRate===1&&mineLoad(state,0,0).loss===0"));
  r("third.hp=0;troopStep(a,.05)");
  assert.ok(r("a.workRate===1&&mineLoad(state,0,0).loss===0"));
  r("b.hp=0;troopStep(a,.05)");
  assert.ok(r("a.workRate===1&&mineLoad(state,0,0).loss===0"));
  r("state.upgrades[0][1]=1;troopStep(a,.05)");assert.ok(r("Math.abs(a.workRate-1.12)<1e-8"));
});
test('delivery receipts contain exactly the ore deposited once and expire on the match clock',()=>{
  const r=engine();r(`start();const t=state.troops[0];Object.assign(t,{x:2,y:7,mode:'back',carry:15});
    const before=state.corium[0];troopStep(t,.72,new Map());const cue=state.deliveryCues[0];
    t.mode='back';troopStep(t,.72,new Map());state.pause=true;tick(.05)`);
  assert.ok(r("cue.amount===15&&cue.x===2&&cue.y===7&&cue.lane===t.lane&&state.corium[0]===before+15&&state.deliveryCues.length===1"));
  r('state.pause=false;for(let i=0;i<19;i++)tick(.05)');assert.equal(r('state.deliveryCues.length'),0);
});
test('follow-up attacks use the chosen destination and can target an opposing trooper or suppress a tile',()=>{
  const r=setupOrders();
  r(`state.obstacles=[];state.mines=[];a.x=0;a.y=3;b.x=3;b.y=3;a.mov=2;a.rng=1;
    const ore={hp:999,side:1,x:0,y:2,lane:0,serial:1,carry:0};state.troops=[ore];`);
  assert.ok(r("!planAttack(a,b,b,true)&&!a.order&&!a.route.length"));
  assert.ok(r("planMove(a,{x:2,y:3})&&planAttack(a,b,b,true)&&a.route.length===2&&a.order.originalId===b.id"));
  r("const original=a.route;b.x=7");assert.ok(r("!planAttack(a,b,b,true)&&a.route===original"));
  assert.ok(r("planMove(a,a)&&planAttack(a,ore,null,true)&&a.order.kind==='attack'"));
  assert.ok(r('planAttack(a,ore,ore,true)&&!a.route.length&&!a.order.originalId&&a.order.occupied'));
  r('phaseAction();advance(200)');assert.ok(r('ore.hp<999'));
});
test('cooperation covers eight neighbors and emits an activation only on gaining a level',()=>{
  const r=setupOrders();
  r("state.factionBalance.union={perAlly:.05,maxBonus:.10};a.x=3;a.y=3;b.side=0;const sample=()=>FieldAbilities.emit('formation',a)");
  for(const x of [-1,0,1])for(const y of [-1,0,1]){
    r(`b.x=3+${x};b.y=3+${y};sample()`);
    assert.equal(r('a.teamBonus'),(x||y) ? .05 : 0);
  }
  r("b.x=6;sample();state.passiveCues=[];b.x=2;b.y=2;sample();sample();const third=makeCaptain('U03',0,4,4);state.captains.push(third);sample();third.live=false;sample()");
  assert.equal(r("state.passiveCues.filter(c=>c.type==='cooperation').map(c=>c.amount).join()"),'0.05,0.1');
});
test('range one and two have broad footprints; longer basic attacks follow straight orthogonal lanes',()=>{
  const r=setupOrders();
  r("state.obstacles=[];state.mines=[];a.x=3;a.y=3;a.mov=1;a.rng=1;b.x=7;b.y=7");
  assert.equal(r("basicAttackCells(a,1).length"),9);assert.equal(r("basicAttackCells(a,2).length"),25);
  assert.equal(r("basicAttackCells(a,3).length"),13);assert.equal(r("attackCells(a,2).length"),25);
  assert.equal(r("attackCells({x:0,y:0},1).length"),4);
  for(const dx of [-1,1])for(const dy of [-1,1]){
    r(`b.x=a.x+${dx};b.y=a.y+${dy}`);
    assert.ok(r("planAttack(a,b,b,true)&&!movementRoutes(a).has(cellKey(b))"));
  }
  r("b.x=5;b.y=5");assert.equal(r("planAttack(a,b,b,true)"),false);
  r("a.rng=2");assert.equal(r("planAttack(a,b,b,true)"),true);
  r("b.y=3;planAttack(a,b,b,true);phaseAction();for(let i=0;i<260;i++)tick(.05)");
  assert.ok(r("b.curhp<b.hp&&state.phase==='command'"));
  r('a.route=[{x:4,y:4}];phaseAction();tick(.05)');assert.ok(r('a.x===3&&a.y===3&&state.report.blocked===1'));
});
test('diagonal mining continues without contact or retaliation while an elite can still target diagonally',()=>{
  for(const side of [0,1]){
    const r=engine();
    r(`start();const miner=state.troops.find(t=>!t.foreman&&t.side===${side});
      const elite=makeCaptain(${side}?'U01':'A01',1-miner.side,3,4);
      state.captains=[elite];state.troops=[miner];state.mineSelection[miner.side].fill(true);elite.rng=1;
      Object.assign(miner,{mode:'mining',mine:0,x:2,y:3,move:.71});const hp=miner.hp;
      const batch=new Map(),hits=[];troopStep(miner,.05,batch,hits);resolveTrooperHits(batch,hits);settleHits(hits);
      FieldAbilities.registerSkill({id:'diagonal',target:'enemy',range:1,cooldownRounds:1,apply:()=>{}});
      elite.skillId='diagonal';phaseAction();`);
    assert.ok(r("elite.curhp===elite.hp&&miner.hp===hp&&miner.progress>0&&FieldAbilities.request(elite.side,elite,miner,'diagonal')"));
  }
});
test('an empty action ends on its first tick while troopers continue and command recall unlocks',()=>{
  const r=engine();
  r(`start();const round=state.round,foreman=state.troops[0];state.redeployRound[0].U01=round+1;
    phaseAction();tick(.05)`);
  assert.ok(r("state.phase==='command'&&state.round===round+1&&state.left===CFG.command&&canRedeploy(0,'U01')"));
  assert.ok(r("state.troops.includes(foreman)&&state.elapsed===.05"));
});

test('tile crossings and blocked routes resolve immediately within the three-second response window',()=>{
  for(const side of [0,1]){
    const r=setupOrders();
    r(`const walker=${side===0?'a':'b'};walker.route=[{x:walker.x,y:0}];phaseAction();tick(.05);
      for(let i=1;i<9;i++)tick(.05)`);
    assert.ok(r("walker.y===0&&state.phase==='action'"));
    r("tick(.05)");
    assert.ok(r("state.phase==='action'&&Math.abs(state.time-.5)<1e-8&&walker.motion.status==='done'"));
    r('for(let i=0;i<49;i++)tick(.05)');assert.equal(r('state.phase'),'action');
    r('tick(.05)');assert.equal(r('state.phase'),'command');
  }
  const r=setupOrders();
  r("a.route=[{x:2,y:1}];phaseAction();tick(.05)");
  assert.ok(r("state.phase==='action'&&a.x===1&&state.report.blocked===1"));
});

test('moving targets can enter range and the final volley settles before the next command',()=>{
  const r=setupOrders();
  r(`state.mines=[];state.obstacles=[];a.x=3;a.y=3;b.x=5;b.y=3;b.route=[{x:4,y:3}];a.spd=20;planAttack(a,{x:4,y:3});
    phaseAction();for(let i=0;i<100;i++)tick(.05)`);
  assert.ok(r("state.phase==='action'&&a.shotsFired===1&&b.curhp<b.hp"));
  r("tick(.05)");
  assert.ok(r("state.phase==='command'&&a.shotsFired===2&&Math.abs(b.hp-b.curhp-a.atk*(1-b.defense)*2)<1e-7"));
});

test('an unreachable reservation is refused and an empty prediction without any possible entrant is spent immediately',()=>{
  const r=setupOrders();assert.equal(r('planAttack(a,b,b)'),false);
  r("a.x=3;a.spd=10;planAttack(a,{x:3,y:0});phaseAction()");
  r("tick(.05)");assert.ok(r("state.phase==='action'&&a.shotsFired===1&&a.feedback.text==='빗나감'"));
});

test('flushes a final skill, settles lethal damage and applies end passives only once on an early finish',()=>{
  const r=setupOrders();
  r(`state.mines=[];state.obstacles=[];const healer=makeCaptain('A01',0,0,0);healer.curhp=100;state.captains.push(healer);
    FieldAbilities.registerSkill({id:'finish',target:'enemy',cooldownRounds:1,apply:(u,t,h)=>queueHit(h,u,t,9999,'slash')});
    a.skillId='finish';phaseAction();FieldAbilities.request(0,a,b);tick(.05)`);
  assert.ok(r("state.phase==='command'&&!b.live&&state.passiveMetrics.resonance.count===1&&state.castQueue.length===0"));
  r("tick(.05)");assert.equal(r('state.passiveMetrics.resonance.count'),1);
});

test('detours use real movement points and combine with an independently editable attack',()=>{
  const run=setupOrders();
  assert.ok(run('!planMove(a,{x:2,y:1}) && !planMove(a,{x:2,y:2}) && !planMove(a,b)'));
  run('a.mov=3');
  assert.equal(run('planMove(a,{x:3,y:1})'),false);
  run('a.mov=4');
  assert.ok(run('planMove(a,{x:3,y:1}) && planAttack(a,b,b) && a.order.originalId===b.id'));
  assert.equal(run('JSON.stringify(a.route.map(p=>[p.x,p.y]))'),'[[1,0],[2,0],[3,0],[3,1]]');
  run('phaseAction();advance(1)');
  assert.ok(run('a.x===1&&a.y===0&&b.curhp===b.hp'));
  run('advance(26)');
  assert.ok(run('a.x===3&&a.y===1&&b.curhp===b.hp'));
  run('advance(120)');assert.ok(run('b.curhp<b.hp'));
  run('commandStart()');assert.ok(run('!a.order&&!a.route.length'));
});

test('opposed claimants hold on the disputed tick, mirrored seats and roster order cannot break the tie',()=>{
  for(const swap of [false,true]){
    const endings=[];
    for(const reverse of [false,true])for(const side of [0,1]){
      const r=setupOrders();
      r(`a.side=${side};b.side=1-a.side;a.spd=b.spd=100;a.x=2;a.y=4;b.x=${swap?3:4};b.y=4;
        a.route=[{x:3,y:4}];b.route=[{x:${swap?2:3},y:4}];
        if(${reverse})state.captains.reverse();phaseAction();advance(1)`);
      assert.ok(r(`a.x===2&&b.x===${swap?3:4}&&a.motion.contacts&&b.motion.contacts`));
      r('advance(59)');
      assert.ok(r("cellKey(a)!==cellKey(b)&&[a,b].every(c=>c.motion.status==='done'&&c.motion.actual.length<=c.mov)"));
      if(swap)assert.ok(r('a.x===2&&b.x===3'));
      endings.push(r('JSON.stringify([a.x,a.y,b.x,b.y,a.motion.actual,b.motion.actual])'));
    }
    assert.equal(new Set(endings).size,1);
  }
});

test('a new obstacle or stationary ally triggers a cardinal, budgeted detour to the original goal',()=>{
  for(const terrain of ['terrain','mine','friend'])for(const budget of [2,4]){
    const r=setupOrders();
    r(`state.mines=[];state.obstacles=[];a.x=1;a.y=4;b.x=7;b.y=7;a.mov=${budget};
      planMove(a,{x:3,y:4});phaseAction();
      if('${terrain}'==='friend')state.captains.push(makeCaptain('U09',0,2,4));
      else if('${terrain}'==='terrain')state.obstacles.push([2,4]);else state.mines.push([2,4]);
      tick(.05)`);
    if(budget===4)assert.ok(r("state.phase==='action'&&a.motion.status==='rerouting'&&a.motion.remaining===4"));
    r('for(let i=0;i<60;i++)tick(.05)');
    assert.ok(r("a.motion.actual.every((p,i)=>dist(p,i?a.motion.actual[i-1]:a.motion.start)===1&&cellKey(p)!==34)"));
    assert.equal(r('a.motion.actual.length+a.motion.remaining'),budget);
    assert.equal(r('a.motion.arrived'),budget===4);
    assert.equal(r('state.phase'),'command');
  }
});

test('a follower repairs after its moving ally gets trapped and neither enters a shared cell',()=>{
  const r=setupOrders();
  r(`state.mines=[];state.obstacles=[];a.x=1;a.y=4;b.x=2;b.y=4;b.side=0;
    a.mov=4;b.mov=1;a.route=[{x:2,y:4},{x:3,y:4}];b.route=[{x:2,y:5}];phaseAction();
    state.obstacles.push([2,5]);const occupied=[];for(let i=0;i<60;i++){tick(.05);occupied.push(cellKey(a)===cellKey(b))}`);
  assert.ok(r("!occupied.includes(true)&&a.motion.replans>0&&a.motion.arrived&&!b.motion.arrived&&a.motion.remaining===0"));
});

test('unused movement is never spent following an attack reference',()=>{
  for(const intent of ['both','attack','move','suppress','spent','far']){
    const r=setupOrders();
    r(`state.obstacles=[];state.mines=[];a.x=1;a.y=4;b.x=3;b.y=4;a.mov=${intent==='spent'?1:4};
      if('${intent}'!=='attack')planMove(a,{x:2,y:4});
      if('${intent}'==='suppress')planAttack(a,{x:3,y:4});else if('${intent}'!=='move')planAttack(a,b,b);
      b.route=[{x:4,y:4}];if('${intent}'==='far')b.route.push({x:5,y:4},{x:6,y:4});
      phaseAction();advance(59)`);
    if(intent==='both')assert.ok(r("a.x===2&&!a.motion.adjusted&&a.motion.actual.length===1&&a.motion.remaining===3&&a.motion.goal.x===2"));
    if(intent==='attack')assert.ok(r('a.x===1&&!a.motion.actual.length'));
    if(['move','suppress','spent'].includes(intent))assert.ok(r('a.x===2&&!a.motion.adjusted'));
    assert.ok(r('a.motion.actual.length<=a.mov&&attackDistance(a,a.motion.goal||a)<=1'));
    const x=r('a.x');r('advance(205)');assert.equal(r('a.x'),x);
  }
});

test('a missed volley expires, even when a loaded trooper enters the tile later',()=>{
  const r=setupOrders();
  r(`state.obstacles=[];state.mines=[[7,7]];state.site[1]=0;a.x=2;a.y=5;a.spd=100;a.rng=2;b.live=false;
    spawnTrooper(1);const haul=state.troops[0];Object.assign(haul,{x:4,y:4,mode:'back',carry:10,move:.6,hp:9000,maxhp:9000});
    planAttack(a,{x:4,y:5});phaseAction();state.time=3.45;advance(2)`);
  assert.ok(r("a.shotsFired===1&&a.order.result==='miss'&&!a.attackClosed&&haul.hp===9000"));
  r("haul.y=5;advance(18)");assert.equal(r('haul.hp'),9000);
  r("advance(182)");assert.ok(r("a.shotsFired===10&&Math.abs((9000-haul.hp)-a.atk*roundAttackFactor*9/10)<1e-6"));
});
test('a departed hauler is never followed by a coordinate attack',()=>{
  const r=setupOrders();
  r(`state.obstacles=[];state.mines=[[7,7]];a.x=3;a.y=6;b.live=false;spawnTrooper(1);
    const h=state.troops[0];Object.assign(h,{x:3,y:5,mode:'back',carry:10});planAttack(a,h,h);
    phaseAction();h.y=6;advance(130)`);
  assert.ok(r("a.order.to.y===5&&a.order.result==='miss'&&h.hp===h.maxhp&&a.motion.actual.length===0"));
});

test('damage receipts show actual HP loss once per victim for traded hits, overkill and a foreman floor',()=>{
  const r=setupOrders();
  r(`a.curhp=5;const chief={...border(0)[0],side:0,hp:1,foreman:true,lane:0};state.troops=[chief];
    settleHits([{source:a,target:b,damage:10,cue:'shot'},{source:b,target:a,damage:30,cue:'shot'},
      {source:b,target:chief,damage:30,cue:'shot'}])`);
  assert.ok(r("state.damageCues.size===2&&state.damageCues.get(a).amount===5&&state.damageCues.get(b).amount===10"));
  r('state.troops=[];for(let i=0;i<12;i++)tick(.05)');assert.equal(r('state.damageCues.size'),0);
});

test('a new obstruction stops a route at its last valid cell and a failed move can still attack',()=>{
  const run=setupOrders();
  run(`a.x=1;a.y=4;b.x=2;b.y=3;planMove(a,{x:3,y:4});planAttack(a,b,b);
    phaseAction();advance(1);state.captains.push(makeCaptain('A07',1,3,4));advance(150)`);
  assert.ok(run("a.x===2&&a.y===4&&a.motion.failure==='경로 차단'&&b.curhp<b.hp"));
});

test('three allied plans coexist and ready locks orders and hand deployment until cancelled',()=>{
  const run=setupOrders();
  run("state.mines=[];state.obstacles=[];const c1=makeCaptain('U02',0,5,1),c2=makeCaptain('U03',0,4,3);state.captains.push(c1,c2);for(const cp of [a,c1,c2])cp.rng=7;");
  assert.ok(run('[a,c1,c2].every(c=>planAttack(c,b,b) && planMove(c,c))'));
  run('state.ready[0]=true');
  assert.ok(run('!planMove(a,a)&&!planAttack(c1,c1)&&!canWithdraw(c2)'));
  run("c2.live=false;state.hand=['U05'];state.corium[0]=1000;");
  assert.equal(run("deployElite(0,'U05',border(0)[0])"),false);
  run('state.ready[0]=false');
  assert.ok(run("planMove(a,a)&&deployElite(0,'U05',border(0)[0])&&c1.order.originalId===b.id"));
});

test('lethal attacks on the same tick resolve together in either order',()=>{
  for(const reverse of [false,true]){
    const run=setupOrders();
    run(`a.x=3;a.y=1;for(const cp of [a,b]){cp.spd=100;cp.curhp=.01;cp.rng=1}
      planAttack(a,b,b);planAttack(b,a,a);if(${reverse})state.captains.reverse();phaseAction()`);
    assert.ok(run('a.live&&b.live'));
    run('advance(1)');
    assert.ok(run('!a.live&&!b.live&&state.fallen.length===2'));
  }
});

test('cadence uses SPD, preserves full-round elite damage, and stops during recap',()=>{
  for(const speed of [62,100,130]){
    const run=setupOrders();
    run(`a.x=3;a.spd=${speed};planAttack(a,b,b);phaseAction();advance(260);`);
    assert.equal(run('a.shotsFired'),Math.round(speed/10));
    assert.ok(run('Math.abs((b.hp-b.curhp)-a.atk*(1-b.defense))<1e-7'));
    run('const closing=b.curhp;advance(40)');assert.ok(run('b.curhp===closing'));
  }
});

test('a vacated attack tile never retargets a nearby elite or an off-tile trooper',()=>{
  const r=setupOrders();r(`state.mines=[];state.obstacles=[];a.x=3;a.y=1;
    const other=makeCaptain('B02',1,3,0);state.captains.push(other);planAttack(a,b,b);
    phaseAction();b.live=false;advance(100)`);
  assert.ok(r("a.feedback.text==='빗나감'&&other.curhp===other.hp"));
  r(`commandStart();planAttack(a,{x:3,y:2});const on={side:1,hp:1000,x:3,y:2,lane:2},off={side:1,hp:1000,x:3,y:3,lane:1};
    state.troops=[off,on];phaseAction();advance(120)`);
  assert.ok(r('on.hp<1000&&off.hp===1000&&other.curhp===other.hp'));
});

test('all 60 melee and ranged elites retain their full-round damage against an in-range stationary target',()=>{
  const run=setupOrders();
  const checked=run(`UNITS.map(data=>{
    a.live=true;a.curhp=a.hp;Object.assign(a,{x:4,y:2,atk:data.atk,spd:data.spd,rng:data.rng,attack_type:data.attack_type});
    b.curhp=b.hp=9999;b.live=true;b.order=null;state.phase='command';state.ready=[false,false];
    planAttack(a,b,b);phaseAction();advance(300);
    return Math.abs(b.hp-b.curhp-data.atk*(1-b.defense))<1e-7;
  }).filter(Boolean).length`);
  assert.equal(checked,60);
});

test('command status follows real reservations, cancellation, an explicit hold and the next round',()=>{
  const r=setupOrders();assert.equal(r('hasFieldOrder(a)'),false);
  r('planAttack(a,a)');assert.equal(r('hasFieldOrder(a)'),true);
  r('a.order=null');assert.equal(r('hasFieldOrder(a)'),false);
  r('planMove(a,{x:1,y:0})');assert.ok(r('hasFieldOrder(a)&&!a.holdOrdered'));
  r('planMove(a,a)');assert.ok(r('hasFieldOrder(a)&&a.holdOrdered&&!a.route.length'));
  r('phaseAction();tick(.05)');assert.ok(r("state.phase==='command'&&!hasFieldOrder(a)"));
});

test('the tactical AI can move and focus in one round without reading opponent orders',()=>{
  const run=setupOrders();
  run(`Object.defineProperty(b,'order',{get(){throw Error('opponent plan was read')}});
    Object.defineProperty(b,'route',{get(){throw Error('opponent route was read')}});
    orderEliteAI(a)`);
  assert.ok(run("a.route.length>0&&a.route.every(t=>valid(t.x,t.y))&&a.order.kind==='attack'&&attackDistance(a.route.at(-1),a.order.to)<=a.rng&&lineOfSight(a.route.at(-1),a.order.to)"));
});

test('command withdrawal is immediate, makes hand space, and only locks that elite until next command',()=>{
  const run=engine();
  run(`startBase({openingFunds:[2000,2000]});state.hand=['U01'];deployElite(0,'U01',border(0)[0]);
    const cp=state.captains[0],other=border(0)[1],paid=state.corium[0];state.hand=['U02','U03','U04'];
    planMove(cp,other);state.ready[0]=true;`);
  assert.ok(run("withdrawElite(0,cp)&&!cp.live&&!cp.route.length&&!cp.order&&state.corium[0]===paid"));
  assert.ok(run("!withdrawElite(0,cp)&&state.hand.join('/')==='U03/U04/U01'&&state.library[0]==='U02'"));
  run("state.ready[0]=false");
  assert.ok(run("!deployElite(0,'U01',other)&&deployElite(0,'U03',other)"));
  run("shuffleFieldHand();phaseAction()");
  assert.equal(run("canRedeploy(0,'U01')"),false);
  run("state.hand=['U01'];const wallet=state.corium[0]");
  assert.ok(run("!deployElite(0,'U01',border(0)[0])&&state.corium[0]===wallet"));
  run('commandStart()');
  assert.ok(run("deployElite(0,'U01',border(0)[0])&&state.corium[0]===wallet-70"));
});

test('action withdrawal uses the current berth and can immediately redeploy during boarding',()=>{
  const run=engine();
  run(`startBase({openingFunds:[2000,2000]});state.hand=['U01'];deployElite(0,'U01',border(0)[0]);
    const cp=state.captains[0],paid=state.corium[0];
    state.events.push({type:'carrier',side:0,site:1});phaseAction()`);
  assert.ok(run("state.site[0]===1&&state.voyages[0].from===0&&!withdrawElite(0,cp)"));
  run("Object.assign(cp,border(1)[0]);cp.order={kind:'suppress',to:{x:1,y:1}};state.castQueue.push({unit:cp,target:cp});state.pause=true");
  assert.equal(run("withdrawElite(0,cp)"),false);
  run("state.pause=false");
  assert.ok(run("!withdrawElite(1,cp)&&withdrawElite(0,cp)&&!cp.live&&!state.castQueue.length&&!cp.order&&state.boarders.includes(cp)"));
  assert.ok(run("!deployElite(0,'U01',border(0)[0])&&deployElite(0,'U01',border(1)[0])&&state.corium[0]===paid-70"));
  assert.ok(run('state.boarders.length===0&&state.captains.filter(c=>c.live).length===1'));
});

test('mirrored fleets keep separate redeployment locks for the same elite ID',()=>{
  const run=engine();run(`startBase({openingFunds:[2000,2000]});state.hand=['U01'];state.enemyHand=['U01'];
    deployElite(0,'U01',border(0)[0]);withdrawElite(0,state.captains[0]);`);
  assert.ok(run("!canRedeploy(0,'U01')&&deployElite(1,'U01',border(2)[0])"));
  run("const enemy=state.captains.at(-1);state.winner=0;state.phase='ended'");
  assert.equal(run("withdrawElite(1,enemy)"),false);
});

test('registry validates two additional packages and keeps unreleased factions out of live lists and starters',()=>{
  const run=engine();
  run(`const build=(id,prefix,active)=>{const elites=UNITS.slice(0,9).map((u,i)=>({...u,id:prefix+(i+11),faction:id}));
    UNITS.push(...elites);return {...FactionRegistry.get('union'),id,elites:elites.map(u=>u.id),active,released:active}};
    const fourth=build('delta','D',true),fifth=build('eclipse','E',false);
    FactionRegistry.register(fourth);FactionRegistry.register(fifth)`);
  assert.equal(run("FactionRegistry.all().length===5&&FactionRegistry.active().length===4&&FactionRegistry.roster('delta').length===9"),true);
  assert.equal(run("SESSION_DEFAULT().owned.delta.length===0&&!SESSION_DEFAULT().owned.eclipse"),true);
  for(const expr of ["fourth","{...fifth,id:'BAD ID'}","{...fifth,id:'invalid',n:''}","{...fifth,id:'collision'}"])
    assert.throws(()=>run('FactionRegistry.register('+expr+')'));
  assert.deepEqual([...run("legacyMissions.map(campaignFaction)")],['astra','union','black_comet','astra','union','black_comet','astra','union','black_comet','astra']);
  run("start({enemyDeck:FactionRegistry.get('union').elites.slice(0,8)})");
  assert.equal(run("state.teams.join('/')"),'union/union');
});
test('Cooperation reads all eight adjacent living allied elites, preserves base stats and composes modifiers',()=>{
  const r=engine();
  r(`start();const a=makeCaptain('U01',0,2,1),b=makeCaptain('U02',0,2,2),c1=makeCaptain('U03',0,3,1);
    state.factionBalance.union={perAlly:.05,maxBonus:.10};state.captains=[a];a.atk=100;a.defense=.4;const stat=k=>FieldAbilities.stat(a,k);
    a.route=[{x:2,y:2}];state.troops[0].x=3;state.troops[0].y=1`);
  assert.equal(r("stat('atk')"),100);
  r('state.captains.push(b)');assert.equal(r("stat('atk')"),105);assert.ok(Math.abs(r("stat('defense')")-.42)<1e-10);
  r('state.captains.push(c1)');assert.equal(r("stat('atk')"),110);assert.equal(r("stat('atk')"),110);
  r("c1.x=3;c1.y=2;b.live=false");assert.equal(r("stat('atk')"),105);
  r("FieldAbilities.emit('formation',a);FieldAbilities.emit('formation',a)");assert.ok(r("state.passiveCues.filter(c=>c.unit===a&&c.type==='cooperation').length===1"));
  r("c1.x=4");
  r("b.live=true;b.side=1");assert.equal(r("stat('atk')"),100);
  r("a.modifiers=[{stat:'atk',source:'fixture',flat:-5}];const src=[]");
  assert.equal(r("FieldAbilities.stat(a,'atk',src)"),95);assert.equal(r('src[0].source||src[0].id'),'fixture');assert.equal(r('a.atk'),100);
});
test('Plunder attributes each simultaneous kill by aggregate damage and stable identity, including an explicit attack',()=>{
  const r=engine();
  r(`start();const pirate=makeCaptain('B01',0,3,1),other=makeCaptain('A01',0,3,0),miner=state.troops.find(t=>t.side===1&&!t.foreman);
    Object.assign(miner,{x:3,y:3});state.mines=[];state.obstacles=[];state.factionBalance.black_comet.cargoRate=1;const process=(list,amount=13)=>{Object.assign(miner,{hp:10,carry:amount,fell:false});const wallet=state.corium[0];
      settleHits(list.map(([source,damage])=>({source,target:miner,damage,cue:'hit'})));return state.corium[0]-wallet};
    const shot=(amount)=>{Object.assign(miner,{hp:1,carry:amount,fell:false});const wallet=state.corium[0];
      strikeTrooper(pirate,miner,2);return state.corium[0]-wallet}`);
  assert.equal(r('process([[other,6],[pirate,4],[pirate,4]])'),13);
  assert.equal(r('process([[pirate,7],[other,8]])'),0);
  assert.equal(r('process([[pirate,7],[other,7]])'),0);
  assert.equal(r('process([[other,7],[pirate,7]])'),0);
  assert.equal(r('process([[state.troops.find(t=>!t.side&&!t.foreman),14]])'),0);
  assert.equal(r('process([[state.troops[0],14]])'),0);assert.equal(r('miner.hp'),10);
  assert.equal(r('shot(0)'),0);assert.equal(r('shot(15)'),15);
  r('const money=state.corium[0];strikeTrooper(pirate,miner,100)');
  assert.equal(r('money===state.corium[0]'),true);
  r('miner.foreman=true');assert.equal(r('shot(12)'),0);assert.equal(r('miner.carry'),12);
});
test('Resonance runs once after final damage and never revives, overheals, or heals withdrawn figures',()=>{
  const r=engine();
  r(`start();const a=makeCaptain('A01',0,1,1),b=makeCaptain('A02',0,1,2),dead=makeCaptain('A03',0,2,2);
    state.captains=[a,b,dead];state.troops=[];a.personalPassives=[];a.hp=700;a.curhp=500;b.curhp=b.hp-1;dead.curhp=0;dead.live=false;
    phaseAction();state.left=.05;state.time=14.95;tick(.05)`);
  const recovery=700*r("FieldAbilities.settings(a).healRate")*.8;
  assert.equal(r('a.curhp'),500+recovery);assert.equal(r('b.curhp'),r('b.hp'));assert.equal(r('dead.curhp'),0);
  r("state.round--;FieldAbilities.emit('actionEnd',a)");assert.equal(r('a.curhp'),500+recovery);
  assert.equal(r('state.passiveMetrics.resonance.total'),recovery+1);
});
test('real-time casts revalidate on tick, keep independent round cooldown across recall and stop with the clock',()=>{
  const r=engine();
  r(`start();state.troops=[];const a=makeCaptain('U01',0,1,1),target=makeCaptain('A03',1,2,1);
    const extra=makeCaptain('A08',1,1,2);state.captains=[a,target,extra];planAttack(a,extra,extra);let applied=0;
    FieldAbilities.registerSkill({id:'qa',target:'enemy',range:2,cooldownRounds:3,apply:()=>applied++});a.skillId='qa';
    const cast=()=>FieldAbilities.request(0,a,target)`);
  assert.equal(r('cast()'),false);r('phaseAction()');
  assert.equal(r('FieldAbilities.request(1,a,target)'),false);assert.equal(r('cast()'),true);assert.equal(r('cast()'),false);
  r('target.live=false;tick(.05)');assert.equal(r('applied'),0);assert.equal(r('Object.keys(state.cooldowns).length'),0);
  r("target.live=true;target.x=7");assert.equal(r('cast()'),false);
  r("target.x=2;cast();tick(.05);const startProgress=FieldAbilities.status(a).progress;state.pause=true;tick(.05)");
  assert.equal(r('applied'),1);assert.equal(r('startProgress===FieldAbilities.status(a).progress'),true);
  r("state.pause=false;tick(.05)");assert.ok(r('FieldAbilities.status(a).progress')>r('startProgress'));
  r("a.live=false;const again=makeCaptain('U01',0,1,1);again.skillId='qa';state.captains.push(again);");
  assert.equal(r('FieldAbilities.status(again).name'),'COOLDOWN');
  r("state.round=4;state.phase='command';state.left=23");assert.equal(r('FieldAbilities.status(again).name'),'COOLDOWN');
  r("phaseAction()");assert.equal(r('FieldAbilities.status(again).name'),'READY');
  assert.equal(r("FieldAbilities.status(target,'qa').name"),'COMING SOON');
});

test('cooperating elites use effective attack and defense for ordered fire, but are immune to trooper contact',()=>{
  const r=engine();
  r(`start();const a=makeCaptain('U01',0,3,2),b=makeCaptain('U02',0,2,2),foe=makeCaptain('B01',1,3,3);
    state.factionBalance.union={perAlly:.05,maxBonus:.10};b.role='지원';b.personalPassives=['screen'];state.captains=[a,b,foe];const t=state.troops.find(t=>t.side===1&&!t.foreman);t.x=3;t.y=3;
    state.obstacles=[];state.mines=[];const batch=[];planAttack(a,foe,foe);state.phase='action';resolveTrooperHits(new Map([[a,[t]]]),batch);a.shotsFired=0;
    state.time=12.5;engagement(batch)`);
  assert.ok(r("Math.abs(FieldAbilities.stat(a,'defense')-a.defense*1.05)<1e-8&&a.curhp===a.hp"));
  assert.ok(r("batch.length===1&&Math.abs(batch[0].damage-a.atk*1.05*roundAttackFactor/attackCount(a)*(1-foe.defense)*.85)<1e-8"));
});
test('a captured passive balance is independent of subsequent edits and its source can be inspected',()=>{
  const r=engine();r(`const economy=defaultTrooperEconomy();economy.factions=FactionRegistry.defaults();
    economy.factions.union.perAlly=.08;start({economy});economy.factions.union.perAlly=0;
    const a=makeCaptain('U01',0,1,1),b=makeCaptain('U02',0,2,1);state.captains=[a,b];const src=[]`);
  assert.equal(r("FieldAbilities.settings(a).perAlly"),.08);
  assert.equal(r("FieldAbilities.stat(a,'atk',src)"),r('a.atk*1.08'));assert.equal(r("src[0].id"),'cooperation');
});

test('season one retains distinct base profiles, free skill counts and only registered abilities',()=>{
  const r=engine();
  assert.ok(r("UNITS.length===60&&new Set(UNITS.map(u=>[u.hp,u.atk,u.defense,u.spd,u.rng,u.mov,u.cost].join('/'))).size===60"));
  assert.ok(r("UNITS.every(u=>u.specialty&&u.tactics&&u.weakness&&Array.isArray(u.activeSkills)&&Object.keys(u.growthModifiers).length===0)"));
  assert.ok(r("UNITS.every(u=>FieldAbilities.list(u).length===2+u.personalPassives.length)&&new Set(UNITS.map(u=>u.personalPassives.length)).size===3"));
  r('FactionRegistry.validate()');
});

test('personal cover protects a nearby hauler once and repair clamps to missing health without reviving',()=>{
  const r=engine();
  r(`start();const cover=makeCaptain('A18',0,2,2),second=makeCaptain('A02',0,2,3),pirate=makeCaptain('B07',1,3,3);
    state.mines=[];state.obstacles=[];state.captains=[second,pirate,cover];const crew=activeTroops(0)[1];Object.assign(crew,{x:2,y:2,carry:10,hp:110,maxhp:110});
    const batch=[];queueHit(batch,pirate,crew,60,'shot');settleHits(batch);`);
  assert.ok(r("Math.abs(crew.hp-(110-60*1.38*.88))<1e-8&&state.passiveMetrics.screen.count===1"));
  assert.ok(r("state.passiveCues.some(c=>c.type==='cargo'&&c.label==='화물 사냥')"));
  r("crew.hp=108;FieldAbilities.emit('actionEnd',cover);FieldAbilities.emit('actionEnd',cover)");
  assert.ok(r('crew.hp===110&&state.passiveMetrics.workshop.total===2'));
  r("crew.hp=0;state.round++;FieldAbilities.emit('actionEnd',cover)");assert.equal(r('crew.hp'),0);
});
test('two future actives keep their targets, queued casts and cooldowns independent',()=>{
  const r=engine();
  r(`start();const a=makeCaptain('U03',0,2,2);state.captains=[a];state.troops=[];
    const calls=[];for(const [id,n] of [['one',1],['two',3]])FieldAbilities.registerSkill({id,target:'self',cooldownRounds:n,apply:()=>calls.push(id)});
    a.activeSkills=['one','two'];phaseAction()`);
  assert.equal(r("FieldAbilities.request(0,a,a,'missing')"),false);
  assert.ok(r("FieldAbilities.request(0,a,a,'two')&&FieldAbilities.status(a,'one').name==='READY'&&FieldAbilities.request(0,a,a,'one')"));
  r("FieldAbilities.flush([])");assert.equal(r("calls.join('/')"),'two/one');
  r("state.round++;state.phase='action'");
  assert.ok(r("FieldAbilities.status(a,'one').name==='READY'&&FieldAbilities.status(a,'two').remaining===2"));
});

test('campaign banks an expensive legal hand for an open slot and pays the published price',()=>{
  const r=engine();
  r(`stage=7;start();const short=unitById('A09').cost-15;state.corium[1]=short;state.enemyHand=['A09'];state.enemyLibrary=[];
    const ally=makeCaptain('A04',1,2,3);state.captains=[ally];AIplan(1)`);
  assert.equal(r('state.corium[1]'),r('short'));
  assert.equal(r('state.captains.length'),1);
  r("state.ready[1]=false;state.corium[1]=unitById('A09').cost;AIplan(1)");
  assert.ok(r("state.captains.some(u=>u.id==='A09'&&u.side===1)&&state.corium[1]===0"));
});

function tacticalBoard(adapt){
  const r=setupOrders(adapt);
  r(`state.mines=[];state.obstacles=[];a.x=1;a.y=3;a.rng=5;a.spd=60;a.atk=140;
    b.x=4;b.y=3;b.defense=0;b.curhp=b.hp=1000;
    const fire=()=>{phaseAction();state.time=3+5/attackCount(a);const batch=[];engagement(batch);settleHits(batch);return a.order.result};
    const aim=()=>planAttack(a,b,b);`);
  return r;
}
test('each elite step schedules its second footprint from the movement clock, including the first action tick',()=>{
  for(const [duration,tiles] of [[.5,1],[.5,3],[.375,3],[.3,3],[.15,3]]){
    const r=tacticalBoard(adaptThreeStrike),history=groundHistory(),slow=groundHistory();
    r(`planMove(a,{x:1,y:${3+tiles}});phaseAction();state.stepTime=${duration};
      const heard=[];mute=false;
      FieldSound.play=(kind,pan,actor)=>{if(kind==='step'&&actor===a)heard.push(state.elapsed)}`);
    const state=r('state'),a=r('a'),scheduled=[];
    for(let i=0;i<34;i++){
      const before=a.stepAt;
      r('tick(.05)');
      if(before!==a.stepAt){
        const cues=state.motionCues.filter(c=>c.kind==='step'&&c.unit===a);
        assert.equal(cues.length,1);scheduled.push(cues[0].at);
      }
      // Compare a 20 Hz display that misses the second contact before
      // a fast handoff against a 60 Hz display rendering between fixed ticks.
      slow.sample(state,state.elapsed);
      for(let j=0;j<3;j++)history.sample(state,state.elapsed+j/60);
    }
    const prints=history.sample(state,state.elapsed+2/60).steps;
    assert.deepEqual(slow.sample(state,state.elapsed).steps,prints);
    const heard=r('heard');
    assert.equal(prints.length,tiles*2);assert.equal(heard.length,tiles);
    assert.deepEqual(scheduled,prints.filter((_,i)=>i%2).map(p=>p.at));
    for(let i=0;i<tiles;i++)assert.ok(heard[i]>=scheduled[i]-1e-8&&heard[i]-scheduled[i]<.05);
    assert.equal(a.y,3+tiles);
  }
});
test('an evasive step interrupts a pending boot without printing or playing the old landing',()=>{
  const r=tacticalBoard(adaptThreeStrike),history=groundHistory();
  r(`planMove(a,{x:1,y:6});phaseAction();let heard=0;
    audio=(kind,actor)=>{if(kind==='step'&&actor===a)heard++};
    for(let i=0;i<4;i++)tick(.05)`);
  const state=r('state');
  assert.equal(history.sample(state,state.elapsed).steps.length,1);
  assert.ok(r("FieldAbilities.playerSkill(0,a,{x:2,y:4},'C09')"));
  for(let i=0;i<10;i++){
    r('tick(.05)');
    assert.equal(history.sample(state,state.elapsed).steps.length,1);
  }
  assert.equal(r('heard'),0);
});
test('pause holds elite footfalls and death discards the pending contact',()=>{
  const r=tacticalBoard(adaptThreeStrike);
  r(`planMove(a,{x:1,y:4});phaseAction();let heard=0;
    audio=(kind,actor)=>{if(kind==='step'&&actor===a)heard++};tick(.05);
    state.pause=true;for(let i=0;i<10;i++)tick(.05)`);
  assert.equal(r("state.motionCues.filter(c=>c.kind==='step').length"),1);
  r('state.pause=false;a.live=false;state.elapsed+=.5;advanceMotionCues()');
  assert.equal(r('heard'),0);
  assert.equal(r("state.motionCues.filter(c=>c.kind==='step').length"),0);
});
for(const [name,x,y,result,multiplier] of [
  ['stationary',4,3,'hit',1],['one step along the firing lane',5,3,'graze',.5],['one step off the firing lane',4,4,'evade',0],['two orthogonal steps',4,5,'evade',0],
  ['diagonal displacement',5,4,'evade',0],['returned to original after a route',4,3,'hit',1]
]){
  test('fixed tile volley: '+name,()=>{
    const r=tacticalBoard();r('aim();b.x=5;b.x='+x+';b.y='+y);
    assert.equal(r('fire()'),result);
    assert.ok(r('Math.abs(1000-b.curhp-140*roundAttackFactor/6*'+multiplier+')<1e-8'));
    assert.equal(r('JSON.stringify(a.order.to)'), '{"x":4,"y":3}');
    assert.equal(r('a.order.budget-a.order.remaining'),1);
  });
}
test('prediction and replacement prioritize the sole occupant over the departed original, including a redeployment',()=>{
  for(const predicted of [false,true]){
    const r=tacticalBoard();r(`if(${predicted})b.x=5;planAttack(a,{x:4,y:3});b.x=5;
      b.role='돌격';const fresh=makeCaptain('B02',1,4,3);state.captains.push(fresh);
      const t={side:1,serial:0,x:4,y:3,hp:1000,carry:10};state.troops=[t]`);
    assert.equal(r('fire()'),predicted?'predicted':'hit');
    assert.ok(r('fresh.curhp<fresh.hp&&b.curhp===b.hp&&t.hp===1000'));
  }
  const r=tacticalBoard();r("aim();b.live=false;const fresh=makeCaptain('B01',1,5,3);state.captains.push(fresh)");
  assert.equal(r('fire()'),'miss');assert.ok(r('fresh.curhp===fresh.hp'));
});
test('an enemy elite entering a pre-aimed empty tile takes the 200% critical before its defense',()=>{
  const r=tacticalBoard();
  r('b.x=5;b.defense=.2;planAttack(a,{x:4,y:3});b.x=4');
  assert.equal(r('fire()'),'predicted');
  assert.ok(r("!a.feedback&&state.damageCues.get(b).parts.predicted>0&&tacticalLabel.predicted==='적중'"));
  assert.ok(r('Math.abs(b.hp-b.curhp-140*roundAttackFactor/6*2*.8)<1e-8'));
});
test('troopers entering an empty aimed tile receive ordinary damage and never the critical label',()=>{
  const r=tacticalBoard();
  r('b.x=7;b.y=7;a.role="제어";const t={side:1,serial:1,x:5,y:3,hp:1000,maxhp:1000,carry:10};state.troops=[t];planAttack(a,{x:4,y:3});t.x=4');
  assert.equal(r('fire()'),'hit');
  assert.ok(r("!a.feedback&&state.damageCues.get(t).parts.hit>0&&!t.suppressedRound&&Math.abs(1000-t.hp-140/6)<1e-8"));
});

test('a predicted elite critical does not double collateral firepower damage to an adjacent trooper',()=>{
  const r=tacticalBoard();
  r('a.role="화력";b.role="제어";b.x=5;b.defense=0;const t={side:1,serial:1,x:4,y:4,hp:1000,maxhp:1000,carry:10};state.troops=[t];planAttack(a,{x:4,y:3});b.x=4');
  assert.equal(r('fire()'),'predicted');
  assert.ok(r('Math.abs(b.hp-b.curhp-140/6*2)<1e-8&&Math.abs(1000-t.hp-140/6*.25)<1e-8'));
});

test('independent crossfire combines one graze with one predicted volley',()=>{
  const r=tacticalBoard();r(`const wing=makeCaptain('U03',0,1,5);Object.assign(wing,{x:5,y:5,atk:140,rng:5,spd:60,personalPassives:[]});
    state.captains.push(wing);aim();planAttack(wing,{x:5,y:3});b.x=5;fire()`);
  assert.ok(r("a.order.result==='graze'&&wing.order.result==='predicted'&&Math.abs(1000-b.curhp-140*roundAttackFactor/6*(.5+2))<1e-8"));
});
test('Terrain sight is reciprocal, traces tile interiors, allows one grazed corner and closes a double corner',()=>{
  const r=tacticalBoard();
  for(const object of ['mines','obstacles']){
    r('state.'+object+'=[[2,3]]');assert.equal(r('aim()'),false);r('state.'+object+'=[]');
  }
  r("a.x=1;a.y=1;b.x=3;b.y=3;state.obstacles=[[2,1]]");assert.ok(r('lineOfSight(a,b)&&lineOfSight(b,a)'));
  r("state.mines=[[1,2]]");assert.ok(r('!lineOfSight(a,b)&&!lineOfSight(b,a)&&!aim()'));
  r("state.obstacles=[[3,4],[5,5],[1,2]];state.mines=[[3,1]]");
  assert.ok(r(`Array.from({length:64},(_,k)=>({x:k%8,y:k>>3})).filter(t=>valid(t.x,t.y)).every(p=>
    Array.from({length:64},(_,k)=>({x:k%8,y:k>>3})).filter(t=>valid(t.x,t.y)).every(q=>
      lineOfSight(p,q)===lineOfSight(q,p)&&attackCells(p,4).some(t=>!dist(t,q))===(attackDistance(p,q)<=4&&lineOfSight(p,q))))`));
});
test('failed arrival validates actual position, and a graze also requires clear sight to the escaped unit',()=>{
  const r=tacticalBoard();r("planMove(a,{x:2,y:3});aim();state.obstacles=[[2,3]]");
  assert.equal(r('fire()'),'blocked');assert.ok(r('a.order.expected.x===2&&a.order.actual.x===1&&b.hp===b.curhp&&!b.impact'));
  const g=tacticalBoard();g("a.x=3;a.rng=1;aim();b.y=4;state.obstacles=[[4,4]]");
  assert.equal(g('fire()'),'blocked');assert.ok(g('b.hp===b.curhp&&!b.impact'));
});
test('overwatch overrides other orders, lasts ten seconds alone, and yields to a newly planned order',()=>{
  const r=tacticalBoard();r("aim();planMove(a,{x:2,y:3});planGuard(a)");
  assert.ok(r("!a.route.length&&a.order.kind==='guard'"));r("planAttack(a,b,b)");assert.equal(r('a.order.kind'),'attack');
  r("planGuard(a);planMove(a,{x:2,y:3})");assert.ok(r('!a.order&&a.route.length===1'));
  r("planGuard(a);phaseAction()");assert.equal(r('state.phase'),'action');
  r("for(let i=0;i<199;i++)tick(.05)");assert.equal(r('state.phase'),'action');
  r("tick(.05)");assert.equal(r('state.phase'),'command');
});
test('guard covers one tile even for a sniper and resolves elite then laden then stable crew with a shared attack clock',()=>{
  for(const choice of ['elite','cargo','crew']){
    const r=tacticalBoard();r(`const crew=(serial,carry=0,foreman=false)=>({side:1,serial,x:6,y:3,hp:500,maxhp:500,carry,foreman});
      const t9=crew(9),t2=crew(2),haul=crew(11,10),chief=crew(0,10,true);
      state.troops=[t9,t2,haul,chief];planGuard(a);phaseAction();
      chief.x=t9.x=t2.x=2;haul.x='${choice}'==='crew'?6:2;b.x='${choice}'==='elite'?2:3;
      const h=[];commandIntercepts(h);settleHits(h);commandIntercepts(h);`);
    const expected={elite:'b',cargo:'haul',crew:'t2'}[choice];
    assert.ok(r(`h.length===1&&h[0].target===${expected}&&Math.abs(h[0].damage-140*roundAttackFactor*.3/attackCount(a))<1e-8&&a.intercepts===1`));
  }
});
test('guard holds its tile, fires at the same adjacent target on cadence, and can reacquire late in the action',()=>{
  const r=tacticalBoard();r(`b.x=2;b.y=3;planGuard(a);phaseAction();const h=[];
    commandIntercepts(h);commandIntercepts(h);const first=h.length;
    state.time=3.3;b.y=4;commandIntercepts(h);const second=h.length;
    b.x=4;const chief={side:1,x:1,y:2,hp:110,carry:10,foreman:true};state.troops=[chief];
    state.time=6;commandIntercepts(h);state.obstacles=[[2,3],[1,4]];b.x=2;commandIntercepts(h);
    const blockedCount=h.length;state.obstacles=[];commandIntercepts(h);
    b.curhp=0;b.live=false;chief.foreman=false;state.time=9;commandIntercepts(h)`);
  assert.ok(r('first===1&&second===2&&blockedCount===2&&h.length===4&&h[3].target===chief&&a.x===1&&a.y===3'));
});
test('each guard strike deals 30 percent of the corresponding basic strike across a full action at different speeds',()=>{
  for(const spd of [62,115,230]){
    const play=guard=>{
      const r=tacticalBoard();
      r(`a.spd=${spd};b.x=2;b.y=3;b.defense=.2;
        ${guard?'planGuard(a)':'aim()'};phaseAction();
        const impacts=[],onSettle=settleHits;
        settleHits=hits=>{for(const h of hits)if(h.source===a&&h.target===b)impacts.push([state.time,h.damage]);onSettle(hits)};
        for(let i=0;i<270&&state.phase==='action';i++)tick(BATTLE_STEP)`);
      return JSON.parse(r('JSON.stringify(impacts)'));
    };
    const attack=play(false),guard=play(true);
    assert.equal(attack.length,Math.round(spd/10));assert.equal(guard.length,attack.length);
    guard.forEach(([time,damage],i)=>{
      assert.ok(Math.abs(damage-attack[i][1]*.3)<1e-8);
      assert.ok(Math.abs((time-guard[0][0])-(attack[i][0]-attack[0][0]))<=.051);
    });
  }
});
test('lethal intercept stops the next movement step and the reserved attack',()=>{
  const r=tacticalBoard();r(`a.x=2;a.y=3;b.x=4;b.curhp=1;planGuard(a);
    planMove(b,{x:3,y:2});b.route=[{x:3,y:3},{x:3,y:2}];planAttack(b,a,a);phaseAction();
    for(let i=0;i<260&&state.phase==='action';i++)tick(.05)`);
  assert.ok(r('!b.live&&b.shotsFired===0&&b.motion.actual.length===1&&a.curhp===a.hp'));
});
test('two corner blockers deny contact and offensive ability targeting of a foreman',()=>{
  const r=tacticalBoard();r(`a.x=1;a.y=1;a.rng=1;b.x=2;b.y=2;state.obstacles=[[1,2],[2,1]];
    const t={side:1,x:2,y:2,serial:1,hp:100,maxhp:100,carry:0};state.troops=[t];
    const h=[];resolveTrooperHits(new Map([[a,[t]]]),h);commandIntercepts(h);troopAttack(t,a,h);
    state.obstacles=[];t.foreman=true;b.live=false;const orderOK=planAttack(a,t,t);planAttack(a,t);
    const outcome=resolveTile(a);FieldAbilities.registerSkill({id:'probe',target:'enemy',range:5,cooldownRounds:1,apply:()=>{}});a.activeSkills=['probe'];phaseAction()`);
  assert.ok(r("!h.length&&!orderOK&&outcome.result==='miss'&&!FieldAbilities.request(a.side,a,t,'probe')"));
});

test('home berths halve elite attack damage in both seats and stop protecting an elite after relocation',()=>{
  for(const side of [0,1]){
    const r=tacticalBoard();r(`a.side=${side};b.side=1-a.side;Object.assign(b,border(state.site[b.side])[0]);
      a.x=b.x;a.y=b.y+(b.y===7?-1:1);a.personalPassives=[];b.personalPassives=[];
      const t={side:b.side,...tilePosition(b),hp:110,carry:20,serial:3};state.troops=[t];
      aim();const verdict=fire();const before=b.curhp, priorReceipt=state.damageCues.get(b)?.amount||0;
      settleHits([{source:a,target:b,damage:100,cue:'shot'}]);strikeTrooper(a,t,9999)`);
    assert.ok(r("verdict==='hit'&&before-b.curhp===50&&t.hp===110&&t.carry===20&&state.damageCues.get(b).amount===priorReceipt+50"));
    r("state.site[b.side]=1;settleHits([{source:a,target:b,damage:100,cue:'shot'}])");
    assert.equal(r('before-b.curhp'),150);
  }
});
test('an offensive active can target a docked elite and its drain and damage use the halved loss',()=>{
  const r=engine();r(`startBase();state.phase='action';state.obstacles=[];state.mines=[];state.troops=[];
    const skill=[...SeasonActives.entries.values()].find(e=>e.rule.effect==='drain').rule;
    const u=makeCaptain(UNITS.find(u=>u.activeSkills.includes(skill.id)).id,0,3,1),t=makeCaptain('U01',1,3,0);state.captains=[u,t];u.curhp=u.hp*.3;
    if(!FieldAbilities.request(0,u,t,skill.id))throw Error('dock cast denied');
    state.elapsed+=1;const hits=[];FieldAbilities.flush(hits);const raw=hits[0].damage,hp=t.curhp,own=u.curhp;settleHits(hits)`);
  assert.ok(r('Math.abs(hp-t.curhp-raw*.5)<1e-7&&Math.abs(u.curhp-own-raw*.25)<1e-7'));
});
test('ordinary troopers and foremen carry exactly ten at small deposits and twenty at large deposits in every sector',()=>{
  for(const stage of [1,6,11,16,20])for(const index of [0,1,2]){
    const r=engine();r(`stage=${stage};start();const chief=state.troops[0],crew=state.troops[1];state.captains=[];state.troops=[chief,crew];state.mineSelection[0].fill(true);for(const t of state.troops){Object.assign(t,state.mineFaces[${index}][0],{mine:${index},mode:'mining',progress:4.999});troopStep(t,.05)}`);
    const value=index===0?20:10;
    assert.ok(r(`crew.carry===${value}&&chief.carry===${value}`));
    r('Object.assign(chief,border(0)[0],{hp:1});troopStep(chief,1);const cue=state.deliveryCues.at(-1)');
    assert.ok(r(`chief.carry===0&&cue.amount===${value}&&state.corium[0]===300+${value}&&chief.hp===11.5`));
  }
});
test('50th action settles before score adjudication, draws grant no progression, and an earlier ore goal wins immediately',()=>{
  for(const [home,away,winner] of [[310,311,1],[311,310,0],[311,311,2]]){
    const r=tacticalBoard();r(`state.round=50;state.corium=[${home},${away}];planGuard(a);phaseAction();`);assert.equal(r('state.winner'),null);
    // Overwatch-only rounds retain their full ten seconds even at the round limit.
    r('for(let i=0;i<199;i++)tick(.05)');assert.equal(r('state.winner'),null);assert.equal(r('state.round'),50);
    r('tick(.05)');assert.equal(r('state.winner'),winner);assert.equal(r('state.round'),50);
    assert.equal(r('state.endReason'),winner===2?'round-score-tie':'round-score');
    assert.equal(r('unlocked'),1);
  }
  const r=tacticalBoard();r("state.round=3;state.corium=[3495,2400];const t={side:0,serial:1,...border(0)[0],hp:110,maxhp:110,mode:'back',carry:10,move:.72,lane:1};state.troops=[t];tick(.05)");
  assert.ok(r("state.winner===0&&state.round===3&&state.endReason==='ore-goal'"));
});
test('every season-one ID has three original field-story lines distinct from its combat statistics',()=>{
  const rows=vm.runInNewContext(source('captains.js')+';UNITS');
  const stories=vm.runInNewContext(source('v17/elite-stories.js')+';EliteStories');
  assert.deepEqual(Object.keys(stories).sort(),Array.from(rows,u=>u.id).sort());
  for(const lines of Object.values(stories))assert.ok(lines.length===3&&lines.every(l=>l.length>=10&&l.length<75));
  assert.equal(new Set(Object.values(stories).flat()).size,180);
});
test('each carrier starts with its own nearest reachable small mine, with stable mine-number ties',()=>{
 const r=engine();
 for(let stage=1;stage<=20;stage++)for(let dock=0;dock<4;dock++){
  r(`stage=${stage};start({sites:[${dock},${(dock+2)%4}]})`);
  for(const side of [0,1]){
   assert.ok(r(`(()=>{
     const open=state.mineSelection[${side}],docks=border(state.site[${side}]).filter(p=>valid(p.x,p.y));
     const seen=new Set(docks.map(cellKey)),q=docks.map(p=>[p,0]),cost=state.mines.map(()=>Infinity);
     for(let i=0;i<q.length;i++){const [p,d]=q[i];state.mines.forEach(([x,y],m)=>{if(state.mineFaces[m].some(face=>!dist(face,p)))cost[m]=Math.min(cost[m],d)});
       for(const n of neighbors(p.x,p.y))if(valid(n.x,n.y)&&!seen.has(cellKey(n))){seen.add(cellKey(n));q.push([n,d+1])}}
     const first=cost.indexOf(Math.min(...cost.slice(1)),1);
     return first>0&&Number.isFinite(cost[first])&&open.filter(Boolean).length===1&&open[first]&&
       !state.mineSelection[1-${side}][first]&&activeTroops(${side}).every(t=>t.mine===first)
   })()`));
  }
 }
});

test('season roles come from the registry with faction, role and optional personal layers',()=>{
  const r=engine();
  assert.ok(r("UNITS.every(u=>FieldAbilities.list(u).map(p=>p.scope).join()===['faction','role',...u.personalPassives.map(()=> 'personal')].join())"));
  assert.ok(r("UNITS.every(u=>!(u.role==='수호'&&u.personalPassives.includes('screen'))&&!(u.role==='지원'&&u.personalPassives.includes('medic')))"));
});
test('sacrifice splits one basic hit before recipient armor and never transfers splash or chains back',()=>{
  const r=tacticalBoard();r("a.role='돌격';b.role='지원';a.x=3;a.rng=2;const g=makeCaptain('A02',1,4,4);g.personalPassives=[];g.defense=.5;state.captains.push(g);const base=g.curhp;const h=[];normalImpact(a,b,100,h,{});settleHits(h)");
  assert.ok(r("b.curhp===b.hp&&base-g.curhp===50&&state.passiveMetrics.sacrifice.total===50"));
  r("state.economy.rolePassives.sacrifice=.5;const k=[];normalImpact(a,b,100,k,{});roleImpact(a,b,25,k,{spread:true});settleHits(k)");
  assert.ok(r("base-g.curhp===75&&b.hp-b.curhp===75&&k.length===3"));
});
test('sacrifice checks elite attack range and sight, and rejects crew attacks before damage redirection',()=>{
  for(const trooper of [false,true]){
    const r=tacticalBoard();
    r(`a.x=2;a.y=3;a.rng=1;b.x=3;b.y=3;b.role='지원';b.personalPassives=[];
      const source=${trooper} ? {side:0,x:2,y:3,serial:7,variant:1,hp:100,maxhp:100}:a;
      const guard=makeCaptain('A02',1,4,3);guard.defense=0;guard.personalPassives=[];
      state.captains.push(guard);
      const shoot=()=>{state.elapsed+=.05;const hits=[];
        normalImpact(source,b,10,hits,{aim:tilePosition(b)});settleHits(hits);return hits[0]};`);
    if(trooper){
      // Crew strikes cannot reach elites at all, including before sacrifice.
      assert.ok(r("shoot()===undefined&&b.curhp===b.hp&&guard.curhp===guard.hp"));
      r('guard.x=3;guard.y=4;');
      assert.ok(r("shoot()===undefined&&b.curhp===b.hp&&guard.curhp===guard.hp"));
      r('guard.x=2;guard.y=4');
      assert.ok(r("shoot()===undefined&&b.curhp===b.hp&&guard.curhp===guard.hp&&!state.damageCues.has(b)&&!state.damageCues.has(guard)"));
    }else{
      assert.ok(r("shoot().target===b&&b.curhp===b.hp-10&&guard.curhp===guard.hp"));
      r('guard.x=3;guard.y=4;');
      assert.ok(r('const h=shoot();h.target===guard&&h.aim.x===guard.x&&h.aim.y===guard.y&&state.damageCues.get(b).protected'));
    }
  }
  const r=tacticalBoard();r(`a.x=1;a.y=2;a.rng=3;b.x=4;b.y=2;b.role='지원';
    const g=makeCaptain('A02',1,4,3);state.captains.push(g);state.obstacles=[[3,3]]`);
  assert.ok(r('lineOfSight(a,b)&&!lineOfSight(a,g)&&!RolePassives.protector(b,a)'));
  r('state.obstacles=[];a.modifiers=[{stat:"rng",flat:-1,source:"test"}]');
  assert.ok(r('!RolePassives.protector(b,a)'));
});
test('sacrifice receipts follow the protector and keep other hits on either elite separate',()=>{
  const r=tacticalBoard();
  r(`b.role='지원';a.x=3;a.rng=2;const g=makeCaptain('A02',1,4,4);g.personalPassives=[];g.defense=.5;
    state.captains.push(g);const h=[];normalImpact(a,b,20,h,{});roleImpact(a,g,8,h,{});settleHits(h);
    const receipt=u=>state.damageCues.get(u),guardCue=state.passiveCues.find(c=>c.type==='sacrifice')`);
  assert.ok(r("guardCue.unit===g&&guardCue.x===g.x&&guardCue.y===g.y&&receipt(g).sacrifice===10&&receipt(g).amount===4"));
  assert.ok(r("receipt(b).protected&&receipt(b).amount===0&&receipt(b).sacrifice==null&&b.curhp===b.hp"));
  r("const splash=[];roleImpact(a,b,3,splash,{spread:true});settleHits(splash)");
  assert.ok(r("receipt(b).protected&&receipt(b).amount===3"));
  r("state.elapsed+=.05;state.economy.rolePassives.sacrifice=.5;const partial=[];normalImpact(a,b,20,partial,{});settleHits(partial)");
  assert.ok(r("receipt(g).sacrifice===5&&receipt(g).amount===0&&!receipt(b).protected&&receipt(b).amount===10"));
});
test('sacrifice displays actual health lost after shields and overkill, including a fully absorbed hit',()=>{
  const r=tacticalBoard();
  r(`a.x=3;a.rng=2;const g=makeCaptain('A02',1,4,4);g.personalPassives=[];g.defense=0;g.curhp=7;
    g.activeEffects={shield:{id:'C07',until:state.elapsed+4,strength:20}};state.captains.push(g);
    const strike=()=>{const h=[];normalImpact(a,b,20,h,{});settleHits(h)};strike()`);
  assert.ok(r("state.damageCues.get(b).protected&&state.damageCues.get(g).sacrifice===0&&g.curhp===7"));
  r("state.elapsed+=.05;strike()");
  assert.ok(r("state.damageCues.get(g).sacrifice===7&&g.fell&&state.damageCues.get(b).protected&&b.hp===b.curhp"));
});
test('pursuit spends only remaining scheduled volleys after actual death and preserves the ordered tile',()=>{
  const r=tacticalBoard();r("a.role='돌격';b.role='화력';b.curhp=1;const t=makeCaptain('B11',1,5,3);t.personalPassives=[];state.captains.push(t);aim();phaseAction();state.time=4;const first=[];engagement(first);settleHits(first);state.time=6;const second=[];engagement(second);settleHits(second)");
  assert.ok(r("!b.live&&t.curhp<t.hp&&a.shotsFired===2&&a.order.remaining===4&&a.order.to.x===4&&a.pursuitAim.to.x===5"));
});
test('one splash is armored and credited to its gunner, with no repeats, friendly fire or foreman target',()=>{
  const r=tacticalBoard();r("a.role='화력';b.role='돌격';const t=makeCaptain('B07',1,4,4);t.personalPassives=[];t.defense=.5;const ally=makeCaptain('U19',0,3,2);state.captains.push(t,ally);const hp=t.curhp;aim();phaseAction();const h=[];orderedStrike(a,{result:'hit',target:b},b,h,100);settleHits(h)");
  assert.ok(r("h.length===2&&b.hp-b.curhp===100&&hp-t.curhp===12.5&&ally.hp===ally.curhp&&state.passiveMetrics.splash.total===12.5"));
});
test('only a control elite prediction critical can suppress the struck elite',()=>{
  for(const [role,multiplier,predicted,locked] of [
    ['제어',2,false,false],['제어',1,true,false],['화력',2,true,false],['제어',2,true,true]
  ]){
    const r=tacticalBoard();
    r(`a.role='${role}';state.economy.tactics.predicted=${multiplier};b.role='돌격';
      if(${predicted})b.x=5;planAttack(a,{x:4,y:3});b.x=4;fire()`);
    assert.equal(r('b.suppressedRound===state.round+1'),locked);
  }
});
test('suppression immobilizes even a one-tile mover for the next action only',()=>{
  const r=tacticalBoard();r(`a.role='제어';b.mov=1;b.x=5;planAttack(a,{x:4,y:3});b.x=4;fire();
    const h=[];orderedStrike(a,{result:'predicted',target:b},b,h,10);settleHits(h)`);
  assert.ok(r("FieldAbilities.stat(b,'mov')===1&&state.passiveMetrics.suppression.count===1"));
  r("commandStart();b.activeSkills=['C09','C03','C07']");
  assert.ok(r("FieldAbilities.stat(b,'mov')===0&&movementRoutes(b).size===1&&!planMove(b,{x:5,y:3})"));
  r("phaseAction()");
  assert.ok(r("!FieldAbilities.playerSkill(1,b,{x:5,y:3},'C09')&&!FieldAbilities.playerSkill(1,b,{x:5,y:3},'C03')"));
  assert.ok(r("FieldAbilities.playerSkill(1,b,b,'C07')"));
  r("commandStart();phaseAction()");
  assert.ok(r("FieldAbilities.stat(b,'mov')===1&&FieldAbilities.playerSkill(1,b,{x:5,y:3},'C09')"));
});
test('adjacent allies cannot displace a suppressed elite and later criticals can renew the lock',()=>{
  const r=tacticalBoard();r(`a.role='제어';b.mov=3;b.suppressedRound=state.round+1;commandStart();
    const ally=makeCaptain('B07',1,5,3);state.captains.push(ally);
    aim();const plannedIntoSuppressed=planMove(ally,b);ally.route=[tilePosition(b)];phaseAction();stepElites([ally]);
    const h=[];orderedStrike(a,{result:'predicted',target:b},b,h,10);settleHits(h)`);
  assert.ok(r("!plannedIntoSuppressed&&b.x===4&&b.y===3&&!b.exchangeLeader&&FieldAbilities.stat(b,'mov')===0"));
  r("commandStart()");assert.equal(r("FieldAbilities.stat(b,'mov')"),0);
  r("commandStart()");assert.equal(r("FieldAbilities.stat(b,'mov')"),3);
});
test('aid measures missing HP once',()=>{
  const r=tacticalBoard();r("a.role='지원';const friend=makeCaptain('U05',0,2,3);friend.curhp=friend.hp-7;state.captains.push(friend);FieldAbilities.emit('actionEnd',a);friend.curhp-=1;FieldAbilities.emit('actionEnd',a)");
  assert.ok(r("friend.curhp===friend.hp-1&&state.passiveMetrics.aid.total===7"));
});
test('elite prices in the roster, both hands and recalls use five-corium increments',()=>{
  const r=engine();r('startBase()');
  assert.ok(r('UNITS.length===60&&UNITS.every(u=>u.cost>0&&u.cost%5===0)'));
  assert.equal(r('[0,1,2.5,157,158,697,67.5].map(roundEliteCost).join()'),'0,5,5,155,160,695,70');
  for(const side of [0,1]){
    assert.ok(r(`UNITS.every(u=>{
      if(deployCost(${side},u.id)!==u.cost)return false;
      state.withdrawals[${side}][u.id]={discount:true};
      return deployCost(${side},u.id)===5*Math.round(u.cost*.30/5);
    })`));
  }
});
test('recall price is paid once on success, and recall cooldown follows this elite through redeployment',()=>{
  const r=engine();r("startBase({openingFunds:[1000,1000]});state.hand=['U02'];const dock=border(0)[0];deployElite(0,'U02',dock);const u=state.captains.at(-1);phaseAction();withdrawElite(0,u);const fee=deployCost(0,'U02');state.corium[0]=fee-.1");
  assert.ok(r("fee===65&&!deployElite(0,'U02',dock)&&deployCost(0,'U02')===fee"));
  r("state.corium[0]=fee;deployElite(0,'U02',dock);const redeployed=state.captains.at(-1)");
  assert.ok(r("state.corium[0]===0&&deployCost(0,'U02')===215&&!withdrawElite(0,redeployed)&&recallRemaining(redeployed)===3"));
  r('commandStart();commandStart()');assert.equal(r('recallRemaining(redeployed)'),1);
  r('commandStart()');assert.ok(r('withdrawElite(0,redeployed)&&recallRemaining(redeployed)===3'));
});
test('a range-two shot cannot cross a mine or obstacle directly in front, including actual hit settlement',()=>{
  for(const kind of ['mines','obstacles']){
    const r=tacticalBoard();r("a.x=2;a.y=3;a.rng=2;b.x=4;b.y=3;aim();phaseAction();state."+kind+"=[[3,3]];const h=[];queueHit(h,a,b,100,'shot');state.time=4;engagement(h);settleHits(h)");
    assert.ok(r("!attackCells(a,2).some(p=>p.x===4&&p.y===3)&&a.order.result==='blocked'&&h.length===0&&b.curhp===b.hp"));
  }
});

test('legacy commander migrates without awarding unverified clears or altering formations',()=>{
  const run=engine();
  const old=run(`JSON.stringify({faction:'astra',deck:SESSION_DEFAULT().owned.astra,stage:9,unlocked:10,activePreset:3,credits:917,sound:false,presets:{'astra|3':SESSION_DEFAULT().owned.astra},owned:SESSION_DEFAULT().owned})`);
  run(`profileDb.legacy={data:JSON.parse(${JSON.stringify(old)})};loadProfile('legacy')`);
  assert.equal(run('profileData.progressVersion'),3);
  assert.equal(run("JSON.stringify([prefFaction,stage,unlocked,activePreset,profileData.credits,sound])"),'["astra",15,20,3,917,false]');
  assert.equal(run("JSON.stringify(deck)===JSON.stringify(profileData.presets['astra|3'])"),true);
  assert.equal(run('missionLog().completed.length+Object.keys(profileData.growth).length'),0);
  assert.equal(run('recordMission(0)||!recordMission(10)||recordMission(10)'),false);
  assert.equal(run("JSON.stringify(missionLog().completed)"),'[10]');
});

test('expedition settings and portable journal validate ranges and ignore unsupported unit growth',()=>{
  const run=engine();
  const clean=JSON.parse(run(`JSON.stringify(cleanExpedition({
    menuPrefs:{musicVolume:105,sfxVolume:-3,fps:120,quality:'low',particles:false},
    growth:{U01:{tier:5,level:30},B02:{tier:2,level:31},unknown:{tier:1,level:1}},
    journal:{s1:{completed:[1,1,-1,0.5],unlocked:['intro','bad space'],read:['intro','intro']},oops:{}}
  }))`));
  assert.deepEqual(clean.growth,{U01:{tier:5,level:30}});
  assert.deepEqual(clean.journal,{s1:{completed:[1],unlocked:['intro'],read:['intro']}});
  assert.deepEqual([clean.menuPrefs.musicVolume,clean.menuPrefs.sfxVolume,clean.menuPrefs.fps,clean.menuPrefs.quality,clean.menuPrefs.particles],[100,0,60,'low',false]);
});

test('season active library has 19 definitions and every elite carries Evasive Step in slot one',()=>{
  const r=engine();r('start()');
  assert.equal(r("SeasonActives.entries.size"),19);
  assert.equal(r("[1,2,3].map(n=>UNITS.filter(u=>u.activeSkills.length===n).length).join('/')"),'0/36/24');
  assert.ok(r("UNITS.every(u=>u.activeSkills[0]==='C09'&&/^C0[134578]$/.test(u.activeSkills[1])&&u.activeSkills.length<=3&&(u.activeSkills.length===2||SeasonActives.entries.get(u.activeSkills[2]).rule.faction===u.faction))"));
  assert.ok(r("[...SeasonActives.entries].every(([id,{rule}])=>{const holders=UNITS.filter(u=>u.activeSkills.includes(id));return !rule.owner&&(id==='C09'?holders.length===UNITS.length:rule.faction?holders.length===2:FactionRegistry.active().every(f=>holders.some(u=>u.faction===f.id)))&&holders.every(u=>!rule.faction||rule.faction===u.faction)})"));
  assert.ok(r("FactionRegistry.active().every(f=>[...SeasonActives.entries.values()].filter(({rule:s})=>s.faction===f.id&&s.category==='세력 전용').length===4&&UNITS.filter(u=>u.faction===f.id&&u.activeSkills.some(id=>SeasonActives.entries.get(id).rule.faction)).length===8)"));
});
test('every shipped active validates a legal action, winds up and settles on its own cooldown',()=>{
  const r=engine();
  for(const id of JSON.parse(r('JSON.stringify([...SeasonActives.entries.keys()])'))){
    r(`startBase({skillSides:[]});state.mines=[];state.obstacles=[];state.troops=[];state.phase='action';
      {const def=SeasonActives.entries.get('${id}').rule,u=makeCaptain(UNITS.find(v=>v.activeSkills.includes(def.id)).id,0,3,3);
       const foe=makeCaptain('B01',1,def.effect==='pull'?5:4,3),ally=makeCaptain('U01',0,3,4);
       state.captains=[u,foe,ally];ally.curhp=100;u.curhp*=.7;
       const t=def.target==='self'?u:def.target==='ally'?ally:def.target==='enemy'?foe:def.target==='area'?{x:4,y:3}:{x:3,y:2};
       if(!FieldAbilities.request(0,u,t,def.id))throw Error(def.id+' request');
       const hits=[];FieldAbilities.flush(hits);if(!!state.castQueue.length!==(def.castTime>0))throw Error('incorrect windup '+def.id);
       state.elapsed+=1;FieldAbilities.flush(hits);settleHits(hits);
       if(FieldAbilities.status(u,def.id).name!=='COOLDOWN'||state.skillMetrics[def.id]?.casts!==1)throw Error(def.id+' resolution');
       if(state.skillCues.filter(c=>c.label===def.name&&c.caster===u.deployment).length!==1)throw Error('release label '+def.id);
       if(def.effect==='evac'&&!inHomeBerth(ally)||def.effect==='swap'&&(u.y!==4||ally.y!==3)||def.effect==='wall'&&!blocked(t.x,t.y))throw Error(def.id+' placement');
       for(let i=0;i<180;i++){state.elapsed+=.05;const h=[];SeasonActives.tickZones(h);settleHits(h)}
       if(def.effect==='wall'){
         if(!blocked(t.x,t.y)||state.zones[0].expiresRound!==state.round+2)throw Error(def.id+' round duration');
         state.round++;SeasonActives.expireRoundZones();if(!blocked(t.x,t.y))throw Error(def.id+' next round');
         state.round++;SeasonActives.expireRoundZones();
       }
       if(state.zones.length||state.wallCells.size)throw Error(def.id+' expiration');
      }`);
  }
});
test('invalidated casts refund the cooldown and shield and cover record only their own absorption',()=>{
  const r=engine();r(`startBase({skillSides:[]});state.phase='action';state.mines=[];state.obstacles=[];state.troops=[];
    const u=makeCaptain('U02',0,2,3),v=makeCaptain('B01',1,3,3);state.captains=[u,v];
    FieldAbilities.request(0,u,u,'FU02');FieldAbilities.request(0,u,u,'C07');state.elapsed+=1;FieldAbilities.flush([]);
    const hp=u.curhp;settleHits([{source:v,target:u,damage:50,cue:'hit'}])`);
  assert.ok(r("hp===u.curhp&&state.skillMetrics.FU02.prevented===11&&state.skillMetrics.C07.absorbed===39"));
  r(`const p=makeCaptain('U07',0,2,4);state.captains.push(p);FieldAbilities.request(0,p,v,'C01');v.x=7;state.elapsed++;FieldAbilities.flush([])`);
  assert.ok(r("!FieldAbilities.status(p,'C01').remaining&&state.skillMetrics.C01.failed===1"));
});

test('authored terrain counts, disjoint coordinates, docks and connected round trips in all twenty missions',()=>{
  const r=engine(),counts=[2,2,2,2,2,0,0,0,0,0,3,5,6,2,7,4,6,5,7,2];
  for(let n=1;n<=20;n++){
    r('stage='+n+';startBase({environmentSeed:1443})');
    assert.equal(r('state.obstacles.length'),counts[n-1]);
    assert.ok(r(`state.mines.length===3&&RegionEnvironment.connected(state.mines,state.obstacles)&&
      new Set([...state.mines,...state.obstacles].map(p=>p.join())).size===3+state.obstacles.length&&
      [...state.mines,...state.obstacles].every(([x,y])=>x>=0&&x<8&&y>=0&&y<8&&![0,1,2,3].flatMap(border).some(p=>p.x===x&&p.y===y))`));
  }
});
test('rockfall is capped, excludes occupied berths, reopens sight and invalidates cached ore routes on destruction',()=>{
  const r=engine();
  r(`stage=6;startBase({environmentSeed:143});const env=state.environment;
    const before=oreDistance('dock0',border(0));commandStart();commandStart();
    const first=env.rocks[0],after=oreDistance('dock0',border(0));
    const source=neighbors(first.x,first.y).find(p=>valid(p.x,p.y));const elite=makeCaptain('U01',0,source.x,source.y);state.captains=[elite];`);
  assert.ok(r(`first.hp===3&&env.rocks.length===1&&before!==after&&after[cellKey(first)]===-1&&
    !state.troops.some(t=>!dist(t,first))&&!lineOfSight(elite,first)&&planAttack(elite,first)&&elite.order.structure==='rock'`));
  r(`elite.atk=3000;elite.spd=250;phaseAction();state.time=8;for(let i=0;i<25;i++)engagement([]);
    if(first.hp!==2)throw Error('split shots');RegionEnvironment.hitRock(first);RegionEnvironment.hitRock(first);`);
  assert.ok(r(`valid(first.x,first.y)&&env.rocks.length===0&&oreDistance('dock0',border(0))[cellKey(first)]>=0&&lineOfSight(elite,first)`));
  r(`for(let i=4;i<=30;i++){commandStart();RegionEnvironment.begin();if(env.rocks.length>7||!RegionEnvironment.connected(state.mines,state.obstacles))throw Error('blocked')}`);
  assert.equal(r('env.rocks.length'),7);
  r("const removed=env.rocks[0];for(let i=0;i<3;i++)RegionEnvironment.hitRock(removed);RegionEnvironment.begin();commandStart();commandStart()");
  assert.equal(r('env.rocks.length'),6);r('commandStart()');assert.equal(r('env.rocks.length'),7);
});
test('every starting obstacle is destructible in three legal attack commands and mines stay intact',()=>{
  const r=engine();
  for(let stage=1;stage<=20;stage++){
    r(`stage=${stage};startBase({environmentSeed:5});`);
    assert.ok(r('state.obstacles.every(([x,y])=>RegionEnvironment.rockAt({x,y})?.hp===3)&&state.mines.every(([x,y])=>!RegionEnvironment.rockAt({x,y}))'));
  }
  r(`stage=1;startBase({environmentSeed:5});state.troops=[];
    const rock=RegionEnvironment.rockAt({x:1,y:3}),attacker=makeCaptain('U05',0,1,4);
    state.captains=[attacker];const remaining=[];
    for(let i=0;i<3;i++){
      if(!planAttack(attacker,rock))throw Error('obstacle target');phaseAction();
      for(let n=0;n<320 && state.phase==='action';n++)tick(.05);
      remaining.push(rock.hp);
    }`);
  assert.equal(r('remaining.join()'),'2,1,0');
  assert.ok(r('valid(rock.x,rock.y)&&lineOfSight(attacker,rock)&&planMove(attacker,rock)'));
});
test('same environment seed reproduces terrain for both seats; the next announced vein stays active for three rounds',()=>{
  const r=engine();
  r(`function trace(n,sites){stage=n;startBase({environmentSeed:391,sites});const rows=[];
    for(let i=0;i<12;i++){const e=state.environment;rows.push([e.current,e.next,e.warning,e.rocks.map(v=>[v.x,v.y])]);RegionEnvironment.finish();commandStart()}return rows}`);
  for(const n of [6,11,16])assert.ok(r(`JSON.stringify(trace(${n},[0,2]))===JSON.stringify(trace(${n},[0,2]))`));
  r('const cycles=trace(11,[2,0])');
  assert.ok(r('cycles.every(([at,next],i)=>at!==next&&(!i||i%3?(!i||cycles[i-1][0]===at):cycles[i-1][1]===at))&&new Set(cycles.slice(0,9).map(c=>c[0])).size===3'));
});
test('pulse announces before orders, resolves exactly once at early action end, honors escape and foreman survival',()=>{
  const r=engine();r(`stage=16;startBase({environmentSeed:2026});commandStart();commandStart();const env=state.environment,area=env.warning;
    const unit=makeCaptain('U01',0,area.x,area.y),away=makeCaptain('A01',1,(area.x+3)%8,area.y);
    const crew=state.troops.find(t=>!t.foreman),chief=state.troops.find(t=>t.foreman);
    state.captains=[unit,away];state.troops=[crew,chief];Object.assign(crew,area,{hp:20});Object.assign(chief,area,{hp:4});
    state.mineSelection=[[false,false,false],[false,false,false]];phaseAction();tick(.05);RegionEnvironment.finish()`);
  assert.ok(r("area.size===2&&env.warning===null&&env.resolved===3&&state.round===4&&unit.hp-unit.curhp===30&&away.curhp===away.hp&&chief.hp===1&&crew.fell&&state.damageCues.has(unit)&&state.carrierHP.every(v=>v===1600)"));
});
test('carrier volleys respect berth sight, relocation, and simultaneous destruction on the fixed combat tick',()=>{
  const r=engine();r(`startBase({skillSides:[]});state.mines=[];state.obstacles=[];state.troops=[];
    const a=makeCaptain('U01',0,3,2),b=makeCaptain('A01',1,3,5);state.captains=[a,b];
    a.rng=b.rng=2;a.spd=b.spd=10;state.obstacles=[[2,1],[3,1],[4,1]];`);
  assert.equal(r('planHullAttack(a)'),false);
  r('state.obstacles=[];planHullAttack(a);state.site[1]=1');
  assert.equal(r('resolveTile(a).result'),'miss');
  r('state.site[1]=2;planHullAttack(a);planHullAttack(b);state.carrierHP=[1,1];phaseAction();state.time=7.98;tick(.05)');
  assert.ok(r("state.endReason==='both-carriers-lost'&&state.winner===2&&a.curhp===a.hp&&b.curhp===b.hp"));
  for(const side of [0,1]){
    r('startBase();state.carrierHP['+side+']=0;tick(.05)');
    assert.ok(r("state.winner==="+(1-side)+"&&state.endReason==='carrier-destroyed'"));
  }
});
test('3499 ore plays on, 3500 ore wins in either seat, and stage objectives show the live ore goal and carrier victory',()=>{
  const r=engine();
  for(const side of [0,1]){
    r('startBase();state.corium=['+[3499,3499]+'];tick(.05)');assert.equal(r('state.winner'),null);
    r('state.corium['+side+']=3500;tick(.05)');assert.equal(r('state.winner'),side);assert.equal(r('state.endReason'),'ore-goal');
  }
  assert.match(source('v17/shell.js'),/class="missionGoal">코리움 \$\{CFG\.goal\.toLocaleString.*?선점 또는 적 캐리어 격침/);
});
test('v2 journal and archive references follow mission identity once, including the original final guardian',()=>{
  const r=engine();r(`const legacy={stage:7,unlocked:10,progressVersion:2,journal:{s1:{completed:[4,7,10],read:['mission-4','mission-10'],unlocked:['chapter-2','mission-7']}}};
    const converted=cleanExpedition(legacy)`);
  assert.equal(r('JSON.stringify(converted.journal.s1.completed)'),'[6,11,20]');
  assert.ok(r("converted.stage===11&&converted.unlocked===20&&converted.journal.s1.read.includes('mission-20')&&converted.journal.s1.unlocked.includes('mission-11')&&JSON.stringify(cleanExpedition(converted))===JSON.stringify(converted)"));
});
test('the full commander values the announced vein, avoids a lethal pulse and can deliberately clear rock',()=>{
  const r=engine();
  r(`stage=11;startBase({campaignDifficulty:false,environmentSeed:8});commandStart();commandStart();commandStart();
    const boosted=state.environment.current;state.mineSelection[1].fill(false);AIplan(1)`);
  assert.equal(r('state.mineSelection[1][boosted]'),true);
  r(`stage=16;startBase({campaignDifficulty:false});state.troops=[];state.obstacles=[];
    const u=makeCaptain('U01',1,3,3);u.curhp=5;state.captains=[u];state.environment.warning={x:3,y:3,size:2};
    orderEliteAI(u)`);
  assert.ok(r('u.route.length>0&&!RegionEnvironment.inside(u.route.at(-1))'));
  r(`stage=6;startBase({campaignDifficulty:false});state.troops=[];state.obstacles=[[3,4]];
    const q=makeCaptain('U01',1,3,3);q.mov=0;q.rng=1;state.captains=[q];state.mines=[[3,5],[3,6],[4,6]];
    state.environment.rocks=[{x:3,y:4,hp:100,maxHP:100}];orderEliteAI(q)`);
  assert.equal(r('q.order.structure'),'rock');
});

test('all three presets shorten in order to five and ownership survives a save/reload',()=>{
  const db=storage(),session=storage(),r=engine(db,session);
  r(`const before=SESSION_DEFAULT(),ids=before.owned.union=UNITS.filter(u=>u.faction==='union').slice(0,8).map(u=>u.id);before.deck=ids.slice().reverse();
    before.presets={'union|1':ids,'union|2':ids.slice().reverse(),'union|3':[]};profileDb.old={data:before};
    localStorage.setItem(PROFILE_DB,JSON.stringify(profileDb));loadProfile('old');save()`);
  const restored=engine(db,session);
  assert.ok(restored("deck.join()==='U08,U07,U06,U05,U04'&&profileData.presets['union|1'].join()==='U01,U02,U03,U04,U05'&&profileData.presets['union|2'].join()===deck.join()&&!profileData.presets['union|3'].length&&profileData.owned.union.length===11&&canLaunch()"));
});
test('token swap costs 300 in either phase and insufficient ore leaves both piles and funds intact',()=>{
  for(const phase of ['command','action']){
    const r=engine();r("startBase();state.phase='"+phase+"';state.corium[0]=299;const hand=state.hand.join(),stock=state.library.join();function uiSound(){}");
    assert.ok(r("!shuffleFieldHand()&&state.corium[0]===299&&state.hand.join()===hand&&state.library.join()===stock"));
    assert.ok(r("state.corium[0]=300;shuffleFieldHand()&&state.corium[0]===0&&new Set([...state.hand,...state.library]).size===5"));
  }
});

test('only initially adjacent single-step swaps are allowed; distant arrivals push one cell',()=>{
  for(const distance of [1,2,3])for(const side of [0,1]){
    const r=setupOrders();
    r(`state.troops=[];state.mines=[];state.obstacles=[];Object.assign(a,{side:${side},x:1,y:4,mov:3});
      Object.assign(b,{side:${side},x:1+${distance},y:4,mov:1});planGuard(b);
      if(!planMove(a,b))throw Error('move rejected');phaseAction();
      const originB=tilePosition(b),trace=[[cellKey(a),cellKey(b)]];
      for(let i=0;i<60;i++){tick(.05);trace.push([cellKey(a),cellKey(b)])}`);
    assert.ok(r(`a.x===1+${distance}&&a.y===4&&trace.every(([x,y])=>x!==y)&&dist(b,originB)===1`));
    if(distance===1)assert.ok(r('b.x===1&&b.y===4&&b.motion.actual.length===1'));
    else assert.ok(r('b.x!==1&&!b.exchangeLeader&&b.motion.actual.length===0&&b.motion.forcedSteps.length===1&&dist(b,a)===1&&b.motion.remaining===b.motion.budget'));
    assert.ok(r('trace.slice(1).every(([x,y],i)=>{const [a,b]=trace[i];return Math.abs(x%8-a%8)+Math.abs((x>>3)-(a>>3))<=1&&Math.abs(y%8-b%8)+Math.abs((y>>3)-(b>>3))<=1})'));
  }
});
test('an allied endpoint with no empty adjacent push cell remains occupied without teleporting',()=>{
  const r=setupOrders();
  r(`state.troops=[];state.mines=[];state.obstacles=[[4,3],[4,5],[5,4]];
    Object.assign(a,{x:1,y:4,mov:3});Object.assign(b,{side:0,x:4,y:4,mov:1});planGuard(b);
    if(!planMove(a,b))throw Error('move rejected');phaseAction();for(let i=0;i<60;i++)tick(.05)`);
  assert.ok(r('b.x===4&&b.y===4&&a.x===3&&a.y===4&&!b.exchangeLeader&&!b.motion.forcedSteps&&!a.motion.arrived'));
});
test('distant reciprocal crossing never creates a backward multi-cell swap',()=>{
  const r=setupOrders();
  r(`state.troops=[];state.mines=[];state.obstacles=[];
    Object.assign(a,{x:1,y:4,mov:3});Object.assign(b,{side:0,x:4,y:4,mov:3});
    if(!planMove(a,b)||!planMove(b,a))throw Error('move rejected');phaseAction();
    const trace=[];for(let i=0;i<60;i++){tick(.05);trace.push([cellKey(a),cellKey(b),a.passing,b.passing])}`);
  assert.ok(r('trace.every(([x,y,ap,bp])=>x!==y&&!ap&&!bp)&&!a.exchangeLeader&&!b.exchangeLeader'));
});
test('replacing an exchange order keeps the stationary ally in place; enemy endpoints stay illegal',()=>{
  const r=setupOrders();
  r("state.mines=[];state.obstacles=[];a.x=1;a.y=b.y=4;b.x=2;const foe=b;const enemyLegal=planMove(a,b);b.side=0;planMove(a,b);planMove(a,{x:1,y:3});phaseAction();advance(36)");
  assert.ok(r("!enemyLegal&&a.y===3&&b.x===2&&b.y===4"));
});
test('both seats use normal Arbanok stats, scaled healing, full health cap, and accurate damage receipts',()=>{
  for(const side of [0,1]){
    const r=engine();
    r(`stage=20;start();state.troops=[];state.mines=[[4,3]];
      const a=makeCaptain('A01',${side},4,4),b=makeCaptain('U05',1-a.side,4,5);
      state.captains=[a,b];const injure=n=>settleHits([{source:b,target:a,damage:n,cue:'shot'}]);
      injure(90);injure(10);FieldAbilities.emit('actionEnd',a);`);
    assert.equal(r('a.hp'),480);assert.equal(r('FieldAbilities.stat(a,"atk")'),95*.7);
    assert.equal(r('state.damageCues.get(a).amount'),100);
    assert.ok(Math.abs(r('state.passiveMetrics.resonance.total')-480*.04*.8)<1e-8);
    assert.equal(r('state.passiveMetrics.root.total'),24);
    assert.equal(r('FieldAbilities.recoveryAmount(a,20)'),16);
    assert.equal(r('a.curhp=a.hp-1;FieldAbilities.recoveryAmount(a,20)'),1);
    r('injure(9999)');assert.ok(r('!a.live&&a.curhp===0'));
  }
});
test('reset replaces just the current profile with fresh-game defaults and persists after reload',()=>{
  const other={data:{credits:777}};
  const db=storage({corium_profiles_v15:JSON.stringify({other,pilot:{hash:'existing',salt:'abc',data:{faction:'astra',unlocked:20,credits:9999,master:true,owned:{astra:['A20']},menuPrefs:{fps:30},growth:{A20:{level:12,tier:2}}}}})});
  const session=storage({corium_session_v15:'pilot'}),r=engine(db,session);
  assert.equal(r('resetCurrentProfile()'),true);
  const data=JSON.parse(db.getItem('corium_profiles_v15'));
  assert.deepEqual(data.other,other);assert.equal(data.pilot.hash,'existing');
  assert.ok(engine(db,session)('stage===1&&unlocked===1&&deck.length===5&&profileData.credits===350&&!profileData.master&&!profileData.owned.astra.includes("A20")&&profileData.menuPrefs.fps===60&&Object.keys(profileData.growth).length===0'));
});
test('reset leaves current progress intact when storage rejects the replacement',()=>{
  const db=storage(),r=engine(db);r('profileData.credits=888;storeProfile()');
  db.setItem=()=>{throw Error('unavailable')};
  assert.ok(r('!resetCurrentProfile()&&profileData.credits===888'));
});

test('either home berth silences the occupant but permits a planned attack after departure',()=>{
  const r=engine();
  for(const side of [0,1]){
    r(`start({sites:[0,2]});state.troops=[];state.obstacles=[];state.mines=[];
      const homeSide=${side};`.replace('const homeSide','var homeSide'));
    r(`var y=homeSide?0:7,dir=homeSide?1:-1;
      var a=makeCaptain('U05',homeSide,3,y),b=makeCaptain('B05',1-homeSide,3,y+dir);
      state.captains=[a,b];a.activeSkills=['C01','C07'];a.rng=2`);
    assert.ok(r("!planAttack(a,b,b)&&!planGuard(a)&&!carrierAim(a,1-homeSide)"));
    assert.ok(r("planMove(a,{x:4,y:y+dir})&&planAttack(a,b,b)"));
    r("state.phase='action';a.order.budget=2;a.order.remaining=2;state.time=8;engagement([]);var h=[];queueHit(h,a,b,50,'shot')");
    assert.ok(r("a.shotsFired===0&&h.length===0&&!eliteActionsPending()"));
    assert.ok(r("FieldAbilities.status(a,'C01').name==='BASE LOCKED'&&FieldAbilities.status(a,'C07').name==='READY'"));
    r("queueHit(h,b,a,100,'shot');settleHits(h)");
    assert.equal(r("a.hp-a.curhp"),50);
    r("a.x=4;a.y=y+dir;h=[];queueHit(h,a,b,30,'shot')");
    assert.equal(r("h.length"),1);
  }
});

test('the first confirmed command fixes the origin of every volley, independently for each unit',()=>{
  for(const attackFirst of [false,true]){
    const r=tacticalBoard();
    r(`a.rng=1;a.spd=30;b.x=2;b.y=3;b.curhp=b.hp=5000;
      const move=()=>planMove(a,{x:1,y:4});
      if(!(${attackFirst?'aim()&&move()':'move()&&aim()'}))throw Error('reservation');
      const seq=a.commands.join();const positions=[],oldStrike=orderedStrike;
      orderedStrike=(u,...args)=>{if(u===a)positions.push([u.x,u.y]);oldStrike(u,...args)};
      phaseAction();for(let i=0;i<300&&state.phase==='action';i++)tick(.05)`);
    assert.equal(r('seq'),attackFirst?'attack,move':'move,attack');
    assert.ok(r(`a.y===4&&positions.length===3&&positions.every(([x,y])=>x===1&&y===${attackFirst?3:4})`));
  }
});
test('a queued active resolves from its own slot, with separate targets and cooldowns for two skills',()=>{
  for(const skillFirst of [true,false]){
    const r=tacticalBoard();
    r(`a.activeSkills=['probe1','probe2'];const seen=[];
      for(const id of a.activeSkills)FieldAbilities.registerSkill({id,target:'self',range:0,castTime:.16,cooldownRounds:2,apply:u=>seen.push([id,u.y])});
      const spell=id=>FieldAbilities.orderSkill(a.side,a,a,id);
      if(!(${skillFirst?"spell('probe1')&&planMove(a,{x:1,y:4})":"planMove(a,{x:1,y:4})&&spell('probe1')"}&&spell('probe2')))throw Error('reserve');
      if(!hasFieldOrder(a)||spell('probe1')||Object.keys(state.cooldowns).length)throw Error('queued state');
      phaseAction();for(let i=0;i<300&&state.phase==='action';i++)tick(.05)`);
    assert.equal(r('JSON.stringify(seen)'),JSON.stringify([['probe1',skillFirst?3:4],['probe2',4]]));
    assert.equal(r('Object.keys(state.cooldowns).length'),2);
  }
});
test('initiative resolves lethal attacks by SPD but equal-distance movement claims collide regardless of SPD',()=>{
  for(const reverse of [false,true])for(const fastSide of [0,1]){
    const r=tacticalBoard();r(`b.x=2;b.y=3;a.side=${fastSide};b.side=1-a.side;a.atk=b.atk=9999;a.curhp=b.curhp=2;
      a.spd=112;b.spd=108;if(${reverse})state.captains.reverse();
      planAttack(a,b,b);planAttack(b,a,a);phaseAction();tick(.05)`);
    assert.ok(r('a.live&&!b.live&&b.shotsFired===0'));
    const m=tacticalBoard();m(`a.x=2;a.y=b.y=4;b.x=4;a.spd=112;b.spd=108;a.side=${fastSide};b.side=1-a.side;
      if(${reverse})state.captains.reverse();planMove(a,{x:3,y:4});planMove(b,{x:3,y:4});phaseAction();tick(.05)`);
    assert.ok(m('a.x===2&&b.x===4&&cellKey(a)!==cellKey(b)'));
  }
});
test('a faster instant skill can prevent a slower attack; an invalidated queued skill consumes no cooldown and releases the next command',()=>{
  for(const valid of [true,false]){
    const r=tacticalBoard();r(`b.x=2;b.y=3;a.activeSkills=['first'];a.spd=120;b.spd=90;
      FieldAbilities.registerSkill({id:'first',target:'enemy',range:1,castTime:0,cooldownRounds:3,apply:(u,t,h)=>queueHit(h,u,t,9999,'shot')});
      FieldAbilities.orderSkill(0,a,b,'first');planMove(a,{x:1,y:4});planAttack(b,a,a);
      if(!${valid})b.x=5;phaseAction();for(let i=0;i<300&&state.phase==='action';i++)tick(.05)`);
    assert.ok(r('a.live&&a.y===4'));
    assert.equal(r('b.live'),!valid);assert.equal(r('Object.keys(state.cooldowns).length'),valid?1:0);
    if(valid)assert.equal(r('b.shotsFired'),0);
  }
});

test('per-unit completion accepts an empty plan or a partial queue and unlocks on the next command',()=>{
  const r=tacticalBoard();
  r('b.side=0;planMove(a,{x:1,y:4});toggleUnitComplete(a);toggleUnitComplete(b)');
  assert.ok(r("hasFieldOrder(a)&&hasFieldOrder(b)&&a.commands.join()==='move'&&!b.commands?.length&&!canPlan(a)&&!state.ready[0]"));
  assert.ok(r("toggleUnitComplete(a)&&canPlan(a)&&toggleUnitComplete(a)"));
  r("phaseAction();for(let i=0;i<80&&state.phase==='action';i++)tick(.05)");
  assert.ok(r("a.y===4&&b.x===4&&b.shotsFired===0&&canPlan(b)&&!hasFieldOrder(a)&&!b.commandComplete"));
});
test('manifest death belongs to this battle and side; unplayed and withdrawn portraits keep their color',()=>{
  const r=tacticalBoard();r("a.live=false;b.id=a.id;b.live=false;b.curhp=0");
  assert.ok(r("!manifestFallen(0,a.id)&&manifestFallen(1,a.id)&&!manifestFallen(0,'U20')"));
  r("a.curhp=0");assert.ok(r("manifestFallen(0,a.id)"));
  r("start()");assert.equal(r("manifestFallen(0,a.id)"),false);
});

test('only the four cells under a docked friendly carrier reduce damage, including departure and arrival',()=>{
  const r=tacticalBoard();
  r(`state.site=[0,2];state.elapsed=5;const take=()=>{b.live=true;b.curhp=b.hp;settleHits([{source:a,target:b,damage:100,cue:'shot'}]);return b.hp-b.curhp};
    b.x=3;b.y=0;const docked=take();state.site[1]=1;state.voyages[1]={from:2,delta:-1,at:5};
    const origin=take();b.x=7;b.y=3;const underway=take();state.elapsed=6.2;const arrived=take();
    b.x=3;b.y=0;const empty=take();b.x=3;b.y=7;const enemyDock=take()`);
  assert.equal(r('JSON.stringify([docked,origin,underway,arrived,empty,enemyDock])'),'[50,100,100,50,100,100]');
});

test('match statistics conserve HP and corium across simultaneous damage, full absorption and withdrawals',()=>{
  const run=engine();
  run(`stage=1;start({openingFunds:[1800,1600],enemyDeck:['A01','A02','A03','A04','A05','A06']});
    state.troops=[];state.mines=[];state.obstacles=[];
    const id=state.hand[0];const price=deployCost(0,id);
    deployElite(0,id,border(state.site[0])[0]);const first=state.captains[0];withdrawElite(0,first);
    const a=makeCaptain('U05',0,2,3),b=makeCaptain('A05',1,3,3),partner=makeCaptain('U06',0,3,4);
    state.captains.push(a,b,partner);b.curhp=15;
    settleHits([{source:a,target:b,damage:30,potential:45,cue:'shot'},{source:partner,target:b,damage:20,potential:35,cue:'shot'}]);
    const sh=makeCaptain('A06',1,3,3);state.captains.push(sh);
    sh.activeEffects={shield:{strength:100,until:100,id:'C01'}};const prev=sh.curhp;
    settleHits([{source:a,target:sh,damage:12,potential:20,cue:'shot'}]);`);
  assert.equal(run('state.coriumSpent[0]'),run('price'));
  assert.equal(run('first.curhp>0&&!first.live'),true);
  assert.equal(run('a.damageDealt'),9);assert.equal(run('partner.damageDealt'),6);
  assert.equal(run('b.damageTaken'),15);assert.equal(run('b.damageBlocked||0'),0);
  assert.equal(run('a.eliteKills'),1);assert.equal(run('sh.curhp'),run('prev'));
  assert.equal(run('sh.damageBlocked'),20);
  assert.equal(run('state.squadIds[0].length'),5);assert.equal(run('state.squadIds[1][0]'),'A01');
});

test('a manual action-phase skill releases immediately during movement and consumes only its own reservation',()=>{
  const run=engine();run(`start();state.mines=[];state.obstacles=[];state.phase='action';
    const a=makeCaptain('U05',0,3,3),b=makeCaptain('U06',0,3,4);
    state.captains=[a,b];a.activeSkills=['C07','C08','FB02'];a.commands=['move','skill/C07','attack'];a.actionIndex=0;
    a.skillTargets={'skill/C07':a};a.actionAt=1.5;a.commandComplete=true;`);
  assert.equal(run("FieldAbilities.playerSkill(0,a,b,'C07')"),false);
  assert.ok(run("FieldAbilities.playerSkill(0,a,a,'C07')"));
  assert.ok(run("SeasonActives.current(a,'shield').strength>0 && !SeasonActives.current(b,'shield') && !state.castQueue.length"));
  assert.ok(run("a.commands.join(',')==='move,attack' && a.actionIndex===0 && a.actionAt===1.5"));
  assert.equal(run("FieldAbilities.playerSkill(0,a,b,'C07')"),false);
  run('state.pause=true');assert.equal(run("FieldAbilities.playerSkill(0,a,a,'C08')"),false);
  run("state.pause=false;state.obstacles=[[3,4]];b.y=5");assert.equal(run("FieldAbilities.playerSkill(0,a,b,'C08')"),false);
  run("state.obstacles=[];a.faction='black_comet';a.activeSkills=['FB02'];const at={x:4,y:3}");
  assert.ok(run("FieldAbilities.playerSkill(0,a,at,'FB02') && state.zones[0].effect==='bomb' && !state.skillMetrics.FB02.damage"));
});

test('published skill discovery follows registry, release tuning, holder changes and Korean sorting',()=>{
  const run=engine();run("const Expedition={available:()=>[{id:'s1'}]};"+source('v17/skill-catalog.js'));
  assert.deepEqual(Array.from(run("['active','passive'].map(k=>SkillCatalog.entries().filter(s=>s.kind===k).length)")),[19,23]);
  run(`start();globalThis.CORIUM_RELEASE={economy:{skills:{C01:{range:4}},rolePassives:{aid:.09}}};state.economy.skills.C01.range=1;
    const fresh=()=>SkillCatalog.entries();const base={target:'self',cooldownRounds:2,name:'가나다',description:'검증 전용',apply(){}};
    for(const [id,opt] of [['zNEW',{}],['aNEW',{}],['hiddenSkill',{hidden:true}],['laterSkill',{season:'s2'}],['offSkill',{enabled:false}]]){
      FieldAbilities.registerSkill({...base,id,...opt})
    }
    const u=UNITS[0];u.activeSkills.push('aNEW');
  `);
  assert.equal(run("fresh().find(s=>s.id==='C01').range"),4);
  assert.match(run("fresh().find(s=>s.id==='aid').description"),/9%/);
  assert.equal(run("fresh().filter(s=>['hiddenSkill','laterSkill','offSkill'].includes(s.id)).length"),0);
  assert.equal(run("SkillCatalog.filter(fresh(),{kind:'active',query:'검증 전용'}).map(s=>s.id).join()"),'aNEW,zNEW');
  assert.equal(run("SkillCatalog.filter(fresh(),{kind:'active',query:u.name}).some(s=>s.id==='aNEW')"),true);
  run("u.activeSkills=u.activeSkills.filter(id=>id!=='aNEW');globalThis.CORIUM_RELEASE.economy.skills.aNEW={name:'힣',range:2}");
  assert.equal(run("fresh().find(s=>s.id==='aNEW').holders.length"),0);
  assert.equal(run("fresh().at(-1).id"),'aNEW');
  run("globalThis.CORIUM_RELEASE.economy.skills.aNEW.released=false");
  assert.equal(run("fresh().some(s=>s.id==='aNEW')"),false);
});

test('isolated five-cell previews match direct field damage and self or enemy status strength and replay deterministically',()=>{
  for(const id of ['C01','C08','C07','C05']){
    const field=engine(),demo=engine();
    for(const run of [field,demo])run(`start();state.obstacles=[];state.mines=[];state.troops=[];state.captains=[];state.phase='action';
      const published=UNITS.filter(u=>FieldAbilities.activeList(u).some(s=>s.id==='${id}')).sort((a,b)=>a.name.localeCompare(b.name,'ko-KR'));
      const casterId=published[0].id;`);
    demo(`globalThis.addEventListener=()=>{};globalThis.cancelAnimationFrame=()=>{};
      globalThis.frameElement={isConnected:true};globalThis.matchMedia=()=>({matches:false});
      globalThis.EliteMotion={preload:()=>null};globalThis.structuredClone=o=>JSON.parse(JSON.stringify(o));
      globalThis.nextPaint=null;requestAnimationFrame=cb=>{nextPaint=cb;return 1};c.clientWidth=0;`);
    // The preview loads its own sound bridge in a fresh browsing context. The engine harness already provides sound.
    demo(source('v17/skill-demo.js').slice(source('v17/skill-demo.js').indexOf('globalThis.SkillDemo=')));
    demo(`const config={id:'${id}',kind:'active',template:FieldAbilities.skillFor({...unitById(casterId)},'${id}').effect,holder:casterId,
      preferences:{},landscape:{matches:true,addEventListener(){},removeEventListener(){}},sound(){},onStatus(){}};
      SkillDemo.mount(config);`);
    const replay=()=>demo(`SkillDemo.play();for(let i=0;i<16;i++)nextPaint(1000+i*50);
      JSON.stringify(state.captains.map(u=>[u.id,u.curhp,Object.values(u.activeEffects||{}).map(e=>[e.id,e.strength])]))`);
    const first=replay();assert.equal(replay(),first);
    field(`const hero=makeCaptain(casterId,0,2,5);state.captains.push(hero);
      const kind=FieldAbilities.skillFor(hero,'${id}').target,allyId=hero.id==='U06'?'U07':'U06';
      let target=kind==='self'?hero:null;if(kind==='ally'){target=makeCaptain(allyId,0,2,4);target.curhp=Math.ceil(target.hp*.35);state.captains.push(target)}
      if(kind==='enemy'||kind==='self'){const foe=makeCaptain('U06',1,3,5);state.captains.push(foe);if(kind==='enemy')target=foe}
      FieldAbilities.playerSkill(0,hero,target,'${id}');`);
    assert.equal(field("JSON.stringify(state.captains.map(u=>[u.id,u.curhp,Object.values(u.activeEffects||{}).map(e=>[e.id,e.strength])]))"),first,id);
  }
});

test('Heavy Strike deals 120% before armor and reopens two rounds later',()=>{
  const r=engine();r(`start();state.mines=[];state.obstacles=[];state.troops=[];state.phase='action';
    const a=makeCaptain('U06',0,3,4),b=makeCaptain('A06',1,4,4);state.captains=[a,b];
    a.activeSkills=['C01'];b.hp=b.curhp=10000;b.defense=0;a.passives=[];const before=b.curhp;
    const expected=FieldAbilities.stat(a,'atk')*1.2*(1-FieldAbilities.stat(b,'defense'));
    if(!FieldAbilities.playerSkill(0,a,b,'C01'))throw Error('first release');`);
  assert.ok(r('Math.abs(before-b.curhp-expected)<.001'));
  assert.equal(r("FieldAbilities.playerSkill(0,a,b,'C01')"),false);
  r("commandStart()");assert.equal(r("FieldAbilities.orderSkill(0,a,b,'C01')"),false);
  r("commandStart()");assert.ok(r("FieldAbilities.orderSkill(0,a,b,'C01')"));
  r('phaseAction()');assert.ok(r("FieldAbilities.playerSkill(0,a,b,'C01')"));
});

test('Enrage grants 50 percent, survives four seconds and pause, then expires at the next command phase',()=>{
  const r=engine();r(`start();state.phase='action';const a=makeCaptain('U06',0,3,4);
    state.captains=[a];a.activeSkills=['C08'];const before=FieldAbilities.stat(a,'atk');
    if(!FieldAbilities.playerSkill(0,a,a,'C08'))throw Error('boost');state.elapsed+=6;state.pause=true;`);
  assert.ok(r("Math.abs(FieldAbilities.stat(a,'atk')-before*1.50)<.001"));
  r("state.pause=false;commandStart()");
  assert.equal(r("SeasonActives.current(a,'boost')"),null);
  assert.ok(r("Math.abs(FieldAbilities.stat(a,'atk')-before)<.001"));
});

test('squad ready accepts zero or partial orders and keeps individual completion optional',()=>{
  const r=engine();r("start();const a=makeCaptain('U01',0,2,4),b=makeCaptain('U02',0,3,4);state.captains=[a,b]");
  assert.ok(r('canToggleReady()'));
  r("planGuard(a);$('readyBtn').onclick()");
  assert.ok(r("state.ready[0]&&!canPlan(b)&&!a.commandComplete&&!b.commandComplete&&a.order.kind==='guard'"));
  r("$('readyBtn').onclick();toggleUnitComplete(b)");
  assert.ok(r('!state.ready[0]&&canPlan(a)&&!canPlan(b)&&canToggleReady()'));
  r("$('readyBtn').onclick();state.ready[1]=true;tick(.05)");
  assert.ok(r("state.phase==='action'&&a.commands.includes('guard')&&!b.commands.length&&!canToggleReady()"));
});

test('direct hull fire spills only available stock, carries fractional losses and caps overkill',()=>{
  const r=engine();r("start();const a=makeCaptain('U01',0,3,4);state.corium=[300,20]");
  r("for(let i=0;i<7;i++)damageCarrier(a,1,1)");
  assert.ok(r("state.corium[1]===19&&state.carrierHP[1]===1593&&state.hullOreLost[1]===1&&a.damageDealt===7"));
  r("damageCarrier(a,1,1);damageCarrier(a,1,100)");
  assert.ok(r("state.corium[1]===0&&state.hullOreLost[1]===20&&state.corium[0]===300"));
  r("damageCarrier(a,1,3);state.corium[1]=10;damageCarrier(a,1,1)");
  assert.equal(r('state.corium[1]'),10);
  r("state.carrierHP[1]=2;damageCarrier(a,1,99999);const count=state.hullHits[1].serial;damageCarrier(a,1,20)");
  assert.ok(r("state.hullHits[1].amount===2&&count===state.hullHits[1].serial&&state.carrierHP[1]===0"));
});

test('season cooldowns match the shipped snapshot and a two-round skill reopens on round three',()=>{
  const r=engine(),snapshot=JSON.parse(readFileSync(new URL('../infra/beta/balance.json',import.meta.url))).economy.skills;
  const skills=Object.fromEntries(Object.entries(snapshot).map(([id,s])=>[id,s.cooldownRounds]));
  assert.deepEqual(skills,JSON.parse(r("JSON.stringify(Object.fromEntries(Object.entries(SeasonActives.defaults()).map(([id,s])=>[id,s.cooldownRounds])))")));
  for(const [id,rounds] of Object.entries(skills))assert.equal(rounds,['SU01','SU02','C09'].includes(id)?3:2,id);
  r("start();state.phase='action';const a=makeCaptain('U08',0,3,4);a.activeSkills=['C07'];state.captains=[a];state.mines=[];state.obstacles=[]");
  assert.ok(r("FieldAbilities.playerSkill(0,a,a,'C07')"));r('commandStart()');
  assert.equal(r("FieldAbilities.status(a,'C07',true).name"),'COOLDOWN');r('commandStart()');
  assert.ok(r("FieldAbilities.orderSkill(0,a,a,'C07')"));r('phaseAction()');
  assert.ok(r("FieldAbilities.playerSkill(0,a,a,'C07')"));
});

test('both seats launch with five distinct squad members across factions and match modes',()=>{
  for(const mode of ['campaign','duel'])for(const f of ['union','black_comet','astra']){
    const r=engine();r(`selectPreset(1,'${f}');const enemy=FactionRegistry.roster('${f}').slice(0,6).map(u=>u.id);
      start({mode:'${mode}',teams:['${f}','${f}'],enemyDeck:enemy});`);
    assert.ok(r("state.squadIds.every(ids=>ids.length===5&&new Set(ids).size===5)&&state.squadIds[1].join()===enemy.slice(0,5).join()"));
    assert.ok(r("new Set([...state.hand,...state.library]).size===5&&new Set([...state.enemyHand,...state.enemyLibrary]).size===5"));
    r("deck.push(enemy[5])");assert.equal(r("canLaunch()"),false);
  }
});

test('captain identity survives squad switches but every five-seat opening pair is equally eligible',()=>{
  const db=storage(),session=storage(),r=engine(db,session);
  assert.ok(r("selectSquadCaptain('U17')&&!selectSquadCaptain('U02')&&deck.join()==='U17,U06,U10,U15,U01'"));
  r("selectPreset(2);selectSquadCaptain('U15');selectPreset(1)");
  const boot=engine(db,session);
  for(const mode of ['campaign','duel'])for(const n of [1,20]){
    const pairCounts=[new Map(),new Map()],captainDraws=[0,0];
    // Exhaust every equally likely branch of Fisher-Yates, 5! permutations.
    for(let j4=0;j4<5;j4++)for(let j3=0;j3<4;j3++)for(let j2=0;j2<3;j2++)for(let j1=0;j1<2;j1++){
      const rolls=[(j4+.5)/5,(j3+.5)/4,(j2+.5)/3,(j1+.5)/2];
      boot(`stage=${n};start({mode:'${mode}',openingFunds:[2000,2000],enemyDeck:['A12','A01','A07','A11','A17'],deckRandom:[(()=>{const a=${JSON.stringify(rolls)};return ()=>a.shift()})(),(()=>{const a=${JSON.stringify(rolls)};return ()=>a.shift()})()]})`);
      const s=JSON.parse(boot('JSON.stringify({hands:[state.hand,state.enemyHand],libraries:[state.library,state.enemyLibrary],squads:state.squadIds,live:state.captains.length})'));
      assert.equal(s.live,0);assert.equal(s.squads[0][0],'U17');assert.equal(s.squads[1][0],'A12');
      for(const side of [0,1]){
        assert.equal(s.hands[side].length,2);assert.equal(s.libraries[side].length,3);
        assert.deepEqual([...s.hands[side],...s.libraries[side]].sort(),[...s.squads[side]].sort());
        const key=s.hands[side].slice().sort().join(',');pairCounts[side].set(key,(pairCounts[side].get(key)||0)+1);
        captainDraws[side]+=Number(s.hands[side].includes(s.squads[side][0]));
      }
    }
    for(const count of pairCounts){assert.equal(count.size,10);assert.ok([...count.values()].every(n=>n===12))}
    assert.deepEqual(captainDraws,[48,48]);
  }
  boot("selectPreset(2)");assert.equal(boot("deck[0]"),'U15');
});

test('the released roster has one policy per ID, all stage and pack totals agree with the design',()=>{
  const r=engine(),data=JSON.parse(r(`JSON.stringify(FactionRegistry.active().map(f=>{
    const units=FactionRegistry.roster(f.id);
    return [['starter','campaign','either','pack'].map(k=>units.filter(u=>CampaignRewards.policy.get(u.id)?.kind===k).length),
      new Set(CampaignRewards.starters[f.id].map(id=>unitById(id).role)).size]
  }))`));
  assert.deepEqual(data,Array(3).fill([[5,4,4,7],5]));
  assert.equal(r("CampaignRewards.policy.size"),60);
  assert.deepEqual([...r("Supply.pools().map(p=>p.units.length)")],[33,11,11,11]);
  assert.equal(r("new Set(Array.from({length:20},(_,i)=>CampaignRewards.reward(i+1).units).flat()).size"),24);
  for(const f of ['union','astra','black_comet'])assert.ok(r(`selectPreset(1,'${f}');canLaunch()&&deck.join()===CampaignRewards.starters['${f}'].join()`));
});

test('twenty real campaign completions pay 1640, replay settles once and uses the match stage',async()=>{
  const db=storage(),session=storage(),r=engine(db,session);
  for(let n=1;n<=20;n++){
    await r(`stage=${n};start({mode:'campaign'});state.corium=[CFG.goal,25];stage=1;end()`);
    assert.equal(r('state.receipt.stageId'),n);
    if(n===2)assert.ok(r("Object.values(profileData.owned).every(ids=>ids.length===6)&&deck.length===5"));
    const credit=r("profileData.credits");await r('end()');assert.equal(r('profileData.credits'),credit);
  }
  assert.ok(r("profileData.credits===1990&&unlocked===20&&Object.values(profileData.owned).every(ids=>ids.length===13)&&missionLog().completed.length===20"));
  const again=engine(db,session);
  await again("stage=20;start({mode:'campaign'});state.carrierHP[1]=0;end()");
  assert.ok(again("state.receipt.total===60&&profileData.credits===2050&&!state.receipt.members.length"));
});

test('campaign substitutions, pack refunds, in-batch duplicates and practice purchases are distinct',()=>{
  const r=engine();
  for(const count of [0,1,3]){
    const result=JSON.parse(r(`JSON.stringify((()=>{
      const d=profileShape(SESSION_DEFAULT()),def=CampaignRewards.reward(7);
      for(const id of def.units.slice(0,${count}))d.owned[unitById(id).faction].push(id);
      return CampaignRewards.settle(d,{id:'fixture',mode:'campaign',stageId:7,seasonId:'s1',epoch:'original',version:1})
    })())`));
    assert.equal(result.total,60+120*count);assert.equal(result.members.filter(m=>m.status==='joined').length,3-count);
  }
  assert.ok(r(`(()=>{const d=profileShape(SESSION_DEFAULT());d.credits=1000;d.owned.union.push('U08');
    const receipt=CampaignRewards.settle(d,{id:'old',mode:'campaign',stageId:5,seasonId:'s1',epoch:'original',version:1});
    const pool=Supply.pools()[0];pool.units=[unitById('U02')];
    const results=drawPack(d,pool,10);return receipt.total===100&&receipt.members[0].status==='record'&&
      results.filter(r=>r.refund===40).length===9&&d.credits===660&&d.owned.union.filter(id=>id==='U02').length===1})()`));
});

test('failed settlement can resume after reload and stale tabs never overwrite another tab’s payout',async()=>{
  const db=storage(),session=storage(),r=engine(db,session),other=engine(db);
  r("start({mode:'campaign'});state.corium[0]=CFG.goal");
  const write=db.setItem;db.setItem=()=>{throw Error('quota')};
  await r('end()');assert.ok(r('state.rewardFailed&&!state.receipt&&profileData.credits===350&&unlocked===1'));
  db.setItem=write;
  const reboot=engine(db,session);await reboot('recoverSettlements()');
  other("sound=false;save()");
  assert.ok(engine(db)("profileData.credits===390&&unlocked===2&&missionLog().completed.join()==='1'"));
  await r("settleMatch(state)");assert.equal(r('state.receipt.total'),40);
});

test('legacy earned joins migrate exactly once, preserving currency, ordered valid seats and unread story state',()=>{
  const db=storage(),s=storage(),r=engine(db,s);
  r(`const raw=SESSION_DEFAULT();delete raw.rewardBook;raw.credits=71;raw.unlocked=20;
    raw.owned.union=['U01','U02','U03','U04','U05','U06','U07','U08'];raw.deck=['bad','U02','U02','A01','U03','U04','U05','U06'];
    raw.journal.s1={completed:[2,5],unlocked:['intro'],read:['intro']};
    profileDb.old={data:raw};localStorage.setItem(PROFILE_DB,JSON.stringify(profileDb));loadProfile('old');save()`);
  for(let n=0;n<2;n++)assert.ok(engine(db,s)(`deck.join()==='U02,U03,U04,U05,U06'&&profileData.credits===71&&
    profileData.owned.union.includes('U16')&&profileData.owned.astra.includes('A10')&&!profileData.owned.astra.includes('A20')&&
    profileData.rewardBook.first['s1/2']==='legacy'&&Object.keys(profileData.rewardBook.attempts).length===0&&missionLog().read.join()==='intro'`));
});

test('duel, sandbox, master, defeat and draw cannot award campaign credits or open stages',async()=>{
  const r=engine();
  for(const scenario of ["{mode:'duel'}","{mode:'aiBattle'}","{mode:'lab'}","{mode:'campaign',test:true}","{}"]){
    await r(`start(${scenario});state.corium=[CFG.goal,0];end()`);
    assert.ok(r('profileData.credits===350&&unlocked===1&&!state.receipt'));
  }
  await r("profileData.master=true;start({mode:'campaign'});state.corium=[CFG.goal,0];end()");
  for(const scores of ['[0,CFG.goal]','[CFG.goal,CFG.goal]'])await r(`profileData.master=false;start({mode:'campaign'});state.corium=${scores};end()`);
  assert.ok(r('profileData.credits===350&&unlocked===1&&!missionLog().completed.length'));
});

test('troopers acquire and hit only edge-sharing cells while crossing or mining',()=>{
  for(const mode of ['mining','back'])for(const side of [0,1]){
    const r=engine();
    r(`start();state.obstacles=[];state.mines=[[6,6]];state.mineWorkers=[0];state.mineSelection=[[true],[true]];
      const t=activeTroops(${side})[1],enemy=activeTroops(1-${side})[1];state.troops=[t,enemy];
      Object.assign(t,{x:3,y:3,mode:'${mode}',mine:0,move:.72,progress:0});Object.assign(enemy,{x:4,y:4});
      const hits=[];troopStep(t,.05,new Map(),hits);const before=hits.length;
      t.x=t.y=3;troopAttack(t,enemy,hits);enemy.x=3;troopAttack(t,enemy,hits)`);
    assert.ok(r('before===0&&hits.length===1&&hits[0].target===enemy'));
  }
});

test('Union cooperation grants 25 percent per neighbor up to 50 on the reduced base stats',()=>{
  const r=engine();
  r("start();const leader=makeCaptain('U01',0,3,3);state.captains=[leader]");
  assert.deepEqual([...r("[leader.hp,leader.atk,leader.defense,leader.spd,leader.mov,leader.rng]")],[420,72,.336,124,2,1]);
  assert.ok(r("UNITS.filter(u=>u.faction==='union').every(u=>Number.isInteger(u.hp)&&u.hp%5===0)"));
  for(const [id,x,y,expected] of [['U02',4,3,1.25],['U03',3,4,1.5],['U04',4,4,1.5]]){
    r(`state.captains.push(makeCaptain('${id}',0,${x},${y}))`);
    assert.ok(r(`FieldAbilities.stat(leader,'atk')===leader.atk*${expected}&&Math.abs(FieldAbilities.stat(leader,'defense')-leader.defense*${expected})<1e-9`));
    assert.ok(r("FieldAbilities.stat(leader,'spd')===124&&FieldAbilities.stat(leader,'rng')===1&&FieldAbilities.stat(leader,'mov')===2"));
  }
});

test('each elite has exactly one first-slot Evasive Step and keeps its independently timed three-round cooldown',()=>{
  const r=engine();assert.ok(r("UNITS.every(u=>u.activeSkills[0]==='C09'&&u.activeSkills.filter(id=>id==='C09').length===1&&FieldAbilities.activeList(u)[0].id==='C09')"));
  for(const [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0],[1,1],[1,-1],[-1,1],[-1,-1]]){
    r(`startBase();state.troops=[];state.obstacles=[];state.mines=[];state.phase='action';state.round=3;
      var u=makeCaptain('U01',0,3,3),v=makeCaptain('U02',0,5,3);state.captains=[u,v];
      var dest={x:3+${dx},y:3+${dy}},use=(to)=>FieldAbilities.playerSkill(0,u,to,'C09')`);
    assert.ok(r("use(dest)&&!use({x:3,y:3})&&dist(u,dest)===0&&state.cooldowns['0/U01/C09'].round===6&&FieldAbilities.status(v,'C09').name==='READY'"));
    r("u.live=false;u=makeCaptain('U01',0,3,3);state.captains.push(u);state.round=5");
    assert.equal(r("FieldAbilities.status(u,'C09').remaining"),1);
    r("state.round=6;state.phase='command'");assert.ok(r("!use(dest)"));
    r("state.phase='action'");assert.ok(r("use(dest)"));
  }
});
test('evasion revalidates occupancy, bounds, control and orientation and preserves the current attack cadence',()=>{
  const r=engine();r(`startBase();state.phase='action';state.troops=[];state.mines=[[2,3]];state.obstacles=[[3,4]];
    const u=makeCaptain('U02',0,3,3),b=makeCaptain('A01',1,4,3);state.captains=[u,b];
    const use=(x,y)=>FieldAbilities.playerSkill(0,u,{x,y},'C09');state.wallCells.add(cellKey({x:3,y:2}))`);
  assert.ok(r("![[2,3],[3,4],[4,3],[3,2],[3,3],[2,2],[3,1],[-1,3],[3,8]].some(([x,y])=>use(x,y))"));
  r("state.wallCells.clear();state.troops=[{side:0,x:3,y:2,hp:1}];");assert.ok(r("!use(3,2)"));
  r("state.troops=[];state.pause=true");assert.ok(r("!use(3,2)"));
  r("state.pause=false;u.activeEffects={bind:{until:10}}");assert.ok(r("!use(3,2)"));
  r("u.activeEffects={};u.commands=['attack','move','skill/C07'];u.actionIndex=0;u.actionAt=1.6;u.shotsFired=2;u.route=[{x:3,y:4}];u.motion=motionPlan(u);u.order={to:{x:4,y:3},forecastUntil:99}");
  assert.ok(r("!FieldAbilities.request(1,u,{x:3,y:2},'C09')&&!Object.keys(state.cooldowns).length&&use(3,2)"));
  assert.ok(r("u.x===3&&u.y===2&&u.actionAt===1.6&&u.shotsFired===2&&u.commands.join()==='attack,skill/C07'&&u.order.to.x===4&&!u.route.length&&!u.motion.path.length"));
  r("state.round+=3;u.commands=['move','guard'];u.actionIndex=0;u.actionAt=1.7;u.motion=motionPlan(u);state.elapsed+=1");
  assert.ok(r("use(3,1)&&u.actionAt===null&&currentCommand(u)==='guard'&&state.skillMetrics.C09.moves===2"));
});
test('a deployed captain can die in either seat or simultaneously without ending the battle',()=>{
  for(const side of [0,1,2]){
    const r=engine();r(`startBase({mode:'duel',openingFunds:[1700,1700],deckRandom:[()=>.999,()=>.999]});state.troops=[];state.obstacles=[];state.mines=[];
      const captain=(s)=>{const id=state.squadIds[s][0];deployElite(s,id,border(state.site[s])[0]);return state.captains.at(-1)};
      const a=captain(0),b=captain(1);a.x=3;a.y=3;b.x=4;b.y=3;const hit=(s,t)=>({source:s,target:t,damage:9999,cue:'shot'});
      const member=makeCaptain('B11',0,2,3);state.captains.push(member);settleHits([hit(b,member)])`);
    assert.equal(r('state.winner'),null);assert.ok(r('a.isSquadCaptain&&b.isSquadCaptain'));
    r("settleHits("+['[hit(b,a)]','[hit(a,b)]','[hit(b,a),hit(a,b)]'][side]+")");
    assert.equal(r('state.winner'),null);
    assert.ok(r(`a.live===${side===1}&&b.live===${side===0}&&state.phase!=='ended'`));
    const clock=r('state.elapsed');r('tick(.05)');assert.ok(r('state.elapsed')>clock);
    assert.equal(r('state.winner'),null);
  }
  const r=engine();r("startBase({openingFunds:[1600,1600],deckRandom:[()=>.999,()=>.999]});const id=state.squadIds[0][0];deployElite(0,id,border(0)[0]);const a=state.captains.at(-1)");
  assert.ok(r("withdrawElite(0,a)&&state.winner===null&&!state.captainLoss"));
});
test('two evaders cannot claim one tile and stepping into a live mine still settles damage',()=>{
  const r=engine();r(`startBase();state.phase='action';state.obstacles=[];state.mines=[];state.troops=[];
    const a=makeCaptain('U01',0,3,4),b=makeCaptain('U02',0,5,4),foe=makeCaptain('B14',1,4,2);
    state.captains=[a,b,foe];const pt={x:4,y:4},old=a.hp;
    const mine=FieldAbilities.skillFor(foe,'SB02');state.zones=[{x:4,y:4,s:mine,source:foe,effect:'trap',until:8,next:1}];`);
  assert.ok(r("FieldAbilities.playerSkill(0,a,pt,'C09')&&!FieldAbilities.playerSkill(0,b,pt,'C09')&&a.curhp===old"));
  assert.ok(r("const hits=[];SeasonActives.tickZones(hits);settleHits(hits);a.curhp<old&&b.curhp===b.hp&&!state.cooldowns['0/U02/C09']"));
});
test('a reacting captain with a finished command uses the same manual rule to leave an announced area',()=>{
  const r=engine();r(`stage=16;startBase({skillSides:[1]});state.phase='action';state.obstacles=[];state.mines=[];state.troops=[];
    const u=makeCaptain('A01',1,3,3);u.commandComplete=true;state.captains=[u];state.environment.warning={x:3,y:3,size:2}`);
  r('SeasonActives.ai()');assert.ok(r("dist(u,{x:3,y:3})===1&&!RegionEnvironment.inside(u)&&state.skillMetrics.C09.casts===1&&state.cooldowns['1/A01/C09'].round===4"));
  r('state.elapsed+=1;SeasonActives.ai()');assert.equal(r('state.skillMetrics.C09.casts'),1);
});
test('a lethal basin pulse can kill both captains without preventing the next command',()=>{
  const r=engine();r(`stage=16;startBase({openingFunds:[1200,1200],deckRandom:[()=>.999,()=>.999]});state.troops=[];state.mines=[];state.obstacles=[];
    for(const side of [0,1]){deployElite(side,state.squadIds[side][0],border(state.site[side])[0]);
      Object.assign(state.captains.at(-1),{x:3+side,y:3,curhp:1,personalPassives:[]})}
    state.skillSides=[];phaseAction();state.environment.warning={x:3,y:3,size:2};state.time=15;tick(.05)`);
  assert.ok(r("state.captains.every(u=>!u.live)&&state.winner===null&&state.phase==='command'"));assert.equal(r('state.round'),2);
});
test('both match modes continue after round 30 with 3000 corium and round 49 leads to a playable round 50',()=>{
  for(const mode of ['campaign','duel'])for(const from of [30,49]){
    const r=engine();r(`startBase({mode:'${mode}'});state.round=${from};state.corium=[3000,3499];state.troops=[];state.captains=[];
      phaseAction();state.time=15;tick(.05)`);
    assert.ok(r("state.winner===null&&state.phase==='command'&&CFG.roundLimit===50&&CFG.goal===3500"));
    assert.equal(r('state.round'),from+1);
  }
});


test('same-tick opposing movement chooses the closer command origin, not SPD',()=>{
  for(const reverse of [false,true]){
    const r=tacticalBoard();r(`a.x=2;a.y=b.y=4;b.x=4;a.spd=60;b.spd=140;
      planMove(a,{x:3,y:4});planMove(b,{x:3,y:4});phaseAction();
      b.motion.moveStart={x:4,y:3};if(${reverse})state.captains.reverse();stepElites([a,b]);`);
    assert.ok(r('a.x===3&&b.x===4'));
  }
});

test('unmodified ATK is delivered as a full damage budget at either attack speed',()=>{
  for(const spd of [50,100]){
    const r=tacticalBoard();r(`a.x=2;a.y=4;b.x=4;b.y=4;a.atk=100;a.spd=${spd};a.rng=4;b.defense=.3;b.hp=b.curhp=10000;
      a.role=b.role='제어';a.personalPassives=[];b.personalPassives=[];state.factionBalance.union={perAlly:0,maxBonus:0};
      state.economy.rolePassives.suppression=0;planAttack(a,b,b);phaseAction();for(let i=0;i<500&&state.phase==='action';i++)tick(.05)`);
    assert.equal(r('a.shotsFired'),spd/10);
    assert.ok(r('Math.abs(b.hp-b.curhp-70)<1e-7'));
  }
});

test('a long preceding cast does not truncate the later basic attack at fifteen seconds',()=>{
  const r=tacticalBoard();r(`a.x=2;a.y=4;b.x=4;b.y=4;a.atk=100;a.spd=100;a.rng=4;b.defense=.3;b.hp=b.curhp=10000;
    a.role=b.role='제어';a.personalPassives=[];b.personalPassives=[];state.factionBalance.union={perAlly:0,maxBonus:0};
    state.economy.rolePassives.suppression=0;a.activeSkills=['long-probe'];
    FieldAbilities.registerSkill({id:'long-probe',target:'self',range:0,castTime:8,cooldownRounds:2,apply:()=>{}});
    FieldAbilities.orderSkill(0,a,a,'long-probe');planAttack(a,b,b);phaseAction();
    for(let i=0;i<301&&state.phase==='action';i++)tick(.05)`);
  assert.equal(r('state.phase'),'action');
  r('for(let i=0;i<500&&state.phase==="action";i++)tick(.05)');
  assert.equal(r('a.shotsFired'),10);assert.ok(r('Math.abs(b.hp-b.curhp-70)<1e-7&&state.time>15'));
});

test('overwatch can intercept after ten seconds of another command',()=>{
  const r=tacticalBoard();r(`a.x=2;a.y=4;b.x=7;b.y=4;a.spd=100;a.atk=100;b.defense=.3;b.hp=b.curhp=10000;
    a.role=b.role='제어';a.personalPassives=[];b.personalPassives=[];state.factionBalance.union={perAlly:0,maxBonus:0};
    const u=makeCaptain('U03',0,5,5);u.role='제어';u.personalPassives=[];u.activeSkills=['long-watch'];u.hp=u.curhp=10000;state.captains.push(u);
    FieldAbilities.registerSkill({id:'long-watch',target:'self',range:0,castTime:13,cooldownRounds:2,apply:()=>{}});
    FieldAbilities.orderSkill(0,u,u,'long-watch');planGuard(a);phaseAction();
    for(let i=0;i<220&&state.phase==='action';i++)tick(.05)`);
  assert.ok(r('state.phase==="action"&&a.intercepts===0&&a.order.volleys===10'));
  r('b.x=3;b.y=4;tick(.05);tick(.05)');
  assert.ok(r('a.intercepts===1&&Math.abs(b.hp-b.curhp-2.1)<1e-7'));
});


test('overwatch slot status appears on reservation, survives sustained fire and clears on cancellation or the next command',()=>{
  const r=tacticalBoard();
  const ui=source('v17/tactics.js');
  r(ui.slice(ui.indexOf('function slotConditions(u){'),ui.indexOf('let slotState,inspectedEffect=null;')));
  r("const watching=()=>slotConditions(a).find(e=>e.id==='overwatch')");
  assert.equal(r('!!watching()'),false);
  r('planGuard(a)');assert.ok(r("watching().name==='경계'&&watching().icon==='guard'&&watching().detail.includes('예약됨')"));
  r("cancelCommand(a,'guard')");assert.equal(r('!!watching()'),false);
  r('planGuard(a);planMove(a,{x:2,y:3})');assert.equal(r('!!watching()'),false);
  r('planGuard(a);planAttack(a,b,b)');assert.equal(r('!!watching()'),false);
  r('planGuard(a);phaseAction();b.x=2;b.y=3;const hits=[];const before=b.curhp;commandIntercepts(hits,[a]);settleHits(hits)');
  assert.ok(r("!!watching()&&!watching().detail.includes('예약됨')&&a.order.result==='intercept'&&b.curhp<before&&!a.feedback"));
  r('a.intercepts=a.order.volleys*2');assert.ok(r("!!watching()&&currentCommand(a)==='guard'"));
  r('a.live=false');assert.equal(r('!!watching()'),false);
  r('a.live=true;commandStart()');assert.equal(r('!!watching()'),false);
});


test('completed move and last volley hand off to the next command without an idle tick',()=>{
  for(const attackFirst of [false,true]){
    const r=tacticalBoard();
    r(`a.x=2;a.y=4;b.x=4;b.y=4;a.atk=100;a.spd=100;a.rng=4;b.defense=.3;b.hp=b.curhp=10000;
      a.role=b.role='제어';a.personalPassives=[];b.personalPassives=[];state.factionBalance.union={perAlly:0,maxBonus:0};
      state.economy.rolePassives.suppression=0;const events=[],strike=animateStrike;
      animateStrike=(source,target,...rest)=>{if(source===a)events.push(state.elapsed);strike(source,target,...rest)};
      if(${attackFirst}){planAttack(a,b,b);planMove(a,{x:2,y:5})}
      else{planMove(a,{x:3,y:4});planAttack(a,b,b)}
      phaseAction();for(let i=0;i<500&&state.phase==='action';i++)tick(.05)`);
    assert.ok(r('a.shotsFired===10&&events.length===10&&Math.abs(b.hp-b.curhp-70)<1e-7'));
    assert.ok(r(attackFirst?'Math.abs(a.stepAt-events.at(-1))<1e-8':'Math.abs(events[0]-a.stepAt-a.stepDuration)<1e-8'));
  }
});

test('completed and zero-duration skill slots hand off immediately without duplicating a cast or volley',()=>{
  const r=tacticalBoard();
  r(`a.activeSkills=['blend-one','blend-two'];const events=[];
    FieldAbilities.registerSkill({id:'blend-one',target:'self',range:0,castTime:.2,cooldownRounds:2,apply:()=>events.push(state.elapsed)});
    FieldAbilities.registerSkill({id:'blend-two',target:'self',range:0,castTime:0,cooldownRounds:2,apply:()=>events.push(state.elapsed)});
    FieldAbilities.orderSkill(0,a,a,'blend-one');FieldAbilities.orderSkill(0,a,a,'blend-two');planMove(a,{x:1,y:4});
    phaseAction();for(let i=0;i<200&&state.phase==='action';i++)tick(.05)`);
  assert.ok(r('events.length===2&&events[0]===events[1]&&Math.abs(events[1]-a.stepAt)<1e-8&&a.y===4&&Object.keys(state.cooldowns).length===2'));
});

test('a lethal skill settles before its following damage command and cannot manufacture an extra attack',()=>{
  const r=tacticalBoard();r(`a.role='제어';b.curhp=1;b.role='제어';a.activeSkills=['lethal-blend'];
    FieldAbilities.registerSkill({id:'lethal-blend',target:'enemy',range:5,castTime:0,cooldownRounds:2,apply:(u,t,h)=>queueHit(h,u,t,9999,'shot')});
    FieldAbilities.orderSkill(0,a,b,'lethal-blend');planAttack(a,b,b);phaseAction();tick(.05)`);
  assert.ok(r("!b.live&&a.shotsFired===0&&currentCommand(a)==='attack'"));
  r('tick(.05)');
  assert.ok(r('state.phase==="action"&&a.damageDealt===1&&a.shotsFired===1&&a.feedback.text==="빗나감"'));
  r('for(let i=0;i<58;i++)tick(.05)');
  assert.ok(r('state.phase==="command"&&a.damageDealt===1&&a.shotsFired===1'));
});


test('a move to the friendly base can queue withdrawal as its terminal numbered action',()=>{
  for(const side of [0,1]){
    const r=engine();r(`startBase({openingFunds:[1000,1000]});state.obstacles=[];state.mines=[];state.troops=[];
      const cp=makeCaptain('U01',${side},3,${side===0?6:1}),base={x:3,y:${side===0?7:0}};state.captains=[cp];cp.mov=3;
      const hand=${side}===0?state.hand:state.enemyHand;hand.length=0;const wallet=state.corium[${side}];
      planMove(cp,base);const reserved=planWithdraw(cp)`);
    assert.ok(r("reserved&&cp.commands.join()==='move,withdraw'&&cp.live&&!hand.length&&recallRemaining(cp)===0"));
    r('phaseAction();tick(.05)');assert.ok(r('cp.live&&dist(cp,base)===0&&!hand.length'));
    r('for(let i=0;i<50&&state.phase===\"action\";i++)tick(.05)');
    assert.ok(r("!cp.live&&hand.includes(cp.id)&&state.boarders.includes(cp)&&!state.fallen.length&&state.withdrawals[cp.side][cp.id].discount&&state.corium[cp.side]===wallet"));
  }
});

test('withdrawal queue follows the planned base, is cancellable and does not execute a blocked arrival',()=>{
  const r=engine();r(`start();state.obstacles=[];state.mines=[];state.troops=[];const a=makeCaptain('U01',0,3,6),base={x:3,y:7};state.captains=[a];a.mov=3;state.hand=[];state.library=state.library.filter(id=>id!==a.id)`);
  assert.equal(r('planWithdraw(a)'),false);
  r('planMove(a,base);planWithdraw(a);cancelCommand(a,"withdraw")');assert.ok(r("a.commands.join()==='move'"));
  r('planWithdraw(a);cancelCommand(a,"move")');assert.ok(r('!a.commands.length&&!a.route.length'));
  r('planMove(a,base);planWithdraw(a);planMove(a,{x:4,y:6})');assert.ok(r("a.commands.join()==='move'&&!canQueueWithdraw(a)"));
  r('planMove(a,base);planWithdraw(a);phaseAction();state.obstacles=[[3,7]];for(let i=0;i<100&&state.phase==="action";i++)tick(.05)');
  assert.ok(r('a.live&&!state.hand.includes(a.id)&&recallRemaining(a)===0&&!state.boarders.length'));
});

test('a queued withdrawal does not bypass carrier relocation, lethal damage or existing recall cooldown',()=>{
  const r=engine();r(`start();state.obstacles=[];state.mines=[];state.troops=[];const a=makeCaptain('U01',0,3,6);a.mov=3;state.captains=[a];state.hand=[];
    // This fixture places U01 manually. A second U01 in the randomized
    // draw pile can enter the hand at round end without any withdrawal.
    state.library=state.library.filter(id=>id!==a.id);
    planMove(a,{x:3,y:7});state.withdrawals[0][a.id]={nextRound:state.round+2};`);
  assert.equal(r('planWithdraw(a)'),false);
  r('delete state.withdrawals[0][a.id];planWithdraw(a);state.events.push({type:"carrier",side:0,site:1});phaseAction();for(let i=0;i<100&&state.phase==="action";i++)tick(.05)');
  assert.ok(r('a.live&&!state.hand.includes(a.id)&&recallRemaining(a)===0'));
  r('state.site[0]=0;a.x=3;a.y=6;planMove(a,{x:3,y:7});planWithdraw(a);phaseAction();tick(.05);a.live=false;a.curhp=0;resolveQueuedWithdrawals()');
  assert.ok(r('!state.boarders.length&&!state.withdrawals[0][a.id]'));
});

test('carrier destruction, ore goal and round score are independent of captain casualties',()=>{
  for(const cause of ['carrier','ore','round']){
    const r=engine();r(`startBase({mode:'duel'});state.troops=[];state.obstacles=[];state.mines=[];
      const a=makeCaptain('U01',0,3,3),b=makeCaptain('A01',1,4,3);state.captains=[a,b];
      a.isSquadCaptain=b.isSquadCaptain=true;settleHits([{source:a,target:b,damage:9999,cue:'shot'},{source:b,target:a,damage:9999,cue:'shot'}]);`);
    assert.ok(r('!a.live&&!b.live&&state.winner===null'));
    r(cause==='carrier'?'state.carrierHP[1]=0;tick(.05)':cause==='ore'?'state.corium[0]=CFG.goal;tick(.05)':'state.round=CFG.roundLimit;state.corium=[1200,1300];phaseAction();tick(.05)');
    assert.equal(r('state.winner'),cause==='round'?1:0);
    assert.equal(r('state.endReason'),{carrier:'carrier-destroyed',ore:'ore-goal',round:'round-score'}[cause]);
  }
});


test('overwatch continuously fires beyond its old ten-second shot budget without prolonging the phase',()=>{
  const r=tacticalBoard();r(`a.x=2;a.y=4;b.x=3;b.y=4;a.spd=100;a.atk=100;b.defense=.3;b.hp=b.curhp=10000;
    a.role=b.role='제어';a.personalPassives=[];b.personalPassives=[];state.factionBalance.union={perAlly:0,maxBonus:0};
    const u=makeCaptain('U03',0,5,5);u.role='제어';u.personalPassives=[];u.activeSkills=['long-watch'];u.hp=u.curhp=10000;state.captains.push(u);
    FieldAbilities.registerSkill({id:'long-watch',target:'self',range:0,castTime:15,cooldownRounds:2,apply:()=>{}});
    FieldAbilities.orderSkill(0,u,u,'long-watch');planGuard(a);phaseAction();
    for(let i=0;i<280&&state.phase==='action';i++)tick(.05)`);
  assert.ok(r("state.phase==='action'&&a.intercepts===14&&Math.abs(b.hp-b.curhp-14*2.1)<1e-7"));
  r('for(let i=0;i<50&&state.phase==="action";i++)tick(.05)');
  assert.ok(r("state.phase==='command'&&state.time>=15&&state.time<15.2&&a.intercepts>=15&&a.intercepts<=16"));
});

test('overwatch idles without banking attacks, resumes at its cadence and stops at phase end',()=>{
  const r=tacticalBoard();r(`a.x=2;a.y=4;b.x=3;b.y=4;a.spd=100;a.atk=100;b.hp=b.curhp=10000;
    planGuard(a);phaseAction();const h=[];
    state.time=.05;commandIntercepts(h);b.x=7;
    state.time=20;commandIntercepts(h);b.x=3;commandIntercepts(h);commandIntercepts(h);
    const resumed=h.length;state.time=20.5;commandIntercepts(h);
    state.time=21;commandIntercepts(h);const active=h.length;commandStart();state.time=22;commandIntercepts(h)`);
  assert.ok(r('resumed===2&&active===3&&h.length===3'));
});


test('live match start selects only opposing sites, with equal-sized random intervals, and respects explicit pairs',()=>{
  const r=engine();
  r('initialCarrierSites=realInitialCarrierSites;const originalRandom=Math.random;');
  for(const [sample,home] of [[0,0],[.249999,0],[.25,1],[.499999,1],[.5,2],[.749999,2],[.75,3],[.999999,3]]){
    r(`Math.random=()=>${sample};start({mode:'campaign'});Math.random=originalRandom;`);
    assert.equal(r('state.site.join()'),[home,(home+2)%4].join());
    assert.ok(r('state.troops.length===6&&state.troops.every(t=>border(state.site[t.side]).some(p=>!dist(p,t)))'));
  }
  r("start({mode:'duel',sites:[3,1],siteRandom:()=>0})");
  assert.equal(r('state.site.join()'),'3,1');
});

test('every randomly selected start across all stages opens the nearest reachable small mine and assigns its starting crew',()=>{
  const r=engine();
  for(const mode of ['campaign','duel'])for(let n=1;n<=20;n++)for(let home=0;home<4;home++){
    r(`stage=${n};start({mode:'${mode}',siteRandom:()=>${(home+.5)/4},environmentSeed:391});`);
    assert.equal(r('state.site.join()'),[home,(home+2)%4].join());
    assert.ok(r(`[0,1].every(side=>{
      const docks=border(state.site[side]).filter(p=>valid(p.x,p.y));
      const seen=new Set(docks.map(cellKey)),queue=docks.map(p=>[p,0]),cost=state.mines.map(()=>Infinity);
      for(let i=0;i<queue.length;i++){
        const [p,d]=queue[i];
        state.mines.forEach(([x,y],m)=>{if(state.mineFaces[m].some(face=>!dist(face,p)))cost[m]=Math.min(cost[m],d)});
        for(const q of neighbors(p.x,p.y))if(valid(q.x,q.y)&&!seen.has(cellKey(q))){seen.add(cellKey(q));queue.push([q,d+1])}
      }
      const first=cost[1]<=cost[2]?1:2,crew=activeTroops(side);
      return Number.isFinite(cost[first])&&state.mineSelection[side].filter(Boolean).length===1&&state.mineSelection[side][first]&&crew.length===3&&crew.every(t=>t.mine===first&&docks.some(p=>!dist(p,t)));
    })`));
  }
});


test('both coastal side starts take their own small mine even with a tie or a shorter central route',()=>{
  const r=engine();
  for(const [stageId,small] of [[1,1],[2,2]]){
    r(`stage=${stageId};start({mode:'duel',sites:[1,3],environmentSeed:391})`);
    assert.equal(r(`mineDistancesFromDock(0)[${small}]-mineDistancesFromDock(0)[0]`),stageId===1?0:1);
    assert.ok(r(`activeTroops(0).every(t=>t.mine===${small})&&activeTroops(1).every(t=>t.mine===${3-small})`));
    r(`for(let k=0;k<108;k++){state.elapsed+=.05;for(const t of state.troops)troopStep(t,.05)}`);
    assert.ok(r(`state.troops.every(t=>t.mode==='mining'&&t.progress>0&&t.mine===(t.side?${3-small}:${small}))`));
    r(`setMineRoute(0,0,true);setMineRoute(0,${small},false);distributeTroopers(0)`);
    assert.ok(r('activeTroops(0).every(t=>t.mine===0)&&state.mineSelection[0].join()==="true,false,false"'));
  }
});
test('opening supply skips inaccessible work tiles and uses the center only as a fallback',()=>{
  const r=engine();
  r(`stage=1;start({sites:[0,2],environmentSeed:391});
    const closeFace=state.mineFaces[2][0],farFace=state.mineFaces[1][0];
    state.wallCells.add(cellKey(closeFace))`);
  assert.equal(r('initialMineRoutes(0).join()'),'false,true,false');
  r('state.wallCells.add(cellKey(farFace))');
  assert.equal(r('initialMineRoutes(0).join()'),'true,false,false');
  r('for(const p of state.mineFaces[0])state.wallCells.add(cellKey(p))');
  assert.equal(r('initialMineRoutes(0).join()'),'false,false,false');
});

test('every basic attack range uses the same footprint for planning, resolution and highlighting, while skills and guard retain eight-way areas',()=>{
  const r=tacticalBoard();
  r(`a.x=a.y=3;b.x=b.y=7;state.obstacles=[];state.mines=[];`);
  for(const range of [1,2,3,4]){
    r(`a.rng=${range}`);
    assert.ok(r(`Array.from({length:64},(_,k)=>({x:k%8,y:k>>3})).every(p=>{
      const dx=Math.abs(a.x-p.x),dy=Math.abs(a.y-p.y),inside=Math.max(dx,dy)<=a.rng&&(a.rng<=2||!dx||!dy);
      const preview=basicAttackCells(a,a.rng).some(q=>!dist(p,q)),legal=planAttack(a,p);
      return preview===inside&&legal===inside;
    })`));
  }
  r("cancelCommand(a,'attack');a.rng=3;b.x=5;b.y=3;aim();b.y=4");
  assert.equal(r("resolveTile(a).result"),"evade");
  r("b.y=3;b.x=4");assert.equal(r("resolveTile(a).result"),"graze");
  r("cancelCommand(a,'attack');b.x=4;b.y=4;planGuard(a);phaseAction();const h=[];commandIntercepts(h,[a])");
  assert.ok(r('h.length===1&&h[0].target===b&&attackCells(a,2).length===25'));
});


test('root barrier blocks both teams through the next command and action, expires before the following command',()=>{
  const r=engine();r(`startBase({skillSides:[]});state.mines=[];state.obstacles=[];state.troops=[];state.round=10;state.phase='action';
    const u=makeCaptain('A01',0,3,3);state.captains=[u];const p={x:3,y:2};
    if(!FieldAbilities.request(0,u,p,'FA02'))throw Error('wall cast rejected');state.elapsed+=1;FieldAbilities.flush([]);`);
  assert.ok(r("blocked(p.x,p.y)&&state.zones[0].expiresRound===12&&SeasonActives.entries.get('FA02').rule.durationUnit==='turn'"));
  r('state.elapsed+=90;SeasonActives.tickZones([])');assert.ok(r('blocked(p.x,p.y)'));
  r('commandStart()');assert.ok(r("state.round===11&&state.phase==='command'&&!valid(p.x,p.y)"));
  r("state.phase='action';state.elapsed+=60;SeasonActives.tickZones([])");assert.ok(r('!valid(p.x,p.y)'));
  r('commandStart()');assert.ok(r("state.round===12&&state.phase==='command'&&valid(p.x,p.y)&&!state.zones.length&&!state.wallCells.size"));
  assert.ok(r("unitById('A01').cost===225&&unitById('A03').mov===2&&unitById('A18').cost===190"));
});


test('all three fleets share 35 base trooper HP and gain three HP per combat upgrade',()=>{
  for(const [home,away] of [['union','black_comet'],['black_comet','astra'],['astra','union']]){
    const r=engine();r(`prefFaction='${home}';deck=SQUAD_STARTERS['${home}'].slice();startBase({teams:['${home}','${away}'],openingFunds:[5000,5000]});`);
    assert.ok(r('state.troops.length===6&&state.troops.every(t=>t.hp===35&&t.maxhp===35)'));
    r('applyTrooperUpgrade(0,0);applyTrooperUpgrade(1,0);applyTrooperUpgrade(0,2);produceTrooper(0)');
    assert.ok(r('state.troops.length===7&&state.troops.every(t=>t.maxhp===38&&t.hp===38)'));
  }
});
test('diagonal Evasive Step uses the same destination occupancy and closed-corner sight restrictions',()=>{
  const r=engine();r(`startBase();state.phase='action';state.mines=[];state.troops=[];state.obstacles=[[2,3],[3,2]];
    const u=makeCaptain('U01',0,3,3),target={x:2,y:2};state.captains=[u];`);
  assert.ok(r("SeasonActives.evasionCells(u).length===8&&!FieldAbilities.valid(0,u,target,'C09')"));
  r('state.obstacles.pop()');assert.ok(r("FieldAbilities.valid(0,u,target,'C09')&&FieldAbilities.playerSkill(0,u,target,'C09')&&u.x===2&&u.y===2"));
});


test('attack preview is based on the ordered firing position, never an uncommitted or later movement',()=>{
  const r=tacticalBoard();r('a.x=2;a.y=3;a.mov=3;a.rng=2;b.x=7;b.y=7;state.obstacles=[];state.mines=[];pointer.preview={x:4,y:3}');
  assert.ok(r("dist(attackPreview(a).origin,a)===0&&!attackPreview(a).cells.some(p=>p.x===5&&p.y===3)"));
  assert.ok(r("planAttack(a,{x:4,y:3})&&planMove(a,{x:3,y:3})&&dist(attackPreview(a).origin,a)===0"));
  r("cancelCommand(a,'attack');cancelCommand(a,'move')");
  assert.ok(r("planMove(a,{x:3,y:3})&&attackPreview(a).origin.x===3&&attackPreview(a).cells.some(p=>p.x===5&&p.y===3)&&planAttack(a,{x:5,y:3})"));
  r("cancelCommand(a,'move')");assert.ok(r("dist(attackPreview(a).origin,a)===0&&!attackPreview(a).cells.some(p=>p.x===5&&p.y===3)"));
});


test('all twenty global mission IDs retain unique regional titles and local stages one through five',()=>{
  const r=engine();
  const labels=JSON.parse(r('JSON.stringify(Array.from({length:SEASON_COUNT},(_,i)=>({id:i+1,region:sectorFor(i+1).name,local:missionNumber(i+1),label:missionName(i+1),title:missionTitle(i+1)})))'));
  assert.equal(labels.length,20);assert.equal(new Set(labels.map(x=>x.title)).size,20);
  for(let i=0;i<20;i++){const x=labels[i];assert.equal(x.id,i+1);assert.equal(x.local,i%5+1);assert.equal(x.label,'STAGE '+(i%5+1));assert.equal(x.title,x.region+' · '+x.label)}
  assert.equal(r('legacyMissions.join()'),'1,2,3,6,8,9,11,13,15,20');
  assert.deepEqual([...new Set(labels.map(x=>x.region))],['해안 부두','적철 채석장','수액림','행성핵 분지']);
  assert.match(source('v17/shell.js'),/\$\{missionNumber\(id\)\}/);
  assert.match(source('v17/reward-ui.js'),/const stageTitle=missionTitle/);
});


test('coastal balance price update charges revised costs and recall discounts in both seats',()=>{
  for(const [id,price] of [['B05',235],['B07',190],['B12',210],['B14',245],['A14',185]])for(const side of [0,1]){
    const r=engine();
    r(`prefFaction=unitById('${id}').faction;deck=['${id}',...UNITS.filter(u=>u.faction===prefFaction&&u.id!=='${id}').slice(0,4).map(u=>u.id)];stage=1;startBase({teams:[prefFaction,prefFaction],enemyDeck:deck.slice(),openingFunds:[1000,1000],sites:[0,2],skillSides:[]});
      const id='${id}',side=${side},price=${price},berth=border(state.site[side])[0];
      const hand=side?state.enemyHand:state.hand;hand.splice(0,hand.length,id);
      state.corium[side]=price-1;`);
    assert.ok(r("unitById(id).cost===price&&deployCost(side,id)===price&&!deployElite(side,id,berth)&&state.corium[side]===price-1"));
    r('state.corium[side]=price');
    assert.ok(r("deployElite(side,id,berth)&&state.corium[side]===0&&state.coriumSpent[side]===price&&state.captains.at(-1).deploymentCost===price"));
    r('state.withdrawals[side][id]={discount:true}');
    assert.ok(r('deployCost(side,id)===roundEliteCost(price*CFG.redeployRate)'));
  }
});


test('coastal 1M cost review uses the pinned 60-unit price table',()=>{
  const r=engine();
  const prices=JSON.parse(r('JSON.stringify(UNITS.map(u=>[u.id,u.cost]))'));
  assert.deepEqual(prices,[["U01",235],["U02",215],["U03",205],["U04",220],["U05",195],["U06",150],["U07",210],["U08",215],["U09",245],["U10",220],["U11",225],["U12",230],["U13",220],["U14",190],["U15",145],["U16",170],["U17",165],["U18",185],["U19",155],["U20",200],["B01",195],["B02",180],["B03",210],["B04",185],["B05",235],["B06",180],["B07",190],["B08",215],["B09",235],["B10",195],["B11",245],["B12",210],["B13",195],["B14",245],["B15",160],["B16",165],["B17",160],["B18",170],["B19",155],["B20",165],["A01",225],["A02",200],["A03",215],["A04",210],["A05",210],["A06",230],["A07",200],["A08",210],["A09",240],["A10",235],["A11",175],["A12",225],["A13",210],["A14",185],["A15",195],["A16",150],["A17",180],["A18",190],["A19",160],["A20",210]]);
});


test('Union names fit six characters including spaces and retain stable identities',()=>{
  const r=engine();
  const names=JSON.parse(r('JSON.stringify(UNITS.filter(u=>u.faction==="union").map(u=>[u.id,u.name]))'));
  assert.deepEqual(names,[["U01","존 머서"],["U02","아다 오코예"],["U03","서진혁"],["U04","나디아 누르"],["U05","루카스 리마"],["U06","후지타 나오"],["U07","아르준 메논"],["U08","잉가 달"],["U09","클라라 볼프"],["U10","마테오 레온"],["U11","린 메이전"],["U12","사미르 알리"],["U13","니아 키마니"],["U14","파리드 아민"],["U15","알마 세라노"],["U16","쩐 민득"],["U17","노라 베넷"],["U18","엘리 아사레"],["U19","마르타 노박"],["U20","뤼크 모렐"]]);
  assert.ok(names.every(([,name])=>Array.from(name).length<=6));
  assert.equal(new Set(names.map(([,name])=>name)).size,20);
  assert.match(source('v17/elite-stories.js'),/니아는 수액림/);
  assert.doesNotMatch(source('v17/elite-stories.js'),/완지루|가브리엘의 충격|잉그리드는|엘리야가 가장/);
});

test('coastal stages share cover but use five different mine layouts',()=>{
  const r=engine();
  assert.ok(r(`(()=>{
    const coast=[1,2,3,4,5].map(seasonMap);
    const sameCover=coast.every(m=>JSON.stringify(m.obstacles)==='[[1,3],[6,4]]');
    const different=new Set(coast.map(m=>JSON.stringify(m.mines))).size===5;
    coast[0].obstacles[0][0]=0;
    return sameCover&&different&&coast[1].obstacles[0][0]===1&&seasonMap(1).obstacles[0][0]===1;
  })()`));
});
test('fixed central large deposit and separated small deposits remain reachable and balanced across opposite starts',()=>{
  const r=engine();
  for(let n=1;n<=20;n++)for(let site=0;site<4;site++){
    r(`stage=${n};start({siteRandom:()=>${(site+.5)/4},environmentSeed:391})`);
    assert.ok(r(`(()=>{const m=seasonMap(stage);const [big,c,a]=m.mines;if(![3,4].includes(big[0])||![3,4].includes(big[1])||c[1]>2||a[1]<5||new Set(m.mines.map(v=>v.join())).size!==3)return false;if(m.mines.some((p,i)=>m.mines.some((q,j)=>i<j&&Math.max(Math.abs(p[0]-q[0]),Math.abs(p[1]-q[1]))<2)))return false;if(JSON.stringify(m.mines)!==JSON.stringify(state.mines)||!RegionEnvironment.connected(m.mines,m.obstacles))return false;const save=state.site.slice();const ds=[];for(let s=0;s<4;s++){state.site[0]=s;ds.push(mineDistancesFromDock(0))}state.site=save;return ds[0][2]===Math.min(...ds[0])&&ds[2][1]===Math.min(...ds[2])&&ds.every(row=>row.every(v=>Number.isFinite(v)&&v>=1))&&Math.abs(Math.min(...ds[0])-Math.min(...ds[2]))<=1&&Math.abs(Math.min(...ds[1])-Math.min(...ds[3]))<=1})()`),'stage '+n+' site '+site);
  }
});
test('foremen cannot receive enemy combat damage or obstruct regular workers, and never consume a targeted attack',()=>{
  const r=tacticalBoard();
  r(`state.mines=[];state.obstacles=[];a.x=2;a.y=3;a.rng=2;b.x=3;b.y=3;
    const chief={side:1,x:3,y:3,hp:35,maxhp:35,carry:20,foreman:true,serial:0};
    const crew={side:1,x:3,y:3,hp:35,maxhp:35,carry:10,foreman:false,serial:1};
    const hits=[];state.troops=[chief,crew];
    if(!planAttack(a,b,b)||resolveTile(a).target!==b)throw Error('foreman consumed elite aim');
    b.live=false;const to=tilePosition(chief);
    if(!planAttack(a,to)||resolveTile(a).target!==crew)throw Error('foreman consumed worker aim');
    state.troops=[chief];if(!planAttack(a,to)||resolveTile(a).result!=='miss'||planAttack(a,to,chief))throw Error('foreman consumed prediction tile');
    const ally={side:0,x:2,y:3,hp:35,foreman:false,serial:2};
    troopAttack(ally,chief,hits);queueHit(hits,a,chief,999,'shot');damageTrooper(chief,999);settleHits([{source:a,target:chief,damage:999,cue:'shot'}]);
  `);
  assert.ok(r("chief.hp===35&&chief.carry===20&&!chief.impact&&!state.damageCues.has(chief)&&hits.length===0&&!canHoldTrooperContact(chief)"));
});

test('guard preview uses the same adjacent line-of-sight cells as overwatch and never weapon range',()=>{
  const r=setupOrders();
  r("state.mines=[[4,4]];state.obstacles=[[2,3]];a.x=3;a.y=3;a.rng=5;const cells=guardPreview(a);planGuard(a)");
  assert.ok(r("cells.length===6&&cells.every(p=>attackDistance(a,p)===1&&lineOfSight(a,p))&&!cells.some(p=>p.x===4&&p.y===4)&&!cells.some(p=>p.x===2&&p.y===3)"));
  r("a.x=3;a.y=7");assert.equal(r("guardPreview(a).length"),0);
});

test('Three.js splash keeps the main predicted contact and both impact receipts',()=>{
  const r=tacticalBoard(adaptThreeStrike);
  r(`a.role='화력';b.role='제어';b.x=5;b.defense=0;
     const t={side:1,serial:1,x:4,y:4,hp:1000,maxhp:1000,carry:10};
     state.troops=[t];planAttack(a,{x:4,y:3});b.x=4`);
  assert.equal(r('fire()'),'predicted');
  assert.ok(r('a.strike.tx===4&&a.strike.ty===3&&t.impact.at===b.impact.at&&shots.length===2'));
  assert.ok(r('Math.abs(b.hp-b.curhp-140/6*2)<1e-8&&Math.abs(1000-t.hp-140/6*.25)<1e-8'));
  const pose=selectEliteMotion(r('a'),{},r('state.elapsed'),r('state'),{critical:.58,attack:.41});
  assert.equal(pose.name,'critical');
  r('state.elapsed+=1;animateStrike(a,t,false,t,null,true)');
  assert.ok(r('a.strike.ty===4&&a.strike.result===null'));
});

test('identical orders resolve the same deliveries, damage and movement at every ready time',()=>{
  const round=(readyAt,batch)=>{
    const r=engine();
    r(`startBase({sites:[0,2],environmentSeed:437});state.ready[1]=true;
       const runner=makeCaptain('U01',0,2,7);state.captains.push(runner);
       planMove(runner,{x:2,y:6});
       setMineRoute(0,0,true);setMineRoute(1,0,true);
       let frames=0;
       while(state.phase==='command'&&frames<801){
         if(frames===${readyAt})state.ready[0]=true;
         tick(BATTLE_STEP,${batch});frames++;
       }`);
    assert.equal(r('state.phase'),'action');
    assert.ok(r('state.time===0&&Math.abs(state.elapsed-40)<1e-7&&state.deposits[0]>0'));
    assert.ok(r('Math.abs(state.elapsed-(state.compressedSeconds||0)-frames*.05)<1e-7'));
    assert.ok(r('!state.settlingCommand&&state.responseWindow===3'));
    if(readyAt===80&&batch===16)assert.ok(r('frames<137'));
    return r('JSON.stringify([state.corium,state.deposits,state.troops,state.mines,state.carrierHP,runner.route])');
  };
  const baseline=round(801,1);
  for(const frames of [0,80,240,400,600,799])for(const batch of [16,800])assert.equal(round(frames,batch),baseline);
});

test('ready settles the command in one tick without rendering a fast-forward phase',()=>{
  const run=(at,wait)=>{
    const r=engine();
    r(`startBase({sites:[0,2],environmentSeed:437});state.ready[1]=true;
      setMineRoute(0,0,true);setMineRoute(1,0,true);
      const runner=makeCaptain('U01',0,2,7);state.captains.push(runner);
      planMove(runner,{x:2,y:6});
      for(let n=0;n<${at};n++)tick(BATTLE_STEP);
      const draws=[];updateHUD=()=>draws.push(state.phase);
      state.ready[0]=${!wait};
      if(${wait}){while(state.phase==='command')tick(BATTLE_STEP)}
      else tick(BATTLE_STEP);`);
    assert.ok(r("state.phase==='action'&&state.time===0&&!state.settlingCommand"));
    assert.ok(r("Math.abs(state.elapsed-40)<1e-7&&state.responseWindow===3"));
    if(!wait){
      assert.ok(r("draws.length>0&&draws.every(s=>s==='action')"));
      assert.ok(r(`Math.abs(state.compressedSeconds-(799-${at})*BATTLE_STEP)<1e-7`));
    }
    return r('JSON.stringify([state.corium,state.deposits,state.richDeposits,state.troops,state.mines,state.carrierHP,runner.route])');
  };
  const expected=run(0,true);
  for(const at of [0,80,239,595,799])assert.equal(run(at,false),expected);
});

test('early-ready playback respects pause, input locks, cancellation and real victory timing',()=>{
  const r=engine();
  r(`startBase({sites:[0,2]});state.ready[0]=true;tick(.05,16);`);
  assert.ok(r("canToggleReady()&&!state.settlingCommand&&state.elapsed===.05"));
  r("$('readyBtn').onclick();state.ready[1]=true;tick(.05,16)");
  assert.ok(r("!state.ready[0]&&!state.settlingCommand&&state.elapsed===.1"));
  r("$('readyBtn').onclick();tick(.05,16);const left=state.left,route=state.mineSelection[0][0]");
  assert.ok(r("state.settlingCommand&&!canToggleReady()&&!canManageField()&&left>39"));
  r("setMineRoute(0,0,!route);state.pause=true;tick(.05,16)");
  assert.ok(r("state.mineSelection[0][0]===route&&state.left===left"));
  r(`state.pause=false;state.corium[0]=CFG.goal-10;
     const crew=state.troops[0],dock=border(state.site[0])[0];
     Object.assign(crew,dock,{mode:'back',carry:10,move:.71});tick(.05,16)`);
  assert.ok(r("state.phase==='ended'&&state.winner===0&&state.corium[0]===CFG.goal&&!state.settlingCommand&&state.elapsed<1"));
});

test('only later campaign enemies consider an undefended dock, using actual legal hull orders',()=>{
  const r=engine();
  r(`stage=1;startBase({sites:[0,2]});state.round=4`);
  assert.ok(r('!undefendedCampaignDock()'));
  r(`stage=10;startBase({sites:[0,2]});state.troops=[];state.obstacles=[];
    state.mines=[[3,3],[1,1],[6,6]];state.captains=[];
    const invader=makeCaptain('U01',1,3,6);invader.rng=1;state.captains.push(invader);
    const snapshot=JSON.stringify([state.corium,state.carrierHP,invader.atk,invader.mov]);
    state.round=3;`);
  assert.ok(r("undefendedCampaignDock()&&carrierAim(invader,0,invader)"));
  r("state.matchMode='duel'");assert.ok(r("!undefendedCampaignDock()"));
  r("state.matchMode='campaign';state.campaignDifficulty=false");assert.ok(r("!undefendedCampaignDock()"));
  r("state.campaignDifficulty=true;const defender=makeCaptain('U06',0,2,6);state.captains.push(defender)");
  assert.ok(r("!undefendedCampaignDock()"));
  r("defender.live=false;for(let i=3;i<9&&!invader.order?.structure;i++){state.round=i;invader.order=null;invader.route=[];invader.commands=[];orderEliteAI(invader)}");
  assert.ok(r("invader.order?.structure==='carrier'&&invader.order.side===0&&invader.order.site===state.site[0]&&carrierAim(invader,0)"));
  assert.ok(r("JSON.stringify([state.corium,state.carrierHP,invader.atk,invader.mov])===snapshot"));
});
test('critical damage receipts only mark direct predicted elite hits, preserving the actual damage',()=>{
  const r=tacticalBoard(adaptThreeStrike);
  r(`a.role='화력';b.role='제어';b.x=5;b.defense=0;
    const t={side:1,serial:1,x:4,y:4,hp:1000,maxhp:1000,carry:10};
    state.troops=[t];planAttack(a,{x:4,y:3});b.x=4`);
  assert.equal(r('fire()'),'predicted');
  assert.ok(r("state.damageCues.get(b).critical&&!state.damageCues.get(t).critical&&Math.abs(state.damageCues.get(b).amount-(b.hp-b.curhp))<1e-8"));
  r("settleHits([{source:a,target:b,cue:'shot',result:'hit',damage:1}])");
  assert.ok(r("!state.damageCues.get(b).critical&&Math.abs(state.damageCues.get(b).amount-(b.hp-b.curhp))<1e-8"));
});
test('the final campaign commander pays for the extra assault slot and respects a defended dock',()=>{
  for(const [round,defended,expected] of [[2,false,2],[3,true,2],[3,false,3]]){
    const r=engine();
    r(`stage=20;startBase({openingFunds:[3000,3000],sites:[0,2]});state.round=${round};
      const initial=state.corium[1];state.captains=[];state.enemyHand=state.squadIds[1].slice(0,3);
      if(${defended})state.captains.push(makeCaptain('U01',0,3,6));
      const price=state.enemyHand.slice(0,${expected}).reduce((n,id)=>n+deployCost(1,id),0);
      AIplan(1);`);
    assert.equal(r('state.captains.filter(u=>u.side===1&&u.live).length'),expected);
    assert.ok(r('initial-state.corium[1]>=price&&initial-state.corium[1]===state.coriumSpent[1]'));
  }
});
test('the report credits the loading mine even after a mid-return route switch',()=>{
  const r=engine();
  r(`startBase({sites:[0,2]});
    const t=activeTroops(0)[1];state.troops=[t];
    state.mineSelection[0].fill(true);
    function deliver(index){
      Object.assign(t,state.mineFaces[index][0],{mine:index,mode:'mining',progress:4.99});
      troopStep(t,.05,new Map());
      if(t.mode!=='back'||t.cargoOrigin!==index)throw Error('Wrong origin');
      Object.assign(t,border(0)[0],{mine:1-index,move:.71});
      troopStep(t,.05,new Map());
    }
    deliver(0);deliver(1)`);
  assert.ok(r('state.deposits[0]===30&&state.richDeposits[0]===20&&t.cargoOrigin===null'));
});

test('all twenty maps have four unique, traversable working cells, never diagonal, docked or buried',()=>{
  const r=engine();
  for(let n=1;n<=20;n++){
    r(`stage=${n};startBase({sites:[1,3],environmentSeed:938})`);
    assert.ok(r(`(()=>{
      const faces=state.mineFaces,all=faces.flat();
      if(faces.map(c=>c.length).join()!=='2,1,1'||new Set(all.map(cellKey)).size!==4)return false;
      if(!faces.every((cells,i)=>cells.every(p=>dist(p,{x:state.mines[i][0],y:state.mines[i][1]})===1)))return false;
      const [a,b]=faces[0],[x,y]=state.mines[0];
      if(a.x+b.x!==2*x||a.y+b.y!==2*y||Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y))!==2)return false;
      if(state.environment.kind==='rockfall')for(let round=2;round<=35;round++){state.round=round;RegionEnvironment.begin()}
      return all.every(p=>valid(p.x,p.y)&&[0,1,2,3].every(site=>{
        const dock=border(site);
        return !dock.some(d=>!dist(p,d))&&buildOreDistances(dock)[cellKey(p)]>0;
      }));
    })()`),'working cells stage '+n);
  }
});

test('a small mine has one controlling side, releases on capture, and rejects unmarked or diagonal tiles',()=>{
  const r=engine();
  r(`startBase();state.troops=state.troops.filter(t=>t.foreman);
    const [home,away]=state.troops;
    const tile=state.mineFaces[1][0];state.mineSelection=[[false,true,false],[false,true,false]];
    for(const t of state.troops)Object.assign(t,tile,{mine:1,mode:'to',move:.71});
    troopStep(home,.05);troopStep(away,.05);troopStep(home,.1)`);
  assert.ok(r("home.mode==='mining'&&home.progress>0&&away.mode==='to'&&!away.progress"));
  r(`state.captains=[makeCaptain('A01',1,tile.x,tile.y)];troopStep(home,.05);troopStep(away,.72);`);
  assert.ok(r("home.mode==='to'&&home.progress===0&&away.mode==='mining'"));
  r(`const [mx,my]=state.mines[1];state.captains=[];
    for(const pos of [{x:mx+1,y:my},{x:mx-1,y:my-1}]){
      Object.assign(away,pos,{progress:4.999,mode:'mining'});troopStep(away,.05);
      if(away.progress||away.carry||away.mode==='mining')throw Error('unmarked extraction');
    }`);
});
test('all three starting allies harvest at full speed together and deliver separately',()=>{
  const r=engine();
  r(`startBase({sites:[0,2],environmentSeed:451});state.troops=activeTroops(0);
     const initial=mineLoad(state,0,2),atWork=new Set();let concurrent=0;
     for(let i=0;i<600;i++){
       state.elapsed+=.05;for(const t of state.troops)troopStep(t,.05);
       const working=state.troops.filter(t=>t.mode==='mining');
       concurrent=Math.max(concurrent,working.filter(t=>t.progress>0).length);
       if(working.some(t=>!miningCellAt(t)||Math.abs(t.workRate-initial.factor)>1e-6&&t.progress>0))throw Error('capacity');
       for(const t of working)atWork.add(t.serial);
     }
     setMineRoute(0,0,true);setMineRoute(0,1,true)`);
  assert.ok(r("initial.assigned===3&&initial.capacity===1&&initial.loss===0&&atWork.size===3&&concurrent===3&&state.deposits[0]>=30"));
  assert.ok(r("state.mines.every((_,i)=>mineLoad(state,0,i).loss===0)"));
});
test('large mine fills one group of three before the other, then alternates overflow on either side',()=>{
  const r=engine();
  for(const side of [0,1])for(let site=0;site<4;site++)for(let stageId=1;stageId<=20;stageId++){
    const result=r(`(()=>{
      const side=${side};stage=${stageId};startBase({sites:[${site},${(site+2)%4}],environmentSeed:451});
      state.captains=[];state.troops=[];state.mineSelection[side]=[true,false,false];
      state.upgrades[side][2]=state.economy.capacity.length-1;
      const counts=[0,0],keys=state.mineFaces[0].map(cellKey);
      for(let i=1;i<=10;i++){
        if(!spawnTrooper(side,i===1))return 'capacity '+i;
        const t=state.troops.at(-1);
        troopStep(t,.72);
        const k=keys.indexOf(t.face);
        if(k<0)return 'missing '+i;
        counts[k]++;
        if(Math.max(...counts)!==(i<=3?i:Math.max(3,Math.ceil(i/2))))return i+' => '+counts;
        if(cellKey(mineDestination(t))!==t.face)return 'unstable '+i;
      }
      return 'ok';
    })()`);
    assert.equal(result,'ok','map '+stageId+' site '+site+' side '+side+' '+result);
  }
});

test('six large mine crews retain 3+3 through staggered pickup and delivery without a slow tick',()=>{
  const r=engine();
  for(const side of [0,1])for(const n of [1,3,6,11,16,20]){
    const evidence=r(`(()=>{
      stage=${n};startBase({sites:[0,2],environmentSeed:451});
      const side=${side};state.troops=activeTroops(side);state.captains=[];
      state.upgrades[side][2]=state.economy.capacity.length-1;
      while(state.troops.length<6)spawnTrooper(side);
      state.mineSelection[side]=[true,false,false];distributeTroopers(side);
      const faces=state.mineFaces[0],visits=new Map();let hauled=false;
      for(let i=0;i<900;i++){
        state.elapsed+=.1;
        for(const t of state.troops){
          const prev=t.mode;troopStep(t,.1);
          if(t.mode==='mining'&&prev!=='mining')visits.set(t,(visits.get(t)||0)+1);
          if(t.mode==='back'){
            if(t.face==null)throw Error('lost return reservation');
            hauled=true;
          }
        }
        for(const p of faces){
          const count=state.troops.filter(t=>t.face===cellKey(p)).length;
          if(count>3||mineTileFactor(state,side,0,p)!==1)throw Error('overbooked '+count);
        }
      }
      return hauled&&visits.size===6&&Math.min(...visits.values())>=2&&state.deposits[side]>0;
    })()`);
    assert.ok(evidence,'stage '+n+' side '+side);
  }
});

test('large mine counts allies in transit but ignores dead and redirected ones, and yields a captured tile',()=>{
  const r=engine();
  r(`startBase({sites:[0,2]});state.captains=[];state.troops=activeTroops(0);
    state.upgrades[0][2]=state.economy.capacity.length-1;spawnTrooper(0);spawnTrooper(0);
    state.mineSelection[0]=[true,false,false];distributeTroopers(0);
    const [a,b]=state.mineFaces[0], [miner,hauler,traveller,other,next]=state.troops;
    Object.assign(miner,a,{mode:'mining',progress:2,face:null});
    Object.assign(hauler,{mode:'back',face:cellKey(a),cargoOrigin:0,carry:10});
    traveller.face=cellKey(a);other.mine=1;other.face=cellKey(a);
    const dest=()=>mineDestination(next);`);
  assert.ok(r('dest()===b&&mineLoad(state,0,0).loss===0'));
  r('traveller.hp=0');
  assert.ok(r('dest()===a'));
  r('traveller.hp=35;state.captains=[makeCaptain("A01",1,b.x,b.y)];next.face=cellKey(b)');
  assert.ok(r('dest()===a&&miner.progress===2'));
  r('state.captains=[];next.face=null;state.troops.push({...b,side:1,mine:0,mode:"mining",hp:35})');
  assert.ok(r('dest()===a'));
  r('state.troops.pop()');
  assert.ok(r('dest()===b'));
});

test('fourth active miner slows its tile only, excluding haulers, dead and travelling troops',()=>{
  const r=engine();
  r(`startBase({sites:[0,2]});state.troops=activeTroops(0);state.captains=[];
    state.upgrades[0][2]=state.economy.capacity.length-1;
    while(activeTroops(0).length<8)spawnTrooper(0);
    state.mineSelection[0]=[true,false,false];
    const [a,b]=state.mineFaces[0],ts=activeTroops(0);
    ts.forEach((t,i)=>Object.assign(t,i<4?a:b,{mode:'mining',mine:0,progress:0}));
    const step=()=>{troopStep(ts[0],.01);troopStep(ts[4],.01)};
    ts[7].mode='back';step()`);
  assert.ok(r("Math.abs(ts[0].workRate-1/1.1)<1e-8&&ts[4].workRate===1&&mineLoad(state,0,0).loss===9"));
  r("ts[3].mode='to';step()");
  assert.ok(r("ts[0].workRate===1&&ts[4].workRate===1&&mineLoad(state,0,0).loss===0"));
  r("ts[3].mode='mining';ts[3].hp=0;ts[7].mode='mining';step()");
  assert.ok(r("ts[0].workRate===1&&Math.abs(ts[4].workRate-1/1.1)<1e-8"));
  r("state.economy.mineCrowdingPercent=0;step()");
  assert.ok(r("ts[4].workRate===1&&mineLoad(state,0,0).loss===0"));
});
test('the full carrier can use one small face, with monotone diminishing returns and no queue',()=>{
  const r=engine();
  r(`startBase({sites:[0,2]});state.troops=activeTroops(0);
    state.upgrades[0][2]=state.economy.capacity.length-1;
    while(activeTroops(0).length<troopCapacity(0))spawnTrooper(0);
    const full=state.troops.slice(), tile=state.mineFaces[2][0];
    let prev=0,previousGain=Infinity;
    for(let n=1;n<=full.length;n++){
      state.troops=full.slice(0,n);
      for(const t of state.troops)Object.assign(t,tile,{mode:'mining',mine:2});
      const rate=n*mineLoad(state,0,2).factor,gain=rate-prev;
      if(n<=3?rate!==n:!(gain>0&&gain<previousGain&&rate<10))throw Error('crowding '+n);
      prev=rate;previousGain=gain;
    }
    for(let i=0;i<190;i++){
      state.elapsed+=.05;
      for(const t of state.troops)troopStep(t,.05);
    }`);
  assert.ok(r("full.length===21&&countMineWorkers()[2]===21&&full.every(t=>dist(t,tile)===0&&t.progress>0&&t.workRate>0)"));
});
test('a shared crew keeps its face until eviction, and a capturing elite frees it for all allies',()=>{
  const r=engine();
  r(`startBase();const tile=state.mineFaces[2][0],home=activeTroops(0),away=activeTroops(1);
    state.mineSelection=[[false,false,true],[false,false,true]];
    for(const t of home)Object.assign(t,tile,{mine:2,mode:'mining',progress:3});
    for(const t of away)Object.assign(t,tile,{mine:2,mode:'to',move:.71});
    for(const t of away)troopStep(t,.05);
    for(const t of home)troopStep(t,.05)`);
  assert.ok(r("away.every(t=>t.mode==='to')&&home.every(t=>t.progress>3)"));
  r(`state.captains=[makeCaptain('A01',1,tile.x,tile.y)];
    for(const t of state.troops)troopStep(t,.72);
    for(const t of away)troopStep(t,.05)`);
  assert.ok(r("home.every(t=>t.mode==='to'&&!t.progress)&&away.every(t=>t.mode==='mining'&&t.progress>0)"));
});
test('both large mine faces can operate concurrently, even under one faction',()=>{
  const r=engine();
  r(`startBase();state.troops=activeTroops(0).slice(0,2);state.mineSelection[0]=[true,false,false];
    state.troops.forEach((t,i)=>Object.assign(t,state.mineFaces[0][i],{mine:0,mode:'to',move:.71}));
    for(const t of state.troops){troopStep(t,.05);troopStep(t,.1)}`);
  assert.ok(r("state.troops.every(t=>t.mode==='mining'&&t.progress>0&&t.workRate===1)&&countMineWorkers()[0]===2"));
});

test('a displaced invulnerable foreman cannot block the approach of the capturing team',()=>{
  const r=engine();
  r(`startBase();state.troops=state.troops.filter(t=>t.foreman);
    const [home,away]=state.troops,tile=state.mineFaces[1][0];
    state.mineSelection=[[false,true,false],[false,true,false]];
    Object.assign(home,tile,{mine:1,mode:'mining',progress:3.2});
    Object.assign(away,{x:tile.x-1,y:tile.y,mine:1,mode:'to',move:.71});
    state.captains=[makeCaptain('A01',1,tile.x,tile.y)];
    troopStep(home,.05);troopStep(away,.05);troopStep(away,.72);troopStep(away,.1)`);
  assert.ok(r("home.mode==='to'&&home.progress===0&&away.mode==='mining'&&away.progress>0&&home.hp===home.maxhp"));
});

test('the six two-round shared actives have no ally targets, with no retired skill slots',()=>{
  const run=engine();run("startBase({skillSides:[]});state.obstacles=[];state.mines=[];state.troops=[];state.phase='action'");
  assert.equal(run("FieldAbilities.definitions('active').filter(s=>!s.faction).map(s=>s.id).join()"),'C01,C03,C04,C05,C07,C08,C09');
  assert.ok(run("FieldAbilities.definitions('active').filter(s=>!s.faction&&s.id!=='C09').every(s=>s.cooldownRounds===2&&s.target!=='ally')"));
  run("const u=makeCaptain('U01',0,3,4),ally=makeCaptain('U02',0,5,4),enemy=makeCaptain('B04',1,3,3);u.activeSkills=['C09','C07','C08','C05'];state.captains=[u,ally,enemy]");
  for(const id of ['C07','C08']){
    assert.equal(run("FieldAbilities.playerSkill(0,u,ally,'"+id+"')"),false);
    assert.equal(run("FieldAbilities.playerSkill(0,u,u,'"+id+"')"),true);
  }
  assert.equal(run("FieldAbilities.stat(u,'atk')"),run('u.atk*1.5'));
  assert.equal(run("SeasonActives.current(u,'shield').strength"),run('u.atk*.85'));
  assert.equal(run("FieldAbilities.skillFor(u,'C08').name"),'격노');
  assert.ok(run("FieldAbilities.playerSkill(0,u,enemy,'C05')"));
  run("state.elapsed+=4.99");
  assert.ok(run("SeasonActives.current(enemy,'bind')&&!SeasonActives.current(u,'shield')"));
  run("state.elapsed+=.02");
  assert.ok(run("!SeasonActives.current(enemy,'bind')"));
});

test('campaign difficulty restarts in every sector and ignores hidden orders',()=>{
  const r=engine();
  for(let n=1;n<=20;n++){
    r(`stage=${n};startBase({sites:[0,2],environmentSeed:14})`);
    assert.equal(r('campaignLevel()'),[1,3,5,7,10][(n-1)%5]);
    assert.equal(r('undefendedCampaignDock()'),(n-1)%5>=2);
    assert.equal(r('campaignSeat(0)'),false);
  }
  r(`stage=20;startBase({sites:[0,2]});state.round=4;
    const enemy=makeCaptain('U01',0,3,7);state.captains=[enemy];
    const originalPlan=JSON.stringify(assessCampaign());
    enemy.route=[{x:3,y:6}];enemy.order={kind:'guard'};state.hand=[];
    state.mineSelection[0]=[true,true,true];state.carrierOrder[0]={site:3};`);
  assert.ok(r('JSON.stringify(assessCampaign())===originalPlan'));
  r('state.carrierHP[0]=200');
  assert.equal(r('assessCampaign().mode'),'raid');
  r('enemy.y=1');
  assert.equal(r('assessCampaign().mode'),'defend');
  r('enemy.y=7;state.carrierHP[0]=1600;state.corium[1]=3000');
  assert.equal(r('assessCampaign().mode'),'bank');
  assert.ok(r('campaignFeatures().length===11&&campaignFeatures().every(n=>Number.isFinite(n)&&n>=0&&n<=1)'));
  r("state.matchMode='duel'");assert.ok(r('!campaignSeat(1)'));
});
test('an advanced campaign opponent reroutes from blocked faces and withdraws at a legal berth',()=>{
  const r=engine();
  r(`stage=5;startBase({sites:[0,2]});state.round=6;
    state.captains=state.mineFaces[0].map((t,i)=>makeCaptain(['U01','U06'][i],0,t.x,t.y));
    state.mineSelection[1]=[true,false,false];chooseCampaignRoutes(assessCampaign())`);
  assert.ok(r('!state.mineSelection[1][0]&&state.mineSelection[1].some(Boolean)'));
  r(`state.obstacles=[];state.wallCells.clear();
    const damaged=makeCaptain('B01',1,3,1);damaged.curhp=5;
    state.captains=[damaged,makeCaptain('U01',0,4,6)];orderEliteAI(damaged,false,assessCampaign())`);
  assert.ok(r('damaged.commands.includes("withdraw")&&plannedWithdrawalBase(damaged)'));
});

test('direct attacks stop at either elite, while troops, dead units and the moving shooter do not screen the lane',()=>{
  for(const side of [0,1]){
    const r=tacticalBoard();
    r(`a.x=2;a.rng=2;const screen=makeCaptain('${side?'B02':'U02'}',${side},3,3);state.captains.push(screen)`);
    assert.ok(r('!aim()&&!lineOfSight(a,b)&&!lineOfSight(b,a)&&!attackPreview(a).cells.some(p=>!dist(p,b))'));
    assert.ok(r('lineOfSight(a,screen)&&lineOfSight(screen,b)'));
    r('screen.live=false;state.troops=[{side:1,hp:35,x:3,y:3}]');
    assert.ok(r('aim()&&attackPreview(a).cells.some(p=>!dist(p,b))'));
    r('cancelCommand(a,"attack");a.x=3;b.x=4;planMove(a,{x:2,y:3})');
    assert.ok(r("attackOrigin(a).x===2&&aim()"));
  }
});
test('an elite moving into an active firing lane closes the order before the next hit, without a target switch',()=>{
  const r=tacticalBoard();
  r(`a.x=2;a.rng=2;const screen=makeCaptain('B03',1,3,2);state.captains.push(screen);
    aim();phaseAction();const h=[];engagement(h,[a],1);settleHits(h);
    const before=b.curhp,n=shots.length;screen.y=3;a.windup={at:state.elapsed}`);
  assert.ok(r("n===1&&before<b.hp&&!attackCanContinue(a)&&a.attackClosed&&!a.windup&&a.order.remaining===0"));
  r('screen.y=2;const next=[];engagement(next,[a],4);settleHits(next)');
  assert.ok(r('b.curhp===before&&screen.curhp===screen.hp&&shots.length===n&&a.order.to.x===4'));
});
test('a graze uses the final tile once and reports only actual damage',()=>{
  const r=tacticalBoard();
  r("aim();b.x=5;fire()");
  assert.ok(r("a.order.to.x===4&&a.strike.tx===5&&shots.length===1&&shots[0].tx===5&&!a.feedback"));
  assert.ok(r("state.damageCues.get(b).parts.graze===1000-b.curhp"));
});
test('a real-time departure outside the lane displays complete evasion once after the first hit',()=>{
  const r=tacticalBoard();
  r('aim();fire();const hp=b.curhp;b.y++;attackCanContinue(a);const first=a.feedback;state.elapsed+=.4;tacticalFeedback(a,"evade",a.order.to)');
  assert.ok(r("first.text==='완전 회피'&&first===a.feedback&&b.curhp===hp&&shots.length===1"));
});
test('only a committed allied ghost accepts selection outside targeting',()=>{
  const r=tacticalBoard();
  r('const goal={x:2,y:3};planMove(a,goal);const pick=()=>plannedUnitAt(0,0,goal)');
  assert.ok(r('pick()===a&&attackOrigin(a).x===2'));
  assert.ok(r("selection=a;a.mode='attack';!pick()"));
  assert.ok(r("a.mode=null;cancelCommand(a,'move');!pick()"));
});

test('Three receives the actual 30/50/100/200 contacts after mitigation and keeps simultaneous hits separate',()=>{
  const r=tacticalBoard(adaptThreeStrike);
  r("a.order={kind:'attack',to:{x:b.x,y:b.y}};a.role='제어';b.role='제어';state.tacticalStats=null");
  let take=0;
  for(const [kind,multiplier] of [['intercept',.3],['graze',.5],['hit',1],['predicted',2]]){
    r(`state.elapsed+=1;{const batch=[];orderedStrike(a,{result:'${kind}',target:b},b,batch,10);settleHits(batch)}`);
    assert.equal(r('b.impact.result'),kind);
    assert.equal(r('b.impact.take'),take++);
    assert.ok(Math.abs(r('state.damageCues.get(b).amount')-10*multiplier)<1e-8);
  }
  r("settleHits([{source:a,target:b,cue:'shot',result:'graze',damage:1}])");
  assert.equal(r('b.impact.result'),'predicted');
  assert.equal(r('b.impact.take'),3);
  assert.ok(r("!state.damageCues.get(b).critical&&state.damageCues.get(b).contacts.graze.loss===1"));
  r("state.elapsed++;settleHits([{source:a,target:b,cue:'shot',result:'predicted',spread:true,damage:1}])");
  assert.equal(r('b.impact.result'),'hit');
  assert.equal(r('b.impact.take'),0);
});

test('A single direct finishing stroke marks only the attacker, with one landing per defeated elite',()=>{
  const r=tacticalBoard(adaptThreeStrike);
  r(`state.tacticalStats=null;b.curhp=1;state.motionCues=[];a.order={kind:'attack',to:{x:b.x,y:b.y}};
     settleHits([{source:a,target:b,cue:'shot',result:'hit',damage:7}]);`);
  assert.equal(r('a.strike.finishing'),true);
  assert.equal(r('state.fallen.length'),1);
  assert.equal(r("state.motionCues.filter(c=>c.kind.startsWith('settle/')).length"),1);
  assert.ok(r("state.motionCues.some(c=>c.kind.startsWith('settle/')&&c.at===state.elapsed+.50)"));
  assert.equal(r('state.damageCues.get(b).amount'),1);
  assert.equal(r('a.strike.beat'),0);
  r('state.elapsed+=.35;animateStrike(a,b);animateStrike(a,b,false,b,null,true)');
  assert.equal(r('a.strike.beat'),1);
  assert.equal(r('a.strike.take'),1);
  assert.equal(r('a.strike.finishing'),undefined);
  for(let i=2;i<=24;i++){
    r('state.elapsed+=1;animateStrike(a,b)');
    assert.equal(r('a.strike.beat'),i%12);
    assert.equal(r('a.strike.take'),i);
    assert.equal(r('shots.at(-1).take'),i);
    assert.ok(Math.abs(r('a.strike.interval')-1)<1e-8);
  }
});
