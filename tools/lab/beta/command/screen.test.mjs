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
  // Leave one distant mine so the ordinary (non-scripted) AI planner
  // still prices routes. Keep all four berths reachable on an open board.
  function field(side,x,y){
    mute=true;Math.random=seeded(1600);stage=1;
    const teams=side?['union','monarch']:['monarch','union'];
    prefFaction=teams[0];deck=SQUAD_STARTERS[teams[0]].slice();
    const launch=typeof startBase==='function'?startBase:start;
    launch({mode:'campaign',sites:[0,2],teams,enemyDeck:SQUAD_STARTERS[teams[1]].slice(),skillSides:[]});
    const s=state;
    s.phase='command';s.campaignDifficulty=false;s.ready=[false,false];
    s.captains=[];s.troops=[];s.environment.rocks=[];s.obstacles=[];s.mines=[[0,4]];s.mineFaces=[[{x:1,y:4}]];
    function add(key,seat,a,b){
      const cp=makeCaptain(key,seat,a,side?7-b:b);
      s.captains.push(cp);
      if(seat!==side){
        for(const k of ['order','motion','route','commands'])Object.defineProperty(cp,k,{get(){throw Error(k)}});
      }
      return cp;
    }
    const u=add('M05',side,x,y);
    const cargo=(a,b)=>s.troops.push({x:a,y:side?7-b:b,side:1-side,hp:30,maxhp:30,carry:65,serial:3,mode:'back'});
    return {s,u,add,cargo};
  }
  function boarding(side){
    for(const sailing of [false,true]){
      const {s,u,add,cargo}=field(side,3,1);
      add('U06',1-side,4,1);cargo(2,1);
      if(sailing)s.voyages[1-side]={at:s.elapsed};
      orderEliteAI(u);
      if(sailing){
        assert.notEqual(u.order?.structure,'carrier');
      }else{
        assert.equal(u.order?.structure,'carrier');
        const from=u.route.at(-1)||u;
        assert.equal(attackDistance(u.order.to,from),1);
        assert.equal(u.order.to.y,side?8:-1);
        assert.equal(valid(u.order.to.x,u.order.to.y),false);
        assert.equal(dist(u.order.to,carrierAim(u,1-side,from)),0);
      }
    }
  }
  function stay(side){
    const {u,add}=field(side,2,0);
    state.carrierHP[1-side]=u.atk;
    add('U06',1-side,4,1);
    orderEliteAI(u);
    assert.equal(u.order?.structure,'carrier');
    assert.equal(u.route.length,0);
  }
  function pressure(side){
    const {u,add,cargo}=field(side,3,4);
    u.mov=0;
    const foe=add('U08',1-side,4,4);foe.curhp=1;
    cargo(2,4);
    orderEliteAI(u);
    assert.equal(u.order?.originalId,foe.id);
    assert.equal(u.route.length,0);
  }
  function reserve(side){
    const {s,u,add}=field(side,3,6);
    const front=add('M03',side,3,0);
    const threat=add('U08',1-side,3,7);
    const alarm=dockAlarm(side);
    assert.equal(alarm.slots,1);
    screenOrders(side,[u,front],alarm,false,10);
    assert.equal(u.order?.originalId,threat.id);
    assert.equal(front.order?.structure,'carrier');
    assert.equal(s.carrierHP[side],s.carrierMaxHP);
  }
  function rival(){
    // AI matches reuse the campaign entrance. Watch the real dispatch on
    // identical positions with the AI director enabled and disabled.
    for(const live of [false,true]){
      const {s,u,add}=field(1,3,6);
      s.campaignDifficulty=true;s.round=4;s.corium=[0,0];
      if(live)s.rival={picks:[1,1,1]};
      const threat=add('U08',0,3,7);
      const calls=[],cover=StoryOrders.coverDock;
      StoryOrders.coverDock=(cp,targets,routes)=>{
        calls.push(cp.id);
        return cover(cp,targets,routes);
      };
      try{AIplan(1)}finally{StoryOrders.coverDock=cover}
      assert.equal(s.ready[1],true);
      assert.equal(calls.length,Number(live));
      if(live){
        assert.equal(calls[0],u.id);
        assert.equal(u.order?.originalId,threat.id);
      }
    }
  }
  return {boarding,pressure,reserve,stay,rival};
}
for(const worker of [false,true]){
  const name=worker?'worker':'player',e=runtime(worker);
  test(name+' · AI matches use the reserve without replacing campaign mission orders',e.rival);
  test(name+' · knights aim off the board only when the ship is docked',()=>{
    for(const side of [0,1])e.boarding(side);
  });
  test(name+' · do not sidestep a clear carrier shot to get closer to an unused target',()=>{
    for(const side of [0,1])e.stay(side);
  });
  test(name+' · knights keep the open finishing shot over passing cargo',()=>{
    for(const side of [0,1])e.pressure(side);
  });
  test(name+' · the closest defender responds, leaving a boarder on the enemy dock',()=>{
    for(const side of [0,1])e.reserve(side);
  });
}
