// Deterministic paired campaigns. Run on the assembled BETA, with an identical
// first hand, terrain and opponent on each leg. Only which side plans first changes.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
const teams=['union','black_comet','astra','monarch'];
function engine(root){
  const source=readFileSync(join(root,'campaign-study.js'),'utf8');
  const ui=readFileSync(join(root,'territos/v17/shell.js'),'utf8');
  const a=ui.indexOf('const CampaignMissions='),b=ui.indexOf('function launchCampaign()',a);
  assert(a>0&&b>a&&source.includes('const SeasonRoutes=FieldRoutes;')&&source.includes('function storyBudget('));
  return source+'\n;'+ui.slice(a,b);
}
// A full rotation takes 4 sites × 80 campaign lineups. The million-game
// run ends with just two 80-pair blocks. Split those across opposite sites
// by stage and faction parity, independent of either leg's outcome.
function siteFor(pair,count){
  const site=Math.floor(pair/80)%4;
  if(count/2%320===160&&pair>=count/2-160&&(pair+Math.floor(pair/20))%2)return site+2;
  return site;
}
function match(index,site){
  const pair=Math.floor(index/2),firstSide=index%2,stageId=pair%20+1,
    faction=Math.floor(pair/20)%4,seed=26910000+pair*3;
  const main=Object.keys(SQUAD_STARTERS)[faction],enemy=seasonOpponent(main,stageId);
  const result=driveMatch({stage:stageId,teams:[main,enemy],seed,sites:[site,(site+2)%4],
    decks:[SQUAD_STARTERS[main].slice(),CampaignMissions.plan(stageId,enemy).deck],
    commandSeconds:CFG.command,deckSeeds:[seed+1,seed+2],firstSide,
    maxSeconds:(CFG.command+CFG.actionSafety)*CFG.roundLimit+50,campaignDifficulty:true,policy:'campaign-ai'});
  if(!storyBattle()||!state.missionStats||result.outcome==='timeout'||!result.corium.every(Number.isFinite)||
     !result.carrierHP.every(Number.isFinite)||!state.coriumSpent.every(Number.isFinite))throw Error('invalid match '+index);
  const costs=state.spending250??[[0,0,0,0],[0,0,0,0]];
  if(!costs.every((arr,i)=>arr.length===4&&arr.reduce((a,b)=>a+b,0)===state.coriumSpent[i]))throw Error('spending '+index);
  return {costs:costs[0],index,stage:stageId,main,enemy,site,firstSide,seed,winner:result.engineWinner,round:result.round,
    reason:result.reason,spent:state.coriumSpent[0],income:state.deposits[0],rich:state.richDeposits[0],boss:result.scriptedGuardian};
}
function summarize(rows){
  const count=rows.length, groups={};
  const add=(key,r)=>{
    const g=groups[key]??={n:0,wins:0,draws:0,hullWins:0,oreWins:0,rounds:0,spent:0,income:0,rich:0,bosses:0,costs:[0,0,0,0],hullLoss:0,oreLoss:0};
    for(let i=0;i<4;i++)g.costs[i]+=r.costs[i];
    g.hullLoss+=+(r.winner===1&&r.reason==='carrier-destroyed');
    g.oreLoss+=+(r.winner===1&&r.reason==='ore-goal');
    g.n++;g.wins+=+(r.winner===0);g.draws+=+(r.winner===2);
    g.hullWins+=+(r.winner===0&&r.reason==='carrier-destroyed');g.oreWins+=+(r.winner===0&&r.reason==='ore-goal');
    g.rounds+=r.round;g.income+=r.income;g.spent+=r.spent;g.rich+=r.rich;g.bosses+=+!!r.boss;
  };
  for(const r of rows){
    for(const key of ['all',r.main,'stage/'+r.stage,r.main+'/'+r.stage,r.main+'-'+r.enemy,'site/'+r.site,'first/'+r.firstSide,'finish/'+r.reason])add(key,r);
  }
  for(const key of ['all',...teams]){
    const g=groups[key];if(!g)continue;
    const bag=[];
    for(let i=0;i<count;i+=2)if(key==='all'||key===rows[i].main)bag.push((+(rows[i].winner===0)+ +(rows[i+1].winner===0))/2);
    const mean=g.wins/g.n;
    const se=Math.sqrt(bag.reduce((n,v)=>n+(v-mean)**2,0)/Math.max(1,bag.length*(bag.length-1)));
    g.paired95=bag.length>1?[Math.max(0,mean-1.96*se),Math.min(1,mean+1.96*se)]:null;
  }
  return groups;
}
if(!isMainThread){
  const {source,from,to,count,recheck}=workerData;
  const play=new Function('self','setTimeout','Math',source+'\n;return ('+match.toString()+')')({},()=>{},Object.create(Math));
  for(let i=from;i<to;i+=2){
    const site=siteFor(i/2,count);
    if(recheck&&site===Math.floor(i/160)%4)continue;
    parentPort.postMessage([play(i,site),play(i+1,site)]);
  }
}else{
  const [dir,dest,n='1000000',workers='4']=process.argv.slice(2);
  const count=Number(n),threads=Number(workers),shards=Number(process.env.CORIUM_SHARDS||1),shard=Number(process.env.CORIUM_SHARD||0);
  assert(dir&&dest&&[count,threads,shards,shard].every(Number.isSafeInteger)&&count>=2&&count<=1000000&&threads>0&&threads<=8);
  assert(shards>0&&shard>=0&&shard<shards&&count%(2*shards)===0);
  const source=engine(dir),digest=createHash('sha256').update(source).digest('hex'),size=count/shards;
  const merge=process.env.CORIUM_MERGE,rows=[],audit=process.env.CORIUM_SITE_AUDIT;
  if(audit)assert(merge&&shards===50&&count===1000000&&
    digest==='d683add43f77a979e157d07e868ebf3e9e9d7593769f25638852b3221be686ac');
  if(merge){
    const files=readdirSync(merge,{recursive:true}).filter(f=>f.endsWith('.json'));
    assert.equal(files.length,shards);
    for(const f of files){
      const data=JSON.parse(readFileSync(join(merge,f),'utf8'));
      assert.equal(data.digest,digest);assert.equal(data.rows.length,size);
      assert.equal(data.shards,shards);assert.equal(data.count,count);
      assert.equal(data.rows[0].index,data.shard*size);
      rows.push(...data.rows);
    }
  }else{
    const at=i=>size*shard+2*Math.floor(size*i/(2*threads));
    await Promise.all(Array.from({length:threads},(_,i)=>new Promise((ok,fail)=>{
      const w=new Worker(new URL(import.meta.url),{workerData:{source,from:at(i),to:at(i+1),count}});
      w.on('message',pair=>{rows.push(...pair);if(rows.length%200===0)console.log('completed',rows.length,'/',size)});
      w.on('error',fail);w.on('exit',n=>n?fail(Error('worker '+n)):ok());
    })));
  }
  assert.equal(rows.length,merge?count:size);
  rows.sort((a,b)=>a.index-b.index);
  function verify(r,i,original=false){
    assert.equal(r.index,i+(merge?0:shard*size));assert(teams.includes(r.main)&&r.main!==r.enemy);
    const pair=Math.floor(r.index/2);
    assert.equal(r.stage,pair%20+1);assert.equal(r.seed,26910000+pair*3);
    assert.equal(r.main,teams[Math.floor(pair/20)%4]);
    assert.equal(r.site,original?Math.floor(pair/80)%4:siteFor(pair,count));
    assert.equal(r.costs.length,4);assert.equal(r.spent,r.costs.reduce((a,b)=>a+b,0));
    assert.equal(r.firstSide,i%2);assert([0,1,2].includes(r.winner));
    if(i%2)for(const k of ['stage','seed','site','main','enemy'])assert.equal(r[k],rows[i-1][k]);
  }
  rows.forEach((r,i)=>verify(r,i,!!audit));
  if(audit){
    // Replay only the 80 pairs that move. Never relabel a prior outcome.
    const changes=[];
    await new Promise((ok,fail)=>{
      const w=new Worker(new URL(import.meta.url),{workerData:{source,from:count-320,to:count,count,recheck:true}});
      w.on('message',pair=>changes.push(...pair));
      w.on('error',fail);w.on('exit',n=>n?fail(Error('retry worker '+n)):ok());
    });
    assert.equal(changes.length,160);
    const original=changes.map(r=>rows[r.index]);
    changes.forEach((r,i)=>{
      const prev=original[i];
      assert.equal(r.site,prev.site+2);
      for(const k of ['index','firstSide','stage','seed','main','enemy'])assert.equal(prev[k],r[k]);
      rows[r.index]=r;
    });
    rows.forEach((r,i)=>verify(r,i));
    writeFileSync(audit,JSON.stringify({digest,original,changes})+'\n');
  }
  const summary=summarize(rows);
  if(merge&&count===1000000){
    for(const f of teams) for(let k=1;k<=20;k++)assert.equal(summary[f+'/'+k].n,12500);
    for(let i=0;i<4;i++)assert.equal(summary['site/'+i].n,250000);
    assert.equal(summary['first/0'].n,500000);assert.equal(summary['first/1'].n,500000);
  }
  writeFileSync(dest,JSON.stringify({digest,count,shards,shard,summary,rows:merge?undefined:rows})+'\n');
  console.log('Validated',digest,summary.all);
}
