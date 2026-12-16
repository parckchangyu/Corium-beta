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
  assert.deepEqual(structuredClone(p.get()),{completed:[],cursor:null,claimed:false});
  assert.equal(p.read().guides,false);
  assert.equal(Object.hasOwn(data.rewardBook,'training'),false);
  await p.edit(book=>{book.guides=true;book.seen=['deck','deck','unknown'];return true});
  const first=p.save({completed:['02','02','unknown'],cursor:{id:'08C',step:4}});
  const second=p.save({completed:['01'],guides:false,seen:[],claimed:true});
  assert.deepEqual(structuredClone(p.get()),{completed:['01','02'],cursor:{id:'08C',step:4},claimed:false});
  assert.ok(await first&&await second);
  assert.equal(p.read().guides,true);
  assert.deepEqual([...p.read().seen],['deck']);
  assert.equal(data.rewardBook.xp,35);
  assert.equal(p.get().claimed,false);
  await p.save({cursor:{id:'08C',step:-5}});
  assert.equal(p.get().cursor,null);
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
