import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createApp} from './server.mjs';
const user='11111111-0ca1-4a00-8000-111111111111';
const c={url:'https://example.supabase.co',publishable:'sb_publishable_test',secret:'sb_secret_test',origin:'https://beta.example.test'};
const run=async(config,mock,fn)=>{const s=createApp(config,mock);s.listen(0,'127.0.0.1');await once(s,'listening');try{await fn('http://127.0.0.1:'+s.address().port)}finally{s.closeAllConnections();await new Promise(resolve=>s.close(resolve))}};
test('liveness and missing-credentials fail closed',async()=>{await run({url:'',publishable:'',secret:'',origin:''},()=>{throw Error('unexpected request')},async url=>{assert.equal((await fetch(url+'/healthz')).status,200);assert.equal((await fetch(url+'/readyz')).status,503);assert.equal((await fetch(url+'/v1/account')).status,503)})});
test('forged or missing auth cannot initialize accounts',async()=>{let calls=0;await run(c,async()=>{calls++;return new Response('{}',{status:401})},async url=>{assert.equal((await fetch(url+'/v1/account/bootstrap',{method:'POST'})).status,401);assert.equal(calls,0);assert.equal((await fetch(url+'/v1/account/bootstrap',{method:'POST',headers:{Authorization:'Bearer forged'}})).status,401);assert.equal(calls,1);assert.equal((await fetch(url+'/v1/account/bootstrap',{method:'POST',headers:{Origin:'https://evil.test'}})).status,403)})});
test('validated user, server-only RPC, user-scoped reads',async()=>{const calls=[];await run(c,async(url,opts)=>{const u=new URL(url);calls.push({u,opts});if(u.pathname==='/auth/v1/user')return Response.json({id:user});if(u.pathname.endsWith('/rpc/corium_initialize_player')){assert.equal(opts.headers.apikey,c.secret);assert.equal(opts.headers.Authorization,undefined);assert.equal(JSON.parse(opts.body).p_user_id,user);return Response.json(true)}assert.equal(opts.headers.apikey,c.publishable);assert.equal(opts.headers.Authorization,'Bearer valid-token');assert.equal(u.searchParams.get('user_id'),'eq.'+user);return Response.json([{user_id:user}])},async url=>{const r=await fetch(url+'/v1/account/bootstrap',{method:'POST',headers:{Authorization:'Bearer valid-token',Origin:c.origin}});assert.equal(r.status,200);assert.equal(r.headers.get('access-control-allow-origin'),c.origin);assert.equal((await r.json()).profile.user_id,user);assert.equal(calls.length,9);assert.equal((await fetch(url+'/v1/account/bootstrap',{method:'POST',headers:{Authorization:'Bearer valid-token'},body:'{"credits":99999}'})).status,400)})});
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
