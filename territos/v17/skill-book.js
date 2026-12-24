const SkillBook=(()=>{
  const filters={kind:'passive',category:'',query:'',faction:'',role:'',effect:''};
  let selected=null,listScroll=0,returnTo=null,sourceUnit=null,showAll=false;
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const data=()=>[...SkillCatalog.entries(),...SkillCatalog.ultimates()];
  const key=s=>s.kind+'/'+s.id;
  const get=id=>data().find(s=>key(s)===id);
  const own=u=>usableRoster(u.faction).includes(u.id);
  const origin=s=>[s.category,FactionRegistry.get(s.factionId)?.n,s.role].filter(Boolean).join(' · ');
  const readKey=()=> 'corium-skill-revisions-'+new URL(document.baseURI).pathname+'/'+(activeProfile||'guest');
  function readings(){try{return JSON.parse(localStorage.getItem(readKey()))||{}}catch{return {}}}
  function mark(s){if(!s.revision)return;try{const read=readings();read[key(s)]=s.revision;localStorage.setItem(readKey(),JSON.stringify(read))}catch{}}
  function rows(){
    const pool=SkillCatalog.filter(data(),filters),read=readings();
    $('skillTotal').textContent=pool.length+'개';
    const groups=new Map(SkillCatalog.categories[filters.kind].map(category=>[category,[]]));
    for(const skill of pool){
      if(!groups.has(skill.category))groups.set(skill.category,[]);
      groups.get(skill.category).push(skill);
    }
    const card=s=>{
      const unread=s.revision&&read[key(s)]!==s.revision;
      return `<button class="skillCard" data-house="${esc(s.factionId)}" data-skill-key="${esc(key(s))}"${unread?' data-unread':''} aria-label="${esc(s.name+(unread?' · 새 변경사항':''))}"><i aria-hidden="true">${icon(s.icon||'spark')}</i><b>${esc(s.name)}</b></button>`;
    };
    $('skillRows').innerHTML=[...groups].filter(([,skills])=>skills.length).map(([category,skills])=>
      `<section class="skillGroup" aria-label="${esc(category)}"><h3>${esc(category)}</h3><div class="skillGroupCards">${skills.map(card).join('')}</div></section>`
    ).join('')||'<div class="clearSearch">검색 결과가 없어요 <button type="button" data-reset-book>조건 해제</button></div>';
    $('skillRows').onclick=e=>{
      if(e.target.closest('[data-reset-book]')){
        Object.assign(filters,{category:'',query:'',faction:'',role:'',effect:''});
        render();$('skillSearch').focus({preventScroll:true});return;
      }
      const b=e.target.closest('[data-skill-key]');if(!b)return;listScroll=pane.scrollTop;open(b.dataset.skillKey)};
  }
  function open(id,back=null,unit=null,all=false){const s=get(id);if(!s)return;sourceUnit=unit;showAll=all;selected=id;returnTo=back;mark(s);uiSound('open');showMenu('skills')}
  function listBack(){const back=returnTo;returnTo=null;sourceUnit=null;selected=null;if(back){back();return}render();pane.scrollTop=listScroll}
  function links(u){
    const box=$('eliteSkillLinks'),assigned=SkillCatalog.unitSkills(u);
    const published=new Map(data().filter(s=>s.holders.some(h=>h.id===u.id)).map(s=>[key(s),s]));
    const group=kind=>assigned[kind].map(s=>published.get(kind+'/'+s.id)).filter(Boolean);
    const passive=group('passive'),active=group('active'),skills=[...passive,...active];
    const counts=$('eliteSkillCount');
    if(counts)counts.textContent=`패시브 ${passive.length} · 액티브 ${active.length}`;
    box.innerHTML=skills.map(s=>`<button type="button" class="eliteSkillIcon ${s.kind}" data-category="${esc(s.category)}" data-skill-key="${esc(key(s))}" aria-label="${esc(s.name)} · ${s.kind==='active'?'액티브':'패시브'} 스킬" title="${esc(s.category)} · ${esc(s.name)}"><i aria-hidden="true">${icon(s.icon||'spark')}</i><b>${esc(s.name)}</b></button>`).join('')||'<small>보유 스킬 없음</small>';
    box.onclick=e=>{const b=e.target.closest('[data-skill-key]');if(b)open(b.dataset.skillKey,Expedition.rememberElite(),u.id)};
  }
function actionPanel(s){
  const facts=SkillCatalog.facts(s),autoCast=FieldAbilities.isAutomatic(s.id);
  const labels={'시전 사거리':'사거리','효과 반경':'반경','출발 칸 반경':'출발 반경','예약 시전':'예약','방어 적용 전 피해':'피해','기본 보호막 흡수':'보호·반격',
    '보호막 흡수':'흡수','한 기당 회복':'회복/기','엘리트 사격':'사격','2명 이상일 때 피해':'다중 피해','타격 및 탈취 상한':'위력','구조 보호막':'보호막','받는 피해 증가':'피해 증가','받는 피해 감소':'피해 감소','공격력 증가':'공격 증가'};
  const value=(k,v)=>{
    if(k==='대상'&&['swap','oath','evac','rescue'].includes(s.effect))return '아군 엘리트';
    if(k==='시전 사거리'&&s.effect==='rescue')return '2~'+v;
    return v.replace('공격력 × ','공격력×');
  };
  const info=facts.filter(([k])=>!(k==='시전 사거리'&&s.target==='self')&&!(k==='실명'&&s.effect==='flash'))
    .map(([k,v])=>'<div><dt>'+esc(labels[k]||k)+'</dt><dd>'+esc(value(k,v))+'</dd></div>').join('');
  const notes=[s.description,SkillCatalog.conditions[s.effect],!autoCast&&s.target!=='self'?'시야가 닿는 곳만 지정 가능':'',
    s.target==='enemy'||['burst','bomb','orbital','trap','bell'].includes(s.effect)?'아군 베이스에서 공격 시전 불가':''].filter(Boolean);
  const combo=s.chainText?'<div class="actionChain"><b>'+esc(s.chainName)+'</b> '+esc(s.chainText)+'</div>':'';
  return '<div class="actionTitle"><h2>'+icon(s.icon||'spark')+esc(s.name)+'</h2><small>'+esc(FactionRegistry.get(s.factionId)?.n||s.category)+'</small></div>'+
    '<p class="actionLine">'+esc(s.brief||s.description)+'</p><dl>'+info+'</dl>'+
    '<details class="actionMore"><summary><span>상세 규칙</span><small>'+(autoCast?'액션 전용 · 자동 지정':'예약 · 즉시 시전')+'</small></summary>'+
    combo+notes.map(t=>'<p>'+esc(descriptionLines(t))+'</p>').join('')+'</details>';
}
function castChoice(s,caster){
  const captions={active:'액티브',passive:'패시브',ultimate:'특수 명령'};
  if(!sourceUnit||!caster)return '<span>'+captions[s.kind]+' 시연</span>';
  const published=new Map(data().filter(row=>row.holders.some(u=>u.id===caster.id)).map(row=>[key(row),row]));
  const assigned=SkillCatalog.unitSkills(caster);
  const options=['passive','active'].flatMap(kind=>assigned[kind]
    .map(skill=>published.get(kind+'/'+skill.id)).filter(Boolean));
  if(!options.some(row=>key(row)===key(s)))return '<span>'+captions[s.kind]+' 시연</span>';
  return '<select id="castChoice" aria-label="'+esc(caster.name)+'의 다른 스킬 시연">'+options.map(row=>
    '<option value="'+esc(key(row))+'"'+(key(s)===key(row)?' selected':'')+'>'+
    esc(caster.name)+' · '+esc(row.name)+'</option>').join('')+'</select>';
}
  function detail(entry){
    const matching=sourceUnit?entry.holders:SkillCatalog.matchingHolders(entry,filters).holders;
    const holders=showAll?entry.holders:matching;
    const caster=entry.holders.find(u=>u.id===sourceUnit)||(!showAll&&matching.length<entry.holders.length?matching[0]:null);
    const s=caster&&entry.kind==='passive'?{...entry,description:entry.describeFor(caster)}:entry;
    const toggle=matching.length<s.holders.length?`<button class="holderToggle" type="button" id="holderToggle">${showAll?'검색 조건만':'전체 '+s.holders.length+'명'}</button>`:'';

    pane.innerHTML=`<div class="bookTrail"><button id="bookBack">‹ 뒤로</button>${castChoice(s,caster)}<div class="castTransport" role="group" aria-label="스킬 시연 제어">
        <button type="button" data-cast="replay" aria-label="처음부터 다시 보기" disabled>↺</button>
        <button type="button" data-cast="pause" aria-label="일시 정지" disabled>Ⅱ</button>
        <button type="button" data-advance aria-label="시연을 0.1초 진행하고 정지" disabled>+0.1초</button>
        <button type="button" data-cast="rate" aria-label="절반 속도로 재생" disabled>1×</button>
      </div></div>
      <section class="bookDetail" data-skill-type="${s.kind}" data-house="${esc(s.factionId)}"><article>${s.kind==="active"?actionPanel(s):`<small class="sectionCode">${esc(s.english)}</small><h2>${icon(s.icon||'spark')}${esc(s.name)}</h2><small>${esc(origin(s))}</small>
      <p>${esc(descriptionLines(s.description))}</p><dl>${SkillCatalog.facts(s).map(([a,b])=>`<div><dt>${esc(a)}</dt><dd>${esc(descriptionLines(b))}</dd></div>`).join('')}</dl>
      ${s.kind==='active'&&s.effect?`<p class="ruleNote">${[FieldAbilities.isAutomatic(s.id)?'액션 중 탭 · 자동 지정':'커맨드 예약 시전 · 액션 중 즉시 시전',SkillCatalog.conditions[s.effect],!FieldAbilities.isAutomatic(s.id)&&s.target!=='self'?'시야를 막는 장애물 너머로 지정할 수 없습니다':'',s.target==='enemy'||['burst','bomb','orbital','trap','bell'].includes(s.effect)?'아군 베이스에서는 공격 시전이 제한됩니다':''].filter(Boolean).join(' · ')}</p>`:''}
      ${s.tactic?`<p class="skillHint"><b>전술</b> ${esc(descriptionLines(s.tactic))}</p>`:''}`}</article>
      <section class="demoBox" aria-label="스킬 시연"><iframe id="skillFrame" title="${esc(s.name)} 시연 전장"></iframe>
      <output id="demoRead" aria-live="off">전장을 준비하는 중</output></section></section>
      <h3 class="subhead">${s.kind==='ultimate'?'캡틴 지정 시 사용 가능':'사용 가능 엘리트'} <small>${holders.length}</small> ${toggle}</h3><div class="bookHolders">${holders.map(u=>`<button data-holder="${esc(u.id)}" class="crewTile ${own(u)?'':'unowned'}" aria-label="${esc(u.name)} · ${own(u)?'보유':'미보유'}"><img loading="lazy" alt="" src="${esc(PortraitArt.url(u.id))}"><span><b>${esc(u.name)}</b><small>${esc(FactionRegistry.get(u.faction).n)} · ${esc(u.role)} · ◆${u.cost}</small></span>${own(u)?'':icon('lock')}</button>`).join('')||'<p>현재 배정된 엘리트가 없습니다</p>'}</div>
      ${s.history.length?`<details><summary>변경 이력</summary>${s.history.map(h=>`<p>${esc(h.version)}　${esc(h.text)}</p>`).join('')}</details>`:''}`;
    $('bookBack').onclick=listBack;
    const switcher=$('castChoice');
    if(switcher)switcher.onchange=()=>{
      open(switcher.value,returnTo,sourceUnit,showAll);
      $('castChoice')?.focus({preventScroll:true});
    };
    if(toggle)$('holderToggle').onclick=()=>{const top=pane.scrollTop;showAll=!showAll;detail(entry);pane.scrollTop=top};
    for(const b of pane.querySelectorAll('[data-holder]'))b.onclick=()=>{
      const scroll=pane.scrollTop,back=returnTo,source=sourceUnit,all=showAll;
      Expedition.openElite(b.dataset.holder,()=>{open(key(s),back,source,all);pane.scrollTop=scroll});
    };
    mountDemo(s,caster);
  }
  function mountDemo(s,caster){
    globalThis.CoriumThree?.release(c);
    const frame=$('skillFrame'),read=$('demoRead');
    mountPreview(s,caster,frame,read);
  }
  function mountPreview(s,caster,frame,read){
    // A fresh realm loads only the engine and miniature renderer. It never boots a match or profile.
    const scripts=Array.from(document.scripts,x=>x.src).filter(url=>url&&/\/territos\/(?:captains\.js|factions\/[^/]+\.js|v17\/(?:season|signature-fx|combat-art|elite-motion|three-renderer|figures\/rig)\.js|v16\/(?:figures|world)\.js|battle-v15\.js)(?:\?|$)/.test(url));
    scripts.push(document.querySelector('script[src*="/skill-book.js"]').src.replace('skill-book.js','skill-demo.js'));
    frame.onload=()=>{
      if(!frame.isConnected)return;
      const demo=frame.contentWindow.SkillDemo;
      if(!demo){read.textContent='시연 전장을 불러오지 못했습니다';return}
      const onStatus=(phase,message,cycle)=>{
        if(!frame.isConnected)return;
        frame.dataset.phase=phase;
        if(frame.id==='skillFrame'){
          const controls=frame.closest('.bookDetail')?.previousElementSibling;
          for(const button of controls?.querySelectorAll('[data-cast],[data-advance]')||[]){
            button.disabled=!['playing','done'].includes(phase);
            button.onclick=()=>{
              const status=demo.playback(button.dataset.cast||'advance');
              if(!status)return;
              const pause=controls.querySelector('[data-cast="pause"]');
              const rate=controls.querySelector('[data-cast="rate"]');
              pause.setAttribute('aria-pressed',String(status.paused));
              rate.setAttribute('aria-pressed',String(status.rate!==1));
              frame.closest('.demoBox').classList.toggle('stillFrame',status.paused);
              pause.textContent=status.paused?'▶':'Ⅱ';
              pause.setAttribute('aria-label',status.paused?'계속 재생':'일시 정지');
              rate.textContent=status.rate+'×';
              rate.setAttribute('aria-label',status.rate===1?'절반 속도로 재생':'기본 속도로 재생');
            };
          }
        }
        frame.dataset.cycle=cycle;
        read.textContent=message;
      };
      demo.mount({id:s.id,name:s.name,kind:s.kind,template:s.template,holder:caster?.id??(s.id==='C09'&&s.holders.find(u=>u.id==='U01')||s.holders[0])?.id,description:s.description,
        landscape:window.matchMedia('(orientation: landscape)'),preferences:{...globalThis.CORIUM_VIEW},sound:(kind,pan)=>{if(!mute)FieldSound.play(kind,pan)},onStatus});
    };
    frame.srcdoc=`<!doctype html><html lang="ko"><meta charset="utf-8"><base href="${esc(document.baseURI)}"><style>*{box-sizing:border-box}html,body,canvas{margin:0;width:100%;height:100%;display:block;overflow:hidden;background:#10232c}</style><canvas id="stage" aria-label="5×5 스킬 시연 전장"></canvas><script>globalThis.CORIUM_SKILL_PREVIEW=true<\/script>${scripts.map(src=>`<script src="${esc(src)}"><\/script>`).join('')}</html>`;
  }
  function render(){
    const s=selected&&get(selected);if(s){detail(s);return}selected=null;
    const units=SkillCatalog.publicUnits();
    const select=(name,label,options)=>`<select data-filter="${name}" aria-label="${label}"><option value="">전체 ${label}</option>${options.map(([k,v])=>`<option value="${esc(k)}"${filters[name]===k?' selected':''}>${esc(v)}</option>`).join('')}</select>`;
    pane.innerHTML=`<div class="sectionCode">FIELD MANUAL</div><header class="pageHeading"><h2>스킬 교본</h2><small id="skillTotal"></small></header>
      <div class="bookTabs">${[['passive','패시브'],['active','액티브'],['ultimate','특수 명령']].map(([k,v])=>`<button data-kind="${k}" aria-pressed="${k===filters.kind}">${v}</button>`).join('')}</div>
      <div class="bookFilters"><input id="skillSearch" type="search" placeholder="스킬 · 효과 · 엘리트 검색" aria-label="스킬 검색" value="${esc(filters.query)}">
      ${select('category','분류',SkillCatalog.categories[filters.kind].map(v=>[v,v]))}
      ${select('faction','세력',reviewFactions().filter(f=>units.some(u=>u.faction===f.id)).sort(SkillCatalog.factionOrder).map(f=>[f.id,f.n]))}
      ${select('role','병과',[...new Set(units.map(u=>u.role))].sort(SkillCatalog.roleOrder).map(v=>[v,v]))}
      ${select('effect','효과',['공격','방어','이동','제어','회복','강화','설치'].map(v=>[v,v+'형']))}</div><div id="skillRows"></div>`;
    for(const b of pane.querySelectorAll('[data-kind]'))b.onclick=()=>{filters.kind=b.dataset.kind;filters.category='';uiSound('select');render()};
    for(const f of pane.querySelectorAll('[data-filter]'))f.onchange=()=>{filters[f.dataset.filter]=f.value;rows()};
    $('skillSearch').oninput=e=>{filters.query=e.target.value;rows()};rows();
  }
  function resetRead(){try{localStorage.removeItem(readKey())}catch{}}
  return {render,links,resetRead,mountPreview};
})();

// Detail navigation, target selection and immediate self-casts all share the short click.
// Intercept only a completed long press, before any of those ordinary click handlers.
(()=>{
  let press=null,consumed=null;
  const selector='[data-skills],.skillCard[data-skill-key^="active/"],#eliteSkillLinks [data-skill-key^="active/"]';
  function clear(){
    if(!press)return;
    clearTimeout(press.timer);press.observer?.disconnect();
    if(press.tip){press.tip.remove();press.button.removeAttribute('aria-describedby')}
    press=null;
  }
  function show(){
    if(!press?.button.isConnected){clear();return}
    const {button}=press;
    const s=button.hasAttribute('data-skills')?selection&&FieldAbilities.skillFor(selection,button.dataset.skills):
      SkillCatalog.entries().find(s=>s.kind==='active'&&'active/'+s.id===button.dataset.skillKey);
    if(!s){clear();return}
    if(typeof closeEliteInfo==='function')closeEliteInfo();
    const tip=document.createElement('aside');tip.id='heldSkillTip';tip.setAttribute('role','tooltip');
    const title=document.createElement('b'),desc=document.createElement('p'),facts=document.createElement('small');
    title.textContent=s.name;desc.textContent=s.brief||descriptionLines(s.description);
    facts.textContent=(FieldAbilities.isAutomatic(s.id)?'액션 전용 · 자동 지정':'예약 · 즉시')+' · '+SkillCatalog.facts(s).filter(([k])=>!['대상','예약 시전'].includes(k)).map(([k,v])=>k+' '+v).join(' · ');
    tip.append(title,desc,facts);
    if(button.hasAttribute('data-skills')&&selection)tip.innerHTML=activeDescription(selection,s.id);
    $('app').append(tip);press.tip=tip;consumed=button;button.setAttribute('aria-describedby',tip.id);
    press.observer=new MutationObserver(()=>{if(!button.isConnected)clear()});
    press.observer.observe($('app'),{childList:true,subtree:true});
    const rect=button.getBoundingClientRect(),box=tip.getBoundingClientRect();
    tip.style.left=Math.max(6,Math.min(innerWidth-box.width-6,rect.left+(rect.width-box.width)/2))+'px';
    const above=rect.top-box.height-6;
    tip.style.top=Math.max(5,Math.min(innerHeight-box.height-5,above>=5?above:rect.bottom+6))+'px';
  }
  function begin(button,id,x,y){
    clear();consumed=null;press={button,id,x,y,timer:setTimeout(show,410)};
  }
  document.addEventListener('pointerdown',e=>{
    clear();consumed=null;
    const b=e.target.closest?.(selector);
    if(b&&e.isPrimary&&e.button===0)begin(b,e.pointerId,e.clientX,e.clientY);
  },true);
  document.addEventListener('pointermove',e=>{
    if(press?.id===e.pointerId&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>9)clear();
  },true);
  for(const name of ['pointerup','pointercancel','lostpointercapture'])document.addEventListener(name,e=>{
    if(press?.id===e.pointerId)clear();
  },true);
  document.addEventListener('click',e=>{
    if(consumed&&consumed===e.target.closest?.(selector)){
      e.preventDefault();e.stopImmediatePropagation();consumed=null;
    }
  },true);
  document.addEventListener('contextmenu',e=>{if(e.target.closest?.(selector))e.preventDefault()},true);
  document.addEventListener('keydown',e=>{
    if(!e.repeat)consumed=null;
    if(e.key==='Escape'){clear();return}
    const b=e.target.closest?.(selector);
    if(b&&e.key===' '&&!e.repeat)begin(b,'space',0,0);
  },true);
  document.addEventListener('keyup',e=>{
    if(e.key===' '&&press?.id==='space'){if(press.tip)e.preventDefault();clear()}
  },true);
  document.addEventListener('scroll',clear,true);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clear()});
  window.addEventListener('blur',clear);window.addEventListener('resize',clear);
})();
