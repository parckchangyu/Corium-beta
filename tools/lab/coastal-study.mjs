// Research-only runner: matched post-v1.309 prices on v1.313, 500,000 paired scenarios.
// Retain the previous v1.239 scenario and deck seed keys.
// No gameplay, balance, deployment, or account settings are changed.
import {readFileSync,writeFileSync,mkdirSync,readdirSync} from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {readRoster,engineSignature,simulate,seeded,shippedDist} from './sim.mjs';

const SOURCE='085dc2c0e705f3176b166f79f9835a187ef2e27e';
const VERSION='1.313';
const BALANCE='3ee67c68b8cf0439489a1f31c22c8146e5d3bb2a7ca5719072dbbe178cc0a279';
const fs=['union','black_comet','astra'];
const matchups=[[0,1],[1,2],[2,0],[0,0],[1,1],[2,2]];
const strategies=[
  {id:'balanced',commander:'campaign',policy:'campaign-ai',investment:'economy'},
  {id:'interdiction',commander:'campaign',policy:'interdiction',investment:'economy'},
  {id:'combined-economy',commander:'combined',policy:'interdiction',investment:'economy'},
  {id:'combined-combat',commander:'combined',policy:'interdiction',investment:'combat'},
  {id:'combined-bank',commander:'combined',policy:'interdiction',investment:'bank'}
];
const sha=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const keyed=(...v)=>createHash('sha256').update(JSON.stringify(v)).digest().readUInt32LE();
const sorted=v=>Array.isArray(v)?v.map(sorted):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sorted(v[k])])):v;
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const snap=JSON.parse(readFileSync(new URL('../../infra/beta/balance.json',import.meta.url),'utf8'));
const units=snap.units??readRoster();
check(snap.version===BALANCE&&sha(sorted({units,economy:snap.economy}))===BALANCE,'Pinned balance mismatch');
check(units.length===60&&fs.every(f=>units.filter(u=>u.faction===f).length===20),'Unexpected roster');
const signature=engineSignature();
const deckKey=d=>d.slice().sort().join('+');
function shuffle(a,r){for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function combinations(a,k,start=0,buf=[],out=[]){
  if(!k){out.push(buf.slice());return out}
  for(let i=start;i<=a.length-k;i++){buf.push(a[i]);combinations(a,k-1,i+1,buf,out);buf.pop()}
  return out;
}
// One immutable captain/order per unordered five-unit squad, not five captain permutations.
const pools=fs.map(f=>{
  const combos=combinations(units.filter(u=>u.faction===f).map(u=>u.id).sort(),5);
  check(combos.length===15504,'Unexpected squad count');
  return combos.map(d=>shuffle(d,seeded(keyed('fixed-captain',f,deckKey(d)))));
});
// Each full roster cycle uses a new deterministic permutation. The fixed captain stays the same.
const cycleCache=fs.map(()=>new Map());
function squadAt(f,index){
  const pool=pools[f],cycle=Math.floor(index/pool.length);
  let permutation=cycleCache[f].get(cycle);
  if(!permutation){
    permutation=shuffle(Array.from({length:pool.length},(_,i)=>i),seeded(keyed('coastal1m-v1239-squad-cycle',fs[f],cycle)));
    cycleCache[f].set(cycle,permutation);
  }
  return pool[permutation[index%pool.length]].slice();
}
function* schedule(pairs,start=0,end=pairs){
  check(Number.isInteger(start)&&Number.isInteger(end)&&start>=0&&end>=start&&end<=pairs,'Invalid schedule range');
  // Every six consecutive strata contain exactly four appearances per faction.
  const cursor=Array(3).fill(4*Math.floor(start/6));
  for(let i=0;i<start%6;i++)for(const f of matchups[i])cursor[f]++;
  for(let pair=start;pair<end;pair++){
    const stratum=pair%150,m=matchups[stratum%6],p=Math.floor(stratum/6);
    const teams=m.map(i=>fs[i]),decks=m.map(i=>squadAt(i,cursor[i]++));
    const ss=[strategies[Math.floor(p/5)],strategies[p%5]];
    const seed=keyed('coastal1m-v1239-match',pair);
    const deckSeeds=[keyed(seed,'seat-a'),keyed(seed,'seat-b')];
    yield {pair,teams,decks,ss,seed,deckSeeds};
  }
}
function scenario(s,leg){
  const seat=leg?[1,0]:[0,1],ss=seat.map(i=>s.ss[i]),teams=seat.map(i=>s.teams[i]);
  return {key:s.pair+'-'+leg,pair:s.pair,leg,partition:'coastal',seed:s.seed,stage:1,stageCount:1,teams,matchup:s.teams.slice(),
    decks:seat.map(i=>s.decks[i].slice()),sites:[0,2],firstSide:0,deckSeeds:seat.map(i=>s.deckSeeds[i]),
    policy:'interdiction',policies:ss.map(x=>x.policy),commanders:ss.map(x=>x.commander),investments:ss.map(x=>x.investment),
    strategyIds:ss.map(x=>x.id),commandSeconds:30,maxSeconds:4550,engineVersion:VERSION,balanceVersion:BALANCE,
    economy:snap.economy,studyOpening:false,eliteStudy:true,tacticalStudy:true};
}
const count=()=>({n:0,wins:0,losses:0,draws:0});
function add(m,k,winner,side){const x=m[k]??=count();x.n++;x[winner===null?'draws':winner===side?'wins':'losses']++}
function plan(pairs){
  const coverage=fs.map(()=>new Set()),cells={},captains={};
  for(const s of schedule(pairs)){
    const k=s.teams.join('/')+'|'+s.ss.map(x=>x.id).join('/');
    cells[k]=(cells[k]||0)+1;
    for(let i=0;i<2;i++){coverage[fs.indexOf(s.teams[i])].add(deckKey(s.decks[i]));captains[s.decks[i][0]]=(captains[s.decks[i][0]]||0)+1}
  }
  return {pairs,games:2*pairs,stage:1,sites:[0,2],commandSeconds:30,source:SOURCE,engine:signature,balance:BALANCE,uniqueSquads:Object.fromEntries(fs.map((f,i)=>[f,coverage[i].size])),strata:Object.keys(cells).length,minPairsPerStratum:Math.min(...Object.values(cells)),maxPairsPerStratum:Math.max(...Object.values(cells)),captains};
}
function run(pairs,shard,shards,dir){
  check(Number.isInteger(shard)&&shard>=0&&shard<shards&&Number.isInteger(shards)&&shards>0,'invalid shard');
  mkdirSync(dir,{recursive:true});const rows=[];
  const start=Math.floor(pairs*shard/shards),end=Math.floor(pairs*(shard+1)/shards);
  for(const s of schedule(pairs,start,end)){
    for(const leg of [0,1]){
      const q=scenario(s,leg),r=simulate({units,scenario:q});
      check(r.outcome!=='error'&&r.outcome!=='timeout','Invalid outcome '+q.key+' '+r.reason);
      const win=r.commandWindows;
      check(r.commandSeconds===30&&win&&(!win.completed||win.minSeconds===30&&win.maxSeconds===30),'Command time drift '+q.key);
      check(r.winner===null||r.winner===0||r.winner===1,'Invalid winner '+q.key);
      rows.push({pair:q.pair,leg,seed:q.seed,stage:q.stage,sites:q.sites,teams:q.teams,decks:q.decks,strategies:q.strategyIds,winner:r.winner,
        reason:r.reason,round:r.round,seconds:r.seconds,commandWindows:win,corium:r.corium,deposits:r.deposits,carrierHP:r.carrierHP,
        lostCargo:r.lostCargo,units:r.study?.units??[],skills:r.skills??{},passives:r.passives??{}});
      if(rows.length%100===0)console.log('shard '+shard+': '+rows.length+' completed');
    }
  }
  const expected=2*(end-start);
  check(rows.length===expected,'Incomplete shard');
  const manifest={source:SOURCE,balance:BALANCE,engine:signature,pairs,shard,shards,start,end,games:rows.length};
  writeFileSync(path.join(dir,'matches-'+shard+'.jsonl.gz'),gzipSync(rows.map(r=>JSON.stringify(r)).join('\n')+'\n'));
  writeFileSync(path.join(dir,'manifest-'+shard+'.json'),JSON.stringify(manifest,null,2));
  console.log(JSON.stringify(manifest));
}
function walk(dir){return readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name)])}
function aggregate(pairs,dir,out){
  const files=walk(dir),manifests=files.filter(x=>/manifest-\d+\.json$/.test(x)).map(x=>JSON.parse(readFileSync(x,'utf8')));
  check(manifests.length>0,'No shards');const shards=manifests[0].shards;
  check(manifests.length===shards&&new Set(manifests.map(m=>m.shard)).size===shards&&manifests.every(m=>m.source===SOURCE&&m.balance===BALANCE&&m.engine===signature&&m.pairs===pairs&&m.shards===shards),'Incompatible shard manifests');
  check(manifests.every(m=>Number.isInteger(m.shard)&&m.shard>=0&&m.shard<shards&&m.start===Math.floor(pairs*m.shard/shards)&&m.end===Math.floor(pairs*(m.shard+1)/shards)&&m.games===2*(m.end-m.start)),'Invalid shard boundaries');
  const seen=new Uint8Array(pairs*2),faction={},crossFaction={},byMatchup={},byStrategy={},byStrategyMatchup={},bySeat={},unitStats={},unitStrategyStats={},crossUnitStats={},squadStats={},unitPairStats={},reasons={},skills={},passives={};
  let games=0,rounds=0,seconds=0,windows=0;
  const rawFiles=files.filter(x=>/matches-\d+\.jsonl\.gz$/.test(x));
  check(rawFiles.length===shards&&new Set(rawFiles.map(f=>path.basename(f))).size===shards,'Missing or duplicate match files');
  for(const f of rawFiles){
    const shard=Number(/matches-(\d+)\.jsonl\.gz$/.exec(f)[1]),manifest=manifests.find(m=>m.shard===shard);
    check(manifest,'Unknown shard file');
    const expected=new Map(Array.from(schedule(pairs,manifest.start,manifest.end),s=>[s.pair,s]));
    for(const line of gunzipSync(readFileSync(f)).toString('utf8').trim().split('\n')){
      if(!line)continue;const r=JSON.parse(line),idx=2*r.pair+r.leg;
      check(Number.isInteger(r.pair)&&r.pair>=0&&r.pair<pairs&&(r.leg===0||r.leg===1)&&!seen[idx],'Duplicate/invalid match');
      check(r.pair>=manifest.start&&r.pair<manifest.end&&expected.has(r.pair),'Match outside shard');
      const q=scenario(expected.get(r.pair),r.leg);
      check(r.stage===1&&JSON.stringify(r.sites)==='[0,2]'&&r.seed===q.seed&&JSON.stringify(r.teams)===JSON.stringify(q.teams)&&JSON.stringify(r.decks)===JSON.stringify(q.decks)&&JSON.stringify(r.strategies)===JSON.stringify(q.strategyIds),'Scenario mismatch');
      check(r.commandWindows&&(!r.commandWindows.completed||r.commandWindows.minSeconds===30&&r.commandWindows.maxSeconds===30),'Clock mismatch');
      check(r.winner===null||r.winner===0||r.winner===1,'Invalid result');
      seen[idx]=1;games++;rounds+=r.round;seconds+=r.seconds;windows+=r.commandWindows.completed;reasons[r.reason]=(reasons[r.reason]||0)+1;
      const duel=r.teams[0]!==r.teams[1],mirror=duel?'cross':'mirror';
      const matchup=expected.get(r.pair).teams.join('/');
      add(byMatchup,matchup,r.winner,r.leg?1:0);
      for(let side=0;side<2;side++){
        const f=r.teams[side],str=r.strategies[side],d=r.decks[side];
        add(faction,f,r.winner,side);if(duel)add(crossFaction,f,r.winner,side);
        add(byStrategy,mirror+'|'+str,r.winner,side);
        add(byStrategyMatchup,f+'|'+str+' vs '+r.teams[1-side]+'|'+r.strategies[1-side],r.winner,side);
        add(bySeat,String(side),r.winner,side);
        add(squadStats,deckKey(d),r.winner,side);
        for(const id of d){
          const u=unitStats[id]??={...count(),deployments:0,deploymentWins:0,damage:0,taken:0,crewKills:0,eliteKills:0,aliveSeconds:0,cargo:0};
          u.n++;u[r.winner===null?'draws':r.winner===side?'wins':'losses']++;
          add(unitStrategyStats,id+'|'+str,r.winner,side);
          if(duel)add(crossUnitStats,id,r.winner,side);
        }
        const ds=d.slice().sort();
        for(let i=0;i<ds.length;i++)for(let j=i+1;j<ds.length;j++)add(unitPairStats,ds[i]+'+'+ds[j],r.winner,side);
      }
      for(const u of r.units){
        if(u.boss||!unitStats[u.id])continue;
        const v=unitStats[u.id];v.deployments++;v.deploymentWins+=r.winner===u.side?1:r.winner===null?.5:0;
        v.damage+=u.dealt||0;v.taken+=u.taken||0;v.crewKills+=u.crew||0;v.eliteKills+=u.elites||0;v.aliveSeconds+=u.alive||0;v.cargo+=u.cargo||0;
      }
      for(const [id,v] of Object.entries(r.skills)){const a=skills[id]??={};for(const [k,n] of Object.entries(v))if(Number.isFinite(n))a[k]=(a[k]||0)+n}
      for(const [id,v] of Object.entries(r.passives)){const a=passives[id]??={count:0,total:0};a.count+=v.count||0;a.total+=v.total||0}
    }
  }
  check(games===pairs*2&&seen.every(Boolean)&&manifests.reduce((n,m)=>n+m.games,0)===games,'Not all matches complete');
  const planned=plan(pairs),coverage=Object.fromEntries(fs.map(f=>[f,Object.keys(squadStats).filter(d=>d.startsWith(f==='union'?'U':f==='black_comet'?'B':'A')).length]));
  check(fs.every(f=>coverage[f]===planned.uniqueSquads[f]),'Squad coverage mismatch');
  mkdirSync(out,{recursive:true});
  const score=g=>g.n?(g.wins+.5*g.draws)/g.n:null;
  const summary={...planned,completedGames:games,completedCommandWindows:windows,meanRounds:rounds/games,meanSeconds:seconds/games,reasons,coverage,faction,crossFaction,byMatchup,bySeat,byStrategy,byStrategyMatchup,skills,passives,unitStats,crossUnitStats,unitStrategyStats,unitPairStats,squadStats};
  writeFileSync(path.join(out,'summary.json'),JSON.stringify(summary));
  const lines=['# CORIUM coastal 1M balance study','','Source '+SOURCE,'Balance '+BALANCE,'Completed '+games+' / '+(pairs*2),'Unique squads '+JSON.stringify(coverage),'Command windows '+windows,'All matches STAGE 1, A/C, 30 s.','', '## Cross-faction scores','| Faction | Games | Wins | Draws | Score |','|---|---:|---:|---:|---:|'];
  for(const [f,g] of Object.entries(crossFaction))lines.push('| '+f+' | '+g.n+' | '+g.wins+' | '+g.draws+' | '+(100*score(g)).toFixed(2)+'% |');
  lines.push('','## End reasons',...Object.entries(reasons).map(([k,v])=>'- '+k+': '+v),'','## Unit results','| ID | Deck appearances | Deployments | Score | Damage/deployment | Crew kills/deployment |','|---|---:|---:|---:|---:|---:|');
  for(const [id,v] of Object.entries(unitStats).sort(([a],[b])=>a.localeCompare(b)))lines.push('| '+[id,v.n,v.deployments,(100*score(v)).toFixed(2)+'%',v.deployments?(v.damage/v.deployments).toFixed(2):'—',v.deployments?(v.crewKills/v.deployments).toFixed(2):'—'].join(' | ')+' |');
  writeFileSync(path.join(out,'REPORT.md'),lines.join('\n')+'\n');console.log(lines.slice(0,18).join('\n'));
}
const [mode,p,other,a,b]=process.argv.slice(2),pairs=Number(p);
check(Number.isSafeInteger(pairs)&&pairs>0&&pairs<=500000,'pairs must be 1–500000');
if(mode==='plan'){console.log(JSON.stringify(plan(pairs),null,2))}
else if(mode==='run')run(pairs,Number(other),Number(a),b);
else if(mode==='aggregate')aggregate(pairs,other,a);
else throw Error('Usage: coastal-study.mjs plan PAIRS | run PAIRS SHARD SHARDS OUT | aggregate PAIRS INPUT OUT');
