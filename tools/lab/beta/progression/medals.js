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
