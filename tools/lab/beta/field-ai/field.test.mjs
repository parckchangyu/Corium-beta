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
  function privateOrders(c){
    for(const key of ['order','commands','motion','route','skillTargets'])
      Object.defineProperty(c,key,{get(){throw Error('opponent '+key)}});
  }
  function timing(side,id,when){
    const union=id==='FU03';
    const {u,s,add}=field(union?'U10':'B13',side);
    const friend=add(union?'U16':'B16',4,3);
    const target=add(union?'B10':'U06',union?4:5,4,1-side);
    const other=add('B17',5,union?4:5,1-side);
    friend.activeSkills=friend.activeSkills.filter(k=>k===(union?'FU01':'SB02'));
    assert.ok(F.playerSkill(side,friend,union?target:{x:4,y:4},union?'FU01':'SB02'));
    assert.ok(S.chainHint(u,target,F.skillFor(u,id)));
    assert.ok(F.valid(side,u,target,id));
    u.commands=['attack'];u.order={kind:'attack',to:tilePosition(target),remaining:1,budget:1};
    assert.ok(F.orderSkill(side,u,target,id));
    if(when==='expired')s.elapsed=s.time=9;
    if(when==='manual')s.skillSides=[];
    if(when==='friend')s.matchMode='friend';
    if(when==='casting')assert.ok(F.request(side,u,target,id));
    if(when==='paused')s.pause=true;
    if(when==='enemy')s.skillSides=[1-side];
    if(!['enemy','ready'].includes(when)){privateOrders(target);privateOrders(other)}
    S.ai();
    const expected=when==='ready';
    assert.equal(s.skillMetrics[id]?.chains||0,Number(expected));
    assert.equal(u.commands[0],'attack');
    assert.equal(u.commands.includes('skill/'+id),!expected);
    if(expected){
      assert.equal(F.status(u,id).name,'COOLDOWN');
      assert.ok(union?S.current(other,'mark'):S.current(target,'bind'));
      s.elapsed+=.7;S.ai();
      assert.equal(s.skillMetrics[id].casts,1);
    }
    if(when==='friend'){
      const before=JSON.stringify([s.corium,s.ready,u.commands]);
      AIplan(side);orderEliteAI(u);
      assert.equal(JSON.stringify([s.corium,s.ready,u.commands]),before);
    }
  }
  function blossom(side,when){
    const {u,s,add}=field('A16',side);
    const grower=add('A19',3,5),ally=add('A02',5,4);
    grower.activeSkills=['FA01'];ally.activeSkills=[];
    assert.ok(F.playerSkill(side,grower,tilePosition(u),'FA01'));
    ally.curhp=ally.hp*.6;
    if(when==='sick')u.curhp=u.hp*.2;
    if(when==='minor')ally.curhp=ally.hp-1;
    if(when==='escaping')ally.motion={status:'moving',path:[{x:6,y:4}]};
    if(when==='unsafe')s.environment.warning={x:3,y:4,size:1};
    if(when==='hostile')s.zones[0].source={...grower,side:1-side};
    if(when==='exposed')privateOrders(add('U06',2,4,1-side));
    if(when==='manual')s.skillSides=[];
    if(when==='friend')s.matchMode='friend';
    if(when==='consumed')s.zones[0].followed=true;
    const expected=when==='ready',before=ally.curhp;
    S.ai();
    assert.equal(s.skillMetrics.SA02?.chains||0,Number(expected),when);
    assert.equal(ally.x,expected?3:5,when);
    assert.equal(ally.curhp>before,expected,when);
  }
  function knight(side){
    const {u,s,add}=field('M05',side);
    const leader=add('M06',5,4);
    leader.activeSkills=['FM05'];
    const foe=add('U06',5,5,1-side);
    assert.ok(F.playerSkill(side,leader,{x:5,y:2},'FM05'));
    assert.ok(S.chainHint(u,{x:5,y:4},F.skillFor(u,'FM02')));
    S.ai();
    assert.equal(s.skillMetrics.FM02?.chains,1);
    assert.equal(u.x,5);
  }
  function position(side,faction){
    const {u,s,add}=field(({union:'U10',black_comet:'B13',astra:'A16',monarch:'M05'})[faction],side);
    const ally=add(({union:'U16',black_comet:'B16',astra:'A02',monarch:'M06'})[faction],4,3);
    const foe=add('U06',4,4,1-side);
    privateOrders(foe);
    const loaded={x:3,y:5,side:1-side,hp:30,maxhp:30,carry:36,serial:3,mode:'back'};
    privateOrders(loaded);
    ally.curhp=ally.hp*.4;s.troops.push(loaded);
    s.royalMarks.push({x:3,y:3,side,owner:ally.id,follow:1,round:s.round});
    const price=fieldPreference(u,[ally],[foe],[loaded]),at={x:3,y:3};
    const shot={kind:'attack',target:foe};
    if(faction==='union')assert.ok(price(at,shot,0)>price(at,null,0));
    if(faction==='black_comet'){
      const pin={kind:'suppress',to:tilePosition(loaded)};
      assert.ok(price(at,pin,0)>price(at,pin,2));
    }
    if(faction==='astra')assert.ok(price(at,shot,0)>price({x:2,y:3},shot,0));
    if(faction==='monarch')assert.ok(price(at,shot,0)>price(at,null,0));
  }
  return {timing,blossom,knight,position};
}
for(const worker of [false,true]){
  const e=runtime(worker),name=worker?'worker':'player';
  for(const side of [0,1]){
    for(const id of ['FU03','FB01'])test(name+' seat '+side+' · immediate '+id+' only on a live combo; preserve attack and queue otherwise',()=>{
      for(const when of ['ready','expired','casting','paused','manual','enemy','friend'])e.timing(side,id,when);
    });
    test(name+' seat '+side+' · discretionary heal never interrupts an escape, puts the patient at risk or uses an enemy field',()=>{
      for(const when of ['ready','sick','minor','escaping','unsafe','hostile','exposed','consumed','manual','friend'])e.blossom(side,when);
    });
    test(name+' seat '+side+' · knight follows a legal succession strike',()=>e.knight(side));
    test(name+' seat '+side+' · four factions score public objectives independently of private orders',()=>{
      for(const team of ['union','black_comet','astra','monarch'])e.position(side,team);
    });
  }
}
