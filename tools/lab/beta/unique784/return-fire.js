// One reply per damaging salvo. Store only a deployment key so a fresh
// deployment of the same hero can never inherit an old retaliation.
function canReply785(t,u){
  return state.phase==='action'&&t.hp>0&&!baseImmune(t)&&u?.id&&u.live&&
    u.side!==t.side&&!inHomeBerth(u)&&attackDistance(t,u)===1&&lineOfSight(t,u);
}
function rememberHit785(t,group){
  let best=null;
  for(const h of group){
    if(h.steelwing||h.counter||!(h.damage>0)||!canReply785(t,h.source))continue;
    if(!best||h.damage>best.damage||h.damage===best.damage&&h.source.deployment<best.source.deployment)best=h;
  }
  if(!best)return;
  const prior=t.returnFire785;
  const at=prior?.round===state.round?prior.at:state.elapsed+.15;
  t.returnFire785={round:state.round,at,deployment:best.source.deployment};
}
function reply785(t,hits){
  const reply=t.returnFire785;
  if(!reply)return false;
  if(reply.round!==state.round||state.phase!=='action'){delete t.returnFire785;return false}
  if(state.elapsed+1e-8<reply.at)return false;
  delete t.returnFire785;
  const target=state.captains.find(u=>u.deployment===reply.deployment);
  if(!canReply785(t,target))return false;
  const raw=trooperAttackPower(18+state.upgrades[t.side][0]*2)/attackTempo785;
  const hit={source:t,target,potential:raw,cue:'rifle',counter:true,returnFire785:true};
  hit.damage=FieldAbilities.impact(t,target,raw*(1-FieldAbilities.defenseOnHit(target)),hit);
  hits.push(hit);
  return true;
}
