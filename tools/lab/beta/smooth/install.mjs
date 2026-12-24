// Player-only pacing and render work. Keep the worker, rule engine,
// animation clocks, art assets and resolution budget on the shipped path.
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

// The game's fixed step and touch handling still run on every frame. Slow
// only redundant paints of the same frozen pose. The first input, playback,
// orientation change or new scene restores normal pacing before rendering.
function quietScene(){
  let scene=null,stamp,started;
  function wake(){scene=null}
  for(const name of ['pointerdown','pointerup','pointermove','pointercancel','keydown','resize','pageshow'])
    globalThis.addEventListener?.(name,wake,{capture:true,passive:true});
  globalThis.document?.addEventListener?.('visibilitychange',wake);
  return (s,now,frozen)=>{
    if(!frozen){scene=null;return false}
    if(scene!==s||stamp!==s.elapsed||now<started){
      scene=s;stamp=s.elapsed;started=now;
    }
    return now-started>=1600;
  };
}

function frame(source){
  source=replace(source,'function scenePaintDue(now,rate){',
    quietScene.toString()+'\nconst restingScene=quietScene();\nfunction scenePaintDue(now,rate){');
  source=replace(source,'const paintRate=waitingForOrder?15:',
    'const paintRate=restingScene(state,now,waitingForOrder||state.pause)?5:waitingForOrder?15:');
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

// actorScreenBounds projects the complete current skin, including held
// equipment, before each pass. Bound the expensive mask/depth taps to its
// footprint plus a three-texel guard for filtering and the exterior stroke.
// No bounds (e.g. preview) means exactly the old full-frame selection.
function selectionWindow(i,pp){
  const region=pp.material.uniforms.selectionWindow.value;
  for(const [u,row] of i.actorsByUnit){
    if(!row.selected||!row.g.visible)continue;
    const b=i.unitHud?.get(u)?.body;
    if(!b){region.set(0,0,1,1);return row}
    const dx=3/pp.width,dy=3/pp.height;
    region.set(b.left/i.w-dx,1-b.bottom/i.h-dy,b.right/i.w+dx,1-b.top/i.h+dy);
    return row;
  }
}

function renderer(source){
  const head='  function actorPixelPass(i,w,h){';
  source=replace(source,head,selectionWindow.toString()+'\n'+head);
  source=replace(source,'selectionEnabled:{value:0},','selectionEnabled:{value:0},selectionWindow:{value:new T.Vector4(0,0,1,1)},');
  source=replace(source,'uniform float selectionEnabled;','uniform vec4 selectionWindow;uniform float selectionEnabled;');
  source=replace(source,'if(selectionEnabled>.5&&selectedAt(vUv)<.5){',
    `if(selectionEnabled>.5 &&
               all(greaterThanEqual(vUv,selectionWindow.xy)) &&
               all(lessThanEqual(vUv,selectionWindow.zw)) &&
               selectedAt(vUv)<.5){`);
  source=replace(source,'const chosen=[...i.actorsByUnit.values()].find(row=>row.selected&&row.g.visible);',
    'const chosen=selectionWindow(i,pp);');
  // Avoid constructing a temporary array for each terrain mesh every frame.
  source=replace(source,'    function opaqueOnly(group){',
    '    function skipDepth(m){return !m||m.transparent||m.depthWrite===false||m.depthTest===false}\n    function opaqueOnly(group){');
  source=replace(source,'(Array.isArray(o.material)?o.material:[o.material]).some(m=>!m||m.transparent||m.depthWrite===false||m.depthTest===false)',
    '(Array.isArray(o.material)?o.material.some(skipDepth):skipDepth(o.material))');
  // Each newly deployed skin has roughly 12k vertices. Read weights in
  // place and skip the index lookup for unused influences, retaining Three's
  // handling of normalized and interleaved attributes.
  source=replace(source,
    `      const ids=[ix.getX(j),ix.getY(j),ix.getZ(j),ix.getW(j)],weights=[sw.getX(j),sw.getY(j),sw.getZ(j),sw.getW(j)];
      for(let k=0;k<4;k++)if(weights[k]>.000001&&boxes[ids[k]])boxes[ids[k]].expandByPoint(q.copy(v).applyMatrix4(trans[ids[k]]));`,
    `      for(let k=0;k<4;k++)if(sw.getComponent(j,k)>.000001){
        const index=ix.getComponent(j,k);
        if(boxes[index])boxes[index].expandByPoint(q.copy(v).applyMatrix4(trans[index]));
      }`);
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
