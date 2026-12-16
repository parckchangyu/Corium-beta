import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {integrate} from '../tools/lab/beta/integrate.mjs';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const built=new Map();
await integrate(p=>read('dist/'+p),(p,s)=>built.set(p,s),p=>read('tools/lab/beta/'+p));
const code=read('tools/lab/beta/operations.js');

function menu(){
  const nodes={go:{isConnected:true},main:{dataset:{}},fieldName:{}};
  const zones=Array.from({length:4},(_,i)=>({dataset:{zone:String(i)}}));
  const roles=['수호','돌격','화력','제어','지원'];
  const view={
    $:id=>nodes[id],profileData:{master:false},prefFaction:'union',stage:6,menu:'stages',state:null,
    pane:{querySelectorAll:()=>zones},canLaunch:()=>true,DECK_SIZE:5,
    stageControls:()=>{nodes.go.isConnected=false;nodes.go={isConnected:true}},
    Expedition:{season:()=>({chapters:zones}),playModes:()=>'',bindModes(){}},
    CampaignRewards:{allowed:()=>true,done:()=>false,reward:()=>({}),opponent:()=>''},
    sectorFor:n=>({name:n,terrain:Math.floor((n-1)/5)}),
    FieldStudy:{schedule:()=>({picks:[1]})},
    FactionRegistry:{active:()=>[{id:'astra'}],roster:()=>roles.map((role,id)=>({role,id}))},
    BattleCinema:{begin(){}},campaignPolicy:async zone=>({zone}),
    start:scenario=>{view.state=scenario}
  };
  const api=runInNewContext(code+`;arenaOpen=true;stageScreen();({launchArena,stageScreen})`,view);
  view.renderMenu=api.stageScreen;
  return {view,api,nodes,zones};
}

test('arena region and rematches do not change the campaign cursor',async()=>{
  const {view,api,nodes,zones}=menu();
  assert.equal(nodes.main.dataset.region,1);
  for(const zone of [2,0,3,1]){
    zones[zone].onclick();
    assert.equal(nodes.main.dataset.region,zone);
    assert.equal(view.stage,6);
    for(let i=0;i<2;i++){
      await api.launchArena();
      assert.equal(Math.floor((view.state.arenaLayout-1)/5),zone);
      assert.equal(view.stage,6);
    }
  }
});

test('changing region while policy is loading discards the older launch',async()=>{
  const {view,api,zones}=menu();
  let finish;
  view.campaignPolicy=()=>new Promise(resolve=>{finish=resolve});
  const pending=api.launchArena();
  zones[3].onclick();
  finish({});await pending;
  assert.equal(view.state,null);
  assert.equal(view.stage,6);
  view.campaignPolicy=async()=>({});
  await api.launchArena();
  assert.ok(view.state.arenaLayout>=16&&view.state.arenaLayout<=20);
});

test('the built match uses the chosen arena layout without changing the saved stage',()=>{
  const el={classList:{add(){},remove(){}},addEventListener(){},getContext(){return {}},style:{}};
  const files=['captains','factions/registry','factions/abilities','factions/actives','factions/roles',
    'factions/union','factions/black_comet','factions/astra','v17/season','v17/environment','v17/combat-art','battle-v15'];
  const script=files.map(name=>{
    const p='territos/'+name+'.js';return built.get(p)??read('dist/'+p);
  }).join('\n;\n');
  const result=runInNewContext(`function updateHUD(){} function renderMenu(){} function uiSound(){}
    ${script}
    mute=true;stage=6;
    start({mode:'campaign',rival:{},arenaLayout:13});
    const snapshot=[stage,state.stageId,state.environment.kind];
    start({mode:'campaign'});
    snapshot.concat(stage,state.stageId,state.environment.kind)
  `,{document:{getElementById:()=>el},window:{},performance:{now:()=>0},setTimeout(){}});
  assert.deepEqual([...result],[6,13,'vein',6,6,'rockfall']);
});
