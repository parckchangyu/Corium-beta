import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {motion} from './motion.mjs';
import {hull} from './hull.mjs';
import {world,inspection,landingArt,landingFloor,fallLead} from './signals.mjs';
import {skills,traces} from './traces.mjs';
import {lighting,strokes} from './accents.mjs';

// Only patch known sites in the final clients, after command and art adapters.
// Validate all sources before writing any file.
export async function installFieldFX(output){
  const edited=[];
  for(const [name,apply] of [
    ['assets/three/union-action-polish.js',motion],
    ['assets/three/skill-art.js',skills],
    ['assets/three/region-art.mjs',landingArt],
    ['assets/three/region-scenery.js',landingFloor],
    ['territos/v17/three-renderer.js',(s,one)=>strokes(traces(hull(
      one(s,"const t=(time-c.at)/.8;","const t=(time-c.at-"+fallLead+")/.8;"),one),one),one)],
    ['territos/v16/world.js',(s,one)=>lighting(world(s,one),one)],
    ['territos/battle-v15.js',inspection]
  ]){
    const file=join(output,name),src=await readFile(file,'utf8');
    function one(s,anchor,value){
      if(!s.includes(anchor)||s.indexOf(anchor)!==s.lastIndexOf(anchor))
        throw new Error('Field FX expected one '+name+' site for '+JSON.stringify(anchor));
      return s.replace(anchor,()=>value);
    }
    edited.push([file,apply(src,one)]);
  }
  for(const [file,body] of edited)await writeFile(file,body);
}
