// Offline only. Replay the campaign on the same worker shipped by the BETA builder.
// node tools/lab/verify-convoy.mjs BUILD_DIR [SEED_OFFSET] [--escort|--step] > trials.json
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {Worker,isMainThread,workerData,parentPort} from 'node:worker_threads';
import assert from 'node:assert/strict';

function trials(offset){
  const rows=[];
  for(const faction of ['union','black_comet','astra','monarch']){
    for(let site=0;site<4;site++)for(let n=1;n<=20;n++){
      const mission=(n-1)%5+1;
      const sample={faction,n,mission,site,seed:1427100+100*(n-1)+site+offset};
      for(const policy of ['idle','eco'])rows.push({...sample,policy});
      if(mission===2)rows.push({...sample,policy:'escort'});
      if(mission===3||mission===4)for(const seed of [2000000,2010000])
        rows.push({...sample,seed:seed+100*n+offset,policy:'paired'});
    }
  }
  return rows;
}

// Runs inside the campaign worker. Only the human seat is scripted. No
// manual skills or ready shortcut. Use the normal purchase and order rules.
function play(row){
  const {faction,n,site,seed,policy}=row;
  Math.random=seeded(seed);
  mute=true;stage=n;prefFaction=faction;deck=SQUAD_STARTERS[faction].slice();
  const foe=seasonOpponent(faction,n);
  start({sites:[site,(site+2)%4],teams:[faction,foe],enemyDeck:SQUAD_STARTERS[foe].slice(),campaignDifficulty:true});
  const first=state.hand.slice();
  if(policy!=='idle')setMineRoute(0,0,true);
  let planned=0,paid=false,delivery=null,ticks=0,stepped=false,out=false;
  const deploy=['escort','dock','step'].includes(policy);
  while(state.winner==null&&ticks++<100000){
    if(policy!=='idle'&&state.phase==='command'&&planned!==state.round){
      planned=state.round;
      if(deploy&&!paid){
        const berth=border(site).find(p=>deploymentCell(0,p));
        const id=state.hand.filter(k=>canRedeploy(0,k)&&deployCost(0,k)<=state.corium[0])
          .sort((a,b)=>deployCost(0,a)-deployCost(0,b)||a.localeCompare(b))[0];
        if(berth&&id)paid=!!deployElite(0,id,berth);
        if(paid&&policy==='step'){
          const cp=state.captains.find(u=>u.live&&u.side===0);
          const path=[...movementRoutes(cp).values()].find(route=>{
            const p=route[0];
            return route.length===1&&!inHomeBerth(cp,p)&&p.x>0&&p.x<7&&p.y>0&&p.y<7;
          });
          stepped=!!(path&&planMove(cp,path[0]));
        }
      }
      const capacity=troopCapacity(0),price=troopUpgradePrice(0,2);
      if(activeTroops(0).length===capacity&&capacity<7&&price!=null&&state.corium[0]>=price+state.economy.recruitCost)
        applyTrooperUpgrade(0,2);
      while(activeTroops(0).length<7&&produceTrooper(0)){}
      if(paid&&policy==='escort')for(const cp of state.captains.filter(u=>u.live&&u.side===0))
        orderEliteAI(cp,true,{mode:'contest',target:0,profile:{level:10},route:[{i:0}]});
      if(stepped&&!out)out=state.captains.some(u=>u.live&&u.side===0&&!inHomeBerth(u));
    }
    tick(BATTLE_STEP);
    if(delivery===null&&state.deposits[0]>0)delivery=Math.round(state.elapsed*100)/100;
  }
  if(state.winner==null||deploy&&!paid)throw Error('Incomplete trial '+JSON.stringify(row));
  // Exclude the entire matched set if a blocked exit prevented the single move.
  if(policy==='step')row.eligible=stepped&&out;
  return {...row,foe,first,delivery,winner:state.winner,round:state.round,reason:state.endReason,ore:state.corium,hp:state.carrierHP};
}

if(isMainThread){
  const root=process.argv[2],offset=Number(process.argv[3]??0);
  assert.ok(root&&Number.isSafeInteger(offset)&&offset>=0,'Expected BETA player directory and optional nonnegative seed offset');
  // Compare the same opening hand and purchase with and without orders.
  // Keep the original 960-game suite and ordering intact by default.
  const step=process.argv[4]==='--step';
  const compare=step||process.argv[4]==='--escort';
  const offsets=step?Array.from({length:4},(_,i)=>i*801731):[0,5000000];
  const policies=step?['eco','dock','step','escort']:['eco','dock','escort'];
  const plan=compare?offsets.flatMap(delta=>trials(offset+delta)
    .filter(r=>r.mission===2&&r.policy==='eco')
    .flatMap(r=>policies.map(policy=>({...r,policy})))):trials(offset);
  const jobs=step?2:3;
  const batches=await Promise.all(Array.from({length:jobs},(_,i)=>new Promise((resolve,reject)=>{
    const worker=new Worker(new URL(import.meta.url),{workerData:{root,rows:plan.filter((_,j)=>j%jobs===i)}});
    worker.on('message',resolve).on('error',reject).on('exit',code=>{if(code)reject(Error('Worker exit '+code))});
  })));
  const rows=batches.flat();
  assert.equal(rows.length,step?1024:compare?384:960);
  if(compare){
    // Each policy stays on the same worker and is emitted in trial order.
    const runs=policies.map(p=>rows.filter(r=>r.policy===p));
    for(let i=0;i<runs[0].length;i++){
      const matched=runs.map(run=>run[i]);
      for(const r of matched.slice(1))assert.deepEqual(r.first,matched[0].first);
      if(step)for(const r of matched)r.eligible=matched[2].eligible;
    }
  }
  console.log(JSON.stringify(rows));
}else{
  const source=readFileSync(join(workerData.root,'campaign-study.js'),'utf8');
  const run=new Function('self','setTimeout',source+'\n;return ('+play+');')({},()=>{});
  parentPort.postMessage(workerData.rows.map(run));
}
