import {stridePose} from './stage-walk.js?rev=6e7b8ab91107ffadfc';
import {habit,idleGesture,personalHabit,idleTransition} from './battle-life.js?rev=77b4dbadfd2e38395822bad0ef871338489042de';
import {collapse,outcomePose} from './final-pose.js?rev=77b4dbadfd2e38395822bad0ef871338489042de';
// The match owns the path and the hit frames. The rig may only move inside
// its own footprint. All accents are sampled, never integrated per frame.
import {characterFor,characterPose} from './elite-character.js?rev=77b4dbadfd2e38395822bad0ef871338489042de';
import {captainSignal,readiness,companyPose,maintenance} from './field-company.js?rev=77b4dbadfd2e38395822bad0ef871338489042de';
import {fieldAlert} from './field-alert.js?rev=77b4dbadfd2e38395822bad0ef871338489042de';
import {fieldStrain} from './field-strain.js?rev=77b4dbadfd2e38395822bad0ef871338489042de';
import {fieldCulture} from './field-culture.js?rev=77b4dbadfd2e38395822bad0ef871338489042de';
import {turnWeight,duelBeat,nearStride} from './equipment-motion.js?rev=77b4dbadfd2e38395822bad0ef871338489042de';
import {fitting,joinedArms} from './armament.js?rev=77b4dbadfd2e38395822bad0ef871338489042de';
const {sin,cos,abs}=Math;
const limit=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const ease=x=>limit(x)**2*(3-2*limit(x));
const beat=(x,a,b,c)=>ease((x-a)/(b-a))*(1-ease((x-b)/(c-b)));
const since=(now,at)=>Number.isFinite(at)?now-at:Infinity;
export {captainSignal};
// Keep the take local to the rendered rig. The simulation consumes no
// additional random numbers or actions, even when the same frame is redrawn.
export function performanceTake(memory,name,stamp,seed){
 const old=memory[name];
 if(!Number.isFinite(stamp))return seed&3;
 if(old?.stamp===stamp)return old.index;
 const index=old&&stamp>old.stamp?(old.index+1)&3:seed&3;
 memory[name]={stamp,index};return index;
}
// Weight actual visible positions, including the public step between cells.
// A soft field of view avoids snapping between equally near opponents.
function attention(u,p,battle,now,angle,guard){
 const radius=guard?2.31:3.7,cone=guard?2.1:1.67;
 let pressure=0,yaw=0,total=0;
 for(const other of battle?.captains||[]){
   if(other.side===u.side||!other.live||other.hidden||other.curhp<=0)continue;
   const at=p.nearby?p.nearby.get(other):other.stepAt!=null&&typeof CombatArt!=='undefined'?CombatArt.position(other,now):other;
   if(!at)continue;
   const dx=at.x-(p.x??u.x),dz=at.y-(p.y??u.y),r=Math.hypot(dx,dz);
   if(!(r>.02&&r<radius))continue;
   const a=Math.atan2(dx,dz)-angle,turn=Math.atan2(sin(a),cos(a));
   if(abs(turn)>=cone)continue;
   const q=ease((radius-r)/(guard?1.2:2.1))*ease((cone-abs(turn))/.3);
   const weight=q*q/(r*r);
   pressure=Math.max(pressure,q);total+=weight;yaw+=weight*limit(turn,-1,1);
 }
 if(total>0)return {pressure,side:yaw/total};
}
// Only a resolved receipt can prompt a glance. Keep its position even when
// the injured ally moves on. A heavy hit already owns the longer witness beat.
const present=(u,at)=>u.live&&!u.hidden&&u.curhp>0&&!(u.entryAt>at||u.deployedAt>at);
const first=(a,b)=>(a.deployment??0)-(b.deployment??0)||(a.id<b.id?-1:a.id>b.id?1:0);
const distance2=(u,h)=>(u.x-h.x)**2+(u.y-h.y)**2;
function closeContact(u,battle,now){
 if(battle?.phase!=='action'||battle.winner!=null||!present(u,now)||globalThis.CORIUM_VIEW?.quality==='low')return;
 let contact,peer,range;
 for(const v of battle.captains||[]){
   if(v===u||v.side!==u.side||!present(v,now)||!v.impact)continue;
   const h=v.impact,age=now-h.at;
   if(!(age>.07&&age<.69&&Number.isFinite(h.at)&&Number.isFinite(h.loss)&&h.loss>0))continue;
   if(!(Number.isFinite(h.x)&&Number.isFinite(h.y)&&h.x>=0&&h.x<=(battle.boardSize??8)-1&&h.y>=0&&h.y<=(battle.boardSize??8)-1))continue;
   if(h.result!=='graze'&&h.result!=='intercept'&&!(h.result==='hit'&&h.loss<v.hp*.16))continue;
   if(!present(v,h.at)||!present(u,h.at))continue;
   const d=distance2(u,h);
   if(!(d>.01&&d<=2.25))continue;
   if(!contact||h.at>contact.at||h.at===contact.at&&(d<range||d===range&&first(v,peer)<0)){
     contact=h;peer=v;range=d;
   }
 }
 if(!contact)return;
 const {at}=contact;
 // A new action cancels a glance. Never pass it down the line if the
 // nearest witness is busy. Deployment order breaks ties, not draw order.
 if(u.stepAt<=now&&u.stepAt+(u.stepDuration??.48)>at||
    u.strike?.at<=now&&u.strike.at>=at||u.impact?.at<=now&&u.impact.at>=at||
    u.healedAt<=now&&u.healedAt>=at)return;
 for(const w of battle.captains){
   if(w===u||w===peer||w.side!==u.side||!present(w,at))continue;
   const d=distance2(w,contact);
   if(d>.01&&(d<range||d===range&&first(w,u)<0))return;
 }
 return {contact,peer:peer.id,range};
}
// Time to unload, shoulder lag, resistance to acceleration. A two-handed
// fitting moves with the shoulder girdle, never by offsetting a single grip.
const carryWeight={
 shield:[.434,.44,1.15], heavy:[.464,.48,1.26], hammer:[.446,.46,1.21],
 pole:[.403,.42,1.02], staff:[.399,.41,.88], bow:[.352,.36,.78],
 rifle:[.392,.41,.95], mount:[.430,.45,1.09], device:[.372,.4,.85],
 dual:[.342,.36,.74], twin:[.354,.37,.81], fist:[.310,.32,.65],
 claw:[.324,.33,.71], blade:[.368,.38,.88]
};
function loadPose(plan,p,joined,add){
 const {family,hand}=plan.delivery,{first,last,lead,run,f,phase}=plan.gait;
 const [,lag,mass]=carryWeight[family]||carryWeight.blade;
 const q=limit(p.progress??f),fast=1+.26*run;
 const wind=first?beat(q,0,.102,.266):0;
 const launch=first?beat(q,.048,.223,.476):0;
 const release=first?beat(q,.131,.298,.54):0;
 const check=last?beat(q,.656,.896,1):0;
 const brace=last?beat(q,.763,.935,1):0;
 // Load the trailing knee before the heel rolls up. Settle over the
 // leading foot on arrival. The IK solver still owns both contact points.
 plan.gait.compression=.009*wind+.008*brace;
 plan.gait.push=launch*fast;
 plan.shift[1]+=.010*launch-.006*wind-.009*check;
 add('pelvis',1.3*wind-1.1*check,lead*(1.9*launch-1.4*brace));
 add('chest',2.7*wind+.85*launch-1.8*check,lead*(3.3*wind-2.4*release));
 add('head',-3.1*wind-1.8*release+2.3*brace);
 // Keep the load half a beat behind the hands even on a continuous run.
 // Use a periodic drive so the last sample of a tile meets the next.
 const cycle=2*Math.PI*(phase??f),stride=plan.gait.load;
 const sway=(sin(cycle-lag)-sin(cycle))*lead*stride;
 const trail=mass*(launch-.61*release-.84*check+.46*brace);
 const fixed=joined||family==='heavy'||family==='mount'||family==='rifle'||family==='bow';
 if(fixed){
   add('chest',-2.6*trail+1.7*mass*sway,1.5*hand*trail);
   add('head',2.2*trail-1.4*mass*sway,-1.35*hand*trail);
 }else{
   const both=family==='twin'||family==='dual'||family==='fist'||family==='claw';
   for(const j of [-1,1]){
     const arm=j>0?'left_':'right_',amount=j===hand||both?mass:.43;
     add(arm+'upper_arm',amount*(6.2*j*sway+4.2*trail));
     add(arm+'forearm',amount*(-5.5*launch+4.8*release-5.1*brace));
   }
 }
}
export function lifeMotion(id,plan,u,p,now,battle,t,memory,options){
 const {family,hand:s}=fitting(id,0),d=plan.offsets,name=plan.name,f=id[0];
 const plated=family==='heavy'||family==='shield'||family==='hammer',long=family==='staff'||family==='pole';
 const seed=Number(id.slice(1))*7+(u.deployment||0)*11+f.charCodeAt(0);
 const add=(key,x,y=0,z=0)=>{
   const v=d[key]??=[0,0,0];v[0]+=x;v[1]+=y;v[2]+=z;
 };
 const center=(x,y,z,k=.64)=>{
   add('pelvis',x*.3,y*.41,z*.36);add('chest',x*.7,y*.59,z*.64);add('head',-k*x,-k*y,-.56*z);
 };
 const lower=(q,split=0)=>{
   for(const j of [-1,1]){
     const limb=j>0?'left_':'right_',leg=q*(1+.13*j*s);
     add(limb+'thigh',-leg-j*split,0,j*q*.13);
     add(limb+'shin',leg*1.83);add(limb+'foot',-.83*leg+j*split,0,-j*q*.13);
   }
 };
 const shift=(x,z)=>{plan.shift=[limit(plan.shift[0]+x,-.14,.14),limit(plan.shift[1]+z,-.14,.14)]};
 if(plan.rewind){memory.step=null;memory.stop=null;memory.takes=null}
 const takes=memory.takes??={};
 const stamp=name==='dodge'?options.releasedAt:name==='heal'?u.healedAt:options.terminal?.at;
 const varied=['heal','retreat','dodge'].includes(name);
 const pick=varied?performanceTake(takes,name,stamp,seed):0;
 if(varied)plan.variation=pick;
 const leadSign=pick%2?1:-1;
 const angle=p.yaw??0,joined=joinedArms(id);
 const cue=captainSignal(u,battle,now);
 const temperament=characterFor(id)?.temper;
 plan.temperament=temperament;
 const watching=p.field&&p.watch&&!options.showcase&&!options.terminal&&!cue&&
   (name==='idle'||name==='guard')&&plan.phase!=='windup';
 if(watching)plan.watch=p.watch;
 if(p.turnStep&&p.field&&!options.showcase&&!options.terminal&&!cue&&
    (plan.phase==='idle'||plan.phase==='guard')&&Math.abs(p.turnStep.turn)>.45&&
    p.turnStep.progress>0&&p.turnStep.progress<1)plan.turnStep=p.turnStep;
 if(p.lookAhead&&(name==='idle'||name==='guard')){
   const lead=p.lookAhead;
   if(!options.showcase&&!options.terminal&&!cue)plan.turnWeight=turnWeight(id,u,p,now,battle,add);
   add('head',1.8*abs(lead),14*lead);
   add('chest',1.5*abs(lead),8*lead,2*lead);
   add('pelvis',0,-5*lead);
   lower(3*abs(lead),2*lead);
 }
 if(name==='walk'){
   if(!memory.step||memory.step.at!==u.stepAt){
     const prev=memory.step;
     const desired=Number.isFinite(u.sx)&&Number.isFinite(u.sy)&&Number.isFinite(u.x)&&Number.isFinite(u.y)
       ?Math.atan2(u.x-u.sx,u.y-u.sy):angle;
     const change=prev&&now-prev.last<.19?desired-prev.yaw:0;
     memory.step={at:u.stepAt,carry:pursuitStride(u,battle,prev),turn:Math.atan2(sin(change),cos(change)),yaw:angle,
       end:u.stepAt+u.stepDuration,course:desired,duration:u.stepDuration,stride:plan.stride};
   }
   const m=memory.step;
   if(p.backStep){m.course=Math.atan2(u.sx-u.x,u.sy-u.y);m.turn=0}
   m.last=now;m.yaw=angle;memory.stop=null;
   const arc=p.turn??m.turn;
   stridePose(plan,u,p,t,now,seed,joined,p.backStep?0:arc,add,m.carry);
   if(p.field&&!options.showcase&&!options.terminal&&!options.reduced&&!cue){
     loadPose(plan,p,joined,add);
     if(p.backStep){
       const brace=plan.gait.load;
       plan.gait.compression+=.019*brace;
       plan.gait.lift*=1-.26*brace;
       add('chest',-4*brace,s*7*brace);add('head',2*brace,-s*6*brace);
       plan.nearStride={kind:'backstep'};
     }else nearStride(id,u,p,battle,plan,now,add);
   }
   if(abs(arc)>.001&&!options.showcase&&!options.terminal&&!cue)
     plan.turnWeight=turnWeight(id,u,{...p,moving:true,turn:arc,progress:p.progress??t},now,battle,add);
 }else if(memory.step&&!memory.stop){
   const m=memory.step;
   const at=Number.isFinite(m.end)?m.end:now-m.last<.15?now:-Infinity;
   // A mid-stride skill or impact is not an arrival.
   if(!p.moving&&now+1e-7>=at)memory.stop={at,course:m.course,duration:m.duration,stride:m.stride};
   memory.step=null;
 }
 const stop=since(now,memory.stop?.at);
 if(stop>=-1e-7&&stop<.21&&!p.moving&&['idle','guard','attack','critical','skill','cast'].includes(name)){
   const arc=memory.stop.course-angle;
   const turn=limit(Math.atan2(sin(arc),cos(arc)) / (Math.PI/2),-1,1);
   const k=(1-ease(stop/.21))*(name==='idle'?1:.48);
   center(-4*k,3*turn*k,0);lower(6*k,3*turn*k);
   // The strike already faces its public target. Let the support foot
   // and hips finish the pivot underneath, with no advance target reading.
   if(plan.delivery?.attack&&!plan.delivery.prep){
     const pivot=turn*(1-ease(stop/.163));
     add('pelvis',2*k,13*pivot);
     add('chest',-2*k,-13*pivot);
     plan.arrivalPivot=.37*pivot;
   }
   shift(0,-.017*k);plan.accent='plant';plan.plantAge=stop;
 }
 // The foot has already arrived. Let the torso overshoot, then take the
 // load out of the elbows a fraction later. No displacement or contact delay.
 const [coast,delay,mass]=carryWeight[family]||carryWeight.blade;
 if(stop>=0&&stop<coast&&!p.moving&&!cue&&!options.terminal&&!p.miss&&
    plan.phase==='idle'&&battle?.phase!=='ended'&&!(u.impact?.at>=memory.stop.at)){
   const q=stop/coast,fast=limit((.5-(memory.stop.duration||.5))/.22);
   const lead=memory.stop.stride%2?1:-1,load=mass*(.8+.5*fast);
   const roll=beat(q,0,.24,.66)*load,rebound=beat(q,.32,.65,1)*load;
   const peak=.32+.5*delay;
   const trailing=beat(q,.10,peak,.96)*load,settle=beat(q,peak,.81,1)*load;
   const fixed=joined||['heavy','mount','rifle','bow'].includes(family);
   add('chest',8*roll-3*rebound,lead*(5*roll-2*rebound),lead*(2*roll-rebound));
   add('head',-6*roll+4*trailing,-lead*3*trailing);
   if(fixed){
     add('chest',3.8*trailing-2.3*settle,s*(2.4*trailing-1.8*settle));
     add('head',-3.3*trailing+2*settle,-s*2*trailing);
   }else for(const j of [-1,1]){
     const arm=j===1?'left_':'right_',held=j===s;
     const lag=(held?1:.61)*(trailing-.37*settle);
     add(arm+'upper_arm',-(long?6:11)*lag,0,3*j*lag);
     add(arm+'forearm',-6*lag+4*settle);
   }
   plan.inertia={roll,trailing,settle};
 }
 if(plan.delivery?.attack&&!plan.delivery.prep&&!plan.delivery.brace&&!p.moving&&!cue&&!options.terminal)
   characterPose(id,'recover',{t,seed,hand:plan.delivery.hand??s,add});
 const idle=!p.relock&&name==='idle'&&plan.phase==='idle'&&!options.terminal&&!cue&&!p.miss&&!p.moving&&plan.plantAge==null&&!plan.inertia;
 const guard=name==='guard'&&!cue&&!options.terminal;
 const order=idle&&battle?.phase==='command'?readiness(u,battle):undefined;
 // Keep one primary beat per idle rig. Faction variants borrow the same
 // interval as the gesture they replace. Duel accents keep the public gaze.
 let gesture;
 if(idle&&!order&&!options.showcase&&!p.watch?.turning){
   const action=companyPose(u,battle,now,angle,temperament,add,joined,s,p.companyFrame);
   if(action)plan.company=action;
   if(battle?.phase==='command'){
     if(!action)gesture=idleGesture(u,battle,now,seed);
     if(p.field&&!p.lookAhead&&(action||gesture)){
       const culture=fieldCulture(id,u,p,now,battle,add,action,gesture);
       if(culture)plan.culture=culture;
     }
   }
 }
 const free=p.field&&!options.showcase&&!plan.company&&!order&&!p.lookAhead&&!p.watch?.turning&&!gesture&&!p.moving&&!p.miss;
 if(free&&battle?.phase==='action'&&(idle||guard&&plan.phase==='guard')){
   const duel=duelBeat(id,u,p,now,battle,add);
   if(duel)plan.duel=duel;
 }
 const gaze=(guard||idle&&!plan.company&&battle?.phase==='action')&&attention(u,p,battle,now,angle,guard);
 if(watching&&!gesture&&!plan.company&&!plan.duel&&p.watch.gaze){
   // Reserve the yaw for the nearest visible unit, keeping the existing
   // readiness crouch without double-counting its weighted group bearing.
   add('head',0,p.watch.gaze);
   if(gaze)gaze.side=0;
 }
 if(free&&idle&&!plan.duel){
   const alert=fieldAlert(id,u,p,now,battle,add,!!gaze);
   if(alert)plan.alert=alert;
   else{
     const strain=fieldStrain(id,u,p,now,battle,add,!!gaze);
     if(strain)plan.fieldStrain=strain;
     // Allow a glance over the persistent fatigue pose, but never interrupt
     // a threat, pincer, last survivor check or environmental cue.
     const near=!gaze&&Number.isFinite(angle)&&(!strain||strain.kind==='weathered')&&closeContact(u,battle,now);
     if(near){
       const {contact:h,peer,range}=near,take=(seed+(h.take??0))&3;
       const mech=f==='M',quick=temperament==='tense'||temperament==='fiery';
       const delay=(quick?.075:mech?.09:.116)+.011*take;
       const t=(now-h.at-delay)/(.44+.028*take);
       if(t>0&&t<1){
         const side=((h.x-u.x)*cos(angle)-(h.y-u.y)*sin(angle))/Math.sqrt(range);
         const hurt=u.hp>0?ease(1-u.curhp/u.hp):0;
         const strength=(h.result==='graze'?.68:h.result==='intercept'?.82:1)*(1-.26*hurt);
         const glance=strength*(mech?ease(t/.16)-ease((t-.52)/.32):beat(t,0,.30,.93));
         const follow=strength*beat(t,.14,plated?.55:.45,1)*(long||joined?.64:1);
         const duck=beat(t,0,.20,.58)*(temperament==='veteran'?.5:1)*(1+.22*hurt);
         // Union tucks its chin, Comet rolls a shoulder, Astra tips an ear.
         // Monarch locks optics before moving the chassis. Both hands stay put.
         add('head',mech?3*glance:(f==='U'?6:3)*duck-2*follow,
           side*((mech?19:16)*glance-3*follow),side*(f==='A'?6:mech?0:-2)*glance);
         add('chest',(plated?2:3)*follow,side*(f==='B'?6:4)*follow,side*(f==='B'?4:mech?0:1)*follow);
         plan.company={kind:'glance',peer,take};
       }
     }
   }
 }
 if(gaze&&!plan.alert&&!plan.fieldStrain){
   if(guard){
     const {pressure:q,side}=gaze;
     add('head',3*q,22*side*q);add('chest',2*q,8*side*q);plan.accent='track';
   }else{
     const {pressure,side}=gaze,mech=f==='M';
     const sinceAction=Math.min(since(now,u.strike?.at),since(now,u.impact?.at));
     const age=Math.max(0,Math.min(now,sinceAction));
     const lock=pressure*ease(age/(mech?.09:.17)),follow=pressure*ease((age-.09)/.36);
     const breath=mech?0:plan.rest?.air??0;
     add('head',(2.5-breath)*lock,side*(28*lock-7*follow),-1.5*side*lock);
     add('chest',(5+1.6*breath)*follow,side*8*follow,2*side*follow);
     add('pelvis',2*follow,side*3*follow);
     lower((plated?6:4)*follow);shift(.019*side*follow,.018*follow);
     plan.focus={lock,follow,yaw:side};plan.accent='watch';
   }
 }
 if(idle&&!plan.company&&!plan.culture&&!plan.alert&&!plan.fieldStrain&&battle?.phase==='command'){
   const mech=f==='M';
   // Planning only changes the local player's stance. Routes never steer
   // another actor's eyes or reveal an opponent's command.
   if(order){
     const air=plan.rest?.air??0;
     if(order==='move'){
       center(8-air,-5*s,3*s);lower(5+air,4*s);shift(.014*s,.025);
       add('head',-2,4*s);
     }else if(order==='attack'){
       center(plated?5:7,11*s,-3*s,1);lower(6+air);shift(0,.013);
       add('head',3,-2*s);
     }else if(order==='ready'){
       center(3,-3*s,0);lower(4+.6*air,2*s);add('head',-2);
       characterPose(id,'ready',{now,seed,hand:s,add});
     }else{
       center(-2,4*s,0);lower(2);add('head',1,-5*s);
     }
     plan.accent='order-'+order;
   }else{
     characterPose(id,'idle',{now,seed,hand:s,add,gesture});
     if(gesture){
       const detail=maintenance(u,battle,now,angle,gesture,add,joined,s);
       if(detail)plan.company={kind:detail};
       if(p.field&&!p.lookAhead&&!options.showcase&&!options.reduced){
         const personal=personalHabit(id,u,now,characterFor(id),gesture,add,joined,s,family);
         if(personal)plan.personal=personal;
       }
       const {age,kind,take}=gesture,dir=take%2?1:-1;
       // A quick return glance or a second adjustment on the longer takes.
       const rise=beat(age,0,.44,1.38),late=beat(age,.26,.78,1.72);
       const echo=take>=2?beat(age,.84,1.15,1.66):0;
       const loose=s>0?'right_':'left_';
       if(kind==='signature'){
         plan.habit=habit(f,age+3.89,take,s,add,joined);
       }else if(kind==='scan'){
         const glance=mech?beat(age,0,.19,.84)+.64*beat(age,.79,.96,1.33):rise;
         add('head',2*late,dir*((mech?23:17)*glance-9*echo),-2*dir*rise);
         center(0,dir*8*late,2*dir*late,.18);shift(dir*.014*late,0);
         plan.accent='scan';
       }else if(kind==='shift'){
         lower((plated?6:4)*rise,dir*3*late);
         center(2*rise,-5*dir*late,dir*(7*rise-3*echo));
         shift(.034*dir*rise,-.009*late);plan.accent='shift';
       }else if(kind==='tilt'){
         const nod=beat(age,.62,.85,1.42)-.8*echo;
         add('head',-8*rise+6*nod,5*dir*late,10*dir*rise);
         center(-3*late,0,-3*dir*late);plan.accent='tilt';
       }else if(kind==='check'){
         if(!joined){
           add(loose+'upper_arm',-(plated?12:20)*rise,-8*s*rise,4*s*rise);
           add(loose+'forearm',-(mech?12:19)*late,0,5*s*late);
           add(loose+'hand',6*late-9*echo,9*late);
         }
         center(3*rise,-8*s*rise,3*late);
         add('head',11*rise+5*echo,7*s*late);plan.accent=mech?'calibrate':'check';
       }else{
         if(!joined){
           for(const j of [-1,1]){
             const arm=j>0?'left_':'right_';
             add(arm+'upper_arm',-(plated?7:4)*rise,0,j*3*late);
             add(arm+'forearm',-(long?5:9)*rise);
           }
         }
         add('head',9*rise,-11*s*rise,5*dir*late);center(-4*late,8*s*late,4*s*rise,.2);
         lower(3*rise+3*echo);shift(.012*s*late,0);plan.accent=mech?'servo':'adjust';
       }
     }
   }
 }
 if(idle&&p.field&&battle?.phase==='command'&&!options.showcase&&!options.reduced){
   const peer=plan.company?.peer??plan.culture?.peer;
   idleTransition(memory,plan,u.deployment,now,order||peer||plan.culture?.kind||'personal');
 }else memory.commandPose=null;
 if(name==='dodge'){
   const burst=beat(t,-.06,.19,.58),air=beat(t,.13,.44,.78),catchUp=beat(t,.49,.74,1);
   const style=plated?'brace':long?'pivot':f==='M'?'glide':family==='twin'||family==='blade'?'slip':'sidestep';
   const [lean,tilt,yaw,dip]={brace:[22,7,16,17],pivot:[13,11,37,10],glide:[6,4,14,6],slip:[25,22,32,12],sidestep:[14,16,23,10]}[style];
   const lead=leadSign*s;
   const drive=beat(t,.02,[.31,.43,.24,.36][pick],.81);
   const low=pick===2,turn=pick===1;
   // Long step, shoulder turn, low duck and cross-step. The same common
   // skill still moves exactly one cell at the original release time.
   const deep=[3,6,27,10][pick]*drive;
   lower(deep,lead*[8,4,11,-8][pick]*drive);
   center([1,-13,33,6][pick]*drive,lead*[4,39,4,-31][pick]*drive,lead*[7,19,3,-8][pick]*drive);
   const leading=lead>0?'left_':'right_',back=lead>0?'right_':'left_';
   add(leading+'upper_arm',-(plated?14:23)*drive,0,lead*(turn?22:9)*drive);
   add(back+'upper_arm',(plated?7:24)*drive,0,-lead*9*drive);
   add(leading+'forearm',-(low?26:13)*drive);
   add(leading+'thigh',-[22,12,9,14][pick]*drive,0,lead*(pick===3?-17:4)*drive);
   add(back+'shin',(pick===3?24:turn?8:0)*drive);
   add(back+'foot',-(pick===3?19:turn?6:0)*drive);
   add(leading+'shin',14*drive);
   add(back+'thigh',[16,10,4,-5][pick]*drive,0,lead*(pick===3?15:0)*drive);
   add('head',-(low?13:5)*drive,lead*(turn?14:-9)*drive);
   shift(lead*[.035,.015,.006,.039][pick]*drive,.03*drive);
   center(lean*(burst+.52*catchUp),lead*yaw*(air-.33*catchUp),lead*tilt*(air-.6*catchUp));
   lower(dip*(burst+.79*catchUp),lead*(air*12-catchUp*5));
   shift(lead*.067*air,-.044*burst);plan.accent=style;
 }else if(name==='heal'){
   const draw=beat(t,-.09,.19,.61),rise=beat(t,.18,.54,1),wake=beat(t,.44,.68,1);
   const [tilt,yaw,roll,knee]=({U:[7,-4,1,5],B:[13,14,-9,9],A:[-7,7,3,4],M:[14,0,0,11]})[f];
   center(tilt*draw-8*rise,s*yaw*rise,s*roll*draw);lower(knee*draw);
   add('head',f==='M'?11*draw-7*wake:-6*rise);
   for(const j of [-1,1])add((j===1?'left':'right')+'_upper_arm',-5*rise,0,j*(f==='A'?17:5)*rise);
   const drawIn=beat(t,.05,[.28,.39,.21,.33][pick],.7);
   const release=beat(t,.35,.64,.995),dominant=s*leadSign;
   const limb=dominant===1?'left_':'right_';
   const rune=f==='A',mechanism=f==='M';
   add(limb+'upper_arm',-(rune?36:24)*drawIn,13*dominant*drawIn,dominant*[9,24,4,13][pick]*release);
   add(limb+'forearm',-[23,18,36,26][pick]*drawIn+11*release);
   add(limb+'hand',10*release,dominant*14*drawIn);
   center([6,-3,12,5][pick]*drawIn,dominant*13*drawIn,dominant*5*(drawIn-release));
   lower([3,7,11,4][pick]*drawIn);
   add('head',mechanism?12*drawIn-7*release:9*drawIn-9*release,dominant*11*drawIn);
   plan.accent='renew-'+f;
 }else if(name==='death'){
   const loss=u.lastHit||u.impact;
   const k=({predicted:1.65,graze:.71,intercept:.52,hit:1})[loss?.result]||1;
   // A shared real-time landing survives differences in source clip length.
   // Compress at the knees, drop the trunk, then let the joints settle.
   const dt=now-u.at;
   const fall=Number.isFinite(dt)?(dt<.25?.39*ease(dt/.25):
     dt<.51?.39+.40*ease((dt-.25)/.26):.79+.21*ease((dt-.51)/.30)):t;
   collapse(plan,id,u,angle,fall,k);
   plan.accent='fall-'+f+'-'+(loss?.result||'hit');
 }else if(name==='retreat'){
   const age=since(now,options.terminal?.at),q=Number.isFinite(age)?limit(age/.58):t;
   const ready=beat(q,-.05,.21,.56),lift=ease((q-.21)/.53);
   const recall=u.recalledAt!=null&&u.recalledAt===options.terminal?.at;
   const [pitch,tilt,twist,curl]=({U:[-7,2,-3,7],B:[23,12,-16,11],A:[-11,5,27,6],M:[43,0,0,32]})[recall?'A':f];
   center(12*ready+pitch*lift,twist*lift,tilt*s*lift);lower(13*ready+curl*lift,s*5*ready);
   for(const j of [-1,1]){
     const l=j===1?'left_':'right_';
     add(l+'upper_arm',-(f==='M'?42:13)*lift,0,j*(f==='A'?22:5)*lift);
     add(l+'forearm',-(f==='M'?41:12)*lift);
   }
   const pull=beat(q,.01,.32,.89),lead=s*leadSign;
   if(!recall){
     center([5,-4,12,6][pick]*pull,lead*[14,24,6,18][pick]*pull,lead*(f==='B'?14:6)*pull);
     const hook=lead>0?'left_':'right_';
     add(hook+'upper_arm',-(f==='U'?85:f==='A'?54:f==='B'?33:15)*pull);
     add(hook+'forearm',-(pick===2?41:21)*pull);
     add(hook+'thigh',-(pick===3?25:13)*lift);
     add(hook+'shin',(pick===3?37:19)*lift);
     if(f==='M')lower(13*lift,6*pull);
     add('head',f==='U'?-14*pull:7*pull,-lead*18*pull);
   }
   plan.accent=recall?'recall':'return-'+f;
 }
 // Preserve the action currently executing when a captain fires an instant order.
 if(cue&&!options.terminal&&name!=='dodge'&&name!=='hit'){
   const age=now-cue.at,load=beat(age,-.06,.13,.39),lift=beat(age,.055,.285,.76),lock=beat(age,.27,.51,.86);
   const [pitch,yaw,roll,knee,reach]=({U:[5,18,3,8,45],B:[13,-28,12,10,49],A:[-15,17,-4,9,65],M:[17,0,0,15,38]})[f];
   const free=['idle','guard','walk','heal'].includes(name),amount=free?1:.29;
   center((pitch*load-9*lift+3*lock)*amount,s*yaw*(lift-.25*lock)*amount,s*roll*load*amount);
   if(free&&name!=='walk')lower(knee*load,s*6*lift);
   if(free)for(const j of [-1,1]){
     const l=j===1?'left_':'right_',r=f==='A'||f==='M'||j!==s?1:.31;
     add(l+'upper_arm',-(reach*lift-10*load)*r,0,j*(f==='A'?31:12)*lift*r);
     add(l+'forearm',-23*load*r+7*lift*r);
   }
   add('head',-6*lift,0);plan.accent='command-'+f;
 }
 if(battle?.phase==='ended')outcomePose(id,plan,u,p,now,battle,options);
}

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
