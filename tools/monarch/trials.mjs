// node tools/monarch/trials.mjs <playtest> <pairs> <output.json> [workers] [seed]
import {readFileSync,writeFileSync} from 'node:fs';
import vm from 'node:vm';
import {join,resolve} from 'node:path';
import {Worker,workerData,isMainThread,parentPort} from 'node:worker_threads';
import {simulate,readRoster,readDeckSize,scenarioFor,engineSignature} from '../lab/sim.mjs';

const [, ,path,count,dest,parallel='3',seed='1400']=process.argv;
const engineDir=resolve(path),units=readRoster(engineDir),deckSize=readDeckSize(engineDir);
const release=vm.runInNewContext(readFileSync(join(engineDir,'territos/captains.js'),'utf8')+';globalThis.CORIUM_RELEASE');
const spec={units,seed:Number(seed),deckSize,stage:1,stageCount:20,economy:release.economy,engineVersion:'1.400',balanceVersion:'trial-'+seed};
if(units.length!==80||deckSize!==5||!(Number(count)>0)||Number(count)%6||!Number.isInteger(Number(parallel))||Number(parallel)<1)throw Error('Expected 80 elites, squads of 5, positive multiple of 6 pairs, worker count');
if(!isMainThread){
  for(let pair=workerData;pair<Number(count);pair+=Number(parallel)){
    for(let leg=0;leg<=1;leg++){
      const scenario=scenarioFor(spec,pair,leg,'holdout');
      Object.assign(scenario,{eliteStudy:true,tacticalStudy:true,policy:Math.floor(pair/6)%2?'campaign-ai':'interdiction'});
      const {snapshots,...result}=simulate({units,scenario,engineDir});
      parentPort.postMessage({...result,decks:scenario.decks});
    }
  }
}else{
  const rows=[],hash=engineSignature(engineDir);
  await Promise.all(Array.from({length:Number(parallel)},(_,n)=>new Promise((ok,reject)=>{
    const w=new Worker(new URL(import.meta.url),{workerData:n,argv:process.argv.slice(2)});
    w.on('message',r=>{rows.push(r);if(rows.length%24===0)console.log('matches',rows.length)});
    w.once('error',reject);
    w.once('exit',status=>status?reject(Error('Worker exit '+status)):ok());
  })));
  if(rows.length!==2*Number(count)||hash!==engineSignature(engineDir))throw Error('Trial incomplete or engine changed');
  rows.sort((a,b)=>a.pair-b.pair||a.leg-b.leg);
  writeFileSync(dest,JSON.stringify({hash,spec,rows})+'\n',{flag:'wx'});
}
