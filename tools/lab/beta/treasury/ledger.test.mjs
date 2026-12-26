// Set CORIUM_PLAYER to re-run the same assertions on the packaged player.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {integrate} from '../integrate.mjs';
import {installSupply} from '../supply1500/install.mjs';
import {installOnboarding} from '../onboarding/install.mjs';
import {installProgressionUpgrade} from '../progression-upgrade.mjs';
import {installTreasury} from './install.mjs';

const root=process.env.CORIUM_PLAYER;
const sources=new Map();
const local=path=>readFileSync(new URL(path,import.meta.url),'utf8');
const read=name=>root?readFileSync(join(root,'territos',name),'utf8'):sources.get('territos/'+name);
if(!root){
  const one=(s,a,b)=>{assert.equal(s.split(a).length,2,a);return s.replace(a,()=>b)};
  const patch=(file,fn)=>sources.set(file,fn(sources.get(file)||''));
  await integrate(path=>local('../../../../dist/'+path),(path,s)=>sources.set(path,s),path=>local('../'+path));
  await installSupply(patch,one);
  await installOnboarding(patch,one);
  patch('beta-portal.js',s=>s+'\n;'+local('../tutorial/training.js'));
  await installProgressionUpgrade(patch,one);
  await installTreasury((file,fn)=>{
    if(['territos/commander.js','territos/v17/rewards.js'].includes(file))patch(file,fn);
  },one);
}
const commander=read('commander.js');
const section=(begin,end)=>commander.slice(commander.indexOf(begin),commander.indexOf(end,commander.indexOf(begin)));
const teams=['union','black_comet','astra','monarch'];
const roster=root?[read('captains.js'),read('factions/registry.js'),read('factions/abilities.js'),
  ...teams.map(f=>read('factions/'+f+'.js'))]:[
  local('../../../../dist/territos/captains.js'),
  local('../../../monarch/monarch.js').split('})();')[0]+'})();UNITS.push(...MonarchRoster)',
  'const FactionRegistry={active:()=>[...new Set(UNITS.map(u=>u.faction))].map(id=>({id})),roster:f=>UNITS.filter(u=>u.faction===f),get:id=>({id,n:id})}'
];
const {B,C,G,fetchUnit,supply,draw,recruitment}=runInNewContext([
  ...roster,
  'const unitById=id=>UNITS.find(u=>u.id===id)',
  read('v17/season.js'),read('v17/rewards.js'),
  section('const EliteGrowth=', 'function missionLog'),
  section('const Recruitment=', 'let supplyPending'),section('function drawPack','async function packOffer'),
  '({B:TreasuryBook,C:CampaignRewards,G:EliteGrowth,fetchUnit:unitById,supply:Supply,draw:drawPack,recruitment:Recruitment})'
].join('\n;'));
const fresh=()=>C.normalize({faction:'union',stage:1,journal:{},growth:{}});
const restore=d=>C.normalize(structuredClone(d));
function pay(d,extra={}){
  return C.settle(d,{version:C.version,mode:'campaign',stageId:1,seasonId:'s1',result:'win',
    id:'first',epoch:d.rewardBook.epoch,round:10,faction:'union',captain:'U01',...extra});
}

test('The first voucher is portable across four factions, excludes bosses and can be spent once',()=>{
  for(const team of teams){
    const d=fresh();
    const options=B.offers(d,team);
    assert.equal(options.length,3);
    for(const id of options){
      assert.equal(C.policy.get(id).kind,'pack');
      assert.equal(fetchUnit(id).faction,team);
    }
    assert.equal(B.choose(d,team,options[0]),null);
    assert.equal(B.wish(d,options[0],true),true);
    pay(d,{result:'loss',id:'loss'});
    pay(d,{mode:'arena',id:'arena'});
    pay(d,{fragmentsOnly:true,id:'master'});
    pay(d,{test:true,id:'test'});
    assert.equal(B.ready(d),false);
    pay(d);
    const before=JSON.stringify([d.credits,d.growth,d.deck,d.rewardBook.recruitment]);
    const boss=C.reward(5,team).units[0];
    assert.equal(B.choose(d,team,boss),null);
    const result=B.choose(d,team,options[0]);
    assert.ok(result.chosen);
    assert.equal(d.owned[team].length,6);
    assert.equal(d.rewardBook.treasury.wishes.length,0);
    const after=restore(d);
    assert.equal(B.choose(after,team,options[1]),null);
    assert.equal(B.ready(after),false);
    assert.equal(JSON.stringify([after.credits,after.growth,after.deck,after.rewardBook.recruitment]),before);
    for(const f of teams)assert.equal(B.offers(after,f).length,0);
  }
});

test('Legacy clears qualify. Concurrent roster changes cannot spend the voucher on a duplicate',()=>{
  const d=C.normalize({faction:'union',unlocked:2,stage:1,journal:{},growth:{}});
  assert.equal(B.ready(d),true);
  const [stale]=B.offers(d,'union');
  d.owned.union.push(stale);
  assert.equal(B.choose(d,'union',stale),null);
  assert.equal(B.ready(d),true);
  const others=B.offers(d,'union');
  assert.equal(others.length,3);
  assert.ok(!others.includes(stale));
  d.master=true;
  assert.equal(B.choose(d,'union',others[0]),null);
  assert.equal(B.wish(d,others[0],true),false);
});

test('Authorized ten-draw selection, ordinary drops and campaign awards retire fulfilled wishes',()=>{
  const d=fresh();
  for(const id of ['U02','U16','U12'])assert.ok(B.wish(d,id,true));
  const pool=supply.pools(d).find(p=>p.id==='union');
  recruitment.count(d,pool,10);
  assert.ok(recruitment.choose(d,'union','U16',1));
  const explicit={...pool,units:[fetchUnit('U12')]};
  draw(d,explicit,1,true);
  assert.ok(d.rewardBook.treasury.wishes.includes('U12'));
  draw(d,explicit,1,false);
  for(let n=1;n<=5;n++)pay(d,{id:'stage-'+n,stageId:n,participants:['U01']});
  assert.equal(d.rewardBook.treasury.wishes.length,0);
  assert.equal(recruitment.status(d,'union').progress,1);
  assert.ok(B.ready(d));
});

test('Each eligible win counts deployed units once, never a reserve, simulated, borrowed or foreign unit',()=>{
  let d=fresh();
  const participants=['U01','U01','U17','U16','A17'];
  for(const [id,opt] of Object.entries({lab:{test:true},stale:{epoch:'nope'},master:{fragmentsOnly:true},
    draw:{result:'draw'},loss:{result:'loss'}}))pay(d,{id,participants,...opt});
  assert.equal(Object.keys(d.rewardBook.treasury.wins).length,0);
  for(let i=1;i<=10;i++){
    const a={id:'sortie-'+i,mode:i%2?'arena':'campaign',participants};
    pay(d,a);d=restore(d);pay(d,a);
    assert.deepEqual({...d.rewardBook.treasury.wins},{U01:i,U17:i});
    assert.equal(B.unlocked(d,'U01'),0);
    assert.equal(B.unlocked(d,'U17'),0);
  }
  assert.deepEqual({...restore(d).rewardBook.treasury.finish},{});
  assert.equal(B.coating,undefined);
});

test('Collection milestones and squad sets are individually capped and checked inside each write',()=>{
  let d=fresh();
  assert.equal(B.claim(d,'union','union-8'),false);
  assert.equal(B.claim(d,'union','union-s0'),false);
  assert.equal(B.claim(d,'union','bogus'),false);
  const initial=d.credits;
  for(const f of teams){
    d.owned[f]=Array.from({length:20},(_,n)=>d.owned[f][0][0]+String(n+1).padStart(2,'0'));
    d.master=true;assert.equal(B.claim(d,f,f+'-8'),false);
    d.master=false;
    for(const r of B.rewards(d,f)){
      assert.equal(B.claim(d,f,r.key),r.gold);
      d=restore(d);
      assert.equal(B.claim(d,f,r.key),false);
    }
  }
  assert.equal(d.credits,initial+4*(40+60+80+120+20+20));
  assert.equal(d.rewardBook.treasury.paid.length,24);
});

test('Normalization constrains malformed and oversized payloads to known IDs, ownership and retired finishes',()=>{
  const d=fresh();
  d.rewardBook.treasury={paid:['bogus'],picked:'U02',wins:{fake:99,U16:20,U10:2,U17:7,U01:1e8},
    wishes:['U01','U02','U02','U16','fake'],finish:{U16:2,U10:1,U17:1,U01:3}};
  const b=restore(d).rewardBook.treasury;
  assert.deepEqual(structuredClone(b),{paid:[],picked:null,wins:{U10:2,U17:7,U01:999999},
    wishes:['U02','U16'],finish:{}});
});

test('A 25th win still records each deployed ally once and never changes its token',()=>{
  let d=fresh();
  for(const faction of teams){
    const [id,reserve]=d.owned[faction];
    const enemy=d.owned[teams.find(t=>t!==faction)][0];
    const squadIds=[d.owned[faction]];
    const captains=[{id,side:0},{id,side:0},{id:reserve,side:1},{id:enemy,side:0}];
    const participants=B.deployed({squadIds,captains});
    assert.deepEqual([...participants],[id]);
    for(let i=1;i<=25;i++){
      const attempt={id:id+'-award-'+i,faction,participants,mode:'arena',captain:id};
      assert.ok(pay(d,attempt));pay(d,attempt);
    }
    d=restore(d);
    assert.deepEqual({...B.mastery(d,id)},{wins:25,rarity:'커먼',rank:0,goal:'언커먼',remaining:0});
    assert.equal(d.rewardBook.treasury.wins[reserve],undefined);
  }
});

test('All 2,400 legacy progress states keep their total shards and migrate exactly once',()=>{
  const d=fresh();
  assert.deepEqual([...B.finishes],['커먼','언커먼','레어','에픽','레전더리','울트라','인피니티']);
  for(const f of teams){
    const prefix=d.owned[f][0][0];
    d.owned[f]=Array.from({length:20},(_,i)=>prefix+String(i+1).padStart(2,'0'));
    for(const id of d.owned[f]){
      const u=fetchUnit(id);
      let invested=0;
      for(let level=1;level<=30;level++){
        const rank=[1,2,4,8,13,20,30].findLastIndex(n=>n<=level);
        const raw={tier:1,level,fragments:17,invested};
        d.growth[id]=raw;
        const entry=G.status(d,id);
        assert.equal(entry.rank,rank);
        assert.equal(entry.invested,[0,15,45,120,235,435,810][rank]);
        assert.equal(entry.fragments+entry.invested,17+invested);
        assert.equal(B.unlocked(d,id),rank);
        const normalized=G.clean(raw);
        assert.deepEqual(G.clean(normalized),normalized);
        assert.equal(G.stats(u,entry).hp,u.hp);
        assert.ok(!G.change(d,u,entry.rarity,'promote'));
        if(rank>0)assert.ok(G.change(d,u,entry.rarity,'reset'));
        assert.equal(G.status(d,id).fragments,17+invested);
        invested+=15+5*Math.floor(level/5);
      }
      assert.equal(B.unlocked(d,id),0);
      assert.equal(G.status(d,id).promoted,true);
      d.rewardBook.treasury.finish[id]=2;
      const saved=restore(d);
      assert.equal(B.unlocked(saved,id),0);
      assert.equal(G.status(saved,id).fragments,827);
    }
  }
});

test('Unowned, invalid and stale growth entries cannot borrow a token finish',()=>{
  const d=fresh();
  for(const level of [0,-1,11.5,31,Infinity,'21',null]){
    d.growth.U01={level};
    assert.equal(B.unlocked(d,'U01'),0);
  }
  d.growth.U16={level:30};
  assert.equal(B.unlocked(d,'U16'),0);
  d.master=true;
  assert.equal(B.unlocked(d,'U16'),6);
  d.growth.U16={level:10,fragments:0};
  assert.equal(G.advance(d,fetchUnit('U16'),10),false);
  assert.equal(B.unlocked(d,'U16'),3);
});
