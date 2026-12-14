// Installed only by the Three.js BETA builder. Ordinary players never receive
// an owner token, authorization decisions or other players' saves.
(async function betaPortal(){
  // Offline renderer QA has no account service. Browser portal QA opts in
  // explicitly and intercepts the endpoint with an isolated test service.
  if(['127.0.0.1','localhost','[::1]'].includes(location.hostname)&&!new URLSearchParams(location.search).has('portal'))return;
  const build='__BUILD__',endpoint='__ENDPOINT__';
  const NS='corium:beta:v2:', AUTH=NS+'auth';
  const dialog=document.createElement('dialog');
  dialog.className='coriumPanel';document.body.append(dialog);
  let user=null,masterKey='',changing=false,auth=null,closing=false,cloudReady=false;
  let closeView=()=>{},syncing=null,conflict=false,lastSave='',retryAt=0,lockLogin=true;
  const errorText=e=>({
    auth:'아이디와 비밀번호를 확인하세요. 이미 가입한 아이디라면 로그인하세요.',
    credentials:'영문 소문자·숫자·밑줄 3~20자와 비밀번호 8자 이상을 사용하세요.',
    denied:'관리자 계정에서만 사용할 수 있어요.',
    locked:'마스터 코드를 확인하세요.',
    rate:'잠시 후 다시 시도하세요.',conflict:'다른 기기의 저장본이 있어요. 동기화를 확인하세요.',
    missing:'현재 빌드의 검증 표본이 부족해요.',large:'저장할 데이터가 너무 커요.'
  }[e.message]||'서버 연결을 확인하고 다시 시도하세요.');
  function panel(title,html,compact=true,required=false){
    closeView();closeView=()=>{};lockLogin=required;
    dialog.classList.toggle('compact',compact);
    dialog.innerHTML='<header><div><small>CORIUM　/　BETA</small><b></b></div>'+
      (required?'':'<button type="button" id="labClose">닫기</button>')+'</header><article>'+html+
      '<div class="hint" id="cloudHint" role="status"></div></article>';
    dialog.querySelector('header b').textContent=title;
    if(!required)$('labClose').onclick=()=>dialog.close();
    if(!dialog.open)dialog.showModal();
    dialog.scrollTop=0;
  }
  dialog.oncancel=e=>{if(lockLogin)e.preventDefault()};
  dialog.onclose=()=>{if(!dialog.open){closeView();closeView=()=>{};}};
  function notice(msg){if($('cloudHint'))$('cloudHint').textContent=msg}
  function link(title,handler){
    const b=document.createElement('button');b.className='labLink';b.textContent=title;b.hidden=true;
    b.onclick=handler;document.querySelector('.mastEnd').prepend(b);return b;
  }
  const accountLink=link('계정',accountView);
  accountLink.classList.add('accountLink');
  const ai=link('AI 연구소',()=>research('ai'));
  const balance=link('밸런스 연구소',()=>research('balance'));
  function header(){
    const unlocked=!!(user&&profileData.master&&masterKey);
    balance.hidden=ai.hidden=!unlocked;accountLink.hidden=!user;
    accountLink.textContent=user?user.name+(conflict?' !':retryAt?' ·':''):'계정';
  }
  async function request(op,data={},token,keepalive=false){
    const res=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json',
      ...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify({...data,op}),cache:'no-store',
      keepalive,credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(20000)});
    const value=await res.json();
    if(!res.ok)throw Object.assign(Error(res.status===409&&op==='save'?'conflict':value.error),{status:res.status});
    return value;
  }
  function remember(t,session=crypto.randomUUID()){
    auth={access:t.access,refresh:t.refresh,until:Date.now()+1000*t.expires,session};
    localStorage.setItem(AUTH,JSON.stringify(auth));
  }
  const stored=()=>JSON.parse(localStorage.getItem(AUTH)||'null');
  const exclusive=fn=>navigator.locks?navigator.locks.request(NS+'refresh',fn):fn();
  async function refresh(force=false){
    if(!auth)throw Error('auth');
    const old=auth;
    if(stored()?.session!==old.session)throw Error('auth');
    if(!force&&old.until>Date.now()+90000)return;
    await exclusive(async()=>{
      const t=stored();
      if(!t||t.session!==old.session)throw Error('auth');
      if(t.access!==old.access){auth=t;return}
      const result=await request('refresh',{refresh:t.refresh});
      if(stored()?.session!==t.session)throw Error('auth');
      remember(result,t.session);
    });
  }
  async function call(op,data={},keep=false){
    await refresh();
    try{return await request(op,data,auth.access,keep)}
    catch(e){
      if(e.status!==401)throw e;
      await refresh(true);return request(op,data,auth.access,keep);
    }
  }
  addEventListener('storage',e=>{
    if(e.key===AUTH&&auth&&stored()?.session!==auth.session)location.reload();
  });
  function signIn(reason=''){
    panel('베타 계정',`<p>처음이면 계정을 만드세요. 같은 아이디로 다른 기기에서도 이어서 플레이할 수 있어요.</p>
      <form id="betaCredentials"><div class="fields">
        <input name="login" aria-label="아이디" placeholder="아이디" required pattern="[a-zA-Z0-9_]{3,20}" maxlength="20" autocomplete="username" autocapitalize="none">
        <input name="password" aria-label="비밀번호" placeholder="비밀번호 8자 이상" type="password" required minlength="8" maxlength="72" autocomplete="current-password">
      </div>
      <p>아이디는 영문·숫자·밑줄 3~20자예요. 비밀번호는 따로 보관하세요.</p>
      <label><input type="checkbox" id="researchConsent"> 전투 데이터를 AI 학습에 제공 (선택)</label>
      <p>베타 운영자는 아이디, 편성, 라운드, 자원, 승패를 실시간으로 확인합니다. 전투 기록은 30일 보관하며 계정 메뉴에서 삭제할 수 있습니다. 이 기기에 로그인 상태가 유지됩니다.</p>
      <div class="row"><button type="submit" value="login" class="primaryAction">로그인</button>
      <button type="submit" value="signup">계정 만들기</button></div></form>`,true,true);
    notice(reason);
    $('betaCredentials').onsubmit=async e=>{
      e.preventDefault();const form=e.target,op=e.submitter?.value||'login';
      if(form.dataset.busy)return;
      form.dataset.busy='1';notice('계정 확인 중…');
      try{
        const t=await request(op,{name:form.elements.login.value.toLowerCase(),password:form.elements.password.value});
        form.elements.password.value='';remember(t);await loadAccount($('researchConsent').checked);
      }catch(err){notice(errorText(err))}finally{delete form.dataset.busy}
    };
  }
  const saveKey=()=>NS+'draft:'+user.id,consentKey=()=>NS+'learn:'+user.id;
  function portable(raw){
    const data=copyData(raw);delete data.master;
    const keep=['stage','unlocked','credits','faction','deck','presets','activePreset','menuPrefs','progressVersion','sound','growth','journal','owned','rewardBook'];
    return Object.fromEntries(keep.filter(k=>Object.hasOwn(data,k)).map(k=>[k,data[k]]));
  }
  async function install(raw){
    const name=':beta:'+user.id, data=profileShape({...portable(raw),master:false});
    // Replace both local mirrors together, using a stable key per account.
    // Reusing a key without updating IndexedDB can restore stale progress.
    const db=readProfiles();db[name]??={data};profileDb=db;
    localStorage.setItem(PROFILE_DB,JSON.stringify(db));
    if(!await profileWrite(name,()=>({data,result:true})))throw Error('storage');
    loadProfile(name);sessionStorage.removeItem(SESSION_KEY);
    setMaster(masterKey);
    showMenu('home');header();dialog.close();
    return user.revision?JSON.stringify(portable(data)):'';
  }
  async function loadAccount(consent){
    const {masterKey:grant,...a}=await call('account');
    user=a;masterKey=grant||'';
    // Never revive a session if disconnect interrupted a local lock.
    if(masterKey&&localStorage.getItem(lockFlag())===auth.session)await lockLab();
    if(consent!==undefined)localStorage.setItem(consentKey(),consent?'yes':'no');
    const draft=JSON.parse(localStorage.getItem(saveKey())||'null');
    let data=a.progress||SESSION_DEFAULT();
    if(draft&&draft.rev===a.revision)data=draft.data;
    else if(draft&&draft.rev!==a.revision&&JSON.stringify(draft.data)!==JSON.stringify(a.progress)){
      return resolveConflict(draft);
    }else if(!a.revision){
      const legacy=readProfiles()[LOCAL_COMMAND]?.data;
      if(legacy&&!localStorage.getItem(NS+'imported')&&(legacy.credits!==350||legacy.journal?.s1?.completed?.length||legacy.rewardBook?.xp>0||Object.values(legacy.owned||{}).some(ids=>ids.length>5))){
        panel('이전 진행 기록 발견','<p>이 기기의 기존 베타 기록을 현재 계정에 복사할까요? 원본은 유지됩니다.</p><div class="row"><button id="keepLocal" class="primaryAction">기록 이어가기</button><button id="newLocal">새로 시작</button></div>',true,true);
        $('keepLocal').onclick=()=>{localStorage.setItem(NS+'imported',a.id);activate(legacy,true)};
        $('newLocal').onclick=()=>activate(SESSION_DEFAULT(),true);return;
      }
    }
    await activate(data,!!draft||!a.revision);
  }
  function resolveConflict(draft){
    conflict=true;cloudReady=false;header();
    panel('저장 기록 선택','<p>다른 기기에서도 저장했어요. 계속 사용할 기록을 직접 선택하세요. 선택하지 않은 기록은 이 기기에 백업됩니다.</p><div class="row"><button id="keepCloud" class="primaryAction"></button><button id="keepDraft"></button></div>',true,true);
    for(const [id,label,record,other] of [['keepCloud','서버',user.progress,draft.data],['keepDraft','이 기기',draft.data,user.progress]]){
      const button=$(id);button.textContent=label+' · 작전 '+record.stage+' / '+record.credits+' G';
      button.onclick=()=>{localStorage.setItem(NS+'backup:'+user.id,JSON.stringify(other));localStorage.removeItem(saveKey());activate(record,id==='keepDraft')};
    }
  }
  async function activate(data,dirty){
    cloudReady=false;conflict=false;retryAt=0;
    try{lastSave=await install(data)}
    catch{signIn('저장 공간을 확인한 뒤 다시 로그인하세요.');return}
    cloudReady=true;
    await recoverSettlements();
    if(dirty){lastSave='';sync()}
  }
  async function sync(){
    if(!cloudReady||!user||conflict||activeProfile!==':beta:'+user.id)return;
    if(syncing){await syncing;if(retryAt||conflict)return;return sync()}
    const data=portable(profileDb[activeProfile].data);
    const serial=JSON.stringify(data);if(serial===lastSave)return;
    const rev=user.revision;
    localStorage.setItem(saveKey(),JSON.stringify({data,rev}));
    syncing=(async()=>{
      try{
        const result=await call('save',{account:user.id,revision:rev,progress:data},document.visibilityState==='hidden'&&serial.length<15000);
        user.revision=result.revision;lastSave=serial;retryAt=0;
        const latest=portable(profileDb[activeProfile].data);
        if(JSON.stringify(latest)===serial)localStorage.removeItem(saveKey());
        else localStorage.setItem(saveKey(),JSON.stringify({data:latest,rev:user.revision}));
      }catch(e){
        if(e.status===409){conflict=true;toast('다른 기기에서 저장했습니다. 계정에서 기록을 확인하세요')}
        else retryAt=Date.now()+8000;
      }finally{header();syncing=null}
    })();
    return syncing;
  }
  // Persist a local recovery draft even if the tab closes during a write.
  function checkpoint(){
    if(!user||!cloudReady||closing||activeProfile!==':beta:'+user.id)return;
    const data=portable(profileDb[activeProfile].data);
    if(syncing||JSON.stringify(data)!==lastSave){
      localStorage.setItem(saveKey(),JSON.stringify({data,rev:user.revision}));
      if(!syncing&&!retryAt&&!conflict)sync();
    }
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)checkpoint()});
  function accountView(){
    const {lv,amount,cost}=levelState();
    panel(user.name,`<section><b>지휘관 Lv.${lv}　·　${amount} / ${cost} XP</b>
    <progress max="${cost}" value="${amount}"></progress>
    <p>다음 레벨까지 ${cost-amount} XP · 보상 ${CampaignRewards.bonus(lv+1)} 골드</p></section><p id="syncLabel"></p><label><input type="checkbox" id="useData"> AI 학습에 전투 데이터 제공 (이 기기)</label>
      <p>베타 운영자가 아이디와 전투 기록을 확인합니다. 학습에는 아이디를 입력하지 않습니다. 선택은 다음 전투부터 적용됩니다.</p>
      <div class="row"><button id="syncAccount">동기화</button><button id="stopSession">로그아웃</button><button id="clearHistory">전투 기록 삭제</button></div>`);
    $('syncLabel').textContent=conflict?'다른 기기와 저장 충돌 · 동기화에서 선택하세요':retryAt?'저장 대기 중':'저장 버전 '+user.revision;
    $('useData').checked=localStorage.getItem(consentKey())==='yes';
    $('useData').onchange=e=>localStorage.setItem(consentKey(),e.target.checked?'yes':'no');
    $('syncAccount').onclick=async()=>{try{await sync();if(retryAt)throw Error();await loadAccount()}catch(e){notice(errorText(e))}};
    $('clearHistory').onclick=async()=>{if(confirm('전투 기록을 삭제할까요? 캠페인 진행은 유지됩니다.'))try{await call('erase');
        for(const key of Object.keys(localStorage))if(key.startsWith(NS+'result:'+user.id+':'))localStorage.removeItem(key);
        notice('전투 기록 삭제 완료')}catch(e){notice(errorText(e))}};
    $('stopSession').onclick=async()=>{
      await sync();if(conflict||retryAt){notice('먼저 동기화를 확인하세요.');return}
      closing=true;await lockLab();
      try{await call('logout')}catch{}
      localStorage.removeItem(AUTH);sessionStorage.removeItem(SESSION_KEY);location.reload();
    };
  }
  const permitted=()=>!!(masterKey&&profileData.master&&user);
  const lockFlag=()=>NS+'lock:'+user.id;
  function setMaster(key){
    masterKey=key;
    // Neither the grant nor the practice switch belongs in a campaign save.
    profileBaseline.master=profileData.master=!!key;
    if(!key&&cloudReady)stage=CampaignRewards.next(profileData,prefFaction,stage);
    header();
  }
  async function lockLab(){
    const key=masterKey;
    setMaster('');
    if(!key)return;
    localStorage.setItem(lockFlag(),auth.session);
    try{
      await call('close',{key},true);
      if(!masterKey)localStorage.removeItem(lockFlag());
    }catch(e){
      if(e.status!==403)toast('이 기기에서 잠갔어요. 연결되면 서버 잠금을 다시 확인해요.');
    }
  }
  async function verifyMaster(){
    if(!user||!cloudReady||closing||changing||document.hidden)return;
    if(!masterKey){
      if(localStorage.getItem(lockFlag())===auth.session){
        const {masterKey:key}=await call('account');
        if(!masterKey&&!changing&&key){masterKey=key;await lockLab()}
      }
      return;
    }
    await lab('check');
  }
  for(const event of ['online','pageshow','focus'])window.addEventListener(event,()=>verifyMaster().catch(()=>{}));
  document.addEventListener('visibilitychange',()=>verifyMaster().catch(()=>{}));
  window.addEventListener('storage',e=>{
    if(user&&e.key===lockFlag()&&e.newValue===auth?.session&&masterKey)endAccess();
  });
  function endAccess(){
    setMaster('');
    if(dialog.open&&!lockLogin)dialog.close();
    if(!$('main').classList.contains('hide'))renderMenu();
  }
  document.addEventListener('beta-master',async e=>{
    if(e.target.id!=='practiceForm'||!user||!cloudReady||changing||closing)return;
    const button=$('masterBtn'),input=$('practiceCode');
    const note=$('practiceNote');
    changing=button.disabled=true;
    try{
      if(masterKey){
        const done=lockLab();
        renderMenu();uiSound('confirm');toast('마스터 모드와 연구소 해제');
        await done;
      }else{
        if(!/^\d{4}$/.test(input?.value||''))throw Error('locked');
        note.textContent='확인 중…';
        const {key}=await call('open',{pin:input.value});
        if(!key)throw Error('denied');
        if(closing||!e.target.isConnected||activeProfile!==':beta:'+user.id){
          await call('close',{key});return;
        }
        localStorage.removeItem(lockFlag());setMaster(key);
        renderMenu();uiSound('confirm');toast('마스터 모드 · 두 연구소 열림');
      }
    }catch(err){
      note.textContent=errorText(err);input?.select();uiSound('error');
    }finally{changing=button.disabled=false}
  });
  const fmt=p=>Number.isFinite(p)?(100*p).toFixed(1)+'%':'—';
  const teams=()=>FactionRegistry.active().map(f=>f.id);
  const teamName=id=>FactionRegistry.active().find(f=>f.id===id)?.n||id;
  const when=iso=>new Date(iso).toLocaleString('ko-KR',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'});
  const lab=(op,args={})=>{
    if(!permitted())throw Error('locked');
    const key=masterKey;
    return call(op,{build,key,...args}).catch(e=>{
      if(key===masterKey&&[401,403].includes(e.status)){endAccess();toast('연구소 접속이 닫혔어요. 설정에서 다시 열 수 있어요.')}
      throw e;
    });
  };
  let view=0;
  async function research(type){
    if(!permitted())return;
    const generation=++view;
    panel(type==='ai'?'AI 연구소':'밸런스 연구소','<p>빌드 '+build+' · 실험 기록 확인 중…</p>',false);
    const current=()=>generation===view&&dialog.open&&permitted();
    closeView=()=>{view++};
    try{
      const data=await lab('stats');
      if(!current())return;
      if(type==='ai')return watch(data,current);
      testPatch(data);
    }catch(e){notice(errorText(e))}
  }
  // Use the same live definitions as the books, never a hand-maintained list.
  function rosterSummary(sim){
    const host=$('labRoster'),skills=SkillCatalog.entries();
    const active=skills.filter(s=>s.kind==='active').length;
    host.textContent='BETA v'+build+'　·　'+teams().length+'세력　·　엘리트 '+UNITS.length+'기　·　액티브 '+active+'종　·　패시브 '+(skills.length-active)+'종';
    for(const id of teams()){
      const roster=FactionRegistry.roster(id),group=sim?.factions?.[id];
      const box=document.createElement('div');
      const add=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;box.append(el)};
      add('strong',teamName(id)+' · '+roster.length+'기');
      add('span','평균 출격 '+Math.round(roster.reduce((n,u)=>n+u.cost,0)/roster.length));
      if(group?.n)add('span','AI '+group.win+'승 / '+group.n+'판');
      $('labFactions').append(box);
    }
    $('labBasis').textContent=sim?.training?'학습 '+sim.training+'판 · 독립 검증 '+sim.n+'판 · 캠페인 AI 기준':'현재 빌드의 캠페인 AI 검증 자료를 불러오지 못했어요.';
  }
  const rosterBlock='<b id="labRoster"></b><div class="labGrid" id="labFactions"></div><small id="labBasis"></small>';
  function watch(data,current){
    dialog.querySelector('article').innerHTML=`${rosterBlock}<div class="row"><b id="feedTitle">전투 기록 연결 중…</b><small id="updated"></small></div>
      <div class="scroll"><table><thead><tr><th>계정</th><th>작전</th><th>세력</th><th>라운드</th><th>결과</th><th>최근 수신</th><th>학습 동의</th></tr></thead><tbody id="liveRows"></tbody></table></div>
      <section><b>AI 대전 · 전술 자동 학습</b><p id="tacticalStats">학습 표본을 확인하고 있어요.</p>
      <p>매 대전 전 채굴·중앙 쟁탈·기지 압박·호위 비중을 초반, 중반, 후반으로 나눠 다시 학습합니다. 캠페인은 고정 난이도를 사용합니다.</p></section>
      <section><b>4라운드 전황으로 승리 가능성 예측</b>
      <p>이 빌드의 연구소 경기와 학습에 동의한 완료 경기를 사용합니다. 연습·중도 이탈·무승부는 제외합니다. 사용자 검증은 5명부터 계정별로 분리합니다.</p>
      <div id="networkResult"></div><div class="row"><button class="primaryAction" id="fitModel">모델 학습 및 검증</button><small>연구용 · 실전 자동 적용 꺼짐</small></div></section>
      <p>전체 빌드 최근 80건 · 클라이언트 보고 기준 · 4초 간격 갱신</p><div class="hint" id="cloudHint" role="status"></div>`;
    rosterSummary(data.sim);
    const result=r=>{
      $('networkResult').textContent=r?
        '학습 '+r.lab+'판 + 실전 '+r.human+'판　·　연구소 검증 '+(r.labTest?.count||0)+'판 '+fmt(r.labTest?.accuracy)+
          '　·　실전 검증 '+(r.humanTest?r.humanTest.count+'판 '+fmt(r.humanTest.accuracy):'표본 부족')+
          '　·　예측 오차 '+(r.labTest?.brier?.toFixed(3)||'—')+' (평균 승률 기준 '+(r.labTest?.baseline?.toFixed(3)||'—')+')':'저장된 모델 없음';
    };
    result(data.model);
    const showPolicy=()=>lab('policyStats').then(r=>{
      if(current())$('tacticalStats').textContent='연구소 '+r.lab+'판 ('+fmt(r.labShare)+') · 유저 '+r.players+'명 '+r.human+'판 ('+fmt(r.share)+') · 실전 AI '+r.ai+'판 ('+fmt(r.aiShare)+')　/　최근 동의 1,000판 중 계정당 8판까지';
    }).catch(()=>{if(current())$('tacticalStats').textContent='학습 표본을 불러오지 못했습니다.'});
    showPolicy();let refreshCount=0;
    $('fitModel').onclick=async e=>{
      const button=e.currentTarget;button.disabled=true;notice('학습 중…');
      try{const report=await lab('train');if(current()){result(report);notice('검증 결과와 가중치를 저장했어요.')}}
      catch(err){if(current())notice(errorText(err))}finally{button.disabled=false}
    };
    let timer;
    async function refreshFeed(){
      if(!current())return;
      try{
        const {rows,now}=await lab('activity');if(!current())return;
        if(++refreshCount%5===0)showPolicy();
        const body=$('liveRows');body.replaceChildren();let playing=0;
        for(const r of rows){
          const stale=now-Date.parse(r.seen_at)>45000;
          const status={playing:stale?'연결 대기':'진행 중',left:'이탈',win:'승리',loss:'패배',draw:'무승부'}[r.status];
          if(status==='진행 중')playing++;
          const tr=body.insertRow();
          for(const s of [r.name,(r.summary.mode==='arena'?'AI ':'')+Math.ceil(r.stage/5)+'-'+((r.stage-1)%5+1),teamName(r.faction),r.round,status,when(r.seen_at),r.consent?'동의':'—'])
            tr.insertCell().textContent=s;
          tr.title=r.build+' · '+r.summary.deck.join(' / ');
        }
        $('feedTitle').textContent='진행 중 '+playing+'전　·　최근 기록 '+rows.length+'건';
        $('updated').textContent=when(now)+' 갱신';
      }catch(e){if(current())$('updated').textContent='연결 재시도 중'}
      if(current())timer=setTimeout(refreshFeed,4000);
    }
    closeView=()=>{view++;clearTimeout(timer)};refreshFeed();
  }
  function testPatch(data){
    const sim=data.sim;
    dialog.querySelector('article').innerHTML=`${rosterBlock}<p id="simIntro"></p><div class="meters" id="simMeters"></div>
      <p id="victories"></p>
      <details><summary>세력별 상대 전적</summary><div id="labDuels"></div></details>
      <section><b>능력치 패치 비교</b>
        <div class="row"><select id="labFaction" aria-label="세력"></select></div>
        <div class="row"><select id="labUnit" aria-label="엘리트"></select>
        <select id="labStat" aria-label="능력치"><option value="hp">체력</option><option value="atk">공격력</option></select>
        <select id="labAmount" aria-label="변경량"><option value="5">+5%</option><option value="10">+10%</option><option value="-5">−5%</option><option value="-10">−10%</option></select>
        <select id="labStage" aria-label="전장"></select><button id="runPair" class="primaryAction">대조 실험</button>
        <button id="stopPair" hidden>중단</button></div>
        <p id="labAbilities"></p>
        <p>나머지 세 세력과 같은 시드와 편성으로 진영을 교대합니다. 후보는 연구용으로만 저장되며 정식 수치에는 영향을 주지 않습니다.</p>
        <div id="patchSummary"></div><button id="savePatch" hidden>검증 후보 저장</button></section>
        <div class="hint" id="cloudHint" role="status"></div>`;
    rosterSummary(sim);
    for(const id of teams()){
      const list=sim?.matchups?.[id];
      if(!list)continue;
      const line=document.createElement('p');
      line.textContent=teamName(id)+' AI　'+teams().filter(t=>list[t]?.n).map(t=>teamName(t)+' 상대 '+list[t].win+'승/'+list[t].n+'판').join(' · ');
      $('labDuels').append(line);
    }
    $('simIntro').textContent=sim?build+' · 캠페인 AI 독립 검증 '+sim.n+'판 · 단계별 AI 승률':'현재 빌드에 등록된 검증 결과가 없습니다.';
    if(sim){
      sim.missions.forEach((r,i)=>{
        const el=document.createElement('div');el.textContent='STAGE '+(i+1);
        const n=document.createElement('b');n.textContent=fmt(r.win/r.n);const bar=document.createElement('i');bar.style.width=fmt(r.win/r.n);
        el.append(n,bar);$('simMeters').append(el);
      });
      $('victories').textContent='자원 '+sim.ore+'판 · 캐리어 '+sim.hull+'판 · 기타 '+(sim.n-sim.ore-sim.hull)+'판　/　고정 전술 봇 상대';
    }
    const fleet=$('labFaction'),units=$('labUnit');
    fleet.add(new Option('전체 세력',''));
    for(const id of teams())fleet.add(new Option(teamName(id),id));
    function describe(){
      const u=UNITS.find(u=>u.id===units.value);
      const names=items=>items.map(s=>s.name).join(' · ');
      $('labAbilities').textContent=teamName(u.faction)+' · '+u.role+' · 출격 '+u.cost+' · 체력 '+u.hp+' · 공격 '+u.atk+
        ' · 방어 '+Math.round(u.defense*100)+'% · 속도 '+u.spd+' · 이동 '+u.mov+' · 사거리 '+u.rng+
        '\n패시브　'+names(FieldAbilities.list(u))+'\n액티브　'+names(FieldAbilities.activeList(u));
    }
    function listUnits(){
      units.replaceChildren();
      for(const u of UNITS)if(!fleet.value||fleet.value===u.faction)units.add(new Option(u.id+' '+u.name,u.id));
      describe();
    }
    listUnits();
    fleet.addEventListener('change',listUnits);units.addEventListener('change',describe);
    for(let i=1;i<=SEASON_COUNT;i++)$('labStage').add(new Option(missionTitle(i),i));
    let worker,candidate;
    const fields=['labFaction','labUnit','labStat','labAmount','labStage'];
    const report=r=>{$('patchSummary').textContent=r.unit+' · '+(r.stat==='hp'?'체력':'공격력')+' '+r.old+' → '+r.value+'　/　'+missionTitle(r.stage)+'　/　기준 '+r.baseline+'승 → 후보 '+r.trial+'승 (각 '+r.games+'판 · 탐색용)'};
    if(data.patch)report(data.patch);
    function stop(){
      worker?.terminate();worker=null;
      if($('runPair')){$('runPair').disabled=false;$('stopPair').hidden=true;fields.forEach(id=>$(id).disabled=false)}
    }
    closeView=()=>{view++;stop()};
    fields.forEach(id=>$(id).onchange=()=>{$('savePatch').hidden=true;candidate=null;$('patchSummary').textContent=''});
    $('stopPair').onclick=()=>{stop();notice('중단했어요.')};
    $('runPair').onclick=()=>{
      stop();$('runPair').disabled=true;$('stopPair').hidden=false;$('savePatch').hidden=true;
      fields.forEach(id=>$(id).disabled=true);
      notice('실제 전투 엔진 실행 중…');
      worker=new Worker('./campaign-study.js?v='+build);
      worker.onmessage=({data:r})=>{
        if(r.progress){notice(r.progress);return}
        stop();if(r.error)return notice('검증 실패 · 저장하지 않았습니다.');
        candidate=r;report(r);$('savePatch').hidden=false;notice('대조 실험 완료');
      };
      worker.onerror=()=>{stop();notice('실험 실행 실패')};
      worker.postMessage({unit:$('labUnit').value,stat:$('labStat').value,percent:+$('labAmount').value,stage:+$('labStage').value});
    };
    $('savePatch').onclick=async()=>{
      try{if(candidate){await lab('patch',{data:candidate});$('savePatch').hidden=true;notice('연구용 패치 후보를 저장했어요.')}}
      catch(e){notice(errorText(e))}
    };
  }
  // Sample match changes, never raw login data or queued commands. The
  // sequence number prevents retries from overwriting a final observation.
  let previous=null,lastReport=0,seq=0,previousRound=0,learning=false;
  function publish(match,status,final=false){
    const pair=fn=>[0,1].map(i=>Math.max(0,Math.floor(fn(i))));
    const item={id:match.attempt.id,account:user.id,build,stage:match.stageId,round:match.round,seq:++seq,
      faction:match.teams[0],enemy:match.teams[1],consent:learning,status,
      summary:{mode:match.rival?'arena':'campaign',...(learning&&match.patterns?{patterns:match.patterns}:{}),deck:match.squadIds[0],ore:pair(i=>match.corium[i]),hull:pair(i=>match.carrierHP[i]),
        elites:pair(i=>match.captains.filter(u=>u.live&&u.side===i).length),
        crew:pair(i=>match.troops.filter(t=>t.hp>0&&t.side===i).length)},
      ...(learning&&match.aiSample?{sample:match.aiSample}:{})};
    lastReport=Date.now();previousRound=match.round;
    const k=NS+'result:'+user.id+':'+item.id;
    if(final)localStorage.setItem(k,JSON.stringify(item));
    const sent=call('report',item,final).then(()=>{if(final)localStorage.removeItem(k)}).catch(()=>{});
    if(final)lastTerminal=sent;
  }
  let lastTerminal=Promise.resolve();
  globalThis.campaignPolicy=async zone=>{
    if(!user||closing)return null;
    // Finish a queued result before requesting a new strategy. On timeout
    // the game remains playable using a clearly identified offline profile.
    track();
    const load=async()=>{
      await lastTerminal;
      const out=await call('policy',{zone,build});
      if(out.weights?.length===3&&out.weights.every(a=>a.length===4&&a.every(v=>Number.isFinite(v)&&v>=0)))return out;
      return null;
    };
    return Promise.race([load().catch(()=>null),new Promise(resolve=>setTimeout(()=>resolve(null),8000))]);
  };
  function track(){
    if(!cloudReady||closing||!user)return;
    if(!syncing&&Date.now()>retryAt)sync();
    const now=state?.attempt&&!state.attempt.test&&state.attempt.profile===activeProfile&&!profileData.master?state:null;
    if(previous&&previous!==now){
      if(!previous.betaReported)publish(previous,['win','loss','draw'][previous.winner]||'left',true);
      previous=null;
    }
    if(!now)return;
    if(previous!==now){
      previous=now;seq=0;previousRound=0;lastReport=0;
      learning=localStorage.getItem(consentKey())==='yes';
    }
    if(now.winner!==null){
      if(!now.betaReported){now.betaReported=true;publish(now,['win','loss','draw'][now.winner]||'left',true)}
    }else if(now.round!==previousRound||Date.now()-lastReport>=12000)publish(now,'playing');
  }
  function retryResults(){
    if(!user||closing||!cloudReady)return;
    const prefix=NS+'result:'+user.id+':';
    for(const k of Object.keys(localStorage).filter(k=>k.startsWith(prefix)).slice(0,8)){
      const r=JSON.parse(localStorage.getItem(k));if(!r)continue;
      call('report',r).then(()=>localStorage.removeItem(k)).catch(()=>{});
    }
  }
  window.addEventListener('pagehide',event=>{
    if(closing||!cloudReady)return;
    checkpoint();track();if(!event.persisted&&previous&&previous.winner===null)publish(previous,'left',true);
  });
  window.addEventListener('online',retryResults);
  setInterval(track,1000);setInterval(retryResults,60000);
  panel('베타 계정','<p>로그인과 진행 기록을 확인하고 있어요.</p>',true,true);
  try{
    auth=stored();
    if(!auth)return signIn();
    await loadAccount();retryResults();
  }catch(e){
    if(e.status===401&&stored()?.session===auth?.session)localStorage.removeItem(AUTH);
    signIn(errorText(e));
  }
})();
