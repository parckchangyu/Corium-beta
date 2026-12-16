// Merge shared blocks only after the installed engine, both policies, the
// mirrored schedule, all twenty stage counts and deck coverage are checked.
import fs from 'node:fs';
import path from 'node:path';
import {strict as assert} from 'node:assert';
import {gzipSync,gunzipSync} from 'node:zlib';
import {seed,revision,source,page,engine,version} from './pinned.mjs';
import {scheduled} from './schedule.mjs';
import {readRoster,engineSignature} from '../sim.mjs';
const [root,dir,out]=process.argv.slice(2);
assert.equal(engineSignature(root),engine);
const units=readRoster(root),spec={units,seed,deckSize:5,stageCount:20,factionIds:['union','black_comet','astra','monarch']};
const count=125000,shards=114,lines=Array(count),all=fs.readdirSync(dir,{recursive:true}).filter(file=>file.endsWith('.gz')||file.endsWith('.json'));
const files=new Map(all.map(file=>[path.basename(file),path.join(dir,file)]));
assert.equal(files.size,5*shards);assert.equal(files.size,all.length);
const decks=[new Set(),new Set()],opps=[new Set(),new Set()],stages=Array.from({length:20},()=>[0,0]),ai=[0,0];
let timeouts=0;
for(let i=0;i<shards;i++){
  const m=JSON.parse(fs.readFileSync(files.get('manifest-'+i+'.json')));
  const start=Math.floor(i*count/shards),end=Math.floor((i+1)*count/shards);
  assert.deepEqual(m,{source,page,engine,version,seed,balance:revision,count,shard:i,shards,n:4,start,end,games:(end-start)*8});
  for(let j=0;j<4;j++){
    const f=files.get('rows-'+i+'-'+j+'.gz');
    let k=start+j;
    for(const line of gunzipSync(fs.readFileSync(f)).toString().split('\n')){
      const row=JSON.parse(line);
      assert(k<end&&row[0]===k&&row.length===15&&!lines[k]);
      const q=scheduled(spec,k,0,0),t=Number(q.studyOpening);
      assert.deepEqual(row.slice(0,7),[k,q.seed,q.sites[0],q.firstSide,q.policy,...q.decks]);
      if(q.policy==='campaign-ai')ai[t]++;
      for(let side=0;side<2;side++){
        const ids=q.decks[side];
        assert.equal(new Set(ids).size,5);
        const key=ids.slice(0,t?3:5).sort().join('+');
        decks[t].add(key);opps[t].add(key+'/'+q.teams[1-side]);
      }
      for(let leg=0;leg<8;leg++){
        const a=row[7+leg];
        assert(a.length===17&&a.every((x,idx)=>idx===1?typeof x==='string':Number.isFinite(x)));
        assert([0,1,2].includes(a[0])&&a[2]>=1&&a[3]>=1);
        if(t)assert((a[4]&7)===7&&(a[9]&7)===7);
        timeouts+=a[16];
        stages[Math.floor(leg/2)*5+k%5][t]++;
      }
      lines[k]=line;k+=4;
    }
    assert(k>=end&&k<end+4);
  }
}
assert.equal(lines.filter(Boolean).length,count);
assert(stages.every(([a,b])=>a===46512&&b===3488));
assert.deepEqual(decks.map(t=>t.size),[62016,4560]);
assert.deepEqual(opps.map(t=>t.size),[186048,13680]);
assert.deepEqual(ai,[58140,4360]);
fs.mkdirSync(out,{recursive:true});
const receipt={source,page,engine,version,balance:revision,seed,count,shards,games:8*count,stages,ai,timeouts,decks:decks.map(t=>t.size),vs:opps.map(t=>t.size)};
console.log(receipt);
fs.writeFileSync(path.join(out,'meta.json'),JSON.stringify(receipt));
fs.writeFileSync(path.join(out,'matches.jsonl.gz'),gzipSync(lines.join('\n')+'\n',{level:7}));
