const Hangar=(()=>{
  const {analyze,differences,reinforce,skills,suggestions,valid,encode,decode}=FormationTactics;
  const pages={study:'전술 조합',swap:'교체 비교',hand:'첫 손패',share:'이름·공유'};
  const meta=(f=prefFaction,n=activePreset)=>profileData?.master?{}:profileData?.rewardBook?.hangar?.[f+'|'+n]||{};
  const label=(f=prefFaction,n=activePreset)=>meta(f,n).name||squadNames[n-1];
  const face=(id,cls='')=>`<img class="${cls}" alt="" draggable="false" src="${tokenUrl(unitById(id))}">`;
  function portraits(){
    const id=meta().token;
    return deck.includes(id)?[id,...deck.filter(x=>x!==id)].slice(0,3):deck.slice(0,3);
  }
  function line(summary){
    const id=portraits()[0],stats=analyze(deck);
    const hint=stats.links[0]?.title||'연계 탐색';
    return `<div class="hangarLine" data-team="${prefFaction}">${summary}
      <button type="button" id="hangarStudy" aria-haspopup="dialog">${id?face(id):''}
        <b>${label()}</b><span>${hint}</span><em>전술 조합 ›</em></button>
      <button type="button" id="hangarSwap" aria-haspopup="dialog">교체 비교 ›</button></div>`;
  }
  function bind(){
    $('hangarStudy').onclick=()=>open('study');
    $('hangarSwap').onclick=()=>open('swap');
    if(deck.length===DECK_SIZE)for(const b of pane.querySelectorAll('.crewTile:not(.aboard) [data-pick]:enabled')){
      b.setAttribute('aria-label',unitById(b.dataset.pick).name+' 교체 비교');
      b.setAttribute('aria-haspopup','dialog');
      b.textContent='⇄';
      b.onclick=()=>open('swap',b.dataset.pick);
    }
  }
  function open(tab,incoming=null){
    if(pendingSquad===profileData||document.querySelector('dialog.hangar'))return;
    const owner=activeProfile,profile=profileData,presets=profile.presets,epoch=profile.rewardBook.epoch;
    const team=prefFaction,slot=activePreset,master=!!profile.master,baseline=deck.slice(),trigger=$('hangarStudy');
    const owned=()=>usableRoster(team);
    const starters=suggestions(team,owned());
    const tagList=new Map(SkillCatalog.entries().filter(s=>s.kind==='active').map(s=>[s.id,s.tags]));
    const tags=u=>[...new Set(skills(u).flatMap(s=>tagList.get(s.id)||[]))];
    const same=()=>owner===activeProfile&&profileData===profile&&presets===profile.presets&&epoch===profile.rewardBook.epoch&&
      master===!!profile.master&&team===prefFaction&&activePreset===slot&&sameData(deck,baseline)&&trigger.isConnected;
    const sorted=FactionRegistry.roster(team).slice().sort((a,b)=>Number(owned().includes(b.id))-Number(owned().includes(a.id))||a.cost-b.cost);
    const roleMatch=baseline.findIndex((id,i)=>incoming&&i&&unitById(id).role===unitById(incoming).role);
    let seat=roleMatch>0?roleMatch:Math.min(DECK_SIZE-1,baseline.length),candidate=incoming;
    let work=baseline.slice(),equal=false,busy=false,notice='',entry='',filter='',mineOnly=false;
    let title=meta().name||'',token=portraits()[0],savedMeta=false;
    const modal=document.createElement('dialog');
    modal.className='hangar';modal.dataset.team=team;modal.setAttribute('aria-label','스쿼드 전술 편성');
    const q=s=>modal.querySelector(s);
    const observer=new MutationObserver(()=>{if(!trigger.isConnected)modal.close()});
    observer.observe(pane,{childList:true});
    modal.onclose=()=>{observer.disconnect();modal.remove()};
    modal.oncancel=e=>{if(busy)e.preventDefault()};
    document.body.append(modal);
    const preview=()=>{
      const next=work.slice();
      if(candidate)next[seat]=candidate;
      return next;
    };
    const choose=ids=>{candidate=null;work=ids.slice();seat=Math.min(work.length,DECK_SIZE-1);filter='';mineOnly=false};
    const missing=ids=>ids.filter(id=>!owned().includes(id));
    const name=id=>unitById(id).name;
    const lead=id=>id&&globalThis.CoriumLead?.describe(id);
    const leadTip=id=>{
      const info=lead(id);
      return info?`<p class="fgLead"><b>캡틴 · ${info.name}</b> ${info.text}</p>`:'';
    };
    const tabBar=()=>`<header><h2>${FactionRegistry.get(team).n} <em>${squadCodes[slot-1]}</em></h2>
      <nav aria-label="편성 도구">${Object.entries(pages).map(([id,t])=>`<button data-nav="${id}" aria-pressed="${id===tab}">${t}</button>`).join('')}</nav>
      <button data-close aria-label="편성 도구 닫기">×</button></header>`;
    function lineup(ids){
      return `<div class="fgLineup">${Array.from({length:DECK_SIZE},(_,i)=>{
        const id=ids[i],u=id&&unitById(id),active=tab==='swap'&&i===seat,locked=id&&!owned().includes(id);
        if(!id)return `<button data-seat="${i}" aria-pressed="${active}" ${i>work.length?'disabled':''}>＋ 빈자리</button>`;
        return `<button data-seat="${i}" aria-pressed="${active}" class="${locked?'fgLocked':''}"
          aria-label="${i+1}번 ${i?'':'캡틴 '}${u.name} ${locked?'미보유 ':''}교체">
          ${tokenFront(EliteGrowth.stats(u,EliteGrowth.status(profile,id)),true)}<span><small>${i===0?'캡틴 · ':''}${locked?'미보유':u.role} ◆${u.cost}</small>
          <b>${u.name}</b><em>${skills(u).at(-1)?.name||u.role}</em></span></button>`;
      }).join('')}</div>`;
    }
    function study(ids){
      const r=analyze(ids);
      const counts=new Map();
      for(const u of r.units)for(const key of tags(u))counts.set(key,(counts.get(key)||0)+1);
      const tagsLabel=[...counts].sort((a,b)=>b[1]-a[1]).map(([key,count])=>`<button data-tag="${key}">#${key} ${count}</button>`).join('');
      const links=r.links.map(({a,b,title,extra,tip,first,second})=>`<article class="${extra?'fgChain':''}">
        <h4>${extra?'<em>연계</em> '+extra:title}</h4>
        <b>${first} → ${second}</b><small>${a.name} · ${b.name}</small><p>${tip}</p></article>`).join('');
      const balance=Object.entries(r.counts).map(([k,n])=>`<button type="button" data-need="${k}" class="${n?'':'fgGap'}"
        aria-label="${k} ${n}명 · 보강 후보 비교" ${!ids.length||n===DECK_SIZE?'disabled':''}><span>${k} <b>${n}</b></span>
        <span aria-hidden="true">${Array.from({length:DECK_SIZE},(_,i)=>i<n?'<i class="on"></i>':'<i></i>').join('')}</span></button>`).join('');
      const examples=starters.map(({ids,filled,name},i)=>`<article class="fgTheme">
        <h4>${name}</h4><div>${ids.map(id=>face(id,owned().includes(id)?'':'fgLocked')).join('')}</div>
        <button data-theme="${i}">${missing(ids).length?'미보유 '+missing(ids).length+'명 포함':'추천 편성'} 보기</button>
        ${filled&&missing(ids).length?`<button data-fit="${i}">보유 대원으로</button>`:''}</article>`).join('');
      const addLink=ids.length===DECK_SIZE&&!r.links.some(l=>l.extra)?
        `<button data-complete aria-label="${starters[0].extra} 조합 미리 보기">＋ ${starters[0].extra}</button>`:'';
      return `<section class="fgStudy"><div><h3>연계 전술 ${addLink||'<small>'+r.links.length+'가지</small>'}</h3>
        ${links||'<p>추천 편성에서 연계 확인</p>'}</div>
        <div><h3>전력 분석 <small>눌러서 보강</small></h3><div class="fgBalance">${balance}</div>
          ${r.units.length?`<p><b>강점</b> ${r.strength}</p><p><b>주의</b> ${r.weakness}</p>`:''}
          <div class="fgTags">${tagsLabel}</div>${leadTip(ids[0])}
          <h3>추천 스쿼드</h3><div class="fgThemes">${examples}</div>
        </div></section>`;
    }
    function hand(ids){
      const {pairs,ready}=analyze(ids);
      if(ids.length!==DECK_SIZE)return `<p>${DECK_SIZE}명 편성 후 확인 가능</p>`;
      return `<section><h3>첫 손패 동시 출격 <strong>${ready} / ${pairs.length}</strong><small>시작 ◆${CFG.openingCorium} · 교환 전</small></h3>
        <div class="fgPairs">${pairs.map(({a,b,cost,gap},i)=>`<button data-pair="${i}" ${gap?'':'data-ready'}>
          <span>${a.name} · ${b.name}</span><b>◆${cost}</b><small>${gap?'−'+gap:'가능'}</small></button>`).join('')}</div></section>`;
    }
    function comparison(){
      const out=work[seat],to=candidate;
      if(!to)return `<h3>${out?name(out)+' 교체':'대원 추가'}</h3>
        <p>교체할 자리 → 후보 선택</p>
        <p>미보유 대원도 비교 가능</p>${seat===0?leadTip(out):''}`;
      const stats=id=>id&&EliteGrowth.stats(unitById(id),equal?{level:1}:EliteGrowth.status(profile,id));
      const level=id=>equal?1:EliteGrowth.status(profile,id).level;
      const a=stats(out),b=stats(to),base=analyze(work),next=analyze(preview());
      const actions=u=>u?skills(u).map(s=>s.name).join(' · '):'';
      const want=!owned().includes(to)&&globalThis.CoriumTreasury?.wanted;
      const wanted=want&&globalThis.CoriumTreasury.wanted(to);
      const stat=(label,key)=>{
        const scale=n=>key==='defense'?Number((100*n).toFixed(1))+'%':n;
        const diff=a&&(b[key]-a[key])*(key==='cost'?-1:1);
        return `<div><small>${label}</small>${a?'<span>'+scale(a[key])+'</span>':''}<b class="${diff>0?'gain':diff<0?'loss':''}">${scale(b[key])}</b></div>`;
      };
      const {gained,lost}=differences(base,next);
      const diff=(items,add)=>items.map(({extra,title,tip})=>
        `<p class="fgDelta ${add?'gain':'loss'}"><b>${add?'＋':'−'} ${extra||title}</b>${add?' · '+tip:''}</p>`).join('');
      const shifts=Object.keys(base.counts).filter(k=>base.counts[k]!==next.counts[k]).map(k=>
        `<span class="${base.counts[k]<next.counts[k]?'gain':'loss'}">${k} ${base.counts[k]}→${next.counts[k]}</span>`).join('');
      return `<div class="fgControls"><button data-equal aria-pressed="${equal}">${equal?'동일 Lv.1':'현재 레벨'}</button>
        ${want?`<button data-wish="${to}" aria-pressed="${wanted}">${wanted?'★ 찜 해제':'☆ 찜하기'}</button>`:''}
        ${out?'<button data-undo>교체 취소</button>':''}</div>
        <p>${a?`${a.name} Lv.${level(out)} → `:''}<b>${b.name} Lv.${level(to)}</b></p>
        <div class="fgShifts">${shifts}</div>
        ${diff(gained,true)}${diff(lost,false)}
        <div class="fgStats">${[['체력','hp'],['공격','atk'],['방어','defense'],['이동','mov'],['사거리','rng'],['비용','cost']].map(x=>stat(...x)).join('')}</div>
        <p>${a?actions(a)+' → ':''}<b>${actions(b)}</b></p>
        ${next.units.length===DECK_SIZE&&base.units.length===DECK_SIZE?`<p>첫 손패 동시 출격　${base.ready} → <b>${next.ready} / ${next.pairs.length}</b></p>`:''}
        ${seat===0?leadTip(to):''}`;
    }
    function swap(){
      const roles=[...new Set(sorted.map(u=>u.role))],effects=[...new Set(sorted.flatMap(tags))];
      const options=opts=>opts.map(r=>`<option ${r===filter?'selected':''}>${r}</option>`).join('');
      const opts=sorted.filter(u=>!work.includes(u.id)&&(!filter||u.role===filter||tags(u).includes(filter.slice(1))&&filter.startsWith('#'))&&(!mineOnly||owned().includes(u.id)));
      return `<section class="fgSwap"><div><div class="fgControls"><select aria-label="병과와 전술 태그" data-role>
        <option value="">병과·태그 전체</option><optgroup label="병과">${options(roles)}</optgroup>
        <optgroup label="액티브 전술">${options(effects.map(t=>'#'+t))}</optgroup></select>
        <button data-mine aria-pressed="${mineOnly}">보유만</button></div>
        <div class="fgOptions">${opts.map(u=>`<button data-add="${u.id}" aria-pressed="${candidate===u.id}">
          ${face(u.id,owned().includes(u.id)?'':'fgLocked')}<span><b>${u.name}</b><small>${u.role} · ◆${u.cost}${owned().includes(u.id)?'':' · 미보유'}</small></span></button>`).join('')||'<p>조건에 맞는 대원이 없어요</p>'}</div></div>
        <div class="fgCompare">${comparison()}</div></section>`;
    }
    function share(ids){
      const code=encode(ids,team);
      return `<section class="fgShare"><div><h3>${squadCodes[slot-1]} · 저장된 스쿼드</h3>
        ${master?'<p>마스터 모드에서는 이름과 대표 토큰을 저장하지 않아요</p>':
          `<label>이름<input data-name maxlength="10" placeholder="${squadNames[slot-1]}"></label>
          <label>대표 토큰<select data-cover ${baseline.length?'':'disabled'}>${baseline.map(id=>`<option value="${id}" ${token===id?'selected':''}>${name(id)}</option>`).join('')}</select></label>
          <button data-save>이름·토큰 저장</button>`}</div>
        <div><h3>${sameData(ids,baseline)?'내 편성':'미리 보는 편성'} 코드</h3>
          ${code?`<div class="fgControls"><input readonly data-code aria-label="편성 코드" value="${code}"><button data-copy>복사</button></div>`:`<p>${DECK_SIZE}명을 먼저 편성하세요</p>`}
          <div class="fgControls"><input type="text" aria-label="받은 코드" data-input maxlength="40" placeholder="받은 코드 붙여넣기" autocomplete="off" spellcheck="false"><button data-load>읽기</button></div>
          <p>캡틴과 탑승 순서만 공유</p>
        </div></section>`;
    }

    const message=text=>{q('[role=status]').textContent=text};
    function render(focus){
      const ids=preview(),count=missing(ids).length,dirty=!sameData(ids,baseline);
      const summary=count?'미보유 '+count+'명 · 미리 보기':dirty?
        (candidate&&work[seat]?name(work[seat])+' → '+name(candidate):'미리 보는 편성'):
        label()+' · '+ids.length+'/'+DECK_SIZE;
      const content={study,swap,hand,share}[tab](ids);
      const scroll=q('.fgOptions')?.scrollTop||0;
      modal.innerHTML=tabBar()+lineup(ids)+`<div class="fgContent">${content}</div>
        <footer><span role="status" aria-live="polite"></span>
        ${count?'<button data-replace-missing>미보유 교체 ›</button>':''}
        ${dirty?'<button data-reset>원래 편성</button>':''}
        <button data-apply ${!dirty||count||!valid(ids,team)?'disabled':''}>${candidate&&sameData(work,baseline)&&work[seat]?'한 명 교체':'편성 적용'}</button></footer>`;
      if(tab==='share'){
        if(q('[data-name]'))q('[data-name]').value=title;
        q('[data-input]').value=entry;
      }
      if(tab==='swap'){
        const list=q('.fgOptions');list.scrollTop=scroll;
        const selected=list.querySelector('[aria-pressed=true]');
        if(selected){
          const card=selected.getBoundingClientRect(),area=list.getBoundingClientRect();
          if(card.bottom>area.bottom||card.top<area.top)list.scrollTop+=card.top-area.top;
        }
      }
      if(focus)q(focus)?.focus({preventScroll:true});
      message(notice||(tab==='hand'&&ids.length===DECK_SIZE?'조합 선택 · 무료 교환 확인':summary));notice='';
    }
    async function locked(action){
      busy=true;modal.setAttribute('aria-busy','true');
      try{return await action()}catch{return false}
      finally{busy=false;modal.removeAttribute('aria-busy')}
    }
    function stale(){
      if(same())return false;
      modal.close();
      if(menu==='deck')renderMenu(true);
      rejectAction('편성이 변경됐습니다 다시 확인하세요');
      return true;
    }
    async function apply(){
      const ids=preview();
      if(!valid(ids,team)||missing(ids).length||sameData(ids,baseline))return;
      const saved=await locked(()=>commitManualSquad(ids));
      if(!saved&&same())return message('저장 실패 · 원래 편성을 유지했습니다');
      modal.close();
      if(profileData!==profile||team!==prefFaction||slot!==activePreset||menu!=='deck')return;
      renderMenu(true);
      if(saved&&sameData(deck,ids)){
        Feedback.enter(pane.querySelector('.boardedGrid'));uiSound('formation');
        $('hangarStudy')?.focus({preventScroll:true});
      }
    }
    async function saveIdentity(){
      const n=title.trim(),k=team+'|'+slot;
      if(master)return;
      if(!/^[가-힣A-Za-z0-9 _-]{0,10}$/.test(n))return message('한글·영문·숫자·공백·밑줄·붙임표로 10자 이내');
      const id=token||null;
      const saved=await locked(()=>economicChange(owner,epoch,data=>{
        if(!same()||id&&(!baseline.includes(id)||!data.owned[team].includes(id)))return false;
        const table=data.rewardBook.hangar??={};
        table[k]={name:n,token:id};
        return true;
      }));
      if(stale())return;
      savedMeta||=!!saved;
      message(saved?'저장된 스쿼드에 적용했습니다':'저장 실패 · 다시 확인하세요');
    }
    modal.addEventListener('close',()=>{
      if(savedMeta&&same()&&menu==='deck')renderMenu(true);
    });
    modal.oninput=e=>{
      if(e.target.matches('[data-name]'))title=e.target.value;
      if(e.target.matches('[data-input]'))entry=e.target.value;
    };
    modal.onchange=e=>{
      if(e.target.matches('[data-cover]'))token=e.target.value;
      if(e.target.matches('[data-role]')){filter=e.target.value;render('[data-role]');q('.fgOptions').scrollTop=0}
    };
    modal.onclick=async event=>{
      const button=event.target.closest('button');
      if(!button||button.disabled||busy||stale())return;
      modal.classList.remove('arriving');
      const d=button.dataset;
      if('close' in d)return modal.close();
      if('apply' in d)return apply();
      if('save' in d)return saveIdentity();
      if('pair' in d){
        const p=analyze(preview()).pairs[+d.pair];
        for(const item of modal.querySelectorAll('[data-pair]'))item.setAttribute('aria-pressed',String(button===item));
        if(!p.gap)return message('함께 출격 가능 · 남는 코리움 ◆'+(CFG.openingCorium-p.cost));
        if(!p.alternatives.length)return message('◆'+p.gap+' 부족 · 무료 교환으로는 동시 출격 불가');
        return message(p.keep.name+' 유지 · 무료 교환으로 두 명 출격 '+p.alternatives.length+'/'+(DECK_SIZE-2));
      }
      if('copy' in d){
        const code=q('[data-code]');
        code.focus();code.select();code.setSelectionRange(0,code.value.length);
        const result=await locked(async()=>{await navigator.clipboard.writeText(code.value);return true});
        if(!modal.open)return;
        return message(result?'편성 코드를 복사했습니다':'선택한 코드를 길게 눌러 복사하세요');
      }
      if('load' in d){
        const result=decode(entry);
        if(!result)return message('올바른 편성 코드를 입력하세요');
        if(team!==result.team)return message(FactionRegistry.get(result.team).n+' 탭에서 불러오세요');
        choose(result.ids);tab='study';
      }else if('wish' in d){
        const on=await locked(()=>globalThis.CoriumTreasury.toggle(d.wish));
        if(stale())return;
        notice=on===null?'찜 목록을 확인하세요':on?'찜 목록에 추가했습니다':'찜을 해제했습니다';
      }else if('complete' in d){
        const option=FormationTactics.complete(preview(),team,owned());
        if(option)choose(option.ids);
      }else if('need' in d){
        const next=preview(),choice=reinforce(next,team,owned(),d.need);
        if(!choice)return message(d.need+' 인원을 늘릴 후보 없음');
        work=next;seat=choice.seat;candidate=choice.id;tab='swap';mineOnly=false;filter='';
        notice=d.need+' 보강 · '+name(choice.id)+(choice.owned?'':' · 미보유');
      }else if('replaceMissing' in d){
        // Preserve the imported order and any tentative replacement. Never write until Apply.
        const ids=preview(),first=ids.findIndex(id=>!owned().includes(id));
        if(first<0)return;
        choose(ids);seat=first;tab='swap';mineOnly=true;
        return render('[data-seat="'+seat+'"]');
      }else if('seat' in d){
        seat=+d.seat;tab='swap';
      }else if('tag' in d){
        tab='swap';filter='#'+d.tag;mineOnly=false;
      }else if('add' in d){
        candidate=d.add;
      }else if('undo' in d)candidate=null;
      else if('reset' in d)choose(baseline);
      else if('theme' in d)choose(starters[+d.theme].ids);
      else if('fit' in d)choose(starters[+d.fit].filled);
      else if('equal' in d)equal=!equal;
      else if('mine' in d)mineOnly=!mineOnly;
      else if('nav' in d)tab=d.nav;
      const attr=button.getAttributeNames().find(a=>a.startsWith('data-'));
      render(attr?'['+attr+'="'+button.getAttribute(attr)+'"]':null);
      if('mine' in d||'tag' in d)q('.fgOptions').scrollTop=0;
    };
    render();modal.classList.add('arriving');modal.showModal();
  }
  return {label,line,bind,portraits};
})();
