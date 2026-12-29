// The same scenarios exercise the assembled player and independent AI engine.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {seeded} from '../../sim.mjs';
import {rows} from './control.mjs';

const read=file=>readFileSync(join(process.env.CORIUM_PLAYER,file),'utf8');
const factions=Array.from(read('index.html').matchAll(/src="\.\/(territos\/factions\/[a-z0-9_]+\.js)/g),m=>m[1]);
const player=['territos/captains.js',...factions,'territos/v17/season.js','territos/v17/environment.js',
  'territos/v17/combat-art.js','territos/battle-v15.js'].map(read).join('\n;\n');
function engine(worker=false){
  const el={classList:{add(){},remove(){}},addEventListener(){},getContext(){return {}},style:{}};
  const src=worker?read('campaign-study.js'):'function updateHUD(){}function renderMenu(){}function uiSound(){}\n'+player;
  return vm.runInNewContext('(function(){\n'+src+'\nreturn ('+fixture.toString()+')();\n})()',
    {document:{getElementById:()=>el},performance:{now:()=>0},setTimeout(){},window:{},self:{},seeded,assert});
}

function fixture(){
  // Archived command scenarios predate the one-skill roster.
  for(const unit of UNITS){
    unit.activeSkills=SeasonActives.archivedOrders.get(unit.id).slice();
    delete unit.skillId;
  }
  function field(holder,side=0){
    mute=true;Math.random=seeded(580);
    stage=1;prefFaction=side?'astra':unitById(holder).faction;deck=SQUAD_STARTERS[prefFaction].slice();
    const enemy=side?unitById(holder).faction:'astra';
    start({mode:'campaign',teams:[prefFaction,enemy],sites:[0,2],enemyDeck:SQUAD_STARTERS[enemy].slice(),skillSides:[]});
    state.environment.rocks=[];state.obstacles=[];state.phase='action';state.troops=[];
    const make=(id,owner,x,y)=>{const c=makeCaptain(id,owner,x,y);state.captains.push(c);return c};
    const u=make(holder,side,3,4),target=make('U06',1-side,4,4);
    return {s:state,u,target,make};
  }
  function time(t){
    const hits=[];state.time=state.elapsed=t;
    FieldAbilities.flush(hits);SeasonActives.tickZones(hits);settleHits(hits);
  }
  function cast(id,holder,side,reserved){
    const {s,u,target}=field(holder,side);
    const rule=FieldAbilities.skillFor(u,id);
    const aim=id==='FU05'?tilePosition(target):target;
    if(reserved){
      s.phase='command';
      assert.ok(FieldAbilities.playerSkill(side,u,aim,id));
      s.phase='action';
      assert.ok(FieldAbilities.request(side,u,u.skillTargets['skill/'+id],id));
      time(rule.castTime);
    }else assert.ok(FieldAbilities.playerSkill(side,u,aim,id));
    assert.equal(FieldAbilities.status(u,id).remaining,3);
    assert.ok(!FieldAbilities.playerSkill(side,u,aim,id));
    assert.equal(s.skillMetrics[id].casts,1);
    const at=s.elapsed+rule.duration;
    time(at-.05);
    assert.equal(s.zones.length,1);
    assert.equal(target.curhp,target.hp);
    assert.ok(!SeasonActives.current(target,'flash'));
    time(at);
    assert.equal(s.zones.length,0);
    assert.equal(s.skillCues.filter(c=>c.id===id&&c.phase==='impact').length,1);
    if(id==='FU05'){
      assert.ok(SeasonActives.current(target,'flash'));
      assert.ok(!SeasonActives.current(u,'flash'));
    }else assert.ok(s.skillMetrics[id].damage>0);
    return JSON.stringify([s.skillMetrics[id],target.curhp]);
  }
  return {field,time,cast,F:FieldAbilities,S:SeasonActives,commandIntercepts,engagement,withdrawElite,eliteActionsPending};
}

test('Flash and fuse · both owners, sides and cast paths agree in UI and study',()=>{
  const live=engine(),sim=engine(true);
  for(const [id,holders] of rows)for(const holder of holders)for(const side of [0,1]){
    const expected=live.cast(id,holder,side,false);
    assert.equal(live.cast(id,holder,side,true),expected);
    assert.equal(sim.cast(id,holder,side,false),expected);
    assert.equal(sim.cast(id,holder,side,true),expected);
  }
});

test('AI finds both skills, illegal aim, blocked sight and failed windup do not charge',()=>{
  const {field,F,S,time}=engine();
  for(const [id,holders] of rows)for(const holder of holders)for(const side of [0,1]){
    const {s,u,target}=field(holder,side);
    const aim=id==='FU05'?{x:4,y:4}:target;
    s.skillSides=[side];
    S.ai();assert.ok(u.commands.includes('skill/'+id),id);
    u.commands=[];s.skillSides=[];
    u.y=side?0:7;
    assert.equal(F.status(u,id).name,'BASE LOCKED');
    u.y=4;u.x=0;
    assert.ok(!F.valid(side,u,aim,id));
    u.x=2;s.obstacles=[[3,4]];
    assert.ok(!F.valid(side,u,aim,id));
    s.obstacles=[];
    assert.ok(F.request(side,u,aim,id));
    if(id==='FU05')s.obstacles=[[3,4]];
    else target.live=false;
    time(.4);
    assert.equal(s.skillMetrics[id].failed,1);
    assert.equal(F.status(u,id).name,'READY');
    assert.equal(s.zones.length,0);
  }
});

test('Flash loses due normal, guard and hull shots without delaying later shots or evasion',()=>{
  const {field,time,F,S,engagement,commandIntercepts}=engine();
  for(const kind of ['attack','guard','carrier']){
    const {s,u,target:v}=field('U08');
    if(kind==='carrier'){u.y=6;v.y=7}
    assert.ok(F.playerSkill(0,u,{x:v.x,y:v.y},'FU05'));
    v.windup={at:.45};
    time(.6);
    assert.equal(v.windup,null);assert.ok(S.current(v,'flash'));
    v.order=kind==='guard'?{kind,volleys:5}:kind==='carrier'?
      {kind:'attack',structure:'carrier',side:0,site:0,to:{x:v.x,y:v.y},budget:5,remaining:5}:
      {kind,to:{x:u.x,y:u.y},occupied:true,budget:5,remaining:5};
    v.intercepts=0;
    const hits=[],hp=s.carrierHP[0];
    const fire=clock=>kind==='guard'?commandIntercepts(hits,[v]):engagement(hits,[v],clock);
    fire(1);
    assert.equal(hits.length,0);assert.equal(s.carrierHP[0],hp);
    assert.equal(s.skillMetrics.FU05.deniedShots,1,kind);
    assert.ok(F.valid(1,v,{x:v.x+1,y:v.y},'C09'));
    time(2.6);fire(3);
    assert.equal(s.skillMetrics.FU05.deniedShots,1);
    if(kind==='carrier')assert.ok(s.carrierHP[0]<hp);
    else assert.equal(hits.length,1);
  }
});

test('Flash telegraph stays put while fuse follows the same deployment and can hit its new neighbor',()=>{
  const {field,time,F,S,eliteActionsPending}=engine();
  for(const [id,holder] of [['FU05','U15'],['FB05','B03']]){
    const {s,u,target:v,make}=field(holder);
    const ally=make('B20',0,5,5),second=make('U07',1,6,4);
    assert.ok(F.playerSkill(0,u,id==='FB05'?v:{x:3,y:4},id));
    assert.ok(eliteActionsPending());
    const obstacles=s.obstacles;
    s.obstacles=S.evasionCells(v).filter(t=>!(t.x===5&&t.y===4)&&
      !s.captains.some(c=>c.x===t.x&&c.y===t.y)).map(t=>[t.x,t.y]);
    assert.ok(F.playerSkill(1,v,null,'C09'));
    assert.equal(v.x,5);assert.equal(v.y,4);
    s.obstacles=obstacles;
    u.live=false;time(.2);
    assert.equal(s.zones[0].x,id==='FB05'?5:3);
    time(1.55);
    assert.ok(!S.current(v,'flash'));
    assert.equal(ally.curhp,ally.hp);
    assert.equal(second.curhp<second.hp,id==='FB05');
    assert.equal(v.curhp<v.hp,id==='FB05');
    assert.equal(s.zones.length,0);
  }
});

test('Fuse checks separation at detonation, ignoring workers for both damage and amplification',()=>{
  for(const study of [false,true]){
    const {field,time,F}=engine(study);
    const damage=split=>{
      const {s,u,target,make}=field('B03');
      const other=make('U07',1,4,5),worker={side:1,hp:30,x:5,y:4,serial:1};
      s.troops.push(worker);
      assert.ok(F.playerSkill(0,u,target,'FB05'));
      if(split)other.y=6;
      time(1.5);
      assert.equal(worker.hp,30);
      assert.equal(other.curhp===other.hp,split);
      return target.hp-target.curhp;
    };
    const full=damage(false),solo=damage(true);
    assert.ok(full>0&&Math.abs(full-2*solo)<1e-7);
  }
});

test('A live charge excludes a second charge, ignores troops and drops on death or withdrawal',()=>{
  const {field,time,F,S,withdrawElite}=engine();
  for(const withdraw of [true,false]){
    const {s,u,target:v,make}=field('B03');
    const other=make('B18',0,3,3);
    const worker={side:1,hp:30,x:4,y:4,serial:1};
    s.troops.push(worker);
    const sk=F.skillFor(u,'FB05');
    assert.equal(S.targetAt(u,sk,v,worker),v);
    assert.ok(!F.valid(0,u,worker,'FB05'));
    assert.ok(!F.valid(0,u,other,'FB05'));
    assert.ok(F.playerSkill(0,u,v,'FB05'));
    assert.ok(!F.valid(0,other,v,'FB05'));
    if(withdraw){v.y=0;assert.ok(withdrawElite(1,v))}
    else v.live=false;
    time(.8);
    assert.equal(s.zones[0].host,null);
    const replacement=make('U06',1,6,4),second=make('U07',1,4,v.y+1);
    time(1.5);
    assert.equal(replacement.curhp,replacement.hp);
    assert.ok(second.curhp<second.hp);
    assert.equal(s.zones.length,0);
  }
});
