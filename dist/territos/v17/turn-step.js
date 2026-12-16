// Small changes of bearing stay in the neck and trunk. On a quarter turn
// the outside foot steps round a pivot. On a reversal the inside foot also
// lifts, but only once the first has taken the load. Progress is actual
// heading change, so a pause, seek or turn across +/-pi needs no step clock.
const ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
const lift=t=>t>0&&t<1?Math.sin(Math.PI*t)**2:0;

export function turnFootfall(turn,progress){
 const size=Math.abs(turn);
 if(!(Number.isFinite(size)&&size>.45&&progress>0&&progress<1))return;
 const weight=ease((size-.45)/.72);
 const second=ease((size-1.87)/.55);
 const span=.63-.17*second,transfer=Math.max(.51,span+.05);
 const open=lift((progress-.015)/span);
 const catchUp=second*lift((progress-transfer)/(.98-transfer));
 return {turn,progress,weight,open,catchUp,span,transfer};
}

function boot(T,r,sign){
 const side=sign>0?'left_':'right_';
 const thigh=r.nodes.get(side+'thigh'),shin=r.nodes.get(side+'shin'),foot=r.nodes.get(side+'foot');
 const start=r.rest.get('pelvis').p.clone().add(thigh.position).add(shin.position).add(foot.position);
 return {sign,thigh,shin,foot,rest:start,start:start.clone(),goal:new T.Vector3(),anchor:new T.Vector3(),
   upper:shin.position.clone().normalize(),lower:foot.position.clone().normalize(),
   a:shin.position.length(),b:foot.position.length()};
}

// Inverse-rotate the planted ankle about the unit's centre. As the load
// rolls onto the other foot, let the heel pivot instead of crossing the
// legs or twisting the ankle through the full remaining angle.
export function turnAnkle(leg,step){
 const {sign,goal,start}=leg;
 const {turn,progress:t,span,transfer,open,catchUp}=step;
 const first=sign*turn<0;
 const arc=first?1-t:t;
 const release=ease((1-arc)/(first?span:1-transfer));
 const angle=Math.abs(turn)*arc;
 const yaw=leg.yaw=-sign*(angle<.46?angle:.46+.24*Math.tanh((angle-.46)/.24))*release;
 const rise=first?open:catchUp;
 const x=start.x*Math.cos(yaw)+start.z*Math.sin(yaw);
 goal.x=sign*(Math.max(.066,sign*x)+.016*rise);
 goal.y=start.y+.051*rise;
 goal.z=start.z*Math.cos(yaw)-start.x*Math.sin(yaw);
}

// A guard already has two spread, turned-out feet and a lowered pelvis.
// Pick up the actual pose here instead of resetting it to the taller idle.
function stance(leg,hip,brace){
 const {sign,start,rest,thigh,shin,foot}=leg;
 if(brace){
   start.copy(foot.position).applyQuaternion(shin.quaternion).add(shin.position)
     .applyQuaternion(thigh.quaternion).add(thigh.position).applyQuaternion(hip.quaternion).add(hip.position);
 }else start.copy(rest);
 leg.toe=brace?sign*(sign===brace.lead?.11:.26):0;
 leg.pole=sign*(brace?(sign===brace.lead?.38:.66):.12);
}

function reach(leg,hip){
 const {goal,anchor,thigh,a,b}=leg;
 anchor.copy(thigh.position).applyQuaternion(hip.quaternion);
 const x=goal.x-hip.position.x-anchor.x,z=goal.z-hip.position.z-anchor.z;
 return goal.y-anchor.y+Math.sqrt(Math.max(0,(a+b-.0004)**2-x*x-z*z));
}

// Two-link solve with a forward knee. Preserve the sculpt's bone lengths
// and restore the foot orientation after bending the knee.
function solve(rig,hip,leg,weight){
 const {thigh,shin,foot,upper,lower,a,b,goal,anchor,yaw}=leg;
 const {axis,knee,dir,upperQ,lowerQ,toeQ}=rig;
 axis.subVectors(goal,anchor).sub(hip.position);
 const d=Math.max(Math.abs(a-b)+.0001,Math.min(a+b-.0001,axis.length()));
 axis.normalize();
 const split=(a*a-b*b+d*d)/(2*d);
 knee.set(leg.pole+.34*yaw,0,1);
 knee.addScaledVector(axis,-knee.dot(axis)).normalize().multiplyScalar(Math.sqrt(Math.max(0,a*a-split*split)));
 upperQ.setFromUnitVectors(upper,dir.copy(axis).multiplyScalar(split).add(knee).normalize());
 lowerQ.setFromUnitVectors(lower,dir.copy(axis).multiplyScalar(d-split).sub(knee).normalize());
 toeQ.setFromAxisAngle(rig.up,yaw+leg.toe);
 thigh.quaternion.slerp(rig.local.copy(hip.quaternion).invert().multiply(upperQ),weight);
 shin.quaternion.slerp(upperQ.invert().multiply(lowerQ),weight);
 foot.quaternion.slerp(lowerQ.invert().multiply(toeQ),weight);
}

export function applyTurnStep(T,r,plan){
 if(!plan.turnStep||plan.gait||plan.pivot||plan.arrival||plan.forced||plan.relock)return;
 const step=turnFootfall(plan.turnStep.turn,plan.turnStep.progress);
 if(!step)return;
 const rig=r.turnFeet??={left:boot(T,r,1),right:boot(T,r,-1),up:new T.Vector3(0,1,0),
   axis:new T.Vector3(),knee:new T.Vector3(),dir:new T.Vector3(),local:new T.Quaternion(),
   upperQ:new T.Quaternion(),lowerQ:new T.Quaternion(),toeQ:new T.Quaternion()};
 const hip=r.nodes.get('pelvis'),t=step.progress;
 const brace=plan.delivery?.brace;
 stance(rig.left,hip,brace);
 stance(rig.right,hip,brace);
 turnAnkle(rig.left,step);
 turnAnkle(rig.right,step);
 const weight=step.weight*ease(Math.min(t,1-t)/.105);
 hip.position.x+=Math.sign(step.turn)*.014*weight*(step.open-step.catchUp);
 const level=Math.min(hip.position.y,r.rest.get('pelvis').p.y);
 const y=Math.min(level-.006,reach(rig.right,hip),reach(rig.left,hip));
 hip.position.y+=(Math.max(level-.03,y)-hip.position.y)*weight;
 solve(rig,hip,rig.left,weight);
 solve(rig,hip,rig.right,weight);
}
