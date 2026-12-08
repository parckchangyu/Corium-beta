import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createApp} from './server.mjs';
const user='11111111-0ca1-4a00-8000-111111111111';
const snapshot=()=>({profile:{user_id:user},wallet:{user_id:user,credits:350},elites:[],squads:[],members:[],campaign:[],archive:[]});
const c={url:'https://example.supabase.co',publishable:'sb_publishable_test',secret:'sb_secret_test',origin:'https://beta.example.test'};
const run=async(config,mock,fn)=>{const s=createApp(config,mock);s.listen(0,'127.0.0.1');await once(s,'listening');try{await fn('http://127.0.0.1:'+s.address().port)}finally{s.closeAllConnections();await new Promise(resolve=>s.close(resolve))}};
test('liveness and missing-credentials fail closed',async()=>{await run({url:'',publishable:'',secret:'',origin:''},()=>{throw Error('unexpected request')},async url=>{assert.equal((await fetch(url+'/healthz')).status,200);assert.equal((await fetch(url+'/readyz')).status,503);assert.equal((await fetch(url+'/v1/account')).status,503)})});
test('forged or missing auth cannot initialize accounts',async()=>{let calls=0;await run(c,async()=>{calls++;return new Response('{}',{status:401})},async url=>{assert.equal((await fetch(url+'/v1/account/bootstrap',{method:'POST'})).status,401);assert.equal(calls,0);assert.equal((await fetch(url+'/v1/account/bootstrap',{method:'POST',headers:{Authorization:'Bearer forged'}})).status,401);assert.equal(calls,1);assert.equal((await fetch(url+'/v1/account/bootstrap',{method:'POST',headers:{Origin:'https://evil.test'}})).status,403)})});
test('validated user, server-only RPC, user-scoped reads',async()=>{const calls=[];await run(c,async(url,opts)=>{const u=new URL(url);calls.push({u,opts});if(u.pathname==='/auth/v1/user')return Response.json({id:user});if(u.pathname.endsWith('/rpc/corium_initialize_player')){assert.equal(opts.headers.apikey,c.secret);assert.equal(opts.headers.Authorization,undefined);assert.equal(JSON.parse(opts.body).p_user_id,user);return Response.json(true)}assert.equal(opts.headers.apikey,c.publishable);assert.equal(opts.headers.Authorization,'Bearer valid-token');assert.equal(u.pathname,'/rest/v1/rpc/corium_account_snapshot');return Response.json(snapshot())},async url=>{const r=await fetch(url+'/v1/account/bootstrap',{method:'POST',headers:{Authorization:'Bearer valid-token',Origin:c.origin}});assert.equal(r.status,200);assert.equal(r.headers.get('access-control-allow-origin'),c.origin);assert.equal((await r.json()).profile.user_id,user);assert.equal(calls.length,3);assert.equal((await fetch(url+'/v1/account/bootstrap',{method:'POST',headers:{Authorization:'Bearer valid-token'},body:'{"credits":99999}'})).status,400)})});
test('readiness checks catalog',async()=>{await run(c,async(url,opts)=>{assert.equal(opts.headers.apikey,c.secret);return Response.json([{elite_id:'U01'}])},async url=>{const r=await fetch(url+'/readyz');assert.equal(r.status,200);assert.equal((await r.json()).ready,true)})});

test('account preview serves restrictive CSP and exposes only publishable settings',async()=>{
 const cfg={...c,appOrigin:'https://corium-preview.test'};
 await run(cfg,async()=>Response.json([{elite_id:'U01'}]),async url=>{
  const h=await fetch(url+'/account');assert.equal(h.status,200);assert.match(h.headers.get('content-security-policy'),/frame-ancestors 'none'/);assert.match(await h.text(),/사령관 계정/);
  const p=await fetch(url+'/v1/public-config');const d=await p.json();assert.deepEqual(d,{url:c.url,publishable:c.publishable});
  const script=await fetch(url+'/account.js');assert.equal(script.status,200);const src=await script.text();assert.ok(!src.includes(c.secret));new (await import('node:vm')).Script(src);
  assert.equal((await fetch(url+'/account.css')).status,200);
  assert.equal((await fetch(url+'/v1/account/bootstrap',{method:'POST',headers:{Origin:cfg.appOrigin}})).status,401);
 });
});

test('same-origin login, cookie restoration, rotation and logout without exposing tokens',async()=>{
 const cfg={...c,appOrigin:'https://corium-preview.test'};
 const requests=[];
 await run(cfg,async(url,opts)=>{
  const u=new URL(url);requests.push(u.pathname+u.search);
  if(u.pathname==='/auth/v1/token'){
   const b=JSON.parse(opts.body);if(u.search.includes('password')){assert.equal(b.email,'qa@example.test');return Response.json({access_token:'access.one',refresh_token:'refresh-one'})}
   assert.ok(['refresh-one','refresh-two'].includes(b.refresh_token));return Response.json({access_token:'access.two',refresh_token:'refresh-two'});
  }
  if(u.pathname==='/auth/v1/logout')return new Response(null,{status:204});
  if(u.pathname==='/auth/v1/user')return Response.json({id:user});
  if(u.pathname.endsWith('/rpc/corium_initialize_player'))return Response.json(true);
  if(u.pathname.endsWith('/rpc/corium_account_snapshot'))return Response.json(snapshot());
  return Response.json([{user_id:user}]);
 },async url=>{
  const post=(action,body,cookie,origin=cfg.appOrigin)=>fetch(url+'/v1/session/'+action,{method:'POST',headers:{Origin:origin,...(body?{'Content-Type':'application/json'}:{}),...(cookie?{Cookie:cookie}:{})},body:body?JSON.stringify(body):undefined});
  const missing=await post('restore');assert.equal(missing.status,401);assert.equal(requests.length,0);
  assert.equal((await post('restore',null,null,'https://evil.test')).status,403);
  const login=await post('login',{email:'qa@example.test',password:'testpassword'});
  assert.equal(login.status,200);const raw=await login.text();assert.ok(!raw.includes('refresh-one')&&!raw.includes('access.one'));assert.equal(JSON.parse(raw).account.profile.user_id,user);
  const set=login.headers.get('set-cookie');assert.match(set,/__Host-corium-refresh=refresh-one/);for(const x of ['HttpOnly','Secure','SameSite=Strict','Path=/','Max-Age=31536000'])assert.ok(set.includes(x));
  const restored=await post('restore',null,set.split(';')[0]);assert.equal(restored.status,200);assert.match(restored.headers.get('set-cookie'),/refresh-two/);
  const logout=await post('logout',null,'__Host-corium-refresh=refresh-two');assert.equal(logout.status,200);assert.match(logout.headers.get('set-cookie'),/Max-Age=0/);assert.equal((await logout.json()).serverRevoked,true);
 });
});
test('temporary refresh failure retains cookie; invalid refresh clears it; unconfirmed signup creates no session',async()=>{
 const cfg={...c,appOrigin:'https://corium-preview.test'};let mode='down';
 await run(cfg,async()=>mode==='down'?new Response('{}',{status:503}):mode==='expired'?new Response('{}',{status:400}):Response.json({user:{id:user}}),async url=>{
  const req=(action,body)=>fetch(url+'/v1/session/'+action,{method:'POST',headers:{Origin:cfg.appOrigin,Cookie:'__Host-corium-refresh=old-token',...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});
  let r=await req('restore');assert.equal(r.status,503);assert.equal(r.headers.get('set-cookie'),null);
  mode='expired';r=await req('restore');assert.equal(r.status,401);assert.match(r.headers.get('set-cookie'),/Max-Age=0/);
  mode='signup';r=await req('signup',{email:'qa@example.test',password:'testpassword'});assert.equal(r.status,200);assert.equal((await r.json()).confirmationRequired,true);
 });
});

test('cloud squad save binds verified account and version; rejects forged ids, invalid shape and stale saves',async()=>{
 const cfg={...c,appOrigin:'https://corium-preview.test'};let writes=0,conflict=false;
 await run(cfg,async(url,opts)=>{
  const u=new URL(url);
  if(u.pathname==='/auth/v1/token')return Response.json({access_token:'access.token',refresh_token:'refresh-token'});
  if(u.pathname==='/auth/v1/user')return Response.json({id:user});
  if(u.pathname.endsWith('/rpc/corium_initialize_player'))return Response.json(false);
  if(u.pathname.endsWith('/rpc/corium_save_squad')){
   writes++;assert.equal(opts.headers.apikey,c.secret);assert.equal(opts.headers.Authorization,undefined);
   assert.deepEqual(JSON.parse(opts.body),{p_user_id:user,p_faction:'union',p_slot:2,p_expected_revision:0,p_elite_ids:['U01','U06']});
   return Response.json(conflict?{ok:false,error:'revision_conflict'}:{ok:true,revision:1});
  }
  assert.equal(u.pathname,'/rest/v1/rpc/corium_account_snapshot');assert.equal(opts.headers.Authorization,'Bearer access.token');return Response.json(snapshot());
 },async url=>{
  const body={expectedUserId:user,faction:'union',slot:2,revision:0,elites:['U01','U06']};
  const save=(b,origin=cfg.appOrigin,cookie='__Host-corium-refresh=refresh-token')=>fetch(url+'/v1/session/save-squad',{method:'POST',headers:{Origin:origin,Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify(b)});
  assert.equal((await save({...body,elites:['U01','U01']})).status,400);
  assert.equal((await save({...body,credits:9999})).status,400);
  assert.equal((await save(body,'https://evil.test')).status,403);
  assert.equal((await save(body,cfg.appOrigin,'')).status,401);
  assert.equal((await save({...body,expectedUserId:'22222222-0ca1-4a00-8000-222222222222'})).status,409);
  assert.equal(writes,0);
  assert.equal((await save(body)).status,200);assert.equal(writes,1);
  conflict=true;const r=await save(body);assert.equal(r.status,409);assert.equal((await r.json()).error,'revision_conflict');assert.equal(writes,2);
 });
});

// Include native online-engine regression tests in the existing Render build gate.
import './battle-session.test.mjs';

import './match-archive.test.mjs';

import './ai-battle.test.mjs';

import './friend-manager.test.mjs';

import './player-integration.test.mjs';
