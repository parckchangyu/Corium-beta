// One collection surface, shared by the supply bay, faction hall and report.
globalThis.CoriumTreasury=(()=>{
  const B=TreasuryBook;
  const labels={pick:'첫 영입',roster:'전시실',sets:'수집 보상',pair:'연계 시연'};
  const scenes={
    union:{cast:['U16','U05'],title:'집중 사격대',hint:'표식을 먼저 걸면 강타의 피해가 얼마나 커질까?',orders:['표식 → 강타','강타 → 표식']},
    black_comet:{cast:['B13','B16'],title:'고철 덫',hint:'상대가 끌려올 빈칸에 지뢰를 먼저 깔아 보자',orders:['지뢰 → 갈고리','갈고리 → 지뢰']},
    astra:{cast:['A19','A11','A02'],title:'생명의 교차점',hint:'씨앗 위에 선 시아레트가 누구와 자리를 바꾸면 부상자가 회복될까?',orders:['부상자와 전이','시전자와 전이']},
    monarch:{cast:['M02','M06','M01'],title:'계승의 서약',hint:'깃발을 밟기 전후로 벨릭의 보호막이 달라질까?',orders:['돌진 → 방패','방패 → 돌진']}
  };
  const comments={
    U16:'강타 직전에 표식을 걸어 아군의 피해를 모으세요',U12:'아군 뒤에서 적 지원병까지 저격하세요',U05:'표식이 남아 있을 때 강타로 마무리하세요',
    B16:'갈고리로 끌어올 칸에 지뢰를 설치하세요',B13:'고철 폭탄 근처로 적을 끌어오세요',B17:'히죽과 함께 ◆300으로 출격할 수 있어요',
    A19:'씨앗을 깔고 공명 전이로 부상자를 옮기세요',A12:'이동력이 낮아 첫 사격 위치가 중요해요',A07:'생명 흡수로 버틴 뒤 시아레트와 위치를 바꾸세요',
    M01:'깃발을 밟은 기사에게 더 큰 보호막을 주세요',M15:'니벨이 묶은 적에게 심판의 종을 울리세요',M20:'비용을 아끼며 돌진으로 선봉을 따라가세요'
  };
  const teams=()=>FactionRegistry.active().map(f=>f.id).filter(f=>Object.hasOwn(scenes,f));
  const tag=f=>FactionRegistry.get(f).n;
  const row=()=>profileData.rewardBook.treasury;
  const wish=id=>row()?.wishes.includes(id)===true;
  const have=id=>B.has(profileData,id);
  const available=f=>B.ready(profileData)&&B.offers(profileData,f).length;
  const setReady=f=>!profileData.master&&B.rewards(profileData,f).some(r=>r.earned&&!r.claimed);
  const mark=f=>`<svg viewBox="0 0 64 64" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${Expedition.supplySeal(f)}"/></svg>`;
  const portrait=id=>`<img src="${PortraitArt.url(id)}" alt="" draggable="false">`;
  const tally=f=>profileData.owned[f].length+'/'+FactionRegistry.roster(f).length;
  const unchanged=(owner,name,epoch)=>owner&&owner===profileData&&name===activeProfile&&epoch===profileData.rewardBook.epoch;
  async function update(fn){
    const owner=profileData,name=activeProfile,epoch=owner.rewardBook.epoch;
    if(!name||owner.master||supplyPending||SupplyReveal.busy||globalThis.Training?.claiming?.())return false;
    const ok=await economicChange(name,epoch,d=>unchanged(owner,name,epoch)&&!owner.master&&fn(d));
    return unchanged(owner,name,epoch)&&ok;
  }
  async function toggle(id){
    const next=!wish(id);
    return await update(d=>B.wish(d,id,next))?next:null;
  }
  function entry(f,place){
    const canPick=place!=='house'&&(available(f)||place==='shop'&&teams().some(available));
    const bonus=place==='shop'?teams().some(setReady):setReady(f);
    const target=canPick?'pick':bonus?'sets':place==='shop'&&!row()?.picked?'pick':'roster';
    const name=place==='house'?'전시실':canPick?'첫 승리 · 무료 영입':bonus?'수집 보상':'엘리트 수집';
    const dest=canPick&&!available(f)?teams().find(available):place==='shop'&&bonus&&!canPick?teams().find(setReady):f;
    return `<button type="button" class="vaultEntry" data-vault-go="${dest}" data-at="${target}" aria-haspopup="dialog" ${canPick||bonus?'data-lit':''}>${name} ›</button>`;
  }
  function bind(base){
    for(const b of base.querySelectorAll('[data-vault-go]'))b.onclick=()=>open(b.dataset.vaultGo,b.dataset.at);
  }
  function report(r){
    if(!r||r.fragmentsOnly||profileData.master||state?.attempt?.profile!==activeProfile||
        state.attempt.epoch!==profileData.rewardBook.epoch)return '';
    const f=r.faction,free=r.mode==='campaign'&&available(f);
    const ids=state.winner===0?
      [...new Set((state.captains||[]).filter(u=>u.side===0&&have(u.id)).map(u=>u.id))]:[];
    const win=ids.length?'출격 숙련 +1 · '+ids.length+'명':'';
    if(!free&&!setReady(f)&&!win)return '';
    return `<div class="vaultReport">${entry(f,'report')}<small>${win}</small></div>`;
  }
  function promote(u){
    if(Feedback.reduced())return;
    const badge=$('sheetToken'),stage=$('eliteExhibit');
    badge?.animate?.([{transform:'rotateY(-80deg) scale(.7)'},{transform:'rotateY(12deg) scale(1.1)',offset:.72},{transform:'none'}],{duration:780,easing:'ease-out'});
    if(!stage)return;
    const glow=document.createElement('div');
    glow.className='vaultHalo';glow.setAttribute('aria-hidden','true');
    glow.style.color=SupplyReveal.tone(u.faction);glow.innerHTML=mark(u.faction);
    stage.append(glow);setTimeout(()=>glow.remove(),1500);
  }
  // Keep the faction seal and the registration marks behind the real token.
  // No new image files, texture downloads, timers or per-frame CPU work.
  function arrival(u){
    const crest=Expedition.supplySeal(u.faction);
    const sign=x=>`<path transform="translate(${x} 117) scale(.96)" fill-rule="evenodd" d="${crest}"/>`;
    return `<svg class="vaultEngraving" aria-hidden="true" viewBox="0 0 560 296">
      <g fill="currentColor" opacity=".58">${sign(38)}${sign(458)}
        <path d="M112 144h26l6 4-6 4h-26l6-4zM448 144h-26l-6 4 6 4h26l-6-4z"/>
      </g>
      <g fill="none" stroke="currentColor" opacity=".36">
        <path d="M8 112h108l20 20h18m398-20H444l-20 20h-18M8 184h108l20-20h18m398 20H444l-20-20h-18"/>
        <path stroke-width="3" d="M20 108h36m484 0h-36M20 188h36m484 0h-36"/>
        <circle cx="280" cy="148" r="124" stroke-dasharray="60 10 2 10 60 52.8" stroke-width="2"/>
        <circle cx="280" cy="148" r="118"/>
        <circle cx="280" cy="148" r="112" stroke-width="4" stroke-dasharray="1 7"/>
      </g>
      <path fill="currentColor" d="M274 24l6-7 6 7-6 7zM274 272l6-7 6 7-6 7zM149 148l7-6 7 6-7 6zM397 148l7-6 7 6-7 6z"/>
    </svg>`;
  }
  function open(team,tab='roster',id){
    if(!teams().includes(team)||!Object.hasOwn(labels,tab)||supplyPending||SupplyReveal.busy||
      globalThis.Training?.claiming?.()||document.querySelector('.vaultDialog[open]'))return;
    const owner=profileData,name=activeProfile,epoch=owner.rewardBook.epoch,from=menu;
    const current=()=>unchanged(owner,name,epoch)&&menu===from;
    const panel=document.createElement('dialog');
    panel.className='vaultDialog';panel.setAttribute('aria-label','엘리트 수집');
    const find=q=>panel.querySelector(q);
    let working=false,filter=false,note='';
    function redraw(key=null){
      panel.style.setProperty('--alloy',SupplyReveal.tone(team));
      const buttons=teams().map(f=>`<button type="button" data-team="${f}" aria-pressed="${f===team}" aria-label="${tag(f)} 보유 ${tally(f)}">${mark(f)}${tag(f)}<small>${tally(f)}</small></button>`).join('');
      const tabs=Object.entries(labels).map(([key,label])=>`<button type="button" data-tab="${key}" aria-pressed="${key===tab}" ${(key==='pick'&&available(team)||key==='sets'&&setReady(team))?'data-ready':''}>${label}</button>`).join('');
      const content={pick,roster,sets,pair}[tab]();
      panel.innerHTML=`<header>${buttons}<button type="button" data-close aria-label="닫기">×</button></header>
        <nav>${tabs}<output aria-live="polite">${note||tag(team)+' · '+tally(team)}</output></nav>
        <div class="vaultStage" data-page="${tab}">${content}</div>`;
      if(tab==='pair'){
        const scene=scenes[team],unit=unitById(scene.cast[0]);
        SkillBook.mountPreview({holder:unit.id,id:'pair',name:scene.title,kind:'pair',template:'pair'},unit,find('iframe'),find('.vaultMetric'));
      }
      if(key)find(key)?.focus({preventScroll:true});
    }
    const actionable=(u,can)=>!can||owner.master?'':`<button type="button" class="vaultPrimary" data-ask="${u.id}">영입</button>`;
    function pick(){
      const claimed=row().picked,offers=B.offers(owner,team),can=B.ready(owner);
      if(claimed||!offers.length){
        const u=claimed&&unitById(claimed);
        return `<article class="vaultDone">${u?RankInsignia.token(u):mark(team)}<div>
          <h2>${u?u.name+' 합류 완료':'보급 대상 전원 합류'}</h2>
          <p>${u?'첫 승리 영입은 계정당 한 번입니다':'다른 세력의 미보유 엘리트도 확인해 보세요'}</p>
          <button type="button" data-tab="pair">연계 시연</button>
          ${u?'<button type="button" data-board-unit="'+claimed+'">편성하기</button>':''}</div></article>`;
      }
      if(!offers.includes(id))id=offers[0];
      const u=unitById(id);
      const tiles=offers.map(key=>{
        const v=unitById(key);
        return `<button type="button" data-focus="${v.id}" aria-pressed="${v.id===id}">
          ${RankInsignia.token(v)}<b>${v.name}</b><small>${v.role} · ◆ ${v.cost}</small></button>`;
      }).join('');
      const condition=owner.master?'마스터 모드에서는 영입할 수 없습니다':(can?'무료 영입':'캠페인 첫 승리 후 무료 영입')+' · 전 세력에서 단 1명';
      return `<div class="vaultChoices">${tiles}</div><article class="vaultChoice">
        <div><small>${condition}</small>
        <p>${comments[id]||u.specialty}</p></div>
        <div class="vaultActions"><button type="button" data-unit="${id}">상세</button>${actionable(u,can)}</div></article>`;
    }
    function roster(){
      const pool=FactionRegistry.roster(team),wishes=pool.filter(u=>wish(u.id));
      if(!wishes.length)filter=false;
      const all=filter?wishes:pool;
      if(!all.some(u=>u.id===id))id=all[0].id;
      const u=unitById(id),n=row().wins[id]||0,owned=have(id),finish=row().finish[id]||0;
      const foil=B.finishes.map((title,i)=>`<button type="button" data-finish="${i}" aria-pressed="${finish===i}" ${i>B.unlocked(owner,id)||owner.master?'disabled':''}>${title}${i>B.unlocked(owner,id)?(i===1?' 3승':' 10승'):''}</button>`).join('');
      const source=CampaignRewards.policy.get(id),ticket=Recruitment.status(owner,team);
      const rule=source.kind==='campaign'?missionTitle(source.stage)+' 첫 승리':ticket.available?'세력 선택권 '+ticket.available+'장':tag(team)+' 상자 · 선택권 '+ticket.progress+'/10';
      const panels=all.map(v=>`<button type="button" data-focus="${v.id}" aria-pressed="${id===v.id}" class="${have(v.id)?'':'vacant'}" aria-label="${v.name} ${have(v.id)?'보유':wish(v.id)?'영입 희망':'미보유'}">
          ${portrait(v.id)}${wish(v.id)?'<strong>★</strong>':''}<small>${v.id}</small></button>`).join('');
      return `<article class="vaultDisplay">${RankInsignia.token(u)}<h2>${u.name}</h2>
        <small>${u.role} · ◆ ${u.cost}　${owned?'출격 '+n+'승':'미보유'}</small>
        ${owned?'<div class="vaultCoats">'+foil+'</div>':'<small>'+rule+'</small>'}
        <div class="vaultActions"><button type="button" data-unit="${id}">상세</button>
        ${owned?'<button type="button" data-board-unit="'+id+'">편성</button>':
          '<button type="button" data-wish="'+id+'" aria-pressed="'+wish(id)+'" '+(owner.master?'disabled':'')+'>'+(wish(id)?'★ 희망':'☆ 희망')+'</button>'}
        ${!owned?'<button type="button" data-source="'+id+'">획득처</button>':''}</div></article>
        <article class="vaultGrid"><div><button type="button" data-filter aria-pressed="${filter}" ${wishes.length?'':'disabled'}>★ 영입 희망 ${wishes.length}</button>
          <small>${owned?'출격 승리로 토큰 외형 해금':'★ 표시로 영입 목표 저장'}</small></div>
          <section>${panels}</section></article>`;
    }
    function sets(){
      const rewards=B.rewards(owner,team);
      const claim=r=>`<button type="button" data-bonus="${r.key}" ${r.claimed||!r.earned||owner.master?'disabled':'class="vaultPrimary"'}>${r.claimed?'수령 완료':'◇ '+r.gold+(r.earned&&!owner.master?' 받기':'')}</button>`;
      const goals=rewards.filter(r=>!r.ids).map(r=>`<div>
          <b>${r.need}명</b><progress max="${r.need}" value="${Math.min(r.count,r.need)}" aria-label="${r.need}명 수집"></progress>${claim(r)}</div>`);
      const rows=rewards.filter(r=>r.ids).map(r=>`<article><div><b>${r.name} · ${r.count}/${r.need}</b>${claim(r)}</div><section>${r.ids.map(k=>`<button type="button" data-view="${k}" class="${have(k)?'':'vacant'}">
          ${portrait(k)}<small>${unitById(k).name}</small></button>`).join('')}</section></article>`);
      return `<div class="vaultGoals">${goals.join('')}</div><div class="vaultGroups">${rows.join('')}</div>`;
    }
    function pair(){
      const scene=scenes[team];
      return `<div class="vaultMini"><iframe title="${scene.title} 연계 시연"></iframe><output class="vaultMetric">전장을 준비하는 중</output></div>
        <article class="vaultNotes"><h2>${scene.title}</h2><p>${scene.hint}</p>
        <div>${scene.cast.map(k=>`<button type="button" data-view="${k}" aria-label="${unitById(k).name} 전시실">${portrait(k)}<small>${unitById(k).name.split(' ').at(k[0]==='M'?-1:0)}</small></button>`).join('')}</div>
        ${scene.orders.map((label,i)=>`<button type="button" data-order="${i}" aria-pressed="${!i}">${label}</button>`).join('')}</article>`;
    }
    panel.oncancel=e=>{if(working)e.preventDefault()};
    panel.onclose=()=>panel.remove();
    panel.onkeydown=e=>e.stopPropagation();
    panel.onclick=async e=>{
      e.stopPropagation();
      const button=e.target.closest('button');
      if(!button||!panel.open||working||button.disabled)return;
      if(!current())return panel.close();
      const a=button.dataset;
      note='';
      if('close' in a)return panel.close();
      if(a.team||a.tab){
        team=a.team||team;tab=a.tab||tab;filter=false;id=null;
        return redraw(a.team?'[data-team="'+team+'"]':'[data-tab="'+tab+'"]');
      }
      if(a.focus||a.view){
        if(a.view){filter=false;tab='roster'}
        id=a.focus||a.view;
        return redraw('[data-focus="'+id+'"]');
      }
      if('filter' in a){filter=!filter;return redraw('[data-filter]')}
      if('order' in a){
        const frame=find('iframe');
        frame.dataset.reverse=a.order;
        frame.contentWindow?.SkillDemo?.pairOrder(a.order==='1');
        for(const b of panel.querySelectorAll('[data-order]'))b.setAttribute('aria-pressed',String(b===button));
        return;
      }
      if(a.unit||a.source||a.boardUnit){
        const key=a.unit||a.source||a.boardUnit;
        panel.close();
        if(a.boardUnit)return ExpeditionProgress.formation(key);
        const back=()=>{if(unchanged(owner,name,epoch)){showMenu(from);open(team,tab,key)}};
        if(a.source)return RewardUI.acquisition(unitById(key),()=>Expedition.openElite(key,back));
        return Expedition.openElite(key,back);
      }
      if(a.ask){
        const u=unitById(a.ask);
        find('.vaultChoice').innerHTML=`<div><small>계정당 1회 · 선택 후 변경 불가</small>
          <p>${u.name} 영입을 확정할까요?</p></div>
          <div class="vaultActions"><button type="button" class="vaultPrimary" data-choose="${u.id}">영입 확정</button>
          <button type="button" data-focus="${u.id}">취소</button></div>`;
        find('[data-choose]').focus({preventScroll:true});
        return;
      }
      working=true;panel.setAttribute('aria-busy','true');
      try{
        if(a.choose){
          const item=await update(d=>B.choose(d,team,a.choose));
          if(!current())return panel.close();
          if(!item){note='영입 상태를 확인하세요';return redraw()}
          panel.close();supplyPending=true;
          try{
            await SupplyReveal.open([item],team);
            if(current())renderMenu();
          }finally{supplyPending=false}
          return;
        }
        if(a.wish){
          const next=await toggle(a.wish);
          note=next===null?'다시 시도하세요':next?'영입 희망에 추가':'영입 희망에서 해제';
        }else if('finish' in a){
          const saved=await update(d=>B.coating(d,id,+a.finish));
          note=saved?B.finishes[+a.finish]+' 적용':'저장 상태를 확인하세요';
        }else if(a.bonus){
          const gold=await update(d=>B.claim(d,team,a.bonus));
          if(current())updateCreditReadout();
          note=gold?'◇ '+gold+' 수령':'이미 받았거나 저장할 수 없습니다';
        }
        if(current()){
          redraw();
          if(a.bonus)for(const b of pane.querySelectorAll('[data-vault-go]')){
            const holder=b.parentElement;
            if(b.closest('.supplyBay'))b.outerHTML=entry(prefFaction,'shop');
            else if(b.closest('.vaultReport'))b.outerHTML=entry(b.dataset.vaultGo,'report');
            else continue;
            bind(holder);
          }
        }else panel.close();
      }finally{working=false;panel.removeAttribute('aria-busy')}
    };
    document.body.append(panel);
    redraw();
    panel.showModal();
    find('[data-close]').focus({preventScroll:true});
  }
  return {open,wanted:wish,toggle,entry,bind,report,promote,arrival};
})();
