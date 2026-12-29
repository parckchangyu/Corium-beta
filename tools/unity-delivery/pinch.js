  const distance=Math.hypot(x,y);
  const angle=distance<12?null:Math.atan2(y,x);
  const bounds=c.getBoundingClientRect();
  const midX=(a.clientX+b.clientX)*.5-bounds.left,midY=(a.clientY+b.clientY)*.5-bounds.top;
  if(gesture&&gesture.view!==cam)return true;
  if(!gesture||angle===null||gesture.angle===null){
    const fit=TerritosWorld.camera(W,H),zoom=currentZoom();
    gesture={view:cam,angle,twist:0,orbit:cam.orbit||0,distance,zoom,fit,
      ax:midX-fit.x-cam.dx,ay:midY-fit.y-cam.dy,mx:midX,my:midY};
    return true;
  }
  const delta=angle-gesture.angle;
  gesture.angle=angle;
  gesture.twist+=Math.atan2(Math.sin(delta),Math.cos(delta));
  if(Math.abs(gesture.twist)>.05)gesture.turning=true;
  if(gesture.turning)cam.orbit=(gesture.orbit-gesture.twist/(Math.PI/2))%4;
  if(Math.abs(distance-gesture.distance)>Math.max(3,gesture.distance*.018))gesture.scaling=true;
  if(gesture.scaling||gesture.turning||Math.hypot(midX-gesture.mx,midY-gesture.my)>4){
    const {zoom,fit,ax,ay}=gesture;
    const wanted=gesture.scaling?zoom*distance/gesture.distance:zoom;
    const next=Math.min(3*fit.defaultZoom,Math.max(fit.defaultZoom,wanted));
    const ratio=next/zoom,turn=gesture.turning?-gesture.twist:0,cos=Math.cos(turn),sin=Math.sin(turn);
    // The isometric projector is 42:23. Rotate the ground pivot, not the HUD.
    cam.zoom=next===fit.defaultZoom?null:next;
    cam.dx=midX-fit.x-ratio*(ax*cos+ay*42/23*sin);
    cam.dy=midY-fit.y-ratio*(ay*cos-ax*23/42*sin);
    clampPan();
    if(next===fit.defaultZoom&&gesture.scaling&&zoom>next)cam.dx=cam.dy=0;
  }
  return true;
