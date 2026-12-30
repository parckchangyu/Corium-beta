// Both the command authority and the browser use the same transition. The
// server supplies the acting seat. Clients never choose it in a packet.
function canReadySide(side){
  return (side===0||side===1)&&canToggleReady()&&state.matchMode!=='tutorial'&&
    state.left>1e-8&&state.carrierHP.every(n=>n>0)&&state.corium.every(n=>n<CFG.goal);
}
function readySide(side,cancel=false){
  if(typeof cancel!=='boolean'||!canReadySide(side)||state.ready[side]!==cancel)return false;
  // An acknowledgement is a fixed intent, not a toggle. A duplicate click
  // or retransmit cannot unlock the orders someone has just committed.
  state.ready[side]=!cancel;
  if(state.ready[0]&&state.ready[1])phaseAction();
  return true;
}

function clickReady(event){
  if(event.detail>1||!canReadySide(0)||$('readyBtn').disabled)return;
  const cancel=state.ready[0];
  if(state.matchMode==='friend'){
    // The next server projection updates the check mark and phase. Never
    // start the action clock in a single seat on a slow/reconnecting link.
    if(!FriendField.send({type:'ready',cancel}))return;
  }else{
    if(!readySide(0,cancel))return;
    if(state.phase==='command'){
      hidePanels();
      updateHUD();
    }
  }
  uiSound(cancel?'close':'confirm');
}
function showReady(){
  const button=$('readyBtn');
  const visible=state.phase==='command'&&state.matchMode!=='tutorial'&&state.winner===null;
  button.hidden=!visible;
  button.disabled=!visible||!canReadySide(0);
  if(!visible)return;
  const [mine,rival]=state.ready;
  button.setAttribute('aria-pressed',String(mine));
  const label=mine?'준비 취소':'준비 완료';
  button.querySelector('b').textContent=label;
  const status=mine?'상대 대기 중':rival?'상대 준비 완료':'';
  button.querySelector('small').textContent=status;
  button.setAttribute('aria-label',label);
  button.title=mine?'준비를 취소하면 명령을 바꿀 수 있어요':'양쪽 모두 준비하면 즉시 액션을 시작해요';
}

function replace(s,old,next){
  if(s.includes(next))return s;
  if(s.split(old).length!==2)throw Error('Unexpected preparation anchor '+old.slice(0,75));
  return s.replace(old,()=>next);
}

export function readyRules(body){
  const worker=body.includes('function driveMatch(options)');
  body=replace(body,'function canToggleReady(){',
    canReadySide.toString()+'\n'+readySide.toString()+'\nfunction canToggleReady(){');
  body=replace(body,'  if(state.left<=1e-8)phaseAction();',
    "  if(state.left<=1e-8||state.matchMode!=='tutorial'&&state.ready[0]&&state.ready[1])phaseAction();");
  if(!worker){
    body=replace(body,"$('drawerClose').onclick=hidePanels;",
      clickReady.toString()+"\n$('readyBtn').onclick=clickReady;\n$('drawerClose').onclick=hidePanels;");
  }
  return body;
}

export function readyHud(body){
  return replace(body,"  const pause=$('pauseBtn'),pauseLabel=",
    '  '+showReady.toString()+"\n  showReady();\n  const pause=$('pauseBtn'),pauseLabel=");
}

export function readyRuntime(body){
  return replace(body,`  if(op.type==='ready'){
    if(!canToggleReady())return false;
    state.ready[side]=!state.ready[side];
    return true;
  }`, "  if(op.type==='ready')return readySide(side,op.cancel);");
}

export function readyShell(body){
  const style=`<style id="round-ready">
#app button#readyBtn{
  position:absolute;z-index:8;right:max(10px,env(safe-area-inset-right),1.8vw);
  bottom:max(10px,env(safe-area-inset-bottom),2.6vh);
  width:clamp(106px,13.8vw,149px);min-height:44px;
  padding:6px 7px;display:flex;gap:6px;align-items:center;justify-content:center;
  box-sizing:border-box;font:800 clamp(13px,1.58vw,17px)/1.1 system-ui;
  white-space:nowrap;letter-spacing:-.035em;touch-action:manipulation;
}
#app button#readyBtn[hidden],#app:has(#drawer.open,#aimCancel:not([hidden]),#battleTools:not([hidden])) #readyBtn{display:none}
#app #readyBtn svg{width:1.24em;height:1.24em;flex:none}
#app #readyBtn span{display:grid;align-content:center;justify-items:center}
#app #readyBtn small{font-weight:650;font-size:clamp(10px,1.1vw,12px);margin-top:3px}
#app #readyBtn small:empty{display:none}
#app #readyBtn[aria-pressed=true]:not(:disabled){
  color:#b7fff2;border:1px solid #80e8d5aa;
  background:linear-gradient(120deg,#163d49ee,#08232fea);
  box-shadow:inset 0 1px #ebffff54,inset 0 -2px #0f142544;
}
#app #readyBtn[aria-pressed=true] small{color:#d5e1e9}
#app #readyBtn[aria-pressed=true] .readyMark,#app #readyBtn[aria-pressed=false] .readyUndo{display:none}
#app #readyBtn:focus-visible{outline:2px solid #fff;outline-offset:-5px}
@media(max-width:920px){
  #app:has(#modal.open.eliteDock) button#readyBtn{bottom:calc(max(8px,env(safe-area-inset-bottom)) + 86px)}
}
@media(max-height:350px){
  #app:has(#modal.open.eliteDock) button#readyBtn{bottom:calc(max(6px,env(safe-area-inset-bottom)) + 75px)}
}
</style>`;
  const control=`<button type="button" id="readyBtn" hidden disabled aria-pressed="false">
<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path class="readyMark" d="M3 12l6 6L21 5"/><path class="readyUndo" d="M9 5L3 11l6 6M4 11h10a6 6 0 0 1 6 6v2"/></svg>
<span><b>준비 완료</b><small role="status"></small></span></button>`;
  body=replace(body,'</head>',style+'</head>');
  return replace(body,'<div id="toolbar">',control+'\n<div id="toolbar">');
}
