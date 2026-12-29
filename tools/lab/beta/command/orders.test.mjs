// CORIUM_PLAYER must point at the assembled Three player, including all seasonal adapters.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {orders} from './skills.mjs';
import {seeded} from '../../sim.mjs';

// Area, delayed and movement scenarios have dedicated fixtures in control.test and movement.test.
const targeted=orders.filter(o=>!o.id.endsWith('05'));
const read=f=>readFileSync(join(process.env.CORIUM_PLAYER,f),'utf8');
const factions=[...read('index.html').matchAll(/src="\.\/(territos\/factions\/[a-z0-9_]+\.js)/g)].map(m=>m[1]);
const source=['territos/captains.js',...factions,'territos/v17/season.js',
  'territos/v17/environment.js','territos/v17/combat-art.js','territos/battle-v15.js'].map(read).join('\n;\n');
function engine(){
  const el={classList:{add(){},remove(){}},addEventListener(){},getContext(){return {}},style:{}};
  return vm.runInNewContext(`(function(){
    function updateHUD(){}function renderMenu(){}function uiSound(){}
    ${source}
    return (${fixture.toString()})();
  })()`,{document:{getElementById:()=>el},performance:{now:()=>0},setTimeout(){},window:{},seeded,assert});
}

function fixture(){
  // Archived command scenarios predate the one-skill roster.
  for(const unit of UNITS){
    unit.activeSkills=SeasonActives.archivedOrders.get(unit.id).slice();
    delete unit.skillId;
  }
  mute=true;Math.random=seeded(570);
  function setup(f='union',mode='campaign'){
    stage=1;prefFaction=f;deck=SQUAD_STARTERS[f].slice();
    start({mode,sites:[0,2],enemyDeck:SQUAD_STARTERS[f==='union'?'black_comet':'union'].slice(),skillSides:[]});
    state.environment.rocks=[];state.obstacles=[];
    return state;
  }
  function field(id,holder,side=0){
    const base=unitById(holder),s=setup(base.faction);
    s.phase='action';s.troops=[];s.mines=[];
    const make=(id,team,x,y)=>{const c=makeCaptain(id,team,x,y);s.captains.push(c);return c};
    const u=make(holder,side,3,4),v=make(id==='FM03'?'M06':'U16',side,4,3),t=make('A02',1-side,4,4);
    t.hp=t.curhp=1800;
    const sk=FieldAbilities.skillFor(u,id);
    assert.ok(sk);
    v.curhp=20;
    v.activeEffects={bind:{id:'C05',strength:0,until:6},mark:{id:'FU01',strength:.2,until:6}};
    if(id==='FU04'){v.x=3;v.y=2}
    if(id==='FB04')t.activeEffects={shield:{id:'C07',strength:21,until:6}};
    const crew={side:1-side,hp:40,maxhp:40,x:3,y:5,carry:65,mode:'back',serial:2};
    if(id==='FB03')s.troops.push(crew);
    const target=id==='FB03'?crew:sk.target==='self'?u:sk.target==='ally'?v:t;
    return {s,u,v,t,target,sk,side};
  }
  function cast(id,holder,side,queued){
    const {s,u,v,t,sk,target}=field(id,holder,side);
    const before=s.corium[side],label=id+'/'+holder+'/'+side+'/'+queued;
    if(queued&&FieldAbilities.isAutomatic(id)){
      s.phase='command';
      assert.equal(FieldAbilities.playerSkill(side,u,target,id),false);
      assert.equal(FieldAbilities.orderSkill(side,u,target,id),false);
      assert.equal(s.castQueue.length,0);
      s.phase='action';
      assert.ok(FieldAbilities.playerSkill(side,u,null,id));
    }else if(queued){
      s.phase='command';
      assert.ok(FieldAbilities.playerSkill(side,u,target,id),label);
      assert.ok(u.commands.includes('skill/'+id));
      s.phase='action';
      assert.ok(FieldAbilities.request(side,u,u.skillTargets['skill/'+id],id));
      assert.equal(state.cooldowns[side+'/'+holder+'/'+id],undefined);
      const hits=[];s.elapsed=sk.castTime+.01;FieldAbilities.flush(hits);settleHits(hits);
    }else assert.ok(FieldAbilities.playerSkill(side,u,target,id),label);
    const metric=s.skillMetrics[id];
    assert.equal(metric.casts,1);
    assert.equal(FieldAbilities.status(u,id).remaining,sk.cooldownRounds);
    assert.ok(!FieldAbilities.playerSkill(side,u,target,id));
    switch(id){
      case 'FU03':assert.ok(s.skillCues.some(c=>c.partner));assert.ok(metric.damage>0);break;
      case 'FU04':assert.equal(v.y,3);assert.ok(!v.activeEffects.bind&&v.activeEffects.shield.strength>0);assert.ok(!u.activeEffects?.shield);break;
      case 'FB03':assert.equal(s.corium[side],before+65);assert.equal(target.carry,0);assert.equal(s.plundered[side],65);assert.equal(u.y,3);assert.equal(metric.moves,1);break;
      case 'FB04':assert.equal(t.activeEffects.shield.strength,0);assert.equal(u.activeEffects.shield.strength,21);assert.ok(metric.damage>0);break;
      case 'FA03':assert.ok(!v.activeEffects.bind&&!v.activeEffects.mark&&metric.healing>0);break;
      case 'FA04':assert.ok(v.curhp>20&&Math.abs(u.curhp-u.hp*.9)<1e-8);break;
      case 'FM03':assert.equal(Succession.speed(v),FieldAbilities.settings(v).inherit);break;
      case 'FM04':assert.ok(metric.damage>0);assert.ok(s.royalMarks.some(m=>m.owner===holder&&m.round===s.round+1));break;
    }
    return JSON.stringify([metric,Math.round(t.curhp),s.corium[side],s.plundered[side]]);
  }
  return {setup,field,cast,plannedOrigin,cancelCommand,lead:CoriumLead,shuffleFieldHand,swapFullHand,handPrice,deployElite,makeCaptain,border,
    F:FieldAbilities,S:SeasonActives,units:UNITS,unitById};
}

test('35 actives · 28 faction orders × 2 distinct owners, no 4th skill, matching frozen worker',()=>{
  const {S,units}=engine();
  const study=read('campaign-study.js');
  assert.equal([...S.entries.values()].filter(e=>!e.rule.owner).length,35);
  assert.equal([...S.entries.values()].filter(e=>e.rule.owner).length,80);
  assert.equal(units.length,80);
  for(const u of units){
    assert.ok(u.activeSkills.length<=3&&u.activeSkills[0]==='C09');
    for(const id of u.activeSkills)assert.ok(S.entries.has(id));
  }
  for(const [id,{rule}] of S.entries)if(rule.faction&&!rule.owner){
    const own=units.filter(u=>u.activeSkills.includes(id));
    assert.equal(own.length,2);
    assert.ok(own.every(u=>u.faction===rule.faction));
  }
  for(const {definition} of orders)assert.ok(study.includes(JSON.stringify(definition)));
});

test('8×8 board · both holders on both sides · match queue eligibility and instant resolution',()=>{
  const e=engine();
  for(const {id,holders} of targeted)for(const holder of holders)for(const side of [0,1]){
    assert.equal(e.cast(id,holder,side,true),e.cast(id,holder,side,false),id);
  }
});

test('Every order has a valid AI scenario',()=>{
  const {field,S}=engine();
  for(const {id,holders} of targeted){
    const {s,u}=field(id,holders[0],1);
    s.skillSides=[1];S.ai();
    if(['FB04','FA03'].includes(id))assert.equal(s.skillMetrics[id]?.casts,1,id);
    else assert.ok(u.commands?.includes('skill/'+id),id);
  }
});
test('Losing the second line, cargo, health or valid ally invalidates a cast without charging it',()=>{
  const {field,F}=engine();
  for(const {id,holders} of targeted){
    const {s,u,v,target}=field(id,holders[0]);
    if(F.isAutomatic(id)){
      target.live=false;
      assert.equal(F.request(0,u,target,id),false);
      assert.equal(Object.keys(s.cooldowns).length,0);
      continue;
    }
    assert.ok(F.request(0,u,target,id));
    if(id==='FU03')v.live=false;
    else if(id==='FB03')target.raided=true;
    else if(id==='FA04')u.curhp=1;
    else target.live=false;
    s.elapsed=1;const hits=[];F.flush(hits);
    assert.equal(s.skillMetrics[id].failed,1,id);assert.equal(hits.length,0);
    assert.equal(Object.keys(s.cooldowns).length,0);
  }
});
test('Two new cards free per side, then 200 per full hand, with no usable single-card action',()=>{
  const {setup,lead,shuffleFieldHand,swapFullHand,handPrice}=engine();
  assert.equal(lead.exchange,undefined);
  const s=setup(),all=[...s.hand,...s.library].sort();
  for(const side of [0,1]){
    const cards=side?s.enemyHand:s.hand,library=side?s.enemyLibrary:s.library;
    const old=cards.slice();
    assert.equal(cards.length,2);assert.equal(handPrice(side),0);assert.equal(s.corium[side],200);
    s.ready[side]=true;assert.equal(swapFullHand(side),false);s.ready[side]=false;
    assert.ok(side?swapFullHand(side):shuffleFieldHand());
    assert.ok(cards.every(c=>!old.includes(c)));assert.equal(cards.length,2);
    assert.equal(s.corium[side],200);assert.equal(s.coriumSpent[side],0);assert.equal(handPrice(side),200);
    const mid=cards.slice();s.round++;
    assert.ok(swapFullHand(side));assert.equal(s.corium[side],0);assert.equal(s.coriumSpent[side],200);
    assert.ok(cards.every(c=>!mid.includes(c)));
    assert.equal(s.handExchanges[side],2);
    const prior=JSON.stringify([cards,library]);
    s.corium[side]=199;assert.equal(swapFullHand(side),false);assert.equal(JSON.stringify([cards,library]),prior);
    assert.equal(s.handExchanges[side],2);
    s.corium[side]=200;assert.ok(swapFullHand(side));assert.equal(s.corium[side],0);
    assert.equal(new Set([...cards,...library]).size,5);
  }
  assert.equal([...s.hand,...s.library].sort().join(),all.join());
  const fresh=setup();fresh.corium[0]=0;
  fresh.library.push(fresh.hand.pop());assert.ok(!swapFullHand(0));
  fresh.hand.push(fresh.library.pop(),fresh.library.pop());
  const rest=fresh.library.slice();assert.ok(swapFullHand(0));
  assert.equal(fresh.hand.length,3);assert.ok(rest.every(id=>fresh.hand.includes(id)));
  assert.equal(new Set([...fresh.hand,...fresh.library]).size,5);
  fresh.corium[0]=600;fresh.library=[];assert.ok(!swapFullHand(0));assert.equal(fresh.corium[0],600);
});

test('Six captain doctrines never refresh or affect the opposing side or captain',()=>{
  const {setup,lead,units,makeCaptain,F}=engine();
  const byRole=new Map(units.map(u=>[u.role,u]));assert.equal(byRole.size,6);
  for(const base of byRole.values())for(const side of [0,1]){
    const s=setup(base.faction),c=makeCaptain(base.id,side,2,4);
    c.isSquadCaptain=true;s.commanders[side].id=c.id;
    const actor=makeCaptain(base.role==='제어'?'U01':'U12',side,3,4);
    const enemy=makeCaptain('B01',1-side,4,4);s.captains=[c,actor,enemy];
    lead.start(c);assert.ok(!lead.active(c)&&!lead.active(enemy));
    const spec=lead.active(actor);
    assert.ok(spec&&lead.describe(c.id).name===spec[0]);
    if(spec[2]==='heal'){actor.curhp=1;assert.equal(F.recoveryAmount(actor,100),120)}
    else assert.ok(F.stat(actor,spec[2])>actor[spec[2]]);
    s.round=2;lead.start(c);assert.ok(lead.active(actor));
    s.round=3;assert.ok(!lead.active(actor));
  }
});


test('Targeting a shared tile finds a wounded ally or loaded enemy behind a healthy body',()=>{
  const {field,F,S}=engine();
  for(const [id,holder] of [['FA03','A08'],['FB03','B06']]){
    const {s,u,v,t,sk}=field(id,holder);
    const front=id==='FA03'?v:t;
    front.curhp=front.hp;front.activeEffects={};
    const worker={side:front.side,hp:22,maxhp:35,x:front.x,y:front.y,carry:65,mode:'back',serial:3};
    s.troops.push(worker);
    for(const body of [front,undefined,worker]){
      const chosen=S.targetAt(u,sk,front,body);
      assert.equal(chosen,worker);
      assert.ok(F.valid(u.side,u,chosen,id));
    }
  }
});

test('Heist projects its own retreat, leaves the victim in place, and never creates a cargo payout on an elite',()=>{
  const e=engine();
  for(const side of [0,1])for(const holder of ['B06','B15']){
    const {s,u,t}=e.field('FB03',holder,side);
    const ore=s.corium.slice();
    s.phase='command';assert.ok(e.F.playerSkill(side,u,t,'FB03'));
    const at=e.plannedOrigin(u,'attack');
    assert.equal(at.x,2);assert.equal(at.y,4);
    e.cancelCommand(u,'skill/FB03');assert.equal(e.plannedOrigin(u,'attack'),u);
    s.phase='action';
    assert.ok(e.F.playerSkill(side,u,t,'FB03'));
    assert.equal(u.x,at.x);assert.equal(u.y,at.y);
    assert.equal(t.x,4);assert.equal(t.y,4);assert.ok(t.curhp<1800);
    assert.deepEqual(s.corium,ore);assert.equal(s.skillMetrics.FB03.cargoLost,0);
    assert.equal(s.skillMetrics.FB03.moves,1);
  }
});

test('Rescue and heist have no partial effect if the landing tile closes after reservation',()=>{
  const e=engine();
  for(const [id,holder] of [['FU04','U01'],['FB03','B06']]){
    for(const blocker of ['wall','trooper','mine','elite']){
      const {s,u,target,t}=e.field(id,holder);
      const p=e.S.landing(id==='FU04'?'rescue':'heist',u,target);
      const ore=s.corium.slice(),before=[target.x,target.y,target.carry,u.x,u.y];
      assert.ok(e.F.request(0,u,target,id));
      if(blocker==='wall')s.wallCells.add(p.y*8+p.x);
      if(blocker==='mine')s.mines.push([p.x,p.y]);
      if(blocker==='trooper')s.troops.push({...p,side:0,hp:5,maxhp:35,serial:9});
      if(blocker==='elite')Object.assign(t,p);
      s.elapsed=.5;
      const hits=[];e.F.flush(hits);
      assert.equal(hits.length,0);assert.equal(s.skillMetrics[id].failed,1);
      assert.deepEqual([target.x,target.y,target.carry,u.x,u.y],before);
      assert.equal(s.skillMetrics[id].casts,0);assert.deepEqual(s.corium,ore);
      assert.equal(e.F.status(u,id).name,'READY');
      if(id==='FU04')assert.ok(target.activeEffects.bind&&!target.activeEffects.shield);
    }
  }
});

test('Rescue clears bind but never bypasses suppression on the target',()=>{
  const e=engine();
  for(const side of [0,1]){
    const {s,u,v}=e.field('FU04','U18',side);
    v.suppressedRound=v.suppressionActive=s.round;
    assert.ok(!e.F.playerSkill(side,u,v,'FU04'));
    assert.ok(v.activeEffects.bind&&!v.activeEffects.shield);
    assert.equal(v.y,2);assert.equal(e.F.status(u,'FU04').name,'READY');
    delete v.suppressedRound;delete v.suppressionActive;
    assert.ok(e.F.playerSkill(side,u,v,'FU04'));
    assert.equal(v.y,3);assert.ok(!v.activeEffects.bind);
  }
});

test('A rescue needs separation, heist cannot double-dip or evade a bind, and a full haul pays once',()=>{
  const e=engine();
  const {u,v}=e.field('FU04','U18');
  v.y=3;assert.ok(!e.F.valid(0,u,v,'FU04'));
  const {s,u:actor,target}=e.field('FB03','B15');
  const balance=s.corium[0];
  actor.activeEffects={bind:{until:3,id:'C05'}};
  assert.ok(!e.F.valid(0,actor,target,'FB03'));delete actor.activeEffects.bind;
  const partner=e.makeCaptain('B06',0,4,5);s.captains.push(partner);
  assert.ok(e.F.valid(0,partner,target,'FB03'));
  assert.ok(e.F.playerSkill(0,actor,target,'FB03'));
  assert.ok(!e.F.playerSkill(0,partner,target,'FB03'));
  assert.equal(s.corium[0],balance+65);assert.equal(s.skillMetrics.FB03.cargoLost,65);
  assert.equal(target.carry,0);assert.equal(e.F.status(partner,'FB03').name,'READY');
});
