// Post-process existing Artlist geometry only. No procedural character modeling.
// Preserve every binary buffer, vertex, texture and material. Add a uniform parent
// transform and retain source for comparison. Rigging is a separate visual gate.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';
import assert from 'node:assert/strict';
import {inspectGlb} from './elite-glb-registry.mjs';
const [src,out]=process.argv.slice(2);
if(!src||!out)throw Error('Usage: review-artlist-glb.mjs SOURCE.glb OUTPUT');
await mkdir(out,{recursive:true});
const b=await readFile(src),hash=x=>createHash('sha256').update(x).digest('hex');
const x=inspectGlb(b),j=x.json,n=b.readUInt32LE(12),rest=b.subarray(20+n);
assert.equal(x.bones,0,'Static intake script only; use a separate rig-aware workflow for skinned assets');
assert.equal(x.clips.length,0);
assert.equal(j.scenes.length,1);assert.equal(j.scenes[0].nodes.length,1);
const root=j.nodes[j.scenes[0].nodes[0]];
assert(Number.isInteger(root.mesh)&&!root.matrix&&!root.translation&&!root.rotation&&!root.scale&&!root.children?.length,'Input has transforms, requires scene-aware bounds; do not guess');
const prims=j.meshes[root.mesh].primitives;
const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
for(const p of prims){const a=j.accessors[p.attributes.POSITION];assert(a.min?.length===3&&a.max?.length===3);for(let i=0;i<3;i++){min[i]=Math.min(min[i],a.min[i]);max[i]=Math.max(max[i],a.max[i]);}}
const height=max[1]-min[1],target=1.05;assert(height>0&&Number.isFinite(height));
const s=target/height,origin=[(min[0]+max[0])/2,min[1],(min[2]+max[2])/2];
const parent=j.nodes.length;j.nodes.push({name:'CORIUM normalization root',children:j.scenes[0].nodes.slice(),scale:[s,s,s],translation:origin.map(v=>-v*s)});
j.scenes[0].nodes=[parent];
let raw=Buffer.from(JSON.stringify(j));raw=Buffer.concat([raw,Buffer.alloc((4-raw.length%4)%4,32)]);
const header=Buffer.alloc(20);header.write('glTF');header.writeUInt32LE(2,4);header.writeUInt32LE(20+raw.length+rest.length,8);header.writeUInt32LE(raw.length,12);header.write('JSON',16);
const normalized=Buffer.concat([header,raw,rest]);const y=inspectGlb(normalized);
assert.equal(y.triangles,x.triangles);assert(rest.equals(normalized.subarray(20+normalized.readUInt32LE(12))));
await writeFile(path.join(out,'source.glb'),b);await writeFile(path.join(out,'normalized.glb'),normalized);
const report={source:{file:src,sha256:hash(b),bytes:b.length,generator:x.json.asset.generator,triangles:x.triangles,bones:x.bones,animations:x.clips,bounds:{min,max},images:(x.json.images||[]).map(i=>({name:i.name,mimeType:i.mimeType}))},normalized:{sha256:hash(normalized),bytes:normalized.length,height:target,groundY:0,scale:s,sourceBinaryPreserved:true,binarySha256:hash(rest),triangleCount:y.triangles},status:'static-review',rigged:false,approved:false,orientation:'original facing retained, confirm via real front/side/rear renders',deployed:false};
await writeFile(path.join(out,'intake-report.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
