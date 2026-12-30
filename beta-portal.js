// Installed iOS can deliver a portrait-sized status bar before the first
// landscape layout. Leave browser tabs, text entry and user zoom alone.
(()=>{
  if(!navigator.standalone&&!matchMedia('(display-mode: standalone)').matches&&
    !matchMedia('(display-mode: fullscreen)').matches)return;
  const app=document.getElementById('app'),vp=window.visualViewport;
  const meta=document.querySelector('meta[name=viewport]');
  if(!app||!meta)return;
  const original=meta.content;
  app.dataset.installed='';
  let frame,after,settled,resetting=false,retried=false;
  function repair(){
    if(document.hidden||innerHeight>=innerWidth||document.activeElement?.matches('input,textarea,select,[contenteditable]')||
       vp&&Math.abs(vp.scale-1)>.01)return;
    if(scrollY||scrollX||vp?.offsetTop||vp?.offsetLeft)window.scrollTo(0,0);
    const h=Math.round(vp?.height||innerHeight);
    if(h>0&&h<=innerHeight+1&&(!vp||Math.abs(vp.width-innerWidth)<2)){
      const value=h+'px';
      if(app.style.getPropertyValue('--play-height')!==value)app.style.setProperty('--play-height',value);
    }
    // A shorter viewport with no scroll offset can be outside the DOM.
    // Ask WebKit to renegotiate edge-to-edge once after rotation has settled.
    // Never stretch the canvas past the region that actually accepts touches.
    const short=Math.min(screen.width,screen.height),long=Math.max(screen.width,screen.height);
    if(!retried&&!resetting&&navigator.standalone&&Math.abs(innerWidth-long)<3&&
       short-h>=18&&short-h<=82&&Math.abs(h-innerHeight)<2&&original.includes('viewport-fit=cover')){
      retried=resetting=true;
      meta.content=original.replace('viewport-fit=cover','viewport-fit=auto');
      requestAnimationFrame(()=>{
        meta.content=original;
        resetting=false;
        schedule();
      });
    }
  }
  function schedule(){
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(repair);
    clearTimeout(after);clearTimeout(settled);
    after=setTimeout(repair,180);settled=setTimeout(repair,800);
  }
  function resume(){retried=false;schedule()}
  for(const name of ['pageshow','orientationchange'])window.addEventListener(name,resume);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)resume()});
  document.addEventListener('focusout',schedule);
  window.addEventListener('resize',schedule);
  vp?.addEventListener('resize',schedule);
  vp?.addEventListener('scroll',schedule);
  schedule();
})();

// Installed only by the Three.js BETA builder. Ordinary players never receive
// an owner token, authorization decisions or other players' saves.
(async function betaPortal(){
  function revealStatus(){
    document.querySelector('.mastEnd')?.classList.add('unfoldStatus');
  }
  // Offline renderer QA has no account service. Browser portal QA opts in
  // explicitly and intercepts the endpoint with an isolated test service.
  if(['127.0.0.1','localhost','[::1]'].includes(location.hostname)&&!new URLSearchParams(location.search).has('portal'))return revealStatus();
  const build='2.001',endpoint='https://xydkckvtcemvgrparqjk.supabase.co/functions/v1/corium-beta';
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
    if(!create){
      const entry=document.createElement('button');
      entry.type='button';entry.id='guestConvoy';entry.textContent='첫 작전 체험';
      entry.setAttribute('aria-label','첫 작전 체험 · 로그인 없이 플레이');
      $('switchAuth').before(entry);
      entry.onclick=()=>{
        if(form.hasAttribute('aria-busy'))return;
        const name=form.elements.login.value;
        dialog.close();form.reset();
        const back=action=>{showMenu('home');signIn('',action==='signup',name)};
        if(!Training.preview(back,true))back();
      };
    }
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
    showMenu('home');header();dialog.close();dialog.replaceChildren();revealStatus();FieldMusic.update();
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
  globalThis.CoriumFriendReady=()=>!!(cloudReady&&user&&auth&&!closing&&!conflict&&
    currentAccount(user,auth.session)&&!inAcademy());
  globalThis.CoriumFriendAccess=async()=>{
    const owner=user,session=auth?.session;
    if(!globalThis.CoriumFriendReady())throw Error('로그인 필요');
    await sync();await refresh();
    if(globalThis.CoriumFriendReady()&&currentAccount(owner,session))return auth.access;
    throw Error('계정 연결 확인');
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
  window.addEventListener('online',()=>{
    if(!user||!cloudReady||closing||conflict||retryAt===Infinity||syncing||activeProfile!==':beta:'+user.id)return;
    retryAt=0;checkpoint();
  });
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
    $('clearHistory').onclick=async()=>{if(confirm('AI 분석용 전투 기록을 삭제할까요? 진행도와 시즌 전적은 유지됩니다'))try{await call('erase');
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
        '\n패시브　'+names(FieldAbilities.list(u))+'\n고유　'+names(SkillCatalog.unitSkills(u).active)+'\n액션 명령　긴급 회피 · 추격';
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
      worker=new Worker('./campaign-study.js?v='+build+'&rev=9773500e019f26a199');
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
    $('coriumBoot')?.remove();FieldMusic.update();
  }
})();

;// Use the same IndexedDB transaction and cloud revision stream as campaign
// rewards. Resolve queued edits against the persisted account, never a snapshot
// captured before another tab's claim, victory, or guide dismissal.
const TrainingProgress=(()=>{
  const pending=new WeakMap();
  const read=()=>TrainingLedger.clean(profileData?.rewardBook?.training);
  function get(){
    const book=read();
    for(const patch of pending.get(profileData)||[])TrainingLedger.advance(book,patch);
    return {completed:book.completed,cursor:book.cursor,checkpoints:book.checkpoints,claimed:book.claimed};
  }
  async function edit(action){
    const name=activeProfile,owner=profileData,epoch=owner?.rewardBook.epoch;
    if(!name||!owner)return false;
    const ok=await economicChange(name,epoch,data=>{
      if(name!==activeProfile||owner!==profileData)return false;
      const book=TrainingLedger.clean(data.rewardBook.training);
      const result=action(book,data);
      if(result)data.rewardBook.training=book;
      return result;
    });
    if(name!==activeProfile||owner!==profileData)return false;
    if(ok)globalThis.dispatchEvent?.(new Event('corium-training-saved'));
    return ok;
  }
  async function save(value){
    if(!profileData||!value)return false;
    const patch={};
    if(Array.isArray(value.completed))patch.completed=[...value.completed];
    if(Object.hasOwn(value,'cursor'))patch.cursor=value.cursor?{...value.cursor}:null;
    const owner=profileData,queue=pending.get(owner)||new Set();
    pending.set(owner,queue);
    queue.add(patch);
    try{
      const ok=await edit(book=>{TrainingLedger.advance(book,patch);return true});
      if(!ok&&owner===profileData)toast('훈련 저장 실패','error');
      return !!ok;
    }finally{queue.delete(patch)}
  }
  async function claim(){
    const owner=profileData,name=activeProfile;
    if(!owner||!name)return null;
    await waitForProfileWrites(name);
    if(owner!==profileData||name!==activeProfile)return null;
    return await edit((book,data)=>TrainingLedger.redeem(data,book,globalThis.Training?.ids))||null;
  }
  return {read,get,save,claim,edit};
})();

;// Guides observe a rendered screen or a committed result. They never synthesize
// taps, buy supplies, spend fragments, change the squad, or start a battle.
globalThis.TrainingProfile=(()=>{
  const {get,save,claim,read,edit}=TrainingProgress;
  const titles={stages:'작전 선택',archive:'전술 교범',deck:'스쿼드 편성',elites:'세력 본부',skills:'스킬 교본',shop:'보급고'};
  const tours={
    stages:[
      ['.operationModes','플레이 방식','캠페인에서 지역별 작전을 진행하거나 AI 대전에서 매번 다른 편성에 도전하세요'],
      ['[data-stage][aria-pressed=true],.arenaZones [aria-pressed=true]','전장 선택','지역마다 지형이 달라요\n캠페인에서는 한 스테이지를 깨면 같은 지역의 다음 스테이지가 열려요'],
      ['#go','출격 준비','같은 세력의 엘리트 5명을 편성하면 출격할 수 있어요']],
    archive:[
      ['.guideLayout nav button[aria-pressed=true]','궁금한 규칙 찾기','주제 목록을 옆으로 밀어 이동과 공격, 경계, 채굴 규칙을 찾아보세요'],
      ['.guidePager','교범 넘기기','화살표를 누르거나 본문을 옆으로 밀어 다음 주제로 넘어가세요']],
    deck:[
      ['.factionTabs [aria-pressed=true]','세력 선택','한 세력에서 5명을 고르세요\n대기 명단의 ＋로 태우고 탑승 명단의 −로 내릴 수 있어요'],
      ['#squadCaptain,.boardedGrid > :first-child','캡틴 지정','첫 번째 탑승석의 이름을 눌러 캡틴을 정하세요\n출격한 캡틴은 11라운드부터 특수 명령을 쓸 수 있어요'],
      ['#autoFill','자동 편성','조합이 고민될 때 추천 명단을 먼저 확인하세요\n적용해야 현재 편성이 바뀌어요']],
    elites:[
      ['.houseTabs [aria-pressed=true],.eliteFactionLine','세력과 엘리트','엘리트를 고르고 스킬을 눌러 시연을 보세요'],
      ['#eliteQuery,#sheetInfo','모집과 승급','이름이나 스킬로 찾아보세요\n엘리트 정보에서 획득 경로를 확인하고 전용 조각으로 승급하세요']],
    skills:[
      ['.bookTabs [aria-pressed=true],.bookDetail h2','스킬 분류','패시브와 고유 스킬, 캡틴 필살기를 살펴보세요'],
      ['#skillSearch,.demoBox','시연 보기','스킬을 골라 시연을 보세요\n+0.1초로 한 장면씩 살펴볼 수 있어요']],
    shop:[
      ['[data-pack="mixed"][data-count="1"]','통합 상자','여러 세력에서 한 명을 모집해요\n열기 전에 횟수와 골드 비용을 확인하세요'],
      ['.packs section:nth-child(2) h3','세력 상자','원하는 세력의 상자를 골라 모집할 수 있어요\n상품 목록은 옆으로 밀어 보세요'],
      ['.packs section:nth-child(2) [data-count="10"]','10회 모집','이미 보유한 엘리트가 나오면 한 명당 전용 조각 10개를 받아요']]
  };
  const active=()=>menu==='training'||globalThis.Training?.active?.()||$('main').classList.contains('hide');
  let current=null,replayPage='';
  function close(){
    if(!current)return;
    const {dialog,controller,scroll}=current;current=null;
    controller.abort();dialog.close();dialog.remove();
    for(const [node,x,y] of scroll)if(node.isConnected){node.scrollLeft=x;node.scrollTop=y}
  }
  function panel(label,html,cancel=close){
    close();
    const dialog=document.createElement('dialog'),controller=new AbortController();
    dialog.id='onboarding';dialog.setAttribute('aria-label',label);
    dialog.innerHTML='<i class="guideSpot" aria-hidden="true" hidden></i><section aria-live="polite">'+html+'</section>';
    const scroll=[pane,...pane.querySelectorAll('.packs,.guideLayout nav,.eliteDossierRead,.reportScroll')]
      .map(node=>[node,node.scrollLeft,node.scrollTop]);
    current={dialog,controller,scroll};
    dialog.oncancel=e=>{e.preventDefault();cancel()};
    // Escape belongs to this dialog, not the global return-to-home handler.
    dialog.onkeydown=e=>{if(e.key==='Escape')e.stopPropagation()};
    document.body.append(dialog);dialog.showModal();
    return current;
  }
  function offer(onChosen){
    if(active()||!activeProfile||!profileData)return;
    const {dialog}=panel('튜토리얼 선택',
      '<small>CORIUM　/　첫 작전</small><h2>첫 작전을 준비할까요?</h2>'+
      '<p>채굴부터 출격까지 직접 해 보세요<br>훈련은 언제든 이어서 할 수 있어요</p><label class="guideOption"><input type="checkbox" data-skip-tips>메뉴와 첫 전투 안내는 받기</label>'+
      '<footer><button data-guide-skip>건너뛰기</button><button data-guide-start autofocus>훈련 시작</button></footer>',()=>choose(false));
    async function choose(start){
      if(dialog.hasAttribute('aria-busy'))return;
      dialog.setAttribute('aria-busy','true');
      const ok=await edit(book=>{book.guides=start||dialog.querySelector('[data-skip-tips]').checked;return true});
      if(!dialog.open)return;
      if(!ok){
        dialog.removeAttribute('aria-busy');
        dialog.querySelector('p').textContent='선택을 저장하지 못했어요. 저장 공간을 확인하고 다시 시도해 주세요';
        return;
      }
      onChosen?.();
      close();
      if(start)showMenu('training');
    }
    dialog.querySelector('[data-guide-skip]').onclick=()=>choose(false);
    dialog.querySelector('[data-guide-start]').onclick=()=>choose(true);
  }
  function settings(){
    const anchor=pane.querySelector('h2');
    if(!anchor||$('guideToggle'))return;
    anchor.insertAdjacentHTML('afterend',
      '<div class="settingRow guideSettings"><span>메뉴 · 상황별 자동 안내</span>'+
      '<button type="button" id="guideToggle" aria-label="메뉴 · 상황별 자동 안내"></button>'+
      '<button type="button" id="guideReplay">안내 다시 보기</button></div>');
    const toggle=$('guideToggle');
    function sync(){
      const enabled=read().guides;
      toggle.setAttribute('aria-pressed',String(enabled));toggle.textContent=enabled?'켜짐':'꺼짐';
    }
    sync();
    toggle.onclick=async()=>{
      toggle.disabled=true;
      const enable=!read().guides;
      if(!await edit(book=>{book.guides=enable;return true}))toast('안내 설정을 저장하지 못했어요','error');
      sync();toggle.disabled=false;
    };
    $('guideReplay').onclick=()=>{
      const {dialog}=panel('안내 다시 보기',
        '<small>메뉴 안내</small><h2>안내 다시 보기</h2><div class="guidePages">'+
        Object.entries(titles).map(([page,title])=>'<button data-guide-page="'+page+'">'+title+'</button>').join('')+
        '</div><footer><button data-guide-reset>안내 기록 초기화</button><button data-guide-close>닫기</button></footer>');
      dialog.querySelector('[data-guide-close]').onclick=close;
      dialog.querySelector('[data-guide-reset]').onclick=async e=>{
        const b=e.currentTarget;b.disabled=true;
        const ok=await edit(book=>{book.seen=[];return true});
        if(!dialog.open)return;
        close();
        toast(ok?'메뉴와 상황별 안내 기록만 지웠어요':'안내 기록을 지우지 못했어요');
      };
      for(const b of dialog.querySelectorAll('[data-guide-page]'))b.onclick=()=>{
        close();replayPage=b.dataset.guidePage;showMenu(replayPage);
      };
    };
  }
  function position(dialog,target){
    if(!dialog.open||LandscapeGate.blocked())return;
    const spot=dialog.firstElementChild,box=dialog.lastElementChild;
    const r=target.getBoundingClientRect(),gap=14;
    const W=dialog.clientWidth,H=dialog.clientHeight;
    const style=getComputedStyle(dialog),minX=parseFloat(style.paddingLeft),maxX=W-parseFloat(style.paddingRight)-box.offsetWidth;
    const minY=parseFloat(style.paddingTop),maxY=H-parseFloat(style.paddingBottom)-box.offsetHeight;
    const w=box.offsetWidth,h=box.offsetHeight;
    const cx=(r.right+r.left-w)/2,cy=(r.top+r.bottom-h)/2;
    const candidates=[[r.right+gap,cy],[r.left-gap-w,cy],[cx,r.bottom+gap],[cx,r.top-gap-h]];
    const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
    let best,score=Infinity;
    for(const [x,y] of candidates){
      const left=clamp(x,minX,maxX),top=clamp(y,minY,maxY);
      const overlap=Math.max(0,Math.min(left+w,r.right+gap)-Math.max(left,r.left-gap))*
        Math.max(0,Math.min(top+h,r.bottom+gap)-Math.max(top,r.top-gap));
      const cost=overlap+Math.abs(left-x)+Math.abs(top-y);
      if(cost<score){score=cost;best={left,top}}
    }
    Object.assign(spot.style,{top:r.top-4+'px',left:r.left-4+'px',width:r.width+8+'px',height:r.height+8+'px'});
    box.style.left=best.left+'px';box.style.top=best.top+'px';
  }
  function tour(title,rows,marks=[]){
    const steps=rows.map(([selector,...copy])=>[document.querySelector(selector),...copy]).filter(([el])=>el);
    if(!steps.length||current||active()||document.querySelector('dialog[open]'))return;
    const {dialog,controller}=panel(title,'<small></small><h2></h2><p></p><footer>'+
      '<button data-guide-skip>건너뛰기</button><button data-guide-prev>이전</button>'+
      '<button data-guide-next autofocus>다음</button></footer>');
    dialog.dataset.guide=marks[0]||'replay';
    dialog.firstElementChild.hidden=false;
    const prev=dialog.querySelector('[data-guide-prev]'),next=dialog.querySelector('[data-guide-next]');
    let index=0;
    function place(){
      if(!dialog.open)return;
      const el=steps[index][0];
      if(!el.isConnected)return close();
      position(dialog,el);
    }
    function move(n){
      index=n;
      const [target,heading,copy]=steps[n];
      dialog.querySelector('small').textContent=title+(steps.length>1?'　'+(n+1)+' / '+steps.length:'');
      dialog.querySelector('h2').textContent=heading;
      dialog.querySelector('p').textContent=copy;
      prev.hidden=!n;next.textContent=n+1===steps.length?'확인':'다음';
      target.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
      place();requestAnimationFrame(place);
    }
    dialog.querySelector('[data-guide-skip]').onclick=close;
    prev.onclick=()=>move(index-1);
    next.onclick=()=>index+1===steps.length?close():move(index+1);
    window.addEventListener('resize',()=>requestAnimationFrame(place),{signal:controller.signal});
    move(0);
    // The panel underneath may still be completing its entrance animation.
    setTimeout(place,380);
    if(marks.length)edit(book=>{
      book.seen=[...new Set([...book.seen,...marks])];
      return true;
    });
  }
  function hints(rows){
    const book=read();
    if(!book.guides||active())return;
    const events=rows.filter(([id])=>!book.seen.includes(id));
    if(events.length)tour('실전 안내',events.map(([, ...row])=>row),events.map(([id])=>id));
  }
  function report(){
    if(!state?.attempt||state.attempt.test||state.attempt.profile!==activeProfile||!state.receipt)return;
    const {receipt:r,winner}=state,rows=[];
    if(winner===0)rows.push(['win','.reportReward','첫 승리','승리 보상과 전투 기록을 확인하세요\n스쿼드 기록에서 엘리트별 활약도 볼 수 있어요']);
    if(winner===1)rows.push(['loss','.squadReport h3','첫 패배','스쿼드 기록에서 피해를 많이 받은 엘리트를 확인해 보세요\n다음에는 이동할 칸이나 출격 순서를 바꿔 보세요']);
    if(r.captain)rows.push(['captain','.reportReward','캡틴 조각 +1','출격한 캡틴 '+unitById(r.captain).name+'의 조각을 받았어요\n세력 본부에서 모은 조각을 확인하세요']);
    if(r.level>r.prior)rows.push(['commander','#commanderProgress','지휘관 레벨 상승','전투 경험치로 지휘관 레벨이 올랐어요\n레벨 보상 골드가 함께 지급됐어요']);
    hints(rows);
  }
  function screen(){
    if(current&&current.dialog.dataset.guide)close();
    if(active())return;
    if(menu==='settings')return settings();
    const manual=replayPage===menu;replayPage='';
    const book=read();
    if(!manual&&!book.guides)return;
    if(menu==='result')return report();
    if(Object.hasOwn(tours,menu)&&(manual||!book.seen.includes(menu)))
      return tour(titles[menu],tours[menu],manual?[]:[menu]);
    if(menu==='stages'&&!arenaOpen&&stage>5){
      const zone=sectorFor(stage);
      hints([[zone.terrain,'.regionBrief',zone.name+' 첫 진입',zone.rule]]);
    }
  }
  function duplicate(results){
    if(menu!=='shop'||active())return;
    const r=results.find(r=>r.duplicate&&r.fragments>0);
    // The shop redraws the offer list as soon as SupplyReveal.open resolves.
    if(r)queueMicrotask(()=>hints([['duplicate','#menuElites','전용 조각 +'+r.fragments,
      unitById(r.id).name+' 중복 모집으로 전용 조각을 받았어요\n세력 본부에서 승급할 때 사용하세요']]));
  }
  function growth(action,unit){
    if(menu!=='elites'||active())return;
    if(action==='up')hints([['up','#eliteLevel','엘리트 승급',unit.name+'의 토큰이 바뀌었어요\n토큰을 눌러 새 모습을 확인해 보세요']]);
  }
  return Object.freeze({get,save,claim,offer,screen,duplicate,growth});
})();

;function practiceSquad(find,label,title,text,setup){
  let selected,opened;
  return {
    title,text,
    enter(){
      hidePanels();
      globalThis.CoriumSquadInspector.close();
      selected=find();opened=false;
      setup?.(selected);
    },
    tiles:()=>[{x:selected.x,y:selected.y,label,click(){
      globalThis.CoriumSquadInspector.open(selected);
      opened=true;
    }}],
    done:()=>opened&&!!document.querySelector('#squadInspect:not([hidden])')
  };
}

globalThis.IntroTraining=function(h){
  let inspected,initialOrbit,leader,balance;
  const ore='#score0 .oreRead';
  const goal=CFG.goal.toLocaleString('ko-KR');
  const start=()=>h.start({sites:[0,2]});
  function carrier(side,title,text){
    return {
      title,text,left:side===1,focus:'#stage',enter:()=>hidePanels(),
      tiles:[h.ship(side,side?'적 캐리어':'아군 캐리어')],
      done:()=>popup===(side?'enemyCarrier':'carrier')
    };
  }
  function findMine(indices,title,text){
    return {
      title,text,left:indices.includes(1),checkpoint:true,restore:start,
      enter(){hidePanels();inspected=false},
      tiles:()=>indices.map(i=>{
        const [x,y]=state.mines[i];
        return {x,y,label:(i+1)+'번',click(){inspected=true}};
      }),
      done:()=>inspected
    };
  }
  const faces=indices=>()=>indices.flatMap(i=>state.mineFaces[i].map(p=>({...p,label:(i+1)+'번'})));
  const landing=[
    {checkpoint:true,wide:true,title:'테리토스 착륙',enter:start,
      text:'코리움을 차지하려고 네 세력이 모였어요\n해안에 있는 우리 기지부터 찾아볼게요',next:'전장 둘러보기'},
    carrier(0,'아군 캐리어 찾기','해안의 파란 함선을 누르세요'),
    {title:'이곳이 아군의 기지예요',text:'캐리어에서 병력을 내보내고\n광산에서 가져온 코리움을 보관해요',focus:'#modal .squadTitle',next:'상대 확인하기'},
    carrier(1,'적 캐리어 정찰','건너편 적 함선을 누르세요'),
    {title:'적의 강화 현황이에요',text:'적이 각 병과를 얼마나 강화했는지\n언제든 이렇게 확인할 수 있어요',left:true,focus:'#modal .squadStrip',next:'광산 찾기'},
    findMine([0],'가운데 1번 광산을 누르세요','보랏빛 결정이 코리움이에요\n전장 가운데에 가장 큰 광산이 있어요'),
    findMine([1,2],'작은 광산도 찾아보세요','2번과 3번은 소형 광산이에요\n둘 중 한 곳을 눌러 보세요'),
    {title:'바닥의 선을 보세요',text:'병력은 이 선으로 나뉜 칸을 따라 움직여요\n공격할 때도 한 칸을 콕 집어 노려요',next:'시점 돌리기'},
    {checkpoint:true,restore:start,title:'전장을 돌려 보세요',focus:'#stage',
      text:'전장에 두 손가락을 대고 비튼 뒤 떼세요\n아래 회전 버튼을 눌러도 돼요',
      enter(){initialOrbit=cam.orbit||0},
      done:()=>Math.abs((cam.orbit||0)-initialOrbit)>.12&&!globalThis.CoriumFieldBusy?.(),
      choices:[['90° 회전',()=>{cam.orbit=(initialOrbit+1)%4}]]},
    {checkpoint:true,restore:start,title:`코리움 ${goal}을 먼저 모으세요`,text:`지금 가진 코리움이 ${goal}에 도달하면 이겨요\n병력이나 강화에 쓴 만큼은 보유량에서 빠져요`,
      enter:()=>hidePanels(),focus:ore,next:'다른 승리 방법'},
    {title:'적 캐리어를 격침해도 이겨요',text:()=>`적 캐리어의 내구도 ${state.carrierMaxHP}을 모두 깎으면 승리해요\n우리 캐리어가 먼저 파괴되면 패배해요`,
      focus:'#score1 .hullRead,#score0 .hullRead'}
  ];

  function sendTeam(){
    start();leader=activeTroops(0)[0];balance=state.corium[0];
  }
  const mining=[
    {checkpoint:true,title:'채굴 분대가 출발을 기다려요',text:'★ 채굴 분대는 채굴병 3기가 함께 움직여요.',
      enter:sendTeam,tiles:()=>[{x:leader.x,y:leader.y,label:'채굴'}]},
    {title:'1번 광산에는 채굴 칸이 2개예요',tiles:faces([0]),text:'대형 광산에서 ★ 채굴병 한 기는 코리움 20을 옮겨요.'},
    {title:'2·3번 광산에는 한 칸씩 있어요',tiles:faces([1,2]),text:'소형 광산에서는 한 기가 코리움 10을 옮겨요.'},
    {checkpoint:true,restore:sendTeam,title:'가까운 광산으로 출발',text:'액션이 시작되면 트루퍼도 움직여요. 채굴 칸을 지켜보세요.',play:true,done:()=>leader.mode==='mining'},
    {title:'채굴 시작',text:'채굴이 끝나면 스스로 돌아와요.',play:true,done:()=>leader.mode==='back'&&leader.carry>0},
    {title:'짐을 실었어요',text:'운반 중인 코리움은 아직 쓸 수 없어요.',tiles:()=>[{x:leader.x,y:leader.y,label:'운반 중'}]},
    {title:'캐리어로 돌아가는 중',text:'도착하면 코리움이 얼마나 늘어나는지 보세요.',focus:ore,play:true,done:()=>leader.unloadedAt!=null&&state.corium[0]>balance},
    {title:'첫 입고 완료',text:'3기가 코리움을 10씩 가져와 총 30이 늘었어요.',focus:ore},
    {checkpoint:true,restore:sendTeam,
      ...practiceSquad(()=>leader,'채굴','채굴 분대를 누르세요','전장에서 분대를 누르면 그 분대에만 명령할 수 있어요.')},
    {title:'광산 1을 누르세요',text:'이 분대가 중앙의 큰 광산으로 향합니다.',
      focus:'#squadInspect [data-squad-order="0"]',done:()=>leader.directive===0},
    {title:'광산 1을 한 번 더 누르세요',text:'켜진 목적지를 다시 누르면 자동 배치로 돌아갑니다.',
      focus:'#squadInspect [data-squad-order="0"]',done:()=>leader.directive===-1},
    {title:'이제 자동으로 채굴해요',text:'같은 칸에 네 분대 이상이 모이면 채굴이 느려져요. 혼잡할 때는 한 분대씩 다른 광산으로 보내세요.',
      enter:()=>globalThis.CoriumSquadInspector.close()}
  ];
  return {'01':landing,'02':mining};
};

;globalThis.BasicTraining=function(h){
  const roster=['U10',...TrainingStarters.union.filter(id=>id!=='U10')];
  const slot='#left [data-slot="0"]',other='[data-enemy-slot="0"]',token='[data-deploy="U10"]';
  const home={x:4,y:9},front={x:4,y:5},flank={x:5,y:5},target={x:4,y:3};
  const pick=sel=>document.querySelector(sel);
  let a,b;
  function setup(my=front,their=target){
    h.start({deck:roster});state.troops=[];
    a=h.spawn('U10',my.x,my.y);
    b=h.spawn('B01',their.x,their.y,1);
    state.ready[1]=false;
  }
  function lock(){state.ready[1]=true;updateHUD()}
  function contact(){
    setup();planGuard(b);lock();showCaptain(a);
  }
  const tap=(title,text,focus,done)=>({title,text,focus,done});
  const mode=(key,title,text)=>tap(title,text,'[data-mode="'+key+'"]',()=>a.mode===key);
  function choose(p,label,title,text,run,done){
    return {title,text,tiles:()=>[{...p,label,click(){
      if(run())finishTargeting(a);
      else h.note('지금은 이 칸을 지정할 수 없어요');
    }}],done};
  }
  const move=(p,title,text)=>choose(p,'이동',title,text,()=>planMove(a,p),()=>a.route.some(t=>dist(t,p)===0));
  const fire=(title,text)=>choose(target,'공격',title,text,()=>planAttack(a,b,b),()=>a.order?.kind==='attack');
  const ready=()=>({demoAction:true,title:'30초 후 동시 행동',text:'시간이 끝날 때까지 명령을 바꿀 수 있어요',next:'시범 보기'});
  const deploy=[
    {checkpoint:true,title:'다섯 명이 탑승했어요',text:'스쿼드에 편성한 다섯 명 중 최대 세 명까지 함께 출격할 수 있어요\n왼쪽에 아군 출격 칸이 세 개 보이죠?',focus:'#left [data-slot]',
      enter(){h.start({deck:roster})}},
    tap('첫 번째 ＋를 누르세요','출격을 기다리는 엘리트의 토큰을 열어 볼게요',slot,()=>drawer),
    {title:'첫 손패는 2장이에요',text:`양쪽 모두 코리움 ${CFG.openingCorium}과 토큰 2장으로 시작해요\n다음 라운드부터 1장씩, 최대 3장까지 받아요`,focus:'#tags'},
    tap('마테오 레온을 눌러 보세요','잠깐 누르면 토큰을 크게 볼 수 있어요\n아직 코리움은 들지 않아요',token,()=>overlay.classList.contains('open')),
    tap('토큰을 뒤집어 보세요','앞면의 초상과 이름을 확인했으면 뒤집기를 눌러 보세요','#flipToken',()=>!!pick('#recruitOverlay .tokenReverse')),
    tap('능력치를 확인하세요','이동력과 사거리를 확인한 뒤 오른쪽 위의 ×를 누르세요','#inspectClose',()=>!overlay.classList.contains('open')),
    {checkpoint:true,restore(){h.start({deck:roster});showDrawer()},title:'마테오의 출격 준비',
      text:()=>'마테오를 전장에 배치하면 코리움 '+deployCost(0,'U10')+'을 써요',focus:token+',#score0',next:'출격하기'},
    {title:'토큰을 끌어서 놓으세요',text:'마테오 레온의 토큰을 누른 채 전장의 출격 칸으로 옮긴 뒤 손을 떼세요',focus:token,
      berth:t=>!dist(t,home),tiles:[{...home,label:'출격'}],done:()=>state.captains.some(u=>u.id==='U10'&&u.live)},
    {title:'첫 출격 성공',text:()=>`코리움 ${state.corium[0]}이 남았어요\n왼쪽 초상에서 명령을 내렸는지도 확인할 수 있어요`,focus:slot+',#score0'}
  ];
  function movementSetup(){
    setup(home,{x:4,y:2});planMove(b,front);lock();
  }
  const movements=[
    {checkpoint:true,title:'지금은 커맨드예요',text:'실전에서는 '+CFG.command+'초 동안 명령을 정해요\n커맨드에는 엘리트와 트루퍼가 모두 멈춰요',focus:'#phaseLabel',
      enter:movementSetup},
    {title:'마테오 레온을 선택하세요',text:'왼쪽 아군 초상이나 전장의 마테오 레온을 누르세요',
      focus:slot,allowStage:true,tiles:[{...home,click:()=>showCaptain(a)}],done(){
        // A drag to the carrier is a valid withdrawal in the live engine.
        if(!a.live){h.goto(0);h.note('철수한 마테오를 다시 출격시켰어요');return false}
        return selection===a;
      }},
    mode('move','이동을 누르세요','이동력 2로 갈 수 있는 칸을 확인할게요'),
    move({x:4,y:8},'한 칸 앞으로','가로와 세로는 한 칸에 이동력 1을 써요\n대각선 한 칸은 2가 필요해요'),
    {title:'이동을 예약했어요',text:'반투명한 잔상이 도착 지점이에요',focus:'[data-mode="move"]'},
    {title:'잔상을 눌러 보세요',text:'도착할 칸의 잔상에서도 명령을 수정할 수 있어요',enter:hidePanels,
      tiles:()=>[{x:4,y:8,label:'잔상',click:()=>showCaptain(a)}],done:()=>selection===a},
    tap('이동을 다시 누르세요','예약한 명령을 다시 누르면 취소돼요','[data-mode="move"]',()=>!a.route.length),
    {...mode('move','다시 이동을 선택하세요','이번에는 이동력을 모두 쓸 거예요'),checkpoint:true,
      restore(){movementSetup();showCaptain(a)}},
    move({x:4,y:7},'두 칸 앞으로','표시된 칸까지 이동을 예약하세요'),
    ready(),
    {title:'이제 액션이에요',text:'액션은 최대 30초예요. 양쪽 엘리트의 행동이 끝나면 바로 다음 커맨드로 넘어가요\n앞쪽에서 적도 다가오고 있어요',play:true,
      done:()=>state.phase==='action'&&a.y===home.y-2&&b.y===front.y},
    {title:'이동을 마쳤어요',text:'적과 두 칸 떨어졌어요\n도착한 칸을 지키며 사거리 안의 적을 공격해요'}
  ];
  // Stop between the first and second shots, after the recoil is visible.
  const firstHit={play:true,hold:true,speed:.2,follow:.35,done:()=>b.curhp<b.hp};
  const attack=[
    {checkpoint:true,title:'적의 초상을 누르세요',text:'아래쪽 적군 목록에서 통뼈를 골라 보세요',enter(){setup();planGuard(b);lock()},focus:other,done:()=>selection===b},
    tap('상세 스탯을 누르세요','적의 사거리를 먼저 읽으면 안전한 위치를 고를 수 있어요','[data-info-elite="stats"]',()=>eliteInfo==='stats'),
    {title:'통뼈는 근접전에 강해요',text:'바로 옆 칸까지 붙으면 대각선에서도 공격해요\n한 칸 더 떨어져 싸워 보세요'},
    tap('우리 엘리트를 선택하세요','마테오 레온의 사거리는 2예요\n지금 거리에서는 우리만 공격할 수 있어요',slot,()=>selection===a),
    mode('attack','공격을 누르세요','노릴 수 있는 칸이 표시돼요'),
    fire('통뼈가 있는 칸을 누르세요','명령은 지정한 칸을 기준으로 판정해요'),
    ready(),
    {title:'첫 타격을 지켜보세요',text:'적이 그 자리에 남아 있어요',...firstHit},
    {title:'첫 타격 성공',text:'적군 초상 옆에 타격이 떴어요\n적이 그 칸에 남아 있으면 연속으로 맞아요',focus:other},
    {checkpoint:true,title:'한 번에 명령 하나',text:'이동을 누르고 옆 칸을 정하세요\n이번에는 준비 전에 명령을 바꿔 볼게요',enter:contact,focus:'[data-mode="move"]',done:()=>a.mode==='move'},
    move(flank,'옆 칸으로 이동하세요','옆 칸에 이동 잔상이 생겨요'),
    mode('attack','공격을 누르세요','지금 있는 칸에서 노릴 수 있는 곳이 보여요'),
    fire('이동을 공격으로 바꾸세요','통뼈가 서 있는 칸을 누르세요'),
    {title:'공격만 남았어요',text:'마테오는 옆 칸으로 이동하지 않아요\n지금 위치에서 선택한 칸을 계속 노려요',focus:'[data-mode="attack"]'},
    ready(),
    {title:'제자리에서 첫 타격',text:'다른 적이 그 칸에 들어오면 새로 들어온 적이 맞아요',...firstHit},
    {checkpoint:true,title:'이번엔 이동을 유지하세요',text:'이동을 누르세요\n마테오가 이동한 뒤 직접 적을 찾을 거예요',enter:contact,focus:'[data-mode="move"]',done:()=>a.mode==='move'},
    move(flank,'같은 옆 칸으로 이동하세요','공격을 따로 예약할 필요가 없어요'),
    ready(),
    {title:'이동 후 공격',text:'마테오가 도착한 뒤 사거리 안의 적을 스스로 공격해요',...firstHit},
    {title:'어디로 이동할까요?',text:'도착한 칸에서 병과에 맞게 공격 대상을 골라요\n적의 목적지가 보이면 공격을 노려 보세요'}
  ];
  const passive='[data-info-elite="passive"]';
  const info=[
    {checkpoint:true,title:'패시브를 열어 보세요',text:'지휘관이 누르지 않아도 조건이 맞으면 자동으로 적용되는 능력이에요',
      enter(){contact();b=h.spawn('U01',5,5)},focus:passive,done:()=>eliteInfo==='passive'},
    {title:'세력과 병과',text:'연합군은 세력 패시브 협동을 공유해요\n화력 병과의 마테오 레온에게는 병과 패시브 확산도 있어요'},
    tap('존 머서를 선택하세요','두 번째 아군 초상을 눌러 다른 병과와 비교해 보세요','#left [data-slot="1"]',()=>selection===b),
    tap('패시브를 다시 열어 보세요','존 머서는 수호 병과예요',passive,()=>eliteInfo==='passive'),
    {title:'방패 전개',text:'존 머서는 협동과 수호 병과의 희생을 갖고 있어요. 고유 스킬로 뒤쪽 아군을 보호해요.'},
    {checkpoint:true,title:'마테오의 고유 스킬',text:'스킬 이름을 눌러 발동 조건을 확인하세요\n명령은 예약되지 않아요',
      enter:contact,focus:'[data-energy-skill]',done:()=>eliteInfo==='active/'+CoriumEnergy.skill(a)},
    {title:'엘리트마다 고유 스킬 하나',text:'각자 다른 기술을 하나씩 갖고 있어요\n충전되면 조건에 맞는 대상을 찾아 발동해요'},
    {title:'전투에서 알아볼까요?',text:'세력과 병과 패시브는 그대로 적용돼요\n일부 고유 스킬에는 상시 효과도 있어요'}
  ];
  // Append after the existing checkpoints so saved 08A progress still resumes correctly.
  let ally,back,injured;
  function drill(id){
    h.start({deck:[id,...TrainingStarters.union.filter(x=>x!==id)].slice(0,5)});
    state.troops=[];
    a=h.spawn(id,4,5);
  }
  function ranks(id){
    drill(id);
    b=h.spawn('B07',4,3,1);
    back=id==='U10'?h.spawn('B17',5,3,1):h.spawn('B17',4,2,1);
    state.ready[1]=false;planGuard(b);planGuard(back);lock();showCaptain(a);
  }
  const lesson=(role,text,enter)=>({checkpoint:true,title:()=>role+' · '+RolePassives.get(role).name,
    text,enter,next:'전투 보기'});
  // Show the exchange, including the next swing or the stagger after a
  // splash hit. Healing at the round boundary is already a complete action.
  const observe=(title,text,done)=>({title,text,play:true,hold:true,enter(){hidePanels();if(state.phase==='command')phaseAction();if(a.id==='U17')state.time=CFG.action-1.25},
    done:()=>done()&&(state.phase!=='action'||state.time+1e-8>=1.25)});
  const damaged=u=>u.curhp<u.hp;
  info.push(
    lesson('수호','존 머서와 옆의 아군이 모두 적의 사거리와 시야 안에 있어요. 적이 아군을 노려요',()=>{
      drill('U01');ally=h.spawn('U17',5,5);b=h.spawn('B11',4,3,1);
      planGuard(a);state.ready[1]=false;planAttack(b,ally,ally);lock();
    }),
    observe('머서가 대신 맞아요','아군에게 향한 단일 기본 공격을 대신 받아요\n경계 중인 머서의 방어력이 적용돼요',()=>damaged(a)&&!damaged(ally)),
    lesson('돌격','장다리의 체력이 얼마 없어요\n처치한 뒤 남은 타격이 어디로 가는지 보세요',()=>{
      drill('U06');b=h.spawn('B07',4,4,1);b.curhp=b.displayhp=1;
      back=h.spawn('B17',5,4,1);state.ready[1]=false;planGuard(b);planGuard(back);lock();
    }),
    observe('다음 적으로 이어져요','돌격 병과는 자율 교전 중 적을 쓰러뜨리면 곧바로 다음 적에게 남은 타격을 이어 가요',()=>!b.live&&damaged(back)),
    lesson('제어','적이 한 칸 앞으로 움직여요\n알마가 적이 도착할 빈칸을 미리 노려요',()=>{
      drill('U15');b=h.spawn('B07',4,3,1);
      state.ready[1]=false;planMove(b,{x:4,y:4});lock();planAttack(a,{x:4,y:4});
    }),
    observe('예측 치명타로 이동 봉쇄','제압에 걸린 적 엘리트는 다음 액션 동안 이동할 수 없어요',()=>b.suppressedRound===state.round+1),
    lesson('지원','노라 옆에 다친 아군이 있어요\n액션이 끝날 때 아군의 체력을 확인하세요',()=>{
      drill('U17');ally=h.spawn('U06',5,5);injured=ally.curhp=ally.displayhp=Math.floor(ally.hp/2);
      planGuard(ally);
    }),
    observe('부상자를 회복해요',()=>'주변 8칸에서 체력 비율이 가장 낮은 다른 아군 한 명이 최대 체력의 '+Math.round(RolePassives.settings().aid*100)+'%를 회복해요',()=>ally.curhp>injured),
    lesson('화력','장다리와 잔소리가 나란히 서 있어요. 마테오가 장다리를 공격해요',()=>{
      ranks('U10');planAttack(a,b,b);
    }),
    observe('나란히 선 두 명이 맞았어요',()=>'직접 명중하면 표적 주변 8칸의 다른 적 한 명에게도 타격 위력의 '+Math.round(RolePassives.settings().splash*100)+'%를 줘요',()=>damaged(b)&&damaged(back)),
    {checkpoint:true,title:()=>'저격 · '+RolePassives.get('저격').name,
      text:'이번엔 뒤쪽 지원병만 노려 보세요\n저격은 상하좌우로 최대 3칸까지 기본 공격을 해요',
      enter(){ranks('U09')},next:'클라라로 조준하기'},
    mode('attack','공격을 누르세요','저격의 기본 공격은 장애물과 아군·적군을 넘어가요. 대각선은 조준할 수 없어요'),
    choose({x:4,y:2},'저격','뒤쪽 잔소리를 누르세요','앞줄 장다리 너머의 지원병을 지정하세요',()=>planAttack(a,back,back),()=>a.order?.kind==='attack'),
    ready(),
    observe('지원병만 맞았어요','총알이 앞줄을 넘어갔어요\n중간에 있던 장다리의 체력은 그대로예요',()=>damaged(back)&&!damaged(b)),
    {title:'누구를 먼저 노릴까요?',text:'뭉친 적 둘을 함께 노릴 땐 화력\n앞줄 너머 한 명을 노릴 땐 저격을 선택하세요'}
  );
  function powerLesson(){
    drill('U05');
    b=h.spawn('B01',4,4,1);
    state.ready[1]=false;planAttack(b,a,a);lock();
    // Begin just short of the threshold. Damage and charge still go through
    // the live engine, including the stun and actual energy reset.
    a.energy=94;
    showCaptain(a);
  }
  const queue=[
    {checkpoint:true,title:'고유 스킬을 살펴보세요',text:'철갑 분쇄를 눌러 조건을 확인하세요\n스킬 원이 0%가 되면 조건에 따라 발동해요',
      enter:powerLesson,focus:'[data-energy-skill="PU05"]',done:()=>eliteInfo==='active/PU05'},
    {title:'공격과 피격으로 충전',text:'액션 중에는 시간이 흘러도 에너지가 차요\n스킬을 예약하지 않고 전투를 시작해 보세요'},
    {...ready(),enter:hidePanels},
    {title:'철갑 분쇄 발동',text:'충전이 끝나면 가까운 적을 공격해 잠시 기절시켜요',play:true,enter:()=>showCaptain(a),focus:'[data-energy-skill]',hold:true,follow:.3,
      done:()=>a.energyPulse?.id==='PU05'},
    {title:'에너지를 다시 모아요',text:'스킬을 쓰면 에너지를 소모해요\n남은 에너지는 다음 라운드로 이어져요',enter:()=>showCaptain(a),focus:'[data-energy-skill]'}
  ];
  function incoming(){
    setup(front,{x:4,y:4});planAttack(b,a,a);lock();phaseAction();showCaptain(a);
  }
  const dodge='[data-action-command="evade"]';
  const escaped=()=>FieldAbilities.status(a,'C09').remaining>0;
  const evade=[
    {checkpoint:true,title:'통뼈가 이 칸을 노려요',text:'액션을 잠시 멈췄어요\n긴급 회피와 추격은 액션 중 직접 내리는 명령이에요',enter:incoming},
    tap('긴급 회피를 누르세요','주변 8칸 중 적 사거리 밖의 빈칸으로 우선 이동해요',dodge,escaped),
    {title:'노린 칸을 벗어났어요',text:'긴급 회피에 성공했어요\n사거리 안에 남아도 이번 공격을 피할 수 있어요',play:true,hold:true,speed:.5,done:()=>state.time>.65},
    {title:'다시 쓰려면 3라운드',text:'안전한 칸이 없으면 주변 빈칸 중 한 곳으로 이동해요\n빈칸이 없으면 발동하지 않아요'},
    {checkpoint:true,title:'다시 한 번 피하세요',text:'이번엔 설명을 기다리지 않고 직접 눌러 보세요',enter:incoming,focus:dodge,done:escaped},
    {title:'회피 성공',text:'추격을 누르면 이동력을 다 썼어도 이동력만큼 더 따라가요\n두 명령은 각각 3라운드 뒤에 다시 쓸 수 있어요'}
  ];
  const timed=[
    {title:'실전 연습',text:'액션이 시작되면 3초 안에 긴급 회피를 누르세요',next:'도전 시작',enter:contact},
    {title:'지금 피하세요',text:'긴급 회피를 눌러 적이 노리는 칸을 벗어나세요',enter:incoming,play:true,focus:dodge,
      done(){if(escaped())return true;if(state.time>=3){h.goto(3);return false}return false}},
    {title:'회피 성공',text:'시간 안에 공격 범위를 벗어났어요',choices:[['훈련 완료',()=>{h.goto(4);return false}]]},
    {title:'다시 도전해 볼까요?',text:'액션이 시작되면 긴급 회피를 쓸 수 있어요',
      choices:[['재도전',()=>{h.goto(1);return false}]]}
  ];
  return {'03':deploy,'04':movements,'05':attack,'08A':info,'08B':queue,'08C':h.timed?timed:evade};
};

;// Keep the battlefield and its orders real. Only the opposing plans are scripted.
globalThis.TacticsTraining=function(h){
  let hero,first,second;
  const rear={x:4,y:3},side={x:5,y:3},gate={x:4,y:4},right={x:5,y:4},left={x:3,y:5};
  const mark=(p,label,click)=>({x:p.x,y:p.y,label,click});
  function field(id='U10'){
    h.start();
    state.troops=[];
    hero=h.spawn(id,4,5);
  }
  function enemy(id,p,destination,hp){
    const u=h.spawn(id,p.x,p.y,1);
    if(hp!=null)u.curhp=u.displayhp=hp;
    if(destination){
      state.ready[1]=false;
      planMove(u,destination);
      state.ready[1]=true;
    }
    return u;
  }
  const mode=(id,title,text)=>({title,text,focus:'[data-mode="'+id+'"]',done:()=>hero.mode===id});
  const attack=(p,label)=>mark(p,label,()=>{
    if(planAttack(hero,p))finishTargeting(hero);
  });
  const reserved=()=>hero.order?.kind==='attack';
  const play=(title,text,done)=>({title,text,play:true,hold:true,
    enter(){hidePanels();if(state.phase==='command')phaseAction()},done});
  const closeUp=(title,text,done)=>({...play(title,text,done),speed:.2,follow:.35});
  const watch=(seconds=1.1)=>play('공격 판정을 살펴보세요','적의 위치와 피해 표시를 확인하세요',
    ()=>state.time>=seconds||state.phase!=='action');
  const ready=()=>({demoAction:true,title:'동시 행동',text:'30초가 지나면 양쪽이 동시에 움직여요',enter:hidePanels,next:'시범 보기'});

  const shots=[
    {checkpoint:true,title:'통뼈가 움직여요',text:'마테오가 통뼈의 현재 칸을 노려요\n통뼈가 이동해도 마테오의 사거리 안에 있어요',
      enter(){field();enemy('B01',rear,right);planAttack(hero,rear)},
      tiles:[mark(rear,'공격'),mark(right,'도착')],next:'공격 보기'},
    watch(),
    {title:'스침 · 50%',text:'노린 칸은 비었지만 통뼈는 사거리 안에 있어요\n이때는 매 타격마다 절반의 피해를 줘요',next:'근접 공격 보기'},
    {checkpoint:true,title:'이번에는 근접 공격이에요',text:'존 머서의 사거리는 한 칸이에요\n바로 앞의 통뼈가 한 칸 물러나요',
      enter(){field('U01');enemy('B01',gate,rear);planAttack(hero,gate)},
      tiles:[mark(gate,'공격'),mark(rear,'도착')],next:'공격 보기'},
    watch(1.15),
    {title:'회피 · 0%',text:'통뼈가 사거리 밖으로 물러났어요\n이제 머서의 공격을 피해요',next:'빈칸 공격 보기'},
    {checkpoint:true,title:'빈칸 옆에 적이 있어요',text:'이번에는 마테오가 빈칸을 공격해요\n통뼈는 그 옆에서 움직이지 않아요',
      enter(){field();const u=enemy('B01',side);state.ready[1]=false;planGuard(u);state.ready[1]=true;planAttack(hero,rear)},
      tiles:[mark(rear,'공격')],next:'공격 보기'},
    watch(),
    {title:'불발 · 피해 없음',text:'노린 빈칸에 적이 들어오지 않았어요\n옆 칸에 있는 통뼈에게는 피해를 주지 않아요',next:'사선 확인하기'},
    {checkpoint:true,title:'아군이 사선에 들어와요',text:'마테오와 통뼈 사이로 존 머서가 이동해요\n머서가 들어오면 마테오의 사격이 막혀요',
      enter(){field();const u=enemy('B01',rear);state.ready[1]=false;planGuard(u);state.ready[1]=true;planMove(h.spawn('U01',right.x,right.y),gate);planAttack(hero,rear)},
      tiles:[mark(gate,'이동'),mark(rear,'공격')],next:'공격 보기'},
    watch(),
    {title:'차단 · 0%',text:'장애물과 아군·적군 엘리트가 사선을 막아요\n저격 병과는 기본 공격으로 그 너머를 쏠 수 있어요',next:'예측 공격 연습'},
    {checkpoint:true,...mode('attack','공격을 누르세요','통뼈가 표시된 빈칸으로 이동해요\n마테오로 도착 지점을 먼저 노려 보세요'),
      enter(){field();enemy('B01',side,rear);showCaptain(hero)},tiles:[mark(rear,'도착')]},
    {title:'빈칸을 누르세요',text:'통뼈가 들어올 칸에 공격을 예약하세요',tiles:[attack(rear,'공격')],done:reserved},
    ready(),watch(),
    {title:'적중 · 200%',text:'예약한 빈칸에 적이 들어왔어요. 트루퍼도 적중 판정을 받아요\n그 칸에 있는 동안 매 타격마다 두 배의 피해를 줘요',next:'직접 예측하기'}
  ];
  const exercise=shots.length;
  const verdict=()=>hero.order?.result||'miss';
  const success=()=>verdict()==='predicted';
  shots.push(
    {checkpoint:true,...mode('attack','이번엔 직접 노려 보세요','통뼈가 마테오를 향해 한 칸 다가올 거예요\n공격을 눌러 적중에 도전하세요'),
      enter(){field();enemy('B01',rear,gate);showCaptain(hero)}},
    {title:'한발 앞서 조준하세요',text:'통뼈가 마테오 쪽으로 한 칸 다가와요\n적이 들어올 칸에 공격을 예약하세요',
      tiles:[{...attack(rear,'현재'),aboveUnit:true},attack(side,'빈칸'),attack(gate,'빈칸')],done:reserved},
    ready(),watch(),
    {title:()=>success()?'예측 성공 · 200%':({graze:'스침 · 50%',hit:'타격 · 100%',evade:'회피 · 0%',blocked:'차단 · 0%'})[verdict()]||'불발',
      text:()=>success()?'통뼈의 이동을 정확히 읽었어요\n적이 들어올 빈칸을 노려 두 배의 피해를 줬어요':
        verdict()==='graze'?'통뼈가 있던 칸을 노려서 절반만 맞았어요\n이번엔 통뼈가 들어올 빈칸을 노려 보세요':
        verdict()!=='miss'?'통뼈가 한 칸 다가와요. 도착할 빈칸을 미리 노려 보세요.':
        '통뼈가 그 칸으로 가지 않았어요\n마테오와의 거리가 한 칸 가까워지는 곳을 찾아보세요',
      get choices(){return success()?[['훈련 마치기',()=>{}]]:[['다시 도전',()=>{h.goto(exercise);return false}]]}}
  );

  const stance=()=>({title:'경계를 누르세요',text:'이 라운드에는 경계만 수행해요\n이전에 예약한 명령이 경계로 바뀌어요',
    focus:'[data-mode="guard"]',done:()=>hero.order?.kind==='guard'&&hero.commands.join()==='guard'&&!hero.route.length});
  // Pause both drills on the first real hit. No cooldown or HP carries over.
  let unguarded;
  function crossfire(attackBack){
    field();
    const shooter=enemy('B11',rear);
    state.ready[1]=false;
    planAttack(shooter,hero,hero);
    state.ready[1]=true;
    if(attackBack)planAttack(hero,shooter,shooter);
    else showCaptain(hero);
  }
  const loss=()=>hero.hp-hero.curhp;
  const armor=()=>Number((100*FieldAbilities.stat(hero,'defense')).toFixed(1))+'%';
  const guard=[
    {checkpoint:true,title:'방어력은 경계할 때만 적용돼요',text:'이동·공격·대기 중에는 방어력이 적용되지 않아요\n같은 공격을 두 번 받아 볼게요',enter(){crossfire(true)},next:'공격할 때 보기'},
    closeUp('마테오가 공격 중이에요','뻥쟁이의 첫 타격을 맞으면 잠시 멈출게요',()=>loss()>0),
    {title:()=>'공격 중 받은 피해 '+unguarded.toFixed(1),enter(){unguarded=loss()},
      text:()=>'마테오의 방어력은 '+armor()+'예요\n지금은 공격 중이라 피해를 그대로 받았어요',next:'같은 공격에 경계하기'},
    {title:'경계를 누르세요',enter(){crossfire(false)},text:'같은 위치에서 같은 공격을 받아 볼게요\n이번에는 마테오가 자리를 지켜요',
      focus:'[data-mode="guard"]',done:stance().done},
    ready(),
    closeUp('경계 중에는 방어력이 적용돼요','이번에도 첫 타격 직후에 멈출게요',()=>loss()>0),
    {title:()=>'첫 타격 피해 '+unguarded.toFixed(1)+' → '+loss().toFixed(1),
      text:()=>'경계로 피해가 '+armor()+' 줄었어요\n두 칸 떨어진 적은 자동 공격 범위 밖이에요',next:'통로 지키기'},
    {checkpoint:true,title:'중앙 통로를 지키세요',text:'사거리가 긴 마테오도 경계할 때는 대각선을 포함한 주변 여덟 칸만 지켜요',
      enter(){
        field();
        first=enemy('B06',rear,gate,2);
        second=enemy('B07',side,right,12);
      },tiles:()=>guardPreview(hero),next:'명령 예약하기'},
    {...mode('move','먼저 이동을 누르세요','옆 칸으로 이동을 예약한 뒤 경계로 바꿔 볼게요'),enter(){showCaptain(hero)}},
    {title:'옆 칸으로 이동을 예약하세요',text:'표시된 칸을 누르세요',
      tiles:[mark(left,'이동',()=>{if(planMove(hero,left))finishTargeting(hero)})],done:()=>hero.route.length>0},
    stance(),
    {title:'경계만 남았어요',text:'이동 대신 현재 칸을 지킬 거예요\n주변 여덟 칸에 이미 있는 적도 공격해요',focus:'[data-mode="guard"]',next:'진입 막기'},
    ready(),
    closeUp('한 명씩 공격해요','히죽이 쓰러질 때까지 계속 공격해요\n한 번에 기본 타격의 30%를 줘요',()=>!first.live),
    {title:'히죽이 쓰러졌어요',text:'옆에 있던 장다리의 체력은 그대로예요\n다음 공격을 지켜보세요',next:'계속 지켜보기'},
    closeUp('이제 장다리를 공격해요','공격하던 적이 쓰러지거나 주변 8칸을 벗어나면\n다음 공격부터 다른 적을 노려요',()=>!first.live&&second.curhp<12),
    {title:'통로를 지켰어요',text:'경계는 이번 액션에만 유지돼요\n다음 라운드에도 버티려면 경계를 다시 선택하세요'}
  ];
  return {'06':shots,'07':guard};
};

;// The practice roster and all decisions are local to this lesson visit.
globalThis.AdvancedTraining=function(h){
  const {ship}=h;
  let hero,worker,rival,started,first,enemy,health;
  const home={x:4,y:9},front={x:4,y:5},firingLane={x:3,y:1},wing={x:4,y:3};
  const crew='[data-crew]',ultimate='[data-ultimate]',score='#score0,#score1';
  const mine='[data-up="1"]',capacity='[data-up="2"]',combat='[data-up="0"]';
  const money=n=>Math.round(n).toLocaleString('ko-KR');
  const ordered=id=>[id,...TrainingStarters.union.filter(it=>it!==id)];
  const count=()=>activeTroops(0).length;
  const spawn=(id,p,side=0)=>h.spawn(id,p.x,p.y,side);
  function place(t,p,fields={}){
    Object.assign(t,p,{ix:p.x,iy:p.y,face:null,move:0,mode:'to',progress:0},fields);
    return t;
  }
  const here=(p,label,click)=>({...p,label,click});
  const atBase=(id='U10')=>state.captains.find(u=>u.id===id&&!u.side&&u.live);
  const moveTo=(p,label,text)=>({title:label,text,tiles:[here(p,'이동',()=>{
    if(planMove(hero,p))finishTargeting(hero);
  })],done:()=>hero.route.some(t=>!dist(t,p))});
  const mode=(id,title,text)=>({title,text,focus:'[data-mode="'+id+'"]',done:()=>hero.mode===id});
  const ready=text=>({demoAction:true,title:'액션 미리보기',text,next:'시범 보기'});
  const tab=(page,title,text)=>({title,text,focus:'[data-carrier-page="'+page+'"]',done:()=>carrierPage===page});
  const run=(title,text,done)=>({title,text,play:true,enter(){hidePanels();started=state.elapsed},done});
  const again=index=>()=>{h.goto(index);return false};
  const stats=(...rows)=>'<div class="lessonValues">'+rows.map(([key,value])=>'<div><span>'+key+'</span><b>'+value+'</b></div>').join('')+'</div>';
  function injured(p){
    h.start();
    hero=spawn('U10',p);
    hero.curhp=hero.displayhp=52;
    showCaptain(hero);
  }
  function returnCargo(t,x,y,move=0){
    return place(t,{x,y},{mode:'back',carry:3*coriumMineYield(0),cargoOrigin:0,move});
  }

  const {operations,upgrades}=(function lessons(h){
  const active=r=>document.querySelector('[data-corps-role="'+r+'"]')?.getAttribute('aria-pressed')==='true';
  const info=r=>TrooperCorps.info(0,r);
  const tab=(page,title,text)=>({title,text,focus:'[data-carrier-page="'+page+'"]',done:()=>carrierPage===page});
  return {
    operations:[
      {checkpoint:true,title:'아군 캐리어를 누르세요',text:'전투 분대를 준비해 보세요.',
        enter(){h.start()},focus:'#stage',tiles:[h.ship(0,'캐리어')],done:()=>popup==='carrier'},
      tab('buy','생산을 선택하세요','병과를 고르고 분대를 생산합니다.'),
      {title:'화력을 선택하세요',text:'화력 분대는 목표 주변의 적도 함께 공격해요.',focus:'[data-corps-role="fire"]',done:()=>active('fire')},
      {title:'화력 1분대를 생산하세요',text:'★ 병사 3기가 함께 출격해요. 액션 중에도 생산할 수 있어요.',focus:'[data-recruit]',done:()=>info('fire').count===1},
      practiceSquad(()=>activeTroops(0).find(u=>u.role==='fire'),'화력','화력 분대를 누르세요',
        '전투 분대는 자동으로 교전해요. 광산을 지정하면 그곳을 지킵니다.',
        t=>{worker=place(t,{x:5,y:8})}),
      {left:true,title:'강습을 누르세요',text:'전투 분대에 강습을 명령하면 적 캐리어를 공격하러 가요.',
        focus:'#squadInspect [data-squad-order="3"]',done:()=>worker.directive===3},
      {left:true,title:'정비를 누르세요',text:'화력 분대에 부상자가 생겼어요. 이 분대만 기지로 돌려보내세요.',
        enter(){TrooperCorps.hurt(worker,60);globalThis.CoriumSquadInspector.open(worker)},
        focus:'#squadInspect [data-squad-order="4"]',done:()=>worker.repairing&&worker.directive===4},
      {title:'정비를 지켜보세요',text:'기지에서 체력을 회복하고 결원을 보충한 뒤 원래 임무로 돌아가요.',
        enter(){globalThis.CoriumSquadInspector.close();hidePanels()},play:true,done:()=>!worker.repairing},
      {title:'다시 3기가 모였어요',text:'전멸한 전투 분대는 새로 생산하세요. 채굴 분대가 전멸하면 한 분대를 무료로 받아요.'}
    ],
    upgrades:[
      {checkpoint:true,...tab('up','업그레이드를 누르세요','채굴 분대의 정원과 등급을 올려 볼게요.'),enter(){h.start({funds:750});showCarrier()}},
      {title:'분대 증원을 누르세요',text:'채굴 분대의 정원이 1에서 3으로 늘어나요. 증원할 때마다 2분대씩 늘어 최대 7분대까지 운용할 수 있어요.',focus:'[data-corps-action="cap"]',done:()=>info('mining').cap===3},
      {title:'뒤로 가기를 누르세요',text:'캐리어 명령으로 돌아갑니다.',focus:'[data-carrier-back]',done:()=>carrierPage==='home'},
      tab('buy','생산을 누르세요','늘어난 정원에 채굴 분대를 더할 수 있어요.'),
      {title:'채굴 1분대를 생산하세요',text:'새 분대는 다른 분대와 따로 움직여요.',focus:'[data-recruit]',done:()=>info('mining').count===2},
      {title:'뒤로 가기를 누르세요',text:'캐리어 명령으로 돌아갑니다.',focus:'[data-carrier-back]',done:()=>carrierPage==='home'},
      tab('up','업그레이드로 돌아가세요','두 분대를 함께 강화할게요.'),
      {title:'등급 강화를 누르세요',text:'★ 3기에서 ★★ 2기로 바뀌어요.\n한 분대가 더 많은 코리움을 옮깁니다.',focus:'[data-corps-action="tier"]',done:()=>info('mining').tier===2},
      practiceSquad(()=>activeTroops(0).filter(u=>u.role==='mining')[1],'채굴','새로 생산한 분대를 누르세요',
        '두 분대 모두 ★★예요. 이번에는 한 분대만 중앙에 보낼게요.',t=>{worker=t}),
      {title:'광산 1을 누르세요',text:'선택한 분대에만 목적지를 지정하세요.',
        focus:'#squadInspect [data-squad-order="0"]',done:()=>worker.directive===0},
      {title:'두 분대의 임무가 달라요',text:'새 분대는 중앙으로 향하고 먼저 출격한 분대는 자동으로 가까운 광산을 찾아가요.',
        enter:()=>globalThis.CoriumSquadInspector.close(),
        tiles:()=>activeTroops(0).map(t=>({x:t.x,y:t.y,label:t===worker?'광산 1':'자동'}))}
    ]
  };
})(h);
  const crewHome={x:4,y:9},crewFront={x:4,y:7};
  const reserve=[
    {checkpoint:true,title:'손패를 여세요',text:'캐리어에서 손패를 누르세요\n출격 가능한 엘리트를 볼 수 있어요',focus:'[data-hand]',
      enter(){h.start();showCarrier()},done:()=>drawer},
    {title:'첫 교환은 무료예요',text:'손패 교환을 눌러 2장을 함께 바꿔 보세요\n전투마다 처음 한 번은 무료예요',
      focus:'#shuffleBtn',done:()=>state.handExchanges[0]>0},
    {title:'출격 비용도 남겨 두세요',text:()=>`코리움 ${state.corium[0]}이 그대로예요\n두 번째부터는 손패 전체를 바꿀 때마다 코리움 ${CFG.tokenSwapCost}이 들어요`,focus:'#score0',next:'철수 연습'},
    {checkpoint:true,title:'체력이 낮은 마테오를 철수시키세요',text:'이미 아군 기지에 있어요\n마테오를 누른 채 아군 캐리어 위로 끌어 놓으세요',
      enter(){injured(crewHome);hidePanels()},focus:'#stage',tiles:[here(crewHome,'철수')],
      done:()=>!hero.live,choices:[['철수 시범',()=>withdrawElite(0,hero)]]},
    {title:'마테오가 손패에 돌아왔어요',text:'커맨드에서 바로 철수했으니 다음 라운드부터 재출격할 수 있어요\n다시 철수하려면 3라운드를 기다려요',
      enter(){showDrawer()},focus:'[data-deploy="U10"] .redeployWait',next:'이동 후 철수'},
    {checkpoint:true,...mode('move','이번엔 기지 밖에 있어요','이동을 눌러 먼저 아군 기지로 돌아갈 경로를 정하세요'),enter(){injured(crewFront)}},
    moveTo(crewHome,'기지로 복귀하세요','표시한 아군 정박지 칸을 누르세요\n도착할 칸에 마테오의 잔상이 생겨요'),
    {title:'잔상을 캐리어로 끌어 놓으세요',text:'기지에 있는 잔상을 끌면 도착 후 철수를 예약해요\n다시 끌면 예약이 취소돼요',
      enter(){hidePanels()},focus:'#stage',tiles:[here(crewHome,'잔상')],done:()=>hero.commands.includes('withdraw'),
      choices:[['철수 예약 시범',()=>hero.commands.includes('withdraw')||planWithdraw(hero)]]},
    ready('기지로 이동한 뒤 철수할 거예요\n밀려나거나 길이 막혀 예약한 칸에 도착하지 못하면 탑승할 수 없어요'),
    run('도착 후 철수','마테오가 기지에 도착해 탑승하는 모습을 지켜보세요',()=>!hero.live&&state.round>1),
    {title:'마테오를 재출격시키세요',text:()=>`마테오를 아군 기지로 끌어 놓으세요\n재출격 비용은 코리움 ${deployCost(0,'U10')}이에요`,
      enter(){showDrawer()},focus:'[data-deploy="U10"]',tiles:[here(crewHome,'재출격')],done:()=>!!atBase()},
    {title:'재출격하면 체력이 가득 차요',text:'자진 철수한 마테오의 체력이 회복됐어요\n아스트라의 강제 귀환은 예외로, 귀환 당시 체력을 유지해요',
      enter(){showCaptain(atBase())},focus:'[data-health]',html:()=>stats(['철수 전',52],['재출격 후',atBase().curhp+' / '+atBase().hp])}
  ];

  function sail(){
    const env=viewEnv(),mid=border(1).map(p=>env.gridPoint(p.x,p.y)).reduce((a,p)=>({x:a.x+p.x/4,y:a.y+p.y/4}),{x:0,y:0});
    handleTap(mid.x,mid.y);
  }
  const carrier=[
    {checkpoint:true,title:'기지 네 칸을 확인하세요',text:'캐리어가 정박해 있는 동안 아군 기지에서 엘리트는 공격 피해를 절반만 받고 트루퍼는 피해를 받지 않아요',
      enter(){h.start();hero=spawn('U10',crewHome);
        state.ready[1]=false;TrooperCorps.apply(1,'mining','tier');state.ready[1]=true},tiles:()=>border(0).map(p=>here(p,'기지'))},
    {title:'기지에서 방어하기',text:'아군 기지에서도 기본 공격과 경계를 할 수 있어요\n스틸윙은 기지 보호와 보호막을 무시해요',next:'정박지 이동'},
    {title:'아군 캐리어를 선택하세요',text:'커맨드 중에 캐리어를 눌러 빈 부두로 이동을 예약할 수 있어요',
      focus:'#stage',tiles:[ship(0,'캐리어')],done:()=>popup==='carrier'},
    {title:'이동을 누르세요',text:'현재 정박지와 적 캐리어 위치를 확인하세요.',focus:'[data-carrier-page="sail"]',done:()=>carrierPage==='sail'},
    {title:'비어 있는 B 부두를 누르세요',text:'정박지를 옮기면 출격 위치와 트루퍼의 복귀 경로가 바뀌어요',
      focus:'[data-sail="1"]',done:()=>state.events.some(e=>e.type==='carrier'&&!e.side&&e.site===1)},
    ready('액션이 시작되면 B 부두로 출항해요\n기존 기지에 남은 마테오의 보호도 사라져요'),
    run('캐리어 이동 중','새 정박지 네 칸이 아군 기지가 돼요',()=>dockedSite(state,0)===1),
    {left:true,title:'적 캐리어를 눌러 보세요',text:'공격 대상을 고르기 전에 적 캐리어를 누르면 강화 단계를 볼 수 있어요',
      enter(){hidePanels()},focus:'#stage',tiles:[ship(1,'적 캐리어')],done:()=>popup==='enemyCarrier'},
    {title:'적의 강화 현황',text:'적은 ★★ 채굴 분대를 운용하고 있어요\n수송로와 기지 중 어디를 노릴지 판단할 때 참고하세요',focus:'.squadStrip',next:'선체 공격'},
    {checkpoint:true,...mode('attack','적 캐리어의 체력이 5 남았어요','지금 위치에서 선체까지 두 칸이에요\n공격을 누르세요'),
      enter(){h.start();state.carrierHP[1]=5;hero=spawn('U10',firingLane);showCaptain(hero)}},
    {left:true,title:'적 캐리어를 누르세요',text:'바닥을 누르면 그 칸을 공격해요\n적이 출항하면 선체 공격은 끝나요',
      tiles:[ship(1,'선체 공격')],done:()=>hero.order?.structure==='carrier'},
    ready('캐리어는 공격을 받으면 반격해요. 이번에는 한 번에 격침해 볼게요.'),
    run('선체 공격 중','적 캐리어의 체력을 확인하세요',()=>state.winner!==null),
    {title:'적 캐리어 격침',text:`적 캐리어 체력을 0으로 만들면 코리움을 ${money(CFG.goal)}까지 모으기 전에도 승리해요`}
  ];

  function central(){
    for(const t of activeTroops(0))if(t.role==='mining')TrooperCorps.orderSquad(0,t.serial,0);
  }
  function escort(){
    if(!deployElite(0,'U10',crewHome))return false;
    hero=atBase();
    return planMove(hero,{x:4,y:8});
  }
  const investment=[
    {checkpoint:true,title:'중앙 광산이 비었어요',text:'적이 오기 전에 수송대를 늘리세요\n1분대 생산을 두 번 누르세요',
      enter(){
        h.start({funds:250});state.troops=activeTroops(0);
        TrooperCorps.apply(0,'mining','cap');
        showCarrier();carrierPage='buy';syncCarrier();
      },
      focus:'[data-recruit]',done:()=>count()===3},
    {...run('중앙 광산으로 출발','이번 훈련에서는 세 분대 모두 광산 1을 지정했어요\n선두가 광산에 도착하는 걸 지켜보세요',
      ()=>activeTroops(0).some(t=>t.mode==='mining')),enter(){hidePanels();central();started=state.elapsed},hold:true},
    {checkpoint:true,title:'수송대가 매복에 걸렸어요',
      text:'짐을 실은 채굴 분대가 한 대만 더 맞으면 쓰러져요\n호위를 보내거나 그대로 돌파하세요',
      enter(){
        h.start({funds:200,deck:ordered('U10')});
        central();
        worker=returnCargo(activeTroops(0)[0],4,8);
        TrooperCorps.hurt(worker,worker.hp-1);
        enemy=spawn('B01',{x:4,y:6},1);
        state.ready[1]=false;
        planMove(enemy,crewFront);state.ready[1]=true;
      },
      tiles:[here({x:4,y:8},'수송'),here({x:4,y:6},'적')],
      choices:[['마테오 호위',escort],['단독 돌파',()=>{}]]},
    {title:'수송로 교전',text:'채굴 분대가 캐리어까지 무사히 돌아오는지 지켜보세요',
      enter(){phaseAction();hidePanels()},play:true,done:()=>worker.hp<=0||state.deposits[0]>0},
    {title:()=>worker.hp>0?'호위 성공':'짐을 잃었어요',
      text:()=>worker.hp>0?'마테오가 공격을 막아 주는 사이 채굴 분대가 짐을 내렸어요':'채굴 분대가 쓰러지면 실은 짐도 사라져요\n다시 지휘해서 마테오를 보내 보세요',
      focus:'#score0',choices:[['다시 지휘',again(2)],['마지막 수송',()=>{}]]},
    {checkpoint:true,title:'마지막 수송대가 돌아와요',
      text:'우리 짐이 먼저 도착하면 이겨요\n지금 마테오를 출격시키면 그만큼 보유량이 줄어요',
      enter(){
        const cargo=3*coriumMineYield(0);
        h.start({funds:[CFG.goal-cargo,CFG.goal-cargo],deck:ordered('U10')});
        
        const [a]=activeTroops(0),[e]=activeTroops(1);
        returnCargo(a,4,7,1.32);returnCargo(e,4,2,.76);
        updateHUD();
      },
      focus:score,choices:[['출격 보류',()=>{}],['마테오 출격',()=>deployElite(0,'U10',crewHome)]]},
    run('입고 경쟁','두 캐리어의 코리움 표시를 지켜보세요',()=>state.winner!==null),
    {title:()=>state.winner===0?'채굴 승리':'적이 먼저 목표를 달성했어요',
      text:()=>state.winner===0?'출격을 미룬 덕에 마지막 짐이 도착하자마자 승리했어요':'아군이 먼저 도착했지만 출격 비용 때문에 목표에 못 미쳤어요\n이번에는 출격을 미뤄 보세요',
      focus:score,choices:[['다시 지휘',again(5)],['훈련 마치기',()=>{}]]}
  ];

  const designation=[
    {checkpoint:true,title:'훈련 스쿼드의 캡틴을 정하세요',wide:true,
      text:'스쿼드 편성에서 첫 번째 탑승석의 이름을 눌러 캡틴을 정해요\n이번에는 존 머서를 선택해 보세요',
      enter(){h.start({deck:ordered('U10')});first='U10'},
      html:()=>'<label class="lessonCaptain">'+icon('crown')+'<span>01　캡틴</span><select data-lesson-captain aria-label="훈련 캡틴 선택">'+
        ordered('U10').map(id=>'<option value="'+id+'">'+unitById(id).name+'</option>').join('')+'</select></label>',
      done(){
        const selected=document.querySelector('[data-lesson-captain]')?.value;
        if(!selected||selected===first)return false;
        first=selected;
        if(selected!=='U01'){h.note('이번 훈련에서는 존 머서를 선택하세요');return false}
        return true;
      }},
    {checkpoint:true,title:'왕관이 있는 토큰을 출격시키세요',text:'왕관은 캡틴 표시예요\n존 머서의 토큰을 아군 기지로 끌어 놓으세요',
      enter(){h.start({deck:ordered('U01')});showDrawer()},focus:'[data-deploy="U01"]',tiles:[here(home,'출격')],done:()=>!!atBase('U01')},
    {title:'출격한 캡틴의 특수 명령',text:'세력의 필살기는 출격한 캡틴만 쓸 수 있어요\n전투 중에는 캡틴을 바꿀 수 없고 전사해도 다른 엘리트가 이어받지 못해요',
      enter(){hero=atBase('U01');showCaptain(hero)},focus:ultimate},
    {title:'존 머서의 출격이 기록됐어요',text:'캠페인이나 AI 대전에서 이기면 출격한 캡틴의 조각을 전투당 하나 받아요\n훈련에서는 지급되지 않아요',focus:'#left [data-slot="0"]'}
  ];
  function changeRound(n){
    state.round=n;CaptainOrders.newRound();updateHUD();
  }
  function wingTarget(){
    return {title:'V자의 꼭짓점을 누르세요',text:'표시한 지점을 누르면 V자 모양으로 세 칸을 지정해요',
      tiles:[here(wing,'폭격',()=>CaptainHUD.target(hero,wing))],done:()=>!!hero.ultimatePlan};
  }
  const countdown=[
    {checkpoint:true,title:'아이콘에 적힌 10',text:'지금은 1라운드예요\n필살기 아이콘의 숫자는 사용 가능해질 때까지 남은 라운드예요',
      enter(){h.start();hero=spawn('U01',front);showCaptain(hero)},focus:ultimate,next:'5라운드로'},
    {title:'5라운드 · 6 남음',text:'라운드가 지날 때마다 숫자가 하나씩 줄어요\n늦게 출격해도 전투 라운드를 기준으로 해요',
      enter(){changeRound(5)},focus:ultimate,next:'10라운드로'},
    {title:'10라운드 · 1 남음',text:'다음 라운드에 필살기를 사용할 수 있어요',enter(){changeRound(10)},focus:ultimate,next:'11라운드로'},
    {title:'11라운드 · 스틸윙 해금',text:'숫자가 사라졌어요\n스틸윙을 눌러 폭격을 예약해 보세요',
      enter(){changeRound(11)},focus:ultimate,done:()=>hero.mode==='ultimate'},
    wingTarget(),
    {title:'예약을 취소해 보세요',text:'커맨드에서 예약하면 액션 시작과 동시에 발동해요\n커맨드 중에 스틸윙을 다시 누르세요',
      focus:ultimate,done:()=>!hero.ultimatePlan},
    {title:'예약 취소는 횟수를 쓰지 않아요',text:'액션 중에도 직접 발동할 수 있어요\n코리움 소모 없이 전투당 한 번만 쓸 수 있고 재출격해도 횟수는 돌아오지 않아요'}
  ];

  function special(faction){
    h.start({faction,enemy:faction==='union'?'black_comet':'union',round:11});
    hero=spawn(state.squadIds[0][0],front);
  }
  function instant(){
    planGuard(hero);phaseAction();showCaptain(hero);
  }
  const cast=()=>state.commanders[0].spent;
  const specialSteps=[
    {checkpoint:true,title:'연합군 · 스틸윙',text:'적 엘리트 세 명이 모여 있어요\n스틸윙을 눌러 폭격을 예약하세요',focus:ultimate,
      enter(){
        special('union');
        CaptainOrders.wing(0,wing).forEach((p,i)=>spawn(state.squadIds[1][i],p,1));
        showCaptain(hero);
      },done:()=>hero.mode==='ultimate'},
    wingTarget(),
    ready('폭격은 발동 2초 뒤에 떨어져요\n그 순간 V자 안에 있는 아군도 피해를 받아요'),
    {...run('폭격까지 2초','폭격 범위와 적의 위치를 확인하세요',()=>cast()&&!state.wings.length),follow:.45},
    {title:'폭격 순간의 위치가 중요해요',text:'세 칸 안의 유닛은 현재 체력의 100%를 잃어요\n미리 빠져나가면 폭격을 피할 수 있어요',
      html:()=>stats(['적 엘리트 생존',state.captains.filter(u=>u.side&&u.live).length+' / 3']),next:'블랙코멧'},
    {checkpoint:true,title:'블랙코멧 · 깡통따기',text:'적군이 코리움 3,200을 모았어요\n지금은 액션 중이에요\n깡통따기를 눌러 즉시 발동하세요',
      enter(){
        special('black_comet');state.corium=[2600,3200];spawn('U01',wing,1);instant();
      },focus:ultimate,done:cast},
    run('깡통따기 발동','적군의 코리움이 얼마나 줄었는지 확인하세요',()=>state.elapsed-started>=1.5),
    {title:'적 코리움 25% 제거',text:'적의 코리움 800이 사라졌어요\n아군 보유량은 그대로예요',focus:score,
      html:()=>stats(['적군','3,200 → '+money(state.corium[1])],['아군',money(state.corium[0])]),next:'아스트라'},
    {checkpoint:true,title:'아스트라 · 레보카 옴네르',text:'적 엘리트와 트루퍼가 접근했어요\n레보카 옴네르를 눌러 적의 명령을 끊고 전원을 돌려보내세요',
      enter(){
        special('astra');enemy=spawn('U01',{x:4,y:4},1);
        enemy.curhp=enemy.displayhp=120;state.ready[1]=false;planAttack(enemy,hero,hero);
        activeTroops(1).forEach((t,i)=>place(t,[{x:2,y:3},wing,{x:5,y:3}][i]));
        instant();
      },focus:ultimate,done:cast},
    run('적 부대 강제 귀환','적 엘리트와 트루퍼가 함께 귀환해요',()=>state.elapsed-started>=1.5),
    {title:'모두 적 캐리어로 돌아갔어요',text:'강제로 귀환한 적 엘리트는 체력이 그대로예요\n다음 라운드부터 원래 비용을 내고 재출격할 수 있어요',
      html:()=>stats([enemy.name+' 귀환 체력',Math.ceil(state.commanders[1].returns[enemy.id].hp)+' / '+enemy.hp],['재출격 비용','◆ '+deployCost(1,enemy.id)]),
      next:'모나크'},
    {checkpoint:true,title:'모나크 · M00.EXE',text:'강화 전 캡틴의 체력을 확인하세요\nM00.EXE를 눌러 강화를 예약하세요',
      enter(){
        special('monarch');enemy=spawn('U01',{x:4,y:4},1);
        health=hero.hp;showCaptain(hero);
      },focus:ultimate,html:()=>stats([hero.name+' 체력',health]),done:()=>!!hero.ultimatePlan},
    mode('attack','강화와 함께 공격하세요','공격을 눌러 바로 앞의 적을 노리세요'),
    {title:'적 존 머서를 누르세요',text:'액션이 시작되면 필살기가 발동하고 강화된 상태로 공격해요',
      tiles:[here({x:4,y:4},'공격',()=>{if(planAttack(hero,enemy,enemy))finishTargeting(hero)})],done:()=>hero.order?.kind==='attack'},
    ready('체력과 기본 공격력·방어력이 200% 증가해요\n강화된 방어력도 경계할 때만 적용돼요'),
    run('캡틴 강화 중','캡틴의 체력과 강화 효과를 확인하세요',()=>hero.ascended&&state.time>=1.25),
    {title:'사용한 라운드부터 3라운드',text:'11라운드에 사용했으니 13라운드까지 강화돼요\n14라운드에 원래 능력치로 돌아와요',
      enter(){showCaptain(hero)},focus:'[data-health]',html:()=>stats(['최대 체력',health+' → '+hero.hp],['기본 공격력 · 기본 방어력','+200%'])}
  ];
  return {'09A':operations,'09B':upgrades,'09C':reserve,'09D':carrier,'09E':investment,
    '10A':designation,'10B':countdown,'10C':specialSteps};
};

;// The last lesson borrows only the catalog and combat engine. Each setup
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
        <span>훈련용 80기 · 기본 토큰</span></p>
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
    if('mockFill' in d)drafts.set(team,TrainingStarters[team].slice());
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
      enemyDeck:TrainingStarters[enemy].slice()},1,{deck:ids.slice(),prefFaction:team});
    if(!state||state===previous){
      root.querySelector('.mockHint').textContent='스쿼드 편성을 다시 확인하세요';
      return;
    }
    state.energyCombat=true;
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
    const alive=units.filter(u=>u.live).length,casts=sum('trainingCasts');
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
      row('공격','예측 적중 '+predictions+'타',
        predictions?'다음 교전에서도 적이 들어올 빈칸을 먼저 노려 보세요':
        '적이 어느 길로 올지 불확실하면 이동으로 접근을 맡겨 보세요'),
      row('실시간 대응','액션 중 스킬 '+casts+'회　·　필살기 '+(state.commanders[0].spent?'사용':'미사용'),
        casts?'에너지가 100이면 조건에 맞춰 발동해요':
        '예고된 공격을 피하려면 액션 중 긴급 회피를 눌러 보세요')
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

;// A single order is resolved by the field engine. These unscored examples
// neither change the 19 course IDs nor enter the campaign settlement path.
globalThis.DockTrials=function(h){
  let hero,front,rear,hull,damage,base,order;
  const trials=[new Map(),new Map()];
  function outcome(i,amount){
    trials[i].set(order,amount);
    damage=amount;
  }
  function compare(i){
    return '<dl class="oneResults" aria-label="'+(i?'표적 피해':'선체 피해')+'">'+
      Array.from(trials[i],([name,value])=>'<div class="'+(order===name?'recent':'')+'"><dt>'+name+'</dt><dd>'+value+'</dd></div>').join('')+'</dl>';
  }
  function open(first){
    h.start({deck:[first,'U04','U06','U10',first==='U01'?'U09':'U01'],enemyDeck:['B01','B06','B12','B19','B20']});
    state.troops=[];order='';
  }
  function defense(){
    open('U01');
    hero=h.spawn('U01',4,8);
    front=h.spawn('B06',4,9,1);
    hull=state.carrierHP[0];
    state.ready[1]=false;
    if(!planHullAttack(front))throw Error('Trial requires an occupied berth');
    state.ready[1]=true;
  }
  function sight(){
    open('U09');
    hero=h.spawn('U09',6,5);
    front=h.spawn('B01',6,3,1);
    rear=h.spawn('B19',6,2,1);
    base=rear.curhp;
  }
  function depart(){
    if(!canPlanCarrier()||state.site.includes(1))return false;
    state.events.push({type:'carrier',side:0,site:1});
    reviewBerthOrders(hero);
    return true;
  }
  const choose=(label,fn)=>[label,()=>{
    if(!fn()){h.note('명령을 내릴 수 없어요\n다시 시작해 주세요');return false}
    order=label;
  }];
  const replay=index=>['다른 수 보기',()=>{h.goto(index);return false}];
  const play=text=>({title:()=>order+' · 실행 중',text,left:true,play:true,
    enter(){hidePanels();phaseAction()},
    done:()=>state.round>1||state.winner!==null||state.elapsed>=7});
  const guard=choose('경계',()=>planGuard(hero));
  const loss=(before,after)=>Math.max(0,Math.round((before-after)*10)/10);
  return {D1:[
    {title:'01　정박지 침투',enter:defense,
      text:'적이 이미 정박 칸에 들어와 캐리어를 노려요\n선체 피해 없이 넘길 한 수는?',
      tiles:[{x:4,y:9,label:'침투',aboveUnit:true}],
      choices:[guard,choose('적 공격',()=>planAttack(hero,front,front)),choose('캐리어 이동',depart)]},
    play('명령이 끝날 때까지 선체를 지켜보세요'),
    {wide:true,enter(){BattleCinema.finish();outcome(0,loss(hull,state.carrierHP[0]))},html:()=>compare(0),
      title:()=>damage?'선체 피해 '+damage:'선체 방어 성공 · 피해 0',
      text:()=>damage?'적은 이미 공격 위치에 있었어요\n캐리어를 옆 정박지로 옮기면 기존 위치를 노린 공격이 끊겨요':
        '새 정박지에는 적이 없어요\n다음 명령을 내릴 때는 바뀐 출격 위치도 확인하세요',
      choices:[replay(0),['다음 문제　›',()=>true]]},
    {title:'02　엄폐물 너머',enter:sight,left:true,
      text:'클라라 앞에 장애물과 적이 있어요\n세 칸 뒤의 표적만 맞힐 한 수는?',
      tiles:[{x:6,y:2,label:'표적',aboveUnit:true},{x:6,y:4}],
      choices:[choose('앞줄 공격',()=>planAttack(hero,front,front)),choose('표적 조준',()=>planAttack(hero,rear,rear)),guard]},
    play('첫 탄이 누구에게 닿는지 확인하세요'),
    {wide:true,enter(){BattleCinema.finish();outcome(1,loss(base,rear.curhp))},html:()=>compare(1),
      title:()=>damage?'표적 명중 · 피해 '+damage:'표적 피해 없음',
      text:()=>damage?'저격 패시브 ‘무시’로 앞줄을 넘겼어요\n상하좌우 세 칸까지 원하는 적을 직접 지정하세요':
        '저격은 직선상 장애물과 다른 유닛을 무시해요\n앞줄 대신 세 칸 뒤의 적을 직접 조준해 보세요',
      choices:[replay(3),['훈련 목록',()=>{h.exit();return false}]]}
  ]};
};

;// Three paired, disposable training fields. Compare real outcomes from the
// same order validators, map, clock and environment events used in a match.
globalThis.DistrictTrials=function(h){
  const records=[new Map(),new Map(),new Map()];
  let hero,rock,to,workers,initial,order,value;
  const mark=(tile,label,aboveUnit=false)=>({x:tile.x,y:tile.y,label,aboveUnit});
  const choice=(label,plan)=>[label,()=>{
    if(!plan()){h.note('이 명령을 내릴 수 없어요\n다시 시작해 주세요');return false}
    order=label;
  }];
  function field(mapId,environmentSeed){
    order='';value='';
    const drill=h.start({mapId,environmentSeed,deck:['U06','U01','U04','U10','U17']});
    drill.troops=[];
    drill.round=drill.environment.rules.period;
    RegionEnvironment.begin();
    // An adjacent, walkable pair avoids assumptions about future cover edits.
    const inside=p=>RegionEnvironment.inside(p);
    rock=drill.environment.rocks.find(r=>r.at!=null);
    const positions=rock?neighbors(rock.x,rock.y):Array.from({length:drill.boardSize**2},(_,i)=>({x:i%drill.boardSize,y:Math.floor(i/drill.boardSize)})).filter(inside);
    for(const at of positions){
      if(!valid(at.x,at.y)||inHomeBerth({side:0},at))continue;
      to=neighbors(at.x,at.y).find(p=>valid(p.x,p.y)&&!inside(p)&&!inHomeBerth({side:0},p));
      if(!to)continue;
      hero=h.spawn('U06',at.x,at.y);
      initial=hero.curhp;
      return;
    }
    throw Error('Missing playable terrain training pair on map '+mapId);
  }
  function quarry(){
    field(6,776);
  }
  function grove(){
    order='';value='';
    const drill=h.start({mapId:15});
    workers=activeTroops(0);
    drill.troops=workers;drill.energyCombat=true;
    const lanes=border(0).flatMap(p=>neighbors(p.x,p.y))
      .filter(p=>valid(p.x,p.y)&&!inHomeBerth({side:0},p)).sort((a,b)=>a.x-b.x);
    for(const [i,t] of workers.entries()){
      const {x,y}=lanes[i%lanes.length];
      Object.assign(t,{x,y,ix:x,iy:y,face:null,mode:'back',mine:i,
        carry:coriumMineYield(i),cargoOrigin:i,move:0});
    }
    initial=drill.deposits[0];
  }
  function depart(){
    if(!canPlanCarrier()||state.site.includes(1))return false;
    state.events.push({type:'carrier',side:0,site:1});
    return true;
  }
  function play(text,done=()=>state.round>state.environment.rules.period){
    return {title:()=>order+' · 실행 중',text,left:true,play:true,
      enter(){hidePanels();phaseAction()},
      done:()=>done()||state.winner!==null};
  }
  const again=i=>['다른 수 보기',()=>{h.goto(i*3);return false}];
  function result(i,read,title,text,label){
    const list=records[i];
    return {
      wide:true,title,text,
      enter(){BattleCinema.finish();hidePanels();value=read();list.set(order,value)},
      html:()=>'<dl class="oneResults" aria-label="'+label+'">'+
        Array.from(list,([name,v])=>'<div class="'+(name===order?'recent':'')+'"><dt>'+name+'</dt><dd>'+v+'</dd></div>').join('')+'</dl>',
      choices:[again(i),i===2?['마치기',()=>{h.exit();return false}]:['다음 지역　›',()=>true]]
    };
  }
  const move=()=>planMove(hero,to);
  return {D2:[
    {title:'적철 채석장 · 낙석',enter:quarry,
      text:'암석은 한 번만 맞으면 부서져요\n뒤따르는 수송대의 길을 열려면?',
      tiles:()=>[mark(rock,'낙석'),mark(to,'우회')],
      choices:[choice('암석 공격',()=>planAttack(hero,rock)),choice('옆길 우회',move)]},
    play('낙석 칸에 길이 열리는지 확인하세요'),
    result(0,()=>RegionEnvironment.rockAt(rock)?'막힘':'개방',
      ()=>value==='개방'?'수송로를 열었어요':'엘리트만 이동했어요',
      ()=>value==='개방'?'한 번의 공격으로 바위를 없앴어요\n다음 수송대는 이 칸을 지날 수 있어요':
        '옆길로 돌아가면 엘리트는 곧바로 움직일 수 있어요\n원래 길에는 암석이 남아요','낙석 칸 상태'),

    {title:'수액림 · 세 광산',enter:grove,
      text:'세 광산의 짐이 정박지 한 칸 앞에 있어요\n3초 안에 모두 입고하려면?',
      tiles:()=>workers.map((t,i)=>mark(t,(i+1)+'번',true)),
      choices:[choice('즉시 이동',depart),choice('정박 유지',()=>true)]},
    play('짐을 내릴 때만 코리움이 늘어요',()=>state.elapsed+1e-8>=3),
    result(1,()=>workers.filter(t=>t.unloadedAt!=null).length+'/3',
      ()=>'입고 '+value+' · 코리움 +'+(state.deposits[0]-initial),
      ()=>value==='3/3'?'세 광산의 짐이 모두 도착했어요\n이제 다음 수송로에 맞춰 캐리어를 옮겨도 돼요':
        '캐리어를 먼저 옮기면 짐도 새 정박지로 향해요\n운반 중인 짐은 아직 입고로 세지 않아요','3초 안에 입고한 광산'),

    {title:'행성핵 분지 · 맥동',enter(){field(16,497)},
      text:'액션이 끝날 때 붉은 구역에 맥동이 와요\n피해 없이 넘길 한 수는?',
      tiles:()=>[mark(hero,'위험',true),mark(to,'안전')],
      choices:[choice('경계로 버티기',()=>planGuard(hero)),choice('안전 칸 이동',move)]},
    play('액션이 끝날 때 유닛의 위치를 보세요'),
    result(2,()=>Math.round(initial-hero.curhp),
      ()=>value?'맥동 피해 '+value:'맥동을 피했어요',
      ()=>value?'맥동은 액션 종료 시점의 위치를 확인해요\n경보가 뜨면 먼저 탈출 경로를 잡으세요':
        '구역을 빠져나와 체력을 지켰어요\n다음 맥동은 상단 경보에서 확인하세요','맥동 피해')
  ]};
};

;// Course order and progress share stable IDs with the portable reward ledger.
globalThis.Training=(()=>{
  const emblems=['mission','mine','deploy','route','strike','pin','guard','spark','crate','crown','deck'];
  const topics=[
    ['전장 살펴보기','캐리어와 광산을 찾고 승리 조건을 익혀요'],
    ['코리움 채굴','광산을 지정하고 수송대를 따라가요'],
    ['첫 출격','토큰을 뒤집고 엘리트를 출격시켜요'],
    ['이동과 명령','이동 경로와 동시 행동을 확인해요'],
    ['이동과 공격','명령을 교체하고 자율 교전을 확인해요'],
    ['공격 판정','적이 들어올 칸을 읽고 예측 적중에 도전해요'],
    ['경계','경계 전후의 피해를 비교해요'],
    ['병과와 스킬','패시브와 고유 스킬을 익히고 위험에서 벗어나요',['병과별 전투와 패시브','에너지와 고유 스킬','긴급 회피']],
    ['캐리어와 자원','캐리어를 지키고 수송을 지휘해요',['분대 강습과 정비','분대 증원과 강화','철수와 재출격','캐리어 공방','수송로와 마지막 입고']],
    ['캡틴과 필살기','캡틴을 정하고 필살기를 써 봐요',['캡틴 지정','필살기 해금','네 세력의 필살기']],
    ['실전 모의전','엘리트 5기를 편성해 초급 AI를 이기세요']
  ].map(([name,desc,lessons],i)=>{
    const key=String(i+1).padStart(2,'0');
    return {key,name,desc,emblem:emblems[i],items:(lessons||[name]).map((title,j)=>({title,id:key+(lessons?'ABCDE'[j]:'')}))};
  });
  const all=topics.flatMap(t=>t.items),ids=Object.freeze(all.map(item=>item.id));
  const profile=()=>TrainingProfile.get();
  const groups=[topics.slice(0,5),topics.slice(5)];
  const names=['기본','심화'];
  const groupFor=key=>groups[0].some(t=>t.key===key)?0:1;
  function groupTabs(chapter,completed){
    return '<div class="trainingGroups" role="group" aria-label="훈련 과정">'+groups.map((group,i)=>{
      const items=group.flatMap(t=>t.items);
      const done=items.filter(row=>completed.includes(row.id)).length;
      return '<button type="button" data-path="'+i+'" aria-pressed="'+(groupFor(chapter)===i)+'">'+
        names[i]+' <span>'+done+'/'+items.length+'</span></button>';
    }).join('')+'</div>';
  }
  function upcoming(){
    const {cursor,completed}=profile();
    return cursor&&ids.includes(cursor.id)&&!completed.includes(cursor.id)?cursor.id:ids.find(id=>!completed.includes(id))||'11';
  }
  const app=$('app'),fixed=()=>.999;
  let session,mock=false,claiming=false,selected,owner;
  const active=()=>!!session||mock;
  function hub(){
    const scroll=pane.querySelector('.trainTopics')?.scrollTop;
    if(owner!==profileData){selected=null;owner=profileData}
    const {completed,cursor,claimed,checkpoints}=profile(),next=upcoming();
    selected??=next.slice(0,2);
    const topic=topics.find(t=>t.key===selected),complete=completed.length===ids.length;
    const enrolled=profileData.rewardBook?.commission;
    const guided=enrolled==='pending'&&!complete;
    const chapters=guided?groups[groupFor(topic.key)]:topics;
    if(enrolled==='pending'&&complete&&TrainingLedger.graduated(profileData.rewardBook.training)){
      return AcademyReward.mount(pane);
    }
    const crate=globalThis.SupplyReveal.preview('mixed');
    pane.innerHTML=`<section class="trainHub">
      <header><h2>훈련</h2>${!guided&&!complete&&(completed.length||cursor)?'<button type="button" class="quickDrill" data-resume-lesson="'+next+'" aria-label="'+all.find(i=>i.id===next).title+' 이어 하기">'+next+' 이어 하기 ›</button>':''}<button type="button" data-convoy>첫 작전 체험</button><button type="button" data-challenge>한 수 도전</button><button type="button" data-district-trial>지역 도전</button><strong>${completed.length} / ${ids.length}</strong>
      ${enrolled==='pending'&&!complete?`<button type="button" class="cadetNext" data-resume-lesson="${next}">${completed.length||cursor?'이어서':'첫 훈련'} · ${all.find(i=>i.id===next).title} ›</button>`:''}
      <progress max="${ids.length}" value="${completed.length}" aria-label="훈련 이수"></progress>
      ${enrolled?'<span class="cadetAward">'+(claimed?'수료 완료':'수료 보상 · 첫 부대 5기')+'</span>':`<button type="button" data-diploma ${claimed||!complete||claiming?'disabled':''}><img alt="" src="${crate}">${claimed?'수료 보상 수령 완료':complete?'통합 상자 1개 받기':'수료 보상　통합 상자 1개'}</button>`}</header>
      <div class="trainBody">${guided?'<div class="trainingRail">'+groupTabs(topic.key,completed):''}<div class="trainTopics" role="group" aria-label="훈련 과목">
      ${chapters.map(t=>{
        const done=t.items.filter(i=>completed.includes(i.id)).length,active=!complete&&next.startsWith(t.key);
        const status=done===t.items.length?'<i aria-label="완료">✓</i>':
          active?'<i class="trainCount">다음</i>':t.items.length>1?`<i class="trainCount">${done}/${t.items.length}</i>`:'';
        return `<button type="button" data-topic="${t.key}" aria-pressed="${t===topic}"${active?' aria-current="step"':''}>
          <small>${t.key}</small>${icon(t.emblem)}<b>${t.name}</b>${status}</button>`;
      }).join('')}</div>
      ${guided?'</div>':''}<article data-chapter="${topic.key}"><small>${icon(topic.emblem)}${guided?names[groupFor(topic.key)]:'훈련'}　/　${topic.key}</small><h3>${topic.name}</h3><p>${topic.desc}</p>
      <div class="trainLessons">${topic.items.map(({id,title})=>{
        const past=completed.includes(id),resume=(checkpoints?.[id]??(cursor?.id===id?cursor.step:0))>0;
        return `<button type="button" data-lesson="${id}" class="${topic.items.length===1||id===next&&!complete?'recommended':''}">
        ${topic.items.length>1?`<span><em>${id.slice(2)}</em>${title}</span>`:''}
        <b>${past?'✓　복습':resume?'이어 하기':topic.items.length>1?'시작':'훈련 시작'}　›</b></button>`+
        (past&&id==='08C'?'<button type="button" data-timed>실전 연습 · 멈춤 없이 회피　›</button>':'');
      }).join('')}</div></article></div></section>`;
    const box=pane.querySelector('.trainHub'),list=box.querySelector('.trainTopics');
    if(guided&&topic.key==='01'){
      box.querySelector('article p').insertAdjacentHTML('afterend','<small class="cadetNote">기본 5 · 심화 14 수료 후 세력 선택</small>');
    }
    if(guided&&topic.key==='01'){
      const visit=box.querySelector('[data-convoy]');
      box.querySelector('.trainLessons').append(visit);
    }
    const current=list.querySelector('[aria-pressed=true]');
    const top=current.offsetTop,bottom=top+current.offsetHeight;
    list.scrollTop=scroll==null||top<scroll||bottom>scroll+list.clientHeight?(top+bottom-list.clientHeight)/2:scroll;
    // Keep the next lesson reachable on short landscape screens. Scroll
    // only the article, preserving the topic rail and the page position.
    const article=box.querySelector('article'),target=article.querySelector('button.recommended');
    if(target)article.scrollTop=Math.max(0,target.offsetTop+target.offsetHeight+6-article.clientHeight);
    box.onclick=e=>{
      const b=e.target.closest('button');
      if(!b||claiming)return;
      if(b.hasAttribute('data-path')&&guided){
        const group=groups[Number(b.dataset.path)];
        if(!group||group.includes(topic))return;
        const target=group.find(t=>next.startsWith(t.key))||
          group.find(t=>t.items.some(i=>!completed.includes(i.id)))||group[0];
        selected=target.key;hub();
        pane.querySelector('[data-path][aria-pressed=true]')?.focus({preventScroll:true});
        return;
      }
      if(b.dataset.resumeLesson===next){
        selected=next.slice(0,2);
        start(next);return;
      }
      if(b.dataset.topic&&b.dataset.topic!==selected){selected=b.dataset.topic;hub()}
      if(b.hasAttribute('data-convoy'))preview();
      if(b.hasAttribute('data-challenge'))start('D1',false,true,()=>showMenu('training'));
      if(b.hasAttribute('data-district-trial'))district();
      if(b.dataset.lesson)start(b.dataset.lesson);
      if(b.hasAttribute('data-timed'))start('08C',true);
      if(b.hasAttribute('data-diploma'))collect(b);
    };
  }
  async function collect(button){
    if(claiming||profile().claimed)return;
    if(supplyPending||globalThis.SupplyReveal?.busy){
      toast('보급 결과를 확인한 뒤 수령하세요');return;
    }
    claiming=true;button.disabled=true;
    try{
      const results=await TrainingProfile.claim();
      if(results)await SupplyReveal.open(results,'mixed');
      else if(!profile().claimed)toast('저장 상태를 확인하고 다시 받아 주세요','error');
    }finally{
      claiming=false;
      if(menu==='training'&&!active())renderMenu();
    }
  }
  function cleanField(){globalThis.CoriumFieldUX?.clearArrival();
    if(overlay.classList.contains('open'))closeToken();
    hidePanels();$('toast').classList.remove('show');
    BattleCinema.finish();state=null;selection=null;particles=[];shots=[];frameRemainder=0;
  }
  function field({faction='union',enemy='black_comet',deck=TrainingStarters[faction],enemyDeck=TrainingStarters[enemy],
    funds=CFG.openingCorium,round=1,sites=[0,2],mapId=1,environmentSeed=7}={}){
    cleanField();
    startBase({mode:'tutorial',squadTraining:['01','02','09A','09B','09C','09D','09E'].includes(session.id),test:true,convoyTrial:session.id==='00',sites,environmentSeed,skillSides:[],campaignDifficulty:false,
      openingFunds:Array.isArray(funds)?funds:[funds,funds],enemyDeck:enemyDeck.slice(),
      deckRandom:[fixed,fixed]},mapId,{deck:deck.slice(),prefFaction:faction});
    if(!state)throw Error('Invalid training squad');
    state.energyCombat=['02','03','04','05','06','07','08A','08B','08C','09A','09D','09E'].includes(session.id);
    state.round=round;state.ready[1]=true;
    $('fieldName').textContent='훈련 '+session.id;
    updateHUD();resize();return state;
  }
  // Teach the actual projected pick, even after a camera turn.
  function ship(side,label){
    return {hull:side,label,click(){
      const e=viewEnv(),p=TerritosWorld.pose(e,side);
      handleTap(p.x,p.visual?p.y:p.y-(14+p.lift)*e.scale);
    }};
  }
  function spawn(id,x,y,side=0){
    const u=makeCaptain(id,side,x,y);
    for(const cards of side?[state.enemyHand,state.enemyLibrary]:[state.hand,state.library]){
      const i=cards.indexOf(id);if(i!==-1)cards.splice(i,1);
    }
    u.entryAt=-2;u.deploymentCost=deployCost(side,id);u.isSquadCaptain=state.squadIds[side][0]===id;
    CaptainOrders.deployed(u);state.captains.push(u);state.formationDirty=true;updateHUD();return u;
  }
  function unfocus(){
    for(const node of document.querySelectorAll('[data-coach]'))node.removeAttribute('data-coach');
  }
  function leave(action){
    if(!session)return;
    const {root,abort,previous,previousExit}=session;
    if(!session.replay&&session.index<session.steps.length&&typeof FieldDesk400!=='undefined')
      FieldDesk400.drill(session.id,session.index+1,'left');
    clearPointer();abort.abort();root.remove();unfocus();cleanField();
    $('fieldName').textContent=previous;delete app.dataset.training;session=null;
    if(previousExit)previousExit(action);else showMenu('training');
    FieldMusic.update();
  }
  function record(id){
    const {cursor}=profile();
    return TrainingProfile.save({completed:[id],...(!cursor||cursor.id===id?{cursor:null}:{})});
  }
  async function recordWin(){
    if(!mock||state?.matchMode!=='training-mock'||state.winner!==0)return false;
    return profile().completed.includes('11')||await record('11');
  }
  async function finishMock(won){
    mock=false;
    if(won)await record('11');
    selected=upcoming().slice(0,2);
    showMenu('training');
  }
  function preview(previousExit=()=>showMenu('training'),guest=false){
    const follow=guest?'계정 만들기':profile().completed.length<ids.length?'다음 훈련':'훈련 목록';
    const finish=action=>{
      if(action!=='continue')return previousExit();
      if(guest)return previousExit('signup');
      previousExit();
      if(profile().completed.length<ids.length)start(upcoming());
    };
    return start('00',false,true,finish,0,{follow,guest});
  }
  // These visits have a disposable field and never own a course checkpoint.
  function district(zone=1,back=()=>showMenu('training')){
    if(![1,2,3].includes(zone))return false;
    return start('D2',false,true,back,3*(zone-1));
  }
  function start(id,timed=false,restart=false,previousExit=null,entry=0,trialOptions=null){
    const trial=(id==='00'||id==='D1'||id==='D2')&&typeof previousExit==='function';
    if(!trial&&!ids.includes(id)||active()||claiming||state?.winner===null)return false;
    if(!trial)selected=id.slice(0,2);
    const {cursor,completed,checkpoints}=trial?{}:profile(),replay=trial||completed.includes(id);
    if(id==='11'){
      mock=true;if(!replay)TrainingProfile.save({cursor:{id,step:0}});
      TrainingMock.start();return;
    }
    const h={start:field,ship,spawn,goto:go,note,timed,exit:leave,follow:trialOptions?.follow};
    const factory=id==='D2'?DistrictTrials:id==='D1'?DockTrials:trial?FirstConvoy:id==="01"||id==="02"?IntroTraining:id==="06"||id==="07"?TacticsTraining:
      (id.startsWith('09')||id.startsWith('10')?AdvancedTraining:BasicTraining);
    const steps=factory(h)[id],root=document.createElement('section');
    root.id='training';root.setAttribute('aria-label','훈련 '+id);
    root.innerHTML=`<div class="trainTools"><button type="button" data-exit>‹　${trial?'체험 종료':previousExit?'결과로':'훈련 목록'}</button><button type="button" data-reset>다시 시작</button></div>
      <div class="trainMarks"></div><div class="trainPointer" role="status" hidden></div><div class="trainCoach" role="region" aria-live="polite"></div>`;
    const abort=new AbortController(),options={capture:true,signal:abort.signal};
    session={root,id,steps,replay,timed,previousExit,abort,previous:$('fieldName').textContent,
      coach:root.querySelector('.trainCoach'),marks:root.querySelector('.trainMarks'),tip:root.querySelector('.trainPointer')};
    if(trialOptions?.guest)root.dataset.guest='true';
    if(!replay&&typeof FieldDesk400!=='undefined')FieldDesk400.drill(id,entry,'visits');
    document.body.append(root);app.dataset.training=id;
    if(id==='D1'||id==='D2')root.classList.add('oneOrder');
    if(id==='D2')root.classList.add('districtTrial');
    for(const event of ['click','pointerdown'])window.addEventListener(event,guard,options);
    window.addEventListener('keydown',escape,options);
    root.addEventListener('click',click,{signal:abort.signal});
    // Check immediately after the button's own handler, before a second click
    // can spend supplies in the same frame.
    window.addEventListener('click',settleControl,{signal:abort.signal});
    const saved=checkpoints?.[id]??(cursor?.id===id?cursor.step:0);
    const index=id==='D2'&&[3,6].includes(entry)?entry:!restart&&!replay&&steps[saved]?.checkpoint?saved:0;
    if(index)steps[index].restore?.();
    go(index);
    const run=()=>{
      if(abort.signal.aborted)return;
      if(!LandscapeGate.blocked()){check();layout()}
      requestAnimationFrame(run);
    };
    requestAnimationFrame(run);
    return true;
  }
  function note(message){
    const el=session?.coach.querySelector('.trainNote');
    if(el)el.textContent=message;
  }
  function settleControl(e){
    const s=session;
    if(!s||s.root.contains(e.target)||s.current.play||s.hold)return;
    const item=s.current;
    check();
    if(session===s&&item===s.current&&e.target===c&&item.done&&(item.allowStage||s.focus==='#stage'))pointHere();
  }
  function clearPointer(){
    const s=session;
    clearTimeout(s.hintTimer);
    clearTimeout(s.tipTimer);
    s.marks.classList.remove('pointChoices');
    s.tip.hidden=true;s.tip.textContent='';
  }
  // This lives outside the coach. Point at the current control even when
  // the HUD is rebuilt or the viewport changes while the hint is visible.
  function pointHere(){
    const s=session;
    if(s.current.play||s.hold)return;
    clearPointer();
    const drag=s.focus.includes('data-deploy')&&s.tiles.length;
    const tileCount=s.marks.querySelectorAll('button').length;
    const group=tileCount>1;
    s.marks.classList.toggle('pointChoices',group);
    const rotate=s.focus==='#stage'&&s.coach.querySelector('[data-answer]')&&!s.tiles.length;
    const destination=s.focus==='#stage'&&s.tiles.length&&!tileCount;
    s.tip.textContent=drag||destination?'여기서 끌어 주세요':
      group?'한 칸을 고르세요':rotate?'회전하려면 누르세요':'여기를 누르세요';
    s.tip.hidden=false;
    placePointer();
    s.tipTimer=setTimeout(()=>{if(session===s)clearPointer()},2400);
  }
  function placePointer(){
    const s=session,tip=s.tip;
    if(tip.hidden)return;
    const anchors=[...s.marks.querySelectorAll('button.trainMark')];
    if(!anchors.length){
      const focus=s.focus&&s.focus!=='#stage'?document.querySelector(s.focus):null;
      const target=focus||s.marks.firstElementChild||s.coach.querySelector('select,[data-answer]');
      if(!target||target===c){tip.hidden=true;return}
      anchors.push(target);
    }
    // Give every answer equal emphasis in prediction exercises.
    const boxes=anchors.map(n=>n.getBoundingClientRect());
    if(!boxes[0].width||!boxes[0].height){clearPointer();return}
    const x=(Math.min(...boxes.map(b=>b.left))+Math.max(...boxes.map(b=>b.right)))/2;
    const y=Math.min(...boxes.map(b=>b.top)),bottom=Math.max(...boxes.map(b=>b.bottom));
    const gap=anchors[0].classList.contains('trainMark')?24:8;
    const w=tip.offsetWidth,h=tip.offsetHeight;
    const left=Math.min(innerWidth-w-6,Math.max(6,x-w/2));
    const below=y<gap+h+4;
    const top=below?bottom+gap:y-gap-h;
    tip.classList.toggle('below',below);
    tip.style.left=left+'px';tip.style.top=top+'px';
    tip.style.setProperty('--arrow',Math.min(w-6,Math.max(6,x-left))+'px');
  }
  function guard(e){
    if(e.target.closest?.('.fieldRecovery'))return;
    const s=session;
    if(!s||LandscapeGate.blocked())return;
    if(s.root.contains(e.target)){
      if(e.type==='pointerdown'&&s.current.done&&!e.target.closest('button,select,option'))pointHere();
      return;
    }
    if(e.target.closest('#inspectClose')&&s.focus!=='#flipToken')return;
    if(s.current.free||s.current.done&&!s.hold&&(s.focus&&e.target.closest(s.focus)||s.current.allowStage&&e.target===c)){
      if(!s.tip.hidden)clearPointer();
      return;
    }
    e.stopImmediatePropagation();e.preventDefault();
    if(e.type==='pointerdown'&&s.current.done)pointHere();
  }
  function escape(e){
    if(e.key!=='Escape'||LandscapeGate.blocked())return;
    e.preventDefault();e.stopImmediatePropagation();leave();
  }
  function click(e){
    const b=e.target.closest('button');
    if(!b||!b.isConnected||LandscapeGate.blocked())return;
    const s=session,item=s.current;
    if(b.hasAttribute('data-exit'))return leave();
    if(b.hasAttribute('data-pace')){
      s.slow=!s.slow;
      b.setAttribute('aria-pressed',String(s.slow));
      return;
    }
    if(b.hasAttribute('data-playback')){
      s.paused=!s.paused;
      b.textContent=s.paused?'계속':'멈춤';
      setPlayback(!s.paused);
      return;
    }
    if(b.hasAttribute('data-point-now')){pointHere();return}
    if(b.hasAttribute('data-save-retry'))return go(s.steps.length);
    if(b.hasAttribute('data-review')&&s.hold){
      // Each checkpoint has the same setup used when resuming the lesson.
      // Only skip a passive introduction. Hands-on drills need fresh input.
      const from=s.checkpoint,again=s.index;
      s.steps[from].restore?.();
      go(from);
      if(s.directReview&&session===s&&s.index===from)go(again);
      return;
    }
    if(b.hasAttribute('data-reset')){if(s.previousExit)return go(s.id==='D1'||s.id==='D2'?s.index-s.index%3:0);leave();start(s.id,s.timed,true);return}
    if(b.dataset.tile!=null){
      s.tiles[b.dataset.tile].click();
      if(session===s&&s.current===item)check();
      return;
    }
    if(b.hasAttribute('data-continue')){leave();start(upcoming());return}
    if(b.dataset.answer!=null){
      if(item.choices[b.dataset.answer][1]()===false||s.current!==item)return;
    }
    if(item.demoAction&&state.phase==='command'){
      hidePanels();
      for(let i=0;i<=CFG.command/BATTLE_STEP&&state.phase==='command';i++)tick(BATTLE_STEP);
    }
    go(s.index+1);
  }
  const value=v=>typeof v==='function'?v():v;
  function go(index){
    const s=session;
    if(!s)return;
    clearPointer();unfocus();s.hold=false;s.index=index;s.root.dataset.step=index;
    const end=index>=s.steps.length;
    let item=s.steps[index];
    const saving=end&&!s.replay&&!s.saved;
    if(saving){
      item={wide:true,title:'훈련 기록 저장 중'};
      const owner=profileData;
      record(s.id).catch(()=>false).then(ok=>{
        if(session!==s||s.current!==item){
          if(!active()&&owner===profileData&&menu==='training')renderMenu();
          return;
        }
        if(ok){
          if(typeof FieldDesk400!=='undefined')FieldDesk400.drill(s.id,index,'finished');
          s.saved=true;go(index);return
        }
        s.coach.querySelector('h3').textContent='훈련 저장 실패';
        s.coach.insertAdjacentHTML('beforeend','<footer><button type="button" data-save-retry>다시 저장</button></footer>');
      });
    }else if(end){
      const complete=profile().completed.length===ids.length;
      const next=upcoming();
      selected=next.slice(0,2);
      const crossing=inAcademy()&&!complete&&s.id==='05'&&
        groups[0].every(t=>profile().completed.includes(t.key));
      item={wide:true,title:complete?'전 과목 수료':crossing?'기본 훈련 완료':'훈련 완료',
        text:all.find(i=>i.id===s.id).title+'　✓　'+profile().completed.length+' / '+ids.length+
          (!complete&&!s.previousExit?'\n다음　'+(inAcademy()?names[groupFor(next.slice(0,2))]+' ':'')+next+' · '+all.find(i=>i.id===next).title:
            complete&&!profile().claimed?(inAcademy()?'\n첫 세력을 선택하세요':'\n훈련 목록에서 통합 상자를 받아 주세요'):'')};
    }
    s.current=item;
    s.played=0;s.finishAt=null;s.paused=false;
    setPlayback(!!item.play);
    item.enter?.();
    if(s.current!==item)return;
    if(item.play&&['02','09A','09E'].includes(s.id)&&state.phase==='command')phaseAction();
    // A manual deployment/withdrawal ends on its resting pose. Do not leave
    // the model suspended over the ship while the player reads the result.
    if(!item.play&&state?.phase==='command'&&state.hatchAt[0]===state.elapsed){
      for(const u of state.captains)if(!u.side&&u.entryAt===state.elapsed)u.entryAt-=2;
      state.hatchAt[0]-=2;
      state.boarders=state.boarders.filter(u=>u.side||u.boardAt!==state.elapsed);
      state.motionCues=state.motionCues.filter(e=>e.side||!['landing','boarding'].includes(e.kind));
    }
    if(!end&&(index===0||item.checkpoint)){
      s.checkpoint=index;
      if(!s.replay){
        // Repeating the same drill should not queue a second account write.
        const cursor=profile().cursor;
        if(cursor?.id!==s.id||cursor.step!==index)TrainingProfile.save({cursor:{id:s.id,step:index}});
      }
    }
    s.focus=value(item.focus)||'';
    s.tiles=value(item.tiles)||[];
    s.projections=[];
    s.marks.innerHTML=s.tiles.map(({label,click,aboveUnit,hull},i)=>{
      const tag=click?'button':'span';
      return `<${tag} class="trainMark${hull!=null?' hullGuide':''}${aboveUnit?' aboveUnit':''}" ${click?`type="button" aria-label="${label||value(item.title)}" data-tile="${i}"`:''}>
        <svg aria-hidden="true"><polygon/></svg>${label?`<b>${label}</b>`:''}</${tag}>`;
    }).join('');
    s.coach.className='trainCoach'+(item.left?' left':'')+(item.wide?' wide':'')+(s.focus.includes('inspectClose')||s.focus.includes('flipToken')?' inspect':'');
    const buttons=saving?'':end&&s.previousExit&&!['00','D1','D2'].includes(s.id)?'<button data-exit>전투 결과로</button>':end?`<button data-exit>훈련 목록</button>${profile().completed.length===ids.length?'':'<button data-continue>다음 훈련　›</button>'}`:
      item.choices?item.choices.map(([name],i)=>`<button data-answer="${i}">${name}</button>`).join(''):
      item.play&&!s.timed&&ids.includes(s.id)?
        `<button type="button" data-pace aria-pressed="${!!s.slow}" aria-label="시범 속도 절반으로 줄이기">느리게</button><button type="button" data-playback>멈춤</button>`:
      item.hold?'<button type="button" data-wait disabled>다음　›</button>':
      item.done?'':`<button data-next>${item.next||'다음'}　›</button>`;
    const at=Math.min(index+1,s.steps.length);
    s.coach.style.setProperty('--progress',100*at/s.steps.length+'%');
    s.coach.innerHTML=`<small>${s.id==='D2'?icon('route')+'지역 도전':s.id==='D1'?icon('guard')+'한 수 도전':s.id==='00'?icon('mine')+'첫 작전 체험':icon(emblems[Number(s.id.slice(0,2))-1])+'훈련 '+s.id}<span>${at} / ${s.steps.length}</span></small>
      <h3>${value(item.title)}</h3><p>${value(item.text)||''}</p>${value(item.html)||''}
      <div class="trainNote"></div>${buttons?`<footer>${buttons}</footer>`:''}`;
    s.coach.scrollTop=0;
    if(state){updateHUD();layout()}
    // A single delayed nudge for guided actions. Never point at an answer
    // or interrupt a live exercise, a demonstration or a practice match.
    if(item.done&&!item.play&&!item.free&&!item.choices&&!s.timed&&!s.previousExit&&(s.focus||s.tiles.length)){
      const tip=document.createElement('button');tip.type='button';tip.dataset.pointNow='';
      tip.textContent='힌트';tip.setAttribute('aria-label','누를 위치 보기');
      s.coach.querySelector('small span').before(tip);
      s.hintTimer=setTimeout(()=>{
        if(session===s&&s.current===item&&!document.hidden&&!state?.pause&&!LandscapeGate.blocked())pointHere();
      },3500);
    }
  }
  function check(){
    const s=session;
    if(!s||!state||state.pause||LandscapeGate.blocked())return;
    const item=s.current;
    if(s.hold||s.paused)return;
    if(s.finishAt===null){
      if(!item.done?.()||item!==s.current)return;
      // An impact can land on the very first tick. Keep the reaction in
      // motion before pausing. Latch once, since some cues last only one tick.
      if(item.follow){s.finishAt=s.played+item.follow;s.followPhase=state.phase}
    }
    if(s.finishAt!==null&&s.played+1e-8<s.finishAt&&state.phase===s.followPhase&&state.winner===null)return;
    if(item.hold){
      s.hold=true;setPlayback(false);
      const footer=s.coach.querySelector('footer');
      footer.innerHTML='<button type="button" data-next>다음　›</button>';
      const next=footer.firstElementChild;
      if(!s.timed&&!s.previousExit&&s.checkpoint!=null){
        const first=s.steps[s.checkpoint];
        s.directReview=s.index===s.checkpoint+1&&!first.done&&!first.choices&&!first.play;
        const label=s.directReview||s.index===s.checkpoint?'다시 보기':'다시 실습';
        next.insertAdjacentHTML('beforebegin',`<button type="button" data-review>${label}</button>`);
      }
      return;
    }
    go(s.index+1);
  }
  // Stop both fixed steps and the sub-frame interpolation clock. Keep
  // rendering so that rotation, selection, drag previews and resize work.
  const playing=()=>!!session?.current?.play&&!session.hold&&!session.paused;
  function setPlayback(play){
    if(!play)frameRemainder=0;
    session.root.dataset.playing=String(play);
  }
  // Scale wall time only. Keep the fixed step, targeting windows and
  // command settlement intact. Longer examples return to normal speed.
  function frameSeconds(dt){
    const s=session,delta=Math.min(.1,dt)*(s.slow?.5:1);
    if(s.timed||s.played+1e-8>=1.25)return delta;
    const speed=s.current.speed??(state.phase==='action'?.5:1);
    return delta*speed;
  }
  function step(dt){
    if(!playing())return;
    session.played+=dt;
    tick(dt);
    check();
  }
  function layout(){
    const s=session;
    if(!s||!W||!H||!state)return;
    if(s.focus)for(const el of document.querySelectorAll(s.focus)){
      if(!el.hasAttribute('data-coach')&&el!==c)el.setAttribute('data-coach','');
    }
    if(!s.tip.hidden)placePointer();
    if(!s.tiles.length)return;
    const env=viewEnv();
    s.tiles.forEach((t,i)=>{
      const el=s.marks.children[i],ship=t.hull==null?null:TerritosWorld.pose(env,t.hull);
      const {x,y}=ship?(ship.visual?ship:{x:ship.x,y:ship.y-(14+ship.lift)*env.scale}):env.gridPoint(t.x,t.y);
      const corners=ship?(ship.visual?.hull||[[-35,0],[0,-15],[35,0],[0,15]].map(([a,b])=>({x:x+a*env.scale,y:y+b*env.scale}))):env.tileOutline(t.x,t.y);
      const w=Math.max(...corners.map(p=>Math.abs(p.x-x)))*2,h=Math.max(...corners.map(p=>Math.abs(p.y-y)))*2;
      // Both the stage and the overlay use viewport CSS pixels. Place the
      // origin explicitly so no pressed-button transform can move the hit area.
      const left=x-w/2,top=y-h/2,points=corners.map(p=>[p.x-left,p.y-top].join(',')).join(' ');
      const projection=left+','+top+','+w+','+h+' '+points;
      if(s.projections[i]===projection)return;
      s.projections[i]=projection;
      Object.assign(el.style,{left:left+'px',top:top+'px',width:w+'px',height:h+'px'});
      el.querySelector('polygon').setAttribute('points',points);
    });
  }
  menuScreens.training=hub;
  return Object.freeze({ids,active,start,preview,district,finishMock,recordWin,claiming:()=>claiming,playing,frameSeconds,step,berth:t=>session?.id!=='03'||!!session.current.berth?.(t)});
})();

;// Keep round checkpoints out of portable progress. The same attempt ID is
// restored, so existing reward receipts still prevent double settlement.
globalThis.CoriumRecovery=(()=>{
  const script=document.querySelector('script[src*="beta-portal.js"]');
  const build=script&&new URL(script.src).searchParams.get('v');
  const table='rounds';
  let cache,offered='',warned=false,savedId=null;
  function open(){
    if(cache)return cache;
    cache=new Promise((resolve,reject)=>{
      const req=indexedDB.open('corium-beta-campaign',1);
      req.onupgradeneeded=()=>req.result.createObjectStore(table);
      req.onerror=()=>reject(req.error);
      req.onsuccess=()=>{
        const db=req.result;
        // Mobile browsers can close an IndexedDB connection while the page
        // is frozen. Reopen on the next checkpoint, keeping the last good row.
        db.onclose=()=>{cache=null};
        db.onversionchange=()=>{db.close();cache=null};
        resolve(db);
      };
    }).catch(error=>{cache=null;throw error});
    return cache;
  }
  async function transaction(write,run){
    const db=await open();
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(table,write?'readwrite':'readonly');
      tx.onabort=()=>reject(tx.error);
      const req=run(tx.objectStore(table));
      tx.oncomplete=()=>resolve(req.result);
    });
  }
  function eligible(match){
    const a=match?.attempt;
    return !!(a&&build&&a.profile===activeProfile&&activeProfile?.startsWith(':beta:')&&
      !profileData.master&&!a.test&&!a.fragmentsOnly&&!match.rival&&
      a.mode==='campaign'&&match.matchMode==='campaign'&&a.epoch===profileData.rewardBook.epoch&&
      !Object.hasOwn(profileData.rewardBook.attempts,a.id));
  }
  function background400(){
    if(typeof state==='undefined'||!state||state.phase!=='command'||state.settlingCommand||state.pause||
       state.ready?.[0]||state.ready?.[1]||state.winner!==null||!eligible(state))return;
    if(state.captains.some(u=>!u.side&&u.live&&u.commands?.length))saveRound(state,true);
  }
  document.addEventListener?.('visibilitychange',()=>{if(document.hidden)background400()});
  function saveRound(match,resuming=false){
    if(!eligible(match)||match.phase!=='command'||match.winner!==null)return;
    const failed=()=>{
      if(!warned){warned=true;toast('이 기기에서 라운드를 저장할 수 없어요')}
    };
    try{
      // Clone immediately at the boundary. A transaction may not start until
      // after the next action, and targets, Sets and Maps must keep identity.
      const row={build,match:structuredClone(match),resuming};
      if(resuming)for(const u of row.match.captains){u.mode=null;u.targetSkillId=null}
      transaction(true,s=>s.put(row,match.attempt.profile)).then(()=>{
        savedId=match.attempt.id;
      }).catch(failed);
    }catch{failed()}
  }
  function clear(match){
    const a=match?.attempt;
    if(!a?.profile?.startsWith(':beta:')||a.mode!=='campaign'||a.test||a.fragmentsOnly)return;
    if(savedId===a.id)savedId=null;
    transaction(true,s=>{
      const req=s.get(a.profile);
      req.onsuccess=()=>{if(req.result?.match?.attempt?.id===a.id)s.delete(a.profile)};
      return req;
    }).catch(()=>{});
  }
  function valid(row){
    const m=row?.match,a=m?.attempt;
    return row?.build===build&&eligible(m)&&m.phase==='command'&&m.winner===null&&
      a.stageId===m.stageId&&a.version===CampaignRewards.version&&a.faction===m.teams[0]&&
      CampaignRewards.allowed(profileData,a.faction,a.stageId)&&m.round>=1&&m.round<=CFG.roundLimit&&
      m.wallCells instanceof Set&&m.damageCues instanceof Map&&m.squadIds[0].length===DECK_SIZE&&
      m.squadIds[0].every(id=>profileData.owned[a.faction]?.includes(id));
  }
  function prompt(title,description,choices){
    const d=document.createElement('dialog');
    d.className='fieldRecovery';d.setAttribute('aria-label',title);
    d.innerHTML='<h2></h2><p></p><footer></footer>';
    d.querySelector('h2').textContent=title;d.querySelector('p').textContent=description;
    if(!choices.length){
      const status=d.querySelector('footer');
      status.innerHTML='<div class="fieldLoading" role="status"><span>전장 엔진 불러오는 중</span><progress aria-label="전장 준비 단계" max="4" value="1"></progress></div>';
    }
    d.oncancel=e=>e.preventDefault();
    for(const [label,act] of choices){
      const b=document.createElement('button');b.type='button';b.textContent=label;
      b.onclick=()=>{d.close();d.remove();act()};d.querySelector('footer').append(b);
    }
    document.body.append(d);d.showModal();
    return d;
  }
  async function offer(version,owner){
    if(!owner?.startsWith(':beta:')||profileData.master||offered===owner||version!==build)return;
    offered=owner;
    try{
      const row=await transaction(false,s=>s.get(owner));
      if(!row||owner!==activeProfile||menu!=='home'||state?.winner===null||document.querySelector('dialog[open]'))return;
      const m=row.match;
      if(!valid(row)){clear(m);return}
      prompt('중단한 작전을 이어갈까요?',FactionRegistry.get(m.teams[0]).n+' · '+missionTitle(m.stageId)+
        '\n'+m.round+(row.resuming?'라운드 명령 저장 시점':'라운드 커맨드 시작 시점')+' · 코리움 '+m.corium[0]+' / '+m.corium[1]+
        (row.resuming?'\n저장된 명령을 확인한 뒤 전투를 이어가세요':'\n이 라운드에서 내렸던 명령은 다시 지정해 주세요'),[
        ['이어하기',()=>{
          if(!valid(row)||activeProfile!==owner||state?.winner===null)return;
          // Only the battlefield is restored. Keep all newer account data.
          savedId=m.attempt.id;
          showMenu('stages');state=m;Object.freeze(state.attempt);coastCover();
          if(state.corps)for(const t of state.troops)if(t.members){
            const stats=TrooperCorps.info(t.side,t.role);
            if(stats)for(const member of t.members)member.atk=stats.atk;
          }
          frameRemainder=0;lastSlots='';particles=[];shots=[];hidePanels();
          $('main').classList.add('hide');$('fieldName').textContent=missionTitle(m.stageId);
          resetBattleCamera();updateHUD();FieldMusic.update();
        }],
        ['작전 종료',()=>{
          clear(m);
          window.dispatchEvent(new CustomEvent('corium-campaign-discard',{detail:m}));
        }]
      ]);
    }catch{if(offered===owner)offered=''}
  }
  let shield=null,waiting=null,at=0,slow=false;
  // Some WebKit restores have no hidden frame between two visible frames.
  // Close the gap for the local tutorial as well as the normal fixed clock.
  let away=false,returning=false;
  function resume(){away=false;returning=true}
  globalThis.addEventListener?.('pagehide',()=>{away=true});
  globalThis.addEventListener?.('pageshow',resume);
  document.addEventListener?.('visibilitychange',()=>{if(!document.hidden)resume()});
  globalThis.matchMedia?.('(orientation: portrait)').addEventListener?.('change',()=>{returning=true});
  function closeShield(){if(shield){shield.close();shield.remove();shield=null}}
  function goBack(){
    if(state?.matchMode==='tutorial'){document.querySelector('#training [data-exit]')?.click();return}
    if(state?.matchMode==='training-mock'){$('lobbyBtn').click();return}
    BattleCinema.finish();clear(state);hidePanels();
    state=null;particles=[];shots=[];frameRemainder=0;
    showMenu('stages');FieldMusic.update();
  }
  function hold(now){
    const returned=returning;
    returning=false;
    if(!state||state.winner!==null||!$('main').classList.contains('hide')){
      closeShield();waiting=null;return false;
    }
    const local=state.matchMode!=='friend'&&state.matchMode!=='duel';
    if(away&&local)return true;
    const engine=globalThis.CoriumThree;
    const status=engine?.fieldAvailability?.(c,state)||'failed';
    if(status==='painted'){
      closeShield();waiting=null;return returned&&local;
    }
    if(waiting!==state){closeShield();waiting=state;at=now;slow=false}
    // A locked screen must not exhaust the foreground loading timeout.
    else if(returned&&!slow)at=now;
    if(status==='ready'&&resize()){
      cam.paintedAt=state.elapsed;
      TerritosWorld.render(c,W,H,state,state.stageId,cam,cam.paintedAt,false,DPR);
      return true;
    }
    const failed=status==='failed'||now-at>15000;
    if(failed&&!slow){closeShield();slow=true}
    if(!shield){
      const retry=()=>{
        shield=null;waiting=null;
        if(!engine?.retryField||status==='loading'){location.reload();return}
        engine.retryField(c);
      };
      const tutorial=['tutorial','training-mock'].includes(state.matchMode);
      const guest=document.querySelector('#training[data-guest="true"]');
      const trial=state.convoyTrial||document.querySelector('#app[data-training="00"]');
      const graphics=status==='failed'&&engine?.graphicsFailure?.();
      const title=graphics?'3D 화면을 열 수 없어요':'전장을 불러오지 못했어요';
      const tip=(local?'전투 시간은 멈춰 있어요':'대전은 계속 진행돼요')+
        (graphics?'\n다른 앱을 닫고 다시 시도해 주세요\n이 기기에는 WebGL 2가 필요해요':'\n연결을 확인한 뒤 다시 시도해 주세요');
      const exitLabel=guest?'로그인으로':trial?'체험 종료':tutorial?'훈련 목록':'작전 선택';
      const back=()=>{shield=null;waiting=null;goBack()};
      shield=failed?prompt(title,tip,[
        ['다시 시도',retry],local?[exitLabel,back]:['새로고침',()=>location.reload()]
      ]):prompt('전장 준비 중',local?'화면이 준비되면 전투가 시작돼요':'대전은 계속 진행돼요',[]);
      if(!failed&&trial){
        const cancel=document.createElement('button');
        cancel.type='button';cancel.textContent=exitLabel;
        cancel.onclick=()=>{closeShield();back()};
        shield.querySelector('footer').append(cancel);
      }
    }
    return true;
  }
  const pending=match=>!!savedId&&savedId===match?.attempt?.id;
  return Object.freeze({saveRound,clear,offer,hold,pending});
})();

;// A disposable tactical exercise. All three answers run the real combat / ore clock.
globalThis.FirstConvoy=function(h){
  let worker,hero,foe,choice,won;
  const lane={x:4,y:7};
  function reset(){
    choice='';won=false;
    h.start({funds:[CFG.goal-20,CFG.goal-100],deck:['U01','U04','U06','U10','U17'],enemyDeck:['B01','B06','B12','B19','B20']});
    $('fieldName').textContent='마지막 수송';
    state.upgrades[0][2]=1;
    worker=activeTroops(0).find(t=>!t.foreman);
    Object.assign(worker,{x:4,y:8,ix:4,iy:8,face:null,mode:'back',carry:coriumMineYield(0),cargoOrigin:0,move:0,hp:6});
    state.troops=[worker];
    hero=h.spawn('U01',3,7);foe=h.spawn('B01',4,6,1);
    foe.curhp=foe.displayhp=1;
    state.ready[1]=false;
    planMove(foe,lane);planAttack(foe,worker,worker);
    state.ready[1]=true;
  }
  const escort=()=>{choice='경계';return planGuard(hero)};
  const predict=()=>{choice='예측 공격';return planAttack(hero,lane)};
  const pass=()=>{choice='대기'};
  function select(){h.goto(1)}
  const cargo=()=>({x:worker.x,y:worker.y,aboveUnit:true,label:'운송 중 +20'});
  return {'00':[
    {title:'마지막 수송',enter:reset,text:'승리까지 20이 부족해요\n운반대를 지킬 수호병을 눌러 주세요',
      tiles:()=>[cargo(),{x:3,y:7,label:'수호병 선택',aboveUnit:true,click:select}],done:()=>false},
    {title:'길목을 지켜라',text:'적이 표시된 칸으로 접근해요\n주변 8칸을 경계하거나 진입할 칸을 미리 공격하세요',
      tiles:[{...lane,label:'적 진입'}],choices:[['대기',pass],['경계',escort],['예측 공격',predict]]},
    {title:()=>choice+' 명령',text:()=>choice==='경계'?'적이 주변 8칸에 들어오면 반격해요':
        choice==='예측 공격'?'지금은 빈칸이지만 적이 들어오는 순간을 노려요':'수호병이 움직이지 않아요\n운반대가 위험해질 수 있어요',
      tiles:()=>choice==='경계'?guardPreview(hero):choice==='예측 공격'?[lane]:[],
      choices:[['변경',()=>{h.goto(0);return false}],['작전 시작',()=>true]]},
    {title:'동시 행동',text:'트루퍼가 캐리어까지 갈 수 있을까요?',play:true,
      enter(){hidePanels();phaseAction()},done:()=>state.winner!==null||worker.hp<=0||state.elapsed>=9},
    {title:()=>won?`마지막 수송 +20　${(CFG.goal-20).toLocaleString('ko-KR')} → ${CFG.goal.toLocaleString('ko-KR')}`:'수송이 끊겼어요',wide:true,
      enter(){won=state.winner===0;BattleCinema.finish()},
      text:()=>won?(choice==='경계'?'경계로 길목의 적을 막았어요':'예측 적중으로 적을 먼저 쓰러뜨렸어요')+'\n광석이 캐리어에 입고돼 승리했어요':
        '짐을 실은 트루퍼가 길목에서 쓰러졌어요\n경계나 예측 공격으로 호위해 보세요',
      choices:[['다시 지휘',()=>{h.goto(0);return false}],['체험 종료',()=>{h.exit();return false}],
        ...(h.follow&&h.follow!=='훈련 목록'?[[h.follow,()=>{h.exit('continue');return false}]]:[])]}
  ]};
};

;// Tactical lens. The only inputs to the forecast are visible pieces, the
// public terrain, and movement allowance. Enemy orders are never read.
globalThis.DockWatch=(()=>{
  const lens=new WeakMap();
  const key=(x,y)=>x+fieldSize()*y;
  function predict(s,zone,units){
    const solid=new Uint8Array(fieldSize()**2),closed=new Set();
    for(const [x,y] of [...s.obstacles,...s.mines])solid[key(x,y)]=1;
    for(const id of s.wallCells||[])solid[id]=1;
    for(const u of s.captains)if(u.live)closed.add(key(u.x,u.y));
    const risk=new Map(),attackers=[],targets=new Set(zone.map(p=>key(p.x,p.y)));
    for(const {unit:u,speed} of units){
      const start=key(u.x,u.y);
      if(targets.has(start)){
        risk.set(start,2);
        attackers.push({unit:u,path:[],breach:true});continue;
      }
      if(!speed||!zone.some(p=>Math.abs(p.x-u.x)+Math.abs(p.y-u.y)<=speed))continue;
      const reached=new Map([[start,[]]]),todo=[start];let best;
      for(let i=0;i<todo.length;i++){
        const k=todo[i],path=reached.get(k);
        if(path.length>=speed)continue;
        const x=k%fieldSize(),y=Math.floor(k/fieldSize());
        for(const [a,b] of [[x,y+1],[x-1,y],[x+1,y],[x,y-1]]){
          if(a<0||a>=fieldSize()||b<0||b>=fieldSize())continue;
          const next=key(a,b);
          if(solid[next]||closed.has(next)||reached.has(next))continue;
          const route=[...path,{x:a,y:b}];
          reached.set(next,route);todo.push(next);
          if(!targets.has(next))continue;
          risk.set(next,1);best??=route;
        }
      }
      if(best)attackers.push({unit:u,path:best,breach:false});
    }
    return {risk,attackers,level:Math.max(0,...risk.values())};
  }
  function inspect(s){
    let entry=lens.get(s);
    if(!entry){entry={enabled:false,notified:0,prior:0};lens.set(s,entry)}
    const units=s.captains.filter(u=>u.live&&u.side===1).map(unit=>({unit,speed:Math.floor(FieldAbilities.stat(unit,'mov'))}));
    const signature=[s.round,s.site[0],s.environment?.revision,s.obstacles.length,[...s.wallCells].join(','),
      s.captains.map(u=>u.live?[u.deployment,u.side,u.x,u.y].join('.'):'-').join('/'),units.map(u=>u.speed).join(',')].join('|');
    if(signature!==entry.signature){
      entry.signature=signature;
      entry.zone=border(s.site[0]);
      Object.assign(entry,predict(s,entry.zone,units));
    }
    return entry;
  }
  function description(view){
    const onSite=view.attackers.filter(a=>a.breach).length;
    return onSite?'정박지 침투 '+onSite+'기':view.level?'진입 가능 '+view.attackers.length+'기':'진입 가능한 적 없음';
  }
  // The mine selected now may be different from the origin of a returning
  // load. Only the settlement event can turn a pending load into a check.
  function cargo(s){
    if(!s?.missionStats?.origins||s.matchMode!=='campaign'||s.rival||![7,15].includes(s.stageId))return null;
    const states=s.mines.map((_,i)=>s.missionStats.origins.has(i)?2:0);
    for(const t of s.troops)if(t.side===0&&t.hp>0&&t.carry>0&&states[t.cargoOrigin]===0){
      states[t.cargoOrigin]=1;
    }
    return states;
  }
  const cargoLabels=['대기','운반','입고'];
  function displayCargo(s){
    const list=$('cargoTrack'),states=s&&cargo(s);
    if(!states){if(!list.hidden)list.hidden=true;return}
    if(list.hidden)list.hidden=false;
    const key=states.join('');
    if(list.dataset.status===key)return;
    list.dataset.status=key;
    list.innerHTML=states.map((n,i)=>'<span data-load="'+n+'">'+(i+1)+' '+(n===0?'○':cargoLabels[n])+'</span>').join('');
    list.title=states.map((n,i)=>(i+1)+'번 광산 '+cargoLabels[n]).join(' · ');
    list.setAttribute('aria-label',list.title);
  }
  // Hints use the guide preference. Reposition only when the active control
  // or viewport changes, never in response to a pan or a field animation.
  const cues={deploy:'＋로 출격',unit:'아군 선택',order:'이동 선택',ready:'명령 실행'};
  let anchor=null,lastSize='';
  function coach(s,view){
    const cue=$('fieldCue'),app=$('app');
    let next='',slot=0;
    if(view&&s.stageId===1&&s.round===1&&!s.rival&&!s.ready[0]&&!s.pause&&!drawer&&!selectedTag&&
        !document.body.classList.contains('fieldReel')&&$('battleTools').hidden){
      view.guides??=TrainingProgress.read().guides&&!CampaignRewards.done(profileData,s.teams[0],1);
      if(view.guides){
        const allies=s.captains.filter(u=>u.live&&u.side===0);
        if(selection?.mode==='move')next='aim';
        else if(popup==='captain'&&selection?.side===0&&!selection.mode&&!hasFieldOrder(selection))next='order';
        else if(!selection?.mode&&(!popup||popup==='captain'&&selection?.side===0)){
          slot=allies.findIndex(u=>!hasFieldOrder(u));
          next=!allies.length?'deploy':slot<0?'':'unit';
        }
      }
    }
    if(!next&&!anchor)return;
    const size=next&&[W,H,popup].join('|');
    if(next===app.dataset.cue&&lastSize===size&&anchor?.isConnected&&
        (next!=='unit'||anchor.dataset.slot===String(slot)))return;
    if(anchor)delete anchor.dataset.prompted;
    lastSize=size;
    anchor=next==='order'?$('modal').querySelector('[data-mode="move"]'):
      next==='aim'?$('aimCancel'):
      next?$('left').querySelector('[data-slot="'+Math.max(0,slot)+'"]'):null;
    if(!anchor){delete app.dataset.cue;cue.hidden=true;cue.textContent='';return}
    const button=anchor;
    button.dataset.prompted=next;
    app.dataset.cue=next;
    // Targeting already owns a live one-line instruction on aimCancel.
    if(next==='aim'){cue.hidden=true;cue.textContent='';return}
    cue.textContent=cues[next];cue.hidden=false;cue.style.visibility='hidden';
    requestAnimationFrame(()=>{
      if(anchor!==button||!button.isConnected)return;
      const rect=button.getBoundingClientRect(),base=app.getBoundingClientRect();
      const aside=next==='unit'||next==='deploy'||next==='ready';
      const x=next==='ready'?rect.left-8-cue.offsetWidth:aside?rect.right+8:(rect.left+rect.right-cue.offsetWidth)/2;
      const y=aside?(rect.top+rect.bottom-cue.offsetHeight)/2:rect.top-cue.offsetHeight-9;
      cue.style.left=Math.max(3,x-base.left)+'px';
      cue.style.top=Math.max(3,y-base.top)+'px';
      cue.style.visibility='';
    });
  }
  function refresh(s){
    const button=$('watchToggle');
    if(!button)return;
    const score=$('score0'),marker=$('watchText');
    const visible=s&&s.matchMode==='campaign'&&s.winner===null&&s.phase==='command'&&!s.settlingCommand;
    const meter=$('missionMeter');
    const hauling=s&&s.matchMode==='campaign'&&s.phase==='action'&&s.winner===null&&[7,15].includes(s.stageId)&&!s.rival;
    const item=(visible||hauling)&&CampaignMissions.counter(s);
    displayCargo(item&&s);
    if(meter.hidden===!!item)meter.hidden=!item;
    if(item&&meter.textContent!==item.text){
      meter.textContent=item.text;
      meter.dataset.met=String(item.met);
      meter.title=item.goal;
      meter.setAttribute('aria-label','선택 목표 · '+item.goal+' · '+item.text);
    }
    if(!visible){
      coach(null,null);
      if(!button.hidden)button.hidden=true;
      if(marker.textContent)marker.textContent='';
      if(score.hasAttribute('data-watch'))delete score.dataset.watch;
      return;
    }
    const view=inspect(s);
    coach(s,view);
    const status=description(view);
    button.hidden=false;
    const alert=view.level===2?'침투':view.level?'접근':'';
    const mark=view.enabled?status:alert?'캐리어 '+alert:'';
    if(marker.textContent!==mark)marker.textContent=mark;
    if(score.dataset.watch!==String(view.level))score.dataset.watch=view.level;
    if(button.dataset.watch!==String(view.level)||button.getAttribute('aria-pressed')!==String(view.enabled)||button.title!==status){
      button.dataset.watch=view.level;
      button.title=status;button.setAttribute('aria-pressed',String(view.enabled));
      button.setAttribute('aria-label','정박지 전술 시야 · '+status);
    }
  }
  function activate(){
    if(!state||state.phase!=='command'||state.matchMode!=='campaign'||state.winner!==null)return;
    const view=inspect(state);view.enabled=!view.enabled;
    if(!$('battleTools').hidden){$('battleTools').hidden=true;$('tacticsMenu').setAttribute('aria-expanded','false')}
    uiSound(view.enabled?'open':'close');
    if(view.enabled)toast(view.level===2?'붉은 칸에 침투했어요 · 적을 막거나 캐리어를 이동하세요':
      view.level?'점선은 예상 진입로예요 · 정박 칸을 먼저 경계하세요':'정박지 네 칸을 지키세요 · 현재 배치와 기본 이동 기준');
    refresh(state);
  }
  function draw(g,e,s){
    if(s.matchMode!=='campaign'||s.phase!=='command'||s.settlingCommand||s.pause||s.winner!==null||s!==state||e.sequence)return;
    const view=inspect(s);
    if(view.level>view.prior&&view.notified!==s.round){
      view.notified=s.round;
      if(!document.hidden&&$('main').classList.contains('hide')&&typeof FieldSound!=='undefined'){
        const at=view.attackers.find(a=>a.breach)??view.attackers[0];
        const p=e.gridPoint(at.unit.x,at.unit.y);
        FieldSound.play(view.level===2?'watch/breach':'watch/near',{...p,width:W,height:H});
      }
    }
    view.prior=view.level;
    if(view.guides&&$('app').dataset.cue==='unit'){
      const u=s.captains.find(u=>u.live&&u.side===0&&!hasFieldOrder(u));
      if(u){
        const pts=e.tileOutline(u.x,u.y);
        g.save();g.beginPath();
        for(const p of pts)g.lineTo(p.x,p.y);
        g.closePath();g.lineJoin='round';
        g.strokeStyle='#0e2530';g.lineWidth=4;g.stroke();
        g.strokeStyle='#defca2';g.lineWidth=2;g.stroke();g.restore();
      }
    }
    if((!view.enabled&&!view.level)||selectedTag||popup==='carrier'||selection?.mode)return;
    const corners=(tile,color,size)=>{
      const pts=e.tileOutline(tile.x,tile.y);
      g.beginPath();
      for(let i=0;i<4;i++){
        const c=pts[i],a=pts[(i+1)%4],b=pts[(i+3)%4];
        g.moveTo(c.x+(a.x-c.x)*size,c.y+(a.y-c.y)*size);g.lineTo(c.x,c.y);
        g.lineTo(c.x+(b.x-c.x)*size,c.y+(b.y-c.y)*size);
      }
      g.lineWidth=3.6;g.strokeStyle='#0d1c2dc9';g.stroke();
      g.lineWidth=1.8;g.strokeStyle=color;g.stroke();
    };
    g.save();g.lineCap='square';g.lineJoin='round';
    for(const tile of view.zone){
      const risk=view.risk.get(key(tile.x,tile.y));
      if(!risk&&!view.enabled)continue;
      corners(tile,risk===2?'#ff7754':risk?'#ffc76b':'#82eadb',risk===2?.48:risk?.26:.15);
    }
    // Screen-space pointers use the live camera projection, including after
    // rotation. Their position does not depend on an enemy's hidden orders.
    for(const {unit,path,breach} of view.attackers){
      const source=e.gridPoint(unit.x,unit.y);
      const dock=path.length?e.gridPoint(path.at(-1).x,path.at(-1).y):source;
      const axis=Math.atan2(source.y-dock.y,source.x-dock.x);
      const off=source.x<74||source.x>W-28||source.y<64||source.y>H-60;
      const angle=off?Math.atan2(source.y-H/2,source.x-W/2):breach?(source.x<W/2?Math.PI:0):axis;
      const origin=off||breach?source:dock;
      const offset=off?0:breach?-22:18;
      g.save();
      g.translate(Math.max(74,Math.min(W-28,origin.x+offset*Math.cos(angle))),
        Math.max(64,Math.min(H-60,origin.y+offset*Math.sin(angle))));
      g.rotate(angle);
      g.beginPath();g.moveTo(-5,-6);g.lineTo(6,0);g.lineTo(-5,6);g.lineTo(-2,0);g.closePath();
      g.lineWidth=3;g.strokeStyle='#201c1f';g.stroke();g.fillStyle=breach?'#ff7651':'#ffcf79';g.fill();
      g.restore();
    }
    if(view.enabled)for(const {unit,path} of view.attackers){
      if(!path.length)continue;
      const points=[unit,...path].map(u=>e.gridPoint(u.x,u.y));
      g.beginPath();g.moveTo(points[0].x,points[0].y);
      for(const p of points.slice(1))g.lineTo(p.x,p.y);
      g.setLineDash([3,5]);g.lineWidth=3;g.strokeStyle='#322520c9';g.stroke();
      g.lineWidth=1.5;g.strokeStyle='#ffdb8b';g.stroke();g.setLineDash([]);
    }
    g.restore();
  }
  const button=$('watchToggle');
  if(button)button.onclick=activate;
  return Object.freeze({predict,cargo,refresh,draw});
})();

;// Single-match, read-only debrief. No timestamps or command queues leave the device.
// The open round belongs to the local campaign checkpoint so restoring it discards
// partial orders and their effects, just as the original battle does.
globalThis.CoriumReview=(()=>{
function createFilm(snapshot){
  const clips=new WeakMap();
  function recordClip(s){
    if(!s?.fieldRecord||s.matchMode!=='campaign'||s.viewSide!==0||s.winner!=null||s.pause)return;
    if(!clips.has(s))clips.set(s,new Map());
    const tape=clips.get(s);
    if(!tape.has(s.round))tape.set(s.round,[]);
    const samples=tape.get(s.round),last=samples.at(-1);
    const action=s.phase==='action';
    if(samples.length>=32||last?.phase===s.phase&&s.elapsed-last.t<(action?.48:6))return;
    if(last?.t===s.elapsed)return;
    samples.push({t:s.elapsed,phase:s.phase,frame:snapshot(s)});
  }
  function roll(s,n){return clips.get(s)?.get(n)||[]}
  return {recordClip,roll};
}
function replayController({panel,q,board,range,pause,draw,resetView,format}){
  const button=q('.rrMoment'),bar=q('.rrSeek'),slider=q('.rrSeek input'),time=q('.rrSeek time');
  let frames=[],id=null,i=-1,round;
  const stats=q('.rrState250');
  function metric(key,a,b,max){
    const parts=[];
    for(const side of [0,1]){
      const value=side?b:a;
      const cell=document.createElement('span');
      cell.textContent=format(value);
      if(max>0)cell.style.setProperty('--meter',Math.max(0,Math.min(100,100*value/max))+'%');
      parts.push(cell);
    }
    const row=document.createElement('div'),title=document.createElement('strong');
    title.textContent=key;row.append(parts[0],title,parts[1]);stats.append(row);
  }
  function stop(){
    clearInterval(id);id=null;
    button.textContent='▶ 장면';button.setAttribute('aria-pressed','false');
  }
  function paint(k){
    i=Math.max(0,Math.min(k,frames.length-1));
    const {t,phase,frame}=frames[i];
    slider.value=i;
    time.textContent=(phase==='action'?'교전':phase==='end'?'종료':'명령')+' '+(t-frames[0].t).toFixed(1)+'초';
    slider.setAttribute('aria-valuetext',time.textContent);
    q('.rrGrid').replaceChildren();
    board(frame,frame);
    q('.rrKey').lastChild.textContent='◆ 광산 · 기록 시점';
    q('.rrTitle').textContent='R'+String(round).padStart(2,'0')+' · 전장 재생';
    stats.replaceChildren();
    const count=(list,key)=>[0,1].map(side=>list.filter(a=>a[key]===side).length);
    metric('캐리어 체력',...frame.hull,Math.max(1,...frames[0].frame.hull));
    metric('보유 코리움',...frame.ore,Math.max(1,...frame.ore));
    metric('출격 엘리트',...count(frame.people,1));
    metric('운반 중',...count(frame.crew.filter(a=>a[2]),0));
    q('.rrGoal').textContent=frame.goal||'';
    panel.dataset.scene='on';
    bar.hidden=false;
  }
  button.onclick=()=>{
    if(id!==null){stop();return}
    if(!frames.length)return;
    pause();resetView();
    button.textContent='Ⅱ 정지';button.setAttribute('aria-pressed','true');
    paint(i<0||i>=frames.length-1?0:i);
    id=setInterval(()=>{
      if(!panel.open||document.hidden||!panel.isConnected){stop();return}
      paint(i+1);
      if(i>=frames.length-1)stop();
    },330);
  };
  slider.oninput=()=>{stop();paint(+slider.value)};
  slider.onkeydown=e=>e.stopPropagation();
  const visibility=()=>{if(document.hidden)stop()};
  document.addEventListener('visibilitychange',visibility);
  panel.addEventListener('close',()=>{
    stop();document.removeEventListener('visibilitychange',visibility);
  },{once:true});
  panel.addEventListener('click',e=>{
    if(button.contains(e.target)||bar.contains(e.target))return;
    stop();
    if(panel.dataset.scene==='on'&&e.target.closest('.rrGraph'))draw(+range.value-1);
  },true);
  return (samples,r)=>{
    stop();i=-1;round=r.round;bar.hidden=true;delete panel.dataset.scene;
    frames=samples.length?[...samples,{t:Math.max(r.stamp||0,samples.at(-1).t),phase:'end',frame:r.after}]:[];
    button.hidden=!frames.length;slider.max=String(Math.max(0,frames.length-1));
  };
}
  const {recordClip,roll}=createFilm(frame);
  const fmt=n=>Math.round(n).toLocaleString('ko-KR');
  const tag=n=>'R'+String(n).padStart(2,'0');
  const cell=p=>Math.round(p.y)*fieldSize()+Math.round(p.x);
  function frame(s){
    const vector=a=>[0,1].map(i=>Math.round(a?.[i]||0));
    return {
      costs:(s.spending250||[[0,0,0,0],[0,0,0,0]]).map(a=>a.slice()),
      goal:s.missionStats?CampaignMissions.counter(s)?.text:null,
      ore:vector(s.corium),hull:vector(s.carrierHP),rich:vector(s.richDeposits),
      deposit:vector(s.deposits),cost:vector(s.coriumSpent),loot:vector(s.plundered),
      docks:s.site.slice(),rocks:s.obstacles.map(([x,y])=>y*fieldSize(s)+x),
      people:s.captains.filter(u=>u.live).map(u=>[u.id,u.side,cell(u),Math.ceil(u.curhp),Math.ceil(u.hp),u.deployment]),
      crew:s.troops.filter(t=>t.hp>0).map(t=>[t.side,cell(t),+!!t.carry]),
      lost:[0,1].map(i=>s.captains.filter(u=>!u.live&&u.side===i&&u.curhp<=0).length)
    };
  }
  function init(s){
    if(s.matchMode!=='campaign'||s.viewSide!==0||globalThis.CORIUM_SKILL_PREVIEW)return;
    s.fieldRecord={base:frame(s),rounds:[],fire:[0,0],breaches:[0,0]};
  }
  function shot(s,side,damage){
    const log=s?.fieldRecord;
    if(!log||!damage)return;
    log.fire[side]+=damage;
    log.breaches[side]++;
  }
  function record(s){
    const log=s.fieldRecord;
    if(!log||log.rounds.length>=CFG.roundLimit||log.rounds.at(-1)?.round>=s.round)return;
    const after=frame(s),before=log.rounds.at(-1)?.after||log.base;
    const delta=k=>[0,1].map(i=>after[k][i]-before[k][i]);
    const shift=delta('ore'),lost=delta('lost'),rich=delta('rich'),spend=delta('cost');
    const hit=log.fire.map(Math.round),hits=log.breaches.slice();
    const costs=before.costs&&after.costs.map((a,j)=>a.map((v,i)=>v-before.costs[j][i]));
    const crewLoss=log.crewLoss;delete log.crewLoss;
    log.rounds.push({round:s.round,after,stamp:s.elapsed,crewLoss,costs,shift,hit,hits,lost,rich,spend,deposit:delta('deposit'),loot:delta('loot')});
    log.fire=[0,0];log.breaches=[0,0];
  }
  function pivotal(log){
    // Most damage to a carrier takes precedence over the largest ore swing.
    let best=-1,at=0;
    log.rounds.forEach((r,i)=>{
      const hull=Math.max(...r.hit);
      const weight=hull>0?100000+hull:Math.abs(r.shift[0]-r.shift[1]);
      if(weight>best){at=i;best=weight}
    });
    return at;
  }
  function explain(r){
    if(Math.max(...r.hit)>0){
      const side=r.hit[0]>=r.hit[1]?0:1;
      return ['아군','적군'][side]+' 캐리어 '+r.hits[side]+'회 피격 · 피해 '+fmt(r.hit[side]);
    }
    const diff=r.shift[0]-r.shift[1];
    if(diff)return ['아군','적군'][+(diff<0)]+' 코리움 증감 · '+fmt(Math.abs(diff))+' 우세';
    if(r.lost.some(Boolean))return '엘리트 전사 · 아군 '+r.lost[0]+'기 · 적군 '+r.lost[1]+'기';
    return '두 세력의 코리움 격차 유지';
  }
  // Follow the actual win condition. An earlier salvo can do more damage
  // than the sinking shot, or be incidental to a later ore comeback.
  function turningPoint(s){
    const log=s.fieldRecord,{rounds,base}=log;
    if(s.endReason==='carrier-destroyed'){
      const i=rounds.length-1,r=rounds[i],side=1-s.winner;
      if(r.after.hull[side]===0)return {i,label:'격침',graph:'hull',
        text:['아군','적군'][side]+' 캐리어 격침 · 선체 피해 '+fmt(r.hit[side])};
    }
    if((s.endReason==='ore-goal'||s.endReason==='round-score')&&[0,1].includes(s.winner)){
      const lead=frame=>frame.ore[s.winner]-frame.ore[1-s.winner];
      for(let i=rounds.length-1;i>=0;i--){
        const after=lead(rounds[i].after),before=lead(i?rounds[i-1].after:base);
        if(after>0&&before<=0)return {i,label:before<0?'역전':'선두',graph:'ore',
          text:['아군','적군'][s.winner]+' 코리움 '+(before<0?'역전':'선두')+' · '+fmt(after)+' 우세'};
      }
    }
    const i=pivotal(log),hull=rounds[i].hit.some(Boolean);
    return {i,label:hull?'최대 피격':'최대 변동',graph:hull?'hull':'ore',text:explain(rounds[i])};
  }
  const make=(parent,name,cls,text)=>{
    const el=document.createElement(name);
    if(cls)el.className=cls;
    if(text!=null)el.textContent=text;
    parent.append(el);return el;
  };
  const signed=n=>n>0?'+'+fmt(n):fmt(n);
  function bind(pane,s){
    const log=s?.fieldRecord;
    if(!log?.rounds.length||s.winner===null||pane.querySelector('#viewRounds'))return;
    const host=pane.querySelector('.reportSwitch');
    if(!host)return;
    const turning=turningPoint(s),peak=log.rounds[turning.i];
    const btn=make(host,'button','viewRounds',tag(peak.round)+' 복기 ›');
    btn.type='button';btn.id='viewRounds';btn.setAttribute('aria-haspopup','dialog');
    btn.title=turning.text;
    btn.setAttribute('aria-label','전투 복기 · '+tag(peak.round)+' · '+btn.title);
    host.insertBefore(btn,host.querySelector('div'));
    btn.onclick=()=>open(s);
    const note=pane.querySelector('.reportNote');
    if(note){
      const jump=make(note,'button','roundHighlight');
      jump.type='button';jump.setAttribute('aria-haspopup','dialog');
      make(jump,'b','',tag(peak.round));
      make(jump,'span','',btn.title+' ›');
      jump.onclick=btn.onclick;
    }
  }
  function open(s){
    if(s!==state||s.winner===null||!s.fieldRecord?.rounds.length||document.querySelector('.roundReview'))return;
    const log=s.fieldRecord,rounds=log.rounds,turning=turningPoint(s),peak=turning.i,last=rounds.length-1;
    const panel=make(document.body,'dialog','roundReview');
    panel.setAttribute('aria-label','전투 복기');
    panel.innerHTML=`<header><b>전투 복기</b><span class="rrLocation"></span><span class="rrGoal"></span><button type="button" class="rrBack" aria-label="전투 복기 닫기">닫기 <span aria-hidden="true">×</span></button></header>
    <div class="rrMain"><section class="rrMap">
      <div class="rrGrid" role="group" aria-label="전장 배치"></div>
      <div class="rrKey"><b>아군</b><b>적군</b>◆ 광산 · 선은 시작·끝 요약</div>
    </section>
    <section class="rrData">
      <div class="rrHead"><b class="rrTitle" aria-live="polite"></b><button class="rrMoment" type="button" aria-label="선택한 라운드 장면 재생 또는 일시 정지" hidden>▶ 장면</button><button type="button" class="rrFocus"></button></div>
      <button type="button" class="rrGraph"><svg viewBox="0 0 500 60" preserveAspectRatio="none" aria-hidden="true"></svg><span></span></button>
      <div class="rrSeek" hidden><time></time><input type="range" aria-label="라운드 안에서 장면 이동" step="1" min="0"></div>
      <div class="rrState250"></div><div class="rrScroll" tabindex="0"><table aria-label="라운드별 양측 결산"><tbody></tbody></table>
      <div class="rrInfo"></div></div>
    </section></div>
    <footer><button type="button" class="rrPlay" aria-pressed="false">▶ 재생</button><button type="button" data-step="-1" aria-label="이전 라운드">‹</button><b class="rrRound"></b>
      <input type="range" step="1" min="1" aria-label="라운드 이동">
      <button type="button" data-step="1" aria-label="다음 라운드">›</button>
      <button type="button" class="rrCompare" aria-pressed="false">시작 배치</button></footer>`;
    const q=sel=>panel.querySelector(sel);
    const replay=$('retryStage')||$('againAI');
    const canRepeat=()=>s.winner===0&&!s.rival&&s.matchMode==='campaign'&&s.stageId&&
      menu==='result'&&s.teams[0]===prefFaction&&accessStage(s.stageId)&&canLaunch();
    if(replay||canRepeat()){
      const retry=make(q('footer'),'button','rrRetry',s.rival?'다시 대전':'재도전');
      retry.type='button';
      retry.onclick=()=>{
        if(s!==state||!panel.open)return;
        if(replay?.isConnected&&!replay.disabled){panel.close();replay.click()}
        else if(canRepeat()){panel.close();stage=s.stageId;launchCampaign()}
      };
    }
    const grid=q('.rrGrid'),range=q('footer input'),graph=q('.rrGraph svg'),focus=q('.rrFocus'),compare=q('.rrCompare');
    const prev=q('[data-step="-1"]'),next=q('[data-step="1"]');
    let pos=peak,opening=false,watching=null;
    q('.rrLocation').textContent=(s.rival?'AI 대전':missionTitle(s.stageId))+' · '+rounds.length+'라운드';
    range.max=String(rounds.length);
    const history=[log.base,...rounds.map(r=>r.after)];
    const chart=q('.rrGraph'),auto=q('.rrPlay');
    let graphKey=turning.graph,timer=null;
    focus.textContent=turning.label+' '+tag(rounds[peak].round);
    function graphSeries(key){
      graphKey=key;
      graph.replaceChildren();
      const max=Math.max(1,...history.flatMap(row=>row[graphKey]));
      for(const side of [0,1]){
        const path=document.createElementNS('http://www.w3.org/2000/svg','polyline');
        path.setAttribute('points',history.map((f,i)=>(500*i/rounds.length)+','+(56-52*f[graphKey][side]/max)).join(' '));
        path.setAttribute('fill','none');path.setAttribute('stroke',side?'#ffac8a':'#7de6df');
        path.setAttribute('stroke-width','2');path.setAttribute('vector-effect','non-scaling-stroke');
        if(side)path.setAttribute('stroke-dasharray','4 3');
        graph.append(path);
      }
      const current=graphKey==='hull'?'캐리어 체력':'보유 코리움';
      q('.rrGraph span').textContent=current+' ⇄';
      chart.setAttribute('aria-label',current+' 추이 · '+(graphKey==='hull'?'보유 코리움':'캐리어 체력')+'으로 전환');
    }
    graphSeries(graphKey);
    chart.onclick=()=>graphSeries(graphKey==='hull'?'ore':'hull');
    function pause(){
      clearInterval(timer);timer=null;
      auto.textContent='▶ 재생';
      auto.setAttribute('aria-pressed','false');
    }
    function pauseHidden(){if(document.hidden)pause()}
    document.addEventListener('visibilitychange',pauseHidden);
    auto.onclick=()=>{
      if(timer!==null){pause();return}
      // Show each recorded boundary, never interpolate an unobserved route.
      if(pos===last&&!opening)pos=0;
      opening=true;draw(pos);
      auto.textContent='Ⅱ 정지';
      auto.setAttribute('aria-pressed','true');
      timer=setInterval(()=>{
        if(!panel.open||state!==s||document.hidden){pause();return}
        const advance=opening?0:1;
        opening=false;draw(pos+advance);
        if(pos===last)pause();
      },1200);
    };
    panel.addEventListener('click',e=>{if(!auto.contains(e.target)&&!chart.contains(e.target))pause()},true);
    function board(show,from){
      const n=fieldSize(s),cells=Array.from({length:n*n},()=>make(grid,'div','rrTile'));
      grid.style.gridTemplate='repeat('+n+',minmax(0,1fr)) / repeat('+n+',minmax(0,1fr))';
      const square=k=>cells[k];
      for(const i of [0,1])for(const p of border(show.docks[i]))square(cell(p)).dataset.port=i;
      for(const rock of show.rocks)if(square(rock))square(rock).classList.add('rrRock');
      for(const [i,[x,y]] of s.mines.entries())make(square(y*n+x),'i','rrMine',i+1);
      for(const [side,where,loaded] of show.crew){
        if(!square(where))continue;
        const worker=make(square(where),'span','rrWorker');worker.dataset.side=side;
        if(loaded)worker.classList.add('loaded');
      }
      const lineLayer=document.createElementNS(graph.namespaceURI,'svg');
      lineLayer.setAttribute('viewBox','0 0 '+(10*n)+' '+(10*n));grid.append(lineLayer);
      for(const [id,side,at,hp,total,token] of show.people){
        if(!square(at))continue;
        const before=!opening&&from.people.find(u=>u[5]===token&&u[0]===id&&u[1]===side);
        if(before&&before[2]!==at){
          const line=document.createElementNS(graph.namespaceURI,'line');
          for(const [k,point] of [[before[2],1],[at,2]]){
            line.setAttribute('x'+point,k%n*10+5);line.setAttribute('y'+point,Math.floor(k/n)*10+5);
          }
          line.setAttribute('stroke',side?'#ffad8e':'#9ffff2');line.setAttribute('stroke-width','.72');
          if(side)line.setAttribute('stroke-dasharray','1.5 1');
          lineLayer.append(line);
        }
        const u=unitById(id);
        if(!u)continue;
        const button=make(square(at),'button','rrPerson');
        button.type='button';button.dataset.side=side;
        const label=(side?'적군 ':'아군 ')+u.name+' · '+u.role+' · HP '+hp+' / '+total;
        button.title=label;button.setAttribute('aria-label',label);
        button.setAttribute('aria-pressed',String(watching===token));
        const pic=make(button,'img');pic.alt='';pic.src=PortraitArt.url(id);
        const gauge=make(button,'span');gauge.style.width=Math.min(100,100*hp/Math.max(1,total))+'%';
        button.onclick=()=>{
          watching=token;
          grid.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
          q('.rrInfo').textContent=label;q('.rrScroll').scrollTop=q('.rrScroll').scrollHeight;
        };
        if(watching===token)q('.rrInfo').textContent=label;
      }
    }
    const clip=replayController({panel,q,board,range,pause,draw,format:fmt,resetView(){
      if(opening){opening=false;draw(pos)}
    }});
    function draw(n){
      pos=Math.max(0,Math.min(last,n));const r=rounds[pos];
      clip(roll(s,r.round),r);
      const from=history[pos],show=opening?from:r.after;
      range.value=String(pos+1);range.disabled=!last;
      range.setAttribute('aria-valuetext',r.round+'라운드');
      prev.disabled=!pos;next.disabled=pos===last;
      q('.rrRound').textContent=tag(r.round)+' / '+rounds.length;
      q('.rrTitle').textContent=opening?tag(r.round)+' · 명령 전 배치':pos===peak?turning.text:explain(r);
      q('.rrGoal').textContent=show.goal||'';
      q('.rrGraph').style.setProperty('--time',100*(pos+(opening?0:1))/rounds.length+'%');
      focus.setAttribute('aria-pressed',String(pos===peak&&!opening));
      compare.textContent=opening?'종료 배치':'시작 배치';
      compare.setAttribute('aria-pressed',String(opening));
      q('.rrKey').lastChild.textContent=opening?'◆ 광산 · 시작 배치':'◆ 광산 · 선은 시작·끝 요약';
      const tbody=q('tbody');tbody.replaceChildren();
      function metric(name,values,key=false){
        const tr=make(tbody,'tr',key?'rrBold':'');
        make(tr,'td','',values[0]);make(tr,'th','',name).scope='row';make(tr,'td','',values[1]);
      }
      const summary=(key,values)=>show[key].map((v,i)=>fmt(v)+' ('+signed(values[i])+')');
      if(opening){
        metric('시작 코리움',show.ore.map(fmt),true);
        metric('시작 체력',show.hull.map(fmt));
        metric('출격 중',show.docks.map((_,side)=>show.people.filter(u=>u[1]===side).length+'기'));
        metric('운반 중',show.docks.map((_,side)=>show.crew.filter(t=>t[0]===side&&t[2]).length+'기'));
      }else{
        metric('보유 코리움',summary('ore',r.shift),true);
        metric('입고 / 중앙',r.deposit.map((v,i)=>fmt(v)+' / '+fmt(r.rich[i])));
        metric('지출',r.spend.map(fmt));
        if(r.loot.some(Boolean))metric('약탈',r.loot.map(fmt));
        metric('선체 / 피해',r.after.hull.map((v,i)=>fmt(v)+' / '+fmt(r.hit[i])),true);
        metric('전사',r.lost.map(v=>v+'기'));
        if(r.crewLoss)metric('분대 / 화물 손실',r.crewLoss.map(([n,t])=>n+'기 / '+fmt(t)));
        if(r.costs)for(const [k,title] of ['분대 생산','엘리트 출격','손패 교체','분대 강화'].entries()){
          if(r.costs.some(row=>row[k]))metric(title,r.costs.map(row=>fmt(row[k])));
        }
      }
      q('.rrInfo').textContent=show.people.length?'초상 탭 · 남은 체력 확인':'생존 엘리트 없음';
      grid.replaceChildren();board(show,from);
    }
    q('.rrBack').onclick=()=>panel.close();
    prev.onclick=()=>draw(pos-1);next.onclick=()=>draw(pos+1);
    focus.onclick=()=>{opening=false;draw(peak)};
    range.oninput=()=>{pause();draw(+range.value-1)};
    compare.onclick=()=>{opening=!opening;draw(pos)};
    panel.onkeydown=e=>{e.stopPropagation();if(e.target===range)return;
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();pause();draw(pos+(e.key==='ArrowLeft'?-1:1))}};
    panel.onclose=()=>{pause();document.removeEventListener('visibilitychange',pauseHidden);panel.remove();$('viewRounds')?.focus({preventScroll:true})};
    draw(pos);panel.showModal();q('.rrBack').focus({preventScroll:true});
  }
  return Object.freeze({init,record,shot,pivotal,turningPoint,explain,bind,recordClip});
})();

;// Resolve the choice against storage inside the same lock as campaign rewards.
// Only a successful write reloads the selected faction and its active preset.
const AcademyReward=(()=>{
  const identity={
    union:['#79d8ff','협동 · 전선 유지'],
    black_comet:['#ff9570','약탈 · 수송 저지'],
    astra:['#9be8ae','공명 · 생존 지원'],
    monarch:['#ffe2a0','계승 · 기동전']
  };
  async function receive(faction){
    const name=activeProfile,owner=profileData,epoch=owner.rewardBook.epoch;
    if(!name||!inAcademy())return false;
    await waitForProfileWrites(name);
    if(name!==activeProfile||owner!==profileData)return false;
    const ok=await profileWrite(name,data=>{
      if(name!==activeProfile||owner!==profileData||data.rewardBook.epoch!==epoch)return false;
      const book=TrainingLedger.clean(data.rewardBook.training);
      const result=TrainingLedger.commission(data,book,faction);
      if(!result)return false;
      data.rewardBook.training=book;
      return {data,result,reload:true};
    });
    if(!ok||name!==activeProfile||inAcademy())return false;
    globalThis.dispatchEvent(new Event('corium-training-saved'));
    showMenu('home');
    toast(FactionRegistry.get(prefFaction).n+' · 엘리트 5기 합류');
    return true;
  }
  function mount(root){
    const owner=profileData;
    let choice,busy=false;
    root.innerHTML=`<section class="commission" aria-label="훈련 수료 보상">
      <header><strong>훈련 수료</strong><h2>첫 세력 선택</h2><span>기본 엘리트 5기</span></header>
      <div class="companies" role="group" aria-label="세력 선택">${FactionRegistry.active().map(({id,n})=>{
        const [color,desc]=identity[id];
        return `<button type="button" aria-pressed="false" data-company="${id}" style="--team:${color}">
          <strong>${n}</strong><small>${desc}</small>
          ${CampaignRewards.starters[id].map(k=>`<span><img alt="" src="${PortraitArt.url(k)}"><b>${unitById(k).name}</b></span>`).join('')}
          </button>`;
      }).join('')}</div>
      <footer><span role="status">확정 후 변경 불가</span><button type="button" data-enlist disabled>세력 확정</button></footer>
    </section>`;
    const buttons=root.querySelectorAll('[data-company]'),accept=root.querySelector('[data-enlist]');
    for(const b of buttons)b.onclick=()=>{
      if(busy)return;
      choice=b.dataset.company;
      for(const item of buttons)item.setAttribute('aria-pressed',String(b===item));
      accept.disabled=false;accept.textContent=FactionRegistry.get(choice).n+' · 5기 받기';
    };
    accept.onclick=async()=>{
      if(!choice||busy||owner!==profileData)return;
      busy=true;accept.disabled=true;
      if(!await receive(choice).catch(()=>false)&&accept.isConnected){
        busy=false;accept.disabled=false;
        root.querySelector('[role=status]').textContent='저장 실패 · 재시도';
      }
    };
  }
  return {mount};
})();

;
// Client-side only. No executable input, constructors or dynamic property
// assignment from the wire. Allocate first, then resolve forward references.
globalThis.FriendCodec=Object.freeze({
  decode(snapshot){
    const fail=()=>{throw new TypeError('Invalid friendly battle snapshot')};
    if(snapshot?.v!==1||!Array.isArray(snapshot.nodes)||snapshot.nodes[0]?.[0]!=='o')fail();
    const rows=snapshot.nodes;
    const nodes=rows.map(([kind])=>{
      switch(kind){
        case 'o':return {};
        case 'm':return new Map();
        case 's':return new Set();
        case 'a':return [];
        default:fail();
      }
    });
    function read(value){
      if(value===null||typeof value!=='object')return value;
      if(!Array.isArray(value)||value.length!==1)fail();
      const ref=value[0];
      switch(ref){
        case 'u':return undefined;
        case 'nan':return NaN;
        case 'inf':return Infinity;
        case '-inf':return -Infinity;
      }
      if(!Number.isInteger(ref)||ref<0||ref>=nodes.length)fail();
      return nodes[ref];
    }
    rows.forEach(([kind,data],i)=>{
      const target=nodes[i];
      if(kind==='o'){
        for(const [key,val] of Object.entries(data)){
          Object.defineProperty(target,key,{value:read(val),writable:true,enumerable:true,configurable:true});
        }
      }else if(kind==='m'){
        for(const [a,b] of data)target.set(read(a),read(b));
      }else if(kind==='s'){
        for(const item of data)target.add(read(item));
      }else{
        for(const item of data)target.push(read(item));
      }
    });
    return nodes[0];
  }
});

;
// Private draft for this lobby only. Never write the campaign deck, growth,
// preset or captain. The other seat contributes only its public ready state.
globalThis.CoriumLobby=(()=>{
  let root,draft,busy,editor,last='',notice='',fault=false;
  const mine=team=>{
    const ids=profileData.owned?.[team]||[];
    return FactionRegistry.roster(team).filter(u=>ids.includes(u.id));
  };
  const room=()=>FriendLink.room();
  const online=()=>!!FriendLink.available();
  const token=id=>EliteGrowth.status(profileData,id);
  const active=()=>!!root?.isConnected;
  const participant=r=>r?.seat===0||r?.seat===1;
  const locked=r=>!!(busy||FriendLink.waiting()||r&&(r.status!=='lobby'||participant(r)&&r.ready[r.seat]));
  const enabled=ok=>ok?'':' disabled';
  const ruleName=rule=>rule==='equal'?'기본 토큰':'내 토큰';
  // The operator's sandbox must never supply a squad to a network match.
  const normal=()=>typeof practiceSquads!=='undefined'&&practiceSquads.get(profileData)?.normal;
  const presets=[1,2,3],names=['알파','베타','오메가'];
  function roster(team,n){
    const base=normal(),owned=mine(team).map(u=>u.id);
    const list=base?(team===base.faction&&n===base.activePreset?base.deck:base.presets?.[team+'|'+n]):presetDeck(team,n);
    const initial=base&&n===1?[...(CampaignRewards.starters[team]||[]),...owned]:[];
    return [...new Set(list??initial)].filter(id=>owned.includes(id)).slice(0,DECK_SIZE);
  }
  function selectTeam(team,slot){
    const base=normal(),selected=team===(base?.faction||prefFaction)?base?.activePreset||activePreset:1;
    const chosen=slot||draft.slots[team]||selected;
    const n=slot||draft.slots[team]||roster(team,chosen).length?chosen:
      presets.find(i=>roster(team,i).length===DECK_SIZE)||chosen;
    draft.faction=team;
    draft.slot=draft.slots[team]=n;
    draft.ids=roster(team,n);
    draft.captain=draft.ids[0];
    draft.edited=false;
  }
  function init(){
    const teams=FactionRegistry.active().map(f=>f.id),preferred=normal()?.faction||prefFaction;
    draft={owner:profileData,profile:activeProfile,stage:Number.isInteger(stage)&&stage>=1&&stage<=SEASON_COUNT?stage:1,
      rule:'owned',bestOf:1,teams,slots:{},input:''};
    selectTeam(mine(preferred).length>=DECK_SIZE?preferred:teams.find(t=>mine(t).length>=DECK_SIZE)||preferred);
    notice='';fault=false;busy=null;
  }
  function readCode(value){
    let s=value.trim();
    if(s.includes('#friend=')){
      try{s=decodeURIComponent(s.split('#friend=').pop()).trim()}catch{return ''}
    }
    if(/^[a-zA-Z0-9_-]{16}$/.test(s))return s;
    // Accept full-width letters and copied typographic separators from phones.
    const code=s.replace(/[Ａ-Ｚａ-ｚ０-９]/g,c=>String.fromCharCode(c.charCodeAt(0)-0xfee0))
      .replace(/[-\s‐‑–—－\u200b]/g,'');
    return /^[A-HJKMNP-Z2-9]{8}$/i.test(code)?code.toUpperCase():'';
  }
  function syncInput(input,commit){
    const code=readCode(input.value);
    if(code&&commit)input.value=code;
    draft.input=input.value;
    input.removeAttribute('aria-invalid');
    input.closest('.flJoin').classList.toggle('complete',!!code);
  }
  function enter(){
    if(!active()||!online()||busy||room()||FriendLink.code()||!valid())return;
    const input=root.querySelector('[data-code]');
    if(!input)return;
    const code=readCode(input.value);
    if(!code){
      message('8자리 코드를 확인하세요',true);
      input.setAttribute('aria-invalid','true');
      input.focus();input.select();return;
    }
    input.blur();
    return send('join',code);
  }
  function message(text,bad=false){
    notice=String(text||'');fault=bad;
    const status=active()&&root.querySelector('.flNotice');
    if(!status)return;
    status.textContent=notice||status.dataset.hint;
    status.classList.toggle('problem',bad);
  }
  function valid(){
    const ids=mine(draft.faction).map(u=>u.id);
    return draft.ids.length===DECK_SIZE&&new Set(draft.ids).size===DECK_SIZE&&
      draft.ids.includes(draft.captain)&&draft.ids.every(id=>ids.includes(id));
  }
  function face(u,rule,rarity=token(u.id).rarity){
    return `<img src="${PortraitArt.url(u.id)}" draggable="false" alt="">
      <b>${u.name}</b><small>${rule==='equal'?'기본 토큰':rarity}</small>`;
  }
  function dismiss(){
    if(!editor)return;
    editor.close();editor.remove();editor=null;
  }
  function choose(index){
    if(locked(room())||!Number.isInteger(index)||index<0||index>draft.ids.length||index>=DECK_SIZE)return;
    dismiss();
    const previous=draft.ids[index],adding=!previous,captain=adding?!draft.ids.length:previous===draft.captain;
    const unit=previous&&unitById(previous);
    const reserves=mine(draft.faction).filter(u=>!draft.ids.includes(u.id));
    const dialog=document.createElement('dialog');
    editor=dialog;dialog.className='flChooser';dialog.setAttribute('aria-label',adding?'친선전 대원 추가':'친선전 대원 교체');
    const title=adding?(captain?'캡틴 선택':'대원 추가'):`${unit.name} · ${unit.role}`;
    dialog.innerHTML=`<header><strong>${title}</strong>
      ${adding?'':`<button type="button" data-lead${enabled(!captain)}>${captain?'현재 캡틴':'캡틴 지정'}</button>`}
      <button type="button" data-close aria-label="닫기">닫기</button></header>
      <p>${!reserves.length?'예비 대원 없음':adding?'이번 친선전에만 적용':'교체할 대원을 고르세요'+(captain?' · 캡틴도 바뀝니다':'')}</p>
      <div>${reserves.map(u=>`<button type="button" class="flUnit" data-reserve="${u.id}">${face(u,draft.rule)}<span>${u.role}</span></button>`).join('')}</div>`;
    dialog.onclose=()=>{dialog.remove();if(editor===dialog)editor=null};
    dialog.onclick=e=>{
      const b=e.target.closest('button');
      if(!b||b.disabled||dialog!==editor)return;
      if(b.hasAttribute('data-close')||!active()||locked(room()))return dismiss();
      if(!adding&&b.hasAttribute('data-lead'))draft.captain=previous;
      else if(reserves.some(u=>u.id===b.dataset.reserve)){
        draft.ids[index]=b.dataset.reserve;
        if(captain)draft.captain=b.dataset.reserve;
      }
      draft.edited=true;dismiss();message('');refresh();
      root.querySelector('[data-seat="'+index+'"]')?.focus({preventScroll:true});
    };
    document.body.append(dialog);dialog.showModal();
  }
  async function copyInvite(codeOnly=false){
    const r=room();
    if(!participant(r)||!r.code)return;
    const url=codeOnly?r.code:location.origin+location.pathname+'#friend='+encodeURIComponent(r.code);
    try{
      await navigator.clipboard.writeText(url);
      if(active()&&room()?.code===r.code)message(codeOnly?'코드 복사됨':'링크 복사됨');
    }catch{
      if(!active()||room()?.code!==r.code)return;
      const input=root.querySelector('.flLink');
      if(!input)return;
      input.value=url;input.hidden=false;input.focus();input.select();
      input.onblur=()=>{input.hidden=true};
      message('선택한 내용을 복사하세요');
    }
  }
  async function send(method,value){
    if(busy||!active())return;
    const token={method};busy=token;
    message('');refresh();
    try{
      await FriendLink[method](value);
    }catch{
      if(busy===token&&!fault&&!FriendLink.waiting())message('연결 실패 · 다시 시도',true);
    }finally{
      if(busy===token){busy=null;refresh()}
    }
  }
  function act(e){
    const b=e.target.closest('button');
    if(!active()||!b||b.disabled||!root.contains(b))return;
    const r=room(),a=b.dataset;
    if('cancel' in a&&FriendLink.starting()){
      busy=null;FriendLink.cancelStart();message('연결 취소');return;
    }
    if(busy)return;
    if('copyCode' in a)return copyInvite(true);
    if('copy' in a)return copyInvite();
    if('preset' in a&&!locked(r)&&presets.includes(+a.preset)){
      selectTeam(draft.faction,+a.preset);message('');return refresh();
    }
    if('join' in a&&!r)return enter();
    if('leave' in a)return send('leave');
    if('add' in a)return choose(draft.ids.length);
    if('seat' in a)return choose(+a.seat);
    if(!online())return;
    if('create' in a&&!r&&valid())return send('create',{stage:draft.stage,rule:draft.rule,bestOf:draft.bestOf});
    if('join' in a&&r?.seat===null&&r.status==='lobby'&&!r.occupied[1]&&valid())return send('join',r.code);
    if(!participant(r)||r.status!=='lobby')return;
    if('unready' in a&&r.ready[r.seat])return send('unready');
    if('ready' in a&&!r.ready[r.seat]&&valid()){
      // Submit owned levels. The server applies the accepted room rule to both
      // players; only a private display copy is kept while this seat is ready.
      const squad=draft.ids.map(id=>({id,level:token(id).level}));
      draft.submitted=Object.fromEntries(squad.map(({id})=>[id,token(id).rarity]));
      return send('ready',{faction:draft.faction,squad,captain:draft.captain});
    }
  }
  function change(e){
    const node=e.target,r=room();
    if(!active()||busy||!root.contains(node))return;
    if(node.matches('[data-faction]')&&!locked(r)&&draft.teams.includes(node.value)){
      selectTeam(node.value);message('');return refresh();
    }
    if(r&&(r.seat!==0||r.status!=='lobby'))return;
    const settings={stage:draft.stage,rule:draft.rule,bestOf:draft.bestOf};
    if(node.matches('[data-rule]'))settings.rule=node.value==='equal'?'equal':'owned';
    else if(node.matches('[data-format]'))settings.bestOf=node.value==='3'?3:1;
    else if(node.matches('[data-stage-id]'))settings.stage=+node.value;
    else return;
    if(!Number.isInteger(settings.stage)||settings.stage<1||settings.stage>SEASON_COUNT)return;
    if(r)return send('rules',settings);
    Object.assign(draft,settings);message('');refresh();
  }
  function refresh(){
    if(!active()||!activeProfile||!profileData)return;
    if(!draft||draft.owner!==profileData||draft.profile!==activeProfile)init();
    const r=room(),starting=FriendLink.starting(),pending=!r&&!!FriendLink.code(),joined=participant(r),host=!pending&&(!r||r.seat===0),
      open=!r||r.status==='lobby',full=!!r?.occupied?.[1],confirmed=joined&&r.ready[r.seat],
      reconnecting=FriendLink.waiting(),canEdit=host&&open&&!busy&&!reconnecting,available=online(),disabled=locked(r);
    if(r){
      if(r.code===draft.code&&(r.rule!==draft.rule||r.stage!==draft.stage||(r.bestOf??1)!==draft.bestOf)){
        notice='설정 변경 · 다시 준비';fault=false;
      }
      draft.code=r.code;draft.rule=r.rule;draft.stage=r.stage;draft.bestOf=r.bestOf??1;
    }else if(draft.code&&!pending){init()}
    const {rule,stage:map,faction,ids,captain,teams,bestOf,slot,edited}=draft;
    const counts=presets.map(i=>roster(faction,i).length);
    const rarities=ids.map(id=>confirmed&&draft.submitted?.[id]||token(id).rarity);
    const absent=i=>r?.occupied[i]&&r.connected?.[i]===false;
    const away=joined&&open&&absent(1-r.seat);
    const eligible=valid(),can=available&&!busy&&!reconnecting&&eligible;
    const canFill=mine(faction).length>ids.length;
    // Repeated state broadcasts must not dismiss a local editor, steal focus,
    // or restart image loading when nothing visible has changed.
    const fingerprint=JSON.stringify([r?.code,r?.status,r?.seat,r?.occupied,r?.connected,r?.ready,pending,
      available,!!busy,reconnecting,eligible,canFill,rule,map,faction,slot,counts,edited,ids,captain,rarities,bestOf,starting]);
    if(last===fingerprint)return;
    last=fingerprint;
    dismiss();
    const focused=root.contains(document.activeElement)?document.activeElement.id:'';
    const guest=!!r&&!joined;
    const setup=!r&&!pending&&!starting;
    const status=pending?'초대 확인 중':!r?'친선전':!open?(r.status==='playing'?'대전 중':'대전 종료'):
      guest?(full?'입장 마감':'초대 코드'):host?'방장':'참가자';
    const fair='<span id="flFair">등급별 능력치 차이 없음</span>';
    const seats=r?[0,1].map(i=>`<span data-on="${!!r.ready[i]}">${r.seat===i?'나':i?'참가자':'방장'} · ${absent(i)?'재접속 중':r.ready[i]?'준비 완료':r.occupied[i]?'편성 중':'대기 중'}</span>`).join(fair):'';
    const hint=!available?'서버 연결 확인':away?'상대 복귀 후 다시 준비':!eligible?(canFill?'+ 대원 추가':'보유 대원 5명 필요'):pending?'초대 확인 중':guest&&full?'입장 마감':
      confirmed?'상대 준비 대기':edited?'임시 편성 · 프리셋 선택 시 복원':
      host&&r?.ready?.some(Boolean)?'설정 변경 시 준비 해제':r&&!full?'친구 대기 중':'친선전 보상 없음';
    const cta=(key,label,ok)=>`<button type="button" class="flGo" data-${key}${enabled(ok)}>${label}</button>`;
    const action=reconnecting?cta('restore','재연결 중',false):starting?cta('cancel','연결 취소',true):pending?cta('join','확인 중',false):
      !open?cta('closed',status,false):guest?cta('join','입장',can&&!full):
      away?cta('ready','상대 대기',false):confirmed?cta('unready','준비 취소',available&&!busy):cta('ready','준비 완료',can);
    const code=String(r?.code||'').replace(/[^a-zA-Z0-9_-]/g,'');
    const display=code.length===8?code.slice(0,4)+' '+code.slice(4):code;
    root.innerHTML=`
      <section class="flEntry" aria-label="초대와 입장">
        ${setup?`<button type="button" class="flGo flMake" data-create${enabled(can)}>
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v18M3 12h18"/></svg>코드 생성</button>
          <div class="flOr">또는</div>
          <label for="flCode">코드 입력</label>
          <div class="flJoin"><input id="flCode" data-code type="text" maxlength="160" placeholder="8자리 코드" aria-describedby="flStatus"
            autocapitalize="characters" enterkeyhint="go" spellcheck="false" autocomplete="off" autocorrect="off"${enabled(!busy)}>
            <button type="button" data-join${enabled(can)}>입장</button></div>`:
        `<div class="flTitle"><b>${status}</b><span>${r?r.occupied.filter(Boolean).length+' / 2':''}</span></div>
          ${code?`<strong class="flCode" data-room-code data-long="${code.length>8}">${display}</strong>`:''}
          ${joined&&open?`<div class="flCopies"><button type="button" data-copy-code>코드 복사</button><button type="button" data-copy>링크 복사</button></div>`:''}
          <input hidden class="flLink" type="text" readonly aria-label="초대 복사">
          <div class="flActions">${!starting&&(r||pending)?'<button type="button" data-leave'+enabled(!busy)+'>나가기</button>':''}${action}</div>`}
        <div id="flStatus" class="flNotice" role="status"></div>
      </section>
      <section class="flSquad" aria-label="내 편성">
        <header><select id="flTeam" data-faction aria-label="세력 선택"${enabled(!disabled)}>
          ${teams.map(t=>`<option value="${t}"${t===faction?' selected':''}>${FactionRegistry.get(t).n} · ${mine(t).length}</option>`).join('')}
        </select><div class="flPresets" role="group" aria-label="저장된 편성">${presets.map((n,i)=>`<button type="button" id="flSlot${n}" data-preset="${n}" aria-pressed="${n===slot&&!edited}" data-empty="${!counts[i]}"${enabled(!disabled)}>${names[i]}</button>`).join('')}</div></header>
        <div class="flLine">${Array.from({length:DECK_SIZE},(_,i)=>ids[i]?`<button type="button" id="flUnit${i}" class="flUnit" data-seat="${i}" aria-haspopup="dialog"${enabled(!disabled)}>
          ${ids[i]===captain?'<em>캡틴</em>':''}${face(unitById(ids[i]),rule,rarities[i])}</button>`:`<button type="button" data-add class="flEmpty" aria-label="대원 추가" aria-haspopup="dialog"${enabled(!disabled&&canFill)}>+</button>`).join('')}</div>
        <div class="flSeats">${seats||`<span class="flPresetTitle"></span>${fair}<span>${eligible?'캡틴 · 대원 변경':canFill?'임시 편성':'대원 부족'} · ${ids.length}/5</span>`}</div>
        <div class="flSettings" aria-label="대전 설정">
          <select id="flMap" aria-label="전장" data-stage-id${enabled(canEdit)}>
            ${Array.from({length:SEASON_COUNT},(_,i)=>`<option value="${i+1}"${map===i+1?' selected':''}>${missionTitle(i+1)}</option>`).join('')}
          </select>
          <select id="flRule" aria-label="토큰 외형" aria-describedby="flFair" data-rule${enabled(canEdit)}>
            ${['owned','equal'].map(k=>`<option value="${k}"${rule===k?' selected':''}>${ruleName(k)}</option>`).join('')}
          </select>
          <select id="flFormat" aria-label="방식" data-format${enabled(canEdit)}>
            <option value="1"${bestOf===1?' selected':''}>단판</option>
            <option value="3"${bestOf===3?' selected':''}>3판 2선승</option>
          </select>
        </div>
      </section>`;
    const title=root.querySelector('.flPresetTitle'),input=root.querySelector('[data-code]');
    if(title)title.textContent=edited?'임시 편성':profileData.rewardBook?.hangar?.[faction+'|'+slot]?.name||names[slot-1]+' 스쿼드';
    if(input){input.value=draft.input;syncInput(input,false)}
    const statusNode=root.querySelector('.flNotice');
    statusNode.dataset.hint=hint;
    if(reconnecting)statusNode.textContent='자동 복구 중';
    else if(starting)statusNode.textContent=starting===1?'서버 연결 중':'서버 시작 중 · 재시도 '+(starting-1);
    else if(!fault&&busy?.method==='create'&&!r)statusNode.textContent='방 만드는 중';
    else if(!fault&&busy?.method==='join'&&!joined)statusNode.textContent='입장 중';
    else message(notice,fault);
    if(focused)root.querySelector('#'+focused)?.focus({preventScroll:true});
  }
  function mount(pane){
    dismiss();root?.remove();last='';
    if(!busy&&!room()&&activeProfile&&profileData)init();
    else if(!busy&&room()?.status==='lobby'&&draft?.owner===profileData&&!locked(room())&&!draft.edited){
      selectTeam(draft.faction,draft.slot);
    }
    root=document.createElement('section');root.className='friendLobby';
    root.setAttribute('aria-label','친선전 대기실');
    root.addEventListener('click',act);root.addEventListener('change',change);
    root.addEventListener('input',e=>{
      if(!e.target.matches('[data-code]'))return;
      syncInput(e.target,!e.isComposing&&e.target.selectionStart===e.target.value.length);
      if(fault)message('');
    });
    root.addEventListener('keydown',e=>{
      if(e.target.matches('[data-code]')&&e.key==='Enter'&&!e.isComposing){
        e.preventDefault();enter();
      }
    });
    pane.append(root);refresh();
  }
  function error(text){message(text==='만료된 초대'?'코드 오류 또는 만료':text||'친선전 연결 확인',true)}
  return Object.freeze({mount,refresh,error});
})();

;
// Friendly games don't tick the local simulator. Render only contacts and
// releases already visible in this seat's projection. Never replay an order.
function friendEffects(){
  const heard=new Map(),trails=new Map();
  let latest=-Infinity;
  return function present(s,silent=false){
    const now=s.elapsed;
    if(!Number.isFinite(now)||now<latest)return [];
    latest=now;
    for(const [key,at] of heard)if(now-at>.35)heard.delete(key);
    function sound(key,at,kind,point){
      // More than one input can publish the same simulation tick. Mark even
      // silent frames so a reconnect or an unmute can't replay old events.
      if(!Number.isFinite(at)||at>now||now-at>.18||heard.get(key)===at)return;
      heard.set(key,at);
      if(!silent&&!s.pause&&s.winner==null)audio(kind,point);
    }
    const units=s.captains||[];
    // The renderer caches the original muzzle on the shot object. Preserve
    // it across replacement snapshots, even if the shooter has since fallen.
    for(const [key,shot] of trails){
      shot.life=shot.duration-(now-shot.friendAt);
      if(shot.life<=0||Array.isArray(s.shots))trails.delete(key);
    }
    function contact(u){
      const r=u.strike;
      if(!r||!Number.isFinite(r.at)||now<r.at||!(now-r.at<r.duration)||
        ![r.sx,r.sy,r.tx,r.ty].every(Number.isFinite)||
        ['miss','evade','blocked'].includes(r.result))return;
      const who=u.side+'/'+(u.id?'e'+u.deployment:'t'+u.serial);
      const kind=coriumContact(u)?'근접':'사격';
      const cue=weaponCue(u,u.id?(r.melee?'slash':'shot'):'rifle',r.result==='intercept');
      sound('fire/'+who,r.at,cue,{x:r.sx,y:r.sy});
      const key=who+'/'+r.at;
      if(!Array.isArray(s.shots)&&!trails.has(key)&&trails.size<96){
        // Some servers keep their shots array outside the state graph.
        // Use the saved endpoints, even if either actor has moved since.
        trails.set(key,{friendAt:r.at,life:r.duration-(now-r.at),duration:r.duration,
          x:r.sx,y:r.sy,tx:r.tx,ty:r.ty,eliteId:u.id,deployment:u.deployment,
          lane:u.id?null:(u.lane??u.variant),side:u.side,faction:u.faction||s.teams?.[u.side],
          kind,rng:u.rng,result:r.result,take:r.take,
          bypass:u.role==='저격'&&!!u.order?.bypassShown&&r.result!=='intercept'});
      }
    }
    for(const u of units)contact(u);
    for(const u of s.troops||[])contact(u);
    for(const [u,receipt] of s.damageCues||[]){
      // One reaction per damaged body. A muzzle flash is never evidence of
      // damage, and a blocked or zero-loss event gets no extra impact.
      const hit=u.impact;
      if(!hit||hit.at!==receipt.at||!(hit.loss>0)||
        !['intercept','graze','hit','predicted'].includes(hit.result))continue;
      const who=u.side+'/'+(u.id?'e'+u.deployment:'t'+u.serial);
      sound('hit/'+who,hit.at,'receive/'+hit.result,{x:receipt.x,y:receipt.y,id:u.id,impact:hit});
    }
    for(const c of s.skillCues||[]){
      if(c.phase!=='release'&&c.phase!=='impact')continue;
      if(c.effect==='burst'&&c.phase==='release'||c.effect==='grove'&&c.phase==='impact')continue;
      if(c.side&&c.phase!=='impact'&&
        (c.id==='SB02'||c.id==='FA05'||c.effect==='snare'||c.effect==='trap'))continue;
      const key=['skill',c.side,c.caster,c.id,c.phase,c.x,c.y].join('/');
      let kind='cin/'+c.id+'/'+c.phase;
      const owner=c.id?.slice(1),fit=globalThis.CoriumChoreography?.[owner];
      if(fit&&fit.skill===c.id)kind=fit.effect==='heal'?'shield':weaponCue({id:owner},'shot');
      if(c.id==='C09'){
        const actor=units.find(u=>u.deployment===c.caster&&u.side===c.side);
        if(!actor||c.phase!=='release')continue;
        kind='cin/C09/'+actor.faction+'/'+(actor.role==='수호'?'heavy':'light');
      }
      const release=fit?.skill===c.id&&c.phase==='release';
      sound(key,c.at,release?'cin/'+c.id+'/release':kind,c);
    }
    for(const c of s.ultimateCues||[])
      sound('ultimate/'+c.side+'/'+c.caster,c.at,'ultimate/'+c.faction,c);
    return Array.isArray(s.shots)?s.shots:[...trails.values()];
  };
}

;
;
// Online play borrows the existing camera, command dock, touch interactions
// and field renderer. Only a projected room snapshot can advance this match.
globalThis.FriendField=(()=>{
  let scene=null,previous=null,received=0,offset=0,ended=false,panel=null;
  let present=null;
  const active=()=>!!scene&&state===scene;
  function send(op){
    if(!active()||ended||!canManageField()||scene.winner!==null)return false;
    if(scene.phase==='command'&&scene.ready[0]&&op.type!=='ready'){
      rejectAction('준비를 취소한 뒤 명령을 내리세요');
      return false;
    }
    return FriendLink.act(op);
  }
  function order(u,type,extra){
    return !!u?.live&&!u.side&&state.captains.includes(u)&&send({type,id:u.id,deployment:u.deployment,...extra});
  }
  function target(t){
    const cell=tilePosition(t);
    if(t.side!==0&&t.side!==1)return cell;
    const side=t.side^FriendLink.room().seat;
    return t.id?{...cell,side,id:t.id}:{...cell,side,serial:t.serial};
  }
  function skill(u,t,id,retarget=false){
    // Send only the intent. The authoritative board may already have changed.
    if(FieldAbilities.isAutomatic(id))return !retarget&&scene?.phase==='action'&&FieldAbilities.status(u,id).name==='READY'&&
      order(u,'skill',{skill:id});
    const spec=FieldAbilities.skillFor(u,id);
    const at=spec.target==='tile'||spec.target==='area'?tilePosition(t):target(t);
    return order(u,'skill',{skill:id,target:at,retarget});
  }
  function sail(site){
    const cancel=state.events.some(e=>e.side===0&&e.type==='carrier'&&e.site===site);
    if(send(cancel?{type:'cancel',key:'sail'}:{type:'sail',index:site}))hidePanels();
  }
  // Interpolate the art alone between packets. Bound extrapolation so a
  // broken connection cannot play a hypothetical sequence of future ticks.
  function interpolate(now){
    if(active()&&now-received>350&&shots.length)shots=[];
    return active()&&!ended&&scene.phase!=='command'?Math.min(.15,offset+Math.max(0,now-received)/1000):0;
  }

  // Keep GLB actors, held gestures and selected units stable while replacing
  // authoritative data. Resolve aliases before copying, including Map keys.
  function reconcile(next){
    const bindings=new Map([[next,scene]]),seen=new Set();
    function keep(fresh,old){
      if(fresh&&old)bindings.set(fresh,old);
    }
    function rows(key,identity){
      if(!scene[key]?.length||!next[key]?.length)return;
      const old=new Map(scene[key].map(row=>[identity(row),row]));
      for(const fresh of next[key]){
        const row=old.get(identity(fresh));if(!row)continue;
        old.delete(identity(fresh));keep(fresh,row);
        if(key==='captains'||key==='troops'){
          globalThis.CoriumVitals?.remote(scene,next,row,fresh);
          if(fresh.route?.length&&fresh.route.length===row.route?.length&&
            fresh.route.every((p,i)=>!dist(p,row.route[i])))fresh.route.forEach((p,i)=>keep(p,row.route[i]));
          for(const name of ['strike','impact','windup']){
            const a=fresh[name],b=row[name];
            if(a?.at!=null&&a.at===b?.at)keep(a,b);
          }
          for(const [name,fx] of Object.entries(fresh.activeEffects||{})){
            const prev=row.activeEffects?.[name];
            if(prev&&fx&&fx.id===prev.id&&fx.until===prev.until&&fx.expiresRound===prev.expiresRound)keep(fx,prev);
          }
        }
      }
    }
    rows('captains',u=>u.deployment);
    rows('troops',u=>u.side+'/'+u.serial);
    // A removed trooper still appears as a damage receipt key for one impact.
    for(const [u,hit] of next.damageCues||[]){
      if(!u.id&&u.hp<=0&&!bindings.has(u)&&hit.at>scene.elapsed)
        globalThis.CoriumVitals?.add(scene,u,-((hit.amount||0)+(hit.sacrifice||0)),hit.at);
    }
    rows('fallen',u=>[u.side,u.id,u.serial,u.x,u.y,u.at].join('/'));
    for(const name of ['zones','skillCues','passiveCues','ultimateCues','deliveryCues']){
      rows(name,q=>[q.effect,q.id,q.phase,q.side,q.caster,q.x,q.y,q.at??q.createdAt,q.until,q.source?.deployment].join('/'));
    }
    keep(next.environment,scene.environment);
    for(const side of [0,1])keep(next.mineSelection[side],scene.mineSelection[side]);
    function visit(src){
      if(!src||typeof src!=='object')return src;
      const dest=bindings.get(src)??src;
      if(seen.has(src))return dest;
      seen.add(src);
      if(src instanceof Map){
        const pairs=[...src];dest.clear();
        for(const [a,b] of pairs)dest.set(visit(a),visit(b));
      }else if(src instanceof Set){
        const members=[...src];dest.clear();
        for(const v of members)dest.add(visit(v));
      }else{
        if(src!==dest){
          if(Array.isArray(src))dest.length=src.length;
          else for(const k of Object.keys(dest))if(!Object.hasOwn(src,k))delete dest[k];
        }
        for(const [k,v] of Object.entries(src)){
          if(k!=='__proto__')dest[k]=visit(v);
        }
      }
      return dest;
    }
    visit(next);
  }
  const orders=u=>[...(u?.commands||[]),!!u?.ultimatePlan,u?.isSquadCaptain,u?.live].join('|');
  const leg=s=>s.events.find(e=>e.type==='carrier'&&!e.side)?.site;
  const series=r=>r?.bestOf===3?r.score[r.seat]+' : '+r.score[1-r.seat]:'';
  function connection(late){
    if(late&&active()&&!ended)$('fieldName').textContent='친선전 · 연결 지연';
    // Each accepted snapshot restores the normal header through labels().
  }
  function labels(){
    $('fieldName').textContent=(series(FriendLink.room())||'친선전')+' · '+(scene.phase==='command'?
      '명령 입력 중':sectorFor(scene.stageId).name);
    $('pauseBtn').textContent='실시간 진행 중';
    $('pauseBtn').disabled=true;
    $('lobbyBtn').textContent='기권하기';
  }
  function receive(next,resuming=false){
    if(next?.matchMode!=='friend'||ended)return;
    const now=performance.now();
    if(!active()){
      previous={name:$('fieldName').textContent,lobby:$('lobbyBtn').textContent,pause:$('pauseBtn').textContent,
        disabled:$('pauseBtn').disabled};
      BattleCinema.finish();
      scene=state=next;
      closeToken();hidePanels();resetBattleCamera();
      present=friendEffects();
      frameRemainder=0;lastSlots='';particles=[];shots=present(scene,true);
      received=now;offset=0;
      $('main').classList.add('hide');
      $('battleTools').hidden=true;$('tacticsMenu').setAttribute('aria-expanded','false');
      globalThis.CoriumThree?.prefetchElites?.([...next.squadIds[0],...next.captains.map(u=>u.id)]);
      updateHUD();labels();FieldMusic.update();
      return;
    }
    if(next.elapsed<scene.elapsed||next.round<scene.round||next.round===scene.round&&next.phase==='command'&&(scene.phase==='action'||next.left>scene.left+1e-8))return;
    const silent=resuming||now-received>500||document.hidden;
    const phase=next.phase!==scene.phase||next.round!==scene.round;
    const ready=scene.ready[0]!==next.ready[0],hand=scene.hand.join()!==next.hand.join()||
      scene.handExchanges?.[0]!==next.handExchanges?.[0];
    const oldOrders=orders(selection),selectedMode=selection?.mode,skillId=selection?.targetSkillId;
    const routes=scene.mineSelection[0].join(),sailTo=leg(scene);
    const deployed=next.captains.find(u=>!u.side&&u.live&&!scene.captains.some(v=>v.deployment===u.deployment));
    if(next.phase==='command'||next.elapsed!==scene.elapsed||phase){
      offset=phase?0:Math.max(0,scene.elapsed+interpolate(now)-next.elapsed);
      received=now;
    }
    reconcile(next);
    shots=present(scene,silent);
    if(selection?.live&&!phase&&!ready){
      selection.mode=selectedMode;selection.targetSkillId=skillId;
    }
    if(selection&&!selection.live||deployed&&drawer)hidePanels();
    else if(phase||ready)phasePanels();
    else if(selection&&popup==='captain'&&oldOrders!==orders(selection))renderCaptain();
    else if(drawer&&hand)renderDrawer();
    else if(popup==='carrier'&&routes!==scene.mineSelection[0].join())renderCarrier();
    if(deployed)toast(deployed.name+' 출격');
    else if(!phase&&sailTo!==leg(scene))toast(leg(scene)==null?'이동 예약 취소':'부두 '+'ABCD'[leg(scene)]+' 이동 예약');
    updateHUD();labels();
  }

  // Keep surrender separate from the campaign's exit-and-save path. Neither
  // a disconnect nor a surrender ever settles a campaign award locally.
  function closePanel(){
    if(panel){panel.close();panel.remove();panel=null}
  }
  function sheet(label,headline,note,buttons){
    closePanel();
    const dialog=panel=document.createElement('dialog');
    dialog.id='friendBattleSheet';
    dialog.setAttribute('aria-labelledby','friendHeadline');
    dialog.innerHTML='<style>'+
      '#friendBattleSheet{box-sizing:border-box;width:min(376px,92vw);max-height:94dvh;margin:auto;padding:clamp(14px,5vh,24px);border:1px solid #a1efeb61;border-radius:10px;background:linear-gradient(115deg,#11303cf2,#061824ed);color:#eef7ff;box-shadow:0 14px 40px #0009,inset 0 1px #dcffff40;text-align:left}'+
      '#friendBattleSheet::backdrop{background:#03121fb3}'+
      '#friendBattleSheet small{display:block;font-weight:700;color:#8be4e2;font-size:12px}'+
      '#friendBattleSheet h2{margin:6px 0;font-size:23px;line-height:1.3;color:#fff}'+
      '#friendBattleSheet p{margin:6px 0 12px;font-size:14px;line-height:1.45;white-space:pre-line;color:#cee0ec}'+
      '#friendBattleSheet .flVote:not(:empty){margin:0 0 12px;color:#8be4e2;font-size:13px;font-weight:700}'+
      '#friendBattleSheet footer{display:flex;gap:8px}'+
      '#friendBattleSheet button{flex:1;min-height:42px;border-radius:6px;background:#d4f47c;color:#122329;border:1px solid #d4f47c;font-size:15px;font-weight:800}'+
      '#friendBattleSheet button.secondary{background:#1637478c;color:#cef3f6;border-color:#a1efeb61}'+
      '#friendBattleSheet button.danger{background:transparent;border-color:#d28476;color:#ffb7a8}'+
      '</style><small></small><h2 id="friendHeadline"></h2><p></p><div class="flVote" role="status"></div><footer></footer>';
    dialog.querySelector('small').textContent=label;
    dialog.querySelector('h2').textContent=headline;
    dialog.querySelector('p').textContent=note;
    for(const [text,action,danger] of buttons){
      const button=document.createElement('button');button.type='button';button.textContent=text;
      if(danger)button.className='danger';
      button.onclick=async()=>{
        if(button.disabled)return;
        button.disabled=true;
        try{await action()}
        catch{if(dialog===panel)dialog.querySelector('.flVote').textContent='연결 확인 후 재시도'}
        finally{button.disabled=false;if(dialog===panel&&button.hasAttribute('data-rematch'))updateResult()}
      };
      dialog.querySelector('footer').append(button);
    }
    dialog.addEventListener('cancel',event=>{event.preventDefault();if(!ended)closePanel()});
    document.body.append(dialog);dialog.showModal();
  }
  function surrender(){
    if(!active()||ended)return;
    $('battleTools').hidden=true;$('tacticsMenu').setAttribute('aria-expanded','false');
    sheet('친선전 · '+scene.round+'라운드','기권할까요?',
      '기권 시 패배 · 전투 진행 중',[
        ['계속 전투',closePanel],
        ['기권하기',async()=>{await FriendLink.surrender();if(!ended)closePanel()},true]
      ]);
  }
  function updateResult(){
    if(!ended||!panel)return;
    const button=panel.querySelector('[data-rematch]');
    if(!button)return;
    const r=FriendLink.room(),mine=r?.votes?.[r.seat],other=r?.votes?.[1-r.seat];
    const action=r?.bestOf!==3?'재대결':r.score.includes(2)?'새 시리즈':'다음 경기';
    const waiting=FriendLink.waiting(),away=r?.connected?.[1-r.seat]===false;
    const note=panel.querySelector('.flVote');
    note.textContent=!r?.votes?'재대결 종료':waiting?'재연결 중':away?'상대 재접속 대기 중':
      mine&&other?'양쪽 수락 · 전장 준비 중':mine?'내가 수락 · 상대 대기 중':other?'상대 요청 도착 · 같은 편성으로 시작':'같은 편성 · 양쪽 수락 시 시작';
    note.dataset.accepted=String(Number(!!mine)+Number(!!other));
    button.setAttribute('aria-pressed',String(!!mine));
    if(!r?.votes){button.remove();return}
    button.disabled=waiting||away&&!mine||!!(mine&&other);
    button.textContent=mine?'요청 취소':other?action+' 수락':action;
  }
  function outcome(winner,reason,endReason){
    if(reason!=='battle')return ({surrender:'기권으로 종료',forfeit:'기권으로 종료',disconnect:'연결 종료',
      timeout:'시간 초과',expired:'초대 만료',void:'경기 취소'})[reason];
    return ({
      'carrier-destroyed':winner===0?'적 캐리어 격침':'아군 캐리어 격침',
      'both-carriers-lost':'캐리어 동시 격침',
      'ore-goal':winner===0?'코리움 목표 달성':'상대 코리움 목표 달성',
      'simultaneous-equal-goal':'목표 동시 달성 · 동점',
      'round-score':'라운드 종료 · 코리움 판정',
      'round-score-tie':'라운드 종료 · 동점'
    })[endReason];
  }
  function result({winner,reason,endReason,corium}){
    if(ended)return;
    ended=true;
    if(active())shots=[];
    if(active()){hidePanels();closeToken();$('battleTools').hidden=true}
    const title=winner===0?'승리':winner===1?'패배':winner===2?'무승부':'경기 무효';
    const details=outcome(winner,reason,endReason??scene?.endReason);
    const totals=corium??scene?.corium;
    const score=totals&&winner!=null?'코리움  '+totals.map(v=>Math.floor(v).toLocaleString('ko-KR')).join('  /  '):'';
    const r=FriendLink.room(),tally=series(r);
    if(active()&&tally)$('fieldName').textContent='친선전 · '+tally;
    const note=[details,tally&&'나  '+tally+'  상대',score,'랭킹·보상 제외'].filter(Boolean).join('\n');
    const buttons=[['친선전 로비',()=>FriendLink.leave()]];
    if(r?.votes)buttons.push(['재대결',()=>FriendLink.rematch(!FriendLink.room()?.votes?.[r.seat])]);
    const label=tally?'친선전 · 3판 2선승':'친선전'+(scene?' · '+scene.round+'라운드':'');
    sheet(label,(tally&&r.score.includes(2)?'시리즈 ':'')+title,note,buttons);
    if(r?.votes){
      panel.querySelector('footer button').classList.add('secondary');
      panel.querySelector('footer button:last-child').dataset.rematch='';
      updateResult();
    }
  }
  function reset(){
    closePanel();
    if(active()){
      closeToken();hidePanels();state=null;selection=null;particles=[];shots=[];frameRemainder=0;
      $('fieldName').textContent=previous.name;$('lobbyBtn').textContent=previous.lobby;
      $('pauseBtn').textContent=previous.pause;$('pauseBtn').disabled=previous.disabled;
      $('toast').classList.remove('show');FieldMusic.update();
    }
    scene=previous=present=null;ended=false;offset=received=0;
  }
  document.addEventListener('click',event=>{
    if(!active())return;
    const button=event.target.closest?.('#pauseBtn,#lobbyBtn');
    if(!button)return;
    event.preventDefault();event.stopImmediatePropagation();
    if(button.id==='lobbyBtn')surrender();
  },true);
  return {receive,result,updateResult,reset,connection,active,send,order,skill,target,sail,interpolate,surrender};
})();

;
;
// One room per active profile in this tab. Only resume capabilities are
// stored. Account access is requested just before authenticated operations.
globalThis.FriendLink=(()=>{
  const endpoint="wss://corium-friends.onrender.com/play";
  const local=['127.0.0.1','localhost'].includes(location.hostname)&&!location.search.includes('portal');
  const key=name=>'corium:friends:v1:'+name;
  const allowed=()=>!!(endpoint&&activeProfile&&profileData&&typeof WebSocket==='function'&&
    !(typeof inAcademy==='function'&&inAcademy())&&
    (local||endpoint.startsWith('wss:')&&activeProfile.startsWith(':beta:')&&globalThis.CoriumFriendReady?.()));
  const saved=profile=>{
    try{
      const item=JSON.parse(sessionStorage.getItem(key(profile)));
      if(item&&typeof item.code==='string'&&typeof item.token==='string'&&item.token)return item;
    }catch{}
    return null;
  };
  function store(value){
    if(!owner)return;
    try{
      if(value)sessionStorage.setItem(key(owner),JSON.stringify(value));
      else sessionStorage.removeItem(key(owner));
    }catch{/* Current-tab play still works when storage is disabled. */}
  }
  const guestID=local?'local-'+crypto.randomUUID():null;
  let owner=null,room=null,invite='',resume=null,ws=null,connect=null,retry=null;
  let sequence=0,counter=0,attempts=0,waiting=false,finished=false,leaving=false;
  let resuming=false,restoring=null;
  let latest=null,openedHash='',initialized=false,warming=null;
  // Keep packet age separate from the interpolation clock. Two accepted
  // orders can produce snapshots at the exact same simulation tick.
  let seenAt=0,elapsed=0,watchAt=0;
  const delayed=()=>!!latest&&!finished&&!leaving&&
    (waiting||resuming||performance.now()-seenAt>=1250);
  function watch(){
    if(!latest||finished||leaving||!FriendField.active())return;
    if(document.hidden){watchAt=0;return}
    const late=delayed();
    FriendField.connection?.(late);
    // Open sockets can go silent after a mobile network change. Reuse the
    // seat handshake, without submitting any unacknowledged operations.
    // A throttled timer alone is not evidence of a stalled link. Require
    // consecutive foreground polls, allowing queued snapshots to run first.
    const now=performance.now(),previous=watchAt;
    watchAt=late?now:0;
    if(late&&!waiting&&resume&&ws?.readyState===WebSocket.OPEN&&
       now-seenAt>=8000&&previous>0&&now-previous>=350&&now-previous<=2100){
      watchAt=0;
      ws.close();
    }
  }
  const pending=new Map();
  function problem(message){
    if(FriendField.active())toast(message,'error');
    else CoriumLobby.error(message);
  }
  function refresh(){
    CoriumLobby.refresh();
    const button=$('friends');
    if(button)button.hidden=!allowed();
  }
  function settle(req,err,value){
    const op=pending.get(req);
    if(!op)return;
    pending.delete(req);clearTimeout(op.timer);
    if(err)op.reject(Error(err));else op.resolve(value);
  }
  const quitPending=()=>{for(const req of pending.keys())settle(req,'연결 끊김')};
  function lobby(){
    if(!allowed()||state&&state.winner===null&&state.matchMode!=='friend')return;
    showMenu('stages');
    Expedition.friendsScreen();
  }
  function dismissInvite(){
    invite='';
    if(location.hash===openedHash&&openedHash.startsWith('#friend=')){
      history.replaceState(history.state,'',location.pathname+location.search);
      openedHash='';
    }
  }
  function clear(remove){
    cancelStart();
    clearTimeout(retry);retry=null;
    const old=ws;ws=connect=null;
    old?.close();quitPending();
    if(remove){
      store(null);
      if(location.hash.startsWith('#friend='))history.replaceState(history.state,'',location.pathname+location.search);
    }
    FriendField.reset();globalThis.CoriumFeed?.reset?.();
    latest=resume=room=null;invite='';waiting=leaving=finished=resuming=false;
    attempts=sequence=0;restoring=null;watchAt=0;
    refresh();
  }
  function schedule(){
    if(retry||leaving||!resume||!allowed()||owner!==activeProfile)return;
    const delay=Math.min(4000,500*2**Math.min(3,attempts++));
    retry=setTimeout(()=>{retry=null;restore()},delay);
  }
  function receive(msg){
    if(msg.type==='error'){
      const text=typeof msg.message==='string'?msg.message:'요청 실패';
      const request=pending.get(msg.req);
      if(request?.type==='resume'){
        waiting=false;
        resume=null;store(null);
        if(finished&&room){
          room={...room,votes:null};FriendField.updateResult();
        }else if(FriendField.active()){
          finished=true;
          FriendField.result({winner:null,reason:'expired'});
        }else{room=null;dismissInvite();refresh()}
      }
      problem(text);settle(msg.req,text);return;
    }
    if(msg.type==='room'){
      const r=msg.room;
      if(!r||typeof r.code!=='string'||!Array.isArray(r.ready)||!Array.isArray(r.occupied))return;
      if(room&&room.code===r.code&&room.match!==r.match&&(finished||latest)){
        FriendField.reset();globalThis.CoriumFeed?.reset?.();
        latest=null;finished=false;
      }
      room=r;invite=r.code;
      if(typeof msg.token==='string'&&msg.token&&r.seat!=null){
        resume={code:r.code,token:msg.token};store(resume);
      }
      if(Number.isSafeInteger(msg.seq))sequence=Math.max(sequence,msg.seq);
      if(waiting&&attempts&&FriendField.active())toast('재연결 완료');
      attempts=0;waiting=false;
      if(finished){
        if(!r.votes){store(null);resume=null}
        FriendField.updateResult();
      }
      refresh();
    }else if(msg.type==='state'){
      if(!room||room.seat==null||finished||leaving||msg.match!=null&&msg.match!==room.match)return;
      if(state&&state.winner===null&&state.matchMode!=='friend')return;
      const next=FriendCodec.decode(msg.data);
      if(next?.matchMode!=='friend'||!Number.isInteger(next.round)||
        !['command','action','ended'].includes(next.phase)||!Number.isFinite(next.elapsed))return;
      if(latest&&(next.elapsed<elapsed||next.round<latest.round||
        next.round===latest.round&&latest.phase==='action'&&next.phase==='command'))return;
      if(!latest)globalThis.CoriumFeed?.reset?.();
      seenAt=performance.now();watchAt=0;elapsed=next.elapsed;
      latest={phase:next.phase,round:next.round};
      if(room.status!=='playing'){room={...room,status:'playing'};refresh()}
      const silent=resuming;
      resuming=false;
      FriendField.receive(next,silent);
      globalThis.CoriumFeed?.observe?.(state);
    }else if(msg.type==='result'){
      if(leaving||finished||!room||msg.match!=null&&msg.match!==room.match)return;
      finished=true;
      clearTimeout(retry);retry=null;
      if(!room.votes){store(null);resume=null}
      room={...room,status:'finished'};refresh();
      if(room.seat!=null)FriendField.result(msg);
      else problem('종료된 친선전입니다.');
    }else if(msg.type!=='ok')return;
    settle(msg.req,null,msg);
  }
  function open(){
    if(!allowed()||owner!==activeProfile)return Promise.reject(Error('로그인이 필요합니다.'));
    if(ws?.readyState===WebSocket.OPEN)return Promise.resolve(ws);
    if(connect)return connect;
    const socket=ws=new WebSocket(endpoint);
    connect=new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>socket.close(),15000);
      socket.onopen=()=>{
        clearTimeout(timer);
        if(ws!==socket||owner!==activeProfile){socket.close();reject(Error('계정 변경'));return}
        connect=null;resolve(socket);
      };
      socket.onmessage=event=>{
        if(ws!==socket||owner!==activeProfile||!allowed())return;
        let message;
        try{message=JSON.parse(event.data)}catch{return}
        if(message&&typeof message==='object')receive(message);
      };
      socket.onclose=event=>{
        clearTimeout(timer);reject(Error('연결 종료'));
        if(ws!==socket)return;
        ws=connect=null;quitPending();
        if(leaving||owner!==activeProfile||warming||finished&&!resume)return;
        // A second tab explicitly resumed this seat. Do not fight the new
        // connection by repeatedly reclaiming the same player.
        if(event?.code===4001){
          clear(true);lobby();problem('다른 창에서 접속 중');return;
        }
        if(resume){
          waiting=true;
          if(finished)FriendField.updateResult();
          refresh();
          if(FriendField.active())toast('재연결 중','error');
          schedule();
        }else if(room||invite)problem('친선전 연결을 확인해 주세요.');
      };
    });
    return connect;
  }
  function cancelStart(){
    const job=warming;
    if(!job)return;
    warming=null;
    job.wake?.();
    const old=ws;ws=connect=null;old?.close();
    if(job.type==='preview')dismissInvite();
    refresh();
  }
  // A free host may sleep. Retry only the opening handshake, never the
  // request itself. Once sent, a lost acknowledgement is ambiguous.
  async function handshake(job){
    const deadline=Date.now()+75000;
    for(;;){
      try{return await open()}
      catch(err){
        if(job!==warming||owner!==activeProfile||!allowed()||Date.now()>=deadline||job.attempt>=12)throw err;
        const delay=Math.min(8000,1000*2**job.attempt++);
        refresh();
        await new Promise(resolve=>{
          const timer=setTimeout(resolve,delay);
          job.wake=()=>{clearTimeout(timer);resolve()};
        });
        job.wake=null;
        if(job!==warming)throw Error('연결 취소');
      }
    }
  }
  // Never replay an input after reconnect. The room responds to resume with
  // a fresh projection and its last accepted command sequence.
  function transmit(socket,type,data){
    return new Promise((resolve,reject)=>{
      if(ws!==socket||socket.readyState!==WebSocket.OPEN||owner!==activeProfile){
        reject(Error('연결 종료'));return;
      }
      const req=++counter;
      const timer=setTimeout(()=>{
        settle(req,'응답 시간 초과');
        if(ws===socket&&type!=='leave')socket.close();
      },12000);
      pending.set(req,{resolve,reject,timer,type});
      try{socket.send(JSON.stringify({type,req,...data}))}
      catch{settle(req,'연결 종료')}
    });
  }
  async function request(type,data={}){
    if(!allowed())throw Error('로그인이 필요합니다.');
    if(!owner)owner=activeProfile;
    if(owner!==activeProfile)throw Error('계정을 확인해 주세요.');
    if(warming||waiting&&type!=='resume')throw Error('연결 중');
    const identity=owner,first=['create','join','preview'].includes(type);
    const job=first?{type,attempt:1}:null;
    if(job){warming=job;refresh()}
    try{
      if(type==='create'||type==='join'){
        const access=local?guestID:await globalThis.CoriumFriendAccess();
        if(job!==warming||owner!==identity||!allowed())throw Error('연결 취소');
        data={...data,access};
      }
      const socket=await (job?handshake(job):open());
      if(job&&job!==warming||identity!==owner||identity!==activeProfile||!allowed())throw Error('연결 취소');
      return transmit(socket,type,data);
    }finally{
      if(job&&warming===job){warming=null;refresh()}
    }
  }
  async function restore(){
    if(!resume||leaving||owner!==activeProfile)return;
    resuming=true;
    waiting=true;
    refresh();
    if(restoring)return;
    const seat=resume;
    restoring=seat;
    try{await request('resume',seat)}
    catch{if(resume===seat)schedule()}
    finally{if(restoring===seat)restoring=null}
  }
  function act(op){
    if(!latest||finished||leaving||!allowed()||waiting||resuming||ws?.readyState!==WebSocket.OPEN){
      problem('재연결 대기 중');return false;
    }
    if(delayed()||latest.phase==='ended'){
      problem('전장 동기화 중');return false;
    }
    transmit(ws,'act',{match:room.match,op:{...op,...latest},seq:++sequence}).catch(()=>{});
    return true;
  }
  async function leave(){
    if(leaving)return;
    if(FriendField.active()&&!finished){FriendField.surrender();return}
    leaving=true;
    try{
      if(ws?.readyState===WebSocket.OPEN&&room?.seat!=null)await transmit(ws,'leave',{});
    }catch{/* An expired room can always be dismissed. */}
    clear(true);lobby();
  }
  function visit(){
    if(owner&&owner!==activeProfile){
      clear(false);owner=null;openedHash='';initialized=false;
    }
    if(!allowed()){
      if($('friends'))$('friends').hidden=true;
      return;
    }
    if(!owner)owner=activeProfile;
    if($('friends')?.hidden)$('friends').hidden=false;
    if(document.getElementById('coriumBoot')||document.querySelector('dialog[open]')||
       state&&state.winner===null||FriendField.active()||leaving)return;
    if(!initialized){
      initialized=true;resume=saved(owner);
      if(resume){
        invite=resume.code;openedHash=location.hash;
        lobby();restore();return;
      }
    }
    const hash=location.hash;
    if(!hash.startsWith('#friend=')||hash===openedHash||resume)return;
    if(ws||warming)clear(false);
    openedHash=hash;
    let code;
    try{code=decodeURIComponent(hash.slice(8)).trim()}catch{code=''}
    if(!/^[a-zA-Z0-9_-]{3,80}$/.test(code)){
      dismissInvite();lobby();problem('초대 링크를 확인해 주세요.');return;
    }
    const profile=owner;
    invite=code;lobby();
    request('preview',{code}).catch(err=>{
      // Expired links and failed handshakes must return to code entry. An
      // earlier preview cannot clear a newer invite or a different profile.
      if(room||resume||owner!==profile||invite!==code||openedHash!==hash)return;
      dismissInvite();refresh();
      problem(['만료된 초대','입장 마감'].includes(err.message)?err.message:'초대 링크·연결 확인');
    });
  }
  // A ready player can be matched at any instant. Do not load a solo
  // campaign over a live room while the other seat is confirming its squad.
  document.addEventListener('click',event=>{
    if(!event.target.closest?.('#go')||room?.seat==null||!room.ready[room.seat])return;
    event.preventDefault();event.stopImmediatePropagation();
    toast('친선전 준비 취소 필요','error');
  },true);
  window.addEventListener('hashchange',visit);
  function foreground(){
    if(document.hidden||!resume||owner!==activeProfile||!allowed()||leaving||warming)return;
    if(!ws&&!restoring){
      clearTimeout(retry);retry=null;restore();
    }else if(ws?.readyState===WebSocket.OPEN)watch();
  }
  window.addEventListener('online',foreground);
  window.addEventListener('pageshow',foreground);
  document.addEventListener('visibilitychange',()=>{watchAt=0;foreground()});
  setInterval(()=>{visit();watch()},700);
  setTimeout(visit,0);
  return Object.freeze({
    available:allowed,room:()=>room,code:()=>invite,
    starting:()=>warming?.attempt||0,cancelStart,waiting:()=>waiting,
    create:({stage,rule,bestOf})=>request('create',{stage,rule,bestOf}),join:code=>request('join',{code}),
    rules:({stage,rule,bestOf})=>request('rules',{stage,rule,bestOf}),
    ready:player=>request('ready',{player,revision:room?.revision}),
    unready:()=>request('unready'),act,
    surrender:()=>waiting||ws?.readyState!==WebSocket.OPEN?
      Promise.reject(Error('연결 확인')):request('surrender',{match:room?.match}),
    rematch:accept=>!finished||waiting||!room?.votes||ws?.readyState!==WebSocket.OPEN?
      Promise.reject(Error('재대결 종료')):request('rematch',{match:room.match,accept}),leave
  });
})();

