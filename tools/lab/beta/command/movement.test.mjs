// Exercise both packaged engines. No duplicate miniature combat implementation.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import vm from 'node:vm';
import {seeded} from '../../sim.mjs';
import {rows} from './movement.mjs';

const read=file=>readFileSync(join(process.env.CORIUM_PLAYER,file),'utf8');
const factions=[...read('index.html').matchAll(/src="\.\/(territos\/factions\/[a-z0-9_]+\.js)/g)].map(m=>m[1]);
const player=['territos/captains.js',...factions,'territos/v17/season.js','territos/v17/environment.js',
  'territos/v17/combat-art.js','territos/battle-v15.js'].map(read).join('\n;\n');
function runtime(worker){
  const el={classList:{add(){},remove(){}},style:{},addEventListener(){},getContext(){return {}}};
  const code=worker?read('campaign-study.js'):'function updateHUD(){}function renderMenu(){}function uiSound(){}\n'+player;
  const scope={window:{},self:{},performance:{now:()=>0},setTimeout(){},document:{getElementById:()=>el},assert,seeded};
  return vm.runInNewContext('(function(){\n'+code+'\nreturn ('+fixture.toString()+')()})()',scope);
}

function fixture(){
  // Archived command scenarios predate the one-skill roster.
  for(const unit of UNITS){
    unit.activeSkills=SeasonActives.archivedOrders.get(unit.id).slice();
    delete unit.skillId;
  }
  function position(id,holder,side=0){
    mute=true;Math.random=seeded(1580);stage=1;
    prefFaction=unitById(holder).faction;deck=SQUAD_STARTERS[prefFaction].slice();
    const launch=typeof startBase==='function'?startBase:start;
    launch({mode:'campaign',sites:[0,2],teams:[prefFaction,'union'],enemyDeck:SQUAD_STARTERS.union.slice(),skillSides:[]});
    const s=state;
    s.phase='action';s.report??={moved:0,blocked:0};s.captains=[];s.troops=[];s.environment.rocks=[];s.obstacles=[];s.mines=[];
    function add(key,seat,x,y){const cp=makeCaptain(key,seat,x,y);s.captains.push(cp);return cp}
    const u=add(holder,side,3,4),ally=add(id==='FA05'?'A02':'M03',side,3,5);
    const enemy=add('U06',1-side,id==='FA05'?5:4,4);
    const target={x:id==='FA05'?4:1,y:4};
    u.curhp=40;
    const sk=FieldAbilities.skillFor(u,id);
    return {u,target,enemy,ally,add,s,sk};
  }
  function tick(at){
    state.elapsed=at;
    const hits=[];
    FieldAbilities.flush(hits);SeasonActives.tickZones(hits);settleHits(hits);
  }
  function cast(id,holder,side,queued){
    const {s,u,target,ally,enemy,sk}=position(id,holder,side);
    const before=enemy.curhp;
    assert.ok(sk&&sk.target==='tile');
    if(queued){
      s.phase='command';
      assert.ok(FieldAbilities.playerSkill(side,u,target,id));
      const cmd='skill/'+id;
      assert.ok(u.commands.includes(cmd));
      if(id==='FM05')assert.equal(dist(plannedOrigin(u,'attack'),target),0);
      s.phase='action';
      assert.ok(FieldAbilities.request(side,u,u.skillTargets[cmd],id));
      assert.equal(Object.keys(s.cooldowns).length,0);
      tick(sk.castTime);
    }else assert.ok(FieldAbilities.playerSkill(side,u,target,id));
    const metric=s.skillMetrics[id];
    assert.equal(metric.casts,1);
    assert.equal(FieldAbilities.status(u,id).remaining,sk.cooldownRounds);
    assert.equal(FieldAbilities.playerSkill(side,u,target,id),false);
    if(id==='FA05'){
      assert.equal(s.zones.length,1);
      assert.equal(enemy.curhp,before);
      // An allied unit can cross the tile without consuming it.
      Object.assign(ally,target);tick(.5);
      assert.equal(s.zones.length,1);
      ally.x=3;ally.y=5;
      enemy.route=[target];enemy.motion=motionPlan(enemy);stepElites([enemy]);tick(1);
      assert.equal(s.zones.length,0);
      assert.equal(SeasonActives.current(enemy,'bind').id,id);
      assert.equal(enemy.activeEffects.bind.until,4);
      assert.equal(SeasonActives.current(ally,'bind'),null);
      assert.ok(u.curhp>40);
      assert.ok(Math.abs(metric.healing-(u.curhp-40))<1e-7);
      tick(4);
      assert.equal(SeasonActives.current(enemy,'bind'),null);
    }else{
      assert.equal(dist(u,target),0);
      assert.equal(metric.moves,1);
      assert.ok(!Succession.active(u,{x:3,y:4}));
      assert.ok(Succession.active(ally,{x:3,y:4}));
      ally.route=[{x:3,y:4}];ally.motion=motionPlan(ally);
      stepElites([ally]);
      assert.equal(Succession.speed(ally),FieldAbilities.settings(ally).inherit);
      // The follower also leaves its own normal path mark for the next round.
      s.round++;assert.ok(!Succession.active(ally,ally));assert.ok(Succession.active(u,ally));
      s.round++;assert.ok(!Succession.active(ally,ally));
    }
    assert.equal(ally.curhp,ally.hp);
    assert.ok(metric.damage>0&&Math.abs(metric.damage-(before-enemy.curhp))<1e-7);
    return JSON.stringify([metric,u.curhp,enemy.curhp,ally.curhp,u.x,u.y]);
  }
  function follow(id,holder,side,reverse){
    const {s,u,ally,target,enemy}=position(id,holder,side);
    if(id==='FB03')Object.assign(ally,makeCaptain('B17',side,3,5));
    if(reverse)s.captains.reverse();
    s.phase='command';s.ready=[false,false];
    assert.ok(FieldAbilities.playerSkill(side,u,id==='FB03'?enemy:target,id));
    assert.ok(planMove(ally,{x:3,y:4}));
    phaseAction();
    battleStep(BATTLE_STEP);
    assert.equal(ally.y,5);assert.equal(u.y,4);assert.equal(u.x,3);
    assert.equal(ally.motion.remaining,ally.motion.budget);
    for(let i=0;i<12;i++)battleStep(BATTLE_STEP);
    assert.equal(s.skillMetrics[id].casts,1);assert.equal(s.skillMetrics[id].failed,0);
    assert.equal(u.x,id==='FB03'?2:1);assert.equal(u.y,4);
    assert.equal(ally.x,3);assert.equal(ally.y,4);
    if(id==='FM05')assert.equal(Succession.speed(ally),FieldAbilities.settings(ally).inherit);
  }
  return {position,tick,cast,follow,marks:Succession.active,F:FieldAbilities,S:SeasonActives};
}

test('Adjacent followers wait for a queued retreat instead of swapping the caster off its square',()=>{
  for(const worker of [false,true]){
    const e=runtime(worker);
    for(const reverse of [false,true])for(const [id,holder] of [['FM05','M06'],['FM05','M16'],['FB03','B06'],['FB03','B15']])
      e.follow(id,holder,0,reverse);
  }
});

test('Snare and backstep · both owners and sides agree across ordered/live casts and study worker',()=>{
  const p=runtime(false),worker=runtime(true);
  for(const [id,holders] of rows)for(const holder of holders)for(const side of [0,1]){
    const expected=p.cast(id,holder,side,false);
    assert.equal(p.cast(id,holder,side,true),expected);
    for(const queued of [false,true])assert.equal(worker.cast(id,holder,side,queued),expected);
  }
});

test('AI can use each movement skill, a blocked release consumes no cooldown, and docks are excluded',()=>{
  const {position,tick,F,S}=runtime(false);
  for(const [id,holders] of rows)for(const holder of holders)for(const side of [0,1]){
    let {s,u,target}=position(id,holder,side);
    s.skillSides=[side];S.ai();
    assert.ok(u.commands?.includes('skill/'+id),id+' '+holder+' '+side);
    ({s,u,target}=position(id,holder,side));
    assert.ok(F.request(side,u,target,id));
    s.obstacles.push([target.x,target.y]);tick(.5);
    assert.equal(s.skillMetrics[id].failed,1);
    assert.equal(Object.keys(s.cooldowns).length,0);
    assert.equal(s.zones.length,0);
    assert.equal(u.x,3);
    s.obstacles=[];u.y=6;
    assert.ok(!F.valid(side,u,{x:3,y:7},id));
    u.y=7;assert.equal(F.status(u,id).name,'BASE LOCKED');
    assert.ok(!F.valid(side,u,{x:3,y:6},id));
  }
});

test('Hidden snare · first enemy only, cap drain to settled HP, preserve stronger binds and respect expiry',()=>{
  const {position,tick,F,S}=runtime(false);
  for(const scenario of ['contact','expired','dead','shield','removed']){
    const {s,u,enemy,add,target}=position('FA05','A06');
    const other=add('U04',1,6,4);
    assert.ok(F.playerSkill(0,u,target,'FA05'));
    if(scenario==='dead')u.live=false;
    if(scenario==='removed')s.captains.splice(s.captains.indexOf(u),1);
    enemy.curhp=5;
    enemy.activeEffects={bind:{id:'C05',until:7,strength:0}};
    if(scenario==='shield')enemy.activeEffects.shield={id:'C07',until:7,strength:1000};
    Object.assign(enemy,target);Object.assign(other,target);
    tick(scenario==='expired'?8:1);
    assert.equal(s.zones.length,0);
    assert.equal(u.curhp,scenario==='contact'?45:40);
    assert.equal(enemy.curhp,['shield','expired'].includes(scenario)?5:0);
    assert.equal(enemy.activeEffects.bind.until,7);
    assert.equal(other.curhp,other.hp);
    assert.equal(S.current(other,'bind'),null);
  }
});

test('Backstep · clear orthogonal lane required even for a reservation and burst only covers the origin',()=>{
  const {position,F,marks}=runtime(false);
  const {s,u,add,target}=position('FM05','M16');
  assert.ok(!F.valid(0,u,{x:2,y:3},'FM05'));
  assert.ok(!F.valid(0,u,{x:0,y:4},'FM05'));
  assert.ok(!F.valid(0,u,u,'FM05'));
  s.obstacles=[[2,4]];assert.ok(!F.valid(0,u,target,'FM05'));s.obstacles=[];
  s.troops=[{side:1,hp:22,x:2,y:4}];assert.ok(!F.valid(0,u,target,'FM05'));s.troops=[];
  const blocker=add('M03',0,2,4);
  assert.ok(!F.valid(0,u,target,'FM05',true));
  blocker.live=false;
  u.activeEffects={bind:{until:4}};assert.ok(!F.valid(0,u,target,'FM05'));u.activeEffects={};
  u.suppressedRound=s.round;assert.ok(!F.valid(0,u,target,'FM05'));delete u.suppressedRound;
  const far=add('U12',1,1,3);
  assert.ok(F.playerSkill(0,u,target,'FM05'));
  assert.equal(far.curhp,far.hp);
  s.round++;assert.ok(!marks(u,{x:3,y:4}));
});

test('A hidden snare emits no targeting cue and cannot be found by probing empty tiles',()=>{
  const {position,tick,F}=runtime(false);
  const {s,u,add,target,enemy}=position('FA05','A06',1);
  const caster=add('A15',0,4,3),wall=add('A01',0,4,5);
  assert.ok(F.valid(0,caster,target,'FA05')&&F.valid(0,wall,target,'FA02'));
  assert.ok(F.request(1,u,target,'FA05'));tick(.25);
  assert.equal(s.skillCues.length,0);
  assert.ok(F.valid(0,caster,target,'FA05')&&F.valid(0,wall,target,'FA02'));
  Object.assign(enemy,target);tick(.5);
  assert.equal(s.skillCues.length,1);
  assert.equal(s.skillCues[0].phase,'impact');
});
