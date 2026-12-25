import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import vm from 'node:vm';

const read=file=>readFileSync(join(process.env.CORIUM_PLAYER,file),'utf8');
const factions=[...read('index.html').matchAll(/src="\.\/(territos\/factions\/[a-z0-9_]+\.js)/g)].map(m=>m[1]);
const player=['territos/captains.js',...factions,'territos/v17/season.js','territos/v17/environment.js',
  'territos/v17/combat-art.js','territos/battle-v15.js'].map(read).join('\n;\n');
function runtime(worker,exercise){
  const el={classList:{add(){},remove(){}},style:{},addEventListener(){},getContext(){return {}}};
  const code=worker?read('campaign-study.js'):'function updateHUD(){}function renderMenu(){}function uiSound(){}\n'+player;
  const scope={window:{},self:{},performance:{now:()=>0},setTimeout(){},document:{getElementById:()=>el},assert};
  const source='(function(){\n'+code+'\n'+battle.toString()+'\nreturn ('+exercise.toString()+')()})()';
  return vm.runInNewContext(source,scope);
}
function battle(stageId=17){
  mute=true;stage=stageId;Math.random=()=>.6;prefFaction='monarch';deck=SQUAD_STARTERS.monarch.slice();
  const launch=typeof startBase==='function'?startBase:start;
  launch({mode:'campaign',campaignMission:true,campaignDifficulty:true,sites:[0,2],teams:['monarch','union'],
    skillSides:[],enemyDeck:SQUAD_STARTERS.union.slice(),environmentSeed:17});
  return state;
}
for(const worker of [false,true]){
  const engine=worker?'worker':'player';
  test(engine+' · convoy lanes alternate one interceptor with one raider, keeping emergency cover',()=>runtime(worker,()=>{
    for(const id of [2,7,12,17]){
      const s=battle(id);
      s.round=3;assert.equal(campaignProfile().escorts,0);
      s.round=4;assert.equal(campaignProfile().escorts,1);
      const order=(mode,pressure=false)=>({mode,pressure,target:0,route:[],profile:campaignProfile()});
      for(const r of [5,6,7,8,9,10,11,12,14,15,17,18]){
        s.round=r;
        const raid=order('raid'),contest=order('contest',true),guard=order('defend');
        assert.equal(StoryOrders.forUnit(raid,0).mode,r>=9&&(r-9)%6<3?'raid':'escort');
        assert.equal(StoryOrders.forUnit(contest,0).mode,r>=6&&(r-6)%6<3?'contest':'escort');
        assert.equal(StoryOrders.forUnit(contest,1).pressure,false);
        assert.equal(StoryOrders.forUnit(raid,1).mode,'escort');
        assert.equal(StoryOrders.forUnit(guard,1),guard);
        assert.equal(StoryOrders.forUnit(order('gather'),0).mode,'escort');
        assert.equal(raid.mode,'raid');
        assert.ok(contest.pressure);
      }
      const p=order('raid');
      for(const override of [{matchMode:'friend'},{matchMode:'training-mock'},{rival:{}},{missionStats:null},{campaignDifficulty:false}]){
        state={...s,...override};assert.equal(StoryOrders.forUnit(p,1),p);
      }
    }
  }));
  test(engine+' · split a central push and only probe an exposed dock after round eleven',()=>runtime(worker,()=>{
    const s=battle(3);
    const push={mode:'contest',pressure:true,profile:campaignProfile(),target:0,route:[]};
    assert.equal(StoryOrders.forUnit(push,0),push);
    assert.equal(StoryOrders.forUnit(push,1).mode,'escort');
    assert.equal(StoryOrders.forUnit(push,1).pressure,false);
    for(const id of [4,9,14,19]){
      const m=battle(id);
      const p={mode:'contest',pressure:false,profile:campaignProfile(),target:0,route:[]};
      m.captains=[];m.round=11;assert.equal(StoryOrders.forUnit(p,0),p);
      m.round=12;assert.equal(StoryOrders.forUnit(p,0).mode,'raid');
      assert.equal(StoryOrders.forUnit(p,1),p);
      assert.equal(StoryOrders.forUnit({...p,pressure:true},0).mode,'contest');
      const guard=makeCaptain('M16',0,3,6);
      for(const k of ['route','order','commands','motion','skillTargets'])
        Object.defineProperty(guard,k,{get(){throw Error('hidden '+k)}});
      m.captains=[guard];assert.equal(StoryOrders.forUnit(p,0),p);
      guard.live=false;assert.equal(StoryOrders.forUnit(p,0).mode,'raid');
      m.round=14;assert.equal(StoryOrders.forUnit(p,0),p);
    }
  }));
  test(engine+' · doctrine uses deployed roles and keeps a public gunner as the defence target',()=>runtime(worker,()=>{
    assert.ok(campaignRole250('수호','union','contest',[]));
    assert.ok(campaignRole250('화력','union','contest',[{role:'수호'}]));
    assert.ok(campaignRole250('돌격','black_comet','raid',[]));
    assert.ok(campaignRole250('제어','black_comet','contest',[]));
    assert.ok(campaignRole250('지원','astra','contest',[{role:'화력'}]));
    assert.equal(campaignRole250('지원','astra','contest',[]),0);
    assert.ok(campaignRole250('돌격','monarch','contest',[]));
    assert.equal(campaignRole250('돌격','monarch','contest',[{role:'돌격'}]),0);
    const s=battle(2),gunner=makeCaptain('M16',1,1,7);
    s.captains=[gunner];
    for(const k of ['route','order','commands','motion','skillTargets'])
      Object.defineProperty(gunner,k,{get(){throw Error('hidden '+k)}});
    const alarm=dockAlarm(0);
    assert.equal(alarm.threats[0].firing,true);
    assert.equal(dist(alarm.threats[0].aim,gunner),0);
    s.matchMode='duel';
    assert.equal(dockAlarm(0).threats[0].firing,false);
  }));
}
test('all four sector briefings give the fourth mission probe warning',()=>{
  const ui=read('territos/v17/shell.js');
  const hints=ui.slice(ui.indexOf('function storyBrief(zone)'),ui.indexOf('function missionStrip(foe)'));
  assert.equal((hints.match(/12R부터/g)||[]).length,4);
});
