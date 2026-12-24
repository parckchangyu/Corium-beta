// Examples: node tools/lab/beta/field-ai/study.mjs build/three-beta out.json links 120 2
// Use stages 480 for campaign pressure, field 10000 / 100000 for independent holdouts.
// Each pair swaps seats, including the original hands. No saved accounts are read.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import {readRoster,scenarioFor,hashValue,seeded} from '../../sim.mjs';

const ids=['union','black_comet','astra','monarch'];
// Frozen first suggestions from the 1.600 release. Preserve them even if recommendations change.
const themes=[
  ['U20','U10','U12','U18','U19'],['B16','B13','B17','B02','B03'],
  ['A19','A16','A02','A12','A15'],['M16','M07','M02','M20','M13']
];
const skills=['FU03','FB01','SA02','FM02'];

function scenario(spec,index){
  const {kind}=spec,pair=Math.floor(index/2),leg=index%2;
  if(kind==='links'){
    const n=Math.floor(pair/6),[i,j]=[[0,1],[0,2],[0,3],[1,2],[1,3],[2,3]][pair%6];
    const seed=2654000+n*17+i*4+j,order=leg?[j,i]:[i,j],site=(n+i+j)%4;
    return {pair,leg,stage:1+(n*7+i*4+j)%20,seed,teams:order.map(k=>ids[k]),decks:order.map(k=>themes[k].slice()),
      deckSeeds:leg?[seed+2,seed+1]:[seed+1,seed+2],sites:[site,(site+2)%4],firstSide:(n+i)%2,commandSeconds:spec.commandSeconds,
      maxSeconds:spec.maxSeconds,campaignDifficulty:false,policy:'campaign-ai'};
  }
  const stage=1+Math.floor(pair/6)%20;
  const s=scenarioFor({...spec,stage,deckSize:5,stageCount:20,factionIds:ids,policy:'campaign-ai'},pair,leg,'holdout');
  s.campaignDifficulty=kind==='stages';
  return s;
}

function run(spec){
  const {source,start,stop}=spec;
  // Instrument reads at AI decision boundaries only for the tiny links cohort.
  // Scripted pressure compares the first AI deployment and first hull damage.
  const observer=`
    const planBefore=SeasonActives.ai;
    let seen,first,damage;
    SeasonActives.ai=function(){
      if(state.elapsed>=(state.nextSkillThink||0)){
        if(sample==='stages'){
          if(!first&&state.captains.some(c=>c.side===1&&c.live&&!c.boss))first=state.round;
          if(!damage&&state.carrierHP[0]<state.carrierMaxHP)damage=state.round;
        }else if(sample==='links'&&state.phase==='action'){
          for(const u of state.captains){
            if(!u.live||!state.skillSides.includes(u.side))continue;
            const id=u.activeSkills.find(v=>skills.includes(v));
            if(!id)continue;
            const rule=FieldAbilities.skillFor(u,id);
            const targets=id==='FM02'?state.royalMarks.filter(t=>t.side===u.side&&t.round<=state.round&&t.follow):[...state.captains,...state.troops];
            if(targets.some(t=>FieldAbilities.valid(u.side,u,t,id)&&SeasonActives.chainHint(u,t,rule)))seen[id]++;
          }
        }
      }
      return planBefore();
    }
    return s=>{
      first=damage=null;
      seen=Object.fromEntries(skills.map(k=>[k,0]));
      const value=driveMatch(s);
      return {value,first,damage,seen};
    };
  `;
  const play=new Function('self','Math','sample','skills',source+'\n'+(spec.kind==='field'?'return s=>({value:driveMatch(s)})':observer))({},Object.create(Math),spec.kind,skills);
  const results=[];
  for(let i=start;i<stop;i++){
    const s=scenario(spec,i);
    const {value:v,seen,first,damage}=play(s);
    assert.ok(v.corium.every(Number.isFinite)&&v.carrierHP.every(Number.isFinite));
    assert.ok(Number.isFinite(v.seconds)&&v.seconds>0);
    results.push({index:i,seconds:v.seconds,stage:s.stage,site:s.sites[0],firstSide:s.firstSide,teams:s.teams,
      winner:v.winner===null?null:s.teams[v.winner],outcome:v.outcome,reason:v.reason,round:v.round,boss:v.scriptedGuardian,
      chains:skills.map(k=>v.skills[k]?.chains||0),seen,first,damage});
    if(results.length===100)parentPort.postMessage(results.splice(0));
  }
  if(results.length)parentPort.postMessage(results);
}

// Keep both swapped legs in the same bucket. The site is the first
// seat's dock. The second seat always starts at the opposite dock.
function breakdown(rows){
  const groups={};
  for(let i=0;i<rows.length;i+=2){
    const a=rows[i],b=rows[i+1],region=1+Math.floor((a.stage-1)/5);
    assert.equal(a.site,b.site);assert.equal(a.firstSide,b.firstSide);
    const versus=a.teams.join('/');
    for(const key of ['total',versus,'region'+region,'dock'+a.site,'initiative'+a.firstSide,
      versus+'/region'+region,versus+'/dock'+a.site,'region'+region+'/dock'+a.site]){
      (groups[key]??=[]).push(a,b);
    }
  }
  return Object.fromEntries(Object.entries(groups).map(([name,group])=>{
    const n=group.length,why={},times=group.map(r=>r.seconds).sort((a,b)=>a-b);
    const metric=f=>{
      let sum=0,sq=0;
      for(let i=0;i<n;i+=2){
        const x=(Number(f(group[i]))+Number(f(group[i+1])))/2;
        sum+=x;sq+=x*x;
      }
      const m=n/2,p=sum/m,ci=m<2?null:1.96*Math.sqrt(Math.max(0,sq-sum*p)/(m*(m-1)));
      return {rate:p,paired95:ci==null?null:[Math.max(0,p-ci),Math.min(1,p+ci)]};
    };
    for(const r of group)why[r.reason]=(why[r.reason]||0)+1;
    return [name,{n,why,medianSec:(times[n/2-1]+times[n/2])/2,p95Sec:times[Math.ceil(.95*n)-1],
      seat0:metric(r=>r.outcome==='win'),...(name.includes('/')&&!name.startsWith('region')?
        {firstTeam:metric(r=>r.winner===name.split('/')[0])}:{})}];
  }));
}

function report(rows){
  const counts=key=>rows.reduce((m,r)=>{const k=r[key];m[k]=(m[k]||0)+1;return m},{});
  const sum=f=>rows.reduce((n,r)=>n+f(r),0);
  const links=Object.fromEntries(skills.map((k,i)=>[k,{windows:sum(r=>r.seen?.[k]||0),games:sum(r=>Number(!!r.seen?.[k])),casts:sum(r=>r.chains[i])}]));
  const win={};
  for(const team of ids){
    const pairs=[];
    for(let i=0;i<rows.length;i+=2){
      if(!rows[i].teams.includes(team))continue;
      pairs.push((Number(rows[i].winner===team)+Number(rows[i+1].winner===team))/2);
    }
    const rate=pairs.reduce((n,v)=>n+v,0)/pairs.length;
    const rnd=seeded(1610),sample=[];
    for(let i=0;i<1000;i++){
      let s=0;
      for(let j=0;j<pairs.length;j++)s+=pairs[Math.floor(rnd()*pairs.length)];
      sample.push(s/pairs.length);
    }
    sample.sort((a,b)=>a-b);
    win[team]={games:pairs.length*2,rate,paired95:[sample[24],sample[974]]};
  }
  const stages=[];
  for(let stage=1;stage<=20;stage++){
    const a=rows.filter(r=>r.stage===stage);
    const median=k=>{const v=a.map(r=>r[k]).filter(Number.isFinite).sort((a,b)=>a-b);return v[Math.floor(v.length/2)]??null};
    stages.push({stage,n:a.length,firstDeployment:median('first'),firstHullHit:median('damage'),seat0Wins:a.filter(r=>r.outcome==='win').length});
  }
  return {count:rows.length,win,breakdown:breakdown(rows),reason:counts('reason'),outcome:counts('outcome'),seats:counts('site'),firstSide:counts('firstSide'),
    bosses:counts('boss'),meanRound:sum(r=>r.round)/rows.length,links,stages};
}

if(!isMainThread)run(workerData);
else{
  const [dir,dest,kind='links',count='120',workers='2']=process.argv.slice(2);
  const n=Number(count),w=Number(workers);
  assert.ok(dir&&dest&&['links','field','stages'].includes(kind));
  assert.ok(Number.isSafeInteger(n)&&n>=12&&n<=100000&&n%2===0);
  assert.ok(Number.isSafeInteger(w)&&w>0&&w<=8);
  const file=join(dir,'campaign-study.js'),source=readFileSync(file,'utf8'),units=readRoster(dir);
  const seed=kind==='stages'?1610048:n>=100000?1650100:1610010;
  const commandSeconds=Number(source.match(/const CFG=\{[^}]*command:(\d+),action:/)?.[1]);
  assert.ok([40,50].includes(commandSeconds),'Unexpected packaged command clock');
  const goal=Number(source.match(/const CFG=\{[^}]*goal:(\d+),tokenSwapCost:/)?.[1]);
  assert.ok(goal>0);
  assert.ok(source.includes('openingCorium:200,command:50,')&&source.includes('tokenSwapCost:200,')&&!source.includes('openingFunds:[300,300]'));
  assert.ok(source.includes('carrierMaxLevel:10,')&&goal===5000&&units.length===80);
  const rows=[],spec={kind,seed,units,commandSeconds,maxSeconds:(commandSeconds+60)*50+50};
  // Split one fixed scenario set, never restart the seed or split a pair.
  const shards=Number(process.env.CORIUM_SHARDS||1), shard=Number(process.env.CORIUM_SHARD||0);
  assert.ok(Number.isSafeInteger(shards)&&shards>=1&&n%(2*shards)===0);
  assert.ok(Number.isSafeInteger(shard)&&shard>=0&&shard<shards);
  const size=n/shards, offset=shard*size, meta={goal,commandSeconds,engine:hashValue(source),roster:hashValue(units),kind,seed,n,shards};
  const merge=process.env.CORIUM_MERGE;
  if(merge){
    const parts=readdirSync(merge,{recursive:true}).filter(name=>name.endsWith('.json'));
    assert.equal(parts.length,shards);
    for(const file of parts){
      const part=JSON.parse(readFileSync(join(merge,file),'utf8'));
      for(const [k,v] of Object.entries(meta))assert.equal(part[k],v,k);
      assert.equal(part.rows.length,size);
      for(const r of part.rows)rows.push(r);
    }
  }else await Promise.all(Array.from({length:w},(_,i)=>new Promise((ok,fail)=>{
    const start=offset+Math.floor(size*i/w),stop=offset+Math.floor(size*(i+1)/w);
    const job=new Worker(new URL(import.meta.url),{workerData:{...spec,source,start,stop}});
    job.on('message',chunk=>{rows.push(...chunk);console.error(rows.length+'/'+size)});
    job.on('error',fail);job.on('exit',code=>code?fail(Error('Worker failed '+code)):ok());
  })));
  rows.sort((a,b)=>a.index-b.index);
  assert.equal(rows.length,merge?n:size);
  assert.ok(rows.every((r,i)=>r.index===i+(merge?0:offset)));
  for(let i=0;i<rows.length;i+=2){
    const a=rows[i],b=rows[i+1];
    assert.equal(a.stage,b.stage);
    assert.deepEqual(a.teams,[b.teams[1],b.teams[0]]);
  }
  assert.equal(source,readFileSync(file,'utf8'),'engine changed during run');
  const summary=shards===1||merge?report(rows):null;
  const result={...meta,shard:merge?null:shard,workers:w,summary,rows};
  writeFileSync(dest,JSON.stringify(result)+'\n',{flag:'wx'});
  if(merge)console.log('FIELD_SUMMARY '+JSON.stringify({...meta,...summary,breakdown:undefined,stages:summary.stages.map(r=>r.n)}));
  else if(summary)console.log(JSON.stringify(summary,null,2));
  if(rows.some(r=>r.outcome==='timeout'))process.exitCode=1;
}
