// Run the built player's own account, settlement, draw and growth routines in
// memory. No profile writes, no network and no hand-copied reward formulas.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {compileFunction} from 'node:vm';

const player=process.env.CORIUM_PLAYER;
const integrated=(name,fn)=>test(name,{skip:!player},fn);
function rules(root){
  const read=name=>readFileSync(resolve(root,name),'utf8');
  const html=read('index.html'),commander=read('territos/commander.js'),ledger=read('territos/v17/rewards.js');
  const imports=Array.from(html.matchAll(/src="\.\/(territos\/(?:factions\/\w+|captains|v17\/(?:season|environment|combat-art)|battle-v15)\.js)/g),m=>m[1]);
  const extract=(start,end)=>{
    const lo=commander.indexOf(start),hi=commander.indexOf(end,lo);
    assert.ok(lo>=0&&hi>lo,start);
    return commander.slice(lo,hi);
  };
  const data=extract('const EliteGrowth=','/* beta-access */');
  const academy=extract('function academyProfile(','function inAcademy(');
  const packs=extract('const Recruitment=','async function packOffer(');
  const ids=ledger.match(/const TrainingLedger=[\s\S]*?const ids=(\[[^;]+\]);/)[1];
  const source=[
    ...imports.map(read),ledger,data,academy,packs,
    `function receiptId(){return 'fixture-epoch'}
    function profileWrite(name,fn){return fn(name)}
    function fresh(f){
      const d=academyProfile({completed:${ids}});
      if(!TrainingLedger.commission(d,d.rewardBook.training,f))throw Error('commission '+f);
      return profileShape(d);
    }
    return {fresh,reload:profileShape,CampaignRewards,EliteGrowth,TreasuryBook,unitById,
      Recruitment,Supply,drawPack,economicChange,SQUAD_STARTERS};`
  ].join('\n;\n');
  const el={classList:{add(){},remove(){}},addEventListener(){},getContext(){return {}},style:{}};
  const math=Object.create(Math);
  // Deterministic forced draw index for duplicate/first-ownership boundaries.
  // Avoid changing the process-wide random generator.
  const engine=compileFunction(source,['Math','document','window','performance','setTimeout'])(
    math,{getElementById:()=>el},{},{now:()=>0},()=>{});
  return {...engine,force:(pool,index)=>{math.random=()=>(index+.5)/pool.units.length}};
}
const api=player&&rules(player);
const teams=['union','black_comet','astra','monarch'];
function attempt(d,stageId,pass){
  const captain=d.deck[0];
  return {stageId,version:api.CampaignRewards.version,seasonId:'s1',mode:'campaign',
    id:d.faction.replaceAll('_','-')+'-'+pass+'-'+stageId,faction:d.faction,epoch:d.rewardBook.epoch,
    result:'win',round:6,captain,leader:captain};
}
function run(d,pass){
  let base=0,extra=0,xp=0;
  const starting=d.credits;
  for(let stage=1;stage<=20;stage++){
    const a=attempt(d,stage,pass);
    const before=d.credits;
    const receipt=api.CampaignRewards.settle(d,a);
    assert.ok(receipt,a.id);
    assert.equal(receipt.first,pass===1);
    assert.equal(receipt.members.length,pass===1&&stage%5===0?1:0);
    assert.equal(receipt.total,d.credits-before);
    base+=receipt.base;extra+=receipt.extra;xp+=receipt.xp;
    const saved=structuredClone(d);
    const replay=api.CampaignRewards.settle(d,a);
    assert.equal(replay.total,receipt.total);
    assert.deepEqual(d,saved);
  }
  return {base,extra,xp,delta:d.credits-starting,balance:d.credits,
    level:api.CampaignRewards.level(d.rewardBook.xp).lv,
    fragments:api.EliteGrowth.status(d,d.deck[0]).fragments};
}

integrated('292 · four separate commissioned accounts clear 20 stages twice without duplicate payment',()=>{
  assert.deepEqual(Object.keys(api.SQUAD_STARTERS).sort(),teams.slice().sort());
  for(const f of teams){
    const d=api.fresh(f);
    assert.equal(d.credits,350);
    assert.equal(d.owned[f].length,5);
    assert.equal(api.Supply.pools(d).find(p=>p.id===f).units.length,16);
    assert.deepEqual(run(d,1),{base:860,extra:800,xp:1680,delta:1660,balance:2010,level:10,fragments:30});
    assert.equal(d.owned[f].length,9);
    assert.equal(d.journal.s1.completed.length,20);
    assert.ok(d.journal.s1.unlocked.includes('epilogue'));
    const r=api.reload(structuredClone(d));
    assert.deepEqual(run(r,2),{base:336,extra:160,xp:600,delta:496,balance:2506,level:12,fragments:50});
    assert.equal(r.owned[f].length,9);
    assert.equal(Object.keys(r.rewardBook.attempts).length,40);
  }
});

integrated('292 · opening shortfalls, first affordable ten-draw, exact balance and atomic refusal',()=>{
  const {Supply,drawPack,CampaignRewards}=api;
  for(const f of teams){
    const d=api.fresh(f);
    for(const [key,cost,missing] of [['mixed',800,450],[f,1200,850]]){
      const pool=Supply.pools(d).find(p=>p.id===key);
      assert.equal(pool.unitCost*10,cost);assert.equal(cost-d.credits,missing);
      for(const balance of [d.credits,cost-1]){
        const copy={...structuredClone(d),credits:balance},before=structuredClone(copy);
        assert.equal(drawPack(copy,pool,10),null);
        assert.deepEqual(copy,before);
      }
      const exact={...structuredClone(d),credits:cost};
      api.force(pool,0);
      assert.equal(drawPack(exact,pool,10).length,10);
      assert.equal(exact.credits,0);
    }
    const reached=[];
    for(let n=1;n<=20;n++){
      CampaignRewards.settle(d,attempt(d,n,1));
      for(const threshold of [800,1200,2000])if(d.credits>=threshold&&!reached.some(r=>r[0]===threshold))
        reached.push([threshold,n,d.credits]);
    }
    assert.deepEqual(reached,[[800,5,805],[1200,10,1220],[2000,20,2010]]);
    const claims=api.TreasuryBook.rewards(d,f).filter(r=>r.earned&&!r.claimed);
    assert.equal(claims.reduce((sum,r)=>sum+r.gold,0),40);
    const copy=structuredClone(d);
    assert.equal(api.TreasuryBook.claim(copy,f,claims[0].key),40);
    assert.equal(api.TreasuryBook.claim(copy,f,claims[0].key),false);
    assert.equal(copy.credits,2050);
  }
});

integrated('292 · 10 mixed + 10 faction draws, separate guarantee and duplicate conversion',()=>{
  const {Supply,drawPack,Recruitment,EliteGrowth}=api;
  for(const f of teams){
    const d=api.fresh(f);run(d,1);
    const mixed=Supply.pools(d).find(p=>p.id==='mixed');
    const leader=d.deck[0];
    api.force(mixed,mixed.units.findIndex(u=>u.id===leader));
    const items=drawPack(d,mixed,10);
    assert.equal(d.credits,1210);
    assert.ok(items.every(row=>row.duplicate&&row.fragments===10));
    assert.equal(EliteGrowth.status(d,leader).fragments,130);
    assert.equal(Recruitment.status(d,f).available,0);
    const dedicated=Supply.pools(d).find(p=>p.id===f);
    assert.equal(dedicated.units.length,20);
    const i=dedicated.units.findIndex(u=>!d.owned[f].includes(u.id));
    api.force(dedicated,i);
    const result=drawPack(d,dedicated,10);
    assert.equal(d.credits,10);
    assert.equal(result[0].duplicate,false);
    assert.equal(result.filter(row=>row.duplicate).length,9);
    assert.equal(EliteGrowth.status(d,result[0].id).fragments,90);
    const saved=structuredClone(d);
    assert.equal(drawPack(d,mixed,1),null);
    assert.deepEqual(d,saved);
    const restored=api.reload(d);
    const ticket=Recruitment.status(restored,f);
    assert.equal(ticket.available,1);
    const [next,other]=dedicated.units.filter(u=>!restored.owned[f].includes(u.id));
    assert.equal(Recruitment.choose(restored,f,next.id,ticket.serial).id,next.id);
    assert.equal(Recruitment.choose(restored,f,other.id,ticket.serial),null);
    assert.equal(Recruitment.status(restored,f).available,0);
    assert.equal(restored.credits,10);
    run(restored,2);
    assert.equal(restored.credits,506);
  }
});

integrated('292 · captain fragments, reserve bonus and growth thresholds, reset and promotion',()=>{
  const {EliteGrowth:g,CampaignRewards:r}=api;
  for(const f of teams){
    const d=api.fresh(f),id=d.deck[0],u=api.unitById(id);
    for(let n=1;n<=4;n++)r.settle(d,attempt(d,n,1));
    assert.equal(g.status(d,id).fragments,4);
    assert.equal(g.change(d,u,1,'up'),false);
    const boss=attempt(d,5,1),before=structuredClone(d);
    r.settle(before,{...boss,captain:null,leader:id});
    assert.equal(g.status(before,id).fragments,14);
    assert.equal(g.status(before,id).ready,false);
    r.settle(d,boss);
    assert.equal(g.status(d,id).fragments,15);
    assert.equal(g.status(d,id).ready,true);
    assert.ok(g.advance(d,u,1));
    assert.equal(g.advance(d,u,1),false);
    assert.equal(g.change(d,u,2,'promote'),false);
    assert.equal(g.change(d,u,2,'reset'),true);
    assert.equal(g.status(d,id).fragments,15);
    for(let n=6;n<=20;n++)r.settle(d,attempt(d,n,1));
    assert.equal(g.status(d,id).fragments,30);
    assert.ok(g.advance(d,u,1));assert.ok(!g.advance(d,u,2));
    assert.equal(g.status(d,id).fragments,15);
    run(d,2);
    assert.ok(g.advance(d,u,'언커먼'));assert.equal(g.advance(d,u,'레어'),false);
    assert.equal(g.status(d,id).fragments,5);
    assert.ok(g.change(d,u,4,'reset'));
    assert.equal(g.status(d,id).fragments,50);
    g.credit(d,id,760);
    for(const [rank,cost] of [15,30,75,115,200,375].entries()){
      assert.equal(g.status(d,id).cost,cost);
      assert.ok(g.advance(d,u,g.ranks[rank]));
    }
    assert.equal(g.status(d,id).fragments,0);
    assert.equal(g.status(d,id).invested,810);
    assert.equal(g.status(d,id).cost,null);
    assert.equal(g.advance(d,u,30),false);
    assert.equal(g.status(d,id).promoted,true);
    assert.equal(g.change(d,u,30,'promote'),false);
    assert.equal(g.change(d,u,30,'reset'),true);
    assert.equal(g.status(d,id).fragments,810);
  }
});

integrated('292 · actual receipt replay after reload cannot mint gold, XP, unlocks or fragments twice',()=>{
  const {CampaignRewards:r,economicChange}=api;
  for(const f of teams){
    const d=api.fresh(f);run(d,1);run(d,2);
    const restored=api.reload(structuredClone(d)),saved=structuredClone(restored);
    for(const pass of [1,2])for(const n of [1,5,10,15,20]){
      const a=attempt(restored,n,pass);
      const rec=economicChange(restored,a.epoch,()=>assert.fail('paid receipt executed twice'),a.id);
      assert.equal(rec.replay,true);assert.equal(rec.result.stageId,n);
      assert.equal(rec.result.total,r.settle(restored,a).total);
    }
    assert.equal(economicChange(restored,'stale-epoch',()=>assert.fail('old profile write')).result,false);
    const valid=attempt(restored,1,3);
    for(const reject of [{epoch:'old'},{stageId:21},{seasonId:'s2'},{test:true}]){
      assert.equal(r.settle(restored,{...valid,...reject}),null);
    }
    assert.deepEqual(restored,saved);
  }
});
