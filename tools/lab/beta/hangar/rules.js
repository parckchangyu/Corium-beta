// Formation is a read-only projection of the live roster. Only the four
// highlighted follow-ups have additional combat rules, resolved at cast time.
const FormationTactics=(()=>{
  const themes={
    union:[['십자 화망','FU01','FU03','저격','수호','지원'],['엄호 전진','FU02','FU04','돌격','FU05','지원']],
    black_comet:[['고철 덫','SB02','FB01','지원','돌격','FB05'],['수송대 습격','FB03','FB04','제어','돌격','지원']],
    astra:[['순환 회복','FA01','SA02','수호','저격','FA05'],['생명 분배','FA04','FA03','수호','화력','돌격']],
    monarch:[['기사 교대','FM05','FM02','FM01','지원','화력'],['연쇄 계승','FM03','FM04','FM05','지원','화력']]
  };
  // Require two different actors, even if one hero has both actions.
  const sequences=[
    ['FU05','돌격','섬광 돌입','경계 중인 적에게 섬광탄을 터뜨린 뒤 돌입'],
    ['FB05','FB01','불붙은 미끼','도화선이 붙은 적을 무리로 끌어오기'],
    ['FA05','C04','가시 몰이','적 뒤에 덫을 깔고 넉백으로 밀어 넣기'],
    ['FM05','FM02','기사 교대','각인에 돌파해 인접한 적 한 기 추가 타격'],
    ['FM05','FM04','연속 참격','선봉이 비운 칸에서 계승 후 왕로 개척'],
    ['FU01','FU03','십자 화망','표식 적을 협공해 옆 적 한 기에도 표식'],
    ['FU02','FU04','엄호 전진','위험한 아군을 엄호 범위로 당기기'],
    ['FB03','C05','수송대 습격','운반병 속박 후 퇴로를 비우고 화물 약탈'],
    ['FB03','FB04','약탈 분담','운반병의 화물과 호위병의 보호막을 동시에 탈취'],
    ['FB04','C01','장갑 탈취','보호막을 뜯은 적에게 강타'],
    ['FA04','FA03','생명 분배','체력을 나눈 대원을 이슬 정화로 회복'],
    ['FM03','FM04','연쇄 계승','계승 후 왕로 개척 · 다음 라운드부터 표식 활성'],
    ['SB02','FB01','한 칸의 함정','아군 지뢰로 끌어와 폭발 후 2초 속박'],
    ['FA01','SA02','순환 회복','씨앗 위로 부상자 교대 · 즉시 추가 회복'],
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
  const followUps={'FU01/FU03':'표식 전파','SB02/FB01':'지뢰 속박','FA01/SA02':'즉시 개화','FM05/FM02':'교대 참격'};
  const coverage={
    '기동':u=>u.mov>=4||['C03','SA02','FM02','FM05'].some(k=>fits(u,k)),
    '원거리':u=>u.rng>=2,
    '제어':u=>u.role==='제어'||['C04','C05','FU05','FA02','FA05','FB01'].some(k=>fits(u,k)),
    '보호':u=>['지원','수호'].includes(u.role)||['SM01','FU04','FU02','FA03','FA04','FA01','SU02'].some(k=>fits(u,k))
  };
  function combos(units){
    const result=[];
    for(const [key,second,title,tip] of sequences){
      for(const a of units){
        if(!fits(a,key))continue;
        const b=units.find(u=>u.id!==a.id&&fits(u,second));
        if(!b)continue;
        const extra=followUps[key+'/'+second]||'';
        result.push({a,b,title,tip,extra,first:action(a,key),second:action(b,second)});break;
      }
    }
    return result.sort((a,b)=>Number(!!b.extra)-Number(!!a.extra));
  }
  function analyze(ids){
    const units=ids.map(unitById),pairs=[];
    for(const [i,a] of units.entries())for(const b of units.slice(i+1)){
      const cost=Math.min(a.cost,b.cost);
      const rest=units.filter(u=>u!==a&&u!==b);
      // Opening redraw replaces both cards with two from the other three.
      let redrawReady=0,redrawPairs=0;
      for(const [j,x] of rest.entries())for(const y of rest.slice(j+1)){
        redrawPairs++;
        if(Math.min(x.cost,y.cost)<=CFG.openingCorium)redrawReady++;
      }
      pairs.push({a,b,cost,gap:Math.max(0,cost-CFG.openingCorium),redrawReady,redrawPairs});
    }
    pairs.sort((a,b)=>a.cost-b.cost);
    const ready=pairs.filter(p=>!p.gap).length;
    const ranged=units.filter(u=>u.rng>1).length,swift=units.filter(u=>u.mov>=4).length;
    const close=units.length-ranged,reach=Math.max(0,...units.map(u=>u.rng));
    const guard=units.some(u=>u.role==='수호'),aid=units.some(u=>u.role==='지원');
    const links=combos(units);
    const counts=Object.fromEntries(Object.entries(coverage).map(([k,test])=>[k,units.filter(test).length]));
    const strength=links.find(v=>v.extra)?.extra||(guard&&aid?'수호·지원 전선':swift>=2?'광산 선점':reach===3?'후열 저격':close&&ranged?'근접·원거리 엄호':close?'근접 압박':'원거리 화망');
    const weakness=!ranged?'원거리 부재 · 엄폐물로 접근':
      !counts.보호?'보호 수단 부족 · 조기 철수':
      !counts.기동?'낮은 기동성 · 근처 광산 사수':
      !counts.제어?'제어 부재 · 퇴로 선점':
      !ready&&pairs.length?'첫 출격에 ◆'+pairs[0].gap+' 부족':
      !guard?'수호 부재 · 집중 공격 주의':'분산 시 고립 주의';
    return {units,pairs,ready,ranged,swift,reach,links,counts,strength:units.length?strength:'',weakness:units.length?weakness:''};
  }
  function differences(before,after){
    const fresh=(a,b)=>a.links.filter(l=>!b.links.some(x=>x.title===l.title));
    return {gained:fresh(after,before),lost:fresh(before,after)};
  }
  // Complete a real two-cast link while leaving the captain and any
  // existing cast holder in place. Never save the proposed seats here.
  function complete(ids,team,owned){
    if(!valid(ids,team))return null;
    const keys=themes[team][0].slice(1,3);
    const pair=keys.map(k=>{
      const here=ids.find(id=>fits(unitById(id),k));
      if(here)return here;
      return FactionRegistry.roster(team).filter(u=>fits(u,k))
        .sort((a,b)=>Number(owned.includes(b.id))-Number(owned.includes(a.id))||a.cost-b.cost)[0].id;
    });
    const missing=pair.filter(id=>!ids.includes(id));
    if(!missing.length)return null;
    const base=analyze(ids),options=[];
    function fill(list,n){
      if(n<missing.length){
        for(let i=1;i<list.length;i++){
          if(pair.includes(list[i]))continue;
          const next=list.slice();next[i]=missing[n];fill(next,n+1);
        }
        return;
      }
      const after=analyze(list);
      const gaps=Object.keys(coverage).filter(k=>base.counts[k]&&!after.counts[k]).length;
      options.push({ids:list,gaps,lost:differences(base,after).lost.length,ready:after.ready});
    }
    fill(ids,0);
    return options.sort((a,b)=>a.gaps-b.gaps||a.lost-b.lost||b.ready-a.ready)[0];
  }
  // Do not change captain or mutate a preset when exploring a missing role.
  function reinforce(ids,team,owned,need){
    if(!Object.hasOwn(coverage,need)||!ids.length)return null;
    const base=analyze(ids),available=FactionRegistry.roster(team).filter(u=>!ids.includes(u.id)&&coverage[need](u));
    const options=[];
    for(const u of available){
      const start=ids.length<DECK_SIZE?ids.length:1;
      for(let seat=start;seat<=Math.min(ids.length,DECK_SIZE-1);seat++){
        const copy=ids.slice();copy[seat]=u.id;
        const next=analyze(copy);
        if(next.counts[need]<=base.counts[need])continue;
        const {gained,lost}=differences(base,next);
        const count=links=>links.reduce((n,l)=>n+(l.extra?4:1),0);
        const gaps=Object.keys(coverage).filter(k=>base.counts[k]&&!next.counts[k]).length;
        options.push({seat,id:u.id,owned:owned.includes(u.id),gaps,delta:count(gained)-count(lost),ready:next.ready,cost:u.cost});
      }
    }
    return options.sort((a,b)=>Number(b.owned)-Number(a.owned)||a.gaps-b.gaps||b.delta-a.delta||b.ready-a.ready||a.cost-b.cost)[0]||null;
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
      return {name,ids,filled:filled.every(Boolean)?filled:null,extra:followUps[slots[0]+'/'+slots[1]]};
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
  return {analyze,differences,reinforce,complete,suggestions,skills,encode,decode,valid};
})();
