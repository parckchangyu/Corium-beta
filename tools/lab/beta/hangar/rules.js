// Read-only formation projections. Every combination is a sequencing hint,
// never an extra combat bonus. Both cost and skills come from the live roster.
const FormationTactics=(()=>{
  const themes={
    union:[['십자 화망','FU01','FU03','저격','수호','지원'],['엄호 전진','FU02','FU04','돌격','FU05','지원']],
    black_comet:[['고철 덫','SB02','FB01','지원','돌격','FB05'],['수송대 습격','FB03','FB04','제어','돌격','지원']],
    astra:[['순환 회복','FA01','SA02','수호','저격','FA05'],['생명 분배','FA04','FA03','수호','화력','돌격']],
    monarch:[['왕실 선봉','FM01','FM02','수호','지원','화력'],['연쇄 계승','FM03','FM04','FM05','지원','화력']]
  };
  // Require two different actors, even if one hero has both actions.
  const sequences=[
    ['FU05','돌격','섬광 돌입','경계 중인 적의 발밑에 섬광탄을 던지고 폭발 직후 돌입하세요'],
    ['FB05','FB01','불붙은 미끼','도화선이 붙은 적을 갈고리로 다른 적 곁에 끌어오세요'],
    ['FA05','C04','가시 몰이','적 뒤에 가시 덫을 깔고 밀어 넣어 체력을 흡수하세요'],
    ['FM05','FM02','기사 교대','퇴로 각인으로 빈자리를 남기고 같은 액션에서 기사단 돌파로 진입하세요'],
    ['FM05','FM04','연속 참격','선봉이 빠진 칸으로 들어가 계승을 받고 왕로 개척을 쓰세요'],
    ['FU01','FU03','십자 화망','같은 적에게 표식을 걸고, 다른 아군의 사선이 겹칠 때 협공하세요'],
    ['FU02','FU04','엄호 전진','적이 포위하기 전에 아군을 와이어로 당겨 엄호 범위에 넣으세요'],
    ['FB03','C05','수송대 습격','짐을 실은 적을 속박하세요. 등 뒤를 비워 화물을 털고 빠지세요'],
    ['FB03','FB04','약탈 분담','한 명은 운반병의 짐을 노리고 다른 한 명은 호위병의 보호막을 뜯으세요'],
    ['FB04','C01','장갑 탈취','앞줄의 보호막을 먼저 걷어 낸 뒤 같은 적에게 강타를 넣으세요'],
    ['FA04','FA03','생명 분배','체력을 나눠 준 대원에게 회복을 돌려주세요'],
    ['FM03','FM04','연쇄 계승','계승을 전해 왕로 개척을 강화하고 다음 라운드에 그 칸을 밟으세요'],
    ['SB02','FB01','한 칸의 함정','빈칸에 지뢰를 먼저 깔고 적을 그 칸으로 한 칸 끌어오세요'],
    ['FA01','SA02','순환 회복','씨앗 위에 전이 담당을 세우고 부상자와 자리를 바꾸세요'],
    ['FM01','FM02','왕실 선봉','먼저 깃발을 세우고 직선 경로가 빈 곳에서 돌파하세요'],
    ['FM01','C03','기동 계승','같은 직선의 빈칸에 깃발을 세우고 다른 대원이 그 칸으로 돌진하세요'],
    ['FM02','SM01','서약의 전열','돌파로 먼저 계승한 기사에게 서약의 방패를 씌우세요'],
    ['FU01','C01','일점 돌파','표식을 먼저 걸고 적에게 붙어 강타로 마무리하세요'],
    ['C05','SU01','좌표 고정','적이 광산 앞에 멈출 때 속박하고 포격으로 퇴로를 덮으세요'],
    ['C05','FB02','폭탄 봉쇄','적이 움직이지 못할 때 발밑에 폭탄을 던지세요'],
    ['C05','SM02','집행 예고','속박으로 적을 고정하고 그 칸을 심판의 종 중심으로 지정하세요'],
    ['FU02','SU02','후송 전선','아군이 모인 곳에서 엄호하고 위험한 대원만 베이스로 돌려보내세요'],
    ['FA01','수호','생명의 방벽','수호병이 길목을 지키는 동안 발밑에 씨앗을 놓으세요'],
    ['수호','저격','방패 너머','수호병을 앞에 세우고 그 뒤에서 적 후열을 저격하세요'],
    ['C05','돌격','추격 봉쇄','적 운반병을 속박한 뒤 돌격병으로 귀환로를 가로막으세요'],
    ['수호','지원','인접 지원','수호병 곁에 지원병을 두고 액션이 끝날 때까지 자리를 지키세요'],
    ['C05','화력','고정 사격','이동을 묶은 적을 겨누고 주변에 모인 대원까지 노리세요']
  ];
  const skills=u=>FieldAbilities.activeList(u).filter(s=>s.id!=='C09');
  const action=(u,key)=>skills(u).find(s=>s.id===key)?.name||key;
  const fits=(u,key)=>u.role===key||skills(u).some(s=>s.id===key);
  function combos(units){
    const result=[];
    for(const [key,second,title,tip] of sequences){
      for(const a of units){
        if(!fits(a,key))continue;
        const b=units.find(u=>u.id!==a.id&&fits(u,second));
        if(!b)continue;
        result.push({a,b,title,tip,first:action(a,key),second:action(b,second)});break;
      }
    }
    return result;
  }
  function analyze(ids){
    const units=ids.map(unitById),pairs=[];
    for(const [i,a] of units.entries())for(const b of units.slice(i+1)){
      const cost=a.cost+b.cost;
      const keep=a.cost<=b.cost?a:b;
      const alternatives=units.filter(u=>u.id!==a.id&&u.id!==b.id&&keep.cost+u.cost<=CFG.openingCorium);
      pairs.push({a,b,cost,gap:Math.max(0,cost-CFG.openingCorium),keep,alternatives});
    }
    pairs.sort((a,b)=>a.cost-b.cost);
    const ready=pairs.filter(p=>!p.gap).length;
    const ranged=units.filter(u=>u.rng>1).length,swift=units.filter(u=>u.mov>=4).length;
    const close=units.length-ranged,reach=Math.max(0,...units.map(u=>u.rng));
    const guard=units.some(u=>u.role==='수호'),aid=units.some(u=>u.role==='지원');
    const links=combos(units);
    let strength='',weakness='';
    if(units.length){
      strength=ready?'시작 자원으로 두 명을 함께 보낼 조합이 '+ready+'가지예요':
        swift>=2?'이동 4칸 이상이 '+swift+'명이라 두 광산에 빠르게 접근해요':
        reach===3?'사거리 3칸의 저격으로 후열을 견제해요':
        guard&&aid?'수호와 지원을 붙여 전선을 오래 지켜요':
        ranged&&close?'근접과 원거리를 나눠 교대로 압박해요':
        aid?'부상한 아군과 지원병을 붙여 회복을 노려요':
        close?'근거리 승부에 집중해 적의 길목을 막아요':'거리를 벌려 여러 방향에서 사선을 만들어요';
      weakness=!ranged?'원거리 공격이 없어요 · 엄폐물을 따라 접근하세요':
        !guard?'수호병이 없어요 · 넓은 곳에서 집중 공격을 피하세요':
        !swift?'이동 4칸 이상이 없어요 · 가까운 광산부터 지키세요':
        !aid?'지원병이 없어요 · 부상자는 미리 철수시키세요':
        !ready&&pairs.length?'동시 출격에 최소 ◆'+pairs[0].gap+' 부족해요 · 첫 대원을 먼저 정하세요':
        '병력을 나누면 서로 엄호하기 어려워요';
    }
    return {units,pairs,ready,ranged,swift,reach,links,strength,weakness};
  }
  function suggestions(team,owned){
    const roster=FactionRegistry.roster(team);
    return themes[team].map(([name,...slots])=>{
      const chosen=[];
      for(const key of slots){
        const list=roster.filter(u=>!chosen.includes(u)&&fits(u,key));
        const score=u=>owned.includes(u.id)?0:1;
        const first=list.sort((a,b)=>score(a)-score(b)||a.cost-b.cost)[0];
        if(first)chosen.push(first);
      }
      // The first two seats are the theme's combo. Fill a missing role
      // with an owned reserve when possible, without forgoing either core.
      const ids=chosen.map(u=>u.id);
      for(const id of [...owned,...roster.map(u=>u.id)])if(!ids.includes(id)&&ids.length<DECK_SIZE)ids.push(id);
      const filled=ids.map(id=>owned.includes(id)?id:null);
      for(let i=0;i<filled.length;i++){
        if(filled[i])continue;
        const alternatives=roster.filter(u=>owned.includes(u.id)&&!filled.includes(u.id));
        const role=unitById(ids[i]).role;
        alternatives.sort((a,b)=>Number(b.role===role)-Number(a.role===role)||a.cost-b.cost);
        filled[i]=alternatives[0]?.id;
      }
      return {name,ids,filled:filled.every(Boolean)?filled:null};
    });
  }
  // Only the roster and seat order travel. No player names, progression
  // or unlock data enter the code. Reject duplicates and foreign IDs.
  function valid(ids,team){
    return Array.isArray(ids)&&ids.length===DECK_SIZE&&new Set(ids).size===DECK_SIZE&&
      ids.every(id=>FactionRegistry.roster(team).some(u=>u.id===id));
  }
  function encode(ids,team){
    return valid(ids,team)?'CR1-'+ids[0][0]+ids.map(id=>id.slice(1)).join(''):'';
  }
  function decode(code){
    const m=typeof code==='string'&&/^CR1-([UBAM])((?:[0-9]{2})+)$/.exec(code.trim().toUpperCase());
    if(!m||m[2].length!==DECK_SIZE*2)return null;
    const ids=m[2].match(/../g).map(s=>m[1]+s);
    const team=FactionRegistry.active().find(f=>valid(ids,f.id))?.id;
    return team?{team,ids}:null;
  }
  return {analyze,suggestions,skills,encode,decode,valid};
})();
