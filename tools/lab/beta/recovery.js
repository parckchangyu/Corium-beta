// Keep round checkpoints out of portable progress. The same attempt ID is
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
  function saveRound(match){
    if(!eligible(match)||match.phase!=='command'||match.winner!==null)return;
    const failed=()=>{
      if(!warned){warned=true;toast('이 기기에서 라운드를 저장할 수 없어요')}
    };
    try{
      // Clone immediately at the boundary. A transaction may not start until
      // after the next action, and targets, Sets and Maps must keep identity.
      const row={build,match:structuredClone(match)};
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
        '\n'+m.round+'라운드 커맨드 시작 시점 · 코리움 '+m.corium[0]+' / '+m.corium[1]+
        '\n이 라운드에서 내렸던 명령은 다시 지정해 주세요',[
        ['이어하기',()=>{
          if(!valid(row)||activeProfile!==owner||state?.winner===null)return;
          // Only the battlefield is restored. Keep all newer account data.
          savedId=m.attempt.id;
          showMenu('stages');state=m;Object.freeze(state.attempt);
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
      shield=failed?prompt('전장을 불러오지 못했어요','전투 시간은 멈춰 있어요\n연결을 확인한 뒤 다시 시도해 주세요',[
        ['다시 시도',retry],[tutorial?'훈련 목록':'작전 선택',()=>{shield=null;waiting=null;goBack()}]
      ]):prompt('전장 준비 중','화면이 준비되면 전투가 시작돼요',[]);
    }
    return true;
  }
  const pending=match=>!!savedId&&savedId===match?.attempt?.id;
  return Object.freeze({saveRound,clear,offer,hold,pending});
})();
