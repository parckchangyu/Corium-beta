// Read the final painted environment, including presentation pans, fractional
// orbit, pinch and the snapped CSS-pixel origin. The parent owns all picking.
;globalThis.CoriumStageCamera = function CoriumStageCamera(e,w,h) {
  if(!e && typeof viewEnv==='function')e=viewEnv();
  if(w==null && typeof W==='number')w=W;
  if(h==null && typeof H==='number')h=H;
  if(!e || !(w>0 && h>0 && e.scale>0))return null;
  const boardSize=e.boardSize??e.state?.boardSize??10;
  const mid=(boardSize-1)*.5;
  // The picking datum is flat. e.point includes actor elevation and would
  // shift the entire board if the middle of this stage sits on a hill.
  const center=(e.plane||e.gridPoint||e.point)(mid,mid);
  const k=42*Math.SQRT2*e.scale;
  const turn=e.rotation??0,x=center.x/w,y=center.y/h,width=w/k,height=h/k;
  if(![turn,x,y,width,height].every(Number.isFinite))return null;
  return {turn,x,y,width,height,boardSize};
};
