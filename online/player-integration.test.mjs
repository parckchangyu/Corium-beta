import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {prepareOnlinePlayer} from './prepare-player.mjs';
import {PIN} from './player-transform.mjs';
import {assetPath,servePlayer,playerAvailable} from './player-delivery.mjs';
test('pinned player build is prepared only in explicit Render build mode',{skip:process.env.CORIUM_BUILD_ONLINE_PLAYER!=='1',timeout:300000},async()=>{assert.deepEqual(await prepareOnlinePlayer(),PIN)});
test('player gate and file allowlist do not serve untrusted paths or accounts',()=>{
 const root=mkdtempSync(path.join(tmpdir(),'corium-delivery-'));
 try{
  mkdirSync(path.join(root,'assets'));writeFileSync(path.join(root,'assets','ok.js'),'x');
  writeFileSync(path.join(root,'index.html'),'<html data-online-player="__CORIUM_ONLINE_ID__">');
  writeFileSync(path.join(root,'online-build.json'),JSON.stringify(PIN));
  assert.equal(playerAvailable(root),true);assert.ok(assetPath('/game/assets/ok.js',root));for(const p of ['/game/assets/../index.html','/game/assets/%2e%2e/index.html','/game/.git/config','/game/assets/hidden.html','/game/transfer.html'])assert.equal(assetPath(p,root),null);
  const run=(identity)=>{let status,headers,body;const res={writeHead:(s,h)=>{status=s;headers=h},end:b=>{body=b}};assert.equal(servePlayer({url:'/game/',method:'GET',headers:{}},res,identity,{root}),true);return {status,headers,body}};
  const denied=run(null);assert.equal(denied.status,303);assert.equal(denied.headers.Location,'/launch');
  const user='11111111-0ca1-4a00-8000-111111111111';const ok=run({id:user});assert.equal(ok.status,200);assert.ok(ok.body.includes(user));assert.match(ok.headers['Content-Security-Policy'],/frame-ancestors 'none'/);assert.equal(ok.headers['Cache-Control'],'no-store');
  assert.equal(run({id:'"><script>'}).status,303);
 }finally{rmSync(root,{recursive:true,force:true})}
});
