import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, readFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {randomBytes} from 'node:crypto';

async function boot(t, mode = {}) {
  const dir = await mkdtemp(path.join(tmpdir(), 'corium-beta-host-'));
  const origin = 'https://beta.example.test';
  const server = spawn(process.execPath, ['tools/lab/server.mjs'], {
    env: {...process.env, PORT: '0', CORIUM_BIND: '127.0.0.1', CORIUM_LAB_DIR: dir,
      CORIUM_HTTPS_ORIGIN: origin, CORIUM_OWNER_PORTAL: '', CORIUM_PUBLIC_REMOTE: '', CORIUM_PLAYER_ONLY: '0', ...mode},
    stdio: ['ignore', 'pipe', 'pipe']
  });
  const closed = once(server, 'close');
  t.after(async () => {server.kill(); await closed; await rm(dir, {recursive:true, force:true})});
  let log = '', port;
  for await (const buf of server.stdout) {
    log += buf;
    port = /port (\d+) /.exec(log)?.[1];
    if (port) break;
  }
  assert.ok(port);
  const base = 'http://127.0.0.1:'+port;
  const get = (route, options) => fetch(base+route, {redirect:'manual', ...options});
  const login = (password, host = origin) => get('/login', {method:'POST',
    headers:{origin:host, 'Content-Type':'application/json','X-Corium-Action':'1'},
    body:JSON.stringify({password})});
  return {get, login, dir};
}

test('standalone BETA authenticates on its own origin and pins the playable snapshot', async t => {
  const {get, login, dir} = await boot(t);
  assert.equal((await get('/api/state')).status, 401);
  assert.equal((await get('/game')).headers.get('location'), '/login?next=game');
  assert.equal((await get('/lab/')).headers.get('location'), '/login?next=lab');
  assert.equal((await get('/identity/manifest.webmanifest')).status, 200);
  const password = (await readFile(path.join(dir, 'admin-password'),'utf8')).trim();
  assert.equal((await login(password,'https://other.example')).status, 403);
  assert.equal((await login('invalid')).status, 401);
  const auth = await login(password);
  assert.equal(auth.status, 200);
  const header = auth.headers.get('set-cookie');
  for (const flag of ['HttpOnly','Secure','SameSite=Strict']) assert.ok(header.includes(flag));
  const options = {headers:{cookie:header.split(';')[0]}};
  const {playUrl, build, balanceVersion} = await (await get('/api/live',options)).json();
  assert.equal(playUrl, '/b/'+build+'/'+balanceVersion+'/');
  assert.equal((await get('/game',options)).headers.get('location'),playUrl);
  assert.equal((await get(playUrl+'territos/captains.js')).status,302);
  assert.equal((await get('/kit')).status,302);
  const html = await (await get(playUrl,options)).text();
  assert.match(html, /href="\/identity\/manifest.webmanifest"/);
  const entry = await (await get(playUrl+'territos/v17/beta-entry.js',options)).text();
  assert.doesNotMatch(entry, /chatgpt\.site/);
  assert.match(entry, /fetch\('\/api\/live'/);
});


test('managed player serves the selected BETA snapshot, authenticates, and excludes operations', async t => {
  const password = randomBytes(24).toString('base64url');
  const {get, login} = await boot(t, {CORIUM_PLAYER_ONLY:'1',CORIUM_PLAY_PASSWORD:password});
  assert.equal((await get('/api/live')).status,401);
  assert.equal((await login('incorrect')).status,401);
  const auth = await login(password);
  assert.equal(auth.status,200);
  const options = {headers:{cookie:auth.headers.get('set-cookie').split(';')[0]}};
  const live = await (await get('/api/live',options)).json();
  const approved = JSON.parse(await readFile('infra/beta/balance.json','utf8'));
  assert.equal(live.balanceVersion,approved.version);
  const html = await (await get(live.playUrl,options)).text();
  assert.match(html,/data-player-only/);
  assert.equal((await get(live.playUrl+'territos/captains.js',options)).status,200);
  assert.equal((await get('/playtest/transfer.html',options)).status,200);
  for(const route of ['/api/state','/kit','/lab/','/ops/studio.js','/api/job']){
    assert.equal((await get(route,options)).status,404,route);
  }
  const post = await get('/api/publish',{method:'POST',headers:{...options.headers,'X-Corium-Action':'1','Content-Type':'application/json'},body:'{}'});
  assert.equal(post.status,404);
});
