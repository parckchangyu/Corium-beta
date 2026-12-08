// Record exact package sizes, without guessing runtime transfer, decode or GPU memory.
import assert from 'node:assert/strict';
import {readdir,stat,readFile,mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {legacyThreeAssets} from './prune-three-assets.mjs';
const [input,out]=process.argv.slice(2);
if(!input||!out)throw Error('Usage: audit-three-package.mjs PLAYER_DIR REPORT_JSON');
const root=path.resolve(input),report=path.resolve(out);
assert(!report.startsWith(root+path.sep),'Audit belongs outside the deployable player');
async function walk(dir){
  const entries=await readdir(dir,{withFileTypes:true}),files=[];
  for(const entry of entries){
    const full=path.join(dir,entry.name);
    if(entry.isDirectory())files.push(...await walk(full));
    else if(entry.isFile())files.push({file:path.relative(root,full).split(path.sep).join('/'),bytes:(await stat(full)).size});
    else throw Error('Unexpected package entry '+full);
  }
  return files;
}
function group(f){
  if(f.startsWith('assets/three/'))return 'nativeThree';
  if(f.startsWith('assets/audio/'))return 'audio';
  if(f.startsWith('assets/native-renderer/'))return 'legacyNativeArtReview';
  if(f.startsWith('territos/v17/figures/'))return 'spriteArtReview';
  if(f.startsWith('territos/v17/terrain/')||f.startsWith('territos/v16/outcrops'))return 'terrainArtReview';
  if(f.startsWith('territos/v17/portraits/')||f.startsWith('territos/v17/tokens/'))return 'portraitsAndTokens';
  if(/\.(js|css|html|json|webmanifest)$/.test(f))return 'codeAndData';
  return 'other';
}
const rows=(await walk(root)).sort((a,b)=>a.file.localeCompare(b.file));
const forbidden=rows.filter(({file})=>/(^|\/)(pixi-(?:map|compositor|vfx)\.js|pixi-8\.23\.0[^/]*|coastal-master-v020(?:\.js|\/))/.test(file));
assert.deepEqual(forbidden,[],'Legacy Pixi runtime or coastal atlas shipped');
const html=await readFile(path.join(root,'index.html'),'utf8');
assert.doesNotMatch(html,/<script[^>]+(?:pixi-|coastal-master-v020)/i);
const manifest=JSON.parse(await readFile(path.join(root,'three-build.json'),'utf8'));
assert.equal(manifest.renderer,'three');
const prune=manifest.assetPruning;
assert.equal(prune.policy,'pixi-only-v1');
assert.equal(prune.count,legacyThreeAssets.length);
assert.deepEqual(prune.removed.map(r=>r.file),legacyThreeAssets);
assert.equal(prune.bytes,prune.removed.reduce((s,r)=>s+r.bytes,0));
assert.ok(prune.removed.every(r=>Number.isInteger(r.bytes)&&r.bytes>0&&/^[a-f0-9]{64}$/.test(r.sha256)));
const omitted=new Set(legacyThreeAssets);
assert.deepEqual(rows.filter(r=>omitted.has(r.file)),[],'Excluded Pixi artwork still in player');
assert.doesNotMatch(html,/<link[^>]+rel="preload"[^>]+berths\.webp/);
const groups={};
for(const row of rows){
  const g=groups[group(row.file)]??={files:0,bytes:0};g.files++;g.bytes+=row.bytes;
}
const data={source:manifest.source,version:manifest.version,files:rows.length,bytes:rows.reduce((sum,r)=>sum+r.bytes,0),groups,assetPruning:prune,largest:[...rows].sort((a,b)=>b.bytes-a.bytes||a.file.localeCompare(b.file)).slice(0,25),reviewCandidates:rows.filter(r=>group(r.file).endsWith('Review')),limitations:'These are uncompressed package bytes, not initial network transfer, peak memory or measured FPS. Review candidates are not proven unused.'};
await mkdir(path.dirname(report),{recursive:true});
await writeFile(report,JSON.stringify(data,null,2)+'\n');
console.log(JSON.stringify({files:data.files,bytes:data.bytes,removedBytes:prune.bytes,removedFiles:prune.count,groups:data.groups},null,2));
