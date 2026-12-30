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

// A guard spends one shot on its current enemy. Keep that focus until
// the target dies, leaves the eight adjacent cells or loses eligibility.
function findGuardTarget(cp){
  if(inHomeBerth(cp))return null;
  const eligible=u=>u&&u.side!==cp.side&&targetAlive(u)&&!baseImmune(u)&&
    attackDistance(cp,u)===1&&lineOfSight(cp,u);
  if(eligible(cp.guardFocus))return cp.guardFocus;
  const rank=u=>state.corps?TrooperCorps.rank(cp,u):u.id?0:u.carry>0?1:2;
  let best=null;
  for(const group of [state.captains,state.troops])for(const u of group){
    if(!eligible(u))continue;
    if(!best||rank(u)<rank(best)||rank(u)===rank(best)&&(u.id?u.id.localeCompare(best.id)<0:u.serial<best.serial))best=u;
  }
  return best;
}

function commandIntercepts(hits,units=state.captains){
  if(state.phase!=='action')return;
  for(const cp of units){
    if(!cp.live||cp.order?.kind!=='guard'||(cp.nextGuardAt!=null&&state.time+1e-8<cp.nextGuardAt))continue;
    const modern=CoriumEnergy.enabled();
    if(modern&&(CoriumEnergy.stunned(cp)||cp.autoShotsLeft<=0))continue;
    cp.guardFocus=findGuardTarget(cp);
    if(!cp.guardFocus)continue;
    // A new target inherits the weapon clock. Time without a target
    // never banks extra shots, even after a kill.
    const volleys=cp.order.volleys,due=cp.nextGuardAt;
    const firedAt=due!=null&&state.time-due<BATTLE_STEP+1e-8?due:state.time;
    cp.intercepts++;
    if(modern)cp.autoShotsLeft--;
    cp.nextGuardAt=firedAt+(modern?interval785(volleys):volleyWindow/volleys);
    orderedStrike(cp,{result:'intercept',target:cp.guardFocus},tilePosition(cp.guardFocus),hits,volleyPower(cp,volleys));
  }
}

export function tileOutcomes(body){
  function edit(from,to){
    if(body.split(from).length!==2)throw Error('Unexpected tile outcome anchor '+from.slice(0,80));
    body=body.replace(from,()=>to);
  }
  // Both the original package and the previously published area-guard
  // package are valid inputs. Upgrade guard independently of tile fire.
  const start=body.indexOf('function findGuardTarget(');
  const end=body.indexOf('// The current haul/mining itinerary',start);
  if(start<0||end<=start||!body.slice(start,end).includes('function commandIntercepts('))
    throw Error('Missing guard logic');
  edit(body.slice(start,end),findGuardTarget.toString()+'\n'+commandIntercepts.toString()+'\n');
  if(body.includes('const samePulse=')){
    const extra=body.includes('hit.spread||samePulse,hit.bypass)')?',hit.bypass':'';
    edit(`else {
        // Share the muzzle animation and sound without applying splash passives.
        const samePulse=hit.result==='intercept'&&source.strike?.at===state.elapsed;
        animateStrike(source,target,counter,hit.aim,hit.result,hit.spread||samePulse${extra});
        if(!samePulse)audio(weaponCue(source,cue,hit.result==='intercept'),source);
      }`,`else {animateStrike(source,target,counter,hit.aim,hit.result,hit.spread${extra});audio(weaponCue(source,cue,hit.result==='intercept'),source)}`);
  }
  if(body.includes('function fixedTileOutcome('))return body;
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
  return body;
}
