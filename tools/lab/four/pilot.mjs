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
const source='e4a5f1bec529e00693af6faf18a5c9ff892c19bf', page='2dfb74b35c8635842260c6cc4fd4da704b58b8a9';
const engine=engineSignature(root);
assert.equal(engine,'3134f88e6a4b197844904fb097b62ef8614898faf200f98ac0dd3d4953e78a9c');
assert.equal(JSON.parse(read('beta-build.json')).source,source);
const [units,release]=JSON.parse(vm.runInNewContext(read('territos/captains.js')+';JSON.stringify([UNITS,globalThis.CORIUM_RELEASE])'));
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
assert.equal(release.engineVersion,'1.459');
assert.equal(digest({units,economy:release.economy}),release.balanceVersion);
assert.equal(release.balanceVersion,JSON.parse(read('beta-build.json')).balance);
assert.equal(release.balanceVersion,'c59a6f2712de7e3fc47f1b09dad20ad8514000b591c300e80b5835012eea71a4');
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
const spec={units,seed:14261215,deckSize,stage:1,stageCount:20,factionIds:factions,economy:release.economy,engineVersion:'1.459',balanceVersion:release.balanceVersion};
assert(['check','validation'].includes(mode));
assert.equal(release.economy.carrierHP,800);
assert.equal(release.economy.tactics.steelwing,1);
function scenario(pair,leg){
  return scheduled(spec,pair+140400,leg,'holdout',mode==='check'?6:465120);
}
function host(roster=structuredClone(units)){
  // Same mounted scripts and controller as the browser worker. No rendering, network or external state.
  const setup='const element={classList:{add(){},remove(){}},style:{},getContext(){return {}},addEventListener(){}}; const document={getElementById:()=>element},window={},globalThis={CORIUM_RELEASE:release,CORIUM_VIEW:{particles:false}},performance={now:()=>0};function setTimeout(){} function renderMenu(){} function updateHUD(){} function uiSound(){}';
  const observer=installEliteObserver.toString().replace('const bonus=cooperationBonus(source);','const bonus=cooperationBonus(source); const bins=row(source).links??=[0,0,0];bins[bonus>=.50?2:bonus>0?1:0]++;');
  return Function('UNITS','release',[setup,seeded,observer,headless(code),'return '+driveMatch].join('\n;\n'))(roster,release);
}
function match(run,q){
  const r=run(structuredClone(q)),w=r.commandWindows;
  assert.equal(r.engineVersion,'1.459');assert.equal(r.balanceVersion,spec.balanceVersion);
  assert.equal(r.commandSeconds,40);assert(!w.completed||w.minSeconds===40&&w.maxSeconds===40);
  assert(['win','loss','draw','timeout'].includes(r.outcome));
  return r;
}
import {apply,choices} from './choices.mjs';
if(isMainThread){
  const scores=await Promise.all(Array.from({length:n},(_,i)=>new Promise((resolve,reject)=>{
    const w=new Worker(new URL(import.meta.url),{workerData:i,argv:process.argv.slice(2)});
    w.once('error',reject);w.once('message',resolve);w.once('exit',status=>{if(status)reject(Error('worker '+status))});
  })));
  const rows=scores.flat().sort((a,b)=>a[0]-b[0]);
  assert.equal(rows.length,end-start);
  for(let i=0;i<rows.length;i++)assert.equal(rows[i][0],i+start);
  console.log('PILOT_DATA '+gzipSync(JSON.stringify(rows)).toString('base64'));
}else{
  const {parentPort}=await import('node:worker_threads');
  const runs=Object.keys(choices).map(x=>host(apply(units,x))),rows=[];
  for(let i=start+workerData;i<end;i+=n){
    const out=[i];
    for(const run of runs){
      let sum=0;
      for(const leg of [0,1]){
        const q=scenario(i,leg),r=match(run,q);
        assert.notEqual(r.outcome,'timeout');
        sum+=r.winner===null?1:r.winner===leg?2:0;
      }
      out.push(sum);
    }
    rows.push(out);
  }
  parentPort.postMessage(rows);
}
