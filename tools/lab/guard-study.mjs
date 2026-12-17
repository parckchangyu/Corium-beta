import {seeded,readRoster,simulate} from './sim.mjs';
import {readFileSync} from 'node:fs';
const [engineDir,part,count,offset=0]=process.argv.slice(2),units=readRoster(engineDir);
const release=JSON.parse(readFileSync(engineDir+'/territos/captains.js','utf8').match(/Object.freeze\((.*)\);/)[1]);
const teams=[...new Set(units.map(u=>u.faction))];
const pairs=teams.flatMap((a,i)=>teams.slice(i+1).map(b=>[a,b]));
for(let j=+offset;j<+offset+Number(count);j++){
 const seed=517000+j, pair=pairs[part],site=j%4;
 const hands=pair.map(team=>{
   const rand=seeded(seed+teams.indexOf(team)*10000);
   return units.filter(u=>u.faction===team).map(u=>[rand(),u.id]).sort((a,b)=>a[0]-b[0]).slice(0,5).map(x=>x[1]);
 });
 for(let leg=0;leg<2;leg++){
   const order=a=>leg?a.slice().reverse():a;
   const scenario={...release,seed,stage:[1,5,10,15,20][j%5],teams:order(pair),decks:order(hands),deckSeeds:order([seed+9,seed+11]),sites:[site,(site+2)%4],firstSide:j%2,policy:'campaign-ai',maxSeconds:3600,commandSeconds:10,tacticalStudy:true};
   const r=simulate({units,scenario,engineDir});
   console.log(JSON.stringify([part,j,leg,r.winner==null?null:r.winner^leg,r.reason,r.round,r.deployed,r.tactics?.units]));
 }
}
