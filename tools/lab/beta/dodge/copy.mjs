// Late BETA display adapter. Keep the skill IDs and serialization used by
// the match engine intact. The miniature casts through the same input API.
export async function installDodgeCopy(patch,one){
  await patch('territos/factions/actives.js',s=>{
    s=one(s,'"C09":"주변 8방향 빈칸으로 즉시 회피"','"C09":"한 칸 자동 회피 · 적 사거리 밖 우선"');
    s=one(s,'액션 중 선택한 주변 8방향 빈칸으로 즉시 한 칸 이동합니다',
      '액션 중 누르면 주변 8칸 중 적 사거리 밖의 빈칸으로 우선 이동합니다');
    s=one(s,'"C01":"적 한 기에 강한 일격"','"C01":"남은 체력이 가장 적은 엘리트 우선 타격"');
    s=one(s,'적 한 기에 공격력 비례 피해를 줍니다',
      '액션 중 누르면 사거리 안에서 남은 체력이 가장 적은 적 엘리트를 공격합니다. 없으면 트루퍼를 노립니다');
    s=one(s,'"FB04":"위력만큼 적 보호막을 빼앗은 뒤 타격"','"FB04":"가장 많이 뺏을 수 있는 보호막 우선"');
    s=one(s,'적을 타격하기 전에 남은 보호막을 위력 한도까지 뜯어 자신의 보호막으로 사용합니다. 보호막이 없는 적도 타격합니다',
      '위력 한도 안에서 빼앗을 수 있는 보호막이 가장 큰 적을 노립니다. 같으면 남은 체력이 적은 적을 우선합니다. 보호막을 가져온 뒤 타격합니다');
    s=one(s,'"SA01":"준 피해의 절반만큼 내 체력 회복"','"SA01":"예상 회복량이 가장 큰 적 우선 타격"');
    s=one(s,'실제 가한 피해의 절반만큼 자신을 회복합니다',
      '예상 회복량이 가장 큰 적을 타격합니다. 실제 가한 피해의 절반만큼 자신을 회복합니다');
    s=one(s,'"FA03":"속박과 표식 제거 후 회복 · 제압은 유지"','"FA03":"정화·회복 · 해로운 효과, 낮은 체력 비율 순"');
    return one(s,'자신 또는 아군 한 기의 속박과 집중 사격 표식을 지우고 체력을 회복합니다. 병과의 제압은 해제되지 않습니다',
      '자신을 포함해 해로운 효과가 걸린 아군을 우선하고, 다음은 남은 체력 비율이 낮은 순입니다. 속박과 집중 사격 표식을 지우고 회복합니다. 제압은 유지됩니다');
  });
  await patch('territos/v17/skill-catalog.js',s=>{
    s=one(s,'속박 중에는 사용할 수 없습니다 장애물과 유닛을 통과할 수 없으며 노린 칸을 벗어나도 공격 범위와 시야 안에 남으면 스침 피해를 받습니다',
      '안전한 칸이 없으면 이동 가능한 빈칸 중 무작위로 한 칸 이동합니다. 이때도 재사용 대기가 시작됩니다. 빈칸이 없거나 속박·제압 중이면 발동하지 않습니다');
    s=one(s,"const list=[['대상',s.effect===",
      "const list=s.id==='C09'?[['대상','자동'],['이동','1칸']]:[['대상',s.effect===");
    return one(s,"if(s.castTime)list.push(['예약 시전'", "if(s.castTime&&!FieldAbilities.isAutomatic(s.id))list.push(['예약 시전'");
  });
  await patch('territos/v17/skill-book.js',s=>{
    s=one(s,"const facts=SkillCatalog.facts(s),evade=s.effect==='evade';",
      'const facts=SkillCatalog.facts(s),autoCast=FieldAbilities.isAutomatic(s.id);');
    s=one(s,"s.target!=='self'?'시야가 닿는 곳만 지정 가능'", "!autoCast&&s.target!=='self'?'시야가 닿는 곳만 지정 가능'");
    s=one(s,"evade?'즉시 전용 · 예약 불가'", "autoCast?'액션 전용 · 자동 지정'");
    s=one(s,"s.effect==='evade'?'액션 중 즉시 시전만 가능 · 예약 불가'", "FieldAbilities.isAutomatic(s.id)?'액션 중 탭 · 자동 지정'");
    s=one(s,"s.target!=='self'?'시야를 막는 장애물 너머로 지정할 수 없습니다'", "!FieldAbilities.isAutomatic(s.id)&&s.target!=='self'?'시야를 막는 장애물 너머로 지정할 수 없습니다'");
    return one(s,"s.effect==='evade'?'즉시 전용'","FieldAbilities.isAutomatic(s.id)?'액션 전용 · 자동 지정'");
  });
  await patch('territos/v17/skill-demo.js',s=>{
    // The original aim is the threatened square. Only show the actual
    // landing after the engine has chosen it, including a random fallback.
    s=one(s,"actor.id==='U10'?'U04':'U10');target=point(1,5);",
      "actor.id==='U10'?'U04':'U10');target=tilePosition(actor);");
    s=one(s,"if(type()==='evade'){attempted=FieldAbilities.playerSkill(0,actor,target,spec.id);return}",
      `if(skill&&FieldAbilities.isAutomatic(spec.id)){
      attempted=FieldAbilities.playerSkill(0,actor,null,spec.id);
      if(attempted&&spec.id==='C09')target=tilePosition(actor);
      return;
    }`);
    s=one(s,"at(reverse?.5:1.3,ally,enemy,'C01');","at(reverse?.5:1.3,ally,null,'C01');");
    s=one(s,"FieldAbilities.playerSkill(1,enemy,point(4,5),'C09')","FieldAbilities.playerSkill(1,enemy,null,'C09')");
    s=one(s,"enemy.x===4?'회피한 적을 따라 이동'","FieldAbilities.status(enemy,'C09').remaining?'회피한 적을 따라 이동'");
    function omit(begin,end){
      const a=s.indexOf(begin),b=s.indexOf(end,a+begin.length);
      if(a<0||b<0)throw Error('Missing skill demo fragment '+begin);
      s=one(s,s.slice(a,b),'');
    }
    omit("    if(type()==='evade')pickDirection=","    const time=state.elapsed+");
    s=one(s,"const evade=tIsEvade()&&FieldAbilities.valid(0,actor,p,'C09');",
      "const evade=type()==='evade'&&attempted&&aim;");
    s=one(s,'range=skill&&attackDistance(actor.demoDeparture||actor,p)<=skill.range;',
      "range=skill&&type()!=='evade'&&attackDistance(actor.demoDeparture||actor,p)<=skill.range;");
    omit('    if(tIsEvade()&&!attempted){','    const objects=all().filter(targetAlive)');
    omit('  const tIsEvade=','  const visible=()=>spec&&');
    return s;
  });
}
