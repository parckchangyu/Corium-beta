// Usage: node tools/lab/campaign-report.mjs VERSION BASE_TRAIN NEW_TRAIN BASE_HOLDOUT NEW_HOLDOUT > private.json
import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {train} from '../../supabase/functions/corium-beta/network.mjs';
import {seeded} from './sim.mjs';
const build=process.argv[2];
const [base,candidate,checkBase,check]=process.argv.slice(3).map(f=>JSON.parse(readFileSync(f)));
assert.equal(base.inputs,candidate.inputs);
assert.equal(checkBase.inputs,check.inputs);
assert.equal(base.engine,checkBase.engine);
assert.equal(check.engine,candidate.engine);
assert.equal(check.partition,'holdout');
assert.equal(candidate.partition,'train');
assert.notEqual(check.inputs,candidate.inputs);
const rows=[],strategies=[];
const groups={};
for(const [a,b] of [[base,candidate],[checkBase,check]]){
  assert.equal(a.rows.length,b.rows.length);
  for(const [i,r] of b.rows.entries()){
    if(b.partition==='train'&&r.patterns&&['win','loss'].includes(r.outcome))strategies.push({zone:Math.floor((r.stage-1)/5),won:r.outcome==='loss',patterns:r.patterns});
    const old=a.rows[i];
    for(const key of ['seed','pair','leg','stage','teams','sites','firstSide','decks'])assert.deepEqual(r[key],old[key]);
    const keys=[b.partition,b.partition+'/stage/'+r.mission,b.partition+'/map/'+r.stage,
      b.partition+'/AI/'+r.teams[1],b.partition+'/first/'+r.firstSide,b.partition+'/dock/'+r.sites[1],
      b.partition+'/match/'+r.teams.join('-'),b.partition+'/boss/'+Number(r.boss)];
    for(const key of keys){
      const g=groups[key]??={n:0,win:0,before:0,draw:0,timeout:0,error:0,ore:0,hull:0,pairs:{}};
      g.n++;g.win+=Number(r.outcome==='loss');g.before+=Number(old.outcome==='loss');
      if(['draw','error','timeout'].includes(r.outcome))g[r.outcome]++;
      g.ore+=Number(r.reason==='ore-goal');g.hull+=Number(r.reason==='carrier-destroyed');
      if(!g.pairs[r.pair])g.pairs[r.pair]=[];
      g.pairs[r.pair].push(Number(r.outcome==='loss')-Number(old.outcome==='loss'));
    }
    if(['win','loss'].includes(r.outcome)&&r.sample?.length===11&&r.sample.every(Number.isFinite))
      rows.push({x:r.sample,y:Number(r.outcome==='win'),split:b.partition});
  }
}
for(const g of Object.values(groups)){
  const pairs=Object.values(g.pairs);delete g.pairs;
  if(pairs.every(p=>p.length===2)){
    const rng=seeded(2109),values=pairs.map(p=>(p[0]+p[1])/2);
    const draws=Array.from({length:2000},()=>values.reduce(sum=>sum+values[Math.floor(rng()*values.length)],0)/values.length).sort((a,b)=>a-b);
    g.delta95=[draws[49],draws[1949]];
  }
}
const stats={...groups.holdout,missions:[1,2,3,4,5].map(n=>groups['holdout/stage/'+n])};
const result={build,kind:'simulation',data:{rows,strategies,stats,engine:check.engine,groups}};
console.error(JSON.stringify({stats,network:train(rows).report},null,2));
console.log(JSON.stringify(result));
