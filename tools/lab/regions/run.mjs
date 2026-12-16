// Run inside independent workers as in campaign-study.js. Never load the legacy 60-unit roster.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {Worker,isMainThread,workerData} from 'node:worker_threads';
import {headless} from './headless.mjs';
import {scheduled} from './schedule.mjs';
import {readDeckSize,engineSignature,driveMatch,seeded,simulate} from '../sim.mjs';
import {installEliteObserver} from '../elite-observer.mjs';
const [root,mode,ns,offset,total,out,threads='4']=process.argv.slice(2);
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
import {source,page,version,engine as expected,revision,kinds,seed} from './pinned.mjs';
const engine=engineSignature(root);
assert.equal(engine,expected);
assert.equal(JSON.parse(read('beta-build.json')).source,source);
const [units,release]=JSON.parse(vm.runInNewContext(read('territos/captains.js')+';JSON.stringify([UNITS,globalThis.CORIUM_RELEASE])'));
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
assert.equal(release.engineVersion,version);
assert.equal(digest({units,economy:release.economy}),release.balanceVersion);
assert.equal(release.balanceVersion,JSON.parse(read('beta-build.json')).balance);
assert.equal(release.balanceVersion,revision);
assert.deepEqual([1,2,3,4,5].map(m=>units.filter(u=>u.mov===m).length),[5,19,31,20,5]);
const factions=['union','black_comet','astra','monarch'];
for(const f of factions)assert.equal(units.filter(u=>u.faction===f).length,20);
assert.deepEqual([1,2,3].map(r=>units.filter(u=>u.rng===r).length),[54,20,6]);
assert.equal(units.find(u=>u.id==='B10').rng,2);
const deckSize=readDeckSize(root);assert.equal(deckSize,5);
const files=[...read('index.html').matchAll(/src="\.\/(territos\/factions\/[a-z0-9_]+\.js)/g)].map(m=>m[1]).concat(['territos/v17/season.js','territos/v17/environment.js','territos/v17/combat-art.js','territos/battle-v15.js']);
const code=files.map(read).join('\n;\n');
const count=+ns,shard=+offset,shards=+total,n=+threads;
assert([count,n,shard,shards].every(Number.isSafeInteger)&&count>0&&n>=1&&shard>=0&&shard<shards);
const start=Math.floor(count*shard/shards),end=Math.floor(count*(shard+1)/shards);
const spec={units,seed,deckSize,stage:1,stageCount:20,factionIds:factions,economy:release.economy,engineVersion:version,balanceVersion:release.balanceVersion};
assert(['check','validation'].includes(mode));
assert.equal(release.economy.carrierHP,800);
assert.equal(release.economy.tactics.steelwing,1);
assert.equal(JSON.parse(read('three-build.json')).version,version);
assert.equal(units.length,80);
assert(units.every(u=>u.cost<=300));
const which=Object.fromEntries(units.map(u=>[u.id,u.faction]));
function host(){

  // Same mounted scripts and controller as the browser worker. No rendering, network or external state.
  const setup='const element={classList:{add(){},remove(){}},style:{},getContext(){return {}},addEventListener(){}}; const document={getElementById:()=>element},window={},globalThis={CORIUM_RELEASE:release,CORIUM_VIEW:{particles:false}},performance={now:()=>0};function setTimeout(){} function renderMenu(){} function updateHUD(){} function uiSound(){}';

  return Function('UNITS','release',[setup,seeded,installEliteObserver,headless(code),'return {play:'+driveMatch+', inspect:()=>[state.stageId,state.environment.kind,state.environment.revision,state.environment.resolved,state.environment.current]}'].join('\n;\n'))(structuredClone(units),release);
}
function game(h,q){
  for(let k=0;k<2;k++)assert(q.decks[k].every(id=>which[id]===q.teams[k]));
  const r=h.play(structuredClone(q)),w=r.commandWindows;
  assert.equal(r.engineVersion,version);assert.equal(r.balanceVersion,revision);
  assert.equal(r.commandSeconds,40);assert(!w.completed||w.minSeconds===40&&w.maxSeconds===40);
  assert(!r.scriptedGuardian);
  assert(['win','loss','draw','timeout'].includes(r.outcome));
  const [stage,kind,rev,pulse,vein]=h.inspect();
  assert.equal(stage,q.stage);assert.equal(kind,kinds[Math.floor((stage-1)/5)]);
  if(kind==='vein')assert([0,1,2].includes(vein));
  if(q.studyOpening)for(let k=0;k<2;k++)assert.deepEqual(r.tactics.sides[k].deployments.slice(0,3),q.decks[k].slice(0,3));
  return [r,rev,pulse];
}
if(mode==='check'){
  const h=host();
  const cases=shards===1?[0,1,2,3,4]:[shard%5];
  for(const i of cases)for(const p of [i,116280+i]){
    for(let region=0;region<4;region++)for(let leg=0;leg<2;leg++){
      const q=scheduled(spec,p,leg,region),[a]=game(h,q),b=simulate({units,scenario:q,engineDir:root});
      for(const k of Object.keys(a))assert.deepEqual(JSON.parse(JSON.stringify(a[k])),b[k],q.key+' '+k);
      console.log('parity',q.stage,q.key,a.reason,a.round);
    }
  }
}else if(isMainThread){
  fs.mkdirSync(out,{recursive:true});
  const parts=await Promise.all(Array.from({length:n},(_,i)=>new Promise((ok,reject)=>{
    const w=new Worker(new URL(import.meta.url),{workerData:i,argv:process.argv.slice(2)});
    w.once('error',reject);w.once('exit',status=>status?reject(Error('worker '+status)):ok(i));
  })));
  const manifest={source,page,engine,version,seed,balance:revision,count,shard,shards,n,start,end,games:8*(end-start)};
  fs.writeFileSync(path.join(out,'manifest-'+shard+'.json'),JSON.stringify(manifest));
  console.log(JSON.stringify(manifest));
}else{
  const h=host(),rows=[];
  for(let p=start+workerData;p<end;p+=n){
    const q=scheduled(spec,p,0,0),row=[p,q.seed,q.sites[0],q.firstSide,q.policy,q.decks[0],q.decks[1]];
    for(let region=0;region<4;region++)for(let leg=0;leg<2;leg++){
      const t=scheduled(spec,p,leg,region);
      assert.equal(t.stage,region*5+1+p%5);
      assert.equal(t.seed,q.seed);assert.equal(t.policy,q.policy);assert.equal(t.firstSide,q.firstSide);
      assert.deepEqual(t.sites,q.sites);assert.deepEqual(t.decks,leg?q.decks.slice().reverse():q.decks);
      assert.deepEqual(t.deckSeeds,leg?q.deckSeeds.slice().reverse():q.deckSeeds);
      const [r,rev,pulse]=game(h,t);
      const details=r.tactics.sides.map((s,j)=>{
        const mask=t.decks[j].reduce((m,id,x)=>s.deployments.includes(id)?m|(1<<x):m,0);
        return [mask,s.deployments.length,s.spent,s.central,s.arrivals];
      });
      // All records are aligned to the leg-zero teams, including the deployment masks.
      if(leg)details.reverse();
      const points=r.winner===null?1:r.winner===leg?2:0;
      row.push([points,r.reason,r.round,Math.round(r.seconds*20),...details[0],...details[1],rev,pulse,r.outcome==='timeout'?1:0]);
    }
    rows.push(row);
    if(rows.length%50===0)console.log('worker',workerData,rows.length*8,'games');
  }
  fs.writeFileSync(path.join(out,'rows-'+shard+'-'+workerData+'.gz'),gzipSync(rows.map(r=>JSON.stringify(r)).join('\n'),{level:4}));
}
