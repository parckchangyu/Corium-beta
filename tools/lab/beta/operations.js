// Inserted in the BETA menu at build time. Sessions keep the last campaign
// selection even when the player takes a detour to a repeatable AI battle.
let arenaOpen=false,arenaRegion=null,joiningAI=false,lastTactic=-1;
const selectedArenaRegion=()=>arenaRegion??Math.floor((stage-1)/5);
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
  const mission=CampaignMissions.plan(stage,enemy);
  start({mode:'campaign',teams:[prefFaction,enemy],enemyDeck:mission.deck,campaignMission:true});
  if(!state||state===previous)return;
  BattleCinema.begin('launch');$('fieldName').textContent=missionTitle(stage);
}
async function launchArena(){
  if(joiningAI||!arenaOpen||!canLaunch()||menu!=='stages')return;
  const zone=selectedArenaRegion(),f=prefFaction,btn=$('go');
  joiningAI=true;
  if(btn){btn.disabled=true;btn.textContent='전술 불러오는 중…'}
  try{
    const strategy=await globalThis.campaignPolicy?.(zone);
    if(menu!=='stages'||selectedArenaRegion()!==zone||prefFaction!==f||!arenaOpen||!canLaunch()||btn!==$('go'))return;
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
    start({mode:'campaign',rival,arenaLayout:layout,teams:[f,enemy],enemyDeck:opposition});
    if(!state||state===previous)return;
    BattleCinema.begin('launch');$('fieldName').textContent='AI 대전 · '+sectorFor(layout).name;
    if(!strategy)toast('연구소 연결 대기 · 기본 AI로 진행합니다');
  }finally{joiningAI=false;if(btn?.isConnected){btn.disabled=false;btn.textContent='AI 대전 시작'}}
}
// Use the existing fixed-height briefing space. Mission 1 retains the full biome rule.
function storyBrief(zone){
  const m=missionNumber(stage);
  if(m===1)return regionBrief(zone);
  const tips={
    none:['7라운드부터 중앙 채굴 칸 옆을 지켜 기습을 막으세요',
      '중앙을 두고 교전할 때 캐리어를 비우지 마세요',
      '적 기지를 압박해 수비를 끌어내고 중앙을 차지하세요',
      '7라운드부터 6라운드마다 캐리어 기습에 대비하세요'],
    rockfall:['낙석을 피해 7라운드 전까지 중앙 채굴 칸 옆을 지키세요',
      '낙석 직후 적이 노리는 열린 길을 경계하세요',
      '바위로 길이 좁아지면 수송대를 두 길로 나누세요',
      '9라운드부터 낙석 두 번마다 기습에 대비하세요'],
    vein:['7라운드부터 공명이 옮겨 가도 중앙 수송대 곁을 지키세요',
      '공명 광산에 적이 몰리면 다른 광산을 확보하세요',
      '적이 공명을 따라올 때 빈 수송로를 노리세요',
      '10라운드부터 기습과 다음 공명 광산 선점에 대비하세요'],
    pulse:['맥동을 피해 7라운드부터 중앙 수송대 곁을 지키세요',
      '맥동 경보가 뜨면 안전한 광산 입구를 먼저 지키세요',
      '맥동을 피해 우회하는 적의 수송로를 끊으세요',
      '7라운드부터 맥동 두 번마다 기습에 대비하세요']
  };
  const notes=SECTORS.map(s=>s.rule);
  return `<p class="storySmall regionBrief">${notes.map(rule=>`<span aria-hidden="true">${rule}</span>`).join('')}<span>${tips[zone.mechanic][m-2]}</span></p>`;
}
// The compact row preserves the region hint and opens the full briefing
// without moving the stage grid or triggering a new game.
function missionStrip(foe){
  const intel=CampaignMissions.plan(stage,foe);
  const rival=FactionRegistry.get(foe).n;
  const earned=CampaignRewards.medal(profileData,prefFaction,stage);
  const sniper=intel.deck.some(id=>unitById(id).role==='저격');
  const captain=unitById(intel.deck[0]);
  return `<button type="button" class="missionStrip" id="missionBrief" aria-haspopup="dialog"
    aria-label="작전 정보 · ${intel.title} · ${rival} 캡틴 ${captain.name}${sniper?' · 적 저격병 편성':''} · 선택 목표 ${intel.short}">
    <img class="briefPortrait" src="${PortraitArt.url(captain.id)}" alt="" data-captain="${captain.id}">
    <span class="missionGoal">${rival}</span>${sniper?'<span class="marksmanWarning">저격</span>':''}
    <span class="missionSide"${earned?' data-earned':''}>${earned?'★':'훈장'} · ${intel.short}</span><span class="briefOpen">상세 ›</span>
  </button>`;
}
// Show the fixed terrain only. Falling rocks and pulse targets are resolved
// in play, so drawing them here would promise the wrong opening layout.
function missionSurvey(n){
  const {mines,obstacles}=seasonMap(n),zone=sectorFor(n);
  const danger={none:'중앙 광산 2배',rockfall:'낙석 · 암석 차단',vein:'공명 · 채굴 가속',pulse:'맥동 · 구역 피해'};
  const grid=Array.from({length:9},(_,i)=>'M0 '+i+'h8M'+i+' 0v8').join('');
  const reward=CampaignRewards.reward(n,prefFaction);
  const prize=profileData.master?'출격한 캡틴 조각 +1':(completedStage(n)?
    '반복 승리 · '+reward.repeatXP+' XP　◇'+reward.repeat:
    '첫 승리 · '+reward.xp+' XP　◇'+reward.first+(reward.units.length?'　'+unitById(reward.units[0]).name+
      (profileData.owned[prefFaction].includes(reward.units[0])?' 보유 중':' 합류'):''));
  return `<section class="missionSurvey"><svg viewBox="-6 -3.5 12 7" role="img" aria-label="금색 대형 광산 1곳, 보라색 소형 광산 2곳, 고정 장애물 ${obstacles.length}개">
      <g transform="matrix(.71 .40 -.71 .40 0 -3.2)">
        <rect width="8" height="8" fill="currentColor" fill-opacity=".12" stroke="currentColor" stroke-width=".1"/>
        <path d="${grid}" stroke="currentColor" stroke-opacity=".33" stroke-width=".055"/>
        ${obstacles.map(([x,y])=>`<rect x="${x+.07}" y="${y+.07}" width=".86" height=".86" fill="currentColor"/>`).join('')}
        ${mines.map(([x,y],i)=>`<rect x="${x}" y="${y}" width="1" height="1" fill="${i?'#d6a9ff':'#fff1b7'}" stroke="#441e6d" stroke-width=".12"/>`).join('')}
      </g></svg>
      <div><strong>${danger[zone.mechanic]}</strong><small>${prize}</small></div>
      <button type="button" data-trial>한 수 도전 ›</button></section>`;
}
function openMissionBrief(){
  const foe=CampaignRewards.opponent(prefFaction,stage);
  const intel=CampaignMissions.plan(stage,foe);
  const roster=intel.deck.map(unitById);
  const hint=prefFaction==='monarch'&&stage===1?
    '중앙 광산의 채굴 경로를 켜고 첫 기사는 가까운 소형 광산의 수송로를 지키세요':intel.hint;
  const rival=FactionRegistry.get(foe).n;
  const dialog=document.createElement('dialog');
  dialog.id='missionCard';
  dialog.dataset.region=sectorFor(stage).terrain;
  dialog.setAttribute('aria-labelledby','missionCardTitle');
  dialog.innerHTML=`<header><div><small>${missionTitle(stage)}</small><h2 id="missionCardTitle">${intel.title}</h2></div>
      <button type="button" aria-label="작전 정보 닫기" autofocus>닫기 ×</button></header>
    ${missionSurvey(stage)}
    <div class="missionRosterTitle"><b>적군 · ${rival}</b><span>캡틴 필살기 · ${CaptainOrders.specials[foe].name}</span></div>
    <ol>${roster.map((u,i)=>`<li data-role="${u.role}"><img alt="" src="${PortraitArt.url(u.id)}">
      <b>${u.name}</b><span>${i===0?'캡틴 · ':''}${u.role}</span></li>`).join('')}</ol>
    <p class="missionAdvice">${hint}.${missionNumber(stage)===1?' 계속 기지에 머물면 적이 10라운드부터 선체를 노릴 수 있습니다.':''}</p>
    <dl><dt>승리 조건</dt><dd>코리움 ${CFG.goal.toLocaleString('ko-KR')} 확보 또는 적 캐리어 격침</dd>
      <dt>선택 목표</dt><dd>${intel.goal}<small>${MissionHonors.requirement()}</small></dd></dl>
    ${MissionHonors.collection()}${MissionHonors.prep()}`;
  document.body.append(dialog);
  dialog.querySelector('button').onclick=()=>dialog.close();
  dialog.onkeydown=e=>e.stopPropagation();
  const owner=activeProfile,n=stage,epoch=profileData.rewardBook.epoch;
  dialog.querySelector('[data-trial]').onclick=()=>{
    if(!dialog.open||menu!=='stages'||n!==stage||owner!==activeProfile||epoch!==profileData.rewardBook.epoch)return;
    const scroll=dialog.scrollTop,zone=Math.floor((n-1)/5);
    const back=()=>{
      if(owner!==activeProfile||epoch!==profileData?.rewardBook.epoch)return;
      showMenu('stages');
      if(stage===n&&!arenaOpen){
        openMissionBrief();$('missionCard').scrollTop=scroll;
        $('missionCard').querySelector('[data-trial]').focus({preventScroll:true});
      }
    };
    if(zone?Training.district(zone,back):Training.start('D1',false,true,back))dialog.close();
  };
  MissionHonors.bindPrep(dialog);
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  dialog.showModal();
}
function stageScreen(){
  if(!accessStage(stage))stage=CampaignRewards.next(profileData,prefFaction,stage);
  const index=arenaOpen?selectedArenaRegion():Math.floor((stage-1)/5);
  const chapters=Expedition.season().chapters,zone=sectorFor(index*5+1),master=profileData.master;
  const cleared=completedStage(stage);
  const def=CampaignRewards.reward(stage,prefFaction);
  const foe=CampaignRewards.opponent(prefFaction,stage);
  const label=master?'승리 시 출격한 캡틴 조각 +1':(cleared?'반복':'최초')+'　+'+(cleared?def.repeatXP:def.xp)+' XP　◇'+(cleared?def.repeat:def.first);
  $('main').dataset.region=zone.terrain;
  pane.innerHTML=Expedition.playModes()+(arenaOpen?
    `<div class="arenaBox"><div class="sectionCode">AI　/　${zone.latin}</div><h2>AI 대전</h2>
      <p class="storySmall">연구소 전술을 바탕으로 상대의 편성과 운영이 매판 달라집니다</p>
      <div class="arenaZones">${chapters.map((c,i)=>`<button data-zone="${i}" aria-pressed="${i===index}">${c.title}</button>`).join('')}</div>
      <div class="arenaPrize">${master?'승리 시 출격한 캡틴 조각 +1':'승리 +110 XP　◇32　·　무승부 +55 XP　·　패배 +35 XP'}</div>
      <p class="storySmall">${master?'마스터 모드에서는 전용 조각만 받습니다':'승리하면 출격한 캡틴의 전용 조각을 1개 받습니다<br>패배·무승부는 4라운드부터 지급합니다'}<br>중도 이탈 시 보상이 없습니다</p></div>`:
    `<div class="missionRewardHeading"><h2>${missionTitle(stage)}</h2><button id="rewardPreview" aria-label="작전 보상 보기">${label}</button></div>
      ${missionStrip(foe)}
      ${storyBrief(zone)}
      <div class="routes">${chapters.map(c=>`<div class="routeRow"><span>${c.title}${MissionHonors.region(c.missions)}</span><div>${c.missions.map(({id})=>{
        const done=completedStage(id),locked=!accessStage(id);
        const medal=CampaignRewards.medal(profileData,prefFaction,id);
        return `<button data-stage="${id}" ${medal?'data-medal ':''}aria-label="${missionTitle(id)}${locked?' 잠김':done?' 완료':''}${medal?' 훈장 획득':''}" aria-pressed="${id===stage}" class="${locked?'lockedMission':''}">${missionNumber(id)}${locked?icon('lock'):''}</button>`;
      }).join('')}</div></div>`).join('')}</div>`)+
      (canLaunch()?'':'<small>보유 엘리트 5명을 편성하세요</small>');
  stageControls(true);Expedition.bindModes();
  if(arenaOpen){
    $('go').textContent='AI 대전 시작';$('go').onclick=launchArena;
    pane.querySelectorAll('[data-zone]').forEach(b=>b.onclick=()=>{
      arenaRegion=Number(b.dataset.zone);renderMenu();
    });
  }else{
    pane.querySelectorAll('[data-stage]').forEach(b=>b.onclick=()=>{
      const n=Number(b.dataset.stage);if(!accessStage(n))return RewardUI.preview(n);
      stage=n;save();renderMenu();
    });
    $('missionBrief').onclick=openMissionBrief;
    $('rewardPreview').onclick=()=>RewardUI.preview(stage);
    RewardUI.returnButton();
  }
}
function reportReward(r){
  if(r.fragmentsOnly)return '<div class="reportReward"><b>캡틴 · '+unitById(r.captain).name+' 조각 +1</b></div>';
  const extra=r.extra?'　Lv.'+r.prior+' → '+r.level+' · 레벨 보상 ◇'+r.extra:'';
  return '<div class="reportReward"><b>+'+r.xp+' XP　◇'+r.base+'</b>'+extra+
    (r.captain?'<div>캡틴 · '+unitById(r.captain).name+' 조각 +1</div>':'')+
    (r.members.length?RewardUI.memberRows(r.members,state.teams[0]):'')+'</div>';
}
