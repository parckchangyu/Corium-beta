// Matched single-unit interventions. Reuse the complete match controller, AI, economy and skill loadout.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {Worker,isMainThread,workerData} from 'node:worker_threads';
import {scenarioFor,matchupsFor,seeded} from '../sim.mjs';
export const designs=[
  ['factor',7200,u=>u.rng>=2&&u.mov>=2,['actual','short','slow','both']],
  ['runner',3900,u=>u.rng===1&&u.mov>=4,['actual','slow']],
  ['arc',3600,u=>u.rng===3,['actual','line2','short']],
  ['anchor',900,u=>u.rng===2&&u.mov===1,['actual','short']],
  ['focus',2700,u=>u.rng>=3&&u.mov>=3,['actual','short','slow','both']]
];
export function design(spec,i){
  let k=i;
  for(const [kind,total,eligible,arms] of designs){
    if(k>=total){k-=total;continue}
    const pool=spec.units.filter(eligible);
    const focal=pool[k%pool.length],cycle=Math.floor(k/pool.length);
    const opponents=spec.factionIds.filter(x=>x!==focal.faction);
    const opponent=opponents[(cycle+k%pool.length)%3];
    const opening=(cycle+Math.floor(k%pool.length/3))%2===0;
    const position=Math.floor(cycle/6)%2;
    const m=matchupsFor(spec.factionIds,false).findIndex(p=>p.includes(opponent)&&p.includes(focal.faction));
    const qs=[0,1].map(leg=>{
      const q=scenarioFor({...spec,seed:14251513},6*i+m,leg,'train');
      const side=q.teams.indexOf(focal.faction),deck=q.decks[side],rand=seeded(q.seed+517);
      const slot=Math.floor(rand()*(opening?3:5));
      const old=deck.indexOf(focal.id);
      if(old>=0)deck[old]=deck[slot];
      deck[slot]=focal.id;
      assert.equal(new Set(deck).size,5);
      return Object.assign(q,{policy:position?'campaign-ai':'interdiction',eliteStudy:true,tacticalStudy:true,studyOpening:opening});
    });
    assert.deepEqual(qs[0].decks,qs[1].decks.slice().reverse());
    return {kind,arms,focal,opponent,opening,qs};
  }
  throw Error('out of range');
}
export async function reach({spec,host,match,n,shard,shards,out,count}){
  assert.equal(count,18300);
  if(isMainThread){
    fs.mkdirSync(out,{recursive:true});
    await Promise.all(Array.from({length:n},(_,i)=>new Promise((ok,fail)=>{
      const w=new Worker(new URL('./run.mjs',import.meta.url),{argv:process.argv.slice(2),workerData:i});
      w.once('error',fail);w.once('exit',v=>v?fail(Error('worker '+v)):ok());
    })));
    return;
  }
  const units=structuredClone(spec.units),run=host(units);
  const data=[];
  let games=0;
  for(let i=shard+workerData*shards;i<count;i+=shards*n){
    const {kind,focal,opponent,opening,arms,qs}=design(spec,i);
    const u=units.find(t=>t.id===focal.id);
    const row={i,kind,id:u.id,opponent,opening,seed:qs[0].seed,policy:qs[0].policy,arms:{}};
    const save=[u.rng,u.mov];
    try{
      for(const arm of arms){
        // Integer grid and floor(range) for cell generation. The next representable number
        // above 2 admits exactly the same distances as 2 but retains range>2 axial fire.
        // Mark only the stat used by basic fire. Keep u.rng at 2 for skill heuristics.
        u.rng=focal.rng-Number(['short','both','line2'].includes(arm));
        u.mov=focal.mov-Number(['slow','both'].includes(arm));
        if(arm==='line2')u.labLine=true;
        else delete u.labLine;
        assert(u.rng>=1&&u.mov>=1);
        row.arms[arm]=qs.map(q=>{
          const side=q.teams.indexOf(u.faction),r=match(run,q);
          assert.notEqual(r.outcome,'timeout');
          const used=r.tactics.sides[side].deployments;
          if(opening)assert.deepEqual(used.slice(0,3),q.decks[side].slice(0,3));
          const win=r.winner==null?.5:Number(r.winner===side);
          const hits=r.study.units.filter(t=>t.id===u.id);
          games++;
          return [win,Number(r.reason==='carrier-destroyed'&&win===1),Number(r.reason==='ore-goal'&&win===1),
            Number(used.includes(u.id)),Math.round(hits.reduce((s,t)=>s+t.dealt,0)),hits.reduce((s,t)=>s+t.crew,0),800-r.carrierHP[1-side],r.round];
        });
      }
    }finally{[u.rng,u.mov]=save;delete u.labLine}
    data.push(row);
    if(data.length%50===0)console.log(shard,workerData,games);
    if(process.env.LAB_SAMPLE&&data.length>=Number(process.env.LAB_SAMPLE))break;
  }
  fs.writeFileSync(path.join(out,'reach-'+shard+'-'+workerData+'.json'),JSON.stringify({balance:spec.balanceVersion,games,data}));
}
