import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {combatDensity,crowdGain,fieldRatio} from './load.mjs';
import {uniform} from './uniform.mjs';
import {hullImpulse,finaleStrokes} from './cinema.mjs';

export async function installField180(output){
  const edits=new Map();
  async function patch(name,apply){
    const file=join(output,'territos/v17',name);
    let s=await readFile(file,'utf8');
    apply((anchor,value)=>{
      if(!s.includes(anchor)||s.indexOf(anchor)!==s.lastIndexOf(anchor))
        throw Error('Unexpected '+name+' site: '+anchor);
      s=s.replace(anchor,()=>value);
    });
    edits.set(file,s);
  }
  await patch('three-renderer.js',one=>{
    const before='  function carrierVisual(e,side,p){';
    one(before,[hullImpulse,finaleStrokes,fieldRatio,before].join('\n'));
    one('const rotation=[sink*.22+(trim?.pitch||0)+(keel?.pitch||0),Math.atan2(radialX,radialZ)+Math.PI/2,(p.roll||0)+(trim?.roll||0)+(keel?.roll||0)]',
      `const yaw=Math.atan2(radialX,radialZ)+Math.PI/2,kick=hullImpulse(e,side,p,yaw);
    const rotation=[sink*.22+(trim?.pitch||0)+(keel?.pitch||0)+(kick?.pitch||0),yaw,
      (p.roll||0)+(trim?.roll||0)+(keel?.roll||0)+(kick?.roll||0)]`);
    const skill='if(!showcase)skillFinishPass(i,current,time,paint);';
    one(skill,skill+'\n    if(!showcase&&!e.preview)finaleStrokes(i,current,time,paint);');
    const ratio='const artRatio=low?Math.min(ratio,1):Math.min(2,Math.max(1,ratio),Math.max(1,Math.sqrt(budget/Math.max(1,w*h))));';
    one(ratio,ratio.replace('artRatio','baseRatio')+`
      const adapt=!low&&input.id==='stage'&&!e.preview&&!showcase&&h<=540&&baseRatio>1;
      const artRatio=adapt?fieldRatio(i,current,baseRatio,performance.now(),globalThis.CORIUM_VIEW?.fps===30?30:60,
        !document.hidden&&!current.pause&&!e.sequence&&current.matchMode!=='tutorial'&&
        (current.phase==='command'||current.phase==='action')):baseRatio;
      if(!adapt)i.pacing=null;`);
    one('frames:i?.frames||0,stage:i?.stage','frames:i?.frames||0,artRatio:i?.ratio,qualityStep:i?.pacing?.step||0,stage:i?.stage');
  });
  await patch('sound.js',one=>{
    one('  let alarmPressure=0;',[combatDensity,crowdGain,'  let alarmPressure=0,density=0;'].join('\n'));
    one('const gain=programGain(voice);','const gain=programGain(voice)*crowdGain(voice,density);');
    one('if(pressure!==peak||alarmPressure!==alarm){',`const target=combatDensity(active,at);
    const level=target>density?target:Math.max(target,density-.035);
    if(pressure!==peak||alarmPressure!==alarm||density!==level){
      density=level;`);
    one('if(dips.size)mixFrame=', 'if(dips.size||density>0)mixFrame=');
    one('mixFrame=null;pressure=0;dips.clear();','mixFrame=null;pressure=density=0;dips.clear();');
    one('const voice={battle,work,kind,rank,sp,','const voice={battle,work,kind,rank,sp,started:at,');
    one('    voice.gain=gainFor(voice);\n    active.add(voice);',`    voice.gain=gainFor(voice);
    active.add(voice);
    if(battle&&inMatch&&active.size>=4&&mixFrame===null)mixFrame=requestAnimationFrame(mixTick);`);
    one('at-lastFar>=2.42&&layerCount()', 'at-lastFar>=2.42&&density<.54&&layerCount()');
    one('alarm:alarmPressure,available:allowed()', 'alarm:alarmPressure,density,available:allowed()');
  });
  const uniforms=[[],[],[]];
  uniform(...uniforms.map(sites=>(...args)=>sites.push(args)));
  for(const [i,file] of ['../../assets/three/elite-glb-loader-v1.js','elite-dossier-viewer.js','expedition.js'].entries())
    await patch(file,one=>{for(const edit of uniforms[i])one(...edit)});
  for(const [file,s] of edits)await writeFile(file,s);
}
