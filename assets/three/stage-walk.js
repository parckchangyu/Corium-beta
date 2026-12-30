// One clock for shoulder opposition, weight transfer and both feet. A tile
// carries two contacts in distance space, shared with field-weather.
const {sin,cos,PI,sqrt}=Math;
const limit=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const ease=x=>limit(x)**2*(3-2*limit(x));
const beat=(x,a,b,c)=>ease((x-a)/(b-a))*(1-ease((x-b)/(c-b)));
const rad=PI/180;

// Lead with the forward boot on staggered sculpts. For even stances
// distribute the weight across both sides of each squad. Terrain marks
// use this same sign (+1 = right), including the very last braking step.
const leftLead=new Set([
 'U02','U05','U07','U08','U09','U11','U14','U16','U19','U20',
 'B01','B03','B05','B08','B09','B12','B13','B14','B16','B18',
 'A01','A03','A04','A05','A07','A09','A11','A12','A18','A20',
 'M02','M05','M07','M08','M10','M11','M13','M16','M18','M20'
]);
export const firstBoot=id=>leftLead.has(id)?-1:1;

// A one-tile separation from a visible opponent can keep the old facing.
// Latch only after public departure. A longer route uses the running cycle.
const retreats=new WeakMap();
export function retreatStep(u,p,battle,facing,previousYaw,now){
 if(!facing||!Number.isFinite(u.stepAt)||u.stepAt>now)return;
 if(p.moving&&facing.reverse==null){
   facing.reverse=false;
   const m=u.locomotion,dx=u.x-u.sx,dz=u.y-u.sy;
   if(battle.phase!=='action'||battle.winner!=null||u.passing||!m||m.at!==u.stepAt||
      m.entry||m.exit||Math.hypot(dx,dz)!==1||!Number.isFinite(previousYaw))return;
   const yaw=Math.atan2(-dx,-dz);
   if(cos(yaw-previousYaw)<.94)return;
   const opposite=(battle.captains||[]).some(v=>v.side!==u.side&&v.live&&!v.hidden&&v.curhp>0&&
     !(v.entryAt>u.stepAt||v.stepAt+v.stepDuration>u.stepAt)&&v.x===u.sx-dx&&v.y===u.sy-dz);
   if(opposite){
     facing.reverse=true;facing.yaw=yaw;
     retreats.set(u,{at:u.stepAt,entry:u.entryAt});
   }
 }
 if(facing.reverse)p.backStep=true;
}
export function retreatPrint(u){
 const step=retreats.get(u);
 return !!step&&step.at===u.stepAt&&step.entry===u.entryAt;
}

// Offset the two heel strikes independently. Give the braking foot a
// narrower window and a slightly longer swing to regain its wide stance.
// Each permutation visits every slot exactly once per full roster.
// Keep the pair on subsequent tiles so both legs join without a snap.
// Older recordings which have no travel chain keep their original marks.
// The Three.js builder also emits this function into the classic audio adapter.
export function bootBeats(u){
 const {id,locomotion}=u;
 if(!locomotion||locomotion.at!==u.stepAt||typeof id!=='string')return {front:.25,rear:.75};
 const group='UBAM'.indexOf(id[0]),n=Number(id.slice(1));
 if(group<0||!(n>0&&n<=20))return {front:.25,rear:.75};
 const key=20*group+n-1+29*(u.side||0);
 return {front:.235+((key*31+7)%80-39.5)*.0009,rear:.76+((key*53+17)%80-39.5)*.0006};
}

// Ease the shoulders from one contact to the other. Keep each support
// foot on its own linear clock to cancel the exact distance travelled.
function bodyPhase(f,{front,rear}){
 const since=(1+f-front)%1,gap=rear-front;
 const weight=since<gap?ease(since/gap):ease((1-since)/(1-gap));
 return f-(front-.25)*(1-weight)-(rear-.75)*weight;
}

// A stance affects the reaching arm, how high the knee travels, and
// the lag of the elbow. Footfalls and the gameplay clock stay fixed.
const carriage={
 veteran:{lean:-.65,swing:.85,lift:.93,lag:.24},
 fiery:  {lean:1.35,swing:1.14,lift:1.12,lag:.02},
 careful:{lean:.64,swing:.76,lift:.96,lag:.32},
 precise:{lean:-.32,swing:.93,lift:1.03,lag:.08},
 proud:  {lean:-1.25,swing:1.08,lift:1.09,lag:.19},
 tense:  {lean:1.12,swing:.91,lift:1.04,lag:-.04}
};

export function stridePose(plan,u,p,t,now,seed,joined,turn,add,carry){
 const {family,hand}=plan.delivery;
 const heavy=family==='heavy'||family==='hammer'||family==='shield';
 const coupled=joined||family==='heavy'||family==='rifle'||family==='mount'||family==='bow';
 const loose=family==='fist'||family==='claw';
 const chain=carry||(u.locomotion?.at===u.stepAt?u.locomotion:null);
 const lead=firstBoot(u.id),f=limit(p.travel??t),q=limit(p.progress??f);
 const beats=bootBeats(u),phase=bodyPhase(f,beats);
 const a=2*PI*phase+(lead<0?PI:0)+(p.backStep?PI:0);
 const style=carriage[plan.temperament]||carriage.precise;
 const machine=u.id?.[0]==='M';
 const lag=style.lag+(heavy?.13:0)+.055*sin(seed*1.73);
 const passing=u.passing&&p.field?beat(f,.09,.46,.89):0;
 const load=chain?.entry?1:ease(f/.19),stop=chain?.exit?1:ease((1-f)/.20);
 const speed=limit((.52-(u.stepDuration||.5))/.24);
 const run=speed*load*stop,launch=chain?.entry?0:beat(q,-.08,.16,.51);
 const brake=chain?.exit?0:beat(q,.61,.88,1.09);
 const corner=limit(turn/1.57,-1,1)*beat(q,-.04,.18,.61);
 const accent=sin((plan.stride??Math.floor(now/.6))*2.39996+seed*.71)*sin(PI*f)**2;
 const push=sin(a+.24),compress=cos(2*(a-2.26)),counter=sin(a-.05-lag);
 const effort=1+(heavy?-.14:0)+.16*run+.066*accent;
 // The pelvis advances on the reaching side. Let the opposite shoulder
 // approach, keeping the eye line level instead of rolling the whole body.
 const pitch=style.lean+(heavy?3.8:3.1)+3.4*run+2.7*launch-2.1*brake+.36*compress+.28*accent;
 const twist=2.7*effort*push,roll=(machine?.18:.29)*counter;
 add('pelvis',.21*pitch,twist-4*corner,roll+1.5*corner);
 add('chest',.79*pitch,-twist-2.1*effort*counter-4*corner,-1.43*roll+3.6*corner);
 add('head',-.81*pitch+.48*sin(2*a),1.9*effort*counter+16*corner,.47*roll-3.6*corner);
 plan.shift=[-.002*sin(a-.73)-.013*corner,.009*launch-.009*brake];
 // Passing lanes put the other model on the local +X side. Tuck
 // the near elbow, thread the shoulders, then look down the route again.
 if(passing){
   const yieldAngle=(coupled?9:15)*passing;
   add('chest',2.7*passing,-yieldAngle,4.7*passing);
   add('head',-1.8*passing,yieldAngle+7*beat(f,.03,.30,.67),-3.9*passing);
   if(!coupled){
     add('left_upper_arm',7*passing,-8*passing,-6*passing);
     add('left_forearm',-12*passing);
   }
 }
 if(!joined)for(const sign of [-1,1]){
   const arm=sign>0?'left_':'right_';
   const range=coupled?1.8:loose?19:family==='twin'||family==='dual'?9:sign===hand?4:15;
   const reach=a-.07-lag+.04*sign;
   const swing=sign*effort*style.swing*sin(reach);
   add(arm+'upper_arm',-range*swing-(coupled?0:3*run),0,sign*.075*range);
   add(arm+'forearm',-range*(.65+.36*sign*sin(reach-.30)+.55*run));
   add(arm+'hand',-range*.13*sign*sin(reach-.60));
 }
 const length=Math.hypot(u.x-u.sx,u.y-u.sy);
 // The renderer eases its shortest yaw arc over the first .32 of the
 // clock, whereas footsteps use distance. The acceleration ramps change
 // where an early heel strike falls in the turn.
 const bend=!p.backStep&&!u.passing&&Number.isFinite(p.turn)&&Math.abs(p.turn)>.001&&f<.68;
 const ramp=chain?.entry?0:.045;
 const strike=ramp+beats.front*(1-ramp-(chain?.exit?0:.045));
 plan.gait={f,phase,beats,lead,load:load*stop,first:!chain?.entry,last:!chain?.exit,run,heavy,compress,
   reverse:!!p.backStep,correction:p.backStep||bend?null:supportCorrection(u,p,f,lead,turn,beats),
   bend:bend?{arc:p.turn,turned:p.turn*ease(q/.32),atHeel:p.turn*(1-ease(strike/.32))}:null,
   lane:u.passing&&Number.isFinite(p.yaw)?p.yaw-Math.atan2(u.x-u.sx,u.y-u.sy):null,
   lift:style.lift*(1+.074*sin(seed*.93)+.065*accent),length:length>.01?Math.min(Math.SQRT2,length):1};
 plan.accent=Math.abs(corner)>.12?'pivot':brake>.12?'brake':launch>.12?'push':'stride';
}

// Collect the lowest support points across the heel-to-toe roll just once
// per geometry. Thin soles often lose the actual tip to uniform subsampling.
export function soleProfile(mesh,boots){
 const {position:p,skinIndex:j,skinWeight:w}=mesh.geometry.attributes;
 const contacts=new Set(),bounds={};
 for(const name of ['left_foot','right_foot']){
   const index=mesh.skeleton.bones.findIndex(b=>b.name===name);
   const candidates=[];
   let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity,ground=Infinity;
   for(const i of boots){
     const y=p.getY(i);
     if(y>=.095)continue;
     for(let k=i*4;k<i*4+4;k++){
       if(j.array[k]!==index||w.array[k]<.85)continue;
       candidates.push(i);
       if(y<.034){
         const x=p.getX(i),z=p.getZ(i);
         x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z);
         ground=Math.min(y,ground);
       }
       break;
     }
   }
   bounds[name]={x0,x1,z0,z1,ground};
   for(let angle=-12;angle<=32;angle+=2){
     const slope=Math.tan(rad*angle);
     let low=Infinity,point;
     for(const i of candidates){
       const y=p.getY(i)-p.getZ(i)*slope;
       if(y<low){low=y;point=i}
     }
     if(point!=null)contacts.add(point);
   }
 }
 return {bounds,contacts:contacts.size?[...contacts]:null};
}

// Character meshes are authored in a wide combat stance. Measure each
// actual sole separately: the ankle offsets are not mirrored on many rigs.
function boot(T,r,sign){
 const prefix=sign>0?'left_':'right_',node=part=>r.nodes.get(prefix+part);
 const thigh=node('thigh'),shin=node('shin'),foot=node('foot');
 const start=r.rest.get('pelvis').p.clone().add(thigh.position).add(shin.position).add(foot.position);
 let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity,ground=Infinity;
 for(const {bounds} of r.feet){
   const b=bounds[foot.name];
   x0=Math.min(x0,b.x0);x1=Math.max(x1,b.x1);z0=Math.min(z0,b.z0);z1=Math.max(z1,b.z1);
   ground=Math.min(ground,b.ground);
 }
 const found=Number.isFinite(ground);
 const toe=found?limit(z1-start.z,.058,.145):.105;
 const heel=found?limit(z0-start.z,-.098,-.025):-.051;
 const offset=found?limit((x0+x1)*.5-start.x,-.026,.026):0;
 return {sign,thigh,shin,foot,start,heel,toe,offset,h:start.y-(found?ground:0),
   upper:shin.position.clone().normalize(),lower:foot.position.clone().normalize(),
   a:shin.position.length(),b:foot.position.length(),anchor:new T.Vector3(),goal:new T.Vector3()};
}

// The support foot cancels root travel in world units. A smooth swing
// passes the knee forward and lands heel first. No scaling or bone stretch.
export function footArc(f,sign,length,run,heavy,beats){
 const contact=sign<0?(beats?.front??.25):(beats?.rear??.75);
 const phase=(f+(1-contact))%1;
 const stance=.275-.051*(length-1)/(Math.SQRT2-1)-.020*run;
 const swing=limit((phase-stance)/(1-stance));
 const stride=length*(stance*.5-phase+ease(swing));
 const reach=Math.max(.1375,length*stance*.5),cushion=.172-reach;
 const excess=Math.max(0,Math.abs(stride)-reach);
 const z=Math.sign(stride)*(Math.min(reach,Math.abs(stride))+cushion*Math.tanh(excess/cushion));
 const lift=(heavy?.034:.040)+.013*run;
 const y=lift*sin(PI*swing)**2;
 const roll=beat(phase,stance*.68,stance+.135,.79);
 const heel=phase>.8?ease((phase-.80)/.17):1-ease(phase/.102);
 const pitch=rad*((10+5*run)*roll-6*heel);
 return {z,y,pitch};
}

// Sample a separate local plane for each sole, including on a diagonal.
// Pivot around its projected centre so the toe does not slide with pitch.
function incline(leg,sample){
 const {goal,offset,h,heel,toe,pitch,yaw}=leg;
 // Terrain is expressed in body axes. On a pivot, probe along the
 // planted boot's own length and width rather than across its instep.
 const c=cos(yaw),s=sin(yaw),mid=.5*(toe+heel),reach=mid*cos(pitch)-h*sin(pitch);
 const x=goal.x+offset*c+reach*s,z=goal.z+reach*c-offset*s;
 const front=sample(x+s*(toe-mid),z+c*(toe-mid)),rear=sample(x+s*(heel-mid),z+c*(heel-mid));
 const left=sample(x+c*.05,z-s*.05),right=sample(x-c*.05,z+s*.05);
 const rise=limit(.5*(left+right),-.12,.12);
 const roll=leg.roll=limit(Math.atan2(left-right,.1),-.19,.19);
 const next=leg.pitch=pitch-limit(Math.atan2(front-rear,toe-heel),-.26,.26);
 const before=-h*cos(pitch)-mid*sin(pitch),after=-h*cos(next)-mid*sin(next);
 const across=offset*cos(roll)-after*sin(roll),along=mid*cos(next)-h*sin(next);
 goal.x=x-c*across-s*along;
 goal.z=z+s*across-c*along;
 goal.y+=rise+before-offset*sin(roll)-after*cos(roll);
}

// In a turn the outgoing course and the boot have different axes. Rotate
// each contact back through the root yaw using this rig's actual ankle,
// not the nominal footprint used for the board overlay.
function turnPlant(leg,gait,scale){
 const {sign,start,goal,offset}=leg,{f,beats,length,bend}=gait;
 const {arc,turned,atHeel}=bend;
 const front=sign*gait.lead<0;
 let angle=arc-turned;
 let x=goal.x,z=goal.z,weight,yaw;
 if(front){
   const age=f-beats.front;
   weight=ease((age+.18)/.18)*(1-ease((age-.20)/.19));
   // The knee already starts to tuck on lift, before heel weight ramps up.
   if(age<0)angle=atHeel;
   // A long inside step on a sharp corner would plant the boot across the
   // opposite shin. Shorten and widen the step *before* the heel touches.
   // Keep that adjustment in world space until the weight leaves the heel.
   const c=cos(atHeel),s=sin(atHeel);
   const reach=footArc(beats.front,-1,length,gait.run,gait.heavy,beats).z/scale-.013;
   const width=(gait.heavy?.086:.078)-sign*offset;
   const clearance=Math.max(0,.076-c*width-sign*s*reach);
   const out=sign*Math.min(.064,c*clearance);
   const back=Math.min(0,sign*s*clearance);
   x=cos(angle)*(goal.x+out)+sin(angle)*(goal.z+back);
   z=cos(angle)*(goal.z+back)-sin(angle)*(goal.x+out);
   yaw=angle;
 }else{
   if(f>=.22)return;
   weight=1-ease((f-.045)/.175);
   // Subtract root travel along the new course, not the previous heading.
   // The old toe stays put until push-off, including from a wide idle stance.
   const d=f*length/scale;
   const a=gait.first?start.x:goal.x;
   const delta=gait.first?0:footArc(0,1,length,gait.run,gait.heavy,beats).z-footArc(f,1,length,gait.run,gait.heavy,beats).z;
   const b=gait.first?start.z:goal.z+delta/scale;
   x=cos(turned)*a-sin(turned)*b-d*sin(angle);
   z=cos(turned)*b+sin(turned)*a-d*cos(angle);
   yaw=-turned;
 }
 goal.x+=(x-goal.x)*weight;
 goal.z+=(z-goal.z)*weight;
 // Tuck the swinging knee in the fastest part of a reversal. Sweeping
 // a fully extended leg around the root would fling the boot sideways.
 if(front&&f<beats.front){
   const tuck=ease((Math.abs(arc)-1.25)/1.88)*beat(f,0,.128,beats.front);
   goal.z*=1-.62*tuck;
   goal.y+=.026*tuck;
 }
 // Let the ankle roll into a pivot rather than winding it through a full
 // reversal. The knee still follows the pelvis and keeps its original span.
 const size=Math.abs(yaw);
 leg.yaw+=weight*Math.sign(yaw)*(size<.48?size:.48+.36*Math.tanh((size-.48)/.36));
}

// During a swap the root travels on a half sine, not on the line through
// the tile centres. Plant the inside boot near the first contact and the
// outside boot nearer the widest part of the curve.
function passingPlant(leg,gait,scale){
 const {goal,sign}=leg,{lane,f,beats,length}=gait;
 const age=f-beats.front;
 const weight=ease((age+.15)/.15)*(1-ease((age-.205)/.20));
 if(!weight)return;
 const radius=.22*length/scale;
 const lateral=radius*(sin(PI*f)-(sign>0?sin(PI*beats.front):1));
 const x=goal.x+lateral+sign*(sign>0?.024:.036);
 const c=cos(lane),s=sin(lane);
 const a=c*x-s*goal.z,b=s*x+c*goal.z;
 goal.x+=(a-goal.x)*weight;
 goal.z+=(b-goal.z)*weight;
 leg.yaw-=weight*limit(Math.atan2(s,c),-.57,.57);
}

export function bootTarget(leg,gait,scale,relief){
 const {sign,start,h,toe,heel,offset,goal}=leg;
 const {f,length,run,heavy,load}=gait;
 const side=sign*gait.lead;
 const direction=gait.reverse?-1:1;
 const arc=footArc(f,side,length,run,heavy,gait.beats);
 // Backing up, the toes touch first and the heel is the last contact.
 const pitch=gait.reverse?-.66*arc.pitch:arc.pitch;
 const rise=arc.y*gait.lift;
 // Open the swinging foot toward a nearby opponent, with both contacts
 // still facing along the path. The supporting foot never twists.
 leg.yaw=gait.nearYaw?gait.nearYaw*ease((rise-.012)/.034)*load:0;
 const sweep=leg.yaw;
 // Rotate around the contacting edge of the sole, not the ankle centre.
 const edge=pitch>0?toe:heel;
 const x=sign*(heavy?.086:.078)-offset;
 const y=h*cos(pitch)+edge*sin(pitch)+rise;
 const z=direction*arc.z/scale-.013+h*sin(pitch)+edge*(1-cos(pitch));
 goal.set(x,y,z);
 // Leave and reacquire the authored stance one foot at a time. Open the
 // lead foot on its way down, so it need not slide sideways after contact.
 const departing=side>0&&gait.first&&f<.35;
 const landing=side>0&&gait.last&&f>.50;
 if(departing||landing){
   const blend=landing?ease((f-.50)/(gait.beats.rear-.50)):1-ease((f-.06)/.24);
   const travel=direction*(landing?1-f:-f)*length/scale;
   // The last backwards contact lands on the toe. An offset, long boot
   // rolls down as the hip catches up rather than skating under a rigid ankle.
   const roll=landing&&gait.reverse?.45*ease((-start.z-travel-.155)/.20):0;
   const curl=h*sin(roll)+toe*(1-cos(roll));
   const limitZ=travel>0?.24:landing?-.329-curl:-.218;
   const room=Math.abs(limitZ-start.z);
   const reach=Math.min(room*(landing?.91:.68),Math.abs(travel));
   const cushion=Math.max(.001,room*(landing?.09:.32));
   const dz=reach+cushion*Math.tanh((Math.abs(travel)-reach)/cushion);
   goal.x+=(start.x-x)*blend;
   goal.z+=(start.z+Math.sign(travel)*dz+curl-z)*blend;
   goal.y+=(start.y+rise+h*(cos(roll)-1)+toe*sin(roll)-y)*blend;
   leg.pitch=pitch*(1-blend)+roll*blend;
 }else{
   goal.lerp(start,1-load);
   leg.pitch=pitch*load;
 }
 if(gait.bend)turnPlant(leg,gait,scale);
 else if(side<0&&gait.lane!=null)passingPlant(leg,gait,scale);
 else if(gait.correction){
   const [dx,dz]=sign>0?gait.correction.left:gait.correction.right;
   goal.x+=dx/scale;goal.z+=dz/scale;
 }
 // Extend the trailing ankle around the toe. Move the ankle in both
 // axes so that increasing its pitch does not drag the planted toe.
 if(!gait.reverse&&side>0&&gait.first&&gait.push){
   const a=leg.pitch,b=a+gait.push*rad*8;
   goal.y+=h*(cos(b)-cos(a))+toe*(sin(b)-sin(a));
   goal.z+=h*(sin(b)-sin(a))-toe*(cos(b)-cos(a));
   leg.pitch=b;
 }
 // The lifted boot sweeps out on the open side. Widen the other
 // swing less, so the feet can pass without scuffing at close range.
 goal.x+=sign*.068*Math.abs(sweep)+.035*sweep;
 // Maintain a lane for each knee and sole, even on narrow, offset boots.
 const centre=leg.yaw?offset*cos(leg.yaw)+.5*(toe+heel)*sin(leg.yaw):offset;
 const floor=Math.max(.046,.057-sign*centre);
 if(sign*goal.x<floor+.009)goal.x=sign*(floor+.009+.009*Math.tanh((sign*goal.x-floor-.009)/.009));
 leg.roll=0;
 if(relief)incline(leg,relief);
}

function target(leg,gait,scale,hip,relief){
 const {anchor,thigh,goal,a,b}=leg;
 bootTarget(leg,gait,scale,relief);
 anchor.copy(thigh.position).applyQuaternion(hip.quaternion);
 const dx=goal.x-hip.position.x-anchor.x,dz=goal.z-hip.position.z-anchor.z;
 return goal.y-anchor.y+sqrt(Math.max(0,(a+b-.0008-.0037*gait.load)**2-dx*dx-dz*dz));
}

function solve(r,leg,hip){
 const {thigh,shin,foot,anchor,goal,a,b,sign,upper,lower}=leg;
 const {axis,pole,along,parent,world}=r.walk;
 anchor.add(hip.position);
 axis.subVectors(goal,anchor);
 const d=limit(axis.length(),Math.abs(a-b)+.0001,a+b-.0001);
 axis.normalize();
 // Project a slightly outward knee guide onto the plane normal to the leg.
 pole.set(sign*.095,0,1);
 pole.addScaledVector(axis,-pole.dot(axis)).normalize();
 const split=(a*a-b*b+d*d)/(2*d);
 pole.multiplyScalar(sqrt(Math.max(0,a*a-split*split)));
 along.copy(axis).multiplyScalar(split).add(pole).normalize();
 world.setFromUnitVectors(upper,along);
 thigh.quaternion.copy(hip.quaternion).invert().multiply(world);
 parent.copy(world).invert();
 along.copy(axis).multiplyScalar(d-split).sub(pole).normalize();
 world.setFromUnitVectors(lower,along);
 shin.quaternion.copy(parent).multiply(world);
 r.euler.set(leg.pitch,leg.yaw,leg.roll,'YZX');
 foot.quaternion.copy(world).invert().multiply(r.delta.setFromEuler(r.euler));
}

export function placeFeet(T,r,gait,scale,relief){
 const rig=r.walk??={left:boot(T,r,1),right:boot(T,r,-1),
   axis:new T.Vector3(),pole:new T.Vector3(),along:new T.Vector3(),parent:new T.Quaternion(),world:new T.Quaternion()};
 const hip=r.nodes.get('pelvis'),origin=r.rest.get('pelvis').p;
 if(gait.last&&(gait.reverse||gait.lane!=null)){
   const leg=gait.lead>0?rig.left:rig.right;
   // Counterbalance the long final stride in a swap or retreat before
   // solving the reach of both knees. Do not stretch the actual bones.
   const k=gait.reverse?-.075*ease((-leg.start.z+(1-gait.f)*gait.length/scale-.2)/.18):
     .056*ease((leg.start.z+.14)/.10);
   hip.position.z+=k*beat(gait.f,.46,.70,.98);
 }
 const level=origin.y-(.017+.003*gait.compress+.005*gait.run)*gait.load-(gait.compression||0);
 hip.position.y=kneeClearance(level,kneeClearance(target(rig.right,gait,scale,hip,relief),target(rig.left,gait,scale,hip,relief),gait.load),gait.load);
 solve(r,rig.right,hip);solve(r,rig.left,hip);
}

// Corrections use board units in the actor's local axes. Near the reach
// limit, ease off the plant instead of straightening the knee abruptly.
function supportDelta(x,z,weight){
 const d=Math.hypot(x,z);
 if(d>.09)weight*=(.09+.03*Math.tanh((d-.09)/.03))/d;
 return [x*weight,z*weight];
}

export function supportCorrection(u,p,f,lead,turn,beats=bootBeats(u)){
 const passing=!!u.passing,arc=p.turn??turn;
 const progress=p.progress??f;
 if(!passing&&(!(Math.abs(arc)>.001)||progress>=.32))return null;
 const dx=u.x-u.sx,dz=u.y-u.sy,length=Math.hypot(dx,dz);
 if(!(f>0&&f<1&&length>.01&&length<=Math.SQRT2&&Number.isFinite(p.yaw)))return null;
 // Work in the outgoing course frame. The renderer turns +Z towards +X,
 // so (c*x-s*z, s*x+c*z) brings a planted point back into the rig.
 const yaw=p.yaw-Math.atan2(dx,dz),c=cos(yaw),s=sin(yaw);
 const run=limit((.52-(u.stepDuration||.5))/.24);
 // Match CombatArt.position's passing arc, retaining the lateral position
 // at mid-stance even as the body rounds the outside of the other unit.
 const radius=passing?.22*length:0,lane=radius*sin(PI*f);
 // Approximate sole centres in the narrower walk and wider resting poses.
 const width=.09*lead,restX=.14*lead,restZ=-.03;
 let front=[0,0],rear=[0,0];
 // Earlier contacts must already support the turn as the heel arrives.
 const reach=Math.min(beats.front,.25)-.125;
 if(f>reach&&f<.72){
   const x=-width+lane-radius*sin(PI*.40);
   const z=footArc(f,-1,length,run,false,beats).z+.004;
   const w=ease((f-reach)/.12)*(1-ease((f-.53)/.19));
   front=supportDelta(c*x-s*z+width,s*x+c*z-z,w);
 }
 if(f<.24){
   // The previous tile's last foot still carries the load. Recover its
   // original heading from the same turn interpolation as three-renderer.
   const entry=u.locomotion?.entry;
   const from=yaw-(arc||0)*ease(progress/.32);
   const x=entry?width:restX;
   const z=entry?footArc(0,1,length,run,false,beats).z+.004:restZ;
   const back=entry?footArc(f,1,length,run,false,beats).z+.004:z-f*length;
   const a=cos(from)*x+sin(from)*z+lane,b=cos(from)*z-sin(from)*x-f*length;
   const w=entry?1-ease((f-.085)/.155):1-ease((f-.04)/.16);
   rear=supportDelta(c*a-s*b-x,s*a+c*b-back,w);
 }else if(passing&&f>.58){
   // The last step of a swap opens back into the standing pose. Project
   // its remaining chord and the lane's final tangent onto the current yaw.
   const delta=Math.atan(.22*PI)-yaw,q=cos(delta)-1,r=sin(delta);
   const remain=(1-f)*length;
   rear=supportDelta(c*lane-s*remain+q*restX+r*restZ,
                     s*lane+(c-1)*remain-r*restX+q*restZ,ease((f-.58)/.17));
 }
 return lead>0?{left:rear,right:front}:{left:front,right:rear};
}

function kneeClearance(a,b,load){
  const band=.001+.043*load,overlap=Math.max(0,band-Math.abs(a-b));
  return Math.min(a,b)-overlap*overlap/(4*band);
}
