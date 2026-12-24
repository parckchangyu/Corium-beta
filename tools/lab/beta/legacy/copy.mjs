// The historic FM01 tuning still stores a one-turn duration. Both player
// readouts must describe the actual trigger without rewriting saved tuning.
export async function installLegacyCopy(patch,one){
  await patch('territos/v17/skill-catalog.js',s=>one(s,
    "if(s.duration)list.push([['flash','fuse'",
    "if(s.id==='FM01')list.push(['지속','밟을 때까지']);\n    else if(s.duration)list.push([['flash','fuse'"));
  await patch('territos/v17/tactics.js',s=>{
    s=one(s,"s.duration?(delayed?'발동 '", "s.id==='FM01'?'밟을 때까지':s.duration?(delayed?'발동 '");
    return one(s,"breakthrough:'기동 기록 또는 깃발'","breakthrough:'다른 아군의 표식'");
  });
  await patch('territos/v17/skill-demo.js',s=>{
    s=one(s,'선봉 이동 · 경로 기록','선봉 이동 · 기사별 색으로 표식 생성');
    s=one(s,'다음 라운드 · 선봉이 지나간 칸','다음 라운드 · 다른 기사가 밟을 때까지 유지');
    s=one(s,"result='계승 · 속도 '+actor.spd+' → '+FieldAbilities.stat(actor,'spd');",
      "result='표식 소모 · 이번 액션 속도 +'+Succession.speed(actor);");
    s=one(s,"notes.push('왕실 표식 설치')",
      "notes.push(Succession.speed(ally)?'깃발 소모':'깃발 설치 · 밟을 때까지 유지')");
    s=one(s,"if(t==='relay')notes.push(ally.name+' 속도 '+ally.spd+' → '+FieldAbilities.stat(ally,'spd'));",
      "if(t==='relay')notes.push(ally.name+' 즉시 계승 · 이번 액션 속도 +'+Succession.speed(ally));");
    s=one(s,"notes.push('다음 라운드 기동 기록')","notes.push('다음 라운드부터 밟을 때까지 유지')");
    return one(s,"'계승 · 속도 '+ally.spd+' → '+FieldAbilities.stat(ally,'spd'):'출발 칸 각인 · 피해 '",
      "'표식 소모 · 이번 액션 속도 +'+Succession.speed(ally):'출발 칸 표식 · 피해 '");
  });
}
