import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {readFileSync,writeFileSync,renameSync,mkdirSync,existsSync,openSync,fsyncSync,closeSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {engineSignature,readDeckSize,scenarioDeckSize,hashValue,scenarioFor,shippedDist,simulate,matchTally} from './sim.mjs';

const fields=new Set(['atk','hp','defense','rng','mov','spd','cost']);
const read=file=>JSON.parse(readFileSync(file,'utf8'));
function atomic(file,data){
  const tmp=file+'.new',fd=openSync(tmp,'w',0o600);
  try{writeFileSync(fd,JSON.stringify(data));fsyncSync(fd)}finally{closeSync(fd)}
  renameSync(tmp,file);
}
export function validateSpec(spec){
  if(!['simulate','optimize'].includes(spec.mode))throw Error('mode must be simulate or optimize');
  if(!Number.isInteger(spec.pairs)||spec.pairs<1||spec.pairs>50000)throw Error('pairs outside 1–50,000');
  if(!Number.isSafeInteger(spec.seed))throw Error('seed must be an integer');
  if(spec.stage!=null&&(!Number.isInteger(spec.stage)||spec.stage<1||spec.stage>(Number(spec.engineVersion)<1.43?10:20)))throw Error('stage outside season');
  if(spec.policy!=null&&!['campaign-ai','interdiction'].includes(spec.policy))throw Error('unknown controller');
  if(spec.commandSeconds!=null&&(!Number.isInteger(spec.commandSeconds)||spec.commandSeconds<4||spec.commandSeconds>30))throw Error('invalid command duration');
  if(spec.maxSeconds!=null&&(!Number.isFinite(spec.maxSeconds)||spec.maxSeconds<=0||spec.maxSeconds>4550))throw Error('invalid match duration');
  if(!Array.isArray(spec.units)||!spec.units.length||new Set(spec.units.map(u=>u.id)).size!==spec.units.length)throw Error('expected unique elite IDs');
  const ids=spec.factionIds||[...new Set(spec.units.map(u=>u.faction))];
  if(ids.length<2||ids.some(id=>spec.units.filter(u=>u.faction===id).length<scenarioDeckSize(spec)))throw Error('Each playable faction needs a full deck');
  for(const u of spec.units)for(const field of fields){
    if(!Number.isFinite(u[field])||u[field]<(field==='defense'||field==='cost'?0:1)||(field==='defense'&&u[field]>=1))throw Error('invalid elite stat: '+u.id+'/'+field);
  }
}
function proposals(spec,summary){
  const baseline=new Map((spec.baseline||spec.units).map(u=>[u.id,u])),rules=spec.rules||{};
  const proposals=[];
  const matchups=Object.entries(summary.matchups).filter(([,g])=>g.pairs>=6).sort((a,b)=>Math.abs(b[1].pairedRate-.5)-Math.abs(a[1].pairedRate-.5));
  for(const [key,g] of matchups){
    if(key.split('/')[0]===key.split('/')[1])continue;
    const target=spec.targets?.[key]??.5;
    if(!(target>=0&&target<=1))throw Error('invalid target');
    if(g.pairedCI95[0]<=target&&g.pairedCI95[1]>=target)continue;
    const teams=key.split('/'),weak=g.pairedRate<target?teams[0]:teams[1];
    const roster=spec.units.filter(u=>teams.includes(u.faction)&&summary.duelDeployed[u.id]).sort((a,b)=>summary.duelDeployed[b.id]-summary.duelDeployed[a.id]||a.id.localeCompare(b.id));
    for(const u of roster){
      const original=baseline.get(u.id);
      if(!original||original.faction!==u.faction||original.role!==u.role)throw Error('invalid cumulative baseline');
      for(const stat of fields){
        const r=rules[u.id]?.[stat];if(!r||r.locked!==false||rules[u.id]?.locked===true)continue;
        if(![r.min,r.max,r.step,r.cap,original[stat]].every(Number.isFinite)||r.step<0||r.cap<0||r.min>r.max)throw Error('invalid rule for '+u.id+'/'+stat);
        const sign=(weak===u.faction?1:-1)*(stat==='cost'?-1:1);
        const lo=Math.max(r.min,original[stat]-r.cap,u[stat]-r.step,stat==='defense'||stat==='cost'?0:1);
        const hi=Math.min(r.max,original[stat]+r.cap,u[stat]+r.step,stat==='defense'?.999999:Infinity);
        if(lo>hi)continue;
        const edge=sign>0?hi:lo;
        const round=sign>0?Math.floor:Math.ceil;
        const quantum=stat==='cost'?5:1;
        const value=stat==='defense'?round((edge+sign*1e-12)*1e6)/1e6:round(edge/quantum)*quantum;
        if(value<lo-1e-9||value>hi+1e-9||(value-u[stat])*sign<=0)continue;
        if(!proposals.some(p=>p.id===u.id&&p.stat===stat&&p.value===value))proposals.push({id:u.id,stat,from:u[stat],value,matchup:key});
      }
    }
  }
  return proposals;
}
export {proposals};
function summaryLoss(summary,targets={}){
  const observed=Object.entries(summary.matchups).filter(([key,g])=>g.pairs&&key.split('/')[0]!==key.split('/')[1]);
  return observed.length?observed.reduce((sum,[key,g])=>sum+Math.abs(g.pairedRate-(targets[key]??.5)),0)/observed.length:null;
}
function improves(before,after,targets){
  const a=summaryLoss(before,targets),b=summaryLoss(after,targets);
  if(a==null||b==null||after.counts.error||before.counts.error||after.counts.timeout>before.counts.timeout)return false;
  if(Object.entries(before.matchups).some(([key,g])=>(after.matchups[key]?.pairs||0)<g.pairs))return false;
  return b<a-1e-9;
}
const patchRoster=(roster,p)=>roster.map(u=>u.id===p.id?{...u,[p.stat]:p.value}:u);
export function evaluateCandidates(spec,baselineTrain,series,extendBudget){
  const training=spec.pairs,validation=Math.max(3,Math.ceil(training/2)),trials=Math.max(1,Math.min(4,Math.floor(spec.trials??2)));
  const experiments=[];
  let reason=spec.mode==='simulate'?'requested-sample-complete':'insufficient-confidence-or-locked',candidate=null,holdout=null,best=null;
  if(spec.mode==='optimize'&&!baselineTrain.counts.error){
    const options=proposals(spec,baselineTrain).slice(0,trials);
    extendBudget(options.length*training*2);
    for(const [i,patch] of options.entries()){
      const units=patchRoster(spec.units,patch);
      const train=series('train-trial-'+(i+1),units,training,'train');
      const experiment={patch,train,loss:summaryLoss(train,spec.targets)};
      experiments.push(experiment);
      if(improves(baselineTrain,train,spec.targets)&&(!best||experiment.loss<best.loss))best=experiment;
    }
    if(options.length)reason='no-training-improvement-within-trial-budget';
    if(best){
      // Select once with training matches. Holdout results never determine a subsequent candidate.
      extendBudget(validation*4);
      const units=patchRoster(spec.units,best.patch);
      const before=series('holdout-base',spec.units,validation,'holdout');
      const after=series('holdout-selected',units,validation,'holdout');
      holdout={before,after,lossBefore:summaryLoss(before,spec.targets),lossAfter:summaryLoss(after,spec.targets)};
      if(improves(before,after,spec.targets)){candidate=units;reason='held-out-improvement-requires-operator-selection'}
      else reason='not-confirmed-on-holdout';
    }
  }
  if(baselineTrain.counts.error)reason='abnormal-matches-recorded';
  return {reason,experiments,holdout,candidate};
}
class Pause extends Error {}
export function runJob(dir){
  dir=path.resolve(dir);
  const spec=read(path.join(dir,'spec.json'));
  const lock=new DatabaseSync(path.join(dir,'worker.lock.sqlite'));
  // SQLite releases the reserved lock on process exit, including SIGKILL and machine restart.
  try{lock.exec('PRAGMA busy_timeout=0;BEGIN IMMEDIATE')}catch(e){lock.close();throw Error('worker already active: '+e.message)}
  const progress=path.join(dir,'progress.json'),result=path.join(dir,'results.json');
  // Snapshot archives and jobs move together. The old machine's absolute path
  // is location metadata and cannot identify the experiment.
  const {engineDir:oldLocation,...portableSpec}=spec;
  const signature=hashValue(portableSpec);
  let done=0,total=0,phase='initialize',lastSummary=null;
  const update=(status,extra={})=>atomic(progress,{status,phase,done,total,summary:lastSummary,updatedAt:new Date().toISOString(),...extra});
  try{

    let engineDir=oldLocation||shippedDist;
    if(spec.buildVersion!=null){
      if(!/^[a-f0-9]{64}$/.test(spec.buildVersion))throw Error('invalid pinned build ID');
      engineDir=path.resolve(dir,'..','..','builds',spec.buildVersion);
    }
    const deckSize=readDeckSize(engineDir);
    validateSpec({...spec,deckSize});
    const stageCount=existsSync(path.join(engineDir,'territos/v17/environment.js'))?20:10;
    if(spec.stage>stageCount)throw Error('stage outside pinned season');
    const digest=engineSignature(engineDir);
    if(spec.buildVersion!=null&&spec.engineVersion!==digest)throw Error('pinned engine signature mismatch');
    const key=hashValue([signature,digest,readFileSync(new URL('./sim.mjs',import.meta.url),'utf8'),readFileSync(new URL('./worker.mjs',import.meta.url),'utf8'),readFileSync(new URL('./elite-observer.mjs',import.meta.url),'utf8')]);
    const file=path.join(dir,'fingerprint.json');
    if(existsSync(file)&&read(file)!==key)throw Error('job inputs or simulator changed; start a new job');
    atomic(file,key);
    if(existsSync(result)){const saved=read(result);total=done=saved.completedMatches;lastSummary=saved.summary;update('completed',{reason:saved.reason});return saved}
    const training=spec.pairs;
    total=training*2;
    function series(name,units,count,partition){
      phase=name;
      const folder=path.join(dir,'matches',name);mkdirSync(folder,{recursive:true});
      const tally=matchTally();
      for(let pair=0;pair<count;pair++)for(const leg of [0,1]){
        const matchFile=path.join(folder,pair+'-'+leg+'.json');
        let r,fresh=false;
        if(existsSync(matchFile))r=read(matchFile);
        else{
          if(existsSync(path.join(dir,'pause')))throw new Pause('operator-paused');
          const scenario=scenarioFor({...spec,units,stageCount,deckSize},pair,leg,partition);
          scenario.eliteStudy=units.some(u=>Array.isArray(u.personalPassives));
          try{r=simulate({scenario,units,engineDir})}
          catch(e){r={...scenario,outcome:'error',winner:null,reason:String(e.message).slice(0,400)}}
          atomic(matchFile,r);fresh=true;
        }
        tally.add(r);done++;
        if(fresh&&done%20===0)lastSummary=tally.report();
        if(fresh)update('running');
      }
      lastSummary=tally.report();update('running');return lastSummary;
    }
    update('running');
    const baselineTrain=series('train-base',spec.units,training,'train');
    const decision=evaluateCandidates(spec,baselineTrain,series,extra=>{total+=extra});
    phase='complete';lastSummary=baselineTrain;
    const outcome={signature,engineDigest:digest,summary:baselineTrain,completedMatches:done,...decision};
    atomic(result,outcome);update('completed',{reason:decision.reason});return outcome;
  }catch(e){
    update(e instanceof Pause?'paused':'error',{reason:e.message});
    if(!(e instanceof Pause))throw e;
  }finally{lock.close()}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
  try{runJob(process.argv[2])}catch(e){console.error(e.message);process.exitCode=1}
}
