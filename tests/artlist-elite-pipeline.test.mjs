import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,mkdir,writeFile,readdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {makePrompts} from '../tools/art/generate-artlist-prompts.mjs';
import {validateGeneration,inspectGlb,checkApproval,stageEliteAssets,validId,CLIPS} from '../tools/art/elite-glb-registry.mjs';
const json=async p=>JSON.parse(await readFile(p,'utf8'));
const catalog=await json('source-assets/three/unit-art-v1313.json'),design=await json('design/CORIUM_design_data_v03.json');
const b=await readFile('source-assets/three/U01-mercer-face-detail.glb');
const hash=x=>createHash('sha256').update(x).digest('hex');
test('60 stable prompt IDs, pilot equipment preserved',()=>{const rows=makePrompts(catalog,design);assert.equal(rows.length,60);assert.equal(new Set(rows.map(x=>x.id)).size,60);assert.match(rows.find(x=>x.id==='U01').prompt2D,/shield.*baton/i);assert.match(rows.find(x=>x.id==='B08').prompt2D,/piston/i);assert.match(rows.find(x=>x.id==='A01').prompt2D,/antlers/i);assert(rows.every(x=>/3\.5/.test(x.prompt2D)&&x.model3D==='Tripo H3.1'&&validId(x.id)));});
test('GLB approval requires 13 clips and separate original digest; legacy six clips are rejected',()=>{const x=inspectGlb(b);assert.equal(x.triangles,18718);const ref=Buffer.from('fixture'),source=Buffer.from('original fixture');const a={id:'U01',sha256:hash(b),sourceSha256:hash(source),provider:'Artlist',model:'Tripo H3.1',quality:'medium',style:'miniature-3.5',reference:'design/references/elite-fullbody/U01.png',referenceSha256:hash(ref),rights:'confirmed',approvedBy:'owner',approvedAt:'2026-12-08T00:00:00Z',height:1.05,headBone:'head'};assert.equal(CLIPS.length,13);assert.throws(()=>checkApproval(a,b,ref,source),/13 common/);assert.throws(()=>checkApproval({...a,sha256:'0'.repeat(64)},b,ref,source));assert.throws(()=>checkApproval(a,b,ref,Buffer.from('different')));assert.throws(()=>checkApproval({...a,rights:'unknown'},b,ref,source));assert.throws(()=>inspectGlb(Buffer.from('not a glb')));});
test('unapproved candidate is detected, never copied into runtime',async()=>{const root=await mkdtemp(path.join(tmpdir(),'corium-intake-')),dir=path.join(root,'source-assets/three/elites'),out=path.join(root,'output');try{await mkdir(dir,{recursive:true});await writeFile(path.join(dir,'U01.glb'),b);await writeFile(path.join(dir,'approvals.json'),JSON.stringify({schema:2,style:'miniature-3.5',approved:[]}));assert.deepEqual(await stageEliteAssets(root,out,catalog),{candidates:1,approved:[]});assert.deepEqual(await readdir(path.join(out,'elites')),[]);assert.deepEqual((await json(path.join(out,'elite-glb-manifest.json'))).models,[]);}finally{await rm(root,{recursive:true,force:true});}});

test('historical owner-supplied exception cannot authorize other models or unrelated hashes',()=>{const a={id:'U02',provider:'Artlist',model:'Tripo H3.1',quality:'unverified',style:'miniature-3.5',referenceKind:'owner-supplied-glb',approvalScope:'beta',rights:'owner-authorized-beta',approvedBy:'owner'};assert.throws(()=>checkApproval(a,b,Buffer.from('x'),Buffer.from('x')),/Invalid art approval/);});

test('five-head generation rejects incomplete, mixed or recycled model inventories',()=>{
 const ids=new Set(catalog.units.map(u=>u.id)),style='miniature-5';
 const approved=[...ids].map(id=>({id,style,reference:'design/references/elite-fullbody/'+id+'.png',
  sourceSha256:hash('input/'+id),referenceSha256:hash('reference/'+id),sha256:hash('model/'+id)}));
 const verify=rows=>validateGeneration({schema:3,style,approved:rows},ids);
 verify(approved);
 assert.throws(()=>verify(approved.slice(0,59)),/all 60/);
 for(const field of ['id','sourceSha256','sha256','referenceSha256']){
  assert.throws(()=>verify([{...approved[0],[field]:approved[1][field]},...approved.slice(1)]),/Duplicate/);
 }
 assert.throws(()=>verify([{...approved[0],style:'miniature-3.5'},...approved.slice(1)]),/mixed generation/);
 assert.throws(()=>verify([{...approved[0],reference:'source-assets/three/elites/U01.glb'},...approved.slice(1)]),/Missing full-body/);
});
