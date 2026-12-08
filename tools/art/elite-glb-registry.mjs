import {readFile,readdir,mkdir,writeFile,copyFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {COMMON_CLIPS as CLIPS} from '../../dist/territos/v17/elite-motion-events.js';
export {CLIPS};
export const validId=id=>/^[UBA](0[1-9]|1[0-9]|20)$/.test(id);
const hash=b=>createHash('sha256').update(b).digest('hex');
const requireThat=(ok,m)=>{if(!ok)throw Error(m)};
export function inspectGlb(b){
 requireThat(b.length>=20&&b.toString('ascii',0,4)==='glTF'&&b.readUInt32LE(4)===2&&b.readUInt32LE(8)===b.length,'Invalid GLB header');
 const len=b.readUInt32LE(12);requireThat(b.toString('ascii',16,20)==='JSON'&&len>0&&20+len<=b.length,'Invalid GLB JSON');
 const j=JSON.parse(b.toString('utf8',20,20+len));
 requireThat(j.asset?.version==='2.0'&&j.scenes?.length&&j.meshes?.length,'Missing GLB scene');
 requireThat((j.buffers||[]).every(x=>!x.uri)&&(j.images||[]).every(x=>!x.uri&&Number.isInteger(x.bufferView)),'External resources not allowed');
 requireThat(!(j.extensionsRequired||[]).some(x=>!['KHR_materials_unlit','KHR_texture_transform','KHR_mesh_quantization','KHR_materials_emissive_strength','KHR_materials_ior','KHR_materials_specular','KHR_materials_clearcoat'].includes(x)),'Unsupported GLB extension; normalize before upload');
 let triangles=0;for(const m of j.meshes)for(const p of m.primitives){requireThat((p.mode??4)===4,'Triangle meshes required');const n=j.accessors?.[p.indices??p.attributes?.POSITION]?.count;requireThat(Number.isInteger(n)&&n>0&&n%3===0,'Invalid triangle count');triangles+=n/3}
 requireThat(triangles>0&&triangles<=150000,'GLB triangle safety limit');
 return {json:j,triangles,clips:(j.animations||[]).map(a=>a.name),bones:(j.skins||[]).reduce((n,s)=>n+s.joints.length,0)};
}
export function checkApproval(a,b,ref,source){
 // U01 is the one historical owner-supplied original without a recoverable 2D
 // input. The user's explicit BETA release authorization is scoped to these exact hashes.
 const supplied=a.id==='U01'&&a.approvalScope==='beta'&&a.referenceKind==='owner-supplied-glb'&&a.sourceSha256==='c8d9f4fb3d8bb9101a513cc0b4ba514d3d06763890336b12e3019ee1ed465057'&&a.sha256==='5dc7779bc28a84ed94b12f819d6ecd8e203365b3c392cdb463ef582481bdcd38';
 requireThat(validId(a.id)&&a.provider==='Artlist'&&a.model==='Tripo H3.1'&&(['low','medium'].includes(a.quality)||(supplied&&a.quality==='unverified'))&&a.style==='miniature-3.5','Invalid art approval');
 requireThat((a.rights==='confirmed'||(supplied&&a.rights==='owner-authorized-beta'&&!!a.rightsEvidence))&&a.approvedBy==='owner'&&typeof a.approvedAt==='string'&&Number.isFinite(Date.parse(a.approvedAt)),'Owner approval / rights required');
 requireThat((a.reference==='design/references/elite-fullbody/'+a.id+'.png'||(supplied&&a.reference==='source-assets/three/elites/U01.glb'&&a.referenceSha256===a.sourceSha256))&&hash(ref)===a.referenceSha256,'Reference digest mismatch '+a.id);
 requireThat(hash(b)===a.sha256,'GLB digest mismatch '+a.id);
 requireThat(source&&hash(source)===a.sourceSha256&&a.sourceSha256!==a.sha256,'Original intake digest mismatch '+a.id);
 requireThat(Number.isFinite(a.height)&&a.height>=.4&&a.height<=1.8&&typeof a.headBone==='string'&&a.headBone.length>0,'Invalid normalized height/head');
 const x=inspectGlb(b);
 requireThat(x.bones>0&&x.json.nodes?.some(n=>n.name===a.headBone)&&CLIPS.every(n=>x.json.animations?.some(c=>c.name===n&&c.channels?.length&&c.samplers?.length))&&new Set(x.clips).size===x.clips.length,'Missing weighted rig or 13 common motion clips');
 requireThat((x.json.textures||[]).length>0,'Textured model required');
 requireThat(x.json.nodes.some(n=>Number.isInteger(n.skin)&&Number.isInteger(n.mesh)),'Missing skinned mesh');
 return {id:a.id,sha256:a.sha256,file:'elites/'+a.id+'.glb',height:a.height,headBone:a.headBone,triangles:x.triangles,bones:x.bones,clips:CLIPS,bytes:b.length,style:a.style};
}
export async function stageEliteAssets(root,output,catalog){
 const dir=path.join(root,'source-assets/three/elites'),cfg=JSON.parse(await readFile(path.join(dir,'approvals.json'),'utf8'));
 requireThat(cfg.schema===2&&cfg.style==='miniature-3.5'&&Array.isArray(cfg.approved),'Invalid approvals schema');
 const known=new Set(catalog.units.map(u=>u.id)),entries=await readdir(dir),candidates=entries.filter(n=>n.endsWith('.glb')).sort();
 for(const n of candidates)requireThat(validId(n.slice(0,-4))&&known.has(n.slice(0,-4)),'Unknown elite file '+n);
 const seen=new Set(),models=[];
 await mkdir(path.join(output,'elites'),{recursive:true});
 for(const a of cfg.approved){requireThat(known.has(a.id)&&!seen.has(a.id)&&candidates.includes(a.id+'.glb'),'Duplicate/unknown/missing approval '+a.id);seen.add(a.id);const source=await readFile(path.join(dir,a.id+'.glb')),f=path.join(dir,'rigged',a.id+'.glb'),b=await readFile(f),ref=await readFile(path.join(root,a.reference));const m=checkApproval(a,b,ref,source);await copyFile(f,path.join(output,m.file));models.push(m);}
 await writeFile(path.join(output,'elite-glb-manifest.json'),JSON.stringify({schema:1,style:cfg.style,models},null,2)+'\n');
 console.log('Artlist intake:',candidates.length,'candidates;',models.length,'approved;',candidates.filter(n=>!seen.has(n.slice(0,-4))).length,'held for review');
 return {candidates:candidates.length,approved:models.map(x=>x.id)};
}
