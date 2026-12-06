import {test} from 'node:test';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import * as fs from 'node:fs/promises';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {canonicalUnits,stageRelease,verifyRelease,publishRelease,inspectLive} from '../tools/release.mjs';

const distDir=fileURLToPath(new URL('../dist',import.meta.url));
const execute=promisify(execFile);
const remote='https://github.com/parckchangyu/Corium.git';
const publicUrl='https://parckchangyu.github.io/Corium/';
async function fixture(t) {
  const root=await fs.mkdtemp(path.join(tmpdir(),'corium-release-test-'));
  t.after(()=>fs.rm(root,{recursive:true,force:true}));
  const storeDir=path.join(root,'store');
  const units=canonicalUnits(await fs.readFile(path.join(distDir,'territos/captains.js'),'utf8'));
  const config={storeDir,distDir,units,engineVersion:'fixture-engine',balanceVersion:'fixture-a'};
  return {root,config};
}
test('PUBLIC packages have a distinct app identity, exact roster and no operator tools or beta assets',async t=>{
  const {config}=await fixture(t),first=await stageRelease(config);
  // The opt-in Stage 1 preview must never become a PUBLIC dependency.
  assert.doesNotMatch(await fs.readFile(path.join(first.site,'index.html'),'utf8'),/coastal-master-v020\.js/);
  assert.ok(Object.keys(first.files).every(file=>!file.includes('coastal-master-v020')));
  for(const name of ['bold-pixel.js','regional-materials-v2.webp','coastal-materials-v2.webp','inland-environment-v2.webp','inland-environment-v3.webp']){
    const file='territos/v17/terrain/'+name;
    assert.equal(first.files[file],createHash('sha256').update(await fs.readFile(path.join(distDir,file))).digest('hex'));
  }
  assert.ok(!Object.hasOwn(first.files,'territos/v17/terrain/bold-pixel-materials.webp'));
  for(const file of ['territos/v17/pixi-map.js','territos/v17/pixi-vfx.js','territos/v17/pixi-compositor.js','territos/v17/presentation-bridge.js','assets/vendor/pixi-8.23.0.min.js','assets/vendor/pixi-8.23.0-LICENSE.txt','territos/v17/terrain/coastal-diorama-v4.webp','territos/v17/terrain/regional-diorama-v4.webp']){
    assert.equal(first.files[file],createHash('sha256').update(await fs.readFile(path.join(distDir,file))).digest('hex'));
  }
  const again=await stageRelease(config);
  assert.equal(first.id,again.id);
  assert.ok(Object.keys(first.files).every(f=>!/(?:playtest|\/lab\/|\/beta\/|\.zip|\.env)/i.test(f)));
  const ui=await fs.readFile(path.join(first.site,'territos/v17/shell.js'),'utf8');
  assert.doesNotMatch(ui,/masterBtn|0328|모집 크레딧 무제한/);
  assert.match(await fs.readFile(path.join(first.site,'index.html'),'utf8'),/identity\/public\/manifest/);
  const rows=structuredClone(config.units);rows[0].atk++;
  const second=await stageRelease({...config,units:rows,balanceVersion:'fixture-b'});
  assert.notEqual(first.id,second.id);
  const snapshot=await fs.readFile(path.join(second.site,'territos/captains.js'),'utf8');
  assert.equal(canonicalUnits(snapshot)[0].atk,rows[0].atk);
  assert.match(snapshot,/CORIUM_RELEASE=Object.freeze\(\{"engineVersion":"fixture-engine","balanceVersion":"fixture-b"\}/);
  rows[0].id='U02';
  await assert.rejects(stageRelease({...config,units:rows}),/unit shape/);
  await fs.writeFile(path.join(second.site,'operators.json'),'{}');
  await assert.rejects(verifyRelease({storeDir:config.storeDir,id:second.id}),/outside PUBLIC allowlist/);
  await fs.writeFile(path.join(first.site,'index.html'),'<html></html>');
  await assert.rejects(verifyRelease({storeDir:config.storeDir,id:first.id}),/identity missing|hash mismatch|File outside PUBLIC allowlist: assets\/vendor\/pixi-8\.23\.0-LICENSE\.txt/);
});
test('branch lease, source preflight, approved promotion and failure restoration use real local git objects',async t=>{
  const {root,config}=await fixture(t);
  const repo=path.join(root,'pages.git'),cfg=path.join(root,'gitconfig');
  const opts={env:{...process.env,GIT_CONFIG_GLOBAL:cfg},maxBuffer:8*1024*1024};
  const oldCfg=process.env.GIT_CONFIG_GLOBAL;
  process.env.GIT_CONFIG_GLOBAL=cfg;
  t.after(()=>{if(oldCfg===undefined)delete process.env.GIT_CONFIG_GLOBAL;else process.env.GIT_CONFIG_GLOBAL=oldCfg});
  const git=(...args)=>execute('git',args,opts).then(r=>r.stdout.trim());
  await git('init','--bare','--quiet',repo);
  // The only transport in this test is a temp bare repository; even a regression cannot reach GitHub.
  await git('config','--file',cfg,'url.file://'+repo+'.insteadOf',remote);
  await git('config','--file',cfg,'protocol.allow','never');
  await git('config','--file',cfg,'protocol.file.allow','always');
  await git('config','--file',cfg,'user.name','Release fixture');
  await git('config','--file',cfg,'user.email','fixture@example.invalid');
  const one=await stageRelease(config);
  const units=structuredClone(config.units);units[1].hp++;
  const two=await stageRelease({...config,units,balanceVersion:'fixture-b'});
  let advertisedBranch='gh-pages',rejectNewBytes=false;
  const select=(id,expectedHead)=>({id,expectedHead,storeDir:config.storeDir,branch:'main',remote,publicUrl});
  const pages={verifyMs:0,pollMs:0,apiToken:'',fetchImpl:async input=>{
    const url=new URL(input);
    if(url.host==='api.github.com')return Response.json({html_url:publicUrl,build_type:'legacy',source:{branch:advertisedBranch,path:'/'}});
    assert.equal(url.host,'parckchangyu.github.io');
    const file=url.pathname.substring('/Corium/'.length);
    if(rejectNewBytes&&url.searchParams.get('release')===two.id&&file==='territos/v17/shell.js')return new Response('stale cached data');
    try{
      const {stdout}=await execute('git',['--git-dir',repo,'show','main:'+file],{...opts,encoding:'buffer'});
      return new Response(stdout);
    }catch{return new Response(null,{status:404})}
  }};
  await assert.rejects(publishRelease(select(one.id,null),pages),/not configured/);
  assert.equal(await git('--git-dir',repo,'for-each-ref','--format=%(refname)'),'');
  advertisedBranch='main';
  // A private bare repo represents the existing project. The guest cannot use any network transport.
  const legacyDir=path.join(root,'legacy');
  await fs.mkdir(path.join(legacyDir,'js'),{recursive:true});
  const legacyFiles={'index.html':'<title>Previous CORIUM</title>','js/core.js':'globalThis.oldEngine=true;'};
  const hashes={};
  for(const [file,data] of Object.entries(legacyFiles)){
    await fs.writeFile(path.join(legacyDir,file),data);
    hashes[file]=createHash('sha256').update(data).digest('hex');
  }
  await git('--git-dir',repo,'--work-tree',legacyDir,'add','--','index.html','js/core.js');
  const tree=await git('--git-dir',repo,'write-tree');
  const bootstrap=await git('--git-dir',repo,'commit-tree',tree,'-m','Existing game');
  await git('--git-dir',repo,'update-ref','refs/heads/main',bootstrap);
  await assert.rejects(publishRelease(select(one.id,bootstrap),pages),/not the pinned legacy baseline/);
  pages.legacyBaseline={head:bootstrap,files:hashes};
  const oldRights=process.env.CORIUM_PUBLIC_RIGHTS_FILE;
  delete process.env.CORIUM_PUBLIC_RIGHTS_FILE;
  t.after(()=>{if(oldRights===undefined)delete process.env.CORIUM_PUBLIC_RIGHTS_FILE;else process.env.CORIUM_PUBLIC_RIGHTS_FILE=oldRights});
  const prior=await inspectLive(select(one.id,bootstrap),pages);
  assert.equal(prior.outcome,'unchanged');
  assert.equal(prior.head,bootstrap);
  const first=await publishRelease(select(one.id,bootstrap),pages);
  assert.equal(first.previousHead,bootstrap);
  assert.equal(await git('--git-dir',repo,'rev-parse','main^'),bootstrap);
  assert.equal(await git('--git-dir',repo,'show','main^:js/core.js'),legacyFiles['js/core.js']);
  assert.equal((await inspectLive(select(one.id,bootstrap),pages)).outcome,'published');
  assert.equal((await inspectLive(select(two.id,first.head),pages)).outcome,'unchanged');
  await assert.rejects(inspectLive(select(two.id,bootstrap),pages),/does not match/);
  await assert.rejects(publishRelease(select(two.id,null),pages),/stale/);
  rejectNewBytes=true;
  await assert.rejects(publishRelease(select(two.id,first.head),pages),/prior public branch restored/);
  assert.equal(await git('--git-dir',repo,'rev-parse','main'),first.head);
  rejectNewBytes=false;
  const second=await publishRelease(select(two.id,first.head),pages);
  assert.equal(second.previousHead,first.head);
  const rollback=await publishRelease(select(one.id,second.head),pages);
  assert.equal(rollback.previousHead,second.head);
  assert.notEqual(rollback.head,first.head);
  assert.equal(JSON.parse(await git('--git-dir',repo,'show','main:corium-release.json')).id,one.id);
});
