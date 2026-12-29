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
  const S=SeasonActives,F=FieldAbilities;
  function field(id,side){
    mute=true;Math.random=seeded(1590);stage=1;
    prefFaction=unitById(id).faction;deck=SQUAD_STARTERS[prefFaction].slice();
    const launch=typeof startBase==='function'?startBase:start;
    launch({mode:'campaign',sites:[0,2],teams:[prefFaction,'union'],enemyDeck:SQUAD_STARTERS.union.slice(),skillSides:[]});
    const s=state;
    s.phase='action';s.captains=[];s.troops=[];s.environment.rocks=[];s.obstacles=[];s.mines=[];s.skillSides=[side];
    function add(key,x,y,seat=side){
      const cp=makeCaptain(key,seat,x,y);
      cp.commands=[];cp.actionIndex=0;cp.nextEvasionThink=Infinity;
      s.captains.push(cp);return cp;
    }
    const u=add(id,3,4);
    return {u,s,add};
  }
  function heist(side,id){
    const {s,u,add}=field(id,side),foe=add('U06',4,4,1-side);
    const cargo={x:3,y:5,side:1-side,hp:30,maxhp:30,carry:0,serial:3,mode:'mining'};
    s.troops.push(cargo);
    u.commands=['attack'];u.order={kind:'attack',to:tilePosition(foe)};
    S.ai();
    assert.ok(!u.commands.includes('skill/FB03'));
    assert.ok(F.orderSkill(side,u,foe,'FB03'));
    Object.assign(cargo,{carry:42,mode:'back'});
    const start=s.corium[side];s.elapsed+=1;S.ai();
    assert.equal(s.corium[side],start+42);assert.equal(cargo.carry,0);assert.ok(cargo.raided);
    assert.equal(u.commands[0],'attack');assert.ok(!u.commands.includes('skill/FB03'));
    assert.equal(u.y,3);assert.equal(F.status(u,'FB03').name,'COOLDOWN');
  }
  function rescue(side,id,kind){
    const {s,u,add}=field(id,side),ally=add('A06',5,4);
    ally.curhp=22;ally.activeSkills=[];
    const foe=add('U06',7,7,1-side);
    // Public effects only. Hidden movement, order and route data are off limits.
    for(const k of ['order','motion','route','commands'])Object.defineProperty(foe,k,{get(){throw Error(k)}});
    if(kind==='pulse')s.environment.warning={x:5,y:4,size:2};
    else s.zones.push({x:5,y:4,effect:kind,source:foe,s:{radius:1},until:2});
    S.ai();
    const expected=['bell','bomb','orbital','pulse'].includes(kind);
    assert.equal(ally.x,expected?3:5);assert.equal(u.x,expected?5:3);
    assert.equal(s.skillMetrics.SA02?.casts||0,Number(expected));
  }
  function rotate(side){
    for(const condition of ['fresh','wounded','escaping','unsafe']){
      const {s,u,add}=field('A16',side),front=add('A11',5,4);
      front.activeSkills=[];u.curhp=20;
      s.environment.warning={x:3,y:4,size:condition==='unsafe'?3:1};
      if(condition==='wounded')front.curhp=25;
      if(condition==='escaping')u.motion={status:'moving',path:[{x:3,y:3}]};
      S.ai();
      assert.equal(u.x,condition==='fresh'?5:3);
      assert.equal(front.x,condition==='fresh'?3:5);
    }
  }
  function crown(side){
    const {s,u,add}=field('M02',side);
    u.y=3;
    const knight=add('M05',2,4),enemy=add('U06',5,4,1-side);
    knight.order={kind:'attack',to:tilePosition(enemy),remaining:1,budget:1};knight.commands=['attack'];
    S.ai();
    assert.equal(s.skillMetrics.FM01.casts,1);assert.equal(s.skillMetrics.FM02.casts,1);
    assert.equal(knight.x,4);assert.equal(knight.y,4);
    assert.equal(Succession.speed(knight),F.settings(knight).inherit);
    assert.equal(knight.commands[0],'attack');
  }
  function interlock(side){
    const {s,u,add}=field('M16',side),knight=add('M07',1,4);
    const enemy=add('U06',4,4,1-side);
    knight.order={kind:'attack',to:tilePosition(enemy),remaining:1,budget:1};knight.commands=['attack'];
    u.commands=['guard'];u.order={kind:'guard',volleys:1};
    S.ai();
    assert.equal(s.skillMetrics.FM05.casts,1);assert.equal(s.skillMetrics.FM02.casts,1);
    assert.ok(knight.x===3&&knight.y===4);
    assert.equal(Succession.speed(knight),F.settings(knight).inherit);
  }
  function blocked(side){
    for(const lock of ['side','bound','suppressed','casting']){
      const {u,s,add}=field('B06',side),enemy=add('U06',4,4,1-side);
      const cargo={x:3,y:5,side:1-side,hp:30,maxhp:30,carry:42,serial:3,mode:'back'};
      s.troops.push(cargo);
      u.commands=['attack'];u.order={kind:'attack',to:tilePosition(enemy)};
      if(lock==='side')s.skillSides=[];
      if(lock==='bound')u.activeEffects={bind:{until:5}};
      if(lock==='suppressed')u.suppressedRound=s.round;
      if(lock==='casting')assert.ok(F.request(side,u,enemy,'FB03'));
      S.ai();
      assert.equal(cargo.carry,42);assert.equal(u.y,4);
      assert.equal(s.skillMetrics.FB03?.casts||0,0);
      if(lock==='casting')assert.equal(s.castQueue.length,1);
    }
  }
  function march(side){
    const {s,u,add}=field('M14',side),knight=add('M03',3,3);
    knight.activeSkills=[];
    knight.route=[{x:2,y:3},{x:3,y:3},{x:4,y:3}];
    knight.motion={path:knight.route.slice(2),status:'moving'};
    S.ai();
    assert.ok(Succession.active(knight,{x:4,y:3}));
    assert.ok(!Succession.active(knight,{x:2,y:3}));
    assert.equal(s.skillMetrics.FM01.casts,1);
  }
  function rearGuard(side){
    const {s,u,add}=field('M06',side),knight=add('M03',3,5);
    knight.activeSkills=[];knight.motion={status:'moving',path:[tilePosition(u)]};
    const enemy=add('U06',4,4,1-side);
    u.commands=['guard'];u.order={kind:'guard',volleys:1};
    s.environment.warning={x:1,y:4,size:1};
    S.ai();
    assert.ok(enemy.curhp<enemy.hp);assert.ok(!RegionEnvironment.inside(u));
    assert.ok(Succession.active(knight,{x:3,y:4}));assert.equal(s.skillMetrics.FM05.casts,1);
  }
  function escort(side,id,queued,scenario){
    const {s,u,add}=field(id,side),ally=add('M05',4,4),foe=add('U06',5,4,1-side);
    const rule=F.skillFor(u,'SM01');
    assert.equal(rule.name,'왕실 호위');
    if(queued){ally.inheritedAt=s.round;ally.inheritedSpeed=20}
    assert.ok(!F.valid(side,u,u,'SM01'));
    if(scenario==='strong'){
      ally.activeEffects={shield:{id:'C07',until:s.elapsed+4,strength:5000}};
      assert.ok(!F.playerSkill(side,u,ally,'SM01'));
      assert.equal(ally.activeEffects.shield.strength,5000);
      assert.equal(F.status(u,'SM01').name,'READY');
      return;
    }
    if(queued){
      s.phase='command';
      assert.ok(F.playerSkill(side,u,ally,'SM01'));
      s.phase='action';
      assert.ok(F.request(side,u,u.skillTargets['skill/SM01'],'SM01'));
      const pending=[];
      s.elapsed=s.time=s.elapsed+rule.castTime;
      F.flush(pending);settleHits(pending);
    }else assert.ok(F.playerSkill(side,u,ally,'SM01'));
    const shield=S.current(ally,'shield');
    assert.equal(shield.strength,F.stat(u,'atk')*rule.power*(queued?1.5:1));
    const hit=(extra={})=>({source:foe,target:ally,damage:1,result:'hit',...extra});
    const m=s.skillMetrics.SM01;
    const second=add(id==='M01'?'M19':'M01',4,3);
    assert.ok(!F.playerSkill(side,second,ally,'SM01'));
    if(scenario==='block'){
      foe.x=6;add('U05',5,4,1-side);
      assert.ok(!lineOfSight(ally,foe));
    }
    if(scenario==='expired')s.elapsed=shield.until;
    if(scenario==='withdrawn')s.captains.splice(s.captains.indexOf(u),1);
    if(scenario==='redeployed')u.deployment++;
    if(scenario==='dead')u.live=false;
    if(scenario==='replaced')ally.activeEffects.shield={...shield,id:'C07'};
    if(scenario==='duel'){
      const other=add('M01',5,5,1-side);
      assert.ok(F.playerSkill(1-side,other,foe,'SM01'));
    }
    if(scenario==='normal'){
      settleHits([hit({skill:'C01'}),hit({spread:true}),hit({protecting:u})]);
      assert.equal(foe.curhp,foe.hp);
      assert.ok(!m.ripostes);
    }
    const hits=[hit({counter:queued}),hit()];
    settleHits(hits);
    const triggers=scenario==='normal'||scenario==='duel';
    assert.equal(m.ripostes||0,triggers?1:0);
    assert.equal(hits.length,triggers?3:2);
    if(triggers){
      const cue=s.skillCues.find(v=>v.riposte);
      assert.equal(cue.inherited,queued);
      assert.equal(cue.src.x,ally.x);
      assert.equal(cue.x,foe.x);
      assert.equal(cue.caster,u.deployment);
      assert.equal(hits[2].source,u);
      assert.equal(hits[2].target,foe);
      assert.equal(hits[2].skill,'SM01');
      if(scenario==='normal')assert.ok(m.damage>0&&foe.curhp<foe.hp);
      settleHits([hit()]);
      assert.equal(m.ripostes,1);
    }else assert.equal(foe.curhp,foe.hp);
  }
  function followUps(side,queued){
    function release(u,t,id){
      const rule=F.skillFor(u,id),s=state;
      assert.ok(rule.chainName);
      const before=JSON.stringify([s.skillMetrics,s.royalMarks,s.zones]);
      assert.equal(S.chainHint(u,t,rule),rule.chainName,id+' preview');
      assert.equal(JSON.stringify([s.skillMetrics,s.royalMarks,s.zones]),before);
      if(queued){
        s.phase='command';
        assert.ok(F.playerSkill(side,u,t,id),id+' reserve');
        s.phase='action';
        assert.ok(F.request(side,u,u.skillTargets['skill/'+id],id),id+' request');
        s.elapsed=s.time=s.elapsed+rule.castTime;
        const hits=[];F.flush(hits);settleHits(hits);
      }else assert.ok(F.playerSkill(side,u,t,id),id+' instant');
      assert.equal(s.skillMetrics[id].chains,1,id);
    }
    {
      const {u,add}=field('U10',side),spot=add('U16',4,3);
      const t=add('B10',4,4,1-side),v=add('B17',5,4,1-side);
      assert.equal(S.chainHint(u,t,F.skillFor(u,'FU03')),'');
      assert.ok(F.playerSkill(side,spot,t,'FU01'));
      const until=S.current(t,'mark').until;
      release(u,t,'FU03');
      assert.equal(S.current(v,'mark').until,until);
      assert.equal(S.chainHint(u,t,F.skillFor(u,'FU03')),'');
    }
    {
      const {u,s,add}=field('B13',side),miner=add('B16',4,5),t=add('U06',5,4,1-side);
      assert.ok(F.playerSkill(side,miner,{x:4,y:4},'SB02'));
      miner.side=1-side;
      assert.equal(S.chainHint(u,t,F.skillFor(u,'FB01')),'');
      miner.side=side;
      if(queued)t.activeEffects={bind:{id:'C05',strength:0,until:6}};
      release(u,t,'FB01');
      assert.equal(t.x,4);assert.equal(s.zones.length,0);
      assert.ok(s.skillMetrics.SB02.damage>0);
      assert.equal(S.current(t,'bind').until,queued?6:s.elapsed+2);
    }
    {
      const {u,s,add}=field('A11',side),grow=add('A19',3,5),t=add('A02',5,4);
      assert.ok(F.playerSkill(side,grow,tilePosition(u),'FA01'));
      assert.equal(S.chainHint(u,t,F.skillFor(u,'SA02')),'');
      t.curhp=10;
      release(u,t,'SA02');
      assert.equal(t.x,3);assert.ok(t.curhp>10);
      assert.ok(s.zones[0].followed);
      assert.equal(S.chainHint(u,t,F.skillFor(u,'SA02')),'');
    }
    {
      const {u,s,add}=field('M05',side),knight=add('M06',5,4),t=add('U06',5,5,1-side);
      const tile=tilePosition(knight);
      assert.ok(F.playerSkill(side,knight,{x:5,y:2},'FM05'));
      release(u,tile,'FM02');
      assert.equal(u.x,5);assert.ok(t.curhp<t.hp);
      assert.ok(!s.royalMarks.some(m=>m.owner===knight.id&&m.follow));
    }
  }
  function followUpWindows(side){
    // A backstep can wait indefinitely, but only the first entry consumes it.
    for(const delay of [0,1,12,35]){
      const {s,u,add}=field('M05',side),lead=add('M06',5,4);
      const enemy=add('U06',5,5,1-side),tile=tilePosition(lead);
      assert.ok(F.playerSkill(side,lead,{x:6,y:4},'FM05'));
      s.round+=delay;
      assert.ok(F.playerSkill(side,u,tile,'FM02'));
      assert.equal(s.skillMetrics.FM02.chains,1);
      const hp=enemy.curhp;
      u.y=3;
      if(!delay)s.round++;
      const next=add('M07',3,4);
      assert.equal(S.chainHint(next,tile,F.skillFor(next,'FM02')),'');
      assert.ok(!F.playerSkill(side,next,tile,'FM02'));
      assert.equal(Succession.speed(next),0);
      assert.equal(enemy.curhp,hp);
      assert.equal(s.skillMetrics.FM02.chains,1);
    }
    {
      const {s,u,add}=field('A11',side),grow=add('A19',3,5),t=add('A02',5,4);
      const second=add('A16',3,3),other=add('A06',5,3);
      assert.ok(F.playerSkill(side,grow,tilePosition(u),'FA01'));
      t.curhp=other.curhp=10;
      assert.ok(F.playerSkill(side,u,t,'SA02'));
      assert.equal(S.chainHint(second,other,F.skillFor(second,'SA02')),'');
      assert.ok(F.playerSkill(side,second,other,'SA02'));
      assert.equal(other.curhp,10);
      assert.equal(s.skillMetrics.SA02.chains,1);
      s.elapsed=1;S.tickZones([]);
      assert.ok(other.curhp>10,'normal pulses must survive the bonus heal');
    }
    {
      const {s,u,add}=field('U10',side),spot=add('U16',4,3);
      const t=add('B10',4,4,1-side),v=add('B17',5,4,1-side);
      assert.ok(F.playerSkill(side,spot,t,'FU01'));
      const rule=F.skillFor(u,'FU03');
      s.elapsed=S.current(t,'mark').until-rule.castTime;
      assert.equal(S.chainHint(u,t,rule),rule.chainName);
      assert.ok(F.request(side,u,t,'FU03'));
      s.elapsed+=rule.castTime;
      const hits=[];F.flush(hits);settleHits(hits);
      assert.equal(s.skillMetrics.FU03.casts,1);
      assert.ok(!s.skillMetrics.FU03.chains);
      assert.equal(S.current(v,'mark'),null);
    }
    {
      // A hook can return an exposed trooper to a protected dock. The
      // preview and AI must not advertise a mine that won't explode.
      const {s,u,add}=field('B13',side),y=side?7:0;
      u.x=4;u.y=y;
      const miner=add('B16',5,side?6:1),tile={x:5,y};
      const t={x:6,y,side:1-side,hp:30,maxhp:30,carry:0,serial:3,mode:'back'};
      s.troops.push(t);
      assert.ok(F.playerSkill(side,miner,tile,'SB02'));
      assert.equal(S.chainHint(u,t,F.skillFor(u,'FB01')),'');
      assert.ok(F.playerSkill(side,u,t,'FB01'));
      assert.ok(baseImmune(t));
      assert.equal(t.hp,30);
      assert.equal(S.current(t,'bind'),null);
      assert.equal(s.zones.length,1);
    }
  }
  function homeDefense(side){
    const {s,u,add}=field('M05',side);
    s.teams[side]='monarch';s.corium[side]=1500;s.round=20;
    const at=border(s.site[side])[0],foe=add('U08',at.x,at.y,1-side);
    for(const key of ['order','motion','route','commands'])Object.defineProperty(foe,key,{get(){throw Error(key)}});
    assert.equal(dockAlarm(side).slots,1);
    s.corium[side]=CFG.goal-1;
    assert.equal(dockAlarm(side),null);
    s.carrierHP[side]=s.carrierMaxHP*.25;
    assert.equal(dockAlarm(side).slots,2);
    foe.live=false;
    assert.equal(dockAlarm(side),null);
  }
  return {followUps,followUpWindows,homeDefense,escort,heist,rescue,crown,march,rearGuard,interlock,blocked,rotate};
}
for(const worker of [false,true]){
  const name=worker?'worker':'player',e=runtime(worker);
  test(name+' · four faction follow-ups use the release board on both seats',()=>{
    for(const side of [0,1])for(const queued of [false,true])e.followUps(side,queued);
  });
  test(name+' · chain windows honor protection, expiry and shared consumption across casts',()=>{
    for(const side of [0,1])e.followUpWindows(side);
  });
  test(name+' · dock alarm uses occupied cells and respects a nearly secured ore win',()=>{
    for(const side of [0,1])e.homeDefense(side);
  });
  test(name+' · royal escort counters once from the protected tile, never chains or persists',()=>{
    for(const side of [0,1])for(const id of ['M01','M19'])for(const reserved of [false,true]){
      for(const scenario of ['normal','strong','block','expired','withdrawn','redeployed','dead','replaced','duel'])
        e.escort(side,id,reserved,scenario);
    }
  });
  test(name+' · raid loaded cargo before an already reserved shot without cancelling the volley',()=>{
    for(const side of [0,1]){
      for(const id of ['B06','B15'])e.heist(side,id);
      e.blocked(side);
    }
  });
  test(name+' · swap threatened allies on public strikes and pulses, ignore concealed traps',()=>{
    for(const side of [0,1]){
      for(const id of ['A11','A16'])
        for(const kind of ['bomb','orbital','bell','pulse','snare','trap'])e.rescue(side,id,kind);
      e.rotate(side);
    }
  });
  test(name+' · standard feeds a legal advance or next step, backstep opens a marked lane',()=>{
    for(const side of [0,1]){e.crown(side);e.march(side);e.rearGuard(side);e.interlock(side)}
  });
}
