// Keep CPU, command time and the launch sequence available to the player.
// While WebGL starts we don't redraw the hidden compatibility scene every tick.
;globalThis.CoriumEntry=(()=>{
  const cover=document.getElementById('coriumEntry'),main=document.getElementById('main');
  const html=document.documentElement;
  let current=null,released=null;
  function clear(){
    if(!current)return;
    current=null;cover.hidden=true;delete html.dataset.fieldEntry;
  }
  function sync(){
    if(!state||state.winner!=null||!main.classList.contains('hide')){
      released=null;clear();return;
    }
    if(current===state||released===state)return;
    current=state;
    cover.dataset.region=String(Math.min(3,Math.max(0,Math.floor(((state.stageId||1)-1)/5))));
    html.dataset.fieldEntry='';cover.hidden=false;
  }
  new MutationObserver(sync).observe(main,{attributes:true,attributeFilter:['class']});
  function hold(now){
    sync();
    // Recovery owns initial field setup, graphics errors, and existing saves.
    if(globalThis.CoriumRecovery?.hold(now))return true;
    if(!current)return false;
    const wait=globalThis.CoriumStageWait?.(current);
    if(wait==='pending')return true;
    if(wait==='paint'){
      if(!resize())return true;
      cam.paintedAt=current.elapsed;
      TerritosWorld.render(c,W,H,current,current.stageId,cam,cam.paintedAt,false,DPR);
      return true;
    }
    released=current;clear();
    // The launch clock begins only after a complete presentation.
    return true;
  }
  return {hold};
})();
// Pointer-up already commits a board tap. Don't let the browser synthesize
// another click at those coordinates on a control that was just mounted.
document.getElementById('stage')?.addEventListener('touchend',ev=>{
  if(ev.cancelable&&document.querySelector('#modal.open,#squadInspect:not([hidden])'))ev.preventDefault();
},{passive:false});
