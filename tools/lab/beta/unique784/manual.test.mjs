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
  for(const unit of UNITS)for(const level of [4,7,10]){
    const [caster]=field(unit.id);
    rank785(caster,level);caster.curhp=caster.hp;
    CoriumEnergy.step(.05);state.elapsed+=.4;
    const hits=[];FieldAbilities.flush(hits);
    const cue=state.skillCues.find(c=>c.id==='P'+caster.id&&c.phase==='release');
    assert.equal(cue?.tier785,(level-1)/3,caster.id);
    for(const h of hits)assert.ok(Number.isFinite(h.damage));
    settleHits(hits);
  }
  for(const level of [1,4,7,10]){
    const [caster,target]=field('U05');
    rank785(caster,level);
    const hits=[];
    SeasonActives.entries.get('PU05').rule.apply(caster,target,hits);
    const tier=(level-1)/3;
    assert.ok(Math.abs(hits[0].potential-FieldAbilities.stat(caster,'atk')*1.2*(1+.15*tier))<1e-7);
    assert.ok(Math.abs(target.stunEnd-state.elapsed-.9*(1+.1*tier))<1e-7);
  }
  const [u,v]=field('B06');
  const before=FieldAbilities.stat(u,'atk');
  queueHit(null,u,v,9999,'shot');
  assert.equal(u.eliteKills,1);assert.equal(FieldAbilities.stat(u,'atk'),before*1.03*1.06);
  u.eliteKills=7;assert.equal(FieldAbilities.stat(u,'atk'),before*1.03*1.30);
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
  const [leader,challenger]=field('U05');
  const stats=[leader.atk,leader.hp];
  for(let i=0;i<11;i++){
    spawnTrooper(1);
    const victim=state.troops.at(-1);
    Object.assign(victim,{x:2,y:4});
    queueHit(null,leader,victim,999,'shot');
    assert.equal(leader.battleLevel,Math.min(10,i+2));
    state.troops=[];
  }
  assert.equal(leader.atk,stats[0]*1.27);
  assert.equal(leader.hp,Math.round(stats[1]*1.27));
  assert.equal(makeCaptain('U05',0,2,3).battleLevel,10);
  assert.equal(makeCaptain('U05',1,2,3).battleLevel,1);
  const [moved,held]=field('U05');moved.energy=0;state.skillSides=[];
  assert.equal(held.battleLevel,1);
  state.phase='command';state.ready=[false,false];
  assert.ok(planMove(moved,{x:2,y:4}));phaseAction();
  for(let i=0;i<20;i++)tick(.05);
  assert.deepEqual(moved.post785,{x:2,y:4});
  Object.assign(held,{x:2,y:4});Object.assign(moved,{x:4,y:4});
  state.time=29.95;tick(.05);
  assert.equal(state.phase,'command');
  assert.equal(held.x,4);assert.equal(moved.x,2);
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
test('XP is independent of mana and only non-intrinsic skills get a dial',()=>{
  const ui=readFileSync(new URL('../energy305/ui.js',import.meta.url),'utf8');
  const count=new Function('self','globalThis','assert','icon',worker+';'+ui+`
  let passives=0;
  for(const u of UNITS){
    const innate=FieldAbilities.skillFor(u,u.skillId).description.includes('상시 효과');
    passives+=Number(innate);
    assert.equal(EnergyHUD.chip(u).includes('energyRemaining'),!innate);
    for(const energy of [0,37,100])for(const battleLevel of [1,2,10]){
      const actor={...u,energy,battleLevel},rects=[];
      EnergyHUD.plate({fillRect(x,y,w,h){rects.push([this.fillStyle,w])}},actor,{x:0,y:0,width:100,height:4});
      assert.equal(rects.length,battleLevel);
      assert.equal(actor.energy,energy);
    }
  }
  return passives;`)({}, {}, assert,()=>'<svg/>');
  assert.equal(count,9);
});

test('Stat lines keep the base, merge simultaneous modifiers and omit current HP',()=>{
  const draw=new Function('cp','FieldAbilities','displayAttackSpeed',readFileSync(new URL('stats785.js',import.meta.url),'utf8'));
  const actor={curhp:12,hp:280,baseHealth785:260,baseAttack785:91,atk:97,defense:.15,mov:4,rng:1,spd:184};
  const show=()=>draw(actor,{stat:(u,k)=>u[k]+({atk:4,mov:-1,defense:.05,spd:-10}[k]||0)},n=>(n/10).toFixed(1));
  const html=show();
  for(const entry of ['260<em class="buff">+20','91<em class="buff">+10','15%<em class="buff">+5%','4<em class="debuff">-1','18.4<em class="debuff">-1'])assert.ok(html.includes(entry));
  assert.ok(!html.includes('12 /')&&!html.includes('+0')&&!html.includes('%p'));
  actor.atk=80;
  assert.match(show(),/91<em class="debuff">-7/);
});
