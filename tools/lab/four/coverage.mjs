// Verify the scheduled coverage and the paired mirror before interpreting the match summaries.
import assert from 'node:assert/strict';
import {scheduled} from './schedule.mjs';
import {readRoster} from '../sim.mjs';
const spec={units:readRoster(process.argv[2]),seed:14231512,deckSize:5,stage:1,stageCount:20,factionIds:['union','black_comet','astra','monarch']};
const ids=new Set(spec.units.map(x=>x.id));
assert.equal(ids.size,80);
const all=new Map(),roles=new Map(),trio=new Map(),byMatch=new Map();
function add(map,k){map.set(k,(map.get(k)||0)+1)}
for(let pair=0;pair<182152;pair++){
  const a=scheduled(spec,pair,0,'holdout',155040);
  assert.equal(a.studyOpening,pair>=155040);
  add(byMatch,[a.teams.join('/'),a.policy,a.studyOpening].join('/'));
  for(const [i,deck] of a.decks.entries()){
    assert.equal(new Set(deck).size,5);
    assert(deck.every(x=>ids.has(x)));
    const key=deck.slice(0,a.studyOpening?3:5).sort().join('+');
    if(!a.studyOpening){
      add(all,key);
      add(roles,key+'/'+deck[0]);
    }else add(trio,key+'/'+a.teams[1-i]+'/'+deck[0]);
  }
}
function check(map,n,min,max){
  assert.equal(map.size,n);
  let low=Infinity,high=0;
  for(const x of map.values()){low=Math.min(low,x);high=Math.max(high,x)}
  assert.equal(low,min);assert.equal(high,max);
  console.log(n,low,high);
}
check(all,62016,5,5);
check(roles,310080,1,1);
check(trio,41040,1,2);
assert.equal(byMatch.size,24);
console.log('PASS. All 5-card decks, 3-card openings, captain combinations and opponents of opening trios.');
