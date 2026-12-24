// Player-only pacing. The worker, rule engine, animation clocks, shader
// programs, art assets and resolution budget all stay on the shipped path.
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import assert from 'node:assert/strict';

function replace(source,anchor,content){
  const first=source.indexOf(anchor);
  assert(first>=0&&source.lastIndexOf(anchor)===first,'Unexpected frame adapter anchor '+anchor.slice(0,72));
  return source.slice(0,first)+content+source.slice(first+anchor.length);
}

// When both players confirm early, the engine may have almost 800 more
// mining ticks. Continue its existing 50 ms loop in short bursts. A resumed
// tick is compressed too (tick accounts only for its second and later steps).
function finishReadyWindow(){
  const until=performance.now()+5;
  do{
    state.compressedSeconds=(state.compressedSeconds||0)+BATTLE_STEP;
    tick(BATTLE_STEP,8);
    if(!state.settlingCommand)return true;
  }while(!state.pause&&state.winner===null&&performance.now()<until);
  return false;
}

function frame(source){
  source=replace(source,'function frame(now) {',finishReadyWindow.toString()+'\nfunction frame(now) {');
  source=replace(source,'else frameRemainder+=BattleFrameClock.advance(state,dt);\n    while(frameRemainder+1e-9>=BATTLE_STEP){',
    `else if(!state.settlingCommand)frameRemainder+=BattleFrameClock.advance(state,dt);
    // A yielded fast-forward owns the clock until the committed boundary.
    // Do not pass partial states to the presentation bridge or action phase.
    while(state.settlingCommand||frameRemainder+1e-9>=BATTLE_STEP){`);
  source=replace(source,`      frameRemainder=Math.max(0,frameRemainder-BATTLE_STEP);
      if(state.matchMode==='tutorial')Training.step(BATTLE_STEP);else tick(BATTLE_STEP);`,
    `      if(!state.settlingCommand){
        frameRemainder=Math.max(0,frameRemainder-BATTLE_STEP);
        if(state.matchMode==='tutorial')Training.step(BATTLE_STEP);else tick(BATTLE_STEP,1);
      }
      if(state.settlingCommand&&!finishReadyWindow())return;`);
  return replace(source,"  const waitingForOrder=state.matchMode==='tutorial'","  if(state.settlingCommand)return;\n  const waitingForOrder=state.matchMode==='tutorial'");
}

function renderer(source){
  // All transforms are complete before HUD projection. The shadow, world,
  // occlusion, actor, silhouette, crew and FX passes only change visibility,
  // render targets and materials. Share this pose until the last pass.
  source=replace(source,'function actorScreenBounds(i,row,viewProjection){\n    row.g.updateMatrixWorld(true);',
    'function actorScreenBounds(i,row,viewProjection,posed=false){\n    if(!posed)row.g.updateMatrixWorld(true);');
  source=replace(source,'const body=actorScreenBounds(i,row,vp);','const body=actorScreenBounds(i,row,vp,true);');
  source=replace(source,`      buildUnitHud(i,e,current,time,showcase);
      const drawStart=performance.now();actorPixelPass(i,w,h);i.lastSubmitMs=performance.now()-drawStart;i.frames++;`,
    `      const automatic=i.scene.matrixWorldAutoUpdate;
      try{
        i.scene.updateMatrixWorld();
        i.scene.matrixWorldAutoUpdate=false;
        buildUnitHud(i,e,current,time,showcase);
        const drawStart=performance.now();actorPixelPass(i,w,h);i.lastSubmitMs=performance.now()-drawStart;i.frames++;
      }finally{i.scene.matrixWorldAutoUpdate=automatic}
      `);
  return source;
}

export async function installSmooth(output){
  for(const [name,edit] of [['territos/v17/three-renderer.js',renderer],['territos/battle-v15.js',frame]]){
    const file=join(output,name);
    await writeFile(file,edit(await readFile(file,'utf8')));
  }
}
