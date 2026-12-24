// Used by token inspection, tap-to-read on unavailable skills and battle hold.
// Keep the live status out of static token sheets (which have no order queue).
function activeDescription(u,id){
  const s=FieldAbilities.skillFor(u,id);
  if(!s)return '';
  const live=u.live&&state?.captains?.includes(u);
  const status=live?FieldAbilities.status(u,id,!u.side&&state.phase==='command'):null;
  const note=status&&commandSkillState(u,id,status);
  const bonus={mark:'피해 +',cover:'피해 −',boost:'공격력 +',overdrive:'공격력 +'}[s.effect];
  const delayed=['flash','fuse','orbital','bomb','bell'].includes(s.effect);
  const stats=[
    s.range?'사거리 '+(s.effect==='rescue'?'2~':'')+s.range:'',s.radius?'반경 '+s.radius:'',
    s.power?(bonus?bonus+Number((s.power*100).toFixed(2))+'%':'공격력 ×'+s.power):'',
    s.duration?(delayed?'발동 ':'')+s.duration+(s.durationUnit==='turn'?'턴':'초'):'',
    '재사용 '+s.cooldownRounds+'R'
  ].filter(Boolean).map(v=>'<span>'+v+'</span>').join('');
  const label=note||(s.effect==='evade'?'액션 전용':s.category);
  return '<div class="battleSkill"><div><b>'+s.name+'</b><span>'+(label||'')+'</span></div>'+
    '<p>'+(s.brief||s.description)+'</p><small>'+stats+'</small></div>';
}

function commandSkillState(u,id,status){
  const name=status.name;
  if(name==='COOLDOWN')return status.remaining?status.remaining+'R 후 사용':'액션 대기';
  if(u.side)return '적군';
  if(name==='QUEUED')return FieldAbilities.skillFor(u,id)?.target==='self'?'예약됨 · 탭해 취소':'끌어 변경 · 탭 취소';
  if(name==='CASTING')return '시전 중';
  if(name==='BASE LOCKED')return '베이스 밖에서 사용';
  if(name==='PHASE LOCKED'){
    if(id==='C09'&&state.phase!=='action')return '액션 전용';
    if(RolePassives.suppressed(u))return '제압 중';
    if(SeasonActives.current(u,'bind'))return '속박 중';
    return '사용 대기';
  }
  if(name==='READY')return state.phase==='command'?'탭·끌어 예약':'탭·끌어 시전';
  return '';
}

function skillAimLabel(s){
  const target={
    evade:'주변 빈칸',dash:'직선 빈칸',breakthrough:'기동 기록 또는 깃발',
    oath:'호위할 아군',swap:'교대할 아군',evac:'후송할 아군',relay:'다른 아군 기사',
    crossfire:'사거리 겹친 적',bloom:'정화할 아군',pull:'끌어올 적',push:'밀어낼 적'
  }[s.effect]||{tile:'빈칸',enemy:'적',ally:'아군',area:'중심 칸'}[s.target]||'대상';
  return s.name+' · '+target+' 선택';
}

export function polishDock(s,one){
  const previous=s.match(/function activeDescription\(u,id\)\{[\s\S]*?\n\}(?=\nfunction passiveRows\()/)?.[0];
  if(!previous)throw Error('Missing captain tooltip');
  s=one(s,previous,[commandSkillState,activeDescription,skillAimLabel].join('\n'));
  // Stay readable even when a busy battlefield delays the second frame.
  s=one(s,'Feedback.play(box,[{opacity:.08},{opacity:1}],120)',
    "Feedback.play(box,[{opacity:.82,translate:'0 3px'},{opacity:1,translate:'0 0'}],120)");
  s=one(s,'if(health.textContent!==hp)health.textContent=hp;',`if(health.textContent!==hp){
    health.textContent=hp;
    health.style.setProperty('--vital',Math.max(0,Math.min(100,cp.curhp*100/cp.hp))+'%');
    health.classList.toggle('wounded',cp.curhp<=cp.hp*.25);
  }`);
  s=one(s,"modal.classList.add('eliteDock');","modal.classList.add('eliteDock');modal.classList.toggle('enemyDock',!!cp.side);");
  s=one(s,'if(badge.textContent!==remaining)badge.textContent=remaining;',`if(badge.textContent!==remaining)badge.textContent=remaining;
    const note=commandSkillState(cp,btn.dataset.skills,s);
    if(btn.getAttribute('aria-description')!==note){
      btn.setAttribute('aria-description',note);
      btn.title=note;
    }`);
  s=one(s,'const key=[eliteInfo,cp.curhp','const key=[eliteInfo,state.phase,state.round,eliteAnchor?.dataset.status,cp.curhp');
  s=one(s,"(s.name||s.id)+' · 취소 ×'",'skillAimLabel(s)');
  s=one(s,"'이동할 칸 선택　×':'적 · 빈칸 · 암석 · 캐리어 선택　×'","'이동할 칸 선택　×':'공격할 대상 또는 칸 선택　×'");
  s=one(s,"$('aimCancel').dataset.skill=id;","delete $('aimCancel').dataset.forecast;$('aimCancel').dataset.skill=id;");
  s=one(s,"$('aimCancel').onclick=()=>{",`$('aimCancel').setAttribute('aria-description','조준 취소');
$('aimCancel').onclick=()=>{`);
  return one(s,"' 예약 취소 — 대상을 다시 선택하세요'","' 예약 취소'");
}

export const dockCss=`
#modal.open.eliteDock{
  --side:#8ce7cd;
  background:linear-gradient(165deg,#193940f7,#081c26f9 52%,#0b242ff7);
  border:1px solid #69999499;border-top-color:#9bd0c7bb;border-radius:9px;
  box-shadow:0 4px 15px #05141db0,inset 0 1px #ceeae516;
  padding:5px 7px;gap:5px
}
#modal.open.eliteDock.enemyDock{--side:#ffb49d;border-top-color:#d79580}
#modal.open.eliteDock .commandPortrait img{border-radius:5px;box-shadow:0 0 0 1px #7faba679}
#modal.open.eliteDock .commandName{flex-shrink:1;margin-right:1px;padding-right:7px;min-width:0}
#modal.open.eliteDock .commandName small:first-child{color:var(--side);font-weight:700}
#modal.open.eliteDock .commandName strong{color:#f5fffc;line-height:1.2}
#modal.open.eliteDock [data-health]{font-variant-numeric:tabular-nums;color:#d8e7e4}
#modal.open.eliteDock [data-health]::after{
  content:'';display:block;margin-top:2px;height:2px;border-radius:2px;
  background:linear-gradient(90deg,var(--side) var(--vital),#30454c var(--vital))
}
#modal.open.eliteDock .commandName [data-health].wounded{--side:#ff997a;color:#ffc2a4}
#modal.open.eliteDock .commandActions{gap:clamp(2px,.45vw,6px)}
#modal.open.eliteDock .commandActions>button{
  min-width:42px;min-height:45px;gap:4px;padding:5px 6px;border-radius:5px;font-size:clamp(12px,1vw,14px)
}
#modal.open.eliteDock .commandActions svg{width:18px;height:18px}
#modal.open.eliteDock .commandActions [data-info-elite]{min-width:36px;color:#b2caca}
#modal.open.eliteDock .commandActions [data-mode]{
  border:0;background:linear-gradient(#a2bec518,#94acb708);box-shadow:inset 0 1px #c5e7ea18
}
#modal.open.eliteDock .commandActions [data-skills]{
  color:#a9c5c9;background:#071b2677;box-shadow:inset 0 0 0 1px #c5e7ea18
}
#modal.open.eliteDock [data-skills][data-status=READY]{
  background:linear-gradient(#265159,#13353f);box-shadow:inset 0 0 0 1px #7cd8d65c,inset 0 2px #cafff31a;
  color:#e7fffa
}
#modal.open.eliteDock [data-skills][data-status=READY] svg{color:#97f4e5}
#modal.open.eliteDock [data-skills][data-status=COOLDOWN] i{width:19px;height:19px;isolation:isolate}
#modal.open.eliteDock [data-skills][data-status=COOLDOWN] svg{visibility:hidden}
#modal.open.eliteDock [data-skills][data-status=COOLDOWN] i::before{
  inset:-1px;background:radial-gradient(closest-side,#0b1d29 78%,transparent 81%),conic-gradient(#ffc989 var(--charge),#395665 0)
}
#modal.open.eliteDock [data-skills][data-status=COOLDOWN] em{color:#ffda9c;font:800 12px/1 system-ui}
#modal.open.eliteDock .commandActions>button:is([data-order],[aria-pressed=true],[aria-expanded=true],[data-status=QUEUED],[data-status=CASTING]){
  background:linear-gradient(#394d36,#1d3833);box-shadow:inset 0 0 0 1px #b2da7b99;color:var(--lime)
}
#modal.open.eliteDock .commandActions [data-order]::after{
  top:-3px;right:-1px;height:14px;min-width:14px;line-height:14px;font-size:11px;box-shadow:0 1px 3px #00151a
}
#modal.open.eliteDock .commandActions>button:focus-visible,#app #aimCancel:focus-visible{outline:2px solid var(--lime);outline-offset:1px}
#app :is(#elitePopover,#heldSkillTip):has(.battleSkill){
  border:1px solid #73bcb58a;border-top-color:#8fd9ce;background:linear-gradient(155deg,#16353efa,#081c26fa);
  border-radius:7px;max-width:min(306px,90vw);min-width:min(210px,90vw);padding:9px 11px;box-shadow:0 4px 16px #061a2480
}
#app .battleSkill>div{display:flex;align-items:center;justify-content:space-between;gap:16px}
#app .battleSkill>div b{font-size:14px;color:#f5fff9}
#app .battleSkill>div span{font-size:11px;font-weight:700;color:var(--lime)}
#app .battleSkill p{font-size:12px;line-height:1.4;margin:4px 0 5px;color:#dbedeb;word-break:keep-all}
#app .battleSkill small{display:flex;gap:4px 0;flex-wrap:wrap;color:#ffda9b;font-size:11px;line-height:1.25;font-weight:600}
#app .battleSkill small span{white-space:nowrap}
#app .battleSkill small span+span:before{content:'·';padding:0 5px;color:#92b3b5}
#app #aimCancel{
  border:1px solid #92d4ca;background:linear-gradient(115deg,#1b4047f7,#081d29f7);
  min-height:37px;box-shadow:0 3px 12px #05141da0;line-height:1.2
}
#app #aimCancel[data-skill]::after{
  content:'취소 ×';margin-left:11px;padding-left:10px;border-left:1px solid #87b7b48c;color:#f4fffa;white-space:nowrap
}
#modal.open.eliteDock .commandActions [data-skills]{touch-action:none}
#app #aimCancel[data-skill]{max-width:calc(100vw - 158px);width:max-content;word-break:keep-all;text-wrap:balance;font-size:clamp(11px,1.44vw,14px)}
#app #aimCancel[data-skill][data-forecast=valid]{color:#e4ffb8;border-color:#bcf58d}
#app #aimCancel[data-skill][data-forecast=combo]{color:#ffecab;border-color:#efca72;background:linear-gradient(110deg,#473c25fa,#142d38fa)}
#app #aimCancel[data-drag]::after{content:'여기에 놓아 취소'}
#app #aimCancel[data-drag=edit]::after{content:'놓아 취소'}
@media(max-width:660px){
  #app #aimCancel[data-skill]{padding:6px 8px;max-width:calc(100vw - 144px)}
  #app #aimCancel[data-drag]::after{content:'취소 ×';margin-left:5px;padding-left:5px}
}
@media(max-width:850px){
  #modal.open.eliteDock .commandActions>button{min-width:40px;font-size:12px;padding-inline:5px}
  #modal.open.eliteDock .commandActions [data-info-elite]{min-width:34px}
  #modal.open.eliteDock .commandName{max-width:95px}
}
@media(max-width:680px){
  #modal.open.eliteDock{padding:4px;gap:3px}
  #modal.open.eliteDock .commandActions{gap:2px}
  #modal.open.eliteDock .commandActions>button{min-width:36px;font-size:11px;padding-inline:3px}
  #modal.open.eliteDock .commandActions [data-info-elite]{min-width:30px}
  #modal.open.eliteDock .commandName{max-width:79px;padding-right:4px}
  #modal.open.eliteDock .commandActions svg{width:16px;height:16px}
}
@media(max-width:550px){
  #modal.open.eliteDock .commandActions>button{min-width:32px;font-size:10px;padding-inline:2px}
  #modal.open.eliteDock .commandActions{flex-wrap:wrap;justify-content:center}
  #modal.open.eliteDock .commandName{min-width:53px}
}
@media(prefers-reduced-motion:no-preference){
  html:not(.reduceFx) #app :is(#aimCancel:not([hidden]),#heldSkillTip:has(.battleSkill)){animation:commandReveal .15s ease-out}
  html:not(.reduceFx) #modal.eliteDock [data-order]::after{animation:commandReveal .17s ease-out}
  html:not(.reduceFx) #app :is(.eliteDock button,.drawerActions button,#aimCancel,.handToken){transition:filter .11s ease,scale .11s ease}
  html:not(.reduceFx) #app :is(.eliteDock button,.drawerActions button,#aimCancel,.handToken):enabled:active{scale:.965}
}
#app :is(.eliteDock button,.drawerActions button,#aimCancel,.handToken):enabled:active{filter:brightness(1.25)}
@keyframes commandReveal{from{opacity:.3;translate:0 3px}to{opacity:1;translate:0 0}}
`;
