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
  return {escort,heist,rescue,crown,march,rearGuard,interlock,blocked,rotate};
}
for(const worker of [false,true]){
  const name=worker?'worker':'player',e=runtime(worker);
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
