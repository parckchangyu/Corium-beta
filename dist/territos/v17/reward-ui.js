// Focused dialogs keep the stage grid and the two independent report panes in view.
const RewardUI=(()=>{
  const layer=()=>document.getElementById('rewardDialog');
  const picture=id=>`<img alt="" src="${PortraitArt.url(id)}">`;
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
  const stageTitle=n=>padded(n)+' '+missionName(n);
  function memberRows(members,faction){
    const sorted=members.slice().sort((a,b)=>Number(unitById(b.id).faction===faction)-Number(unitById(a.id).faction===faction));
    return '<div class="rewardMembers">'+sorted.map(({id,status})=>{
      const u=unitById(id),note={joined:'원정대 합류',substitute:'선획득 ◇'+CampaignRewards.substitute,record:'개인 작전 기록',legacy:'합류 기록',next:'최초 합류'}[status];
      return `<div class="${u.faction===faction?'ownFleet':''}">${picture(id)}<b>${u.name}</b><small>${note}</small></div>`;
    }).join('')+'</div>';
  }
  function preview(n,origin){
    const def=CampaignRewards.reward(n),key='s1/'+n,processed=profileData.rewardBook.first[key];
    const next=Array.from({length:SEASON_COUNT},(_,i)=>i+1).find(i=>i>=n&&CampaignRewards.reward(i).units.length&&!profileData.rewardBook.first['s1/'+i]);
    const members=def.units.map(id=>({id,status:processed?'legacy':CampaignRewards.policy.get(id).kind==='either'&&profileData.owned[unitById(id).faction].includes(id)?'substitute':'next'}));
    const note=processed==='legacy'?'이전 완료 기록':processed?'최초 보상 정산 완료':'최초 보상 미수령';
    const body=`<p>${note}</p><div class="rewardAmounts"><span>최초 클리어 <b>◇${def.first}</b></span><span>반복 클리어 <b>◇${def.repeat}</b></span></div>${members.length?memberRows(members,prefFaction):''}
      ${next?`<p>다음 합류 · ${stageTitle(next)} · ${Array.from({length:next},(_,i)=>i+1).filter(i=>!profileData.journal.s1?.completed.includes(i)).length}개 작전 남음</p>`:''}`;
    open(stageTitle(n),body,[[n<=stageLimit()?'작전 선택':'이어서 진행',()=>{
      stage=n<=stageLimit()?n:unlocked;save();showMenu('stages');
    }],...(origin?[['돌아가기',origin]]:[])]);
  }
  function pickShop(faction,origin){
    restore=origin;showMenu('shop');
    const button=pane.querySelector('[data-pack="'+faction+'"][data-count="1"]');
    const card=button?.closest('section');card?.classList.add('featuredSupply');
    card?.scrollIntoView({block:'nearest'});card?.querySelector('summary')?.focus({preventScroll:true});
  }
  function acquisition(u,origin){
    const {kind,stage:n}=CampaignRewards.policy.get(u.id),fleet=FactionRegistry.get(u.faction).n;
    const category={starter:'기본 지급',campaign:'캠페인 전용',either:'캠페인 · 보급',pack:'보급 전용'}[kind];
    const pools=Supply.pools().filter(p=>p.units.some(e=>e.id===u.id));
    const paths=pools.map(p=>p.id==='mixed'?'혼합 보급':fleet+' 보급').join(' · ');
    const route=n?'시즌 1 · '+stageTitle(n)+' 최초 클리어':'';
    const text=kind==='starter'?'원정 시작 시 기본 합류':kind==='campaign'?route+' 시 합류 · 보급 제외':kind==='either'?route+' 또는 '+paths:paths+'에서 모집';
    const actions=[];
    if(n)actions.push(['작전 보기',()=>{restore=origin;showMenu('stages');preview(n,origin)}]);
    if(pools.length)actions.push([fleet+' 보급 보기',()=>pickShop(u.faction,origin)]);
    actions.push(['능력·스킬 보기',()=>{Expedition.openElite(u.id,origin);const stats=pane.querySelector('.sheetStats');stats.open=true;stats.scrollIntoView({block:'nearest'})}]);
    open(u.name,`<div class="unlockIdentity">${picture(u.id)}<p>${fleet} · ${u.role}<br>${category}</p></div><p>${text}</p>
      ${kind==='either'?'<p>먼저 모집하면 작전 최초 클리어 시 ◇'+CampaignRewards.substitute+'</p>':''}
      ${pools.map(p=>`<small>${p.id==='mixed'?'혼합':fleet} 보급 · 1/${p.units.length} (${(100/p.units.length).toFixed(2)}%)</small>`).join(' ')}`,actions);
  }
  function returnButton(){
    if(!restore)return;
    const button=document.createElement('button');button.className='rewardReturn';button.textContent='돌아가기';button.onclick=back;
    pane.querySelector('h2')?.after(button);
  }
  return {preview,acquisition,memberRows,returnButton,clear:()=>{restore=null}};
})();
