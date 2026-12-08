import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm,access} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {legacyThreeAssets,pruneThreeAssets} from '../tools/prune-three-assets.mjs';
async function fixture(t,html='<html data-beta-pages><script src="./territos/v17/three-renderer.js"></script></html>'){
  const root=await mkdtemp(path.join(tmpdir(),'corium-prune-'));
  t.after(()=>rm(root,{recursive:true,force:true}));
  await writeFile(path.join(root,'index.html'),html);
  for(const f of legacyThreeAssets){
    await mkdir(path.dirname(path.join(root,f)),{recursive:true});
    await writeFile(path.join(root,f),f);
  }
  return root;
}
test('prunes exactly the 39 audited Pixi-only files and preserves unrelated art',async t=>{
  const root=await fixture(t);
  const keep='assets/native-renderer/board-01.webp';
  await writeFile(path.join(root,keep),'keep');
  assert.equal(legacyThreeAssets.length,39);
  assert.equal(new Set(legacyThreeAssets).size,39);
  const report=await pruneThreeAssets(root);
  assert.equal(report.count,39);
  assert.equal(report.bytes,legacyThreeAssets.reduce((s,f)=>s+Buffer.byteLength(f),0));
  assert.deepEqual(report.removed.map(r=>r.file),legacyThreeAssets);
  assert.ok(report.removed.every(r=>/^[a-f0-9]{64}$/.test(r.sha256)));
  for(const f of legacyThreeAssets)await assert.rejects(access(path.join(root,f)),{code:'ENOENT'});
  assert.equal(await readFile(path.join(root,keep),'utf8'),'keep');
});
test('refuses legacy or incomplete packages before deleting any asset',async t=>{
  const legacy=await fixture(t,'<html data-beta-pages><script src="pixi-map.js"></script></html>');
  await assert.rejects(pruneThreeAssets(legacy),/native Three package/);
  await access(path.join(legacy,legacyThreeAssets[0]));
  const incomplete=await fixture(t);
  await rm(path.join(incomplete,legacyThreeAssets.at(-1)));
  await assert.rejects(pruneThreeAssets(incomplete),{code:'ENOENT'});
  await access(path.join(incomplete,legacyThreeAssets[0]));
});
