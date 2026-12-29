// Exercise both packaged engines. No duplicate miniature combat implementation.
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
  const F=FieldAbilities;
  function field(id){
    mute=true;Math.random=seeded(1631);stage=1;
    prefFaction=unitById(id).faction;deck=SQUAD_STARTERS[prefFaction].slice();
    const launch=typeof startBase==='function'?startBase:start;
    const enemy=prefFaction==='union'?'astra':'union';
    launch({mode:'campaign',sites:[0,2],teams:[prefFaction,enemy],enemyDeck:SQUAD_STARTERS[enemy].slice(),skillSides:[]});
    const s=state;
    Object.assign(s,{phase:'action',captains:[],troops:[],obstacles:[],mines:[],zones:[]});
    s.environment.rocks=[];
    function add(key,side,x,y){
      const c=makeCaptain(key,side,x,y);
      s.captains.push(c);return c;
    }
    return {s,add,u:add(id,0,4,4)};
  }
  function dodge(){
    const {s,u,add}=field('U05');
    const foe=add('A02',1,3,4);foe.rng=1;
    assert.equal(F.playerSkill(0,u,{x:4,y:3},'C09'),true);
    assert.equal(attackDistance(u,foe),2);
    assert.equal(attackDistance(u,{x:4,y:4}),1);
    assert.equal(F.status(u,'C09').remaining,3);
    assert.equal(s.skillMetrics.C09.moves,1);
    const choices=new Set();
    for(const roll of [0,.999]){
      const {u,add,s}=field('U05');
      add('A02',1,2,4).rng=2;add('A03',1,6,4).rng=2;
      const exits=SeasonActives.evasionCells(u).filter(p=>F.valid(0,u,p,'C09'));
      assert.equal(exits.length,8);
      for(const p of exits)assert.ok(s.captains.some(c=>c.side&&basicAttackInRange(c,p,2)&&basicAttackSight(c,p,false,null,c,u)));
      Math.random=()=>roll;
      assert.equal(F.request(0,u,null,'C09'),true);
      assert.equal(attackDistance(u,{x:4,y:4}),1);
      assert.equal(F.status(u,'C09').remaining,3);
      assert.equal(F.request(0,u,null,'C09'),false);
      choices.add(u.x+','+u.y);
    }
    assert.equal(choices.size,2);
    const blocked=field('U05');
    for(const p of SeasonActives.evasionCells(blocked.u))blocked.s.troops.push({...p,hp:35,maxhp:35,side:0});
    assert.equal(F.request(0,blocked.u,null,'C09'),false);
    assert.equal(F.status(blocked.u,'C09').name,'READY');
  }
  function priority(){
    for(const [type,id] of [['C01','U05'],['FA03','A08'],['FB04','B05'],['SA01','A05']]){
      const {u,add,s}=field(id),ally=type==='FA03';
      assert.equal(F.isAutomatic(type),true);
      assert.equal(F.playerSkill(0,u,null,type),false);
      assert.equal(F.status(u,type).name,'READY');
      const a=add('U02',ally?0:1,4,3),b=add('U03',ally?0:1,3,4);
      a.curhp=10;b.curhp=65;
      const shield=strength=>({shield:{id:'C07',strength,until:6}});
      if(type==='C01'){
        s.troops.push({hp:1,maxhp:35,x:5,y:4,side:1,serial:2});
        a.curhp=85;
      }
      if(type==='FA03')b.activeEffects={bind:{id:'C05',strength:0,until:6}};
      if(type==='FB04'){a.activeEffects=shield(1);b.activeEffects=shield(10)}
      if(type==='SA01'){u.curhp-=100;a.activeEffects=shield(1000)}
      s.phase='command';
      assert.equal(F.orderSkill(0,u,a,type),false);
      assert.equal(F.playerSkill(0,u,a,type),false);
      s.phase='action';
      const old=u.curhp;
      assert.equal(F.quickTarget(u,type),b,type);
      assert.ok(F.playerSkill(0,u,a,type));
      assert.equal(s.skillMetrics[type].casts,1);
      assert.equal(s.castQueue.length,0);
      if(ally)assert.ok(!b.activeEffects.bind&&b.curhp>65);
      else assert.ok(b.curhp<65,type);
      if(type==='SA01')assert.ok(u.curhp>old&&a.activeEffects.shield.strength===1000);
      if(type==='FB04')assert.equal(u.activeEffects.shield.strength,10);
    }
  }
  function succession(){
    const {s,add,u}=field('M02');
    const R=Succession;
    R.deployed(u);
    const b=add('M05',0,2,4);R.deployed(b);
    const c=add('M06',0,5,4);R.deployed(c);
    const rival=add('M03',1,4,6);R.deployed(rival);
    assert.equal(new Set([u,b,c].map(R.tint)).size,3);
    assert.ok([u,b,c].every(v=>[0,1,2].includes(R.tint(v))));
    const p={x:4,y:3};
    assert.ok(F.playerSkill(0,u,p,'FM01'));
    assert.equal(s.royalMarks.length,1);
    const flag=s.royalMarks[0];
    assert.equal(flag.kind,'standard');assert.equal(flag.tint,R.tint(u));
    for(let i=0;i<17;i++){
      s.round++;
      R.mark(u,p,1);
      assert.ok(R.active(b,p)&&!R.active(u,p));
    }
    assert.equal(s.royalMarks.length,1);
    for(const v of [rival,u]){
      const old={x:v.x,y:v.y};Object.assign(v,p);R.enter(v,0);Object.assign(v,old);
      assert.equal(R.speed(v),0);assert.ok(R.active(c,p));
    }
    R.mark(rival,p,0);
    Object.assign(b,p);R.enter(b,0);
    assert.equal(R.speed(b),20);
    assert.equal(s.royalMarks.length,1);assert.equal(s.royalMarks[0].side,1);
    assert.ok(!R.active(c,p));
    R.mark(c,b,0);R.enter(b,0);
    assert.equal(R.speed(b),20);assert.ok(!R.active(u,b));
    s.round++;
    assert.equal(R.speed(b),0);
    const q={x:3,y:3};
    R.mark(c,q,1);
    assert.ok(!R.active(b,q));
    s.round+=19;
    assert.ok(R.active(b,q));
    // Only this adjacent exit remains for a one-tap evade.
    for(const exit of SeasonActives.evasionCells(b)){
      if(exit.x!==q.x||exit.y!==q.y)s.troops.push({...exit,hp:35,maxhp:35,side:0});
    }
    assert.ok(F.playerSkill(0,b,null,'C09'));assert.equal(b.x,q.x);assert.equal(b.y,q.y);
    assert.equal(R.speed(b),20);assert.ok(!R.active(u,q));
    const colors=[R.tint(u),R.tint(b),R.tint(c)];
    b.live=false;
    const arrival=add('M07',0,3,5);R.deployed(arrival);
    assert.equal(R.tint(arrival),colors[1]);assert.equal(R.tint(c),colors[2]);assert.equal(R.tint(u),colors[0]);
    R.mark(b,q,0);u.live=false;
    const restored=add(b.id,0,1,5);R.deployed(restored);
    assert.equal(R.tint(restored),colors[0]);
    assert.equal(s.royalMarks.find(m=>m.owner===b.id).tint,R.tint(restored));
    assert.ok(!R.active(restored,q)&&R.active(arrival,q));
  }
  return {dodge,priority,succession};
}
for(const worker of [false,true]){
  const label=worker?'worker':'player';
  test(label+' · persistent marks, one-time inheritance and stable deployment colors',()=>runtime(worker).succession());
  test(label+' · safe exit, random exposed exit and fully surrounded',()=>runtime(worker).dodge());
  test(label+' · one-tap targeting ranks eligible units and ignores supplied targets',()=>runtime(worker).priority());
}
