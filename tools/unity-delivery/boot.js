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
  window.CoriumStageStarted=instance=>{
    const resize=()=>{if(instance.Module)instance.Module.devicePixelRatio=window.CoriumFieldRatio()};
    resize();
    window.addEventListener('resize',resize);
    window.CoriumQuit=()=>{
      window.removeEventListener('resize',resize);
      freeBed?.();
      return instance.Quit();
    };
    document.querySelector('main').remove();
  };
  c.addEventListener('webglcontextlost',()=>{window.coriumStageFailed=1});
  window.addEventListener('error',()=>{window.coriumStageFailed=1});
})();
