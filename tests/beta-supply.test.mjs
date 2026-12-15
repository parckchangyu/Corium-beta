import {tune} from '../tools/monarch/balance.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {integrate} from '../tools/lab/beta/integrate.mjs';
import {skillPaths} from '../tools/lab/beta/skill-symbols.mjs';
const read=p=>readFileSync(p,'utf8');

test('Every skill has its own glyph, including the four captain orders',()=>{
  const paths=Object.values(skillPaths);
  assert.equal(paths.length,51);
  assert.equal(new Set(paths).size,paths.length);
  assert.ok(paths.every(d=>d.startsWith('M')));
  const crate=readFileSync('tools/lab/beta/headquarters/supply-crate.webp');
  assert.equal(crate.toString('ascii',8,12),'WEBP');
  assert.equal(crate.readUInt32LE(4)+8,crate.length);
});

test('BETA supply keeps starters and owned elites, gates unearned story rewards and credits each duplicate once',async()=>{
  const built=new Map();
  await integrate(p=>read('dist/'+p),(p,s)=>built.set(p,s),p=>read('tools/lab/beta/'+p));
  const src=built.get('territos/commander.js');
  const part=(start,end)=>src.slice(src.indexOf(start),src.indexOf(end,src.indexOf(start)+1));
  const units=runInNewContext(read('dist/territos/captains.js')+';UNITS');
  units.push(...runInNewContext(read('tools/monarch/monarch.js').split('})();')[0]+'})();MonarchRoster'));
  const active=()=>[...new Set(units.map(u=>u.faction))].map(id=>({id}));
  const ctx={UNITS:units,unitById:id=>units.find(u=>u.id===id),FactionRegistry:{active,roster:id=>units.filter(u=>u.faction===id)}};
  const api=runInNewContext(read('tools/lab/beta/routes.js')+
    'const DECK_SIZE=5,SEASON_COUNT=20,missionNumber=n=>(n-1)%5+1,SQUAD_STARTERS=Object.fromEntries(FactionRegistry.active().map(f=>[f.id,SeasonRoutes[f.id].start]));'+
    built.get('territos/v17/rewards.js')+part('const EliteGrowth=', 'function missionLog')+
    part('const Supply=','let supplyPending')+part('function drawPack','async function packOffer')+
    ';({Supply,drawPack,EliteGrowth,cleanExpedition,CampaignRewards,SeasonRoutes})',ctx);
  const {Supply,drawPack,EliteGrowth:g,CampaignRewards:rules}=api;
  const data=rules.normalize({faction:'union',stage:1,credits:1200,journal:{},growth:{}});
  const [mixed,...teams]=Supply.pools(data);
  assert.equal(teams.length,4);
  assert.equal(mixed.units.length,64);
  assert.equal(new Set(mixed.units.map(u=>u.id)).size,64);
  for(const team of teams){
    const ids=team.units.map(u=>u.id),{start,boss}=api.SeasonRoutes[team.id];
    assert.equal(ids.length,16);
    assert.ok(start.every(id=>ids.includes(id))&&boss.every(id=>!ids.includes(id)));
    assert.ok(team.units.every(u=>u.faction===team.id));
  }
  const u=mixed.units.find(x=>rules.policy.get(x.id).kind==='pack');
  const pack={units:[u],unitCost:120};
  const items=drawPack(data,pack,10);
  assert.equal(items[0].duplicate,false);
  assert.equal(items.filter(i=>i.duplicate&&i.fragments===10).length,9);
  assert.equal(data.credits,0);
  assert.equal(drawPack(data,pack,1),null);
  assert.equal(g.status(data,u.id).fragments,90);
  assert.ok(g.advance(data,u,1));
  assert.ok(!g.advance(data,u,1));
  assert.equal(g.status(data,u.id).level,2);
  assert.equal(g.status(data,u.id).fragments,75);
  assert.ok(g.advance(data,u,2));
  assert.equal(g.status(api.cleanExpedition({...data,progressVersion:3}),u.id).fragments,60);
  data.growth[u.id]={tier:1,level:30,fragments:200};
  assert.ok(!g.advance(data,u,30));
  assert.equal(data.growth[u.id].fragments,200);
  const first=units.find(x=>x.id==='U01');
  assert.ok(!g.status(data,first.id).ready);
  data.credits=80;
  assert.equal(drawPack(data,{units:[first],unitCost:80},1)[0].fragments,10);
  assert.ok(!g.status(data,first.id).ready);
  assert.equal(data.credits,0);
  const attempt={id:'one',epoch:data.rewardBook.epoch,mode:'campaign',faction:'union',captain:'U01',
    version:rules.version,stageId:1,result:'win',seasonId:'s1',round:12};
  const play=(id,opts={})=>rules.settle(data,{...attempt,id,...opts});
  assert.equal(play('one').captain,'U01');
  assert.equal(g.status(data,first.id).fragments,11);
  rules.normalize(data);
  assert.equal(play('one').captain,'U01');
  play('noCaptain',{captain:null});play('other',{captain:'M02'});
  play('loss',{result:'loss'});play('tie',{result:'draw',mode:'arena'});
  play('test',{test:true});play('quit',{result:'left'});
  assert.equal(g.status(data,first.id).fragments,11);
  assert.equal(play('arena',{mode:'arena'}).captain,'U01');
  for(let n=2;n<=4;n++)play('stage-'+n,{stageId:n});
  assert.equal(g.status(data,first.id).fragments,15);
  assert.ok(g.advance(data,first,1));
  assert.equal(g.status(data,first.id).fragments,0);
  const boss=api.SeasonRoutes.union.boss[0];
  play('stage-5',{stageId:5,captain:null});
  assert.equal(g.status(data,boss).fragments,0);
  const [pool,team]=Supply.pools(data);
  assert.equal(pool.units.length,65);assert.equal(team.units.length,17);
  assert.ok([pool,team].every(p=>p.units.some(u=>u.id===boss)));
  const repeat=drawPack(data,{units:[ctx.unitById(boss)],unitCost:80},1);
  assert.equal(repeat[0].fragments,10);
  assert.equal(g.status(data,boss).fragments,10);
});

test('80 elite progressions, cap bonus, promotion, refunds, stale clicks and account isolation',()=>{
  const units=runInNewContext(read('dist/territos/captains.js')+';UNITS');
  units.push(...runInNewContext(read('tools/monarch/monarch.js').split('})();')[0]+'})();MonarchRoster'));
  tune(units);
  const unitById=id=>units.find(u=>u.id===id);
  const growth=runInNewContext(read('tools/lab/beta/elite-growth.js')+';EliteGrowth',{unitById});
  assert.equal(units.length,80);
  for(const unit of units){
    const {id,faction}=unit,base=JSON.stringify(unit);
    const d={growth:{},owned:{[faction]:[]}};
    growth.credit(d,id,810);
    assert.equal(growth.advance(d,unit,1),false);
    d.owned[faction].push(id);
    assert.equal(growth.change(d,unit,1,'promote'),false);
    for(let level=1;level<=30;level++){
      const g=growth.status(d,id),steps=level===30?30:level-1,out=growth.stats(unit,g);
      assert.equal(g.level,level);
      assert.equal(out.hp,Math.round(unit.hp*(100+steps)/100));
      assert.equal(out.atk,Math.round(unit.atk*(100+steps)/100));
      assert.ok(Math.abs(out.defense-unit.defense-steps/1000)<1e-9);
      for(const k of ['cost','mov','spd','rng','activeSkills','personalPassives'])assert.equal(out[k],unit[k]);
      if(level<30){
        assert.equal(g.cost,[15,20,25,30,35,40][Math.floor(level/5)]);
        assert.equal(growth.advance(d,unit,level),true);
        assert.equal(growth.advance(d,unit,level),false);
      }else assert.equal(g.cost,null);
    }
    assert.equal(d.growth[id].fragments,0);
    assert.ok(growth.change(d,unit,30,'promote'));
    assert.ok(!growth.change(d,unit,30,'promote'));
    const snapshot=growth.squad(d,[id])[id];
    if(id==='U01')assert.deepEqual([snapshot.hp,snapshot.atk,snapshot.defense],[572,111,.34]);
    growth.credit(d,id,10);
    assert.equal(growth.advance(d,unit,30),false);
    assert.ok(growth.change(d,unit,30,'reset'));
    assert.equal(growth.change(d,unit,30,'reset'),false);
    assert.equal(d.growth[id].fragments,820);
    assert.equal(growth.squad(d,[id])[id].hp,unit.hp);
    assert.ok(snapshot.promoted&&d.growth[id].promoted);
    assert.ok(snapshot.hp>unit.hp);
    assert.equal(JSON.stringify(unit),base);
    d.growth[id]={tier:1,level:5,fragments:22};
    assert.ok(growth.advance(d,unit,5));
    assert.ok(growth.change(d,unit,6,'reset'));
    assert.equal(d.growth[id].fragments,32);
  }
});

test('Master supply and deployed captain wins persist only fragments in the account',async()=>{
  const built=new Map();
  await integrate(p=>read('dist/'+p),(p,s)=>built.set(p,s),p=>read('tools/lab/beta/'+p));
  const units=runInNewContext(read('dist/territos/captains.js')+';UNITS').filter(u=>u.faction==='union');
  const storage=()=>{
    const values=new Map();
    return {getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
  };
  const ctx={assert,legacyMissions:[1],UNITS:units,unitById:id=>units.find(u=>u.id===id),
    FactionRegistry:{active:()=>[{id:'union'}],roster:()=>units},localStorage:storage(),sessionStorage:storage(),
    document:{getElementById:()=>null,querySelector:()=>null},previousProgress:()=>null,
    setTimeout:fn=>fn(),Feedback:{reduced:()=>true,confirm(){}},uiSound(){},end(){},menu:'home',
    crypto:{randomUUID:()=>String(++serial)}};
  let serial=0;
  await runInNewContext(read('tools/lab/beta/routes.js')+`
    const SEASON_COUNT=20,DECK_SIZE=5,missionNumber=n=>(n-1)%5+1,SQUAD_STARTERS={union:SeasonRoutes.union.start};
    let state=null;
    function start(s){
      state={matchMode:s.mode,teams:['union'],stageId:stage,round:8,winner:0,carrierHP:[800,0],
        commanders:[{id:deck[0],deployed:true}]};
    }
  `+built.get('territos/v17/rewards.js')+built.get('territos/commander.js')+`
  ;(async()=>{
    profileBaseline.master=profileData.master=true;
    const balance=()=>JSON.stringify([profileData.credits,profileData.owned,profileData.rewardBook.first,
      profileData.rewardBook.xp,profileData.journal]);
    const original=balance(),count=id=>EliteGrowth.status(profileData,id).fragments;
    const pick=id=>{Math.random=()=>Supply.pools()[0].units.findIndex(u=>u.id===id)/Supply.pools()[0].units.length};
    pick('U01');await packOffer('mixed',1);assert.equal(count('U01'),10);
    pick('U03');await packOffer('mixed',10);assert.equal(count('U03'),90);
    assert.equal(balance(),original);
    stage=5;deck[0]='U02';
    const match=async(opts={},winner=0,deployed=true)=>{
      start({mode:'campaign',...opts});
      state.winner=winner;state.commanders[0].deployed=deployed;
      await settleMatch(state);
    };
    await match();
    assert.ok(state.receipt.fragmentsOnly);
    const replay={...state.attempt,result:'win',captain:'U02'};
    await payAttempt(replay);
    assert.equal(count('U02'),1);
    await match({rival:{}});assert.equal(count('U02'),2);
    await match({},1);await match({},2);await match({},0,false);
    for(const opts of [{test:true},{tacticalStudy:true},{openingFunds:20},{economy:{}},{mode:'duel'}])await match(opts);
    assert.equal(count('U02'),2);
    assert.equal(Object.keys(profileData.rewardBook.attempts).length,2);
    assert.equal(balance(),original);
    const unit=unitById('U03');
    assert.ok(await economicChange(activeProfile,profileData.rewardBook.epoch,
      data=>EliteGrowth.change(data,unit,1,'up',profileData.master)));
    loadProfile(activeProfile);
    assert.equal(profileData.master,false);
    assert.equal(balance(),original);
    assert.equal(count('U01'),10);assert.equal(count('U02'),2);assert.equal(count('U03'),75);
    assert.equal(profileData.growth.U03.level,2);
    assert.ok(!EliteGrowth.advance(profileData,unit,2));
    await payAttempt(replay);assert.equal(count('U02'),2);
  })()`,ctx);
});
