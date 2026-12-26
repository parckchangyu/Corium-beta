// Installed only by the Three.js BETA builder. Ordinary players never receive
// an owner token, authorization decisions or other players' saves.
(async function betaPortal(){
  function revealStatus(){
    document.querySelector('.mastEnd')?.classList.add('unfoldStatus');
  }
  // Offline renderer QA has no account service. Browser portal QA opts in
  // explicitly and intercepts the endpoint with an isolated test service.
  if(['127.0.0.1','localhost','[::1]'].includes(location.hostname)&&!new URLSearchParams(location.search).has('portal'))return revealStatus();
  const build='__BUILD__',endpoint='__ENDPOINT__';
  const NS='corium:beta:v2:', AUTH=NS+'auth', PENDING_OFFER=NS+'training-offer';
  const dialog=document.createElement('dialog');
  dialog.className='coriumPanel';document.body.append(dialog);
  let signupSession=null;
  let user=null,masterKey='',changing=false,auth=null,closing=false,cloudReady=false,refreshing=false;
  let closeView=()=>{},syncing=null,conflict=false,lastSave='',retryAt=0,lockLogin=true;
  const errorText=e=>({
    agreement:'AI 학습 동의가 필요합니다',
    auth:'아이디와 비밀번호를 확인하세요\n이미 가입한 아이디라면 로그인하세요',
    credentials:'영문 소문자·숫자·밑줄 3~20자와 비밀번호 8자 이상을 사용하세요',
    denied:'관리자 계정에서만 사용할 수 있어요',
    locked:'마스터 코드를 확인하세요',
    rate:'잠시 후 다시 시도하세요',conflict:'다른 기기의 저장본이 있어요\n동기화를 확인하세요',
    missing:'현재 빌드의 검증 표본이 부족해요',large:'저장할 데이터가 너무 커요'
  }[e.message]||'서버 연결을 확인하고 다시 시도하세요');
  function panel(title,html,compact=true,required=false){
    closeView();closeView=()=>{};lockLogin=required;
    dialog.className='coriumPanel';dialog.setAttribute('aria-label',title);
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
  function link(title,handler,parent){
    const b=document.createElement('button');
    b.type='button';b.className='labLink';b.textContent=title;
    b.onclick=handler;parent.append(b);return b;
  }
  const accountLink=link('계정',accountView,document.querySelector('.mastEnd'));
  accountLink.classList.add('accountLink');
  accountLink.hidden=true;
  document.querySelector('.mastEnd').prepend(accountLink);
  // Preserve the original transfer URL for this deployment under Account.
  const transfer=document.querySelector('.mastEnd a[href$="transfer.html"]');
  transfer?.remove();
  const labs=document.createElement('div');
  labs.className='labDock';labs.hidden=true;
  $('homeLink').after(labs);
  const trigger=link('연구소',()=>setLabs(choices.hidden),labs);
  trigger.id='labToggle';trigger.setAttribute('aria-controls','labChoices');
  trigger.setAttribute('aria-expanded','false');
  const choices=document.createElement('div');
  choices.id='labChoices';choices.hidden=true;labs.append(choices);
  function setLabs(open){
    choices.hidden=!open;
    trigger.setAttribute('aria-expanded',String(open));
  }
  for(const [title,key] of [['AI 연구소','ai'],['밸런스 연구소','balance']]){
    link(title,()=>{setLabs(false);trigger.focus();research(key)},choices);
  }
  const dismiss=e=>{if(!labs.contains(e.target))setLabs(false)};
  document.addEventListener('pointerdown',dismiss);
  document.addEventListener('focusin',dismiss);
  labs.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!choices.hidden){e.stopPropagation();setLabs(false);trigger.focus()}
  });
  function header(){
    labs.hidden=!(user&&profileData.master&&masterKey);
    if(labs.hidden)setLabs(false);
    accountLink.hidden=!user;
    accountLink.textContent=user?user.name+(conflict?' · 충돌':retryAt?' · 저장 대기':''):'계정';
    if(user&&$('syncLabel'))$('syncLabel').textContent=saveStatus();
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
  const terms='battle-ai-v1';
  const agreement=`<div class="agreeRow">
    <label><input id="researchConsent" required type="checkbox">[필수] AI 학습용 전투 데이터 제공 동의</label>
    <button id="seeTerms" type="button" aria-expanded="false" aria-controls="termsInfo">보기</button></div>
    <p id="termsInfo" hidden>운영자가 아이디·편성·라운드·자원·승패를 확인합니다<br>AI는 아이디를 제외한 전투 데이터를 학습합니다<br>기록은 30일간 보관하며 계정에서 삭제할 수 있습니다<br>동의해야 베타를 플레이할 수 있습니다</p>`;
  function authScreen(title,fields){
    closeView();closeView=()=>{};lockLogin=true;
    dialog.className='coriumPanel authScreen';
    dialog.setAttribute('aria-label',title);
    dialog.innerHTML=`<div class="authFrame">
      <div class="entryBrand" tabindex="-1" autofocus>${icon('brand')}<b>CORIUM</b><small>BETA</small></div>
      ${fields}<div class="hint" id="cloudHint" role="status"></div></div>`;
    if($('seeTerms'))$('seeTerms').onclick=()=>{
      const info=$('termsInfo');info.hidden=!info.hidden;
      $('seeTerms').setAttribute('aria-expanded',String(!info.hidden));
      $('seeTerms').textContent=info.hidden?'보기':'접기';
    };
    if(!dialog.open)dialog.showModal();
    dialog.scrollTop=0;
  }
  function busy(form,on){
    for(const button of form.querySelectorAll('button'))button.disabled=on;
    form.toggleAttribute('aria-busy',on);
  }
  function signIn(reason='',create=false,name=''){
    const op=create?'signup':'login',title=create?'계정 만들기':'로그인';
    authScreen(title,`<form id="betaCredentials">
      <input name="login" aria-label="아이디" placeholder="${create?'아이디 (영문·숫자·밑줄 3~20자)':'아이디'}" required pattern="[a-zA-Z0-9_]{3,20}" maxlength="20" autocomplete="username" autocapitalize="none" spellcheck="false" autocorrect="off">
      <input name="password" aria-label="비밀번호" placeholder="${create?'비밀번호 (8자 이상)':'비밀번호'}" type="password" required minlength="8" maxlength="72" autocomplete="${create?'new':'current'}-password">
      ${create?agreement:''}
      <button type="submit" value="${op}" class="primaryAction">${title}</button>
      <button type="button" class="switchAuth" id="switchAuth">${create?'로그인으로 돌아가기':'계정 만들기'}</button>
    </form>`);
    notice(reason);
    const form=$('betaCredentials');
    form.elements.login.value=name;
    $('switchAuth').onclick=()=>signIn('',!create,form.elements.login.value);
    form.onsubmit=async e=>{
      e.preventDefault();
      if(form.hasAttribute('aria-busy')||!form.reportValidity())return;
      busy(form,true);notice('계정 확인 중…');
      try{
        const t=await request(op,{name:form.elements.login.value.toLowerCase(),password:form.elements.password.value,
          ...(create?{agreement:terms}:{})});
        form.elements.password.value='';remember(t);
        signupSession=create?auth.session:null;
        // Retain the question across a reload of this signup session only.
        // A full store should still allow the in-memory offer to appear.
        if(signupSession)try{localStorage.setItem(PENDING_OFFER,signupSession)}catch{}
        else localStorage.removeItem(PENDING_OFFER);
        await loadAccount();
      }catch(err){notice(errorText(err))}finally{busy(form,false)}
    };
  }
  function requireAgreement(){
    authScreen('베타 이용 동의',`<form id="agreeForm"><strong id="betaName"></strong>
      ${agreement}
      <button type="submit" class="primaryAction">계속하기</button>
      <button type="button" class="switchAuth" id="changeAccount">다른 계정으로 로그인</button>
    </form>`);
    $('betaName').textContent=user.name;
    $('changeAccount').onclick=logout;
    $('agreeForm').onsubmit=async e=>{
      e.preventDefault();const form=e.target;
      if(form.hasAttribute('aria-busy')||!form.reportValidity())return;
      busy(form,true);
      try{
        await call('agree',{agreement:terms,account:user.id});
        await loadAccount();
      }catch(err){notice(errorText(err))}finally{busy(form,false)}
    };
  }
  const saveKey=()=>NS+'draft:'+user.id;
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
    showMenu('home');header();dialog.close();dialog.replaceChildren();revealStatus();
    return user.revision?JSON.stringify(portable(data)):'';
  }
  async function loadAccount(account){
    const {masterKey:grant,...a}=account||await call('account');
    user=a;masterKey=grant||'';
    if(masterKey&&localStorage.getItem(lockFlag())===auth.session)await lockLab();
    if(!a.learningAccepted){cloudReady=false;return requireAgreement()}
    // An earlier campaign and its queued writes cannot cross the new enrollment.
    let data=a.progress||academyProfile();
    let draft=JSON.parse(localStorage.getItem(saveKey())||'null');
    if(draft&&(!draft.data?.rewardBook?.commission||
        (a.revision&&data.rewardBook?.epoch!==draft.data.rewardBook.epoch)||
        (data.rewardBook?.commission&&data.rewardBook.commission!=='pending'&&
          draft.data.rewardBook.commission!==data.rewardBook.commission))){
      localStorage.removeItem(saveKey());draft=null;
    }
    if(draft&&draft.rev===a.revision)data=draft.data;
    else if(draft&&JSON.stringify(draft.data)!==JSON.stringify(a.progress))return resolveConflict(draft);
    await activate(data,!!draft||!a.revision);
  }
  const backupKey=()=>NS+'backup:'+user.id;
  const readyToMove=()=>cloudReady&&!conflict&&!closing&&!refreshing&&!changing&&currentAccount(user,auth.session);
  function saveStatus(){
    return conflict?'다른 기기와 저장 충돌 · 동기화에서 선택하세요':
      retryAt===Infinity?'서버 저장 용량 초과 · 이 기기에만 저장됨':retryAt?'이 기기에 저장됨 · 서버 저장 대기 중':
      syncing||profileWrites.has(activeProfile)?'저장 중…':'동기화 완료 · 저장 버전 '+user.revision;
  }
  function summary(data,other){
    const count=Object.values(data.owned||{}).reduce((n,ids)=>n+ids.length,0);
    const unlocked=Object.keys(data.rewardBook?.first||{}).length;
    const ids=[...new Set([...Object.keys(data.growth||{}),...Object.keys(other?.growth||{})])];
    const fmt=(d,id)=>{
      const {rarity,fragments}=EliteGrowth.status(d||{},id);
      return [rarity,fragments];
    };
    const changed=ids.filter(id=>String(fmt(data,id))!==String(fmt(other,id)));
    const sample=changed.slice(0,3).map(id=>{
      const [rarity,f]=fmt(data,id);return (unitById(id)?.name||id)+' · '+rarity+' · 조각 '+f;
    });
    return [teamName(data.faction)+' · 작전 '+data.stage+' · '+data.credits+' G',
      '완료 '+unlocked+' · 보유 '+count+'명 · '+(data.rewardBook?.xp||0)+' XP',
      ...sample,...(changed.length>3?['외 '+(changed.length-3)+'명']:[])].join('\n');
  }
  async function openTransfer(event){
    event.preventDefault();
    if(!readyToMove())return notice('동기화 상태를 확인하고 다시 시도하세요');
    const name=activeProfile,owner=user;
    try{
      await waitForProfileWrites(name);
      if(owner!==user||!readyToMove()||!dialog.open)return;
      checkpoint();
      const data=portable(profileDb[name].data);
      sessionStorage.setItem(NS+'transfer',JSON.stringify({id:user.id,session:auth.session,revision:user.revision,data}));
      location.assign(transfer.href);
    }catch{notice('기록을 준비하지 못했어요 · 저장 공간을 확인해 주세요')}
  }
  // A recovery changes the write epoch, but not the enrollment. A reset
  // starts a new enrollment and invalidates all old campaign backups.
  function expedition300(book){return book?.expedition300||book?.epoch}
  async function restoreBackup(record,music){
    if(profileData.rewardBook.commission&&(inAcademy()||record?.rewardBook?.commission!==profileData.rewardBook.commission||
        expedition300(record.rewardBook)!==expedition300(profileData.rewardBook)))return toast('이번 원정의 백업만 복원할 수 있어요');
    if(!readyToMove()||!record||profileData.master)return toast('일반 모드에서 동기화 상태를 확인하세요');
    const name=activeProfile,owner=user,expectedEpoch=profileData.rewardBook.epoch;
    try{
      await waitForProfileWrites(name);
      if(syncing)await syncing.done;
      if(user!==owner||!readyToMove())return;
      if(!Array.isArray(record.deck)||!FactionRegistry.active().some(f=>f.id===record.faction)||
        !Number.isSafeInteger(record.credits)||record.credits<0||!record.rewardBook||!record.owned)
        throw Error('invalid');
      const data=profileShape({...portable(record),master:false}),prev=portable(profileDb[name].data);
      if(!confirm('이 기록을 적용할까요? 현재 기록은 이 기기에 백업돼요\n\n'+summary(data,prev)))return;
      localStorage.setItem(backupKey(),JSON.stringify(prev));
      changing=true;
      if(!await replaceCurrentProfile(data,expectedEpoch))throw Error('storage');
      sessionStorage.removeItem(SESSION_KEY);
      if(['on','off'].includes(music))FieldMusic.setEnabled(music==='on');
      dialog.close();showMenu('home');checkpoint();await sync();
      toast(conflict?'동기화에서 사용할 기록을 선택하세요':retryAt?'이 기기에 복원됨 · 서버 저장 대기 중':'기록을 복원했어요');
    }catch{toast('기록 형식과 저장 공간을 확인하세요')}
    finally{changing=false}
  }
  async function checkImport(){
    if(location.hash!=='#restore-profile')return false;
    history.replaceState(null,'',location.pathname+location.search);
    const key=NS+'pendingImport';
    try{
      const incoming=JSON.parse(sessionStorage.getItem(key));sessionStorage.removeItem(key);
      if(!incoming||incoming.id!==user.id||incoming.session!==auth.session){
        toast('현재 계정과 일치하는 백업을 선택하세요');return true;
      }
      await restoreBackup(incoming.data,incoming.music);
    }catch{toast('백업 파일을 다시 선택하세요')}
    return true;
  }
  function resolveConflict(draft){
    conflict=true;cloudReady=false;header();
    panel('저장 기록 선택','<p>다른 기기에서도 저장했어요<br>계속 사용할 기록을 직접 선택하세요<br>선택하지 않은 기록은 이 기기에 백업됩니다</p><div class="row"><button id="keepCloud" class="primaryAction"></button><button id="keepDraft"></button></div>',true,true);
    for(const [id,label,record,other] of [['keepCloud','서버',user.progress,draft.data],['keepDraft','이 기기',draft.data,user.progress]]){
      const button=$(id);button.classList.add('recoveryChoice');
      button.textContent=label+' · 저장 버전 '+(id==='keepCloud'?user.revision:draft.rev)+'\n'+summary(record,other);
      button.onclick=async()=>{
        try{
          localStorage.setItem(backupKey(),JSON.stringify(other));
          if(id==='keepDraft')localStorage.setItem(saveKey(),JSON.stringify({data:record,rev:user.revision}));
          else localStorage.removeItem(saveKey());
          await activate(record,id==='keepDraft');
        }catch{notice('백업할 공간이 부족해요 · 공간을 확보한 뒤 다시 선택하세요')}
      };
    }
  }
  async function activate(data,dirty){
    cloudReady=false;conflict=false;retryAt=0;
    try{lastSave=await install(data)}
    catch{signIn('저장 공간을 확인한 뒤 다시 로그인하세요');return}
    // Keep the account role. A previous practice session cannot automatically
    // resume after this commander enrolls in training again.
    if(inAcademy()&&masterKey)await lockLab();
    cloudReady=true;
    await recoverSettlements();
    if(dirty){lastSave='';sync()}
    if(inAcademy()){
      signupSession=null;localStorage.removeItem(PENDING_OFFER);
      if(location.hash==='#restore-profile')await checkImport();
      return;
    }
    if(await checkImport())return;
    // Only an explicit signup offers training. Returning accounts, consent
    // renewals and initial zero-revision imports from ordinary login do not.
    const session=auth?.session;
    if(session&&(signupSession===session||localStorage.getItem(PENDING_OFFER)===session)){
      globalThis.TrainingProfile?.offer(()=>{
        if(signupSession===session)signupSession=null;
        if(localStorage.getItem(PENDING_OFFER)===session)localStorage.removeItem(PENDING_OFFER);
      });
    }else globalThis.CoriumRecovery?.offer(build,activeProfile);
  }
  // Reset changes both the enrollment and its epoch. A pagehide draft with a
  // new epoch is intentionally ignored at sign-in, so commit the new run to
  // the signed-in account before replacing either local mirror or reloading.
  globalThis.betaResetProgress=async()=>{
    if(!user||!auth||!readyToMove())return false;
    const owner=user,session=auth.session,name=activeProfile,profile=profileData;
    const stillHere=()=>currentAccount(owner,session)&&profileData===profile;
    const main=$('main'),wasInert=main.inert;
    changing=main.inert=true;
    let committed=false;
    try{
      await waitForProfileWrites(name);
      if(!stillHere())return false;
      await sync();
      if(!stillHere()||conflict||retryAt||!cloudReady||profileWrites.has(name))return false;
      const key=saveKey(),rev=owner.revision;
      // Carry over the latest saved lessons only. A new account has no lessons.
      const data=profileShape(academyProfile(profileDb[name].data.rewardBook?.training));
      // Suspend periodic, pagehide and focus saves during the revision change.
      cloudReady=false;
      const result=await call('save',{account:owner.id,revision:rev,progress:portable(data)});
      if(!stillHere()||result.revision!==rev+1)return false;
      committed=true;
      owner.revision=result.revision;
      try{
        localStorage.removeItem(key);
        localStorage.setItem(NS+'reset:'+owner.id,data.rewardBook.epoch);
      }catch{}
      // Sign-in reinstalls the committed server record even if storage is full.
      try{await profileWrite(name,()=>({data,result:true,reload:true}))}catch{}
      return currentAccount(owner,session);
    }catch(err){
      if(err.status===409&&stillHere())conflict=true;
      return false;
    }finally{
      changing=false;main.inert=wasInert;
      if(!committed&&currentAccount(owner,session)){cloudReady=true;header()}
    }
  };
  function currentAccount(owner,session){
    return user===owner&&auth?.session===session&&activeProfile===':beta:'+owner.id&&stored()?.session===session;
  }
  async function flush(owner,session){
    const name=activeProfile;
    while(cloudReady&&!conflict&&currentAccount(owner,session)){
      // Include every local commit, including rewards arriving during a save.
      if(profileWrites.has(name)){await waitForProfileWrites(name);continue}
      const data=portable(profileDb[name].data),serial=JSON.stringify(data);
      const rev=owner.revision,key=saveKey();
      if(serial===lastSave){
        // A foreground checkpoint can run while a replayed receipt holds
        // the write lock. Drop only a byte-identical, already saved draft.
        if(localStorage.getItem(key)===JSON.stringify({data,rev}))localStorage.removeItem(key);
        return;
      }
      localStorage.setItem(key,JSON.stringify({data,rev}));
      const result=await call('save',{account:owner.id,revision:rev,progress:data},document.visibilityState==='hidden'&&serial.length<15000);
      if(!currentAccount(owner,session))return;
      owner.revision=result.revision;lastSave=serial;retryAt=0;
      const latest=portable(profileDb[name].data);
      if(JSON.stringify(latest)===serial)localStorage.removeItem(key);
      else localStorage.setItem(key,JSON.stringify({data:latest,rev:owner.revision}));
    }
  }
  function sync(){
    if(!cloudReady||!user||conflict||activeProfile!==':beta:'+user.id)return;
    const owner=user,session=auth.session;
    if(syncing?.owner===owner&&syncing.session===session)return syncing.done;
    const batch=syncing={owner,session};
    batch.done=flush(owner,session).catch(e=>{
      if(!currentAccount(owner,session))return;
      if(e.status===409){retryAt=0;conflict=true;toast('다른 기기에서 저장했습니다\n계정에서 기록을 확인하세요')}
      else if(e.status===413){
        // The local draft remains available. Retrying the same oversized
        // upload on every timer tick cannot help. Manual sync can retry.
        if(retryAt!==Infinity)toast('서버 저장 용량을 초과했어요\n진행 기록은 이 기기에 남아 있어요');
        retryAt=Infinity;
      }else retryAt=Date.now()+8000;
    }).finally(()=>{
      if(syncing===batch){syncing=null;header()}
    });
    return batch.done;
  }
  async function syncAccount(){
    if(refreshing||closing||changing||!user||!cloudReady)return;
    const owner=user,session=auth.session,name=activeProfile,button=$('syncAccount');
    refreshing=button.disabled=true;
    notice('진행 기록을 동기화하고 있어요');
    try{
      while(currentAccount(owner,session)){
        await waitForProfileWrites(name);
        if(!currentAccount(owner,session))return;
        await sync();
        if(!currentAccount(owner,session))return;
        if(retryAt)throw Error(retryAt===Infinity?'large':'sync');
        const revision=owner.revision,account=await call('account');
        if(!currentAccount(owner,session)||account.id!==owner.id)return;
        // The dialog may have been dismissed while the server was responding.
        // Do not install a snapshot predating a new local edit or upload.
        if(profileWrites.has(name)||syncing||revision!==owner.revision)continue;
        if(conflict)checkpoint();
        else if(JSON.stringify(portable(profileDb[name].data))!==lastSave)continue;
        await loadAccount(account);
        return;
      }
    }catch(e){notice(errorText(e))}
    finally{refreshing=button.disabled=false}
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
  window.addEventListener('corium-training-saved',checkpoint);
  function accountView(){
    const {lv,amount,cost}=levelState();
    panel(user.name,`<section><b>지휘관 Lv.${lv}　·　${amount} / ${cost} XP</b>
    <progress max="${cost}" value="${amount}"></progress>
    <p>다음 레벨까지 ${cost-amount} XP · 보상 ${CampaignRewards.bonus(lv+1)} 골드</p></section><p id="syncLabel"></p><p>전투 기록은 AI 학습에 사용되며 30일간 보관됩니다</p>
      <div class="row"><button id="syncAccount">동기화</button><button id="stopSession">로그아웃</button><button id="clearHistory">전투 기록 삭제</button></div>`);
    const actions=$('syncAccount').parentElement;
    if(transfer){transfer.href='./transfer.html?account=1';transfer.onclick=openTransfer;actions.append(transfer)}
    if(localStorage.getItem(backupKey())){
      const restore=link('이전 기록 복원',()=>{
        try{restoreBackup(JSON.parse(localStorage.getItem(backupKey())))}
        catch{notice('이 기기의 백업을 읽지 못했어요')}
      },actions);
      restore.id='restoreLastBackup';
    }
    $('syncLabel').textContent=saveStatus();
    $('syncAccount').onclick=syncAccount;
    $('clearHistory').onclick=async()=>{if(confirm('전투 기록을 삭제할까요? 캠페인 진행은 유지됩니다'))try{await call('erase');
        for(const key of Object.keys(localStorage))if(key.startsWith(NS+'result:'+user.id+':'))localStorage.removeItem(key);
        notice('전투 기록 삭제 완료')}catch(e){notice(errorText(e))}};
    $('stopSession').onclick=logout;
  }
  async function logout(){
    if(closing||refreshing||changing)return;
    closing=true;
    if(cloudReady){
      const owner=user,session=auth.session;
      await waitForProfileWrites(activeProfile);
      if(!currentAccount(owner,session)){closing=false;return}
      await sync();
      if(!currentAccount(owner,session)){closing=false;return}
      if(conflict||retryAt){
        closing=false;
        accountView();notice('먼저 동기화를 확인하세요');return;
      }
    }
    await lockLab();
    // Remove this browser's session even if the network is offline.
    const token=auth?.access;
    if(stored()?.session===auth?.session)localStorage.removeItem(AUTH);
    sessionStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem('corium:beta:v2:transfer');sessionStorage.removeItem('corium:beta:v2:pendingImport');
    sessionStorage.setItem('corium:beta:logout','1');
    if(token)await Promise.race([request('logout',{},token,true).catch(()=>{}),new Promise(resolve=>setTimeout(resolve,1000))]);
    location.reload();
  }
  globalThis.betaSessionRow=()=>{
    if(!user?.learningAccepted)return;
    const row=document.createElement('div'),label=document.createElement('span'),button=document.createElement('button');
    row.className='settingRow';label.textContent=user.name;
    button.id='settingsLogout';button.type='button';button.textContent='로그아웃';button.onclick=logout;
    row.append(label,button);$('toggleSound').parentNode.before(row);
  };
  const permitted=()=>!!(masterKey&&profileData.master&&user);
  const lockFlag=()=>NS+'lock:'+user.id;
  function setMaster(key){
    masterKey=key;
    // Neither the grant nor the practice switch belongs in a campaign save.
    if(!profileBaseline||!profileData)return;
    setPracticeSquad(!!key&&profileData.rewardBook?.commission!=='pending');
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
      if(e.status!==403)toast('이 기기에서 잠갔어요\n연결되면 서버 잠금을 다시 확인해요');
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
    if(user&&e.key===NS+'reset:'+user.id&&e.newValue&&e.newValue!==profileData?.rewardBook?.epoch){
      cloudReady=false;location.reload();return;
    }
    if(user&&e.key===lockFlag()&&e.newValue===auth?.session&&masterKey)endAccess();
  });
  function endAccess(){
    setMaster('');
    if(dialog.open&&!lockLogin)dialog.close();
    if(!$('main').classList.contains('hide'))renderMenu();
  }
  document.addEventListener('beta-master',async e=>{
    if(e.target.id!=='practiceForm'||!user||!cloudReady||changing||closing||refreshing||inAcademy())return;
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
        const owner=user,session=auth.session,pin=input.value;
        note.textContent='확인 중…';
        // A pending change may still roll back to the original captain.
        // Wait before snapshotting the normal squad, including after a redraw.
        await waitForProfileWrites(activeProfile);
        if(!currentAccount(owner,session)||menu!=='settings')return;
        const {key}=await call('open',{pin});
        if(!key)throw Error('denied');
        await waitForProfileWrites(activeProfile);
        if(!currentAccount(owner,session))return;
        if(closing||menu!=='settings'){
          await call('close',{key});return;
        }
        localStorage.removeItem(lockFlag());setMaster(key);
        renderMenu();uiSound('confirm');toast('마스터 모드 · 연구소 사용 가능');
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
      if(key===masterKey&&[401,403].includes(e.status)){endAccess();toast('연구소 접속이 닫혔어요\n설정에서 다시 열 수 있어요')}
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
    $('labBasis').textContent=sim?.training?'학습 '+sim.training+'판 · 독립 검증 '+sim.n+'판 · 캠페인 AI 기준':'현재 빌드의 캠페인 AI 검증 자료를 불러오지 못했어요';
  }
  const rosterBlock='<b id="labRoster"></b><div class="labGrid" id="labFactions"></div><small id="labBasis"></small>';
  function watch(data,current){
    dialog.querySelector('article').innerHTML=`${rosterBlock}<div class="row"><b id="feedTitle">전투 기록 연결 중…</b><small id="updated"></small></div>
      <div class="scroll"><table><thead><tr><th>계정</th><th>작전</th><th>세력</th><th>라운드</th><th>결과</th><th>최근 수신</th><th>학습 동의</th></tr></thead><tbody id="liveRows"></tbody></table></div>
      <section><b>AI 대전 · 전술 자동 학습</b><p id="tacticalStats">학습 표본을 확인하고 있어요</p>
      <p>매 대전 전 채굴·중앙 쟁탈·기지 압박·호위 비중을 초반, 중반, 후반으로 나눠 다시 학습합니다<br>캠페인은 고정 난이도를 사용합니다</p></section>
      <section><b>4라운드 전황으로 승리 가능성 예측</b>
      <p>이 빌드의 연구소 경기와 학습에 동의한 완료 경기를 사용합니다<br>연습·중도 이탈·무승부는 제외합니다<br>사용자 검증은 5명부터 계정별로 분리합니다</p>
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
    }).catch(()=>{if(current())$('tacticalStats').textContent='학습 표본을 불러오지 못했습니다'});
    showPolicy();let refreshCount=0;
    $('fitModel').onclick=async e=>{
      const button=e.currentTarget;button.disabled=true;notice('학습 중…');
      try{const report=await lab('train');if(current()){result(report);notice('검증 결과와 가중치를 저장했어요')}}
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
        <p>나머지 세 세력과 같은 시드와 편성으로 진영을 교대합니다<br>후보는 연구용으로만 저장되며 정식 수치에는 영향을 주지 않습니다</p>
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
    $('simIntro').textContent=sim?build+' · 캠페인 AI 독립 검증 '+sim.n+'판 · 스테이지별 AI 승률':'현재 빌드에 등록된 검증 결과가 없습니다';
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
    $('stopPair').onclick=()=>{stop();notice('중단했어요')};
    $('runPair').onclick=()=>{
      stop();$('runPair').disabled=true;$('stopPair').hidden=false;$('savePatch').hidden=true;
      fields.forEach(id=>$(id).disabled=true);
      notice('실제 전투 엔진 실행 중…');
      worker=new Worker('./campaign-study.js?v='+build);
      worker.onmessage=({data:r})=>{
        if(r.progress){notice(r.progress);return}
        stop();if(r.error)return notice('검증 실패 · 저장하지 않았습니다');
        candidate=r;report(r);$('savePatch').hidden=false;notice('대조 실험 완료');
      };
      worker.onerror=()=>{stop();notice('실험 실행 실패')};
      worker.postMessage({unit:$('labUnit').value,stat:$('labStat').value,percent:+$('labAmount').value,stage:+$('labStage').value});
    };
    $('savePatch').onclick=async()=>{
      try{if(candidate){await lab('patch',{data:candidate});$('savePatch').hidden=true;notice('연구용 패치 후보를 저장했어요')}}
      catch(e){notice(errorText(e))}
    };
  }
  // Sample match changes, never raw login data or queued commands. The
  // sequence number prevents retries from overwriting a final observation.
  let previous=null,lastReport=0,seq=0,previousRound=0,learning=false;
  // The observation service only advances playing rows with a larger sequence.
  // Reloading a resumable campaign must not commit a terminal leave result.
  function beginReport(match){
    seq=0;previousRound=0;lastReport=0;learning=user.learningAccepted===true;
    try{
      const prior=JSON.parse(localStorage.getItem(NS+'report-position:'+user.id));
      if(prior?.id===match.attempt.id&&Number.isSafeInteger(prior.seq))seq=prior.seq;
    }catch{}
  }
  window.addEventListener('corium-campaign-discard',event=>{
    const match=event.detail;
    if(user&&cloudReady&&!previous&&match?.attempt?.profile===activeProfile&&
       currentAccount(user,auth.session)&&match.winner===null){
      beginReport(match);publish(match,'left',true);
    }
  });
  function publish(match,status,final=false){
    const pair=fn=>[0,1].map(i=>Math.max(0,Math.floor(fn(i))));
    const item={id:match.attempt.id,account:user.id,build,stage:match.stageId,round:match.round,seq:++seq,
      faction:match.teams[0],enemy:match.teams[1],consent:learning,status,
      summary:{mode:match.rival?'arena':'campaign',...(learning&&match.patterns?{patterns:match.patterns}:{}),deck:match.squadIds[0],ore:pair(i=>match.corium[i]),hull:pair(i=>match.carrierHP[i]),
        elites:pair(i=>match.captains.filter(u=>u.live&&u.side===i).length),
        crew:pair(i=>match.troops.filter(t=>t.hp>0&&t.side===i).length)},
      ...(learning&&match.aiSample?{sample:match.aiSample}:{})};
    lastReport=Date.now();previousRound=match.round;
    try{
      const key=NS+'report-position:'+user.id;
      if(final)localStorage.removeItem(key);
      else localStorage.setItem(key,JSON.stringify({id:match.attempt.id,seq}));
    }catch{}
    const k=NS+'result:'+user.id+':'+item.id;
    if(final)localStorage.setItem(k,JSON.stringify(item));
    const sent=call('report',item,final).then(()=>{if(final)localStorage.removeItem(k)}).catch(()=>{});
    if(final)lastTerminal=sent;
  }
  let lastTerminal=Promise.resolve();
  globalThis.campaignPolicy=async zone=>{
    if(!cloudReady||!user||closing)return null;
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
    const now=state?.attempt&&!state.attempt.test&&!state.attempt.fragmentsOnly&&
      state.attempt.profile===activeProfile&&!profileData.master?state:null;
    if(previous&&previous!==now){
      if(!previous.betaReported)publish(previous,['win','loss','draw'][previous.winner]||'left',true);
      previous=null;
    }
    if(!now)return;
    if(previous!==now){
      previous=now;beginReport(now);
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
      if(r.consent!==true){localStorage.removeItem(k);continue}
      call('report',r).then(()=>localStorage.removeItem(k)).catch(()=>{});
    }
  }
  window.addEventListener('pagehide',event=>{
    if(closing||!cloudReady)return;
    checkpoint();track();
    if(!event.persisted&&previous&&previous.winner===null&&!globalThis.CoriumRecovery?.pending(previous))
      publish(previous,'left',true);
  });
  window.addEventListener('online',retryResults);
  setInterval(track,1000);setInterval(retryResults,60000);
  const opening=window.coriumOpening;
  try{
    auth=stored();
    const [a]=await Promise.all([auth?call('account'):null,opening]);
    if(!a)return signIn();
    await loadAccount(a);retryResults();
  }catch(e){
    await opening;
    if(e.status===401&&stored()?.session===auth?.session)localStorage.removeItem(AUTH);
    signIn(errorText(e));
  }finally{
    $('coriumBoot')?.remove();
  }
})();
