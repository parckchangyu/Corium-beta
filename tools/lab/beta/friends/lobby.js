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
