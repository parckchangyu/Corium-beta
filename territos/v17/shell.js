const symbols={
pulse:'<path d="M2 14h4l3-8 4 13 3-9 2 4h4"/>',
aid:'<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>',
cover:'<path d="M2 10l10-6 10 6M4 13l8-5 8 5M7 16v4m10-4v4"/>',
hook:'<path d="M17 2v12a6 6 0 0 1-12 0v-3l4 4"/>',
bomb:'<path d="M15 7l2-3 4 1M17 15a6 6 0 1 1-12 0 6 6 0 0 1 12 0z"/>',
wall:'<path d="M3 20h18M5 19l-2-8 4 3 1-10 5 11 5-9-1 12 4-3"/>',
orbital:'<path d="M5 20l12-15m-5 0 7-2-1 7M2 18l7 4 8-4"/>',
engine:'<path d="M4 9h3l3-4h6v3h4v10h-4l-2 2H7v-4H4z"/>',
trap:'<path d="M2 16h20l-3-6-3 3-4-8-4 8-3-3z"/>',
drain:'<path d="M12 2c-1 5-7 8-7 13a7 7 0 0 0 14 0c0-4-4-7-7-13zM9 16l5-6"/>',
swap:'<path d="M3 8h16l-4-4m6 12H5l4 4"/>',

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
 crown:'<path d="m2 6 5 4 5-7 5 7 5-4-3 12H5zM6 21h12"/>',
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
const tokenUrl=(u,back=false)=>tokenBase+(back?FactionRegistry.get(u.faction).visuals.back+'?v=1416':u.id+'.webp?v=1416');

const pane=$('menuPanel');
function toggleAudio(){mute=!mute;sound=!mute;save();syncSoundPreference();renderMenu()}
$('mainAudio').onclick=()=>{FieldMusic.toggle();renderMenu()};
$('menuShop').onclick=()=>showMenu('shop');
$('homeLink').onclick=()=>showMenu('home');
const formationSwitch = $('formationSwitch');
const squadNames=['알파','베타','시에라'],squadCodes=['A','B','C'];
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
  formationPicker.innerHTML = '<h2>스쿼드</h2>' + FactionRegistry.active().map(p=>[p.id,p]).map(([faction, info]) => {
    const options = [1, 2, 3].map(slot => {
      const members = presetDeck(faction, slot);
      const current = faction === prefFaction && slot === activePreset;
      const count = members ? members.length + '/' + DECK_SIZE : '미설정';
      return `<button type="button" data-formation="${faction}" data-slot="${slot}" aria-label="${info.n} ${squadNames[slot-1]} 스쿼드, ${count}" aria-pressed="${current}" ${members ? '' : 'disabled'}><strong>${squadNames[slot-1]}</strong><small>${count}</small></button>`;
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
  pane.innerHTML=`<section class="heroWords"><div class="seasonKicker"><span></span> SEASON &nbsp;01 <i></i> FIRST CONTACT</div><h1>TERRITOS<span>테리토스 원정</span></h1><p>관측 이래 최초로 억 단위의 코리움이 발견됐다.<br>테리토스의 해안에서 네 세력의 전쟁이 시작된다.</p><button class="primary launchMain" id="homeStart">${icon('play')}${Expedition.nav[0][2]}<i class="endSlashes"></i></button><div class="homeLinks">${Expedition.nav.slice(1).map(([page,,label,,symbol])=>`<button data-page="${page}">${icon(symbol)}${label}</button>`).join('')}</div></section>
    <button class="orbitalPin" id="planetMission" aria-label="${missionTitle(stage)} 작전 선택"><span class="targetRing"></span><span class="leader"></span><span class="mapLabel"><small>SECTOR &nbsp;${padded(SECTORS.indexOf(zone)+1)}</small><b>${zone.name}</b></span></button>`;
  $('homeStart').onclick=$('planetMission').onclick=()=>showMenu('stages');
  pane.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>showMenu(b.dataset.page));
}
const quickFormation=formationSwitch.closest('.quickFormation');
function stageControls(open){
  closeFormation();
  const actions=$('opsActions');actions.hidden=!open;
  if(!open){
    $('homeFooter').insertBefore(quickFormation,$('homeFooter').querySelector('.version'));
    actions.replaceChildren();return;
  }
  actions.replaceChildren(quickFormation);
  const launch=document.createElement('button');launch.className='primary';launch.id='go';launch.disabled=!canLaunch();
  launch.innerHTML=icon('deploy')+'작전 출격';actions.append(launch);
  launch.onclick=launchCampaign;
}
// All four rules share a grid cell. The tallest sets the space at this
// viewport, so the stage controls stay in place even after text wraps.
function regionBrief(zone){
  return `<p class="storySmall regionBrief">${SECTORS.map(s=>
    `<span${s.terrain===zone.terrain?'':' aria-hidden="true"'}>${s.rule}</span>`
  ).join('')}</p>`;
}
// Inserted in the BETA menu at build time. Sessions keep the last campaign
// selection even when the player takes a detour to a repeatable AI battle.
let arenaOpen=false,joiningAI=false,lastTactic=-1;
const accessStage=n=>profileData.master||CampaignRewards.allowed(profileData,prefFaction,n);
const completedStage=n=>CampaignRewards.done(profileData,prefFaction,n);
const levelState=()=>CampaignRewards.level(profileData.rewardBook.xp);
function showLevel(){
  const {lv,amount,cost}=levelState(),bar=$('commanderBar');
  $('commanderLv').textContent='Lv. '+lv;
  $('commanderXP').textContent=amount+' / '+cost+' XP';
  bar.max=cost;
  bar.value=amount;
  bar.setAttribute('aria-valuetext',amount+' / '+cost+' XP');
  $('commanderProgress').title='다음 레벨 보상 '+CampaignRewards.bonus(lv+1)+' 골드';
}
function launchCampaign(){
  if(!accessStage(stage)||!canLaunch())return;
  const previous=state,enemy=CampaignRewards.opponent(prefFaction,stage);
  arenaOpen=false;
  start({mode:'campaign',teams:[prefFaction,enemy],enemyDeck:CampaignRewards.starters[enemy].slice()});
  if(!state||state===previous)return;
  BattleCinema.begin('launch');$('fieldName').textContent=missionTitle(stage);
}
async function launchArena(){
  if(joiningAI||!canLaunch()||menu!=='stages')return;
  const selected=stage,f=prefFaction,btn=$('go');
  joiningAI=true;
  if(btn){btn.disabled=true;btn.textContent='전술 불러오는 중…'}
  try{
    const zone=Math.floor((selected-1)/5);
    const strategy=await globalThis.campaignPolicy?.(zone);
    if(menu!=='stages'||stage!==selected||prefFaction!==f||!arenaOpen||!canLaunch()||btn!==$('go'))return;
    const rival=FieldStudy.schedule(strategy||{weights:[[.34,.28,.18,.20],[.18,.31,.3,.21],[.27,.2,.36,.17]],source:'offline'},lastTactic);
    lastTactic=rival.picks[0];
    const pick=a=>a[Math.floor(Math.random()*a.length)];
    const enemy=pick(FactionRegistry.active().filter(entry=>entry.id!==f)).id;
    const pool=FactionRegistry.roster(enemy),opposition=[];
    for(const role of ['수호','돌격','화력','제어','지원']){
      const options=pool.filter(u=>u.role===role);
      if(options.length)opposition.push(pick(options).id);
    }
    while(opposition.length<DECK_SIZE)opposition.push(pick(pool.filter(u=>!opposition.includes(u.id))).id);
    const previous=state;
    // All layouts in the selected biome are available in this unranked mode.
    const layout=zone*5+1+Math.floor(Math.random()*5);
    stage=layout;start({mode:'campaign',rival,teams:[f,enemy],enemyDeck:opposition});
    if(!state||state===previous){stage=selected;return}
    BattleCinema.begin('launch');$('fieldName').textContent='AI 대전 · '+sectorFor(layout).name;
    if(!strategy)toast('연구소 연결 대기 · 기본 AI로 진행합니다');
  }finally{joiningAI=false;if(btn?.isConnected){btn.disabled=false;btn.textContent='AI 대전 시작'}}
}
// Use the existing fixed-height briefing space. Mission 1 retains the full biome rule.
function storyBrief(zone){
  const m=missionNumber(stage);
  if(m===1)return regionBrief(zone);
  const tips={
    none:['첫 수송대를 지키며 중앙 대형 광산으로 길을 여세요.',
      '중앙을 두고 교전할 때 캐리어를 비우지 마세요.',
      '적 기지를 압박해 수비를 끌어내고 중앙을 차지하세요.',
      '7라운드부터 6라운드마다 캐리어 기습에 대비하세요.'],
    rockfall:['첫 낙석 전에 우회로를 확보하세요.',
      '낙석 직후 적이 노리는 열린 길을 경계하세요.',
      '바위로 길이 좁아지면 수송대를 두 길로 나누세요.',
      '9라운드부터 낙석 두 번마다 기습에 대비하세요.'],
    vein:['공명이 옮겨 가기 전에 다음 광산을 확인하세요.',
      '공명 광산에 적이 몰리면 다른 광산을 확보하세요.',
      '적이 공명을 따라올 때 빈 수송로를 노리세요.',
      '10라운드부터 기습과 다음 공명 광산 선점에 대비하세요.'],
    pulse:['첫 맥동을 피한 뒤 수송대를 엄호하세요.',
      '맥동 경보가 뜨면 안전한 광산 입구를 먼저 지키세요.',
      '맥동을 피해 우회하는 적의 수송로를 끊으세요.',
      '7라운드부터 맥동 두 번마다 기습에 대비하세요.']
  };
  const notes=SECTORS.map(s=>s.rule);
  return `<p class="storySmall regionBrief">${notes.map(rule=>`<span aria-hidden="true">${rule}</span>`).join('')}<span>${tips[zone.mechanic][m-2]}</span></p>`;
}
function stageScreen(){
  if(!accessStage(stage))stage=CampaignRewards.next(profileData,prefFaction,stage);
  const chapters=Expedition.season().chapters,zone=sectorFor(stage),master=profileData.master;
  const index=Math.floor((stage-1)/5),mission=missionNumber(stage),cleared=completedStage(stage);
  const def=CampaignRewards.reward(stage,prefFaction);
  const foe=CampaignRewards.opponent(prefFaction,stage),difficulty=campaignProfiles[mission-1].level;
  const label=master?'마스터 연습 · 보상 없음':(cleared?'반복':'최초')+'　+'+(cleared?def.repeatXP:def.xp)+' XP　◇'+(cleared?def.repeat:def.first);
  $('main').dataset.region=zone.terrain;
  pane.innerHTML=Expedition.playModes()+(arenaOpen?
    `<div class="arenaBox"><div class="sectionCode">AI　/　${zone.latin}</div><h2>AI 대전</h2>
      <p class="storySmall">연구소 전술을 바탕으로 상대의 편성과 운영이 매판 달라집니다.</p>
      <div class="arenaZones">${chapters.map((c,i)=>`<button data-zone="${i}" aria-pressed="${i===index}">${c.title}</button>`).join('')}</div>
      <div class="arenaPrize">${master?'마스터 연습 · 보상 없음':'승리 +110 XP　◇32　·　무승부 +55 XP　·　패배 +35 XP'}</div>
      <p class="storySmall">지역 내 무작위 전장 · 작전 진척도 유지<br>패배·무승부는 4라운드부터 지급합니다. 중도 이탈 시 보상이 없습니다.</p></div>`:
    `<div class="missionRewardHeading"><h2>${missionTitle(stage)}</h2><button id="rewardPreview" aria-label="작전 보상 보기">${label}</button></div>
      <p class="missionGoal">${FactionRegistry.get(foe).n} · AI Lv.${difficulty}　<span>코리움 ${CFG.goal.toLocaleString('ko-KR')} 또는 캐리어 격침</span></p>
      ${storyBrief(zone)}
      <div class="routes">${chapters.map(c=>`<div class="routeRow"><span>${c.title}</span><div>${c.missions.map(({id})=>{
        const done=completedStage(id),locked=!accessStage(id);
        return `<button data-stage="${id}" aria-label="${missionTitle(id)}${locked?' 잠김':done?' 완료':''}" aria-pressed="${id===stage}" class="${locked?'lockedMission':done?'clearedMission':''}">${missionNumber(id)}${locked?icon('lock'):done?'✓':''}</button>`;
      }).join('')}</div></div>`).join('')}</div>`)+
      (canLaunch()?'':'<small>보유 엘리트 5명을 편성하세요</small>');
  stageControls(true);Expedition.bindModes();
  if(arenaOpen){
    $('go').textContent='AI 대전 시작';$('go').onclick=launchArena;
    pane.querySelectorAll('[data-zone]').forEach(b=>b.onclick=()=>{
      stage=CampaignRewards.next(profileData,prefFaction,Number(b.dataset.zone)*5+5);renderMenu();
    });
  }else{
    pane.querySelectorAll('[data-stage]').forEach(b=>b.onclick=()=>{
      const n=Number(b.dataset.stage);if(!accessStage(n))return RewardUI.preview(n);
      stage=n;save();renderMenu();
    });
    $('rewardPreview').onclick=()=>RewardUI.preview(stage);
    RewardUI.returnButton();
  }
}
function reportReward(r){
  const extra=r.extra?'　Lv.'+r.prior+' → '+r.level+' · 레벨 보상 ◇'+r.extra:'';
  return '<div class="reportReward"><b>+'+r.xp+' XP　◇'+r.base+'</b>'+extra+
    (r.members.length?RewardUI.memberRows(r.members,state.teams[0]):'')+'</div>';
}

function deckScreen(){
  const pool=UNITS.filter(u=>u.faction===prefFaction),owned=usableRoster(prefFaction);
  const captain=deck[0];
  const tile=(u,aboard)=>{
    const leader=aboard&&u.id===captain;
    const portrait='<img src="'+PortraitArt.url(u.id)+'" alt="">';
    const caption='<span><b>'+u.name+'</b><small>'+u.role+'</small></span>';
    const inspect=`<button class="crewInspect" data-unit="${u.id}" aria-label="${u.name} 엘리트 상세">${portrait}${leader?'':caption}</button>`;
    const picker=leader?`<label class="captainPicker"><b>${u.name}</b><small>${icon('crown')}캡틴 · ${u.role}<i aria-hidden="true"></i></small>
      <select id="squadCaptain" aria-label="캡틴 선택">${deck.map(id=>`<option value="${id}" ${id===captain?'selected':''}>${unitById(id).name}</option>`).join('')}</select></label>`:'';
    return `<div class="crewTile ${aboard?'aboard':''} ${leader?'captainSeat':''} ${owned.includes(u.id)?'':'unowned'}">${inspect}${picker}<button class="crewPick" data-pick="${u.id}" aria-label="${u.name} ${aboard?'제외':'탑승'}" ${owned.includes(u.id)?'':'disabled'}>${owned.includes(u.id)?aboard?'−':'＋':icon('lock')}</button></div>`;
  };
  const seats=Array.from({length:DECK_SIZE},(_,i)=>deck[i]?tile(unitById(deck[i]),true):
    i===0?`<div class="vacantSeat vacantCaptain">${icon('crown')} 캡틴</div>`:'<div class="vacantSeat">빈 탑승석</div>');
  pane.innerHTML=`<div class="sectionCode">FORMATION &nbsp;/&nbsp; HANGAR</div><header class="pageHeading"><h2>스쿼드 편성</h2><span>${deck.length} / ${DECK_SIZE} 탑승</span></header>
  <div class="factionTabs">${FactionRegistry.active().map(p=>[p.id,p]).map(([key,f])=>`<button aria-pressed="${key===prefFaction}" data-f="${key}">${f.n}</button>`).join('')}</div><div class="presetLine"><span>스쿼드</span>${[1,2,3].map(n=>`<button data-p="${n}" aria-label="${squadNames[n-1]} 스쿼드" title="${squadNames[n-1]}" aria-pressed="${activePreset===n}">${squadCodes[n-1]}</button>`).join('')}<button id="autoFill">자동 편성</button></div>
  ${Expedition.formationSummary()}<h3 class="subhead">탑승 엘리트 <small class="captainSeatNote">캡틴 · ${CaptainOrders.specials[prefFaction].name} · 10R</small></h3><div class="crewGrid boardedGrid">${seats.join('')}</div>
  <h3 class="subhead">대기 명단 <small>보유 ${owned.length} / ${FactionRegistry.get(prefFaction).elites.length}</small></h3><div class="crewGrid">${pool.filter(u=>!deck.includes(u.id)).map(u=>tile(u,false)).join('')}</div>`;
  pane.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>changeFaction(b.dataset.f));
  pane.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>selectPreset(+b.dataset.p));
  const picker=$('squadCaptain');
  if(picker)picker.onchange=async()=>{
    const saved=await selectSquadCaptain(picker.value);
    renderMenu(true);
    $('squadCaptain')?.focus({preventScroll:true});
    if(saved)uiSound('formation');else rejectAction('편성을 저장할 수 없습니다');
  };
  pane.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>pickFighter(b.dataset.pick));
  pane.querySelectorAll('[data-unit]').forEach(b=>b.onclick=()=>{const scroll=pane.scrollTop;Expedition.openElite(b.dataset.unit,()=>{showMenu('deck');pane.scrollTop=scroll})});
  $('formationCollection').onclick=()=>Expedition.collectionFor(prefFaction);
  $('autoFill').onclick=async()=>{const candidates=pool.filter(u=>owned.includes(u.id)).map(u=>u.id);deck=(candidates.includes(captain)?[captain,...candidates.filter(id=>id!==captain)]:candidates).slice(0,DECK_SIZE);const saved=await savePreset();renderMenu(true);if(saved){Feedback.enter(pane.querySelector('.boardedGrid'));uiSound('formation')}else rejectAction('편성을 저장할 수 없습니다')};
}
function shopScreen(){
  pane.innerHTML=`<div class="sectionCode">SUPPLY &nbsp;/&nbsp; RECRUITMENT</div><h2>보급고</h2><p class="storySmall">골드로 미보유 엘리트를 모집합니다. 기본·작전 전용은 제외됩니다.</p><div class="packs">${Supply.pools().map(({id:f,name,unitCost:price,units,art})=>`<section><div class="packArt">${art.map(key=>`<img src="${tokenUrl(unitById(key))}" alt="">`).join('')}</div><h3>${name}</h3><small>${f==='mixed'?'전체 세력':'지정 세력'} · ${units.length}명</small><button data-pack="${f}" data-count="1">1회 · ◇ ${price}</button><button data-pack="${f}" data-count="10" ${units.length<10?'disabled':''}>10회 · ◇ ${price*10}</button><details><summary>첫 모집 확률 · ${(100/units.length).toFixed(2)}%</summary><p>${units.map(u=>u.name).join(' · ')}</p></details></section>`).join('')}</div><p class="storySmall">${Supply.pools().length?'균등 확률 · 모집한 엘리트는 다음 추첨에서 제외됩니다.':'보급으로 얻을 수 있는 엘리트를 모두 모았습니다.'}</p>`;
  RewardUI.returnButton();
  pane.querySelectorAll('[data-pack]').forEach(b=>b.onclick=()=>packOffer(b.dataset.pack,+b.dataset.count));
}
function settingsScreen(){
  const hasOld=Object.entries(profileDb).some(([key,a])=>key!==LOCAL_COMMAND&&a?.hash);
  pane.innerHTML=`<div class="sectionCode">SYSTEM &nbsp;/&nbsp; ${document.querySelector('.version').textContent}</div><h2>설정</h2><div class="settingRow"><span>게임음</span><button id="toggleSound">${mute?'꺼짐':'켜짐'}</button></div><div class="settingRow"><span>탐사 배경음악</span><button id="toggleMusic" aria-pressed="${FieldMusic.enabled}">${FieldMusic.enabled?'켜짐':'꺼짐'}</button></div>${settingsControls()}<div class="settingRow"><span>진행 데이터</span><b>${volatileStorage?'이번 세션':'이 브라우저에 저장'}</b></div>
  <div class="settingRow"><span>게임 초기화</span><button type="button" id="resetProgress">처음부터 시작</button></div>
  ${hasOld?`<details><summary>기존 지휘관 진행도 열기</summary><form id="legacyForm"><label>지휘관 이름<input name="commander" autocomplete="username" required></label><label>비밀번호<input type="password" name="password" autocomplete="current-password" required></label><button>불러오기</button></form></details>`:''}
  <!-- beta-access --><form class="practiceMode" id="practiceForm"><label for="practiceCode">마스터 모드</label>
  ${profileData.master?'':'<input id="practiceCode" type="password" inputmode="numeric" maxlength="4" autocomplete="off" aria-label="마스터 코드" placeholder="코드 4자리">'}<button id="masterBtn" type="submit">${profileData.master?'해제':'코드 확인'}</button><small role="status" id="practiceNote"></small></form><!-- /beta-access -->`;
  bindSettings();
  globalThis.betaSessionRow?.();
  $('resetProgress').onclick=async()=>{
    if(!window.confirm('현재 지휘관의 스테이지 진행도, 모집한 엘리트, 편성, 크레딧과 환경설정을 초기화할까요? 초기화하면 되돌릴 수 없습니다'))return;
    if(!await resetCurrentProfile()){rejectAction('저장에 실패해 초기화할 수 없습니다');return}
    SkillBook.resetRead();FieldMusic.setEnabled(true,true);window.location.reload();
  };
  $('toggleSound').onclick=toggleAudio;
  $('toggleMusic').onclick=()=>{FieldMusic.toggle();renderMenu()};
  /* beta-access */
  $('practiceForm').onsubmit=event=>{
    event.preventDefault();
    event.currentTarget.dispatchEvent(new Event('beta-master',{bubbles:true}));
  };
  /* /beta-access */
  if(hasOld)$('legacyForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget;try{if(await resumeOldProfile(sanitizeName(form.commander.value),form.password.value)){showMenu('home');toast('기존 편성을 불러왔습니다')}else toast('이름과 비밀번호를 확인하세요')}catch{toast('저장된 프로필을 읽을 수 없습니다')}};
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
function battleSummary(match,viewSide=match.viewSide||0){
  const sides=[viewSide,1-viewSide].map(side=>{
    const roster=match.squadIds[side].map(id=>{
      const deployments=match.captains.filter(cp=>cp.side===side&&cp.id===id);
      const last=deployments.at(-1);
      const sum=key=>deployments.reduce((n,cp)=>n+(cp[key]||0),0);
      return {id,count:deployments.length,deaths:deployments.filter(cp=>!cp.live&&cp.curhp<=0).length,
        state:!last?'reserve':last.live?'active':last.curhp<=0?'fallen':'recalled',
        cost:sum('deploymentCost'),dealt:sum('damageDealt'),taken:sum('damageTaken'),blocked:sum('damageBlocked'),kills:sum('eliteKills')};
    });
    return {side,roster,faction:FactionRegistry.get(match.teams[side]).n,ore:match.corium[side],
      earned:match.deposits[side]+match.plundered[side],rich:match.richDeposits?.[side]||0,spent:match.coriumSpent[side],spilled:match.hullOreLost?.[side]||0,hull:match.carrierHP[side],
      deployed:roster.filter(r=>r.count).length,lost:roster.reduce((n,r)=>n+r.deaths,0)};
  });
  const win=match.winner===viewSide,tie=match.winner===2,duel=match.matchMode==='duel';
  const title=tie?'무승부':duel?(win?'대전 승리':'대전 패배'):(win?'미션 성공':'미션 실패');
  const reason=match.endReason==='both-carriers-lost'?'양측 캐리어 동시 격침':match.endReason==='carrier-destroyed'?(win?'적 캐리어 격침':'아군 캐리어 격침'):match.endReason?.startsWith('round-score')?'라운드 종료 · 보유 코리움 판정':'목표 코리움 도달';
  return {sides,win,tie,duel,title,reason};
}
function showOutcomePopup(){
  const layer=$('outcomeLayer'),report=battleSummary(state);
  layer.dataset.outcome=report.tie?'draw':report.win?'win':'loss';
  $('outcomeMark').innerHTML=report.tie?'=':icon(report.win?'check':'cancel');
  $('outcomeTitle').textContent=report.title;
  updateHUD();layer.showModal();
  $('openBattleReport').focus({preventScroll:true});
}
function openBattleReport(){
  const layer=$('outcomeLayer');
  if(!layer.open||LandscapeGate.blocked())return;
  layer.close();showMenu('result');
  const title=pane.querySelector('.battleReport h2');
  title.tabIndex=-1;title.focus({preventScroll:true});
  if(state.archiveRecorded){state.archiveRecorded=false;toast('전술 교범에 작전 기록이 추가됐습니다')}
}
$('outcomeLayer').onclick=openBattleReport;
$('outcomeLayer').oncancel=event=>{event.preventDefault();openBattleReport()};

function showBattleReport(pane){
  const report=battleSummary(state),[home,away]=report.sides;
  const number=n=>Math.round(n).toLocaleString('ko-KR');
  const duration=Math.floor(state.elapsed-(state.compressedSeconds||0)+1e-8);
  const gap=Math.abs(home.ore-away.ore);
  const note=report.tie?'최종 보유량과 캐리어 상태를 확인하세요':
    state.endReason==='carrier-destroyed'?(report.win?'적 캐리어 격침으로 승리':'캐리어가 격침됐어요. 다음에는 기지 앞에 경계를 배치해 보세요.'):
    `${report.win?'아군':'적군'}이 코리움 ${number(gap)} 우세`+(report.win?'':home.rich<away.rich?' · 중앙 광산 수송로를 확보해 보세요.':home.spent>away.spent?' · 후반 출격 비용을 아껴 보세요.':' · 적 수송로를 견제해 보세요.');
  const rows=[['확보한 코리움','earned'],['그중 중앙 광산','rich'],['사용한 코리움','spent'],['캐리어 피격 유실','spilled'],['최종 코리움','ore'],['캐리어 체력','hull'],['출격 엘리트','deployed'],['전사','lost']];
  pane.dataset.outcome=report.tie?'draw':report.win?'win':'loss';
  const metric=([label,key])=>`<tr><td>${number(home[key])}</td><th scope="row">${label}</th><td>${number(away[key])}</td></tr>`;
  pane.innerHTML=`<article class="battleReport"><header><div><small>${report.duel?'친구대전':state.rival?'AI 대전 · '+[...new Set(state.rival.picks.slice(0,FieldStudy.period(state.round)+1))].map(i=>FieldStudy.labels[i]).join(' → '):missionTitle(state.stageId)}</small><h2>${report.title}</h2><p>${report.reason} · ${state.round}라운드 · ${Math.floor(duration/60)}분 ${duration%60}초</p></div><div class="reportRoutes">${state.rival?'<button class="primary" id="againAI">다시 대전</button>':!report.duel&&!report.win?'<button class="primary" id="retryStage">재도전</button>':''}${state.receipt?`<button id="editSquad">스쿼드 변경</button>${report.win&&!state.rival&&missionNumber(state.stageId)<5?'<button id="nextMission">다음 작전</button>':''}`:''}<button class="${report.win||report.duel?'primary':'secondary'}" id="backLobby">${report.duel?'대전 목록':'작전 선택'}</button></div></header>
    <div class="reportBody"><section><h3>전투 요약</h3><div class="reportScroll" role="region" aria-label="전투 요약 통계" tabindex="0">${state.receipt?reportReward(state.receipt):state.rewardFailed?'<button id="retryReward">보상 저장 재시도</button>':state.settling?'보상 저장 중':''}
    <p class="reportNote">${note}</p><table class="matchTotals"><thead><tr><th>아군 · ${home.faction}</th><td></td><th>적군 · ${away.faction}</th></tr></thead><tbody>${rows.map(metric).join('')}</tbody></table></div></section>
    <section class="squadReport"><div class="reportSwitch"><h3>스쿼드 기록</h3><div>${['아군','적군'].map((label,i)=>`<button type="button" data-report-side="${i}" aria-pressed="${!i}">${label}</button>`).join('')}</div></div><div class="reportRoster reportScroll" role="region" aria-label="엘리트별 전투 기록" tabindex="0"></div></section></div></article>`;
  const statuses={active:'생존',fallen:'전사',recalled:'철수',reserve:'미출격'};
  function roster(side){
    const entries=report.sides[side].roster;
    for(const b of pane.querySelectorAll('[data-report-side]'))b.setAttribute('aria-pressed',String(+b.dataset.reportSide===side));
    const row=r=>`<tr data-unit-state="${r.state}"><th scope="row"><img alt="" src="${PortraitArt.url(r.id)}"><span>${unitById(r.id).name}<small>${statuses[r.state]}${r.count>1?' · 출격 '+r.count+'회':''}${r.count?' · <span aria-label="출격 비용 '+number(r.cost)+' 코리움">◆'+number(r.cost)+'</span>':''}</small></span></th>${[r.dealt,r.taken,r.blocked,r.kills].map(v=>`<td>${r.count?number(v):'—'}</td>`).join('')}</tr>`;
    pane.querySelector('.reportRoster').innerHTML=`<table><thead><tr><th scope="col">엘리트</th><th scope="col">준 피해</th><th scope="col">받은 피해</th><th scope="col">막은 피해</th><th scope="col" title="엘리트 처치">처치</th></tr></thead><tbody>${entries.map(row).join('')}</tbody></table>`;
  }
  for(const b of pane.querySelectorAll('[data-report-side]'))b.onclick=()=>roster(+b.dataset.reportSide);
  roster(0);
  if($('againAI'))$('againAI').onclick=()=>{arenaOpen=true;showMenu('stages');launchArena()};
  if($('retryStage'))$('retryStage').onclick=()=>{stage=state.stageId;launchCampaign()};
  if($('nextMission'))$('nextMission').onclick=()=>{stage=state.stageId+1;save();showMenu('stages')};
  if($('editSquad'))$('editSquad').onclick=()=>showMenu('deck');
  if($('retryReward'))$('retryReward').onclick=()=>settleMatch(state);
  $('backLobby').onclick=()=>{showMenu('stages');if(report.duel)$('friends').click()};
}

function renderMenu(keepDeckPosition=false){
  if(menu==='stages')globalThis.CoriumThree?.prefetchElites?.(deck.slice());
  const sameDeck=keepDeckPosition===true&&menu==='deck';
  const scroll=sameDeck?pane.scrollTop:0;
  const factsOpen=sameDeck&&pane.querySelector('.formationFacts')?.open;
  const changing=pane.dataset.page!==menu;pane.dataset.page=menu;
  const home=menu==='home';if(menu!=='stages')stageControls(false);
  $('main').dataset.screen=menu;
  showLevel();
  updateCreditReadout();
  const musicButton=$('mainAudio');
  musicButton.innerHTML=icon(FieldMusic.enabled?'music':'musicOff');
  musicButton.setAttribute('aria-pressed',String(FieldMusic.enabled));
  musicButton.setAttribute('aria-label',FieldMusic.enabled?'배경음 끄기':'배경음 켜기');
  const missionCount=Expedition.season().chapters.reduce((n,c)=>n+c.missions.length,0);
  $('routeProgress').textContent=padded(Array.from({length:missionCount},(_,i)=>i+1).filter(completedStage).length)+' / '+missionCount+' 작전 완료';
  $('homeFooter').querySelector('.ticks').innerHTML=Array.from({length:missionCount},(_,i)=>`<i class="${completedStage(i+1)?'lit':''}"></i>`).join('');
  closeFormation();
  $('factionReadout').textContent=FactionRegistry.get(prefFaction).n+' · '+squadNames[activePreset-1]+' 스쿼드 · '+deck.length+'/'+DECK_SIZE;
  $('factionPortraits').innerHTML=deck.slice(0,3).map(id=>`<img alt="" src="${PortraitArt.url(id)}">`).join('');
  for(const [screen,id] of Expedition.nav)$(id).setAttribute('aria-current',menu===screen?'page':'false');
  const screen=menuScreens[menu];if(screen)screen();
  else if(menu==='result')showBattleReport(pane);
  if(factsOpen)pane.querySelector('.formationFacts').open=true;
  pane.scrollTop=scroll;
  if(changing)Feedback.enter(pane,menu==='result'?360:215);
  if(changing&&menu==='result')Feedback.play($('main'),[{opacity:.08},{opacity:1}],state.carrierHP.some(hp=>hp<=0)?850:440);
}

const menuScreens={home:homeScreen,stages:stageScreen,elites:Expedition.elites,skills:()=>SkillBook.render(),deck:deckScreen,shop:shopScreen,archive:Expedition.archive,settings:settingsScreen};
for(const [key,id] of Expedition.nav)$(id).onclick=()=>{RewardUI.clear();showMenu(key)};
