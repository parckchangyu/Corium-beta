const symbols={
 stats:'<path d="M4 20h16M6 16v-4m6 4V5m6 11V9"/>',
 link:'<path d="m6 15-2 2a3 3 0 0 0 4 4l5-5a3 3 0 0 0 0-4m5-3 2-2a3 3 0 0 0-4-4l-5 5a3 3 0 0 0 0 4m-3 4 8-8"/>',
 loot:'<path d="m12 2 8 6-2 10-6 4-6-4L4 8zM8 10l4-3 4 3-4 6z"/>',
 sprout:'<path d="M5 19C2 6 12 6 21 3c0 10-5 16-13 14m-5 4 12-11"/>',
 brand:'<path fill="currentColor" stroke="none" d="M11 1 6 12 1 16l10 7-4-9 6-9 7 9-5 3 2 4 7-6L15 1z"/>',
 mission:'<path d="m12 2 8 18-8-4-8 4zM12 8v8"/>',deck:'<path d="m3 9 9-5 9 5-9 5zM3 13l9 5 9-5M3 17l9 5 9-5"/>',
 crate:'<path d="m3 7 9-4 9 4v12l-9 3-9-3zM3 7l9 4 9-4M12 11v11m-5-17 10 4v4"/>',
 settings:'<path d="m9 4 1-2h4l1 2 3 2 2 .3 2 3-1.5 2v3l1 2-2 3-2-.2-3 2-1 1h-4l-1-2-3-1-2-.3-2-3 1.5-2v-3l-1-2 2-3 2 .2z"/><circle cx="12" cy="12" r="3"/>',
 credit:'<path d="m12 2 8 7v7l-8 6-8-6V9zM7 10l5-4 5 4-5 4z"/>',
 music:'<path d="M9 17V6l10-2v11M9 9l10-2"/><ellipse cx="6.5" cy="17.5" rx="2.5" ry="2"/><ellipse cx="16.5" cy="15.5" rx="2.5" ry="2"/>',
 musicOff:'<path d="M9 17v-5m0-6 10-2v11M13 8l6-1M3 3l18 18"/><ellipse cx="6.5" cy="17.5" rx="2.5" ry="2"/>',
 volume:'<path d="M3 10h4l5-5v14l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14"/>',
 silent:'<path d="M3 10h4l5-5v14l-5-5H3zM16 9l6 6m0-6-6 6"/>',
 route:'<path d="m2 19 7-10 6 5 7-11"/><circle cx="9" cy="9" r="2"/><circle cx="15" cy="14" r="2"/>',
 scan:'<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/><circle cx="12" cy="12" r="3"/>',
 flip:'<path d="M3 9q3-6 12-4l4 1m-2-4 3 4-4 3M21 15q-3 6-12 4l-4-1m2 4-3-4 4-3"/>',
 move:'<path d="M12 2v20M2 12h20M8 6l4-4 4 4m-8 12 4 4 4-4M6 8l-4 4 4 4m12-8 4 4-4 4"/>',
 guard:'<path d="m12 2 8 3v7q0 6-8 10-8-4-8-10V5z"/>',spark:'<path d="m14 2-10 12h6l-1 8L21 9h-8z"/>',
 withdraw:'<path d="M4 3v18m15-15-7 6 7 7m-7-7h10"/>', cancel:'<path d="m5 5 14 14M5 19 19 5"/>',mine:'<path d="m12 2 5 8-5 12-5-12zM5 7 2 12l6 8m11-13 3 5-6 8"/>',
 strike:'<path d="M4 20 17 7l4-3-2 6L7 22m0-10 5 5"/>',speed:'<path d="m4 15 9-9m-6 14 10-10m-3 10 6-6"/>',
 deploy:'<path d="m6 18 3-7 8-7 4-1-1 5-7 8-7 3zm-2 2 3-2"/>',
 menu:'<path d="M3 6h18M3 12h18M3 18h18"/>',pin:'<circle cx="12" cy="12" r="6"/><path d="M12 1v5m0 12v5M1 12h5m12 0h5"/>',
 lock:'<path d="M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4"/>',info:'<circle cx="12" cy="12" r="9"/><path d="M12 10v7m0-11v1"/>',play:'<path fill="currentColor" stroke="none" d="m6 3 15 9-15 9z"/>',check:'<path d="m3 12 6 6L21 5"/>'
};
function icon(key){return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${symbols[key]}</svg>`}
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
const tokenBase='./territos/v17/tokens/';
const tokenUrl=(u,back=false)=>tokenBase+(back?FactionRegistry.get(u.faction).visuals.back:u.id+'.webp');

const pane=$('menuPanel');
function toggleAudio(){mute=!mute;sound=!mute;save();syncSoundPreference();renderMenu()}
$('mainAudio').onclick=()=>{FieldMusic.toggle();renderMenu()};
$('menuShop').onclick=()=>showMenu('shop');
$('homeLink').onclick=()=>showMenu('home');
const formationSwitch = $('formationSwitch');
const formationPicker = $('formationPicker');
function closeFormation(restoreFocus = false) {
  if (formationPicker.hidden) return;
  uiSound('close');
  formationPicker.hidden = true;
  formationSwitch.setAttribute('aria-expanded', 'false');
  if (restoreFocus) formationSwitch.focus();
}
formationSwitch.onclick = () => {
  if (!formationPicker.hidden) return closeFormation(true);
  formationPicker.innerHTML = '<h2>편성 프리셋</h2>' + FactionRegistry.active().map(p=>[p.id,p]).map(([faction, info]) => {
    const options = [1, 2, 3].map(slot => {
      const members = presetDeck(faction, slot);
      const current = faction === prefFaction && slot === activePreset;
      const count = members ? members.length + '/8' : '미설정';
      return `<button type="button" data-formation="${faction}" data-slot="${slot}" aria-label="${info.n} 프리셋 ${slot}, ${count}" aria-pressed="${current}" ${members ? '' : 'disabled'}><strong>${padded(slot)}</strong><small>${count}</small></button>`;
    }).join('');
    return `<div class="formationRow"><span>${info.n}</span>${options}</div>`;
  }).join('');
  uiSound('open');
  formationPicker.hidden = false;
  formationSwitch.setAttribute('aria-expanded', 'true');
  formationPicker.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
};
formationPicker.onclick = event => {
  const button = event.target.closest('button[data-formation]');
  if (!button || button.disabled) return;
  closeFormation(true);
  selectPreset(Number(button.dataset.slot), button.dataset.formation);
  uiSound('confirm');
};
document.addEventListener('pointerdown', event => {
  if (!formationPicker.hidden && !event.target.closest('.quickFormation')) closeFormation();
});
document.addEventListener('focusin', event => {
  if (!formationPicker.hidden && !event.target.closest('.quickFormation')) closeFormation();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !formationPicker.hidden) closeFormation(true);
});
function homeScreen(){
  const zone=sectorFor(stage);
  pane.innerHTML=`<section class="heroWords"><div class="seasonKicker"><span></span> SEASON &nbsp;01 <i></i> FIRST CONTACT</div><h1>TERRITOS<span>테리토스 원정</span></h1><p>새로 발견된 행성, 테리토스.<br>보랏빛 코리움 광맥을 향해 세 세력의 캐리어가 집결한다.</p><button class="primary launchMain" id="homeStart">${icon('play')}게임 시작<i class="endSlashes"></i></button><div class="homeLinks">${Expedition.nav.slice(1).map(([page,,label,,symbol])=>`<button data-page="${page}">${icon(symbol)}${label}</button>`).join('')}</div></section>
    <button class="orbitalPin" id="planetMission" aria-label="${missionName(stage)} 작전 선택"><span class="targetRing"></span><span class="leader"></span><span class="mapLabel"><small>SECTOR &nbsp;${padded(Math.floor((stage-1)/3)+1)}</small><b>${zone.name}</b></span></button>`;
  $('homeStart').onclick=$('planetMission').onclick=()=>showMenu('stages');
  pane.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>showMenu(b.dataset.page));
}
function stageScreen(){
  const chapters=Expedition.season().chapters;
  const district=chapters.find(c=>c.missions.some(m=>m.id===stage))||chapters[0];
  const zone=district.zone;
  pane.innerHTML=`<div class="sectionCode">OPERATIONS &nbsp;/&nbsp; ${zone.latin}</div><h2>${missionName(stage)}</h2>${Expedition.playModes()}
  <p class="storySmall">${zone.rule}</p><div class="missionGoal">${icon('mine')} 코리움 <b>${CFG.goal.toLocaleString('ko-KR')}</b> 선취</div>
  <div class="routes">${chapters.map(district=>`<div class="routeRow"><span>${district.title}</span><div>${district.missions.map(({id,name:n})=>{return `<button data-stage="${id}" aria-label="작전 ${id} ${n}${id>unlocked?' 잠김':''}" aria-pressed="${id===stage}" ${id>unlocked?'disabled':''}>${padded(id)}${id>unlocked?icon('lock'):''}</button>`}).join('')}</div></div>`).join('')}</div>
  <div class="launchLine"><button class="primary" id="go" ${canLaunch()?'':'disabled'}>${icon('deploy')}작전 출격</button><span>${FactionRegistry.get(prefFaction).n} · ${deck.length}/8</span></div>${canLaunch()?'':'<small>보유 엘리트 8명을 편성하세요.</small>'}`;
  pane.querySelectorAll('[data-stage]').forEach(b=>b.onclick=()=>{stage=Number(b.dataset.stage);save();renderMenu()});
  Expedition.bindModes();
  $('go').onclick=()=>{start();$('fieldName').textContent=padded(stage)+' / '+missionName(stage)};
}
function deckScreen(){
  const pool=UNITS.filter(u=>u.faction===prefFaction),owned=profileData.owned[prefFaction];
  const tile=(u,slot)=>`<div class="crewTile ${slot?'aboard':''} ${owned.includes(u.id)?'':'unowned'}"><button class="crewInspect" data-unit="${u.id}" aria-label="${u.name} 오브제 보기"><img src="${PortraitArt.url(u.id)}" alt=""><span><b>${u.name}</b><small>${u.id} · ${u.role}</small></span></button><button class="crewPick" data-pick="${u.id}" aria-label="${u.name} ${slot?'제외':'탑승'}" ${owned.includes(u.id)?'':'disabled'}>${owned.includes(u.id)?slot?'−':'＋':icon('lock')}</button></div>`;
  pane.innerHTML=`<div class="sectionCode">FORMATION &nbsp;/&nbsp; HANGAR</div><header class="pageHeading"><h2>덱 빌딩</h2><span>${deck.length} / 8 탑승</span></header>
  <div class="factionTabs">${FactionRegistry.active().map(p=>[p.id,p]).map(([key,f])=>`<button aria-pressed="${key===prefFaction}" data-f="${key}">${f.n}</button>`).join('')}</div><div class="presetLine"><span>편성</span>${[1,2,3].map(n=>`<button data-p="${n}" aria-pressed="${activePreset===n}">${padded(n)}</button>`).join('')}<button id="autoFill">자동 편성</button></div>
  ${Expedition.formationSummary()}<h3 class="subhead">탑승 엘리트</h3><div class="crewGrid">${deck.map(id=>tile(unitById(id),true)).join('')}${Array.from({length:8-deck.length},()=>'<div class="vacantSeat">빈 탑승석</div>').join('')}</div>
  <h3 class="subhead">대기 명단 <small>보유 ${owned.length} / ${FactionRegistry.get(prefFaction).elites.length}</small></h3><div class="crewGrid">${pool.filter(u=>!deck.includes(u.id)).map(u=>tile(u,false)).join('')}</div>`;
  pane.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>changeFaction(b.dataset.f));
  pane.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>selectPreset(+b.dataset.p));
  pane.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>pickFighter(b.dataset.pick));
  pane.querySelectorAll('[data-unit]').forEach(b=>b.onclick=()=>inspectToken(b.dataset.unit));
  $('formationCollection').onclick=()=>Expedition.collectionFor(prefFaction);
  $('autoFill').onclick=()=>{deck=pool.filter(u=>owned.includes(u.id)).slice(0,8).map(u=>u.id);savePreset();renderMenu()};
}
function shopScreen(){
  pane.innerHTML=`<div class="sectionCode">SUPPLY &nbsp;/&nbsp; RECRUITMENT</div><h2>보급소</h2><p class="storySmall">보급 크레딧으로 원정대에 합류할 엘리트를 모집하세요.</p><div class="packs">${Supply.pools().map(({id:f,name,unitCost:price,units,art})=>`<section><div class="packArt">${art.map(key=>`<img src="${tokenUrl(unitById(key))}" alt="">`).join('')}</div><h3>${name}</h3><small>${f==='mixed'?'전체 세력':'지정 세력'} · ${units.length}명</small><button data-pack="${f}" data-count="1">1회 · ◇ ${price}</button><button data-pack="${f}" data-count="10">10회 · ◇ ${price*10}</button></section>`).join('')}</div><details><summary>모집 확률 · 중복 보상</summary><p>각 보급 내 엘리트는 균등 확률입니다. 선택한 보급의 모집 대상 수에 따라 확률이 정해지며 중복 모집 시 ${Supply.duplicateCredit} 크레딧을 돌려받습니다.</p></details>`;
  pane.querySelectorAll('[data-pack]').forEach(b=>b.onclick=()=>packOffer(b.dataset.pack,+b.dataset.count));
}
function settingsScreen(){
  const hasOld=Object.entries(profileDb).some(([key,a])=>key!==LOCAL_COMMAND&&a?.hash);
  pane.innerHTML=`<div class="sectionCode">SYSTEM &nbsp;/&nbsp; ${document.querySelector('.version').textContent}</div><h2>설정</h2><div class="settingRow"><span>효과음</span><button id="toggleSound">${mute?'꺼짐':'켜짐'}</button></div><div class="settingRow"><span>탐사 배경음악</span><button id="toggleMusic" aria-pressed="${FieldMusic.enabled}">${FieldMusic.enabled?'켜짐':'꺼짐'}</button></div>${settingsControls()}<div class="settingRow"><span>진행 데이터</span><b>${volatileStorage?'이번 세션':'이 브라우저에 저장'}</b></div>
  ${hasOld?`<details><summary>기존 지휘관 진행도 열기</summary><form id="legacyForm"><label>지휘관 이름<input name="commander" autocomplete="username" required></label><label>비밀번호<input type="password" name="password" autocomplete="current-password" required></label><button>불러오기</button></form></details>`:''}
  <details><summary>테스트 설정</summary><div class="settingRow"><span>모집 크레딧 무제한</span><button id="masterBtn">${profileData.master?'켜짐':'꺼짐'}</button></div>
  ${profileData.master?'<div class="settingRow"><span>현재 진행도 초기화</span><button id="masterReset">초기화</button></div>':''}</details>`;
  bindSettings();
  $('toggleSound').onclick=toggleAudio;
  $('toggleMusic').onclick=()=>{FieldMusic.toggle();renderMenu()};
  $('masterBtn').onclick=()=>{if(!profileData.master&&prompt('기존 마스터 코드')!=='0328')return;profileData.master=!profileData.master;save();renderMenu()};
  if($('masterReset'))$('masterReset').onclick=()=>{
    if(prompt('초기화하려면 마스터 코드를 입력하세요.')!=='0328')return;
    if(!confirm('현재 지휘관의 보유 엘리트, 편성, 크레딧과 작전 진행도를 모두 초기화할까요?'))return;
    profileDb[activeProfile].data={...SESSION_DEFAULT(),master:true};
    loadProfile(activeProfile);storeProfile();renderMenu();
  };
  if(hasOld)$('legacyForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget;try{if(await resumeOldProfile(sanitizeName(form.commander.value),form.password.value)){showMenu('home');toast('기존 편성을 불러왔습니다.')}else toast('이름과 비밀번호를 확인하세요.')}catch{toast('저장된 프로필을 읽을 수 없습니다.')}};
}
let creditFrame=0,shownCredits=null,creditTarget;
function updateCreditReadout(){
  const el=$('creditReadout'),target=profileData.master?null:profileData.credits;
  if(target===creditTarget&&el.textContent)return;
  cancelAnimationFrame(creditFrame);
  creditTarget=target;
  const show=value=>{shownCredits=value;el.textContent=value===null?'∞':value.toLocaleString('ko-KR')};
  if(target===null||shownCredits===null||profileData.menuPrefs.reduceMotion||matchMedia('(prefers-reduced-motion: reduce)').matches){
    show(target);return;
  }
  const from=shownCredits,start=performance.now();
  function count(now){
    const t=Math.min(1,Math.max(0,(now-start)/180));
    show(Math.round(from+(target-from)*t));
    if(t<1)creditFrame=requestAnimationFrame(count);
  }
  creditFrame=requestAnimationFrame(count);
}
function renderMenu(){
  const home=menu==='home';
  $('main').dataset.screen=menu;pane.scrollTop=0;
  updateCreditReadout();
  const musicButton=$('mainAudio');
  musicButton.innerHTML=icon(FieldMusic.enabled?'music':'musicOff');
  musicButton.setAttribute('aria-pressed',String(FieldMusic.enabled));
  musicButton.setAttribute('aria-label',FieldMusic.enabled?'배경음 끄기':'배경음 켜기');
  const missionCount=Expedition.season().chapters.reduce((n,c)=>n+c.missions.length,0);
  $('routeProgress').textContent=padded(unlocked)+' / '+missionCount+' 작전 개방';
  $('homeFooter').querySelector('.ticks').innerHTML=Array.from({length:missionCount},(_,i)=>`<i class="${i<unlocked?'lit':''}"></i>`).join('');
  closeFormation();
  $('factionReadout').textContent=FactionRegistry.get(prefFaction).n+' · 프리셋 '+padded(activePreset)+' · '+deck.length+'/8';
  $('factionPortraits').innerHTML=deck.slice(0,3).map(id=>`<img alt="" src="${PortraitArt.url(id)}">`).join('');
  for(const [screen,id] of Expedition.nav)$(id).setAttribute('aria-current',menu===screen?'page':'false');
  const screen=menuScreens[menu];if(screen)screen();
  else if(menu==='result'){
    const win=state.winner===0,tie=state.winner===2;
    const reason=state.endReason?.startsWith('round-score')?CFG.roundLimit+'라운드 종료 · 보유 코리움 판정':'목표 코리움 도달';
    pane.innerHTML=`<div class="sectionCode">OPERATION ${padded(stage)} / ${missionName(stage)}</div><h2>${tie?'무승부':win?'작전 성공':'작전 종료'}</h2><p>${reason}</p><p>아군 ◆${state.corium[0]} · 적군 ◆${state.corium[1]}${win?'　/　보급 크레딧 +150':''}</p><button class="primary" id="backLobby">작전 선택</button>`;$('backLobby').onclick=()=>showMenu('stages');
  }
}

const menuScreens={home:homeScreen,stages:stageScreen,elites:Expedition.elites,deck:deckScreen,shop:shopScreen,archive:Expedition.archive,settings:settingsScreen};
for(const [key,id] of Expedition.nav)$(id).onclick=()=>showMenu(key);
