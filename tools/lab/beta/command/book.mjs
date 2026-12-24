// One action line for the book, battle dock and press-and-hold. Tunable
// quantities stay in SkillCatalog.facts and FieldAbilities.skillFor.
export const briefs={
  C01:'적 한 기에 강한 일격',
  C03:'빈칸까지 직선 돌진',
  C04:'적을 뒤로 한 칸 밀기',
  C05:'이동 봉쇄 · 공격은 가능',
  C07:'받는 피해를 보호막으로 흡수',
  C08:'이번 라운드 공격력 증가',
  C09:'주변 8방향 빈칸으로 즉시 회피',
  FU01:'표식이 찍힌 적에게 추가 피해',
  FU02:'주변 아군과 트루퍼 피해 감소',
  FU03:'아군과 사거리가 겹친 적 타격 · 표식 시 ×1.5',
  FU04:'아군 속박 해제 후 한 칸 당겨 보호막 부여',
  FU05:'적 엘리트의 기본 공격과 경계를 2초간 무력화',
  SU01:'예고한 구역을 위성으로 폭격',
  SU02:'아군 엘리트를 베이스로 후송',
  FB01:'적을 내 쪽으로 한 칸 당기기',
  FB02:'잠시 후 폭발하는 폭탄 투척',
  FB03:'화물 탈취 또는 엘리트 사격 후 한 칸 후퇴',
  FB04:'위력만큼 적 보호막을 빼앗은 뒤 타격',
  FB05:'적을 따라가며 폭발 · 한 명만 맞으면 피해 절반',
  SB01:'최대 체력 12%를 소모해 공격력 증가',
  SB02:'적이 밟으면 폭발하는 지뢰 설치',
  FA01:'구역 안 아군을 매초 회복',
  FA02:'장벽으로 양쪽의 이동 차단',
  FA03:'속박과 표식 제거 후 회복 · 제압은 유지',
  FA04:'최대 체력 10%를 써서 부상자 최대 2기 회복',
  FA05:'첫 적을 3초 속박 · 준 피해만큼 회복',
  SA01:'준 피해의 절반만큼 내 체력 회복',
  SA02:'다른 아군 엘리트와 자리 교환',
  FM01:'깃발을 밟은 다른 아군 기사에게 계승',
  FM02:'기동 기록이나 깃발까지 직선 돌파 후 계승',
  FM03:'이번 라운드 아군 기사 한 기의 계승 속도 최대',
  FM04:'참격 후 다음 라운드에 기동 기록 · 계승 시 ×1.5',
  FM05:'주변 타격 후 후퇴 · 출발 칸에 계승 기회',
  SM01:'아군 보호막과 반격 1회 · 계승 시 보호막 ×1.5',
  SM02:'예고한 구역을 타격 · 중심 피해 ×1.5'
};

export function captions(s,one){
  s=one(s,'  const entries=new Map();',
    '  const entries=new Map(),briefs='+JSON.stringify(briefs)+';');
  return one(s,'entries.set(id,{rule,tuning});','rule.brief=briefs[id];entries.set(id,{rule,tuning});');
}

function actionPanel(s){
  const facts=SkillCatalog.facts(s),evade=s.effect==='evade';
  const labels={'시전 사거리':'사거리','효과 반경':'반경','출발 칸 반경':'출발 반경','예약 시전':'예약','방어 적용 전 피해':'피해','기본 보호막 흡수':'보호·반격',
    '보호막 흡수':'흡수','한 기당 회복':'회복/기','엘리트 사격':'사격','2명 이상일 때 피해':'다중 피해','타격 및 탈취 상한':'위력','구조 보호막':'보호막','받는 피해 증가':'피해 증가','받는 피해 감소':'피해 감소','공격력 증가':'공격 증가'};
  const value=(k,v)=>{
    if(k==='대상'&&['swap','oath','evac','rescue'].includes(s.effect))return '아군 엘리트';
    if(k==='시전 사거리'&&s.effect==='rescue')return '2~'+v;
    return v.replace('공격력 × ','공격력×');
  };
  const info=facts.filter(([k])=>!(k==='시전 사거리'&&s.target==='self')&&!(k==='실명'&&s.effect==='flash'))
    .map(([k,v])=>'<div><dt>'+esc(labels[k]||k)+'</dt><dd>'+esc(value(k,v))+'</dd></div>').join('');
  const notes=[s.description,SkillCatalog.conditions[s.effect],s.target!=='self'?'시야가 닿는 곳만 지정 가능':'',
    s.target==='enemy'||['burst','bomb','orbital','trap','bell'].includes(s.effect)?'아군 베이스에서 공격 시전 불가':''].filter(Boolean);
  const combo=s.chainText?'<div class="actionChain"><b>'+esc(s.chainName)+'</b> '+esc(s.chainText)+'</div>':'';
  return '<div class="actionTitle"><h2>'+icon(s.icon||'spark')+esc(s.name)+'</h2><small>'+esc(FactionRegistry.get(s.factionId)?.n||s.category)+'</small></div>'+
    '<p class="actionLine">'+esc(s.brief||s.description)+'</p><dl>'+info+'</dl>'+
    '<details class="actionMore"><summary><span>상세 규칙</span><small>'+(evade?'즉시 전용 · 예약 불가':'예약 · 즉시 시전')+'</small></summary>'+
    combo+notes.map(t=>'<p>'+esc(descriptionLines(t))+'</p>').join('')+'</details>';
}
export function pages(source,one){
  const start=source.indexOf('<article><small class="sectionCode">${esc(s.english)}');
  const stop=source.indexOf('</article>',start);
  if(start<0||stop<start)throw Error('Missing skill article');
  const original=source.slice(start,stop);
  source=one(source,original,'<article>${s.kind==="active"?actionPanel(s):`'+original.slice(9)+'`}');
  source=one(source,'  function detail(entry){',actionPanel.toString()+'\n  function detail(entry){');
  source=one(source,'data-skill-type="${s.kind}"','data-skill-type="${s.kind}" data-house="${esc(s.factionId)}"');
  source=one(source,'class="skillCard" data-skill-key','class="skillCard" data-house="${esc(s.factionId)}" data-skill-key');
  source=one(source,'desc.textContent=descriptionLines(s.description);','desc.textContent=s.brief||descriptionLines(s.description);');
  source=one(source,"(s.effect==='evade'?'액션 중 즉시 시전만 가능 · 예약 불가':'커맨드 예약 시전 · 액션 중 즉시 시전')+",
    "(s.effect==='evade'?'즉시 전용':'예약 · 즉시')+");
  return one(source,"tip.append(title,desc,facts);$('app').append(tip);",`tip.append(title,desc,facts);
    if(button.hasAttribute('data-skills')&&selection)tip.innerHTML=activeDescription(selection,s.id);
    $('app').append(tip);`);
}
export const bookCSS=`
#menuPanel [data-house=union]{--houseInk:#90d9ff}
#menuPanel [data-house=black_comet]{--houseInk:#ffab75}
#menuPanel [data-house=astra]{--houseInk:#85efc2}
#menuPanel [data-house=monarch]{--houseInk:#f3d499}
#menuPanel .skillCard>i,#menuPanel .actionTitle svg{color:var(--houseInk,var(--lime));background:linear-gradient(145deg,#274550,#0e222c);box-shadow:inset 0 0 0 1px #bddaff26;border-radius:5px}
#menuPanel .skillCard[data-unread]::after{background:var(--houseInk,var(--lime))}
#menuPanel .skillCard:active{border-color:var(--houseInk,var(--lime));background:#23404b}
#menuPanel .actionTitle,#menuPanel .actionMore summary{display:flex;align-items:center;justify-content:space-between;gap:5px}
#menuPanel .actionTitle h2{margin:0;line-height:1.15;font-size:clamp(17px,2.7vw,28px)}
#menuPanel .actionTitle svg{width:1.5em;height:1.5em;padding:.23em}
#menuPanel .actionTitle small,#menuPanel .actionMore small{color:var(--houseInk,var(--lime));font-size:clamp(11px,1.3vw,14px)}
#menuPanel .bookDetail .actionLine{margin:8px 0;line-height:1.45;color:#f4fafc;font-size:clamp(12px,1.53vw,17px);word-break:keep-all;text-wrap:pretty}
#menuPanel .bookDetail[data-skill-type=active] dl{grid-template-columns:repeat(2,minmax(0,1fr));margin:5px 0;gap:2px clamp(8px,1.45vw,20px);font-variant-numeric:tabular-nums}
#menuPanel .bookDetail[data-skill-type=active] dl>div{gap:2px;min-height:clamp(22px,5.5dvh,34px);line-height:1.25;word-break:keep-all}
#menuPanel .bookDetail[data-skill-type=active] :is(dt,dd){font-size:clamp(11px,1.36vw,15px)}
#menuPanel .actionMore{padding:0;margin:0;color:#c9dadd;font-size:clamp(12px,1.33vw,15px)}
#menuPanel .actionMore summary{cursor:pointer;min-height:33px;list-style:none}
.actionMore summary::-webkit-details-marker{display:none}
.actionMore summary span:after{content:' ＋'}
.actionMore[open] summary span:after{content:' －'}
#menuPanel .actionChain{padding:.55em .7em;border-left:2px solid var(--houseInk);background:#182f3b;line-height:1.55;word-break:keep-all}
#menuPanel .actionChain b{color:var(--houseInk);margin-right:4px}
#menuPanel .actionMore p{margin:5px 0;word-break:keep-all;font-size:inherit}
#menuPanel .bookDetail[data-skill-type=active] .demoBox{border-color:#647e87;box-shadow:0 5px 20px #010c1733}
#menuPanel .bookDetail[data-skill-type=active] output{color:var(--houseInk,#e0edf0);font-size:clamp(11px,1.4vw,15px);min-height:2.8em}
@media(orientation:landscape) and (max-height:420px){
 #menuPanel .bookTrail{margin-block:3px 6px}
 #menuPanel .bookDetail .demoBox iframe{height:clamp(128px,calc(100dvh - 174px),230px)}
 #menuPanel .bookDetail .demoBox output{min-height:2.4em;padding:4px}
 #menuPanel .bookDetail[data-skill-type=active] dl>div{min-height:19px;padding:2px 0}
}
`;
