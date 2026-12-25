import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import vm from 'node:vm';
import {keepBytes,trimRoster} from './mobile.mjs';
import {fieldRatio} from '../field180/load.mjs';
const read=name=>readFileSync(join(process.env.CORIUM_PLAYER,name),'utf8');
const ledger=read('territos/commander.js').split('return {owner,archive,verified,record,read,snapshot,schedule,weeklyKeys,summarize,failed};')[0];
function lab(){
  const book={attempts:{},epoch:'fixture'};
  const ctx={activeProfile:':beta:test',profileData:{rewardBook:book},CampaignRewards:{readReceipt:v=>v},
    unitById:()=>({faction:'union'}),inAcademy:()=>false,accessStage:()=>true};
  const api=vm.runInNewContext(ledger+'return {archive,read,schedule,owner};})();CoriumLog250',ctx);
  return {api,ctx,book};
}
test('293 · challenge rotation covers all 20 missions, with safe first-stage fallback',()=>{
  const {api,ctx}=lab();
  const days=Array.from({length:56},(_,i)=>api.schedule(Date.UTC(2027,0,4+i)));
  assert.equal(new Set(days.map(x=>x.today)).size,20);
  assert.equal(new Set(days.map(x=>x.title)).size,8);
  assert.equal(new Set(days.map(x=>x.dailyRule)).size,5);
  ctx.accessStage=n=>n%5===1;
  for(const d of days)assert.equal(api.schedule(d.date*86400000).today%5,1);
});
test('294 · recovery without local storage checks epoch, owner, receipts, payload and duplicates',async()=>{
  const {api,ctx,book}=lab();
  const a={mode:'campaign',faction:'union',stageId:1,epoch:book.epoch,seasonId:'s1',result:'win',profile:ctx.activeProfile};
  const row={at:Date.UTC(2026,11,25),out:'win',team:'union',stage:1,mode:'campaign',round:12,value:2,u:[['U01',1,190,0]]};
  for(let i=0;i<102;i++){
    const id='r'+i;book.attempts[id]={faction:a.faction,mode:a.mode,stageId:1};
    api.archive(book,{...a,id},{...row,at:row.at+i,seed:'must not sync'});
  }
  assert.equal(book.history300.games.length,100);
  assert(!JSON.stringify(book.history300).includes('must not sync'));
  api.archive(book,{...a,id:'r101'},row);
  const scope=api.owner(),games=await api.read(scope);
  assert.equal(games.length,100);assert.equal(games[0].id,'r2');
  assert.equal(games.at(-1).at,row.at+101);
  delete book.attempts.r3;book.history300.games[0].u[0][1]=-10;
  assert.equal((await api.read(scope)).length,98);
  ctx.activeProfile=':beta:other';assert.equal((await api.read(api.owner())).length,0);
  ctx.activeProfile=a.profile;book.epoch='reset';assert.equal((await api.read(api.owner())).length,0);
});
test('296–298 · bound inactive CPU and GPU templates, preserve active/decoding rows',()=>{
  const rows=new Map([['live',{users:1}],['loading',{status:'loading'}],['next',{pinned:true}]]);
  const freed=[],cache=new Map(),done=new Set();
  for(let i=0;i<80;i++){
    cache.set(i,true);keepBytes(cache,done,i,12);
    rows.set(i,{users:0,status:'ready',asset:{i}});trimRoster(rows,20,x=>freed.push(x.i));
  }
  assert.equal(cache.size,12);assert.equal(rows.size,20);
  assert.deepEqual(freed,Array.from({length:63},(_,i)=>i));
  for(const id of ['live','loading','next',79])assert(rows.has(id));
  const src=read('assets/three/elite-glb-loader-v1.js');
  for(const f of [keepBytes,trimRoster])assert(src.includes(f.toString()));
  assert(src.includes('rec.users++')&&src.includes('row.template300.users--'));
  assert(src.includes('bytesCache.clear();recent300.clear()'));
  const view={},i={current:view};let r;
  for(let n=0;n<12;n++)r=fieldRatio(i,view,2,n*200,60,true);
  assert(r<2);assert.equal(fieldRatio(i,view,2,45000,60,false),r);
  const renderer=read('territos/v17/three-renderer.js');
  assert(renderer.indexOf('const terrain300=')<renderer.indexOf("T=await import(new URL('three.module.min.js'"));
});

test('299 · an unchanged checkpoint can clear its own draft, never a new or divergent save',async()=>{
  const portal=read('beta-portal.js');
  const code=portal.slice(portal.indexOf('  async function flush(owner,session){'),portal.indexOf('  function sync(){'));
  const owner={revision:3},activeProfile=':beta:pilot',data={credits:120};
  let current;
  const localStorage={getItem:()=>current,removeItem:()=>{current=null}};
  const flush=vm.runInNewContext(code+'\nflush',{activeProfile,cloudReady:true,conflict:false,currentAccount:()=>true,
    profileWrites:new Map(),profileDb:{[activeProfile]:{data}},portable:v=>v,saveKey:()=>activeProfile,lastSave:JSON.stringify(data),localStorage});
  for(const draft of [{data,rev:4},{data:{credits:121},rev:3},{data,rev:2}]){
    current=JSON.stringify(draft);await flush(owner,'session');assert.equal(current,JSON.stringify(draft));
  }
  current=JSON.stringify({data,rev:3});await flush(owner,'session');assert.equal(current,null);
});

test('299 · a restore keeps enrollment history but invalidates pending attempts and prior reset saves',async()=>{
  const driver=read('territos/commander.js');
  const portal=read('beta-portal.js');
  let prior={rewardBook:{epoch:'original'}},seq=0;
  const auth=':beta:fixture';
  const restore=vm.runInNewContext(driver.slice(driver.indexOf('function replaceCurrentProfile('),driver.indexOf('function academyProfile('))+'replaceCurrentProfile',{
    activeProfile:auth,profileShape:structuredClone,receiptId:()=>String(++seq),
    profileWrite:(name,edit)=>{assert.equal(name,auth);const r=edit(prior);prior=r.data;return r.result}
  });
  const expedition=vm.runInNewContext(portal.slice(portal.indexOf('function expedition300('),portal.indexOf('async function restoreBackup('))+'expedition300');
  const saved={rewardBook:{epoch:'original',history300:{profile:auth,epoch:'original',games:[]}}};
  assert(restore(saved,'original'));assert.equal(prior.rewardBook.history300.epoch,'1');
  assert(!restore(saved,'original'));assert.equal(prior.rewardBook.epoch,'1');
  assert(restore(saved,'1'));assert.equal(prior.rewardBook.epoch,'2');
  assert.equal(expedition(prior.rewardBook),expedition(saved.rewardBook));
  assert(restore({rewardBook:{epoch:'reset'}}));
  assert.equal(prior.rewardBook.history300,undefined);
  assert.notEqual(expedition(prior.rewardBook),expedition(saved.rewardBook));
});
