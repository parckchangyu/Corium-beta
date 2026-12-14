// Current-build snapshot without a before/after comparison. Only simulation
// features and aggregate checks leave the lab. Never use player rows here.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {strategyPolicy,train,validPatterns} from '../../../supabase/functions/corium-beta/network.mjs';
import {engineSignature,readRoster} from '../sim.mjs';
const [root,build,training,validation]=process.argv.slice(2);
assert.match(build,/^\d+\.\d{3}$/);
const engine=engineSignature(root),units=readRoster(root);
const factions=[...new Set(units.map(u=>u.faction))];
assert.equal(factions.length,4);assert.equal(units.length,80);
const group=()=>({n:0,win:0,draw:0,rounds:0,ore:0,hull:0});
const stats={...group(),missions:Array.from({length:5},group),factions:{},matchups:{}};
const rows=[],strategies=[],seeds=new Set(),included=new Set();
for(const [split,file] of [['train',training],['holdout',validation]]){
  const source=JSON.parse(readFileSync(file));
  assert.equal(source.engine,engine);assert.equal(source.partition,split);
  assert.equal(source.opponent,'combined');
  assert.ok(source.rows.length&&source.rows.length%240===0);
  const byTeam={},maps=new Set();
  for(const [i,r] of source.rows.entries()){
    assert.ok(['win','loss','draw'].includes(r.outcome));
    assert.ok(r.teams.every(x=>factions.includes(x))&&r.teams[0]!==r.teams[1]);
    const [player,ai]=r.teams;
    assert.equal(r.leg,i%2);maps.add(r.stage);
    for(const [seat,deck] of r.decks.entries()){
      assert.equal(new Set(deck).size,5);
      for(const id of deck){
        assert.ok(units.some(u=>u.id===id&&u.faction===r.teams[seat]));included.add(id);
      }
    }
    if(i%2){
      const a=source.rows[i-1];
      for(const k of ['pair','stage','firstSide','sites','seed'])assert.deepEqual(a[k],r[k]);
      for(const k of ['teams','decks'])assert.deepEqual([...a[k]].reverse(),r[k]);
    }else{
      assert.ok(!seeds.has(r.seed));seeds.add(r.seed);
    }
    byTeam[ai]=(byTeam[ai]||0)+1;
    if(split==='holdout'){
      const duel=(stats.matchups[ai]??={})[player]??=group();
      for(const g of [stats,stats.missions[r.mission-1],stats.factions[ai]??=group(),duel]){
        g.n++;g.win+=Number(r.outcome==='loss');g.draw+=Number(r.outcome==='draw');
        g.rounds+=r.round;g.ore+=Number(r.reason==='ore-goal');g.hull+=Number(r.reason==='carrier-destroyed');
      }
    }
    if(r.outcome==='draw')continue;
    assert.ok(r.sample?.length===11&&r.sample.every(Number.isFinite));
    rows.push({x:r.sample,y:Number(r.outcome==='win'),split});
    if(split==='train'){
      assert.ok(validPatterns(r.patterns));
      strategies.push({zone:Math.floor((r.stage-1)/5),won:r.outcome==='loss',patterns:r.patterns});
    }
  }
  assert.equal(maps.size,20);
  for(const id of factions)assert.equal(byTeam[id],source.rows.length/4);
}
stats.roster=included.size;
stats.training=strategies.length;
for(let i=0;i<4;i++){
  const policy=strategyPolicy(strategies,[],i);
  assert.equal(policy.audit.lab,strategies.length);
  assert.ok(policy.weights.length===3&&policy.weights.every(r=>r.length===4&&r.every(Number.isFinite)));
}
const report=train(rows).report;
console.error({build,engine,training:report.lab,validation:report.labTest.count,units:stats.roster,ai:stats.win,factions:stats.factions});
console.log(JSON.stringify({kind:'simulation',build,data:{engine,stats,strategies,rows}}));
