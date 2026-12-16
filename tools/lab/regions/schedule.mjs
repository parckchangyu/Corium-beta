import {seeded,matchupsFor,scenarioFor} from '../sim.mjs';

// All five-unit squads and all three-unit openers in every faction matchup.
const names=['union','black_comet','astra','monarch'];
const prefixes=['U','B','A','M'];
const matchups=matchupsFor(names,false);
const combinations=n=>{
  const rows=[];
  const walk=(start,chosen)=>{
    if(chosen.length===n){rows.push(chosen);return}
    for(let i=start;i<=20-n+chosen.length;i++)walk(i+1,[...chosen,i]);
  };
  walk(0,[]);return rows;
};
const five=combinations(5),three=combinations(3);
function shuffle(a,random){
  for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
  return a;
}
const cache=new Map();
function draw(rows,seed,lane,k){
  const pass=Math.floor(k/rows.length);
  const key=[seed,rows.length,lane,pass].join('/');
  let order=cache.get(key);
  if(!order){
    const r=seeded((seed^Math.imul(lane+1,0x9e3779b1)^Math.imul(pass+1,0x287a8c37)^rows.length)>>>0);
    order=shuffle(Uint16Array.from(rows,(_,i)=>i),r);
    cache.set(key,order);
  }
  const rank=order[k%rows.length];
  const members=rows[rank].slice();
  // Randomize the starting captain independently per deck, then rotate.
  const r=seeded((seed^Math.imul(lane+1,0x70a2cf7b)^Math.imul(rank+1,0x82ac6f3d))>>>0);
  const first=members.splice((pass+Math.floor(r()*members.length))%members.length,1)[0];
  const random=seeded((seed^Math.imul(lane+1,0x35ce38ed)^Math.imul(k+1,0x3c6ef371))>>>0);
  shuffle(members,random);members.unshift(first);
  if(rows===three)while(members.length<5){
    const next=Math.floor(random()*20);
    if(!members.includes(next))members.push(next);
  }
  return members;
}
export function scheduled(spec,pair,leg,region=0){
  const seed=spec.seed??14261215;
  const natural=116280,partition="holdout";
  const forced=pair>=natural;
  const local=forced?pair-natural:pair;
  // The final two pairs use disjoint matchups, keeping each faction at 62,500 pairs per region.
  const last=pair===124999;
  const lane=last?2:local%6;
  const index=Math.floor(local/6);
  const factionIds=last?[names[0],names[2],names[3],names[1]]:names;
  const base=scenarioFor({...spec,seed,factionIds,stage:1+pair%5+5*region,stageCount:20,deckSize:5,mirrors:false},pair,leg,partition);
  const decks=matchups[lane].map((team,side)=>{
    const prefix=prefixes[names.indexOf(team)];
    return draw(forced?three:five,seed,lane*2+side,index).map(i=>prefix+String(i+1).padStart(2,'0'));
  });
  return {...base,key:base.key+'-r'+region,campaignDifficulty:false,decks:leg?decks.reverse():decks,studyOpening:forced,eliteStudy:true,tacticalStudy:true,
    policy:((index+lane+(forced&&lane===1?1:0))%2===0?'campaign-ai':'interdiction')};
}
