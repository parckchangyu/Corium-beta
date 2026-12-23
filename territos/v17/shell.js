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
    const status=!g?'':g.ready?'성장 가능':g.cost?'조각 '+g.fragments+'/'+g.cost:'최고 레벨';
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
    if(item.duplicate)return '조각 +'+item.fragments;
    return item.practice?'마스터 체험':'신규 영입';
  }
  function tile(item,index){
    const u=unitById(item.id),team=FactionRegistry.get(u.faction);
    const kind=item.duplicate?'shards':item.practice?'practice':'new';
    return `<button class="supplyTile" data-result="${kind}" type="button" data-detail="${item.id}"
        style="--arrival:${index*45}ms;--house:${team.color}" aria-label="${badge(item)} · ${u.name} 상세 보기">
      <strong>${badge(item)}</strong>${RankInsignia.token(u)}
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
      <header><span></span><h2 id="supplyTitle">${title}</h2><span class="supplyCount"></span></header>
      <div class="supplyStage" aria-live="polite" aria-atomic="true"></div>
      <footer><button type="button" data-skip>건너뛰기</button><button type="button" data-arrival hidden></button><button type="button" data-next hidden>다음</button></footer>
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
    function present(summary){
      cancelAnimationFrame(frame);
      for(const clip of ['open','new','shards'])clips.get(clip)?.stop();
      dialog.dataset.phase=summary?'summary':'token';
      heading.textContent=summary?'보급 결과':title;
      count.textContent=summary?totals(items):(index+1)+' / '+items.length;
      panel.inert=false;
      if(!summary&&index===0&&panel.querySelector('.landing')){
        panel.querySelector('canvas').remove();
      }else{
        panel.innerHTML=summary?items.map(tile).join(''):tile(items[index],0);
      }
      const arrival=receipt.querySelector('[data-arrival]');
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
      next.hidden=false;skip.hidden=summary||!many;
      const last=index===items.length-1;
      next.textContent=summary||!many?'확인':last?'결과 보기':'다음';
      if(last)skip.hidden=true;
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
Object.assign(symbols,{"skill-sight":"<path d=\"M2 12Q12 0 22 12Q12 24 2 12ZM15 12a3 3 0 1 1-6 0a3 3 0 1 1 6 0M12 2v3m0 14v3\"/>","skill-succession":"<path d=\"M4 18l8-6 8 6M4 12l8-6 8 6M12 2v3m0 11v6\"/>","skill-resonance":"<path d=\"M12 7l3 5-3 5-3-5ZM6 6q-6 6 0 12M18 6q6 6 0 12M8 9q-3 3 0 6m8-6q3 3 0 6\"/>","skill-mine":"<path d=\"M3 20l3-9 4 6 4-11 4 9 3-2v7ZM2 6h4M4 4v4M18 2h3m-1.5-1.5v3\"/>","skill-root":"<path d=\"M12 12Q3 12 3 3q9 0 9 9ZM12 12q0-9 9-9 0 9-9 9Zm0 0v9m0-6-6 2-3 4m9-6 6 2 3 4M8 20l4-3 4 3\"/>","skill-linked":"<path d=\"M2 3h6M5 3v5M16 3h6m-3 0v5M5 5l14 14M19 5 5 19m-3-3v6h6m8 0h6v-6\"/>","skill-aid":"<path d=\"M10 2h4v3h3v4h-3v3h-4V9H7V5h3ZM2 16l5-2 6 2h5l3-2q1 2-1 4l-7 3H8l-6-2\"/>","skill-lone":"<path d=\"M3 15 6 6l6-4 6 4 3 9-5 6-4-2-4 2ZM7 12l3 1m7-1-3 1m-2 3v2\"/>","skill-charge":"<path d=\"M2 10h5L4 6l10 6-10 6 3-4H2M12 3l4 5 5-2-2 6 2 6-5-2-4 5\"/>","skill-plunder":"<path d=\"M4 10a8 7 0 1 1 16 0l-1 5-3 1v5H8v-5l-3-1ZM8 10l2 2m6-2-2 2m-4 6v3m4-3v3\"/>","skill-screen":"<path d=\"M2 17v-4a10 10 0 1 1 20 0v4M5 17v-4a7 7 0 1 1 14 0v4M2 20h20m-10-9v5m-3-2.5h6\"/>","skill-rage":"<path d=\"M5 17a8 8 0 1 1 13 0M2 13l3 4 4-3M14 6 9 13h4l-3 9 7-11h-5z\"/>","skill-shell":"<path d=\"M4 4h14l3 4-3 4H4l-2-4ZM4 12l-2 4 3 4h13l3-4-3-4M7 8h1m7 8h1\"/>","skill-medic":"<path d=\"M3 8h18v13H3ZM8 8V4h8v4M12 11v7m-3.5-3.5h7\"/>","skill-drill":"<path d=\"M3 2h18v5H3ZM6 7l6 11 6-11M7 11l10-2M3 16l4 5h2m6 0h2l4-5\"/>","skill-suppression":"<path d=\"M4 3h16M5 7v5l7 5 7-5V7l-7 5ZM4 21h16\"/>","skill-cooperation":"<path d=\"M10 7l2-2a5 5 0 0 1 7 7l-3 3M8 9l-3 3a5 5 0 1 0 7 7l2-2M8 16l8-8\"/>","skill-sacrifice":"<path d=\"M12 2 3 5v6q0 7 9 11 9-4 9-11V5ZM12 7v10M8 11h8\"/>","skill-pursuit":"<path d=\"M3 17l7-7-4-4h12v12l-4-4-7 7M2 11l3-3M14 22l4-4\"/>","skill-splash":"<path d=\"M12 5v14M5 12h14M4 4l4 4M16 16l4 4M4 20l4-4M16 8l4-4M9 2h6M9 22h6\"/>","skill-brace":"<path d=\"M4 3 2 12l2 9M10 3l-2 9 2 9M22 12H13m4-4-4 4 4 4\"/>","skill-cargo":"<path d=\"M3 7l9-5 9 5v10l-9 5-9-5ZM3 7l9 5 9-5M12 12v10M7 5l9 5v4\"/>","skill-finish":"<path d=\"M2 9V3h6m8 0h6v6M2 15v6h6m8 0h6v-6M14 6l-5 7h5l-4 5\"/>","skill-workshop":"<path d=\"M14 4a6 6 0 0 0-6 8L2 18l4 4 6-6a6 6 0 0 0 8-7l-4 4-4-4 4-5Z\"/>","skill-C01":"<path d=\"M3 16l8-8-2-2 4-4 9 9-4 4-2-2-8 8ZM4 4l2 2m-4 4h3m13 8 3 3\"/>","skill-C03":"<path d=\"M3 5l7 7-7 7m9-14 7 7-7 7M2 12h3\"/>","skill-C04":"<path d=\"M2 12h14l-6-6m6 6-6 6M21 3v18M2 8h3M2 16h3\"/>","skill-C05":"<path d=\"M7 10V7a5 5 0 1 1 10 0v3M4 10h16v12H4ZM12 14v4\"/>","skill-C07":"<path d=\"M12 2 3 6v6q1 6 9 10 8-4 9-10V6ZM12 6 7 8v4q1 3 5 6 4-3 5-6V8Z\"/>","skill-C08":"<path d=\"M11 2q6 4 5 10l4-4q5 12-8 14Q0 21 5 8l4 4q4-4 2-10ZM12 15l-3 5m3-5 3 5\"/>","skill-C09":"<path d=\"M2 14 13 3M5 20 21 4M13 21l9-9\"/>","skill-FU01":"<path d=\"M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M2 12h6m8 0h6M12 2v6m0 8v6m0-10h.1\"/>","skill-FU02":"<path d=\"M2 10l10-7 10 7M5 13l7-5 7 5M5 17v4m7-8v8m7-4v4\"/>","skill-FB01":"<path d=\"M13 2v3m3 3a3 3 0 1 1-6 0 3 3 0 1 1 6 0m-3 3v4a6 6 0 1 1-12 0v-3l5 4M19 3h3m-1 4h2\"/>","skill-FB02":"<path d=\"M15 14a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM11 7l3-3 3 3-3 3M16 5l3-3m0 6 3 2M5 15l3-4v6l3-4\"/>","skill-FA01":"<path d=\"M12 21V9M12 14Q2 14 2 4q10 0 10 10Zm0-4q1-8 10-8-1 8-10 8ZM6 21h12m0-8v6m-3-3h6\"/>","skill-FA02":"<path d=\"M2 21h20M5 21 3 7l5 6 4-11 4 11 5-6-2 14M8 21l4-6 4 6\"/>","skill-SU01":"<path d=\"M7 4a6 6 0 0 1 10 0M12 5l-2 10h4ZM5 10l-3 6m17-6 3 6M2 21l4-3h12l4 3\"/>","skill-SU02":"<path d=\"M3 12 12 3l9 9m-3-3v12H6V9m6 2v7m-3-3h6\"/>","skill-SB01":"<path d=\"M4 19a10 10 0 1 1 16 0M12 6v2M5 10l2 1m10 0 2-1M12 16l6-7M3 20h18\"/>","skill-SB02":"<path d=\"M3 18a9 6 0 0 1 18 0ZM2 21h20M12 2v6M2 6l4 4m16-4-4 4M9 16h6\"/>","skill-SA01":"<path d=\"M12 2Q4 12 4 15a8 7 0 0 0 16 0Q20 12 12 2ZM8 15h8m-4 0 3-3m-3 3 3 3\"/>","skill-SA02":"<path d=\"M3 8h17l-5-5m5 5-5 5M21 16H4l5 5m-5-5 5-5\"/>","skill-FM01":"<path d=\"M5 22V3l14 2v10l-14-3M2 22h7M12 6l-2 3 3 2 2-3Z\"/>","skill-FM02":"<path d=\"M4 20 17 7M2 16l6 6M12 7l10-5-5 10-6 1ZM2 9l5-5m8 18 5-5\"/>","skill-SM01":"<path d=\"M2 6l6-3 6 3v5q0 6-6 9-6-3-6-9ZM14 5l2-1 6 3v5q0 6-6 9l-3-2\"/>","skill-SM02":"<path d=\"M2 18h20l-3-4v-4a7 7 0 0 0-14 0v4ZM10 21h4M12 1v2M2 4l-1 3m21-3 1 3\"/>","skill-union":"<path d=\"M12 2l2 3v4l8 5v3l-8-3v4l2 2v2l-4-1-4 1v-2l2-2v-4l-8 3v-3l8-5V5Z\"/>","skill-black_comet":"<path d=\"M3 9h18v10l-9 3-9-3ZM3 9l14-7 2 3-8 4M9 13l6 5m0-5-6 5\"/>","skill-astra":"<path d=\"M5 12a8 8 0 1 0 3-6L3 10M3 4v6h6M13 8l3 5-3 4-3-4Z\"/>","skill-monarch":"<path d=\"M12 2l8 5v10l-8 5-8-5V7ZM8 15l4-7 4 7M8 19l4-7 4 7\"/>"});
symbols['skill-ricochet']='<path d="M2 15C3 2 19 2 21 15m-5-3 5 3 1-5M8 20v-7h7v7z"/>';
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
const squadNames=['알파','베타','시에라'],squadCodes=['A','B','C'];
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
      const count = members ? members.length + '/' + DECK_SIZE : '미설정';
      return `<button type="button" data-formation="${faction}" data-slot="${slot}" aria-label="${info.n} ${squadNames[slot-1]} 스쿼드, ${count}" aria-pressed="${current}" ${members ? '' : 'disabled'}><strong>${squadNames[slot-1]}</strong><small>${count}</small></button>`;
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
function homeScreen(){
  pane.innerHTML=`<section class="heroWords"><div class="homeCopy"><div class="seasonKicker"><span></span> SEASON &nbsp;01 <i></i> FIRST CONTACT</div><h1>TERRITOS<span>테리토스 원정</span></h1><p>관측 이래 최초로 억 단위의 코리움이 발견됐다<br>테리토스의 해안에서 네 세력의 전쟁이 시작된다</p></div><div class="homeActions"><button class="primary launchMain" id="homeStart">${icon('play')}${Expedition.nav[0][2]}<i class="endSlashes"></i></button><div class="homeLinks">${Expedition.nav.slice(1).map(([page,,label,,symbol])=>`<button data-page="${page}">${icon(symbol)}${label}</button>`).join('')}</div></div></section>`;
  $('homeStart').onclick=()=>showMenu('stages');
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
    ['호송 작전','경계 타격 3회','경계로 적에게 3회 피해를 주세요','7라운드부터 중앙을 비우면 적이 캐리어를 노립니다. 짐을 실은 아군 곁에서 경계하세요',3,(_,m)=>m.guard],
    ['두 갈래 전선','전방 집결 2기','아군 엘리트 2기가 함께 기지 밖에서 액션을 마치세요','중앙 광산의 두 채굴 칸을 나눠 지키고 기지로 돌아갈 길을 남겨 두세요',2,(_,m)=>m.front],
    ['사선 돌파','적 선체 피해 120','적 캐리어에 피해 120을 누적하세요','저격수와 같은 줄을 벗어나 적 정박지에 진입한 뒤 선체를 공격하세요',120,s=>s.carrierMaxHP-s.carrierHP[1]],
    ['마지막 부두','선체 600 이상','전투가 끝날 때 아군 캐리어 체력을 600 이상 남기세요','7라운드부터 기습에 대비하세요. 적이 선체에 붙기 전에 기지 앞에서 길을 막으세요',600,s=>s.carrierHP[0]],

    ['낙석 지대','암석 1개 파괴','아군이 암석 1개를 직접 파괴하세요','3라운드마다 낙석이 생깁니다. 길을 막은 암석을 공격해 수송로를 여세요',1,(_,m)=>m.rocks],
    ['우회 수송','광산 2곳 입고','서로 다른 광산 2곳에서 캐리어까지 운반하세요','7라운드 전에 중앙을 지키세요. 경로를 바꾸면 채굴이 다시 시작되니 짐을 실은 뒤 바꾸세요',2,(_,m)=>m.origins.size],
    ['깨진 엄폐물','적 엘리트 1기 처치','적 엘리트 1기를 처치하세요','적 캡틴은 저격수입니다. 암석 뒤에서도 같은 가로줄과 세로줄은 피하세요',1,s=>kills(s)],
    ['골짜기 매복','적중 1회','적 엘리트의 이동을 예측해 적중 피해를 주세요','길이 좁아지는 곳을 찾고 적이 들어올 빈칸에 공격을 예약하세요',1,(_,m)=>m.predictions],
    ['채석장 돌파','필살기 1회','아군 캡틴의 필살기를 사용하세요','9라운드부터 기습에 대비하세요. 캡틴을 지켜 11라운드에 필살기로 받아치세요',1,s=>Number(!!s.commanders?.[0]?.spent)],

    ['공명의 시작','공명 채굴 2곳','서로 다른 광산 2곳에서 공명 중에 채굴을 마치세요','공명 광산은 더 빨리 캘 수 있습니다. 다음 공명 광산으로 이동할 시간을 계산하세요',2,(_,m)=>m.resonance.size],
    ['수송로 차단','적 수송 2회 차단','코리움을 운반 중인 적 트루퍼 2기를 처치하세요','7라운드부터 중앙을 호위하고 짐을 실은 적이 지나갈 길목을 노리세요',2,(_,m)=>m.convoy],
    ['숲의 눈','중앙 입고 240','중앙 대형 광산에서 코리움 240을 운반하세요','적 저격수는 장애물 너머를 노립니다. 중앙 두 채굴 칸 중 사선 밖에 있는 쪽을 엄호하세요',240,s=>s.richDeposits[0]],
    ['빈틈을 찾아','적 엘리트 2기 처치','적 엘리트 2기를 처치하세요','공명 광산에 적이 몰리기 전에 뒤처진 적 하나에 공격을 집중하세요',2,s=>kills(s)],
    ['세 갈래 광맥','광산 3곳 입고','세 광산에서 각각 한 번 이상 코리움을 운반하세요','10라운드부터 기습에 대비하세요. 공명 순서를 따라 수송로를 번갈아 여세요',3,(_,m)=>m.origins.size],

    ['맥동의 경계','맥동 대응 3회','전방에 아군을 두고 아군 엘리트 전원이 맥동을 피하는 라운드를 3회 만드세요','기지 밖에 엘리트가 한 기 이상 있어야 합니다. 경보가 울리면 액션 종료 전에 위험 칸을 벗어나세요',3,(_,m)=>m.safe],
    ['이동 기지','캐리어 이동 1회','캐리어를 다른 정박지로 한 번 이동하세요','7라운드 전에 중앙을 엄호하세요. 예상 진입로가 위험하면 빈 정박지로 기지를 옮기세요',1,(_,m)=>m.sails],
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
  if(!accessStage(stage)||!canLaunch())return;
  const previous=state,enemy=CampaignRewards.opponent(prefFaction,stage);
  arenaOpen=false;
  const mission=CampaignMissions.plan(stage,enemy);
  start({mode:'campaign',teams:[prefFaction,enemy],enemyDeck:mission.deck,campaignMission:true});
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
    const pool=FactionRegistry.roster(enemy),opposition=[];
    for(const roles of [['수호'],['돌격'],['화력','저격'],['제어'],['지원']]){
      const options=pool.filter(u=>roles.includes(u.role));
      if(options.length)opposition.push(pick(options).id);
    }
    while(opposition.length<DECK_SIZE)opposition.push(pick(pool.filter(u=>!opposition.includes(u.id))).id);
    const previous=state;
    // All layouts in the selected biome are available in this unranked mode.
    const layout=zone*5+1+Math.floor(Math.random()*5);
    start({mode:'campaign',rival,arenaLayout:layout,teams:[f,enemy],enemyDeck:opposition});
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
    none:['7라운드부터 중앙 채굴 칸 옆을 지켜 기습을 막으세요',
      '중앙을 두고 교전할 때 캐리어를 비우지 마세요',
      '적 기지를 압박해 수비를 끌어내고 중앙을 차지하세요',
      '7라운드부터 6라운드마다 캐리어 기습에 대비하세요'],
    rockfall:['낙석을 피해 7라운드 전까지 중앙 채굴 칸 옆을 지키세요',
      '낙석 직후 적이 노리는 열린 길을 경계하세요',
      '바위로 길이 좁아지면 수송대를 두 길로 나누세요',
      '9라운드부터 낙석 두 번마다 기습에 대비하세요'],
    vein:['7라운드부터 공명이 옮겨 가도 중앙 수송대 곁을 지키세요',
      '공명 광산에 적이 몰리면 다른 광산을 확보하세요',
      '적이 공명을 따라올 때 빈 수송로를 노리세요',
      '10라운드부터 기습과 다음 공명 광산 선점에 대비하세요'],
    pulse:['맥동을 피해 7라운드부터 중앙 수송대 곁을 지키세요',
      '맥동 경보가 뜨면 안전한 광산 입구를 먼저 지키세요',
      '맥동을 피해 우회하는 적의 수송로를 끊으세요',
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
  const grid=Array.from({length:9},(_,i)=>'M0 '+i+'h8M'+i+' 0v8').join('');
  const reward=CampaignRewards.reward(n,prefFaction);
  const prize=profileData.master?'출격한 캡틴 조각 +1':(completedStage(n)?
    '반복 승리 · '+reward.repeatXP+' XP　◇'+reward.repeat:
    '첫 승리 · '+reward.xp+' XP　◇'+reward.first+(reward.units.length?'　'+unitById(reward.units[0]).name+
      (profileData.owned[prefFaction].includes(reward.units[0])?' 보유 중':' 합류'):''));
  return `<section class="missionSurvey"><svg viewBox="-6 -3.5 12 7" role="img" aria-label="금색 대형 광산 1곳, 보라색 소형 광산 2곳, 고정 장애물 ${obstacles.length}개">
      <g transform="matrix(.71 .40 -.71 .40 0 -3.2)">
        <rect width="8" height="8" fill="currentColor" fill-opacity=".12" stroke="currentColor" stroke-width=".1"/>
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
    <div class="missionRosterTitle"><b>적군 · ${rival}</b><span>캡틴 필살기 · ${CaptainOrders.specials[foe].name}</span></div>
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
      <div class="arenaPrize">${master?'승리 시 출격한 캡틴 조각 +1':'승리 +110 XP　◇32　·　무승부 +55 XP　·　패배 +35 XP'}</div>
      <p class="storySmall">${master?'마스터 모드에서는 전용 조각만 받습니다':'승리하면 출격한 캡틴의 전용 조각을 1개 받습니다<br>패배·무승부는 4라운드부터 지급합니다'}<br>중도 이탈 시 보상이 없습니다</p></div>`:
    `<div class="missionRewardHeading"><h2>${missionTitle(stage)}</h2><button id="rewardPreview" aria-label="작전 보상 보기">${label}</button></div>
      ${missionStrip(foe)}
      ${storyBrief(zone)}
      <div class="routes">${chapters.map(c=>`<div class="routeRow"><span>${c.title}${MissionHonors.region(c.missions)}</span><div>${c.missions.map(({id})=>{
        const done=completedStage(id),locked=!accessStage(id);
        const medal=CampaignRewards.medal(profileData,prefFaction,id);
        return `<button data-stage="${id}" ${medal?'data-medal ':''}aria-label="${missionTitle(id)}${locked?' 잠김':done?' 완료':''}${medal?' 훈장 획득':''}" aria-pressed="${id===stage}" class="${locked?'lockedMission':done?'clearedMission':''}">${missionNumber(id)}${locked?icon('lock'):''}</button>`;
      }).join('')}</div></div>`).join('')}</div>`)+
      (canLaunch()?'':'<small>보유 엘리트 5명을 편성하세요</small>');
  stageControls(true);Expedition.bindModes();
  if(arenaOpen){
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
    return `<li data-member="${id}">${RankInsignia.portrait(id,`<img src="${PortraitArt.url(id)}" alt="">`)}${badge}<b>${u.name}</b>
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

function deckScreen(){
  const pool=UNITS.filter(u=>u.faction===prefFaction),owned=usableRoster(prefFaction);
  const captain=deck[0];
  const tile=(u,aboard)=>{
    const leader=aboard&&u.id===captain;
    const portrait='<img src="'+PortraitArt.url(u.id)+'" alt="">';
    const caption='<span><b>'+u.name+'</b><small>'+u.role+' · ◆'+u.cost+'</small></span>';
    const inspect=`<button class="crewInspect" data-unit="${u.id}" aria-label="${u.name} 엘리트 상세">${RankInsignia.portrait(u.id,portrait)}${leader?'':caption}</button>`;
    const picker=leader?`<label class="captainPicker"><b>${u.name}</b><small>${icon('crown')}${u.role} · ◆${u.cost}<i aria-hidden="true"></i></small>
      <select id="squadCaptain" aria-label="캡틴 선택">${deck.map(id=>`<option value="${id}" ${id===captain?'selected':''}>${unitById(id).name}</option>`).join('')}</select></label>`:'';
    return `<div class="crewTile ${aboard?'aboard':''} ${leader?'captainSeat':''} ${owned.includes(u.id)?'':'unowned'}">${inspect}${picker}<button class="crewPick" data-pick="${u.id}" aria-label="${u.name} ${aboard?'제외':'탑승'}" ${aboard||owned.includes(u.id)?'':'disabled'}>${aboard?'−':owned.includes(u.id)?'＋':icon('lock')}</button></div>`;
  };
  const seats=Array.from({length:DECK_SIZE},(_,i)=>deck[i]?tile(unitById(deck[i]),true):
    i===0?`<div class="vacantSeat vacantCaptain">${icon('crown')} 캡틴</div>`:'<div class="vacantSeat">빈 탑승석</div>');
  pane.innerHTML=`<div class="sectionCode">FORMATION &nbsp;/&nbsp; HANGAR</div><header class="pageHeading"><h2>스쿼드 편성</h2><span>${deck.length} / ${DECK_SIZE} 탑승</span></header>
  <div class="factionTabs">${FactionRegistry.active().map(p=>[p.id,p]).map(([key,f])=>`<button aria-pressed="${key===prefFaction}" data-f="${key}">${f.n}</button>`).join('')}</div><div class="presetLine"><span>스쿼드</span>${[1,2,3].map(n=>`<button data-p="${n}" aria-label="${squadNames[n-1]} 스쿼드" title="${squadNames[n-1]}" aria-pressed="${activePreset===n}">${squadCodes[n-1]}</button>`).join('')}<button id="autoFill" aria-haspopup="dialog">자동 편성</button></div>
  ${Expedition.formationSummary()}<h3 class="subhead">탑승 엘리트 <small class="captainSeatNote">캡틴 · ${CaptainOrders.specials[prefFaction].name}</small></h3><div class="crewGrid boardedGrid">${seats.join('')}</div>
  <h3 class="subhead">대기 명단 <small>보유 ${owned.length} / ${FactionRegistry.get(prefFaction).elites.length}</small></h3><div class="crewGrid">${pool.filter(u=>!deck.includes(u.id)).map(u=>tile(u,false)).join('')}</div>`;
  pane.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>changeFaction(b.dataset.f));
  pane.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>selectPreset(+b.dataset.p));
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
  $('autoFill').onclick=previewSquad;
}
let lastSupplyOffset=0;
function shopScreen(){
  const pools=Supply.pools();
  pane.innerHTML=`<div class="supplyBay">
    <header><h2>보급고</h2>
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
    if(!window.confirm('현재 지휘관의 스테이지 진행도, 모집한 엘리트, 편성, 크레딧과 환경설정을 초기화할까요? 초기화하면 되돌릴 수 없습니다'))return;
    if(!await resetCurrentProfile()){rejectAction('저장에 실패해 초기화할 수 없습니다');return}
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
  const title=tie?'무승부':duel?(win?'대전 승리':'대전 패배'):(win?'미션 성공':'미션 실패');
  const reason=match.endReason==='both-carriers-lost'?'양측 캐리어 동시 격침':match.endReason==='carrier-destroyed'?(win?'적 캐리어 격침':'아군 캐리어 격침'):match.endReason?.startsWith('round-score')?'라운드 종료 · 보유 코리움 판정':'목표 코리움 도달';
  return {sides,win,tie,duel,title,reason};
}
function showOutcomePopup(){
  if(state?.matchMode==='training-mock')return globalThis.TrainingMock.report();
  if(state?.matchMode==='tutorial')return;
  const layer=$('outcomeLayer'),report=battleSummary(state);
  layer.dataset.outcome=report.tie?'draw':report.win?'win':'loss';
  $('outcomeMark').innerHTML=report.tie?'=':icon(report.win?'check':'cancel');
  $('outcomeTitle').textContent=report.title;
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

function showBattleReport(pane){
  const report=battleSummary(state),[home,away]=report.sides;
  const number=n=>Math.round(n).toLocaleString('ko-KR');
  const duration=Math.floor(state.elapsed-(state.compressedSeconds||0)+1e-8);
  const gap=Math.abs(home.ore-away.ore);
  const saving=away.spent-home.spent,centre=home.rich-away.rich;
  const closing=!report.duel&&!report.tie&&state.endReason==='ore-goal'&&(
    home.earned===away.earned&&saving&&Math.sign(saving)===Math.sign(home.ore-away.ore)?
      '양측 수입 '+number(home.earned)+' 동일 · '+(saving>0?'아군':'적군')+' 지출이 '+number(Math.abs(saving))+' 적었어요':
    centre&&Math.sign(centre)===Math.sign(home.ore-away.ore)?
      (centre>0?'아군':'적군')+'이 중앙 광산에서 '+number(Math.abs(centre))+' 더 운송했어요'+(centre<0?' · 중앙 수송로를 견제해 보세요':''):'');
  const note=closing|| (report.tie?'최종 보유량과 캐리어 상태를 확인하세요':
    state.endReason==='carrier-destroyed'?(report.win?'적 캐리어 격침으로 승리':'캐리어가 격침됐어요. 다음에는 기지 앞에 경계를 배치해 보세요.'):
    `${report.win?'아군':'적군'}이 코리움 ${number(gap)} 우세`+(report.win?'':home.rich<away.rich?' · 중앙 광산 수송로를 확보해 보세요.':home.spent>away.spent?' · 후반 출격 비용을 아껴 보세요.':' · 적 수송로를 견제해 보세요.'));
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
    const row=r=>`<tr data-unit-state="${r.state}"><th scope="row"><img alt="" src="${PortraitArt.url(r.id)}"><span>${unitById(r.id).name}<small>${statuses[r.state]}${r.count>1?' · 출격 '+r.count+'회':''}${r.count?' · <span aria-label="출격 비용 '+number(r.cost)+' 코리움">◆'+number(r.cost)+'</span>':''}</small></span></th>${[r.dealt,r.taken,r.blocked,r.kills].map(v=>`<td>${r.count?number(v):'—'}</td>`).join('')}</tr>`;
    pane.querySelector('.reportRoster').innerHTML=`<table><thead><tr><th scope="col">엘리트</th><th scope="col">준 피해</th><th scope="col">받은 피해</th><th scope="col">막은 피해</th><th scope="col" title="엘리트 처치">처치</th></tr></thead><tbody>${entries.map(row).join('')}</tbody></table>`;
  }
  for(const b of pane.querySelectorAll('[data-report-side]'))b.onclick=()=>roster(+b.dataset.reportSide);
  roster(0);ExpeditionProgress.bindReport(pane);
  globalThis.CoriumReview?.bind(pane,state);
  const recruit=pane.querySelector('[data-board]');
  if(recruit&&report.win&&!state.rival&&missionNumber(state.stageId)===5){
    const view=document.createElement('button');
    view.className='primary';view.id='seeRecruit';view.textContent='합류 대원 보기';
    view.onclick=()=>Expedition.openElite(recruit.dataset.board,()=>showMenu('result'));
    $('editSquad').replaceWith(view);
    $('backLobby').className='secondary';
  }
  MissionHonors.bindResult(pane,state);
  if($('againAI'))$('againAI').onclick=()=>{arenaOpen=true;showMenu('stages');launchArena()};
  if($('retryStage'))$('retryStage').onclick=()=>{stage=state.stageId;launchCampaign()};
  if($('nextMission'))$('nextMission').onclick=()=>{stage=state.stageId+1;save();showMenu('stages')};
  if($('editSquad'))$('editSquad').onclick=()=>showMenu('deck');
  if($('retryReward'))$('retryReward').onclick=()=>settleMatch(state);
  $('backLobby').onclick=()=>{showMenu('stages');if(report.duel)$('friends').click()};
}

function renderMenu(keepDeckPosition=false){
  if(menu==='stages')globalThis.CoriumThree?.prefetchElites?.(deck.slice());
  const sameDeck=keepDeckPosition===true&&menu==='deck';
  const scroll=sameDeck?pane.scrollTop:0;
  const reserves=sameDeck&&pane.querySelector('.crewGrid:last-child')?.scrollTop;
  const factsOpen=sameDeck&&pane.querySelector('.formationFacts')?.open;
  const changing=pane.dataset.page!==menu;pane.dataset.page=menu;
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
  $('homeFooter').querySelector('.ticks').innerHTML=Array.from({length:missionCount},(_,i)=>`<i class="${completedStage(i+1)?'lit':''}"></i>`).join('');
  closeFormation();
  $('factionReadout').textContent=FactionRegistry.get(prefFaction).n+' · '+squadNames[activePreset-1]+' 스쿼드 · '+deck.length+'/'+DECK_SIZE;
  $('factionPortraits').innerHTML=deck.slice(0,3).map(id=>`<img alt="" src="${PortraitArt.url(id)}">`).join('');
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
