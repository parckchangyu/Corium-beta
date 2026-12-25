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
  test(engine+' · budget excludes friendly, rivals, free LAB, non-mission and tutorial sessions',()=>runtime(worker,()=>{
    const s=battle();
    assert.ok(storyBattle());
    for(const override of [{matchMode:'friend'},{matchMode:'duel'},{matchMode:'training-mock'},{matchMode:'tutorial'},
        {campaignDifficulty:false},{rival:{}},{missionStats:null}]){
      state={...s,...override};assert.equal(storyBudget(0),null);assert.equal(storyBudget(1),null);
    }
  }));
  test(engine+' · bank near the goal, no forced restriction on a manual purchase',()=>runtime(worker,()=>{
    const s=battle();
    s.round=12;
    assert.equal(storyBudget(0).grow,true);
    s.corium=[.8*CFG.goal,.8*CFG.goal];s.deposits=s.corium.slice();
    for(const side of [0,1]){
      assert.ok(storyBudget(side).bank);
      const before=s.corium[side];AIplan(side);
      assert.equal(s.corium[side],before);
    }
    s.ready[0]=false;
    const price=troopUpgradePrice(0,2);
    assert.ok(applyTrooperUpgrade(0,2));
    assert.equal(s.corium[0],.8*CFG.goal-price);
    s.corium=[700,1700];s.deposits=[4200,1800];s.coriumSpent=[3700,300];
    assert.equal(storyBudget(0).overextended,true);
    assert.equal(storyBudget(0).grow,false);
    assert.equal(storyBudget(1).overextended,false);
    s.ready[0]=false;AIplan(0);
    assert.equal(s.upgrades[0][0]+s.upgrades[0][1],0);
    const lanes=mineDistancesFromDock(0);
    assert.ok(s.mineSelection[0][lanes.indexOf(Math.min(...lanes.slice(1)),1)]);
    s.corium[0]=2000;s.deposits[0]=5500;
    assert.ok(storyBudget(0).grow);
  }));
  test(engine+' · protect the actual firing cell of an exposed lone gunner',()=>runtime(worker,()=>{
    const s=battle();
    s.round=3;s.carrierHP[1]=s.carrierMaxHP*.65;
    const enemy=makeCaptain('M16',0,1,0);
    s.captains=[enemy];
    for(const k of ['route','order','commands','skillTargets','motion']){
      Object.defineProperty(enemy,k,{get(){throw Error('private '+k)}});
    }
    assert.ok(carrierAim(enemy,1,enemy));
    const plan=StoryOrders.orders(assessCampaign());
    assert.equal(plan.mode,'defend');
    assert.equal(plan.dockWatch.length,1);
    assert.equal(plan.dockWatch[0].firing,true);
    assert.equal(dist(enemy,plan.dockWatch[0].aim),0);
    assert.ok(plan.profile.escorts>=1);
    enemy.live=false;
    assert.equal(StoryOrders.orders(assessCampaign()).dockWatch,undefined);
  }));
  test(engine+' · only mission two postpones open-lane pressure and the first undefended raid',()=>runtime(worker,()=>{
    for(const id of [2,7,12,17]){
      const s=battle(id);
      for(const r of [4,8,9]){
        s.round=r;
        const plan=StoryOrders.orders(assessCampaign());
        assert.equal(plan.mode==='raid',r>=9);
        if(r<6)assert.ok(!plan.pressure);
      }
    }
  }));
}
