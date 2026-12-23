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
    ['FU05','돌격','섬광 돌입','경계 중인 적에게 섬광탄을 터뜨린 뒤 돌입'],
    ['FB05','FB01','불붙은 미끼','도화선이 붙은 적을 무리로 끌어오기'],
    ['FA05','C04','가시 몰이','적 뒤에 덫을 깔고 넉백으로 밀어 넣기'],
    ['FM05','FM02','기사 교대','퇴로 각인으로 비운 칸에 즉시 돌파'],
    ['FM05','FM04','연속 참격','선봉이 비운 칸에서 계승 후 왕로 개척'],
    ['FU01','FU03','십자 화망','아군 둘의 사거리가 겹친 적에게 표식 후 협공'],
    ['FU02','FU04','엄호 전진','위험한 아군을 엄호 범위로 당기기'],
    ['FB03','C05','수송대 습격','운반병 속박 후 퇴로를 비우고 화물 약탈'],
    ['FB03','FB04','약탈 분담','운반병의 화물과 호위병의 보호막을 동시에 탈취'],
    ['FB04','C01','장갑 탈취','보호막을 뜯은 적에게 강타'],
    ['FA04','FA03','생명 분배','체력을 나눈 대원을 이슬 정화로 회복'],
    ['FM03','FM04','연쇄 계승','계승 후 왕로 개척 · 다음 라운드에 같은 칸 진입'],
    ['SB02','FB01','한 칸의 함정','지뢰를 설치한 칸으로 적을 당기기'],
    ['FA01','SA02','순환 회복','씨앗 위에서 부상자와 자리 교환'],
    ['FM01','FM02','왕실 선봉','깃발을 세운 뒤 빈 직선으로 돌파'],
    ['FM01','C03','기동 계승','직선상에 깃발 설치 후 다른 기사로 돌진'],
    ['FM02','SM01','돌파 호위','돌파한 기사에게 왕실 호위 · 보호막 ×1.5'],
    ['FU01','C01','일점 돌파','표식을 찍은 적에게 접근 후 강타'],
    ['C05','SU01','좌표 고정','광산 앞에서 속박 후 퇴로 포격'],
    ['C05','FB02','폭탄 봉쇄','속박한 적의 발밑에 폭탄 투척'],
    ['C05','SM02','집행 예고','속박한 적을 심판의 종 한가운데로 지정'],
    ['FU02','SU02','후송 전선','엄호 중인 아군 중 부상자만 후송'],
    ['FA01','수호','생명의 방벽','길목을 지키는 수호병 발밑에 씨앗 설치'],
    ['수호','저격','방패 너머','수호병 뒤에서 적 후열 저격'],
    ['C05','돌격','추격 봉쇄','운반병 속박 후 돌격병으로 귀환로 차단'],
    ['수호','지원','인접 지원','액션 종료까지 수호병 곁에 지원병 배치'],
    ['C05','화력','고정 사격','적을 속박하고 주변까지 타격']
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
