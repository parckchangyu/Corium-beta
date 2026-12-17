// Apply to the shared battle engine before assembling campaign-study.js.
export async function installAlliedMovement(read,write){
  const file='territos/battle-v15.js';
  let src=await read(file);
  function change(from,to){
    if(src.split(from).length!==2)throw Error('Allied movement adapter mismatch: '+from.slice(0,70));
    src=src.replace(from,()=>to);
  }
  // Reserve the passing lanes for any reciprocal step, not only one-cell orders.
  change('paths[i].length===2&&paths[occupant].length===2&&pos[i]===0&&pos[occupant]===0&&(mask&(1<<occupant))&&paths[occupant][1]===here[i]',
    '(mask&(1<<occupant))&&paths[occupant][pos[occupant]+1]===here[i]');
  change(`  return a.side===b.side&&dist(a,b)===1&&a.route.length===1&&b.route.length===1&&
    a.motion.actual.length===0&&b.motion.actual.length===0&&
    dist(a.motion.start,b.motion.start)===1&&
    cellKey(a.motion.goal)===cellKey(b.motion.start)&&cellKey(b.motion.goal)===cellKey(a.motion.start);`,
    `  // Caller verified unique reciprocal intents on this tick.
  return a.side===b.side&&dist(a,b)===1&&!RolePassives.suppressed(a)&&!RolePassives.suppressed(b);`);
  change('return cells.find(p=>valid(p.x,p.y)&&!occupied.has(cellKey(p))',
    `return cells.find(p=>valid(p.x,p.y)&&!mover.motion.path.some(step=>!dist(step,p))&&!occupied.has(cellKey(p))`);
  change(`    // An allied endpoint occupied by a genuinely stationary ally may be
    // entered by displacing that ally one adjacent cell. For a distant
    // head-on crossing, stable identity resolves which unit yields a cell.`,
    `    // An idle ally may yield one cell along the route or at the goal.`);
  change(`      const reciprocal=intents.get(holder)?.key===cellKey(cp)&&group.length===1&&claims.get(cellKey(cp))?.length===1;
      const stationary=!intents.has(holder)&&!(holder.route?.length)&&(!holder.motion||holder.motion.status==='done')&&cellKey(cp.motion.goal)===key;
      if(stationary||(reciprocal&&cp.id.localeCompare(holder.id)<0)){`,
    `      const stationary=!intents.has(holder)&&!holder.route?.length&&(!holder.motion||holder.motion.status==='done');
      if(stationary&&!holder.motion?.forcedSteps?.length){`);
  change("      if(holder.motion.status!=='done')stopMotion(holder,'충돌 밀림');","      // A voluntary mover never enters this branch.");
  change("motionNote(holder,'충돌 밀림');","motionNote(holder,'길 양보');");
  change("if(wait&&m.waits++<2){",`const ally=occupied.get(key);
    const leaving=ally?.side===cp.side&&currentCommand(ally)==='move'&&ally.motion?.path.length&&
      !SeasonActives.current(ally,'bind')&&!RolePassives.suppressed(ally);
    // Fast followers may retry several times within a single step animation.
    // The move command still has its original three-second deadline.
    if(wait&&(m.waits++<2||leaving&&clock+1e-8<ally.nextMoveAt)){`);
  await write(file,src);
}
