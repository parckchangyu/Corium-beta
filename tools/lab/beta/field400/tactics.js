// Pure campaign policy. A command and line of sight always beat doctrine.
function doctrine400(s,u){
  if(s.matchMode!=='campaign'||s.rival||!s.energyCombat)return null;
  if(!u.side)return s.orders400?.[u.id]||null;
  if(!s.campaignDifficulty)return null;
  const faction=s.teams?.[1],leader=s.squadIds?.[1]?.[0];
  const behind=s.corium[0]-s.corium[1]>1200;
  const focus=behind?'cargo':faction==='black_comet'?'troop':faction==='monarch'?'weak':'elite';
  const posture=behind?'press':faction==='astra'&&u.curhp<u.hp*.45?'hold':
    faction==='union'?'line':u.id===leader?'line':'press';
  return {focus,posture};
}
function preference400(policy,u,v,s){
  const hp=v.id?v.curhp:v.hp;
  const kind=v.id?0:v.carry>0?1:2;
  if(policy.focus==='troop')return v.id?2:v.carry>0?0:1;
  if(policy.focus==='cargo')return !v.id&&v.carry>0?0:v.id?1:2;
  if(policy.focus==='weak')return hp;
  if(policy.focus==='assist'){
    for(const a of s.captains){
      if(a===u||!a.live||a.side!==u.side||Math.max(Math.abs(a.x-u.x),Math.abs(a.y-u.y))>2)continue;
      if(a.order?.kind==='attack'&&a.order.to?.x===v.x&&a.order.to?.y===v.y)return -1;
    }
  }
  return kind;
}
function follow400(s,u,policy,p){
  if(!policy||policy.posture==='press')return true;
  if(policy.posture==='hold')return false;
  const w=s.environment?.warning;
  if(w&&p.x>=w.x&&p.y>=w.y&&p.x<w.x+w.size&&p.y<w.y+w.size)return false;
  if(policy.posture!=='line')return true;
  const gap=(a,b)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y));
  let closest=Infinity,next=Infinity;
  for(const a of s.captains){
    if(a===u||!a.live||a.side!==u.side||a.hidden)continue;
    closest=Math.min(closest,gap(a,u));next=Math.min(next,gap(a,p));
  }
  return !Number.isFinite(closest)||next<=2||next<closest;
}
