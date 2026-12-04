// Summarise the original paired match records, with independent seats kept in their pair.
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import {gunzipSync} from 'node:zlib';
import {readRoster,readEconomy,summarize} from './sim.mjs';
import {fingerprint} from './store.mjs';

const [dir,oldDist]=process.argv.slice(2);
if(!oldDist)throw Error('elite-report STUDY_DIR V090_DIST');
const current=readRoster(),previous=readRoster(oldDist),delta=JSON.parse(read('tuning.json'));
const draft=current.map(u=>({...u,...Object.fromEntries(Object.entries(delta[u.id]||{}).map(([k,[v]])=>[k,v]))}));

const measurements={},combos=[],perUnit=[];
function read(file){return readFileSync(path.join(dir,file),'utf8')}
const write=(file,data)=>writeFileSync(path.join(dir,file),data);
function matches(label){
  const names=readdirSync(dir).filter(p=>p.startsWith(label+'-')&&p.endsWith('.jsonl.gz')).sort();
  return names.flatMap(p=>gunzipSync(readFileSync(path.join(dir,p))).toString().trim().split('\n').map(line=>JSON.parse(line)))
    .sort((a,b)=>a.pair-b.pair||a.leg-b.leg);
}
function group(map,k,winner,side){
  const v=map[k]??={wins:0,losses:0,unresolved:0};
  v[winner===null?'unresolved':winner===side?'wins':'losses']++;
  return v;
}
function csv(file,rows){
  if(!rows.length)return;
  const keys=Object.keys(rows[0]);
  const cell=v=>'"'+String(v??'').replaceAll('"','""')+'"';
  write(file,[keys,...rows.map(row=>keys.map(k=>row[k]))].map(row=>row.map(cell).join(',')).join('\n')+'\n');
}
const round=x=>Math.round(x*100)/100;
for(const label of ['v090-train','draft-train','reserve-old-train','v090-holdout','reserve-old-holdout','reserve-old-decks',
  'v100-train','v090-confirm-holdout','pre-bank-confirm-holdout','v100-holdout','v100-decks']){
  const rows=matches(label),roster=label.startsWith('v090')?previous:label.startsWith('draft')?draft:current;
  const expected=label.endsWith('holdout')?360:label.endsWith('decks')?72:120;
  if(rows.length!==expected||new Set(rows.map(r=>r.key)).size!==expected)throw Error('Incomplete study: '+label);
  const common=summarize(rows),duels={},economy={},cohorts={},squads={},availability={},buckets={},ability={},role={},phases=[0,0,0];
  for(const r of rows){
    for(const [i,v] of r.study.damageByRound.entries())phases[i]+=v;
    group(cohorts,r.cohort,r.winner,0);
    for(let side=0;side<2;side++){
      const units=r.study.units.filter(u=>!u.boss&&u.side===side);
      if(r.stage!==(r.stageCount??(r.carrierHP?20:10))&&r.teams[0]!==r.teams[1])group(duels,r.teams[side],r.winner,side);
      if(r.commanders)group(economy,r.commanders[side],r.winner,side);
      for(const [ids,rounds] of Object.entries(r.study.lineups[side])){
        if(ids.split('+').length!==3)continue;
        const v=group(squads,ids,r.winner,side);v.rounds=(v.rounds||0)+rounds;
      }
      if(r.cohort==='natural'){
        for(const id of r.decks[side]){
          const v=availability[id]??={decks:0,selected:0};v.decks++;
          if(units.some(u=>u.id===id))v.selected++;
        }
      }
      for(const u of units){
        const data=roster.find(row=>row.id===u.id);
        const v=group(buckets,data.cost<=250?'≤250':data.cost>320?'>320':'251–320',r.winner,side);
        v.damage=(v.damage||0)+u.dealt;v.paid=(v.paid||0)+data.cost;
        const q=role[data.role]??={n:0,dealt:0,taken:0,healing:0,protection:0};
        q.n++;q.dealt+=u.dealt;q.taken+=u.taken;
        for(const [k,[count,amount]] of Object.entries(u.abilities)){
          const ab=ability[u.id]??={},a=ab[k]??={count:0,total:0};
          a.count+=count;a.total+=amount;
          if(['resonance','medic','root','workshop'].includes(k))q.healing+=amount;
          if(['screen','brace','shell'].includes(k))q.protection+=amount;
        }
        q.protection+=u.linkArmor||0;
      }
    }
  }
  for(const [ids,v] of Object.entries(squads))combos.push({trial:label,ids,...v});
  if(label==='v100-holdout')for(const u of current){
    const x=common.telemetry.fieldUnits[u.id],a=availability[u.id]||{decks:0,selected:0};
    const orig=previous.find(o=>o.id===u.id);
    perUnit.push({id:u.id,name:u.name,faction:u.faction,role:u.role,purpose:u.specialty,
      hp:u.hp,atk:u.atk,def:u.defense,spd:u.spd,rng:u.rng,mov:u.mov,cost:u.cost,
      oldHp:orig.hp,oldAtk:orig.atk,oldDef:orig.defense,oldSpd:orig.spd,oldRng:orig.rng,oldMov:orig.mov,oldCost:orig.cost,
      personal:u.personalPassives.join('+'),deployments:x.n,meanSurvivalSeconds:round(x.seconds/x.n),
      meanDamage:round(x.dealt/x.n),meanTaken:round(x.taken/x.n),meanCrewKills:round(x.crew/x.n),meanEliteKills:round(x.elites/x.n),
      meanHeal:round(x.healing/x.n),meanProtection:round(x.protection/x.n),meanOreStolen:round(x.stolen/x.n),meanCargoDenied:round(x.cargo/x.n),
      damagePer100Cost:round(100*x.dealt/(u.cost*x.n)),naturalDecks:a.decks,naturalSelected:a.selected,
      abilities:JSON.stringify(ability[u.id]||{}),play:u.tactics,weakness:u.weakness});
  }
  measurements[label]={matches:rows.length,engine:rows[0].signature,
    balance:fingerprint({units:roster,economy:readEconomy(label.startsWith('v090')?oldDist:undefined)}),
    naturalSelection:availability,
    reason:Object.fromEntries([...new Set(rows.map(r=>r.reason))].map(key=>[key,rows.filter(r=>r.reason===key).length])),
    meanSeconds:round(common.telemetry.meanSeconds),duels,economy,cohorts,role,costBuckets:buckets,damageByRound:phases,
    factions:common.matchups,boss:common.bossMatchups,stage:common.byStage,site:common.bySite,initiative:common.byInitiative,
    policy:common.byPolicy,pairedDeviation:common.imbalance,passives:common.telemetry.passives,
    oreByFaction:common.telemetry.economy,units:common.telemetry.fieldUnits};
}
csv('units.csv',perUnit);csv('lineups.csv',combos);
write('results.json',JSON.stringify(measurements,null,2)+'\n');
