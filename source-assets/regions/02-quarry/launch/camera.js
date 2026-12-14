  const clamp=t=>Math.max(0,Math.min(1,t));
  const ease=t=>{t=clamp(t);return t*t*t*(10+t*(-15+6*t))};
  function camera(w,h,showcase=false) {
    if(showcase){
      const compact=h<530, left=w*(compact ? .33 : .35);
      const scale=Math.max(.15,Math.min((w-left)*.96/960,h*.91/520));
      return {x:left+(w-left)*.5,y:h*.5-43*scale,scale};
    }
    const top=h<535?34:55,bottom=h<535?30:48,left=w<900?60:110,right=w<900?9:23;
    // Keep the old wide framing for the launch reel only. Interactive play
    // starts at the close view (reference 2), with further zoom-in allowed.
    const scale=Math.max(.15,Math.min((w-left-right)/960,(h-top-bottom)/520));
    // A small downward bias keeps the opponent's carrier clear of the HUD.
    // Start a little lower, then settle a few pixels further down with the zoom.
    const center=(top+h-bottom)*.5,wideDrop=Math.min(8,h*.014),closeDrop=Math.min(22,h*.035);
    return {x:w*.5,y:center-32*scale+closeDrop,wideX:(left+w-right)*.5,wideY:center-50*scale+wideDrop,scale,defaultZoom:1.42,introZoom:1};
  }
  function launchProgress(sequence,reduced=false){
    return sequence?.kind==='launch'&&!reduced?ease((sequence.age-.55)/Math.max(.1,sequence.span-.55)):1;
  }
  function presentationZoom(fit,requested,sequence,reduced=false){
    const target=Math.max(fit.defaultZoom,Number.isFinite(requested)?requested:0),progress=launchProgress(sequence,reduced);
    return progress===1?target:fit.introZoom+(target-fit.introZoom)*progress;
  }
  function presentationCenter(fit,sequence,reduced=false){
    const progress=launchProgress(sequence,reduced);
    return progress===1?{x:fit.x,y:fit.y}:{x:fit.wideX+(fit.x-fit.wideX)*progress,y:fit.wideY+(fit.y-fit.wideY)*progress};
  }

function view(w,h,t,reduced=false){
 const fit=camera(w,h),seq={kind:'launch',span:2.35,age:t},zoom=presentationZoom(fit,null,seq,reduced),p=presentationCenter(fit,seq,reduced)
 return {x:Math.round(p.x),y:Math.round(p.y),zoom,k:42*Math.SQRT2*zoom*fit.scale}
}
