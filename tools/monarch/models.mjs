// Additional models for the live four-faction BETA only. Keep the three
// legacy factions and their signed manifest independent of this intake.
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {inspectGlb,CLIPS} from '../art/elite-glb-registry.mjs';

const digest=b=>createHash('sha256').update(b).digest('hex');
export async function stageMonarch(root,output,inventory){
  const local=name=>readFile(new URL(name,import.meta.url));
  const input=await local('models.json');
  assert.equal(digest(input),'3e90cbf6450e32e50df504c9dba9ac1579f1db3b1bb551d25659fa010ab42267');
  const {units,scope,style,provider}=JSON.parse(input);
  const fit=JSON.parse(await local('fit.json')),art=JSON.parse(await local('art-ledger.json'));
  assert.equal(scope,'beta');
  const path=join(output,'elite-glb-manifest.json'),manifest=JSON.parse(await readFile(path));
  assert.equal(manifest.style,style);
  assert.equal(units.length,20);
  for(const key of ['id','referenceSha256','sourceSha256','sha256'])assert.equal(new Set(units.map(u=>u[key])).size,20);
  manifest.monarch=[];
  for(const [i,m] of units.entries()){
    const {id,sha256,bytes,height}=m;
    assert.equal(id,'M'+String(i+1).padStart(2,'0'));
    assert.equal(m.sourceSha256,fit[id].sha256);
    assert.equal(m.referenceSha256,art.jobs.find(j=>j.id===id).sha256);
    const b=await readFile(join(root,'source-assets/three/monarch',id+'.glb'));
    assert.equal(digest(b),sha256,id);
    assert.equal(b.length,bytes,id);
    const {json,triangles,bones,clips}=inspectGlb(b);
    assert.equal(triangles,m.triangles,id);
    assert.equal(bones,15,id);
    assert.deepEqual(clips,CLIPS,id);
    assert(json.skins.length===1&&json.skins[0].joints.some(i=>json.nodes[i].name==='head'),id);
    assert(json.nodes.some(n=>Number.isInteger(n.mesh)&&n.skin===0)&&json.textures?.length,id);
    assert(height>.7&&height<1.8&&json.animations.every(a=>a.channels?.length&&a.samplers?.length),id);
    const file='elites/'+id+'.glb';
    manifest.monarch.push({id,sha256,file,height,headBone:'head',triangles,bones,clips,bytes,style,provider});
    await writeFile(join(output,file),b);
  }
  const all=[...manifest.models,...manifest.monarch,...manifest.troopers];
  assert.equal(new Set(all.map(m=>m.sha256)).size,83);
  await writeFile(path,JSON.stringify(manifest,null,2)+'\n');
  inventory.approved.push(...units.map(m=>m.id));
  inventory.candidates+=units.length;
}
