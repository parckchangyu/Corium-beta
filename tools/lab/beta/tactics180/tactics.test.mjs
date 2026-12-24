import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import vm from 'node:vm';
import {seeded} from '../../sim.mjs';

const read=file=>readFileSync(join(process.env.CORIUM_PLAYER,file),'utf8');
const shell=read('territos/v17/shell.js');
const source=shell.slice(shell.indexOf('const BattleMerit='),shell.indexOf('function showOutcomePopup()'));
const {merit,summary}=vm.runInNewContext(source+';({merit:BattleMerit,summary:battleSummary})',{
  CoriumFieldUX:{healed:(s,side,id)=>s.healing?.[side+'/'+id]},FactionRegistry:{get:id=>({n:id})}
});
function fixture(){
  return {
    viewSide:0,matchMode:'campaign',round:15,teams:['union','union'],
    squadIds:[['U01','U06','U10'],['U01','U06','U10']],captains:[],
    corium:[4900,5000],deposits:[5000,5000],plundered:[0,0],richDeposits:[100,500],
    coriumSpent:[300,200],carrierHP:[200,400],winner:1,endReason:'ore-goal'
  };
}
test('MVP combines deployments and observed support by side without rewarding raw injury or reserves',()=>{
  const s=fixture();
  assert.equal(merit.banner(s,summary(s).sides[0]),'');
  s.captains=[
    {id:'U01',side:0,damageTaken:2000,damageDealt:10,curhp:0},
    {id:'U01',side:0,damageBlocked:80,live:true},
    {id:'U06',side:0,damageDealt:30,live:true},
    {id:'U06',side:1,damageDealt:60,live:true},
    {id:'U01',side:1,damageDealt:100,live:true}
  ];
  const [home,away]=summary(s).sides;
  assert.equal(merit.select(s,home).total,90);
  s.healing={'0/U06':100,'0/U10':5000};
  const before=JSON.stringify(s);
  assert.equal(merit.select(s,home).id,'U06');
  assert.equal(merit.select(s,home).label,'아군 회복');
  assert.equal(merit.select(s,away).id,'U01');
  assert.equal(JSON.stringify(s),before);
});
test('Actual ore gap and the largest measured difference take precedence over a coincidental central deficit',()=>{
  const s=fixture(),note=()=>merit.note(s,summary(s));
  assert.match(note(),/100 열세.*지출 100 많음\n.*출격/);
  assert.doesNotMatch(note(),/중앙/);
  s.endReason='round-score';s.coriumSpent=[200,200];s.deposits[0]-=100;
  assert.match(note(),/입고 100 부족\n중앙/);
  s.deposits[0]+=100;s.plundered=[0,100];
  assert.match(note(),/약탈 수입 100 부족/);
  s.plundered=[0,0];s.commanders=[{},{destroyed:100}];
  assert.match(note(),/필살기 손실 100/);
  s.matchMode='duel';s.viewSide=1;
  assert.match(note(),/코리움 100 우세/);
});
test('Carrier defeat overrides a stockpile lead and draws receive no loss advice',()=>{
  const s=fixture();
  s.corium=[5100,4900];s.carrierHP=[0,120];s.endReason='carrier-destroyed';
  assert.match(merit.note(s,summary(s)),/선체 파괴.*경계/);
  s.winner=2;s.carrierHP[1]=0;s.endReason='both-carriers-lost';
  assert.match(merit.note(s,summary(s)),/동시 격침/);
  s.endReason='simultaneous-equal-goal';s.corium=[5100,5100];
  assert.match(merit.note(s,summary(s)),/동률/);
});

const factions=[...read('index.html').matchAll(/src="\.\/(territos\/factions\/[a-z0-9_]+\.js)/g)].map(m=>m[1]);
const player=['territos/captains.js',...factions,'territos/v17/season.js','territos/v17/environment.js',
  'territos/v17/combat-art.js','territos/battle-v15.js'].map(read).join('\n;\n');
function runtime(worker){
  const el={classList:{add(){},remove(){}},style:{},addEventListener(){},getContext(){return {}}};
  const code=worker?read('campaign-study.js'):'function updateHUD(){}function renderMenu(){}function uiSound(){}\n'+player;
  const scope={window:{},self:{},performance:{now:()=>0},setTimeout(){},document:{getElementById:()=>el},assert,seeded};
  return vm.runInNewContext('(function(){\n'+code+'\nreturn ('+play.toString()+')()})()',scope);
}
function play(){
  const launch=typeof startBase==='function'?startBase:start;
  const observed=[],labels=new Set(),patterns=new Set(),policy=StageTactics.preference;
  StageTactics.preference=(...args)=>{
    const f=policy(...args);
    if(!f)return null;
    return (...cells)=>{observed.push(state.stageId);return f(...cells)};
  };
  const hidden=u=>{
    for(const k of ['order','commands','route','motion','skillTargets','mineSelection','hand'])
      Object.defineProperty(u,k,{get(){throw Error('private '+k)}});
    return u;
  };
  for(stage=1;stage<=20;stage++){
    mute=true;Math.random=seeded(174);
    prefFaction='union';deck=SQUAD_STARTERS.union.slice();
    launch({mode:'campaign',campaignDifficulty:true,sites:[0,2],teams:['union','union'],
      enemyDeck:SQUAD_STARTERS.union.slice(),skillSides:[],environmentSeed:2});
    state.round=6;
    const cp=makeCaptain('U01',1,3,4);
    state.captains=[cp];
    const plan=StoryOrders.orders(assessCampaign());
    assert.ok(plan.profile.mission);
    orderEliteAI(cp,false,{...plan,mode:'contest',target:0,pressure:false,breakout:false,dockWatch:null,intercept:false});
    const at={x:3,y:3},ally={x:3,y:2,carry:20},cargo=hidden({x:4,y:3,carry:20});
    const foe=hidden({id:'U10',x:3,y:5,hp:100,curhp:20,side:0});
    const partner=makeCaptain('U01',1,3,6);
    const s=hidden({stageId:stage,matchMode:'campaign',campaignDifficulty:true});
    const p={profile:plan.profile,mode:'contest'};
    const score=(match=s,unit=cp,order=p,allies=[],partners=[],miners=[],distance=3)=>
      policy(match,unit,order,allies,partners,miners,{[cellKey(at)]:distance});
    const shot={kind:'attack',target:foe},suppress={kind:'suppress',to:{x:4,y:3}};
    const fingerprint=[
      score(s,cp,p,[ally])(at,null,0),
      score(s,cp,p,[],[],[cargo])(at,suppress,1),
      score(s,cp,p,[],[],[],0)(at,null,0),
      score()(at,shot,1),
      score(s,cp,p,[],[partner])(at,shot,1)
    ];
    assert.ok(fingerprint.every(x=>x>=0&&x<=1.25));
    assert.equal(score(s,cp,p,[ally],[partner])(at,shot,2),0);
    assert.equal(score(s,cp,p,[ally])(at,{kind:'carrier'},0),0);
    for(const other of [{matchMode:'friend'},{matchMode:'duel'},{matchMode:'training-mock'},{campaignDifficulty:false},{rival:{}}])
      assert.equal(score({...s,...other}),null);
    assert.equal(score(s,{side:0}),null);
    for(const override of [{mode:'raid'},{mode:'defend'},{mode:'bank'},{pressure:true},{dockWatch:{}},{breakout:true}])
      assert.equal(score(s,cp,{...p,...override}),null);
    labels.add(StageTactics.label(stage));patterns.add(fingerprint.join('/'));
  }
  assert.equal(labels.size,20);
  assert.equal(patterns.size,20);
  assert.equal(new Set(observed).size,20);
  return [...patterns].join('|');
}
test('All 20 stages bias legal actions identically in player and study, respecting LAB, human seats and scripted tactics',()=>{
  assert.equal(runtime(false),runtime(true));
});
