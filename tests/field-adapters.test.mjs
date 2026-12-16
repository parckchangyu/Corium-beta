import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Script} from 'node:vm';
import {installFinale} from '../tools/art/finale.mjs';
import {installReadImpact} from '../tools/art/read-impact.mjs';

// Exercise the release adapters together. A change to fx's signature can
// otherwise pass both standalone effect suites but break the packaged game.
test('the renderer retains field density, finale and read cues in release order',async()=>{
 const path='territos/v17/three-renderer.js';
 let src=await readFile(new URL('../dist/'+path,import.meta.url),'utf8');
 const patch=async(file,fn)=>{if(file===path)src=fn(src)};
 const one=(s,anchor,next)=>{
   assert.equal(s.split(anchor).length,2,anchor);
   return s.replace(anchor,()=>next);
 };
 await installFinale(patch,one);
 await installReadImpact(patch,one);
 new Script(src);
 for(const hook of ['i.skillObjects.crowding(','createReadImpact()).prepare(','i.readImpact.draw(',
  'createFinaleCarriers(T)).update(','drawFinaleCargo(i,e,current,time,showcase);',
  'movement.relockFrame(u,BattleRead.get(u),time,current)']){
   assert.equal(src.split(hook).length,2,hook);
 }
});
