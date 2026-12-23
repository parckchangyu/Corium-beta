import {dockCss} from './dock.mjs';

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
    if(line)line.textContent=picking?'교환할 토큰 선택':'끌어서 출격 · 탭하면 상세';
    for(const b of tray.querySelectorAll('[data-deploy]')){
      b.dataset.deployLabel??=b.getAttribute('aria-label');
      b.setAttribute('aria-label',picking?unitById(b.dataset.deploy).name+' 교환':b.dataset.deployLabel);
      b.setAttribute('aria-haspopup',picking?'false':'dialog');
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
      else if(s.effect==='sap')rejectAction(cp.curhp<=cp.hp*.10?'체력 10% 초과 필요':'2칸 내 부상 아군 없음');
      else if(s.effect==='overdrive')rejectAction('체력 12% 초과 필요');
      else rejectAction('지금은 시전 불가')`);
  s=one(s,'토큰을 출격 칸으로 끌기 <span>·</span> 탭하면 상세 보기','끌어서 출격 · 탭하면 상세');
  s=one(s,"$('shuffleBtn').textContent=","$('shuffleBtn').setAttribute('aria-label','손패 전체 교체, '+CFG.tokenSwapCost+' 코리움');\n  $('shuffleBtn').textContent=");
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
${dockCss}
#drawer .drawerActions #openingSwap:not([hidden]){background:#c9f38e;color:#10271c;font-weight:800;box-shadow:inset 0 1px 0 #f4ffdc,0 2px 7px #06140bbb;border:1px solid #e2ffbc;min-height:32px;padding:4px 10px;white-space:nowrap}
#drawer .drawerActions #openingSwap[hidden],#drawer.pickingOpening :is(#shuffleBtn,#manifestBtn){display:none}
#drawer.pickingOpening .handToken{filter:drop-shadow(0 0 6px #c7ff7780);cursor:pointer}
#drawer.pickingOpening .handToken:focus-visible{outline:2px solid #e3ffb3}
#drawer .drawerActions{gap:6px}
#drawer .drawerActions button{min-height:33px;border-radius:8px;box-shadow:inset 0 0 0 1px #adcec13d;background:linear-gradient(#183842ee,#081e26ef)}
#drawer .drawerActions #drawerClose{width:34px;border-radius:50%}
#drawer .drawerActions #openingSwap[aria-pressed=true]{color:#e1f7ff;background:#17383e;border-color:#9bdad6}
#drawer #tags .handCaption{font-size:clamp(11px,3dvh,15px);padding-top:5px;color:#fff8e6}
#drawer #tags .handCost{font-size:1em;color:#f3d4ff;font-weight:800}
#drawer .handInstruction{letter-spacing:.02em;color:#cfe1df;padding-top:4px}
#drawer.pickingOpening .handInstruction{color:#ddffaf;font-weight:800}
#drawer.pickingOpening .handToken .tokenFront{opacity:1}
@media(prefers-reduced-motion:no-preference){
  html:not(.reduceFx) #drawer .inHand{animation-name:handDeal}
  html:not(.reduceFx) #drawer.pickingOpening .handToken{animation:commandReveal .16s ease-out}
}
@keyframes handDeal{from{opacity:.78;translate:0 6px}to{opacity:1;translate:0 0}}
@media(max-width:740px){#drawer .drawerActions{gap:4px}#drawer .drawerActions button:not(#drawerClose){font-size:11px;white-space:nowrap;padding-inline:6px}}
`;
