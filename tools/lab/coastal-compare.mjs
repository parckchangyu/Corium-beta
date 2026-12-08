// Exact paired comparison of the previous and current one-million-match samples.
import {readFileSync,readdirSync,mkdirSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import {gunzipSync} from 'node:zlib';
const [beforeDir,afterDir,out]=process.argv.slice(2);
const PAIRS=500000,SHARDS=200,TOTAL=PAIRS*2;
const oldSource='83b87ce3bde65bc9ccae0c527de3532d55650e3e';
const oldBalance='a19f7d1a6b28c9d44f0dfc53881d6db69fe5231c2daaec659b138090b874a667';
const newSource='085dc2c0e705f3176b166f79f9835a187ef2e27e';
const newBalance='3ee67c68b8cf0439489a1f31c22c8146e5d3bb2a7ca5719072dbbe178cc0a279';
const targetPrices={B12:[225,210],B14:[225,245],A14:[195,185]};
const targets=Object.keys(targetPrices);
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
check(beforeDir&&afterDir&&out,'Usage: coastal-compare.mjs BEFORE AFTER OUT');
function walk(dir){return readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name)])}
function index(dir,source,balance){
  const files=walk(dir),manifests=new Map(),raw=new Map();
  for(const f of files){
    const m=/manifest-(\d+)\.json$/.exec(f),r=/matches-(\d+)\.jsonl\.gz$/.exec(f);
    if(m){const i=Number(m[1]);check(!manifests.has(i),'Duplicate manifest '+i);manifests.set(i,JSON.parse(readFileSync(f,'utf8')))}
    if(r){const i=Number(r[1]);check(!raw.has(i),'Duplicate match file '+i);raw.set(i,f)}
  }
  check(manifests.size===SHARDS&&raw.size===SHARDS,'Incomplete run '+source);
  const engines=new Set();
  for(let i=0;i<SHARDS;i++){
    const m=manifests.get(i),start=Math.floor(PAIRS*i/SHARDS),end=Math.floor(PAIRS*(i+1)/SHARDS);
    check(m&&raw.has(i)&&m.source===source&&m.balance===balance&&m.pairs===PAIRS&&m.shard===i&&m.shards===SHARDS&&m.start===start&&m.end===end&&m.games===2*(end-start)&&typeof m.engine==='string','Bad manifest '+source+'/'+i);
    engines.add(m.engine);
  }
  check(engines.size===1,'Engine drift '+source);
  return {raw,manifests,engine:[...engines][0]};
}
function readShard(set,i){
  const m=set.manifests.get(i),rows=new Map();
  for(const line of gunzipSync(readFileSync(set.raw.get(i))).toString('utf8').trim().split('\n')){
    if(!line)continue;
    const r=JSON.parse(line),key=r.pair*2+r.leg;
    check(Number.isInteger(r.pair)&&r.pair>=m.start&&r.pair<m.end&&(r.leg===0||r.leg===1)&&!rows.has(key),'Invalid match key '+key);
    check(r.stage===1&&JSON.stringify(r.sites)==='[0,2]'&&[0,1,null].includes(r.winner)&&r.commandWindows&&(!r.commandWindows.completed||r.commandWindows.minSeconds===30&&r.commandWindows.maxSeconds===30),'Invalid fixed condition '+key);
    rows.set(key,r);
  }
  check(rows.size===m.games,'Missing matches '+i);return rows;
}
const before=index(beforeDir,oldSource,oldBalance),after=index(afterDir,newSource,newBalance);
const score=(r,s)=>r.winner===null?.5:r.winner===s?1:0;
function add(m,k,a,b){
  const g=m[k]??={n:0,before:0,after:0,improved:0,worsened:0,unchanged:0};
  g.n++;g.before+=a;g.after+=b;g[a<b?'improved':a>b?'worsened':'unchanged']++;
}
function countUnit(r,side,id){
  const us=(r.units||[]).filter(u=>!u.boss&&u.side===side&&u.id===id);
  return {deployments:us.length,crewKills:us.reduce((n,u)=>n+(u.crew||0),0),eliteKills:us.reduce((n,u)=>n+(u.elites||0),0),damage:us.reduce((n,u)=>n+(u.dealt||0),0)};
}
const faction={},strategies={},strategyMatchups={},unitInclusion={},targetInclusion={},targetPerformance={},exposure={},squads={},pairs={},endReasons={};
let matches=0,winnerChanges=0,noTargetMatches=0,noTargetChanges=0,otherMatches=0,otherChanges=0,beforeSeconds=0,afterSeconds=0,beforeRounds=0,afterRounds=0;
for(let i=0;i<SHARDS;i++){
  const a=readShard(before,i),b=readShard(after,i);
  for(const [key,x] of a){
    const y=b.get(key);check(y,'Missing paired result '+key);
    for(const field of ['pair','leg','seed','stage','sites','teams','decks','strategies'])check(JSON.stringify(x[field])===JSON.stringify(y[field]),'Scenario mismatch '+field+'/'+key);
    matches++;const changed=x.winner!==y.winner;winnerChanges+=+changed;
    beforeSeconds+=x.seconds;afterSeconds+=y.seconds;beforeRounds+=x.round;afterRounds+=y.round;
    const reason=x.reason+' -> '+y.reason;endReasons[reason]=(endReasons[reason]||0)+1;
    const included=targets.filter(id=>x.decks.some(d=>d.includes(id)));
    const ex=exposure[included.join('+')||'none']??={n:0,winnerChanges:0};ex.n++;ex.winnerChanges+=+changed;
    if(included.length){otherMatches++;otherChanges+=+changed}else{noTargetMatches++;noTargetChanges+=+changed}
    const cross=x.teams[0]!==x.teams[1];
    for(let s=0;s<2;s++){
      const t=x.teams[s],str=x.strategies[s],d=x.decks[s],u=score(x,s),v=score(y,s);
      if(cross){
        add(faction,t,u,v);add(strategies,str,u,v);
        add(strategyMatchups,t+'|'+str+' vs '+x.teams[1-s]+'|'+x.strategies[1-s],u,v);
        for(const id of d)add(unitInclusion,id,u,v);
      }
      const ds=d.slice().sort();add(squads,ds.join('+'),u,v);
      for(let j=0;j<ds.length;j++)for(let k=j+1;k<ds.length;k++)add(pairs,ds[j]+'+'+ds[k],u,v);
      for(const id of targets)if(d.includes(id)){
        add(targetInclusion,(cross?'cross':'mirror')+'|'+id,u,v);
        const p=targetPerformance[id]??={deckAppearances:0,before:{deployments:0,crewKills:0,eliteKills:0,damage:0},after:{deployments:0,crewKills:0,eliteKills:0,damage:0}};
        p.deckAppearances++;
        const bx=countUnit(x,s,id),ay=countUnit(y,s,id);
        for(const k of Object.keys(bx)){p.before[k]+=bx[k];p.after[k]+=ay[k]}
      }
    }
  }
}
check(matches===TOTAL,'Incomplete paired comparison');
const summary={matches,winnerChanges,noTargetMatches,noTargetChanges,otherMatches,otherChanges,baseline:{source:oldSource,balance:oldBalance,engine:before.engine,meanSeconds:beforeSeconds/matches,meanRounds:beforeRounds/matches},candidate:{source:newSource,balance:newBalance,engine:after.engine,meanSeconds:afterSeconds/matches,meanRounds:afterRounds/matches},targetPrices,exposure,endReasons,faction,strategies,strategyMatchups,unitInclusion,targetInclusion,targetPerformance,squads,pairs};
mkdirSync(out,{recursive:true});writeFileSync(path.join(out,'paired-summary.json'),JSON.stringify(summary));
const rate=(v,n)=>n?(100*v/n).toFixed(3):'—';
const lines=['# CORIUM matched 1M comparison','','Matched games: '+matches,'Changed winner: '+winnerChanges,'Matches without price-adjusted units: '+noTargetMatches+'; changed winners: '+noTargetChanges,'Matches including price-adjusted units: '+otherMatches+'; changed winners: '+otherChanges,'','## Cross-faction outcomes','| Faction | Games | Before | After | Delta pp | Improved | Worsened |','|---|---:|---:|---:|---:|---:|---:|'];
for(const [id,g] of Object.entries(faction))lines.push('| '+[id,g.n,rate(g.before,g.n)+'%',rate(g.after,g.n)+'%',rate(g.after-g.before,g.n),g.improved,g.worsened].join(' | ')+' |');
lines.push('','## Price-adjusted unit performance (all games)','| Unit | Price | Deck appearances | Deployments before | Deployments after | Crew kills before | Crew kills after |','|---|---:|---:|---:|---:|---:|---:|');
for(const [id,p] of Object.entries(targetPerformance))lines.push('| '+[id,targetPrices[id].join(' → '),p.deckAppearances,p.before.deployments,p.after.deployments,p.before.crewKills,p.after.crewKills].join(' | ')+' |');
lines.push('','Identical seeds, squads, strategies and seats. Original AI limitations remain. Unchanged-price control cases are reported rather than silently discarded.');
writeFileSync(path.join(out,'PAIRED.md'),lines.join('\n')+'\n');console.log(lines.join('\n'));
