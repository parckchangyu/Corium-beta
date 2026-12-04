// Pointer state machine, independent of DOM and simulation. A gesture can
// produce at most one command, and only on an uncancelled pointer release.
const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const middle=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
export function createGestures(out,{slop=8}={}){
  const fingers=new Map(),suppressed=new Set();let mode='idle',multi=false;
  function cancel({forget=false}={}){
    for(const id of fingers.keys())suppressed.add(id);
    if(forget)fingers.clear();
    mode=fingers.size?'blocked':'idle';multi=!!fingers.size;out.clear?.();
  }
  function down(p){
    if(fingers.has(p.id))return;
    suppressed.delete(p.id);
    fingers.set(p.id,{...p,start:{x:p.x,y:p.y}});
    if(fingers.size===1){mode=p.source;multi=false;if(mode!=='ui')suppressed.add(p.id);return;}
    for(const id of fingers.keys())suppressed.add(id);
    if(fingers.size===2&&!multi){
      multi=true;out.clear?.();
      mode=[...fingers.values()].some(v=>v.source==='ui')?'blocked':'pinch';
    }else mode='blocked';
  }
  function move(p){
    const prev=fingers.get(p.id);if(!prev)return;
    const other=[...fingers.values()].find(v=>v.id!==p.id);
    fingers.set(p.id,{...prev,x:p.x,y:p.y});
    if(mode==='pinch'&&other){
      const a=middle(prev,other),b=middle(p,other),before=gap(prev,other),after=gap(p,other);
      if(before>=4&&after>=4&&before!==after)out.zoom?.(after/before,a.x,a.y);
      if(a.x!==b.x||a.y!==b.y)out.pan?.(b.x-a.x,b.y-a.y);return;
    }
    let origin=prev;
    if((mode==='tag'||mode==='canvas')&&gap(prev.start,p)>=slop){mode=mode==='tag'?'drag':'pan';origin=prev.start;}
    if(mode==='pan'&&(p.x!==origin.x||p.y!==origin.y))out.pan?.(p.x-origin.x,p.y-origin.y);
    if(mode==='drag')out.preview?.(prev.tag,p);
  }
  function up(p){
    const finger=fingers.get(p.id);if(!finger)return;
    move(p);const action=mode;fingers.delete(p.id);
    mode=fingers.size?'blocked':'idle';if(!fingers.size)multi=false;
    if(action==='canvas'&&p.surface==='canvas')out.tap?.(p);
    if(action==='tag'&&p.surface==='tag'&&p.tag===finger.tag)out.tag?.(finger.tag);
    if(action==='drag'){
      if(p.surface==='canvas')out.drop?.(finger.tag,p);else out.invalid?.();
      out.clear?.();
    }
    out.end?.();
  }
  function lost(id){if(!fingers.has(id))return;suppressed.add(id);fingers.delete(id);cancel();out.end?.();}
  function suppressClick(event){return event.detail!==0&&suppressed.has(event.pointerId);}
  return {down,move,up,lost,cancel,suppressClick,get held(){return fingers.size>0},get blocked(){return multi},get mode(){return mode}};
}
