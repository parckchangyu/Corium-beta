// Used by the DOM player, the study/friend worker and the generated Unity game.
// Rendering can ask for the outcome between ticks. Never change a unit here.
function fixedTileOutcome(cp,order,occupant,range){
  const tile=order.to;
  if(occupant){
    if(!basicAttackInRange(cp,tile,range)||!basicAttackSight(cp,tile))return {result:'blocked'};
    // An occupied order always prefers the current occupant. Prediction is
    // reserved for a tile ordered empty and never attaches to an individual.
    return {result:!order.occupied&&occupant.id?'predicted':'hit',target:occupant};
  }
  const original=order.occupied&&resolveFoe786(cp,{
    round:state.round,id:order.originalId,deployment:order.originalDeployment,serial:order.originalSerial
  });
  if(original&&(original.escapeRound===state.round||!basicAttackInRange(cp,original,range)))
    return {result:'evade',target:original};
  // The departing enemy can step between us and the original tile. It
  // cannot be its own screen. Cover on either ray still blocks a graze.
  if(!basicAttackInRange(cp,tile,range)||!basicAttackSight(cp,tile,false,null,cp,original)||
     original&&!basicAttackSight(cp,original))return {result:'blocked'};
  return original?{result:'graze',target:original}:{result:'miss'};
}

// Pick one focus for facing and single-target skills. Basic guard attacks
// collect every eligible enemy, including troopers sharing a tile.
function findGuardTarget(cp,targets){
  if(inHomeBerth(cp))return null;
  const rank=u=>state.corps?TrooperCorps.rank(cp,u):u.id?0:u.carry>0?1:2;
  let best=null;
  for(const group of [state.captains,state.troops])for(const u of group){
    if(u.side===cp.side||!targetAlive(u)||baseImmune(u)||attackDistance(cp,u)!==1||!lineOfSight(cp,u))continue;
    if(targets)targets.push(u);
    if(u===cp.guardFocus){best=u;continue}
    if(best&&best===cp.guardFocus)continue;
    if(!best||rank(u)<rank(best)||rank(u)===rank(best)&&(u.id?u.id.localeCompare(best.id)<0:u.serial<best.serial))best=u;
  }
  return best;
}

export function tileOutcomes(body){
  if(body.includes('function fixedTileOutcome('))return body;
  function edit(from,to){
    if(body.split(from).length!==2)throw Error('Unexpected tile outcome anchor '+from.slice(0,80));
    body=body.replace(from,()=>to);
  }
  // C09 suppresses off-tile grazes for this action only. It does not stop
  // attacks aimed at the landing tile, a return to the original tile, or pursuit.
  edit('      u.energyNext=state.elapsed+.4;return;',
       `      if(dist(from,u)){u.escapeRound=state.round;u.evadedAt=state.elapsed}
      u.energyNext=state.elapsed+.4;return;`);
  const anchor='function resolveTile(cp,order=cp.pursuitAim||cp.order){';
  edit(anchor,fixedTileOutcome.toString()+'\n'+anchor);
  edit(`  if(CoriumEnergy.enabled()&&!order.autoAdvance){
    if(!basicAttackInRange(cp,to,range)||!basicAttackSight(cp,to))return {result:'blocked'};
    if(!occupant)return {result:'miss'};
    return {result:order.occupied||!occupant.id?'hit':'predicted',target:occupant};
  }`,`  if(CoriumEnergy.enabled()&&!order.autoAdvance)return fixedTileOutcome(cp,order,occupant,range);`);
  edit("  const ready=impact.result==='structure'||impact.target&&!baseImmune(impact.target);",
    `  // Report a change once, including after a successful shot. A vacant or
  // screened tile still waits, spending no attacks and banking no burst.
  if(impact.result==='evade'||impact.result==='blocked'){
    cp.windup=null;
    tacticalFeedback(cp,impact.result,aim,impact.target);
    return;
  }
  const ready=impact.result==='structure'||impact.target&&!baseImmune(impact.target);`);
  edit("      tacticalFeedback(cp,impact.result==='blocked'?'blocked':'miss',aim);",
       "      if(!order.occupied)tacticalFeedback(cp,'miss',aim);");
  edit("  if(result==='evade'&&target?.id)target.evadedAt=state.elapsed;",
       "  if(result==='evade'&&target?.id&&target.escapeRound!==state.round)target.evadedAt=state.elapsed;");
  edit(`    if(due-state.time<=.18&&!cp.windup)cp.windup={at:state.elapsed,duration:due-state.time,tx:aim.x,ty:aim.y};`,
    `    const at=impact.result==='graze'?impact.target:aim;
    if(due-state.time<=.18&&(!cp.windup||cp.windup.tx!==at.x||cp.windup.ty!==at.y))
      cp.windup={at:state.elapsed,duration:due-state.time,tx:at.x,ty:at.y};`);
  const guard=body.indexOf('function findGuardTarget(cp){');
  const intercept=body.indexOf('function commandIntercepts(',guard);
  if(guard<0||intercept<guard)throw Error('Missing guard target selection');
  edit(body.slice(guard,intercept),findGuardTarget.toString()+'\n');
  edit('    cp.guardFocus=findGuardTarget(cp);',
       `    const targets=[];
    cp.guardFocus=findGuardTarget(cp,targets);`);
  edit('    // Continue throughout the phase; no shot cap and no idle-time banking.',
       '    // Each pulse spends one attack, regardless of the number of recipients.');
  edit("    orderedStrike(cp,{result:'intercept',target:cp.guardFocus},tilePosition(cp.guardFocus),hits,volleyPower(cp,volleys));",
       `    if(flashDenies(cp))continue;
    const power=volleyPower(cp,volleys);
    orderedStrike(cp,{result:'intercept',target:cp.guardFocus},tilePosition(cp.guardFocus),hits,power);
    for(const target of targets)if(target!==cp.guardFocus)
      orderedStrike(cp,{result:'intercept',target},tilePosition(target),hits,power);`);
  const extra=body.includes('hit.result,hit.spread,hit.bypass)')?',hit.bypass':'';
  edit(`else {animateStrike(source,target,counter,hit.aim,hit.result,hit.spread${extra});audio(weaponCue(source,cue,hit.result==='intercept'),source)}`,
       `else {
        // Share the muzzle animation and sound without applying splash passives.
        const samePulse=hit.result==='intercept'&&source.strike?.at===state.elapsed;
        animateStrike(source,target,counter,hit.aim,hit.result,hit.spread||samePulse${extra});
        if(!samePulse)audio(weaponCue(source,cue,hit.result==='intercept'),source);
      }`);
  return body;
}
