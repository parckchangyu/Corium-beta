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
  test(engine+' · 251–254 visible approach, late savings, protected modes',()=>runtime(worker,()=>{
    const s=battle(10);
    s.round=4;
    const foe=makeCaptain('M06',0,3,2);
    s.captains=[foe];
    const near=border(s.site[1])[0];
    foe.x=near.x;foe.y=near.y<4?near.y+2:near.y-2;
    for(const k of ['order','commands','route','motion','skillTargets'])
      Object.defineProperty(foe,k,{get(){throw Error('hidden '+k)}});
    assert.equal(watch260(1),true);assert.equal(dockAlarm(1).slots,1);
    s.round=13;assert.equal(watch260(1),false);
    s.teams[1]='black_comet';assert.equal(watch260(1),true);
    s.campaignDifficulty=false;assert.equal(watch260(1),false);
    s.carrierHP[1]=s.carrierMaxHP*.65;assert.equal(watch260(1),true);
    s.campaignDifficulty=true;
    s.teams[1]='union';s.corium[1]=CFG.goal*.54;
    s.troops.push({...s.troops.find(u=>u.side===1)});
    assert.equal(bank260(1),false);s.round=16;assert.equal(bank260(1),true);
    for(const matchMode of ['training-mock','duel','friend','tutorial']){
      state={...s,matchMode};assert(!regular260());assert(!bank260(1));
    }
  }));
  test(engine+' · 255 no speculative fees and only one paid emergency exchange',()=>runtime(worker,()=>{
    const s=battle(10);
    s.enemyHand=['U10','U17'];s.enemyLibrary=['U01','U04','U06'];
    s.round=5;s.handExchanges[1]=1;s.corium[1]=900;
    trade260(1);assert.equal(s.corium[1],900);
    const p=border(s.site[1])[0];
    s.captains=[makeCaptain('M06',0,p.x,p.y)];
    s.corium[1]=CFG.tokenSwapCost+190;trade260(1);assert.equal(s.handExchanges[1],1);
    s.corium[1]=900;trade260(1);
    assert.equal(s.handExchanges[1],2);assert.equal(s.corium[1],900-CFG.tokenSwapCost);
    assert.equal(s.coriumSpent[1],CFG.tokenSwapCost);
    assert.equal(new Set([...s.enemyHand,...s.enemyLibrary]).size,5);
    s.enemyHand=['U10','U17'];s.enemyLibrary=['U01','U04','U06'];
    trade260(1);assert.equal(s.handExchanges[1],2);
    s.handExchanges[1]=0;const cash=s.corium[1];trade260(1);
    assert.equal(s.handExchanges[1],1);assert.equal(s.corium[1],cash);
  }));
  test(engine+' · orders use the adjusted mission threshold in the actual decision',()=>runtime(worker,()=>{
    battle(13);
    assert.match(orderEliteAI.toString(),/roll\(17\).*plan\.profile\.accuracy/);
    assert.equal(pace260(StoryOrders.orders(assessCampaign())).profile.accuracy,.66);
  }));
  test(engine+' · 258–259 cover, roster variety and all local curves',()=>runtime(worker,()=>{
    for(let i=1;i<=20;i++){
      const s=battle(i);
      assert.equal(pacing260.length,20);
      const p=pace260(StoryOrders.orders(assessCampaign()));
      assert.equal(p.profile.accuracy,pacing260[i-1][2]);
      assert(p.profile.escorts<=1);
      const field=[{role:'돌격',rng:1}];
      assert(role260(1,'U01',field,true)>role260(1,'U06',field,true));
      assert(role260(1,'U10',field,false)>role260(1,'U06',field,false));
      assert.deepEqual(s.coriumSpent,[0,0]);
    }
  }));
}
