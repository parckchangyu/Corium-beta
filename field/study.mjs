import {readFileSync as read,writeFileSync} from 'node:fs';
import {Worker,isMainThread,workerData,parentPort} from 'node:worker_threads';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {adapt301} from './install.mjs';
import {readdirSync} from 'node:fs';
const [dir,dest,slot='0',w='4']=process.argv.slice(2);
const shards=16;
const variants=['campaign-5000','campaign-8000','prior-ai-8000'];
// Keep the field files fixed and ignore runtime metadata in comparison.
function samples(j){
 const batch=[];
 for(let f=0;f<4;f++)for(let s=1;s<=20;s++){
  const count=4;
  for(let n=0;n<count;n++){
   const i=j+shards*n,seed=88500000+(i*80+f*20+s-1)*4;
   batch.push([f,s,(j+n+s+f)%4,seed]);
  }
 }
 return batch;
}
function check(res,j,digests){
 assert.deepEqual(res.digests,digests);
 assert.equal(res.slot,j);
 const scenarios=samples(j).sort((a,b)=>a[3]-b[3]);
 assert.equal(res.data.length,scenarios.length*2);
 for(let i=0;i<res.data.length;i++){
  const line=res.data[i];
  assert.deepEqual(line.slice(0,5),[...scenarios[Math.floor(i/2)],i%2]);
  assert.equal(line.length,8);
  const [f,s]=line;
  if(s%5!==4&&!(s>=11&&s<=13))assert.deepEqual(line[6],line[7]);
 }
 return res.data;
}
function load(dir) {
 const sh=read(dir+'/territos/v17/shell.js','utf8');
 return read(dir+'/campaign-study.js','utf8')+'\n;'+sh.slice(sh.indexOf('const CampaignMissions='),sh.indexOf('function launchCampaign()'));
}
function match(f,stage,site,seed,order){
 const main=Object.keys(SQUAD_STARTERS)[f],other=seasonOpponent(main,stage);
 const decks=[SQUAD_STARTERS[main].slice(),CampaignMissions.plan(stage,other).deck];
 const result=driveMatch({stage,teams:[main,other],seed,sites:[site,(site+2)%4],decks,commandSeconds:CFG.command,deckSeeds:[seed+1,seed+2],firstSide:order,
 maxSeconds:(CFG.command+CFG.actionSafety)*CFG.roundLimit+50,campaignDifficulty:true,policy:'campaign-ai'});
 if(!storyBattle()||result.outcome==='timeout'||![0,1,2].includes(result.engineWinner)||![...state.corium,...state.carrierHP,...state.coriumSpent,...state.deposits].every(Number.isFinite))throw Error('invalid battle '+seed);
 return [result.engineWinner,result.round,...state.coriumSpent,...state.deposits,result.reason,activeTroops(0).length,activeTroops(1).length];
}
if(!isMainThread){
 const {cases,sources}=workerData;
 const versions=sources.map(src=>new Function('self','setTimeout','Math',src+'\n;return ('+match.toString()+')')({},()=>{},Object.create(Math)));
 let rows=[];
 for(const c of cases){for(let order=0;order<2;order++)rows.push([...c,order,...versions.map(v=>v(...c,order))])}
 parentPort.postMessage(rows);
}else{
 const base=load(dir);
 const policy=adapt301(base);
 const increase=src=>src.replace('goal:5000,tokenSwapCost:200,','goal:8000,tokenSwapCost:200,');
 const sources=[policy,increase(policy),increase(base)];
 const digests=sources.map(src=>createHash('sha256').update(src).digest('hex'));
 assert.equal(digests[0],'8ad55d733c34be3f3c80fe829aa5e155d48c065479324ff8d7df250a614a0fff');
 assert.notEqual(digests[1],digests[0]);
 if(slot==='merge'){
  const parts=readdirSync('parts',{recursive:true}).filter(f=>f.endsWith('pairs.json')).map(f=>JSON.parse(read('parts/'+f))).sort((a,b)=>a.slot-b.slot);
  assert.equal(parts.length,shards);
  const data=parts.flatMap((p,i)=>check(p,i,digests));
  console.log(digests,'games',data.length*3);
  writeFileSync(dest,JSON.stringify({digests,variants,data,shards}));
  process.exit(0);
 }
 assert(Number.isInteger(+slot)&&+slot>=0&&+slot<shards);
 const cases=samples(+slot);
 const time=Date.now();
 console.log({variants,scenarios:cases.length,games:cases.length*2*variants.length});
 const data=(await Promise.all(Array.from({length:+w},(_,j)=>new Promise((ok,bad)=>{
  const worker=new Worker(new URL(import.meta.url),{workerData:{sources,cases:cases.filter((c,k)=>Math.floor(k/(+w))%2?(k%(+w))===(+w-1-j):k%(+w)===j)}});
  worker.on('message',ok);worker.on('error',bad);worker.on('exit',c=>{if(c)bad(Error('failed'))});
 })))).flat().sort((a,b)=>a[3]-b[3]||a[4]-b[4]);
 assert.equal(data.length,cases.length*2);
 const result={variants,digests,slot:+slot,data};
 check(result,+slot,digests);
 writeFileSync(dest,JSON.stringify(result));
 console.log(digests,'matches',data.length*3,'seconds',(Date.now()-time)/1000);
}
