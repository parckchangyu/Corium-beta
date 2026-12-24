// Player-only extension. A drag never removes a reservation, even temporarily.
// The original command key keeps plannedOrigin() at that slot while validating.
export function editing(s,one){
  // Reuse the shipped passive multipliers without emitting combat cues or metrics.
  s=one(s,'function impact(source,target,base,hit){','function impact(source,target,base,hit,preview=false){');
  s=one(s,'if(amount>0)FieldAbilities.cue(id,owner,amount,target);',
          'if(!preview&&amount>0)FieldAbilities.cue(id,owner,amount,target);');
  // A projected attacker or target must not count its own original body
  // as a second ally for linked or screen.
  s=one(s,'if(!ally.live||ally===target||ally.side!==target.side',
          'if(!ally.live||ally===target||preview&&ally===target.planningUnit||ally.side!==target.side');
  s=one(s,'const neighborsOf=u=>state.captains.filter(t=>t!==u&&',
          'const neighborsOf=u=>state.captains.filter(t=>t!==u&&t!==u.planningUnit&&');
  s=one(s,'function valid(side,u,target,id,planning=false){','function valid(side,u,target,id,planning=false,aim=false){');
  s=one(s,"!['READY','TARGETING'].includes(status(u,id,planning).name)",
    "!(aim&&planning?['READY','TARGETING','QUEUED']:['READY','TARGETING']).includes(status(u,id,planning).name)");
  s=one(s,'  function request(side,u,target,id){',`  function canAim(side,u,target,id,planning=false){
    return valid(side,u,target,id,planning,true);
  }
  function retarget(u,target,id){
    const command='skill/'+id,index=u.commands?.indexOf(command)??-1;
    if(index<0||u.side!==0||!canPlan(u)||!canAim(0,u,target,id,true))return null;
    const s=skillFor(u,id);
    if(s.target==='self'||!u.skillTargets?.[command])return null;
    u.skillTargets[command]=s.target==='tile'||s.target==='area'?tilePosition(target):target;
    recordCommand(u,command);
    const boarding=u.commands.includes('withdraw');
    const dropped=changesPlannedPosition(s.effect)?reviewFollowingOrders(u,index+1):[];
    revalidateWithdrawal(u);
    if(boarding&&!u.commands.includes('withdraw'))dropped.push('withdraw');
    return dropped;
  }
  function request(side,u,target,id){`);
  return one(s,'impact,status,valid,orderSkill,playerSkill','impact,status,valid,canAim,retarget,orderSkill,playerSkill');
}
