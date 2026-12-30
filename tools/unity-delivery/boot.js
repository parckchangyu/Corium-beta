// BattlePixels groups 2x2 texels at 920 lines. Stay on the sharp side of
// that transition on phones. The camera and hit tests stay in CSS pixels.
function coriumStageRatio(w,h,dpr,low){
  const native=Math.max(1,dpr||1);
  if(!(w>0&&h>0))return Math.min(native,1.5);
  if(h>=920)return Math.min(native,1.5);
  const area=low?960000:1860000;
  return Math.min(native,low?1.5:2.25,Math.max(1,Math.min(912/h,Math.sqrt(area/(w*h)))));
}
(()=>{
  // The first standalone Unity player used separate local victories. Keep its
  // old URL as a redirect, never enter a second campaign or import that save.
  let ok=false;
  try{
    ok=parent!==window&&parent.location.origin===location.origin&&
      new URLSearchParams(location.search).get('stage')==='__BUILD__'&&
      parent.CoriumAttachStage?.(window)===true;
  }catch{}
  if(!ok){
    if(parent===window)location.replace('../'+location.search+location.hash);
    window.coriumStageFailed=1;
    return;
  }
  window.CoriumStage=true;window.CoriumOnline=true;
  const c=document.querySelector('canvas');
  const freeBed=coriumGroundMaterial(c,window.coriumFieldBed);
  window.CoriumFieldRatio=()=>coriumStageRatio(c.clientWidth,c.clientHeight,devicePixelRatio,
    parent.CORIUM_VIEW?.quality==='low'||navigator.connection?.saveData);
  let player,quitting=false,startedQuit=false,resolveQuit,paused=false,idleFrame=0;
  const finished=new Promise(resolve=>{resolveQuit=resolve});
  const resize=()=>{if(player?.Module)player.Module.devicePixelRatio=window.CoriumFieldRatio()};
  // An explicit preview pause holds the existing pixels. A manual step and
  // a resize each permit a fresh Unity frame before holding the canvas again.
  window.CoriumPreviewIdle=hold=>{
    cancelAnimationFrame(idleFrame);
    const engine=player?.Module;
    if(!engine?.pauseMainLoop||!engine.resumeMainLoop)return;
    if(paused){paused=false;engine.resumeMainLoop()}
    if(!hold||quitting)return;
    idleFrame=requestAnimationFrame(()=>{
      idleFrame=requestAnimationFrame(()=>{
        if(quitting||paused)return;
        engine.pauseMainLoop();
        paused=true;
      });
    });
  };
  function cleanup(){
    try{freeBed?.()}catch{}
    window.CoriumGame?.BindField(null);
    resolveQuit();
  }
  function quit(){
    quitting=true;
    if(!player||startedQuit)return finished;
    startedQuit=true;
    window.removeEventListener('resize',resize);
    window.CoriumPreviewIdle(false);
    try{Promise.resolve(player.Quit()).then(cleanup,cleanup)}catch{cleanup()}
    return finished;
  }
  // Register before createUnityInstance completes. Navigation can remove
  // an entire srcdoc before its parent MutationObserver sees the detach.
  window.CoriumQuit=quit;
  window.addEventListener('pagehide',()=>{
    quit();
    // A detached document cannot service the last engine tick.
    try{player?.Module?.ctx?.getExtension('WEBGL_lose_context')?.loseContext()}catch{}
  },{once:true});
  window.CoriumStageStarted=instance=>{
    player=instance;
    if(quitting){quit();return}
    resize();
    window.addEventListener('resize',resize);
    document.querySelector('main').remove();
  };
  c.addEventListener('webglcontextlost',()=>{if(!quitting)window.coriumStageFailed=1});
  window.addEventListener('error',()=>{window.coriumStageFailed=1});
})();
