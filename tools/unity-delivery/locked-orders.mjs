// Both the stage and the worker use these transforms, before the Unity adapter.
// Command duration is a countdown. elapsed is simulation time, including the
// absolute clocks for weapons, cargo, voyages, effects, and member animation.
function planTick(dt){
  state.left=Math.max(0,state.left-dt);
  // Resolve an already terminal snapshot, without simulating a new hit.
  if(state.corps&&state.troops.some(t=>t.hp<=0))TrooperCorps.replenish();
  if(state.carrierHP.some(h=>h<=0)||state.corium.some(n=>n>=CFG.goal)){end();return}
  if(state.left<CFG.command-4&&!state.ready[1])AIplan();
  if(state.left<=1e-8)phaseAction();
  else if(!state.settlingCommand)updateHUD();
}

// A unit displaced on the last frame stays at its actual location. Old save
// records can still have a pending march back to a previous destination.
function holdPositions(){
  for(const u of state.captains){
    u.rejoining=false;
    delete u.post785;delete u.idlePostAt;
    u.chase786=u.windup=null;
  }
}

export function stopSkillTravel(s){
  // Signature hits, shields and crowd control still resolve at full range.
  // A caster must never take a free extra step via dash, join or retreat.
  const anchor='  const travel=(sign,n)=>{';
  const patched=anchor+'\n    if(CoriumEnergy.enabled())return 0;';
  if(s.includes(patched))return s;
  if(s.split(anchor).length!==2)throw Error('Missing signature travel');
  return s.replace(anchor,patched);
}

export function lockedOrders(s){
  if(s.includes('function planTick(dt){'))return s;
  const worker=s.includes('function driveMatch(options)');
  function replace(from,to){
    if(s.split(from).length!==2)throw Error('Order anchor changed: '+from.slice(0,80));
    s=s.replace(from,()=>to);
  }
  function range(from,to,next){
    const a=s.indexOf(from),b=s.indexOf(to,a+from.length);
    if(a<0||b<=a)throw Error('Missing order section '+from);
    replace(s.slice(a,b),next);
  }

  // Do not run AI twice, advance cooldowns, charge shots, resolve auras or
  // move miners under the command screen. Keep manual input and AI planning.
  replace('function battleStep(dt){',planTick.toString()+'\nfunction battleStep(dt){');
  replace('dt=Math.min(dt,BATTLE_STEP);state.elapsed+=dt;state.left-=dt;',
    "dt=Math.min(dt,BATTLE_STEP);if(state.phase==='command')return planTick(dt);state.elapsed+=dt;state.left-=dt;");
  range("  marchToPosts();\n  if(state.phase==='command'){","if(state.phase==='action'&&(state.time+1e-8>=", '  ');
  range('function regroup785(){','// Each squad is one pathing',holdPositions.toString()+'\n\n');
  replace('function commandStart(){regroup785();','function commandStart(){holdPositions();');
  replace('return cp.rejoining&&cp.post785?{...cp.post785,planningUnit:cp}:cp;', 'return cp;');
  replace('if(cp.post785)cp.post785=tilePosition(cp);','');
  replace('cp.post785=tilePosition(cp);cp.rejoining=false;delete cp.idlePostAt','delete cp.post785;cp.rejoining=false;delete cp.idlePostAt');
  replace("cp.autoMoveLeft=Math.max(0,Math.floor(FieldAbilities.stat(cp,'mov')));","cp.autoMoveLeft=0;");
  // A manual pursuit starts its own movement allowance. No ordinary
  // step, queued order or auto skill allocates or spends this budget.
  replace('u.autoShotsLeft>0&&u.autoMoveLeft>0&&!pursuitLeft786(u)&&',
    'u.autoShotsLeft>0&&u.mov>0&&!pursuitLeft786(u)&&');
  replace('u.chase786=foeRef786(v);','u.chase786=foeRef786(v);u.autoMoveLeft=Math.floor(u.mov);');
  replace('initiative, the original hit budget, charge, and the regroup point.',
          'initiative, the original hit budget, and the energy charge.');
  replace('if(!(u.autoMoveLeft>0)||u.motion?.freeAimCancelled||u.order||',
    'if(!u.chase786||!(u.autoMoveLeft>0)||u.motion?.freeAimCancelled||u.order||');
  replace('if(displaced(s)&&(fixed(u)||!u.autoMoveLeft||','if(displaced(s)&&(enabled()||fixed(u)||!u.autoMoveLeft||');
  replace("(waitingForCommand(t)||fixed(t)||t.motion?.freeAimCancelled||", "(t.id&&enabled()||waitingForCommand(t)||fixed(t)||t.motion?.freeAimCancelled||");
  if(worker)s=stopSkillTravel(s);
  // Let each role re-evaluate nearby threats between shots. Manual attack and
  // guard use their separate, fixed-coordinate and eight-neighbour resolvers.
  replace('if(origin===u&&freeLock305(u,v))return v;', 'if(!state.corps&&origin===u&&freeLock305(u,v))return v;');
  replace('const priority=policy&&!u.side?preference400(policy,u,v,state):state.corps?TrooperCorps.rank(u,v):v.id?0:v.carry>0?1:2,',
    "const priority=state.corps?TrooperCorps.rank(u,v)+(policy&&!u.side?Math.min(1,preference400(policy,u,v,state))*.2:0):policy&&!u.side?preference400(policy,u,v,state):v.id?0:v.carry>0?1:2,");
  // Explicitly ordered swaps are still atomic. An idle shooter/guard must
  // not be conscripted into a moving ally's route or yield its firing tile.
  replace('function assignAlliedExchanges(){','function assignAlliedExchanges(){\n  if(CoriumEnergy.enabled())return new Set();');
  replace('if(!terrain&&!opposed&&winner===intent&&holder?.side===cp.side', 'if(!CoriumEnergy.enabled()&&!terrain&&!opposed&&winner===intent&&holder?.side===cp.side');
  replace("if(u.side!==cp.side||RolePassives.suppressed(u)){enemies.add(cellKey(u));",
    "if(u.side!==cp.side||RolePassives.suppressed(u)||CoriumEnergy.enabled()&&['guard','attack'].includes(u.order?.kind)){enemies.add(cellKey(u));");
  // Attacking a hull obeys the same rule as attacking a tile. No implicit
  // second command to fire from a hypothetical destination.
  range('function siegeOrigin785(cp){','function planHullAttack(cp){','function siegeOrigin785(){return null}\n');
  replace("  const end=siegeOrigin785(cp);\n  if(CoriumEnergy.enabled()&&cp.route.length&&!end)return false;\n  const side=1-cp.side,to=carrierAim(cp,side,end||attackOrigin(cp));",
    "  const side=1-cp.side,to=carrierAim(cp,side,attackOrigin(cp));");
  replace("recordCommand(cp,'attack',!!end);","recordCommand(cp,'attack');");
  replace('expected:tilePosition(end||attackOrigin(cp))};\n  if(end)cp.order.siegeRound=state.round;', 'expected:tilePosition(attackOrigin(cp))};');
  replace("    if(chosen.attack?.kind==='carrier'&&siegeOrigin785(cp))planHullAttack(cp);\n",'');
  // A new unit is selectable and visible while time is frozen. Start its
  // launch animation only once the action clock begins to advance.
  replace("if(!opening)t.crewSpawnAt=state.elapsed;", "if(!opening){if(state.phase==='command')t.awaitLaunch=true;else t.crewSpawnAt=state.elapsed}");
  replace("state.formationDirty=true;cp.entryAt=state.elapsed;state.hatchAt[side]=state.elapsed;",
    "state.formationDirty=true;if(state.phase==='command'){cp.awaitLaunch=true;cp.entryAt=state.elapsed-3}else cp.entryAt=state.hatchAt[side]=state.elapsed;");
  replace("  state.phase='action';state.left=CFG.action;state.time=0;state.ready=[false,false];",
  `  state.phase='action';state.left=CFG.action;state.time=0;state.ready=[false,false];
  for(const u of [...state.captains,...state.troops])if(u.awaitLaunch){
    delete u.awaitLaunch;
    if(u.id)u.entryAt=state.hatchAt[u.side]=state.elapsed;
    else u.crewSpawnAt=state.elapsed;
  }`);
  if(!worker){
    replace('cam.paintedAt=state.elapsed+frameRemainder;', "cam.paintedAt=state.elapsed+(state.phase==='command'?0:frameRemainder);");
    replace('CombatArt.position(cp,state.elapsed+frameRemainder)', "CombatArt.position(cp,state.elapsed+(state.phase==='command'?0:frameRemainder))");
  }
  return s;
}
