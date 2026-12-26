import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext,Script} from 'node:vm';
import {integrate} from '../tools/lab/beta/integrate.mjs';
import {installSupply} from '../tools/lab/beta/supply1500/install.mjs';
import {installOnboarding} from '../tools/lab/beta/onboarding/install.mjs';
import {installProgressionUpgrade} from '../tools/lab/beta/progression-upgrade.mjs';
import {tune} from '../tools/monarch/balance.mjs';

const read=path=>readFileSync(path,'utf8');
const sources=new Map();
const one=(s,a,b)=>{assert.equal(s.split(a).length,2,a);return s.replace(a,()=>b)};
const patch=(path,fn)=>sources.set(path,fn(sources.get(path)||''));
await integrate(p=>read('dist/'+p),(p,s)=>sources.set(p,s),p=>read('tools/lab/beta/'+p));
await installSupply(patch,one);
await installOnboarding(patch,one);
patch('beta-portal.js',s=>s+'\n;'+read('tools/lab/beta/tutorial/training.js'));
await installProgressionUpgrade(patch,one);
for(const [file,source] of sources)if(file.endsWith('.js'))new Script(source,{filename:file});

const unitList=runInNewContext(read('dist/territos/captains.js')+';UNITS');
unitList.push(...runInNewContext(read('tools/monarch/monarch.js').split('})();')[0]+'})();MonarchRoster'));
tune(unitList);
const unitById=id=>unitList.find(u=>u.id===id);
const FactionRegistry={
  active:()=>[...new Set(unitList.map(u=>u.faction))].map(id=>({id})),
  get:id=>({id,n:id}),roster:id=>unitList.filter(u=>u.faction===id)
};
const commander=sources.get('territos/commander.js');
const section=(a,b)=>commander.slice(commander.indexOf(a),commander.indexOf(b,commander.indexOf(a)));
const {r,g,s,draw,choices,training,clean}=runInNewContext([
  sources.get('territos/v17/season.js'),sources.get('territos/v17/rewards.js'),
  section('const EliteGrowth=', 'function missionLog'),
  section('const Recruitment=', 'let supplyPending'), section('function drawPack', 'async function packOffer'),
  'Math.random=()=>0;',
  '({r:CampaignRewards,g:EliteGrowth,s:Supply,draw:drawPack,choices:Recruitment,training:TrainingStarters,clean:cleanExpedition})'
].join('\n;'),{FactionRegistry,unitById,UNITS:unitList});
const fresh=()=>r.normalize({faction:'union',stage:1,journal:{},growth:{}});
const pool=(d,f='union')=>s.pools(d).find(p=>p.id===f);
const award=(d,f,n,extra={})=>r.settle(d,{
  id:f.replace('_','-')+'-'+n,seasonId:'s1',mode:'campaign',faction:f,stageId:n,round:12,
  result:'win',leader:r.starters[f][0],captain:r.starters[f][0],version:r.version,epoch:d.rewardBook.epoch,...extra
});
test('Campaign distribution has distinct roles, dedicated captains, four reserved recruits per faction and unchanged drill seats',()=>{
  const d=fresh();
  for(const [f,role] of Object.entries({union:'수호',black_comet:'제어',astra:'지원',monarch:'돌격'})){
    const seats=r.starters[f];
    assert.equal(new Set(seats).size,5);
    assert.equal(seats.filter(id=>unitById(id).role===role).length,2);
    assert.equal(pool(d,f).units.length,16);
    const rewards=[5,10,15,20].flatMap(n=>r.reward(n,f).units);
    assert.equal(new Set([...seats,...rewards]).size,9);
    assert.ok(rewards.every(id=>!pool(d,f).units.some(u=>u.id===id)));
  }
  assert.equal(r.reward(5,'black_comet').units[0],'B09');
  assert.deepEqual([...training.union],['U01','U06','U10','U16','U17']);
  assert.match(sources.get('beta-portal.js'),/deck=TrainingStarters\[faction\]/);
  assert.equal(pool(d,'mixed').units.length,64);
});
test('First regional completion grants 10 once, independent of win shards, including after replay or another faction',()=>{
  const d=fresh();
  for(let i=1;i<=4;i++)award(d,'black_comet',i);
  assert.equal(g.status(d,'B06').fragments,4);
  const receipt=award(d,'black_comet',5);
  assert.equal(receipt.regionCaptain,'B06');
  assert.equal(receipt.members[0].id,'B09');
  assert.equal(g.status(d,'B06').fragments,15);
  assert.equal(d.credits,805);
  assert.equal(g.status(d,'B06').ready,true);
  const restored=r.normalize(structuredClone(d));
  assert.deepEqual(structuredClone(award(restored,'black_comet',5)),structuredClone(receipt));
  assert.equal(g.status(restored,'B06').fragments,15);
  assert.ok(g.advance(restored,unitById('B06'),1));
  assert.equal(g.status(restored,'B06').fragments,0);
  for(let i=11;i<=15;i++)award(restored,'astra',i);
  assert.equal(g.status(restored,'A17').fragments,5);
  award(restored,'black_comet',5,{id:'again'});
  assert.equal(g.status(restored,'B06').fragments,1);
});
test('Reserve captain receives only the first region grant. Master, arena, failures and drills cannot consume it',()=>{
  const d=fresh();
  for(const [i,extra] of [{test:true},{mode:'arena'},{fragmentsOnly:true},{result:'loss'}].entries())
    award(d,'union',5,{id:'noncampaign-'+i,...extra});
  assert.equal(r.hasRegion(d),false);
  for(let n=6;n<=10;n++)award(d,'monarch',n,{captain:null});
  assert.equal(g.status(d,'M06').fragments,10);
});
test('Each ten paid faction pulls yields a persistent selection. Concurrent stale selections cannot consume another ticket',()=>{
  const d=fresh();
  assert.equal(draw(d,pool(d),10),null);
  d.credits=5000;
  draw(d,pool(d,'mixed'),10);
  draw(d,pool(d),10,true);
  for(let i=0;i<9;i++)draw(d,pool(d),1);
  assert.equal(choices.status(d,'union').progress,9);
  assert.equal(choices.choose(d,'union','U03',1),null);
  draw(d,pool(d),1);draw(d,pool(d),10);
  const restored=r.normalize(structuredClone(d));
  assert.equal(choices.status(restored,'union').available,2);
  for(const id of ['U01','U02','B07'])assert.equal(choices.choose(restored,'union',id,1),null);
  assert.equal(choices.choose(restored,'union','U03',1).id,'U03');
  assert.equal(choices.choose(restored,'union','U05',1),null);
  assert.equal(choices.choose(restored,'union','U05',2).id,'U05');
  assert.equal(choices.status(restored,'union').available,0);
  assert.equal(restored.credits,1800);
  assert.equal(choices.status(restored,'black_comet').progress,0);
});
test('Migrating an existing account preserves original awards, presets, unlock flags and invested growth',()=>{
  const d=fresh();
  d.owned.black_comet=[...training.black_comet,'B07'];d.faction='black_comet';
  d.deck=[...training.black_comet];d.presets['black_comet|1']=[...d.deck];
  d.growth.B07={tier:1,level:3,fragments:7,invested:30};
  for(let n=1;n<=5;n++)d.rewardBook.first['s1/black_comet/'+n]='paid';
  const old=structuredClone(d);
  const data=r.normalize({...old,...clean({...old,progressVersion:3})});
  assert.deepEqual([...data.deck],old.deck);
  assert.deepEqual([...data.presets['black_comet|1']],old.deck);
  assert.ok(data.owned.black_comet.includes('B07')&&data.owned.black_comet.includes('B09'));
  assert.equal(g.status(data,'B07').rarity,'언커먼');
  assert.equal(g.status(data,'B07').invested,15);
  assert.equal(g.status(data,'B07').fragments,22);
  assert.equal(data.credits,350);
  assert.equal(award(data,'black_comet',5).first,false);
  assert.equal(g.status(data,'B06').fragments,1);
});
