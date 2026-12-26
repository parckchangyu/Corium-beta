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
  const name=worker?'worker':'player';
  test(name+' · 301 keep the starter pilot supplied during the first three resonance missions',()=>runtime(worker,()=>{
    for(let i=1;i<=20;i++){
      const s=battle(i);
      s.teams[0]='union';s.round=18;s.corium=[CFG.goal*.54,CFG.goal*.54];
      for(let side=0;side<2;side++)while(activeTroops(side).length<6)s.troops.push({...activeTroops(side)[0]});
      assert.equal(bank260(0),i<11||i>13);
      assert.equal(bank260(1),true);
      if(i===11){
        const data=s.corium.slice();
        s.campaignDifficulty=false;
        assert.equal(bank260(0),true);
        s.campaignDifficulty=true;
        while(activeTroops(0).length<8)s.troops.push({...activeTroops(0)[0]});
        assert.equal(bank260(0),true);
        assert.deepEqual(s.corium,data);
      }
    }
  }));
  test(name+' · 301 exposed loads use the closest face once and ignore empty or sheltered haulers',()=>runtime(worker,()=>{
    const s=battle(4);
    s.mineFaces=[[{x:2,y:3}],[{x:3,y:3}],[{x:5,y:6}]];
    const route=[{i:0},{i:1},{i:2}];
    const load=(x,y,carry)=>({side:0,x,y,carry});
    const a=load(3,3,60),b=load(2,3,40),c=load(2,3,40),d=load(5,7,180);
    for(const k of ['route','mine','face','commands','order','motion'])Object.defineProperty(a,k,{get(){throw Error('private '+k)}});
    assert.equal(exposedLane301(route,[load(0,0,200),load(2,3,0),d]),null);
    assert.equal(exposedLane301(route,[a,b,d]),route[1]);
    assert.equal(exposedLane301(route,[a,b,c,d]),route[0]);
  }));
  test(name+' · 301 convoy response is paid, temporary and leaves one attacker on escort',()=>runtime(worker,()=>{
    for(const id of [4,9,14,19]){
      const s=battle(id);
      s.round=12;
      const ally=makeCaptain('A17',0,2,3);
      ally.role='지원';s.captains=[ally];
      const p=s.mineFaces[1][0];
      const base=activeTroops(0)[0];
      s.troops=Array.from({length:5},()=>({...base,x:p.x,y:p.y,carry:60}));
      const assess=mode=>pace260({mode,profile:{mission:4,crew:3},route:[{i:1,cargo:0}],target:null});
      s.round=pacing260[id-1][1]+5;
      assert.equal(assess('contest').profile.crew,3);
      ally.healedAt=s.elapsed-CFG.command-11;
      assert.equal(assess('contest').profile.crew,3);
      ally.healedAt=s.elapsed;
      let response=assess('contest');
      assert.equal(response.profile.crew,6);
      assert.equal(response.target,1);
      assert(response.intercept&&response.pressure);
      assert.equal(StoryOrders.forUnit(response,1).mode,'escort');
      assert.equal(assess('defend').profile.crew,3);
      assert.equal(assess('bank').profile.crew,3);
      assert.equal(assess('raid').profile.crew,3);
      s.round=21;assert.equal(assess('contest').profile.crew,3);
      s.round=12;
      const spot=border(s.site[1])[0];
      ally.x=spot.x;ally.y=spot.y;
      for(const key of ['order','route','commands'])Object.defineProperty(ally,key,{get(){throw Error('private '+key)}});
      assert.equal(assess('contest').mode,'defend');
      ally.live=false;assert.equal(assess('contest').profile.crew,3);
      ally.live=true;
      for(const mode of ['friend','duel','training-mock']){
        s.matchMode=mode;assert.equal(assess('contest').profile.crew,3);
      }
      assert.deepEqual(s.coriumSpent,[0,0]);
    }
  }));
}
