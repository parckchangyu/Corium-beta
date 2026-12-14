// Public expedition content. Only released seasons and factions enter the menu.
const Expedition=(()=>{
  const seasons=[{id:'s1',title:'FIRST CONTACT',subtitle:'테리토스 원정',planet:'테리토스',released:true,
    prologue:'보랏빛 코리움 광맥을 향해 각 세력의 캐리어가 테리토스에 집결한다',
    chapters:SECTORS.map((zone,i)=>({id:'chapter-'+(i+1),title:zone.name,zone,missions:zone.stages.map((name,j)=>({id:1+j+SECTORS.slice(0,i).reduce((sum,prior)=>sum+prior.stages.length,0),name}))})),
    get relatedFactions(){return reviewFactions().filter(f=>!f.season||f.season===this.id).map(f=>f.id)},get relatedElites(){return this.relatedFactions.map(id=>FactionRegistry.get(id).elites[0])},
    epilogue:null,timeline:['테리토스 발견','각 원정대의 테리토스 진입']}];
  const available=()=>seasons.filter(s=>s.released);
  const nav=[['stages','menuStages','게임 시작','OPERATIONS','mission'],['elites','menuElites','엘리트','ELITES','scan'],
    ['skills','menuSkills','스킬','SKILLS','spark'],['deck','menuDeck','덱 빌딩','FORMATION','deck'],['shop','menuShop','보급소','SUPPLY','crate'],
    ['archive','menuArchive','아카이브','ARCHIVE','route'],['settings','menuSettings','설정','SETTINGS','settings']];
  const filters={faction:'union',role:'',sort:'code',query:'',owned:false};
  let currentSeason='s1',archiveTab='chronicles',archiveRecord=null,selected=null,collectionScroll=0,returnTo=null;
  let sheetOrigin=null;
  function openElite(id,back){selected=id;sheetOrigin=back;showMenu('elites')}
  function rememberElite(){
    const id=selected,origin=sheetOrigin,scroll=pane.scrollTop,key=document.activeElement?.dataset?.skillKey;
    return ()=>{openElite(id,origin);pane.scrollTop=scroll;if(key)[...pane.querySelectorAll('#eliteSkillLinks [data-skill-key]')].find(b=>b.dataset.skillKey===key)?.focus({preventScroll:true})};
  }
  const season=()=>available().find(s=>s.id===currentSeason)||available()[0];
  const publicUnits=()=>SkillCatalog.publicUnits();
  const owned=u=>usableRoster(u.faction).includes(u.id);
  const growth=u=>profileData.growth[u.id]||{tier:1,level:1};
  // Growth costs, refunds and deltas belong to a future growth engine. A missing preview never enables spending.
  let growthEngine=null;
  const growthAdapter={
    get:growth,
    connect(engine){growthEngine=engine},
    preview(u,action){return growthEngine?.preview(u,growth(u),action)??null},
    status(u){const {tier,level}=growth(u);return {tier,level,maxLevel:30,maxTier:5,available:!!growthEngine}}
  };
  const opt=(key,text)=>new Option(text,key);
  function selectOptions(id,options,value,change){
    const el=$(id);el.replaceChildren(...options.map(([k,v])=>opt(k,v)));el.value=value;el.onchange=()=>change(el.value);
  }
  function ownershipMark(u){
    return owned(u)?'':`<i class="ownershipMark" aria-label="미보유" role="img">${icon('lock')}</i>`;
  }
  // Only factions in the current release and season get a page.
  const houses={
    union:{
      title:'UNION',line1:'테리토스의 첫 통신망은 조난 신호를 잇는 데서 시작됐다.',
      line2:'지금도 한 부대가 멈추면 가장 가까운 동료가 먼저 응답한다.',
      seal:'M32 4 39 17 32 23 25 17ZM2 13 22 19 29 26 29 34 8 25ZM62 13 42 19 35 26 35 34 56 25ZM10 30 29 40 29 48 14 40ZM54 30 35 40 35 48 50 40ZM19 46 32 53 45 46 32 61Z'
    },
    black_comet:{
      title:'BLACK COMET',line1:'폐선의 동력을 되살려 날아오른 해적들이 광맥의 신호를 쫓는다.',
      line2:'어제의 선장도 오늘은 사냥감이다. 전리품은 먼저 낚아챈 자의 몫이다.',
      seal:'M60 3 47 29 59 19 43 47Q31 64 15 55Q0 48 7 31L24 12 19 26 44 5 31 25ZM19 33 14 41 19 48 28 49 35 40 35 31 30 36 22 30 23 37Z'
    },
    astra:{
      title:'ASTRA',line1:'아스트라의 방주는 고향 숲에서 가져온 한 그루의 나무다.',
      line2:'대원들의 맥박이 그 뿌리와 맞물리면 상처 위로 새살이 돋는다.',
      seal:'M32 3Q47 19 32 34Q17 19 32 3ZM3 8 13 21 17 12 18 27 29 37 29 48 9 30ZM61 8 51 21 47 12 46 27 35 37 35 48 55 30ZM6 36Q25 41 32 54Q39 41 58 36Q53 53 35 57L32 63 29 57Q11 53 6 36Z'
    },
    monarch:{
      title:'MONARCH',line1:'모나크의 기계 기사들은 기체를 잃어도 이름을 잃지 않는다.',
      line2:'후계기는 전장에 남은 선대의 궤적에서 전투 기록을 이어받는다.',
      seal:'M3 10 20 21 18 7 27 16 32 2 37 16 46 7 44 21 61 10 53 32 42 27 32 21 22 27 11 32ZM12 36 32 26 52 36 48 44 35 36 35 60 29 60 29 36 16 44ZM16 47 24 44 24 56ZM48 47 40 44 40 56Z'
    }
  };
  function crest(id){
    return `<svg class="houseCrest" viewBox="0 0 64 64" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${houses[id].seal}"/></svg>`;
  }
  function list(){
    const roster=publicUnits().filter(u=>u.faction===filters.faction);
    const exact=roster.find(u=>u.id===filters.query.trim().toUpperCase());
    const results=exact?[exact]:SkillCatalog.searchUnits(roster,filters.query);
    const pool=results.filter(u=>(!filters.role||u.role===filters.role)&&(!filters.owned||owned(u)));
    pool.sort((a,b)=>(filters.sort==='cost'?a.cost-b.cost:filters.sort==='level'?growth(b).level-growth(a).level:filters.sort==='name'?a.name.localeCompare(b.name,'ko'):0)||a.id.localeCompare(b.id));
    $('collectionCount').textContent=pool.length+'명';
    $('collectionList').innerHTML=pool.map(u=>`<button class="crewTile collectUnit ${owned(u)?'':'unowned'}" data-elite="${u.id}" aria-label="${u.name}, ${FactionRegistry.get(u.faction).n}, ${u.role}, 레벨 ${growth(u).level}, 출격 비용 ${u.cost}, ${owned(u)?'보유':'미보유'}"><img loading="lazy" decoding="async" src="${PortraitArt.url(u.id)}" alt=""><span><b>${u.name}</b><small>${u.role} <em>◆ ${u.cost}</em></small></span>${ownershipMark(u)}</button>`).join('')||'<p>조건에 맞는 엘리트가 없습니다</p>';
    $('collectionList').onclick=e=>{const button=e.target.closest('[data-elite]');if(!button)return;collectionScroll=pane.scrollTop;const id=button.dataset.elite;
      sheetOrigin=null;selected=id;uiSound('select');elites();pane.scrollTop=0};
  }
  function elites(){
    globalThis.EliteDossier?.close();
    const u=selected&&publicUnits().find(u=>u.id===selected);
    if(u){
      const g=growthAdapter.status(u),f=FactionRegistry.get(u.faction);
      pane.innerHTML=`<div class="eliteSheet eliteDossier ${owned(u)?'':'unowned'}"><section class="eliteExhibit" id="eliteExhibit" aria-label="${u.name} 3D 모델">
<div class="eliteModelIdentity"><button type="button" id="sheetBack" class="eliteBack" aria-label="뒤로 가기" title="뒤로 가기"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg></button></div>
<div class="eliteModelStage" data-model-stage><div class="eliteModelFallback" data-model-status role="status">모델 불러오는 중</div></div>
</section>
<article class="eliteDossierRead">
<header class="eliteDossierHeader"><div class="eliteNameBlock"><div class="eliteFactionLine">${f.n} · ${u.role}</div><div class="eliteTitleLine"><small class="sectionCode eliteUnitCode">${u.id}</small><h2>${u.name}</h2><span class="eliteOwnership ${owned(u)?'owned':'locked'}" role="img" aria-label="${owned(u)?'보유':'미보유'}" title="${owned(u)?'보유':'미보유'}">${icon(owned(u)?'check':'lock')}</span></div><div class="eliteHeaderNumbers"><span>소환 <b class="eliteCorium">◆ ${u.cost}</b></span><span>레벨 <b>${g.level}<small>/${g.maxLevel}</small></b></span></div></div><figure class="eliteTokenDisplay"><button id="sheetToken" class="sheetToken" aria-label="${u.name} 토큰 열기">${tokenFront(u)}</button></figure></header>
<div class="fragmentRead eliteDossierProgress"><div><span>조각 경험치</span><b>0 조각</b></div><div class="fragmentTrack" aria-hidden="true"></div></div>
<dl class="eliteQuickStats" aria-label="기본 능력치">${[['체력',u.hp],['공격',u.atk],['방어',Number((u.defense*100).toFixed(2))+'%'],['속도',u.spd],['사거리',u.rng],['이동',u.mov]].map(([label,value])=>'<div><dt>'+label+'</dt><dd>'+value+'</dd></div>').join('')}</dl>
<section class="eliteSkillSection" aria-label="보유 스킬"><h3>보유 스킬 <small id="eliteSkillCount"></small></h3><div class="skillLinks" id="eliteSkillLinks"></div></section>
<div class="eliteDossierActions expActions"><button type="button" id="sheetGrow" aria-expanded="false" aria-controls="growState">${icon('stats')}성장</button><button type="button" id="sheetInfo" aria-haspopup="dialog">${icon('info')}정보</button></div>
<p id="growState" hidden>조각을 모아 레벨을 올리는 기능은 준비 중입니다</p>
<dialog class="eliteInfoDialog" id="eliteInfoDialog" aria-labelledby="eliteInfoTitle"><header><div><small class="sectionCode">${u.id}</small><h3 id="eliteInfoTitle">${u.name} · 정보</h3></div><button type="button" id="eliteInfoClose" aria-label="정보 닫기">${icon('cancel')}</button></header><p class="unitRecord unitStory">${EliteStories[u.id]?.map(line=>/[.!?…]$/.test(line)?line:line+'.').join(' ')||f.lore}</p>
<section class="eliteFieldNotes">
  <p class="unitRecord"><span class="recordLabel">유닛 특징</span><span><b>${u.role} · ${u.specialty}</b>${u.tactics}</span></p>
  <p class="unitRecord"><span class="recordLabel">유닛 약점</span><span>${u.weakness}</span></p>
</section>
<p class="unitRecord supplyRoute"><span class="recordLabel">획득 경로</span><span>${RewardUI.routeLabel(u)}</span></p>

</dialog>
</article></div>`;
      SkillBook.links(u);
      if(globalThis.EliteDossier)EliteDossier.mount($("eliteExhibit"),u.id);
      $('sheetToken').onclick=()=>inspectToken(u.id);
      $('sheetBack').onclick=()=>{if(sheetOrigin){const back=sheetOrigin;sheetOrigin=null;selected=null;back();return}selected=null;elites();pane.scrollTop=collectionScroll};
      const info=$('eliteInfoDialog');
      $('sheetInfo').onclick=()=>{uiSound('open');if(!info.open){info.showModal();info.scrollTop=0}};
      $('eliteInfoClose').onclick=()=>{uiSound('close');info.close()};
      info.addEventListener('click',e=>{if(e.target===info){const b=info.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)info.close()}});
      info.addEventListener('close',()=>{$('sheetInfo')?.focus({preventScroll:true})});
      $('sheetGrow').onclick=()=>{const text=$('growState');text.hidden=!text.hidden;$('sheetGrow').setAttribute('aria-expanded',String(!text.hidden))};
      return;
    }
    const visible=publicUnits(),available=reviewFactions();
    const rows=Object.keys(houses).map(id=>[available.find(f=>f.id===id),visible.filter(u=>u.faction===id)]).filter(([f,roster])=>f&&roster.length);
    if(!rows.length){pane.textContent='현재 공개된 엘리트가 없습니다';return}
    const [current]=rows.find(([f])=>f.id===filters.faction)||rows[0];
    filters.faction=current.id;
    const house=houses[current.id];
    pane.innerHTML=`<section class="factionCollection" data-house="${current.id}">
      <div class="houseTabs" role="group" aria-label="엘리트 세력">
        ${rows.map(([f,roster])=>`<button type="button" data-house-tab="${f.id}" aria-pressed="${f===current}">${crest(f.id)}${f.n}<small aria-label="보유 ${roster.filter(owned).length}명">${roster.filter(owned).length}/${roster.length}</small></button>`).join('')}
      </div>
      <header class="houseHero">
        ${crest(current.id)}
        <div class="houseLore"><h2>${current.n}<small>${house.title}</small></h2>
          <p>${house.line1} <span>${house.line2}</span></p>
        </div>
        <img class="houseShip" src="./assets/three/carriers/banner-${current.id}.webp" alt="${current.n} 캐리어">
      </header>
      <div class="houseFilters"><input id="eliteQuery" type="search" aria-label="이름, 코드, 병과, 스킬 검색" placeholder="이름 · 코드 · 스킬"><select id="eliteRole" aria-label="병과"></select><select id="eliteSort" aria-label="정렬"></select><label><input id="ownedOnly" type="checkbox"> 보유만</label><span id="collectionCount" aria-live="polite"></span></div>
      <div id="collectionList" class="crewGrid"></div>
    </section>`;
    pane.querySelectorAll('[data-house-tab]').forEach(tab=>tab.onclick=()=>{
      const id=tab.dataset.houseTab;
      if(id!==filters.faction){
        filters.faction=id;filters.query='';uiSound('select');elites();
        pane.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
      }
      collectionScroll=pane.scrollTop=0;
    });
    const set=(k,v)=>{filters[k]=v;list()};
    selectOptions('eliteRole',[['','전체 병과'],...['수호','돌격','화력','제어','지원'].map(v=>[v,v])],filters.role,v=>set('role',v));
    selectOptions('eliteSort',[['code','코드순'],['name','이름순'],['cost','비용순'],['level','레벨순']],filters.sort,v=>set('sort',v));
    $('ownedOnly').checked=filters.owned;$('ownedOnly').onchange=e=>set('owned',e.target.checked);
    $('eliteQuery').value=filters.query;$('eliteQuery').oninput=e=>set('query',e.target.value);list();
  }
  function collectionFor(id){Object.assign(filters,{faction:id,role:'',query:'',owned:false});selected=null;collectionScroll=0;showMenu('elites')}
  function records(s){
    const done=missionLog(s.id).completed;
    const items=[{id:'intro',title:'프롤로그',body:s.prologue,open:true}];
    for(const c of s.chapters){
      items.push({id:c.id,title:c.title,body:[c.zone.rule,c.story||'정식 시나리오 원고 준비 중'].join(' '),open:s.id==='s1'?unlocked>=c.missions[0].id:done.includes(c.missions[0].id)||c===s.chapters[0]});
      for(const m of c.missions)items.push({id:'mission-'+m.id,title:missionTitle(m.id),body:`${missionTitle(m.id)} 작전 완료 · 지역 지휘 기록입니다`,open:done.includes(m.id)});
    }
    const stories=['흩어진 작업조가 수송로 복구에 합류했다','고립된 갱도에서 전문 장비와 대원들을 확보했다','공명 조사대가 실종 수송대의 흔적을 찾았다','미지의 신호를 확인하고 다음 탐사를 준비한다'];
    for(const n of done.filter(n=>n>=1&&n<=SEASON_COUNT)){

      for(const id of CampaignRewards.reward(n).units){
        if(!CampaignRewards.done(profileData,unitById(id).faction,n))continue;
        const receipt=Object.values(profileData.rewardBook.attempts).find(r=>r.first&&r.stageId===n&&r.faction===unitById(id).faction);
        const u=unitById(id),joined=receipt?.members.find(m=>m.id===id)?.status==='joined';
        items.push({id:CampaignRewards.eventKey(n,id),title:u.name+' · '+(joined?'원정대 합류':'개인 작전 기록'),open:true,
          body:FactionRegistry.get(u.faction).n+' · '+missionTitle(n)+'<br>'+stories[Math.floor((n-1)/5)]+'<br>'+(EliteStories[id]?.[0]||'')});
      }
    }
    items.push({id:'epilogue',title:'에필로그',body:s.epilogue||'정식 시나리오 원고 준비 중',open:done.length===SEASON_COUNT});
    return items;
  }
  function rememberRecords(s){
    const log=missionLog(s.id),added=records(s).filter(r=>r.open&&!log.unlocked.includes(r.id));
    log.unlocked.push(...added.map(r=>r.id));
    return added.length;
  }
  function archive(){
    const s=season(),factions=reviewFactions();
    pane.innerHTML=`<div class="sectionCode">ARCHIVE &nbsp;/&nbsp; TERRITOS</div><h2>아카이브</h2><div class="factionTabs archiveTabs">${[['rules','룰북'],['universe','세계관'],['factions','세력 기록'],['chronicles','시즌 시나리오'],['timeline','연대기']].map(([key,name])=>`<button data-archive="${key}" aria-pressed="${archiveTab===key}">${name}</button>`).join('')}</div><div id="archiveBody"></div>`;
    pane.querySelectorAll('[data-archive]').forEach(b=>b.onclick=()=>{archiveTab=b.dataset.archive;archive();uiSound('select')});
    const body=$('archiveBody');
    if(rememberRecords(s))storeProfile();
    if(archiveTab==='rules'){
      body.innerHTML='<h3>동시 지휘 전술</h3><p>두 지휘관이 각자 명령을 내리면 양측 부대가 동시에 움직입니다. 전투가 시작되면 스킬로 실시간 개입할 수 있습니다.</p>'+
        '<h3>커맨드 페이즈</h3><p>트루퍼의 운반로를 정하고 엘리트의 이동과 공격을 예약하세요. 상대가 이동할 칸을 예측해 공격하면 치명타를 노릴 수 있습니다.</p>'+
        '<h3>큰 광산</h3><p>두 채굴 칸이 열려 있으면 가까운 칸에 3기, 다른 칸에 3기를 보냅니다. 7기째부터는 적은 쪽에 한 기씩 배정합니다. 한 칸에서 동시에 채굴하는 아군이 4기 이상이면 그 칸의 채굴 속도가 느려집니다.</p>'+
        '<h3>액션 페이즈</h3><p>예약한 명령이 실행됩니다. 공격이 닿기 전에 긴급 회피를 쓰거나, 속박으로 퇴로를 막으세요.</p>'+
        '<h3>승리</h3><p>목표량의 코리움을 먼저 모으거나 적 캐리어를 파괴하세요. 출격에 쓴 코리움만큼 승리에 필요한 자원도 다시 모아야 합니다.</p>';
      return;
    }
    if(archiveTab==='universe'){body.innerHTML='<h3>테리토스와 코리움</h3><p>새로 발견된 행성 테리토스에는 보랏빛 코리움 광맥이 있다 각 원정대가 채취와 수송로 확보에 나섰다</p><p>캐리어는 원정대의 공중 정박지다 트루퍼가 광물을 운반하고 엘리트가 수송로를 지킨다 코리움의 기원은 아직 확인되지 않았다</p><h3>탐사 지역</h3><p>'+s.chapters.map(c=>c.title).join(' · ')+'</p><h3>원정대 기록</h3><p>'+s.relatedElites.map(unitById).filter(u=>u&&factions.some(f=>f.id===u.faction)).map(u=>u.name).join(' · ')+'</p>';return}
    if(archiveTab==='factions'){
      const f=factions.find(f=>f.id===archiveRecord)||factions[0];
      body.innerHTML=`<div class="expActions">${factions.map(p=>`<button data-file="${p.id}" aria-pressed="${p.id===f.id}">${p.n}</button>`).join('')}</div><article class="factionFile"><img alt="" src="${tokenUrl(unitById(f.elites[0]))}"><div><h3>${f.n}</h3><p>${f.lore}</p>${(f.archive||[]).map(line=>'<p>'+line+'</p>').join('')}<p>${f.token} · ${FieldAbilities.list(unitById(f.elites[0]))[0].name}</p><button id="fileCollection">소속 엘리트 ${f.elites.length}명</button> ${returnTo?'<button id="fileReturn">엘리트 상세로</button>':''}</div></article>`;
      body.querySelectorAll('[data-file]').forEach(b=>b.onclick=()=>{archiveRecord=b.dataset.file;archive()});$('fileCollection').onclick=()=>collectionFor(f.id);
      if($('fileReturn'))$('fileReturn').onclick=()=>{selected=returnTo;returnTo=null;showMenu('elites')};return;
    }
    if(archiveTab==='timeline'){
      const log=missionLog(s.id);body.innerHTML='<h3>'+s.subtitle+'</h3><ol>'+[...s.timeline,...s.chapters.flatMap(c=>c.missions.filter(m=>log.completed.includes(m.id)).map(m=>missionTitle(m.id)+' 작전 완료'))].map(t=>'<li>'+t+'</li>').join('')+'</ol>';return;
    }
    const log=missionLog(s.id),rows=records(s),availableRows=rows.filter(x=>x.open||log.unlocked.includes(x.id));
    const active=availableRows.find(r=>r.id===archiveRecord);
    body.innerHTML=`<h3>${s.title} · ${s.subtitle}</h3><div class="archiveRecords">${rows.map(r=>{const open=availableRows.includes(r);return `<button data-record="${r.id}" aria-pressed="${active===r}" ${open?'':'disabled'}>${open?r.title:icon('lock')+' 잠긴 기록'}${open&&!log.read.includes(r.id)?'<i aria-label="읽지 않음">●</i>':''}</button>`}).join('')}</div><article class="recordText" aria-live="polite">${active?'<h3>'+active.title+'</h3><p>'+active.body+'</p>':'열람할 기록을 선택하세요'}</article>`;
    if(available().length>1){const picker=document.createElement('select');picker.setAttribute('aria-label','기록 시즌');picker.replaceChildren(...available().map(s=>opt(s.id,s.title)));picker.value=s.id;picker.onchange=()=>{currentSeason=picker.value;archiveRecord=null;archive()};body.prepend(picker)}
    body.querySelectorAll('[data-record]:not(:disabled)').forEach(b=>b.onclick=()=>{archiveRecord=b.dataset.record;if(!log.read.includes(archiveRecord))log.read.push(archiveRecord);if(!log.unlocked.includes(archiveRecord))log.unlocked.push(archiveRecord);storeProfile();uiSound('open');archive()});
  }
  function formationSummary(){
    const roster=deck.map(unitById).filter(Boolean),costs=roster.map(u=>u.cost);
    const counts=new Map();for(const u of roster)counts.set(u.role,(counts.get(u.role)||0)+1);
    return `<details class="formationFacts"><summary>편성 분석</summary><p>평균 ◆${costs.length?(costs.reduce((a,b)=>a+b,0)/costs.length).toFixed(1):0}　최소 ◆${costs.length?Math.min(...costs):0}　최대 ◆${costs.length?Math.max(...costs):0}</p><p>${[...counts].map(([k,v])=>k+' '+v).join(' · ')}　${FieldAbilities.list(FactionRegistry.roster(prefFaction)[0])[0].name}</p><button id="formationCollection">엘리트 컬렉션</button></details>`;
  }
  function playModes(friends=false){
    const published=available(),active=season(),number=padded(published.indexOf(active)+1);
    const picker=`<details class="seasonPicker"><summary aria-label="시즌 선택, 시즌 ${number} ${active.title}"><span>시즌 <b>${number}</b></span><span class="seasonName">${active.title}</span><i aria-hidden="true"></i></summary><div class="seasonList">${published.map((s,i)=>`<button type="button" data-season="${s.id}" aria-pressed="${s.id===active.id}"><span>${padded(i+1)}</span><b>${s.title}</b>${s.id===active.id?icon('check'):''}</button>`).join('')}</div></details>`;
    return `<div class="operationBar"><div class="operationModes" role="group" aria-label="플레이 방식"><button id="backSingle" type="button" aria-pressed="${!friends&&!arenaOpen}">캠페인</button><button type="button" id="arenaMode" aria-pressed="${!friends&&arenaOpen}">AI 대전</button><button id="friends" type="button" aria-pressed="${friends}">친구대전</button></div>${friends?'':picker}</div>`;
  }
  function friendsScreen(){
    stageControls(false);
    pane.innerHTML=playModes(true)+'<h2>친구대전</h2><p class="storySmall">초대 링크로 함께하는 1:1 대전은 준비 중입니다</p>';
    bindModes(true);
  }
  function bindModes(friends=false){
    $('friends').onclick=()=>{if(!friends){friendsScreen();$('friends').focus({preventScroll:true});uiSound('open')}};
    $('backSingle').onclick=()=>{arenaOpen=false;stageScreen();uiSound('select')};
    $('arenaMode').onclick=()=>{arenaOpen=true;stageScreen();uiSound('select')};
    const picker=pane.querySelector('.seasonPicker');
    if(!picker)return;
    for(const button of picker.querySelectorAll('[data-season]'))button.onclick=()=>{
      const id=button.dataset.season;
      if(id!==currentSeason){currentSeason=id;stage=season().chapters[0].missions[0].id;renderMenu()}
      else picker.open=false;
      pane.querySelector('.seasonPicker summary')?.focus({preventScroll:true});
    };
  }
  document.addEventListener('pointerdown',event=>{
    const open=document.querySelector('.seasonPicker[open]');
    if(open&&!open.contains(event.target))open.open=false;
  });
  document.addEventListener('keydown',event=>{
    if(event.key!=='Escape')return;
    const open=document.querySelector('.seasonPicker[open]');
    if(open){event.preventDefault();event.stopImmediatePropagation();open.open=false;open.querySelector('summary').focus()}
  },true);
  return {nav,openElite,rememberElite,rememberRecords,available,season,elites,archive,collectionFor,formationSummary,playModes,bindModes,growthAdapter};
})();

function settingsControls(){
  const p=profileData.menuPrefs;
  const toggle=(key,name)=>`<div class="settingRow"><span>${name}</span><button data-pref="${key}" aria-pressed="${p[key]}">${p[key]?'켜짐':'꺼짐'}</button></div>`;
  const volume=(key,name)=>`<label class="settingRow">${name}<span><input data-volume="${key}" aria-label="${name}" type="range" min="0" max="100" value="${p[key]}"> <output>${p[key]}%</output></span></label>`;
  return volume('musicVolume','배경음 음량')+volume('sfxVolume','게임음 음량')+
    `<details><summary>화면 · 조작</summary><div class="settingRow"><span>그래픽 품질</span><button id="qualityMode">${p.quality==='low'?'절전':'자동'}</button></div><div class="settingRow"><span>최대 프레임</span><button id="frameLimit">${p.fps} FPS</button></div>`+
    toggle('particles','파티클')+toggle('reduceMotion','동작 줄이기')+(typeof navigator.vibrate==='function'?toggle('vibration','터치 진동'):'')+'</details>';
}
function bindSettings(){
  const p=profileData.menuPrefs;
  function apply(){globalThis.CORIUM_VIEW=p;document.documentElement.classList.toggle('reduceFx',p.reduceMotion);FieldSound.setLevels();FieldMusic.update()}
  function persist(){if(!storeProfile())toast('이 기기에 설정을 저장할 수 없습니다')}
  for(const button of pane.querySelectorAll('[data-pref]'))button.onclick=()=>{const key=button.dataset.pref;p[key]=!p[key];button.setAttribute('aria-pressed',String(p[key]));button.textContent=p[key]?'켜짐':'꺼짐';apply();persist()};
  for(const input of pane.querySelectorAll('[data-volume]')){input.oninput=()=>{p[input.dataset.volume]=input.valueAsNumber;input.nextElementSibling.textContent=input.value+'%';apply()};input.onchange=persist}
  $('qualityMode').onclick=e=>{p.quality=p.quality==='low'?'auto':'low';e.currentTarget.textContent=p.quality==='low'?'절전':'자동';apply();persist()};
  $('frameLimit').onclick=e=>{p.fps=p.fps===30?60:30;e.currentTarget.textContent=p.fps+' FPS';apply();persist()};
}
