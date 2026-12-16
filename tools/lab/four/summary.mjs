// Group by the assigned squad (intention to treat), the actual deployments, and the starting trio.
// Use a pair as the independent observation for intervals and patch effects.
import fs from 'node:fs';
import path from 'node:path';
import {gunzipSync,gzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {scheduled} from './schedule.mjs';
import {readRoster} from '../sim.mjs';
const [, ,root,dir,out,partition='train',limit='31008']=process.argv;
const factions=['union','black_comet','astra','monarch'];
const roster=readRoster(root),index=Object.fromEntries(roster.map(u=>[u.id,u]));
const spec={units:roster,seed:14261215,deckSize:5,stage:1,stageCount:20,factionIds:factions};
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const files=walk(dir),manifest=files.filter(p=>p.endsWith('.json')&&p.includes('manifest-')).map(p=>JSON.parse(fs.readFileSync(p)));
assert(manifest.length);
const {count,shards,mode,engine,balance,source,page}=manifest[0],seen=new Uint8Array(count);
assert.equal(manifest.length,shards);assert.equal(new Set(manifest.map(m=>m.shard)).size,shards);
const pairScores=new Uint8Array(count).fill(255);
import {source as expectedSource,engine as expectedEngine,revision,approved,version,page as expectedPage,inControl} from './lock.mjs';
const groups={standard:{},trio:{}};
const paired={},beforeScores=new Uint8Array(count).fill(255);
const beforeUnits={},afterUnits={};

const pairCount=(g,k,v)=>{
  const r=g[k]??={n:0,sum:0,sq:0};
  r.n++;r.sum+=v;r.sq+=v*v;return r;
};
const tab=(g,k)=>g[k]??={};
const inc=(o,k,v=1)=>o[k]=(o[k]||0)+v;
const add=(o,values)=>{for(const [key,v] of Object.entries(values))if(Number.isFinite(v))inc(o,key,v)};
const key=d=>d.slice().sort().join('+');
const winners=(rows,f)=>rows.map(r=>r.winner==null?.5:r.teams[r.winner]===f?1:0);
function inspect(rows){
  const [a,b]=rows;
  assert(a.leg===0&&b.leg===1&&a.pair===b.pair&&!seen[a.pair]);seen[a.pair]=1;
  const q=scheduled(spec,a.pair,0,partition,+limit);
  for(const [i,r] of rows.entries()){
    assert.equal(r.seed,q.seed);assert.equal(r.policy,q.policy);assert.equal(r.first,q.firstSide);assert.deepEqual(r.sites,q.sites);
    assert.equal(r.opening,q.studyOpening);assert.deepEqual(r.teams,i?q.teams.slice().reverse():q.teams);
    assert.deepEqual(r.decks,i?q.decks.slice().reverse():q.decks);
    assert(['win','loss','draw','timeout'].includes(r.outcome));
    if(r.opening)for(const s of [0,1])assert.deepEqual(r.sides[s].deployments.slice(0,3),r.decks[s].slice(0,3));
  }
  const g=groups[a.opening?'trio':'standard'];
  inc(g,'games',2);inc(tab(g,'sites'),a.sites[0],2);
  for(const r of rows){
    inc(tab(g,'reasons'),r.reason);inc(tab(g,'outcomes'),r.outcome);
    inc(tab(g,'winners'),r.winner===null?r.outcome:r.teams[r.winner]);
    if(r.winner===r.first)inc(g,'first');
    if(r.winner===0)inc(g,'seat0');
    for(const [id,m] of Object.entries(r.skills))add(tab(tab(g,'skills'),id),m);
    for(const [id,[n,v]] of Object.entries(r.passives))add(tab(tab(g,'passives'),id),{events:n,amount:v});
  }
  if(rows.some(r=>r.outcome==='timeout')){inc(g,'excluded',2);return}
  for(const [pos,f] of a.teams.entries()){
    const vs=a.teams[1-pos],deck=a.decks[pos],front=a.opening?deck.slice(0,3):deck;
    const [y,z]=winners(rows,f),v=(y+z)/2;
    if(pos===0)pairScores[a.pair]=Math.round(v*4);
    if(inControl(a.pair)){
      assert([0,.5,1].includes(a.controlScore)&&[0,.5,1].includes(b.controlScore));
      const old=(a.controlScore+b.controlScore)/2;
      if(pos===0)beforeScores[a.pair]=old*4;
      const prev=pos===0?old:1-old,change=v-prev;
      add(tab(paired,f),{n:1,before:prev,after:v,diff:change,sq:change*change});
      for(const id of front){pairCount(beforeUnits,id,prev);pairCount(afterUnits,id,v)}
    }else assert.equal(a.controlScore,undefined);
    const side=pairCount(tab(g,'factions'),f,v);
    pairCount(tab(g,'matchups'),f+'/'+vs,v);
    pairCount(tab(g,'policies'),f+'/'+a.policy,v);
    pairCount(tab(g,'squads'),key(front),v);
    if(a.opening)pairCount(tab(g,'trioOpponents'),key(front)+'/'+vs,v);
    for(const id of front){
      const u=pairCount(tab(g,'units'),id,v);
      for(let i=0;i<2;i++){const r=rows[i];if(r.winner!=null&&r.teams[r.winner]===f)inc(u,r.reason)}
      pairCount(tab(g,'unitPolicy'),id+'/'+a.policy,v);
      if(deck[0]===id)pairCount(tab(g,'captains'),id,v);
      for(const id2 of front)if(id<id2)pairCount(tab(g,'duos'),id+'+'+id2,v);
      for(const role of new Set(front.filter(x=>x!==id).map(x=>index[x].role)))pairCount(tab(g,'partners'),id+'/'+role,v);
      pairCount(tab(g,'vs'),id+'/'+vs,v);
      if(!a.opening)for(const other of a.decks[1-pos])pairCount(tab(g,'opponents'),id+'/'+other,v);
    }
    for(const r of rows){
      const s=r.teams.indexOf(f),stat=r.sides[s],here=r.winner===null?.5:Number(r.winner===s);
      add(side,{seconds:r.seconds,round:r.round,spent:stat.spent,deaths:stat.deaths,crewKills:stat.crewKills,arrivals:stat.arrivals,
        loads:stat.loads,central:stat.central,deploys:stat.deployments.length,ore:r.corium[s],centralTime:stat.centralTime,damage:stat.damage.reduce((x,y)=>x+y,0)});
      if(r.winner===s)inc(side,r.reason);
      const phases=Object.entries(r.lineups[s]);
      const full=phases.filter(([ids])=>ids.split('+').length===3).reduce((sum,[,n])=>sum+n,0);
      add(side,{full,anyFull:Number(full>0),empty:Number(!stat.deployments.length)});
      for(const id of new Set(stat.deployments))add(tab(tab(g,'deployed'),id),{games:1,win:here});
      for(const u of r.units.filter(u=>u.side===s)){
        const m=tab(tab(g,'deployed'),u.id);
        add(m,{deploys:1,alive:u.alive,dealt:u.dealt,taken:u.taken,crew:u.crew,elites:u.elites,linkArmor:u.linkArmor,linkDamage:u.linkDamage});
        inc(side,'alive',u.alive);
        for(const [id,[n,value]] of Object.entries(u.abilities))add(tab(tab(g,'abilityByUnit'),u.id+'/'+id),{events:n,value});
        for(const [i,n] of (u.links||[]).entries()){inc(side,'adj'+i,n);inc(m,'adj'+i,n)}
      }
      const fieldPairs=new Map();
      for(const [ids,phases] of Object.entries(r.lineups[s])){
        const list=ids.split('+');
        if(list.length===3)add(tab(tab(g,'fieldTrios'),ids),{phases,games:1,win:here});
        for(const id of list)for(const other of list)if(id<other){
          const key=id+'+'+other;fieldPairs.set(key,(fieldPairs.get(key)||0)+phases);
        }
      }
      for(const [key,phases] of fieldPairs)add(tab(tab(g,'fieldPairs'),key),{phases,games:1,win:here});
    }
  }
}
for(const m of manifest){
  assert(m.count===count&&shards===m.shards&&mode===m.mode&&m.source===source&&m.engine===engine&&m.balance===balance);
  assert(m.start===Math.floor(count*m.shard/shards)&&m.end===Math.floor(count*(m.shard+1)/shards)&&m.games===2*(m.end-m.start));
  for(let i=0;i<m.n;i++){
    const f=files.filter(p=>p.endsWith('/rows-'+m.shard+'-'+i+'.gz'));assert.equal(f.length,1);
    const lines=gunzipSync(fs.readFileSync(f[0])).toString().trim().split('\n');
    let j=0;
    for(let p=m.start+i;p<m.end;p+=m.n){
      const a=JSON.parse(lines[j++]),b=JSON.parse(lines[j++]);assert.equal(a.pair,p);inspect([a,b]);
    }
    assert.equal(lines.length,j);
  }
}
assert(seen.every(Boolean));assert.equal(count,500000);
assert.equal(groups.standard.games,930240);assert.equal(groups.trio.games,69760);
assert.equal(groups.standard.games+groups.trio.games,1000000);
assert.equal(source,expectedSource);
assert.equal(balance,revision);
for(const [k,g] of Object.entries(groups)){
  if(!g.games)continue;
  console.log(k,g.games,g.outcomes,g.reasons,'squads',Object.keys(g.squads).length,'field trios',Object.keys(g.fieldTrios).length);
  for(const [f,u] of Object.entries(g.factions))console.log(f,(100*u.sum/u.n).toFixed(2),'deploys',(u.deploys/u.n/2).toFixed(2),'life',(u.alive/u.deploys).toFixed(1),'damage/100',(100*u.damage/u.spent).toFixed(1),'links',u.adj2);
  if(k==='standard'&&g.games>=62016)assert.equal(Object.keys(g.squads).length,62016);
  if(k==='trio'&&g.games>=13680){assert.equal(Object.keys(g.squads).length,4560);assert.equal(Object.keys(g.trioOpponents).length,13680)}
}
assert.equal(engine,expectedEngine);assert.equal(page,expectedPage);
assert.equal(beforeScores.filter(v=>v!==255).length,46512);
assert.equal(pairScores.filter(v=>v===255).length,0);
const control={games:93024,factions:{},beforeUnits,afterUnits};
for(const [id,a] of Object.entries(paired)){
  assert.equal(a.n,23256);
  control.factions[id]={before:100*a.before/a.n,after:100*a.after/a.n,
    ci:196*Math.sqrt((a.sq-a.diff**2/a.n)/(a.n*(a.n-1))),n:a.n};
}
console.log('same-engine paired changes',control.factions);
fs.writeFileSync(out+'.control.json',JSON.stringify(control));
fs.writeFileSync(out+'.before',beforeScores);
fs.writeFileSync(out+'.roster.json',JSON.stringify(roster));
fs.writeFileSync(out+'.pairs',pairScores);
fs.writeFileSync(out,JSON.stringify({source,page,engine,balance,mode,count,groups,approved,version}));

const focus={};
for(const [k,g] of Object.entries(groups)){
  const {squads,fieldPairs,fieldTrios,trioOpponents,opponents,partners,duos,abilityByUnit,skills,...agg}=g;
  const topByFaction=(data,n)=>Object.fromEntries(['U','B','A','M'].map(f=>[f,Object.entries(data).filter(([id])=>id.startsWith(f)).sort((a,b)=>b[1].sum/b[1].n-a[1].sum/a[1].n).slice(0,n)]));
  focus[k]={...agg,duos:topByFaction(duos,10),squadCount:Object.keys(squads).length,trioCount:Object.keys(fieldTrios).length,trioVs:Object.keys(trioOpponents||{}).length};
}
const digest=gzipSync(JSON.stringify(focus)).toString('base64');
for (let i=0;i<digest.length;i+=2000)console.log('CORIUM_DATA '+digest.slice(i,i+2000));
