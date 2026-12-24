import {fitting} from './armament.js?rev=7493773f5f4af194cba84566016a0c59e0bf8f3b';
import {missedBeat} from './battle-life.js?rev=7493773f5f4af194cba84566016a0c59e0bf8f3b';
import {characterFor} from './elite-character.js?rev=7493773f5f4af194cba84566016a0c59e0bf8f3b';
import {captainSignal,companyPose} from './field-company.js?rev=7493773f5f4af194cba84566016a0c59e0bf8f3b';
import {hitSpan} from './impact-art.js?rev=7493773f5f4af194cba84566016a0c59e0bf8f3b';

const ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
const beat=(t,a,b,c)=>ease((t-a)/(b-a))*(1-ease((t-b)/(c-b)));
const signed=x=>Math.max(-1,Math.min(1,x));
const visible=(u,now)=>u.live&&!u.hidden&&!(u.curhp<=0)&&!(u.hp<=0)&&
  !(u.entryAt>now||u.deployedAt>now)&&!!characterFor(u.id);

// Lag in yaw, shoulder dip, bank (degrees) and fraction of one stride to
// settle. Use the carried fitting even when a contact uses a different grip.
const loads={
 shield:[5.4,2.1,3.2,.82], heavy:[6.3,3.8,2.5,.94], hammer:[6.1,3.2,3.4,.91],
 pole:[5.6,1.1,1.4,.87], staff:[4.6,.8,1.8,.83], bow:[3.8,1.4,1.2,.74],
 rifle:[4.1,2.1,1.1,.72], mount:[4.9,3.1,.7,.86], device:[3.5,1.7,1.6,.68],
 dual:[3.2,1.6,.6,.62], twin:[3.6,1.3,.8,.65], fist:[2.5,1.2,1.1,.54],
 claw:[3.1,1.5,2.3,.61], blade:[4.2,1.2,2.1,.7]
};

// The renderer owns facing. Lag only the trunk and counterturn the neck,
// leaving the support foot, fused arms and all grip targets alone.
export function turnWeight(id,u,p,now,battle,add){
 if(!visible(u,now)||battle?.winner!=null||p.field===false||!Number.isFinite(now))return;
 // Automatic pivots are public on either side. A preview with no visible
 // observation is still local to the player who placed the order.
 const preview=!p.moving&&p.lookAhead&&
   (battle?.phase==='command'&&u.side===0||p.watch?.turning&&
    (battle?.phase==='command'||battle?.phase==='action'));
 if(!preview&&!(battle?.phase==='action'&&p.moving&&!(u.stepAt>now)))return;
 const {family,hand}=fitting(id,0);
 const [drag,dip,bank,span]=loads[family];
 const machine=id[0]==='M';
 let pull,carry,settle;
 if(preview&&!Number.isFinite(p.turnProgress)){
   pull=carry=signed(p.lookAhead);settle=0;
 }else{
   const t=preview?p.turnProgress:p.progress/span;
   const angle=Math.atan2(Math.sin(p.turn),Math.cos(p.turn));
   if(!(t>0&&t<1&&Math.abs(angle)>.001))return;
   const turn=signed(angle/(Math.PI/2));
   pull=turn*beat(t,0,preview?.37:.26,.66);
   carry=turn*beat(t,.11,.47,.87);
   settle=turn*(machine?ease((t-.48)/.13)*(1-ease((t-.78)/.22)):beat(t,.41,.72,1));
 }
 // The loaded shoulder drops later than the turn. A paired load stays
 // centred. Mechanical joints arrest the rebound earlier than a soft rig.
 const side=family==='twin'||family==='dual'||family==='fist'?0:hand;
 const pitch=dip*(Math.abs(carry)-.32*Math.abs(settle));
 const yaw=drag*(-pull+(machine?.16:.35)*settle);
 const roll=bank*(carry-.5*settle+.26*side*Math.abs(pull));
 add('chest',pitch,yaw,roll);
 add('head',-.73*pitch,-.82*yaw,-.63*roll);
 return {kind:family,pull,carry,settle};
}

// On a cold rig the most recent completed step or public contact is the
// only bearing available. Never reconstruct the opponent's upcoming aim.
function bearing(u,now){
 const a=u.strike;
 if(a?.at<=now&&a.at>=(u.stepAt??-Infinity)&&Math.hypot(a.tx-a.sx,a.ty-a.sy)>.01)
   return Math.atan2(a.tx-a.sx,a.ty-a.sy);
 if(u.stepAt!=null&&u.stepAt<=now&&Math.hypot(u.x-u.sx,u.y-u.sy)>.01)return Math.atan2(u.x-u.sx,u.y-u.sy);
 return u.side?Math.PI:0;
}
const earlier=(a,b)=>(a.deployment??0)-(b.deployment??0)||(a.id<b.id?-1:1);
function nearest(u,captains,yaw,now){
 let peer,range=2.2,focus=0;
 const front=yaw(u);
 for(const v of captains){
   if(v.side===u.side||!visible(v,now)||v.stepAt!=null&&v.stepAt+(v.stepDuration??.5)>now)continue;
   const dx=v.x-u.x,dy=v.y-u.y,r=Math.hypot(dx,dy);
   if(!(r>.05&&r<=range)||r===range&&peer&&earlier(v,peer)>=0)continue;
   const back=yaw(v);
   const eye=Math.min(dx*Math.sin(front)+dy*Math.cos(front),-dx*Math.sin(back)-dy*Math.cos(back))/r;
   if(!(eye>.28))continue;
   focus=ease((eye-.28)/.45)*ease((2.2-r)/.62);
   peer=v;range=r;
 }
 if(focus>0)return {peer,focus};
}

function quietSince(u,now,battle,inStep=false){
 if(captainSignal(u,battle,now)||missedBeat(u,now))return now;
 let start=Math.max(u.entryAt??-Infinity,u.deployedAt??-Infinity)+1.19;
 if(!inStep&&u.stepAt!=null&&u.stepAt<=now)start=Math.max(start,u.stepAt+(u.stepDuration??.5)+.45);
 if(u.windup?.at<=now)start=Math.max(start,u.windup.at+(u.windup.duration??.18)+.05);
 if(u.strike?.at<=now)start=Math.max(start,u.strike.at+(u.strike.result==='predicted'?.69:.54));
 if(u.impact?.at<=now)start=Math.max(start,u.impact.at+hitSpan(u.impact));
 if(u.healedAt!=null&&u.healedAt<=now)start=Math.max(start,u.healedAt+.62);
 for(const c of battle.skillCues||[]){
   if(c.side!==u.side||c.at>now||c.phase==='impact'||c.side&&(c.id==='SB02'||c.effect==='trap'))continue;
   if(c.caster!=null?c.caster===u.deployment:c.src?.x===u.x&&c.src?.y===u.y)
     start=Math.max(start,c.at+.64);
 }
 return start;
}

// Observe the position already displayed on the board. Never read the
// destination of a pending command, or one of the opponent's later steps.
function movingPeer(v,now){
 if(!(v.stepAt<=now&&now<v.stepAt+v.stepDuration&&v.locomotion?.at===v.stepAt)||
    !Number.isFinite(v.sx)||!Number.isFinite(v.sy)||typeof CombatArt==='undefined')return;
 return CombatArt.position(v,now);
}

// A step across or away from a neighbouring rival. The stance opens
// towards the rival while the planted foot keeps its world-space target.
export function nearStride(id,u,p,battle,plan,now,add){
 const {gait}=plan;
 if(!gait||!p.field||!p.moving||p.miss||u.passing||battle?.phase!=='action'||battle.winner!=null||
    !visible(u,now)||!battle.captains?.length||globalThis.CORIUM_VIEW?.quality==='low'||
    !(u.stepAt<=now&&u.locomotion?.at===u.stepAt&&gait.f>=0&&gait.f<=1))return;
 if(now<quietSince(u,now,battle,true))return;
 const vx=u.x-u.sx,vy=u.y-u.sy,len=Math.hypot(vx,vy);
 if(!(len>.01&&len<=Math.SQRT2))return;
 const t=gait.f,x=p.x??u.sx+vx*t,y=p.y??u.sy+vy*t;
 const yaw=p.yaw??Math.atan2(vx,vy),sin=Math.sin(yaw),cos=Math.cos(yaw);
 const turning=Math.abs(p.turn||0)>.6;
 const release=turning&&gait.first?ease(((p.progress??t)-.22)/.24):1;
 let peer,back,peak=0,left=0,right=0;
 for(const v of battle.captains){
   if(v.side===u.side||!visible(v,now)||v.stepAt>now)continue;
   const pos=movingPeer(v,now);
   if(!pos&&v.stepAt+v.stepDuration>now)continue;
   const dx=(pos??v).x-x,dy=(pos??v).y-y,d=Math.hypot(dx,dy);
   if(!(d>.25&&d<2.3))continue;
   const forward=signed((dx*sin+dy*cos)/d);
   if(forward>=.58)continue;
   const lateral=dx*cos-dy*sin;
   // When flanked on both sides, keep the chest centred instead of
   // snapping between equally close neighbours in consecutive frames.
   const through=pos&&Math.abs((v.sx-x)*cos-(v.sy-y)*sin-lateral)>.01;
   const side=(turning&&(p.progress??t)<.32||through)?signed(lateral/.54):
     Math.abs(lateral)<.01?plan.delivery.hand:Math.sign(lateral);
   const q=side*ease((2.3-d)/.75)*ease((.58-forward)/.48);
   left=Math.max(left,q);right=Math.max(right,-q);
   if(Math.abs(q)>peak||Math.abs(q)===peak&&peer&&earlier(v,peer)<0){
     peak=Math.abs(q);peer=v;back=ease((-forward-.46)/.48);
   }
 }
 const focus=release*Math.abs(left-right),sign=Math.sign(left-right);
 if(!peer||focus<.001)return;
 // Do not release the pose at a tile boundary during a continuous run.
 const watch=focus*(gait.first?ease(t/(id[0]==='M'?.24:.29)):1)*(gait.last?1-ease((t-.6)/.4):1);
 const brace=focus*(gait.first?ease(t/.39):1)*(gait.last?1-ease((t-.69)/.31):1);
 if(!(watch>0||brace>0))return;
 const weight=(gait.heavy?.86:1)*brace;
 const open=sign*(.21+.13*back)*weight;
 gait.nearYaw=open;
 gait.lift*=1-(.1+.09*back)*weight;
 plan.shift[0]-=.011*(1-back)*sign*weight;
 plan.shift[1]-=.019*back*weight;
 add('pelvis',-2*back*weight,sign*(14+12*back)*weight,-1.15*sign*weight);
 add('chest',(4-10*back)*weight,sign*(27+18*back)*weight,2.5*sign*weight);
 add('head',(7*back-2)*watch,sign*(35+22*back)*watch,-2*sign*watch);
 plan.nearStride={kind:back>.5?'withdraw':'sidestep',peer:peer.id};
}

// A defender reacts to a closing footstep before the idle face-off can
// begin. The opponent may still pass by without striking.
function meetStep(u,now,battle,yaw,add){
 if(globalThis.CORIUM_VIEW?.quality==='low'||!(now>quietSince(u,now,battle)))return;
 const facing=yaw(u),sin=Math.sin(facing),cos=Math.cos(facing);
 let peer,focus,side,t,range=2.16;
 for(const v of battle.captains){
   if(u.side===v.side||!visible(v,now))continue;
   const pos=movingPeer(v,now);
   if(!pos||v.passing)continue;
   const dx=pos.x-u.x,dy=pos.y-u.y,d=Math.hypot(dx,dy);
   if(!(d>.45&&d<=range)||d===range&&peer&&earlier(v,peer)>=0)continue;
   const forward=(dx*sin+dy*cos)/d,closing=Math.hypot(v.sx-u.x,v.sy-u.y)-d;
   if(!(forward>.36&&closing>.015&&now>quietSince(v,now,battle,true)))continue;
   const q=ease((forward-.36)/.55)*ease((2.16-d)/.75)*ease((closing-.015)/.28);
   if(!q)continue;
   focus=q;peer=v;side=(dx*cos-dy*sin)/d;range=d;t=pos.progress;
 }
 if(!peer)return;
 // One response per closing step. Break ties in deployment order, even
 // if the renderer visits a different model first on the next frame.
 const dist=v=>Math.hypot(v.x-peer.sx,v.y-peer.sy),d=dist(u);
 for(const v of battle.captains){
   if(v===u||v.side!==u.side||!visible(v,now)||v.stepAt>now||v.stepAt+v.stepDuration>now)continue;
   const gap=dist(v);
   if(gap<d||gap===d&&earlier(v,u)<0)return;
 }
 if(companyPose(peer,battle,now,yaw(peer),characterFor(peer.id).temper,ignorePose,true,1))return;
 const {family,hand}=fitting(u.id,0);
 const guard=family==='heavy'||family==='shield'||family==='hammer';
 const plant=focus*beat(t,.19,.64,1),lift=focus*beat(t,.085,.51,.93);
 if(!(plant>0||lift>0))return;
 const pivot=Math.abs(side)>.12?Math.sign(side):hand;
 add('head',-3*lift,side*9*lift,-pivot*1.7*lift);
 add('chest',(guard?6:3.5)*plant,pivot*5*plant,1.8*pivot*plant);
 add('pelvis',1.5*plant,-pivot*2*plant,-pivot*1.2*plant);
 for(const j of [-1,1]){
   const leg=j>0?'left_':'right_',bend=plant*(j===pivot?5:2.8);
   add(leg+'thigh',-bend);add(leg+'shin',bend*1.95);
   add(leg+'foot',-.95*bend,j===pivot?4*j*lift:0);
 }
 return {kind:'meet',peer:peer.id};
}

const identity=u=>u.id.charCodeAt(0)+Number(u.id.slice(1))*7+(u.deployment??0)*11;
const ignorePose=()=>{};
// Only reciprocal neighbours trade looks. Use a shared clock and staggered
// response inside a quiet interval so neither actor drives the other rig.
export function duelBeat(id,u,p,now,battle,add){
 if(battle?.phase!=='action'||battle.winner!=null||!visible(u,now)||p.moving||p.miss||p.field===false||
    !battle.captains?.length||!Number.isFinite(now))return;
 const yaw=v=>(v===u?p.yaw:p.peerYaw?.(v))??bearing(v,now);
 if(p.field){
   const meet=meetStep(u,now,battle,yaw,add);
   if(meet)return meet;
 }
 const pair=nearest(u,battle.captains,yaw,now);
 if(!pair||nearest(pair.peer,battle.captains,yaw,now)?.peer!==u)return;
 const {peer}=pair;
 const origin=Number.isFinite(battle.elapsed)&&Number.isFinite(battle.time)?battle.elapsed-battle.time:0;
 const clock=now-origin;
 if(!(clock>0))return;
 const seed=identity(u)+identity(peer)+(battle.round??1)*3;
 const period=2.07+.084*(seed%9),slot=Math.floor(clock/period);
 const take=(seed+slot)%4,answer=((seed+slot+Math.floor(slot/4))&1)===u.side;
 const {temper}=characterFor(id),machine=id[0]==='M';
 const quick=temper==='fiery'||temper==='tense';
 const delay=answer?(machine?.13:quick?.16:temper==='veteran'?.27:.21):0;
 const t=(clock-period*slot-.12-.046*((seed+slot*3)%7)-delay)/(machine?.77:quick?.91:1.07);
 if(!(t>0&&t<1))return;
 // Transient public cues can expire between frames. Fade the gesture
 // back in without restarting its clock or changing who responds.
 const quiet=now-Math.max(quietSince(u,now,battle),quietSince(peer,now,battle));
 if(!(quiet>0))return;
 // Ask the action selector about both performers without writing poses.
 // A witness, sore shoulder or finishing release takes the whole pair out.
 const busy=v=>companyPose(v,battle,now,yaw(v),characterFor(v.id).temper,ignorePose,true,1);
 if(busy(u)||busy(peer))return;
 const focus=pair.focus*ease(quiet/.23);
 const side=(slot%2?1:-1)*(answer?-1:1);
 const look=focus*(machine?ease(t/.12)*(1-ease((t-.41)/.18)):beat(t,0,.22,.69));
 const follow=focus*beat(t,.09,.4,.89),release=focus*beat(t,.39,.71,1);
 // A short held breath, then let the shoulders out. Powered rigs index
 // and hold instead, with a separate return to the original bearing.
 const air=machine?0:focus*(ease(t/.29)-ease((t-.46)/.43));
 const lean=answer?-1:1;
 switch(take){
   case 0: // Glance at the far shoulder, then catch the answering tilt.
     add('head',3*look-2*release,side*(11*look-4*release),side*3*follow);
     add('chest',-1.5*air,side*3*follow,-side*1.8*release);
     break;
   case 1: // One closes the stance while the other straightens.
     add('chest',lean*4.2*follow-air,side*4*release,side*2*follow);
     add('head',-lean*4*look+2*release,-side*4*follow);
     break;
   case 2: // A raised chin draws a small downward nod.
     add('head',-lean*6*look+2*release,side*3*follow,-side*3*look);
     add('chest',-2*air+lean*2*release,-side*2*follow);
     break;
   case 3: // A shoulder turns inward, then both eyes come back to centre.
     add('chest',1.8*release-air,side*5*follow,side*3*follow);
     add('head',lean*3*look,side*(5*look-7*follow),-side*3*release);
     break;
 }
 return {kind:['glance','brace','chin','shoulder'][take],peer:peer.id,answer,take};
}
