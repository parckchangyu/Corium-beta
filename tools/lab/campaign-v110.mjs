// Fixed player policies make campaign pressure comparable across releases.
// Their clearance rate describes the policy, not human players.
import {readDeckSize,readRoster,readEconomy,simulate,scenarioFor,seeded} from './sim.mjs';
import {gzipSync} from 'node:zlib';
import {writeFileSync} from 'node:fs';
const [dir,output,kind='campaign',pairs='3']=process.argv.slice(2);
const deckSize=readDeckSize(dir),units=readRoster(dir),economy=readEconomy(dir),teams=['union','black_comet','astra'];
const enemies=['astra','union','black_comet','astra','union','black_comet','astra','union','black_comet','astra'];
const records=[],campaign=kind==='campaign'||kind==='standard';
for(let stage=1;stage<=10;stage++)for(let sample=0;sample<Number(pairs);sample++){
  const s=scenarioFor({units,deckSize,economy,stage,seed:110907},10*sample+stage,0,'holdout');
  const own=teams[(sample+stage)%3],enemy=campaign?enemies[stage-1]:own;
  const random=seeded(s.seed);
  function deck(faction){
    const ids=units.filter(u=>u.faction===faction).map(u=>u.id);
    for(let j=ids.length-1;j>0;j--){const k=Math.floor(random()*(j+1));[ids[j],ids[k]]=[ids[k],ids[j]]}
    return ids.slice(0,deckSize);
  }
  s.teams=[own,enemy];s.decks=[deck(own),deck(enemy)];s.policy='campaign-ai';s.investment='bank';
  s.campaignDifficulty=kind==='campaign';s.tacticalStudy=true;
  if(!campaign){s.decks[1]=s.decks[0].slice();s.deckSeeds[1]=s.deckSeeds[0]}
  for(const leg of campaign?[0]:[0,1]){
    s.commanders=campaign?['combined','campaign']:leg?['combined','crew']:['crew','combined'];
    const r=simulate({units,scenario:s,engineDir:dir});
    records.push({stage,sample,leg,seed:s.seed,decks:s.decks,teams:s.teams,commanders:s.commanders,
      reason:r.reason,winner:r.winner,playerWon:r.winner===0,crewOnlyWon:kind==='crew'&&r.winner===leg,
      ore:r.corium,rounds:r.round,seconds:r.seconds,deposits:r.deposits});
  }
}
writeFileSync(output,gzipSync(records.map(r=>JSON.stringify(r)).join('\n')+'\n'));
