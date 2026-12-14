// The field owns each touch through pointer capture. After a second finger
// joins, neither release can fall through to a tap or a targeted skill.
const fingers=new Map();
let gesture=null;
// Keep pointer ownership inside the input block, including captured touches.
globalThis.CoriumFieldBusy=()=>!!(down||gesture||fingers.size||pointer.active||selection?.mode||selectedTag||(popup&&state?.phase!=='command'));
function clearFieldContact(){
  down=null;pointer.active=false;pointer.preview=null;
}
function cancelFieldGesture(){
  fingers.clear();gesture=null;clearFieldContact();
}
function fieldGesture(e){
  if(e.pointerType!=='touch')return false;
  const id=e.pointerId;
  if(e.type==='pointerup'||e.type==='pointercancel'||e.type==='lostpointercapture'){
    const captured=!!gesture;
    fingers.delete(id);
    if(captured)clearFieldContact();
    if(!fingers.size)gesture=null;
    else if(captured)gesture.blocked=true;
    return captured;
  }
  if(e.type==='pointerdown'){
    fingers.set(id,e);
    if(fingers.size<2)return false;
    clearFieldContact();
    if(gesture||fingers.size>2){gesture={blocked:true};return true}
  }else{
    if(!fingers.has(id))return !!gesture;
    fingers.set(id,e);
  }
  if(gesture?.blocked||fingers.size!==2)return !!gesture;
  const [a,b]=fingers.values(),x=b.clientX-a.clientX,y=b.clientY-a.clientY;
  const gap=Math.hypot(x,y),angle=Math.atan2(y,x);
  if(!gesture){
    gesture={view:cam,gap,zoom:currentZoom(),angle,twist:0,orbit:cam.orbit||0};
    return true;
  }
  if(gesture.view!==cam)return true;
  // A very small gap has no stable direction. Re-anchor when separated.
  if(gap<12||gesture.gap<12){
    Object.assign(gesture,{gap,angle,zoom:currentZoom(),twist:0,orbit:cam.orbit||0});
    return true;
  }
  const delta=angle-gesture.angle;
  gesture.angle=angle;
  gesture.twist+=Math.atan2(Math.sin(delta),Math.cos(delta));
  // Small, independent thresholds absorb finger jitter without locking either axis.
  if(Math.abs(gap-gesture.gap)>3)gesture.zooming=true;
  if(Math.abs(gesture.twist)>.05)gesture.turning=true;
  if(gesture.zooming)setZoom(gesture.zoom*gap/gesture.gap);
  if(gesture.turning)cam.orbit=(gesture.orbit-gesture.twist/(Math.PI/2))%4;
  return true;
}
c.addEventListener('lostpointercapture',e=>{
  if(fingers.has(e.pointerId)){fieldGesture(e);clearFieldContact()}
});
globalThis.window?.addEventListener?.('blur',cancelFieldGesture);
document.addEventListener?.('visibilitychange',()=>{if(document.hidden)cancelFieldGesture()});
