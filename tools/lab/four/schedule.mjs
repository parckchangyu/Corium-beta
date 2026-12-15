// Each block of six pairs draws every cross-faction matchup exactly once.
// 31,008 pairs cover 4 * 15,504 decks. 6,840 pairs expose each trio to all three other factions.
import {seeded,matchupsFor,scenarioFor} from '../sim.mjs';
import assert from 'node:assert/strict';
function combinations(ids,k,start=0,d=[],list=[]){
  if(d.length===k){list.push(d.slice());return}
  for(let i=start;i<=ids.length-k+d.length;i++){d.push(ids[i]);combinations(ids,k,i+1,d,list);d.pop()}
  return list;
}
function shuffle(a,r){
  for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[j],a[i]]=[a[i],a[j]]}
  return a;
}
const maps=new Map();
export function scheduled(spec,pair,leg,partition='train',natural=31008){
  const q=scenarioFor(spec,pair,leg,partition),m=pair%6,group=Math.floor(pair/6);
  const trio=pair>=natural;
  const matches=matchupsFor(spec.factionIds,false);
  const index=trio?Math.floor((pair-natural)/6):group*3;
  q.decks=q.teams.map((team,seat)=>{
    const id=spec.factionIds.indexOf(team), opponent=spec.factionIds.indexOf(q.teams[1-seat]);
    const order=matches.slice(0,m).filter(match=>match.includes(team)).length;
    const pos=trio?index:index+order,size=trio?1140:15504,cycle=Math.floor(pos/size);
    const key=[partition,id,trio,cycle,trio?opponent:0].join('/');
    const pool=spec.units.filter(u=>u.faction===team).map(u=>u.id).sort();
    if(!maps.has(key)){
      const g=seeded(spec.seed+(partition==='train'?0:9734017)+id*45737+cycle*13013+(trio?750111+opponent*701:0));
      const choices=shuffle(combinations(pool,trio?3:5),g);
      assert.equal(choices.length,size);
      maps.set(key,choices);
    }
    const r=seeded(q.seed+id*1979+909);
    const front=shuffle(maps.get(key)[pos%size].slice(),r);
    if(partition==='holdout'){
      // Counterbalance every captain slot, including all 5 possible captains per 5-card deck.
      const leader=front.slice().sort()[(cycle+id+pool.indexOf(front.slice().sort()[0]))%front.length];
      front.splice(front.indexOf(leader),1);front.unshift(leader);
    }
    return trio?front.concat(shuffle(pool.filter(x=>!front.includes(x)),r).slice(0,2)):front;
  });
  return Object.assign(q,{studyOpening:trio,eliteStudy:true,tacticalStudy:true,policy:group%2?'campaign-ai':'interdiction'});
}
