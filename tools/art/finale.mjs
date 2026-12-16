import {readFile} from 'node:fs/promises';
import {adaptFinaleSound} from './finale-sound.js';

// Install after the seasonal and UI adapters, only in the playable BETA.
// The shared simulator and its fixed-step worker retain their original code.
export async function installFinale(patch,one){
  const [field,ships,cargo,css]=await Promise.all([
    'finale-field.js','finale-carriers.js','finale-cargo.js','finale.css'
  ].map(name=>readFile(new URL(name,import.meta.url),'utf8')));
  await patch('territos/v17/feedback.js',s=>{
    const begin='  function begin(kind,done){';
    s=one(s,begin,begin+"\n    if(kind==='result'&&state)BattleFinale.finish(state);");
    s=one(s,"kind==='launch'?'작전 개시':'';","kind==='launch'?'작전 개시':BattleFinale.title(state);");
    return s+'\n'+field;
  });
  await patch('territos/v17/three-theme.css',s=>s+'\n'+css);
  await patch('territos/v17/sound.js',adaptFinaleSound);
  await patch('territos/battle-v15.js',s=>{
    s=one(s,'cam.paintedAt=state.elapsed+reel.age;',
      "cam.paintedAt=state.elapsed+reel.age*(reel.kind==='result'&&BattleFinale.read(state,CFG.goal).ore ? .32 : 1);");
    // Don't jump to the sunken pose in the frame that started the reel.
    return one(s,"if(state?.phase==='ended'&&state.carrierHP.some(hp=>hp<=0))cam.paintedAt=state.elapsed+1.25;",
      "if(state?.phase==='ended'&&state.carrierHP.some(hp=>hp<=0)&&!BattleCinema.at(state))cam.paintedAt=state.elapsed+1.25;");
  });
  await patch('territos/v16/world.js',s=>one(s,
    'terrain=envFor(w,h,current,number,showcase,cam,time), s=terrain.scale;',
    'projectFinale=view=>envFor(w,h,current,number,showcase,view,time), base=projectFinale(cam),\n      terrain=base.sequence?.kind==="result"?BattleFinale.focus(base,w,h,current,cam,projectFinale,pose):base, s=terrain.scale;'));
  // Last cargo already has its own arc in the held frame. Suppress only
  // that crate's ordinary transfer, preserving all previous deliveries.
  await patch('assets/three/field-finish.js',s=>one(s,
    'else if(!u.carry&&drop>=0&&drop<.52){',
    'else if(!u.carry&&drop>=0&&drop<.52&&!paint.finalDrop?.(u)){'));
  await patch('territos/v17/three-renderer.js',s=>{
    const begin='  function begin(input,w,h,ratio,e,current,time,showcase,shots){';
    const fx='fx(i,e,current,time,shots,showcase,low);';
    s=one(s,begin,ships+'\n'+cargo+'\n'+begin);
    s=one(s,fx,fx+'\n      (i.finaleCarriers??=createFinaleCarriers(T)).update(i,e,current,time,showcase);\n      drawFinaleCargo(i,e,current,time,showcase);');
    const draw='i.skillObjects.draw(current,time,paint,i.actorsByUnit);';
    s=one(s,draw,`if(e.sequence?.kind==='result'&&paint.particles&&!e.reduced&&i.input.id==='stage'){
      const finalLoads=BattleFinale.read(current,CFG.goal).deposits;
      if(finalLoads.length)paint.finalDrop=u=>finalLoads.includes(u);
    }
    `+draw);
    const burst=s.split('\n').find(line=>line.trimStart().startsWith("if(current.carrierHP?.[side]===0&&current.phase==='ended'){const t=clamp((time-current.elapsed)/.8);"));
    if(!burst?.endsWith('}}'))throw Error('Missing legacy sinking effect');
    s=one(s,burst+'\n','');
    s=one(s,'i.skillObjects.dispose();','i.skillObjects.dispose();i.finaleCarriers?.dispose();');
    return one(s,'begin,state,projected,release,dispose,surfaceAPI',
      'begin,state,projected,release,dispose,finaleInfo:()=>({...last?.finaleCarriers?.info(),cargo:last?.finaleCargo??0}),surfaceAPI');
  });
}
