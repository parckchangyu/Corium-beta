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
    const base=Math.max(1,Math.round(FieldAbilities.stat(u,'spd')/10));
    const budget=attackCount(u);
    assert.equal(budget,Math.ceil(1.5*base));
    assert.ok(Math.abs(interval785(budget)*1.5-CFG.action/base)<1e-8);
    assert.ok(Math.abs(volleyPower(u,budget)*budget-volleyPower(u,base)*base)<1e-8);
    const skill=FieldAbilities.skillFor(u,id);names.add(skill.name);
    state.phase='command';assert.ok(!FieldAbilities.playerSkill(0,u,null,id));
    state.phase='action';u.energy=99;assert.ok(!FieldAbilities.playerSkill(0,u,null,id));
    u.energy=100;assert.ok(!FieldAbilities.playerSkill(0,u,null,id));CoriumEnergy.step(.05);
    assert.ok(CoriumEnergy.casting(u),id);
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
  for(const foreman of [false,true]){
    const [attacker]=field('U05');
    assert.equal(walkRate785(),1.5);
    assert.ok(Math.abs(troopTime785()-.96)<1e-7);
    spawnTrooper(1,foreman);
    const crew=state.troops.at(-1), hits=[];
    Object.assign(crew,{x:2,y:4,carry:5,mode:'back'});
    assert.equal(reply785(crew,hits),false);
    const hp=attacker.curhp;
    queueHit(null,attacker,crew,2,'shot');
    assert.equal(reply785(crew,hits),false);
    state.elapsed+=.16;
    troopStep(crew,.05,new Map(),hits);
    assert.equal(hits.length,1);
    assert.equal(hits[0].target,attacker);
    settleHits(hits);
    assert.ok(attacker.curhp<hp);
    assert.equal(crew.carry,5);
    assert.equal(reply785(crew,[]),false);
    queueHit(null,attacker,crew,2,'shot');
    attacker.x=5;state.elapsed+=.16;
    assert.equal(reply785(crew,[]),false);
    assert.equal(crew.x,2);
  }
  const [hero,foe]=field('U05');
  state.matchMode='friend';state.skillSides=[];foe.energy=100;CoriumEnergy.step(.05);
  assert.ok(CoriumEnergy.casting(hero)&&CoriumEnergy.casting(foe));
  assert.ok(!FieldAbilities.playerSkill(1,foe,null,'PA03'));
  assert.ok(!FieldAbilities.playerSkill(0,hero,null,'PU05'));
}
test('All 80 personal skills trigger on full mana, release once, preserve role and faction, and render a footprint',check);

test('Rest blends only on exhausted idle bodies, never during a cast, hit or movement',()=>{
  const fn=new Function('smooth',readFileSync(new URL('recover.js',import.meta.url),'utf8')+';return recover785')(x=>Math.max(0,Math.min(1,x)));
  const joints=[],q={multiply(){return this},normalize(){}};
  const rig={nodes:{get(key){joints.push(key);return {quaternion:q}}},euler:{set(){}},delta:{setFromEuler(){}}};
  const u={live:true,id:'U01',role:'수호',autoShotsLeft:1},scene={energyCombat:true,round:1};
  const pose=(time,plan={name:'idle'},p={})=>fn(rig,plan,u,p,time,scene,{},true);
  pose(1);assert.equal(rig.rest785,null);
  u.autoShotsLeft=0;pose(2);assert.equal(joints.length,0);
  pose(3);assert.ok(joints.includes('chest')&&joints.includes('right_forearm'));
  scene.castQueue=[{unit:u}];pose(4);assert.equal(rig.rest785,null);
  scene.castQueue=[];pose(5);pose(6,{name:'hit'});assert.equal(rig.rest785,null);
  pose(7);pose(8,{name:'idle'},{moving:true});assert.equal(rig.rest785,null);
});
test('Nine innate effects retain a full red stripe regardless of energy, remaining 71 follow charge',()=>{
  const ui=readFileSync(new URL('../energy305/ui.js',import.meta.url),'utf8');
  const count=new Function('self','globalThis','assert',worker+';'+ui+`
  let passives=0;
  for(const u of UNITS){
    const innate=FieldAbilities.skillFor(u,u.skillId).description.includes('상시 효과');
    passives+=Number(innate);
    for(const energy of [0,37,100]){
      const actor={...u,energy},rects=[];
      EnergyHUD.plate({fillRect(x,y,w,h){rects.push([this.fillStyle,w])}},actor,{x:0,y:0,width:100,height:4});
      if(innate)assert.deepEqual(rects[1],['#ff4352',100]);
      else if(energy)assert.deepEqual(rects[1],[energy===100?'#ffe976':'#60b6ff',energy]);
      else assert.equal(rects.length,1);
      assert.equal(actor.energy,energy);
    }
  }
  return passives;`)({}, {}, assert);
  assert.equal(count,9);
});
