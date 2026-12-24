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
  const level=id=>EliteGrowth.status(profileData,id).level;
  const active=()=>!!root?.isConnected;
  const participant=r=>r?.seat===0||r?.seat===1;
  const locked=r=>!!(busy||r&&(r.status!=='lobby'||participant(r)&&r.ready[r.seat]));
  const enabled=ok=>ok?'':' disabled';
  const ruleName=rule=>rule==='equal'?'전원 Lv.1':'보유 레벨';
  function selectTeam(team){
    const ids=mine(team).map(u=>u.id);
    const base=team===prefFaction?deck:presetDeck(team,1)||[];
    draft.faction=team;
    draft.ids=[...new Set([...base,...ids])].filter(id=>ids.includes(id)).slice(0,DECK_SIZE);
    draft.captain=draft.ids[0];
  }
  function init(){
    const teams=FactionRegistry.active().map(f=>f.id);
    draft={owner:profileData,profile:activeProfile,stage:Number.isInteger(stage)&&stage>=1&&stage<=SEASON_COUNT?stage:1,
      rule:'owned',bestOf:1,teams};
    selectTeam(mine(prefFaction).length>=DECK_SIZE?prefFaction:teams.find(t=>mine(t).length>=DECK_SIZE)||prefFaction);
    notice='';fault=false;busy=null;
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
  function face(u,rule,n=level(u.id)){
    return `<img src="${PortraitArt.url(u.id)}" draggable="false" alt="">
      <b>${u.name}</b><small>Lv.${n}${rule==='equal'?' → 1':''}</small>`;
  }
  function dismiss(){
    if(!editor)return;
    editor.close();editor.remove();editor=null;
  }
  function choose(index){
    if(locked(room())||!draft.ids[index])return;
    dismiss();
    const previous=draft.ids[index],captain=previous===draft.captain,unit=unitById(previous);
    const reserves=mine(draft.faction).filter(u=>!draft.ids.includes(u.id));
    const dialog=document.createElement('dialog');
    editor=dialog;dialog.className='flChooser';dialog.setAttribute('aria-label','친선전 대원 교체');
    dialog.innerHTML=`<header><strong>${unit.name} · ${unit.role}</strong>
      <button type="button" data-lead${enabled(!captain)}>${captain?'현재 캡틴':'캡틴 지정'}</button>
      <button type="button" data-close aria-label="닫기">닫기</button></header>
      <p>${reserves.length?'교체할 대원을 고르세요'+(captain?' · 캡틴도 바뀝니다':''):'예비 대원 없음'}</p>
      <div>${reserves.map(u=>`<button type="button" class="flUnit" data-reserve="${u.id}">${face(u,draft.rule)}<span>${u.role}</span></button>`).join('')}</div>`;
    dialog.onclose=()=>{dialog.remove();if(editor===dialog)editor=null};
    dialog.onclick=e=>{
      const b=e.target.closest('button');
      if(!b||b.disabled||dialog!==editor)return;
      if(b.hasAttribute('data-close')||!active()||locked(room()))return dismiss();
      if(b.hasAttribute('data-lead'))draft.captain=previous;
      else if(reserves.some(u=>u.id===b.dataset.reserve)){
        draft.ids[index]=b.dataset.reserve;
        if(captain)draft.captain=b.dataset.reserve;
      }
      dismiss();refresh();
      root.querySelector('[data-seat="'+index+'"]')?.focus({preventScroll:true});
    };
    document.body.append(dialog);dialog.showModal();
  }
  async function copyInvite(){
    const r=room();
    if(!participant(r)||!r.code)return;
    const url=location.origin+location.pathname+'#friend='+encodeURIComponent(r.code);
    try{
      await navigator.clipboard.writeText(url);
      if(active()&&room()?.code===r.code)message('초대 링크 복사됨');
    }catch{
      if(!active()||room()?.code!==r.code)return;
      const input=root.querySelector('.flLink');
      if(!input)return;
      input.value=url;input.hidden=false;input.focus();input.select();
      message('선택한 링크를 복사하세요');
    }
  }
  async function send(method,value){
    if(busy||!active())return;
    const token={method};busy=token;
    message('');refresh();
    try{
      await FriendLink[method](value);
    }catch{
      if(busy===token&&!fault)message('연결 실패 · 다시 시도',true);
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
    if('copy' in a)return copyInvite();
    if('leave' in a)return send('leave');
    if('seat' in a)return choose(+a.seat);
    if(!online())return;
    if('create' in a&&!r&&valid())return send('create',{stage:draft.stage,rule:draft.rule,bestOf:draft.bestOf});
    if('join' in a&&r?.seat===null&&r.status==='lobby'&&!r.occupied[1]&&valid())return send('join',r.code);
    if(!participant(r)||r.status!=='lobby')return;
    if('unready' in a&&r.ready[r.seat])return send('unready');
    if('ready' in a&&!r.ready[r.seat]&&valid()){
      // Submit owned levels. The server applies the accepted room rule to both
      // players; only a private display copy is kept while this seat is ready.
      const squad=draft.ids.map(id=>({id,level:level(id)}));
      draft.submitted=Object.fromEntries(squad.map(u=>[u.id,u.level]));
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
      canEdit=host&&open&&!busy,available=online(),disabled=locked(r);
    if(r){
      if(r.code===draft.code&&(r.rule!==draft.rule||r.stage!==draft.stage||(r.bestOf??1)!==draft.bestOf)){
        notice='설정 변경 · 다시 준비';fault=false;
      }
      draft.code=r.code;draft.rule=r.rule;draft.stage=r.stage;draft.bestOf=r.bestOf??1;
    }else if(draft.code&&!pending){init()}
    const {rule,stage:map,faction,ids,captain,teams,bestOf}=draft;
    const levels=ids.map(id=>confirmed&&draft.submitted?.[id]||level(id));
    const eligible=valid(),can=available&&!busy&&eligible;
    // Repeated state broadcasts must not dismiss a local editor, steal focus,
    // or restart image loading when nothing visible has changed.
    const fingerprint=JSON.stringify([r?.code,r?.status,r?.seat,r?.occupied,r?.ready,pending,
      available,!!busy,eligible,rule,map,faction,ids,captain,levels,bestOf,starting]);
    if(last===fingerprint)return;
    last=fingerprint;
    dismiss();
    const focused=root.contains(document.activeElement)?document.activeElement.id:'';
    const guest=!!r&&!joined;
    const status=pending?'초대 확인 중':!r?'새 대전':!open?(r.status==='playing'?'대전 중':'대전 종료'):
      guest?(full?'정원 마감':'초대장'):host?'방장':'참가자';
    const seats=r?[0,1].map(i=>`<span data-on="${!!r.ready[i]}">${r.seat===i?'나':i?'참가자':'방장'} · ${r.ready[i]?'준비 완료':r.occupied[i]?'편성 중':'대기 중'}</span>`).join(''):'';
    const hint=!available?'서버 연결을 확인하세요':!eligible?'같은 세력의 대원 5명 필요':
      pending?'초대 확인 중':guest&&full?'입장 마감':
      host&&r?.ready?.some(Boolean)?'설정 변경 시 준비 해제':
      confirmed?'상대 준비 대기':guest?(bestOf===3?'무승부 제외 · 2선승':'전장 · 레벨 확인'):'대원 교체 · 캡틴 지정';
    const cta=(key,label,ok)=>`<button type="button" class="flGo" data-${key}${enabled(ok)}>${label}</button>`;
    const action=starting?cta('cancel','연결 취소',true):pending?cta('join','확인 중',false):!r?cta('create','방 만들기',can):
      !open?cta('closed',status,false):guest?cta('join','입장하기',can&&!full):
      confirmed?cta('unready','준비 취소',available&&!busy):cta('ready','준비 완료',can);
    root.innerHTML=`
      <section class="flSettings" aria-label="친선전 설정">
        <header><strong>친선전</strong><span>${status}</span></header>
        <label>전장<select id="flMap" data-stage-id${enabled(canEdit)}>
          ${Array.from({length:SEASON_COUNT},(_,i)=>`<option value="${i+1}"${map===i+1?' selected':''}>${missionTitle(i+1)}</option>`).join('')}
        </select></label>
        <label>레벨<select id="flRule" data-rule${enabled(canEdit)}>
          ${['owned','equal'].map(k=>`<option value="${k}"${rule===k?' selected':''}>${ruleName(k)}</option>`).join('')}
        </select></label>
        <label>방식<select id="flFormat" data-format${enabled(canEdit)}>
          <option value="1"${bestOf===1?' selected':''}>단판</option>
          <option value="3"${bestOf===3?' selected':''}>3판 2선승</option>
        </select></label>
        <p>보상 · 각인 승수 제외</p>
      </section>
      <section class="flSquad" aria-label="내 비공개 편성">
        <header><select id="flTeam" data-faction aria-label="세력 선택"${enabled(!disabled)}>
          ${teams.map(t=>`<option value="${t}"${t===faction?' selected':''}>${FactionRegistry.get(t).n} · ${mine(t).length}명</option>`).join('')}
        </select><span class="flSeats">${seats||'비공개 편성 · '+ids.length+' / '+DECK_SIZE}</span></header>
        <div class="flLine">${ids.map((id,i)=>`<button type="button" id="flUnit${i}" class="flUnit" data-seat="${i}" aria-haspopup="dialog"${enabled(!disabled)}>
          ${id===captain?'<em>캡틴</em>':''}${face(unitById(id),rule,levels[i])}</button>`).join('')}</div>
        <div class="flFoot"><div class="flNotice" role="status"></div>
          ${joined&&open&&!full?'<button type="button" data-copy>초대 링크 복사</button>':''}
          ${!starting&&(r||pending)?'<button type="button" data-leave'+enabled(!busy)+'>나가기</button>':''}${action}
        </div>
        <input hidden class="flLink" type="text" readonly aria-label="초대 링크">
      </section>`;
    const statusNode=root.querySelector('.flNotice');
    statusNode.dataset.hint=hint;
    if(starting)statusNode.textContent=starting===1?'서버 연결 중':'서버 시작 중 · 재시도 '+(starting-1);
    else if(!fault&&busy?.method==='create'&&!r)statusNode.textContent='방 만드는 중';
    else if(!fault&&busy?.method==='join'&&!joined)statusNode.textContent='입장 중';
    else message(notice,fault);
    if(focused)root.querySelector('#'+focused)?.focus({preventScroll:true});
  }
  function mount(pane){
    dismiss();root?.remove();last='';
    root=document.createElement('section');root.className='friendLobby';
    root.setAttribute('aria-label','친선전 대기실');
    root.addEventListener('click',act);root.addEventListener('change',change);
    pane.append(root);refresh();
  }
  function error(text){message(text||'친선전 연결을 확인하세요',true)}
  return Object.freeze({mount,refresh,error});
})();
