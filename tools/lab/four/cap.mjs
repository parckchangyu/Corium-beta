import fs from 'node:fs';
import path from 'node:path';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {scheduled} from './schedule.mjs';
import {readRoster} from '../sim.mjs';
const [root,dir,reference]=process.argv.slice(2);
const spec={units:readRoster(root),seed:14172026,deckSize:5,stage:1,stageCount:20,factionIds:['union','black_comet','astra','monarch']};
const baseline=fs.readFileSync(reference),vals=new Map();
for(const file of fs.readdirSync(dir).filter(x=>x.endsWith('.gz'))){
  for(const line of gunzipSync(fs.readFileSync(path.join(dir,file))).toString().trim().split('\n')){
    const {pair,leg,seed,teams,decks,winner,outcome}=JSON.parse(line);
    const q=scheduled(spec,pair,leg);
    assert.equal(q.seed,seed);assert.deepEqual(q.decks,decks);assert.deepEqual(q.teams,teams);
    assert.notEqual(outcome,'timeout');assert(baseline[pair]<=2);
    if(!vals.has(pair))vals.set(pair,{opponent:teams.find(f=>f!=='union'),base:baseline[pair]/2,legs:[]});
    const r=vals.get(pair);
    assert.equal(r.legs.length,leg);
    r.legs.push(winner===null?.5:Number(teams[winner]==='union'));
    if(leg===0&&teams[0]!=='union')r.base=1-r.base;
  }
}
assert.equal(vals.size,3420);
for(const f of ['all','black_comet','astra','monarch']){
  const scores=Array.from(vals.values()).filter(x=>f==='all'||x.opponent===f);
  let sum=0,sq=0,base=0;
  for(const r of scores){
    assert.equal(r.legs.length,2);
    const d=r.base-(r.legs[0]+r.legs[1])/2;sum+=d;sq+=d*d;base+=r.base;
  }
  const n=scores.length;
  console.log(f,JSON.stringify({pairs:n,cap50:base/n,cap30:(base-sum)/n,change:sum/n,ci95:1.96*Math.sqrt((sq/n-(sum/n)**2)/(n-1))}));
}
