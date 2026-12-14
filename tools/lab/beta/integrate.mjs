// Keep the frozen Pixi release and its legacy save tests intact. Adapt the
// canonical Three BETA only. Fail the build if upstream anchors move.
export async function integrate(read,write,local){
  const one=(s,from,to)=>{
    if(s.split(from).length!==2)throw Error('BETA missing or ambiguous '+from.slice(0,58));
    return s.replace(from,()=>to);
  };
  const span=(s,a,b,v)=>{
    const i=s.indexOf(a),j=s.indexOf(b,i+1);
    if(i<0||j<0)throw Error('Missing BETA region '+a);
    return s.slice(0,i)+v+'\n'+s.slice(j);
  };
  const update=async(name,fn)=>write('territos/'+name+'.js',await fn(await read('territos/'+name+'.js')));
  await update('v17/season',async s=>await local('routes.js')+'\n'+s.replace(/const SQUAD_STARTERS=.*?;/,
    'const SQUAD_STARTERS=Object.fromEntries(Object.entries(SeasonRoutes).map(([id,plan])=>[id,plan.start]));'));
  await update('v17/rewards',()=>local('season-rewards.js'));
  await update('battle-v15',async s=>{
    // Insert the campaign rules only in the Three beta. Preserve the frozen
    // engine, mirrored LAB policy and the learned repeatable opponent.
    s=one(s,'return campaignProfiles[missionNumber(state.stageId)-1];',
      'return StoryOrders.profile(campaignProfiles[missionNumber(state.stageId)-1]);');
    s=one(s,'CFG.goal*(level>=7 ? .65 : .82)','CFG.goal*(!profile.mission&&level>=7 ? .65 : .82)');
    s=one(s,'  if(profile.level===5&&state.round<16)return;\n  if(profile.level===7&&state.round<10)return;',
      `  if(profile.mission){
    if(!StoryOrders.canReroute(plan))return;
  }else{
    if(profile.level===5&&state.round<16)return;
    if(profile.level===7&&state.round<10)return;
  }`);
    s=one(s,'const plan=assessCampaign(),{profile,mode}=plan;',
      'const plan=StoryOrders.orders(assessCampaign()),{profile,mode}=plan;');
    s=one(s,'const lastReserve=profile.level===3','const lastReserve=!profile.mission&&profile.level===3');
    s=one(s,'if(profile.level>=7&&count>=3',
      'if((!profile.mission&&profile.level>=7||plan.pressure&&profile.level>=5)&&count>=3');
    s=one(s,'if(target && (!attack || (interdict||strategy.cargo)&&target.carry)){',
      'if(target && (plan?.pressure || !attack || (interdict||strategy.cargo)&&target.carry)){');
    s=one(s,'score+=target.carry?4+(strategy.cargo||0):2;',
      'score+=plan?.pressure?(target.carry?16:12):target.carry?4+(strategy.cargo||0):2;');
    s=one(s,`  for(const cp of active().sort((a,b)=>a.id.localeCompare(b.id)))
    orderEliteAI(cp,interdict||mode==='contest'&&plan.target!==null,plan);`,
      `  for(const [index,cp] of active().sort((a,b)=>a.id.localeCompare(b.id)).entries())
    orderEliteAI(cp,interdict||mode==='contest'&&plan.target!==null,StoryOrders.forUnit(plan,index));`);
    return s+'\n;'+await local('story-orders.js')+'\n;'+await local('field-study.js');
  });
  await update('commander',s=>{
    s=one(s,'  storeProfile();startBase(scenario);',`  if(scenario.mode==='campaign'&&!scenario.rival&&!profileData.master&&!CampaignRewards.allowed(profileData,prefFaction,stage))return;
  if(!scenario.rival)storeProfile();
  startBase(scenario);`);
    s=one(s,'  state.attempt=Object.freeze','  if(scenario.rival)state.rival=scenario.rival;\n  state.attempt=Object.freeze');
    s=one(s,"mode:state.matchMode,seasonId:'s1'","mode:scenario.rival?'arena':state.matchMode,faction:state.teams[0],seasonId:'s1'");
    s=one(s,'||state.stageId>unlocked','||(!scenario.rival&&!CampaignRewards.allowed(profileData,prefFaction,state.stageId))');
    s=one(s,'  const attempt=match.attempt;',`  const attempt=match.attempt&&{...match.attempt,result:['win','loss','draw'][match.winner],round:match.round};`);
    s=one(s,"if(match.winner!==0||!",'if(!attempt?.result||!');
    s=one(s,"attempt.mode!=='campaign'||match.settling","!['campaign','arena'].includes(attempt.mode)||match.settling");
    s=one(s,'  prefFaction = faction;\n  activePreset',`  prefFaction = faction;
  if(!profileData.master)stage=CampaignRewards.next(profileData,faction,stage);
  activePreset`);
    // A draw only considers unowned supply units, including within a ten-pack.
    s=one(s,"['either','pack'].includes(CampaignRewards.policy.get(u.id)?.kind)","CampaignRewards.policy.get(u.id)?.kind==='pack'&&(profileData.master||!profileData.owned[f.id].includes(u.id))");
    s=one(s,'  if(!practice&&data.credits<total)return null;',`  const available=pool.units.filter(u=>practice||!data.owned[u.faction].includes(u.id));
  if(available.length<quantity||(!practice&&data.credits<total))return null;`);
    return one(s,'const u=pool.units[Math.floor(Math.random()*pool.units.length)]','const u=available.splice(Math.floor(Math.random()*available.length),1)[0]');
  });
  await update('v17/expedition',async s=>{
    s=one(s,"[['universe','세계관']", "[['rules','룰북'],['universe','세계관']");
    s=one(s,"    if(archiveTab==='universe')",`    if(archiveTab==='rules'){
      body.innerHTML='<h3>동시 지휘 전술</h3><p>두 지휘관이 각자 명령을 내리면 양측 부대가 동시에 움직입니다. 전투가 시작되면 스킬로 실시간 개입할 수 있습니다.</p>'+
        '<h3>커맨드 페이즈</h3><p>트루퍼의 운반로를 정하고 엘리트의 이동과 공격을 예약하세요. 상대가 이동할 칸을 예측해 공격하면 치명타를 노릴 수 있습니다.</p>'+
        '<h3>큰 광산</h3><p>두 채굴 칸이 열려 있으면 가까운 칸에 3기, 다른 칸에 3기를 보냅니다. 7기째부터는 적은 쪽에 한 기씩 배정합니다. 한 칸에서 동시에 채굴하는 아군이 4기 이상이면 그 칸의 채굴 속도가 느려집니다.</p>'+
        '<h3>액션 페이즈</h3><p>예약한 명령이 실행됩니다. 공격이 닿기 전에 긴급 회피를 쓰거나, 속박으로 퇴로를 막으세요.</p>'+
        '<h3>승리</h3><p>목표량의 코리움을 먼저 모으거나 적 캐리어를 파괴하세요. 출격에 쓴 코리움만큼 승리에 필요한 자원도 다시 모아야 합니다.</p>';
      return;
    }
    if(archiveTab==='universe')`);
    s=span(s,'<section class="eliteFieldNotes">','</dialog>',await local('dossier.html'));
    s=one(s,'if(!info.open)info.showModal()', 'if(!info.open){info.showModal();info.scrollTop=0}');
    s=one(s,'aria-pressed="${!friends}">${icon(\'mission\')}싱글 플레이</button>', 'aria-pressed="${!friends&&!arenaOpen}">캠페인</button><button type="button" id="arenaMode" aria-pressed="${!friends&&arenaOpen}">AI 대전</button>');
    s=span(s,"    $('backSingle').onclick=","    const picker=pane",`    $('backSingle').onclick=()=>{arenaOpen=false;stageScreen();uiSound('select')};
    $('arenaMode').onclick=()=>{arenaOpen=true;stageScreen();uiSound('select')};`);
    s=one(s,'done.includes(s.chapters.at(-1).missions.at(-1).id)','done.length===SEASON_COUNT');
    s=one(s,'      const receipt=Object.values(profileData.rewardBook.attempts).find(r=>r.first&&r.stageId===n);','');
    return one(s,'for(const id of CampaignRewards.reward(n).units){',`for(const id of CampaignRewards.reward(n).units){
        if(!CampaignRewards.done(profileData,unitById(id).faction,n))continue;
        const receipt=Object.values(profileData.rewardBook.attempts).find(r=>r.first&&r.stageId===n&&r.faction===unitById(id).faction);`);
  });
  await update('v17/reward-ui',async s=>{
    s=one(s,'  function acquisition(u,origin){',`  function routeLabel(u){
    const {kind,stage:n}=CampaignRewards.policy.get(u.id),fleet=FactionRegistry.get(u.faction).n;
    if(kind==='starter')return fleet+' 기본 편성';
    if(kind==='campaign')return fleet+' · '+missionTitle(n)+' 첫 승리';
    return fleet+' 보급 또는 혼합 보급';
  }
  function acquisition(u,origin){`);
    s=one(s,'return {preview,acquisition,','return {preview,routeLabel,acquisition,');
    // Acquired units no longer appear in the live, duplicate-free supply pool.
    s=one(s,".join(' · ');\n    const route=n?",".join(' · ')||routeLabel(u);\n    const route=n?");
    s=one(s,"Expedition.openElite(u.id,origin);const stats=pane.querySelector('.sheetStats');stats.open=true;stats.scrollIntoView({block:'nearest'})",
      "if(origin)origin();else Expedition.openElite(u.id);pane.querySelector('.eliteSkillSection')?.scrollIntoView({block:'nearest'})");
    s=span(s,'  function preview(n,origin)','  function pickShop(',await local('route-preview.js'));
    s=one(s,"const route=n?'시즌 1 · '","const route=n?fleet+' 세력으로 시즌 1 · '");
    return one(s,"restore=origin;showMenu('stages');preview(n,origin)","restore=origin;arenaOpen=false;showMenu('stages');preview(n,origin,u.faction)");
  });
  await update('v17/shell',async s=>{
    // Strip the legacy offline PIN check from the shipped player.
    s=span(s,"  $('practiceForm').onsubmit=", "  /* /beta-access */", `  $('practiceForm').onsubmit=event=>{
    event.preventDefault();
    event.currentTarget.dispatchEvent(new Event('beta-master',{bubbles:true}));
  };`);
    s=one(s,"'해제':'권한 부여'","'해제':'코드 확인'");
    s=one(s,'  bindSettings();','  bindSettings();\n  globalThis.betaSessionRow?.();');
    s=span(s,'function launchCampaign(){','function deckScreen(){',await local('operations.js'));
    s=one(s,"  updateCreditReadout();\n  const musicButton",`  showLevel();
  updateCreditReadout();
  const musicButton`);
    s=one(s,"padded(stageLimit())+' / '+missionCount+' 작전 개방'","padded(Array.from({length:missionCount},(_,i)=>i+1).filter(completedStage).length)+' / '+missionCount+' 작전 완료'");
    s=one(s,"i<stageLimit()?'lit':''","completedStage(i+1)?'lit':''");
    s=one(s,"report.duel?'친구대전':missionTitle(state.stageId)","report.duel?'친구대전':state.rival?'AI 대전 · '+[...new Set(state.rival.picks.slice(0,FieldStudy.period(state.round)+1))].map(i=>FieldStudy.labels[i]).join(' → '):missionTitle(state.stageId)");
    s=one(s,"!report.duel&&!report.win?'<button", "state.rival?'<button class=\"primary\" id=\"againAI\">다시 대전</button>':!report.duel&&!report.win?'<button");
    s=one(s,"state.stageId<SEASON_COUNT?'<button","report.win&&!state.rival&&missionNumber(state.stageId)<5?'<button");
    s=span(s,'${state.receipt?`<div class="reportReward">','    <p class="reportNote">',`\${state.receipt?reportReward(state.receipt):state.rewardFailed?'<button id="retryReward">보상 저장 재시도</button>':state.settling?'보상 저장 중':''}`);
    s=one(s,"  if($('retryStage'))",`  if($('againAI'))$('againAI').onclick=()=>{arenaOpen=true;showMenu('stages');launchArena()};
  if($('retryStage'))`);
    s=one(s,'보급 크레딧으로 원정대에 합류할 엘리트를 모집하세요','골드로 미보유 엘리트를 모집합니다. 기본·작전 전용은 제외됩니다.');
    s=one(s,'data-count="10">10회','data-count="10" ${units.length<10?\'disabled\':\'\'}>10회');
    s=one(s,'모집 대상 ·','첫 모집 확률 ·');
    s=span(s,'<details><summary>모집 확률 · 중복 보상',`  RewardUI.returnButton();`,"<p class=\"storySmall\">\${Supply.pools().length?'균등 확률 · 모집한 엘리트는 다음 추첨에서 제외됩니다.':'보급으로 얻을 수 있는 엘리트를 모두 모았습니다.'}</p>`;");
    return s;
  });
}
