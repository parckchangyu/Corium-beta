function configureHand(){
  const tray=$('drawer'),btn=document.createElement('button');
  btn.type='button';btn.id='openingSwap';btn.hidden=true;
  $('shuffleBtn').before(btn);
  btn.onclick=()=>{
    if(!CoriumLead.available())return;
    cancelTokenGesture();
    const picking=tray.classList.toggle('pickingOpening');
    btn.setAttribute('aria-pressed',String(picking));
    btn.textContent=picking?'취소':'1장 무료 교환';
    const line=tray.querySelector('.handInstruction');
    if(line)line.textContent=picking?'돌려보낼 토큰을 선택하세요':'토큰을 출격 칸으로 끌기 · 탭하면 상세 보기';
    for(const b of tray.querySelectorAll('[data-deploy]')){
      b.setAttribute('aria-label',unitById(b.dataset.deploy).name+(picking?' 교환':' 상세 보기'));
    }
    uiSound('open');
  };
  function reset(){
    tray.classList.remove('pickingOpening');
    btn.hidden=!drawer||!CoriumLead.available();
    btn.setAttribute('aria-pressed','false');
    btn.textContent='1장 무료 교환';
  }
  function choose(b){
    if(!tray.classList.contains('pickingOpening'))return false;
    const id=b.dataset.deploy,index=state.hand.indexOf(id);
    if(CoriumLead.exchange(id)){
      const next=state.hand[index];renderDrawer();updateHUD();
      uiSound(FactionRegistry.get(state.teams[0]).audio.flip);
      toast(unitById(id).name+' → '+unitById(next).name);
      const card=tray.querySelector('[data-deploy="'+next+'"]');
      if(card)Feedback.play(card,[{transform:'perspective(480px) rotateY(-78deg)',opacity:.4},{transform:'perspective(480px) rotateY(0)',opacity:1}],270);
    }else renderDrawer();
    return true;
  }
  return {reset,choose,stale:()=>btn.hidden===CoriumLead.available()};
}

export function handUI(s,one){
  s=one(s,"if(FieldAbilities.playerSkill(0,cp,cp,id))finishTargeting(cp)",
    `if(FieldAbilities.playerSkill(0,cp,cp,id))finishTargeting(cp);
      else if(s.effect==='sap')rejectAction(cp.curhp<=cp.hp*.10?'체력이 10%보다 많아야 합니다':'두 칸 안에 부상당한 다른 아군이 필요합니다');
      else if(s.effect==='overdrive')rejectAction('체력이 12%보다 많아야 합니다');
      else rejectAction('지금은 시전할 수 없습니다')`);
  s=one(s,'function renderDrawer(){','const OpeningHand=('+configureHand.toString()+')();\nfunction renderDrawer(){\n  OpeningHand.reset();');
  s=one(s,'if(drawer&&!tokenGesture){','if(drawer&&!tokenGesture){\n        if(OpeningHand.choose(b))return;');
  s=one(s,'if(!e.isPrimary||e.button!==0||tokenGesture)return;',"if(tray.classList.contains('pickingOpening')||!e.isPrimary||e.button!==0||tokenGesture)return;");
  s=one(s,"if(drawer)$('shuffleBtn').disabled=","if(drawer&&OpeningHand.stale())renderDrawer();\n  if(drawer)$('shuffleBtn').disabled=");
  s=one(s,"!(c.side&&c.effect==='trap')","!(c.side&&(c.effect==='trap'||c.effect==='snare'&&c.phase!=='impact'))");
  s=one(s,"    const inherited=u.faction==='monarch'?",`    const lead=CoriumLead.active(u);
    if(lead)out.push({id:'lead',name:lead[0],icon:'crown',detail:lead[1]+' · '+state.commanders[u.side].leadUntil+'R까지'});
    const inherited=u.faction==='monarch'?`);
  s=one(s,'    const s=special(u);\n    return `<strong>',"    const s=special(u),lead=CoriumLead.describe(u.id);\n    return '<strong>'+lead.name+'</strong><p>'+lead.text+'</p>'+`<strong>");
  return s;
}
export const handCss=`
#drawer .drawerActions #openingSwap:not([hidden]){background:#c9f38e;color:#10271c;font-weight:800;box-shadow:inset 0 1px 0 #f4ffdc,0 2px 7px #06140bbb;border:1px solid #e2ffbc;min-height:32px;padding:4px 10px;white-space:nowrap}
#drawer .drawerActions #openingSwap[hidden],#drawer.pickingOpening :is(#shuffleBtn,#manifestBtn){display:none}
#drawer.pickingOpening .handToken{filter:drop-shadow(0 0 6px #c7ff7780);cursor:pointer}
#drawer.pickingOpening .handInstruction{color:#d4ffa5;font-weight:800}
#drawer.pickingOpening .handToken:focus-visible{outline:2px solid #e3ffb3}
@media(max-width:740px){#drawer .drawerActions{gap:4px}#drawer .drawerActions button:not(#drawerClose){font-size:11px;white-space:nowrap;padding-inline:6px}}
`;
