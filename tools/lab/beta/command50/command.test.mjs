// The generated player and study worker must use the same command budget.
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

const source=read('campaign-study.js');
function probe(worker){
  const el={classList:{add(){},remove(){}},style:{},addEventListener(){},getContext(){return {}}};
  const code=worker?source:'function updateHUD(){}function renderMenu(){}function uiSound(){}\n'+player;
  const scope={window:{},self:{},performance:{now:()=>0},setTimeout(){},document:{getElementById:()=>el},assert,seeded};
  return vm.runInNewContext('(function(){\n'+code+'\nreturn ('+play.toString()+')})()',scope);
}
function play(early,study=false){
  mute=true;stage=1;Math.random=seeded(1650);prefFaction='union';deck=SQUAD_STARTERS.union.slice();
  // Use normal offline field ticks. The online client reads the server clock.
  AIplan=()=>{};
  start({mode:'campaign',campaignDifficulty:false,energyCombat:true,skillSides:[],sites:[0,2],teams:['union','black_comet'],
    enemyDeck:SQUAD_STARTERS.black_comet.slice()});
  assert.equal(CFG.command,30);
  assert.equal(CFG.action,30);assert.equal(CFG.actionSafety,60);
  assert.equal(SKILL_RESPONSE_SECONDS,3);assert.equal(BATTLE_STEP,.05);
  assert.equal(state.left,30);
  const unit=makeCaptain('U03',0,3,7);
  state.captains.push(unit);unit.route=[{x:3,y:6}];unit.commands=['move'];
  if(early)state.ready=[true,true];
  if(!early||!study){
    for(let n=0;n<599;n++)tick(BATTLE_STEP);
    assert.equal(state.phase,'command');assert.ok(Math.abs(state.left-.05)<1e-8);
  }
  tick(BATTLE_STEP);
  assert.equal(state.phase,'action');assert.ok(Math.abs(state.elapsed-30)<1e-8);
  assert.equal(state.time,0);assert.equal(state.responseWindow,3);
  assert.ok(Math.abs(state.compressedSeconds-(early&&study?29.95:0))<1e-8);
  const metrics=JSON.stringify([state.corium,state.spawns,state.deposits,state.mineWorkers,state.troops]);
  for(let n=0;n<600&&state.phase==='action';n++)tick(BATTLE_STEP);
  assert.equal(state.round,2);assert.equal(state.left,30);
  return metrics;
}
test('30s on every round, identical 600-step gathering when both ready or time expires',()=>{
  const main=probe(false),study=probe(true),expected=main(false);
  assert.equal(main(true),expected);
  assert.equal(study(false),expected);
  assert.equal(study(true,true),expected);
});

test('worker requests the full window by default, with the same duration cap',()=>{
  const launch=new Function('self','Math','globalThis',source+'\nreturn opts=>driveMatch({...opts,teams:["union","astra"],decks:[SQUAD_STARTERS.union,SQUAD_STARTERS.astra],sites:[0,2],deckSeeds:[51,52],seed:50,stage:1,firstSide:0,maxSeconds:52,policy:"campaign-ai"})')({},Object.create(Math),{});
  const r=launch({});
  assert.equal(r.commandSeconds,30);
  assert.deepEqual(r.commandWindows,{completed:1,minSeconds:30,maxSeconds:30});
  assert.throws(()=>launch({commandSeconds:31}),/Invalid LAB command duration/);
});

test('help, tutorial and visible timer use the shared clock, with untimed lesson reading',()=>{
  assert.match(read('beta-portal.js'),/실전에서는 '\+CFG\.command\+'초 동안/);
  assert.match(read('territos/v17/expedition.js'),/동시에 \$\{CFG\.command\}초 동안/);
  const hud=read('territos/v17/tactics.js');
  assert.match(hud,/windowSeconds=action\?.*:CFG.command;/);
  assert.match(hud,/state.matchMode==='tutorial'&&!action\?'제한 없음'/);
  assert.match(JSON.parse(read('three-build.json')).simulation,/^30s command/);
});
