// Paired, equal-policy comparisons. Boss/mirror controls are kept out of the duel objective.
import fs from 'node:fs';
import path from 'node:path';
import {gzipSync} from 'node:zlib';
import {readDeckSize,readRoster,readEconomy,engineSignature,simulate,scenarioFor} from './sim.mjs';
import {fingerprint} from './store.mjs';

const [dist,folder,variant,partition,count,shard='0',shards='1']=process.argv.slice(2);
const pairCount=Number(count),worker=Number(shard),workerCount=Number(shards);
if(!['train','holdout','control'].includes(partition)||!Number.isInteger(pairCount)||pairCount<1||
    !Number.isInteger(workerCount)||workerCount<1||!Number.isInteger(worker)||worker<0||worker>=workerCount){
  throw Error('faction-trials V100_DIST EXPERIMENT_DIR VARIANT train|holdout|control PAIRS [SHARD SHARDS]');
}
const config=JSON.parse(fs.readFileSync(path.join(folder,'candidates.json')));
const curated=JSON.parse(fs.readFileSync(new URL('../../docs/research/elite-v100/decks.json',import.meta.url)));
const candidate=config.variants[variant],deckSize=readDeckSize(dist),units=readRoster(dist),economy=readEconomy(dist);
if(!candidate)throw Error('Unknown balance candidate: '+variant);
for(const part of candidate.parts)for(const [id,patch] of Object.entries(config.packages[part])){
  Object.assign(units.find(u=>u.id===id),patch);
}
economy.factions.astra.healRate=candidate.heal;
for(const [id,patch] of Object.entries(candidate.factions||{}))Object.assign(economy.factions[id],patch);
const finalStage=fs.existsSync(path.join(dist,'territos/v17/environment.js'))?20:10;
const signature=engineSignature(dist),balance=fingerprint({units,economy});
const seed=(config.seeds||{train:841923,holdout:5931042,control:371024})[partition];
const rows=[],sides=['union','black_comet','astra'];
for(let pair=worker;pair<pairCount;pair+=workerCount){
  const group=Math.floor(pair/3),stage=1+group%(finalStage-1),repeat=Math.floor(group/(finalStage-1));
  const control=partition==='control';
  const mode=control?(group%2?'boss':'mirror'):['natural','lineup','natural','curated'][repeat%4];
  for(const leg of [0,1]){
    // The registry enumerates the three cross-faction draws before its three mirrors.
    const scenarioPair=mode==='mirror'?6*group+3+(pair%3):pair;
    const scenario=scenarioFor({units,deckSize,economy,seed,stageCount:finalStage,stage:mode==='boss'?finalStage:stage,
      mirrors:mode==='mirror',factionIds:sides,balanceVersion:balance,engineVersion:signature},
      scenarioPair,leg,partition==='train'?'train':'holdout');
    scenario.tacticalStudy=true;
    scenario.studyOpening=mode==='lineup'||mode==='curated';
    scenario.policy=(group+Math.floor(repeat/2)+pair%3)%2?'campaign-ai':'interdiction';
    if(mode==='curated'){
      scenario.decks=scenario.teams.map((id,seat)=>{
        const contestant=leg?1-seat:seat;
        return curated[id][(contestant?Math.floor(group/2):group)%2].slice(0,deckSize);
      });
    }
    const r=simulate({units,scenario,engineDir:dist});
    rows.push({pair,leg,seed:scenario.seed,stage:scenario.stage,teams:r.teams,sites:r.sites,first:r.firstSide,
      policy:r.policy,commandSeconds:r.commandSeconds,commandWindows:r.commandWindows,mode,decks:scenario.decks,winner:r.winner,reason:r.reason,ore:r.corium,seconds:r.seconds,
      rounds:r.round,deposits:r.deposits,survival:r.survival,passives:r.passives,tactics:r.tactics,
      deployed:r.deployed,healed:r.passives?.resonance?.total||0,plunder:r.passives?.plunder?.total||0,signature,balance});
  }
}
fs.writeFileSync(path.join(folder,[variant,partition,shard].join('-')+'.jsonl.gz'),gzipSync(rows.map(r=>JSON.stringify(r)).join('\n')+'\n'));
