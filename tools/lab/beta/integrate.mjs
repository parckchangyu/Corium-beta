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
  await update('v17/season',async s=>{
    s=span(s,'function campaignFaction(stage){','function defaultTrooperEconomy()', 'function campaignFaction(stage){return seasonOpponent(prefFaction,stage)}');
    return await local('routes.js')+'\n'+s.replace(/const SQUAD_STARTERS=.*?;/,
    'const SQUAD_STARTERS=Object.fromEntries(Object.entries(SeasonRoutes).map(([id,plan])=>[id,plan.start]));');
  });
  await update('v17/rewards',()=>local('season-rewards.js'));
  // The archive, hand and supply reveal share inspectToken. A selected skill
  // temporarily occupies the notes area on the reverse.
  await update('v17/tactics',async s=>span(s,'    ${back&&!skill&&EliteStories[u.id]?', '    ${skill?`<div class="skillNote">',
    await local('token-details.html')));
  // Arena launches keep the campaign selection. The intro and both
  // music layers use the same biome as the actual battle.
  await update('v17/feedback',s=>one(s,'missionName(stage)','missionName(state.stageId)'));
  await update('v17/sound',s=>{
    s=one(s,'sectorFor(stage)?.music','sectorFor(s.stageId??stage)?.music');
    return one(s,'sectorFor(stage).music','sectorFor(match?.stageId??stage).music');
  });
  await update('battle-v15',async s=>{
    // Preserve the campaign cursor through arena launch, rewards, retries and
    // early exits. Rendering and combat must follow the match's actual map.
    s=one(s,'function start(scenario = {}){',`function start(scenario = {},campaignStage=stage){
  const stage=scenario.rival?scenario.arenaLayout??campaignStage:campaignStage;
  `);
    s=one(s,'x*113.7+stage*17.6','x*113.7+(state?.stageId??stage)*17.6');
    s=one(s,'envFor(W,H,state,stage,','envFor(W,H,state,state.stageId,');
    s=one(s,'function frame(now) {','function frame(now) {\n  const stage=state?.stageId;');
    // Share the live starting budget with the squad preview. Scenario overrides still win.
    s=one(s,'const CFG={command:', 'const CFG={openingCorium:300,command:');
    s=one(s,'scenario.openingFunds?.slice() || [300,300]',
      'scenario.openingFunds?.slice() || [CFG.openingCorium,CFG.openingCorium]');
    // Read one immutable squad snapshot for all deployments. The LAB and
    // skill demo have no account and retain the original level-one roster.
    s=one(s,'function statsFor(id){let u=unitById(id);return {...u}}',`function statsFor(id,side=0){
  // Growth never changes role, basic range or movement. Older duel snapshots may still carry pre-patch values.
  const base=unitById(id);
  return {...(state?.eliteStats?.[side]?.[id]??base),role:base.role,rng:base.rng,mov:base.mov,attack_type:base.attack_type};
}
`);
    s=one(s,'let u=statsFor(id);','let u=statsFor(id,side);');
    s=one(s,'  state.matchMode=scenario.mode', '  state.eliteStats=scenario.eliteStats;\n  state.matchMode=scenario.mode');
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
    // A convoy interception has a concrete objective. The support class
    // should advance to that lane instead of shadowing a friendly hauler.
    s=one(s,'mineDistance[key])*.45-path.length*.08;',
      'mineDistance[key])*(plan?.intercept?1.25:.45)-path.length*.08;');
    s=one(s,"if(allies.length && (cp.role==='수호'||cp.role==='지원'))",
      "if(!plan?.intercept && allies.length && (cp.role==='수호'||cp.role==='지원'))");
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
  await update('commander',async s=>{
    s=one(s,'  storeProfile();startBase(scenario);',`  if(scenario.mode==='campaign'&&!scenario.rival&&!profileData.master&&!CampaignRewards.allowed(profileData,prefFaction,stage))return;
  if(!scenario.rival)storeProfile();
  const squads=scenario.mode==='duel'?[...(scenario.eliteStats||[])]:[];
  squads[scenario.mode==='duel'&&scenario.viewSide===1?1:0]=EliteGrowth.squad(profileData,deck);
  startBase({...scenario,eliteStats:squads});`);
    s=one(s,'  state.attempt=Object.freeze','  if(scenario.rival)state.rival=scenario.rival;\n  state.attempt=Object.freeze');
    s=one(s,"mode:state.matchMode,seasonId:'s1'","mode:scenario.rival?'arena':state.matchMode,faction:state.teams[0],seasonId:'s1'");
    // Capture the reward scope at launch. Never turn a test, study or duel into a paying match.
    s=one(s,'test:practice||','fragmentsOnly:practice,test:');
    s=one(s,'||state.stageId>unlocked','||(!practice&&!scenario.rival&&!CampaignRewards.allowed(profileData,prefFaction,state.stageId))');
    s=one(s,'  const attempt=match.attempt;',`  const attempt=match.attempt&&{...match.attempt,captain:match.commanders?.[0]?.deployed?match.commanders[0].id:null,result:['win','loss','draw'][match.winner],round:match.round};`);
    s=one(s,"if(match.winner!==0||!",`if(attempt?.fragmentsOnly&&(attempt.result!=='win'||!attempt.captain))return;
  if(!attempt?.result||!`);
    s=one(s,"attempt.mode!=='campaign'||match.settling","!['campaign','arena'].includes(attempt.mode)||match.settling");
    s=one(s,'  prefFaction = faction;\n  activePreset',`  prefFaction = faction;
  if(!profileData.master)stage=CampaignRewards.next(profileData,faction,stage);
  activePreset`);
    s=one(s,'  pools(){','  pools(data=profileData){');
    s=one(s,"['either','pack'].includes(CampaignRewards.policy.get(u.id)?.kind)",
      "CampaignRewards.policy.get(u.id)?.kind!=='campaign'||data.owned[f.id]?.includes(u.id)");
    s=one(s,'growth[id]={tier:v.tier,level:v.level}',"growth[id]=EliteGrowth.clean(v)");
    s=one(s,`const results=practice?drawPack(copyData(profileData),pool,quantity,true):
    await economicChange(name,profileData.rewardBook.epoch,data=>drawPack(data,pool,quantity));`,
      `const results=await economicChange(name,profileData.rewardBook.epoch,data=>
    drawPack(data,Supply.pools(data).find(p=>p.id===faction),quantity,practice));`);
    s=one(s,"['credits','owned','rewardBook','journal','unlocked']","['credits','owned','rewardBook','journal','unlocked','growth']");
    s=one(s,'  duplicateCredit:40,\n','');
    s=span(s,'    const duplicate=ids.includes(u.id),refund=', '  }\n  return results;',`    // Free draws keep their original within-pack duplicate rule without granting ownership.
    const duplicate=ids.includes(u.id)||(practice&&results.some(item=>item.id===u.id));
    if(duplicate)EliteGrowth.credit(data,u.id,EliteGrowth.duplicate);
    else if(!practice)ids.push(u.id);
    results.push({id:u.id,duplicate,practice,fragments:duplicate?EliteGrowth.duplicate:0});`);
    return await local('elite-growth.js')+'\n'+s;
  });
  await update('v17/expedition',async s=>{
    s=span(s,'  // Growth costs,','  const opt=',`  const growthAdapter={get:growth,status:u=>EliteGrowth.status(profileData,u.id)};`);
    s=span(s,'<div class="eliteDossierActions expActions">','<dialog class="eliteInfoDialog"','');
    s=one(s,'</span></div><div class="eliteHeaderNumbers">',
      `</span><button type="button" id="sheetInfo" aria-haspopup="dialog" aria-label="\${u.name} 정보" title="정보">\${icon('info')}</button></div><div class="eliteHeaderNumbers">`);
    s=one(s,'  function elites(){',await local('growth-ui.js')+'\n  function elites(){');
    s=one(s,'레벨 <b>${g.level}<small>/${g.maxLevel}</small></b>', '레벨 <b id="eliteLevel">${g.level}<small>/${g.maxLevel}</small></b>${growthButton(u,g)}');
    s=one(s,'<b>0 조각</b>','<b>${fragmentText(g)}</b>');
    s=one(s,'<div class="fragmentTrack" aria-hidden="true"></div>','<div class="fragmentTrack" aria-hidden="true"><i style="width:${fragmentWidth(g)}%"></i></div>');
    s=span(s,'<dl class="eliteQuickStats"','<section class="eliteSkillSection"', '<dl class="eliteQuickStats" aria-label="기본 능력치와 성장 증가량" aria-live="polite">${growthStats(u,g)}</dl>');
    s=one(s,'class="sectionCode eliteUnitCode"',`class="sectionCode eliteUnitCode" \${g.promoted?'data-promoted aria-label="'+u.id+' 승급"':''}`);
    s=one(s,'id="eliteExhibit"','id="eliteExhibit" data-promoted="${g.promoted}"');
    s=one(s,'${tokenFront(u)}','${tokenFront(EliteGrowth.stats(u,g))}');
    s=span(s,"      $('sheetGrow').onclick=", "      return;","      bindGrowth(u,g,info);");
    s=span(s,'  function archive(){','  function formationSummary(){',await local('headquarters/manual.js'));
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
    if(kind==='starter')return fleet+' 기본 편성 · 보급';
    if(kind==='campaign')return fleet+' · '+missionTitle(n)+' 첫 승리 후 보급 가능';
    return fleet+' 보급 또는 혼합 보급';
  }
  function acquisition(u,origin){`);
    s=one(s,'return {preview,acquisition,','return {preview,routeLabel,acquisition,');
    s=one(s,"campaign:'캠페인 전용'","campaign:'캠페인 해금'");
    s=one(s,"route+' 시 합류 · 보급 제외'","route+' 시 합류 · 해금 후 보급 가능'");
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
    s=span(s,'function launchCampaign(){','function deckScreen(){',
      await local('operations.js')+'\n'+await local('squad.js'));
    s=one(s,'id="autoFill"','id="autoFill" aria-haspopup="dialog"');
    s=span(s,"  $('autoFill').onclick=",'}\nfunction shopScreen(){',
      "  $('autoFill').onclick=previewSquad;");
    s=one(s,"  updateCreditReadout();\n  const musicButton",`  showLevel();
  updateCreditReadout();
  const musicButton`);
    s=one(s,"padded(stageLimit())+' / '+missionCount+' 작전 개방'","padded(Array.from({length:missionCount},(_,i)=>i+1).filter(completedStage).length)+' / '+missionCount+' 작전 완료'");
    s=one(s,"i<stageLimit()?'lit':''","completedStage(i+1)?'lit':''");
    s=one(s,"report.duel?'친구대전':missionTitle(state.stageId)","report.duel?'친구대전':state.rival?'AI 대전 · '+[...new Set(state.rival.picks.slice(0,FieldStudy.period(state.round)+1))].map(i=>FieldStudy.labels[i]).join(' → '):missionTitle(state.stageId)");
    s=one(s,"!report.duel&&!report.win?'<button", "state.rival?'<button class=\"primary\" id=\"againAI\">다시 대전</button>':!report.duel&&!report.win?'<button");
    // A master victory without deploying the captain has no receipt. Use
    // campaign access for navigation and reserve the receipt for rewards.
    s=one(s,'${state.receipt?`<button id="editSquad">','${!report.duel?`<button id="editSquad">');
    s=one(s,"state.stageId<SEASON_COUNT?'<button",
      "report.win&&!state.rival&&missionNumber(state.stageId)<5&&accessStage(state.stageId+1)?'<button");
    s=span(s,'${state.receipt?`<div class="reportReward">','    <p class="reportNote">',`\${state.receipt?reportReward(state.receipt):state.rewardFailed?'<button id="retryReward">보상 저장 재시도</button>':state.settling?'보상 저장 중':''}`);
    s=one(s,"  if($('retryStage'))",`  if($('againAI'))$('againAI').onclick=()=>{arenaOpen=true;showMenu('stages');launchArena()};
  if($('retryStage'))`);
    s=span(s,'function shopScreen(){','function settingsScreen(){',await local('headquarters/supply.js'));
    return s;
  });
}
