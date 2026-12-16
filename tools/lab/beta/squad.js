// The opening two cards are shuffled. Evaluate every possible pair, including
// pairs without the captain. At most C(20,5) squads and no battle simulation.
function recommendSquad(faction,owned,current,budget){
  const available=FactionRegistry.roster(faction).filter(u=>owned.includes(u.id));
  if(available.length<DECK_SIZE)return null;
  const captain=available.find(u=>u.id===current[0]);
  const pool=available.filter(u=>u!==captain),members=captain?[captain]:[];
  let best=null;
  function compare(a,b){
    for(let i=0;i<a.length;i++)if(a[i]!==b[i])return a[i]-b[i];
    return 0;
  }
  function visit(start){
    const remaining=DECK_SIZE-members.length;
    if(remaining){
      for(let i=start;i<=pool.length-remaining;i++){
        members.push(pool[i]);
        visit(i+1);
        members.pop();
      }
      return;
    }
    const roles=new Set(members.map(u=>u.role)).size,ranges=new Set(members.map(u=>u.rng)).size;
    const melee=members.filter(u=>u.rng===1).length,ranged=DECK_SIZE-melee;
    let singles=0,pairs=0,total=0,cheapest=Infinity;
    for(const [i,u] of members.entries()){
      total+=u.cost;
      if(u.cost<=budget)singles++;
      for(let j=0;j<i;j++){
        const price=u.cost+members[j].cost;
        if(price<=budget)pairs++;
        cheapest=Math.min(price,cheapest);
      }
    }
    // Cover both engagement distances and as many roles as possible. Then
    // prefer flexible opening hands, retaining current seats when tied.
    const kept=members.filter(u=>current.includes(u.id)).length;
    const rank=[Number(melee>0&&ranged>0),roles,ranges,Math.min(melee,ranged),
      singles,pairs,-cheapest,kept,-total];
    if(!best||compare(rank,best.rank)>0)
      best={rank,ids:members.map(u=>u.id),roles,melee,ranged,cheapest};
  }
  visit(0);
  if(!best)return null;
  // Leave retained members in their original order, including the captain.
  best.ids.sort((a,b)=>{
    const position=id=>current.includes(id)?current.indexOf(id):DECK_SIZE;
    return position(a)-position(b);
  });
  return best;
}
function previewSquad(){
  const proposal=recommendSquad(prefFaction,usableRoster(prefFaction),deck,CFG.openingCorium);
  if(!proposal)return rejectAction('편성할 수 있는 엘리트가 부족합니다');
  const {ids,roles,melee,ranged,cheapest}=proposal;
  const additions=ids.filter(id=>!deck.includes(id)).length;
  const dialog=document.createElement('dialog');
  dialog.className='squadPreview';
  dialog.setAttribute('aria-labelledby','squadPreviewTitle');
  const row=(id,i)=>{
    const u=unitById(id);
    const badge=i===0?'<span>캡틴</span>':!deck.includes(id)?'<span>추가</span>':'';
    return `<li data-member="${id}"><img src="${PortraitArt.url(id)}" alt="">${badge}<b>${u.name}</b>
      <small>${u.role} · 사거리 ${u.rng}</small><strong aria-label="출격 비용 ${u.cost} 코리움">◆${u.cost}</strong></li>`;
  };
  dialog.innerHTML=`<header><h2 id="squadPreviewTitle">자동 편성</h2><b>${FactionRegistry.get(prefFaction).n} · ${squadNames[activePreset-1]} 스쿼드</b></header>
    <ol>${ids.map(row).join('')}</ol>
    <div class="squadFigures"><span>병과 ${roles}종 · 근접 ${melee}명 · 원거리 ${ranged}명</span><span>2인 출격 최소 ◆${cheapest} · 시작 ◆${CFG.openingCorium}</span></div>
    <footer><span>${additions?'새로 탑승할 엘리트 '+additions+'명':'현재 편성과 같습니다'}</span>
      <button type="button" id="cancelSquad" autofocus>${additions?'취소':'닫기'}</button>
      ${additions?'<button type="button" id="applySquad" class="primary">편성 적용</button>':''}</footer>`;
  pane.append(dialog);
  dialog.onclose=()=>dialog.remove();
  const cancel=dialog.querySelector('#cancelSquad'),apply=dialog.querySelector('#applySquad');
  cancel.onclick=()=>dialog.close();
  const profile=profileData,presets=profile.presets,key=prefFaction+'|'+activePreset,previous=deck.slice();
  if(apply)apply.onclick=async()=>{
    if(!dialog.open||apply.disabled)return;
    if(profile!==profileData||profile.presets!==presets||key!==prefFaction+'|'+activePreset||!sameData(deck,previous)||
      !ids.every(id=>usableRoster(prefFaction).includes(id))){
      dialog.close();return rejectAction('편성이 변경됐습니다 다시 확인하세요');
    }
    cancel.disabled=apply.disabled=true;
    dialog.oncancel=event=>event.preventDefault();
    const stored=profile.presets[key];
    deck=ids.slice();
    let saved;
    try{saved=await savePreset()}catch{saved=false}
    // A stale save can reload the account. Expired practice access can also
    // swap the presets on the same profile while the storage lock is pending.
    if(profile!==profileData||profile.presets!==presets){
      if(dialog.isConnected){
        dialog.close();renderMenu(true);
        rejectAction('편성이 변경됐습니다 다시 확인하세요');
      }
      return;
    }
    if(!saved){
      if(stored)profile.presets[key]=stored;
      else delete profile.presets[key];
      if(key===prefFaction+'|'+activePreset&&sameData(deck,ids)){
        deck=previous;profile.deck=previous.slice();
      }
    }
    if(!dialog.isConnected)return;
    dialog.close();renderMenu(true);
    $('autoFill')?.focus({preventScroll:true});
    if(saved){Feedback.enter(pane.querySelector('.boardedGrid'));uiSound('formation')}
    else rejectAction('편성을 저장할 수 없습니다');
  };
  dialog.showModal();
}
