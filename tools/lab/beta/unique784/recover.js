// Apply after the idle clip, before pose handoff and planted-foot correction.
// The rig is reused across deployments. Never carry an old stance into a spawn.
function recover785(r,plan,u,p,now,battle,motion,field){
  const rest=field&&battle.energyCombat&&u.live&&!(u.stunEnd>now)&&
    !p.moving&&!p.lookAhead&&!p.pivot&&!plan.reaction&&!plan.linked&&!motion.skillId&&
    (plan.name==='idle'||plan.name==='guard')&&plan.phase!=='windup'&&
    !battle.castQueue?.some(c=>c.unit===u)&&
    (u.autoShotsLeft===0||u.autoMoveLeft===0&&!u.order&&!u.guardFocus&&u.motion?.status==='done');
  if(!rest){r.rest785=null;return}
  let memo=r.rest785;
  if(!memo||memo.actor!==u||memo.round!==battle.round||memo.last>now)
    memo=r.rest785={actor:u,round:battle.round,start:now,last:now};
  memo.last=now;
  const age=now-Math.max(memo.start,u.impact?.at??-Infinity,u.strike?.at??-Infinity);
  const weight=smooth((age-.12)/.48);
  if(!(weight>0))return;
  const offset=(u.deployment||0)*2.39+Number(u.id.slice(1))*.73;
  const breath=Math.sin(age*2.3+offset),shift=Math.sin(age*1.38+offset);
  const check=Math.sin(age*1.8+offset)*(.5+.5*Math.cos(age*.92));
  const heavy=u.role==='수호',gun=u.rng>1,hand=(u.deployment||0)%2?1:-1;
  function joint(key,x,y,z){
    const bone=r.nodes.get(key);if(!bone)return;
    const a=weight*Math.PI/180;
    r.euler.set(x*a,y*a,z*a,'XYZ');
    bone.quaternion.multiply(r.delta.setFromEuler(r.euler)).normalize();
  }
  // Settle the shoulders over the planted leg, then scan without changing aim.
  joint('chest',5+2*breath,hand*(gun?10:6)+shift*3,hand*4+shift*2);
  joint('head',-4-breath*2,check*17-hand*4,-hand*3);
  joint('right_upper_arm',gun?17:24,gun?-6:5,gun?-4:7);
  joint('right_forearm',gun?-15:7,shift*4,2);
  joint('left_upper_arm',heavy?-12:gun?13:8,heavy?10:-6,heavy?-9:3);
  joint('left_forearm',heavy?-19:gun?-13:5,0,shift*3);
  plan.recovery785=weight;
}
