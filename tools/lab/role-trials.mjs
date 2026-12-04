// Equal-cost legal deployments in the player engine. Both seats play the same seed and exchanged decks.
import {readDeckSize,readRoster,readEconomy,engineSignature,scenarioFor,simulate,seeded} from './sim.mjs';
import {fingerprint} from './store.mjs';
import {writeFileSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
const [dir,output,variant,partition,n='66',shard='0',shards='1']=process.argv.slice(2);
const combos=['수호 수호 수호','돌격 돌격 돌격','화력 화력 화력','제어 제어 제어','지원 지원 지원','수호 수호 지원','수호 화력 지원','수호 제어 지원','돌격 화력 제어','저비용','자연','트루퍼'];
const factions=['union','black_comet','astra'],deckSize=readDeckSize(dir),units=readRoster(dir),economy=readEconomy(dir);
const config=JSON.parse(readFileSync(join(output,'candidates.json'))),candidate=config.variants[variant];
if(!candidate||!['train','holdout'].includes(partition))throw Error('Unknown experiment');
if(candidate.roles)Object.assign(economy.rolePassives,candidate.roles);
for(const [id,stats] of Object.entries(candidate.units||{}))Object.assign(units.find(u=>u.id===id),stats);
const balance=fingerprint({units,economy}),engine=engineSignature(dir),rows=[];
function line(faction,combo,seed){
 const random=seeded(seed),pool=units.filter(u=>u.faction===faction).map(u=>({u,draw:random()})).sort((a,b)=>a.draw-b.draw).map(x=>x.u);
 let trio=[];
 if(combo==='저비용')trio=pool.slice().sort((a,b)=>a.cost-b.cost).slice(0,3);
 else if(combo.includes(' '))for(const role of combo.split(' ')){const u=pool.find(u=>u.role===role&&!trio.includes(u));if(!u)throw Error(combo);trio.push(u)}
 return [...trio,...pool.filter(u=>!trio.includes(u))].slice(0,deckSize).map(u=>u.id);
}
for(let i=Number(shard);i<Number(n);i+=Number(shards)){
 const group=Math.floor(i/3),a=combos[group%combos.length],b=combos[(group*5+7+Math.floor(group/combos.length))%combos.length];
 const stage=1+(group+Math.floor(group/combos.length)*2+i%3)%10;
 for(const leg of [0,1]){
  const s=scenarioFor({units,deckSize,economy,seed:config.seeds[partition],stage,factionIds:factions,mirrors:false},i,leg,partition);
  const sets=leg?[b,a]:[a,b];
  s.decks=s.teams.map((f,j)=>line(f,sets[j],s.seed+((leg?1-j:j)+1)*401));
  s.tacticalStudy=true;s.eliteStudy=true;s.studyOpening=!sets.some(k=>k==='자연'||k==='트루퍼');
  s.policy=group%2?'campaign-ai':'interdiction';
  if(sets.includes('트루퍼')){s.commanders=sets.map(k=>k==='트루퍼'?'crew':'combined');s.investment='bank'}
  const r=simulate({units,scenario:s,engineDir:dir});
  rows.push({pair:i,leg,seed:s.seed,stage,teams:s.teams,sites:s.sites,policy:s.policy,decks:s.decks,formations:sets,winner:r.winner,reason:r.reason,ore:r.corium,deposits:r.deposits,seconds:r.seconds,round:r.round,passives:r.passives,tactics:r.tactics,study:r.study,survival:r.survival,engine,balance});
 }
}
writeFileSync(join(output,[variant,partition,shard].join('-')+'.jsonl.gz'),gzipSync(rows.map(x=>JSON.stringify(x)).join('\n')+'\n'));
