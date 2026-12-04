const SkillBook=(()=>{
  const filters={kind:'active',category:'',query:'',faction:'',role:'',effect:''};
  let selected=null,listScroll=0,returnTo=null;
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const data=()=>SkillCatalog.entries();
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
      return `<button class="skillCard" data-skill-key="${esc(key(s))}"${unread?' data-unread':''} aria-label="${esc(s.name+(unread?' · 새 변경사항':''))}"><i aria-hidden="true">${icon(s.icon||'spark')}</i><b>${esc(s.name)}</b></button>`;
    };
    $('skillRows').innerHTML=[...groups].filter(([,skills])=>skills.length).map(([category,skills])=>
      `<section class="skillGroup" aria-label="${esc(category)}"><h3>${esc(category)}</h3><div class="skillGroupCards">${skills.map(card).join('')}</div></section>`
    ).join('')||'<p>검색 결과가 없습니다</p>';
    $('skillRows').onclick=e=>{const b=e.target.closest('[data-skill-key]');if(!b)return;listScroll=pane.scrollTop;open(b.dataset.skillKey)};
  }
  function open(id,back=null){const s=get(id);if(!s)return;selected=id;returnTo=back;mark(s);uiSound('open');showMenu('skills')}
  function listBack(){const back=returnTo;returnTo=null;selected=null;if(back){back();return}render();pane.scrollTop=listScroll}
  function links(u){
    const box=$('eliteSkillLinks'),skills=data().filter(s=>s.holders.some(v=>v.id===u.id));
    box.innerHTML=skills.map(s=>`<button data-skill-key="${esc(key(s))}" title="${esc(s.description)}">${icon(s.icon||'spark')}${esc(s.name)}</button>`).join('');
    box.onclick=e=>{const b=e.target.closest('[data-skill-key]');if(b)open(b.dataset.skillKey,Expedition.rememberElite())};
  }
  function detail(s){
    pane.innerHTML=`<div class="bookTrail"><button id="bookBack">‹ 뒤로</button><span>${s.kind==='active'?'ACTIVE':'PASSIVE'} SKILLS</span></div>
      <section class="bookDetail"><article><small class="sectionCode">${esc(s.english)}</small><h2>${icon(s.icon||'spark')}${esc(s.name)}</h2><small>${esc(origin(s))}</small>
      <p>${esc(s.description)}</p><dl>${SkillCatalog.facts(s).map(([a,b])=>`<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>
      ${s.kind==='active'&&s.effect?`<p class="ruleNote">${['액션 중 직접 사용하면 즉시 발동',SkillCatalog.conditions[s.effect],s.target!=='self'?'시야를 막는 장애물 너머로 지정할 수 없습니다':'',s.target==='enemy'||['burst','bomb','orbital','trap'].includes(s.effect)?'아군 베이스에서는 공격 시전이 제한됩니다':''].filter(Boolean).join(' · ')}</p>`:''}
      ${s.tactic?`<p class="skillHint"><b>전술</b> ${esc(s.tactic)}</p>`:''}</article>
      <section class="demoBox" aria-label="스킬 시연"><iframe id="skillFrame" title="${esc(s.name)} 시연 전장"></iframe>
      <div class="demoActions"><button id="demoPlay" disabled>${s.kind==='active'?'시연하기':'발동 시연'}</button><button id="demoReset" disabled>초기화</button></div><output id="demoRead" aria-live="polite">전장을 준비하는 중</output></section></section>
      <h3 class="subhead">사용 가능 엘리트 <small>${s.holders.length}</small></h3><div class="bookHolders">${s.holders.map(u=>`<button data-holder="${esc(u.id)}" class="crewTile ${own(u)?'':'unowned'}" aria-label="${esc(u.name)} · ${own(u)?'보유':'미보유'}"><img loading="lazy" alt="" src="${esc(PortraitArt.url(u.id))}"><span><b>${esc(u.name)}</b><small>${esc(FactionRegistry.get(u.faction).n)} · ${esc(u.role)} · ◆${u.cost}</small></span>${own(u)?'':icon('lock')}</button>`).join('')||'<p>현재 배정된 엘리트가 없습니다</p>'}</div>
      ${s.history.length?`<details><summary>변경 이력</summary>${s.history.map(h=>`<p>${esc(h.version)}　${esc(h.text)}</p>`).join('')}</details>`:''}`;
    $('bookBack').onclick=listBack;
    for(const b of pane.querySelectorAll('[data-holder]'))b.onclick=()=>{
      const scroll=pane.scrollTop,back=returnTo;
      Expedition.openElite(b.dataset.holder,()=>{open(key(s),back);pane.scrollTop=scroll});
    };
    mountDemo(s);
  }
  function mountDemo(s){
    const frame=$('skillFrame'),run=$('demoPlay'),reset=$('demoReset'),read=$('demoRead');
    // A fresh realm loads only the engine and miniature renderer. It never boots a match or profile.
    const scripts=Array.from(document.scripts,x=>x.src).filter(url=>url&&/\/territos\/(?:captains\.js|factions\/[^/]+\.js|v17\/(?:season|signature-fx|combat-art|elite-motion|figures\/rig)\.js|v16\/(?:figures|world)\.js|battle-v15\.js)(?:\?|$)/.test(url));
    scripts.push(document.querySelector('script[src*="/skill-book.js"]').src.replace('skill-book.js','skill-demo.js'));
    frame.onload=()=>{
      if(!frame.isConnected)return;
      const demo=frame.contentWindow.SkillDemo;
      if(!demo){read.textContent='시연 전장을 불러오지 못했습니다';return}
      const onStatus=(phase,message)=>{
        if(!frame.isConnected)return;
        read.textContent=message;run.disabled=['playing','unavailable'].includes(phase);reset.disabled=phase==='unavailable';
        run.textContent=phase==='done'?'다시 보기':s.kind==='active'?'시연하기':'발동 시연';
      };
      demo.mount({id:s.id,kind:s.kind,template:s.template,holder:s.holders[0]?.id,description:s.description,
        landscape:window.matchMedia('(orientation: landscape)'),preferences:{...profileData.menuPrefs},sound:(kind,pan)=>{if(!mute)FieldSound.play(kind,pan)},onStatus});
      run.onclick=()=>demo.play();reset.onclick=()=>demo.reset();
    };
    frame.srcdoc=`<!doctype html><html lang="ko"><meta charset="utf-8"><base href="${esc(document.baseURI)}"><style>*{box-sizing:border-box}html,body,canvas{margin:0;width:100%;height:100%;display:block;overflow:hidden;background:#10232c}</style><canvas id="stage" aria-label="5×5 스킬 시연 전장"></canvas><script>globalThis.CORIUM_SKILL_PREVIEW=true<\/script>${scripts.map(src=>`<script src="${esc(src)}"><\/script>`).join('')}</html>`;
  }
  function render(){
    const s=selected&&get(selected);if(s){detail(s);return}selected=null;
    const units=FactionRegistry.active().flatMap(f=>FactionRegistry.roster(f.id));
    const select=(name,label,options)=>`<select data-filter="${name}" aria-label="${label}"><option value="">전체 ${label}</option>${options.map(([k,v])=>`<option value="${esc(k)}"${filters[name]===k?' selected':''}>${esc(v)}</option>`).join('')}</select>`;
    pane.innerHTML=`<div class="sectionCode">FIELD MANUAL</div><header class="pageHeading"><h2>스킬</h2><small id="skillTotal"></small></header>
      <div class="bookTabs">${[['active','액티브'],['passive','패시브']].map(([k,v])=>`<button data-kind="${k}" aria-pressed="${k===filters.kind}">${v}</button>`).join('')}</div>
      <div class="bookFilters"><input id="skillSearch" type="search" placeholder="스킬 · 효과 · 엘리트 검색" aria-label="스킬 검색" value="${esc(filters.query)}">
      ${select('category','분류',SkillCatalog.categories[filters.kind].map(v=>[v,v]))}
      ${select('faction','세력',FactionRegistry.active().map(f=>[f.id,f.n]))}
      ${select('role','병과',[...new Set(units.map(u=>u.role))].map(v=>[v,v]))}
      ${select('effect','효과',['공격','방어','이동','제어','회복','강화','설치'].map(v=>[v,v+'형']))}</div><div id="skillRows"></div>`;
    for(const b of pane.querySelectorAll('[data-kind]'))b.onclick=()=>{filters.kind=b.dataset.kind;filters.category='';uiSound('select');render()};
    for(const f of pane.querySelectorAll('[data-filter]'))f.onchange=()=>{filters[f.dataset.filter]=f.value;rows()};
    $('skillSearch').oninput=e=>{filters.query=e.target.value;rows()};rows();
  }
  function resetRead(){try{localStorage.removeItem(readKey())}catch{}}
  return {render,links,resetRead};
})();
