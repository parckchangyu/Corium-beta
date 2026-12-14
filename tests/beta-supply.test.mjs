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

test('BETA supply keeps starters and owned elites, excludes story rewards and credits each duplicate once',async()=>{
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
  const [mixed,...teams]=Supply.pools();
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
  assert.equal(items.filter(i=>i.duplicate&&i.fragments===1).length,9);
  assert.equal(data.credits,0);
  assert.equal(drawPack(data,pack,1),null);
  assert.equal(g.status(data,u.id).fragments,9);
  assert.ok(g.advance(data,u,1));
  assert.ok(!g.advance(data,u,1));
  assert.equal(g.status(data,u.id).level,2);
  assert.equal(g.status(data,u.id).fragments,8);
  assert.ok(g.advance(data,u,2));
  assert.equal(g.status(api.cleanExpedition({...data,progressVersion:3}),u.id).fragments,6);
  data.growth[u.id]={tier:1,level:30,fragments:200};
  assert.ok(!g.advance(data,u,30));
  assert.equal(data.growth[u.id].fragments,200);
  const first=units.find(x=>x.id==='U01');
  assert.ok(!g.status(data,first.id).ready);
  data.credits=80;
  assert.equal(drawPack(data,{units:[first],unitCost:80},1)[0].fragments,1);
  assert.ok(g.status(data,first.id).ready);
  assert.equal(data.credits,0);
});
