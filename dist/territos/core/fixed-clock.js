// Browser-independent fixed-step scheduling. No DOM, renderer, audio or match state.
// The host owns pausing, frame timestamps and gameplay. LAB may drive tick directly.
globalThis.CoriumFixedClock=Object.freeze({
  advance(remainder,dt,step,onStep){
    // Preserve the established mobile suspension policy: discard gaps > 250 ms.
    remainder+=dt>.25?0:dt;
    while(remainder+1e-9>=step){
      remainder=Math.max(0,remainder-step);
      // Publish the remaining fractional time before each simulation tick.
      // Returning false ends the match and discards remaining accumulated time.
      if(onStep(step,remainder)===false)return 0;
    }
    return remainder;
  }
});
