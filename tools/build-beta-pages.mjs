// Create only the deployable BETA game, using the same allowlist and rights checks as PUBLIC.
import {cp, mkdir, mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {stageRelease,checkDistributionRights} from './release.mjs';
import {catalog,fingerprint} from './lab/store.mjs';
import {engineSignature} from './lab/sim.mjs';
import {ensurePixiVendor} from './vendor-pixi.mjs';
import {ensureNativeArt} from './prepare-native-art.mjs';
import {ensureHowlerVendor} from './vendor-howler.mjs';
await ensurePixiVendor();
await ensureHowlerVendor();
await ensureNativeArt();

const repo=fileURLToPath(new URL('../',import.meta.url));
const dist=path.join(repo,'dist'), output=path.resolve(process.argv[2] || 'build/beta-pages');
const temp=await mkdtemp(path.join(tmpdir(),'corium-pages-'));
const snapshot=JSON.parse(await readFile(path.join(repo,'infra/beta/balance.json'),'utf8'));
const units=snapshot.units || catalog(await readFile(path.join(dist,'territos/captains.js'),'utf8')).units;
if(fingerprint(snapshot.economy?{units,economy:snapshot.economy}:units)!==snapshot.version)throw Error('BETA balance mismatch');

try {
  const release=await stageRelease({distDir:dist,storeDir:temp,units,economy:snapshot.economy,
    engineVersion:engineSignature(dist),balanceVersion:snapshot.version});
  await checkDistributionRights(release);
  const site=release.site;
  const patch=async(file,convert)=>{
    const target=path.join(site,file), before=await readFile(target,'utf8');
    const after=convert(before);
    if(after===before)throw Error('Could not customize '+file);
    await writeFile(target,after);
  };
  await rm(path.join(site,'corium-release.json'));
  await rm(path.join(site,'assets/identity/public'),{recursive:true});
  await cp(path.join(dist,'assets/identity/beta'),path.join(site,'assets/identity/beta'),{recursive:true});
  await patch('assets/identity/beta/manifest.webmanifest',data=>{
    const m=JSON.parse(data);
    return JSON.stringify({...m,id:'../../../?app=corium-beta',scope:'../../../',start_url:'../../../'},null,2)+'\n';
  });
  await patch('index.html',html=>html.replace('<html lang="ko">','<html lang="ko" data-beta-pages>')
    .replaceAll('assets/identity/public/','assets/identity/beta/')
    .replace('content="CORIUM"','content="CORIUM BETA"')
    .replace(/(<span class="version">[^<]+)(<\/span>)/,'$1 BETA$2')
    .replace('</body>','<script src="./territos/v17/beta-entry.js"></script></body>'));
  await cp(path.join(dist,'territos/v17/beta-entry.js'),path.join(site,'territos/v17/beta-entry.js'));
  await cp(path.join(dist,'playtest/transfer.html'),path.join(site,'transfer.html'));
  await cp(path.join(repo,'infra/beta/sw.js'),path.join(site,'sw.js'));
  await patch('sw.js',s=>s.replace('href="/game"', 'href="./"'));
  // GitHub project sites share an origin. Keep every player storage key channel-specific.
  const keys=['corium_profiles_v15','corium_session_v15','corium_v14','corium-profile-v1','corium_music_v17'];
  // Restore the local BETA playtest controls only after the PUBLIC artifact passes its audit.
  for(const f of ['territos/commander.js','territos/v17/shell.js','territos/v17/tactics.js'])
    await cp(path.join(dist,f),path.join(site,f));
  const isolate=s=>keys.reduce((text,key)=>text.replaceAll(key,'beta_'+key),s);
  for(const f of ['territos/legacy.js','territos/commander.js','territos/v17/sound.js'])await patch(f,isolate);
  await patch('transfer.html',s=>isolate(s).replaceAll('/game','./'));
  if(process.env.GITHUB_SHA){
    if(!/^[0-9a-f]{40}$/.test(process.env.GITHUB_SHA))throw Error('Invalid source SHA');
    await writeFile(path.join(site,'beta-build.json'),JSON.stringify({source:process.env.GITHUB_SHA,balance:snapshot.version})+'\n');
  }
  await mkdir(path.dirname(output),{recursive:true});
  // This is a new artifact directory, not a source directory. Never overwrite the caller's files.
  await cp(site,output,{recursive:true,force:false,errorOnExist:true});
  console.log('BETA Pages:',output);
}finally{await rm(temp,{recursive:true,force:true});}
