// Device-only diagnostics. No identifiers, recording, network traffic or storage.
globalThis.CoriumDisplayReport=(()=>{
  const ring=new Float32Array(600), names=['shadow','terrain','landscape','depth','actors','effects'];
  let active=null,start,trial,first,command,input,bytes,last,previous,order;
  let count=0,slow=0,submit=0,samples=0,steps=new Float64Array(6);
  function reset(){
    last=previous=order=undefined;
    count=slow=samples=submit=0;
    steps.fill(0);
  }
  function enter(){
    start=performance.now();trial=true;active=null;input=command=first=undefined;
    bytes=performance.getEntriesByType('resource').reduce((n,r)=>n+(r.transferSize||0),0);
    reset();
  }
  function frame(match,timing){
    if(active!==match){
      if(!trial)start=first=command=input=bytes=undefined;
      active=match;trial=false;reset();
    }
    const now=performance.now();
    if(start!=null&&first==null)first=now-start;
    if(document.hidden||match.pause||match.phase==='ended'){last=undefined;return}
    if(order!=null&&input==null){input=now-order;order=undefined}
    if(previous!==match.phase)last=undefined;
    if(last!=null&&now>last){
      const span=now-last;
      ring[count++%ring.length]=span;
      if(span>50)slow++;
    }
    previous=match.phase;last=now;
    if(timing&&timing.length===7){
      for(let i=0;i<6;i++)steps[i]+=timing[i+1]-timing[i];
      submit+=timing[6]-timing[0];samples++;
    }
  }
  function accepted(match,side){
    if(side!==0||active!==match||order!=null||command!=null||match.phase!=='command')return;
    order=performance.now();command=order-(start??order);
  }
  const ms=x=>x==null?null:Math.round(x*10)/10;
  function read(){
    const data=ring.slice(0,Math.min(count,ring.length)).sort();
    return {preloadBytes:bytes??null,firstFrame:ms(first),firstOrder:start!=null?ms(command):null,
      orderToDraw:ms(input),intervals:count,window:data.length,over50:slow,
      median:ms(data[Math.ceil(data.length*.5)-1]),p95:ms(data[Math.ceil(data.length*.95)-1]),
      submitCPU:samples?ms(submit/samples):null,
      passesCPU:Object.fromEntries(names.map((k,i)=>[k,samples?ms(steps[i]/samples):null]))};
  }
  function label(){
    if(count<25)return '';
    const r=read();
    return '<p class="sceneStats">최근 전장 '+r.window+'프레임 · 중앙값 '+r.median+'ms · 상위 5% 경계 '+r.p95+'ms'+
      (r.orderToDraw!=null?' · 첫 명령 후 화면 갱신 '+r.orderToDraw+'ms':'')+'</p>';
  }
  globalThis.document?.addEventListener?.('visibilitychange',()=>{last=order=undefined});
  globalThis.document?.addEventListener?.('click',e=>{if(e.target?.closest?.('#guestConvoy'))enter()},true);
  function details(){
    const r=read(),settings=globalThis.CORIUM_VIEW;
    const version=document.title.match(/v[0-9]+[.][0-9]+/)?.[0]||'BETA';
    const parts=['CORIUM '+version+' · '+innerWidth+'×'+innerHeight,
      (settings?.quality==='low'?'절전':'자동')+' · '+(settings?.fps===30?30:60)+' FPS 제한'];
    if(r.p95!=null)parts.push('화면 간격 P95 '+r.p95+'ms · '+r.window+'프레임');
    if(r.firstFrame!=null)parts.push('첫 작전 준비 '+r.firstFrame+'ms');
    if(r.orderToDraw!=null)parts.push('첫 명령 후 화면 갱신 '+r.orderToDraw+'ms');
    return parts.join('\n');
  }
  return Object.freeze({frame,accepted,read,label,details});
})();
