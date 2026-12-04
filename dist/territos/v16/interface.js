(() => {
  const sectorNames=['해안 교두보','중계 부두','절벽 감시소','붉은 채석장','뿌리 수로','분할 전선','궤도 승강장','수정 협곡','심해 조선소','테리토스 중심부'];
  const names={union:'군번줄',black_comet:'고철 해적 주화',astra:'수액 단검'};
  const artPath=(f,back=false)=>'./territos/v16/object-'+f+'-'+(back?'back':'front')+'.webp';
  function object(u,back=false) {
    return `<span class="relicView" data-faction="${u.faction}"><img class="relicBody" alt="" src="${artPath(u.faction,back)}">${back?'':`<img class="relicPortrait" src="${PortraitArt.url(u.id)}" alt="">`}</span>`;
  }
  function stats(u) {
    return `<div class="unitStats">${[['체력',u.hp],['공격',u.atk],['방어',Math.round(100*u.defense)+'%'],['사거리',u.rng],['이동',u.mov],['속도',u.spd]].map(([k,v])=>`<span><small>${k}</small><b>${v}</b></span>`).join('')}</div>`;
  }
  const pane=$('menuPanel'), baseMenu=renderMenu;
  function stages() {
    const can=canLaunch(), no=String(stage).padStart(2,'0');
    pane.innerHTML=`<div class="eyeline">시즌 작전 <em>/</em> TERRITOS</div><h2 class="missionName">${sectorNames[stage-1]}</h2>
    <p class="missionBrief">세 광산의 수송로를 확보하고 코리움 ${CFG.goal.toLocaleString()}을 먼저 모아.</p>
    <div class="campaignLabel"><b>작전 선택</b><span>${no} / 10</span></div>
    <div id="stageButtons">${Array.from({length:10},(_,i)=>`<button aria-label="작전 ${i+1} ${sectorNames[i]}${i+1>unlocked?' 잠김':''}" aria-pressed="${stage===i+1}" data-stage="${i+1}" ${i+1>unlocked?'disabled':''}>${String(i+1).padStart(2,'0')}</button>`).join('')}</div>
    <div class="launchRow"><button id="go" ${can?'':'disabled'}>작전 출격 <span>↗</span></button><span>${FACTIONS[prefFaction].n} · ${deck.length}/8 편성</span></div>
    ${can?'':'<p class="deckWarning">같은 세력의 보유 캡틴 8명을 편성해 줘.</p>'}`;
    pane.querySelectorAll('[data-stage]').forEach(b=>b.onclick=()=>{stage=+b.dataset.stage;save();renderMenu()});
    $('go').onclick=start;
  }
  function deckList() {
    const pool=UNITS.filter(u=>u.faction===prefFaction), owned=profileData.owned[prefFaction]||[];
    const reserve=pool.filter(u=>!deck.includes(u.id));
    const nameRole=u=>`<strong>${u.name}</strong><small>${u.id} · ${u.role}</small>`;
    pane.innerHTML=`<header class="sectionHeader"><div><div class="eyeline">HANGAR <em>/</em> ${FACTIONS[prefFaction].n}</div><h2>탑승 편성</h2></div><b class="deckTotal">${deck.length}<small> / 8</small></b></header>
    <div class="factionLine">${Object.entries(FACTIONS).map(([f,v])=>`<button data-f="${f}" aria-pressed="${f===prefFaction}" style="--fac:${v.color}">${v.n}</button>`).join('')}</div>
    <div class="presetLine"><span>프리셋</span>${[1,2,3].map(n=>`<button data-p="${n}" aria-pressed="${activePreset===n}">${String(n).padStart(2,'0')}</button>`).join('')}<button id="savePreset">저장</button></div>
    <div class="campaignLabel"><b>탑승 명단</b><span>눌러서 제외</span></div>
    <div class="flightGrid">${Array.from({length:8},(_,i)=>{const u=unitById(deck[i]);return u?`<button class="flightUnit" data-pick="${u.id}"><img alt="" src="${PortraitArt.url(u.id)}"><span>${nameRole(u)}</span></button>`:`<div class="emptySeat" aria-label="빈 탑승석">＋</div>`}).join('')}</div>
    <div class="campaignLabel"><b>대기 명단</b><span>보유 ${owned.length} / ${pool.length} · 눌러서 탑승</span></div>
    <div class="reserveGrid">${reserve.map(u=>`<button class="reserveUnit" data-pick="${u.id}" ${owned.includes(u.id)?'':'disabled'}><img alt="" loading="lazy" src="${PortraitArt.url(u.id)}"><span>${nameRole(u)}</span><i>${owned.includes(u.id)?'＋':'미보유'}</i></button>`).join('')}</div>
    <div class="deckFooter"><button id="autoFill">자동 편성</button><button id="deckGo">작전 선택</button></div>`;
    pane.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{activePreset=1;changeFaction(b.dataset.f)});
    pane.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>selectPreset(+b.dataset.p));
    pane.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>pickFighter(b.dataset.pick));
    $('savePreset').onclick=savePreset;
    $('autoFill').onclick=()=>{deck=pool.filter(u=>owned.includes(u.id)).slice(0,8).map(u=>u.id);savePreset();renderMenu()};
    $('deckGo').onclick=()=>showMenu('stages');
  }
  renderMenu=function(){
    if(!activeProfile)return;
    $('main').dataset.screen=menu;
    for(const [id,screen] of [['menuDeck','deck'],['menuStages','stages'],['menuShop','shop'],['menuSettings','settings']])
      $(id).setAttribute('aria-current',menu===screen?'page':'false');
    if(menu==='deck')deckList();
    else if(menu==='stages')stages();
    else {
      baseMenu();
      if(menu==='shop')pane.querySelectorAll('.pack').forEach(pack=>{
        const faction=pack.querySelector('[data-pack]').dataset.pack;
        const icon=pack.querySelector('.packIcon');icon.textContent='';
        const ids=faction==='mixed'?['union','black_comet','astra']:[faction];
        for(const id of ids){const img=new Image();img.src=artPath(id);img.alt='';icon.append(img)}
      });
    }
  };

  renderDrawer=function(){
    if(!state)return;
    $('drawerTitle').textContent='출격 대기 · '+state.hand.length+' / 3';
    $('tags').innerHTML=state.hand.map(id=>{
      const u=unitById(id);
      return `<div class="handItem"><button class="handBody" data-id="${id}">${object(u)}<strong>${u.name}</strong><small>${u.role} · ◆ ${u.cost}</small></button><button class="handInfo" data-info="${id}" aria-label="${u.name} 상세">정보</button></div>`;
    }).join('');
    $('tags').querySelectorAll('[data-info]').forEach(b=>b.onclick=()=>showUnitInfo(b.dataset.info,true));
    $('tags').querySelectorAll('[data-id]').forEach(b=>b.onclick=()=>{
      const id=b.dataset.id;hidePanels();selectedTag=id;selection=null;
      $('aimCancel').hidden=false;audio('click');toast('강조된 해안 타일을 눌러 출격을 예약해.');
    });
  };
  const originalHide=hidePanels;
  hidePanels=function(){originalHide();$('aimCancel').hidden=true};
  $('aimCancel').onclick=()=>{hidePanels();showDrawer()};
  showUnitInfo=function(id,back=false) {
    const u=unitById(id),modal=$('modal');
    popup='info';modal.classList.add('open','inspect');modal.classList.remove('manifest');
    modal.innerHTML=`<button class="inspectClose" aria-label="닫기">×</button><button class="flipArt" aria-label="오브제 뒤집기">${object(u,back)}<small>뒤집기 ↻</small></button>
    <div class="inspectBody"><div class="eyeline">${u.id} <em>/</em> ${names[u.faction]}</div><h3>${u.name}</h3><p>${FACTIONS[u.faction].n} · ${u.role} · ${u.attack_type} · ◆ ${u.cost}</p>
    ${back?stats(u)+`<p><b>${u.active}</b>　${u.activeDesc}</p><p><b>${u.passive}</b>　${u.passiveDesc}</p><small class="dim">일부 스킬 효과는 기획 단계야.</small>`:`<p class="briefArt">${u.art}</p>`}</div>`;
    modal.querySelector('.flipArt').onclick=()=>showUnitInfo(id,!back);
    modal.querySelector('.inspectClose').onclick=()=>{modal.classList.remove('open','inspect');popup='';if(drawer)renderDrawer()};
  };
  showReveal=function(result,index) {
    recruitment=result;
    const item=result[index],u=unitById(item.id),overlay=$('recruitOverlay');let back=false;
    overlay.classList.add('open');
    function drawResult(){
      overlay.innerHTML=`<article class="recruitResult" style="--fac:${FACTIONS[u.faction].color}">
      <button class="flipArt" aria-label="모집 오브제 뒤집기">${object(u,back)}<small>뒤집기 ↻</small></button>
      <div><div class="eyeline">캡틴 모집 <em>/</em> ${index+1} OF ${result.length}</div><h2>${u.name}</h2>
      <p>${FACTIONS[u.faction].n} · ${u.role} · ${names[u.faction]}</p>
      ${back?stats(u):`<p class="recruitStatus">${item.duplicate?(profileData.master?'중복 확보':'중복 확보 · 40 크레딧 환급'):'신규 캡틴 확보'}</p>`}
      <div class="resultActions"><button id="revealNext">${index===result.length-1?'확인':'다음 캡틴'}</button>${result.length>1?'<button id="revealSkip">모두 보기 완료</button>':''}</div></div></article>`;
      overlay.querySelector('.flipArt').onclick=()=>{back=!back;drawResult()};
      const close=()=>{overlay.classList.remove('open');renderMenu()};
      $('revealNext').onclick=()=>{audio('click');if(index===result.length-1)close();else showReveal(result,index+1)};
      if($('revealSkip'))$('revealSkip').onclick=close;
    }
    drawResult();
  };
  function hotkeys(e) {
    if(e.key!=='Escape'||LandscapeGate.blocked()||!state||!$('main').classList.contains('hide'))return;
    if(selectedTag||popup||drawer){hidePanels();selection=null;}
  }
  document.addEventListener('keydown',hotkeys);
  const onResize=()=>requestAnimationFrame(resize);window.addEventListener('resize',onResize);
  if(activeProfile)renderMenu();
})();
