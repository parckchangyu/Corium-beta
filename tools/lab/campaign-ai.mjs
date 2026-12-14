// Run outside dist. Each pair swaps the two factions and their decks, not the
// campaign seat (side 1). The scripted opponent uses the same rules in both legs.
import {readFileSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {runInNewContext} from 'node:vm';
import {Worker,isMainThread,workerData,parentPort} from 'node:worker_threads';
import {simulate,scenarioFor,readRoster,readEconomy,readDeckSize,matchupsFor,engineSignature,hashValue} from './sim.mjs';

export function setup(dir, partition, repeats, opponent){
  if(!['train','holdout'].includes(partition)||!Number.isInteger(repeats)||repeats<1||repeats>100)throw Error('Expected train|holdout and 1–100 repeats');
  if(!['combined','crew','campaign'].includes(opponent))throw Error('Expected combined|crew|campaign opponent');
  const units=readRoster(dir),economy=readEconomy(dir),deckSize=readDeckSize(dir);
  const season=readFileSync(join(dir,'territos/v17/season.js'),'utf8');
  const {stages,starters}=JSON.parse(runInNewContext(season+`
    ;JSON.stringify({stages:Array.from({length:SEASON_COUNT},(_,i)=>missionNumber(i+1)),starters:SQUAD_STARTERS})`));
  const factionIds=Object.keys(starters), pairs=matchupsFor(factionIds,false).length;
  const spec={units,economy,deckSize,factionIds,stageCount:stages.length,seed:140348,policy:'campaign-ai',commandSeconds:40};
  const tasks=[];
  for(let repeat=0;repeat<repeats;repeat++)for(let i=0;i<stages.length;i++)for(let p=0;p<pairs;p++){
    const pair=(repeat*stages.length+i)*pairs+p;
    for(const leg of [0,1]){
      const s=scenarioFor({...spec,stage:i+1},pair,leg,partition);
      // First pass tests entry squads. Later passes sample the active roster.
      if(repeat===0)s.decks=s.teams.map(id=>starters[id].slice());
      s.commanders=[opponent,'campaign'];s.investment='bank';s.campaignDifficulty=true;s.tacticalStudy=true;
      tasks.push({mission:stages[i],scenario:s});
    }
  }
  return {tasks,units,engine:engineSignature(dir),inputs:hashValue([units,tasks])};
}

function runBatch({dir,batch,units}){
  for(const {mission,scenario} of batch){
    const {stage,pair,leg,seed,teams,sites,firstSide,decks}=scenario;
    const row={mission,stage,pair,leg,seed,teams,sites,firstSide,decks};
    try{
      const r=simulate({units,scenario,engineDir:dir});
      Object.assign(row,{outcome:r.outcome,reason:r.reason,boss:r.scriptedGuardian,round:r.round,
        deposits:r.deposits,ore:r.corium,hull:r.carrierHP,sample:r.tactics?.aiSample,patterns:r.tactics?.patterns,crewBought:r.crewBought,elites:r.eliteCounts});
    }catch(err){row.outcome='error';row.reason=String(err.stack)}
    parentPort.postMessage(row);
  }
}

if(!isMainThread&&workerData?.campaignStudy)runBatch(workerData);
else if(isMainThread&&process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [root,output,partition='train',n='1',opponent='combined',w='2']=process.argv.slice(2);
  if(!root||!output)throw Error('node tools/lab/campaign-ai.mjs DIST OUTPUT.json [train|holdout] [repeats] [combined|crew|campaign] [workers]');
  const workers=Number(w),dir=resolve(root);
  if(!Number.isInteger(workers)||workers<1||workers>8)throw Error('Expected 1–8 workers');
  const {tasks,units,engine,inputs}=setup(dir,partition,Number(n),opponent);
  const rows=[];
  await Promise.all(Array.from({length:workers},(_,i)=>new Promise((ok,fail)=>{
    const batch=tasks.filter((_,j)=>j%workers===i);
    const worker=new Worker(new URL(import.meta.url),{workerData:{campaignStudy:true,dir,batch,units}});
    worker.on('message',r=>{rows.push(r);if(rows.length%20===0)console.error(rows.length+'/'+tasks.length)});
    worker.on('error',fail);worker.on('exit',code=>code?fail(Error('Worker exit '+code)):ok());
  })));
  if(rows.length!==tasks.length||engineSignature(dir)!==engine)throw Error('Incomplete run or engine changed');
  rows.sort((a,b)=>a.pair-b.pair||a.leg-b.leg);
  writeFileSync(output,JSON.stringify({partition,opponent,engine,inputs,rows},null,2)+'\n');
  if(rows.some(r=>r.outcome==='error'||r.outcome==='timeout'))process.exitCode=1;
}
