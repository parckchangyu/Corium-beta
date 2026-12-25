import assert from 'node:assert/strict';

// Only moving action frames are comparable. The tactical clock can be stopped
// intentionally, the tutorial idles at 5 FPS and menus have no field at all.
export function actionPacing(){
  const size=120,head=new Float32Array(size),tail=new Float32Array(size);
  let n=0,last,round;
  function reset(){n=0;last=round=undefined}
  function interrupt(){last=undefined}
  function push(match,now){
    if(match.phase!=='action'||match.pause||match.matchMode==='tutorial'||match.settlingCommand){
      interrupt();return;
    }
    const dt=now-last;
    if(round===match.round&&dt>0&&dt<1000){
      if(n<size)head[n]=dt;
      tail[n++%size]=dt;
    }
    round=match.round;last=now;
  }
  function read(){
    if(n<size)return null;
    const p95=values=>Math.round(values.slice().sort()[Math.ceil(size*.95)-1]*10)/10;
    const rate=Math.round(1000*size/tail.reduce((sum,v)=>sum+v,0));
    return {window:size,count:n,first:n>=size*2?p95(head):null,recent:p95(tail),fps:rate,
      slow:tail.reduce((sum,v)=>sum+(v>50),0)};
  }
  return {read,push,reset,interrupt};
}

export function installDisplay(read,write){
  function edits(file,patches){
    let text=read(file);
    for(const [a,b] of patches){
      assert.equal(text.split(a).length,2,'display hook '+a);
      text=text.replace(a,()=>b);
    }
    write(file,text);
  }
  // An exit rig can outlive the action phase by up to 1.2s. Its snapshot
  // has no route or command list, even when the same elite redeploys.
  edits('territos/v17/three-renderer.js',[
    ['if(u.id?u.live===false:u.hp<=0)continue;',
     'if(row.exit||(u.id?u.live===false:u.hp<=0))continue;']
  ]);
  const start='globalThis.CoriumDisplayReport=(()=>{';
  edits('territos/commander.js',[
    [start,start+'\n  '+actionPacing.toString()+'\n  const action=actionPacing();'],
    ['steps.fill(0);','steps.fill(0);action.reset();'],
    ["if(document.hidden||match.pause||match.phase==='ended'){last=undefined;return}",
     "if(document.hidden||match.pause||match.phase==='ended'){last=undefined;action.interrupt();return}\n    action.push(match,now);"],
    ['return {preloadBytes:bytes','return {action:action.read(),preloadBytes:bytes'],
    ['()=>{last=order=undefined}',"()=>{last=order=undefined;action.interrupt()}"],
    ['function details(){', "globalThis.addEventListener?.('resize',action.interrupt);\n  function details(){"],
    ['if(r.firstFrame!=null)parts.push(',
     "if(r.action){\n      const a=r.action;\n      parts.push('교전 '+a.window+'프레임 · '+a.fps+' FPS · 50ms 초과 '+a.slow+'회');\n      parts.push('교전 P95 '+(a.first!=null?'초반 '+a.first+'ms → ':'')+'최근 '+a.recent+'ms');\n    }\n    if(r.firstFrame!=null)parts.push("],
    ["['particles','reduceMotion','vibration'].includes(k)","['particles','reduceMotion','vibration','endurance'].includes(k)"],
    ['  function settings(account){',`  // Save the switch, never the effective overrides. Leaving endurance mode
  // restores independent choices, including inherited account defaults.
  const regular=new WeakMap();
  function endurance(p,enabled){
    if(enabled){
      if(!regular.has(p))regular.set(p,{fps:p.fps,quality:p.quality});
      Object.assign(p,{quality:'low',fps:30,endurance:true});
    }else{
      if(regular.has(p))Object.assign(p,regular.get(p));
      regular.delete(p);p.endurance=false;
    }
    return p;
  }
  function settings(account){`],
    ['return {...account,...overrides};','return endurance({...account,...overrides},overrides.endurance===true);'],
    ['Object.freeze({settings,save})','Object.freeze({settings,save,endurance})']
  ]);
  const row='<div class="settingRow"><span>그래픽 품질</span>';
  const hook="$('qualityMode').onclick=e=>{";
  edits('territos/v17/expedition.js',[
    [row,'<div class="settingRow"><span>장시간 플레이 · 절전 30 FPS</span><button type="button" id="enduranceMode" aria-label="장시간 플레이"></button></div>'+row],
    [hook,`function syncEndurance(){
    const on=!!p.endurance,button=$('enduranceMode');
    button.setAttribute('aria-pressed',String(on));
    button.textContent=on?'켜짐':'꺼짐';
    $('qualityMode').disabled=$('frameLimit').disabled=on;
    $('qualityMode').textContent=p.quality==='low'?'절전':'자동';
    $('qualityMode').setAttribute('aria-pressed',String(p.quality==='low'));
    $('frameLimit').textContent=p.fps+' FPS';
    $('frameLimit').setAttribute('aria-pressed',String(p.fps===30));
  }
  $('enduranceMode').onclick=()=>{
    MobileDisplay.endurance(p,!p.endurance);
    syncEndurance();apply();persist('endurance');
  };
  syncEndurance();
  `+hook]
  ]);
}
