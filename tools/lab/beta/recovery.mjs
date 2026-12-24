import {readFile} from 'node:fs/promises';

// Player-only additions. Keep the LAB worker, skill gallery and match engine independent.
export async function installRecovery(patch,one){
  const local=name=>readFile(new URL(name,import.meta.url),'utf8');
  const [js,css,clock]=await Promise.all(['recovery.js','recovery.css','frame-clock.js'].map(local));
  await patch('beta-portal.js',s=>one(s,'  function guard(e){\n    const s=session;',`  function guard(e){
    if(e.target.closest?.('.fieldRecovery'))return;
    const s=session;`)+'\n;'+js);
  await patch('beta-portal.css',s=>s+'\n'+css);
  await patch('territos/v17/tactics.js',s=>one(s,"window.addEventListener('blur',cancelTokenGesture);",
    "window.addEventListener('blur',cancelTokenGesture);\nwindow.addEventListener('pagehide',cancelTokenGesture);"));
  await patch('territos/commander.js',s=>one(s,'\n};\nconst pendingKey=',"\n  globalThis.CoriumRecovery?.saveRound(state);\n};\nconst pendingKey="));
  await patch('territos/battle-v15.js',s=>{
    // A late release after rotating back must never commit the old touch.
    const blur="globalThis.window?.addEventListener?.('blur',cancelFieldGesture);";
    s=one(s,blur,blur+`
globalThis.window?.addEventListener?.('pagehide',cancelFieldGesture);
globalThis.window?.addEventListener?.('resize',()=>{if(LandscapeGate.blocked())cancelFieldGesture()});`);
    s=one(s,'    commandStart();\n  }','    commandStart();\n    globalThis.CoriumRecovery?.saveRound(state);\n  }');
    s=one(s,"  state.phase='ended';","  state.phase='ended';\n  globalThis.CoriumRecovery?.clear(state);");
    s=one(s,'    hidePanels();\n    state = null;','    globalThis.CoriumRecovery?.clear(state);\n    hidePanels();\n    state = null;');
    const anchor='  if (document.hidden || LandscapeGate.blocked()) { frameRemainder=0; return; }';
    s=one(s,'function frame(now) {',clock+'\nfunction frame(now) {');
    s=one(s,'else frameRemainder+=dt>.25?0:dt;','else frameRemainder+=BattleFrameClock.advance(state,dt);');
    return one(s,anchor,`  if(document.hidden||LandscapeGate.blocked()||globalThis.CoriumRecovery?.hold(now)){
    BattleFrameClock.reset();frameRemainder=0;return;
  }
  if(reel||state?.pause||state?.winner!==null)BattleFrameClock.reset();`);
  });
  await patch('territos/v17/three-renderer.js',s=>{
    s=one(s,'  const load=(async()=>{', "  async function loadField(){\n    problem='';loadState='loading';");
    s=one(s,'  })();\n  function heightAt(x,y){',`  }
  let load=loadField();
  function fieldAvailability(input,match){
    const i=instances.get(input);
    if(problem||i?.lost)return 'failed';
    if(!ready)return 'loading';
    return i?.current===match&&i.frames>0?'painted':'ready';
  }
  function retryField(input){
    if(loadState==='failed'){load=loadField();return}
    if(ready){problem='';release(input)}
  }
  function heightAt(x,y){`);
    s=one(s,'    begin,state,projected,release,dispose,','    fieldAvailability,retryField,begin,state,projected,release,dispose,');
    s=one(s,"problem?'3D renderer: '+problem:'3D 전장 불러오는 중'","problem?'전장을 불러올 수 없어요':'3D 전장 불러오는 중'");
    return one(s,"g.fillText('3D renderer: '+problem,10,25);","g.fillText('전장 화면을 다시 연결해 주세요',10,25);");
  });
}
