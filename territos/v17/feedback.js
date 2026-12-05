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
  const orders=new WeakMap();
  function order(unit,kind,key){
    if(unit.side)return;
    orders.set(unit,{at:state.elapsed,kind,key});
    if(kind==='dispatch'||kind==='complete')audio('order/'+kind,unit);
  }
  return {play,stop,enter,leave,open,confirm,amount,delta,reduced,order,orders};
})();

// Owns only the presentation clock. Starting, skipping and closing never re-enter start/end.
const BattleCinema=(()=>{
  let active=null;
  const button=()=>document.getElementById('cinemaSkip');
  function finish(){
    if(!active)return;
    const sequence=active;active=null;
    const el=button();el.hidden=true;el.onclick=null;document.body.classList.remove('fieldReel');delete document.body.dataset.resultScores;
    if(sequence.scene===state)sequence.done?.();
  }
  function begin(kind,done){
    const el=button();
    if(!el||!state||Feedback.reduced()){done?.();return}
    active={kind,scene:state,age:0,previous:null,span:kind==='launch'?2.35:1.25,done};
    el.hidden=false;el.onclick=finish;el.focus({preventScroll:true});document.body.classList.add('fieldReel');
    el.querySelector('strong').textContent=kind==='launch'?missionName(stage):'';
    el.querySelector('small').textContent=kind==='launch'?'작전 개시':'';
    if(kind==='launch')audio('launch');
    else if(state.endReason?.includes('goal')||state.endReason?.startsWith('round-score')){
      document.body.dataset.resultScores=state.winner===2||state.endReason.startsWith('round-score')?'both':String(state.winner);
      for(const side of [0,1])if(document.body.dataset.resultScores==='both'||state.winner===side)
        Feedback.play(document.getElementById('score'+side),[{transform:'scale(1)'},{transform:'scale(1.09)',offset:.3},{transform:'scale(1)'}],620);
    }
  }
  function frame(now){
    if(!active)return null;
    if(active.scene!==state){finish();return null}
    if(document.hidden||LandscapeGate.blocked()){active.previous=null;return active}
    if(active.previous!=null)active.age+=Math.min(.07,Math.max(0,(now-active.previous)/1000));
    active.previous=now;
    if(active.age>=active.span||Feedback.reduced()){finish();return null}
    return active;
  }
  function at(scene){return active?.scene===scene?active:null}
  return {begin,finish,frame,at};
})();

// A short pre-phase interstitial. Never enters the deterministic match clock or LAB.
const PhaseIntro=(()=>{
  let scene=null,key='',active=null;
  const el=()=>document.getElementById('phaseIntro');
  function clear(){const node=el();if(node)node.hidden=true;active=null}
  function frame(now,showcase){
    const node=el();if(!node)return false;
    if(showcase||!state||state.winner!==null||!['command','action'].includes(state.phase)){clear();scene=null;key='';return false}
    const next=state.round+'/'+state.phase;
    if(scene!==state||key!==next){
      scene=state;key=next;active={at:now,age:0};node.dataset.phase=state.phase;
      node.querySelector('small').textContent='ROUND '+String(state.round).padStart(2,'0');
      node.querySelector('strong').textContent=state.phase==='action'?'ACTION PHASE':'COMMAND PHASE';
      node.querySelector('span').textContent=state.phase==='action'?'작전 개시':'작전 수립';
      node.hidden=false;audio(state.phase==='action'?'phaseUp':'phaseDown');
    }
    if(!active)return false;
    if(!state.pause)active.age+=Math.min(.07,Math.max(0,(now-active.at)/1000));
    active.at=now;
    const duration=Feedback.reduced()?.5:.8;
    if(active.age>=duration){clear();return false}
    const alpha=Feedback.reduced()?1:Math.min(1,active.age/.12,(duration-active.age)/.15);
    node.style.setProperty('--intro-opacity',String(alpha));
    node.style.setProperty('--intro-y',Feedback.reduced()?'0px':(1-alpha)*3+'px');
    return true;
  }
  return {frame,blocked:()=>!!active&&scene===state};
})();
