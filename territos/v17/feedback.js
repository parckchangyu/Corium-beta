// Presentation only. Each live element owns one transition, including interrupted exits.
const Feedback=(()=>{
  const pending=new WeakMap(),numbers=new WeakMap();
  const reduced=()=>globalThis.CORIUM_VIEW?.reduceMotion||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  function stop(el){
    const job=pending.get(el);
    if(job){pending.delete(el);job.cancel()}
  }
  function play(el,frames,duration,done,delay=0){
    if(!el)return;
    stop(el);
    if(reduced()||!el.animate){done?.();return}
    const job=el.animate(frames,{duration,delay,fill:'backwards',easing:'cubic-bezier(.2,.8,.24,1)'});
    pending.set(el,job);
    job.onfinish=()=>{if(pending.get(el)===job){pending.delete(el);done?.()}};
  }
  function enter(el,duration=165){
    play(el,[{opacity:.1,translate:'0 6px',scale:'.985'},{opacity:1,translate:'0 0',scale:'1'}],duration);
  }
  function leave(el,finish){
    el.inert=true;el.dataset.life='closing';
    play(el,[{opacity:1},{opacity:0,translate:'0 4px'}],115,()=>{
      delete el.dataset.life;el.inert=false;finish();
    });
  }
  function open(el){
    stop(el);delete el.dataset.life;el.inert=false;enter(el);
  }
  function confirm(el){
    play(el,[{filter:'brightness(1.32)',scale:'.975'},{scale:'1.025',offset:.5},{filter:'brightness(1)',scale:'1'}],290);
  }
  function amount(el,target,snap=false){
    let record=numbers.get(el);
    if(record?.target===target&&!snap)return;
    if(record)cancelAnimationFrame(record.frame);
    const from=record?.shown??target,start=performance.now();
    record={target,shown:from};numbers.set(el,record);
    function paint(t){
      const p=snap||reduced()||target===from?1:Math.min(1,Math.max(0,(t-start)/190));
      record.shown=Math.round(target+(from-target)*(1-p)**2);
      el.textContent=record.shown.toLocaleString('ko-KR');
      if(p<1)record.frame=requestAnimationFrame(paint);
    }
    paint(start);
  }
  function delta(el,value,symbol='◆'){
    if(!el||!value)return;
    el.querySelector('.resourceDelta')?.remove();
    const note=document.createElement('span');note.className='resourceDelta';note.setAttribute('aria-hidden','true');
    note.textContent=symbol+' '+(value>0?'+':'−')+Math.abs(value).toLocaleString('ko-KR');el.append(note);
    if(reduced()){setTimeout(()=>note.remove(),600);return}
    play(note,[{opacity:0,translate:'0 3px'},{opacity:1,offset:.19},{opacity:1,offset:.72},{opacity:0,translate:'0 -5px'}],720,()=>note.remove());
  }
  return {play,stop,enter,leave,open,confirm,amount,delta,reduced};
})();
