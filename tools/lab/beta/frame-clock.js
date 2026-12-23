// A foreground GPU slower than four frames/s must still be able to finish
// a crossing. Never accumulate elapsed background or loading time.
const BattleFrameClock=(()=>{
  let previous=null,slow=false;
  const reset=()=>{previous=null;slow=false};
  document.addEventListener?.('visibilitychange',reset);
  function advance(scene,dt){
    if(previous!==scene){previous=scene;slow=false;return 0}
    if(!Number.isFinite(dt)||dt<0||dt>2){slow=false;return 0}
    if(dt<=.25){slow=false;return dt}
    // Discard an isolated stall. Cap consecutive slow frames at four ticks.
    const step=slow ? .2 : 0;
    slow=true;
    return step;
  }
  return {advance,reset};
})();
