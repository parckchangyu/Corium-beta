// Commands have their own controls: no skill reservation or drag-to-aim.
const ActionDock786=(()=>{
  function buttons(u){
    if(u.side||state.phase!=='action')return '';
    return [['evade','긴급 회피','skill-C09'],['pursue','추격','pursue786']]
      .map(([key,label,symbol])=>'<button type="button" data-action-command="'+key+'" aria-label="'+label+'">'+
        CaptainHUD.dial(symbol,'commandRemaining')+'<span>'+label+'</span></button>').join('');
  }
  function sync(u,panel){
    for(const b of panel.querySelectorAll('[data-action-command]')){
      const evade=b.dataset.actionCommand==='evade';
      const status=evade?FieldAbilities.status(u,'C09'):null;
      const left=evade?(status.remaining||0):pursuitLeft786(u);
      const ready=evade?status.name==='READY':canPursue786(u);
      const label=left?left+'라운드 후 사용':evade?commandSkillState(u,'C09',status):
        ready?'공격하던 적 추격 · 재사용 3라운드':
        !u.autoShotsLeft?'공격 소진':!u.autoMoveLeft?'이동력 소진':
        !pursuitTarget786(u)?'추격할 대상 없음':'지금은 이동 불가';
      const next=left?'COOLDOWN':ready?'READY':'LOCKED';
      if(b.dataset.status!==next)b.dataset.status=next;
      b.disabled=!ready;
      if(b.title!==label){b.title=label;b.setAttribute('aria-description',label)}
      const em=b.querySelector('em'),n=left?String(left):'';
      if(em.textContent!==n)em.textContent=n;
      if(em.hidden!==!left)em.hidden=!left;
      if(left)b.style.setProperty('--charge',120*(3-left)+'deg');
      b.classList.toggle('pursuing',!evade&&!!u.chase786&&u.autoShotsLeft>0);
    }
  }
  function bind(panel){
    for(const button of panel.querySelectorAll('[data-action-command]')){
      button.onclick=()=>{
        const u=selection;
        if(!u?.live||u.side||popup!=='captain'||state.phase!=='action'||!canManageField()||button.disabled)return;
        closeEliteInfo();
        if(button.dataset.actionCommand==='evade')return instantTap(u,button,'C09');
        if(!pursue786(u)){sync(u,panel);return}
        if(state.matchMode!=='friend')finishTargeting(u);
      };
    }
  }
  return {buttons,sync,bind};
})();
