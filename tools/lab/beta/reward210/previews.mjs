// These helpers run in the packaged player. They only read a completed
// receipt, an account's permanent roster and the actual deployed formation.
export function supplyChoice(items,profile,unit,status){
  if(!profile||profile.master)return null;
  const seen=new Set();
  let first=null;
  for(const item of items){
    if(item.practice||seen.has(item.id))continue;
    const u=unit(item.id);
    if(!u||!profile.owned?.[u.faction]?.includes(u.id))continue;
    seen.add(u.id);
    const g=status(profile,u.id);
    if(g.ready)return {id:u.id,action:'growth'};
    if(!item.duplicate&&!first)first={id:u.id,action:'new'};
  }
  return first;
}

export function nextGrowth(current,roster,profile,status){
  if(!profile||profile.master||!profile.owned?.[current.faction]?.includes(current.id))return null;
  const index=roster.findIndex(unit=>unit.id===current.id);
  if(index<0)return null;
  for(let i=1;i<roster.length;i++){
    const u=roster[(index+i)%roster.length];
    if(u.id!==current.id&&profile.owned?.[u.faction]?.includes(u.id)&&status(profile,u.id).ready)return u;
  }
  return null;
}

export function defeatChoice(match,report,profile,team,ids,unit,stats){
  if(!match?.missionStats||match.matchMode!=='campaign'||match.rival||match.winner!==1||
    report.win||report.tie||report.duel||match.viewSide||match.rewardFailed||profile?.master||
    match.teams[0]!==team||ids.length!==5||match.squadIds[0].length!==ids.length)return null;
  const owned=profile?.owned?.[team]||[];
  if(!ids.every((id,i)=>match.squadIds[0][i]===id&&owned.includes(id)))return null;
  const [home,away]=report.sides;
  const hull=match.endReason==='carrier-destroyed';
  const spending=home.spent-away.spent;
  const income=away.earned-home.earned;
  const economy=!hull&&spending>0&&spending>=income;
  if(!hull&&!economy&&!(income>0))return null;
  const members=ids.map(unit);
  let best=null;
  for(const id of owned){
    if(ids.includes(id))continue;
    const candidate=unit(id);
    if(!candidate||candidate.faction!==team)continue;
    // Mirror the hangar's same-role seat, falling back to the final seat.
    // Only recommend an improvement that survives the actual one-for-one swap.
    const same=members.findIndex((u,i)=>i>0&&u.role===candidate.role);
    const seat=same>0?same:ids.length-1;
    const old=members[seat];
    const gain=hull?stats(candidate).hp-stats(old).hp:economy?
      old.cost-candidate.cost:candidate.mov-old.mov;
    if(!(gain>0))continue;
    const label=hull?'선체 방어 · 체력 +'+gain:economy?'출격 비용 −'+gain:'수송 호위 · 이동 +'+gain;
    if(!best||gain>best.gain||gain===best.gain&&candidate.cost<best.cost)
      best={id,seat,gain,cost:candidate.cost,label};
  }
  return best;
}
