// Used by the DOM player, the study/friend worker and the generated Unity game.
// Rendering can ask for the outcome between ticks. Never change a unit here.
function fixedTileOutcome(cp,order,occupant,range){
  const tile=order.to;
  if(occupant){
    if(!basicAttackInRange(cp,tile,range)||!basicAttackSight(cp,tile))return {result:'blocked'};
    // An occupied order always prefers the current occupant. Prediction is
    // reserved for a tile ordered empty and never attaches to an individual.
    return {result:order.occupied?'hit':'predicted',target:occupant};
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

// The Unity generator is supplied by the pinned player package, after the
// battle rules have already been transformed. Forward the settled event as-is.
export function unityTileOutcomes(body){
  const old="const how=hit.result==='predicted'&&!target.id?'hit':hit.result;";
  const next='const how=hit.result;';
  if(body.includes(next))return body;
  if(body.split(old).length!==2)throw Error('Unexpected Unity contact adapter');
  return body.replace(old,next);
}

// Troopers have no deployment card. The log still needs their zero-damage
// evasions. Positive hits already go through the common contact ledger.
export function tileOutcomeFeed(body){
  const anchor='    for(const [target,receipt] of s.damageCues||[]){';
  const status=`    for(const t of s.troops||[]){
      if(t.evadedAt!=null&&s.elapsed-t.evadedAt<.58&&once('avoid/t'+t.side+'/'+t.serial,t.evadedAt))
        add('avoid',t.side,title(t)+' 회피');
    }
`;
  if(body.includes(status))return body;
  if(body.split(anchor).length!==2)throw Error('Unexpected combat log adapter');
  return body.replace(anchor,status+anchor);
}

// This change must also upgrade a package which already has fixed fire.
// Only the elite attack resolver classifies a predicted hit. Retain armor,
// cover, squad mitigation and the independent trooper attack code.
function eliteTileRules(body){
  function edit(from,to){
    if(body.split(from).length!==2)throw Error('Unexpected elite fire anchor '+from.slice(0,80));
    body=body.replace(from,()=>to);
  }
  const start=body.indexOf('function fixedTileOutcome(');
  const end=body.indexOf('function resolveTile(',start);
  if(start<0||end<=start)throw Error('Missing fixed attack rules');
  edit(body.slice(start,end),fixedTileOutcome.toString()+'\n');
  if(body.includes('const critical=state.economy.tactics.predicted>1&&'))return body;
  // Drills use the non-energy resolver. Retain the original squad by its
  // serial, just as the modern rules do, even when the cell becomes vacant.
  edit(`  const old=!occupant&&order.originalId&&state.captains.find(u=>u.live&&u.side!==cp.side&&
    u.id===order.originalId&&u.deployment===order.originalDeployment);`,
    `  const old=!occupant&&order.occupied&&resolveFoe786(cp,{
    round:state.round,id:order.originalId,deployment:order.originalDeployment,serial:order.originalSerial
  });`);
  edit("return {result:order.occupied||!occupant.id?'hit':'predicted',target:occupant};",
       "return {result:order.occupied?'hit':'predicted',target:occupant};");
  edit("if(result==='evade'&&target?.id&&target.escapeRound!==state.round)",
       "if(result==='evade'&&target&&target.escapeRound!==state.round)");
  edit(`  const result=outcome.result==='predicted'&&target&&!target.id?'hit':outcome.result;
  const ordinaryPower=power*state.economy.tactics.hit;`,`  const result=outcome.result;`);
  edit("(result==='predicted'&&!other.id?ordinaryPower:power)*RolePassives.settings().splash",
       'power*RolePassives.settings().splash');
  edit("if(hit.result==='predicted'&&target.id&&!hit.spread)state.missionStats.predictions++;",
       "if(hit.result==='predicted'&&hit.source.id&&!hit.spread)state.missionStats.predictions++;");
  edit("const kind=hit.result==='predicted'&&target.id&&!hit.spread&&",
       "const kind=hit.result==='predicted'&&hit.source.id&&!hit.spread&&");
  edit('splash or a trooper hit never inherits a prediction bonus.',
       'splash is not another direct prediction.');
  edit('const critical=target.id&&state.economy.tactics.predicted>1&&',
       'const critical=state.economy.tactics.predicted>1&&');
  if(body.includes('function makeBattleRead(')){
    edit('if(globalThis.CORIUM_SKILL_PREVIEW||!(amount>0)||!source.id||!target.id||',
         'if(globalThis.CORIUM_SKILL_PREVIEW||!(amount>0)||!source.id||');
  }else{
    // The friendly projection replaces object references. Give the feed
    // the same identifier as the local HUD, without serializing a command.
    edit('lane:target.id?null:(target.lane??target.variant),loss:actual};',
         'lane:target.id?null:(target.lane??target.variant),loss:actual,serial:hit.source.deployment};');
  }
  return body;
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
  if(body.includes('function fixedTileOutcome('))return eliteTileRules(body);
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
  return eliteTileRules(body);
}
