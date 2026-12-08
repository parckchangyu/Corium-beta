// Frozen simulation rules: permit only the explicitly reviewed presentation and initialization adapters.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
const base=process.argv[2];assert.match(base,/^[a-f0-9]{40}$/);
const file='dist/territos/battle-v15.js';
const old="function onCarrierHull(x,y,side=0) {\n  const e=viewEnv(),p=TerritosWorld.pose(e,side),dx=(x-p.x)/e.scale,dy=((y-p.y)/e.scale+14+p.lift)*42/23;\n  const co=Math.cos(p.yaw),si=Math.sin(p.yaw);\n  const length=(dx*co+dy*si)/Math.SQRT2,width=(-dx*si+dy*co)/Math.SQRT2;\n  return Math.abs(length)<96&&Math.abs(width)<23;\n}";
const replacement="function onCarrierHull(x,y,side=0) {\n  return TerritosWorld.carrierHit(viewEnv(),x,y,side);\n}";
const source=execFileSync('git',['show',base+':'+file],{encoding:'utf8'});
assert.equal(source.split(old).length,2,'Original carrier input anchor missing or duplicated');
const oldClock="    frameRemainder+=dt>.25?0:dt;\n    while(frameRemainder+1e-9>=BATTLE_STEP){\n      const phaseBefore=state.phase,roundBefore=state.round;\n      frameRemainder=Math.max(0,frameRemainder-BATTLE_STEP);tick(BATTLE_STEP);\n      globalThis.PresentationBridge?.sync(state,stage);\n      if(typeof PhaseCue!=='undefined'&&(state.phase!==phaseBefore||state.round!==roundBefore||state.winner!==null))PhaseCue.frame(false);\n      if(state.winner!==null){frameRemainder=0;break}\n    }";
const newClock="    frameRemainder=CoriumFixedClock.advance(frameRemainder,dt,BATTLE_STEP,(step,remaining)=>{\n      const phaseBefore=state.phase,roundBefore=state.round;\n      frameRemainder=remaining;tick(step);\n      globalThis.PresentationBridge?.sync(state,stage);\n      if(typeof PhaseCue!=='undefined'&&(state.phase!==phaseBefore||state.round!==roundBefore||state.winner!==null))PhaseCue.frame(false);\n      return state.winner===null;\n    });";
assert.equal(source.split(oldClock).length,2,'Original clock anchor missing or duplicated');
let expected=source.replace(old,replacement).replace(oldClock,newClock);
const initializationEdits=[
  [
    "// A live match samples one of the four opposing site assignments once.",
    "// Match initialization has no DOM, renderer, audio or global battle-state dependency.\n// Keep these pure construction helpers in the archived engine source until the\n// LAB snapshot loader and its historical job format can be migrated together.\nfunction createInitialBattleState({teams,strategies,scenario,settings,release,deck,deckSize,initialSites,defaultFactions,enemyRoster,defaultEconomy}){\n  return {teams,strategies:JSON.parse(JSON.stringify(scenario.economy?.strategies||release?.economy?.strategies||strategies)),formationDirty:true,lastPlunder:[null,null],deposits:[0,0],lostCargo:0,cooldowns:{},castQueue:[],skillSides:scenario.skillSides||[1],skillMetrics:{},skillCues:[],zones:[],wallCells:new Set(),passiveMetrics:{},passiveCues:[],factionBalance:JSON.parse(JSON.stringify(scenario.economy?.factions||release?.economy?.factions||defaultFactions())),engineVersion:release?.engineVersion || '1.241',balanceVersion:release?.balanceVersion || 'shipped',round:1,phase:'command',left:30,corium:scenario.openingFunds?.slice() || [300,300],captains:[],troops:[],mineWorkers:settings.mines.map(()=>0),deliveryCues:[],damageCues:new Map(),mines:settings.mines,obstacles:settings.obstacles,site:initialSites(scenario),spawns:[0,0],redeployRound:[{},{}],withdrawals:[{},{}],hand:[],library:deck.slice(),enemyLibrary:scenario.enemyDeck?.slice(0,deckSize) || enemyRoster(teams[1]).slice(0,deckSize).map(u=>u.id),used:[],enemyHand:[],upgrades:[[0,0,0],[0,0,0]],mineSelection:[[],[]],ready:[false,false],carrierOrder:[null,null],time:0,elapsed:0,fallen:[],boarders:[],voyages:[null,null],hatchAt:[-10,-10],motionCues:[],economy:JSON.parse(JSON.stringify(scenario.economy||release?.economy||defaultEconomy())),winner:null,events:[],killCount:0};\n}\n// Optional per-match RNG, independent of Math.random and visual effects.\n// The seeded algorithm is identical to the existing LAB generator.\nfunction createBattleRandom(seed){\n  if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw new RangeError('Match seed must be an unsigned 32-bit integer');\n  return ()=>{\n    let n=seed+=0x6D2B79F5;\n    n=Math.imul(n^n>>>15,n|1);\n    n^=n+Math.imul(n^n>>>7,n|61);\n    return ((n^n>>>14)>>>0)/4294967296;\n  };\n}\nfunction resolveBattleRandom(scenario){\n  if(scenario.random!=null){\n    if(typeof scenario.random!=='function')throw new TypeError('Match random must be a function');\n    return scenario.random;\n  }\n  return scenario.randomSeed==null?null:createBattleRandom(scenario.randomSeed);\n}\n// Store the source by match object, not in snapshots or on the global Math object.\n// Unseeded and historical LAB launches keep the exact legacy fallback.\nconst battleRandomSources=new WeakMap();\nfunction randomForBattle(){return battleRandomSources.get(state)??Math.random}\n// A live match samples one of the four opposing site assignments once."
  ],
  [
    "(scenario.siteRandom??Math.random)()",
    "(scenario.siteRandom??scenario.random??Math.random)()"
  ],
  [
    "  state={teams,strategies:JSON.parse(JSON.stringify(scenario.economy?.strategies||globalThis.CORIUM_RELEASE?.economy?.strategies||strategies)),formationDirty:true,lastPlunder:[null,null],deposits:[0,0],lostCargo:0,cooldowns:{},castQueue:[],skillSides:scenario.skillSides||[1],skillMetrics:{},skillCues:[],zones:[],wallCells:new Set(),passiveMetrics:{},passiveCues:[],factionBalance:JSON.parse(JSON.stringify(scenario.economy?.factions||globalThis.CORIUM_RELEASE?.economy?.factions||FactionRegistry.defaults())),engineVersion:globalThis.CORIUM_RELEASE?.engineVersion || '1.241',balanceVersion:globalThis.CORIUM_RELEASE?.balanceVersion || 'shipped',round:1,phase:'command',left:30,corium:scenario.openingFunds?.slice() || [300,300],captains:[],troops:[],mineWorkers:settings.mines.map(()=>0),deliveryCues:[],damageCues:new Map(),mines:settings.mines,obstacles:settings.obstacles,site:initialCarrierSites(scenario),spawns:[0,0],redeployRound:[{},{}],withdrawals:[{},{}],hand:[],library:deck.slice(),enemyLibrary:scenario.enemyDeck?.slice(0,DECK_SIZE) || FactionRegistry.roster(teams[1]).slice(0,DECK_SIZE).map(u=>u.id),used:[],enemyHand:[],upgrades:[[0,0,0],[0,0,0]],mineSelection:[[],[]],ready:[false,false],carrierOrder:[null,null],time:0,elapsed:0,fallen:[],boarders:[],voyages:[null,null],hatchAt:[-10,-10],motionCues:[],economy:JSON.parse(JSON.stringify(scenario.economy||globalThis.CORIUM_RELEASE?.economy||defaultTrooperEconomy())),winner:null,events:[],killCount:0};",
    "  const random=resolveBattleRandom(scenario);\n  const matchScenario=random?{...scenario,random}:scenario;\n  state=createInitialBattleState({teams,strategies,scenario:matchScenario,settings,release:globalThis.CORIUM_RELEASE,deck,deckSize:DECK_SIZE,\n    initialSites:initialCarrierSites,defaultFactions:()=>FactionRegistry.defaults(),enemyRoster:faction=>FactionRegistry.roster(faction),defaultEconomy:defaultTrooperEconomy});\n  if(random)battleRandomSources.set(state,random);"
  ],
  [
    "shuffle(otherMembers,scenario.deckRandom?.[side]);",
    "shuffle(otherMembers,scenario.deckRandom?.[side]===undefined?randomForBattle():scenario.deckRandom[side]);"
  ],
  [
    "scenario.environmentSeed??Math.floor(Math.random()*4294967296)",
    "scenario.environmentSeed??Math.floor(randomForBattle()()*4294967296)"
  ],
  [
    "state.library.push(...state.hand);state.hand=[];shuffle(state.library);",
    "state.library.push(...state.hand);state.hand=[];shuffle(state.library,randomForBattle());"
  ]
];
for(const [before,after] of initializationEdits){
  assert.equal(expected.split(before).length,2,'Initialization anchor missing or duplicated: '+before.slice(0,80));
  expected=expected.replace(before,after);
}
assert.equal(readFileSync(file,'utf8'),expected,'Unexpected change to authoritative battle rules');
const entry='dist/index.html';
const oldEntry="<script src=\"./territos/battle-v15.js?v=1.239&render=13\"></script>";
const newEntry="<script src=\"./territos/core/fixed-clock.js?v=1.241\"></script><script src=\"./territos/battle-v15.js?v=1.239&render=13\"></script>";
const baselineEntry=execFileSync('git',['show',base+':'+entry],{encoding:'utf8'});
assert.equal(baselineEntry.split(oldEntry).length,2,'Original script anchor missing or duplicated');
assert.equal(readFileSync(entry,'utf8'),baselineEntry.replace(oldEntry,newEntry),'Unexpected entrypoint changes');
console.log('Battle source matches baseline plus reviewed presentation and match initialization adapters');
