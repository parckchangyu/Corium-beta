import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {strategyPolicy} from '../supabase/functions/corium-beta/network.mjs';
const text=f=>readFileSync(f,'utf8');
function load(){
  const units=runInNewContext(text('dist/territos/captains.js')+';UNITS');
  // An optional full v1.400 checkout exercises its actual preview roster.
  if(process.env.CORIUM_V1400){
    const dir=process.env.CORIUM_V1400;
    const next=runInNewContext(text(dir+'/dist/territos/captains.js')+';UNITS');
    const knights=runInNewContext(text(dir+'/tools/monarch/monarch.js').split('})();')[0]+'})();MonarchRoster');
    units.splice(0,units.length,...next,...knights);
  }
  const factions=[...new Set(units.map(u=>u.faction))];
  const ctx={unitById:id=>units.find(u=>u.id===id),FactionRegistry:{active:()=>factions.map(id=>({id})),roster:id=>units.filter(u=>u.faction===id)}};
  const rules=runInNewContext(text('tools/lab/beta/routes.js')+`
    const DECK_SIZE=5,SEASON_COUNT=20,missionNumber=n=>(n-1)%5+1,
      SQUAD_STARTERS=Object.fromEntries(FactionRegistry.active().map(f=>[f.id,SeasonRoutes[f.id].start]));
    `+text('tools/lab/beta/season-rewards.js')+';CampaignRewards',ctx);
  const d=()=>rules.normalize({faction:'union',stage:1,credits:350,journal:{},rewardBook:{version:rules.version}});
  return {rules,units,factions,d};
}
let serial=0;
function award(rules,data,faction,stageId,change={}){
  return rules.settle(data,{id:'run-'+ ++serial,faction,stageId,seasonId:'s1',epoch:data.rewardBook.epoch,
    version:rules.version,mode:'campaign',round:10,result:'win',...change});
}
test('independent regional starts, fleet-specific routes, five types, four exclusive joins per fleet',()=>{
  const {rules:r,units,factions,d}=load(),data=d();
  assert.equal(r.policy.size,units.length);
  for(const f of factions){
    assert.equal(new Set(data.owned[f].map(id=>units.find(u=>u.id===id).role)).size,5);
    const roster=units.filter(u=>u.faction===f);
    assert.deepEqual(['starter','campaign','pack'].map(t=>roster.filter(u=>r.policy.get(u.id).kind===t).length),[5,4,11]);
    for(const zone of [2,0,3,1]){
      const base=5*zone;
      assert.equal(r.allowed(data,f,base+1),true);
      assert.equal(award(r,data,f,base+2),null);
      for(let n=1;n<=5;n++){
        assert.notEqual(r.opponent(f,base+n),f);
        if(base+n>1)assert.notEqual(r.opponent(f,base+n),r.opponent(f,base+n-1));
        const a=award(r,data,f,base+n);
        assert.equal(a.first,true);assert.equal(a.members.length,n===5?1:0);
        if(n===5){
          const id=a.members[0].id;
          assert.equal(r.policy.get(id).kind,'campaign');assert.ok(data.owned[f].includes(id));
          assert.equal(award(r,data,f,base+n).members.length,0);
        }
        r.normalize(data);
      }
    }
    assert.equal(data.owned[f].length,9);
  }
  assert.equal(data.journal.s1.completed.length,20);
});
test('AI battles grant XP plus gold exactly once without advancing missions, including restore',()=>{
  const {rules:r,d}=load(),a=d();
  const result=(x={})=>award(r,a,'union',19,{mode:'arena',id:'match-1',...x});
  const win=result();assert.deepEqual([win.xp,win.total,win.level],[110,112,2]);
  r.normalize(a);assert.equal(result().xp,110);assert.equal(a.rewardBook.xp,110);
  assert.equal(a.credits,462);assert.deepEqual(Object.keys(a.rewardBook.first),[]);
  assert.equal(result({test:true}),null);
  assert.equal(result({result:'loss',round:2,id:'short'}).xp,0);
  assert.equal(result({result:'loss',round:4,id:'loss'}).xp,35);
  assert.equal(award(r,a,'union',1,{result:'loss'}).xp,10);
  assert.ok(!r.allowed(a,'union',2));
  assert.equal(result({epoch:'old'}),null);
  assert.equal(r.bonus(5),120);
});
test('legacy roster survives migration without leak to other factions, extra gold or repeated joins',()=>{
  const {rules:r}=load();
  const a=r.normalize({faction:'astra',stage:6,unlocked:6,credits:555,owned:{union:['U03']},journal:{s1:{completed:[1,2,3,4,5],read:[],unlocked:[]}},rewardBook:{version:1}});
  r.normalize(a);assert.equal(a.credits,555);assert.ok(a.owned.union.includes('U03'));
  assert.ok(r.done(a,'astra',5));assert.ok(!r.done(a,'union',5));assert.equal(award(r,a,'astra',5).first,false);
});
test('real behavior changes a LAB prior only when opted in, limits players and removes identities',()=>{
  const series=i=>Array.from({length:3},()=>[0,1,2,3].map(k=>+(k===i)*5));
  const trials=Array.from({length:24},(_,i)=>({zone:i%4,won:i%2,patterns:[series(0),series(1)]}));
  const live=Array.from({length:40},(_,i)=>({summary:{patterns:[series(2),series(3)]},status:'win',consent:true,stage:1,player:'player'+(i<39?1:2)}));
  const cold=strategyPolicy(trials,[],0),warm=strategyPolicy(trials,live,0);
  assert.equal(cold.source,'lab');assert.equal(warm.audit.players,2);assert.equal(warm.audit.human,9);
  assert.ok(warm.weights[0][2]>cold.weights[0][2]);
  assert.deepEqual(strategyPolicy(trials,live.map(r=>({...r,consent:false})),0),cold);
  assert.deepEqual(strategyPolicy(trials,live.map(r=>({...r,status:'left'})),0),cold);
  assert.ok(!JSON.stringify(warm).includes('player1'));
  for(const row of warm.weights)assert.ok(row.every(x=>x>0)&&Math.abs(row.reduce((s,v)=>s+v)-1)<1e-8);
});

test('BETA deck size and all four starter squads load without a browser registry in the LAB',async()=>{
  const {integrate}=await import('../tools/lab/beta/integrate.mjs');
  const output=new Map();
  await integrate(path=>text('dist/'+path),(path,s)=>output.set(path,s),path=>text('tools/lab/beta/'+path));
  const source=output.get('territos/v17/season.js');
  const model=runInNewContext(source+';JSON.stringify({size:DECK_SIZE,teams:SQUAD_STARTERS})');
  const {size,teams}=JSON.parse(model);
  assert.equal(size,5);
  assert.deepEqual(Object.keys(teams).sort(),['astra','black_comet','monarch','union']);
  assert.deepEqual(teams.monarch,['M02','M06','M13','M16','M20']);
  assert.ok(Object.values(teams).every(ids=>ids.length===size&&new Set(ids).size===size));
});

test('every campaign route shows three distinct rivals per region and no mirrors',()=>{
  const {rules:r}=load();
  const all=['union','black_comet','astra','monarch'];
  for(const team of all){
    const count=ids=>[...new Set(ids)].map(t=>ids.filter(id=>id===t).length).sort();
    const matches=Array.from({length:20},(_,i)=>r.opponent(team,i+1));
    assert.ok(matches.every((t,i)=>all.includes(t)&&t!==team&&t!==matches[i-1]));
    assert.deepEqual(count(matches),[6,7,7]);
    for(let i=0;i<20;i+=5)assert.deepEqual(count(matches.slice(i,i+5)),[1,2,2]);
  }
});
