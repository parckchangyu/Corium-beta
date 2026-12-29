// Mounted inside the original command dock, sharing its close, phase,
// keyboard and hand callbacks. A snapshot never owns simulation state.
const CorpsDock=(()=>{
  const art={
    mining:'M3 5q9-5 17 5L16 9 6 20l-2-2L15 8Q9 5 3 5Z',
    guard:'M12 2 3 6v5q0 7 9 11 9-4 9-11V6ZM12 6v12',
    rush:'M2 5h6l7 7-7 7H2l7-7ZM13 5l7 7-7 7',
    fire:'M12 2q6 7 3 10 4-1 3-5c9 12-4 18-11 13q-7-5 0-14l1 6Q12 8 12 2Z',
    control:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5m8-8 5 5-5 5-5-5Z',
    support:'M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z',
    sniper:'M12 1v7m0 8v7M1 12h7m8 0h7M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0M12 11v2',
    mine:'M3 9 8 3h8l5 6-9 12ZM3 9h18M8 3l4 18 4-18',
    ship:'M2 13l10-4 10 4-4 6H6ZM6 11V6h12v5M12 6V2M5 22h14',
    recall:'M5 8h9a6 6 0 0 1 0 12H9M10 3 5 8l5 5',
    more:'M4 14l8-8 8 8M4 20l8-8 8 8'
  };
  const glyph=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+art[k]+'"/></svg>';
  const names={ops:'배치',up:'업그레이드',buy:'생산'};
  const size=['','소형','중형','대형'];
  const cost=n=>n==null?'최대':'◆ '+n;
  const txt=(n,v)=>{if(n.textContent!==String(v))n.textContent=v};
  const duties={escort:'호위',intercept:'요격',front:'전선',aid:'지원',push:'진격'};
  function orders(r){
    if(!r.count)return '생산하면 자동으로 전장에 합류합니다';
    if(r.repairing===r.count)return '정비 후 자동으로 복귀합니다';
    const counts={};
    for(const t of state.troops){
      if(t.side!==0||t.role!==r.role||t.hp<=0||t.repairing||!duties[t.duty])continue;
      counts[t.duty]=(counts[t.duty]||0)+1;
    }
    return Object.keys(duties).filter(k=>counts[k]).map(k=>duties[k]+' '+counts[k]).join(' · ')||'전황에 따라 이동합니다';
  }
  let role='mining',owner,key='';
  function build(enemy=false){
    const m=$('modal'),side=enemy?1:0;
    if(owner!==state||!m.classList.contains('open')||m.dataset.life==='closing'){owner=state;role='mining'}
    commandDock('','','');
    m.classList.add('carrierDock','corpsDock');
    if(enemy)m.classList.add('corpsRead');
    const tabs=Object.entries(names).map(([id,n])=>'<button data-carrier-page="'+id+'">'+n+'</button>').join('');
    const rows=TrooperCorps.roles.map(r=>
      '<button data-corps-role="'+r+'"><span class="troopArt">'+glyph(r)+'<img alt="" draggable="false" hidden></span>'+
      '<span class="troopLabel"><b>'+TrooperCorps.labels[r]+'</b><small></small></span><i></i></button>').join('');
    m.innerHTML='<div class="squadPanel"><div class="squadBar">'+
      '<div class="squadTitle">'+glyph('ship')+'<b>'+(enemy?'적 캐리어':'캐리어')+'</b><small data-berth></small></div>'+
      (enemy?'<b class="enemyTitle">병과별 규모 · 분대 수</b>':'<div class="squadTabs" role="group" aria-label="캐리어 명령">'+tabs+'</div>')+
      '<span class="squadBank" data-balance></span>'+
      (enemy?'':'<button data-hand>손패</button>')+
      '<button class="cmdClose" aria-label="캐리어 명령 닫기">×</button></div>'+
      '<div class="squadStrip" role="group" aria-label="병과">'+rows+'</div>'+
      (enemy?'':'<div class="squadTools"></div><div class="squadNote" role="status"></div>')+'</div>';
    const panel=m.querySelector('.squadPanel');
    for(const img of panel.querySelectorAll('img')){
      img.onload=()=>{img.hidden=false;img.previousElementSibling.style.display='none'};
      img.onerror=()=>{img.hidden=true;img.previousElementSibling.style.display=''};
    }
    panel.onclick=e=>{
      const b=e.target.closest('button');if(!b||b.disabled)return;
      if(b.classList.contains('cmdClose'))return hidePanels();
      if(enemy)return;
      if(b.hasAttribute('data-hand'))return showDrawer();
      if(b.dataset.carrierPage||b.dataset.corpsRole){
        if(b.dataset.carrierPage)carrierPage=b.dataset.carrierPage;
        if(b.dataset.corpsRole)role=b.dataset.corpsRole;
        uiSound('open');sync();return;
      }
      const action=b.dataset.corpsAction,index=Number(b.dataset.target);
      if(!action||(action==='target'&&role!=='mining'))return;
      const on=action==='target'?!state.corps[0][role].targets[index]:undefined;
      if(!TrooperCorps.order(0,role,action,index,on))return rejectAction('현재 명령을 확인하세요');
      Feedback.confirm(b);
      uiSound(action==='buy'?'produce':action==='target'||action==='recall'?'route':'upgrade');
      if(state.matchMode!=='friend')updateHUD();
    };
    key='';sync(enemy);
  }
  function layout(n,r){
    n.dataset.page=carrierPage;
    n.dataset.orders=r.role==='mining'?'mining':'auto';
    if(carrierPage==='ops'){
      const controls=r.role==='mining'?state.mines.map((_,i)=>
        '<button data-corps-action="target" data-target="'+i+'" data-mine="'+i+'"><b>'+glyph('mine')+(i+1)+'번</b><small data-assigned></small></button>').join(''):
        '<div class="squadFacts squadAuto"><b>AI 자동 교전</b><small></small></div>';
      n.innerHTML=controls+'<button data-corps-action="recall"><b>'+glyph('recall')+'귀환</b><small></small></button>';
    }else if(carrierPage==='up'){
      n.innerHTML=['cap','tier'].map(action=>'<button data-corps-action="'+action+'">'+glyph('more')+
        '<span><b>'+(action==='cap'?'분대 증원':'규모 강화')+'</b><small></small></span><em></em></button>').join('');
    }else{
      n.innerHTML='<div class="squadFacts"><b></b><small></small></div>'+
        '<button data-corps-action="buy" data-recruit><b></b><em></em></button>';
    }
  }
  function sync(enemy=false){
    const m=$('modal'),side=enemy?1:0;
    if(!m.classList.contains('corpsDock'))return build(enemy);
    const data=TrooperCorps.roles.map(k=>TrooperCorps.info(side,k));
    const r=data.find(x=>x.role===role),bank=Math.floor(state.corium[side]),vein=state.environment.kind==='vein'?state.environment:null;
    const live=canManageField()&&state.phase==='command'&&!state.ready[side];
    const manual=role==='mining',status=!enemy&&!manual&&carrierPage==='ops'?orders(r):'';
    const next=[enemy,role,carrierPage,state.site[side],state.phase,live,bank,vein?.current,vein?.next,status,
      ...data.map(d=>[d.tier,d.level,d.count,d.returnable,d.repairing].join('/')),...r.targets,...r.assigned].join('|');
    if(next===key)return;
    key=next;
    txt(m.querySelector('[data-berth]'),'ABCD'[state.site[side]]);
    const funds=m.querySelector('[data-balance]');txt(funds,'◆ '+bank.toLocaleString('ko-KR'));
    funds.setAttribute('aria-label','보유 코리움 '+bank);
    for(const d of data){
      const b=m.querySelector('[data-corps-role="'+d.role+'"]');
      if(enemy)b.disabled=true;
      else b.setAttribute('aria-pressed',String(role===d.role));
      b.setAttribute('aria-label',d.label+' '+size[d.tier]+' · '+d.count+' / '+d.cap+'분대'+
        (d.repairing?' · 귀환·정비 '+d.repairing+'분대':''));
      txt(b.querySelector('small'),d.count+' / '+d.cap);
      txt(b.querySelector('i'),size[d.tier][0]);
      b.dataset.tier=d.tier;
      const img=b.querySelector('img'),url='./assets/three/squads/'+state.teams[side]+'-'+d.role+'-'+d.tier+'.webp?rev=1796';
      if(img.getAttribute('src')!==url)img.src=url;
    }
    if(enemy)return;
    for(const b of m.querySelectorAll('[data-carrier-page]'))b.setAttribute('aria-pressed',String(b.dataset.carrierPage===carrierPage));
    m.querySelector('[data-hand]').disabled=!live;
    const n=m.querySelector('.squadTools');
    if(n.dataset.page!==carrierPage||(carrierPage==='ops'&&manual!==(n.dataset.orders==='mining')))layout(n,r);
    const label=r.label+' '+size[r.tier],count=r.size+'기',note=m.querySelector('.squadNote');
    let detail='';
    if(carrierPage==='ops'){
      if(!manual)txt(n.querySelector('.squadAuto small'),status);
      for(const b of n.querySelectorAll('[data-target]')){
        const i=Number(b.dataset.target),assigned=r.assigned[i];
        b.disabled=!live;b.setAttribute('aria-pressed',String(r.targets[i]));
        const phase=vein?.current===i?'공명 ':vein?.next===i?'다음 ':'';
        txt(b.querySelector('small'),phase+assigned+'분대');
        b.setAttribute('aria-label',coriumMineName(i)+' · '+phase+assigned+'분대');
      }
      const back=n.querySelector('[data-corps-action="recall"]');
      back.disabled=!live||!r.returnable;
      txt(back.querySelector('small'),r.returnable+'분대');
      back.setAttribute('aria-label','아군 캐리어로 귀환 · 체력 50% 이하 '+r.returnable+'분대');
      const goals=manual?r.targets.filter(Boolean).length:0;
      detail=(!manual?'전선 분담 · 채굴 분대와 엘리트 호위 · 적 트루퍼 공격':
        !goals?'채굴할 광산을 선택하세요':goals>Math.max(1,r.count-r.repairing)?'분대가 부족하면 마지막 선택을 우선':'선택한 광산에 자동 분배')+'　·　체력 50% 이하만 귀환'+
        (r.repairing?'　·　귀환·정비 '+r.repairing+'분대':'');
    }else if(carrierPage==='up'){
      const cap=n.querySelector('[data-corps-action="cap"]'),tier=n.querySelector('[data-corps-action="tier"]');
      txt(cap.querySelector('small'),r.capCost==null?'최대 10분대':r.cap+' → '+[3,6,10][r.level]+'분대');
      txt(tier.querySelector('small'),r.tierCost==null?'대형 1기':size[r.tier]+' '+count+' → '+size[r.tier+1]+' '+(r.size-1)+'기');
      for(const [b,p] of [[cap,r.capCost],[tier,r.tierCost]]){
        txt(b.querySelector('em'),cost(p));b.disabled=!live||p==null||bank<p;
        b.classList.toggle('lack',p!=null&&bank<p);
      }
      detail=r.label+' 병과만 적용　·　증원은 최대 분대 수, 강화는 분대당 전력을 높입니다';
    }else{
      txt(n.querySelector('.squadFacts b'),label+'　·　1분대 '+count);
      txt(n.querySelector('.squadFacts small'),'1기 체력 '+r.hp+(r.range?'　공격 '+r.atk+'　사거리 '+r.range:'　채굴·운반 전용'));
      const b=n.querySelector('[data-recruit]');
      txt(b.querySelector('b'),'1분대 생산');txt(b.querySelector('em'),cost(r.cost));
      b.disabled=!live||r.count>=r.cap||bank<r.cost;b.classList.toggle('lack',bank<r.cost);
      detail=r.count>=r.cap?(r.capCost==null?'최대 분대 수에 도달했습니다':'정원 도달　·　업그레이드에서 분대를 증원하세요'):
        bank<r.cost?'코리움 '+(r.cost-bank)+' 부족':!manual?'생산하면 AI가 전선을 정하고 자동으로 교전합니다':
        r.targets.some(Boolean)?'생산 후 선택한 광산으로 이동합니다':'광산을 선택할 때까지 대기합니다';
    }
    txt(note,!live?(state.ready[0]?'준비를 취소하면 명령할 수 있습니다':'커맨드 단계에서 명령할 수 있습니다'):detail);
  }
  return {build,sync};
})();
