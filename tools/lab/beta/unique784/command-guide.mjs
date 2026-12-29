// Keep C09 available to the engine and to the timed dodge lesson. In the
// skill book, unit dossiers and tokens, publish only the owner's signature.
export async function installCommandGuide(patch,one){
  await patch('territos/v17/skill-catalog.js',s=>{
    s=one(s,"active:['공통','고유']","active:['고유']");
    s=one(s,"return FieldAbilities.activeList(u).filter(s=>s.id==='C09'||s.id===id);",
      "return FieldAbilities.activeList(u).filter(s=>s.id===id&&s.owner===u.id);");
    return one(s,`    const priority=s=>s.id==='C09'?0:s.faction?2:1;
    active.sort((a,b)=>priority(a)-priority(b));
`,'');
  });
  await patch('territos/v17/skill-book.js',s=>{
    s=one(s," · 회피 ${active.filter(s=>s.id==='C09').length} · 고유 ${active.filter(s=>s.id!=='C09').length}",
      " · 고유 ${active.length}");
    s=one(s,"(s.id==='C09'?'수동 회피':'고유')","'고유'");
    return one(s,"(s.id==='C09'&&s.holders.find(u=>u.id==='U01')||s.holders[0])?.id","s.holders[0]?.id");
  });
  // The saved press stance controls the initial approach only.
  await patch('territos/v17/shell.js',s=>{
    s=one(s,"const stances={press:'추격',","const stances={press:'전진',");
    return one(s,'아군과 2칸 이내를 유지하며 추격','아군과 2칸 이내를 유지하며 접근');
  });
  await patch('territos/v17/expedition.js',s=>{
    s=one(s,'에너지가 차면 스킬을 자동으로 쓰고, 지휘관은 긴급 회피와 캡틴 필살기를 사용할 수 있습니다.',
      '고유 스킬은 조건에 맞으면 자동으로 발동합니다. 긴급 회피와 추격은 직접 누르세요.');
    s=one(s,'그 칸에 적이 들어오면 공격하고, 빠져나가면 따라가지 않습니다.',
      '적이 빠져나가면 그 칸을 지킵니다. 공격하던 적을 따라가려면 액션 중 추격을 누르세요.');
    s=one(s,'이번 액션 내내 그 칸을 노립니다.','추격 명령을 내리기 전까지 그 칸을 노립니다.');
    s=one(s,'다른 칸으로 떠나면 빈자리를 계속 지켜봅니다.','적이 떠나면 원래 칸을 지키거나 추격을 눌러 따라갈 수 있습니다.');
    s=one(s,'적에게 다가가거나 쫓아갈 때는 이동력만큼 더 움직일 수 있습니다.',
      '교전을 시작할 때 이동력만큼 더 다가갈 수 있습니다.');
    s=one(s,'적이 멀어지면 남은 이동력으로 접근하거나 다른 적을 찾습니다.',
      '공격하던 적이 사거리 밖으로 나가면 자동으로 쫓지 않습니다. 남은 이동력으로 따라가려면 추격을 누르세요.');
    const dodge=s.split('\n').find(line=>line.includes("['긴급 회피','액션 중 직접 누르면"));
    if(!dodge)throw Error('Missing emergency dodge topic');
    s=one(s,dodge+'\n','');
    const skills="      ['스킬','고유 스킬은 어떻게 쓰나요?',[";
    return one(s,skills,`      ['액션 명령','전투 중에 어떻게 지휘하나요?',[
        ['사용 방법','모든 엘리트가 액션 중에 사용할 수 있습니다. 아군을 선택하고 원하는 명령을 직접 누르세요.'],
        ['긴급 회피','주변 8칸 중 적 사거리 밖의 빈칸으로 한 칸 이동합니다. 모두 위험하면 무작위 빈칸으로 이동합니다. 빈칸이 없으면 제자리에 머뭅니다.'],
        ['추격','공격하던 적을 남은 이동력만큼 따라갑니다. 사거리에 들어오면 남은 횟수만큼 공격합니다. 경계 중에는 쓸 수 없습니다.'],
        ['재사용','긴급 회피와 추격은 각각 3라운드 뒤에 다시 쓸 수 있습니다. 고유 스킬의 에너지는 쓰지 않습니다.']],
        '2라운드에 추격을 쓰면 5라운드부터 다시 쓸 수 있습니다. 긴급 회피는 따로 사용할 수 있습니다.'],
`+skills);
  });
  await patch('beta-portal.js',s=>{
    s=one(s,"names(SkillCatalog.unitSkills(u).active.filter(s=>s.id!=='C09'))+'　·　수동　긴급 회피'",
      "names(SkillCatalog.unitSkills(u).active)+'\\n액션 명령　긴급 회피 · 추격'");
    s=one(s,'패시브와 고유 스킬, 직접 쓰는 긴급 회피와 캡틴 필살기를 살펴보세요',
      '패시브와 고유 스킬, 캡틴 필살기를 살펴보세요');
    s=one(s,'긴급 회피는 지휘관이 직접 사용해요','긴급 회피와 추격은 액션 중 직접 내리는 명령이에요');
    return one(s,'고유 스킬과 별개로 긴급 회피를 쓸 수 있어요\\n훈련 목록에서 멈춤 없이 연습해 보세요',
      '공격하던 적이 멀어지면 추격을 눌러 보세요\\n두 명령은 각각 3라운드 뒤에 다시 쓸 수 있어요');
  });
}
