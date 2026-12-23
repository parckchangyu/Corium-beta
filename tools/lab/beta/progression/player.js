// The shop and after-action report use the same profile transactions as
// ordinary supply drops. Opening a preview never makes a purchase or claim.
const ExpeditionProgress=(()=>{
  const missing=(units,profile)=>units.filter(u=>!profile.owned[u.faction].includes(u.id));
  function supplyInfo(team,units){
    const n=missing(units,profileData).length;
    const {progress,available}=Recruitment.status(profileData,team);
    const info=team==='mixed'?'대원 보기':profileData.master?'체험 명단':!n?'수집 완료':
      available?'선택권 '+available+'장':'선택권 '+progress+'/10';
    return '<button type="button" class="supplyDetails" data-pool="'+team+'" aria-haspopup="dialog" '+
      'aria-label="'+Supply.title(team)+' 대원 보기 · 미보유 '+n+'명 · '+info+'"'+
      (team!=='mixed'&&available&&n&&!profileData.master?' data-ready':'')+'>'+
      '<span>미보유 '+n+'</span><b>'+info+' ›</b></button>';
  }
  // Compare base units at equal level. A player's permanent upgrades must
  // never make an unopened supply drop look stronger or weaker.
  function compare(unit,base){
    const signed=n=>n>0?'+'+n:String(n);
    return '기본 능력 · '+base.name+' 대비　체력 '+signed(unit.hp-base.hp)+
      '　공격 '+signed(unit.atk-base.atk)+'　사거리 '+signed(unit.rng-base.rng)+
      '　이동 '+signed(unit.mov-base.mov)+'　비용 '+signed(unit.cost-base.cost);
  }
  function openPool(team,prior={}){
    if(supplyPending||SupplyReveal.busy||globalThis.Training?.claiming?.()||menu!=='shop'||
        document.querySelector('.supplyCatalog[open]'))return;
    const owner=profileData,name=activeProfile,epoch=owner.rewardBook.epoch;
    const pool=Supply.pools(owner).find(p=>p.id===team);
    if(!pool)return;
    const ticket=Recruitment.status(owner,team),newUnits=missing(pool.units,owner);
    const canChoose=team!=='mixed'&&!owner.master&&ticket.available>0&&newUnits.length>0;
    const sorted=[...newUnits,...pool.units.filter(u=>!newUnits.includes(u))];
    const sheet=document.createElement('dialog');
    sheet.className='supplyCatalog';
    sheet.style.setProperty('--seal',SupplyReveal.tone(team));
    sheet.setAttribute('aria-labelledby','catalogTitle');
    const rules=team==='mixed'?'통합 상자는 세력 선택권 누적에서 제외됩니다':
      owner.master?'마스터 체험에서는 선택권을 얻거나 쓸 수 없습니다':
      !newUnits.length?'이 상자의 대원을 모두 모았습니다 · 남은 선택권 '+ticket.available+'장':
      '같은 세력 상자 10회마다 미보유 1명 선택 · '+ticket.progress+'/10 · 선택권 '+ticket.available+'장';
    const tile=u=>{
      const owned=owner.owned[u.faction].includes(u.id);
      const g=EliteGrowth.status(owner,u.id);
      const status=!owned?'미보유':g.ready?'성장 가능':g.fragments+(g.cost?' / '+g.cost:'')+' 조각';
      return `<button type="button" data-elite-id="${u.id}" ${owned?'':'data-missing'} aria-pressed="false">
        ${RankInsignia.portrait(u.id,`<img src="${PortraitArt.url(u.id)}" alt="">`)}<span><b>${u.name}</b><small>${u.role} · 사거리 ${u.rng}</small><em>${status}</em></span>
      </button>`;
    };
    sheet.innerHTML=`<header><h2 id="catalogTitle">${pool.name}</h2><span>미보유 ${newUnits.length} / ${pool.units.length}명</span>
      <button type="button" data-close aria-label="닫기">×</button></header>
      <p>${rules}</p><div class="supplyFilters">
        <small>대원별 확률 ${(100/pool.units.length).toFixed(2)}% · 중복 시 전용 조각 +10</small>
        <label><input type="checkbox" data-unowned> 미보유만</label>
        <select aria-label="병과 필터"><option value="">전체 병과</option>${Array.from(new Set(sorted.map(u=>u.role)),r=>'<option>'+r+'</option>').join('')}</select>
      </div>
      <div class="supplyRoster">${sorted.map(tile).join('')}</div>
      <footer><span aria-live="polite"></span><button type="button" data-pin aria-pressed="false">비교 고정</button><button type="button" data-inspect>상세 보기</button>
      ${canChoose?'<button type="button" class="primary" data-claim>선택권 1장 사용</button>':''}</footer>`;
    document.body.append(sheet);
    sheet.onclose=()=>sheet.remove();
    sheet.onkeydown=e=>e.stopPropagation();
    sheet.querySelector('[data-close]').onclick=()=>sheet.close();
    const claim=sheet.querySelector('[data-claim]'),info=sheet.querySelector('footer span');
    const roster=sheet.querySelector('.supplyRoster'),buttons=[...roster.children];
    const role=sheet.querySelector('select'),missingOnly=sheet.querySelector('[data-unowned]');
    const inspect=sheet.querySelector('[data-inspect]'),pin=sheet.querySelector('[data-pin]');
    let selected,base=sorted.find(u=>u.id===prior.pin);
    function describe(){
      info.textContent=!selected?'조건에 맞는 대원이 없습니다':selected.name+' · '+
        (base?compare(selected,base):FactionRegistry.get(selected.faction).n+'　◆'+selected.cost);
      pin.setAttribute('aria-pressed',String(!!base));
      pin.textContent=base?'비교 해제':'비교 고정';
      inspect.disabled=!selected;pin.disabled=!base&&!selected;
      if(claim)claim.disabled=!newUnits.includes(selected);
    }
    function pick(button){
      roster.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed','false');
      button?.setAttribute('aria-pressed','true');
      selected=button&&unitById(button.dataset.eliteId);
      describe();
    }
    function filter(id){
      buttons.forEach((b,i)=>b.hidden=!!((role.value&&role.value!==sorted[i].role)||
        (missingOnly.checked&&!b.hasAttribute('data-missing'))));
      pick(buttons.find(b=>!b.hidden&&b.dataset.eliteId===id)||buttons.find(b=>!b.hidden));
      roster.scrollTop=0;
    }
    for(const button of buttons)button.onclick=()=>pick(button);
    pin.onclick=()=>{base=base?null:selected;describe()};
    role.value=prior.role||'';missingOnly.checked=prior.missing===true;
    role.onchange=missingOnly.onchange=()=>filter(selected?.id);
    filter(prior.id);
    inspect.onclick=()=>{
      if(!sheet.open||!selected||name!==activeProfile||epoch!==profileData?.rewardBook.epoch)return;
      const saved={role:role.value,missing:missingOnly.checked,pin:base?.id,id:selected.id,top:roster.scrollTop};
      sheet.close();
      Expedition.openElite(selected.id,()=>{
        if(name!==activeProfile||epoch!==profileData?.rewardBook.epoch)return;
        showMenu('shop');openPool(team,saved);
      });
    };
    if(claim)claim.onclick=async()=>{
      if(!sheet.open||claim.disabled||owner!==profileData||name!==activeProfile||owner.master||supplyPending||SupplyReveal.busy)return;
      const id=selected.id;
      sheet.inert=true;sheet.oncancel=e=>e.preventDefault();
      supplyPending=true;
      try{
        const result=await economicChange(name,epoch,data=>
          owner===profileData&&!owner.master&&name===activeProfile&&Recruitment.choose(data,team,id,ticket.serial));
        sheet.close();
        if(owner!==profileData||name!==activeProfile||menu!=='shop')return;
        if(!result){renderMenu();return rejectAction('선택권과 보유 명단을 다시 확인하세요')}
        await SupplyReveal.open([result],team);
        if(name===activeProfile&&menu==='shop')renderMenu();
      }finally{
        supplyPending=false;
        if(sheet.open)sheet.close();
      }
    };
    sheet.showModal();
    if(prior.id){
      roster.scrollTop=prior.top||0;
      roster.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
    }
  }
  async function formation(id){
    const u=unitById(id),owner=profileData;
    if(!u||!owner.owned[u.faction].includes(id))return;
    if(prefFaction!==u.faction&&!await changeFaction(u.faction))return;
    if(owner!==profileData||prefFaction!==u.faction)return;
    showMenu('deck');
    const focus=pane.querySelector('[data-pick="'+id+'"]');
    focus?.closest('.crewTile')?.classList.add('arrivalFocus');
    focus?.scrollIntoView({block:'nearest',inline:'nearest'});
    focus?.focus({preventScroll:true});
    if(!deck.includes(id))toast(deck.length===DECK_SIZE?'교체할 대원을 내린 후 '+u.name+'의 ＋를 누르세요':u.name+'의 ＋를 눌러 탑승시키세요');
  }
  function growthPath(data,id,mission=1){
    const g=EliteGrowth.status(data,id);
    if(!g.cost||data.master)return '';
    if(g.ready){
      const u=unitById(id),before=EliteGrowth.stats(u,g),after=EliteGrowth.stats(u,{...g,level:g.level+1});
      const attack=after.atk-before.atk;
      return 'Lv.'+g.level+' → '+(g.level+1)+' · 체력 +'+(after.hp-before.hp)+
        (attack?' · 공격 +'+attack:' · 방어 +'+Number(((after.defense-before.defense)*100).toFixed(2))+'%p');
    }
    const left=g.cost-g.fragments,prefix='Lv.'+(g.level+1)+'까지 '+left+'조각 · ';
    if(CampaignRewards.hasRegion(data))return prefix+'캡틴 출격 승리 '+left+'회 (회당 +1)';
    const first=mission-missionNumber(mission)+1,faction=unitById(id).faction;
    const pending=Array.from({length:5},(_,i)=>first+i).filter(n=>!CampaignRewards.done(data,faction,n)).length;
    const retries=Math.max(0,left-pending-10);
    const path=left<=pending?'캡틴 출격 승리 '+left+'회':
      '남은 작전 '+pending+'회 모두 캡틴 출격 승리'+(retries?' 후 추가 '+retries+'승':' 시 성장 가능');
    return prefix+'첫 지역 완주 +10 (계정당 1회) · '+path;
  }
  function summary(r){
    const a=state?.attempt;
    const leaderId=r.mode==='campaign'&&!r.fragmentsOnly&&a?.profile===activeProfile&&
      a.epoch===profileData.rewardBook.epoch&&profileData.owned[r.faction]?.includes(a.leader)?a.leader:null;
    const id=r.regionCaptain||r.captain||leaderId;
    const g=id&&EliteGrowth.status(profileData,id);
    const caption=g&&(g.ready?'성장 가능':g.cost?g.fragments+' / '+g.cost+' 조각':'최고 레벨');
    const bonus=r.regionCaptain?'<div>첫 지역 완주 · '+unitById(r.regionCaptain).name+' 조각 +10</div>':'';
    const leader=id?'<button type="button" data-grow="'+id+'" '+(g.ready?'data-ready':'')+'>'+unitById(id).name+' · '+caption+' ›'+
      (g.cost?'<progress aria-label="다음 레벨에 필요한 조각" value="'+Math.min(g.fragments,g.cost)+'" max="'+g.cost+'"></progress>':'')+'</button>':'';
    const recruits=r.members.filter(m=>m.status==='joined').map(m=>
      '<button type="button" data-board="'+m.id+'">'+unitById(m.id).name+' 편성 ›</button>').join('');
    const hint=id&&growthPath(profileData,id,r.stageId);
    return !id&&!recruits?'':bonus+'<div class="reportProgress">'+leader+recruits+'</div>'+
      (hint?'<small class="captainPath">'+hint+'</small>':'');
  }
  function bindReport(panel){
    for(const b of panel.querySelectorAll('[data-board]'))b.onclick=()=>formation(b.dataset.board);
    for(const b of panel.querySelectorAll('[data-grow]'))b.onclick=()=>Expedition.openElite(b.dataset.grow,()=>showMenu('result'));
  }
  return {supplyInfo,openPool,formation,summary,bindReport,growthPath,compare};
})();
