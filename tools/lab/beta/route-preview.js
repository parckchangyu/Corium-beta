  function preview(n,origin,fleet=prefFaction){
    const def=CampaignRewards.reward(n,fleet),processed=CampaignRewards.done(profileData,fleet,n);
    const target=CampaignRewards.next(profileData,fleet,n);
    const available=profileData.master||target===n;
    const members=def.units.map(id=>({id,status:profileData.owned[fleet].includes(id)?'record':'next'}));
    const note=processed?'최초 보상 완료':available?'최초 보상 미수령':missionTitle(n-1)+' 클리어 후 개방';
    const body=`<p>${FactionRegistry.get(fleet).n} · ${note}</p><div class="rewardAmounts"><span>최초 <b>+${def.xp} XP　◇${def.first}</b></span><span>반복 <b>+${def.repeatXP} XP　◇${def.repeat}</b></span></div>${members.length?memberRows(members,fleet):''}
    <p>패배 +10 XP · 무승부 +15 XP (4라운드 이상)<br>이 지역 5단계에서 ${unitById(SeasonRoutes[fleet].boss[Math.floor((n-1)/5)]).name} 합류</p>`;
    open(missionTitle(n),body,[[available?'작전 선택':'이어서 진행',()=>{
      if(prefFaction!==fleet)changeFaction(fleet);
      arenaOpen=false;stage=available?n:target;save();showMenu('stages');
    }],...(origin?[['돌아가기',origin]]:[])]);
  }
