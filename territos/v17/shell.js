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

// Player-only observations. No campaign state, unit, worker or reward mutations.
globalThis.CoriumFieldUX=(()=>{
  const scenes=new WeakMap();
  const supported=s=>s&&['campaign','arena'].includes(s.matchMode)&&!globalThis.CORIUM_SKILL_PREVIEW;
  function log(s){
    if(!supported(s))return null;
    if(!scenes.has(s))scenes.set(s,{rows:new Map(),lessons:new Map(),dismissed:false});
    return scenes.get(s);
  }
  function credit(s,u,key,n){
    if(!u?.id||!(n>0)||!Number.isFinite(n))return;
    const data=log(s);
    if(!data)return;
    const slot=u.side+'/'+u.id;
    let row=data.rows.get(slot);
    if(!row)data.rows.set(slot,row={});
    row[key]=(row[key]||0)+n;
  }
  function struggle(s,u,id){
    if(u?.side!==0)return;
    const data=log(s);
    if(data)data.lessons.set(id,(data.lessons.get(id)||0)+1);
  }
  const courses=[
    ['08B','스킬 발동 조건','에너지와 고유 스킬'],
    ['06','빈칸 공격 불발','공격 판정'],
    ['07','경계로 기존 명령 취소','경계']
  ];
  function suggest(data,s){
    if(!data||data.dismissed)return;
    let best=0,choice;
    for(const course of courses){
      const n=data.lessons.get(course[0])||0;
      // One switch to guard can be deliberate.
      if(n>best&&(n>1||course[0]!=='07')){choice=course;best=n}
    }
    if(choice)return choice;
    // Only explain outcomes confirmed by the match. Losing to an ore
    // stockpile alone doesn't prove that the player mined less.
    if(s.winner!==1)return;
    if(s.endReason==='carrier-destroyed')return ['09D','캐리어 격침','정박지 이동'];
    if(s.endReason==='ore-goal'&&s.deposits[1]>s.deposits[0])return ['02','입고 열세','채굴 경로'];
  }
  function debrief(pane,s){
    const data=log(s),note=pane.querySelector('.reportNote');
    if(!data||!note||s.winner===null||pane.querySelector('.fieldLesson'))return;
    const choice=suggest(data,s),rounds=s.fieldRecord?.rounds||[];
    const lead=rounds.reduce((best,r)=>(r.deposit?.[0]||0)>(best?.deposit?.[0]||0)?r:best,null);
    if(lead&&!note.querySelector('.fieldReturn')){
      const amount=document.createElement('span');
      amount.className='fieldReturn';
      amount.textContent='최대 입고 · R'+lead.round+'  ◆ '+lead.deposit[0].toLocaleString('ko-KR');
      note.prepend(amount);
    }
    if(!choice||!globalThis.Training||s.rewardFailed||s.settling||supplyPending)return;
    const [id,cause,name]=choice,holder=document.createElement('div');
    holder.className='fieldLesson';
    const button=document.createElement('button'),skip=document.createElement('button');
    button.type=skip.type='button';
    button.dataset.practice=id;
    const total=data.lessons.get(id)||0;
    button.textContent=cause+(total>1?' '+total+'회':'')+' · '+name+' 훈련 ›';
    skip.setAttribute('aria-label','추천 훈련 건너뛰기');skip.textContent='×';
    skip.onclick=()=>{data.dismissed=true;holder.remove()};
    button.onclick=()=>{
      if(state!==s||menu!=='result'||s.settling||supplyPending||Training.active())return;
      const previousStage=stage,profile=activeProfile;
      const back=()=>{
        if(profile!==activeProfile){showMenu('stages');return}
        state=s;stage=previousStage;showMenu('result');
      };
      if(Training.start(id,false,true,back))data.dismissed=true;
    };
    holder.append(button,skip);
    if(s.winner===1)note.before(holder);else note.after(holder);
  }
  function role(s,side,id){
    const row=scenes.get(s)?.rows.get(side+'/'+id);
    if(!row)return '';
    const cues=[];
    if(row.rescued)cues.push('구조 '+row.rescued+'회');
    if(row.healed)cues.push('아군 회복 '+Math.max(1,Math.round(row.healed)));
    if(row.stopped)cues.push('화물 저지 '+Math.round(row.stopped));
    return cues.length?'<small class="fieldCredit">'+cues.join(' · ')+'</small>':'';
  }
  // Fine details are legible in greyscale as well as in the faction palette.
  function mark(label,event){
    // The miss channel also carries neutral notices such as base protection.
    const shape=event.kind==='miss'?(event.text==='차단'?'blocked':event.text==='불발'?'miss':''):
      ['hit','graze','predicted','blocked','intercept','evade','relock'].includes(event.kind)?event.kind:'';
    if(!shape)return;
    label.dataset.decision=shape;
    label.setAttribute('aria-label',label.textContent);
  }
  // The icon and the caption share no state with the renderer. The one-shot
  // trigger gates local storage and layout reads, even on repeated deliveries.
  let shown,shownEpoch,arrival,clearDelivery=null;
  function delivered(s,t){
    if(t.side||!(t.carry>0)||s.matchMode!=='tutorial'||globalThis.CORIUM_SKILL_PREVIEW)return;
    if(typeof document==='undefined'||document.hidden)return;
    // Never count the silent catch-up ticks used to rebuild a checkpoint.
    if(!['00','02'].includes(document.getElementById('app')?.dataset.training)||
        !document.querySelector('#training .trainCoach')?.childElementCount)return;
    // The HUD settles all troopers on a tick together. Show the same sum.
    if(arrival?.match===s&&arrival.at===s.elapsed){
      if(!arrival.troops.has(t)){
        arrival.troops.add(t);arrival.amount+=t.carry;
        arrival.value.textContent='입고 +'+Math.round(arrival.amount);
      }
      return;
    }
    const epoch=profileData.rewardBook?.epoch||'original';
    if(shown===activeProfile&&shownEpoch===epoch)return;
    const firstKey='corium:beta:firstDelivery:v2:'+activeProfile;
    try{if(localStorage.getItem(firstKey)===epoch){shown=activeProfile;shownEpoch=epoch;return}}catch{}
    const ore=document.querySelector('#score0 .oreRead');
    if(!ore||!ore.getClientRects().length)return;
    const amount=t.carry,pos=viewEnv().gridPoint(t.x,t.y),canvas=c.getBoundingClientRect();
    const point={x:canvas.left+pos.x,y:canvas.top+pos.y};
    const box=ore.getBoundingClientRect(),x=box.x+box.width/2;
    const y=ore.closest('#score0').getBoundingClientRect().bottom+4;
    if(![point.x,point.y,x,y].every(Number.isFinite))return;
    clearDelivery?.();shown=activeProfile;shownEpoch=epoch;
    try{localStorage.setItem(firstKey,epoch)}catch{}
    const node=document.createElement('div');
    node.className='fieldArrival';node.setAttribute('role','status');
    node.innerHTML='<svg aria-hidden="true"><path pathLength="1"/><circle r="4"/></svg><strong></strong>';
    const path=node.querySelector('path'),dot=node.querySelector('circle'),value=node.lastElementChild;
    path.setAttribute('d','M'+point.x+' '+point.y+' Q'+x+' '+point.y+' '+x+' '+y);
    dot.setAttribute('cx',point.x);dot.setAttribute('cy',point.y);
    value.textContent='입고 +'+Math.round(amount);value.style.left=x+'px';value.style.top=y+'px';
    document.body.append(node);
    arrival={match:s,at:s.elapsed,amount,value,troops:new Set([t])};
    clearDelivery=()=>{
      node.remove();clearTimeout(timer);clearDelivery=arrival=null;
      window.removeEventListener('resize',clean);document.removeEventListener('visibilitychange',clean);
    };
    const clean=clearDelivery,timer=setTimeout(clean,1600);
    window.addEventListener('resize',clean);document.addEventListener('visibilitychange',clean);
  }
  // Preview the actual squad for this faction. Never save a candidate or
  // switch the current captain as a side effect of opening the vault.
  function recruitHint(u,ids){
    if(!Array.isArray(ids)||ids.length>DECK_SIZE||ids.includes(u.id)||
       !ids.every(id=>unitById(id)?.faction===u.faction))return '';
    if(!ids.length)return '첫 탑승 · 캡틴';
    // Match the hangar's initial swap seat. Never suggest a synergy with
    // the outgoing member by analyzing an impossible six-person squad.
    const next=ids.slice();
    const same=ids.findIndex((id,i)=>i>0&&unitById(id).role===u.role);
    const seat=ids.length<DECK_SIZE?ids.length:same>0?same:DECK_SIZE-1;
    const out=ids[seat]&&unitById(ids[seat]);
    next[seat]=u.id;
    const before=FormationTactics.analyze(ids),after=FormationTactics.analyze(next);
    const {gained,lost}=FormationTactics.differences(before,after);
    const prefix=out?out.name+' 교체':'빈자리 합류';
    const found=Object.keys(before.counts).find(k=>!before.counts[k]&&after.counts[k]);
    const gap=Object.keys(before.counts).find(k=>before.counts[k]&&!after.counts[k]);
    let hint=u.role;
    if(lost[0]?.extra)hint=lost[0].extra+' 해제';
    else if(gained[0]?.extra)hint=gained[0].extra+' 추가';
    else if(gap)hint=gap+' 공백';
    else if(found)hint=found+' 보강';
    else if(gained.length)hint=gained[0].title+' 추가';
    else if(lost.length)hint=lost[0].title+' 해제';
    else if(out&&u.cost!==out.cost)hint='비용 '+(u.cost>out.cost?'+':'−')+Math.abs(u.cost-out.cost);
    return prefix+' · '+hint;
  }
  function offer(id){
    const u=unitById(id),other=prefFaction!==u?.faction;
    if(!u||!['shop','result'].includes(menu))return;
    const location=pane.querySelector(menu==='result'?'.vaultReport [data-vault-go]':'[data-vault-go]');
    if(!location)return;
    const action=document.createElement('button');
    action.type='button';action.className='vaultEntry';action.dataset.newRecruit=id;
    action.textContent=other?FactionRegistry.get(u.faction).n+' 편성으로 ›':
      u.name+(deck.length===DECK_SIZE?' 교체 비교 ›':' 편성으로 ›');
    action.onclick=()=>ExpeditionProgress.formation(id,true);
    location.before(action);
  }
  // Read layout only for a new target caption. Pointer movement alone
  // reuses these bounds, including the iPhone safe area and cancel target.
  let bubble,at,stamp='',frame;
  function track(e){at=[e.clientX,e.clientY]}
  function end(){bubble?.remove();bubble=null;at=frame=null;stamp=''}
  function forecast(text,tone,points=[],surface){
    if(!at)return;
    const [x,y]=at;
    let key=x+'|'+y+'|'+text+'|'+tone;
    for(const p of points)key+='|'+Math.round(p.x)+','+Math.round(p.y);
    if(key===stamp)return;
    stamp=key;
    if(!bubble){
      bubble=document.createElement('div');
      bubble.className='fieldForecast';bubble.setAttribute('aria-hidden','true');
      document.body.append(bubble);
    }
    if(bubble.textContent!==text){bubble.textContent=text;frame=null}
    if(bubble.dataset.tone!==tone)bubble.dataset.tone=tone;
    if(!frame){
      const {width:w,height:h}=bubble.getBoundingClientRect(),style=getComputedStyle(bubble);
      const inset=edge=>parseFloat(style.getPropertyValue('--safe-'+edge))||0;
      const cancel=document.getElementById('aimCancel')?.getBoundingClientRect();
      const avoid=['left','readyBtn','hud','toolbar'].map(id=>document.getElementById(id)?.getBoundingClientRect())
        .filter(r=>r?.width&&r.height&&r.height<innerHeight*.9);
      const canvas=surface?.getBoundingClientRect();
      frame={w,h,avoid,ox:canvas?.left||0,oy:canvas?.top||0,left:inset('left')+7,right:innerWidth-inset('right')-w-7,
        top:inset('top')+7,bottom:Math.min(innerHeight-inset('bottom'),cancel?.top>innerHeight*.6?cancel.top:innerHeight)-h-7};
    }
    const {w,h,avoid,left,right,top,bottom,ox,oy}=frame;
    // Prefer above the finger. If that would cover the score or be clipped,
    // score below and both sides using the real width of this skill's text.
    let best,score=Infinity;
    function place(name,a,b){
      const l=Math.max(left,Math.min(right,a)),t=Math.max(top,Math.min(bottom,b));
      let cost=Math.abs(l-a)+Math.abs(t-b);
      if(l<x+34&&l+w>x-34&&t<y+46&&t+h>y-35)cost+=1000000;
      // Keep both feet, HP labels and the departure mark readable during a
      // planned movement. The canvas is in CSS px relative to its own origin.
      for(const p of points){
        const px=p.x+ox,py=p.y+oy;
        const dx=Math.min(px+20,l+w)-Math.max(px-20,l);
        const dy=Math.min(py+10,t+h)-Math.max(py-51,t);
        if(dx>0&&dy>0)cost+=950+dx*dy;
      }
      for(const r of avoid){
        const dx=Math.min(r.right+4,l+w)-Math.max(r.left-4,l);
        const dy=Math.min(r.bottom+4,t+h)-Math.max(r.top-4,t);
        if(dx>0&&dy>0)cost+=1000+dx*dy;
      }
      if(cost<score){best={name,l,t};score=cost}
    }
    place('above',x-w/2,y-h-42);
    if(score)place('below',x-w/2,y+56);
    if(score)place('right',x+46,y-h/2);
    if(score)place('left',x-w-46,y-h/2);
    if(score>=950){
      // In narrow landscape layouts the only clear lane can be a corner.
      for(const edge of [left,right]){
        place('above',edge,y-h-42);
        place('below',edge,y+56);
        place(edge===left?'left':'right',edge,y-h/2);
      }
    }
    bubble.style.transform='translate3d('+Math.round(best.l)+'px,'+Math.round(best.t)+'px,0)';
    bubble.dataset.place=best.name;
  }
  const healed=(s,side,id)=>scenes.get(s)?.rows.get(side+'/'+id)?.healed||0;
  return {credit,struggle,debrief,role,healed,mark,delivered,clearArrival:()=>clearDelivery?.(),recruitHint,offer,track,end,forecast};
})();

// The existing policy chooses its opening before we build the opponent.
// This is blind to the player's deck and orders. Later tactical pivots and
// terrain rules still belong to FieldStudy and RegionEnvironment.
const RivalDirector=(()=>{
  const names={
    union:['전진 보급대','강철 교두보','돌격 공병대','방패 호송단'],
    black_comet:['밀수 선단','광맥 약탈단','갑판 습격대','화물 경비대'],
    astra:['새싹 원정대','뿌리 방벽','가시 사냥단','생명의 수호자'],
    monarch:['정찰 기병대','은빛 창진','왕실 결사대','계승 근위대']
  };
  const weights=[
    {지원:6,돌격:4,제어:3},
    {제어:6,수호:5,저격:4},
    {돌격:6,화력:5,저격:3},
    {수호:6,지원:5,제어:3}
  ];
  const affinity={
    union:['수호','화력'],black_comet:['돌격','제어'],
    astra:['지원','제어'],monarch:['돌격','저격']
  };
  // A fraction of opponents deliberately field a pair from the squad guide.
  // The captain still comes from the full faction, and no skill is added here.
  const pairings={
    union:[['PU01','PU08'],['PU09','PU10'],['PU05','돌격'],['PU05','PU10']],
    black_comet:[['PB02','PB06'],['PB13','PB10'],['PB16','PB06'],['PB05','PB10']],
    astra:[['PA10','PA16'],['PA17','PA18'],['PA13','PA10'],['PA17','수호']],
    monarch:[['PM05','PM19'],['PM16','PM12'],['PM15','PM08'],['PM05','PM02']]
  };
  const fits=(unit,key)=>unit.role===key||CoriumEnergy.skill(unit)===key;
  function title(team,choice){return names[team]?.[choice]||FieldStudy.labels[choice]}
  function formation(team,choice,random=Math.random){
    let pool=FactionRegistry.roster(team).slice();
    const picked=[],pair=random()<.42?pairings[team]?.[choice]:null;
    while(picked.length<DECK_SIZE){
      const range=unit=>unit.rng===1;
      const last=picked.length===DECK_SIZE-1;
      const needed=last&&picked.every(u=>range(u)===range(picked[0]));
      let options=pool.filter(u=>!needed||range(u)!==range(picked[0]));
      if(!options.length)options=pool;
      if(pair&&picked.length>0&&picked.length<=2){
        const a=picked.find(u=>fits(u,pair[0]));
        const b=picked.find(u=>u!==a&&fits(u,pair[1]));
        if(!a||!b){
          const key=a?pair[1]:pair[0],partners=options.filter(u=>fits(u,key));
          if(partners.length)options=partners;
        }
      }
      const scores=options.map(u=>{
        const repeats=picked.filter(p=>p.role===u.role).length;
        const fit=weights[choice]?.[u.role]??1;
        const trait=affinity[team]?.includes(u.role)?1.45:1;
        const pace=choice===0&&u.cost<=170||choice===2&&u.mov>=4?1.6:1;
        return fit*trait*pace/(1+repeats*repeats*2);
      });
      let roll=random()*scores.reduce((a,b)=>a+b,0);
      const next=options[scores.findIndex(weight=>(roll-=weight)<=0)]||options.at(-1);
      picked.push(next);
      pool=pool.filter(u=>u.id!==next.id);
    }
    return picked.map(u=>u.id);
  }
  const drawSeed=()=>Math.floor(Math.random()*4294967296);
  function stream(seed){
    let value=seed>>>0;
    return ()=>((value=(Math.imul(value,1664525)+1013904223)>>>0)/4294967296);
  }
  // Only store initial seeds, never callables, in a resumable field checkpoint.
  // Each new attempt gets a fresh receipt and resolves AI actions on the live board.
  function seed(){
    return {home:Math.floor(Math.random()*4),terrain:drawSeed(),hands:[drawSeed(),drawSeed()]};
  }
  function settings(keys){
    const {home,terrain,hands}=keys;
    return {sites:[home,(home+2)%4],environmentSeed:terrain,deckRandom:hands.map(stream)};
  }
  function begin(options,keys=seed(),prior=null){
    start({...options,...settings(keys),encounter:{keys,prior}});
  }
  function score(s){
    return {round:s.round,winner:s.winner,ore:Math.round(s.corium[0]-s.corium[1]),
      hull:Math.round(s.carrierHP[0]),rich:Math.round(s.richDeposits[0]),squad:s.squadIds[0].slice()};
  }
  const same=(a,b)=>a.length===b.length&&a.every((item,i)=>item===b[i]);
  function current(s){
    const a=s?.attempt;
    return !!(s===state&&menu==='result'&&s.matchMode==='campaign'&&s.phase==='ended'&&s.encounter?.keys&&
      a&&!a.test&&a.profile===activeProfile&&a.epoch===profileData.rewardBook.epoch&&a.faction===prefFaction&&
      !!a.fragmentsOnly===!!profileData.master&&s.teams[0]===prefFaction&&
      (s.rival||accessStage(s.stageId)&&same(s.squadIds[1],CampaignMissions.plan(s.stageId,s.teams[1]).deck)));
  }
  function canRepeat(s){return current(s)&&same(deck,s.squadIds[0])&&!joiningAI&&canLaunch()}
  function repeat(s,next=s.squadIds[0]){
    if(!current(s)||!same(deck,next)||!canLaunch()||joiningAI)return false;
    const teams=s.teams.slice(),enemyDeck=s.squadIds[1].slice();
    const options=s.rival?{arenaLayout:s.stageId,rival:{...s.rival,picks:s.rival.picks.slice()}}:{campaignMission:true};
    arenaOpen=!!s.rival;
    if(arenaOpen)arenaRegion=Math.floor((s.stageId-1)/5);
    else stage=s.stageId;
    showMenu('stages');
    begin({mode:'campaign',teams,enemyDeck,...options},s.encounter.keys,score(s));
    if(state===s)return false;
    BattleCinema.begin('launch');
    $('fieldName').textContent=s.rival?'AI 대전 · '+sectorFor(s.stageId).name:missionTitle(s.stageId);
    return true;
  }
  return {title,formation,seed,settings,begin,score,current,canRepeat,repeat};
})();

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
      '교체할 두 대원 선택':'대기 없음 · 캡틴 변경 가능';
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

// One collection surface, shared by the supply bay, faction hall and report.
globalThis.CoriumTreasury=(()=>{
  const B=TreasuryBook;
  const labels={pick:'첫 영입',roster:'전시실',sets:'수집 보상',pair:'연계 시연'};
  const scenes={
    union:{cast:['U16','U05'],title:'집중 사격대',hint:'채굴 봉쇄와 철갑 분쇄로 한 명을 집중 공격합니다.',orders:['속박 → 기절','기절 → 속박']},
    black_comet:{cast:['B13','B16'],title:'갈고리 연계',hint:'틈새 송곳으로 적이 받는 피해를 높인 뒤 갈고리로 당겨 보세요.',orders:['송곳 → 갈고리','갈고리 → 송곳']},
    astra:{cast:['A19','A11','A02'],title:'생명의 교차점',hint:'꽃길은 운반대를 치료하고 분광 회전은 적을 튕겨 맞히며 부상자를 치료합니다.',orders:['꽃길 → 회전','회전 → 꽃길']},
    monarch:{cast:['M02','M06','M01'],title:'계승의 서약',hint:'쌍기 진군으로 강화한 기사를 문장 교대로 보호합니다.',orders:['참격 → 보호','보호 → 참격']}
  };
  const comments={
    U16:'운반 중인 적을 속박하고 타격',U12:'아군 뒤에서 적 지원병 저격',U05:'보호막을 파괴하고 적을 기절시킴',
    B16:'틈새 송곳으로 후속 공격 피해 증가',B13:'먼 적을 당겨 속박',B17:'히죽과 함께 ◆300에 출격',
    A19:'운반대의 약화를 풀고 치료',A12:'낮은 이동력 · 첫 사격 위치가 중요',A07:'생명 흡수 후 시아레트와 자리 교환',
    M01:'부상자에게 이동해 보호막 부여',M15:'니벨이 묶은 적에게 심판의 종',M20:'적은 비용으로 선봉에 합류'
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
    if(!free&&!setReady(f)&&state.winner!==0)return '';
    return `<div class="vaultReport">${entry(f,'report')}</div>`;
  }
  let endReveal;
  function promote(u,g){
    endReveal?.();
    const stage=$('eliteExhibit')?.querySelector('.eliteModelStage');
    if(!stage)return;
    const reveal=document.createElement('div');
    reveal.className='rankReveal';
    reveal.setAttribute('aria-hidden','true');
    reveal.style.setProperty('--alloy',SupplyReveal.tone(u.faction));
    if(Feedback.reduced())reveal.dataset.still='';
    reveal.innerHTML=`<div class="rankLight">
      <svg viewBox="-100 -100 200 200" fill="none" stroke="currentColor">
        <circle r="93" stroke-width=".7" stroke-dasharray="45 5 2 5 45 44"/>
        <circle r="89" stroke-width="3" stroke-dasharray="1 6"/>
        <path d="M-98 0l8-4 8 4-8 4zm196 0l-8-4-8 4 8 4z" fill="currentColor" stroke="none"/>
      </svg>
      <div class="artifactArt">${tokenFront(EliteGrowth.stats(u,g),true)}</div>
    </div><div class="rankCaption">${mark(u.faction)}<span>${u.name}</span><b>${g.rarity} 승급</b></div>`;
    stage.append(reveal);
    // No focus transfer or input capture. A drag rotates the model immediately.
    const done=()=>{
      clearTimeout(timer);
      stage.removeEventListener('pointerdown',done);
      reveal.remove();
      endReveal=null;
    };
    const timer=setTimeout(done,2400);
    endReveal=done;
    stage.addEventListener('pointerdown',done);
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
  // The inspection light only moves while the player is touching the token
  // or moving a mouse over it. The ring always shows the owner's actual fragment progress.
  function inspectFinish(plinth){
    const tilt=e=>{
      const box=plinth.getBoundingClientRect();
      const clamp=x=>Math.max(-1,Math.min(1,x));
      const x=clamp((e.clientX-box.left)/box.width*2-1),y=clamp((e.clientY-box.top)/box.height*2-1);
      plinth.style.setProperty('--tilt-x',x);
      plinth.style.setProperty('--tilt-y',y);
      plinth.style.setProperty('--tilt',`rotateY(${x*18}deg) rotateX(${y*-12}deg)`);
      plinth.style.setProperty('--shine',(50-x*44)+'%');
      plinth.dataset.inspect='';
    };
    const rest=()=>{
      plinth.style.removeProperty('--tilt-x');
      plinth.style.removeProperty('--tilt-y');
      plinth.style.removeProperty('--tilt');
      plinth.style.removeProperty('--shine');
      delete plinth.dataset.inspect;
    };
    plinth.onpointerdown=plinth.onpointermove=tilt;
    plinth.onpointercancel=plinth.onpointerleave=plinth.onpointerup=rest;
  }
  function ring(f,progress){
    const crest=Expedition.supplySeal(f);
    const sigil=x=>`<path d="${crest}" transform="translate(${x} -9) scale(.28)" fill="currentColor" fill-rule="evenodd"/>`;
    return `<svg class="vaultRing" viewBox="-64 -64 128 128" fill="none" aria-hidden="true">
      <g class="vaultWings" opacity=".5">${sigil(-93)}${sigil(75)}</g>
      <g stroke="currentColor" opacity=".38">
        <circle r="56" stroke-dasharray="1 5.28" stroke-width="3"/>
        <circle r="60" stroke-width="1.5"/>
        <path class="vaultWings" d="M-70 -14h-26l-7 7h-45M70 -14h26l7 7h45M-70 14h-26l-7-7h-45M70 14h26l7-7h45"/>
      </g>
      <circle r="60" stroke="currentColor" pathLength="100" transform="rotate(-90)" stroke-width="2.5" stroke-dasharray="${progress*100} 100"/>
      <path fill="currentColor" d="M0-64l4 4-4 4-4-4zM0 64l4-4-4-4-4 4z"/>
    </svg>`;
  }
  const lock='<svg aria-hidden="true" viewBox="0 0 12 14" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="1.5" y="6" width="9" height="7" rx="1.5"/><path d="M3 6V4a3 3 0 0 1 6 0v2M6 9v2"/></svg>';
  function open(team,tab='roster',id){
    if(!teams().includes(team)||!Object.hasOwn(labels,tab)||supplyPending||SupplyReveal.busy||
      globalThis.Training?.claiming?.()||document.querySelector('.vaultDialog[open]'))return;
    const owner=profileData,name=activeProfile,epoch=owner.rewardBook.epoch,from=menu;
    const current=()=>unchanged(owner,name,epoch)&&menu===from;
    const panel=document.createElement('dialog');
    panel.className='vaultDialog';panel.setAttribute('aria-label','엘리트 수집');
    const find=q=>panel.querySelector(q);
    let working=false,filter=false,byRank=false,note='',preview=null,enlarged=false,reverse=false;
    function redraw(key=null){
      panel.style.setProperty('--alloy',SupplyReveal.tone(team));
      const buttons=teams().map(f=>`<button type="button" data-team="${f}" aria-pressed="${f===team}" aria-label="${tag(f)} 보유 ${tally(f)}">${mark(f)}${tag(f)}<small>${tally(f)}</small></button>`).join('');
      const tabs=Object.entries(labels).map(([key,label])=>`<button type="button" data-tab="${key}" aria-pressed="${key===tab}" ${(key==='pick'&&available(team)||key==='sets'&&setReady(team))?'data-ready':''}>${label}</button>`).join('');
      const content={pick,roster,sets,pair}[tab]();
      panel.toggleAttribute('data-enlarged',enlarged);
      panel.innerHTML=enlarged?content:`<header>${buttons}<button type="button" data-close aria-label="닫기">×</button></header>
        <nav>${tabs}<output aria-live="polite">${note||tag(team)+' · '+tally(team)}</output></nav>
        <div class="vaultStage" data-page="${tab}">${content}</div>`;
      if(tab==='roster'&&!Feedback.reduced())inspectFinish(find('.vaultPlinth'));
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
        <p class="fieldMatch">${globalThis.CoriumFieldUX?.recruitHint(u,presetDeck(team,team===prefFaction?activePreset:1))||comments[id]||u.specialty}</p></div>
        <div class="vaultActions"><button type="button" data-unit="${id}">상세</button>${actionable(u,can)}</div></article>`;
    }
    function roster(){
      const pool=FactionRegistry.roster(team),wishes=pool.filter(u=>wish(u.id));
      if(!wishes.length)filter=false;
      const all=filter?wishes:pool.slice();
      if(byRank)all.sort((a,b)=>Number(have(b.id))-Number(have(a.id))||
        B.mastery(owner,b.id).rank-B.mastery(owner,a.id).rank);
      if(!all.some(u=>u.id===id))id=all[0].id;
      const u=unitById(id),owned=have(id),growth=EliteGrowth.status(owner,id);
      const {rank,rarity,goal,remaining}=B.mastery(owner,id);
      const progress=!owned?0:growth.cost?Math.min(1,growth.fragments/growth.cost):1;
      if(!note&&owned){
        if(preview!==null)note=B.finishes[preview]+' 미리보기';
        else if(!goal)note='최고 등급 · '+rarity;
        else note=goal+(remaining?'까지 조각 '+remaining+'개 남음':' 승급 가능');
      }
      const foil=B.finishes.map((title,i)=>{
        const label=title+(i===rank?' 적용 중':' 미리보기');
        return `<button type="button" data-finish="${i}" data-rank="${i}" aria-pressed="${(preview??rank)===i}"
          aria-label="${label}" ${preview===i?'data-preview':''} ${i===rank?'aria-current="true"':''}>
          ${i>rank?lock:''}${title}</button>`;
      }).join('');
      const selected=preview??rank;
      if(enlarged){
        const price=EliteGrowth.costs[selected-1];
        return `<div class="mintViewer" data-rank="${selected}">
          <button type="button" data-enlarge aria-label="전시실로 돌아가기">‹　전시실</button>
          <div class="mintName">${mark(team)}<small>${tag(team)}　/　${u.id}</small><b>${u.name}</b></div>
          <div class="vaultPlinth"><div class="vaultLens">${reverse?tokenBack(u,null,true,selected):RankInsignia.token(u,{preview})}</div></div>
          <div class="mintCaption" aria-live="polite">
            <small>${selected===rank?'현재 등급':selected<rank?'이전 등급':'미리보기'}</small>
            <b>${B.finishes[selected]}</b>
            <span>${price?'승급 조각 '+price+'개':'기본 토큰'}</span>
          </div>
          <button type="button" data-turn-token aria-pressed="${reverse}">${icon('flip')} ${reverse?'앞면 보기':'뒷면 보기'}</button>
          <button type="button" data-close aria-label="전시실 닫기">×</button>
        </div><div class="vaultCoats" role="group" aria-label="등급별 확대 보기">${foil}</div>`;
      }
      const source=CampaignRewards.policy.get(id),ticket=Recruitment.status(owner,team);
      const rule=source.kind==='campaign'?missionTitle(source.stage)+' 첫 승리':ticket.available?'세력 선택권 '+ticket.available+'장':tag(team)+' 상자 · 선택권 '+ticket.progress+'/10';
      const panels=all.map(v=>{
        const m=B.mastery(owner,v.id);
        const label=have(v.id)?'보유 · '+m.rarity:wish(v.id)?'영입 희망':'미보유';
        const badge=m.rank?`<i aria-hidden="true" data-rank="${m.rank}">${m.rarity}</i>`:'';
        return `<button type="button" data-focus="${v.id}" aria-pressed="${id===v.id}" class="${have(v.id)?'':'vacant'}" aria-label="${v.name} ${label}">
          ${have(v.id)?RankInsignia.token(v):portrait(v.id)}${wish(v.id)?'<strong>★</strong>':''}${badge}<small>${v.id}</small></button>`;
      }).join('');
      return `<article class="vaultDisplay">
        <div class="vaultPlinth" data-rank="${preview??rank}">${ring(team,progress)}
          <div class="vaultLens">${RankInsignia.token(u,{preview})}</div>
          ${owned?`<button type="button" data-enlarge aria-label="토큰 확대">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
              <circle cx="10" cy="10" r="6.7"/><path d="M15 15l6 6M7 10h6m-3-3v6"/>
            </svg></button>`:''}
          ${Feedback.reduced()?'':`<svg class="vaultTouch" aria-hidden="true" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M3 7h6M6 4 3 7l3 3m23-3h-6m3-3 3 3-3 3M13 19V6a2 2 0 0 1 4 0v8-2a2 2 0 0 1 4 0v3a2 2 0 0 1 4 0v2a2 2 0 0 1 4 0v4l-3 8H15L7 19q0-3 3-2l3 2z"/>
          </svg>`}
        </div>
        <h2>${u.name}${owned?` <small data-rank="${rank}">${preview===null?'':'보유 '}${rarity}</small>`:''}</h2>
        <small>${u.role} · ◆ ${u.cost}　${owned?growth.cost?'조각 '+growth.fragments+'/'+growth.cost:'최고 등급':'미보유'}</small>
        ${owned?'':'<small>'+rule+'</small>'}
        <div class="vaultActions"><button type="button" data-unit="${id}" ${owned&&growth.ready?'class="vaultPrimary"':''}>${owned?growth.ready?'도감에서 승급':'도감 보기':'상세'}</button>
        ${owned?'<button type="button" data-board-unit="'+id+'">편성</button>':
          '<button type="button" data-wish="'+id+'" aria-pressed="'+wish(id)+'" '+(owner.master?'disabled':'')+'>'+(wish(id)?'★ 희망':'☆ 희망')+'</button>'}
        ${!owned?'<button type="button" data-source="'+id+'">획득처</button>':''}</div></article>
        <article class="vaultGrid"><div><button type="button" data-filter aria-pressed="${filter}" ${wishes.length?'':'disabled'}>★ 영입 희망 ${wishes.length}</button>
          <button type="button" data-sort aria-pressed="${byRank}" ${filter?'disabled':''}>등급순 ↓</button></div>
          <section>${panels}</section></article>
        ${owned?`<div class="vaultCoats" role="group" aria-label="등급별 토큰 미리보기">
          <span>미리보기</span>${foil}</div>`:''}`;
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
    function toggleScale(){
      enlarged=!enlarged;reverse=false;
      note='';
      redraw('[data-enlarge]');
    }
    panel.oncancel=e=>{
      if(working||enlarged)e.preventDefault();
      if(!working&&enlarged)toggleScale();
    };
    panel.onclose=()=>panel.remove();
    panel.onkeydown=e=>e.stopPropagation();
    panel.onclick=async e=>{
      e.stopPropagation();
      const button=e.target.closest('button');
      if(!button||!panel.open||working||button.disabled)return;
      if(!current())return panel.close();
      const a=button.dataset;
      note='';
      if('enlarge' in a)return toggleScale();
      if('turnToken' in a&&enlarged){
        reverse=!reverse;uiSound(FactionRegistry.get(team).audio.flip);
        redraw('[data-turn-token]');
        if(!Feedback.reduced())find('.vaultLens')?.animate([
          {transform:'perspective(700px) rotateY('+ (reverse?-80:80)+'deg)'},
          {transform:'perspective(700px) rotateY(0deg)'}],{duration:190,easing:'ease-out'});
        return;
      }
      // A preview is transient, including when inspecting a previous rarity.
      if('finish' in a){
        const rank=Number(a.finish);
        if(!Object.hasOwn(B.finishes,rank))return;
        preview=preview===rank||rank===B.unlocked(owner,id)?null:rank;
        return redraw('[data-finish="'+a.finish+'"]');
      }
      preview=null;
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
      if('sort' in a){byRank=!byRank;return redraw('[data-sort]')}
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
          if(current())globalThis.CoriumFieldUX?.offer(item.id);
          return;
        }
        if(a.wish){
          const next=await toggle(a.wish);
          note=next===null?'다시 시도하세요':next?'영입 희망에 추가':'영입 희망에서 해제';
        }else if(a.bonus){
          const gold=await update(d=>B.claim(d,team,a.bonus));
          if(current())updateCreditReadout();
          note=gold?'◇ '+gold+' 수령':'이미 받았거나 저장할 수 없습니다';
        }
        if(current()){
          redraw(a.wish?'[data-wish]':null);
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

// An honor is a reference to a paid battle, never a second reward. The
// attempt owner and campaign counters must both belong to this match.
const MissionHonors=(()=>{
  const current=match=>{
    const a=match?.attempt;
    return !!(a&&activeProfile&&a.profile===activeProfile&&a.epoch===profileData?.rewardBook.epoch&&
      !a.test&&!a.fragmentsOnly&&!profileData.master&&a.mode==='campaign'&&a.seasonId==='s1'&&
      match.missionStats&&match.matchMode==='campaign'&&!match.rival&&
      a.faction===match.teams[0]&&a.stageId===match.stageId);
  };
  const qualified=match=>current(match)&&match.winner===0&&CampaignMissions.progress(match)?.done===true;
  const badge='<svg aria-hidden="true" class="missionBadge" viewBox="0 0 16 18" fill="currentColor">'+
    '<path d="M2 0h5l3 5H5zm7 0h5l-3 5H9l-1-2zM5 6h6l3 3v5l-3 3H5l-3-3V9z"/>'+
    '<path fill="#203342" d="M8 7l1.2 2.8L12 10l-2.2 2 1 3L8 13.4 5.2 15l1-3L4 10l2.8-.2z"/></svg>';
  function region(missions){
    const count=missions.filter(({id})=>CampaignRewards.medal(profileData,prefFaction,id)).length;
    return '<small class="regionMedals" '+(count===missions.length?'data-full ':'')+
      'aria-label="지역 훈장 '+count+'개 / '+missions.length+'개">'+badge+count+'/'+missions.length+'</small>';
  }
  function collection(){
    const teams=FactionRegistry.active(),limit=SEASON_COUNT;
    let total=0;
    const parts=teams.map(f=>{
      const count=CampaignRewards.medalCount(profileData,f.id);
      total+=count;
      return '<span '+(f.id===prefFaction?'aria-current="true" ':'')+(count===limit?'data-full':'')+'>'+
        f.n+' <b>'+count+'/'+limit+'</b></span>';
    });
    return '<div class="honorCollection"><strong>'+badge+' 훈장 '+total+'/'+(teams.length*limit)+'</strong>'+parts.join('')+'</div>';
  }
  function requirement(){
    if(profileData.master)return '마스터 모드에서는 훈장을 기록하지 않습니다';
    if(CampaignRewards.medal(profileData,prefFaction,stage))return '훈장 획득 완료 · 세력별로 작전당 1개씩 기록됩니다';
    return '한 전투에서 목표를 달성하고 승리하면 훈장 획득 · 추가 보상 없음';
  }
  function tip(n,units){
    if(units.length<DECK_SIZE)return '출전하려면 엘리트 '+(DECK_SIZE-units.length)+'명을 더 편성하세요';
    const best=rank=>units.reduce((a,b)=>rank(a)>=rank(b)?a:b);
    const tank=best(u=>u.hp/(1-u.defense)),swift=best(u=>u.mov),reach=best(u=>u.rng);
    const power=best(u=>u.atk),cheap=best(u=>-u.cost),leader=units[0];
    switch(n){
      case 1:case 13:return tank.name+' · 체력 '+tank.hp+' · 중앙 수송로 앞을 지키세요';
      case 2:return tank.name+' · 체력 '+tank.hp+' · 적이 인접 8칸을 지나갈 길목에서 경계하세요';
      case 3:case 18:return cheap.name+' · 출격 비용 ◆'+cheap.cost+' · 전방 집결에 필요한 자원을 남기세요';
      case 4:case 19:case 20:return power.name+' · 공격 '+power.atk+' · 적 정박지에 진입해 선체를 노리세요';
      case 5:case 17:return tank.name+' · 체력 '+tank.hp+' · 아군 정박지 입구를 막으세요';
      case 6:return reach.name+' · 사거리 '+reach.rng+' 안에 보이는 암석을 직접 공격하세요';
      case 7:case 11:case 15:return swift.name+' · 이동 '+swift.mov+'칸으로 다음 광산을 먼저 확보하세요';
      case 8:case 14:return power.name+' · 공격 '+power.atk+' · 부상당한 적 엘리트를 노리세요';
      case 9:return reach.name+' · 사거리 '+reach.rng+' 안에서 적이 진입할 빈칸을 노리세요';
      case 10:return '캡틴 '+leader.name+' · 출격 비용 ◆'+leader.cost+' 확보 후 11라운드에 필살기로 반격하세요';
      case 12:return reach.name+' · 사거리 '+reach.rng+' 안에서 짐을 실은 적 트루퍼를 노리세요';
      case 16:return swift.name+' · 이동 '+swift.mov+'칸으로 맥동 경보 지역에서 빠져나오세요';
    }
  }
  function prep(){
    const units=deck.map(id=>unitById(id)).filter(Boolean).map(u=>EliteGrowth.stats(u,EliteGrowth.status(profileData,u.id)));
    const leader=units[0],g=leader&&EliteGrowth.status(profileData,leader.id);
    const status=!g?'':g.ready?'승급 가능':g.cost?'조각 '+g.fragments+'/'+g.cost:g.rarity;
    const growth=g&&!profileData.master?'<button type="button" data-captain-growth="'+leader.id+'" '+(g.ready?'data-ready':'')+
      '>캡틴 '+leader.name+' · '+status+' ›</button>':'';
    const hint=growth&&ExpeditionProgress.growthPath(profileData,leader.id,stage);
    return '<div class="missionPrep"><p><b>내 편성</b> '+tip(stage,units)+'</p>'+
      (hint?'<small class="captainPath">'+hint+'</small>':'')+
      growth+'<button type="button" data-prepare>편성 변경 ›</button></div>';
  }
  function bindPrep(dialog){
    const owner=activeProfile,epoch=profileData.rewardBook.epoch,team=prefFaction,n=stage;
    const valid=()=>owner===activeProfile&&epoch===profileData?.rewardBook.epoch&&team===prefFaction&&n===stage;
    dialog.querySelector('[data-prepare]').onclick=()=>{
      dialog.close();
      if(valid())showMenu('deck');
    };
    const growth=dialog.querySelector('[data-captain-growth]');
    if(growth)growth.onclick=()=>{
      dialog.close();
      if(valid())Expedition.openElite(growth.dataset.captainGrowth,()=>{
        if(!valid())return;
        showMenu('stages');openMissionBrief();
      });
    };
  }
  // Prefer a previously cleared mission. Completing an objective is never
  // a prerequisite for the regular route or for unlocking the next stage.
  function next(data,f,n){
    for(let i=1;i<SEASON_COUNT;i++){
      const candidate=(n+i-1)%SEASON_COUNT+1;
      if(CampaignRewards.done(data,f,candidate)&&!CampaignRewards.medal(data,f,candidate))return candidate;
    }
    return null;
  }
  function bindResult(panel,match){
    const outcome=panel.querySelector('.missionOutcome');
    if(!outcome||!current(match)||!match.receipt)return;
    const {stageId:n,faction:f,id}=match.attempt;
    const medal=CampaignRewards.medal(profileData,f,n),earned=medal===id;
    const count=CampaignRewards.medalCount(profileData,f,n-missionNumber(n)+1,5);
    const target=medal?next(profileData,f,n):n;
    const title=earned?'훈장 획득':medal?'훈장 보유':'';
    const complete=CampaignRewards.medalCount(profileData,f)===SEASON_COUNT;
    const progress=complete?'세력 '+SEASON_COUNT+'/'+SEASON_COUNT:count+'/5'+(count===5&&!target?' 완료':'');
    const line=document.createElement('span');
    line.className='honorResult';
    if(medal)line.dataset.earned='';
    line.innerHTML='<b>'+badge+title+'</b> '+progress;
    panel.querySelector('.reportBody>section>h3').append(line);
    if(!medal&&match.winner!==0)outcome.append(' · 훈장 획득에는 승리가 필요합니다');
    if(!target||prefFaction!==f)return;
    const button=document.createElement('button');
    button.type='button';
    button.textContent=medal?'다음 훈장 ›':'훈장 재도전 ›';
    button.onclick=()=>{
      if(!current(match)||state!==match||prefFaction!==f||menu!=='result')return;
      stage=target;arenaOpen=false;save();showMenu('stages');openMissionBrief();
    };
    line.append(button);
  }
  return {qualified,region,collection,requirement,tip,prep,bindPrep,bindResult,next};
})();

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
      const status=!owned?'미보유':g.ready?'승급 가능':g.fragments+(g.cost?' / '+g.cost:'')+' 조각';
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
  async function formation(id,compare=false){
    const u=unitById(id),owner=profileData;
    if(!u||!owner.owned[u.faction].includes(id))return;
    if(prefFaction!==u.faction&&!await changeFaction(u.faction))return;
    if(owner!==profileData||prefFaction!==u.faction)return;
    showMenu('deck');
    const focus=pane.querySelector('[data-pick="'+id+'"]');
    focus?.closest('.crewTile')?.classList.add('arrivalFocus');
    focus?.scrollIntoView({block:'nearest',inline:'nearest'});
    focus?.focus({preventScroll:true});
    if(compare&&focus?.getAttribute('aria-haspopup')==='dialog')return focus.click();
    if(!deck.includes(id))toast(deck.length===DECK_SIZE?u.name+'의 ⇄를 눌러 교체하세요':u.name+'의 ＋를 눌러 탑승시키세요');
  }
  function growthPath(data,id,mission=1){
    const g=EliteGrowth.status(data,id);
    if(!g.cost||data.master)return '';
    if(g.ready)return g.rarity+' → '+g.next+' · 조각 '+g.cost+'개 사용';
    const left=g.cost-g.fragments,prefix=g.next+'까지 '+left+'조각 · ';
    if(CampaignRewards.hasRegion(data))return prefix+'캡틴 출격 승리 '+left+'회 (회당 +1)';
    const first=mission-missionNumber(mission)+1,faction=unitById(id).faction;
    const pending=Array.from({length:5},(_,i)=>first+i).filter(n=>!CampaignRewards.done(data,faction,n)).length;
    const retries=Math.max(0,left-pending-10);
    const path=left<=pending?'캡틴 출격 승리 '+left+'회':
      '남은 작전 '+pending+'회 모두 캡틴 출격 승리'+(retries?' 후 추가 '+retries+'승':' 시 승급 가능');
    return prefix+'첫 지역 완주 +10 (계정당 1회) · '+path;
  }
  function summary(r){
    return CoriumTreasury.report(r)+gains(r);
  }
  function gains(r){
    const a=state?.attempt;
    const leaderId=r.mode==='campaign'&&!r.fragmentsOnly&&a?.profile===activeProfile&&
      a.epoch===profileData.rewardBook.epoch&&profileData.owned[r.faction]?.includes(a.leader)?a.leader:null;
    const id=r.regionCaptain||r.captain||leaderId;
    const g=id&&EliteGrowth.status(profileData,id);
    const caption=g&&(g.ready?'승급 가능':g.cost?g.fragments+' / '+g.cost+' 조각':g.rarity);
    const bonus=r.regionCaptain?'<div>첫 지역 완주 · '+unitById(r.regionCaptain).name+' 조각 +10</div>':'';
    const leader=id?'<button type="button" data-grow="'+id+'" '+(g.ready?'data-ready':'')+'>'+unitById(id).name+' · '+caption+' ›'+
      (g.cost?'<progress aria-label="다음 승급에 필요한 조각" value="'+Math.min(g.fragments,g.cost)+'" max="'+g.cost+'"></progress>':'')+'</button>':'';
    const recruits=r.members.filter(m=>m.status==='joined').map(m=>
      '<button type="button" data-board="'+m.id+'">'+unitById(m.id).name+' 편성 ›</button>').join('');
    const hint=id&&growthPath(profileData,id,r.stageId);
    return !id&&!recruits?'':bonus+'<div class="reportProgress">'+leader+recruits+'</div>'+
      (hint?'<small class="captainPath">'+hint+'</small>':'');
  }
  function bindReport(panel){
    CoriumTreasury.bind(panel);
    for(const b of panel.querySelectorAll('[data-board]'))b.onclick=()=>formation(b.dataset.board);
    for(const b of panel.querySelectorAll('[data-grow]'))b.onclick=()=>Expedition.openElite(b.dataset.grow,()=>showMenu('result'));
  }
  return {supplyInfo,openPool,formation,summary,bindReport,growthPath,compare};
})();

// The shop renders one still of the same chest used in the reveal. Coordinates
// are in low-resolution pixels. +Y is up and +Z faces the front clasps.
const SupplyChest=(()=>{
  // Recess, enamel shadow, body, lid, edge, luminous trim, polished metal.
  const alloys={
    mixed:      ['#0a101d','#172337','#32445a','#52677b','#85949a','#ffc96b','#ffe8b0'],
    union:      ['#081b32','#143655','#225985','#3e8cba','#87cbe5','#60e7ff','#d7faff'],
    black_comet:['#210e1c','#46192a','#8e2c32','#cb4941','#f28460','#ff8066','#ffe2ac'],
    astra:      ['#0a2025','#103e3c','#236452','#459366','#92c88b','#aff58b','#f1ffc0'],
    monarch:    ['#191729','#373448','#737083','#aaaab4','#eae2db','#f1bd61','#fff6da']
  };
  const metal=['#090f1c','#202638','#404c5c','#718094','#beccda'];
  const gold=['#331e19','#623b26','#a4662c','#e2a747','#ffe095'];
  const brand='M11 1 6 12 1 16l10 7-4-9 6-9 7 9-5 3 2 4 7-6L15 1z';
  const previews=new Map(),stamps=new Map();
  const alloy=id=>alloys[id]||alloys.mixed;
  const tone=id=>alloy(id)[5];
  const clamp=x=>Math.min(1,Math.max(0,x));
  const smooth=x=>clamp(x)**2*(3-2*clamp(x));

  function paint(canvas,id,t){
    const still=t==null;
    t??=0;
    const g=canvas.getContext('2d'),p=alloy(id),rim=id==='mixed'||id==='monarch'?gold:metal;
    const cx=canvas.width/2,cy=canvas.height/2+(still?-10:11);
    g.clearRect(0,0,canvas.width,canvas.height);
    // Align with open.mp3. A brief latch kick precedes the pressure release.
    const fall=still?0:18*(1-clamp(t/.15)**2)-3*Math.sin(Math.PI*clamp((t-.15)/.13));
    const rise=clamp((t-1.07)/.37);
    const angle=1.85*(1-(1-rise)**2)-.07*Math.sin(Math.PI*clamp((t-1.44)/.14));
    const burst=smooth((t-.87)/.32),beam=smooth((t-1.09)/.35);
    const cos=Math.cos(angle),sin=Math.sin(angle);
    const lift=3*smooth((t-.87)/.2);
    let hinged=false;
    // Rigid rotation about the two rear hinge pins. Project to an oblique
    // isometric camera, then snap to the pixel grid for the in-game dot style.
    function project(x,y,z){
      if(hinged){
        const dy=y*cos+(z+35)*sin,dz=(z+35)*cos-y*sin;
        y=dy+lift;z=dz-35;
      }
      return [Math.round(cx+.89*x-.456*z),Math.round(cy+.28*x+.55*z-.786*(y+fall))];
    }
    function face(color,...points){
      g.beginPath();
      for(const pt of points)g.lineTo(...project(...pt));
      g.closePath();g.fillStyle=color;g.fill();
      g.lineWidth=.65;g.strokeStyle=color;g.stroke();
    }
    const front=(color,x,y,z,w,h)=>face(color,[x,y,z],[x+w,y,z],[x+w,y+h,z],[x,y+h,z]);
    const side=(color,x,y,z,d,h)=>face(color,[x,y,z],[x,y,z+d],[x,y+h,z+d],[x,y+h,z]);
    const top=(color,x,y,z,w,d)=>face(color,[x,y,z],[x+w,y,z],[x+w,y,z+d],[x,y,z+d]);
    const above=()=>!hinged||.616*cos>.70*sin;
    function box(colors,x,y,z,w,h,d){
      if(above())top(colors[3],x,y+h,z,w,d);
      else top(colors[1],x,y,z,w,d);
      side(colors[1],x+w,y,z,d,h);
      front(colors[2],x,y,z+d,w,h);
      front(colors[4],x,y+h-1,z+d,w,1);
      side(colors[3],x+w,y+h-1,z,d,1);
    }
    function halo(x,y,r,color,strength){
      g.save();g.globalAlpha=strength;
      const glow=g.createRadialGradient(x,y,0,x,y,r);
      glow.addColorStop(0,color);glow.addColorStop(1,color+'00');
      g.fillStyle=glow;g.fillRect(x-r,y-r,2*r,2*r);g.restore();
    }
    function emblem(y,size,color){
      const half=size/2,z=above()?-half:half;
      const [x0,y0]=project(-half,y,z),[a,b]=project(half,y,z),[c,d]=project(-half,y,-z);
      const path=Expedition.supplySeal(id),unit=path?64:24;
      if(!stamps.has(id))stamps.set(id,new Path2D(path||brand));
      g.save();g.setTransform((a-x0)/unit,(b-y0)/unit,(c-x0)/unit,(d-y0)/unit,x0,y0);
      g.fillStyle=color;g.fill(stamps.get(id),'evenodd');g.restore();
    }
    // The cut of the armour also identifies each faction without the tint.
    // Side details stay fixed while both engraved lid rails follow the hinge.
    function sidePanel(){
      if(id==='mixed'||id==='union'){
        for(let z=-17;z<21;z+=6){
          side(p[3],59,-30,z,3,16);side(p[0],59,-29,z,3,16);
        }
        if(id==='union')for(const z of [-30,24]){
          side(p[3],59,-34,z,6,26);side(p[4],59,-34,z,2,26);
          for(const y of [-32,-12])side(p[1],59,y,z+2,2,2);
        }
      }else if(id==='black_comet'){
        face(p[0],[59,-33,-32],[59,-34,-5],[59,-9,6],[59,-13,-31]);
        face(p[3],[59,-31,-32],[59,-31,-6],[59,-9,6],[59,-13,-31]);
        face(p[2],[59,-32,0],[59,-32,31],[59,-11,31],[59,-9,7]);
        for(let k=0;k<6;k++)side(k%2?rim[2]:rim[4],59,-32+k*4,-4+k*2,4,2);
        for(const z of [8,17])face(gold[3],[59,-29,z],[59,-29,z+5],[59,-14,z+12],[59,-14,z+7]);
      }else if(id==='astra'){
        for(const k of [-1,1])for(const z of [0,11,22]){
          const a=k*z;
          face(p[2],[59,-34,a],[59,-22,a+k*10],[59,-9,a],[59,-22,a+k*3]);
          face(p[4],[59,-34,a],[59,-22,a+k*10],[59,-23,a+k*6]);
        }
        face(p[5],[59,-31,0],[59,-22,4],[59,-12,0],[59,-22,-4]);
      }else if(id==='monarch'){
        for(const z of [-32,-16,0,16]){
          side(p[3],59,-33,z,13,24);side(p[4],59,-13,z,13,4);
          face(p[2],[59,-33,z],[59,-33,z+13],[59,-15,z+13]);
          side(gold[3],59,-33,z+10,3,24);
        }
      }
    }
    function rails(){
      if(id==='mixed')return;
      for(const x of [-47,37]){
        top(p[0],x,14,-32,10,64);
        if(id==='union'){
          top(p[3],x+2,14,-32,6,64);
          for(const z of [-18,-10,8,16])top(p[5],x+2,14,z,6,3);
        }else if(id==='black_comet'){
          for(let z=-32;z<=16;z+=16)
            face(gold[3],[x,14,z+6],[x,14,z+14],[x+10,14,z+8],[x+10,14,z]);
        }else if(id==='astra'){
          for(let z=-31;z<31;z+=16)
            face(p[4],[x+5,14,z],[x+10,14,z+6],[x+5,14,z+16],[x,14,z+6]);
        }else if(id==='monarch'){
          top(gold[3],x+4,14,-32,2,64);
          for(let z=-30;z<=18;z+=16)top(p[4],x+1,14,z,8,12);
        }
      }
    }

    g.fillStyle='#03071588';g.beginPath();g.ellipse(cx,cy+37,69,23,.14,0,Math.PI*2);g.fill();
    if(burst)halo(cx,cy-20,115,p[5],burst*.53);
    // Base skid, inset panels, side vents and the wraparound metal frame.
    box(metal,-56,-46,-34,112,6,68);
    box(p,-57,-41,-35,114,40,70);
    front(p[1],-55,-38,35,110,32);
    front(p[2],-54,-36,35,108,29);
    for(const x of [-54,23]){
      front(p[0],x,-32,35,31,19);front(p[1],x+1,-31,35,29,17);
      front(p[3],x+2,-31,35,27,2);
      for(let k=0;k<3;k++)front(p[0],x+4,-27+k*4,35,23,2);
    }
    box(metal,-59,-43,-37,118,5,74);
    for(const x of [-59,49]){
      box(metal,x,-44,-37,10,42,74);
      front(p[2],x+2,-38,37,6,31);
      front(p[4],x+2,-35,37,1,25);
      if(x>0){
        side(p[1],59,-35,-34,68,28);
        sidePanel();
      }
      for(const y of [-43,-10]){
        box(rim,x-1,y,30,12,8,9);
        front(rim[0],x+3,y+3,39,3,3);front(rim[4],x+3,y+5,39,2,1);
      }
    }
    for(const x of [-37,26]){
      box(metal,x,-43,35,11,41,4);
      front(p[0],x+2,-42,39,7,40);front(p[3],x+3,-40,39,5,36);
      front(p[2],x+4,-41,39,4,35);
    }
    front(p[0],-20,-33,35,40,20);front(p[3],-19,-32,35,38,18);
    front(p[1],-19,-31,35,38,17);front(p[0],-14,-27,35,28,8);
    for(let i=0;i<5;i++)front(i<2+Math.floor(burst*3)?p[5]:p[2],-12+i*5,-25,35,4,4);
    box(metal,-59,-6,-37,118,6,74);
    top(p[0],-52,0,-30,104,60);top(p[1],-47,0,-26,94,52);
    if(burst){
      top(p[5],-50,0,-28,100,56);top('#fffde9',-47,0,-26,94,52);
      front(p[5],-56,-2,37,112,2);side(p[5],59,-2,-35,70,2);
    }

    hinged=true;
    box(p,-59,0,-37,118,14,74);
    front(p[1],-59,0,37,118,4);side(p[0],59,0,-37,74,4);
    front(p[5],-53,4,37,106,2);side(p[3],59,4,-32,64,2);
    if(above()){
      top(p[1],-55,14,-33,110,66);
      top(p[2],-54,14,-32,108,64);
      rails();
      for(const x of [-58,47]){
        box(rim,x,12,-37,11,5,74);
        top(rim[1],x+2,17,-27,7,54);
        for(const z of [-33,30])top(rim[0],x+4,17,z,3,3);
      }
      for(const x of [-37,26]){
        box(metal,x,13,-37,11,4,74);
        top(p[3],x+2,17,-36,7,72);
        top(p[4],x+2,17,-36,2,72);
        for(const z of [-31,-27,25,29])top(p[1],x+2,17,z,7,2);
      }
      // A dark lacquer panel lets the house insignia stay legible at 80px.
      top(rim[4],-25,14,-29,50,58);top(p[0],-24,14,-28,48,56);
      top(p[1],-22,14,-26,44,52);
      emblem(14,46,p[0]);emblem(16,46,p[5]);
      for(const x of [-23,20])for(const z of [-27,24])top(p[6],x,14,z,3,3);
    }else{
      top(p[0],-55,0,-32,110,64);top(p[3],-52,0,-30,104,60);
      top(p[1],-50,0,-28,100,56);emblem(0,43,p[6]);
      for(const x of [-46,31])for(const z of [-23,21])top(p[5],x,0,z,15,2);
    }
    for(const x of [-59,49]){
      box(rim,x-1,0,30,12,15,9);
      front(rim[3],x,2,39,2,11);front(rim[0],x+3,6,39,3,3);
      front(rim[4],x+3,8,39,2,1);
    }
    for(const x of [-37,26]){
      const click=smooth((t-(x<0?.45:.6))/.09),y=-12+12*click,z=39+2*click;
      box(metal,x,3,35,11,13,4);
      box(rim,x-1,y,z-2,13,20-8*click,5);
      front(rim[0],x+1,y+3,z+3,9,6);
      front(click>.5?p[6]:p[5],x+2,y+5,z+3,7,3);
      if(click)halo(...project(x+5,y+6,z+3),14,p[5],Math.sin(click*Math.PI));
    }
    hinged=false;
    if(beam){
      g.save();g.globalCompositeOperation='lighter';
      halo(cx,cy-12,77,p[5],beam*.7);halo(cx,cy-2,48,'#fffbdb',beam);
      const shaft=g.createLinearGradient(0,cy-92,0,cy);
      shaft.addColorStop(0,p[5]+'00');shaft.addColorStop(.66,p[5]);shaft.addColorStop(1,p[6]);
      g.fillStyle=shaft;
      for(let i=0;i<7;i++){
        const x=cx+(i-3)*23;
        g.globalAlpha=beam*(i%2?.4:.25);
        g.beginPath();g.moveTo(cx+(i-3)*10,cy);g.lineTo(x-8,cy-92);g.lineTo(x+3,cy-92);g.fill();
      }
      if(globalThis.CORIUM_VIEW?.particles!==false){
        g.globalAlpha=beam;g.fillStyle=p[6];
        for(let i=0;i<41;i++){
          const s=(i*.354+t*(.64+.046*(i%7)))%1;
          g.fillRect(Math.round(cx+Math.sin(i*42)*(29+56*s)),Math.round(cy-s*101),i%2+1,i%3+1);
        }
      }
      g.restore();
    }
  }
  function preview(id){
    if(!previews.has(id)){
      const canvas=document.createElement('canvas');canvas.width=154;canvas.height=144;
      paint(canvas,id);previews.set(id,canvas.toDataURL());
    }
    return previews.get(id);
  }
  return {paint,preview,tone};
})();

// A receipt is immutable input. Neither advancing, skipping nor reopening the
// unit dossier performs another draw or modifies the account.
globalThis.SupplyReveal=(()=>{
function groupShards290(items) {
  const groups=new Map(),visible=[];
  for(const item of items){
    if(!item.duplicate||item.practice){visible.push(item);continue}
    let row=groups.get(item.id);
    if(!row){
      row={...item,fragments:0,count290:0};
      groups.set(item.id,row);
      visible.push(row);
    }
    row.fragments+=item.fragments;row.count290++;
  }
  return visible;
}
function supplyChoice(items,profile,unit,status){
  if(!profile||profile.master)return null;
  const seen=new Set();
  let first=null;
  for(const item of items){
    if(item.practice||seen.has(item.id))continue;
    const u=unit(item.id);
    if(!u||!profile.owned?.[u.faction]?.includes(u.id))continue;
    seen.add(u.id);
    const g=status(profile,u.id);
    if(g.ready)return {id:u.id,action:'growth'};
    if(!item.duplicate&&!first)first={id:u.id,action:'new'};
  }
  return first;
}
  const clips=new Map();
  let current=null;
  function preload(){
    if(!globalThis.Howl||globalThis.Howler?.noAudio||clips.size)return;
    for(const name of ['open','new','shards','summary','tap']){
      clips.set(name,new Howl({src:['./assets/audio/supply/'+name+'.mp3'],preload:true,pool:1}));
    }
  }
  function cue(name){
    if(mute||audioUnavailable())return;
    const gain=(globalThis.CORIUM_VIEW?.sfxVolume??100)/100;
    if(!gain)return;
    preload();
    const clip=clips.get(name);if(!clip)return;
    clip.stop();clip.volume(gain);clip.play();
  }
  function silence(){for(const clip of clips.values())clip.stop()}
  function pause(){if(current&&(mute||audioUnavailable()))silence()}
  function preview(id){preload();return SupplyChest.preview(id)}
  function badge(item){
    if(item.count290>1)return item.count290+'회 · +'+item.fragments;
    if(item.duplicate)return '조각 +'+item.fragments;
    return item.practice?'마스터 체험':'신규 영입';
  }
function arrivalPanel(item){
  if(item.practice)return '';
  const u=unitById(item.id),g=EliteGrowth.status(profileData,u.id);
  // Ten draws settle as a single purchase. The amount shown is the total in
  // the account, never the result of incrementing the profile during reveal.
  const title=item.duplicate?'보유 조각':'출격 비용';
  const value=item.duplicate?(g.cost?g.fragments+' / '+g.cost:g.fragments+'개'):'◆ '+u.cost;
  const note=item.duplicate?(g.ready?'승급 가능':g.rarity):u.specialty;
  return `<aside class="arrivalPanel" style="--house:${FactionRegistry.get(u.faction).color}">
    <div><img alt="" src="${PortraitArt.url(u.id)}"><b>${u.id}</b></div>
    <div><span>${title}</span><b>${value}</b><small>${note||u.role}</small></div>
  </aside>`;
}
  function tile(item,index){
    const u=unitById(item.id),team=FactionRegistry.get(u.faction);
    const kind=item.duplicate?'shards':item.practice?'practice':'new';
    return `<button class="supplyTile" data-result="${kind}" type="button" data-detail="${item.id}"
        style="--arrival:${index*45}ms;--house:${team.color}" aria-label="${badge(item)} · ${u.name} 상세 보기">
      ${kind==='new'?CoriumTreasury.arrival(u):''}<strong>${badge(item)}</strong>${RankInsignia.token(u)}
      <span class="recruitName">${u.name}</span>
      <small>${team.n} · ${u.role}</small>
    </button>`;
  }
  function totals(items){
    let recruits=0,fragments=0,practice=0;
    for(const item of items){
      if(item.duplicate)fragments+=item.fragments;
      else if(item.practice)practice++;
      else recruits++;
    }
    return [recruits&&'신규 영입 '+recruits+'명',practice&&'마스터 체험 '+practice+'명',
      fragments&&'조각 +'+fragments].filter(Boolean).join(' · ');
  }

  function open(items,id='mixed'){
    if(current)return current;
    if(![1,10].includes(items?.length))return Promise.resolve();
    const many=items.length===10,reduced=Feedback.reduced();
    const title=items[0].chosen?'선택 영입':Supply.title(id);
    const dialog=document.createElement('dialog');
    dialog.id='supplyReveal';
    dialog.setAttribute('aria-labelledby','supplyTitle');
    dialog.style.setProperty('--alloy',SupplyChest.tone(id));
    if(reduced)dialog.classList.add('still');
    dialog.innerHTML=`<section class="supplyReceipt">
      <header><span class="receiptHint"></span><h2 id="supplyTitle">${title}</h2><span class="supplyCount"></span></header>
      <div class="supplyStage" aria-live="polite" aria-atomic="true"></div>
      <footer><button type="button" data-skip>바로 보기</button><button type="button" data-arrival hidden></button><button type="button" data-next hidden>다음</button></footer>
    </section>`;
    const receipt=dialog.querySelector('section'),panel=dialog.querySelector('.supplyStage');
    const next=dialog.querySelector('[data-next]'),skip=dialog.querySelector('[data-skip]');
    const heading=dialog.querySelector('h2'),count=dialog.querySelector('.supplyCount');
    let index=-1,frame,resolve;
    current=new Promise(done=>{resolve=done});
    document.body.append(dialog);
    dialog.showModal();
    // Load all fronts while the lid rises, even when a drop contains repeats.
    for(const key of new Set(items.map(item=>item.id))){
      const art=new Image();art.src=tokenUrl(unitById(key));
    }
    // Keep the normal flip, skill and story views accessible from every token.
    // The existing inspector lives outside the modal, so mount it inside until
    // the user acknowledges the full receipt.
    const inspector=document.getElementById('recruitOverlay');
    const home=inspector.parentNode,anchor=inspector.nextSibling;
    dialog.append(inspector);
    const inspection=new MutationObserver(()=>{
      if(inspector.getAttribute('aria-hidden')==='true'&&receipt.inert){
        receipt.inert=false;
        receipt.querySelector('[data-inspected]')?.focus({preventScroll:true});
      }
    });
    inspection.observe(inspector,{attributes:true,attributeFilter:['aria-hidden']});
    function finish(guide=true){
      cancelAnimationFrame(frame);silence();
      inspection.disconnect();
      document.removeEventListener('visibilitychange',pause);
      window.removeEventListener('resize',pause);
      window.removeEventListener('pagehide',silence);
      home.insertBefore(inspector,anchor?.parentNode===home?anchor:null);
      dialog.onclose=null;
      dialog.close();dialog.remove();current=null;resolve();
      if(guide)globalThis.TrainingProfile?.duplicate?.(items);
    }
    function present(summary,grouped=false){
      cancelAnimationFrame(frame);
      for(const clip of ['open','new','shards'])clips.get(clip)?.stop();
      dialog.dataset.phase=summary?'summary':'token';
      heading.textContent=summary?'보급 결과':title;
      count.textContent=summary?totals(items):(index+1)+' / '+items.length;
      panel.inert=false;
      if(!summary&&index===0&&panel.querySelector('.landing')){
        panel.querySelector('canvas').remove();
      }else{
        panel.innerHTML=summary?(grouped?groupShards290(items):items).map(tile).join(''):tile(items[index],0);
      }
      receipt.querySelector('[data-merge-shards]')?.remove();
      if(summary&&groupShards290(items).length<items.length){
        const merge=document.createElement('button');
        merge.type='button';merge.dataset.mergeShards='';
        merge.textContent=grouped?'개별 보기':'조각 합산';
        merge.setAttribute('aria-pressed',String(grouped));
        merge.onclick=()=>{if(dialog.open&&!receipt.inert)present(true,!grouped)};
        next.parentElement.prepend(merge);
      }
      const eligible=new Set();
      if(summary&&!profileData.master){
        for(const tile of panel.querySelectorAll('[data-detail][data-result=shards]')){
          const id=tile.dataset.detail;
          if(items.some(item=>item.id===id&&item.practice)||!EliteGrowth.status(profileData,id).ready)continue;
          eligible.add(id);tile.classList.add('canGrow250');
          tile.setAttribute('aria-label',tile.getAttribute('aria-label')+' · 승급 가능');
        }
      }
      receipt.querySelector('.receiptHint').textContent=eligible.size?'승급 가능 '+eligible.size+'명':'토큰을 눌러 상세 보기';
      panel.querySelector('.arrivalPanel')?.remove();
      if(!summary)panel.insertAdjacentHTML('beforeend',arrivalPanel(items[index]));
      const arrival=receipt.querySelector('[data-arrival]');
      if(summary){
        const owner=profileData;
        const choose=()=>supplyChoice(items,owner,unitById,EliteGrowth.status);
        const pick=choose();
        arrival.hidden=!pick;
        arrival.onclick=null;
        if(pick){
          const u=unitById(pick.id);
          const compare=()=>pick.action==='new'&&prefFaction===u.faction&&
            !deck.includes(u.id)&&deck.length===DECK_SIZE;
          const preview=compare();
          arrival.textContent=u.name+' · '+(pick.action==='growth'?'승급 보기':preview?'교체 비교':'신규 보기')+' ›';
          arrival.onclick=()=>{
            if(!dialog.open||receipt.inert||owner!==profileData)return;
            const again=choose();
            if(again?.id!==pick.id||again.action!==pick.action||compare()!==preview)return;
            finish(false);
            if(preview)ExpeditionProgress.formation(u.id,true);
            else Expedition.openElite(u.id,()=>showMenu('shop'));
          };
        }
      }else{
        const item=!summary&&items[index];
        arrival.hidden=!item||item.practice||typeof ExpeditionProgress==='undefined';
        if(!arrival.hidden){
          arrival.textContent=item.duplicate?'성장 보기':'편성하기';
          arrival.onclick=()=>{
            finish(false);
            if(item.duplicate)Expedition.openElite(item.id,()=>showMenu('shop'));
            else ExpeditionProgress.formation(item.id);
          };
        }
      }
      next.hidden=false;skip.hidden=summary||!many;
      const last=index===items.length-1;
      next.textContent=summary||!many?'확인':last?'결과 보기':'다음';
      if(last)skip.hidden=true;
      if(many)skip.textContent='한번에 보기';
      if(dialog.hasAttribute('data-grouped')||grouped){
        dialog.toggleAttribute('data-grouped',grouped);dialog.dataset.regrouped='';
        receipt.querySelector('[data-merge-shards]')?.focus({preventScroll:true});
        return;
      }
      next.focus({preventScroll:true});
      cue(summary?'summary':items[index].duplicate?'shards':'new');
    }
    function advance(){
      if(dialog.dataset.phase==='summary'||!many){finish();return}
      index++;present(index===items.length);
    }
    function skipAhead(){
      index=0;present(many);
    }
    dialog.onclose=finish;
    next.onclick=advance;skip.onclick=skipAhead;
    receipt.onclick=e=>{
      // Prevent the generic menu click sound from doubling the crate cues.
      e.stopPropagation();
      const detail=e.target.closest('[data-detail]');
      if(detail){
        receipt.querySelector('[data-inspected]')?.removeAttribute('data-inspected');
        detail.dataset.inspected='';
        inspectToken(detail.dataset.detail);
        receipt.inert=true;
      }
      else if(e.target.closest('button'))cue('tap');
    };
    dialog.onkeydown=e=>{
      e.stopPropagation();
      if(e.repeat&&['Enter',' ','Escape'].includes(e.key))e.preventDefault();
    };
    dialog.oncancel=e=>{
      e.preventDefault();
      if(inspector.classList.contains('open'))return closeToken();
      if(dialog.dataset.phase==='summary'||(!many&&index===0))finish();
      else skipAhead();
    };
    document.addEventListener('visibilitychange',pause);
    window.addEventListener('resize',pause);
    window.addEventListener('pagehide',silence);

    if(reduced){index=0;present(false);return current}
    dialog.dataset.phase='opening';
    count.textContent=items.length+'회';
    panel.inert=true;
    panel.innerHTML=`<canvas width="242" height="208" aria-label="보급 상자 개봉 중"></canvas>`;
    const chest=panel.querySelector('canvas'),start=performance.now();
    cue('open');
    function tick(now){
      const elapsed=(now-start)/1000;
      if(elapsed>=1.8){index=0;present(false);return}
      SupplyChest.paint(chest,id,elapsed);
      if(elapsed>=1.54&&!panel.querySelector('.landing')){
        panel.insertAdjacentHTML('beforeend',tile(items[0],0));
        panel.lastElementChild.classList.add('landing');
      }
      frame=requestAnimationFrame(tick);
    }
    tick(start);
    return current;
  }
  return Object.freeze({open,preview,tone:SupplyChest.tone,get busy(){return !!current}});
})();

const symbols={
pulse:'<path d="M2 14h4l3-8 4 13 3-9 2 4h4"/>',
aid:'<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>',
cover:'<path d="M2 10l10-6 10 6M4 13l8-5 8 5M7 16v4m10-4v4"/>',
hook:'<path d="M17 2v12a6 6 0 0 1-12 0v-3l4 4"/>',
bomb:'<path d="M15 7l2-3 4 1M17 15a6 6 0 1 1-12 0 6 6 0 0 1 12 0z"/>',
wall:'<path d="M3 20h18M5 19l-2-8 4 3 1-10 5 11 5-9-1 12 4-3"/>',
orbital:'<path d="M5 20l12-15m-5 0 7-2-1 7M2 18l7 4 8-4"/>',
engine:'<path d="M4 9h3l3-4h6v3h4v10h-4l-2 2H7v-4H4z"/>',
trap:'<path d="M2 16h20l-3-6-3 3-4-8-4 8-3-3z"/>',
drain:'<path d="M12 2c-1 5-7 8-7 13a7 7 0 0 0 14 0c0-4-4-7-7-13zM9 16l5-6"/>',
swap:'<path d="M3 8h16l-4-4m6 12H5l4 4"/>',

 stats:'<path d="M4 20h16M6 16v-4m6 4V5m6 11V9"/>',
 link:'<path d="m6 15-2 2a3 3 0 0 0 4 4l5-5a3 3 0 0 0 0-4m5-3 2-2a3 3 0 0 0-4-4l-5 5a3 3 0 0 0 0 4m-3 4 8-8"/>',
 loot:'<path d="m12 2 8 6-2 10-6 4-6-4L4 8zM8 10l4-3 4 3-4 6z"/>',
 sprout:'<path d="M5 19C2 6 12 6 21 3c0 10-5 16-13 14m-5 4 12-11"/>',
 brand:'<path fill="currentColor" stroke="none" d="M11 1 6 12 1 16l10 7-4-9 6-9 7 9-5 3 2 4 7-6L15 1z"/>',
 mission:'<path d="m12 2 8 18-8-4-8 4zM12 8v8"/>',deck:'<path d="m3 9 9-5 9 5-9 5zM3 13l9 5 9-5M3 17l9 5 9-5"/>',
 crate:'<path d="m3 7 9-4 9 4v12l-9 3-9-3zM3 7l9 4 9-4M12 11v11m-5-17 10 4v4"/>',
 settings:'<path d="m9 4 1-2h4l1 2 3 2 2 .3 2 3-1.5 2v3l1 2-2 3-2-.2-3 2-1 1h-4l-1-2-3-1-2-.3-2-3 1.5-2v-3l-1-2 2-3 2 .2z"/><circle cx="12" cy="12" r="3"/>',
 credit:'<path d="m12 2 8 7v7l-8 6-8-6V9zM7 10l5-4 5 4-5 4z"/>',
 music:'<path d="M9 17V6l10-2v11M9 9l10-2"/><ellipse cx="6.5" cy="17.5" rx="2.5" ry="2"/><ellipse cx="16.5" cy="15.5" rx="2.5" ry="2"/>',
 musicOff:'<path d="M9 17v-5m0-6 10-2v11M13 8l6-1M3 3l18 18"/><ellipse cx="6.5" cy="17.5" rx="2.5" ry="2"/>',
 volume:'<path d="M3 10h4l5-5v14l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14"/>',
 silent:'<path d="M3 10h4l5-5v14l-5-5H3zM16 9l6 6m0-6-6 6"/>',
 route:'<path d="m2 19 7-10 6 5 7-11"/><circle cx="9" cy="9" r="2"/><circle cx="15" cy="14" r="2"/>',
 scan:'<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/><circle cx="12" cy="12" r="3"/>',
 flip:'<path d="M3 9q3-6 12-4l4 1m-2-4 3 4-4 3M21 15q-3 6-12 4l-4-1m2 4-3-4 4-3"/>',
 move:'<path d="M12 2v20M2 12h20M8 6l4-4 4 4m-8 12 4 4 4-4M6 8l-4 4 4 4m12-8 4 4-4 4"/>',
 crown:'<path d="m2 6 5 4 5-7 5 7 5-4-3 12H5zM6 21h12"/>',
 guard:'<path d="m12 2 8 3v7q0 6-8 10-8-4-8-10V5z"/>',spark:'<path d="m14 2-10 12h6l-1 8L21 9h-8z"/>',
 withdraw:'<path d="M4 3v18m15-15-7 6 7 7m-7-7h10"/>', cancel:'<path d="m5 5 14 14M5 19 19 5"/>',mine:'<path d="m12 2 5 8-5 12-5-12zM5 7 2 12l6 8m11-13 3 5-6 8"/>',
 strike:'<path d="M4 20 17 7l4-3-2 6L7 22m0-10 5 5"/>',speed:'<path d="m4 15 9-9m-6 14 10-10m-3 10 6-6"/>',
 deploy:'<path d="m6 18 3-7 8-7 4-1-1 5-7 8-7 3zm-2 2 3-2"/>',
 menu:'<path d="M3 6h18M3 12h18M3 18h18"/>',pin:'<circle cx="12" cy="12" r="6"/><path d="M12 1v5m0 12v5M1 12h5m12 0h5"/>',
 lock:'<path d="M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4"/>',info:'<circle cx="12" cy="12" r="9"/><path d="M12 10v7m0-11v1"/>',play:'<path fill="currentColor" stroke="none" d="m6 3 15 9-15 9z"/>',check:'<path d="m3 12 6 6L21 5"/>'
};
Object.assign(symbols,{"skill-FU03":"<path d=\"M3 4l7 5m4 6 7 5M3 20l7-5m4-6 7-5M12 7l5 5-5 5-5-5zM2 2v5m20 10v5M2 17v5M22 2v5\"/>","skill-FU04":"<path d=\"M3 3h6v6H3zM6 6l6 6v4a4 4 0 1 0 8 0v-2l-3 2M12 4h8v8m0-8-6 6M4 13v7h6\"/>","skill-FB03":"<path d=\"M3 11l5-5v3h5v4H8v3zM15 4l5-2 3 5-5 3-3-6ZM15 14l5-2 3 5-5 4-3-7ZM3 20h8\"/>","skill-FB04":"<path d=\"M3 4l7-2v7l-4 4 4 2v7l-7-8ZM21 4l-7-2v7l4 4-4 2v7l7-8ZM6 12h12\"/>","skill-FA03":"<path d=\"M12 2Q8 9 5 12a7 7 0 1 0 14 0Q16 9 12 2ZM8 14h8m-4-4v8M3 3v4M1 5h4m14 0h4m-2-2v4\"/>","skill-FA04":"<path d=\"M12 21V9M12 9Q3 10 2 3q9-1 10 6ZM12 9q9 1 10-6-9-1-10 6ZM2 17h7M5.5 13.5v7M15 17h7m-3.5-3.5v7\"/>","skill-FM03":"<path d=\"M3 4l5 4 4-6 4 6 5-4-2 9H5ZM6 16h12M6 20h9m-2-2 2 2-2 2\"/>","skill-FM04":"<path d=\"M5 17 15 4l6-2-2 6L7 19ZM3 13l8 8M2 22l5-5m6 0h9l-3-3m3 3-3 3\"/>","skill-FU05":"<path d=\"M3 4l3 3m6-5v4m9-2-3 3M2 11h4m12 0h4M5 18l3-3m11 3-3-3M12 7l-1 3-3 1 3 1 1 4 1-4 3-1-3-1zM12 19v3\"/>","skill-FB05":"<path d=\"M13 7a7 7 0 1 0 4 4l2-2-4-4zM17 7c2-1-1-4 3-4m0 3 2 1M8 11l3 3-2 1 3 3M13 7l4 4\"/>","skill-FA05":"<path d=\"M3 4l4 5-4 1 6 5-4 1 7 5 7-5-4-1 6-5-4-1 4-5M12 3l-3 7 3 4 3-4-3-7ZM12 14v7\"/>","skill-FM05":"<path d=\"M2 6l4 3 3-5 3 5 4-3-2 8H4L2 6ZM5 17h7m2 3 7-5-4-3M2 21h6\"/>"});
Object.assign(symbols,{"skill-sight":"<path d=\"M2 12Q12 0 22 12Q12 24 2 12ZM15 12a3 3 0 1 1-6 0a3 3 0 1 1 6 0M12 2v3m0 14v3\"/>","skill-succession":"<path d=\"M4 18l8-6 8 6M4 12l8-6 8 6M12 2v3m0 11v6\"/>","skill-resonance":"<path d=\"M12 7l3 5-3 5-3-5ZM6 6q-6 6 0 12M18 6q6 6 0 12M8 9q-3 3 0 6m8-6q3 3 0 6\"/>","skill-mine":"<path d=\"M3 20l3-9 4 6 4-11 4 9 3-2v7ZM2 6h4M4 4v4M18 2h3m-1.5-1.5v3\"/>","skill-root":"<path d=\"M12 12Q3 12 3 3q9 0 9 9ZM12 12q0-9 9-9 0 9-9 9Zm0 0v9m0-6-6 2-3 4m9-6 6 2 3 4M8 20l4-3 4 3\"/>","skill-linked":"<path d=\"M2 3h6M5 3v5M16 3h6m-3 0v5M5 5l14 14M19 5 5 19m-3-3v6h6m8 0h6v-6\"/>","skill-aid":"<path d=\"M10 2h4v3h3v4h-3v3h-4V9H7V5h3ZM2 16l5-2 6 2h5l3-2q1 2-1 4l-7 3H8l-6-2\"/>","skill-lone":"<path d=\"M3 15 6 6l6-4 6 4 3 9-5 6-4-2-4 2ZM7 12l3 1m7-1-3 1m-2 3v2\"/>","skill-charge":"<path d=\"M2 10h5L4 6l10 6-10 6 3-4H2M12 3l4 5 5-2-2 6 2 6-5-2-4 5\"/>","skill-plunder":"<path d=\"M4 10a8 7 0 1 1 16 0l-1 5-3 1v5H8v-5l-3-1ZM8 10l2 2m6-2-2 2m-4 6v3m4-3v3\"/>","skill-screen":"<path d=\"M2 17v-4a10 10 0 1 1 20 0v4M5 17v-4a7 7 0 1 1 14 0v4M2 20h20m-10-9v5m-3-2.5h6\"/>","skill-rage":"<path d=\"M5 17a8 8 0 1 1 13 0M2 13l3 4 4-3M14 6 9 13h4l-3 9 7-11h-5z\"/>","skill-shell":"<path d=\"M4 4h14l3 4-3 4H4l-2-4ZM4 12l-2 4 3 4h13l3-4-3-4M7 8h1m7 8h1\"/>","skill-medic":"<path d=\"M3 8h18v13H3ZM8 8V4h8v4M12 11v7m-3.5-3.5h7\"/>","skill-drill":"<path d=\"M3 2h18v5H3ZM6 7l6 11 6-11M7 11l10-2M3 16l4 5h2m6 0h2l4-5\"/>","skill-suppression":"<path d=\"M4 3h16M5 7v5l7 5 7-5V7l-7 5ZM4 21h16\"/>","skill-cooperation":"<path d=\"M10 7l2-2a5 5 0 0 1 7 7l-3 3M8 9l-3 3a5 5 0 1 0 7 7l2-2M8 16l8-8\"/>","skill-sacrifice":"<path d=\"M12 2 3 5v6q0 7 9 11 9-4 9-11V5ZM12 7v10M8 11h8\"/>","skill-pursuit":"<path d=\"M3 17l7-7-4-4h12v12l-4-4-7 7M2 11l3-3M14 22l4-4\"/>","skill-splash":"<path d=\"M12 5v14M5 12h14M4 4l4 4M16 16l4 4M4 20l4-4M16 8l4-4M9 2h6M9 22h6\"/>","skill-brace":"<path d=\"M4 3 2 12l2 9M10 3l-2 9 2 9M22 12H13m4-4-4 4 4 4\"/>","skill-cargo":"<path d=\"M3 7l9-5 9 5v10l-9 5-9-5ZM3 7l9 5 9-5M12 12v10M7 5l9 5v4\"/>","skill-finish":"<path d=\"M2 9V3h6m8 0h6v6M2 15v6h6m8 0h6v-6M14 6l-5 7h5l-4 5\"/>","skill-workshop":"<path d=\"M14 4a6 6 0 0 0-6 8L2 18l4 4 6-6a6 6 0 0 0 8-7l-4 4-4-4 4-5Z\"/>","skill-C01":"<path d=\"M3 16l8-8-2-2 4-4 9 9-4 4-2-2-8 8ZM4 4l2 2m-4 4h3m13 8 3 3\"/>","skill-C03":"<path d=\"M3 5l7 7-7 7m9-14 7 7-7 7M2 12h3\"/>","skill-C04":"<path d=\"M2 12h14l-6-6m6 6-6 6M21 3v18M2 8h3M2 16h3\"/>","skill-C05":"<path d=\"M7 10V7a5 5 0 1 1 10 0v3M4 10h16v12H4ZM12 14v4\"/>","skill-C07":"<path d=\"M12 2 3 6v6q1 6 9 10 8-4 9-10V6ZM12 6 7 8v4q1 3 5 6 4-3 5-6V8Z\"/>","skill-C08":"<path d=\"M11 2q6 4 5 10l4-4q5 12-8 14Q0 21 5 8l4 4q4-4 2-10ZM12 15l-3 5m3-5 3 5\"/>","skill-C09":"<path d=\"M2 14 13 3M5 20 21 4M13 21l9-9\"/>","skill-FU01":"<path d=\"M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M2 12h6m8 0h6M12 2v6m0 8v6m0-10h.1\"/>","skill-FU02":"<path d=\"M2 10l10-7 10 7M5 13l7-5 7 5M5 17v4m7-8v8m7-4v4\"/>","skill-FB01":"<path d=\"M13 2v3m3 3a3 3 0 1 1-6 0 3 3 0 1 1 6 0m-3 3v4a6 6 0 1 1-12 0v-3l5 4M19 3h3m-1 4h2\"/>","skill-FB02":"<path d=\"M15 14a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM11 7l3-3 3 3-3 3M16 5l3-3m0 6 3 2M5 15l3-4v6l3-4\"/>","skill-FA01":"<path d=\"M12 21V9M12 14Q2 14 2 4q10 0 10 10Zm0-4q1-8 10-8-1 8-10 8ZM6 21h12m0-8v6m-3-3h6\"/>","skill-FA02":"<path d=\"M2 21h20M5 21 3 7l5 6 4-11 4 11 5-6-2 14M8 21l4-6 4 6\"/>","skill-SU01":"<path d=\"M7 4a6 6 0 0 1 10 0M12 5l-2 10h4ZM5 10l-3 6m17-6 3 6M2 21l4-3h12l4 3\"/>","skill-SU02":"<path d=\"M3 12 12 3l9 9m-3-3v12H6V9m6 2v7m-3-3h6\"/>","skill-SB01":"<path d=\"M4 19a10 10 0 1 1 16 0M12 6v2M5 10l2 1m10 0 2-1M12 16l6-7M3 20h18\"/>","skill-SB02":"<path d=\"M3 18a9 6 0 0 1 18 0ZM2 21h20M12 2v6M2 6l4 4m16-4-4 4M9 16h6\"/>","skill-SA01":"<path d=\"M12 2Q4 12 4 15a8 7 0 0 0 16 0Q20 12 12 2ZM8 15h8m-4 0 3-3m-3 3 3 3\"/>","skill-SA02":"<path d=\"M3 8h17l-5-5m5 5-5 5M21 16H4l5 5m-5-5 5-5\"/>","skill-FM01":"<path d=\"M5 22V3l14 2v10l-14-3M2 22h7M12 6l-2 3 3 2 2-3Z\"/>","skill-FM02":"<path d=\"M4 20 17 7M2 16l6 6M12 7l10-5-5 10-6 1ZM2 9l5-5m8 18 5-5\"/>","skill-SM01":"<path d=\"M14 5 10 3 3 6v5q0 6 7 10 6-3 7-9M7 17 21 3m-6 1 6-1-1 6M7 11l6 6\"/>","skill-SM02":"<path d=\"M2 18h20l-3-4v-4a7 7 0 0 0-14 0v4ZM10 21h4M12 1v2M2 4l-1 3m21-3 1 3\"/>","skill-union":"<path d=\"M12 2l2 3v4l8 5v3l-8-3v4l2 2v2l-4-1-4 1v-2l2-2v-4l-8 3v-3l8-5V5Z\"/>","skill-black_comet":"<path d=\"M3 9h18v10l-9 3-9-3ZM3 9l14-7 2 3-8 4M9 13l6 5m0-5-6 5\"/>","skill-astra":"<path d=\"M5 12a8 8 0 1 0 3-6L3 10M3 4v6h6M13 8l3 5-3 4-3-4Z\"/>","skill-monarch":"<path d=\"M12 2l8 5v10l-8 5-8-5V7ZM8 15l4-7 4 7M8 19l4-7 4 7\"/>"});
symbols['skill-ricochet']='<path d="M2 15C3 2 19 2 21 15m-5-3 5 3 1-5M8 20v-7h7v7z"/>';
// The large stroke encodes the effect, the secondary mark the footprint.
for(const {rule:s} of SeasonActives.entries.values()){
  if(!s.owner)continue;
  const form={
    self:'M7 8a5 5 0 1 0 10 0a5 5 0 1 0-10 0',
    guard:'M3 9V4l9-2 9 2v5',squad:'M2 7V2h5m10 0h5v5M2 17v5h5m10 0h5v-5',
    patient:'M10 4h4m-2-2v4',duo:'M3 5h4M5 3v4m12-2h4m-2-2v4',lead:'M3 8l4-5 4 5',battery:'M18 2l-3 4h5l-3 4',
    pair:'M2 16l5 5m-5-9 9 9',single:'M2 7V2h5m10 20h5v-5',weak:'M2 5l3 4 3-4',charged:'M2 8l4-6 1 5 3-3',
    sweep:'M3 16Q12 26 21 16',cone:'M2 8l10-6 10 6',far:'M14 2h8v8m-5-3 5-5',
    line:'M2 20L20 2',blast:'M3 8V3h5m8 0h5v5M3 16v5h5m8 0h5v-5',
    chain:'M2 17l4 4 4-4 4 4 6-6',rim:'M2 8Q12-4 22 8',cargo:'M2 4l4-2 4 2-4 3z',convoy:'M2 15l4 3v4l-4-3zm5 3 4-3v4l-4 3z'
  }[s.shape];
  const frame={U:'M4 22h6',B:'M3 22l3-3 3 3',A:'M2 22q1-5 7-4-2 5-7 4',M:'M3 18l3 4 3-4'}[s.owner[0]];
  const inner=s.actions.includes('join')?'M15 3h6m-3 3 3-3-3-2':s.actions.includes('finish')?'M18 3l4 5m0-5-4 5':s.actions.includes('spin')?'M16 15q7-1 5 6':s.actions.includes('strip')?'M17 2l-4 4':s.actions.includes('retreat')?'M3 9l3-3m-3 3 3 3':
    s.actions.includes('bind')?'M17 18h5m-5 3h5':s.actions.includes('clean')?'M20 15v6m-3-3h6':
    s.actions.some(a=>/^k\d/.test(a))?'M16 18l4-3-2 5 4-2':'';
  symbols[s.icon]='<g transform="translate(3 3) scale(.75)">'+symbols[s.baseIcon]+'</g><path d="'+form+frame+inner+'"/>';
}

symbols.pursue786='<path d="M2 7l5 5-5 5m6-10 5 5-5 5M14 4a8 8 0 1 1 0 16M19 12h3m-6-2v4"/>';
function icon(key){return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${symbols[key]}</svg>`}
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
const tokenBase='./territos/v17/tokens/';
const tokenUrl=(u,back=false)=>tokenBase+(back?FactionRegistry.get(u.faction).visuals.back:u.id+'.webp')+'?v='+(u.id[0]==='M'?1423:1419);

const pane=$('menuPanel');
function toggleAudio(){mute=!mute;sound=!mute;save();syncSoundPreference();renderMenu()}
$('mainAudio').onclick=()=>{FieldMusic.toggle();renderMenu()};
$('menuShop').onclick=()=>showMenu('shop');
$('homeLink').onclick=()=>showMenu('home');
const formationSwitch = $('formationSwitch');
const squadNames=['알파','베타','오메가'],squadCodes=['A','B','C'];
// Formation is a read-only projection of the live roster. Only the four
// highlighted follow-ups have additional combat rules, resolved at cast time.
const FormationTactics=(()=>{
  const themes={
    union:[['십자 화망','PU09','PU10','제어','수호','지원'],['엄호 전진','PU01','PU08','돌격','화력','지원']],
    black_comet:[['갈고리 매복','PB13','PB10','지원','돌격','수호'],['수송대 습격','PB02','PB06','제어','화력','지원']],
    astra:[['순환 회복','PA17','PA18','수호','저격','제어'],['광맥 봉쇄','PA13','PA10','수호','저격','지원']],
    monarch:[['선봉 교대','PM05','PM19','수호','화력','제어'],['외곽 봉쇄','PM16','PM12','수호','지원','돌격']]
  };
  const sequences=[
    ['PU09','PU10','십자 화망','표식이 남은 적에게 십자 탄막을 집중'],
    ['PU01','PU08','엄호 전진','방패 뒤에서 장창으로 적을 묶기'],
    ['PU05','PU10','파쇄 사격','기절시킨 적에게 십자 탄막으로 추가 피해'],
    ['PB13','PB10','갈고리 매복','당겨온 적을 가까이서 산탄으로 타격'],
    ['PB02','PB06','수송대 습격','화물을 공격하고 호위병을 끝가위로 마무리'],
    ['PB16','PB06','틈새 절단','약점을 드러낸 적의 체력이 낮을 때 마무리'],
    ['PA17','PA18','순환 회복','광역 정화 후 부상자 둘을 수피로 보호'],
    ['PA13','PA10','광맥 봉쇄','뿌리에 묶인 적 무리에 심재 포격'],
    ['PA10','PA16','잔광 포착','포격으로 표식을 찍고 두 적을 추적'],
    ['PM05','PM19','선봉 교대','먼저 들어간 기사에게 수리와 에너지 공급'],
    ['PM16','PM12','외곽 봉쇄','바깥쪽 적을 묶고 조준환 사격'],
    ['PM15','PM08','전열 분리','적을 밀어낸 뒤 고립된 제른으로 결투'],
    ['수호','저격','방패 너머','수호병 뒤에서 적 후열 저격'],
    ['수호','지원','인접 지원','액션 종료까지 수호병 곁에 지원병 배치'],
    ['제어','화력','집중 사격','이동이 제한된 적에게 화력 집중']
  ];
  const skills=u=>FieldAbilities.activeList(u).filter(s=>s.id!=='C09'&&(!globalThis.CoriumEnergy||s.id===CoriumEnergy.skill(u)));
  const action=(u,key)=>skills(u).find(s=>s.id===key)?.name||key;
  const fits=(u,key)=>u.role===key||skills(u).some(s=>s.id===key);
  const followUps={'PU09/PU10':'표식 사격','PB13/PB10':'근접 산탄','PA17/PA18':'정화 후 보호','PM05/PM19':'돌파 후 수리'};
  const coverage={
    '기동':u=>u.mov>=4||skills(u).some(s=>s.actions?.some(a=>['dash','retreat','join'].includes(a))),
    '원거리':u=>u.rng>=2,
    '제어':u=>u.role==='제어'||skills(u).some(s=>s.actions?.some(a=>/^(bind|push|pull|k[0-9])/.test(a))),
    '보호':u=>['지원','수호'].includes(u.role)||skills(u).some(s=>s.actions?.some(a=>/^[scr][0-9]/.test(a)))
  };
  function combos(units){
    const result=[];
    for(const [key,second,title,tip] of sequences){
      for(const a of units){
        if(!fits(a,key))continue;
        const b=units.find(u=>u.id!==a.id&&fits(u,second));
        if(!b)continue;
        const extra=followUps[key+'/'+second]||'';
        result.push({a,b,title,tip,extra,first:action(a,key),second:action(b,second)});break;
      }
    }
    return result.sort((a,b)=>Number(!!b.extra)-Number(!!a.extra));
  }
  function analyze(ids){
    const units=ids.map(unitById),pairs=[];
    for(const [i,a] of units.entries())for(const b of units.slice(i+1)){
      const cost=Math.min(a.cost,b.cost);
      const rest=units.filter(u=>u!==a&&u!==b);
      // Opening redraw replaces both cards with two from the other three.
      let redrawReady=0,redrawPairs=0;
      for(const [j,x] of rest.entries())for(const y of rest.slice(j+1)){
        redrawPairs++;
        if(Math.min(x.cost,y.cost)<=CFG.openingCorium)redrawReady++;
      }
      pairs.push({a,b,cost,gap:Math.max(0,cost-CFG.openingCorium),redrawReady,redrawPairs});
    }
    pairs.sort((a,b)=>a.cost-b.cost);
    const ready=pairs.filter(p=>!p.gap).length;
    const ranged=units.filter(u=>u.rng>1).length,swift=units.filter(u=>u.mov>=4).length;
    const close=units.length-ranged,reach=Math.max(0,...units.map(u=>u.rng));
    const guard=units.some(u=>u.role==='수호'),aid=units.some(u=>u.role==='지원');
    const links=combos(units);
    const counts=Object.fromEntries(Object.entries(coverage).map(([k,test])=>[k,units.filter(test).length]));
    const strength=links.find(v=>v.extra)?.extra||(guard&&aid?'수호·지원 전선':swift>=2?'광산 선점':reach===3?'후열 저격':close&&ranged?'근접·원거리 엄호':close?'근접 압박':'원거리 화망');
    const weakness=!ranged?'원거리 부재 · 엄폐물로 접근':
      !counts.보호?'보호 수단 부족 · 조기 철수':
      !counts.기동?'낮은 기동성 · 근처 광산 사수':
      !counts.제어?'제어 부재 · 퇴로 선점':
      !ready&&pairs.length?'첫 출격에 ◆'+pairs[0].gap+' 부족':
      !guard?'수호 부재 · 집중 공격 주의':'분산 시 고립 주의';
    return {units,pairs,ready,ranged,swift,reach,links,counts,strength:units.length?strength:'',weakness:units.length?weakness:''};
  }
  function differences(before,after){
    const fresh=(a,b)=>a.links.filter(l=>!b.links.some(x=>x.title===l.title));
    return {gained:fresh(after,before),lost:fresh(before,after)};
  }
  // Complete a real two-cast link while leaving the captain and any
  // existing cast holder in place. Never save the proposed seats here.
  function complete(ids,team,owned){
    if(!valid(ids,team))return null;
    const keys=themes[team][0].slice(1,3);
    const pair=keys.map(k=>{
      const here=ids.find(id=>fits(unitById(id),k));
      if(here)return here;
      return FactionRegistry.roster(team).filter(u=>fits(u,k))
        .sort((a,b)=>Number(owned.includes(b.id))-Number(owned.includes(a.id))||a.cost-b.cost)[0].id;
    });
    const missing=pair.filter(id=>!ids.includes(id));
    if(!missing.length)return null;
    const base=analyze(ids),options=[];
    function fill(list,n){
      if(n<missing.length){
        for(let i=1;i<list.length;i++){
          if(pair.includes(list[i]))continue;
          const next=list.slice();next[i]=missing[n];fill(next,n+1);
        }
        return;
      }
      const after=analyze(list);
      const gaps=Object.keys(coverage).filter(k=>base.counts[k]&&!after.counts[k]).length;
      options.push({ids:list,gaps,lost:differences(base,after).lost.length,ready:after.ready});
    }
    fill(ids,0);
    return options.sort((a,b)=>a.gaps-b.gaps||a.lost-b.lost||b.ready-a.ready)[0];
  }
  // Do not change captain or mutate a preset when exploring a missing role.
  function reinforce(ids,team,owned,need){
    if(!Object.hasOwn(coverage,need)||!ids.length)return null;
    const base=analyze(ids),available=FactionRegistry.roster(team).filter(u=>!ids.includes(u.id)&&coverage[need](u));
    const options=[];
    for(const u of available){
      const start=ids.length<DECK_SIZE?ids.length:1;
      for(let seat=start;seat<=Math.min(ids.length,DECK_SIZE-1);seat++){
        const copy=ids.slice();copy[seat]=u.id;
        const next=analyze(copy);
        if(next.counts[need]<=base.counts[need])continue;
        const {gained,lost}=differences(base,next);
        const count=links=>links.reduce((n,l)=>n+(l.extra?4:1),0);
        const gaps=Object.keys(coverage).filter(k=>base.counts[k]&&!next.counts[k]).length;
        options.push({seat,id:u.id,owned:owned.includes(u.id),gaps,delta:count(gained)-count(lost),ready:next.ready,cost:u.cost});
      }
    }
    return options.sort((a,b)=>Number(b.owned)-Number(a.owned)||a.gaps-b.gaps||b.delta-a.delta||b.ready-a.ready||a.cost-b.cost)[0]||null;
  }
  function suggestions(team,owned){
    const roster=FactionRegistry.roster(team);
    return themes[team].map(([name,...slots])=>{
      const chosen=[];
      for(const key of slots){
        const list=roster.filter(u=>!chosen.includes(u)&&fits(u,key));
        const score=u=>owned.includes(u.id)?0:1;
        const first=list.sort((a,b)=>score(a)-score(b)||a.cost-b.cost)[0];
        if(first)chosen.push(first);
      }
      // The first two seats are the theme's combo. Fill a missing role
      // with an owned reserve when possible, without forgoing either core.
      const ids=chosen.map(u=>u.id);
      for(const id of [...owned,...roster.map(u=>u.id)])if(!ids.includes(id)&&ids.length<DECK_SIZE)ids.push(id);
      const filled=ids.map(id=>owned.includes(id)?id:null);
      for(let i=0;i<filled.length;i++){
        if(filled[i])continue;
        const alternatives=roster.filter(u=>owned.includes(u.id)&&!filled.includes(u.id));
        const role=unitById(ids[i]).role;
        alternatives.sort((a,b)=>Number(b.role===role)-Number(a.role===role)||a.cost-b.cost);
        filled[i]=alternatives[0]?.id;
      }
      return {name,ids,filled:filled.every(Boolean)?filled:null,extra:followUps[slots[0]+'/'+slots[1]]};
    });
  }
  // Only the roster and seat order travel. No player names, progression
  // or unlock data enter the code. Reject duplicates and foreign IDs.
  function valid(ids,team){
    return Array.isArray(ids)&&ids.length===DECK_SIZE&&new Set(ids).size===DECK_SIZE&&
      ids.every(id=>FactionRegistry.roster(team).some(u=>u.id===id));
  }
  function encode(ids,team){
    return valid(ids,team)?'CR1-'+ids[0][0]+ids.map(id=>id.slice(1)).join(''):'';
  }
  function decode(code){
    const m=typeof code==='string'&&/^CR1-([UBAM])((?:[0-9]{2})+)$/.exec(code.trim().toUpperCase());
    if(!m||m[2].length!==DECK_SIZE*2)return null;
    const ids=m[2].match(/../g).map(s=>m[1]+s);
    const team=FactionRegistry.active().find(f=>valid(ids,f.id))?.id;
    return team?{team,ids}:null;
  }
  return {analyze,differences,reinforce,complete,suggestions,skills,encode,decode,valid};
})();

const Hangar=(()=>{
function previewSeat290(ids,outgoing,incoming) {
  // A drag from the reserve never changes the captain. The existing captain
  // picker and deliberate selections inside the compare dialog remain valid.
  const seat=ids.indexOf(outgoing);
  return seat>0&&incoming&&!ids.includes(incoming)?seat:-1;
}
function reserveDrag290(button,roster,preview) {
  let suppress=false;
  button.classList.add('reserveGrip');
  button.setAttribute('aria-description','탭해 비교 · 탑승석으로 끌어 교체 미리 보기');
  button.addEventListener('click',e=>{
    if(!suppress||e.detail===0)return;
    e.preventDefault();e.stopImmediatePropagation();suppress=false;
  },true);
  button.addEventListener('pointerdown',event=>{
    if(!event.isPrimary||event.button!==0||button.disabled||!button.setPointerCapture)return;
    suppress=false;
    const {pointerId,clientX:x,clientY:y}=event,from=button.dataset.pick;
    const original=roster.slice();
    const grid=pane.querySelector('.boardedGrid');
    let target=null,dragging=false;
    const abort=new AbortController(),options={signal:abort.signal};
    const valid=()=>button.isConnected&&grid.isConnected&&original.join('|')===deck.join('|')&&
      !LandscapeGate.blocked()&&!document.hidden&&!document.querySelector('dialog[open]');
    function move(e){
      if(e.pointerId!==pointerId)return;
      if(!valid())return cancel();
      if(!dragging&&Math.hypot(e.clientX-x,e.clientY-y)<7)return;
      dragging=suppress=true;
      button.classList.add('lifting');
      grid.classList.add('pickingSeat');
      const tile=document.elementFromPoint(e.clientX,e.clientY)?.closest('.crewTile.aboard');
      const next=tile&&grid.contains(tile)&&!tile.classList.contains('captainSeat')?tile:null;
      if(next!==target){
        target?.classList.remove('dropSeat');
        target=next;target?.classList.add('dropSeat');
      }
    }
    function cancel(){
      abort.abort();
      button.classList.remove('lifting');
      grid.classList.remove('pickingSeat');
      target?.classList.remove('dropSeat');
      if(button.hasPointerCapture(pointerId))button.releasePointerCapture(pointerId);
    }
    function end(e){
      if(e.pointerId!==pointerId)return;
      if(dragging)move(e);
      const to=target?.querySelector('[data-unit]')?.dataset.unit;
      const seat=previewSeat290(original,to,from);
      const allowed=dragging&&!abort.signal.aborted&&valid()&&seat>0;
      cancel();
      if(allowed)preview(from,seat);
    }
    button.setPointerCapture(pointerId);
    // A detached control loses capture at document level. Finish cleanup
    // there too if changing a preset replaced the bench under a finger.
    window.addEventListener('pointermove',move,options);
    window.addEventListener('pointerup',end,options);
    button.addEventListener('lostpointercapture',cancel,options);
    window.addEventListener('pointercancel',cancel,options);
    window.addEventListener('blur',cancel,options);
    window.addEventListener('resize',cancel,options);
    document.addEventListener('visibilitychange',cancel,options);
  });
}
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
      reserveDrag290(b,deck,(id,index)=>open('swap',id,index));
    }
  }
  function open(tab,incoming=null,dropSeat=null){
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
    if(Number.isInteger(dropSeat)&&dropSeat>0&&dropSeat<baseline.length)seat=dropSeat;
    let work=baseline.slice(),busy=false,notice='',entry='',filter='',mineOnly=false;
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
      return `<section><h3>첫 손패 출격 가능 <strong>${ready} / ${pairs.length}</strong><small>시작 ◆${CFG.openingCorium} · 교환 전</small></h3>
        <div class="fgPairs">${pairs.map(({a,b,cost,gap},i)=>`<button data-pair="${i}" ${gap?'':'data-ready'}>
          <span>${a.name} · ${b.name}</span><b>최소 ◆${cost}</b><small>${gap?'−'+gap:'가능'}</small></button>`).join('')}</div></section>`;
    }
    function automatic(u){
      const s=u&&skills(u)[0];
      if(!s)return '';
      const condition=SkillCatalog.conditions?.[s.effect];
      const text=[s.brief||s.description,globalThis.CoriumEnergy?.detail(s.id),condition,SkillCatalog.trigger?.(s)].filter(Boolean).join(' · ');
      return '<p class="fgAuto"><b>'+s.name+'</b> · '+(s.owner?'고유':'공통')+' · 에너지 100에 발동<br>'+text+'</p>';
    }
    function comparison(){
      const out=work[seat],to=candidate;
      if(!to)return `<h3>${out?name(out)+' 교체':'대원 추가'}</h3>
        ${automatic(out&&unitById(out))}<p>탑승석과 후보를 선택하세요</p>
        <p>미보유 대원은 비교만 가능</p>${seat===0?leadTip(out):''}`;
      const rarity=id=>owned().includes(id)?EliteGrowth.status(profile,id).rarity:'미보유';
      const a=out&&unitById(out),b=unitById(to),base=analyze(work),next=analyze(preview());
      const actions=u=>u?skills(u)[0]?.name:'';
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
      return `<div class="fgControls"><strong>기본 능력치</strong>
        ${want?`<button data-wish="${to}" aria-pressed="${wanted}">${wanted?'★ 찜 해제':'☆ 찜하기'}</button>`:''}
        ${out?'<button data-undo>교체 취소</button>':''}</div>
        <p>${a?`${a.name} · ${rarity(out)} · ${actions(a)} → `:''}<b>${b.name} · ${rarity(to)}</b></p>
        <div class="fgShifts">${shifts}</div>
        
        <div class="fgStats">${[['체력','hp'],['공격','atk'],['방어','defense'],['이동','mov'],['사거리','rng'],['비용','cost']].map(x=>stat(...x)).join('')}</div>
        ${diff(gained,true)}${diff(lost,false)}
        ${automatic(b)}
        ${next.units.length===DECK_SIZE&&base.units.length===DECK_SIZE?`<p>첫 손패 출격 가능　${base.ready} → <b>${next.ready} / ${next.pairs.length}</b></p>`:''}
        ${seat===0?leadTip(to):''}`;
    }
    function swap(){
      const roles=[...new Set(sorted.map(u=>u.role))],effects=[...new Set(sorted.flatMap(tags))];
      const options=opts=>opts.map(r=>`<option ${r===filter?'selected':''}>${r}</option>`).join('');
      const opts=sorted.filter(u=>!work.includes(u.id)&&(!filter||u.role===filter||tags(u).includes(filter.slice(1))&&filter.startsWith('#'))&&(!mineOnly||owned().includes(u.id)));
      return `<section class="fgSwap"><div><div class="fgControls"><select aria-label="병과와 전술 태그" data-role>
        <option value="">병과·태그 전체</option><optgroup label="병과">${options(roles)}</optgroup>
        <optgroup label="고유 스킬">${options(effects.map(t=>'#'+t))}</optgroup></select>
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
      message(notice||(tab==='hand'&&ids.length===DECK_SIZE?'손패 선택 · 무료 교환 결과':summary));notice='';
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
        const now=p.gap?'◆'+p.gap+' 부족':'출격 가능';
        return message(now+' · 두 장 교환 후 출격 가능 '+p.redrawReady+'/'+p.redrawPairs);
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

const formationPicker = $('formationPicker');
function closeFormation(restoreFocus = false) {
  if (formationPicker.hidden) return;
  uiSound('close');
  formationPicker.hidden = true;
  formationSwitch.setAttribute('aria-expanded', 'false');
  if (restoreFocus) formationSwitch.focus();
}
formationSwitch.onclick = () => {
  if (!formationPicker.hidden) return closeFormation(true);
  formationPicker.innerHTML = '<h2>스쿼드</h2>' + FactionRegistry.active().map(p=>[p.id,p]).map(([faction, info]) => {
    const options = [1, 2, 3].map(slot => {
      const members = presetDeck(faction, slot);
      const current = faction === prefFaction && slot === activePreset;
      const label=Hangar.label(faction,slot);
      const count = members ? members.length + '/' + DECK_SIZE : '미설정';
      return `<button type="button" data-formation="${faction}" data-slot="${slot}" aria-label="${info.n} ${label} 스쿼드, ${count}" aria-pressed="${current}" ${members ? '' : 'disabled'}><strong title="${label}">${label}</strong><small>${count}</small></button>`;
    }).join('');
    return `<div class="formationRow"><span>${info.n}</span>${options}</div>`;
  }).join('');
  uiSound('open');
  formationPicker.hidden = false;
  formationSwitch.setAttribute('aria-expanded', 'true');
  formationPicker.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
};
formationPicker.onclick = event => {
  const button = event.target.closest('button[data-formation]');
  if (!button || button.disabled) return;
  closeFormation(true);
  selectPreset(Number(button.dataset.slot), button.dataset.formation);
  uiSound('confirm');
};
document.addEventListener('pointerdown', event => {
  if (!formationPicker.hidden && !event.target.closest('.quickFormation')) closeFormation();
});
document.addEventListener('focusin', event => {
  if (!formationPicker.hidden && !event.target.closest('.quickFormation')) closeFormation();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !formationPicker.hidden) closeFormation(true);
});
const recentMenu290=new WeakMap();
function homeScreen(){
  pane.innerHTML=`<section class="heroWords"><div class="homeCopy"><div class="seasonKicker"><span></span> SEASON &nbsp;01 <i></i> FIRST CONTACT</div><h1>TERRITOS<span>테리토스 원정</span></h1><p>하나의 광맥, 네 세력의 전쟁</p></div><div class="homeActions"><button class="primary launchMain" id="homeStart">${icon('play')}${Expedition.nav[0][2]}<i class="endSlashes"></i></button><div class="homeLinks" role="group" aria-label="바로 가기">${Expedition.nav.slice(1).map(([page,,label,,symbol])=>`<button data-page="${page}">${icon(symbol)}${label}</button>`).join('')}</div></div></section>`;
  $('homeStart').onclick=()=>showMenu('stages');
  for(const b of pane.querySelectorAll('.homeLinks [data-page]')){
    if(b.dataset.page!==recentMenu290.get(profileData))continue;
    b.dataset.recent='';b.setAttribute('aria-description','최근 메뉴');
  }
  pane.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>showMenu(b.dataset.page));
}
const quickFormation=formationSwitch.closest('.quickFormation');
function stageControls(open){
  closeFormation();
  const actions=$('opsActions');actions.hidden=!open;
  if(!open){
    $('homeFooter').insertBefore(quickFormation,$('homeFooter').querySelector('.version'));
    actions.replaceChildren();return;
  }
  actions.replaceChildren(quickFormation);
  const launch=document.createElement('button');launch.className='primary';launch.id='go';launch.disabled=!canLaunch();
  launch.innerHTML=icon('deploy')+'작전 출격';actions.append(launch);
  launch.onclick=launchCampaign;
}
// All four rules share a grid cell. The tallest sets the space at this
// viewport, so the stage controls stay in place even after text wraps.
function regionBrief(zone){
  return `<p class="storySmall regionBrief">${SECTORS.map(s=>
    `<span${s.terrain===zone.terrain?'':' aria-hidden="true"'}>${descriptionLines(s.rule)}</span>`
  ).join('')}</p>`;
}
// Inserted in the BETA menu at build time. Sessions keep the last campaign
// selection even when the player takes a detour to a repeatable AI battle.
let arenaOpen=false,arenaRegion=null,joiningAI=false,lastTactic=-1;
const selectedArenaRegion=()=>arenaRegion??Math.floor((stage-1)/5);
const accessStage=n=>profileData.master||CampaignRewards.allowed(profileData,prefFaction,n);
const completedStage=n=>CampaignRewards.done(profileData,prefFaction,n);
const levelState=()=>CampaignRewards.level(profileData.rewardBook.xp);
function showLevel(){
  const {lv,amount,cost}=levelState(),bar=$('commanderBar');
  $('commanderLv').textContent='Lv. '+lv;
  $('commanderXP').textContent=amount+' / '+cost+' XP';
  bar.max=cost;
  bar.value=amount;
  bar.setAttribute('aria-valuetext',amount+' / '+cost+' XP');
  $('commanderProgress').title='다음 레벨 보상 '+CampaignRewards.bonus(lv+1)+' 골드';
}
// Campaign rosters are independent of the recruit and reward tables. Entry
// zero is the captain, never a guaranteed draw. Each menu uses the same
// opponent and five cards as its battle, including repeat attempts.
const CampaignMissions=(()=>{
  // Columns are regional STAGE 1–5, rows in campaign region order.
  const squads={
    union:[
      'U01 U06 U10 U16 U17','U06 U08 U11 U16 U17','U10 U01 U13 U18 U20','U08 U07 U09 U14 U17','U02 U05 U08 U10 U16',
      'U04 U05 U07 U16 U20','U07 U01 U03 U11 U15','U12 U02 U11 U16 U17','U05 U11 U13 U15 U18','U13 U03 U07 U09 U16',
      'U17 U01 U04 U15 U16','U16 U06 U07 U08 U17','U09 U01 U03 U06 U16','U11 U06 U14 U17 U19','U14 U03 U05 U09 U20',
      'U19 U04 U11 U14 U17','U18 U06 U13 U16 U19','U15 U02 U12 U13 U17','U20 U01 U10 U12 U15','U03 U02 U06 U10 U17',
    ],
    black_comet:[
      'B01 B06 B12 B15 B20','B06 B04 B07 B11 B14','B03 B01 B11 B15 B20','B15 B01 B05 B09 B20','B07 B04 B08 B12 B19',
      'B04 B02 B14 B19 B20','B05 B12 B13 B17 B20','B09 B04 B05 B13 B15','B10 B03 B06 B14 B18','B12 B01 B08 B09 B14',
      'B17 B03 B11 B16 B19','B16 B05 B10 B11 B19','B11 B02 B04 B09 B16','B18 B07 B11 B13 B17','B08 B01 B09 B10 B13',
      'B20 B04 B05 B13 B14','B13 B03 B10 B12 B17','B14 B03 B04 B06 B09','B19 B04 B06 B09 B20','B02 B04 B11 B14 B18',
    ],
    astra:[
      'A02 A07 A11 A15 A17','A07 A06 A11 A13 A14','A11 A02 A06 A18 A19','A15 A04 A05 A09 A14','A01 A03 A07 A10 A16',
      'A04 A11 A13 A17 A20','A05 A06 A08 A11 A20','A09 A01 A08 A13 A18','A06 A07 A11 A14 A15','A03 A05 A09 A13 A15',
      'A17 A05 A07 A16 A18','A16 A01 A07 A10 A18','A12 A02 A04 A06 A11','A14 A02 A07 A08 A10','A13 A07 A12 A15 A19',
      'A19 A01 A07 A11 A16','A08 A02 A05 A10 A13','A10 A07 A12 A13 A18','A18 A01 A09 A13 A14','A20 A03 A07 A10 A13',
    ],
    monarch:[
      'M02 M06 M13 M16 M20','M06 M02 M04 M13 M18','M13 M03 M05 M18 M19','M16 M04 M05 M12 M15','M07 M03 M09 M13 M19',
      'M04 M02 M08 M17 M19','M05 M10 M13 M15 M17','M12 M03 M07 M11 M16','M08 M07 M13 M15 M18','M03 M01 M07 M11 M12',
      'M19 M01 M08 M16 M20','M17 M03 M09 M13 M16','M14 M04 M11 M12 M15','M10 M13 M14 M17 M19','M09 M01 M10 M12 M15',
      'M20 M01 M08 M10 M19','M01 M07 M09 M13 M17','M15 M06 M09 M12 M20','M18 M01 M12 M15 M19','M11 M03 M13 M14 M17',
    ],
  };
  // A side objective records this sortie only. It never gates a win, payout,
  // first-clear record, equipment drop or access to the following mission.
  const objectives=[
    ['첫 수송선','중앙 입고 60','중앙 대형 광산에서 코리움 60을 운반하세요','캐리어에서 1번 광산 경로를 켜고 채굴 칸 옆에 엘리트를 세우세요',60,s=>s.richDeposits[0]],
    ['호송 작전','경계 타격 3회','경계로 적에게 3회 피해를 주세요','6라운드부터 짐을 실은 아군 곁에서 경계하세요. 9라운드부터 중앙이 비면 적이 캐리어를 노릴 수 있어요',3,(_,m)=>m.guard],
    ['두 갈래 전선','전방 집결 2기','아군 엘리트 2기가 함께 기지 밖에서 액션을 마치세요','중앙 광산의 두 채굴 칸을 나눠 지키고 기지로 돌아갈 길을 남겨 두세요',2,(_,m)=>m.front],
    ['사선 돌파','적 선체 피해 120','적 캐리어에 피해 120을 누적하세요','저격수와 같은 줄을 벗어나 적 정박지에 진입한 뒤 선체를 공격하세요',120,s=>s.carrierMaxHP-s.carrierHP[1]],
    ['마지막 부두','선체 600 이상','전투가 끝날 때 아군 캐리어 체력을 600 이상 남기세요','7라운드부터 기습에 대비하세요. 적이 선체에 붙기 전에 기지 앞에서 길을 막으세요',600,s=>s.carrierHP[0]],

    ['낙석 지대','암석 1개 파괴','아군이 암석 1개를 직접 파괴하세요','3라운드마다 낙석이 생깁니다. 암석을 한 번 공격해 수송로를 여세요',1,(_,m)=>m.rocks],
    ['우회 수송','광산 2곳 입고','서로 다른 광산 2곳에서 캐리어까지 운반하세요','6라운드부터 중앙 수송대를 지키세요. 짐을 실은 뒤 경로를 바꾸고 9라운드부터 기습에 대비하세요',2,(_,m)=>m.origins.size],
    ['깨진 엄폐물','적 엘리트 1기 처치','적 엘리트 1기를 처치하세요','적 캡틴은 저격수입니다. 암석 뒤에서도 같은 가로줄과 세로줄은 피하세요',1,s=>kills(s)],
    ['골짜기 매복','적중 1회','적 엘리트나 트루퍼의 이동을 예측해 적중 피해를 주세요','길이 좁아지는 곳을 찾고 적이 들어올 빈칸에 공격을 예약하세요',1,(_,m)=>m.predictions],
    ['채석장 돌파','필살기 1회','아군 캡틴의 필살기를 사용하세요','9라운드부터 기습에 대비하세요. 캡틴을 지켜 11라운드에 필살기로 받아치세요',1,s=>Number(!!s.commanders?.[0]?.spent)],

    ['공명의 시작','공명 채굴 2곳','서로 다른 광산 2곳에서 공명 중에 채굴을 마치세요','공명 광산은 더 빨리 캘 수 있습니다. 다음 공명 광산으로 이동할 시간을 계산하세요',2,(_,m)=>m.resonance.size],
    ['수송로 차단','적 수송 2회 차단','코리움을 운반 중인 적 트루퍼 2기를 처치하세요','6라운드부터 중앙을 호위하며 적의 수송로를 끊으세요. 9라운드부터 기습에 대비하세요',2,(_,m)=>m.convoy],
    ['숲의 눈','중앙 입고 240','중앙 대형 광산에서 코리움 240을 운반하세요','적 저격수는 장애물 너머를 노립니다. 중앙 두 채굴 칸 중 사선 밖에 있는 쪽을 엄호하세요',240,s=>s.richDeposits[0]],
    ['빈틈을 찾아','적 엘리트 2기 처치','적 엘리트 2기를 처치하세요','공명 광산에 적이 몰리기 전에 뒤처진 적 하나에 공격을 집중하세요',2,s=>kills(s)],
    ['세 갈래 광맥','광산 3곳 입고','서로 다른 광산 3곳에서 각각 한 번 이상 코리움을 운반하세요','10라운드부터 기습에 대비하세요. 공명 순서를 따라 수송로를 번갈아 여세요',3,(_,m)=>m.origins.size],

    ['맥동의 경계','맥동 대응 3회','전방에 아군을 두고 아군 엘리트 전원이 맥동을 피하는 라운드를 3회 만드세요','기지 밖에 엘리트가 한 기 이상 있어야 합니다. 경보가 울리면 액션 종료 전에 위험 칸을 벗어나세요',3,(_,m)=>m.safe],
    ['이동 기지','캐리어 이동 1회','캐리어를 다른 정박지로 한 번 이동하세요','6라운드부터 중앙을 엄호하세요. 9라운드부터 기습이 예상되면 빈 정박지로 이동하세요',1,(_,m)=>m.sails],
    ['삼각 포위','전방 집결 3기','아군 엘리트 3기가 함께 기지 밖에서 액션을 마치세요','저격 사선을 피해 서로 다른 줄로 진입하세요. 맥동 직후가 집결 기회입니다',3,(_,m)=>m.front],
    ['돌파구','적 선체 피해 400','적 캐리어에 피해 400을 누적하세요','적이 경보 지역을 우회할 때 측면으로 파고드세요. 선체는 정박지 네 칸에서만 공격할 수 있습니다',400,s=>s.carrierMaxHP-s.carrierHP[1]],
    ['핵심부 공방','적 캐리어 격침','적 캐리어를 격침하세요','7라운드부터 기습에 대비하세요. 기지를 지킬 한 기를 남기고 나머지 두 기로 적 선체를 공략하세요',1,s=>Number(s.carrierHP[1]<=0)]
  ];
  function kills(match){
    return match.captains.reduce((count,u)=>count+(u.side===0?u.eliteKills||0:0),0);
  }
  function plan(stage,enemy){
    const [title,short,goal,hint,required,read]=objectives[stage-1];
    return {title,short,goal,hint,required,read,deck:squads[enemy][stage-1].split(' ')};
  }
  // Keep field, review and settlement on the very same objective readers.
  // On STAGE 5 the hull threshold can still be lost, even after a full round.
  const labels=['중앙 입고','경계 타격','전방 집결','선체 공격','선체 유지',
    '암석 파괴','광산 입고','적 처치','예측 적중','필살기',
    '공명 채굴','수송 차단','중앙 입고','적 처치','광산 입고',
    '맥동 회피','기지 이동','전방 집결','선체 공격','적 격침'];
  function measure(match){
    if(!match?.missionStats||match.matchMode!=='campaign'||match.rival)return null;
    const row=objectives[match.stageId-1];
    if(!row)return null;
    const required=row[4],actual=Math.max(0,row[5](match,match.missionStats));
    return {value:Math.floor(actual+1e-8),required,done:actual+1e-8>=required};
  }
  function progress(match){
    const measured=measure(match);
    return measured&&{...plan(match.stageId,match.teams[1]),...measured};
  }
  function counter(match){
    const m=measure(match);
    if(!m)return null;
    const keep=match.stageId===5,met=m.done&&!keep;
    const label=labels[match.stageId-1],prefix=met?'✓ ':keep?'◇ ':'☆ ';
    const count=keep?m.value+(m.done?' ≥ ':' < ')+m.required:m.value+'/'+m.required;
    return {text:prefix+label+' '+count,met,goal:objectives[match.stageId-1][2]};
  }
  function result(match){
    const r=progress(match);
    if(!r)return '';
    return `<p class="missionOutcome" data-goal="${r.done?'done':'miss'}"><strong>선택 목표 ${r.done?'달성':'미달성'}</strong> · ${r.short}<span>${r.value} / ${r.required}</span></p>`;
  }
  return {plan,progress,result,counter};
})();

function launchCampaign(){
  const retry=menu==='result'&&state?.stageId===stage&&RivalDirector.current(state);
  return launchScheduledCampaign(retry?CoriumLog250.weeklyKeys(state):undefined);
}
function launchScheduledCampaign(keys){
  if(!accessStage(stage)||!canLaunch())return;
  const previous=state,enemy=CampaignRewards.opponent(prefFaction,stage);
  arenaOpen=false;
  const mission=CampaignMissions.plan(stage,enemy);
  RivalDirector.begin({mode:'campaign',teams:[prefFaction,enemy],enemyDeck:mission.deck,campaignMission:true},keys);
  if(!state||state===previous)return;
  BattleCinema.begin('launch');$('fieldName').textContent=missionTitle(stage);
}
async function launchArena(){
  if(joiningAI||!arenaOpen||!canLaunch()||menu!=='stages')return;
  const zone=selectedArenaRegion(),f=prefFaction,btn=$('go');
  joiningAI=true;
  if(btn){btn.disabled=true;btn.textContent='전술 불러오는 중…'}
  try{
    const strategy=await globalThis.campaignPolicy?.(zone);
    if(menu!=='stages'||selectedArenaRegion()!==zone||prefFaction!==f||!arenaOpen||!canLaunch()||btn!==$('go'))return;
    const rival=FieldStudy.schedule(strategy||{weights:[[.34,.28,.18,.20],[.18,.31,.3,.21],[.27,.2,.36,.17]],source:'offline'},lastTactic);
    lastTactic=rival.picks[0];
    const pick=a=>a[Math.floor(Math.random()*a.length)];
    const enemy=pick(FactionRegistry.active().filter(entry=>entry.id!==f)).id;
    const opposition=RivalDirector.formation(enemy,rival.picks[0]);
    const previous=state;
    // All layouts in the selected biome are available in this unranked mode.
    const layout=zone*5+1+Math.floor(Math.random()*5);
    RivalDirector.begin({mode:'campaign',rival,arenaLayout:layout,teams:[f,enemy],enemyDeck:opposition});
    if(!state||state===previous)return;
    BattleCinema.begin('launch');$('fieldName').textContent='AI 대전 · '+sectorFor(layout).name;
    if(!strategy)toast('연구소 연결 대기 · 기본 AI로 진행합니다');
  }finally{joiningAI=false;if(btn?.isConnected){btn.disabled=false;btn.textContent='AI 대전 시작'}}
}
// Use the existing fixed-height briefing space. Mission 1 retains the full biome rule.
function storyBrief(zone){
  const m=missionNumber(stage);
  if(m===1)return regionBrief(zone);
  const tips={
    none:['6R 중앙 수송대 호위 · 9R 기습 대비',
      '중앙을 두고 교전할 때 캐리어를 비우지 마세요',
      '중앙을 압박하고 12R부터 기지 옆을 지키세요',
      '7라운드부터 6라운드마다 캐리어 기습에 대비하세요'],
    rockfall:['6R 낙석을 피해 중앙 호위 · 9R 기습 대비',
      '낙석 직후 적이 노리는 열린 길을 경계하세요',
      '수송대를 나누고 12R부터 빈 기지를 경계하세요',
      '9라운드부터 낙석 두 번마다 기습에 대비하세요'],
    vein:['6R 중앙 호위 · 9R 기습 대비 · 트루퍼 충원',
      '공명 광산이 바뀌어도 가까운 수송로는 유지하세요',
      '공명을 쫓아도 12R부터 기지에 한 기를 남기세요',
      '10라운드부터 기습과 다음 공명 광산 선점에 대비하세요'],
    pulse:['6R 맥동을 피해 중앙 호위 · 9R 기습 대비',
      '맥동 경보가 뜨면 안전한 광산 입구를 먼저 지키세요',
      '우회로를 끊고 12R부터 기지 측면을 지키세요',
      '7라운드부터 맥동 두 번마다 기습에 대비하세요']
  };
  const notes=SECTORS.map(s=>s.rule);
  return `<p class="storySmall regionBrief">${notes.map(rule=>`<span aria-hidden="true">${rule}</span>`).join('')}<span>${tips[zone.mechanic][m-2]}</span></p>`;
}
// The compact row preserves the region hint and opens the full briefing
// without moving the stage grid or triggering a new game.
function missionStrip(foe){
  const intel=CampaignMissions.plan(stage,foe);
  const rival=FactionRegistry.get(foe).n;
  const earned=CampaignRewards.medal(profileData,prefFaction,stage);
  const sniper=intel.deck.some(id=>unitById(id).role==='저격');
  const captain=unitById(intel.deck[0]);
  return `<button type="button" class="missionStrip" id="missionBrief" aria-haspopup="dialog"
    aria-label="작전 정보 · ${intel.title} · ${rival} 캡틴 ${captain.name}${sniper?' · 적 저격병 편성':''} · 선택 목표 ${intel.short}">
    <img class="briefPortrait" src="${PortraitArt.url(captain.id)}" alt="" data-captain="${captain.id}">
    <span class="missionGoal">${rival}</span>${sniper?'<span class="marksmanWarning">저격</span>':''}
    <span class="missionSide"${earned?' data-earned':''}>${earned?'★':'훈장'} · ${intel.short}</span><span class="briefOpen">상세 ›</span>
  </button>`;
}
// Show the fixed terrain only. Falling rocks and pulse targets are resolved
// in play, so drawing them here would promise the wrong opening layout.
function missionSurvey(n){
  const {mines,obstacles}=seasonMap(n),zone=sectorFor(n);
  const danger={none:'중앙 광산 2배',rockfall:'낙석 · 암석 차단',vein:'공명 · 채굴 가속',pulse:'맥동 · 구역 피해'};
  const grid=Array.from({length:11},(_,i)=>'M0 '+i+'h10M'+i+' 0v10').join('');
  const reward=CampaignRewards.reward(n,prefFaction);
  const prize=profileData.master?'출격한 캡틴 조각 +1':(completedStage(n)?
    '반복 승리 · '+reward.repeatXP+' XP　◇'+reward.repeat:
    '첫 승리 · '+reward.xp+' XP　◇'+reward.first+(reward.units.length?'　'+unitById(reward.units[0]).name+
      (profileData.owned[prefFaction].includes(reward.units[0])?' 보유 중':' 합류'):''));
  return `<section class="missionSurvey"><svg viewBox="-6 -3.5 12 7" role="img" aria-label="금색 대형 광산 1곳, 보라색 소형 광산 2곳, 고정 장애물 ${obstacles.length}개">
      <g transform="matrix(.568 .32 -.568 .32 0 -3.2)">
        <rect width="10" height="10" fill="currentColor" fill-opacity=".12" stroke="currentColor" stroke-width=".1"/>
        <path d="${grid}" stroke="currentColor" stroke-opacity=".33" stroke-width=".055"/>
        ${obstacles.map(([x,y])=>`<rect x="${x+.07}" y="${y+.07}" width=".86" height=".86" fill="currentColor"/>`).join('')}
        ${mines.map(([x,y],i)=>`<rect x="${x}" y="${y}" width="1" height="1" fill="${i?'#d6a9ff':'#fff1b7'}" stroke="#441e6d" stroke-width=".12"/>`).join('')}
      </g></svg>
      <div><strong>${danger[zone.mechanic]}</strong><small>${prize}</small></div>
      <button type="button" data-trial>한 수 도전 ›</button></section>`;
}
function openMissionBrief(){
  const foe=CampaignRewards.opponent(prefFaction,stage);
  const intel=CampaignMissions.plan(stage,foe);
  const roster=intel.deck.map(unitById);
  const hint=prefFaction==='monarch'&&stage===1?
    '중앙 광산의 채굴 경로를 켜고 첫 기사는 가까운 소형 광산의 수송로를 지키세요':intel.hint;
  const rival=FactionRegistry.get(foe).n;
  const dialog=document.createElement('dialog');
  dialog.id='missionCard';
  dialog.dataset.region=sectorFor(stage).terrain;
  dialog.setAttribute('aria-labelledby','missionCardTitle');
  dialog.innerHTML=`<header><div><small>${missionTitle(stage)}</small><h2 id="missionCardTitle">${intel.title}</h2></div>
      <button type="button" aria-label="작전 정보 닫기" autofocus>닫기 ×</button></header>
    ${missionSurvey(stage)}
    <div class="missionRosterTitle"><b>적군 · ${rival}　${StageTactics.label(stage)}</b><span>캡틴 필살기 · ${CaptainOrders.specials[foe].name}</span></div>
    <ol>${roster.map((u,i)=>`<li data-role="${u.role}"><img alt="" src="${PortraitArt.url(u.id)}">
      <b>${u.name}</b><span>${i===0?'캡틴 · ':''}${u.role}</span></li>`).join('')}</ol>
    <p class="missionAdvice">${hint}.${missionNumber(stage)===1?' 계속 기지에 머물면 적이 10라운드부터 선체를 노릴 수 있습니다.':''}</p>
    <dl><dt>승리 조건</dt><dd>코리움 ${CFG.goal.toLocaleString('ko-KR')} 확보 또는 적 캐리어 격침</dd>
      <dt>선택 목표</dt><dd>${intel.goal}<small>${MissionHonors.requirement()}</small></dd></dl>
    ${MissionHonors.collection()}${MissionHonors.prep()}`;
  document.body.append(dialog);
  dialog.querySelector('button').onclick=()=>dialog.close();
  dialog.onkeydown=e=>e.stopPropagation();
  const owner=activeProfile,n=stage,epoch=profileData.rewardBook.epoch;
  dialog.querySelector('[data-trial]').onclick=()=>{
    if(!dialog.open||menu!=='stages'||n!==stage||owner!==activeProfile||epoch!==profileData.rewardBook.epoch)return;
    const scroll=dialog.scrollTop,zone=Math.floor((n-1)/5);
    const back=()=>{
      if(owner!==activeProfile||epoch!==profileData?.rewardBook.epoch)return;
      showMenu('stages');
      if(stage===n&&!arenaOpen){
        openMissionBrief();$('missionCard').scrollTop=scroll;
        $('missionCard').querySelector('[data-trial]').focus({preventScroll:true});
      }
    };
    if(zone?Training.district(zone,back):Training.start('D1',false,true,back))dialog.close();
  };
  MissionHonors.bindPrep(dialog);
  SeasonDesk.intel(dialog,stage);
  RivalDesk.chip(dialog,dialog.dataset.region);
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  dialog.showModal();
}
function stageScreen(){
  if(!accessStage(stage))stage=CampaignRewards.next(profileData,prefFaction,stage);
  const index=arenaOpen?selectedArenaRegion():Math.floor((stage-1)/5);
  const chapters=Expedition.season().chapters,zone=sectorFor(index*5+1),master=profileData.master;
  const cleared=completedStage(stage);
  const def=CampaignRewards.reward(stage,prefFaction);
  const foe=CampaignRewards.opponent(prefFaction,stage);
  const label=master?'승리 시 출격한 캡틴 조각 +1':(cleared?'반복':'최초')+'　+'+(cleared?def.repeatXP:def.xp)+' XP　◇'+(cleared?def.repeat:def.first);
  $('main').dataset.region=zone.terrain;
  pane.innerHTML=Expedition.playModes()+(arenaOpen?
    `<div class="arenaBox"><div class="sectionCode">AI　/　${zone.latin}</div><h2>AI 대전</h2>
      <p class="storySmall">연구소 전술을 바탕으로 상대의 편성과 운영이 매판 달라집니다</p>
      <div class="arenaZones">${chapters.map((c,i)=>`<button data-zone="${i}" aria-pressed="${i===index}">${c.title}</button>`).join('')}</div>
      <div class="arenaPrize">${master?'승리 시 출격한 캡틴 조각 +1':'승 +110 XP ◇32　·　무 +55 XP　·　패 +35 XP'}</div>
      <p class="storySmall">${master?'마스터 모드에서는 전용 조각만 받습니다':'출격한 캡틴으로 승리 시 조각 +1<br>패배·무승부는 4라운드부터 지급합니다'}<br>중도 이탈 시 보상이 없습니다</p></div>`:
    `<div class="missionRewardHeading"><h2>${missionTitle(stage)}</h2><button id="rewardPreview" aria-label="작전 보상 보기">${label}</button></div>
      ${missionStrip(foe)}
      ${storyBrief(zone)}
      <div class="routes">${chapters.map(c=>`<div class="routeRow"><span>${c.title}${MissionHonors.region(c.missions)}</span><div>${c.missions.map(({id})=>{
        const done=completedStage(id),locked=!accessStage(id);
        const medal=CampaignRewards.medal(profileData,prefFaction,id);
        return `<button data-stage="${id}" ${medal?'data-medal ':''}aria-label="${missionTitle(id)}${locked?' 잠김':done?' 완료':''}${medal?' 훈장 획득':''}" aria-pressed="${id===stage}" class="${locked?'lockedMission':done?'clearedMission':''}">${missionNumber(id)}${locked?icon('lock'):''}</button>`;
      }).join('')}</div></div>`).join('')}</div>`)+
      (canLaunch()?'':'<small>엘리트 5기 필요</small>');
  stageControls(true);Expedition.bindModes();SeasonDesk.mark();
  if(arenaOpen){
    RivalDesk.chip(pane,zone.terrain);
    $('go').textContent='AI 대전 시작';$('go').onclick=launchArena;
    pane.querySelectorAll('[data-zone]').forEach(b=>b.onclick=()=>{
      arenaRegion=Number(b.dataset.zone);renderMenu();
    });
  }else{
    pane.querySelectorAll('[data-stage]').forEach(b=>b.onclick=()=>{
      const n=Number(b.dataset.stage);if(!accessStage(n))return RewardUI.preview(n);
      stage=n;save();renderMenu();
    });
    $('missionBrief').onclick=openMissionBrief;
    $('rewardPreview').onclick=()=>RewardUI.preview(stage);
    RewardUI.returnButton();
  }
}
function reportReward(r){
  if(r.fragmentsOnly)return '<div class="reportReward"><b>캡틴 · '+unitById(r.captain).name+' 조각 +1</b></div>';
  const extra=r.extra?'　Lv.'+r.prior+' → '+r.level+' · 레벨 보상 ◇'+r.extra:'';
  return '<div class="reportReward"><b>+'+r.xp+' XP　◇'+r.base+'</b>'+extra+
    (r.captain?'<div>캡틴 · '+unitById(r.captain).name+' 조각 +1</div>':'')+
    (r.members.length?RewardUI.memberRows(r.members,state.teams[0]):'')+ExpeditionProgress.summary(r)+'</div>';
}

// The opening two cards are shuffled. Evaluate every possible pair, including
// pairs without the captain. At most C(20,5) squads and no battle simulation.
function matchup250(team,foes){
  const sniper=foes.some(u=>u.role==='저격');
  const want={
    union:['전선 우회',u=>u.mov>=4,u=>u.role==='제어'||u.rng>=3],
    black_comet:['귀환로 엄호',u=>u.role==='수호',u=>u.role==='제어'||u.role==='지원'],
    astra:['지원선 돌파',u=>u.role==='돌격',u=>u.rng>=3||u.role==='화력'],
    monarch:['돌격 차단',u=>u.role==='제어',u=>u.role==='수호'||u.role==='지원']
  }[team];
  if(!want)return null;
  return {title:want[0],score:members=>{
    let value=0;
    for(const a of members){
      if(want[1](a))value=Math.max(value,members.some(b=>a!==b&&want[2](b))?4:2);
      if(want[2](a))value=Math.max(value,1);
    }
    return value+Number(sniper&&members.some(u=>u.mov>=4));
  }};
}
function recommendSquad(faction,owned,current,budget,counter=null){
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
    const rank=[Number(melee>0&&ranged>0),Number(singles>0),counter?.score(members)||0,roles,ranges,Math.min(melee,ranged),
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
function previewSquad(target=''){
  const teams=FactionRegistry.active().filter(t=>t.id!==prefFaction);
  const selected=teams.find(t=>t.id===target);
  const mission=accessStage(stage)?stage:1;
  const foe=CampaignRewards.opponent(prefFaction,mission);
  const counter=selected&&matchup250(target,CampaignMissions.plan(mission,target).deck.map(unitById));
  const proposal=recommendSquad(prefFaction,usableRoster(prefFaction),deck,CFG.openingCorium,counter);
  if(!proposal)return rejectAction('편성할 수 있는 엘리트가 부족합니다');
  const {ids,roles,melee,ranged,cheapest}=proposal;
  const additions=ids.filter(id=>!deck.includes(id)).length;
  const link=FormationTactics.analyze(ids).links[0];
  const response=link?link.a.name+' → '+link.b.name+' · '+link.title:FormationTactics.analyze(ids).strength;
  const dialog=document.createElement('dialog');
  dialog.className='squadPreview';
  dialog.setAttribute('aria-labelledby','squadPreviewTitle');
  const row=(id,i)=>{
    const u=unitById(id);
    const badge=i===0?'<span>캡틴</span>':!deck.includes(id)?'<span>추가</span>':'';
    return `<li data-member="${id}">${RankInsignia.portrait(id,`<img src="${PortraitArt.url(id)}" alt="">`)}${badge}<b>${u.name}</b>
      <small>${u.role} · 사거리 ${u.rng}</small><strong aria-label="출격 비용 ${u.cost} 코리움">◆${u.cost}</strong></li>`;
  };
  dialog.innerHTML=`<header><h2 id="squadPreviewTitle">자동 편성</h2><label class="counter250">대응할 적
      <select aria-label="상대 세력별 추천"><option value="">균형 편성</option>
      ${teams.map(t=>'<option value="'+t.id+'" '+(selected===t?'selected':'')+'>'+t.n+(foe===t.id?' · 작전 '+mission:'')+'</option>').join('')}</select>
    </label></header>
    <ol>${ids.map(row).join('')}</ol>
    <div class="link250"><strong>${counter?counter.title:'연계'}</strong><span>${response}</span></div>
    <div class="squadFigures"><span>병과 ${roles}종 · 근접 ${melee}명 · 원거리 ${ranged}명</span><span>2인 출격 최소 ◆${cheapest} · 시작 ◆${CFG.openingCorium}</span></div>
    <footer><span>${additions?'새로 탑승할 엘리트 '+additions+'명':'현재 편성과 같습니다'}</span>
      <button type="button" id="cancelSquad" autofocus>${additions?'취소':'닫기'}</button>
      ${additions?'<button type="button" id="applySquad" class="primary">편성 적용</button>':''}</footer>`;
  pane.append(dialog);
  dialog.onclose=()=>dialog.remove();
  const selector=dialog.querySelector('.counter250 select');
  selector.onchange=()=>{
    if(!dialog.open||profile!==profileData||!sameData(previous,deck)||key!==prefFaction+'|'+activePreset)return;
    dialog.close();previewSquad(selector.value);
  };

  const cancel=dialog.querySelector('#cancelSquad'),apply=dialog.querySelector('#applySquad');
  cancel.onclick=()=>dialog.close();
  const profile=profileData,presets=profile.presets,key=prefFaction+'|'+activePreset,previous=deck.slice();
  if(apply)apply.onclick=async()=>{
    if(!dialog.open||apply.disabled)return;
    if(profile!==profileData||profile.presets!==presets||key!==prefFaction+'|'+activePreset||!sameData(deck,previous)||
      !ids.every(id=>usableRoster(prefFaction).includes(id))){
      dialog.close();return rejectAction('편성이 변경됐습니다 다시 확인하세요');
    }
    selector.disabled=cancel.disabled=apply.disabled=true;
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
  if(selected)selector.focus({preventScroll:true});
}

const FieldDesk400=(()=>{
  const focuses={elite:'엘리트',troop:'트루퍼',cargo:'수송 중인 적',weak:'남은 HP 최저',assist:'아군 집중 사격'};
  const stances={press:'전진',safe:'위험 회피',line:'대형 유지',hold:'자리 사수'};
  const preset=()=>prefFaction+'-'+activePreset;
  const key=()=>['corium400',activeProfile,profileData?.rewardBook?.epoch].join(':');
  const read=()=>{try{return JSON.parse(localStorage.getItem(key()))||{}}catch{return {}}};
  function write(data){try{localStorage.setItem(key(),JSON.stringify(data));return true}catch{return false}}
  function orders(){
    const raw=read()[preset()]||{},result={};
    for(const id of deck){
      const row=raw[id];
      if(row&&Object.hasOwn(focuses,row.focus)&&Object.hasOwn(stances,row.posture))
        result[id]={focus:row.focus,posture:row.posture};
    }
    return result;
  }
  function modal(title,html){
    const d=document.createElement('dialog');
    d.className='fieldDesk400';
    d.setAttribute('aria-label',title);
    d.innerHTML='<header><strong>'+title+'</strong><form method="dialog"><button aria-label="닫기">닫기</button></form></header>'+html;
    document.body.append(d);d.onclose=()=>d.remove();d.showModal();
    return d;
  }
  const num=n=>Math.round(n||0).toLocaleString('ko-KR');
  function drill(id,n,event){
    try{
      const data=read(),lessons=data.lessons??={};
      const row=lessons[id]??={visits:0,finished:0,left:0};
      row[event]++;if(event==='left')row.exitStep=n;
      write(data);
    }catch{/* optional device-only counters */}
  }
  function trends(){
    const records=profileData.rewardBook?.service400||{},data=read();
    const used=Object.entries(records).filter(([,r])=>r.matches>=1).sort((a,b)=>b[1].matches-a[1].matches);
    const summary=used.map(([id,r])=>'<p>'+unitById(id).name+'　'+num(r.matches)+'전 · 승률 '+Math.round(100*r.wins/r.matches)+'% · 평균 피해 '+num(r.dealt/r.matches)+' · MVP '+num(r.mvp)+'</p>');
    const early=Object.entries(data.lessons||{}).filter(([id,r])=>/^[0-9A-Za-z]{1,6}$/.test(id)&&r?.left>0).sort((a,b)=>b[1].left-a[1].left);
    const lessons=early.slice(0,5).map(([id,r])=>'<p>훈련 '+id+' · 중단 '+num(r.left)+'회 · 마지막 중단 단계 '+num(r.exitStep)+'</p>');
    modal('작전 분석','<p>이 기기에서 중단한 훈련</p>'+ (lessons.join('')||'<p>중단 이력 없음</p>')+
      '<hr><p>대원별 출전 성적 · 같은 작전의 대원이 함께 집계됩니다.</p>'+(summary.join('')||'<p>아직 정식 작전 기록이 없습니다.</p>'));
  }
  function settings(){
    const slot=preset(),owner=key(),draft=orders(),fav=read().favorite;
    const options=(table,v)=>Object.entries(table).map(([k,t])=>'<option value="'+k+'" '+(v===k?'selected':'')+'>'+t+'</option>').join('');
    const items=deck.map(id=>{
      const u=unitById(id),item=draft[id]||{};
      return '<div data-soldier="'+id+'"><img alt="" src="'+PortraitArt.url(id)+'"><button data-history="'+id+'">'+(fav===id?'★ ':'')+u.name+'</button>'+
        '<select aria-label="'+u.name+' 우선 목표">'+options(focuses,item.focus)+'</select>'+
        '<select aria-label="'+u.name+' 교전 방식">'+options(stances,item.posture)+'</select></div>';
    });
    const d=modal('교전 지침 · 스쿼드 '+activePreset,
      '<p>캠페인에서 이동 후 적용 · 직접 지정한 공격과 경계가 우선합니다.</p>'+
      '<div class="columns400"><b>전투 기록</b><b>우선 목표</b><b>교전 방식</b></div>'+items.join('')+
      '<p>대형 유지　아군과 2칸 이내를 유지하며 접근<br>위험 회피　경고 구역 진입 금지<br>자리 사수　도착한 칸에서 사거리 안의 적만 공격</p>'+
      '<footer><button data-default>기본값</button><button data-trends>작전 분석</button><small role="status"></small><button data-apply>저장</button></footer>');
    d.querySelectorAll('[data-history]').forEach(b=>b.onclick=()=>history(b.dataset.history));
    d.querySelector('[data-trends]').onclick=trends;
    d.querySelector('[data-default]').onclick=()=>d.querySelectorAll('select').forEach(x=>x.selectedIndex=0);
    d.querySelector('[data-apply]').onclick=()=>{
      if(owner!==key()||slot!==preset())return d.close();
      const saved=read(),map=saved[slot]={};
      for(const row of d.querySelectorAll('[data-soldier]')){
        const [focus,posture]=row.querySelectorAll('select');
        map[row.dataset.soldier]={focus:focus.value,posture:posture.value};
      }
      if(!write(saved)){d.querySelector('small').textContent='기기 저장 실패';return}
      d.close();toast('교전 지침 저장');
    };
  }
  function honors(r){
    return [[r.matches>=1,'첫 출격'],[r.wins>=5,'승전의 주역'],[r.survived>=10,'불굴'],
      [r.kills>=20,'추격자'],[r.blocked>=1000,'강철 방패'],[r.healed>=500,'전우의 손길'],
      [r.mvp>=3,'에이스'],[r.matches>=50,'백전노장']].filter(x=>x[0]).map(x=>x[1]);
  }
  function history(id){
    const r=profileData.rewardBook.service400?.[id]||{},u=unitById(id),badges=honors(r),owner=key();
    const facts=[['참전',r.matches],['승리',r.wins],['MVP',r.mvp],['출격',r.sorties],['처치',r.kills],['최고 피해',r.best],['준 피해',r.dealt],['막은 피해',r.blocked],['회복',r.healed]];
    const rec=(r.recent||[]).map(x=>'<span>작전 '+((x-1)%20+1)+' · '+['승','무','패'][Math.floor((x-1)/20)]+'</span>').join('');
    const story=r.matches?[
      u.name+'의 첫 출격 이후 '+num(r.matches)+'번의 작전에 참가했다.',
      r.mvp?'그중 '+num(r.mvp)+'번은 부대의 최우수 대원으로 이름을 남겼다.':'',
      r.matches>=5?'한 전투에서 기록한 최대 피해는 '+num(r.best)+'. '+(r.blocked>r.dealt?'동료의 앞에서 버틴 시간이 길었다.':r.healed>r.dealt?'동료들이 전선에 남을 수 있게 도왔다.':'지금까지 전장에서 기록한 처치는 '+num(r.kills)+'회다.'):''
    ].join(' '):'정식 작전에 출격하면 기록이 시작됩니다.';
    const d=modal(u.name+' · '+(badges.at(-1)||'전투 기록'),
      '<div class="facts400">'+facts.map(([k,v])=>'<div>'+k+'<b>'+num(v)+'</b></div>').join('')+'</div>'+
      '<p class="badges400">'+badges.map(b=>'<b>◆ '+b+'</b>').join('')+'</p><p>'+story+'</p>'+
      '<div class="recent400">'+rec+'</div><footer><small>v1.769 이후 · 최근 5전</small><button data-star></button></footer>');
    const star=d.querySelector('[data-star]'),paint=()=>star.textContent=read().favorite===id?'★ 대표 해제':'☆ 대표 지정';
    paint();star.onclick=()=>{
      if(key()!==owner)return d.close();
      const data=read();data.favorite=data.favorite===id?null:id;
      if(!write(data)){star.textContent='저장 실패';return}
      paint();document.querySelectorAll('[data-fav400]').forEach(el=>el.hidden=el.dataset.fav400!==data.favorite);
      document.querySelectorAll('[data-history]').forEach(el=>el.textContent=(el.dataset.history===data.favorite?'★ ':'')+unitById(el.dataset.history).name);
    };
  }
  function recap(s,team){
    const best=BattleMerit.select(s,team);
    if(!best)return '';
    const row=team.roster.find(r=>r.id===best.id),all=team.roster.reduce((n,r)=>n+r.dealt,0);
    const share=all>0?Math.round(100*row.dealt/all):0;
    const rounds=(s.fieldRecord?.rounds||[]).filter(r=>Array.isArray(r.shift));
    const swing=r=>(r.shift[team.side]-r.shift[1-team.side]);
    const peak=rounds.reduce((a,b)=>!a||Math.abs(swing(b))>Math.abs(swing(a))?b:a,null);
    const line=peak&&swing(peak)?' · R'+peak.round+' 자원 격차 변화 '+(swing(peak)>0?'+':'')+num(swing(peak)):'';
    return '<div class="merit400">팀 피해 '+share+'% · 처치 '+num(row.kills)+' · 방어 '+num(row.blocked)+line+
      '<div><i style="width:'+share+'%"></i></div></div>';
  }
  return {drill,orders,settings,history,recap,favorite:()=>read().favorite};
})();

function deckScreen(){
  const favorite400=FieldDesk400.favorite();
  const pool=UNITS.filter(u=>u.faction===prefFaction),owned=usableRoster(prefFaction);
  const captain=deck[0];
  const tile=(u,aboard)=>{
    const leader=aboard&&u.id===captain;
    const portrait='<img src="'+PortraitArt.url(u.id)+'" alt="">';
    const caption='<span><b>'+u.name+'</b><small>'+u.role+' · ◆'+u.cost+'</small></span>';
    const inspect=`<button class="crewInspect" data-unit="${u.id}" aria-label="${u.name} 엘리트 상세"><span data-fav400="${u.id}" ${u.id===favorite400?"":"hidden"} aria-hidden="true">★</span>${RankInsignia.portrait(u.id,portrait)}${leader?'':caption}</button>`;
    const picker=leader?`<label class="captainPicker"><b>${u.name}</b><small>${icon('crown')}${u.role} · ◆${u.cost}<i aria-hidden="true"></i></small>
      <select id="squadCaptain" aria-label="캡틴 선택">${deck.map(id=>`<option value="${id}" ${id===captain?'selected':''}>${unitById(id).name}</option>`).join('')}</select></label>`:'';
    return `<div class="crewTile ${aboard?'aboard':''} ${leader?'captainSeat':''} ${owned.includes(u.id)?'':'unowned'}">${inspect}${picker}<button class="crewPick" data-pick="${u.id}" aria-label="${u.name} ${aboard?'제외':'탑승'}" ${aboard||owned.includes(u.id)?'':'disabled'}>${aboard?'−':owned.includes(u.id)?'＋':icon('lock')}</button></div>`;
  };
  const bench=pool.filter(u=>owned.includes(u.id)&&!deck.includes(u.id));
  const seats=BoardingSeats.row(deck).map((id,i)=>id?tile(unitById(id),true):
    i===0?`<div class="vacantSeat vacantCaptain">${icon('crown')} 캡틴</div>`:'<div class="vacantSeat">빈 탑승석</div>');
  pane.innerHTML=`<div class="sectionCode">FORMATION &nbsp;/&nbsp; HANGAR</div><header class="pageHeading"><h2>스쿼드 편성</h2><span>${deck.length} / ${DECK_SIZE} 탑승</span></header>
  <div class="factionTabs">${FactionRegistry.active().map(p=>[p.id,p]).map(([key,f])=>`<button aria-pressed="${key===prefFaction}" data-f="${key}">${f.n}</button>`).join('')}</div><div class="presetLine"><span>스쿼드</span>${[1,2,3].map(n=>`<button data-p="${n}" aria-label="${Hangar.label(prefFaction,n)} 스쿼드" title="${Hangar.label(prefFaction,n)}" aria-pressed="${activePreset===n}">${squadCodes[n-1]}</button>`).join('')}<button id="orders400" aria-haspopup="dialog">교전</button><button id="autoFill" aria-haspopup="dialog">자동 편성</button></div>
  ${Hangar.line(Expedition.formationSummary())}<h3 class="subhead">탑승 엘리트 <small class="captainSeatNote">캡틴 · ${CaptainOrders.specials[prefFaction].name}</small></h3><div class="crewGrid boardedGrid">${seats.join('')}</div>
  <h3 class="subhead">대기 명단 <small>${deck.length===DECK_SIZE&&bench.length?'⇄ 끌어 비교 · ':''}보유 ${owned.length} / ${FactionRegistry.get(prefFaction).elites.length}</small></h3><div class="crewGrid">${bench.length?bench.map(u=>tile(u,false)).join(''):'<span class="emptyBench">대기 없음</span>'}</div>`;
  pane.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>changeFaction(b.dataset.f));
  pane.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>selectPreset(+b.dataset.p));
  $('orders400').onclick=FieldDesk400.settings;
  const picker=$('squadCaptain');
  if(picker)picker.onchange=async()=>{
    const saved=await selectSquadCaptain(picker.value);
    renderMenu(true);
    $('squadCaptain')?.focus({preventScroll:true});
    if(saved)uiSound('formation');else rejectAction('편성을 저장할 수 없습니다');
  };
  pane.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>pickFighter(b.dataset.pick));
  pane.querySelectorAll('[data-unit]').forEach(b=>b.onclick=()=>{
      const id=b.dataset.unit,scroll=pane.scrollTop,reserves=pane.querySelector('.crewGrid:last-child').scrollTop;
      const expanded=pane.querySelector('.formationFacts')?.open;
      Expedition.openElite(id,()=>{
        showMenu('deck');
        if(expanded)pane.querySelector('.formationFacts').open=true;
        pane.scrollTop=scroll;pane.querySelector('.crewGrid:last-child').scrollTop=reserves;
        pane.querySelector('[data-unit="'+id+'"]')?.focus({preventScroll:true});
      })});
  $('formationCollection').onclick=()=>Expedition.collectionFor(prefFaction);
  $('autoFill').onclick=()=>previewSquad();
  Hangar.bind();
}
let lastSupplyOffset=0;
function shopScreen(){
  const pools=Supply.pools();
  pane.innerHTML=`<div class="supplyBay">
    <header><h2>보급고</h2>${CoriumTreasury.entry(prefFaction,"shop")}
      <div class="supplyScroll" hidden><button type="button" aria-label="이전 상품">‹</button><button type="button" aria-label="다음 상품">›</button></div>
    </header>
    ${pools.length?`<div class="packs" tabindex="0" role="region" aria-label="모집 상품">
    ${pools.map(({id,name,material,unitCost,units})=>`<section style="--alloy:${SupplyReveal.tone(id)}">
      <div class="packArt"><img draggable="false" src="${SupplyReveal.preview(id)}" alt="${name}"></div>
      <h3>${name}</h3><small>${material} · ${units.length}명</small>${ExpeditionProgress.supplyInfo(id,units)}
      <button type="button" data-pack="${id}" data-count="1">1회 · ${profileData.master?'무료':'◇ '+unitCost}</button>
      <button type="button" data-pack="${id}" data-count="10">10회 · ${profileData.master?'무료':'◇ '+unitCost*10}</button>
    </section>`).join('')}</div>`:'<p>모집할 수 있는 엘리트가 없습니다</p>'}
  </div>`;
  RewardUI.returnButton();
  pane.querySelectorAll('[data-pool]').forEach(b=>b.onclick=()=>ExpeditionProgress.openPool(b.dataset.pool));
  CoriumTreasury.bind(pane);
  const track=pane.querySelector('.packs');
  if(!track)return;
  const controls=pane.querySelector('.supplyScroll'),[prev,next]=controls.children;
  const sync=()=>{
    const max=track.scrollWidth-track.clientWidth;
    controls.hidden=max<2;
    prev.disabled=track.scrollLeft<2;
    next.disabled=track.scrollLeft>=max-2;
    lastSupplyOffset=track.scrollLeft;
  };
  const step=delta=>track.scrollBy({left:delta*(track.children[1].offsetLeft-track.children[0].offsetLeft),behavior:Feedback.reduced()?'instant':'smooth'});
  prev.onclick=()=>step(-1);next.onclick=()=>step(1);
  track.addEventListener('scroll',sync,{passive:true});
  track.addEventListener('wheel',e=>{
    if(!e.ctrlKey&&Math.abs(e.deltaY)>Math.abs(e.deltaX)){
      e.preventDefault();track.scrollLeft+=e.deltaY*(e.deltaMode?40:1);
    }
  },{passive:false});
  track.onkeydown=e=>{
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();step(e.key==='ArrowRight'?1:-1)}
  };
  track.scrollLeft=lastSupplyOffset;sync();
  new ResizeObserver(()=>{if(track.isConnected)sync()}).observe(track);
  track.querySelectorAll('[data-pack]').forEach(b=>b.onclick=()=>packOffer(b.dataset.pack,+b.dataset.count));
}

function settingsScreen(){
  const hasOld=Object.entries(profileDb).some(([key,a])=>key!==LOCAL_COMMAND&&a?.hash);
  pane.innerHTML=`<div class="sectionCode">SYSTEM &nbsp;/&nbsp; ${document.querySelector('.version').textContent}</div><h2>설정</h2><div class="settingRow"><span>게임음</span><button id="toggleSound" aria-label="게임음" aria-pressed="${!mute}">${mute?'꺼짐':'켜짐'}</button></div><div class="settingRow"><span>탐사 배경음악</span><button id="toggleMusic" aria-label="탐사 배경음악" aria-pressed="${FieldMusic.enabled}">${FieldMusic.enabled?'켜짐':'꺼짐'}</button></div>${settingsControls()}<div class="settingRow"><span>진행 데이터</span><b>${volatileStorage?'이번 세션':'이 브라우저에 저장'}</b></div>
  <details class="fieldNotes"><summary>크레딧 · 오류 확인</summary><nav aria-label="크레딧"><a target="_blank" rel="noopener noreferrer" href="./assets/audio/CREDITS.txt">음악과 효과음</a><a target="_blank" rel="noopener noreferrer" href="./assets/Pretendard-LICENSE.txt">글꼴</a><a target="_blank" rel="noopener noreferrer" href="./assets/three/THREE-LICENSE.txt">Three.js</a><a target="_blank" rel="noopener noreferrer" href="./assets/vendor/howler-2.2.4-LICENSE.txt">Howler</a></nav><p>문제가 생기면 아래 정보와 발생한 상황을 함께 알려 주세요<br>계정 정보는 포함되지 않아요</p><pre>${globalThis.CoriumDisplayReport?.details()||""}</pre></details><div class="settingRow"><span>게임 초기화</span><button type="button" id="resetProgress">처음부터 시작</button></div>
  ${hasOld?`<details><summary>기존 지휘관 진행도 열기</summary><form id="legacyForm"><label>지휘관 이름<input name="commander" autocomplete="username" required></label><label>비밀번호<input type="password" name="password" autocomplete="current-password" required></label><button>불러오기</button></form></details>`:''}
  <!-- beta-access --><form class="practiceMode" id="practiceForm"><label for="practiceCode">마스터 모드</label>
  ${profileData.master?'':'<input id="practiceCode" type="password" inputmode="numeric" maxlength="4" autocomplete="off" aria-label="마스터 코드" placeholder="코드 4자리">'}<button id="masterBtn" type="submit">${profileData.master?'해제':'코드 확인'}</button><small role="status" id="practiceNote"></small></form><!-- /beta-access -->`;
  bindSettings();
  globalThis.betaSessionRow?.();
  $('resetProgress').onclick=async()=>{
    const again=TrainingLedger.graduated(profileData.rewardBook.training);
    const question=again?'세력 선택부터 다시 시작할까요?':'게임을 초기화할까요?';
    if(!window.confirm(question+'\n계정과 훈련 기록은 유지돼요\n대원·재화·작전·설정은 복구할 수 없어요'))return;
    const reset=globalThis.betaResetProgress||resetCurrentProfile;
    const button=$('resetProgress'),label=button.textContent;
    button.textContent='저장 중…';button.disabled=true;
    if(!await reset()){button.textContent=label;button.disabled=false;rejectAction('초기화 실패 · 동기화를 확인하세요');return}
    SkillBook.resetRead();FieldMusic.setEnabled(true,true);window.location.reload();
  };
  $('toggleSound').onclick=toggleAudio;
  $('toggleMusic').onclick=()=>{FieldMusic.toggle();renderMenu()};
  /* beta-access */
  $('practiceForm').onsubmit=event=>{
    event.preventDefault();
    event.currentTarget.dispatchEvent(new Event('beta-master',{bubbles:true}));
  };
  /* /beta-access */
  if(hasOld)$('legacyForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget;try{if(await resumeOldProfile(sanitizeName(form.commander.value),form.password.value)){showMenu('home');toast('기존 편성을 불러왔습니다')}else toast('이름과 비밀번호를 확인하세요')}catch{toast('저장된 프로필을 읽을 수 없습니다')}};
}
let creditFrame=0,shownCredits=null,creditTarget;
function updateCreditReadout(){
  const el=$('creditReadout'),target=profileData.master?null:profileData.credits;
  if(target===creditTarget&&el.textContent)return;
  cancelAnimationFrame(creditFrame);
  creditTarget=target;
  const show=value=>{shownCredits=value;el.textContent=value===null?'∞':value.toLocaleString('ko-KR')};
  if(target===null||shownCredits===null||globalThis.CORIUM_VIEW?.reduceMotion||matchMedia('(prefers-reduced-motion: reduce)').matches){
    show(target);return;
  }
  const from=shownCredits,start=performance.now();
  function count(now){
    const t=Math.min(1,Math.max(0,(now-start)/180));
    show(Math.round(from+(target-from)*t));
    if(t<1)creditFrame=requestAnimationFrame(count);
  }
  creditFrame=requestAnimationFrame(count);
}
// A view over the finished match. Ignore unobserved support actions, reserve
// slots, overkill and raw incoming damage. Keep the squad order intact.
const BattleMerit=(()=>{
function costDifference250(s){
  const ledger=s.spending250;
  if(!Array.isArray(ledger)||ledger.length!==2||!ledger.every((row,i)=>
    row?.length===4&&row.every(n=>Number.isFinite(n)&&n>=0)&&row.reduce((a,b)=>a+b,0)===s.coriumSpent?.[i]))return null;
  const names=['분대 생산','엘리트 출격','손패 교체','분대 강화'];
  const advice=['생산 전에 귀환로에 경계를 세워 보세요','후반에는 추가 출격 비용을 아껴 보세요',
    '조합이 맞지 않으면 먼저 무료 교체를 활용하세요','승리 목표가 가까우면 강화를 한 턴 늦춰 보세요'];
  const gaps=ledger[0].map((n,i)=>n-ledger[1][i]);
  const index=gaps.indexOf(Math.max(...gaps));
  return {index,gap:gaps[index],name:names[index],advice:advice[index]};
}

  const n=value=>Math.round(value).toLocaleString('ko-KR');
  function select(match,team){
    let best=null;
    for(const row of team.roster){
      if(!row.count)continue;
      const healed=globalThis.CoriumFieldUX?.healed?.(match,team.side,row.id)||0;
      const metrics=[['준 피해',row.dealt],['막은 피해',row.blocked],['아군 회복',healed]];
      const total=metrics.reduce((sum,[,amount])=>sum+amount,0);
      if(total<=0||best&&(best.total>total||best.total===total&&best.kills>=row.kills))continue;
      const [label,value]=metrics.sort((a,b)=>b[1]-a[1])[0];
      best={id:row.id,total,kills:row.kills,label,value};
    }
    return best;
  }
  function banner(match,team){
    const best=select(match,team);
    if(!best)return '';
    return '<div class="meritBanner" title="준 피해와 막은 피해, 기록된 아군 회복의 합산 1위">'+
      '<strong>MVP</strong><img alt="" src="'+PortraitArt.url(best.id)+'"><b>'+unitById(best.id).name+'</b>'+
      '<span>'+best.label+' '+(best.value<.5?'1 미만':n(best.value))+'</span></div>';
  }
  function note(match,report){
    const [home,away]=report.sides;
    if(match.endReason==='both-carriers-lost')return '동시 격침 · 선체 공격 전에 적의 기지 진입을 막아 보세요';
    if(match.endReason==='carrier-destroyed'){
      if(report.win)return '적 캐리어 격침 · 아군 선체 체력 '+n(home.hull);
      return '아군 선체 파괴 · 정박지 앞에서 경계로 적의 진입을 막아 보세요';
    }
    if(report.tie)return '양측 코리움 '+n(home.ore)+' 동률 · 마지막 수송을 호위해 보세요';
    const gap=n(Math.abs(away.ore-home.ore));
    const winner=report.win?home:away,loser=report.win?away:home;
    const amount=(key,side)=>match[key]?.[side]||0;
    const destroyed=side=>match.commanders?.[side]?.destroyed||0;
    const deposited=amount('deposits',winner.side)-amount('deposits',loser.side);
    const center=winner.rich-loser.rich;
    // Report the largest measured disadvantage. Central deliveries are
    // included in total income and never count as a second loss.
    const factors=[
      [loser.spent-winner.spent,'지출','많음','적음','후반에는 추가 출격 비용을 아껴 보세요'],
      [deposited,'입고','부족','우세',center>0&&center>=deposited/2?
        '중앙 광산에서 돌아오는 트루퍼를 호위하세요':'광산 경로를 켜고 귀환로에 경계를 세우세요'],
      [amount('plundered',winner.side)-amount('plundered',loser.side),'약탈 수입','부족','우세','짐을 실은 트루퍼 곁에서 경계하세요'],
      [destroyed(winner.side)-destroyed(loser.side),'필살기 손실','많음','적음','필살기가 열리는 11라운드 전에 적 캡틴을 집중 공격하세요']
    ];
    if(!report.win){
      const item=costDifference250(match);
      if(item&&item.gap>0&&loser.spent>winner.spent)
        factors[0]=[item.gap,item.name,'추가 지출','절감',item.advice];
      else factors[0][4]='복기에서 출격·생산·강화 지출을 확인하세요';
    }
    const [value,label,comparison,advantage,action]=factors.sort((a,b)=>b[0]-a[0])[0];
    if(report.win)return '코리움 '+gap+' 우세'+(value>0?' · '+label+' '+n(value)+' '+advantage:'');
    const difference=value>0?label+' '+n(value)+' '+comparison+'\n'+action:'마지막 수송을 호위해 보세요';
    return '코리움 '+gap+' 열세 · '+difference;
  }
  return {select,banner,note,costDifference250};
})();

function battleSummary(match,viewSide=match.viewSide||0){
  const sides=[viewSide,1-viewSide].map(side=>{
    const roster=match.squadIds[side].map(id=>{
      const deployments=match.captains.filter(cp=>cp.side===side&&cp.id===id);
      const last=deployments.at(-1);
      const sum=key=>deployments.reduce((n,cp)=>n+(cp[key]||0),0);
      return {id,count:deployments.length,deaths:deployments.filter(cp=>!cp.live&&cp.curhp<=0).length,
        state:!last?'reserve':last.live?'active':last.curhp<=0?'fallen':'recalled',
        cost:sum('deploymentCost'),dealt:sum('damageDealt'),taken:sum('damageTaken'),blocked:sum('damageBlocked'),kills:sum('eliteKills')};
    });
    return {side,roster,faction:FactionRegistry.get(match.teams[side]).n,ore:match.corium[side],
      earned:match.deposits[side]+match.plundered[side],rich:match.richDeposits?.[side]||0,spent:match.coriumSpent[side],hull:match.carrierHP[side],
      deployed:roster.filter(r=>r.count).length,lost:roster.reduce((n,r)=>n+r.deaths,0)};
  });
  const win=match.winner===viewSide,tie=match.winner===2,duel=match.matchMode==='duel';
  const title=tie?'무승부':duel||match.rival?(win?'대전 승리':'대전 패배'):(win?'미션 성공':'미션 실패');
  const reason=match.endReason==='both-carriers-lost'?'양측 캐리어 동시 격침':match.endReason==='carrier-destroyed'?(win?'적 캐리어 격침':'아군 캐리어 격침'):match.endReason?.startsWith('round-score')?'라운드 종료 · 보유 코리움 판정':(tie?'양측':win?'아군':'적군')+' 목표 코리움 도달';
  return {sides,win,tie,duel,title,reason};
}
function resultShortcut290(layer,match) {
  layer.querySelector('[data-quick-review]')?.remove();
  if(match?.matchMode!=='campaign'||match.winner==null||!match.fieldRecord?.rounds?.length)return;
  const review=document.createElement('button');
  review.type='button';review.dataset.quickReview='';
  review.setAttribute('aria-haspopup','dialog');
  review.textContent='전투 복기 ›';
  review.onclick=event=>{
    event.stopPropagation();
    if(match!==state||!layer.open||LandscapeGate.blocked())return;
    openBattleReport();
    if(match===state&&menu==='result'&&!document.querySelector('dialog[open]'))$('viewRounds')?.click();
  };
  layer.append(review);
  // Drop the old match and its film as soon as the outcome closes.
  layer.addEventListener('close',()=>review.remove(),{once:true});
}
function showOutcomePopup(){
  if(state?.matchMode==='training-mock')return globalThis.TrainingMock.report();
  if(state?.matchMode==='tutorial')return;
  const layer=$('outcomeLayer'),report=battleSummary(state);
  layer.dataset.outcome=report.tie?'draw':report.win?'win':'loss';
  $('outcomeMark').innerHTML=report.tie?'=':icon(report.win?'check':'cancel');
  $('outcomeTitle').textContent=report.title;
  resultShortcut290(layer,state);
  updateHUD();layer.showModal();
  $('openBattleReport').focus({preventScroll:true});
}
function openBattleReport(){
  const layer=$('outcomeLayer');
  if(!layer.open||LandscapeGate.blocked())return;
  layer.close();showMenu('result');
  const title=pane.querySelector('.battleReport h2');
  title.tabIndex=-1;title.focus({preventScroll:true});
  if(state.archiveRecorded){state.archiveRecorded=false;toast('작전 기록이 저장됐습니다')}
}
$('outcomeLayer').onclick=openBattleReport;
$('outcomeLayer').oncancel=event=>{event.preventDefault();openBattleReport()};

function defeatChoice(match,report,profile,team,ids,unit,stats){
  if(!match?.missionStats||match.matchMode!=='campaign'||match.rival||match.winner!==1||
    report.win||report.tie||report.duel||match.viewSide||match.rewardFailed||profile?.master||
    match.teams[0]!==team||ids.length!==5||match.squadIds[0].length!==ids.length)return null;
  const owned=profile?.owned?.[team]||[];
  if(!ids.every((id,i)=>match.squadIds[0][i]===id&&owned.includes(id)))return null;
  const [home,away]=report.sides;
  const hull=match.endReason==='carrier-destroyed';
  const spending=home.spent-away.spent;
  const income=away.earned-home.earned;
  const category=BattleMerit.costDifference250(match);
  const economy=!hull&&spending>0&&category?.index===1&&category.gap>0&&category.gap>=income;
  if(!hull&&!economy&&!(income>0))return null;
  const members=ids.map(unit);
  let best=null;
  for(const id of owned){
    if(ids.includes(id))continue;
    const candidate=unit(id);
    if(!candidate||candidate.faction!==team)continue;
    // Mirror the hangar's same-role seat, falling back to the final seat.
    // Only recommend an improvement that survives the actual one-for-one swap.
    const same=members.findIndex((u,i)=>i>0&&u.role===candidate.role);
    const seat=same>0?same:ids.length-1;
    const old=members[seat];
    const gain=hull?stats(candidate).hp-stats(old).hp:economy?
      old.cost-candidate.cost:candidate.mov-old.mov;
    if(!(gain>0))continue;
    const label=hull?'선체 방어 · 체력 +'+gain:economy?'출격 비용 −'+gain:'수송 호위 · 이동 +'+gain;
    if(!best||gain>best.gain||gain===best.gain&&candidate.cost<best.cost)
      best={id,seat,gain,cost:candidate.cost,label};
  }
  return best;
}
function showBattleReport(pane){
  const report=battleSummary(state),[home,away]=report.sides;
  const number=n=>Math.round(n).toLocaleString('ko-KR');
  const duration=Math.floor(state.elapsed-(state.compressedSeconds||0)+1e-8);
  const note=BattleMerit.note(state,report);
  const rows=[['확보한 코리움','earned'],['그중 중앙 광산','rich'],['사용한 코리움','spent'],['최종 코리움','ore'],['캐리어 체력','hull'],['출격 엘리트','deployed'],['전사','lost']];
  pane.dataset.outcome=report.tie?'draw':report.win?'win':'loss';
  const metric=([label,key])=>`<tr><td>${number(home[key])}</td><th scope="row">${label}</th><td>${number(away[key])}</td></tr>`;
  pane.innerHTML=`<article class="battleReport"><header><div><small>${report.duel?'친구대전':state.rival?'AI 대전 · '+[...new Set(state.rival.picks.slice(0,FieldStudy.period(state.round)+1))].map(i=>FieldStudy.labels[i]).join(' → '):missionTitle(state.stageId)}</small><h2>${report.title}</h2><p>${report.reason} · ${state.round}라운드 · ${Math.floor(duration/60)}분 ${duration%60}초</p></div><div class="reportRoutes">${state.rival?'<button class="primary" id="againAI">다시 대전</button>':!report.duel&&!report.win?'<button class="primary" id="retryStage">재도전</button>':''}${!report.duel?`<button id="editSquad">스쿼드 변경</button>${report.win&&!state.rival&&missionNumber(state.stageId)<5&&accessStage(state.stageId+1)?'<button class="primary" id="nextMission">다음 작전</button>':''}`:''}<button class="${report.duel||report.win&&!state.rival&&!(missionNumber(state.stageId)<5&&accessStage(state.stageId+1))?'primary':'secondary'}" id="backLobby">${report.duel?'대전 목록':'작전 선택'}</button></div></header>
    <div class="reportBody"><section><h3>전투 요약</h3><div class="reportScroll" role="region" aria-label="전투 요약 통계" tabindex="0">${state.receipt?reportReward(state.receipt):state.rewardFailed?'<button id="retryReward">보상 저장 재시도</button>':state.settling?'보상 저장 중':''}
    <p class="reportNote">${descriptionLines(note)}</p>${CampaignMissions.result(state)}<table class="matchTotals"><thead><tr><th>아군 · ${home.faction}</th><td></td><th>적군 · ${away.faction}</th></tr></thead><tbody>${rows.map(metric).join('')}</tbody></table></div></section>
    <section class="squadReport"><div class="reportSwitch"><h3>스쿼드 기록</h3><div>${['아군','적군'].map((label,i)=>`<button type="button" data-report-side="${i}" aria-pressed="${!i}">${label}</button>`).join('')}</div></div><div class="reportRoster reportScroll" role="region" aria-label="엘리트별 전투 기록" tabindex="0"></div></section></div></article>`;
  const statuses={active:'생존',fallen:'전사',recalled:'철수',reserve:'미출격'};
  function roster(side){
    const entries=report.sides[side].roster;
    for(const b of pane.querySelectorAll('[data-report-side]'))b.setAttribute('aria-pressed',String(+b.dataset.reportSide===side));
    const row=r=>`<tr data-unit-state="${r.state}"><th scope="row"><img alt="" src="${PortraitArt.url(r.id)}"><span>${unitById(r.id).name}<small>${statuses[r.state]}${r.count>1?' · 출격 '+r.count+'회':''}${r.count?' · <span aria-label="출격 비용 '+number(r.cost)+' 코리움">◆'+number(r.cost)+'</span>':''}</small>${globalThis.CoriumFieldUX?.role(state,report.sides[side].side,r.id)||''}</span></th>${[r.dealt,r.taken,r.blocked,r.kills].map(v=>`<td>${r.count?number(v):'—'}</td>`).join('')}</tr>`;
    const host=pane.querySelector('.reportRoster');
    host.scrollTop=0;
    host.innerHTML=BattleMerit.banner(state,report.sides[side])+FieldDesk400.recap(state,report.sides[side])+`<table><thead><tr><th scope="col">엘리트</th><th scope="col">준 피해</th><th scope="col">받은 피해</th><th scope="col">막은 피해</th><th scope="col" title="엘리트 전투 불능">제압</th></tr></thead><tbody>${entries.map(row).join('')}</tbody></table>`;
  }
  for(const b of pane.querySelectorAll('[data-report-side]'))b.onclick=()=>roster(+b.dataset.reportSide);
  roster(0);ExpeditionProgress.bindReport(pane);
  globalThis.CoriumReview?.bind(pane,state);
  globalThis.CoriumFieldUX?.debrief(pane,state);
  const recruit=pane.querySelector('[data-board]');
  if(recruit&&report.win&&!state.rival&&missionNumber(state.stageId)===5){
    const view=document.createElement('button');
    view.className='primary';view.id='seeRecruit';view.textContent='합류 대원 보기';
    view.onclick=()=>Expedition.openElite(recruit.dataset.board,()=>showMenu('result'));
    $('editSquad').replaceWith(view);
    $('backLobby').className='secondary';
  }
  MissionHonors.bindResult(pane,state);
  RivalDesk.report(pane,state,away);
  if(!report.win&&!report.tie&&!state.rewardFailed){
    const advice=pane.querySelector('.reportNote');
    advice.parentElement.prepend(advice);
    const delivery=advice.querySelector('.fieldReturn');
    if(delivery)advice.append(delivery);
    const owner=profileData,match=state;
    const candidate=()=>defeatChoice(match,report,owner,prefFaction,deck,unitById,
      u=>EliteGrowth.stats(u,EliteGrowth.status(owner,u.id)));
    const pick=candidate();
    if(pick){
      const compare=document.createElement('button');
      compare.type='button';compare.dataset.compareLoss=pick.id;
      compare.textContent=pick.label+' · '+unitById(pick.id).name+' 비교 ›';
      compare.onclick=()=>{
        if(state!==match||menu!=='result'||profileData!==owner||match.settling||!compare.isConnected)return;
        const again=candidate();
        if(again?.id===pick.id&&again.seat===pick.seat)ExpeditionProgress.formation(pick.id,true);
      };
      advice.append(compare);
    }
  }
  if($('againAI')){
    const match=state,button=$('againAI');
    if(RivalDirector.canRepeat(match))button.textContent='재대결';
    button.onclick=()=>{
      if(match!==state||menu!=='result')return;
      if(RivalDirector.canRepeat(match))RivalDirector.repeat(match);
      else {arenaOpen=true;showMenu('stages');launchArena()}
    };
  }
  if($('retryStage'))$('retryStage').onclick=()=>{stage=state.stageId;launchCampaign()};
  if($('nextMission'))$('nextMission').onclick=()=>{stage=state.stageId+1;save();showMenu('stages')};
  if($('editSquad'))$('editSquad').onclick=()=>showMenu('deck');
  if($('retryReward'))$('retryReward').onclick=()=>settleMatch(state);
  $('backLobby').onclick=()=>{showMenu('stages');if(report.duel)$('friends').click()};
}

function renderMenu(keepDeckPosition=false){
  const learning=inAcademy();
  if(learning&&!['training','settings','archive','skills'].includes(menu))menu='training';
  $('main').classList.toggle('cadet',learning);
  for(const key of ['menuStages','menuElites','menuShop','menuDeck']){
    const button=$(key);
    if(button){button.disabled=learning;if(learning)button.title='훈련 수료 후 세력을 선택하세요';else if(button.title==='훈련 수료 후 세력을 선택하세요')button.removeAttribute('title')}
  }
  const sameDeck=keepDeckPosition===true&&menu==='deck';
  const scroll=sameDeck?pane.scrollTop:0;
  const reserves=sameDeck&&pane.querySelector('.crewGrid:last-child')?.scrollTop;
  const factsOpen=sameDeck&&pane.querySelector('.formationFacts')?.open;
  const changing=pane.dataset.page!==menu;
  if(profileData&&menu!=='home'&&Expedition.nav.some(([page])=>page===menu))recentMenu290.set(profileData,menu);
  pane.dataset.page=menu;
  const home=menu==='home';if(menu!=='stages')stageControls(false);
  $('main').dataset.screen=menu;
  showLevel();
  updateCreditReadout();
  const musicButton=$('mainAudio');
  musicButton.innerHTML=icon(FieldMusic.enabled?'music':'musicOff');
  musicButton.setAttribute('aria-pressed',String(FieldMusic.enabled));
  musicButton.setAttribute('aria-label',FieldMusic.enabled?'배경음 끄기':'배경음 켜기');
  const missionCount=Expedition.season().chapters.reduce((n,c)=>n+c.missions.length,0);
  $('routeProgress').textContent=padded(Array.from({length:missionCount},(_,i)=>i+1).filter(completedStage).length)+' / '+missionCount+' 작전 완료';
  SeasonDesk.mount();
  $('homeFooter').querySelector('.ticks').innerHTML=Array.from({length:missionCount},(_,i)=>`<i class="${completedStage(i+1)?'lit':''}"></i>`).join('');
  closeFormation();
  $('factionReadout').textContent=FactionRegistry.get(prefFaction).n+' · '+Hangar.label()+' 스쿼드 · '+deck.length+'/'+DECK_SIZE;
  $('factionPortraits').innerHTML=Hangar.portraits().map(id=>`<img alt="" src="${PortraitArt.url(id)}">`).join('');
  for(const [screen,id] of Expedition.nav)$(id).setAttribute('aria-current',menu===screen?'page':'false');
  const screen=menuScreens[menu];if(screen)screen();
  else if(menu==='result')showBattleReport(pane);
  if(factsOpen)pane.querySelector('.formationFacts').open=true;
  pane.scrollTop=scroll;
  if(reserves)pane.querySelector('.crewGrid:last-child').scrollTop=reserves;
  globalThis.TrainingProfile?.screen();
  if(changing)Feedback.enter(pane,menu==='result'?360:215);
  if(changing&&menu==='result')Feedback.play($('main'),[{opacity:.08},{opacity:1}],state.carrierHP.some(hp=>hp<=0)?850:440);
}

const menuScreens={home:homeScreen,stages:stageScreen,elites:Expedition.elites,skills:()=>SkillBook.render(),deck:deckScreen,shop:shopScreen,archive:Expedition.archive,settings:settingsScreen};
for(const [key,id] of Expedition.nav)$(id).onclick=()=>{RewardUI.clear();showMenu(key)};
