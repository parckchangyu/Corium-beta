import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const worker=readFileSync(process.env.CORIUM_PLAYER+'/campaign-study.js','utf8');
const check=new Function('self','globalThis','Math','setTimeout','performance','assert',worker+';return ('+run.toString()+')')({}, {},Object.create(Math),()=>{},{now:()=>0},assert);
function run(){
  mute=true;stage=1;Math.random=seeded(784);prefFaction='union';deck=SQUAD_STARTERS.union.slice();AIplan=()=>{};
  const names=new Set();
  function field(id){
    start({mode:'campaign',teams:['union','astra'],sites:[0,2],enemyDeck:SQUAD_STARTERS.astra.slice()});
    Object.assign(state,{troops:[],captains:[],obstacles:[],mines:[],phase:'action',time:1,actionDeadline:30,pause:false});
    state.environment.rocks=[];state.wallCells.clear();
    const u=makeCaptain(id,0,3,4),enemy=makeCaptain('A03',1,4,4),ally=makeCaptain('U01',0,3,5),back=makeCaptain('B07',1,3,2);
    state.captains.push(u,enemy,ally,back);
    u.energy=100;u.autoMoveLeft=3;ally.curhp*=.4;
    return [u,enemy,ally,back];
  }
  for(const unit of UNITS){
    const [u,v]=field(unit.id),id='P'+u.id;
    assert.deepEqual(u.personalPassives,[]);
    assert.deepEqual(FieldAbilities.list(u).map(p=>p.id),[...FactionRegistry.get(u.faction).passives,RolePassives.get(u.role).id]);
    assert.equal(CoriumEnergy.skill(u),id);
    const skill=FieldAbilities.skillFor(u,id);names.add(skill.name);
    state.phase='command';assert.ok(!FieldAbilities.playerSkill(0,u,null,id));
    state.phase='action';u.energy=99;assert.ok(!FieldAbilities.playerSkill(0,u,null,id));
    u.energy=100;CoriumEnergy.step(.05);assert.ok(!CoriumEnergy.casting(u));
    assert.ok(FieldAbilities.playerSkill(0,u,null,id),id);
    assert.ok(!FieldAbilities.playerSkill(0,u,null,id));
    state.elapsed+=.4;const hits=[];FieldAbilities.flush(hits);settleHits(hits);
    assert.equal(state.skillMetrics[id]?.casts,1,id);
    assert.equal(u.energy,0,id);
    assert.ok(state.skillCues.some(c=>c.id===id&&c.points?.length),id);
  }
  assert.equal(names.size,80);
  const [u,v]=field('B06');
  const before=FieldAbilities.stat(u,'atk');
  queueHit(null,u,v,9999,'shot');
  assert.equal(u.eliteKills,1);assert.equal(FieldAbilities.stat(u,'atk'),before*1.06);
  u.eliteKills=7;assert.equal(FieldAbilities.stat(u,'atk'),before*1.30);
  const [hero,foe]=field('U05');
  state.matchMode='friend';state.skillSides=[0,1];foe.energy=100;CoriumEnergy.step(.05);
  assert.equal(state.castQueue.length,0);
  assert.ok(FieldAbilities.playerSkill(1,foe,null,'PA03'));
  assert.ok(FieldAbilities.playerSkill(0,hero,null,'PU05'));
}
test('All 80 personal skills require a manual action, release once, preserve role and faction, and render a footprint',check);
