const FieldDesk400=(()=>{
  const focuses={elite:'엘리트',troop:'트루퍼',cargo:'수송 중인 적',weak:'남은 HP 최저',assist:'아군 집중 사격'};
  const stances={press:'추격',safe:'위험 회피',line:'대형 유지',hold:'자리 사수'};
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
      '<p>대형 유지　아군과 2칸 이내를 유지하며 추격<br>위험 회피　경고 구역 진입 금지<br>자리 사수　도착한 칸에서 사거리 안의 적만 공격</p>'+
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
