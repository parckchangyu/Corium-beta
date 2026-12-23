// Report overlays share the existing battle summary, roster and profile writer.
const RivalDesk=(()=>{
  const status=['승리','패배','무승부'];
  const label={win:'승',draw:'무',loss:'패'};
  const portrait=id=>`<img src="${PortraitArt.url(id)}" alt="">`;
  const token=id=>`<img src="${tokenUrl(unitById(id))}" alt="">`;
  const one=(el,selector)=>el.querySelector(selector);
  const units=ids=>ids.map(unitById);
  const sign=n=>(n>0?'+':'')+n.toLocaleString('ko-KR');
  const rank=row=>row.win>=10?'원정 사령관':row.win>=5?'선봉장':row.win>=3?'전술가':row.win?'개척자':'신임 지휘관';
  const stamp=earned=>`<svg viewBox="0 0 32 32" aria-hidden="true" class="rvStamp ${earned?'lit':''}">
    <path d="M3 3h7v3h3v3h6V6h3V3h7v8h-3v4h-3v11h-4v3h-6v-3H9V15H6v-4H3Z" fill="currentColor" opacity=".35"/>
    <path d="M13 5h6v3h3v3h3v9h-3v3h-3v3h-6v-3h-3v-3H7v-9h3V8h3Z" fill="currentColor"/>
    <path d="M15 9h2v4h4v3h-2v3h-2v2h-2v-2h-2v-3h-2v-3h4Z" fill="#142b34"/>
  </svg>`;
  function modal(title,kicker,region){
    const panel=document.createElement('dialog');
    panel.className='rvDesk';
    panel.setAttribute('aria-label',title);
    panel.dataset.region=region;
    panel.innerHTML=`<header><div><small>${kicker}</small><h2>${title}</h2></div>
      <button type="button" data-close aria-label="닫기">닫기 ×</button></header>
      <div class="rvBody" tabindex="0"></div><footer></footer>`;
    one(panel,'[data-close]').onclick=()=>panel.close();
    panel.onkeydown=e=>e.stopPropagation();
    panel.onclose=()=>panel.remove();
    document.body.append(panel);
    return panel;
  }
  function recordPanel(zone){
    const log=RivalRecord.current(profileData),{row,goal,earned}=log;
    const next=[1,3,5,10].find(n=>n>row.win);
    const panel=modal('개인 전적',Math.floor(row.month/100)+'년 '+row.month%100+'월 · 캠페인과 AI 대전',zone);
    const wins=`${row.win}승　${row.draw}무　${row.loss}패`;
    const list=log.recent.map(m=>{
      const r=CampaignRewards.readReceipt(profileData.rewardBook.attempts[m.id]);
      const title=r.mode==='arena'?'AI · '+sectorFor(r.stageId).name:missionTitle(r.stageId);
      return `<li data-result="${m.result}"><b>${label[m.result]}</b>
        <span>${title} · ${m.round}R</span>
        <span>${portrait(m.leader)}${unitById(m.leader).name}</span><span>${portrait(m.foe)}${unitById(m.foe).name}</span></li>`;
    }).join('');
    one(panel,'.rvBody').innerHTML=`<div class="rvLedger">
      <section>${stamp(row.win>0)}<div><small>이번 달 칭호 · ${wins}</small>
      <b>${rank(row)}</b><span>${next?next+'승까지 '+(next-row.win)+'승 남음':'최고 칭호 획득'} · 승리한 캡틴 ${row.leaders.length}명</span>
      <progress max="10" value="${Math.min(row.win,10)}" aria-label="이번 달 10승 달성도"></progress></div></section>
      <section>${stamp(earned)}<div><small>이번 주 휘장 · ${earned?'획득':'도전 중'}</small>
      <b>${goal.name}</b><span>${goal.label} 후 승리</span>
      <small>매주 월요일 09시 갱신 · 한국 시간</small></div></section></div>
      <h3>최근 전투 <small>아군 캡틴　/　적군 캡틴</small></h3>
      <ol class="rvRecent">${list||'<li>전투를 마치면 여기서 최근 8경기를 볼 수 있어요</li>'}</ol>
      <h3>주간 휘장 <small>최근 53개 보관</small></h3>
      <div class="rvBadges">${log.weeks.map(week=>{
        const d=new Date((week*7+4)*86400000);
        return `<span>${stamp(true)}${RivalRecord.goal(week).name} · ${d.getUTCMonth()+1}/${d.getUTCDate()}</span>`;
      }).join('')||'이번 주 목표를 달성하고 승리하면 휘장이 쌓여요'}</div>
      <h3>월별 전적 <small>최근 12개월 · UTC 기준</small></h3>
      ${log.months.map(m=>`<p>${Math.floor(m.month/100)}년 ${m.month%100}월　${rank(m)}　·　${m.win}승 ${m.draw}무 ${m.loss}패</p>`).join('')||'첫 전투부터 월별 전적이 기록돼요'}`;
    one(panel,'footer').textContent='월 1 · 3 · 5 · 10승마다 칭호 상승　/　마스터·훈련·친구대전 제외';
    panel.showModal();
  }
  function chip(host,zone){
    if(profileData.master)return;
    const record=RivalRecord.current(profileData);
    const btn=document.createElement('button');
    btn.className='rvChip';
    btn.type='button';btn.setAttribute('aria-haspopup','dialog');
    btn.innerHTML=stamp(record.earned)+`<span>${record.earned?'주간 휘장 획득 · '+record.goal.name:
      '이번 주 · '+record.goal.label+' 후 승리'}</span><b>개인 전적 ›</b>`;
    const summary=one(host,'.arenaBox .storySmall');
    if(summary)summary.replaceWith(btn);else host.append(btn);
    btn.onclick=()=>recordPanel(zone);
  }
  function warning(ids){
    if(typeof FormationTactics==='undefined')return '';
    const link=FormationTactics.analyze(ids).links[0];
    if(!link)return '';
    return `<p class="rvPair">가능한 조합 · <b>${link.title}</b>　${link.a.name} + ${link.b.name}</p>`;
  }
  function scout(s,roster){
    // Report the real damage leaders. Never attribute an unplayed combo to
    // reserves or imply two units were deployed simultaneously.
    const active=roster.filter(item=>item.count).sort((a,b)=>b.dealt-a.dealt||b.blocked-a.blocked);
    const pair=active.slice(0,2),damage=Math.round(pair.reduce((n,r)=>n+r.dealt,0));
    const threats=units(pair.length?pair.map(r=>r.id):s.squadIds[1]);
    const trait=threats.some(u=>u.role==='저격')?'저격':
      threats.some(u=>u.rng>1)?'원거리':threats.some(u=>u.mov>=4)?'기동':'근접';
    const response={
      저격:'장애물 뒤도 저격 사선에 들어가요. 같은 줄을 벗어나 측면으로 붙으세요',
      원거리:'적 사격을 막을 엄폐물을 끼고 전진해 근접전을 유도하세요',
      기동:'기동력이 높은 적을 따라가지 말고 수송로와 기지 입구에 경계를 걸어 두세요',
      근접:'가까이 붙기 전에 중앙 광산 옆에서 사격하고 퇴로를 남겨 두세요'
    }[trait];
    const foes=pair.map(r=>unitById(r.id).name).join(' · ');
    const proof=pair.length?foes+'　'+(pair.length===2?'합산 ':'')+'피해 '+damage.toLocaleString('ko-KR'):'적 엘리트 미출격 · 편성 기준';
    const name=s.rival?RivalDirector.title(s.teams[1],s.rival.picks[0]):CampaignMissions.plan(s.stageId,s.teams[1]).title;
    return {name,proof,response,pair};
  }
  function comparison(s){
    const before=s.encounter.prior;
    if(!before)return '';
    const now=RivalDirector.score(s);
    const arrivals=now.squad.filter(id=>!before.squad.includes(id));
    const change=arrivals.length?'합류 · '+units(arrivals).map(u=>u.name).join(' · '):
      now.squad[0]!==before.squad[0]?'캡틴 · '+unitById(now.squad[0]).name:'동일 편성';
    return `<div class="rvDiff"><b>${status[before.winner]} → ${status[now.winner]}　${change}</b>
      <span>직전 대비 코리움 격차 ${sign(now.ore-before.ore)}　선체 ${sign(now.hull-before.hull)}</span></div>`;
  }
  function prepare(panel,s){
    const body=one(panel,'.rvBody'),foot=one(panel,'footer');
    const owner=profileData,slot=activePreset,previous=s.squadIds[0];
    const reserves=usableRoster(prefFaction).filter(id=>!previous.includes(id));
    const stats=EliteGrowth.squad(owner,[...previous,...reserves]);
    const valid=()=>panel.open&&owner===profileData&&slot===activePreset&&RivalDirector.canRepeat(s);
    let seat=0,pick=null,busy=false;
    const next=()=>{
      const ids=previous.slice(),i=previous.indexOf(pick);
      if(i>0)[ids[0],ids[i]]=[ids[i],ids[0]];
      else if(pick)ids[seat]=pick;
      return ids;
    };
    one(panel,'h2').textContent='한 자리 교체';
    one(panel,'header small').textContent=reserves.length?
      '교체할 아군과 대기 대원을 선택하세요':'대기 대원이 없어요 · 출전할 캡틴을 바꿀 수 있어요';
    const short=u=>`<b>${u.name}</b><small>${u.role}　◆${u.cost}</small>`;
    body.innerHTML=`<div class="rvFive">${previous.map((id,i)=>`<button data-seat="${i}" type="button">
      ${token(id)}${short(stats[id])}<small>${i?'':'현재 캡틴'}</small></button>`).join('')}</div>
      <div class="rvAlternates"></div>`;
    foot.innerHTML=`<span role="status"></span><button type="button" data-save disabled>편성 저장 후 재대결</button>`;
    const save=one(foot,'button'),note=one(foot,'span');
    function select(id){
      pick=id;
      for(const b of body.querySelectorAll('[data-add]'))b.setAttribute('aria-pressed',String(b.dataset.add===id));
      save.disabled=!id;
      if(!id){
        note.textContent='기존 전장 · 적 편성 · 첫 손패 순서 유지';
        return;
      }
      const from=stats[previous[seat]],to=stats[id],appoint=previous.includes(id);
      const lead=(appoint||!seat)&&globalThis.CoriumLead?.describe(id);
      note.textContent=(appoint?'캡틴 변경 · ':'')+from.name+' → '+to.name+
        (lead?'　'+lead.name:'　◆'+sign(to.cost-from.cost)+' · 사거리 '+sign(to.rng-from.rng));
    }
    function render(){
      for(const b of body.querySelectorAll('[data-seat]'))b.setAttribute('aria-pressed',String(+b.dataset.seat===seat));
      const options=one(body,'.rvAlternates');
      const row=id=>`<button type="button" data-add="${id}">${portrait(id)}<span>${short(stats[id])}</span></button>`;
      options.innerHTML=(seat===0?' <h3>캡틴 교대</h3><div>'+previous.slice(1).map(row).join('')+'</div>':'')+
        (reserves.length?'<h3>대기 명단</h3><div>'+reserves.map(row).join('')+'</div>':'');
      for(const b of options.querySelectorAll('[data-add]'))b.onclick=()=>{if(!busy&&valid())select(b.dataset.add)};
      select(null);
    }
    for(const b of body.querySelectorAll('[data-seat]'))b.onclick=()=>{
      if(busy||!valid())return;
      if(!reserves.length&&+b.dataset.seat>0)select(previous[+b.dataset.seat]);
      else {seat=+b.dataset.seat;render()}
    };
    render();body.scrollTop=0;
    const close=one(panel,'[data-close]');
    panel.oncancel=e=>{if(busy)e.preventDefault()};
    save.onclick=async()=>{
      if(!pick||busy||!valid())return;
      const ids=next();
      if(new Set(ids).size!==DECK_SIZE||!ids.every(id=>usableRoster(prefFaction).includes(id)))return;
      save.disabled=close.disabled=busy=true;
      const ok=await commitManualSquad(ids);
      if(!panel.open)return;
      if(owner!==profileData||slot!==activePreset||!RivalDirector.current(s)){panel.close();return}
      if(!ok){
        save.disabled=close.disabled=busy=false;
        note.textContent='저장하지 못했어요 · 이전 편성을 유지합니다';
        return;
      }
      panel.close();
      if(!RivalDirector.repeat(s,ids))rejectAction('저장한 편성을 작전 선택에서 확인하세요');
    };
  }
  function inspect(s,roster,info){
    if(!RivalDirector.current(s))return;
    const name=FactionRegistry.get(s.teams[1]).n;
    const panel=modal(info.name,name+' · 적 스쿼드',sectorFor(s.stageId).terrain);
    const rows=roster.map((r,i)=>{
      const u=unitById(r.id);
      return `<div ${info.pair.includes(r)?'data-ace':''}>${token(r.id)}<b>${u.name}</b>
        <small>${i?'':'캡틴 · '}${u.role}</small><small>${r.count?'피해 '+Math.round(r.dealt):'미출격'}</small></div>`;
    }).join('');
    const lead=globalThis.CoriumLead?.describe(s.squadIds[1][0]);
    one(panel,'.rvBody').innerHTML=`<div class="rvFive">${rows}</div>
      <h3>${info.proof}</h3><p>${info.response}</p>${warning(s.squadIds[1])}${comparison(s)}
      ${lead?'<p>적 캡틴 · '+lead.name+'　'+lead.text+'</p>':''}
      <p>재대결 시 전장, 시작 위치, 양측 첫 손패 순서와 상대 편성이 유지돼요</p>`;
    const foot=one(panel,'footer');
    foot.innerHTML=(!profileData.master?'<button type="button" data-record>전적</button>':'')+
      (s.rival?'<button type="button" data-next>새 상대</button>':'')+
      (RivalDirector.canRepeat(s)?'<button type="button" data-change>한 자리 교체</button><button type="button" data-fight>그대로 재대결</button>':
      '<span>현재 편성을 작전 선택에서 확인하세요</span>');
    const bind=(selector,fn)=>{const b=one(foot,selector);if(b)b.onclick=()=>{if(panel.open&&RivalDirector.current(s))fn()}};
    bind('[data-record]',()=>recordPanel(panel.dataset.region));
    bind('[data-next]',()=>{panel.close();arenaOpen=true;showMenu('stages');launchArena()});
    bind('[data-change]',()=>{if(RivalDirector.canRepeat(s))prepare(panel,s)});
    bind('[data-fight]',()=>{if(RivalDirector.canRepeat(s)){panel.close();RivalDirector.repeat(s)}});
    panel.showModal();
  }
  function report(host,s,away){
    if(!RivalDirector.current(s))return;
    const info=scout(s,away.roster),note=one(host,'.reportNote');
    const row=document.createElement('div');
    row.className='rvReport';
    const time=s.recordEndedAt||Date.now(),week=RivalRecord.stamp(time).week;
    const goal=RivalRecord.goal(week,s);
    const earned=profileData.rewardBook.rivals?.weeks.includes(week);
    // Keep the entry visible even with a long first-win reward and promotion
    // receipt. The summary column and the roster scroll independently.
    const open=document.createElement('button');
    open.type='button';
    open.dataset.counter='';
    open.textContent='분석·교체 ›';
    open.setAttribute('aria-haspopup','dialog');
    open.setAttribute('aria-label',info.name+' · 적 분석 및 교체 재대결');
    open.onclick=()=>inspect(s,away.roster,info);
    one(host,'.reportSwitch>div').before(open);
    row.innerHTML=comparison(s)+(profileData.master||!s.receipt?'':`<button type="button" data-ledger aria-haspopup="dialog">
      ${stamp(earned)}${earned?'주간 휘장 · '+goal.name:goal.name+' · '+goal.value+'/'+goal.target+' + 승리'} ›</button>`);
    if(!row.childElementCount)return;
    note.before(row);
    const log=one(row,'[data-ledger]');
    if(log)log.onclick=()=>recordPanel(sectorFor(s.stageId).terrain);
  }
  return {report,chip};
})();
