// Install before the LAB worker is assembled. Stat previews and passive thresholds still use the full stat.
export async function installGuard(read,write){
  async function replace(path,from,to,count=1){
    const s=await read(path);
    if(s.split(from).length!==count+1)throw Error('Guard patch mismatch '+path+' '+from);
    await write(path,s.replaceAll(from,to));
  }
  const abilities='territos/factions/abilities.js';
  await replace(abilities,'  function stat(u,name,sources){',`  function defenseOnHit(u){
    return state.phase==='action'&&u.order?.kind==='guard'?stat(u,'defense'):0;
  }
  function stat(u,name,sources){`);
  await replace(abilities,'recoveryAmount,stat,emit','recoveryAmount,stat,defenseOnHit,emit');
  await replace('territos/battle-v15.js',"FieldAbilities.stat(target,'defense')","FieldAbilities.defenseOnHit(target)",3);
  await replace('territos/factions/actives.js',"FieldAbilities.stat(t,'defense')","FieldAbilities.defenseOnHit(t)");
  await replace('territos/factions/roles.js','자기 방어력으로 대신 받습니다','대신 받습니다. 경계 중이면 수호 자신의 방어력을 적용합니다');
  const hud='territos/v17/tactics.js';
  await replace(hud,'이번 액션 종료까지 연속 경계','경계 중에만 방어력 적용 · 이번 액션 종료까지 연속 경계');
  await replace(hud,"['defense','방어력']","['defense','경계 시 방어력']");
}
