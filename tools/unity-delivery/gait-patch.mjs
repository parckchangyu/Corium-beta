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

// Ease the pelvis below the nearer boot's extension limit. This form of
// smooth minimum never exceeds either leg's physical reach, even on slopes.
function kneeClearance(a,b,load){
  const band=.001+.043*load,overlap=Math.max(0,band-Math.abs(a-b));
  return Math.min(a,b)-overlap*overlap/(4*band);
}

// Rear boots can sit well behind the hips on staggered sculpts. Limit the
// forward hip travel before leg IK, keeping a small amount of knee flexion.
// Match the pivot and bind-space ankle in armament.js, without moving the
// planted boot or changing the hand's contact time.
function braceKnee(r,plan){
  const b=plan.balance;
  if(!plan.delivery?.attack||!(b?.support>0&&b.travel>0))return;
  const hip=r.nodes.get('pelvis'),origin=r.rest.get('pelvis').p;
  const leg=b.lead>0?'right_':'left_';
  const thigh=r.nodes.get(leg+'thigh').position;
  const shin=r.nodes.get(leg+'shin').position;
  const foot=r.nodes.get(leg+'foot').position;
  const offset=r.v.copy(thigh).applyQuaternion(hip.quaternion);
  const x=thigh.x+shin.x+foot.x, pivot=b.pivot||0;
  const dx=x+origin.x-hip.position.x-offset.x;
  const dz=thigh.z+shin.z+foot.z-Math.sin(pivot)*x+origin.z-offset.z;
  const dy=thigh.y+shin.y+foot.y+b.depth-offset.y;
  const reach=shin.length()+foot.length()-.007*b.support;
  const limit=dz+Math.sqrt(Math.max(0,reach*reach-dx*dx-dy*dy));
  const band=.052;
  const overlap=Math.max(0,band-Math.abs(hip.position.z-limit));
  const target=Math.min(limit,hip.position.z)-overlap*overlap/(4*band);
  hip.position.z-=Math.min(b.travel,hip.position.z-target);
}

export function stageGait(poses,get,put,module){
  function edit(source,a,b){
    if(!source.includes(a))throw new Error('Missing gait anchor '+a);
    return source.replaceAll(a,b);
  }
  let walk=get('assets/three/walk-cycle.js');
  let life=get('assets/three/life-motion.js');
  for(const [a,b] of [
    // Speed is measured in tiles per second. The 2/3-second live stride
    // sits between the one-second walk and the short sprint. Use the
    // same curve on the support correction and the moving foot.
    ['limit((.52-(u.stepDuration||.5))/.24)','limit((1/(u.stepDuration||.5)-1)*.5)'],
    // Use elapsed stride time here. Distance is already eased by the
    // accelerating root. Easing it twice makes the first foot snap up.
    ['load=chain?.entry?1:ease(f/.19)','load=chain?.entry?1:ease(q/.225)'],
    ['stridePose(plan,u,p,t,now,seed,joined,turn,add)','stridePose(plan,u,p,t,now,seed,joined,turn,add,carry)'],
    ['const chain=u.locomotion?.at===u.stepAt?u.locomotion:null;', 'const chain=carry||(u.locomotion?.at===u.stepAt?u.locomotion:null);'],
    // Narrow the swing lane on both the analytic turn and straight IK.
    // Preserve the stance derivative, which cancels forward root travel.
    ['heavy?.098:.089','heavy?.086:.078'],
    // Shorten the overreach on either side of the planted interval.
    // The stance still subtracts one tile per cycle from root motion.
    ['.32-.077*(length-1)/(Math.SQRT2-1)-.035*run',
     '.275-.051*(length-1)/(Math.SQRT2-1)-.020*run'],
    ['Math.max(.153,length*stance*.5),cushion=.201-reach',
     'Math.max(.1375,length*stance*.5),cushion=.172-reach'],
    ['arc.z/scale-.025','arc.z/scale-.013'],
    ['gait.heavy,beats).z/scale-.025','gait.heavy,beats).z/scale-.013'],
    ['(a+b-.0008)**2','(a+b-.0008-.0037*gait.load)**2'],
    ['Math.min(level,target(rig.right,gait,scale,hip,relief),target(rig.left,gait,scale,hip,relief))',
     'kneeClearance(level,kneeClearance(target(rig.right,gait,scale,hip,relief),target(rig.left,gait,scale,hip,relief),gait.load),gait.load)'],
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
    ['joined,m.turn,add);','joined,p.backStep?0:arc,add,m.carry);'],
    ['.016*wind+.014*brace','.009*wind+.008*brace'],
    ['4.8*wind+1.3*launch-3.3*check','2.7*wind+.85*launch-1.8*check']
  ])life=edit(life,a,b);
  // Braced guards use their own planted stance, but an intercept still
  // needs the same bounded elbow and wrist motion as a normal strike.
  poses=edit(poses,"const field=p.field&&battle?.phase==='action'","const livePose=p.field&&battle?.phase==='action'");
  poses=edit(poses,'&&!plan.forced&&!plan.delivery?.brace;',
    '&&!plan.forced;\n const field=livePose&&!plan.delivery?.brace;');
  poses=edit(poses,'CoriumEliteAction?.settle(r,plan,u,now,field);','CoriumEliteAction?.settle(r,plan,u,now,livePose);');
  // Fit the arriving stance before blending from the previous sample.
  // That sample already includes the grip. Solving again after blending
  // pulls both wrists a second time on the walk-to-idle boundary.
  poses=edit(poses,' let blend=1;\n if(r.transition||r.stepBlend){',
    ` const approaching=field&&!motion.skillId&&globalThis.CoriumEliteAction?.approach?.(r,plan,u,battle,now,row.g.rotation.y);
 if(approaching>0){
   const index=attackPose(r.id,u.deployment,(u.strike?.take??-1)+1);
   deliver(T,r,{...attackFitting(r.id,index,u.rng),i:index,attack:true,prep:true,t:0,
     e:approaching,drive:.92,kick:0,release:0});
 }
 let blend=1;
 if(r.transition||r.stepBlend){`);
  // Complete the idle handoff before the first foot reaches toe-off.
  // Scale the window with the stride so faster legs don't spend the
  // entire launch interpolating out of the old standing pose.
  poses=edit(poses,'const stride=r.stepBlend?smooth((now-r.stepBlend.at)/r.stepBlend.span):1;',
    `const launchSpan=plan.gait?.first ? .07*(u.stepDuration||1) : Infinity;
   const stride=r.stepBlend?smooth((now-r.stepBlend.at)/Math.min(launchSpan,r.stepBlend.span)):1;`);
  // The original arm clip also animated the spine and head, doubling
  // the gait solver's counter-rotation. Keep its authored grip and wrists.
  poses=edit(poses,'if(motion.walk&&!lowerBody.has(tr.node.name)',
    "if(field&&plan.gait&&(tr.node.name==='chest'||tr.node.name==='head'))continue;\n   if(motion.walk&&!lowerBody.has(tr.node.name)");
  // A strike can be issued from rest without a windup. Keep its upper
  // body on the exact contact frame and let the legs catch the weight.
  // A scheduled windup and a step landing already own those contacts.
  poses=edit(poses,'r.transition={at:cue??now,span:plan.blend,planted:r.planted,',
    `const catchLegs=field&&plan.phase==='impact'&&plan.delivery?.attack&&
     !plan.arrival&&r.lastPose!=='windup'&&r.lastPose!=='walk';
   r.transition={at:cue??now,span:plan.blend,planted:r.planted,
     catchSpan:catchLegs?(plan.delivery.shot?.079:.106):0,`);
  poses=edit(poses,'const handoff=r.transition?.handoff;',
    `const handoff=r.transition?.handoff;
   const base=r.transition?.catchSpan?smooth((now-r.transition.at)/r.transition.catchSpan):1;`);
  poses=edit(poses,'leg?stride:handoffWeight(handoff,k,now,blend)',
    'leg?stride:base<1&&lowerBody.has(k)?base:handoffWeight(handoff,k,now,blend)');
  poses=edit(poses,'if(blend>=1&&(!handoff','if(base>=1&&blend>=1&&(!handoff');
  poses=edit(poses,' deliver(T,r,v,plan.balance);',
    ' if(field)braceKnee(r,plan);\n deliver(T,r,v,plan.balance);')+'\n'+braceKnee+'\n';
  put('assets/three/stage-walk.js',walk+'\n'+kneeClearance+'\n');
  put('assets/three/stage-life.js',module(life,'walk-cycle','stage-walk')+'\n'+pursuitStride+'\n');
  return module(module(poses,'walk-cycle','stage-walk'),'life-motion','stage-life');
}
