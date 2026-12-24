// Focused dialogs keep the stage grid and the two independent report panes in view.
const RewardUI=(()=>{
  const layer=()=>document.getElementById('rewardDialog');
  const picture=id=>RankInsignia.portrait(id,`<img alt="" src="${PortraitArt.url(id)}">`);
  let restore=null;
  function back(){
    if(!restore)return;
    const fn=restore;restore=null;fn();
  }
  function open(title,body,actions){
    const d=layer();
    if(d.open)d.close();
    const trigger=document.activeElement;d.onclose=()=>{if(trigger?.isConnected)trigger.focus({preventScroll:true})};
    d.innerHTML=`<header><h2 id="rewardHeading">${title}</h2><button class="rewardClose" aria-label="닫기">×</button></header>${body}<footer></footer>`;
    d.onkeydown=event=>{
      if(event.key==='Escape'){event.preventDefault();event.stopPropagation();d.close()}
    };
    d.querySelector('.rewardClose').onclick=()=>d.close();
    const foot=d.querySelector('footer');
    for(const [label,action] of actions){
      const button=document.createElement('button');button.textContent=label;
      button.onclick=()=>{d.close();action()};foot.append(button);
    }
    d.showModal();d.querySelector('.rewardClose').focus({preventScroll:true});
  }
  const stageTitle=missionTitle;
  function memberRows(members,faction){
    const sorted=members.slice().sort((a,b)=>Number(unitById(b.id).faction===faction)-Number(unitById(a.id).faction===faction));
    return '<div class="rewardMembers">'+sorted.map(({id,status})=>{
      const u=unitById(id),note={joined:'원정대 합류',substitute:'선획득 ◇'+CampaignRewards.substitute,record:'개인 작전 기록',legacy:'합류 기록',next:'최초 합류'}[status];
      return `<div class="${u.faction===faction?'ownFleet':''}">${picture(id)}<b>${u.name}</b><small>${note}</small></div>`;
    }).join('')+'</div>';
  }
  function preview(n,origin,fleet=prefFaction){
    const def=CampaignRewards.reward(n,fleet),processed=CampaignRewards.done(profileData,fleet,n);
    const target=CampaignRewards.next(profileData,fleet,n);
    const available=profileData.master||target===n;
    const members=def.units.map(id=>{
      const unit=unitById(id),owned=profileData.owned[fleet].includes(id);
      return `<div class="stageTokenReward"><span class="rewardToken ${unit.faction}">${RankInsignia.token(unit)}</span>
        <span><small>${owned?'보유 중':'최초 보상'}</small><b>${unit.name}</b></span></div>`;
    }).join('');
    const note=processed?'최초 보상 완료':available?'최초 보상 미수령':missionTitle(n-1)+' 클리어 후 개방';
    const body=profileData.master
      ?'<p>마스터 모드</p><p>승리 시 출격한 캡틴의 전용 조각 +1</p><p>골드와 지휘관 경험치, 캠페인 진행 기록은 그대로 유지됩니다</p>'
      :`<p>${FactionRegistry.get(fleet).n} · ${note}</p><div class="rewardAmounts"><span>최초 <b>+${def.xp} XP　◇${def.first}</b></span><span>반복 <b>+${def.repeatXP} XP　◇${def.repeat}</b></span></div>${members}
    <p>출격 캡틴 조각 +1${n%5===0&&!CampaignRewards.hasRegion(profileData)?' · 첫 지역 완주 시 캡틴 +10':''}</p><p>패배 +10 XP · 무승부 +15 XP (4라운드 이상)</p>`;
    open(missionTitle(n),body,[[available?'작전 선택':'이어서 진행',()=>{
      if(prefFaction!==fleet)changeFaction(fleet);
      arenaOpen=false;stage=available?n:target;save();showMenu('stages');
    }],...(origin?[['돌아가기',origin]]:[])]);
  }

  function pickShop(faction,origin){
    restore=origin;showMenu('shop');
    const button=pane.querySelector('[data-pack="'+faction+'"][data-count="1"]');
    const card=button?.closest('section');card?.classList.add('featuredSupply');
    card?.scrollIntoView({block:'nearest'});card?.querySelector('[data-pack]')?.focus({preventScroll:true});
  }
  function routeLabel(u){
    const {kind,stage:n}=CampaignRewards.policy.get(u.id),fleet=FactionRegistry.get(u.faction).n;
    if(kind==='starter')return fleet+' 기본 편성 · 보급';
    if(kind==='campaign')return fleet+' · '+missionTitle(n)+' 첫 승리 후 보급 가능';
    return Supply.title(u.faction)+' 또는 '+Supply.title('mixed');
  }
  function acquisition(u,origin){
    const {kind,stage:n}=CampaignRewards.policy.get(u.id),fleet=FactionRegistry.get(u.faction).n;
    const category={starter:'기본 지급',campaign:'캠페인 해금',either:'캠페인 · 보급',pack:'보급 전용'}[kind];
    const pools=Supply.pools().filter(p=>p.units.some(e=>e.id===u.id));
    const paths=pools.map(p=>p.name).join(' · ')||routeLabel(u);
    const route=n?fleet+' 세력으로 시즌 1 · '+stageTitle(n)+' 최초 클리어':'';
    const text=kind==='starter'?'훈련 수료 후 이 세력을 선택하면 합류':kind==='campaign'?route+' 시 합류 · 해금 후 보급 가능':kind==='either'?route+' 또는 '+paths:paths+'에서 모집';
    const actions=[];
    if(n)actions.push(['작전 보기',()=>{restore=origin;arenaOpen=false;showMenu('stages');preview(n,origin,u.faction)}]);
    if(pools.length)actions.push([fleet+' 보급 보기',()=>pickShop(u.faction,origin)]);
    actions.push(['능력·스킬 보기',()=>{if(origin)origin();else Expedition.openElite(u.id);pane.querySelector('.eliteSkillSection')?.scrollIntoView({block:'nearest'})}]);
    open(u.name,`<div class="unlockIdentity">${picture(u.id)}<p>${fleet} · ${u.role}<br>${category}</p></div><p>${text}</p>
      ${kind==='either'?'<p>먼저 모집하면 작전 최초 클리어 시 ◇'+CampaignRewards.substitute+'</p>':''}
      ${pools.map(p=>`<small>${p.name} · 1/${p.units.length} (${(100/p.units.length).toFixed(2)}%)</small>`).join(' ')}`,actions);
  }
  function returnButton(){
    if(!restore)return;
    const button=document.createElement('button');button.className='rewardReturn';button.textContent='돌아가기';button.onclick=back;
    pane.querySelector('h2')?.after(button);
  }
  return {preview,routeLabel,acquisition,memberRows,returnButton,clear:()=>{restore=null}};
})();
