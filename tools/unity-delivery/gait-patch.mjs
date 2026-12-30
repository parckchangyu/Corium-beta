// Pursuit is issued by the simulation one tile at a time. Only continue
// through a seam if the same runner is still closing on a public target.
// Latch at departure so target changes can't pop a foot off the ground.
function pursuitStride(u,battle,prev){
  const ref=u.chase786;
  if(!ref||!u.motion?.autoMove||u.locomotion?.at!==u.stepAt||
     u.locomotion.regroup||battle?.phase!=='action'||battle.winner!=null||ref.round!==battle.round)return null;
  const target=ref.id!=null?
    battle.captains?.find(v=>v.id===ref.id&&v.deployment===ref.deployment&&v.live):
    battle.troops?.find(v=>v.side!==u.side&&v.serial===ref.serial&&v.hp>0);
  const entry=!!prev?.carry?.exit&&Math.abs(prev.end-u.stepAt)<.055;
  if(!target||target.hidden||target.side===u.side)return {entry,exit:false};
  // Match basicAttackInRange, including straight-line long shots.
  const dx=Math.abs(target.x-u.x),dy=Math.abs(target.y-u.y),range=u.rng||1;
  const exit=u.autoMoveLeft>0&&(Math.max(dx,dy)>range||range>2&&dx>0&&dy>0);
  return {entry,exit};
}

export function stageGait(poses,get,put,module){
  function edit(source,a,b){
    if(!source.includes(a))throw new Error('Missing gait anchor '+a);
    return source.replaceAll(a,b);
  }
  let walk=get('assets/three/walk-cycle.js');
  let life=get('assets/three/life-motion.js');
  for(const [a,b] of [
    ['stridePose(plan,u,p,t,now,seed,joined,turn,add)','stridePose(plan,u,p,t,now,seed,joined,turn,add,carry)'],
    ['const chain=u.locomotion?.at===u.stepAt?u.locomotion:null;', 'const chain=carry||(u.locomotion?.at===u.stepAt?u.locomotion:null);'],
    // Narrow the swing lane on both the analytic turn and straight IK.
    // Preserve the stance derivative, which cancels forward root travel.
    ['heavy?.098:.089','heavy?.086:.078'],
    ['(heavy?.047:.055)+.020*run','(heavy?.034:.040)+.013*run'],
    ['(14+8*run)*roll-8*heel','(10+5*run)*roll-6*heel'],
    ['.014+.006*gait.compress+.009*gait.run','.017+.003*gait.compress+.005*gait.run'],
    ['(heavy?5.6:4.6)+4.2*run+5.2*launch-3.9*brake+1.05*compress+.68*accent',
     '(heavy?3.8:3.1)+3.4*run+2.7*launch-2.1*brake+.36*compress+.28*accent'],
    ['4.4*effort*push,roll=(machine?.66:.93)*counter','2.7*effort*push,roll=(machine?.18:.29)*counter'],
    ['-twist-5.2*effort*counter','-twist-2.1*effort*counter'],
    ['4.4*effort*counter+16*corner','1.9*effort*counter+16*corner'],
    ['-.007*sin(a-.73)-.021*corner','-.002*sin(a-.73)-.013*corner']
  ])walk=edit(walk,a,b);
  for(const [a,b] of [
    ['memory.step={at:u.stepAt,turn:', 'memory.step={at:u.stepAt,carry:pursuitStride(u,battle,prev),turn:'],
    ['joined,m.turn,add);','joined,m.turn,add,m.carry);'],
    ['.016*wind+.014*brace','.009*wind+.008*brace'],
    ['4.8*wind+1.3*launch-3.3*check','2.7*wind+.85*launch-1.8*check']
  ])life=edit(life,a,b);
  // The original arm clip also animated the spine and head, doubling
  // the gait solver's counter-rotation. Keep its authored grip and wrists.
  poses=edit(poses,'if(motion.walk&&!lowerBody.has(tr.node.name)',
    "if(field&&plan.gait&&(tr.node.name==='chest'||tr.node.name==='head'))continue;\n   if(motion.walk&&!lowerBody.has(tr.node.name)");
  put('assets/three/stage-walk.js',walk);
  put('assets/three/stage-life.js',module(life,'walk-cycle','stage-walk')+'\n'+pursuitStride+'\n');
  return module(module(poses,'walk-cycle','stage-walk'),'life-motion','stage-life');
}
