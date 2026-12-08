// Exact Pixi-only assets; never remove anything from the source tree or legacy releases.
// ShipArt.nativeDamage is only used inside the CoriumPixi recording branch.
// The three terrain atlases belong exclusively to the Pixi map renderer.
import assert from 'node:assert/strict';
import {readFile,lstat,unlink} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';

export const legacyThreeAssets=Object.freeze([
  ...Array.from({length:9},(_,i)=>['hull-union','hull-black_comet','hull-astra','berths']
    .map(id=>'assets/native-renderer/'+id+'-damage-'+(i+1)+'.webp')).flat(),
  ...['coastal-diorama-v4','regional-diorama-v4','coastal-materials-remaster-v1']
    .map(id=>'territos/v17/terrain/'+id+'.webp')
].sort());

export async function pruneThreeAssets(output){
  const root=path.resolve(output);
  const html=await readFile(path.join(root,'index.html'),'utf8');
  assert.match(html,/data-beta-pages/,'Only operate on a staged BETA package');
  assert.match(html,/<script[^>]+three-renderer\.js/,'Only operate on a native Three package');
  assert.doesNotMatch(html,/<script[^>]+(?:pixi-|coastal-master-v020)/i);
  const removed=[];
  // Preflight the complete exact list before deleting anything.
  for(const file of legacyThreeAssets){
    const target=path.join(root,file),info=await lstat(target);
    assert(info.isFile()&&!info.isSymbolicLink(),'Unexpected asset type '+file);
    const bytes=await readFile(target);
    removed.push({file,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});
  }
  for(const {file} of removed)await unlink(path.join(root,file));
  return {policy:'pixi-only-v1',count:removed.length,bytes:removed.reduce((s,r)=>s+r.bytes,0),removed};
}
