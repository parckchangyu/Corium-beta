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
import {source,page,version,engine as expected,original,revision,inControl} from './lock.mjs';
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
const spec={units,seed:14261215,deckSize,stage:1,stageCount:20,factionIds:factions,economy:release.economy,engineVersion:version,balanceVersion:release.balanceVersion};
assert(['check','validation'].includes(mode));
assert.equal(release.economy.carrierHP,800);
assert.equal(release.economy.tactics.steelwing,1);
function scenario(pair,leg){
  return scheduled(spec,pair,leg,'holdout',mode==='check'?6:465120);
}
const control=JSON.parse(read('control.json'));
assert.equal(digest({units:control.units,economy:control.release.economy}),original);
assert.deepEqual(control.release.economy,release.economy);
function host(roster=structuredClone(units),configuration=release){
  // Same mounted scripts and controller as the browser worker. No rendering, network or external state.
  const setup='const element={classList:{add(){},remove(){}},style:{},getContext(){return {}},addEventListener(){}}; const document={getElementById:()=>element},window={},globalThis={CORIUM_RELEASE:release,CORIUM_VIEW:{particles:false}},performance={now:()=>0};function setTimeout(){} function renderMenu(){} function updateHUD(){} function uiSound(){}';
  const observer=installEliteObserver.toString().replace('const bonus=cooperationBonus(source);','const bonus=cooperationBonus(source); const bins=row(source).links??=[0,0,0];bins[bonus>=.50?2:bonus>0?1:0]++;');
  return Function('UNITS','release',[setup,seeded,observer,headless(code),'return '+driveMatch].join('\n;\n'))(roster,configuration);
}
function match(run,q,config=release){
  const r=run(structuredClone(q)),w=r.commandWindows;
  assert.equal(r.engineVersion,config.engineVersion);assert.equal(r.balanceVersion,config.balanceVersion);
  assert.equal(r.commandSeconds,40);assert(!w.completed||w.minSeconds===40&&w.maxSeconds===40);
  assert(['win','loss','draw','timeout'].includes(r.outcome));
  return r;
}
if(mode==='check'){
  const run=host();
  for(let i=0;i<count*2;i++){
    const q=scenario(i>>1,i%2),a=match(run,q),b=simulate({units,scenario:q,engineDir:root});
    for(const u of a.study.units)delete u.links;
    for(const k of Object.keys(a))assert.deepEqual(JSON.parse(JSON.stringify(a[k])),b[k],q.key+' '+k);
    console.log('parity',q.key,a.reason,a.round);
  }
}else if(isMainThread){
  fs.mkdirSync(out,{recursive:true});
  const parts=await Promise.all(Array.from({length:n},(_,i)=>new Promise((ok,reject)=>{
    const w=new Worker(new URL(import.meta.url),{workerData:i,argv:process.argv.slice(2)});
    w.once('error',reject);w.once('exit',status=>status?reject(Error('worker '+status)):ok(i));
  })));
  const manifest={source,page,engine,mode,balance:spec.balanceVersion,count,shard,shards,n,start,end,games:2*(end-start),parts};
  fs.writeFileSync(path.join(out,'manifest-'+shard+'.json'),JSON.stringify(manifest));
  console.log(JSON.stringify(manifest));
}else{
  const run=host(),rows=[],baseline=host(control.units,control.release);
  // Matched blocks span all 6 matchups and both policies, excluding both pilots.
  // Both mirrored legs use the identical engine, seed, hands, sides and policy.

  for(let pair=start+workerData;pair<end;pair+=n){
    for(const leg of [0,1]){
      const q=scenario(pair,leg),r=match(run,q);
      if(q.studyOpening)for(let side=0;side<2;side++)assert.deepEqual(r.tactics.sides[side].deployments.slice(0,3),q.decks[side].slice(0,3));
      const {winner,outcome,round,seconds,reason,corium,passives,skills}=r;
      let controlScore;
      if(inControl(pair)){
        const b=match(baseline,{...q,engineVersion:control.release.engineVersion,balanceVersion:original},control.release);
        assert.notEqual(b.outcome,'timeout');
        controlScore=b.winner==null?.5:Number(b.winner===leg);
      }
      assert.notEqual(outcome,'timeout');
      rows.push({pair,leg,controlScore,opening:q.studyOpening,lineups:r.study.lineups,seed:q.seed,teams:q.teams,decks:q.decks,first:q.firstSide,sites:q.sites,policy:q.policy,
        winner,outcome,round,seconds,reason,corium,units:r.study.units,sides:r.tactics.sides,skills,
        passives:Object.fromEntries(Object.entries(passives).map(([k,v])=>[k,[v.count,v.total]]))});
    }
    if(rows.length%100===0)console.log('worker',workerData,rows.length,'games');
  }
  fs.writeFileSync(path.join(out,'rows-'+shard+'-'+workerData+'.gz'),gzipSync(rows.map(r=>JSON.stringify(r)).join('\n'),{level:3}));
}
