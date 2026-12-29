// Exercise player UI predictions against real release rules and combat settlement.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import vm from 'node:vm';
import {seeded} from '../../sim.mjs';
import {forecastSkill} from './forecast.mjs';

function matrix(){
  // Archived command scenarios predate the one-skill roster.
  for(const unit of UNITS){
    unit.activeSkills=SeasonActives.archivedOrders.get(unit.id).slice();
    delete unit.skillId;
  }
  const F=FieldAbilities;
  mute=true;Math.random=seeded(1600);stage=1;
  const ids=[...new Set(UNITS.flatMap(u=>u.activeSkills))].sort();
  const completed=[];
  for(const id of ids){
    const holder=UNITS.find(u=>u.activeSkills.includes(id));
    prefFaction=holder.faction;deck=SQUAD_STARTERS[prefFaction].slice();
    const launch=typeof startBase==='function'?startBase:start;
    launch({mode:'campaign',sites:[0,2],teams:[prefFaction,'union'],enemyDeck:SQUAD_STARTERS.union.slice(),skillSides:[]});
    const st=state;
    st.phase='action';st.captains=[];st.troops=[];st.environment.rocks=[];st.obstacles=[];st.mines=[];st.skillSides=[];
    function add(key,x,y,side=0){
      const cp=makeCaptain(key,side,x,y);
      cp.commands=[];cp.actionIndex=0;cp.nextEvasionThink=Infinity;
      st.captains.push(cp);return cp;
    }
    const u=add(holder.id,3,4),s=F.skillFor(u,id);
    const ally=add(u.id==='M05'?'M03':'M05',3,2);
    ally.curhp*=.25;
    const near=add(u.id==='M06'?'M04':'M06',4,3);near.curhp*=.8;near.rng=3;
    const foe=add('U06',s.effect==='pull'?5:4,4,1);
    const cover=add('U16',5,5,1);cover.personalPassives=['screen'];
    foe.order={kind:'guard'};foe.defense=.2;
    foe.activeEffects={mark:{id:'FU01',strength:.2,until:120},cover:{id:'SU01',strength:.1,until:120},
      shield:{id:'C05',strength:4,until:120}};
    u.personalPassives=['drill','rage'];u.curhp=u.hp*.4;
    const advance={x:3,y:3};
    if(s.effect==='breakthrough'){
      Succession.mark(near,advance,0);st.royalMarks.at(-1).follow=st.round+1;
    }
    if(s.effect==='pull'||s.effect==='swap'){
      const trap=s.effect==='pull',rule=SeasonActives.entries.get(trap?'SB02':'FA01').rule;
      st.zones.push({x:trap?4:3,y:4,source:near,effect:rule.effect,s:rule,until:st.elapsed+5});
    }
    const targets=s.target==='self'?[u]:
      s.target==='tile'||s.target==='area'?attackCells(u,s.range):[foe,ally,near,cover,u];
    const snapshot=()=>JSON.stringify([st.cooldowns,st.skillMetrics,st.passiveMetrics,st.passiveCues,st.zones,
      st.royalMarks,st.castQueue,st.corium,st.captains]);
    const before=snapshot();
    const valid=targets.filter(t=>F.canAim(0,u,t,id));
    assert.ok(valid.length,'No legal targets for '+id+' / '+s.effect);
    for(const t of valid){
      const p=forecastSkill(u,u,t,s);
      assert.ok(p.effect&&!/NaN|undefined/.test(p.effect),id+' '+p.effect);
      if(['dash','evade','breakthrough','backstep','pull','push','swap','evac','heist','rescue'].includes(s.effect))
        assert.ok(p.links.length,id+' landing');
    }
    assert.ok(before===snapshot(),'Preview mutation '+id);
    if(['damage','strip','drain','cleave','crossfire','heist','pull','breakthrough'].includes(s.effect)){
      const old=foe.curhp;
      const t=s.effect==='breakthrough'?advance:foe;
      const p=forecastSkill(u,u,t,s);
      if(s.chainName)assert.equal(p.chain,s.chainName,id+' combo');
      if(s.effect==='crossfire')assert.equal(p.extra,cover);
      if(s.effect==='breakthrough')assert.equal(p.extra,foe);
      assert.ok(F.playerSkill(0,u,t,id),id+' execution');
      assert.equal(Number(p.effect.match(/예상 피해 (\d+)/)?.[1]),Math.round(old-foe.curhp),id);
      assert.ok(!st.passiveMetrics.rage&&!st.passiveMetrics.drill&&!st.passiveMetrics.screen,id+' ignores retired personal passives');
    }
    if(s.effect==='swap'){
      const old=ally.curhp,p=forecastSkill(u,u,ally,s);
      assert.equal(p.chain,s.chainName,id+' combo');
      assert.ok(F.playerSkill(0,u,ally,id));
      assert.equal(p.effect,'회복 '+Math.round(ally.curhp-old));
    }
    completed.push(id);
  }
  return completed;
}

test('all active forecasts are legal, side-effect free, and agree with direct hit settlement',()=>{
  const read=file=>readFileSync(join(process.env.CORIUM_PLAYER,file),'utf8');
  const factions=[...read('index.html').matchAll(/src="\.\/(territos\/factions\/[a-z0-9_]+\.js)/g)].map(m=>m[1]);
  const player=['territos/captains.js',...factions,'territos/v17/season.js','territos/v17/environment.js',
    'territos/v17/combat-art.js','territos/battle-v15.js'].map(read).join('\n;\n');
  const el={classList:{add(){},remove(){}},style:{},addEventListener(){},getContext(){return {}}};
  const ui='function updateHUD(){}function renderMenu(){}function uiSound(){}';
  const scope={window:{},self:{},performance:{now:()=>0},setTimeout(){},document:{getElementById:()=>el},assert,seeded};
  const done=vm.runInNewContext('(function(){\n'+ui+'\n'+player+'\n'+forecastSkill+'\nreturn ('+matrix+')()})()',scope);
  assert.equal(done.length,35);
});
