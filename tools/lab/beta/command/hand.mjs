import {dockCss} from './dock.mjs';

function syncHandButton(){
  const btn=$('shuffleBtn'),cost=handPrice();
  const label='손패 교환 · '+(cost?'◆'+cost:'무료');
  if(btn.textContent!==label){
    btn.textContent=label;
    btn.setAttribute('aria-label','손패 전체 교환, '+(cost?cost+' 코리움':'무료'));
    btn.dataset.free=String(cost===0);
  }
  btn.disabled=!handEligible();
}

export function handUI(s,one){
  s=one(s,"if(FieldAbilities.playerSkill(0,cp,cp,id))finishTargeting(cp)",
    `if(FieldAbilities.playerSkill(0,cp,cp,id))finishTargeting(cp);
      else if(s.effect==='sap')rejectAction(cp.curhp<=cp.hp*.10?'체력 10% 초과 필요':'2칸 내 부상 아군 없음');
      else if(s.effect==='overdrive')rejectAction('체력 12% 초과 필요');
      else rejectAction('지금은 시전 불가')`);
  s=one(s,'토큰을 출격 칸으로 끌기 <span>·</span> 탭하면 상세 보기','끌어서 출격 · 탭하면 상세');
  s=one(s,'function renderDrawer(){',syncHandButton.toString()+'\nfunction renderDrawer(){');
  const disabled="$('shuffleBtn').disabled=!canManageField()||!state.hand.length||state.corium[0]<CFG.tokenSwapCost;";
  s=one(s,"$('shuffleBtn').textContent='토큰 교체 · ◆'+CFG.tokenSwapCost;\n  "+disabled,'syncHandButton();');
  s=one(s,'if(drawer)'+disabled,'if(drawer)syncHandButton();');
  s=one(s,"!(c.side&&c.effect==='trap')","!(c.side&&(c.effect==='trap'||c.effect==='snare'&&c.phase!=='impact'))");
  s=one(s,"    const inherited=u.faction==='monarch'?",`    const lead=CoriumLead.active(u);
    if(lead)out.push({id:'lead',name:lead[0],icon:'crown',detail:lead[1]+' · '+state.commanders[u.side].leadUntil+'R까지'});
    const inherited=u.faction==='monarch'?`);
  s=one(s,'    const s=special(u);\n    return `<strong>',"    const s=special(u),lead=CoriumLead.describe(u.id);\n    return '<strong>'+lead.name+'</strong><p>'+lead.text+'</p>'+`<strong>");
  return s;
}
export const handCss=`
${dockCss}
#drawer .drawerActions{gap:6px}
#drawer .drawerActions #shuffleBtn[data-free=true]:enabled{color:#d9fb9c;box-shadow:inset 0 0 0 1px #c9f38e9e}
#drawer .drawerActions button{min-height:33px;border-radius:8px;box-shadow:inset 0 0 0 1px #adcec13d;background:linear-gradient(#183842ee,#081e26ef)}
#drawer .drawerActions #drawerClose{width:34px;border-radius:50%}
#drawer #tags .handCaption{font-size:clamp(11px,3dvh,15px);padding-top:5px;color:#fff8e6}
#drawer #tags .handCost{font-size:1em;color:#f3d4ff;font-weight:800}
#drawer .handInstruction{letter-spacing:.02em;color:#cfe1df;padding-top:4px}
@media(prefers-reduced-motion:no-preference){
  html:not(.reduceFx) #drawer .inHand{animation-name:handDeal}
}
@keyframes handDeal{from{opacity:.78;translate:0 6px}to{opacity:1;translate:0 0}}
@media(max-width:740px){#drawer .drawerActions{gap:4px}#drawer .drawerActions button:not(#drawerClose){font-size:11px;white-space:nowrap;padding-inline:6px}}
`;
