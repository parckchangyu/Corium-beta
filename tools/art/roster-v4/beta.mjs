// Dedicated BETA intake. Source artwork stays offline. The owner authorization
// is bound to these exact reference, source and game-ready model digests.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,writeFile,readdir,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {CLIPS,inspectGlb,validId} from '../elite-glb-registry.mjs';
import {crewEntries} from '../../../dist/territos/v17/crew-motion.js';

const approvalHash='54e3d93170aa1ff95ae2716d07dcf32c9952c17ba115ccdbb80d166e5f87c5d2';
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');

export async function stageBetaRoster(root,output,catalog){
 const dir=join(root,'source-assets/three/roster-v4');
 const approvals=await readFile(join(dir,'approvals.json'));
 assert.equal(digest(approvals),approvalHash,'Unapproved roster change');
 const cfg=JSON.parse(approvals);
 assert(cfg.schema===1 && cfg.style==='miniature-5' && cfg.approvalScope==='beta' &&
        cfg.approvedBy==='owner' && cfg.rights==='owner-authorized-beta' && cfg.rightsEvidence);
 const fit=JSON.parse(await readFile(new URL('./fit.json',import.meta.url)));
 const ids=[...catalog.units,...catalog.troopers].map(u=>u.id).sort();
 assert.equal(ids.length,63);
 assert.deepEqual(cfg.approved.map(a=>a.id),ids);
 assert.deepEqual(Object.keys(fit).sort(),ids);
 assert.deepEqual((await readdir(dir)).sort(),[...ids.map(id=>id+'.glb'),'approvals.json'].sort());
 for(const key of ['id','referenceSha256','sourceSha256','sha256']){
  assert.equal(new Set(cfg.approved.map(a=>a[key])).size,ids.length,'Repeated '+key);
 }
 const manifest={schema:1,style:cfg.style,models:[],troopers:[]};
 const assets=new Map();
 for(const a of cfg.approved){
  const {id,sha256,height,bytes}=a;
  assert.equal(fit[id].sha256,a.sourceSha256,id);
  const b=await readFile(join(dir,id+'.glb'));
  assert.equal(digest(b),sha256,id);
  assert.equal(b.length,bytes,id);
  const {json,triangles,bones,clips}=inspectGlb(b);
  assert.equal(triangles,a.triangles,id);
  assert.equal(bones,15,id);
  assert(height>.7 && height<1.8 && json.textures?.length,id);
  assert(json.nodes.some(n=>Number.isInteger(n.mesh)&&n.skin===0),id);
  assert(json.skins.length===1 && json.skins[0].joints.some(i=>json.nodes[i].name==='head'),id);
  assert.deepEqual(clips,CLIPS,id);
  assert(json.animations.every(a=>a.channels?.length && a.samplers?.length),id);
  const file='elites/'+id+'.glb';
  const group=validId(id)?manifest.models:manifest.troopers;
  group.push({id,sha256,file,height,headBone:'head',triangles,bones,clips,bytes,style:cfg.style});
  assets.set(file,b);
 }
 assert.equal(manifest.models.length,60);
 assert.equal(crewEntries(manifest,catalog).length,3);
 await mkdir(join(output,'elites'),{recursive:true});
 for(const [file,b] of assets)await writeFile(join(output,file),b);
 await writeFile(join(output,'elite-glb-manifest.json'),JSON.stringify(manifest,null,2)+'\n');
 return {candidates:ids.length,approved:manifest.models.map(m=>m.id),troopers:manifest.troopers.map(m=>m.id)};
}
