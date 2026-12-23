  function preview(n,origin,fleet=prefFaction){
    const def=CampaignRewards.reward(n,fleet),processed=CampaignRewards.done(profileData,fleet,n);
    const target=CampaignRewards.next(profileData,fleet,n);
    const available=profileData.master||target===n;
    const members=def.units.map(id=>{
      const unit=unitById(id),owned=profileData.owned[fleet].includes(id);
      return `<div class="stageTokenReward"><span class="rewardToken ${unit.faction}"><span><img src="${tokenUrl(unit)}" alt=""></span></span>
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
