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
const generation4='miniature-5';
export function validateGeneration(cfg,known){
 const v4=cfg?.schema===3&&cfg.style===generation4;
 requireThat((v4||cfg?.schema===2&&cfg.style==='miniature-3.5')&&Array.isArray(cfg.approved),'Invalid approvals schema');
 if(!v4)return;
 // Atomic replacement. No reused IDs, original sources, references or rigs.
 requireThat(known.size===60&&cfg.approved.length===known.size,'Expected all 60 remastered elites');
 for(const key of ['id','referenceSha256','sourceSha256','sha256']){
  requireThat(new Set(cfg.approved.map(a=>a[key])).size===known.size,'Duplicate '+key);
 }
 for(const a of cfg.approved){
  requireThat(known.has(a.id)&&validId(a.id)&&a.style===cfg.style,'Unknown or mixed generation '+a.id);
  requireThat(a.reference==='design/references/elite-fullbody/'+a.id+'.png','Missing full-body V4 reference '+a.id);
 }
}
export function checkApproval(a,b,ref,source,style='miniature-3.5'){
 // Exact owner-authorized BETA intake only. No generic exception for future models.
 const authorized={"U01":["fcee634f5a45e384bb14f7bed0cb10f1843ec65fa3d654e590d2ec0e1363a9e7","fa3f5c4a920879c89e4241396b7d21c07f6abac608b0fb73be30f701d06862b5"],"U02":["20abd445634b4ad4608640a86c9bca2ca3c7f7954c4ff84c833951820ba30c2f","41f94272461e04ad3c81c5e3f11aef770660c9ad1453ffe413eea1523ff521f2"],"U03":["7020c9620790e526f8b78ca1a71a21f5cb08fb018802afdb4c71030f294ef0fd","5e48626b6acbbe0d331d658de7e9e11779a29f06a118e2c34296293102b05eca"],"U04":["e214ff3fda3dd8c2fd09c5e686bcd863a74502a0e94c816486b08841df700733","25d10372dbc6be5a823fa474c5ddaaa3cfb9cbddc8ed315d6c9393fbfa5d35bd"],"U05":["7f1fd5f1e99f75b10eb61fa5539fb296f0cc6c8e0c8a3c976a1cd2a18b014d36","27b5bd46bcbb3b86045a1bf55782408d173dca551ebbce229ae9af6d2782be91"],"U06":["d1124a563461394b438125a6be71fccb4072a2222706204ff7b9b0e9b9c879d1","42c328f4e0d0d130bafcdd5136d25d7b17eb353be38a13488a2f153e23f7d268"],"U07":["8551d97b30569f7446b7a918825b2622dc9ee6092dc7b10c6791e2b8c5bf5ab0","f08d5a952ce6962c81f83afd2b168ed9d25a0a4c7cf5b7d8e526c7512b04dbd3"],"U08":["f1cab65e6b13da1d903f68f5e3e3282e9fa1208e569febf13e4b09ede5ab8cab","fe5b8fc2bb47938fd48b39e9455ae7c3417cacec95446c1c01397309a9ec5cef"],"U09":["e704922d8f28ee5544bdae41869dfd8b09fbb0a66cb5cd203f6b419ee9f16623","cd4efb2f3e69c53213701dd412581ca65cb2ac902fa4702c78d77e55e608c0b9"],"U10":["0e0874203788ea6587989b1af8af41e95cb4bef7e62dcdf45a1e43291e833924","67bb83925215eb722c664859c9169a5615bb6202f20291491a7bacdd0e4bba4e"],"U11":["30afcf451e88957eea9c8ec326e352374e7501e33647fc274e11eced5cf189f3","100be403e55dcb2bf8a49daf16092bc8e3bec69343af96116bf6e7a1d837d7b4"],"U12":["9781d7eb8ca55daa125ca0d92de3a6559ceead3d281256a177961029d1932d0c","fa2e6b028a1fa49673a07f98b022242c82cd2b3e902b2522557dd120728c139e"],"U13":["989c482195c50305927ababcf0beae7012a82f5d7b05f70acca972b1a3af4659","0417530c70027161be6e1b957a650628a6a0cb588dc88164e447c11786f3357c"],"U14":["b99f00b6774223af038aad721271167051c5758426b2127996f3fed5fdc383ad","9e0d12fda8d55e47112910ded5347349562035ef0b5029f830d63bc7627d002a"],"U15":["5df3dbda39e22c15544f3229e5d290747b9fd87ef79318c6a3504913b06cb6cb","d0e742cdf8c306f1fd3bfc9d5ac103d27283670cd2d77d24fa9163e8027de602"],"U16":["3c6807202fe91d982f30da47dde13cd944a9d429e08a7d559f8944329a63eef4","b9500a1d8f254bc3368cc9d4cb4e8b686b8c78915df6dc54497e900ed8898693"],"U17":["91043588ac1e2dd3518ad87a0aa74e6f9aaa0e594133fe808f3785f5b8462b6d","16c0e7afa80af520dd60415a6679554e0cc1be30f2f61bf1ca2d4a89b2935702"],"U18":["f2387dd94b08c90338e40567ec8b9069643cadb2deaa1c87f928596b9f239ceb","eb7d1d664dcc678c115c2993debe3a748050e94a35240d35a9d1a3b355e8aa6a"],"U19":["51bd590323e549a4eff0135b6f89241ca0e7ba5c0a54bbfac1aae793ee6f55fb","2244ad8e14911d33fc0c269a45e390eddef0ebb3afcf3d72890b198980bf0169"],"U20":["b8e5c59e07970ae868b2737c4b1fc8e62c4e460cf807461700a6bcc2c3e7bbd3","fcbde0162511c52cfda1e7020addd4a33abbbb32b31e81127ea4e78d1e42d9bb"]};
 const pin=authorized[a.id];
 const supplied=style==='miniature-3.5'&&!!pin&&a.approvalScope==='beta'&&a.referenceKind==='owner-supplied-glb'&&a.sourceSha256===pin[0]&&a.sha256===pin[1];
 requireThat(validId(a.id)&&a.provider==='Artlist'&&a.model==='Tripo H3.1'&&(['low','medium'].includes(a.quality)||(supplied&&a.quality==='unverified'))&&a.style===style&&['miniature-3.5',generation4].includes(style),'Invalid art approval');
 requireThat((a.rights==='confirmed'||(supplied&&a.rights==='owner-authorized-beta'&&!!a.rightsEvidence))&&a.approvedBy==='owner'&&typeof a.approvedAt==='string'&&Number.isFinite(Date.parse(a.approvedAt)),'Owner approval / rights required');
 requireThat((a.reference==='design/references/elite-fullbody/'+a.id+'.png'||(supplied&&a.reference==='source-assets/three/elites/'+a.id+'.glb'&&a.referenceSha256===a.sourceSha256))&&hash(ref)===a.referenceSha256,'Reference digest mismatch '+a.id);
 requireThat(hash(b)===a.sha256,'GLB digest mismatch '+a.id);
 requireThat(source&&hash(source)===a.sourceSha256&&a.sourceSha256!==a.sha256,'Original intake digest mismatch '+a.id);
 requireThat(Number.isFinite(a.height)&&a.height>=.4&&a.height<=1.8&&typeof a.headBone==='string'&&a.headBone.length>0,'Invalid normalized height/head');
 const x=inspectGlb(b);
 if(style===generation4){
   requireThat(ref.length>24&&ref.subarray(0,8).toString('hex')==='89504e470d0a1a0a','Full body reference must be a PNG '+a.id);
   const joints=(x.json.skins||[]).flatMap(s=>s.joints.map(j=>x.json.nodes[j]?.name));
   const expected=['pelvis','chest','head',...['left','right'].flatMap(side=>['upper_arm','forearm','hand','thigh','shin','foot'].map(part=>side+'_'+part))];
   requireThat(x.bones===15&&expected.every(name=>joints.includes(name)),'Incompatible choreography rig '+a.id);
   inspectGlb(source);
 }
 requireThat(x.bones>0&&x.json.nodes?.some(n=>n.name===a.headBone)&&CLIPS.every(n=>x.json.animations?.some(c=>c.name===n&&c.channels?.length&&c.samplers?.length))&&new Set(x.clips).size===x.clips.length,'Missing weighted rig or 13 common motion clips');
 requireThat((x.json.textures||[]).length>0,'Textured model required');
 requireThat(x.json.nodes.some(n=>Number.isInteger(n.skin)&&Number.isInteger(n.mesh)),'Missing skinned mesh');
 return {id:a.id,sha256:a.sha256,file:'elites/'+a.id+'.glb',height:a.height,headBone:a.headBone,triangles:x.triangles,bones:x.bones,clips:CLIPS,bytes:b.length,style:a.style};
}
export async function stageEliteAssets(root,output,catalog){
 const dir=path.join(root,'source-assets/three/elites'),cfg=JSON.parse(await readFile(path.join(dir,'approvals.json'),'utf8'));
 validateGeneration(cfg,new Set(catalog.units.map(u=>u.id)));
 const known=new Set(catalog.units.map(u=>u.id)),entries=await readdir(dir),candidates=entries.filter(n=>n.endsWith('.glb')).sort();
 for(const n of candidates)requireThat(validId(n.slice(0,-4))&&known.has(n.slice(0,-4)),'Unknown elite file '+n);
 const seen=new Set(),models=[];
 await mkdir(path.join(output,'elites'),{recursive:true});
 for(const a of cfg.approved){requireThat(known.has(a.id)&&!seen.has(a.id)&&candidates.includes(a.id+'.glb'),'Duplicate/unknown/missing approval '+a.id);seen.add(a.id);const source=await readFile(path.join(dir,a.id+'.glb')),f=path.join(dir,'rigged',a.id+'.glb'),b=await readFile(f),ref=await readFile(path.join(root,a.reference));const m=checkApproval(a,b,ref,source,cfg.style);await copyFile(f,path.join(output,m.file));models.push(m);}
 await writeFile(path.join(output,'elite-glb-manifest.json'),JSON.stringify({schema:1,style:cfg.style,models},null,2)+'\n');
 console.log('Artlist intake:',candidates.length,'candidates;',models.length,'approved;',candidates.filter(n=>!seen.has(n.slice(0,-4))).length,'held for review');
 return {candidates:candidates.length,approved:models.map(x=>x.id)};
}
