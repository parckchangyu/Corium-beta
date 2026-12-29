// Discovery is a projection of registered rules and published assignments. No combat coefficients live here.
const SkillCatalog=(()=>{
  const alphabet=new Intl.Collator('ko-KR');
  const compare=(a,b)=>alphabet.compare(a.name,b.name)||(a.id<b.id?-1:a.id>b.id?1:0);
  const categories={passive:['세력','병과'],active:['공통','고유'],ultimate:['캡틴']};
  const factions=['union','black_comet','astra','monarch'],roles=['수호','돌격','화력','저격','제어','지원'];
  const rank=(values,key)=>{const i=values.indexOf(key);return i<0?values.length:i};
  const factionOrder=(a,b)=>rank(factions,a.id)-rank(factions,b.id);
  const roleOrder=(a,b)=>rank(roles,a)-rank(roles,b);
  // The book keeps Korean name order within each faction, role or personal group.
  function bookOrder(a,b){
    const order=categories[a.kind];
    const group=rank(order,a.category)-rank(order,b.category);
    if(group)return group;
    if(a.kind==='ultimate'||a.category==='세력'||a.category==='세력 전용')
      return rank(factions,a.factionId)-rank(factions,b.factionId)||compare(a,b);
    if(a.category==='병과')return roleOrder(a.role,b.role)||compare(a,b);
    if(a.category==='공통')return Number(b.id==='C09')-Number(a.id==='C09')||compare(a,b);
    return compare(a,b);
  }
  const tags={standard:'이동 설치',breakthrough:'이동',oath:'방어',bell:'공격 설치',damage:'공격',burst:'공격',dash:'이동',evade:'이동 방어',push:'이동 제어',pull:'이동 제어',bind:'제어',heal:'회복',
    shield:'방어',boost:'강화',mark:'공격 제어',cover:'방어',bomb:'공격 설치',grove:'회복 설치',wall:'방어 설치 제어',
    orbital:'공격',evac:'이동 방어',overdrive:'강화 공격',trap:'공격 설치',drain:'공격 회복',swap:'이동'};
  const traits={
    sacrifice:['Sacrifice','방어','보호할 아군과 수호병 모두 적의 사거리 안에 두세요'],
    pursuit:['Chain Attack','공격','첫 표적 뒤에 잔여 타격이 닿을 적을 남겨 두세요'],
    splash:['Splash','공격','적 두 기가 붙어 있을 때 사용하세요'],
    ricochet:['Ignore Cover','공격','앞줄에 가려진 적 지원병을 노리세요'],
    suppression:['Suppression','제어','적 엘리트가 진입할 빈칸을 예측해 사격하세요'],
    aid:['Relief','회복','부상당한 아군 곁에서 액션을 마치세요'],
    cooperation:['Cooperation','강화 방어','아군 엘리트와 인접하게 전선을 세우세요'],
    plunder:['Plunder','공격','광산에서 캐리어로 복귀하는 운반병을 노리세요'],
    resonance:['Resonance','회복','액션 종료까지 생존해 다음 교전에 대비하세요'],
    screen:['Cover Screen','방어','아군 호송대를 한 칸 안에서 엄호하세요'],
    brace:['Impact Dispersion','방어','근접 공격을 받는 전열에 배치하세요'],
    shell:['Ranged Armor','방어','멀리서 들어오는 사격을 받아낼 자리에 세우세요'],
    linked:['Cross Sights','공격','아군과 인접한 채 같은 전선을 공격하세요'],
    drill:['Armor Break','공격','방어력이 높은 적을 우선 표적으로 삼으세요'],
    charge:['Entry Shock','공격 이동','적이 접근할 길목으로 이동하세요'],
    sight:['Range Calibration','공격','긴 사선을 확보한 뒤 공격하세요'],
    cargo:['Cargo Hunter','공격','적재한 트루퍼의 귀환로를 노리세요'],
    finish:['Exploit Opening','공격','체력이 낮은 적부터 마무리하세요'],
    lone:['Lone Raid','공격','아군과 떨어진 측면에서 교전하세요'],
    mine:['Vein Attunement','공격','광산에 인접한 사격 위치를 확보하세요'],
    rage:['Backflow','공격','부상 상태에서 공격할 사거리를 유지하세요'],
    medic:['Field Medic','회복','부상자가 여러 명이면 가장 위급한 아군 옆에 서세요'],
    workshop:['Field Repair','회복','부상당한 트루퍼가 있는 수송로를 따라가세요'],
    root:['Vein Rooting','회복','광산 곁에서 액션을 끝내세요']
  };
  const targetNames={enemy:'적 유닛',ally:'아군 유닛',self:'자신',tile:'지정 칸',area:'지정 구역'};
  const conditions={snare:'정박 칸 밖의 빈칸에 설치합니다. 적에게는 발동 전까지 보이지 않습니다',
    backstep:'정박 칸과 장애물, 유닛을 지나갈 수 없습니다. 속박 또는 제압 중에는 사용할 수 없습니다',flash:'폭발 전에 범위를 벗어나면 실명하지 않습니다',fuse:'다른 폭탄이 붙어 있으면 지정할 수 없습니다. 대상이 쓰러지거나 철수하면 그 자리에 폭탄이 남습니다',rescue:'2~3칸 떨어진 다른 아군 엘리트를 당깁니다. 도착할 칸에 유닛이나 장애물이 있으면 사용할 수 없습니다',
    heist:'속박이나 제압 중에는 이탈할 수 없습니다. 뒤로 물러날 한 칸이 비어 있어야 하며 정박 칸으로 물러날 수 없습니다',evade:'안전한 칸이 없으면 이동 가능한 빈칸 중 무작위로 한 칸 이동합니다. 이때도 재사용 대기가 시작됩니다. 빈칸이 없거나 속박·제압 중이면 발동하지 않습니다',dash:'직선 경로와 도착 칸이 모두 비어 있어야 합니다',wall:'베이스 밖의 빈칸에 설치합니다',trap:'기존 지뢰가 없는 빈칸에 설치합니다',
    push:'대상 뒤쪽 칸이 비어 있어야 합니다',pull:'대상을 끌어올 칸이 비어 있어야 합니다',evac:'베이스 밖의 아군 엘리트와 빈 후송 지점이 필요합니다',
    swap:'이동하거나 철수하는 아군, 예측 공격이나 경계 중인 아군은 제외합니다.',shield:'자신에게 즉시 적용됩니다',boost:'자신에게 즉시 적용됩니다',overdrive:'최대 체력의 12%보다 많은 체력이 필요합니다'};
  function visible(s,seasons){return s.enabled!==false&&s.active!==false&&s.released!==false&&s.public!==false&&!s.hidden&&(!s.season||seasons.has(s.season))}
  // Both books share season visibility. A new faction needs no second roster.
  function publicUnits(){
    const seasons=new Set(Expedition.available().map(s=>s.id));
    return reviewFactions().flatMap(f=>FactionRegistry.roster(f.id)).filter(u=>visible(u,seasons));
  }
  // Display order only. FieldAbilities.list already follows faction, role and personal slots.
  // Keep the assigned order within each group, including multiple personal passives.
  function assignedActives(u){
    const id=CoriumEnergy.skill(u);
    return FieldAbilities.activeList(u).filter(s=>s.id==='C09'||s.id===id);
  }
  function unitSkills(u){
    const passive=FieldAbilities.list(u),active=assignedActives(u);
    const priority=s=>s.id==='C09'?0:s.faction?2:1;
    active.sort((a,b)=>priority(a)-priority(b));
    return {passive,active};
  }
  function entries(){
    const seasons=new Set(Expedition.available().map(s=>s.id));
    const factions=reviewFactions(),units=publicUnits();
    const shipped=globalThis.CORIUM_RELEASE?.economy||{},roles={...defaultTrooperEconomy().rolePassives,...shipped.rolePassives};
    const result=[];
    for(const kind of ['passive','active']){
      const owners=new Map();
      for(const u of units)for(const s of (kind==='active'?assignedActives:FieldAbilities.list)(u)){
        if(!owners.has(s.id))owners.set(s.id,[]);owners.get(s.id).push(u);
      }
      for(const rule of FieldAbilities.definitions(kind)){
        const s=kind==='active'?SeasonActives.configured(rule,shipped.skills||{}):rule;
        const factionId=s.faction||FactionRegistry.all().find(f=>f.passives.includes(s.id))?.id;
        if(!visible(s,seasons)||factionId&&!factions.some(f=>f.id===factionId))continue;
        const holders=(owners.get(s.id)||[]).sort(compare);
        if(!holders.length)continue;
        const info=traits[s.id]||[],meta=s.catalog||{},template=meta.previewTemplate||s.effect||s.id;
        // A shared passive may scale differently for each assigned elite.
        const extra=kind==='active'&&s.id!=='C09'?CoriumEnergy.detail(s.id):'';
        const labels=meta.tags||(tags[s.effect]||info[1]||'').split(' ').filter(Boolean);
        const describeFor=holder=>{
          if(kind==='active')return [s.description,extra].filter(Boolean).join(' · ');
          const f=FactionRegistry.get(factionId||holder?.faction);
          return s.describe?.(shipped.factions?.[f?.id]||f?.balance||{},holder,roles)||'';
        };
        result.push({...s,kind,factionId,holders,describeFor,description:describeFor(holders[0]),english:s.english||info[0]||'',template,
          category:s.category||({role:'병과',personal:'개인',faction:'세력'}[s.scope])||'공통',
          extra,tags:/기절|밀치기|밀어내|넉백|속박/.test(extra)&&!labels.includes('제어')?[...labels,'제어']:labels,tactic:meta.tactic||s.policy||info[2]||'',
          history:(meta.history||[]).filter(h=>visible(h,seasons)),revision:meta.revision||'',season:s.season||'s1'});
      }
    }
    return result.sort(compare);
  }
  const normalized=v=>String(v??'').normalize('NFC').toLocaleLowerCase().replace(/\s+/g,'');
  function matchesUnit(u,q){
    return [u.id,u.name,u.role,u.specialty,FactionRegistry.get(u.faction)?.n].some(v=>normalized(v).includes(q));
  }
  function searchUnits(pool,query){
    const q=normalized(query);
    if(!q)return pool;
    const linked=new Set(entries().filter(s=>[s.id,s.name,s.english,s.extra,s.description].some(v=>normalized(v).includes(q)))
      .flatMap(s=>s.holders.map(u=>u.id)));
    return pool.filter(u=>matchesUnit(u,q)||linked.has(u.id));
  }
  function matchingHolders(s,{faction,role,query}){
    const q=normalized(query);
    const perHolder=s.kind==='passive'&&s.holders.length&&s.describeFor;
    const bySkill=!q||[s.id,s.name,s.english,perHolder?'':s.description,...s.tags].some(v=>normalized(v).includes(q));
    // The same person must satisfy every chosen facet, including a holder name.
    const holders=s.holders.filter(u=>(!faction||u.faction===faction)&&(!role||u.role===role)&&
      (bySkill||matchesUnit(u,q)||(perHolder&&normalized(s.describeFor(u)).includes(q))));
    return {holders,bySkill};
  }
  function filter(rows,filters){
    const {kind,category,faction,role,effect}=filters;
    return rows.filter(s=>{
      if(s.kind!==kind||category&&s.category!==category||effect&&!s.tags.includes(effect))return false;
      const {holders,bySkill}=matchingHolders(s,filters);
      return holders.length>0||(!s.holders.length&&bySkill&&(!faction||s.factionId===faction)&&(!role||s.role===role));
    }).sort(bookOrder);
  }
  function ultimates(){
    const units=publicUnits();
    const meta={
      union:['STEEL WING','공격','폭격까지 2초가 걸립니다. 적의 이동 경로를 읽고 아군을 먼저 빼세요.'],
      black_comet:['CAN OPENER','제어','상대가 승리에 필요한 코리움을 모으기 직전에 사용하세요.'],
      astra:['REVOCA OMNER','이동 제어','적이 전진한 틈에 귀환시켜 광산을 확보하세요.'],
      monarch:['M00.EXE','강화','발동한 라운드부터 시간이 흐릅니다. 전선에 도착한 뒤 사용하세요.']
    };
    return factions.map(factionId=>{
      const s=CaptainOrders.specials[factionId],[english,tags,tactic]=meta[factionId];
      return {kind:'ultimate',id:factionId,category:'캡틴',template:'captain',factionId,
        name:s.name,description:s.text,icon:s.icon,english,tags:tags.split(' '),tactic,
        holders:units.filter(u=>u.faction===factionId),history:[]};
    }).filter(s=>s.holders.length);
  }
  function activeSummary(s){
    return s.brief?[s.brief,s.extra].filter(Boolean).join(' · '):s.description;
  }
  function trigger(s){if(s.owner)return '액션 중 에너지 100에서 직접 사용';
    if(s.id==='C09')return '';
    if(['dash','breakthrough','swap','heist','backstep'].includes(s.effect))
      return '자율 이동력이 남아 있어야 합니다. 예측 공격이나 경계 중에는 발동하지 않습니다.';
    if(['rescue','evac'].includes(s.effect))
      return '이동하거나 철수하는 아군, 예측 공격이나 경계 중인 아군은 제외합니다.';
    if(['area','enemy'].includes(s.target)&&!['grove','cover'].includes(s.effect))
      return '예측 공격이나 경계 중에는 해당 명령의 표적만 노립니다.';
    return '';
  }
  function facts(s){
    if(s.kind==='ultimate')return [['발동','출격한 캡틴 · '+CaptainOrders.unlock+'라운드부터'],['횟수','전투당 1회 · 비용 없음'],['사용','커맨드 예약 또는 액션 중 직접 사용']];
    if(s.kind==='passive')return [];
    const list=s.id==='C09'?[['사용','수동'],['이동','1칸']]:[['대상',s.effect==='fuse'?'적 엘리트':targetNames[s.target]||s.target],['시전 사거리',s.target==='self'?'자신':s.range+'칸']];
    if(s.radius)list.push([s.effect==='backstep'?'출발 칸 반경':'효과 반경',s.radius+'칸']);
    const powerLabel={fuse:'2명 이상일 때 피해',heist:'엘리트 사격',strip:'타격 및 탈취 상한',bloom:'회복',sap:'한 기당 회복',rescue:'구조 보호막',oath:'기본 보호막 흡수',heal:'기본 회복',grove:'매초 회복',shield:'보호막 흡수',boost:'공격력 증가',overdrive:'공격력 증가',cover:'받는 피해 감소',mark:'받는 피해 증가'};
    if(s.power)list.push([powerLabel[s.effect]||'방어 적용 전 피해',['boost','overdrive','cover','mark'].includes(s.effect)?Number((s.power*100).toFixed(2))+'%':'공격력 × '+s.power]);
    if(s.effect==='flash')list.push(['실명','2초']);
    if(s.id==='FM01')list.push(['지속','밟을 때까지']);
    else if(s.duration)list.push([['flash','fuse','orbital','bomb','bell'].includes(s.effect)?'발동 지연':'지속',s.duration+(s.durationUnit==='turn'?'턴':'초')]);
    if(s.id==='C09')list.push(['재사용',s.cooldownRounds+'라운드']);
    else list.push(['에너지','100']);
    return list;
  }
  return {categories,entries,ultimates,unitSkills,factionOrder,roleOrder,filter,facts,activeSummary,trigger,conditions,publicUnits,searchUnits,matchingHolders};
})();
