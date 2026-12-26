// Exercise every published cast with the same legal targets in the player and study worker.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {runInNewContext} from 'node:vm';
import {seeded} from '../../sim.mjs';

const read=file=>readFileSync(join(process.env.CORIUM_PLAYER,file),'utf8');
const factions=[...read('index.html').matchAll(/src="\.\/(territos\/factions\/[a-z0-9_]+\.js)/g)].map(m=>m[1]);
const player=['territos/captains.js',...factions,'territos/v17/season.js','territos/v17/environment.js',
  'territos/v17/combat-art.js','territos/battle-v15.js'].map(read).join('\n;\n');

function run(worker){
  const el={classList:{add(){},remove(){}},style:{},getContext(){return {}},addEventListener(){}};
  const src=worker?read('campaign-study.js'):'function updateHUD(){}function renderMenu(){}function uiSound(){}\n'+player;
  return runInNewContext('(function(){\n'+src+'\nreturn ('+castAll.toString()+')();\n})()',
    {self:{},window:{},document:{getElementById:()=>el},assert,seeded,performance:{now:()=>0},setTimeout(){}});
}

function castAll(){
  const seen=new Set(),receipts=[];
  for(const model of UNITS){
    const {id,faction}=model;
    mute=true;state=null;Math.random=seeded(1756);stage=1;prefFaction=faction;
    deck=UNITS.filter(t=>t.faction===faction).slice(0,DECK_SIZE).map(t=>t.id);
    const opposing=faction==='astra'?'union':'astra';
    const launch=typeof startBase==='function'?startBase:start;
    launch({mode:'campaign',teams:[faction,opposing],sites:[0,2],enemyDeck:SQUAD_STARTERS[opposing].slice()});
    assert.ok(CoriumEnergy.enabled());
    Object.assign(state,{phase:'command',captains:[],troops:[],mines:[],obstacles:[]});
    state.environment.rocks=[];state.wallCells.clear();
    const add=(key,x,y,side=0)=>{
      const u=makeCaptain(key,side,x,y);
      state.captains.push(u);return u;
    };
    const u=add(id,3,3),skill=CoriumEnergy.skill(u),spec=FieldAbilities.skillFor(u,skill);
    const ally=add(skill==='FM01'?'M05':id[0]+(id.endsWith('01')?'02':'01'),4,4);
    const foe=add(opposing==='union'?'U01':'A02',4,3,1);
    ally.curhp=ally.hp*.2;
    // Rescue, escape, pursuit and control skills require different spacing.
    if(['SA02','FU04'].includes(skill)){ally.x=5;ally.y=3;foe.x=6}
    if(['FB01','FA05','SB02'].includes(skill))foe.x=5;
    if(['FM01','FM02','C03'].includes(skill)){
      foe.x=6;ally.x=3;ally.y=4;
      if(skill==='FM01'){foe.y=4;ally.energy=100}
      if(skill==='FM02')Succession.mark(ally,{x:4,y:3},0,'flag');
    }
    if(skill==='SB02'){
      assert.ok(spawnTrooper(1));
      Object.assign(state.troops.at(-1),{x:4,y:5,carry:2});
    }
    if(skill==='FA04')add('A02',3,4).curhp=20;
    phaseAction();
    u.energy=99.99;foe.stepAt=state.elapsed;
    CoriumEnergy.step(BATTLE_STEP);
    assert.ok(CoriumEnergy.casting(u),id+' '+skill+' did not cast');
    assert.equal(u.energy,100,id+' paid too early');
    state.elapsed+=spec.castTime;state.time+=spec.castTime;
    FieldAbilities.flush([]);
    assert.equal(u.energyPulse?.id,skill,id+' did not release');
    assert.equal(u.energy,0,id+' did not spend its charge');
    assert.equal(state.skillMetrics[skill]?.casts,1,id+' cast count');
    assert.ok(!CoriumEnergy.casting(u)&&!u.commands.some(k=>k.startsWith('skill/')));
    seen.add(skill);
    receipts.push([id,skill,u.energyPulse.x,u.energyPulse.y]);
  }
  assert.equal(seen.size,34);assert.equal(receipts.length,80);
  return JSON.stringify(receipts);
}

test('80 elites automatically select and release their assigned skill on matching player and worker targets',()=>{
  assert.equal(run(false),run(true));
});
