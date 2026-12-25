// Compare an immutable 1.692 snapshot with precisely the adapter used by BETA.
// Each independent scenario plays four legs (both planning orders, both builds).
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import {adapt260} from './install.mjs';
const teams=['union','black_comet','astra','monarch'];
function engine(dir){
  const source=readFileSync(join(dir,'campaign-study.js'),'utf8');
  const ui=readFileSync(join(dir,'territos/v17/shell.js'),'utf8');
  const a=ui.indexOf('const CampaignMissions='),b=ui.indexOf('function launchCampaign()',a);
  assert(a>0&&b>a&&source.includes('const SeasonRoutes=FieldRoutes;'));
  return source+'\n;'+ui.slice(a,b);
}
function match(i,order){
  const all=Object.keys(SQUAD_STARTERS),campaign=i%5!==4;
  const slot=campaign?i-Math.floor(i/5):Math.floor(i/5);
  const stage=campaign?slot%20+1:1+Math.floor(slot/12)%20;
  const f=campaign?Math.floor(slot/20)%4:slot%4,main=all[f];
  const other=campaign?seasonOpponent(main,stage):all[(f+1+Math.floor(slot/4)%3)%4];
  const site=campaign?Math.floor(slot/80)%4:(Math.floor(slot/240)+stage+f)%4;
  const seed=30000000+i*4,rand=seeded(seed+3);
  function draw(team){
    const pool=UNITS.filter(u=>u.faction===team).map(u=>u.id);
    shuffle(pool,rand);return pool.slice(0,5);
  }
  const decks=campaign?[SQUAD_STARTERS[main].slice(),CampaignMissions.plan(stage,other).deck]:[draw(main),draw(other)];
  const field=[new Set(),new Set()],base=deployElite;
  deployElite=function(side,id,tile){
    if(!base(side,id,tile))return false;
    field[side].add(id);return true;
  };
  let result;
  try{
    result=driveMatch({stage,teams:[main,other],seed,sites:[site,(site+2)%4],decks,
      commandSeconds:CFG.command,deckSeeds:[seed+1,seed+2],firstSide:order,
      maxSeconds:(CFG.command+CFG.actionSafety)*CFG.roundLimit+50,campaignDifficulty:campaign,policy:'campaign-ai'});
  }finally{deployElite=base}
  if(!!storyBattle()!==campaign||result.outcome==='timeout'||![0,1,2].includes(result.engineWinner)||
     ![...result.corium,...result.carrierHP,...state.coriumSpent].every(Number.isFinite)||
     decks.some(arr=>new Set(arr).size!==5)||main===other)throw Error('invalid battle '+i);
  return {campaign,main,other,stage,site,decks,field,win:result.engineWinner,hull:result.reason==='carrier-destroyed',
    ore:result.reason==='ore-goal',round:result.round,spent:state.coriumSpent,earned:state.deposits,ex:state.handExchanges};
}
function accumulate(out,version,legs){
  const {main,other,stage,site,campaign}=legs[0];
  const kind=campaign?'campaign':'equal',summary=out[version];
  const group=(key,side,rows=legs)=>{
    const g=summary[kind+'/'+key]??={n:0,w:0,d:0,hw:0,hl:0,early:0,ore:0,lateOre:0,round:0,free:0,paid:0,spent:0,earned:0,rivalFree:0,rivalPaid:0,flips:0,squares:0};
    let won=0;
    for(const r of rows){
      const w=r.win===side,l=r.win===1-side;
      g.n++;g.w+=+w;won+=+w;g.d+=+(r.win===2);g.hw+=+(w&&r.hull);g.hl+=+(l&&r.hull);
      g.early+=+(l&&r.hull&&r.round<=12);g.ore+=+(w&&r.ore);g.lateOre+=+(w&&r.ore&&r.round>=20);
      g.round+=r.round;g.free+=+(r.ex[side]>0);g.paid+=Math.max(0,r.ex[side]-1);
      g.rivalFree+=+(r.ex[1-side]>0);g.rivalPaid+=Math.max(0,r.ex[1-side]-1);
      g.spent+=r.spent[side];g.earned+=r.earned[side];
    }
    g.squares+=won*won;
    if(rows.length===2)g.flips+=+(rows[0].win!==rows[1].win);
  };
  group('all',0);group('site'+site,0);group('stage'+stage,0);
  for(const side of campaign?[0]:[0,1]){
    const team=side?other:main;
    group(team,side);group(team+'-'+(side?main:other),side);
    if(campaign)group(main+'/'+stage,0);
    for(const order of [0,1]){
      const r=legs[order];group(team+'/order'+(side===order?0:1),side,[r]);
      if(!campaign)for(const id of r.decks[side]){
        const u=summary['unit/'+id]??={offers:0,deploy:0,w:0,pickWins:0};
        u.offers++;u.pickWins+=+(r.win===side);
        if(r.field[side].has(id)){u.deploy++;u.w+=+(r.win===side)}
      }
    }
  }
  for(const i of [0,1])group('first'+i,0,[legs[i]]);
}
function add(out,part){
  for(const version of Object.keys(out))for(const [k,v] of Object.entries(part[version])){
    const dest=out[version][k]??={};
    for(const [field,n] of Object.entries(v)){
      assert(Number.isSafeInteger(n));dest[field]=(dest[field]||0)+n;
    }
  }
}
// Optional second pass reuses the archived baseline on exactly the
// same seeds. Its files never claim to contain the earlier matches.
const only=process.env.CORIUM_REPLAY==='candidate';
const stats=only?{after:{}}:{before:{},after:{},differences:{}};
if(!isMainThread){
  const {sources,from,to}=workerData;
  const [before,after]=sources.map(src=>new Function('self','setTimeout','Math',src+'\n;return ('+match.toString()+')')({},()=>{},Object.create(Math)));
  for(let i=from;i<to;i++){
    const b=[after(i,0),after(i,1)];
    if(only){
      for(const k of ['main','other','stage','site','decks'])assert.deepEqual(b[0][k],b[1][k]);
      accumulate(stats,'after',b);
      if((i-from+1)%500===0)console.log('replayed',from,i+1,to);
      continue;
    }
    const a=[before(i,0),before(i,1)];
    for(const r of [a[1],...b])assert.deepEqual([r.main,r.other,r.stage,r.site,r.decks],[a[0].main,a[0].other,a[0].stage,a[0].site,a[0].decks]);
    accumulate(stats,'before',a);accumulate(stats,'after',b);
    const kind=a[0].campaign?'campaign':'equal';
    for(const side of a[0].campaign?[0]:[0,1]){
      const w=r=>+(r.win===side),d=b.reduce((sum,r,j)=>sum+w(r)-w(a[j]),0);
      for(const k of [kind+'/'+(side?a[0].other:a[0].main),...(side?[]:[kind+'/all'])]){
        const v=stats.differences[k]??={pairs:0,sum:0,squares:0};
        v.pairs++;v.sum+=d;v.squares+=d*d;
      }
    }
    if((i-from+1)%250===0)console.log('scenarios',from,i+1,to);
  }
  parentPort.postMessage(stats);
}else{
  const [dir,dest,n='1000000',workers='4']=process.argv.slice(2);
  const count=+n,threads=+workers,shards=+(process.env.CORIUM_SHARDS||1),shard=+(process.env.CORIUM_SHARD||0);
  assert(dir&&dest&&[count,threads,shards,shard].every(Number.isSafeInteger)&&count>=20&&count<=1000000&&threads>0&&threads<=8);
  assert(shards>0&&shard>=0&&shard<shards&&count%(20*shards)===0);
  const base=engine(dir),sources=[base,adapt260(base)],size=count/shards/4;
  const digest=sources.map(src=>createHash('sha256').update(src).digest('hex'));
  const merge=process.env.CORIUM_MERGE;
  if(merge){
    const idx=new Set();
    for(const file of readdirSync(merge,{recursive:true}).filter(f=>f.endsWith('.json'))){
      const part=JSON.parse(readFileSync(join(merge,file),'utf8'));
      assert.equal(!!part.replay,only);assert.equal(part.played,only?size*2:size*4);
      assert.deepEqual(part.digest,digest);assert.equal(shards,part.shards);assert.equal(count,part.count);
      assert(Number.isInteger(part.shard)&&part.shard>=0&&part.shard<shards&&!idx.has(part.shard));
      idx.add(part.shard);add(stats,part);
    }
    assert.equal(idx.size,shards);
  }else{
    const at=i=>size*shard+Math.floor(size*i/threads);
    await Promise.all(Array.from({length:threads},(_,i)=>new Promise((ok,fail)=>{
      const w=new Worker(new URL(import.meta.url),{workerData:{sources,from:at(i),to:at(i+1)}});
      w.on('message',part=>add(stats,part));w.on('error',fail);w.on('exit',n=>n?fail(Error('exit '+n)):ok());
    })));
  }
  const total=merge?count:count/shards;
  for(const table of only?[stats.after]:[stats.before,stats.after]){
    assert.equal(table['campaign/all'].n,total*.4);assert.equal(table['equal/all'].n,total*.1);
    if(total===1000000){
      for(const f of teams)for(let s=1;s<=20;s++)assert.equal(table['campaign/'+f+'/'+s].n,5000);
      for(let i=0;i<4;i++)assert.equal(table['campaign/site'+i].n,100000);
      const units=Object.keys(table).filter(k=>k.startsWith('unit/'));
      assert.equal(units.length,80);assert.equal(units.reduce((n,k)=>n+table[k].offers,0),1000000);
    }
  }
  const played=only?total/2:total;
  writeFileSync(dest,JSON.stringify({digest,count,played,replay:only,shards,shard:merge?null:shard,...stats}));
  console.log('matches',played,digest,stats.after['campaign/all']);
}
