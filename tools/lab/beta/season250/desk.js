const SeasonDesk=(()=>{
  const api=globalThis.CoriumLog250;
  const tabs=['작전','전적','숙련도','업적'];
  const labels={win:'승',draw:'무',loss:'패'};
  const missions=n=>CampaignMissions.plan(n,CampaignRewards.opponent(prefFaction,n));
  const titleKey=scope=>'corium:season-badge:'+scope;
  const titleIndex=scope=>{try{return Number(localStorage.getItem(titleKey(scope))??-1)}catch{return -1}};
  const stamp=(t)=>new Date(t).toISOString().slice(5,10).replace('-','/');
  const caps=n=>String(n).padStart(2,'0');
  const nfmt=n=>n.toLocaleString('ko-KR');
  const name=f=>FactionRegistry.get(f).n;
  const zone=n=>sectorFor(n).name;
  function mount(){
    const area=$('homeFooter').querySelector('.seasonTrack'),scope=api.owner();
    if(!area)return;
    const label=area.querySelector('small');
    if(!scope){
      label.textContent='시즌 작전';area.onclick=area.onkeydown=null;
      for(const attr of ['tabindex','role','aria-haspopup','aria-label'])area.removeAttribute(attr);
      return;
    }
    area.tabIndex=0;area.setAttribute('role','button');area.setAttribute('aria-haspopup','dialog');
    area.setAttribute('aria-label','시즌 기록 · 일일 작전과 주간 특수 전장');
    label.textContent='시즌 기록  ›';
    area.onclick=()=>{if(scope===api.owner()&&menu==='home')open(scope)};
    area.onkeydown=e=>{if([' ','Enter'].includes(e.key)){e.preventDefault();area.click()}};
  }
  function mark(){
    if(!api.owner()||arenaOpen)return;
    const plan=api.schedule();
    for(const n of new Set([plan.today,plan.special])){
      const button=pane.querySelector('[data-stage="'+n+'"]');
      if(!button)continue;
      const kind=n===plan.today?(n===plan.special?'일일 · 주간':'일일'):'주간';
      button.dataset.challenge=kind;
      button.setAttribute('aria-label',button.getAttribute('aria-label')+' · '+kind+' 작전');
    }
  }
  function intel(dialog,n){
    const scope=api.owner(),f=prefFaction;
    if(!scope)return;
    const plan=api.schedule();
    const area=dialog.querySelector('dl');
    if(!area)return;
    const meta=document.createElement('p');meta.className='s250Intel';area.after(meta);
    const linked=plan.today===n||plan.special===n;
    if(linked){
      const btn=document.createElement('button');
      btn.type='button';btn.textContent=(plan.today===n?'일일 작전':'주간 특수 전장')+' ›';
      btn.onclick=()=>{if(scope===api.owner()&&menu==='stages'){dialog.close();open(scope)}};
      meta.append(btn);
    }
    api.read(scope).then(rows=>{
      if(!dialog.open||scope!==api.owner()||f!==prefFaction)return;
      const played=rows.filter(g=>g.mode==='campaign'&&g.team===f&&g.stage===n);
      if(!played.length)return;
      const high=played.reduce((m,r)=>Math.max(m,r.value),0);
      meta.prepend('선택 목표 최고 '+high+' / '+missions(n).required+'　·　'+played.filter(r=>r.met).length+'회 달성 ');
    }).catch(()=>{});
  }
  function operation(log,plan,rows){
    const card=weekly=>{
      const id=weekly?plan.special:plan.today;
      const done=weekly?log.weeks.has(plan.week):log.days.has(plan.date);
      const art=['quay','quarry','grove','core'][Math.floor((id-1)/5)];
      const step=weekly?'주간 특수 전장':'일일 작전';
      const objective=weekly?plan.rule:plan.dailyRule;
      const title=weekly?plan.title:missions(id).title;
      return '<article data-zone-art="'+art+'"><div><b>'+step+'</b><em>'+(done?'✓ 달성':weekly?'월요일 갱신':'매일 갱신')+'</em></div>'+
        '<h3>'+title+'</h3><small>'+zone(id)+' · '+missionNumber(id)+'</small><p>'+objective+'</p>'+
        '<button type="button" data-sortie="'+(weekly?'week':'day')+'">'+(done?'다시 출격':weekly?'고정 전장 출격':'작전 출격')+' ›</button></article>';
    };
    const list=Array.from({length:20},(_,i)=>{
      const n=i+1,medal=CampaignRewards.medal(profileData,prefFaction,n);
      const local=rows.filter(g=>g.mode==='campaign'&&g.stage===n&&g.team===prefFaction);
      const best=local.reduce((v,g)=>Math.max(v,g.value),0),m=missions(n);
      const locked=!accessStage(n);
      return '<button type="button" data-review-stage="'+n+'" '+(locked?'disabled':'')+'><span>'+zone(n)+' '+missionNumber(n)+'</span><b>'+m.short+'</b>'+
        '<strong>'+(medal?'★ 획득':locked?'미개방':local.length?'최고 '+best+' / '+m.required:'도전 전')+'</strong></button>';
    }).join('');
    return '<div class="s250Cards">'+card(false)+card(true)+'</div>'+
      '<p>한국 시간 오전 9시 갱신 · 주간 전장은 같은 편성에서 시작 위치와 첫 패 순서 고정</p>'+
      '<h3>'+name(prefFaction)+' · 선택 목표 '+CampaignRewards.medalCount(profileData,prefFaction)+'/20</h3>'+
      '<div class="s250Goals">'+list+'</div>';
  }
  function history(log,rows){
    const history=rows.slice(-40).reverse().map(g=>
      '<div class="s250Game"><strong data-result="'+g.out+'">'+labels[g.out]+'</strong><span>'+stamp(g.at)+'</span><span>'+
      name(g.team)+'</span><b>'+(g.mode==='arena'?'AI 대전 · '+zone(g.stage):missions(g.stage).title)+'</b><span>'+g.round+'R</span></div>').join('');
    const months=[...log.months.entries()].reverse().map(([month,[w,d,l]])=>
      '<div class="s250Line"><b>'+month+'</b><span>'+w+'승　'+d+'무　'+l+'패</span></div>').join('');
    return '<div class="s250Line s250Score"><b>'+log.wins+'승　'+log.draws+'무　'+(rows.length-log.wins-log.draws)+'패</b><strong>현재 '+log.streak+'연승 · 최고 '+log.best+'연승</strong></div>'+
      (history?'<h3>시즌 01 · 월별 기록</h3>'+months+'<h3>최근 40경기</h3>'+history:'<p>캠페인과 AI 대전이 끝나면 기록이 표시돼요</p>');
  }
  function mastery(log){
    const tiers=[0,5,15,30,60],medals=['신병','선발대','정예','선봉장','사령관'];
    const cards=Object.entries(log.byTeam).map(([f,t])=>{
      const xp=t.games+t.wins*2,i=tiers.filter(x=>xp>=x).length-1;
      const hi=tiers[i+1];
      return '<section><div class="s250Line"><b>'+name(f)+'</b><strong>'+medals[i]+'</strong></div>'+
        '<progress max="'+(hi||60)+'" value="'+Math.min(xp,60)+'" aria-label="'+name(f)+' 숙련도"></progress>'+
        '<small>'+t.games+'전　'+t.wins+'승　·　'+xp+(hi?' / '+hi:'')+'점</small></section>';
    }).join('');
    const units=[...log.units.values()].sort((a,b)=>b.games-a.games||b.kills-a.kills||a.id.localeCompare(b.id)).map(u=>
      '<div class="s250Unit"><img src="'+PortraitArt.url(u.id)+'" alt=""><b>'+unitById(u.id).name+'</b><span>'+u.games+'전 '+u.wins+'승</span><span>출격 '+u.count+'</span><span>처치 '+u.kills+'</span><span>피해 '+nfmt(u.damage)+'</span></div>').join('');
    return '<div class="s250Teams">'+cards+'</div><p>전투당 숙련도 1점 · 승리 시 2점 추가</p><h3>실제 출격한 엘리트</h3>'+
      (units||'<p>미출격 엘리트는 제외해요</p>');
  }
  function achievements(log,active){
    return '<div class="s250Badges">'+log.honors.map(([badge,text,v,goal],i)=>
      '<button type="button" data-title250="'+i+'" aria-pressed="'+(active===i)+'" '+(v>=goal?'':'disabled')+'>'+
      '<b>'+badge+'</b><span>'+text+' · '+Math.min(v,goal)+'/'+goal+'</span><strong>'+(active===i?'장착 중':v>=goal?'장착':'잠김')+'</strong></button>').join('')+
      '</div><p>장착한 칭호는 이 기기의 시즌 기록에 표시돼요</p>';
  }
  async function open(scope){
    if(!scope||scope!==api.owner()||document.querySelector('dialog[open]'))return;
    document.querySelector('#s250Desk:not([open])')?.remove();
    const panel=document.createElement('dialog');panel.id='s250Desk';
    panel.setAttribute('aria-labelledby','s250Heading');
    panel.innerHTML='<header><h2 id="s250Heading">시즌 기록</h2><span>01　/　테리토스 원정</span><b></b><button type="button" data-close aria-label="시즌 기록 닫기">닫기 ×</button></header>'+
      '<nav aria-label="시즌 기록 메뉴">'+tabs.map((t,i)=>'<button type="button" data-tab250="'+i+'">'+t+'</button>').join('')+'</nav>'+
      '<div class="s250Scroll" tabindex="0">기록 불러오는 중</div><footer role="status"></footer>';
    const body=panel.querySelector('.s250Scroll'),foot=panel.querySelector('footer');
    panel.onkeydown=e=>e.stopPropagation();
    panel.onclose=()=>panel.remove();panel.querySelector('[data-close]').onclick=()=>panel.close();
    document.body.append(panel);panel.showModal();
    const valid=()=>panel.open&&api.owner()===scope&&['home','stages'].includes(menu);
    let rows=[],failed=false;
    try{rows=await api.read(scope)}catch{failed=true}
    if(!valid()){panel.close();return}
    let active=titleIndex(scope),plan=api.schedule();
    const log=api.summarize(rows);
    if(!log.honors.some(([, ,v,goal],i)=>i===active&&v>=goal))active=-1;
    function render(tab,keep=false){
      const pos=keep?body.scrollTop:0;
      panel.querySelector('header b').textContent=log.honors[active]?.[0]||'';
      for(const btn of panel.querySelectorAll('[data-tab250]'))btn.setAttribute('aria-pressed',String(+btn.dataset.tab250===tab));
      body.innerHTML=[()=>operation(log,plan,rows),()=>history(log,rows),()=>mastery(log),()=>achievements(log,active)][tab]();
      body.scrollTop=pos;
      foot.textContent=failed||api.failed.has(scope)?'기기 기록 읽기 실패 · 계정 기록 표시':
        '최근 100전 계정 동기화 · 이전 기록은 기기 보관';
    }
    panel.onclick=e=>{
      const btn=e.target.closest('button');if(!btn||btn.disabled)return;
      if(!valid()){panel.close();return}
      const d=btn.dataset;
      if('tab250'in d){plan=api.schedule();render(+d.tab250)}
      if('title250'in d){
        const index=+d.title250,r=log.honors[index];if(!r||r[2]<r[3])return;
        active=active===index?-1:index;
        try{localStorage.setItem(titleKey(scope),String(active))}catch{foot.textContent='칭호 저장 실패';return}
        render(3,true);panel.querySelector('[data-title250="'+index+'"]').focus({preventScroll:true});
      }
      if(!('sortie'in d||'reviewStage'in d))return;
      if(api.schedule().date!==plan.date){plan=api.schedule();render(0);foot.textContent='작전 갱신 · 목표를 다시 확인하세요';return}
      const weekly=d.sortie==='week',n=+d.reviewStage||(weekly?plan.special:plan.today);
      if(!accessStage(n)){foot.textContent='이전 작전을 먼저 완료하세요';return}
      const room=globalThis.FriendLink?.room?.();
      if(room?.seat!=null&&(room.ready?.[room.seat]||room.status!=='lobby')||state?.winner===null){
        foot.textContent='현재 대전이나 친선전 준비를 먼저 종료하세요';return;
      }
      if(!d.reviewStage&&!canLaunch()){foot.textContent='출격 가능한 엘리트 5명을 먼저 편성하세요';return}
      panel.close();stage=n;arenaOpen=false;showMenu('stages');
      if(d.reviewStage)openMissionBrief();
      else launchScheduledCampaign(weekly?plan.keys:undefined);
    };
    render(0);
  }
  return {mount,intel,mark};
})();
