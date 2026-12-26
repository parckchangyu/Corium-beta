import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const commander=source('dist/territos/commander.js'),portal=source('tools/lab/beta/portal.js');
const writes=commander.slice(commander.indexOf('const profileWrites='),commander.indexOf('function profileWrite('));
const sync=portal.slice(portal.indexOf('  globalThis.betaResetProgress='),portal.indexOf("  document.addEventListener('visibilitychange',()=>{if(document.hidden)checkpoint()"));
const logout=portal.slice(portal.indexOf('  async function logout('),portal.indexOf('  globalThis.betaSessionRow='));

function fixture(){
  const saved=new Map(),requests=[],installed=[],messages=[];
  let remote={id:'pilot',revision:4,progress:{captain:'U17',xp:0}};
  const button={disabled:false};
  const ctx={
    activeProfile:':beta:pilot',user:structuredClone(remote),auth:{session:'A'},AUTH:'auth',
    profileDb:{':beta:pilot':{data:structuredClone(remote.progress)}},
    lastSave:JSON.stringify(remote.progress),retryAt:0,conflict:false,syncing:null,
    changing:false,closing:false,refreshing:false,cloudReady:true,
    stored:()=>ctx.auth,saveKey:()=>ctx.user.id,
    localStorage:{
      getItem:k=>saved.has(k)?JSON.stringify(saved.get(k)):null,
      setItem:(k,v)=>saved.set(k,JSON.parse(v)),removeItem:k=>saved.delete(k)
    },
    sessionStorage:{setItem(){},removeItem(){}},SESSION_KEY:'account',location:{reload(){requests.push('logout')}},
    document:{visibilityState:'visible'},portable:structuredClone,$:()=>button,
    header(){},notice:m=>messages.push(m),toast:m=>messages.push(m),errorText:e=>e.message,lockLab(){},accountView(){},
    loadAccount:a=>installed.push(a),call:async(op,args)=>{
      requests.push(op);
      if(op==='save'){
        assert.equal(args.account,remote.id);
        assert.equal(args.revision,remote.revision);
        remote={id:remote.id,revision:remote.revision+1,progress:args.progress};
        return {revision:remote.revision};
      }
      assert.equal(op,'account');return structuredClone(remote);
    }
  };
  const api=runInNewContext(writes+sync+logout+';({sync,syncAccount,logout,trackProfileWrite,profileWrites})',ctx);
  const edit=changes=>{
    const name=ctx.activeProfile,{promise,resolve}=Promise.withResolvers();
    api.trackProfileWrite(name,promise.then(()=>Object.assign(ctx.profileDb[name].data,changes)));
    return resolve;
  };
  return {ctx,api,edit,requests,installed,saved,button,messages};
}

test('An acknowledged checkpoint only clears the matching account, data and revision',async()=>{
  const {api,ctx,requests,saved}=fixture();
  const data=structuredClone(ctx.user.progress), other={data,rev:4};
  saved.set('other',other);
  for(const draft of [{data,rev:3},{data,rev:5},{data:{...data,xp:60},rev:4}]){
    saved.set('pilot',draft);
    await api.sync();
    assert.deepEqual(saved.get('pilot'),draft);
  }
  saved.set('pilot',{data,rev:4});
  await api.sync();
  assert.equal(saved.has('pilot'),false);
  assert.deepEqual(saved.get('other'),other);
  assert.equal(ctx.retryAt,0);
  assert.deepEqual(requests,[]);
});

test('Account refresh drains captain and reward writes, ignoring duplicate taps and unrelated accounts',async()=>{
  const {api,edit,requests,installed,button}=fixture();
  const captain=edit({captain:'U06'}),reward=edit({xp:60,credits:380,fragments:1});
  api.trackProfileWrite(':beta:other',new Promise(()=>{}));
  const refresh=api.syncAccount();
  assert.ok(button.disabled);
  await api.syncAccount();
  captain();
  await Promise.resolve();
  assert.deepEqual(requests,[]);
  reward();await refresh;
  assert.deepEqual(requests,['save','account']);assert.equal(installed.length,1);
  assert.deepEqual(installed[0].progress,{captain:'U06',xp:60,credits:380,fragments:1});
  assert.equal(button.disabled,false);assert.equal(api.profileWrites.size,1);
});

test('A write arriving while the server is responding invalidates the earlier snapshot',async()=>{
  const {ctx,api,edit,installed,requests}=fixture();
  const call=ctx.call;
  let once=true;
  ctx.call=async(op,args)=>{
    const snapshot=await call(op,args);
    if(op==='account'&&once){once=false;edit({xp:60})()}
    return snapshot;
  };
  await api.syncAccount();
  assert.deepEqual(requests,['account','save','account']);
  assert.equal(installed.length,1);assert.equal(installed[0].progress.xp,60);
});

test('An upload finishing after account replacement cannot mutate the new revision or draft',async()=>{
  const {ctx,api,edit,requests,saved}=fixture();
  const started=Promise.withResolvers(),reply=Promise.withResolvers();
  ctx.call=()=>{started.resolve();return reply.promise};
  edit({xp:60})();
  const pending=api.syncAccount();
  await started.promise;
  ctx.activeProfile=':beta:other';ctx.user={id:'other',revision:7};ctx.auth={session:'B'};
  ctx.profileDb[ctx.activeProfile]={data:{xp:0}};saved.set('other',{rev:7});
  reply.resolve({revision:5});await pending;
  assert.equal(ctx.user.revision,7);assert.deepEqual(saved.get('other'),{rev:7});
  assert.deepEqual(requests,[]);assert.equal(ctx.syncing,null);
});

test('Logout flushes outstanding writes and refuses to leave after a network failure',async()=>{
  const {ctx,api,requests,edit,saved,installed}=fixture();
  const call=ctx.call;
  ctx.call=async()=>{throw Error('offline')};
  const done=edit({xp:60});
  const leaving=api.logout();
  await api.logout();done();await leaving;
  assert.deepEqual(requests,[]);assert.equal(ctx.closing,false);
  assert.equal(saved.get('pilot').data.xp,60);assert.deepEqual(installed,[]);
  ctx.call=call;await api.logout();
  assert.deepEqual(requests,['save','logout']);assert.equal(saved.has('pilot'),false);
});

test('A reward committed during upload is saved at the next revision before refresh',async()=>{
  const {ctx,api,edit,requests,installed}=fixture();
  const begin=Promise.withResolvers(),ack=Promise.withResolvers(),call=ctx.call;
  ctx.call=async(op,args)=>{
    const result=await call(op,args);
    if(op==='save'&&args.revision===4){begin.resolve();await ack.promise}
    return result;
  };
  edit({captain:'U06'})();
  const pending=api.syncAccount();
  await begin.promise;
  edit({xp:60})();ack.resolve();await pending;
  assert.deepEqual(requests,['save','save','account']);
  assert.deepEqual(installed[0].progress,{captain:'U06',xp:60});
});

test('A conflict after an offline retry opens account recovery without losing the local draft',async()=>{
  const {ctx,api,edit,requests,saved,installed,messages,button}=fixture();
  const call=ctx.call;
  ctx.call=async()=>{throw Error('offline')};
  edit({xp:60})();await api.syncAccount();
  assert.ok(ctx.retryAt>0);assert.equal(button.disabled,false);assert.equal(installed.length,0);
  assert.equal(saved.get('pilot').data.xp,60);assert.equal(messages.at(-1),'sync');
  ctx.call=async(op,args)=>{
    if(op==='save')throw Object.assign(Error('conflict'),{status:409});
    return call(op,args);
  };
  await api.syncAccount();
  assert.deepEqual(requests,['account']);assert.equal(installed.length,1);assert.equal(ctx.conflict,true);
  assert.equal(ctx.retryAt,0);assert.equal(saved.get('pilot').data.xp,60);
});

test('Oversized cloud uploads preserve the draft and pause automatic retries until manual sync',async()=>{
  const {ctx,api,edit,saved,installed,messages}=fixture(),call=ctx.call;
  ctx.call=async()=>{throw Object.assign(Error('large'),{status:413})};
  edit({credits:380,xp:60})();
  await api.syncAccount();
  assert.equal(ctx.retryAt,Infinity);
  assert.equal(messages.at(-1),'large');
  assert.equal(saved.get('pilot').data.credits,380);
  assert.equal(installed.length,0);
  ctx.call=call;
  await api.syncAccount();
  assert.equal(installed[0].progress.xp,60);
  assert.equal(saved.size,0);
  assert.equal(ctx.retryAt,0);
});

function resetFixture(master=false){
  const test=fixture(),{ctx,button}=test;
  button.inert=false;
  ctx.NS='beta:';
  ctx.localStorage.setItem=(k,v)=>test.saved.set(k,v);
  Object.assign(ctx,{
    readyToMove:()=>ctx.cloudReady&&!ctx.changing&&!ctx.closing&&!ctx.refreshing&&!ctx.conflict,
    profileData:{master},profileShape:structuredClone,
    academyProfile:(previous)=>({deck:[],owned:{union:[],black_comet:[],astra:[],monarch:[]},
      rewardBook:{epoch:'new-run',commission:'pending',training:{claimed:false,completed:previous?.completed||[]}}}),
    profileWrite:async(name,update)=>{ctx.profileDb[name].data=update().data;return true}
  });
  return test;
}

test('Reset waits for cloud acknowledgement, including when the owner is using practice mode',{timeout:10000},async()=>{
  for(const master of [false,true]){
    const {ctx,requests,button,api,edit,saved}=resetFixture(master);
    const start=Promise.withResolvers(),ack=Promise.withResolvers(),call=ctx.call;
    ctx.call=async(op,body)=>{
      if(body.progress.rewardBook?.commission==='pending'){
        assert.deepEqual(body.progress,ctx.academyProfile(training));
        assert.equal(body.revision,5);
        start.resolve();await ack.promise;
      }
      return call(op,body);
    };
    const training={completed:['01','02'],claimed:true};
    const finish=edit({xp:60,rewardBook:{commission:'union',training}}),reset=ctx.betaResetProgress();
    assert.equal(await ctx.betaResetProgress(),false);
    finish();await start.promise;
    assert.equal(ctx.profileDb[ctx.activeProfile].data.xp,60);
    assert.equal(button.inert,true);
    await api.sync();
    assert.deepEqual(requests,['save']);
    ack.resolve();assert.equal(await reset,true);
    assert.deepEqual(requests,['save','save']);
    assert.equal(ctx.user.revision,6);
    assert.equal(saved.get('beta:reset:pilot'),'new-run');
    assert.deepEqual(ctx.profileDb[ctx.activeProfile].data,ctx.academyProfile(training));
    await api.sync();
    assert.equal(requests.length,2);
  }
});

test('Reset keeps the current run on save failure, version conflict or account switch',async()=>{
  for(const reason of ['offline','conflict','switch']){
    const {ctx,button}=resetFixture(true);
    const old=ctx.profileDb[ctx.activeProfile].data;
    ctx.call=async()=>{
      if(reason==='switch'){ctx.auth={session:'B'};return {revision:5}}
      throw Object.assign(Error(reason),{status:reason==='conflict'?409:503});
    };
    assert.equal(await ctx.betaResetProgress(),false);
    assert.equal(ctx.user.revision,4);
    assert.equal(ctx.profileDb[ctx.activeProfile].data,old);
    assert.equal(ctx.conflict,reason==='conflict');
    assert.equal(button.inert,false);
    if(reason!=='switch')assert.equal(ctx.cloudReady,true);
  }
});
