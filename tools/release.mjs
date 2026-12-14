// PUBLIC build and publication. Only the trusted operator service calls these functions.
// Mutable state, credentials and approval records belong outside the web root.
import {createHash} from 'node:crypto';
import {execFile} from 'node:child_process';
import {isDeepStrictEqual,promisify} from 'node:util';
import {tmpdir} from 'node:os';
import path from 'node:path';
import * as fs from 'node:fs/promises';

const execute = promisify(execFile);
const hash = data => createHash('sha256').update(data).digest('hex');
const digest = /^[a-f0-9]{64}$/;
const sha = /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/;
const marker = 'corium-release.json';
const statFields = new Set(['hp','atk','defense','spd','mov','rng','cost']);
const numericLimits = {hp:[1,1000000],atk:[1,100000],defense:[0,.99],spd:[1,10000],mov:[1,8],rng:[1,16],cost:[0,100000]};
const sourceFiles = [
  'index.html','assets/Pretendard-LICENSE.txt','assets/PretendardVariable.woff2','assets/territos-v13.png',
  ...['corium-cues.mp3','violet-tide.m4a','CREDITS.txt'].map(f=>'assets/audio/'+f),
  ...['manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png'].map(f=>'assets/identity/public/'+f),
  ...['battle.css','command.css','captains.js','legacy.js','commander.js','battle-v15.js'].map(f=>'territos/'+f),
  ...['interface.css','landscape.css','landscape.js','portraits.js','terrain.js','ships.js','figures.js','world.js','outcrops.png'].map(f=>'territos/v16/'+f),
  ...['quay','quarry','grove','core'].map(key=>'territos/v17/regions-v1350/'+key+'.webp'),
  ...['command.css','territos-orbit.webp','season.js','environment.js','shell.js','tactics.js','combat-art.js','coastal-island.js','sound.js'].map(f=>'territos/v17/'+f),
  ...['current.webp','minerals.png','ferric-rocks.png','island-ground.webp','quarry-deck.webp','quarry-surround.webp','core-deck.webp','core-surround.webp','grove-deck.webp','grove-surround.webp'].map(f=>'territos/v17/terrain/'+f),
].sort();
const oldScores=['territos-exploration','tidemark-shift'];
const sectorScores=['first-light','oxide-freight','sapwood-echo','core-watcher'];
async function gameFiles(dir){
  const audio=(await regularFile(dir,'territos/v17/sound.js')).toString();
  const scores=audio.includes("'first-light'")?[...sectorScores]:[...oldScores];
  if(audio.includes("'beyond-the-unknown'"))scores.push('beyond-the-unknown','violet-horizon','red-machinery','living-resonance','beneath-the-core');
  const html=(await regularFile(dir,'index.html')).toString();
  const roster=canonicalUnits((await regularFile(dir,'territos/captains.js')).toString());
  if(roster.some(u=>!(/^[A-Z][A-Z0-9_]*[0-9]$/.test(u.id)&&/^[a-z][a-z0-9_]*$/.test(u.faction))))throw Error('Invalid art identifier');
  const unitIds=roster.map(u=>u.id),factions=[...new Set(roster.map(u=>u.faction))];
  let rigs=[...new Set(unitIds.map(id=>id[0]))];
  if(html.includes('factions/registry.js')){
    rigs=[...new Set(await Promise.all(factions.map(async id=>{
      const source=(await regularFile(dir,'territos/factions/'+id+'.js')).toString();
      const match=/"rig"\s*:\s*"([A-Za-z0-9_]+)"/.exec(source);
      if(!match)throw Error('Missing fleet rig: '+id);
      return match[1];
    })))];
  }
  const art=[...factions.map(f=>'territos/'+f+'.jpg'),
    ...unitIds.flatMap(id=>['portraits','tokens'].map(group=>'territos/v17/'+group+'/'+id+'.webp')),
  ...factions.map(f=>'territos/v17/tokens/'+f+'-back.webp'),
  ...rigs.map(f=>'territos/v17/figures/'+f+'.webp')];
  const motion=html.includes('v17/elite-motion.js')?[
    'territos/v17/elite-motion.js','territos/v17/figures/rig.js','territos/v17/figures/hulls.js',
    ...rigs.map(k=>'territos/v17/figures/'+k+'-rig.webp'),
    ...factions.flatMap(id=>[
      'territos/v17/figures/'+id+'-hulls.webp',
      ...Array.from({length:7},(_,i)=>'territos/v17/figures/'+id+'-crew-'+i+'.webp')
    ])
  ]:[];
  if(html.includes('v17/figures/berths.webp'))motion.push('territos/v17/figures/berths.webp');
  const packages=[...html.matchAll(/<script src="\.\/(territos\/factions\/[a-z0-9_]+\.js)(?:\?[^"]*)?"><\/script>/g)].map(match=>match[1]);
  const stories=html.includes('v17/elite-stories.js')?['territos/v17/elite-stories.js']:[];
  if(html.includes('v17/rewards.js'))stories.push('territos/v17/rewards.js','territos/v17/reward-ui.js');
  const expedition=html.includes('v17/expedition.js')?['territos/v17/expedition.js']:[];
  const relief=html.includes('v17/terrain-relief.js')?['territos/v17/terrain-relief.js','territos/v17/terrain/relief-data.js',
    ...Array.from({length:20},(_,i)=>'territos/v17/terrain/regions/relief-'+String(i+1).padStart(2,'0')+'.webp')]:[];
  const districts=html.includes('v17/district-art.js')?[...relief,'territos/v17/district-art.js',
    ...(html.includes('coastal-island.js?v=')?['quay','quarry','grove','core']:['quarry','grove','core']).map(id=>'territos/v17/terrain/regions/'+id+'-horizon.webp'),
    ...Array.from({length:20},(_,i)=>'territos/v17/terrain/regions/ground-'+String(i+1).padStart(2,'0')+'.webp'),
    ...['quay','quarry','grove','core'].flatMap(id=>['edge','objects'].map(kind=>'territos/v17/terrain/regions/'+id+'-'+kind+'.webp'))
  ]:[];
  // Exact, version-gated remaster assets; never broaden the release allowlist to a directory.
  const remaster=html.includes('v17/terrain/bold-pixel.js')?[
    'territos/v17/terrain/bold-pixel.js',
    ...['regional-materials-v2','coastal-materials-v2','inland-environment-v2','inland-environment-v3'].map(id=>'territos/v17/terrain/'+id+'.webp')
  ]:[];
  const pixi=html.includes('v17/pixi-map.js')?[
    'territos/v17/pixi-map.js','territos/v17/pixi-vfx.js','territos/v17/pixi-compositor.js','territos/v17/presentation-bridge.js','assets/vendor/pixi-8.23.0.min.js','assets/vendor/pixi-8.23.0-LICENSE.txt',
    'territos/v17/terrain/coastal-diorama-v4.webp','territos/v17/terrain/regional-diorama-v4.webp',
    'territos/v17/terrain/coastal-materials-remaster-v1.webp'
  ]:[];
  const howler=html.includes('assets/vendor/howler-2.2.4.min.js')?['assets/vendor/howler-2.2.4.min.js','assets/vendor/howler-2.2.4-LICENSE.txt']:[];
  const soundAssets=[];
  if(audio.includes('sfx/field-foley.mp3'))soundAssets.push('assets/audio/sfx/field-foley.mp3');
  if(audio.includes("sfx-manifest.json")){
    const file='assets/audio/sfx-manifest.json',manifest=JSON.parse((await regularFile(dir,file)).toString());
    if(manifest?.schema!==1||!manifest.assets||!manifest.cues||typeof manifest.assets!=='object'||typeof manifest.cues!=='object'||Array.isArray(manifest.assets)||Array.isArray(manifest.cues)||Object.keys(manifest.assets).length>512||Object.keys(manifest.cues).length>384)throw Error('Invalid SFX manifest');
    soundAssets.push(file);
    const names=new Set();
    for(const [id,a] of Object.entries(manifest.assets)){
      if(!/^[a-z0-9][a-z0-9_-]{0,79}$/.test(id)||!a||!/^assets\/audio\/sfx\/[a-z0-9][a-z0-9_-]{0,95}\.(?:mp3|m4a|ogg|wav)$/.test(a.file)||
         !digest.test(a.sha256)||typeof a.rightsRecord!=='string'||!a.rightsRecord.trim()||!Number.isFinite(a.duration)||a.duration<=0||a.duration>8)throw Error('Invalid SFX asset: '+id);
      const bytes=await regularFile(dir,a.file);
      if(bytes.length>8*1024*1024||hash(bytes)!==a.sha256)throw Error('Invalid SFX bytes: '+a.file);
      names.add(a.file);
    }
    for(const [key,slots] of Object.entries(manifest.cues)){
      if(!/^[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+){0,3}$/.test(key)||!slots||typeof slots!=='object'||Array.isArray(slots))throw Error('Invalid SFX cue: '+key);
      for(const [slot,item] of Object.entries(slots)){
        if(!['main','tail','accent'].includes(slot)||!item||!Object.hasOwn(manifest.assets,item.asset)||
           !Number.isFinite(item.gain)||item.gain<0||item.gain>1||!Number.isFinite(item.rate)||item.rate<.5||item.rate>2||
           !Number.isFinite(item.delayMs)||item.delayMs<0||item.delayMs>1500||slot==='main'&&item.delayMs!==0)throw Error('Invalid SFX layer: '+key+'/'+slot);
      }
    }
    soundAssets.push(...names);
  }
  const baked=[];
  if(html.includes('<!-- native-renderer-art-v1 -->')){
    const root='assets/native-renderer/';
    const atlas=JSON.parse((await regularFile(dir,root+'glyphs.json')).toString());
    if(!Array.isArray(atlas.pages)||atlas.pages.length<1||atlas.pages.length>4||
      atlas.pages.some(p=>!Number.isInteger(p.width)||!Number.isInteger(p.height)||p.width<1||p.width>2048||p.height<1||p.height>2048))throw Error('Invalid native glyph atlas');
    baked.push(root+'glyphs.json',
      ...atlas.pages.flatMap((_,i)=>['fill','stroke'].map(kind=>root+'glyph-'+String(i).padStart(2,'0')+'-'+kind+'.webp')),
      ...['quay','quarry','grove','core'].flatMap(id=>['edge','floor','wall','dock','objects','ridge','relief-light'].map(kind=>root+id+'-'+kind+'.webp')),
      root+'quay-sky.webp',root+'quay-tiles.webp',root+'quay-detail.webp',root+'quay-detail-b.webp',root+'quay-tileset.json',
      ...(html.includes('<!-- coastal-grain-compare-v1 -->')?[4,6,8].flatMap(grain=>[root+'quay-tiles-p'+grain+'.webp',...Array.from({length:5},(_,i)=>root+'board-'+String(i+1).padStart(2,'0')+'-p'+grain+'.webp')]):[]),
      ...Array.from({length:9},(_,i)=>['hull-union','hull-black_comet','hull-astra','berths'].map(id=>root+id+'-damage-'+(i+1)+'.webp')).flat(),
      ...Array.from({length:20},(_,i)=>['ground','board'].map(kind=>root+kind+'-'+String(i+1).padStart(2,'0')+'.webp')).flat());
  }
  const feedback=html.includes('v17/feedback.js')?['territos/v17/feedback.js']:[];
  const book=html.includes('v17/skill-book.js')?['skill-catalog.js','skill-book.js','skill-demo.js'].map(f=>'territos/v17/'+f):[];
  const cinematic=html.includes('v17/signature-fx.js')?['signature-fx.js',...['props','roots','bloom','eruption',...(html.includes('cinemaSkip')?['orbital']:[])].map(n=>'vfx/'+n+'.webp')].map(f=>'territos/v17/'+f):[];
  return [...sourceFiles,...(html.includes('cinemaSkip')?['territos/v17/orbit-worker.js']:[]),...cinematic,...book,...feedback,...districts,...remaster,...pixi,...howler,...soundAssets,...baked,...expedition,...stories,...art,...packages,...motion,...scores.map(id=>'assets/audio/'+id+'.m4a')].sort();
}
const inheritedOreAssets = ['territos/v16/outcrops.png','territos/v17/terrain/minerals.png'];
const legacySource = {
  owner:'parckchangyu',repo:'Corium',branch:'main',url:'https://parckchangyu.github.io/Corium/',
  head:'2b9bd1dbed54bc4729bb54f8ff2abf1173be2bda',
  files:{'index.html':'010b22ca06988639572a9eaae24d933dd61425d8f8052a3678dfda962a17b56c', 'js/core.js':'8d1f24acd176a39ed22e979b382808fef38d372364aebe1eab5bf1cadfd1c4f1'}
};
const blockedText = /masterBtn|masterReset|profileData\.master|기존 마스터 코드|모집 크레딧 무제한|(?:^|["'/])(?:balance-lab|admin|api\/lab)(?:\/|["'?#])|github_pat_[A-Za-z0-9_]{20,}|gh[opusr]_[A-Za-z0-9]{30,}|-----BEGIN [A-Z ]*PRIVATE KEY-----/i;

function version(value,name) {
  if(typeof value!=='string'||value.length>160||!/^[-a-zA-Z0-9._:+@/]+$/.test(value)) throw Error('Invalid '+name);
  return value;
}
async function regularFile(dir,file) {
  // No symlink or mount escape through an intermediate component.
  const root=await fs.realpath(dir);
  const src=path.join(root,file);
  if(await fs.realpath(src)!==src||!(await fs.lstat(src)).isFile())throw Error('Expected regular file: '+file);
  return fs.readFile(src);
}

function publicIndex(text) {
  return text.replace(/<!--\s*beta-only\s*-->[\s\S]*?<!--\s*\/beta-only\s*-->/gi,'')
    .replaceAll('assets/identity/beta/','assets/identity/public/')
    .replaceAll('content="CORIUM BETA"','content="CORIUM"');
}
function publicShell(text){
  // Remove the complete legacy testing settings markup and its handlers; layout changes fail closed.
  return text.replace(/\s*<details><summary>테스트 설정<\/summary>[\s\S]*?<\/details>`;/,'`;')
    .replace(/\s*\$\('masterBtn'\)\.onclick=[\s\S]*?(?=\n  if\(hasOld\))/,'')
    .replaceAll("profileData.master?'∞':",'')
    .replaceAll("profileData.master?null:",'');
}
export function canonicalUnits(source) {
  const match=/^const UNITS\s*=\s*(\[[\s\S]*?^\]);/m.exec(source);
  if(!match)throw Error('Unrecognized unit data schema');
  return JSON.parse(match[1]);
}
function approvedUnits(base,units){
  if(!Array.isArray(units)||units.length!==base.length||new Set(base.map(u=>u.id)).size!==base.length)throw Error('Expected the complete roster snapshot');
  const byId=new Map(units.map(unit=>[unit.id,unit]));
  return base.map(original=>{
    const pick=byId.get(original.id);
    if(!pick||Object.keys(pick).length!==Object.keys(original).length)throw Error('Invalid unit shape: '+original.id);
    const row={...original};
    for(const [key,initial] of Object.entries(original)){
      const val=pick[key];
      if(!statFields.has(key)){
        if(!isDeepStrictEqual(val,initial))throw Error('Changed unit identity or design: '+original.id+' '+key);
        continue;
      }
      const [low,high]=numericLimits[key];
      if(typeof val!=='number'||!Number.isFinite(val)||val<low||val>high||(key!=='defense'&&!Number.isInteger(key==='atk'?val*2:val)))throw Error('Invalid unit stat: '+original.id+' '+key);
      row[key]=val;
    }
    return row;
  });
}
function sourceTransform(file,bytes,units,tag) {
  let text;
  switch(file){
  case 'index.html':text=publicIndex(bytes.toString());break;
  case 'territos/v17/shell.js':text=publicShell(bytes.toString());break;
  case 'territos/v17/tactics.js':text=bytes.toString().replaceAll("(profileData.master?'중복 확보':'중복 확보 · ◇40 환급')","'중복 확보 · ◇40 환급'");break;
  case 'territos/commander.js':text=bytes.toString().replaceAll(',master:false','')
    .replaceAll('!profileData.master&&','').replaceAll('if(!profileData.master)','');break;
  case 'territos/captains.js':{
    const source=bytes.toString();
    const rows=approvedUnits(canonicalUnits(source),units);
    text='globalThis.CORIUM_RELEASE=Object.freeze('+JSON.stringify(tag)+');\n'
      +source.replace(/^const UNITS\s*=\s*\[[\s\S]*?^\];/m,()=> 'const UNITS = '+JSON.stringify(rows,null,2)+';');
    break;
  }
  default:return bytes;
  }
  text=text.replace(/<!-- beta-access -->[\s\S]*?<!-- \/beta-access -->/g,'').replace(/\/\* beta-access \*\/[\s\S]*?\/\* \/beta-access \*\//g,'');
  return Buffer.from(text);
}
async function flatFiles(root,base=''){
  const list=[];
  for(const item of await fs.readdir(path.join(root,base),{withFileTypes:true})){
    const file=base?base+'/'+item.name:item.name;
    if(item.isDirectory())list.push(...await flatFiles(root,file));
    else if(item.isFile())list.push(file);
    else throw Error('Invalid file type: '+file);
  }
  return list.sort();
}
function verifyText(file,bytes,manifestFiles){
  if(!/\.(?:js|css|html|webmanifest|txt)$/.test(file))return;
  const text=bytes.toString();
  if(blockedText.test(text))throw Error('Restricted material appears in '+file);
  if(file==='index.html'||file.endsWith('.css')){
    const pattern=file==='index.html'?/\b(?:src|href)\s*=\s*["']([^"']+)["']/gi:/url\(\s*['"]?([^)'"]+)['"]?\s*\)/gi;
    for(const match of text.matchAll(pattern)){
      const ref=match[1].split(/[?#]/)[0];
      if(!ref||ref.startsWith('data:'))continue;
      const target=path.posix.normalize(path.posix.join(path.posix.dirname(file),ref));
      if(!manifestFiles.has(target))throw Error('Unapproved or missing reference in '+file+': '+ref);
    }
  }
  if(file==='index.html'&&(!text.includes('assets/identity/public/manifest.webmanifest')||text.includes('assets/identity/beta/')))throw Error('PUBLIC app identity missing');
  if(file==='assets/identity/public/manifest.webmanifest'){
    const data=JSON.parse(text);
    if(!Array.isArray(data.icons)||data.icons.length===0||[...data.icons].some(icon=>!manifestFiles.has(path.posix.normalize(path.posix.join('assets/identity/public',icon.src)))))throw Error('Invalid PUBLIC manifest icons');
  }
}
function descriptor(fileMap,engineVersion,balanceVersion){
  const sorted=Object.entries(fileMap).sort(([a],[b])=>a<b?-1:a>b?1:0);
  const buildHash=hash(JSON.stringify(sorted));
  const meta={schema:1,engineVersion:version(engineVersion,'engine version'),balanceVersion:version(balanceVersion,'balance version'),buildHash};
  return {...meta,id:hash(JSON.stringify(meta)),files:Object.fromEntries(sorted)};
}
export async function verifyRelease({storeDir,id}){
  if(!digest.test(id)||typeof id!=='string')throw Error('Invalid release ID');
  const dir=path.resolve(storeDir,id),site=path.join(dir,'site');
  const manifest=JSON.parse(await regularFile(site,marker));
  const files=await flatFiles(site);
  const names=new Set(files);
  // Reject malformed entrypoints before deriving version-specific asset allowlists.
  verifyText('index.html',await regularFile(site,'index.html'),names);
  const permitted=new Set([...(await gameFiles(site)),'.nojekyll']);
  for(const f of permitted)if(!names.has(f))throw Error('Missing release file: '+f);
  const fileMap={};
  for(const f of files){
    if(f===marker)continue;
    if(!permitted.has(f))throw Error('File outside PUBLIC allowlist: '+f);
    const bytes=await regularFile(site,f);
    verifyText(f,bytes,names);fileMap[f]=hash(bytes);
  }
  const actual=descriptor(fileMap,manifest.engineVersion,manifest.balanceVersion);
  if(id!==actual.id||JSON.stringify(manifest)!==JSON.stringify(actual))throw Error('Release hash mismatch');
  return {...actual,dir,site};
}
export async function stageRelease({distDir,storeDir,engineVersion,balanceVersion,units,economy}){
  const tag={...(economy?{economy}:{}),engineVersion:version(engineVersion,'engine version'),balanceVersion:version(balanceVersion,'balance version')};
  const store=path.resolve(storeDir);
  await fs.mkdir(store,{recursive:true,mode:0o700});
  const temporary=await fs.mkdtemp(path.join(store,'.staging-')),site=path.join(temporary,'site');
  try{
    const map={},originals=new Map(),names=new Set();
    for(const f of await gameFiles(distDir)){
      let bytes=await regularFile(distDir,f);
      originals.set(f,hash(bytes));names.add(f);
      bytes=sourceTransform(f,bytes,units,tag);
      const to=path.join(site,f);await fs.mkdir(path.dirname(to),{recursive:true});await fs.writeFile(to,bytes);
      map[f]=hash(bytes);
    }
    for(const f of names)verifyText(f,await fs.readFile(path.join(site,f)),names);
    for(const [f,original] of originals)if(hash(await regularFile(distDir,f))!==original)throw Error('Source changed during staging: '+f);
    await fs.writeFile(path.join(site,'.nojekyll'),'');map['.nojekyll']=hash('');
    const manifest=descriptor(map,tag.engineVersion,tag.balanceVersion);
    await fs.writeFile(path.join(site,marker),JSON.stringify(manifest)+'\n');
    const target=path.join(store,manifest.id);
    try{await fs.rename(temporary,target)}catch(e){if(e.code!=='ENOTEMPTY'&&e.code!=='EEXIST')throw e}
    return await verifyRelease({storeDir:store,id:manifest.id});
  }finally{await fs.rm(temporary,{recursive:true,force:true})}
}

export async function runReleaseChecks(repoDir){
  const testDir=path.resolve(repoDir,'tests');
  const suites=(await fs.readdir(testDir)).filter(f=>f.endsWith('.test.mjs')).sort().map(f=>path.join(testDir,f));
  if(!suites.length)throw Error('No release tests found');
  await execute(process.execPath,['--test',...suites],{cwd:repoDir,maxBuffer:16*1024*1024,timeout:300000});
  return {suites:suites.length};
}

async function git(cwd,args,input){
  // Keep auth outside arguments and error responses. No project or user hooks run here.
  const options={cwd,timeout:90000,maxBuffer:4*1024*1024,
    env:{...process.env,GIT_TERMINAL_PROMPT:'0',GIT_TRACE:'0',GIT_CURL_VERBOSE:'0',GIT_TRACE_PACKET:'0'}};
  let result;
  try{
    const {promise,child}=gitProcess(['-c','core.hooksPath=/dev/null','-c','core.autocrlf=false',...args],options);
    child.stdin.end(input);
    result=await promise;
  }catch{
    throw Error('Git release step failed ('+args[0]+'). Check branch lease, connectivity and server credentials.');
  }
  return result.trim();
}
function gitProcess(args,options){
  let child;
  const promise=new Promise((resolve,reject)=>{
    child=execFile('git',args,options,(err,stdout)=>err?reject(err):resolve(stdout));
  });
  return {promise,child};
}
function targetInfo(remote,branch,publicUrl){
  const repo=/^(?:https:\/\/github\.com\/|git@github\.com:)([A-Za-z0-9_-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?$/.exec(remote||'');
  if(!repo||repo[2]==='.'||repo[2]==='..')throw Error('Set a credential-free dedicated GitHub Pages repository URL on the server');
  const url=new URL(publicUrl);
  if(url.protocol!=='https:'||url.username||url.password||url.hash||url.search)throw Error('Set a canonical HTTPS Pages URL');
  if(!url.pathname.endsWith('/'))url.pathname+='/';
  const knownMain=repo[1]===legacySource.owner&&repo[2]===legacySource.repo&&branch===legacySource.branch&&url.href===legacySource.url;
  if(!/^[A-Za-z0-9][A-Za-z0-9_-]{0,62}$/.test(branch)||(!knownMain&&['main','master','develop','development','beta','production','public','lab'].includes(branch)))
    throw Error('Set the approved CORIUM Pages repository and publishing branch');
  return {owner:repo[1],repo:repo[2],url,knownMain};
}
async function pagesPreflight(target,branch,fetchImpl,apiToken){
  const headers={Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28','User-Agent':'CORIUM-release-manager'};
  if(apiToken)headers.Authorization='Bearer '+apiToken;
  const api='https://api.github.com/repos/'+target.owner+'/'+target.repo+'/pages';
  const res=await fetchImpl(api,{headers,redirect:'error',signal:AbortSignal.timeout(12000)});
  if(!res.ok)throw Error('GitHub Pages configuration is unavailable ('+res.status+'). Check server-side Pages read permission.');
  const data=await res.json();
  if(data.build_type!=='legacy'||data.source?.branch!==branch||data.source?.path!=='/')
    throw Error('GitHub Pages is not configured to serve the approved dedicated branch at /. Existing publication is preserved.');
  const advertised=new URL(data.html_url);
  if(!advertised.pathname.endsWith('/'))advertised.pathname+='/';
  if(advertised.href!==target.url.href)throw Error('Public URL differs from the Pages configuration');
}
async function pagesToken(){
  const configured=process.env.CORIUM_GITHUB_PAGES_TOKEN||process.env.GH_TOKEN||process.env.GITHUB_TOKEN;
  if(configured)return configured;
  try{
    const {stdout}=await execute('gh',['auth','token','--hostname','github.com'],{
      timeout:5000,maxBuffer:4096,env:{...process.env,GH_PROMPT_DISABLED:'1'}
    });
    return stdout.trim();
  }catch{return '';}
}
async function checkHosted(url,release,fetchImpl,checkAll){
  const fileUrl=file=>{
    const item=new URL(file,url);item.searchParams.set('release',release.id);return item.href;
  };
  const request=async file=>{
    const res=await fetchImpl(fileUrl(file),{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
    if(!res.ok)throw Error('Pages returned '+res.status+' for '+file);
    return res;
  };
  if(!release.legacy){
    const current=await (await request(marker)).json();
    const approved=descriptor(release.files,release.engineVersion,release.balanceVersion);
    if(current.id!==release.id||current.buildHash!==release.buildHash||JSON.stringify(current)!==JSON.stringify(approved))throw Error('Pages still serves a different release');
  }
  if(checkAll||release.legacy){
    const files=Object.entries(release.files);
    // Verify the hosted bytes as well as the uploaded tree. No production credential is sent to the game host.
    async function reader(){
      for(let next=files.pop();next;next=files.pop()){
        const [file,expected]=next;
        if(file==='.nojekyll')continue; // GitHub consumes this marker, and need not serve dotfiles.
        if(hash(Buffer.from(await (await request(file)).arrayBuffer()))!==expected)throw Error('Hosted asset differs: '+file);
      }
    }
    const checks=await Promise.allSettled(Array.from({length:4},reader));
    const failed=checks.find(result=>result.status==='rejected');
    if(failed)throw failed.reason;
  }
}
async function waitHosted(url,release,options,checkAll){
  const until=Date.now()+options.verifyMs;
  let last;
  do {
    try{return await checkHosted(url,release,options.fetchImpl,checkAll)}catch(e){last=e}
    if(Date.now()<until)await new Promise(resolve=>setTimeout(resolve,Math.min(options.pollMs,Math.max(0,until-Date.now()))));
  }while(Date.now()<until);
  throw Error(last?.message||'Pages verification timed out');
}
async function readHead(cwd,ref){
  const output=await git(cwd,['ls-remote','--heads','origin',ref]);
  if(!output)return null;
  const [oid,name]=output.split(/\s+/);
  if(!sha.test(oid)||name!==ref)throw Error('Unexpected branch response');
  return oid;
}

export async function checkDistributionRights(release){
  const provenance=JSON.parse(await fs.readFile(new URL('../design/asset-provenance.json',import.meta.url),'utf8'));
  for(const asset of Object.keys(release.files).filter(f=>f.startsWith('assets/audio/sfx/'))){
    const key='dist/'+asset;
    if(!provenance.groups.some(group=>group.files.includes(key)&&typeof group.rights==='string'&&group.rights.trim()&&group.sha256?.[key]===release.files[asset]))throw Error('Missing SFX distribution evidence for '+asset);
  }
  const recorded=provenance.groups.find(group=>group.id==='v030-first-party-outcrops')?.sha256;
  const unknown=inheritedOreAssets.filter(asset=>!recorded?.['dist/'+asset]||recorded['dist/'+asset]!==release.files[asset]);
  if(!unknown.length)return;
  const file=process.env.CORIUM_PUBLIC_RIGHTS_FILE;
  if(!file||!path.isAbsolute(file))throw Error('Set the server-side distribution rights record for the inherited ore artwork');
  let rights;
  try{
    const stat=await fs.stat(file);
    if(!stat.isFile()||stat.size>65536)throw Error();
    rights=JSON.parse(await fs.readFile(file,'utf8'));
  }catch{throw Error('Cannot read distribution rights record');}
  for(const asset of unknown){
    const entries=rights?.evidence?.[asset];
    if(rights?.schema!==1||!Array.isArray(entries)||!entries.some(entry=>entry?.sha256===release.files[asset]&&typeof entry.record==='string'&&entry.record.trim()))
      throw Error('Missing distribution rights evidence for '+asset);
  }
}

async function priorRelease(cwd,head,target,baseline){
  if(!head)return null;
  if(target.knownMain&&head===baseline.head)return {id:head,files:baseline.files,legacy:true};
  const contents=await git(cwd,['ls-tree','--name-only',head]);
  if(!contents&&!target.knownMain)return null;
  try{
    const manifest=JSON.parse(await git(cwd,['show',head+':'+marker]));
    const expected=descriptor(manifest.files,manifest.engineVersion,manifest.balanceVersion);
    if(JSON.stringify(manifest)!==JSON.stringify(expected))throw Error();
    return manifest;
  }catch{throw Error('Existing Pages branch is not the pinned legacy baseline or an enrolled CORIUM release. Refresh and review before publishing.');}
}

async function fetchHead(cwd,ref,head){
  await git(cwd,['fetch','--quiet','--depth=1','origin',ref]);
  if(await git(cwd,['rev-parse','FETCH_HEAD'])!==head)throw Error('Public branch changed during preparation');
}

async function verifyGitTree(cwd,objectId,release){
  const tree=await git(cwd,['ls-tree','-r',objectId]);
  const entries=new Map(tree.split('\n').map(line=>{const [meta,file]=line.split('\t');return [file,meta];}));
  const files=Object.keys(release.files).concat(marker);
  if(entries.size!==files.length)throw Error('Published tree contains unexpected files');
  for(const file of files){
    const bytes=await regularFile(release.site,file);
    const blob=createHash(objectId.length===40?'sha1':'sha256').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
    if(entries.get(file)!=='100644 blob '+blob)throw Error('Published Git blob differs: '+file);
  }
}

// Read-only recovery after the process stopped between GitHub publication and the local DB write.
export async function inspectLive({storeDir,id,expectedHead,remote,branch,publicUrl},dependencies={}){
  if(expectedHead!==null&&!sha.test(expectedHead||''))throw Error('Invalid expected public head');
  const target=targetInfo(remote,branch,publicUrl),ref='refs/heads/'+branch;
  const {fetchImpl=fetch,legacyBaseline=legacySource}=dependencies;
  const token=dependencies.apiToken??await pagesToken();
  await pagesPreflight(target,branch,fetchImpl,token);
  const release=await verifyRelease({storeDir,id});
  const cwd=await fs.mkdtemp(path.join(tmpdir(),'corium-public-inspect-'));
  try{
    await git(cwd,['init','--quiet']);await git(cwd,['remote','add','origin',remote]);
    const head=await readHead(cwd,ref);
    if(!head){
      if(expectedHead!==null||target.knownMain)throw Error('Expected Pages branch is missing');
      return {head,url:target.url.href,outcome:'unchanged'};
    }
    await fetchHead(cwd,ref,head);
    const found=await priorRelease(cwd,head,target,legacyBaseline);
    if(found?.id===id){
      const commit=await git(cwd,['cat-file','-p',head]);
      const parents=[...commit.matchAll(/^parent ([0-9a-f]+)$/gm)].map(m=>m[1]);
      if(head!==expectedHead&&(parents.length!==(expectedHead?1:0)||(expectedHead&&parents[0]!==expectedHead)))
        throw Error('Public release has an unexpected Git parent');
      await verifyGitTree(cwd,head,release);
      await checkHosted(target.url,release,fetchImpl,true);
      if(await readHead(cwd,ref)!==head)throw Error('Public branch changed during inspection');
      return {head,url:target.url.href,outcome:'published'};
    }
    if(head!==expectedHead)throw Error('Public branch does not match the pending operation');
    if(found)await checkHosted(target.url,found,fetchImpl,true);
    if(await readHead(cwd,ref)!==head)throw Error('Public branch changed during inspection');
    return {head,url:target.url.href,outcome:'unchanged'};
  }finally{await fs.rm(cwd,{recursive:true,force:true});}
}

async function pushWithLease(cwd,ref,expected,next){
  const lease='--force-with-lease='+ref+':'+(expected||'');
  try{await git(cwd,['push','--quiet',lease,'origin',(next||'')+':'+ref]);}
  catch(error){
    // The connection can drop after the remote accepted the change.
    if(await readHead(cwd,ref)!==next)throw error;
  }
}

// Options are process-local dependency injection for the test fixture, never browser-supplied.
export async function publishRelease({storeDir,id,expectedHead,remote,branch,publicUrl},dependencies={}){
  if(expectedHead!==null&&(typeof expectedHead!=='string'||!sha.test(expectedHead)))throw Error('A specific expected public head is required');
  const target=targetInfo(remote,branch,publicUrl);
  const options={fetchImpl:fetch,verifyMs:180000,pollMs:3500,legacyBaseline:legacySource,...dependencies};
  const apiToken=dependencies.apiToken??await pagesToken();
  await pagesPreflight(target,branch,options.fetchImpl,apiToken);
  const release=await verifyRelease({storeDir,id});
  await checkDistributionRights(release);
  const cwd=await fs.mkdtemp(path.join(tmpdir(),'corium-public-'));
  const ref='refs/heads/'+branch;
  try{
    await git(cwd,['init','--quiet']);
    await git(cwd,['remote','add','origin',remote]);
    const previousHead=await readHead(cwd,ref);
    if(previousHead!==expectedHead)throw Error('Public branch changed; approval is stale');
    if(target.knownMain&&!previousHead)throw Error('Expected the existing PUBLIC main branch');
    if(previousHead)await fetchHead(cwd,ref,previousHead);
    const previous=await priorRelease(cwd,previousHead,target,options.legacyBaseline);
    if(previous){
      await checkHosted(target.url,previous,options.fetchImpl,false);
      if(previous?.id===id){
        await checkHosted(target.url,release,options.fetchImpl,true);
        return {id,head:previousHead,previousHead,url:target.url.href};
      }
    }
    for(const f of [...Object.keys(release.files),marker]){
      const bytes=await regularFile(release.site,f);
      if(f===marker){
        const copy=JSON.parse(bytes);
        const approved=descriptor(release.files,release.engineVersion,release.balanceVersion);
        if(JSON.stringify(copy)!==JSON.stringify(approved))throw Error('Staged manifest changed');
      }else if(hash(bytes)!==release.files[f])throw Error('Staged asset changed: '+f);
      const dest=path.join(cwd,f);await fs.mkdir(path.dirname(dest),{recursive:true});await fs.writeFile(dest,bytes);
    }
    await git(cwd,['add','--force','--','.']);
    const tree=await git(cwd,['write-tree']);
    await verifyGitTree(cwd,tree,release);
    const commitArgs=['commit-tree',tree];
    if(previousHead)commitArgs.push('-p',previousHead);
    const head=await git(cwd,commitArgs,'CORIUM approved release '+id+'\n');
    await pushWithLease(cwd,ref,previousHead,head);
    try{
      if(await readHead(cwd,ref)!==head)throw Error('Published head changed');
      await waitHosted(target.url,release,options,true);
    }catch(e){
      // Restore only our own publication; a concurrent administrator's newer commit wins.
      try{
        await pushWithLease(cwd,ref,head,previousHead);
        if(await readHead(cwd,ref)!==previousHead)throw Error('Restored branch could not be verified');
        if(previous)await waitHosted(target.url,previous,options,false);
      }catch(rollback){
        throw Error('PUBLIC verification failed: '+e.message+'. Recovery requires administrator inspection: '+rollback.message);
      }
      throw Error('PUBLIC verification failed; prior public branch restored: '+e.message);
    }
    return {id,head,previousHead,url:target.url.href};
  }finally{await fs.rm(cwd,{recursive:true,force:true})}
}
