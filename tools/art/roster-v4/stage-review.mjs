// Mount a complete candidate set in an independent local Three.js build.
// Only for visual QA. No interaction with approvals, release staging or Pages.
import {readFile,writeFile,copyFile,mkdir,cp,stat,readdir} from 'node:fs/promises';
import {resolve,join,relative,isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {inspectGlb,CLIPS,validId} from '../elite-glb-registry.mjs';
import {crewEntries} from '../../../dist/territos/v17/crew-motion.js';

const args=process.argv.slice(2);
const checkOnly=args[0]==='--check';
if(args.length!==(checkOnly?2:3))throw Error('Usage: node stage-review.mjs [--check CANDIDATE_DIR | BASE_PLAYER CANDIDATE_DIR NEW_REVIEW_DIRECTORY]');
const dir=resolve(args[1]);
const readJson=async path=>JSON.parse(await readFile(path,'utf8'));
const profiles=await readJson(new URL('./fit.json',import.meta.url));
const manifest={schema:1,style:'miniature-5',models:[],troopers:[],reviewOnly:true};
const keys=Object.keys(profiles).sort();
assert(keys.length>0);
const files=await readdir(dir);
for(const ext of ['.glb','.json']){
 assert.deepEqual(files.filter(n=>n.endsWith(ext)).sort(),keys.map(id=>id+ext),'Fitted candidates and files must match');
}
assert.equal(new Set(Object.values(profiles).map(p=>p.sha256)).size,keys.length,'Repeated original');
for(const id of keys){
 assert(validId(id)||/^T-(union|black_comet|astra)$/.test(id));
 const report=await readJson(join(dir,id+'.json'));
 const b=await readFile(join(dir,id+'.glb'));
 const hash=createHash('sha256').update(b).digest('hex');
 assert.equal(profiles[id].sha256,report.sourceSha256,id);
 assert.equal(report.sha256,hash,id);
 assert.equal(report.rigProfile,id,id);
 assert.equal(report.bytes,b.length,id);
 const {json,triangles,bones,clips}=inspectGlb(b);
 assert.equal(bones,15,id);
 assert.equal(report.triangles,triangles,id);
 assert(json.textures?.length&&json.nodes.some(n=>Number.isInteger(n.mesh)&&n.skin===0),id);
 assert.equal(json.skins.length,1,id);
 assert(json.skins[0].joints.some(i=>json.nodes[i].name==='head'),id);
 assert.deepEqual(clips,CLIPS,id);
 assert(json.animations.every(a=>a.channels?.length&&a.samplers?.length),id);
 assert(report.height>.7&&report.height<1.8&&report.groundY===0&&report.weightSumMaxError<1e-5,id);
 const section=validId(id)?manifest.models:manifest.troopers;
 section.push({id,sha256:hash,file:'elites/'+id+'.glb',height:report.height,headBone:'head',triangles,bones,clips,bytes:b.length,style:manifest.style});
}
assert.equal(new Set([...manifest.models,...manifest.troopers].map(m=>m.sha256)).size,keys.length,'Repeated rig');
if(checkOnly){
 console.log('Verified %d candidates. No staging or approval.',keys.length);
 process.exit(0);
}
const base=resolve(args[0]),dest=resolve(args[2]);
const root=fileURLToPath(new URL('../../../',import.meta.url));
const outside=(root,child)=>{const r=relative(root,child);return r==='..'||r.startsWith('../')||isAbsolute(r)};
assert([root,base,dir].every(r=>outside(r,dest)),'Choose a separate directory outside the repository and source trees');
assert(!await stat(dest).catch(e=>{if(e.code!=='ENOENT')throw e}),'Destination exists');
const catalog=await readJson(join(base,'assets/three/unit-art-v1313.json'));
assert.deepEqual(keys,[...catalog.units,...catalog.troopers].map(u=>u.id).sort(),'All 63 models required');
assert.equal(manifest.models.length,60);
assert.equal(crewEntries(manifest,catalog).length,3);
await mkdir(dest,{recursive:true});
await cp(base,dest,{recursive:true});
const target=join(dest,'assets/three');
for(const item of [...manifest.models,...manifest.troopers]){
 await copyFile(join(dir,item.id+'.glb'),join(target,item.file));
}
await writeFile(join(target,'elite-glb-manifest.json'),JSON.stringify(manifest,null,2)+'\n');
await writeFile(join(dest,'REVIEW_ONLY.txt'),'Local visual QA only. No release approval.\n');
console.log('Staged 60 elites and 3 crews in a separate local review build. Regenerate portraits before review.');
