// One clock for shoulder opposition, weight transfer and both feet. A tile
// carries two contacts at 1/4 and 3/4 of *distance*, matching field-weather.
const {sin,cos,PI,sqrt}=Math;
const limit=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const ease=x=>limit(x)**2*(3-2*limit(x));
const beat=(x,a,b,c)=>ease((x-a)/(b-a))*(1-ease((x-b)/(c-b)));
const rad=PI/180;

// These four sculpts stand with the left boot well in front. Move it
// first and land on the rear boot to avoid dragging it into the stop.
// Keep the same sign convention as the terrain marks (+1 = right).
export const firstBoot=id=>id==='B03'||id==='A09'||id==='A12'||id==='U19'?-1:1;

export function stridePose(plan,u,p,t,now,seed,joined,turn,add){
 const {family,hand}=plan.delivery;
 const heavy=family==='heavy'||family==='hammer'||family==='shield';
 const coupled=joined||family==='heavy'||family==='rifle'||family==='mount'||family==='bow';
 const loose=family==='fist'||family==='claw';
 const chain=u.locomotion?.at===u.stepAt?u.locomotion:null;
 const lead=firstBoot(u.id),f=limit(p.travel??t),q=limit(p.progress??f);
 const a=2*PI*f+(lead<0?PI:0);
 const load=chain?.entry?1:ease(f/.19),stop=chain?.exit?1:ease((1-f)/.20);
 const speed=limit((.52-(u.stepDuration||.5))/.24);
 const run=speed*load*stop,launch=chain?.entry?0:beat(q,-.08,.16,.51);
 const brake=chain?.exit?0:beat(q,.61,.88,1.09);
 const corner=limit(turn/1.57,-1,1)*beat(q,-.04,.18,.61);
 const accent=sin((plan.stride??Math.floor(now/.6))*2.39996+seed*.71)*sin(PI*f)**2;
 const push=sin(a+.24),compress=cos(2*(a-2.26)),counter=sin(a-.18);
 const effort=1+(heavy?-.14:0)+.16*run+.066*accent;
 // The pelvis advances on the reaching side. Let the opposite shoulder
 // approach, keeping the eye line level instead of rolling the whole body.
 const pitch=(heavy?5.6:4.6)+4.2*run+5.2*launch-3.9*brake+1.05*compress+.68*accent;
 const twist=4.4*effort*push,roll=.93*counter;
 add('pelvis',.21*pitch,twist-4*corner,roll+1.5*corner);
 add('chest',.79*pitch,-twist-5.2*effort*counter-4*corner,-1.43*roll+3.6*corner);
 add('head',-.81*pitch+.48*sin(2*a),4.4*effort*counter+16*corner,.47*roll-3.6*corner);
 plan.shift=[-.007*sin(a-.73)-.021*corner,.009*launch-.009*brake];
 if(!joined)for(const sign of [-1,1]){
   const arm=sign>0?'left_':'right_';
   const range=coupled?1.8:loose?19:family==='twin'||family==='dual'?9:sign===hand?4:15;
   const swing=sign*effort*sin(a-.19);
   add(arm+'upper_arm',-range*swing-(coupled?0:3*run),0,sign*.075*range);
   add(arm+'forearm',-range*(.65+.36*sign*sin(a-.5)+.55*run));
   add(arm+'hand',-range*.13*sign*sin(a-.8));
 }
 const length=Math.hypot(u.x-u.sx,u.y-u.sy);
 plan.gait={f,lead,load:load*stop,first:!chain?.entry,last:!chain?.exit,run,heavy,compress,
   lift:1+.074*sin(seed*.93)+.065*accent,length:length>.01?Math.min(Math.SQRT2,length):1};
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
export function footArc(f,sign,length,run,heavy){
 const phase=(f+(sign<0?.75:.25))%1;
 const stance=.32-.077*(length-1)/(Math.SQRT2-1)-.035*run;
 const swing=limit((phase-stance)/(1-stance));
 const stride=length*(stance*.5-phase+ease(swing));
 const reach=Math.max(.153,length*stance*.5),cushion=.201-reach;
 const excess=Math.max(0,Math.abs(stride)-reach);
 const z=Math.sign(stride)*(Math.min(reach,Math.abs(stride))+cushion*Math.tanh(excess/cushion));
 const lift=(heavy?.047:.055)+.020*run;
 const y=lift*sin(PI*swing)**2;
 const roll=beat(phase,stance*.68,stance+.135,.79);
 const heel=phase>.8?ease((phase-.80)/.17):1-ease(phase/.102);
 const pitch=rad*((14+8*run)*roll-8*heel);
 return {z,y,pitch};
}

function target(leg,gait,scale,hip){
 const {sign,start,h,toe,heel,offset,goal,anchor,thigh,a,b}=leg;
 const {f,length,run,heavy,load}=gait;
 const side=sign*gait.lead;
 const arc=footArc(f,side,length,run,heavy),pitch=arc.pitch;
 const rise=arc.y*gait.lift;
 // Rotate around the contacting edge of the sole, not the ankle centre.
 const edge=pitch>0?toe:heel;
 const x=sign*(heavy?.098:.089)-offset;
 const y=h*cos(pitch)+edge*sin(pitch)+rise;
 const z=arc.z/scale-.025+h*sin(pitch)+edge*(1-cos(pitch));
 goal.set(x,y,z);
 // Leave and reacquire the authored stance one foot at a time. Open the
 // lead foot on its way down, so it need not slide sideways after contact.
 const departing=side>0&&gait.first&&f<.35;
 const landing=side>0&&gait.last&&f>.50;
 if(departing||landing){
   const blend=landing?ease((f-.51)/.24):1-ease((f-.06)/.24);
   const travel=(landing?1-f:-f)*length/scale;
   const limitZ=landing?.19:-.218;
   const room=Math.abs(limitZ-start.z);
   const reach=Math.min(room*.68,Math.abs(travel));
   const cushion=Math.max(.001,room*.32);
   const dz=reach+cushion*Math.tanh((Math.abs(travel)-reach)/cushion);
   goal.x+=(start.x-x)*blend;
   goal.z+=(start.z+Math.sign(travel)*dz-z)*blend;
   goal.y+=(start.y+rise-y)*blend;
   leg.pitch=pitch*(1-blend);
 }else{
   goal.lerp(start,1-load);
   leg.pitch=pitch*load;
 }
 anchor.copy(thigh.position).applyQuaternion(hip.quaternion);
 const dx=goal.x-hip.position.x-anchor.x,dz=goal.z-hip.position.z-anchor.z;
 return goal.y-anchor.y+sqrt(Math.max(0,(a+b-.0008)**2-dx*dx-dz*dz));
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
 r.euler.set(leg.pitch,0,0,'XYZ');
 foot.quaternion.copy(world).invert().multiply(r.delta.setFromEuler(r.euler));
}

export function placeFeet(T,r,gait,scale){
 const rig=r.walk??={left:boot(T,r,1),right:boot(T,r,-1),
   axis:new T.Vector3(),pole:new T.Vector3(),along:new T.Vector3(),parent:new T.Quaternion(),world:new T.Quaternion()};
 const hip=r.nodes.get('pelvis'),origin=r.rest.get('pelvis').p;
 const level=origin.y-(.014+.006*gait.compress+.009*gait.run)*gait.load;
 hip.position.y=Math.min(level,target(rig.right,gait,scale,hip),target(rig.left,gait,scale,hip));
 solve(r,rig.right,hip);solve(r,rig.left,hip);
}
