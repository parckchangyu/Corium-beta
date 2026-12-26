import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext,runInContext} from 'node:vm';
import {tune} from '../tools/monarch/balance.mjs';
import {integrate} from '../tools/lab/beta/integrate.mjs';
import {installSupply} from '../tools/lab/beta/supply1500/install.mjs';
import {installProgressionUpgrade} from '../tools/lab/beta/progression-upgrade.mjs';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const local=p=>read('tools/lab/beta/'+p);
const sources=new Map();
await integrate(p=>read('dist/'+p),(p,s)=>sources.set(p,s),local);
sources.set('beta-portal.js',local('tutorial/training.js'));
const patch=(p,fn)=>sources.set(p,fn(sources.get(p)||''));
const one=(s,a,b)=>{
  assert.equal(s.split(a).length,2,a);
  return s.replace(a,()=>b);
};
await installSupply(patch,one);
await installProgressionUpgrade(patch,one);
const units=runInNewContext(read('dist/territos/captains.js')+';UNITS');
units.push(...runInNewContext(read('tools/monarch/monarch.js').split('})();')[0]+'})();MonarchRoster'));
tune(units,{snipers:true});
const unitById=id=>units.find(u=>u.id===id);
const teams=[...new Set(units.map(u=>u.faction))];
const FactionRegistry={active:()=>teams.map(id=>({id})),roster:id=>units.filter(u=>u.faction===id)};

function fixture(){
  const ctx={FactionRegistry,unitById,activeProfile:'first'};
  const api=runInNewContext([
    sources.get('territos/v17/season.js'),local('elite-growth.js'),sources.get('territos/v17/rewards.js'),
    local('campaign-missions.js'),local('progression/medals.js'),local('progression/player.js'),
    '({r:CampaignRewards,h:MissionHonors,g:EliteGrowth,p:ExpeditionProgress})'
  ].join('\n;'),ctx);
  const fresh=()=>api.r.normalize({faction:'union',stage:1,journal:{},growth:{}});
  const data=ctx.profileData=fresh();
  function match(f='union',n=1,id=f.replace('_','-')+'-'+n){
    const leader=api.r.starters[f][0];
    return {stageId:n,teams:[f,api.r.opponent(f,n)],matchMode:'campaign',winner:0,
      attempt:{id,version:api.r.version,seasonId:'s1',mode:'campaign',faction:f,stageId:n,captain:leader,leader,
        profile:'first',epoch:data.rewardBook.epoch,result:'win',round:15},
      missionStats:{origins:new Set([0,1,2]),resonance:new Set([0,1]),guard:3,predictions:1,
        convoy:2,sails:1,safe:3,front:3,rocks:1},
      richDeposits:[240,0],carrierMaxHP:800,carrierHP:[800,0],
      captains:[{side:0,eliteKills:2}],commanders:[{spent:true}]};
  }
  return {...api,ctx,data,match,fresh};
}

test('80 independent medals survive normalization and have zero effect on XP, gold, grants, access and receipts',()=>{
  const {h,r,data,match,fresh}=fixture();
  const control=fresh();
  for(const f of teams)for(let n=1;n<=20;n++){
    const m=match(f,n);
    assert.equal(h.qualified(m),true);
    assert.equal(r.medal(data,f,n),null);
    const normal=r.settle(control,m.attempt);
    const earned=r.settle(data,{...m.attempt,objectiveMet:h.qualified(m)});
    assert.deepEqual(earned,normal);
    assert.equal(r.medal(data,f,n),m.attempt.id);
    assert.equal(r.medalCount(data,f),n);
  }
  const restored=r.normalize(structuredClone(data));
  assert.equal(Object.keys(restored.rewardBook.medals).length,80);
  for(const f of teams){
    for(const start of [1,6,11,16])assert.equal(r.medalCount(restored,f,start,5),5);
    assert.equal(h.next(restored,f,1),null);
  }
  delete restored.rewardBook.medals;
  assert.deepEqual(structuredClone(restored),structuredClone(r.normalize(control)));
});

test('Each starting captain can grow after five deployed victories, or five rematches if left in reserve',()=>{
  for(const f of teams)for(const deployed of [true,false]){
    const {ctx,r,g,p,match,data}=fixture(),id=r.starters[f][0];
    const progress=[];
    for(let n=1;n<=20;n++){
      assert.equal(r.allowed(data,f,n),true);
      const m=ctx.state=match(f,n);
      if(!deployed||n>5)delete m.attempt.captain;
      const before=g.status(data,id).fragments;
      const receipt=r.settle(data,{...m.attempt,objectiveMet:false});
      assert.equal(r.medalCount(data,f),0);
      assert.equal(receipt.regionCaptain,n===5?id:undefined);
      assert.equal(g.status(data,id).fragments-before,(deployed&&n<=5?1:0)+(n===5?10:0));
      if(n<=5)progress.push(g.status(data,id).fragments);
      if(n!==5)continue;
      const html=p.summary(receipt);
      assert.ok(html.includes('data-grow="'+id+'"'));
      assert.equal((html.match(/조각 \+10/g)||[]).length,1);
      assert.equal(g.status(data,id).ready,deployed);
      const needed=deployed?0:5;
      if(needed)assert.match(html,/캡틴 출격 승리 5회/);
      for(let attempt=0;attempt<needed;attempt++){
        const again=match(f,5,'retry-'+attempt);
        assert.equal(r.settle(data,again.attempt).regionCaptain,undefined);
        assert.equal(g.status(data,id).ready,attempt===needed-1);
      }
      assert.ok(g.advance(data,unitById(id),1));
      assert.equal(g.status(data,id).level,2);
      assert.equal(g.status(data,id).fragments,0);
      assert.match(p.growthPath(data,id),/레어.*캡틴 출격 승리 30회/);
    }
    assert.deepEqual(progress,deployed?[1,2,3,4,15]:[0,0,0,0,10]);
  }
});

test('Supply comparisons show signed base stats from the selected and pinned units',()=>{
  const {p}=fixture();
  const a={name:'기준',hp:200,atk:20,rng:2,mov:3,cost:40};
  const b={name:'선택',hp:180,atk:30,rng:2,mov:2,cost:50};
  assert.match(p.compare(b,a),/기준 대비.*체력 -20.*공격 \+10.*사거리 0.*이동 -1.*비용 \+10/);
  assert.match(p.compare(a,b),/선택 대비.*체력 \+20.*공격 -10/);
});

test('failed objectives cannot be upgraded by resubmission, but a new repeat victory earns a permanent medal',()=>{
  const {h,r,match,data}=fixture();
  const m=match();
  m.richDeposits[0]=59;
  assert.equal(h.qualified(m),false);
  r.settle(data,{...m.attempt,objectiveMet:h.qualified(m)});
  r.settle(data,{...m.attempt,objectiveMet:true});
  assert.equal(r.done(data,'union',1),true);
  assert.equal(r.medal(data,'union',1),null);
  assert.equal(h.next(data,'union',2),1);
  const pending=JSON.parse(JSON.stringify({...m.attempt,id:'repeat',objectiveMet:true}));
  const reward=r.settle(data,pending);
  assert.equal(reward.first,false);
  assert.equal(reward.base,r.reward(1,'union').repeat);
  assert.ok(data.rewardBook.attempts.repeat.r1);
  const restored=r.normalize(structuredClone(data));
  const before=structuredClone(restored);
  assert.deepEqual(r.settle(restored,pending),reward);
  assert.deepEqual(structuredClone(restored),before);
  r.settle(restored,{...pending,id:'third'});
  assert.equal(r.medal(restored,'union',1),'repeat');
  assert.equal(r.medalCount(restored,'union'),1);
});

test('medals require the active owner, live campaign objective and matching epoch, side and stage',()=>{
  const {ctx,h,r,match,data}=fixture(),m=match();
  for(const props of [{winner:1},{winner:2},{rival:{}},{missionStats:null},{matchMode:'duel'},
    {matchMode:'tutorial'},{matchMode:'training-mock'},{stageId:2},{teams:['astra','monarch']}]){
    assert.equal(h.qualified({...m,...props}),false);
  }
  for(const props of [{profile:'other'},{epoch:'retired'},{test:true},{fragmentsOnly:true},{mode:'arena'}]){
    assert.equal(h.qualified({...m,attempt:{...m.attempt,...props}}),false);
  }
  ctx.activeProfile='second';
  assert.equal(h.qualified(m),false);
  ctx.activeProfile='first';
  data.master=true;
  assert.equal(h.qualified(m),false);
  data.master=false;
  for(const [index,props] of [{test:true},{fragmentsOnly:true},{mode:'arena'},{result:'draw'},
    {result:'loss'},{epoch:'retired'},{stageId:3},{objectiveMet:1}].entries()){
    r.settle(data,{...m.attempt,id:'excluded-'+index,objectiveMet:true,...props});
  }
  assert.equal(r.medalCount(data,'union'),0);
});

test('old clears stay cleared and medals cannot point to a stale, unpaid, wrong-stage or foreign receipt',()=>{
  const {r,match}=fixture();
  const old=r.normalize({faction:'union',stage:1,journal:{s1:{completed:[1,2,3,4,5],unlocked:[],read:[]}},growth:{}});
  assert.equal(r.done(old,'union',5),true);
  assert.equal(r.medalCount(old,'union'),0);
  const win=match().attempt;
  r.settle(old,{...win,objectiveMet:true});
  r.settle(old,{...win,id:'lost',stageId:2,result:'loss'});
  r.settle(old,{...win,id:'arena',stageId:3,mode:'arena'});
  r.settle(old,match('astra',1).attempt);
  Object.assign(old.rewardBook.medals,{'s1/union/2':'lost','s1/union/3':'arena',
    's1/union/4':'missing','s1/union/5':win.id,'s1/astra/1':win.id});
  const cleaned=r.normalize(structuredClone(old));
  assert.deepEqual({...cleaned.rewardBook.medals},{'s1/union/1':win.id});
  assert.equal(cleaned.rewardBook.first['s1/union/5'],'legacy');
});

test('each tip names a current squad member, growth guidance follows the first region and actual rarity',()=>{
  const {r,h,p,data,g,match}=fixture();
  for(const f of teams){
    const roster=r.starters[f].map(unitById);
    for(let n=1;n<=20;n++){
      const tip=h.tip(n,roster);
      assert.ok(roster.some(u=>tip.includes(u.name)));
      assert.doesNotMatch(tip,/undefined|NaN/);
    }
    assert.match(h.tip(1,roster.slice(0,4)),/1명/);
    assert.match(h.tip(2,roster),/인접 8칸/);
    assert.doesNotMatch(h.tip(6,roster),/공격 \d/);
  }
  assert.match(p.growthPath(data,'U01'),/15조각.*첫 지역/);
  assert.match(p.growthPath(data,'U01',11),/남은 작전 5회.*승급 가능/);
  for(let n=1;n<=5;n++)r.settle(data,match('union',n).attempt);
  assert.match(p.growthPath(data,'U01'),/커먼 → 언커먼.*조각 15개/);
  assert.ok(g.advance(data,unitById('U01'),1));
  assert.doesNotMatch(p.growthPath(data,'U01'),/첫 지역/);
});

test('interrupted settlement freezes objective success for the same account, ignores a new battle, and pays once',async()=>{
  const {ctx,match,data,fresh,r}=fixture(),other=fresh();
  const commander=sources.get('territos/commander.js');
  const section=(a,b)=>commander.slice(commander.indexOf(a),commander.indexOf(b,commander.indexOf(a)));
  const ledger=new Map();
  let offline=true;
  Object.assign(ctx,{
    PROFILE_DB:'test',state:null,sessionStorage:{getItem:key=>ledger.get(key),setItem:(key,row)=>ledger.set(key,row)},
    economicChange:async(name,epoch,mutate)=>!offline&&name===ctx.activeProfile&&epoch===ctx.profileData.rewardBook.epoch&&mutate(ctx.profileData)
  });
  const api=runInContext(section('const pendingKey=', 'const endBase=end;')+
    section('async function recoverSettlements(){','recoverSettlements();')+
    ';({settleMatch,recoverSettlements})',ctx);
  const m=match();
  await api.settleMatch(m);
  assert.ok(m.rewardFailed);
  assert.equal(r.medalCount(data,'union'),0);
  m.richDeposits[0]=0;ctx.state=match('astra',1);offline=false;
  ctx.activeProfile='second';ctx.profileData=other;
  await api.recoverSettlements();
  assert.equal(r.medalCount(other,'union'),0);
  assert.equal(r.medalCount(data,'union'),0);
  ctx.activeProfile='first';ctx.profileData=data;
  await api.recoverSettlements();
  assert.equal(r.medal(data,'union',1),m.attempt.id);
  const saved=structuredClone(data);
  await api.recoverSettlements();
  await api.settleMatch(m);
  assert.deepEqual(structuredClone(data),saved);
});
