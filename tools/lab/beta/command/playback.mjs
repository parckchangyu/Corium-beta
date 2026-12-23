// The controls talk only to the isolated codex iframe. No change to engine
// step length, input buffering, live slowdown settings or saved progression.
export function playback(s,one){
  s=one(s,'  function loop(ms){',`  let rate=1,paused=false;
  function playback(action){
    if(!spec||!cycle||phase==='unavailable')return null;
    if(action==='rate')rate=rate===1?.5:1;
    if(action==='pause')paused=!paused;
    if(action==='replay'){paused=false;play()}
    previous=0;
    if(!paused)wake();
    return {rate,paused};
  }
  function loop(ms){`);
  s=one(s,'if(!visible())return;\n    if(phase', 'if(!visible()||paused)return;\n    if(phase');
  s=one(s,'remainder+=previous?Math.min(.15,(ms-previous)/1000):0;', 'remainder+=previous?rate*Math.min(.15,(ms-previous)/1000):0;');
  return one(s,'return {mount,play,reset,audioPosition,sound:', 'return {mount,play,reset,audioPosition,playback,sound:');
}
export function buttons(s,one){
  s=one(s,'<output id="demoRead"',`<div class="castTransport" role="group" aria-label="스킬 시연 제어">
        <button type="button" data-cast="replay" aria-label="처음부터 다시 보기" disabled>↺</button>
        <button type="button" data-cast="pause" aria-label="일시 정지" disabled>Ⅱ</button>
        <button type="button" data-cast="rate" aria-label="절반 속도로 재생" disabled>1×</button>
      </div><output id="demoRead"`);
  return one(s,'        frame.dataset.phase=phase;',`        frame.dataset.phase=phase;
        if(frame.id==='skillFrame'){
          for(const button of frame.parentElement.querySelectorAll('[data-cast]')){
            button.disabled=!['playing','done'].includes(phase);
            button.onclick=()=>{
              const status=demo.playback(button.dataset.cast);
              if(!status)return;
              const pause=frame.parentElement.querySelector('[data-cast="pause"]');
              const rate=frame.parentElement.querySelector('[data-cast="rate"]');
              pause.textContent=status.paused?'▶':'Ⅱ';
              pause.setAttribute('aria-label',status.paused?'계속 재생':'일시 정지');
              rate.textContent=status.rate+'×';
              rate.setAttribute('aria-label',status.rate===1?'절반 속도로 재생':'기본 속도로 재생');
            };
          }
        }`);
}
export const transportCSS=`
.bookDetail .demoBox{position:relative}
.castTransport{position:absolute;right:5px;top:5px;display:flex;gap:4px}
.castTransport button{min-width:32px;min-height:32px;padding:2px 5px;background:#07141cd9;border:1px solid #83bac066;color:#e0f6f9;font:700 14px system-ui;font-variant-numeric:tabular-nums;border-radius:5px}
.castTransport button:focus-visible,.castTransport button:active{color:var(--lime);outline:1px solid currentColor}
.castTransport button:disabled{opacity:.35}
`;
