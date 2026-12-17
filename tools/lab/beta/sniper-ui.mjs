// The handbook and the collection use the same role definitions as the battle.
export async function installSniperUI(patch,one){
  await patch('territos/v17/expedition.js',s=>{
    s=one(s,"['수호','돌격','화력','제어','지원'].map(v=>[v,v])",
      "Array.from(RolePassives.byRole.keys(),v=>[v,v])");
    s=one(s,'장애물이나 다른 엘리트가 사이에 있으면 공격이 막힙니다. 아군 엘리트도 시야를 가리지만 트루퍼는 가리지 않습니다.',
      '장애물과 양쪽 엘리트는 사선을 막지만 트루퍼는 막지 않습니다. 저격 병과의 기본 공격은 장애물과 엘리트를 넘습니다.');
    s=one(s,'장애물이나 다른 엘리트가 공격 경로를 가립니다. 아군 엘리트도 경로를 막을 수 있습니다',
      '장애물이나 아군·적군 엘리트가 사선을 가립니다. 저격 병과의 기본 공격은 차단되지 않습니다');
    const row="        ['제어 · 제압',";
    return one(s,row,"        ['저격 · '+RolePassives.get('저격').name,'상하좌우 3칸 안에서 장애물과 아군·적군을 넘어 기본 공격을 합니다. 경로에 있는 유닛은 함께 공격하지 않습니다.'],\n"+row);
  });
  await patch('beta-portal.js',s=>one(s,
    '사거리 안이라도 장애물이나 다른 엘리트가 가리면 공격이 막혀요\\n아군 엘리트도 사선을 막아요',
    '장애물과 아군·적군 엘리트가 사선을 막아요\\n저격 병과는 기본 공격으로 그 너머를 쏠 수 있어요'));

  // Keep the five-seat opponent deck. The former firepower pool now spans
  // two roles, so retain every unit's chance to fill that seat.
  await patch('territos/v17/shell.js',s=>one(s,
    "for(const role of ['수호','돌격','화력','제어','지원']){\n      const options=pool.filter(u=>u.role===role);",
    "for(const roles of [['수호'],['돌격'],['화력','저격'],['제어'],['지원']]){\n      const options=pool.filter(u=>roles.includes(u.role));"));

  // Keep the existing rifles, bows and firing stance on the fallback figures
  // and on the Three.js rig. The class change affects combat, not equipment.
  await patch('territos/v16/figures.js',s=>one(s,'roles.indexOf(unit.role)',
    "roles.indexOf(unit.role==='저격'?'화력':unit.role)"));
  await patch('assets/three/combat-footwork.js',s=>one(s,'export const bodyStyle=',
    'styles.저격=styles.화력;\nexport const bodyStyle='));
}
