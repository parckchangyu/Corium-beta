import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {motion} from './motion.mjs';
import {hull} from './hull.mjs';
import {world,inspection,landingArt,landingFloor,fallLead} from './signals.mjs';
import {skills,traces} from './traces.mjs';
import {lighting,strokes} from './accents.mjs';
import {kinetics,kineticGrip} from './motion-kinetics.mjs';
import {salvo,salvoRenderer} from './salvo.mjs';
import {skillFinishes} from './skill-finishes.mjs';
import {engagementAsset,engagementSound,skillSound} from './engagement.mjs';

// Only patch known sites in the final clients, after command and art adapters.
// Validate all sources before writing any file.
export async function installFieldFX(output){
  const edited=[[join(output,'assets/audio/sfx/engagement.mp3'),engagementAsset()]];
  for(const [name,apply] of [
    ['assets/three/union-action-polish.js',(s,one)=>kinetics(motion(s,one),one)],
    ['assets/three/armament.js',kineticGrip],
    ['assets/three/strike-art.js',salvo],
    ['assets/three/skill-art.js',skills],
    ['assets/three/region-art.mjs',landingArt],
    ['assets/three/region-scenery.js',landingFloor],
    ['territos/v17/three-renderer.js',(s,one)=>{
      const stage=strokes(traces(hull(
        one(s,"const t=(time-c.at)/.8;","const t=(time-c.at-"+fallLead+")/.8;"),one),one),one);
      return salvoRenderer(skillFinishes(stage,one),one);
    }],
    ['territos/v16/world.js',(s,one)=>lighting(world(s,one),one)],
    ['territos/battle-v15.js',inspection],
    ['territos/factions/actives.js',skillSound],
    ['territos/v17/sound.js',engagementSound],
    ['assets/audio/CREDITS.txt',s=>s+'\nCORIUM • engagement.mp3 — 28 original sound effects edited from four OpenAI Sound generations, 2026-12-24. No music.\n']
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
