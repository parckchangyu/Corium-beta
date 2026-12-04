// Paired economic trials. Mirror the faction, deck, draw seed and map, then swap commanders.
import {existsSync} from 'node:fs';
import path from 'node:path';
import {readDeckSize,readRoster,readEconomy,scenarioFor,simulate,shippedDist} from './sim.mjs';
const [variant='baseline',partition='train',requested='6',investment='combat',opponent='combined',eliteDamagePercent,trialSeed='89090']=process.argv.slice(2);
const engineDir=process.env.CORIUM_TRIAL_ENGINE||shippedDist;
const regularStages=existsSync(path.join(engineDir,'territos/v17/environment.js'))?19:9;
const candidates={
  ...Object.fromEntries([100,75,60].map(attackPercent=>['attack'+attackPercent,{...readEconomy(engineDir).trooperCombat,attackPercent}])),
  baseline:{hpPerLevel:12,contactDamage:16,eliteDamageTakenPercent:100},
  drill:{hpPerLevel:10,contactDamage:16,eliteDamageTakenPercent:100},
  precision:{hpPerLevel:12,contactDamage:14,eliteDamageTakenPercent:100},
  light:{hpPerLevel:10,contactDamage:12,eliteDamageTakenPercent:110},
  field:{hpPerLevel:8,contactDamage:9,eliteDamageTakenPercent:125},
  heavy:{hpPerLevel:6,contactDamage:7,eliteDamageTakenPercent:145}
};
if(!(variant in candidates)||!['train','holdout'].includes(partition)||!['combat','mining','bank'].includes(investment)||!['combined','campaign'].includes(opponent))throw Error('Invalid trial');
const deckSize=readDeckSize(engineDir),units=readRoster(engineDir),economy={...readEconomy(engineDir),trooperCombat:candidates[variant]};
if(eliteDamagePercent!==undefined){
  const n=Number(eliteDamagePercent);
  if(!Number.isInteger(n)||n<25||n>250)throw Error('Elite damage percentage must be 25–250');
  economy.trooperCombat={...economy.trooperCombat,eliteDamageTakenPercent:n};
}
const seed=Number(trialSeed);
if(!Number.isSafeInteger(seed)||seed<0)throw Error('Expected a nonnegative seed');
const pairs=Number(requested),factions=['union','black_comet','astra'];
if(!Number.isInteger(pairs)||pairs<1)throw Error('Expected a positive pair count');
for(let i=0;i<pairs;i++){
  const faction=factions[i%3],stage=1+(i*5+Math.floor(i/3)*2)%regularStages;
  const common=scenarioFor({units,deckSize,factionIds:[faction],mirrors:true,stage,seed,economy},i,0,partition);
  for(const pure of [0,1]){
    const scenario={...common,decks:[common.decks[0],common.decks[0]],deckSeeds:[common.deckSeeds[0],common.deckSeeds[0]],
      commanders:pure?[opponent,'crew']:['crew',opponent],policy:opponent==='campaign'?'campaign-ai':'interdiction',investment};
    const match=simulate({units,scenario,engineDir}),mixed=1-pure;
    if(match.eliteCounts[pure]!==0)throw Error('Crew-only seat deployed an elite');
    console.log(JSON.stringify({variant,eliteDamageTakenPercent:economy.trooperCombat.eliteDamageTakenPercent,seed:common.seed,partition,investment,opponent,pair:i,pure,faction,stage,sites:scenario.sites,first:scenario.firstSide,
      result:match.winner==null?match.outcome:match.winner===pure?'crew':'combined',reason:match.reason,
      elitePurchases:match.eliteCounts[mixed],crewUpgrades:match.investment[pure],mixedUpgrades:match.investment[mixed],
      skills:match.skills,deposits:match.deposits,ore:match.corium,round:match.round,seconds:match.seconds}));
  }
}
