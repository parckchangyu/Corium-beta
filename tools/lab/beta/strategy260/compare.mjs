// Reuse the baseline from the initial run; never count the exploratory
// candidate in the final comparison. Each scenario was played in both
// planning orders. Only per-build moments remain in the archived summaries.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import assert from 'node:assert/strict';

const [firstFile,replayFile,player,dest]=process.argv.slice(2);
const first=JSON.parse(readFileSync(firstFile,'utf8')),final=JSON.parse(readFileSync(replayFile,'utf8'));
const before=first.before,after=final.after,teams=['union','black_comet','astra','monarch'];
assert(!first.replay&&first.differences&&final.replay&&!final.before);
assert.equal(final.played,500000);
for(const part of [first,final]){
  assert.equal(part.shard,null);assert.equal(part.shards,50);assert.equal(part.count,1000000);
  assert.equal(part.digest[0],'ccc1648fdfcda75807c764c8c86fa804843fda3baced979978d0a50c8c21df53');
}
const source=readFileSync(join(player,'campaign-study.js'),'utf8');
assert(source.includes('"engineVersion":"1.742"'));
const shell=readFileSync(join(player,'territos/v17/shell.js'),'utf8');
const start=shell.indexOf('const CampaignMissions='),stop=shell.indexOf('function launchCampaign()',start);
assert(start>=0&&stop>start);
const candidate=source.replace('"engineVersion":"1.742"','"engineVersion":"1.692"')+'\n;'+shell.slice(start,stop);
assert.equal(createHash('sha256').update(candidate).digest('hex'),final.digest[1]);

for(const table of [before,after]){
  const units=Object.keys(table).filter(k=>k.startsWith('unit/'));
  assert.equal(units.length,80);
  for(const [kind,n] of [['campaign',400000],['equal',100000]]){
    const row=id=>table[kind+'/'+id];
    assert.equal(row('all').n,n);
    for(const seat of [0,1])assert.equal(row('first'+seat).n,n/2);
    for(const k of ['n','w','d','hw','hl','ore','spent','earned','free','paid']){
      const all=row('all')[k];
      assert.equal(row('first0')[k]+row('first1')[k],all);
      for(const [group,count] of [['stage',20],['site',4]]){
        const parts=Array.from({length:count},(_,i)=>row(group+(group==='stage'?i+1:i)));
        assert.equal(parts.reduce((s,g)=>s+g[k],0),all);
      }
      for(const f of teams){
        assert.equal(row(f+'/order0')[k]+row(f+'/order1')[k],row(f)[k]);
        const other=teams.filter(t=>t!==f);
        assert.equal(other.reduce((s,t)=>s+row(f+'-'+t)[k],0),row(f)[k]);
      }
    }
  }
  for(const [i,f] of teams.entries()){
    for(let j=1;j<=20;j++)assert.equal(table['campaign/'+f+'/'+j].n,5000);
    const items=units.filter(k=>k.startsWith('unit/'+'UBAM'[i])).map(k=>table[k]);
    const group=table['equal/'+f];
    assert.equal(items.length,20);assert.equal(group.n,50000);
    assert.equal(items.reduce((n,u)=>n+u.offers,0),5*group.n);
    assert.equal(items.reduce((n,u)=>n+u.pickWins,0),5*group.w);
  }
}
function error(g){
  const n=g.n/2;
  return 50*Math.sqrt(Math.max(0,g.squares-g.w*g.w/n)/(n*(n-1)));
}
const intervals={};
for(const kind of ['campaign','equal'])for(const group of ['all',...teams]){
  const key=kind+'/'+group,a=before[key],b=after[key];
  // Cauchy-Schwarz upper bound on the standard error of the difference.
  // Do not reuse the covariance of the discarded policy experiment.
  const delta=100*(b.w/b.n-a.w/a.n),margin=1.96*(error(a)+error(b));
  intervals[key]=[delta,delta-margin,delta+margin];
}
writeFileSync(dest,JSON.stringify({count:1000000,shard:null,shards:50,digest:final.digest,before,after,intervals}));
console.log('Validated BETA 1.742',intervals);
