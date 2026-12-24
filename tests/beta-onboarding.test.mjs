import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const read=name=>readFileSync('tools/lab/beta/'+name+'.js','utf8');
const source=['onboarding/ledger','onboarding/profile','tutorial/training'].map(read).join('\n');
function setup(){
  const data={credits:0,master:true,rewardBook:{epoch:'original',xp:35}};
  const mixed={id:'mixed',unitCost:80,units:['U01']},draws=[];
  let writes=Promise.resolve();
  const context={
    $:()=>({}),menuScreens:{},activeProfile:'pilot',profileData:data,toast:()=>{},
    waitForProfileWrites:()=>writes,
    economicChange(name,epoch,fn){
      return writes=writes.then(()=>epoch===data.rewardBook.epoch&&fn(data));
    },
    Supply:{pools:()=>[{id:'union',units:[]},mixed]},
    drawPack(owner,pool,count,practice){
      draws.push({owner,pool,count,practice});
      return [{id:pool.units[0]}];
    }
  };
  const api=runInNewContext(source+'\n;({ledger:TrainingLedger,progress:TrainingProgress,ids:Training.ids})',context);
  return {...api,context,data,mixed,draws};
}

test('Legacy accounts stay quiet and course edits cannot change guide settings or claim flags',async()=>{
  const {progress:p,data}=setup();
  assert.deepEqual(structuredClone(p.get()),{completed:[],cursor:null,checkpoints:{},claimed:false});
  assert.equal(p.read().guides,false);
  assert.equal(Object.hasOwn(data.rewardBook,'training'),false);
  await p.edit(book=>{book.guides=true;book.seen=['deck','deck','unknown'];return true});
  const first=p.save({completed:['02','02','unknown'],cursor:{id:'08C',step:4}});
  const second=p.save({completed:['01'],guides:false,seen:[],claimed:true});
  assert.deepEqual(structuredClone(p.get()),{completed:['01','02'],cursor:{id:'08C',step:4},checkpoints:{'08C':4},claimed:false});
  assert.ok(await first&&await second);
  assert.equal(p.read().guides,true);
  assert.deepEqual([...p.read().seen],['deck']);
  assert.equal(data.rewardBook.xp,35);
  assert.equal(p.get().claimed,false);
  await p.save({cursor:{id:'08C',step:-5}});
  assert.equal(p.get().cursor,null);
  assert.equal(p.get().checkpoints['08C'],4);
});

test('A legacy cursor survives switching lessons, restarting at zero and finishing a different lesson',async()=>{
  const {progress:p,data}=setup();
  data.rewardBook.training={completed:['02'],cursor:{id:'06',step:12},guides:true,seen:['deck']};
  assert.deepEqual({...p.get().checkpoints},{'06':12});
  const first=p.save({cursor:{id:'01',step:0}});
  const next=p.save({cursor:{id:'08A',step:2}});
  assert.deepEqual({...p.get().checkpoints},{'01':0,'06':12,'08A':2});
  assert.ok(await first&&await next);
  assert.ok(await p.save({completed:['01']}));
  assert.deepEqual(structuredClone(p.get().cursor),{id:'08A',step:2});
  assert.deepEqual({...data.rewardBook.training.checkpoints},{'06':12,'08A':2});
  assert.ok(await p.save({cursor:{id:'08A',step:0}}));
  assert.equal(p.get().checkpoints['08A'],0);
  assert.ok(await p.save({completed:['08A']}));
  assert.equal(p.get().cursor,null);
  assert.deepEqual({...p.get().checkpoints},{'06':12});
  assert.ok(await p.save({cursor:{id:'08A',step:3}}));
  assert.equal(p.get().cursor,null);
  assert.deepEqual({...p.get().checkpoints},{'06':12});
  assert.equal(p.read().guides,true);
  assert.deepEqual([...p.read().seen],['deck']);
});

test('Malformed and finished lesson checkpoints are discarded without mutating old saves',()=>{
  const {ledger}=setup();
  const original={completed:['01'],cursor:{id:'01',step:1},claimed:true,
    checkpoints:{'01':6,'02':-1,'03':1.5,'04':'0','05':1000,'06':0,unknown:1}};
  const book=ledger.clean(original);
  assert.equal(book.cursor,null);
  assert.deepEqual({...book.checkpoints},{'06':0});
  assert.equal(book.claimed,true);
  assert.equal(original.checkpoints['01'],6);
  assert.equal(ledger.clean({cursor:{id:'06',step:'legacy'}}).cursor.step,'legacy');
});

test('Only a finished course can claim a free mixed draw, even for a master with zero gold',async()=>{
  const {progress:p,ids,mixed,data,draws}=setup();
  assert.equal(ids.length,19);
  await p.save({completed:ids.slice(0,-1)});
  assert.equal(await p.claim(),null);
  const last=p.save({completed:[ids.at(-1)]});
  const claims=await Promise.all([p.claim(),p.claim(),p.claim()]);
  assert.ok(await last);
  assert.equal(claims.filter(Boolean).length,1);
  assert.equal(draws.length,1);
  const [{owner,pool,count,practice}]=draws;
  assert.equal(owner,data);
  assert.deepEqual({...pool},{...mixed,unitCost:0});
  assert.equal(count,1);
  assert.equal(practice,false);
  assert.equal(mixed.unitCost,80);
  assert.equal(p.get().claimed,true);
  assert.equal(await p.claim(),null);
});

test('Empty pools, stale epochs and account changes cannot consume a training reward',async()=>{
  const {progress:p,ids,mixed,context,data}=setup();
  await p.save({completed:ids});
  mixed.units=[];
  assert.equal(await p.claim(),null);
  mixed.units=['U01'];
  const stale=p.save({cursor:{id:'11',step:0}});
  data.rewardBook.epoch='reset';
  assert.equal(await stale,false);
  assert.equal(p.get().cursor,null);
  const claim=p.claim();
  context.activeProfile='other';
  assert.equal(await claim,null);
  assert.equal(p.get().claimed,false);
});

test('Personal reset preserves training only and grants exactly one new starter faction',async()=>{
  const {installAcademy}=await import('../tools/lab/beta/academy/install.mjs');
  let commander='';
  await installAcademy((file,transform)=>{
    if(file==='territos/commander.js')commander=transform(readFileSync('dist/'+file,'utf8'));
  },(source,from,to)=>source.replace(from,to));
  const start=commander.indexOf('function academyProfile(');
  assert.ok(start>=0);
  const profile=commander.slice(start,commander.indexOf('function inAcademy()',start));
  const starters=Object.fromEntries(['union','black_comet','astra','monarch'].map(f=>[
    f,Array.from({length:5},(_,i)=>f+i)
  ]));
  let serial=0;
  const {create,ledger}=runInNewContext(read('onboarding/ledger')+'\n'+profile+
    '\n;({create:academyProfile,ledger:TrainingLedger})',{
    receiptId:()=>String(++serial),CampaignRewards:{starters},
    SESSION_DEFAULT:()=>({owned:structuredClone(starters),deck:starters.union.slice(),rewardBook:{},stage:1})
  });
  const ids=setup().ids;
  const fresh=create(),first=fresh.rewardBook.training;
  assert.equal(first.completed.length,0);
  assert.equal(ledger.commission(fresh,first,'union'),null);
  ledger.advance(first,{completed:ids.slice(0,-1),cursor:{id:'11',step:2}});
  const partial=create(first),book=partial.rewardBook.training;
  assert.equal(book.completed.length,18);
  assert.equal(book.checkpoints['11'],2);
  assert.equal(ledger.commission(partial,book,'union'),null);
  ledger.advance(book,{completed:['11']});
  assert.equal(ledger.commission(partial,book,'union').length,5);
  for(const team of Object.keys(starters)){
    const next=create(book),again=next.rewardBook.training;
    assert.ok(book.claimed&&ledger.graduated(again)&&!again.claimed);
    assert.notEqual(partial.rewardBook.epoch,next.rewardBook.epoch);
    assert.equal(next.rewardBook.commission,'pending');
    assert.equal(Object.values(next.owned).flat().length+next.deck.length,0);
    assert.deepEqual([...ledger.commission(next,again,team)],starters[team]);
    assert.equal(ledger.commission(next,again,'union'),null);
    assert.deepEqual(Object.values(next.owned).flat(),starters[team]);
  }
});
