import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {train,validPatterns,strategyPolicy} from '../supabase/functions/corium-beta/network.mjs';

test('BETA API binds identities, protects private feeds and refuses stale edits',async()=>{
  const owner=randomUUID(),friend=randomUUID(),session=randomUUID();
  const token=(sub,session_id=randomUUID())=>'test.'+Buffer.from(JSON.stringify({sub,session_id})).toString('base64url')+'.'+randomUUID();
  const access=token(owner,session),refreshed=token(owner,session),second=token(owner),other=token(friend);
  const hash=s=>createHash('sha256').update(s).digest('hex');
  const admin={owner,pin_hash:hash('test-pin')};
  let serve,report,save,account;
  const receipts={},agreement='battle-ai-v1';
  const Deno={env:{get:()=>''},serve:fn=>{serve=fn}};
  // Execute the dependency-free Edge entrypoint without a Deno runtime or any network.
  const source=await readFile(new URL('../supabase/functions/corium-beta/index.ts',import.meta.url),'utf8');
  const fetch=async(path,opts)=>{
    const data=opts.body&&JSON.parse(opts.body);
    if(path==='/auth/v1/user'){
      account=opts.headers.authorization==='Bearer '+other?friend:owner;
      return Response.json({id:account,app_metadata:receipts[account],user_metadata:{corium_beta_ai:{version:agreement}}});
    }
    if(path==='/auth/v1/admin/users/'+account&&opts.method==='PUT'){
      receipts[account]=data.app_metadata;
      return Response.json({id:account,app_metadata:data.app_metadata});
    }
    if(path.startsWith('/auth/v1/logout?'))return Response.json({});
    if(path.startsWith('/rest/v1/player_login_ids?user_id=eq.'+account))return Response.json([{login_id:account===owner?'alpha':'beta'}]);
    if(path.endsWith('/rpc/beta_gate'))return Response.json(true);
    if(path.endsWith('/rpc/beta_ingest')){report=data;return Response.json(true)}
    if(path.includes('/beta_lab_access?')){
      if(data){Object.assign(admin,data);return Response.json([{singleton:true}])}
      return Response.json([admin]);
    }
    if(path.includes('/beta_campaign_saves?')){
      if(!data)return Response.json(save?.player===account?[save]:[]);
      if(save&&!path.endsWith('&player=eq.'+account+'&revision=eq.'+save.revision))return Response.json([]);
      save=data;return Response.json([{revision:data.revision}]);
    }
    if(path.includes('/beta_observations?select='))return Response.json([]);
    throw Error('Unexpected operation');
  };
  Function('Deno','fetch','train','validPatterns','strategyPolicy',source.replace("import {train,validPatterns,strategyPolicy} from './network.mjs';",''))(Deno,fetch,train,validPatterns,strategyPolicy);
  const post=async(op,body={},token=access)=>{
    const r=await serve(new Request('https://example.invalid',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+token},body:JSON.stringify({op,...body})}));
    return {status:r.status,...await r.json()};
  };
  assert.equal((await post('account',{},'')).status,401);
  assert.equal((await post('signup')).error,'agreement');
  assert.equal((await post('account')).learningAccepted,false);
  assert.equal((await post('save')).status,403);
  assert.equal((await post('policy')).status,403);
  assert.equal((await post('report',{consent:true})).status,403);
  assert.equal((await post('agree',{agreement,account:owner},other)).status,400);
  assert.equal((await post('agree',{account:owner,agreement:'old'})).status,400);
  assert.ok((await post('agree',{agreement,account:owner})).ok);
  assert.ok(Date.parse(receipts[owner].corium_beta_ai.accepted_at));
  assert.equal((await post('account')).learningAccepted,true);
  assert.equal((await post('account',{},other)).learningAccepted,false);
  assert.ok((await post('agree',{agreement,account:friend},other)).ok);
  const progress={stage:2,unlocked:2,credits:330,deck:['U01'],faction:'union',master:true};
  assert.equal((await post('save',{progress,account:owner,revision:0},other)).status,400);
  assert.equal((await post('save',{progress,account:owner,revision:0})).revision,1);
  assert.equal((await post('save',{progress,account:owner,revision:1})).revision,2);
  assert.equal((await post('save',{progress,account:owner,revision:1})).status,409);
  assert.equal((await post('account')).progress.master,undefined);
  assert.equal((await post('account',{},other)).progress,null);
  const item={id:randomUUID(),account:owner,build:'1.351',faction:'union',enemy:'black_comet',stage:2,round:4,seq:1,status:'win',
    summary:{deck:progress.deck,ore:[3500,3010],hull:[10,50],crew:[2,3],elites:[1,0]},sample:Array(11).fill(.5)};
  assert.equal((await post('report',item,other)).status,400);
  assert.equal((await post('report',item)).status,403);
  assert.equal((await post('report',{...item,consent:false})).status,403);
  assert.equal(report,undefined);
  assert.ok((await post('report',{...item,consent:true})).stored);assert.deepEqual(report.r.sample,item.sample);
  assert.equal((await post('open',{pin:'test-pin'},other)).status,403);
  assert.equal((await post('activity')).status,403);
  assert.equal((await post('open',{pin:'invalid'})).status,403);
  admin.owner=null;
  assert.equal((await post('open',{pin:'test-pin'})).status,403);
  assert.equal(admin.owner,null);
  admin.owner=owner;
  const {key}=await post('open',{pin:'test-pin'});
  assert.ok(key);assert.notEqual(admin.session_hash,key);
  assert.equal((await post('activity',{key},other)).status,403);
  assert.equal((await post('activity',{key})).status,200);
  assert.equal(admin.session_expires,null);
  assert.equal((await post('account',{},refreshed)).masterKey,key);
  assert.equal((await post('activity',{key},refreshed)).status,200);
  assert.equal((await post('account',{},second)).masterKey,undefined);
  assert.equal((await post('check',{key},second)).status,403);
  assert.equal((await post('close',{key},second)).status,403);
  assert.equal((await post('close',{key})).status,200);
  assert.equal((await post('account')).masterKey,undefined);
  assert.equal(admin.owner,owner);
  const again=await post('open',{pin:'test-pin'});
  assert.notEqual(again.key,key);
  assert.equal((await post('close',{key})).status,403);
  assert.equal((await post('check',{key:again.key})).status,200);
  assert.equal((await post('logout')).status,200);
  assert.equal((await post('check',{key:again.key})).status,403);
  assert.equal((await post('activity',{key})).status,403);
});
