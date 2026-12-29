export async function installClock(patch,one){
  // A study worker can fast-forward offline simulation. Neither human
  // client nor the authoritative friend room can compress its command phase.
  const branch=/    else if\(state.ready\[0\]&&state.ready\[1\]&&!state.settlingCommand\)\{[\s\S]*?\n    \}/;
  await patch('territos/battle-v15.js',s=>one(s,s.match(branch)[0],'')
    .replace("$('readyBtn').disabled=false;",'')
    .replace(/\$\('readyBtn'\).onclick=.*?;updateHUD\(\)\};/,''));
  await patch('campaign-study.js',s=>one(s,'else if(state.ready[0]&&state.ready[1]&&!state.settlingCommand)',"else if(state.matchMode!=='friend'&&state.ready[0]&&state.ready[1]&&!state.settlingCommand)"));
  await patch('index.html',s=>one(s,'<button id="readyBtn" class="ready">준비 완료</button>',''));
  await patch('territos/v17/tactics.js',s=>s.replace(/  \$\('readyBtn'\).textContent=.*\n  \$\('readyBtn'\).disabled=!readyEnabled;/,'  '));
  await patch('territos/v17/expedition.js',s=>s.replace("['준비 완료','양쪽이 준비를 마치거나 시간이 다 되면 명령이 확정됩니다.']", "['명령 시간','30초 동안 명령을 수정할 수 있습니다. 시간이 끝나면 양쪽이 동시에 행동합니다.']").replaceAll('준비 완료 전에','커맨드 중에'));
  await patch('beta-portal.js',s=>{
    // The untimed tutorial pauses for each explanation. Its next button
    // advances the demonstration to the action boundary, never a live match.
    s=s.replace(/  const ready=\(\)=>tap\('준비 완료를 누르세요'.*/, "  const ready=()=>({demoAction:true,title:'30초 후 동시 행동',text:'시간이 끝날 때까지 명령을 바꿀 수 있어요',next:'시범 보기'});")
      .replace(/  const ready=\(\)=>\(\{title:'준비 완료를 누르세요'.*\n.*#readyBtn.*/, "  const ready=()=>({demoAction:true,title:'동시 행동',text:'30초가 지나면 양쪽이 동시에 움직여요',enter:hidePanels,next:'시범 보기'});")
      .replace(/  const ready=text=>\(\{title:'준비 완료를 누르세요'.*/, "  const ready=text=>({demoAction:true,title:'액션 미리보기',text,next:'시범 보기'});")
      .replace("slot<0?'ready':'unit'","slot<0?'':'unit'").replace("next==='ready'?$('readyBtn'):",'')
      .replaceAll('준비 완료 전에','커맨드 중에').replace("['준비 완료',()=>true]","['작전 시작',()=>true]")
      .replace("(scene.ready[1]?'상대 준비 완료':'상대 준비 중')","'명령 입력 중'")
      .replace("#readyBtn,#pauseBtn","#pauseBtn").replace(/    if\(button.id==='readyBtn'.*\n/,'');
    return one(s,'    go(s.index+1);\n  }\n  const value=',`    if(item.demoAction&&state.phase==='command'){
      hidePanels();
      for(let i=0;i<=CFG.command/BATTLE_STEP&&state.phase==='command';i++)tick(BATTLE_STEP);
    }
    go(s.index+1);
  }
  const value=`);
  });
  await patch('beta-portal.css',s=>s+`
#app #modal.open.actionDock:is(.eliteDock,.carrierDock){
  left:50%;right:auto;margin-inline:0;
  bottom:max(8px,env(safe-area-inset-bottom,0px));
  max-width:calc(100% - 2 * max(8px,env(safe-area-inset-left,0px),env(safe-area-inset-right,0px)));
  transform:translateX(-50%)
}
#app #modal.open.actionDock.eliteDock{
  transform-origin:50% 100%;transform:translateX(-50%) scale(var(--elite-ui-scale,1))
}
`);
}
