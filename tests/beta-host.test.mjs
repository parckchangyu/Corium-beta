import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, readFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {once} from 'node:events';

test('standalone BETA authenticates on its own origin and pins the playable snapshot', async t => {
  const dir = await mkdtemp(path.join(tmpdir(), 'corium-beta-host-'));
  const origin = 'https://beta.example.test';
  const server = spawn(process.execPath, ['tools/lab/server.mjs'], {
    env: {...process.env, PORT: '0', CORIUM_BIND: '127.0.0.1', CORIUM_LAB_DIR: dir,
      CORIUM_HTTPS_ORIGIN: origin, CORIUM_OWNER_PORTAL: '', CORIUM_PUBLIC_REMOTE: ''},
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
  assert.equal((await get('/api/state')).status, 401);
  assert.equal((await get('/game')).headers.get('location'), '/login?next=game');
  assert.equal((await get('/lab/')).headers.get('location'), '/login?next=lab');
  assert.equal((await get('/identity/manifest.webmanifest')).status, 200);
  const login = (password, host = origin) => get('/login', {method:'POST',
    headers:{origin:host, 'Content-Type':'application/json','X-Corium-Action':'1'},
    body:JSON.stringify({password})});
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
