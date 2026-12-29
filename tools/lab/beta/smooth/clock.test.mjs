// Compare the real player frame loop to its uninterrupted fixed-step tick.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import vm from 'node:vm';
import {seeded} from '../../sim.mjs';

const read=file=>readFileSync(join(process.env.CORIUM_PLAYER,file),'utf8');
const factions=[...read('index.html').matchAll(/src="\.\/(territos\/factions\/[a-z0-9_]+\.js)/g)].map(m=>m[1]);
const player=['territos/captains.js',...factions,'territos/v17/season.js','territos/v17/environment.js',
  'territos/v17/combat-art.js','territos/battle-v15.js'].map(read).join('\n;\n');
function run(id,win,sliced){
  let now=0,draws=0,syncs=0;
  const el={clientWidth:844,clientHeight:390,classList:{add(){},remove(){},contains:()=>true},
    style:{},addEventListener(){},getContext(){return {}}};
  const ctx=vm.createContext({window:{},self:{},setTimeout(){},document:{getElementById:()=>el},seeded,assert,
    devicePixelRatio:1,LandscapeGate:{blocked:()=>false},requestAnimationFrame(){},performance:{now:()=>now+=6},
    PresentationBridge:{sync(scene){assert.equal(scene.settlingCommand,false);syncs++}},
    TerritosWorld:{render(canvas,w,h,scene){assert.equal(scene.settlingCommand,false);draws++}},id,win,sliced});
  const code='function updateHUD(){}function renderMenu(){}function uiSound(){}\n'+player;
  const result=vm.runInContext('(function(){\n'+code+'\nreturn ('+round.toString()+')()})()',ctx);
  return {result,draws,syncs};
}
function round(){
  stage=id;mute=true;Math.random=seeded(1610);prefFaction='union';deck=SQUAD_STARTERS.union.slice();
  start({sites:[0,2],teams:['union','black_comet'],enemyDeck:SQUAD_STARTERS.black_comet.slice(),skillSides:[]});
  state.ready=[true,true];
  for(const side of [0,1]){
    state.upgrades[side][2]=4;
    for(let i=0;i<8;i++)spawnTrooper(side);
    const u=makeCaptain(side?'B01':'U01',side,3,side?0:7);
    state.captains.push(u);u.route=[{x:3,y:side?1:6}];u.commands=['move'];
  }
  if(win)state.corium[0]=CFG.goal-1;
  if(!sliced){for(let i=0;i<600&&state.phase==="command";i++)tick(BATTLE_STEP)}
  else{
    last=0;BattleFrameClock.advance(state,0);frame(50);
    assert.equal(state.settlingCommand,false);assert.equal(state.phase,'command');
    assert.equal(canManageField(),true);
    const at=state.elapsed;
    document.hidden=true;frame(2000);document.hidden=false;
    state.pause=true;frame(3000);state.pause=false;
    assert.equal(state.elapsed,at);
    for(let i=1;i<=610&&state.phase==='command';i++)frame(3000+50*i);
    assert.equal(state.compressedSeconds,0);
    assert.equal(state.settlingCommand,false);
  }
  assert.equal(state.phase,win?'ended':'action');
  const {phase,round,time,left,elapsed,compressedSeconds,corium,carrierHP,winner,spawns,site,
    mineWorkers,upgrades,captains,troops,environment}=state;
  return JSON.stringify({phase,round,time,left,elapsed,compressedSeconds,corium,carrierHP,winner,spawns,site,
    mineWorkers,upgrades,captains,troops,environment},(key,value)=>value instanceof Set?[...value]:value);
}
for(const stage of [1,6,11,16])for(const win of [false,true]){
  test('stage '+stage+' · real-time command clock preserves '+(win?'early resource victory':'all deliveries and action boundary'),()=>{
    const direct=run(stage,win,false),split=run(stage,win,true);
    assert.equal(split.result,direct.result);
    assert.ok(split.syncs>1);
    assert.ok(split.draws>1);
  });
}

test('frozen lesson drops to five paints/s, then wakes on input and plays at the chosen rate',()=>{
  const battle=read('territos/battle-v15.js');
  const source=battle.slice(battle.indexOf('let lastScenePaint='),battle.indexOf('function pixel(x,y)'));
  for(const hz of [60,90,120,144]){
    const events={},state={matchMode:'tutorial',phase:'action',elapsed:0,winner:null};
    let draws=0,playing=false,ticks=0;
    const ctx=vm.createContext({state,document:{},LandscapeGate:{blocked:()=>false},
      addEventListener(name,wake){events[name]=wake},requestAnimationFrame(){},
      resize:()=>true,$:()=>({classList:{contains:()=>true}}),
      Training:{playing:()=>playing,frameSeconds:dt=>dt,step(dt){state.elapsed+=dt;ticks++}},
      c:{},cam:{},W:844,H:390,DPR:1,last:0,BATTLE_STEP:.05,
      CORIUM_VIEW:{fps:30},TerritosWorld:{render(){draws++}}});
    vm.runInContext(source,ctx);
    const sample=i=>ctx.frame(i*1000/hz);
    for(let i=0;i<2*hz;i++)sample(i);
    draws=0;
    for(let i=2*hz;i<5*hz;i++)sample(i);
    assert.equal(draws,15);assert.equal(ticks,0);
    events.pointerdown();sample(5*hz);
    assert.equal(draws,16);
    draws=0;playing=true;
    for(let i=5*hz+1;i<=6*hz;i++)sample(i);
    assert.equal(draws,30);assert.equal(ticks,20);
  }
});
