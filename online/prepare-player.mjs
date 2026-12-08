import {mkdtemp,readFile,writeFile,cp,rm,rename,mkdir,lstat} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readRoster} from '../tools/lab/sim.mjs';
import {PIN,patchPlayer} from './player-transform.mjs';
export const playerRoot=fileURLToPath(new URL('../online-player-build/',import.meta.url));
export async function prepareOnlinePlayer(){
 const temporary=await mkdtemp(path.join(tmpdir(),'corium-online-player-'));
 const gitDir=path.join(temporary,'verified'),out=path.join(temporary,'player');
 try{
  await mkdir(gitDir);
  const git=(args)=>execFileSync('git',['-C',gitDir,...args],{stdio:['ignore','pipe','pipe'],timeout:240000,maxBuffer:1024*1024}).toString().trim();
  git(['init','-q']);git(['remote','add','origin','https://github.com/parckchangyu/Corium-beta.git']);
  git(['-c','protocol.file.allow=never','fetch','--depth=1','--no-tags','origin',PIN.pages]);
  git(['-c','core.hooksPath=/dev/null','checkout','--detach','FETCH_HEAD']);
  assert.equal(git(['rev-parse','HEAD']),PIN.pages);
  const three=JSON.parse(await readFile(path.join(gitDir,'three-build.json'),'utf8')),beta=JSON.parse(await readFile(path.join(gitDir,'beta-build.json'),'utf8'));
  assert.equal(three.renderer,'three');assert.equal(three.version,PIN.version);assert.equal(three.source,PIN.source);assert.equal(beta.source,PIN.source);assert.equal(beta.balance,PIN.balance);
  const source=await readFile(path.join(gitDir,'territos/captains.js'),'utf8');
  const bundled=JSON.parse(vm.runInNewContext(source+';JSON.stringify({roster:UNITS,economy:globalThis.CORIUM_RELEASE.economy})'));
  const snapshot=JSON.parse(await readFile(new URL('../infra/beta/balance.json',import.meta.url),'utf8'));
  assert.deepEqual(bundled.roster,readRoster());assert.equal(snapshot.version,PIN.balance);assert.deepEqual(bundled.economy,snapshot.economy);
  await mkdir(out);
  for(const name of ['assets','territos']){assert((await lstat(path.join(gitDir,name))).isDirectory());await cp(path.join(gitDir,name),path.join(out,name),{recursive:true,force:false,errorOnExist:true})}
  const names=['index.html','territos/commander.js','territos/legacy.js','territos/v17/sound.js','territos/v17/skill-book.js','territos/v17/expedition.js','territos/v17/shell.js'];
  const inputs=Object.fromEntries(await Promise.all(names.map(async name=>[name,await readFile(path.join(gitDir,name),'utf8')])));
  const patched=patchPlayer(inputs);
  for(const [name,data] of Object.entries(patched)){
   await writeFile(path.join(out,name),data);
   if(name.endsWith('.js'))execFileSync(process.execPath,['--check',path.join(out,name)],{stdio:'inherit'});
  }
  await writeFile(path.join(out,'online-build.json'),JSON.stringify(PIN)+'\n');
  // Only remove an earlier generated player, never an arbitrary directory.
  try{const marker=JSON.parse(await readFile(path.join(playerRoot,'online-build.json'),'utf8'));assert.equal(marker.source,PIN.source);await rm(playerRoot,{recursive:true,force:true})}catch(e){if(e.code!=='ENOENT')throw e}
  try{await rename(out,playerRoot)}catch(e){if(e.code!=='EXDEV')throw e;await cp(out,playerRoot,{recursive:true,force:false,errorOnExist:true});}
  console.log('Verified online Three.js player prepared',PIN.pages);
  return PIN;
 }finally{await rm(temporary,{recursive:true,force:true})}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await prepareOnlinePlayer();
