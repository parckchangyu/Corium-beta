import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {isMainThread,Worker,workerData,parentPort} from 'node:worker_threads';
import {candidate,records} from './roster.mjs';
import {skills} from './skills.mjs';

const names=['union','black_comet','astra','monarch'];
const dir=process.env.CORIUM_PLAYER||process.argv[2];
const baseSeed=Number(process.env.SEED||1631000);
assert.ok(Number.isSafeInteger(baseSeed));
const mixed=process.env.MIXED==='1';
const base=readFileSync(join(dir||workerData.dir,'territos/captains.js'),'utf8').split('const UNITS = ')[1];
const legacy=JSON.parse(base.slice(0,base.indexOf('\n];')+2));
assert.equal(legacy.length,80);
const jobs=[];
for(let stage=1;stage<=20;stage++)for(let i=0;i<4;i++)for(let j=i+1;j<4;j++){
  const seed=baseSeed+stage*100+i*10+j,site=seed%4;
  const teams=[names[i],names[j]];
  const decks=teams.map(f=>{
    const ids=records.filter(u=>u.faction===f).map(u=>u.id);
    const offset=(stage-1)%ids.length;
    return ids.slice(offset).concat(ids.slice(0,offset));
  });
  if(mixed){
    // Half of the stages per faction pairing use the older roster on each side.
    const old=(stage+i+j)%2,all=legacy.filter(u=>u.faction===teams[old]).map(u=>u.id);
    // A coprime stride covers all twenty legacy identities over 20 stages.
    decks[old]=Array.from({length:5},(_,k)=>all[(stage*7+i*3+j*5+k*3)%20]);
  }
  for(let side=0;side<2;side++)jobs.push({stage,seed,sites:[site,(site+2)%4],firstSide:seed%2,
    teams:side?teams.slice().reverse():teams,decks:side?decks.slice().reverse():decks,
    deckSeeds:side?[seed+2,seed+1]:[seed+1,seed+2],commandSeconds:50,maxSeconds:5550,campaignDifficulty:false,policy:'campaign-ai'});
}
if(isMainThread){
  const parts=Number(process.env.PARTS||4);
  const rows=(await Promise.all(Array.from({length:parts},(_,index)=>new Promise((resolve,reject)=>{
    const worker=new Worker(new URL(import.meta.url),{workerData:{index,parts,dir}});
    worker.once('message',resolve);worker.once('error',reject);
  })))).flat().sort((x,y)=>x.index-y.index);
  assert.equal(rows.length,240);
  const total=fn=>rows.reduce((sum,r)=>sum+fn(r),0);
  const summary={baseSeed,mixed,games:rows.length,meanRound:total(x=>x.round)/rows.length,teams:Object.fromEntries(names.map(f=>
    [f,{games:total(x=>+x.teams.includes(f)),wins:total(x=>+(x.win===f))}])),
    casts:Object.fromEntries(skills.map(s=>[s.id,total(x=>x.casts[s.id])])),deployed:new Set(rows.flatMap(x=>x.deployed)).size};
  if(mixed)summary.candidates=Object.fromEntries(names.map(f=>{
    const active=rows.filter(r=>Number(r.decks[r.teams.indexOf(f)]?.[0].slice(1))>=21);
    return [f,{games:active.length,wins:active.filter(r=>r.win===f).length}];
  }));
  console.log(summary);
  writeFileSync(process.env.OUTPUT||new URL('./paired-results.json',import.meta.url),JSON.stringify({summary,rows},null,2));
}else{
  const {index,parts,dir}=workerData;
  const worker=candidate(readFileSync(join(dir,'campaign-study.js'),'utf8'));
  const play=new Function('self','globalThis','Math','setTimeout','clearTimeout',worker+
    '\n FactionRegistry.validate();return driveMatch;')({}, {}, Object.create(Math),()=>{},()=>{});
  const rows=[];
  for(let i=index;i<jobs.length;i+=parts){
    const s=jobs[i],r=play(s);
    assert.notEqual(r.outcome,'timeout');
    assert.ok(r.corium.every(Number.isFinite)&&r.carrierHP.every(Number.isFinite));
    assert.ok(r.round>=1&&r.round<=50);
    const casts=Object.fromEntries(skills.map(s=>[s.id,r.skills[s.id]?.casts||0]));
    rows.push({index:i,stage:s.stage,teams:s.teams,decks:s.decks,win:s.teams[r.winner]??null,reason:r.reason,round:r.round,casts,deployed:[...new Set(r.deployed)]});
  }
  parentPort.postMessage(rows);
}
