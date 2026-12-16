import {fitting} from './armament.js';
import {missedBeat} from './battle-life.js';
import {characterFor} from './elite-character.js';
import {captainSignal,companyPose} from './field-company.js';
import {hitSpan} from './impact-art.js';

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
 const preview=battle?.phase==='command'&&u.side===0&&!p.moving&&p.lookAhead;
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

function quietSince(u,now,battle){
 if(captainSignal(u,battle,now)||missedBeat(u,now))return now;
 let start=Math.max(u.entryAt??-Infinity,u.deployedAt??-Infinity)+1.19;
 if(u.stepAt!=null&&u.stepAt<=now)start=Math.max(start,u.stepAt+(u.stepDuration??.5)+.45);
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

const identity=u=>u.id.charCodeAt(0)+Number(u.id.slice(1))*7+(u.deployment??0)*11;
const ignorePose=()=>{};
// Only reciprocal neighbours trade looks. Use a shared clock and staggered
// response inside a quiet interval so neither actor drives the other rig.
export function duelBeat(id,u,p,now,battle,add){
 if(battle?.phase!=='action'||battle.winner!=null||!visible(u,now)||p.moving||p.miss||p.field===false||
    !battle.captains?.length||!Number.isFinite(now))return;
 const yaw=v=>(v===u?p.yaw:p.peerYaw?.(v))??bearing(v,now);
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
