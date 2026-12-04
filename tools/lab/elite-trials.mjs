import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import {gzipSync} from 'node:zlib';
import {engineSignature,readDeckSize,readRoster,scenarioFor,simulate} from './sim.mjs';

const [dist,version,partition,out,number='60',worker='0',workers='1',deckFile]=process.argv.slice(2);
if(!out||!['train','holdout'].includes(partition))throw Error('elite-trials DIST VERSION train|holdout OUTDIR [PAIRS WORKER WORKERS]');
const studySeed=Number(process.env.CORIUM_STUDY_SEED||417230);
const recommended=deckFile&&JSON.parse(readFileSync(deckFile,'utf8'));
const deckSize=readDeckSize(dist),units=readRoster(dist),signature=engineSignature(dist),rows=[];
for(let pair=Number(worker);pair<Number(number);pair+=Number(workers)){
  for(const leg of [0,1]){
    const spec={units,deckSize,mirrors:true,engineVersion:version,seed:recommended?690182:studySeed,stage:1+(pair+Math.floor(pair/10)*3)%10};
    const s=scenarioFor(spec,pair,leg,partition);
    const block=Math.floor(pair/6);
    const cohort=recommended?'recommended':['lineup','natural','lineup','economy','lineup'][block%5];
    if(cohort==='economy'){
      s.commanders=leg?['crew','combined']:['combined','crew'];
      s.investment=['combat','bank','mining'][Math.floor(block/5)%3];
    }
    if(recommended)s.decks=s.teams.map((team,side)=>recommended[team][(block+(s.teams[0]===s.teams[1]?side^leg:0))%2].slice(0,deckSize));
    s.studyOpening=cohort==='lineup'||!!recommended;s.eliteStudy=true;
    s.policy=(pair+block)%2?'campaign-ai':'interdiction';
    const r=simulate({units,scenario:s,engineDir:dist});
    rows.push({...r,decks:s.decks,cohort,commanders:s.commanders,signature});
  }
}
mkdirSync(out,{recursive:true});
writeFileSync(path.join(out,version+'-'+(recommended?'decks':partition)+'-'+worker+'.jsonl.gz'),gzipSync(rows.map(r=>JSON.stringify(r)).join('\n')+'\n'));
