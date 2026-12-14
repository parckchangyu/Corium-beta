// Starter-only campaign benchmark. Each player faction sees its actual story
// opponent. Pair identical inputs across engine variants, not across factions.
import {tmpdir} from 'node:os';
import {appendFileSync,cpSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {join,resolve} from 'node:path';
import {runInNewContext} from 'node:vm';
import {Worker,isMainThread,workerData,parentPort} from 'node:worker_threads';
import {simulate,scenarioFor,readRoster,readEconomy,readDeckSize,matchupsFor,engineSignature,hashValue} from './sim.mjs';

// Replay a player's first legal route switch in the worker, after normal
// spawning. Never change the study directory, live initial routes or the AI.
function routeFixture(dir,root,opening){
  cpSync(dir,root,{recursive:true,filter:name=>!name.includes('/assets/')});
  assert.equal(engineSignature(root),engineSignature(dir));
  appendFileSync(join(root,'territos/battle-v15.js'),`
function startBase(options){
  start(options);
  setMineRoute(0,0,true);
  ${opening==='central'?'for(const i of [1,2])setMineRoute(0,i,false);':''}
}
`);
}

function schedule(dir,partition,control,seed){
  const units=readRoster(dir),economy=readEconomy(dir),deckSize=readDeckSize(dir);
  const season=readFileSync(join(dir,'territos/v17/season.js'),'utf8');
  const rewards=readFileSync(new URL('./beta/season-rewards.js',import.meta.url),'utf8');
  const starters=runInNewContext(season+';SQUAD_STARTERS');
  const ids=Object.keys(starters),pairs=matchupsFor(ids,false);
  const opponent=runInNewContext(season+'\n'+rewards+';CampaignRewards.opponent',{
    FactionRegistry:{active:()=>ids.map(id=>({id})),roster:id=>units.filter(u=>u.faction===id)}
  });
  const tasks=[];
  for(let region=0;region<4;region++)for(const [f,player] of ids.entries()){
    for(let site=0;site<4;site++)for(let first=0;first<2;first++){
      // Same starting seat, environment seed and opening shuffle for the five
      // missions in this block. New seed in the independent holdout.
      const block=((region*ids.length+f)*4+site)*2+first;
      for(let m=1;m<=5;m++){
        const stage=region*5+m,foe=opponent(player,stage);
        const p=pairs.findIndex(a=>a.includes(foe)&&a.includes(player));
        if(p<0||foe===player)throw Error('Invalid enemy');
        const leg=pairs[p][0]===player?0:1;
        const scenario=scenarioFor({units,economy,deckSize,factionIds:ids,stage,stageCount:20,
          seed,policy:'campaign-ai',commandSeconds:40},block*pairs.length+p,leg,partition);
        if(scenario.teams[0]!==player||scenario.teams[1]!==foe)throw Error('Wrong matchup');
        scenario.sites=[site,(site+2)%4];scenario.firstSide=first;
        scenario.decks=scenario.teams.map(t=>starters[t].slice());
        scenario.commanders=[control==='crew'?'crew':'combined','campaign'];
        scenario.investment=control==='crew'?'bank':control;
        scenario.campaignDifficulty=true;scenario.tacticalStudy=true;
        tasks.push(scenario);
      }
    }
  }
  if(tasks.length!==640)throw Error('Expected all 20 fields and four factions');
  return {tasks,units};
}

function compare(beforePath,afterPath){
  const [before,after]=[beforePath,afterPath].map(p=>JSON.parse(readFileSync(p,'utf8')));
  for(const key of ['part','strategy','seed','inputs'])assert.equal(before[key],after[key],key);
  assert.equal(before.opening??'local',after.opening??'local');
  assert.equal(before.rows.length,640);assert.equal(after.rows.length,640);
  const games=after.rows.map((row,i)=>{
    const baseline=before.rows[i];
    for(const k of ['stage','seed','sites','teams','firstSide','leg','pair'])
      assert.deepEqual(row[k],baseline[k],k);
    for(const r of [baseline,row])assert.ok(['win','draw','loss'].includes(r.outcome));
    return {row,old:Number(baseline.outcome==='win'),win:Number(row.outcome==='win')};
  });
  const pct=x=>(100*x).toFixed(1)+'%';
  const level=m=>games.filter(g=>(g.row.stage-1)%5===m-1);
  const summaries=[];
  for(let m=1;m<=5;m++){
    const group=level(m),n=group.length;
    assert.equal(n,128);
    const mean=fn=>group.reduce((s,g)=>s+fn(g),0)/n;
    const p=mean(g=>g.win),z=1.96,d=1+z*z/n;
    const center=(p+z*z/(2*n))/d,half=z*Math.sqrt((p*(1-p)+z*z/(4*n))/n)/d;
    const delta=mean(g=>g.win-g.old);
    const error=z*Math.sqrt(mean(g=>(g.win-g.old-delta)**2)/(n-1));
    summaries.push({stage:m,n,before:pct(mean(g=>g.old)),after:pct(p),wilson95:[pct(center-half),pct(center+half)],
      pairedDeltaPP:(100*delta).toFixed(1),pairedHalfWidthPP:(100*error).toFixed(1),
      rounds:mean(g=>g.row.round).toFixed(1),draws:group.filter(g=>g.row.outcome==='draw').length,
      carrierWinsOrLosses:group.filter(g=>g.row.reason==='carrier-destroyed').length,
      zoneWins:[0,1,2,3].map(z=>group.filter(g=>g.row.stage===z*5+m&&g.win).length)});
  }
  console.log(JSON.stringify({baseline:before.engine,engine:after.engine,seed:after.seed,summaries},null,2));
}

if(!isMainThread){
  const {dir,units,batch}=workerData;
  for(const scenario of batch){
    const {stage,leg,pair,seed,teams,sites,firstSide}=scenario;
    const r=simulate({units,scenario,engineDir:dir});
    parentPort.postMessage({stage,leg,pair,seed,teams,sites,firstSide,outcome:r.outcome,reason:r.reason,
      round:r.round,bought:r.crewBought,elites:r.eliteCounts,ore:r.corium,hull:r.carrierHP});
  }
}else if(process.argv[2]==='compare'){
  compare(process.argv[3],process.argv[4]);
}else{
  const [root,output,part='train',strategy='bank',w='4',key='214404',opening='local']=process.argv.slice(2);
  const workers=Number(w),seed=Number(key);
  if(!root||!output||!['local','central','split'].includes(opening)||!['train','holdout'].includes(part)||!['bank','crew','combat'].includes(strategy)||
    !Number.isInteger(workers)||workers<1||workers>8||!Number.isSafeInteger(seed))
    throw Error('node tools/lab/season-curve.mjs STUDY_DIR OUTPUT.json [train|holdout] [bank|crew|combat] [1-8] [seed] [local|central|split]');
  const dir=resolve(root),engine=engineSignature(dir),{tasks,units}=schedule(dir,part,strategy,seed);
  const rows=[],fixture=opening==='local'?null:mkdtempSync(join(tmpdir(),'corium-route-'));
  let fixtureEngine;
  try{
    if(fixture)routeFixture(dir,fixture,opening);
    const root=fixture??dir;
    fixtureEngine=engineSignature(root);
    await Promise.all(Array.from({length:workers},(_,i)=>new Promise((ok,fail)=>{
      const batch=tasks.filter((_,j)=>j%workers===i);
      const worker=new Worker(new URL(import.meta.url),{workerData:{dir:root,units,batch}});
      worker.on('message',row=>{rows.push(row);if(rows.length%80===0)console.error(rows.length+'/'+tasks.length)});
      worker.on('error',fail);worker.on('exit',n=>n?fail(Error('Worker exit '+n)):ok());
    })));
    assert.equal(engineSignature(root),fixtureEngine);
  }finally{
    if(fixture)rmSync(fixture,{recursive:true,force:true});
  }
  if(rows.length!==tasks.length||engineSignature(dir)!==engine)throw Error('Incomplete or modified snapshot');
  rows.sort((a,b)=>a.pair-b.pair||a.stage-b.stage);
  const inputs=hashValue([tasks,units]);
  if(rows.some(r=>!['win','loss','draw'].includes(r.outcome)))throw Error('Unresolved game');
  writeFileSync(output,JSON.stringify({part,strategy,opening,seed,engine,fixtureEngine,inputs,rows})+'\n');
  for(let m=1;m<=5;m++){
    const a=rows.filter(r=>(r.stage-1)%5===m-1);
    console.log('STAGE',m,a.filter(r=>r.outcome==='win').length,'/',a.length);
  }
}
