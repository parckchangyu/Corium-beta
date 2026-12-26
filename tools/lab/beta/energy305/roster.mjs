// The rule registry keeps the original skill definitions for training and replays.
// All player-facing lists use the same assigned automatic skill as live combat.
export async function installEnergyRoster(patch,one){
  await patch('territos/factions/actives.js',s=>{
    s=one(s,'액션 중 누르면 사거리 안에서','사거리 안에서');
    // The live detail now states the shared mark/stun multiplier.
    s=one(s,'아군과 사거리가 겹친 적 타격 · 표식 시 ×1.5','아군과 사거리가 겹친 적 타격');
    s=one(s,'다른 아군 엘리트도 기본 공격할 수 있는 적을 함께 조준합니다. 집중 사격 표식이 남아 있으면 위력이 1.5배가 됩니다',
      '다른 아군 엘리트도 기본 공격할 수 있는 적을 함께 조준합니다');
    return one(s,'한 칸 자동 회피 · 적 사거리 밖 우선','직접 사용 · 적 사거리 밖 한 칸 우선');
  });
  await patch('territos/v17/skill-catalog.js',s=>{
    s=one(s,'  function unitSkills(u){',`  function assignedActives(u){
    const id=CoriumEnergy.skill(u);
    return FieldAbilities.activeList(u).filter(s=>s.id==='C09'||s.id===id);
  }
  function unitSkills(u){`);
    s=one(s,'active=FieldAbilities.activeList(u);','active=assignedActives(u);');
    s=one(s,"(kind==='active'?FieldAbilities.activeList:FieldAbilities.list)(u)","(kind==='active'?assignedActives:FieldAbilities.list)(u)");
    s=one(s,'        const describeFor=holder=>{',`        const extra=kind==='active'&&s.id!=='C09'?CoriumEnergy.detail(s.id):'';
        const labels=meta.tags||(tags[s.effect]||info[1]||'').split(' ').filter(Boolean);
        const describeFor=holder=>{`);
    s=one(s,"if(kind==='active')return s.description||'';","if(kind==='active')return [s.description,extra].filter(Boolean).join(' · ');");
    s=one(s,"tags:meta.tags||(tags[s.effect]||info[1]||'').split(' ').filter(Boolean),",
      "extra,tags:/기절|밀치기|밀어내|넉백|속박/.test(extra)&&!labels.includes('제어')?[...labels,'제어']:labels,");
    s=one(s,"[s.id,s.name,s.english].some","[s.id,s.name,s.english,s.extra].some");
    s=one(s,"swap:'다른 아군 엘리트를 선택합니다'","swap:'이동하거나 철수하는 아군, 예측 공격이나 경계 중인 아군은 제외합니다.'");
    s=one(s,'  function facts(s){',`  function activeSummary(s){
    return s.brief?[s.brief,s.extra].filter(Boolean).join(' · '):s.description;
  }
  function trigger(s){
    if(s.id==='C09')return '';
    if(['dash','breakthrough','swap','heist','backstep'].includes(s.effect))
      return '자율 이동력이 남아 있어야 합니다. 예측 공격이나 경계 중에는 발동하지 않습니다.';
    if(['rescue','evac'].includes(s.effect))
      return '이동하거나 철수하는 아군, 예측 공격이나 경계 중인 아군은 제외합니다.';
    if(['area','enemy'].includes(s.target)&&!['grove','cover'].includes(s.effect))
      return '예측 공격이나 경계 중에는 해당 명령의 표적만 노립니다.';
    return '';
  }
  function facts(s){`);
    s=one(s,'roleOrder,filter,facts,conditions','roleOrder,filter,facts,activeSummary,trigger,conditions');
    s=one(s,"[['대상','자동'],['이동','1칸']]","[['사용','수동'],['이동','1칸']]");
    return one(s,`    if(s.castTime&&!FieldAbilities.isAutomatic(s.id))list.push(['예약 시전',s.castTime+'초']);
    if(s.cooldownRounds)list.push(['재사용',s.cooldownRounds+'라운드']);`,`    if(s.id==='C09')list.push(['재사용',s.cooldownRounds+'라운드']);
    else list.push(['에너지','100']);`);
  });
  await patch('territos/v17/skill-book.js',s=>{
    s=one(s,'패시브 ${passive.length} · 액티브 ${active.length}',
      "패시브 ${passive.length} · 회피 ${active.filter(s=>s.id==='C09').length} · 자동 ${active.filter(s=>s.id!=='C09').length}");
    s=one(s,"s.kind==='active'?'액티브':'패시브'","s.kind==='active'?(s.id==='C09'?'수동 회피':'자동 액티브'):'패시브'");
    s=one(s,'autoCast=FieldAbilities.isAutomatic(s.id)',"autoCast=s.id!=='C09'");
    s=one(s,"'예약 시전':'예약',",'');
    s=one(s,"const notes=[s.description,SkillCatalog.conditions[s.effect],!autoCast&&s.target!=='self'?'시야가 닿는 곳만 지정 가능':'',",
      `const notes=[s.description,SkillCatalog.conditions[s.effect],SkillCatalog.trigger(s),
    autoCast?'액션 중 시간이 흐르면 충전되고 공격과 피격으로 더 빨리 찹니다. 에너지 100에서 조건에 맞는 대상을 찾아 자동으로 발동합니다. 남은 에너지는 다음 라운드로 이어집니다.':'',
    autoCast&&s.target!=='self'?'시야가 닿는 곳만 대상으로 삼습니다.':'',`);
    s=one(s,'esc(s.brief||s.description)','esc(SkillCatalog.activeSummary(s))');
    s=one(s,"autoCast?'액션 전용 · 자동 지정':'예약 · 즉시 시전'","autoCast?'액션 전용 · 자동':'액션 전용 · 수동'");
    // This obsolete branch in the passive/ultimate panel also advertised command reservations.
    const stale=s.split('\n').find(line=>line.includes('커맨드 예약 시전 · 액션 중 즉시 시전'));
    if(stale)s=one(s,stale+'\n','');
    s=one(s,'desc.textContent=s.brief||descriptionLines(s.description);','desc.textContent=SkillCatalog.activeSummary(s);');
    return one(s,"(FieldAbilities.isAutomatic(s.id)?'액션 전용 · 자동 지정':'예약 · 즉시')+' · '+SkillCatalog.facts(s).filter(([k])=>!['대상','예약 시전'].includes(k))",
      "(s.id==='C09'?'액션 전용 · 수동':'액션 전용 · 자동')+' · '+SkillCatalog.facts(s).filter(([k])=>k!=='대상')");
  });
  await patch('territos/v17/expedition.js',s=>{
    const begin=s.indexOf("      ['스킬','언제 직접 사용할 수 있나요?'");
    const end=s.indexOf("      ['병과','병과마다 어떤 역할을 맡나요?'",begin);
    if(begin<0||end<=begin)throw Error('Missing skill guide');
    return one(s,s.slice(begin,end),`      ['스킬','어떤 스킬이 자동으로 발동하나요?',[
        ['패시브','세력과 병과에 따른 효과가 조건에 맞으면 발동합니다. 일부 엘리트에게는 개인 패시브도 있습니다.'],
        ['자동 액티브','엘리트마다 공통 또는 세력 전용 스킬을 하나씩 갖고 있습니다. 액션 중 에너지가 100이 되면 조건에 맞는 대상이나 위치를 찾아 자동으로 사용합니다.'],
        ['에너지','액션 중 시간이 지나거나 공격하거나 피해를 받으면 충전됩니다. 남은 에너지는 다음 라운드로 이어집니다.'],
        ['긴급 회피','액션 중 직접 누르면 주변 8칸 중 적 사거리 밖의 빈칸으로 우선 이동합니다. 모두 위험하면 무작위 빈칸으로 이동합니다. 빈칸이 없으면 발동하지 않습니다. 사용 후 3라운드 뒤에 다시 쓸 수 있습니다.'],
        ['필살기','캡틴의 특수 명령은 전투당 한 번, 커맨드에서 예약하거나 액션 중 직접 사용할 수 있습니다.']],
        '엘리트 도감에서 자동 액티브를 눌러 대상과 효과를 확인하고 시연을 살펴보세요.'],
`);
  });
  await patch('beta-portal.js',s=>{
    s=one(s,"'\\n액티브　'+names(FieldAbilities.activeList(u))",
      "'\\n자동　'+names(SkillCatalog.unitSkills(u).active.filter(s=>s.id!=='C09'))+'　·　수동　긴급 회피'");
    return one(s,'자동으로 발동하는 패시브, 직접 쓰는 액티브, 캡틴의 특수 명령을 살펴보세요',
      '패시브와 자동 액티브, 직접 쓰는 긴급 회피와 캡틴 필살기를 살펴보세요');
  });
  await patch('territos/v17/shell.js',s=>{
    s=one(s,"['08B','스킬 예약 실패','명령 순서']","['08B','스킬 발동 조건','에너지와 자동 액티브']");
    s=one(s,"unit.role===key||unit.activeSkills?.includes(key)","unit.role===key||CoriumEnergy.skill(unit)===key");
    s=one(s,"const skills=u=>FieldAbilities.activeList(u).filter(s=>s.id!=='C09');",
      "const skills=u=>FieldAbilities.activeList(u).filter(s=>s.id!=='C09'&&(!globalThis.CoriumEnergy||s.id===CoriumEnergy.skill(u)));");
    s=one(s,"['FA05','C04']","['FA05','FA02']");
    s=one(s,"['FA05','C04','가시 몰이','적 뒤에 덫을 깔고 넉백으로 밀어 넣기']",
      "['FA05','FA02','가시 길목','장벽으로 우회로를 막고 좁은 길에 덫 설치']");
    s=one(s,"['C05','SU01','좌표 고정','광산 앞에서 속박 후 퇴로 포격']",
      "['FU05','SU01','섬광 포격','광산에 모인 적에게 실명과 광역 폭격']");
    s=one(s,'<optgroup label="액티브 전술">','<optgroup label="자동 액티브">');
    s=one(s,'    function comparison(){',`    function automatic(u){
      const s=u&&skills(u)[0];
      if(!s)return '';
      const condition=SkillCatalog.conditions?.[s.effect];
      const text=[s.brief||s.description,globalThis.CoriumEnergy?.detail(s.id),condition,SkillCatalog.trigger?.(s)].filter(Boolean).join(' · ');
      return '<p class="fgAuto"><b>'+s.name+'</b> · '+(s.faction?'세력 전용':'공통')+' · 에너지 100에 자동 발동<br>'+text+'</p>';
    }
    function comparison(){`);
    s=one(s,'<p>탑승석과 후보를 선택하세요</p>','${automatic(out&&unitById(out))}<p>탑승석과 후보를 선택하세요</p>');
    s=one(s,"const actions=u=>u?skills(u).map(s=>s.name).join(' · '):'';","const actions=u=>u?skills(u)[0]?.name:'';");
    s=one(s,'<p>${a?actions(a)+\' → \':\'\'}<b>${actions(b)}</b></p>','${automatic(b)}');
    return one(s,'<p>${a?`${a.name} · ${rarity(out)} → `:\'\'}<b>${b.name} · ${rarity(to)}</b></p>',
      '<p>${a?`${a.name} · ${rarity(out)} · ${actions(a)} → `:\'\'}<b>${b.name} · ${rarity(to)}</b></p>');
  });
}
