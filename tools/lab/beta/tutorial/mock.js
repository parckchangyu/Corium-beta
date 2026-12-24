// The last lesson borrows only the catalog and combat engine. Each setup
// belongs to this visit, including the unused drafts from other factions.
globalThis.TrainingMock=(()=>{
  let visit;
  const number=n=>Math.round(n).toLocaleString('ko-KR');
  const image=id=>`<img alt="" draggable="false" src="${PortraitArt.url(id)}">`;
  const faction=id=>FactionRegistry.get(id).n;
  function start(){
    if(visit||state?.winner===null)return;
    const root=document.createElement('section');
    root.id='trainingMock';
    root.setAttribute('role','dialog');
    root.setAttribute('aria-modal','true');
    root.setAttribute('aria-label','실전 모의전');
    const teams=FactionRegistry.active(),drafts=new Map(teams.map(team=>[team.id,[]]));
    const abort=new AbortController(),options={capture:true,signal:abort.signal};
    visit={root,teams,drafts,team:drafts.has(prefFaction)?prefFaction:teams[0].id,
      abort,field:$('fieldName').textContent,lobby:$('lobbyBtn').textContent,winSave:null};
    $('main').classList.add('hide');
    $('app').append(root);
    root.addEventListener('click',click,{signal:abort.signal});
    $('lobbyBtn').addEventListener('click',exitBattle,options);
    window.addEventListener('keydown',onKey,options);
    setup();
  }
  function setup(){
    const {root,teams}=visit;
    root.dataset.view='setup';
    delete root.dataset.outcome;
    root.hidden=false;
    root.innerHTML=`<header>
      <div><small>훈련 11　/　해안 부두</small><h2>실전 모의전</h2></div>
      <p>코리움 ${number(CFG.goal)} 확보 또는 적 캐리어 격침
        <span>훈련용 80기 · 레벨 1</span></p>
      <button type="button" data-mock-leave>훈련 목록</button>
    </header>
    <div class="mockFormation">
      <section><nav aria-label="세력">${teams.map(t=>
        `<button type="button" data-mock-team="${t.id}">${t.n}</button>`).join('')}</nav>
        <div class="mockUnits" role="group" aria-label="엘리트 선택"></div></section>
      <aside><div class="mockTop"><b aria-live="polite"></b>
        <button type="button" data-mock-fill>추천 편성</button></div>
        <div class="mockSeats" role="group" aria-label="캡틴 지정"></div>
        <small class="mockHint" role="status"></small>
        <button type="button" class="primary" data-mock-go>${icon('play')}모의전 시작</button></aside>
    </div>`;
    roster();
    root.querySelector('[data-mock-team][aria-pressed=true]').focus({preventScroll:true});
  }
  function roster(){
    const {root,team}=visit;
    for(const b of root.querySelectorAll('[data-mock-team]'))b.setAttribute('aria-pressed',b.dataset.mockTeam===team);
    const grid=root.querySelector('.mockUnits');
    grid.innerHTML=FactionRegistry.roster(team).map(u=>
      `<button type="button" data-mock-unit="${u.id}" aria-label="${u.name}, ${u.role}, 사거리 ${u.rng}, 출격 비용 ${u.cost}">
        ${image(u.id)}<span><b>${u.name}</b><small>${u.role} · ◆${u.cost}</small></span>
        <i aria-hidden="true"></i></button>`).join('');
    grid.scrollTop=0;
    refresh();
  }
  function refresh(){
    const {root,team,drafts}=visit,picks=drafts.get(team);
    for(const b of root.querySelectorAll('[data-mock-unit]')){
      const i=picks.indexOf(b.dataset.mockUnit);
      b.setAttribute('aria-pressed',i>=0);
      b.querySelector('i').textContent=i===0?'★':i>0?'✓':'';
    }
    root.querySelector('.mockTop b').textContent=`스쿼드　${picks.length} / ${DECK_SIZE}`;
    root.querySelector('.mockSeats').innerHTML=Array.from({length:DECK_SIZE},(_,i)=>{
      if(!picks[i])return `<div><span>0${i+1}</span>${i?'빈 탑승석':'캡틴'}</div>`;
      const u=unitById(picks[i]);
      return `<button type="button" data-mock-captain="${u.id}" aria-pressed="${i===0}"
          aria-label="${u.name} ${i===0?'캡틴':'캡틴으로 지정'}">
        ${image(u.id)}<b>${u.name}</b><small>◆${u.cost}</small>${icon('crown')}</button>`;
    }).join('');
    const hint=picks.length===DECK_SIZE?'탑승석을 눌러 캡틴 지정':`${DECK_SIZE-picks.length}기 더 선택 · 추천 편성 가능`;
    root.querySelector('.mockHint').innerHTML=`${hint}<br>상대　${faction(seasonOpponent(team,1))} · 초급 AI`;
    root.querySelector('[data-mock-go]').disabled=picks.length!==DECK_SIZE;
  }
  function click(e){
    const button=e.target.closest('button');
    if(!button||button.disabled||LandscapeGate.blocked())return;
    const {drafts,team,root}=visit,picks=drafts.get(team);
    const d=button.dataset;
    if('mockLeave' in d)return finish();
    if('mockRetry' in d){clearBattle();setup();return}
    if('mockGo' in d)return launch();
    if(d.mockTeam){visit.team=d.mockTeam;roster();return}
    if('mockFill' in d)drafts.set(team,SQUAD_STARTERS[team].slice());
    else if(d.mockUnit){
      const i=picks.indexOf(d.mockUnit);
      if(i>=0)picks.splice(i,1);
      else if(picks.length<DECK_SIZE)picks.push(d.mockUnit);
      else{
        root.querySelector('.mockHint').textContent='선택한 대원을 다시 누르면 해제돼요';
        return;
      }
    }else if(d.mockCaptain){
      const i=picks.indexOf(d.mockCaptain);
      if(i>0)[picks[0],picks[i]]=[picks[i],picks[0]];
    }
    refresh();
    if(d.mockCaptain)root.querySelector('[data-mock-captain]').focus({preventScroll:true});
  }
  function launch(){
    const {root,drafts,team}=visit,ids=drafts.get(team),enemy=seasonOpponent(team,1);
    if(ids.length!==DECK_SIZE||root.hidden)return;
    const previous=state;
    startBase({mode:'training-mock',test:true,tacticalStudy:true,campaignDifficulty:true,
      enemyDeck:SQUAD_STARTERS[enemy].slice()},1,{deck:ids.slice(),prefFaction:team});
    if(!state||state===previous){
      root.querySelector('.mockHint').textContent='스쿼드 편성을 다시 확인하세요';
      return;
    }
    $('fieldName').textContent='실전 모의전';
    $('lobbyBtn').textContent='모의전 종료';
    root.dataset.view='battle';root.hidden=true;
    globalThis.CoriumThree?.prefetchElites?.([...ids,...state.squadIds[1]]);
  }
  function report(){
    if(!visit||state?.matchMode!=='training-mock'||state.winner===null)return;
    const {root}=visit,{sides:[us,them],win,tie,reason}=battleSummary(state);
    // Persist the first victory while the report is on screen. Replays keep
    // this same write, including when the next battle is lost or abandoned.
    if(win&&!visit.winSave)visit.winSave=globalThis.Training.recordWin().catch(()=>false);
    const units=state.captains.filter(u=>!u.side);
    const sum=key=>units.reduce((n,u)=>n+(u[key]||0),0);
    const alive=units.filter(u=>u.live).length,chains=sum('trainingChains'),casts=sum('trainingCasts');
    // Squad IDs are disjoint because the two factions are always different.
    const predictions=state.squadIds[0].reduce((n,id)=>n+(state.tacticalStats.units[id]?.predicted||0),0);
    const row=(label,facts,tip)=>`<li><strong>${label}</strong><div><b>${facts}</b><p>${tip}</p></div></li>`;
    const rows=[
      row('채굴과 투자',`채굴 ${number(state.tacticalStats.sides[0].mined)}　·　입고 ${number(state.deposits[0])}　·　사용 ${number(us.spent)}`,
        us.ore>them.ore?'상대보다 많은 코리움을 확보했어요\n추가 지출 전에는 승리까지 남은 양을 확인하세요':
        us.rich<them.rich?'상대가 중앙 광산에서 더 많이 실어 왔어요\n수송로를 지킬 수 있을 때 중앙을 노려 보세요':
        '채굴량과 함께 실제 보유량을 확인하세요\n출격이나 강화에 쓴 코리움은 보유량에서 빠져요'),
      row('출격과 생존',`출격 ${units.length}회　·　전장 생존 ${alive}명　·　전사 ${us.lost}회`,
        !units.length?'엘리트 없이 운영했어요\n수송로에 위협이 보이면 한 명을 보내 호위해 보세요':
        us.lost?'위험한 엘리트는 기지로 이동시켜 캐리어로 철수하면 다시 출격시킬 수 있어요':
        '출격한 엘리트를 잃지 않았어요\n다음에는 어느 수송로에 지원이 필요한지도 살펴보세요'),
      row('전술 연계',`연속 명령 ${chains}회　·　예측 적중 ${predictions}타`,
        predictions?'적이 들어올 칸을 읽었어요\n같은 자리에서도 공격과 이동의 순서에 따라 결과가 달라져요':
        chains?'이동 잔상에서 공격 범위를 확인하고 적이 들어올 빈칸에 공격을 예약해 보세요':
        '같은 엘리트에게 이동과 공격을 연달아 예약하면 도착한 칸에서 공격해요'),
      row('실시간 대응',`액션 중 직접 사용한 스킬 ${casts}회　·　필살기 ${state.commanders[0].spent?'사용':'미사용'}`,
        casts?'액션 중 직접 개입했어요\n다음 교전에서는 스킬을 쓴 뒤 남은 재사용 시간도 확인하세요':
        '적의 공격이 보이면 액션 중에 긴급 회피를 누르고 인접한 빈칸을 골라 보세요')
    ];
    root.dataset.view='report';root.dataset.outcome=win?'win':tie?'draw':'loss';
    root.innerHTML=`<header><div><small>훈련 11　/　모의전 보고서</small><h2>${win?'승리':tie?'무승부':'패배'}</h2></div>
      <p>${reason} · ${state.round}라운드<span>${win?'모의전 완료':'편성을 유지한 채 재도전할 수 있어요'}</span></p>
      <button type="button" class="${win?'':'primary'}" data-mock-retry>다시 편성</button>
      <button type="button" class="${win?'primary':''}" data-mock-leave>${win?'훈련 완료':'훈련 목록'}</button></header>
      <div class="mockReview"><section aria-label="최종 결과">${sidesSummary(us,them)}</section>
      <ul tabindex="0" aria-label="지휘 평가">${rows.join('')}</ul></div>`;
    root.hidden=false;
    root.querySelector('header button.primary').focus({preventScroll:true});
    FieldMusic.update();
  }
  function sidesSummary(us,them){
    return [us,them].map((s,i)=>`<div><small>${i?'적군':'아군'}　${s.faction}</small>
      <b>◆ ${number(s.ore)}</b><span>캐리어 체력　${number(s.hull)}</span></div>`).join('');
  }
  function exitBattle(e){
    if(state?.matchMode!=='training-mock')return;
    e.preventDefault();e.stopImmediatePropagation();
    if(state.winner===null&&confirm('모의전을 종료하고 훈련 목록으로 돌아갈까요?'))finish();
  }
  function onKey(e){
    const {root}=visit;
    if(root.hidden||LandscapeGate.blocked())return;
    if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();finish()}
    if(e.key!=='Tab')return;
    const controls=[...root.querySelectorAll('button:enabled,[tabindex="0"]')];
    const first=controls[0],last=controls.at(-1);
    if(!root.contains(e.target)||e.target===(e.shiftKey?first:last)){
      e.preventDefault();(e.shiftKey?last:first).focus();
    }
  }
  function clearBattle(){
    if(state?.matchMode!=='training-mock')return;
    hidePanels();
    state=null;selection=null;particles=[];shots=[];frameRemainder=0;
    BattleCinema.finish();$('toast').classList.remove('show');
    $('fieldName').textContent=visit.field;$('lobbyBtn').textContent=visit.lobby;
    FieldMusic.update();
  }
  async function finish(){
    const {root,abort,winSave}=visit;
    abort.abort();
    root.inert=true;
    const retry=winSave&&!(await winSave);
    clearBattle();root.remove();visit=null;
    globalThis.Training.finishMock(!!retry);
  }
  return {start,report};
})();
