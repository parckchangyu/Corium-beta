import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {design} from './reach.mjs';
import {readRoster} from '../sim.mjs';
const [root,dir,out]=process.argv.slice(2);
const roster=readRoster(root);
const spec={units:roster,seed:14251512,deckSize:5,stage:1,stageCount:20,factionIds:['union','black_comet','astra','monarch']};
const {balance}=JSON.parse(fs.readFileSync(path.join(root,'beta-build.json')));
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const data=[],counts={};
let total=0;
for(const f of walk(dir).filter(p=>p.endsWith('.json'))){
  const shard=JSON.parse(fs.readFileSync(f));
  assert.equal(shard.balance,balance);
  let n=0;
  for(const r of shard.data){
    const t=design(spec,r.i);
    assert.equal(t.focal.id,r.id);assert.equal(r.kind,t.kind);
    assert.equal(t.opponent,r.opponent);assert.equal(t.opening,r.opening);
    assert.equal(r.seed,t.qs[0].seed);assert.equal(r.policy,t.qs[0].policy);
    assert.deepEqual(t.arms,Object.keys(r.arms));
    assert(!data[r.i]);data[r.i]=r;
    for(const rows of Object.values(r.arms)){
      assert.equal(rows.length,2);
      for(const score of rows){
        assert.equal(score.length,8);assert(score.every(Number.isFinite));
        assert([0,.5,1].includes(score[0]));
        if(r.opening)assert.equal(score[3],1);
        n++;counts[r.kind]=(counts[r.kind]||0)+1;
      }
    }
  }
  assert.equal(n,shard.games);total+=n;
}
assert.equal(total,120000);
assert.deepEqual(counts,{factor:57600,runner:15600,arc:21600,anchor:3600,focus:21600});
assert.equal(data.length,18300);
for(let i=0;i<data.length;i++)assert(data[i]);
console.log(total,counts);
fs.writeFileSync(out,JSON.stringify({balance,total,counts,data}));
