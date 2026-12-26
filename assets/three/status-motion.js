import {hitSpan} from './impact-art.js?rev=ee30062e366f405ae242bc89745540af47966869';

// Presence and strength stay on the effect. Only keep the presentation
// clock and the original bearing here, even during a pause or a late draw.
const starts=new WeakMap(),breaks=new WeakMap();
export function recordStatusStart(effect,at){
 if(Number.isFinite(at)&&(effect?.id==='C05'||effect?.id==='C08'||effect?.id==='SB01'))
   starts.set(effect,at);
}
export function recordShieldBreak(u,effect,at,source){
 // Called on the last positive absorption. A timeout, a replacement and
 // the end of a hit with zero absorption must never look like a break.
 if(!u?.id||!Number.isFinite(at)||effect!==u.activeEffects?.shield||
    (effect?.id!=='C07'&&effect?.id!=='SM01')||effect.strength!==0||
    !(effect.until>at)||breaks.has(effect))return;
 breaks.set(effect,{u,deployment:u.deployment,at,dx:(source?.x??u.x)-u.x,dz:(source?.y??u.y)-u.y});
}

const ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
const beat=(t,a,b,c)=>ease((t-a)/(b-a))*(1-ease((t-b)/(c-b)));

// Local degrees on two joints. Both arms, including fused grips, travel
// together. The attack solver, gait, feet and clip time keep their owners.
function upper(plan,kind,k,pitch,yaw,roll,nod,look){
 const chest=plan.offsets.chest??=[0,0,0],head=plan.offsets.head??=[0,0,0];
 chest[0]+=k*pitch;chest[1]+=k*yaw;chest[2]+=k*roll;
 head[0]+=k*nod;head[1]+=k*look;head[2]-=k*roll*.55;
 plan.status=kind;
}

export function layerStatus(id,plan,u,p,now,battle,options={}){
 const effects=u.activeEffects;
 if(!effects||!p.field||battle?.phase!=='action'||battle.winner!=null||options.reduced||
    options.terminal||options.showcase||u.live===false||u.hidden||u.curhp<=0||
    p.relock||p.miss||p.forced||plan.forced||plan.pivot||plan.accent?.startsWith('command-'))return;
 const {shield,bind,boost}=effects,broken=breaks.get(shield);
 const bindAt=starts.get(bind),boostAt=starts.get(boost);
 if(!broken&&bindAt==null&&boostAt==null)return;
 const v=plan.delivery,rest=plan.phase==='idle'||plan.phase==='guard';
 const ageHit=now-u.impact?.at,contact=ageHit>=0&&ageHit<hitSpan(u.impact);
 const seed=Number(id.slice(1))*7+id.charCodeAt(0)+(u.deployment||0)*3;
 const side=seed%2?1:-1,mech=id[0]==='M',weight=v?.brace?.55:1;
 const low=options.low||globalThis.CORIUM_VIEW?.quality==='low';

 // Catch the shoulder on the struck side, tuck the head, then reopen.
 // With damage through the shell the normal recoil owns most of the bend.
 const t=now-broken?.at;
 if(t>=0&&t<.34&&broken.u===u&&broken.deployment===u.deployment&&
    !(u.impact?.at>broken.at)&&!(u.stepAt>broken.at)&&
    (rest||plan.name==='walk'||plan.name==='hit')&&!v?.attack){
   const yaw=p.yaw??0,lateral=broken.dx*Math.cos(yaw)-broken.dz*Math.sin(yaw);
   const sign=Math.abs(lateral)<.08?side:Math.sign(lateral);
   const snap=beat(t,0,mech?.054:.075+.009*(seed%3),mech?.19:.24);
   const reset=beat(t,.089,.18,.34),tuck=beat(t,.012,.103,.291);
   const k=weight*(contact?.31:p.moving?.58:1);
   upper(plan,'shield-break',k,12*snap-4*reset,sign*(9*snap-5*reset),sign*8*tuck,
     10*tuck-7*reset,-sign*7*reset);
   return;
 }
 if(contact||p.moving||plan.inertia||plan.plantAge!=null)return;
 // Catch at chain closure, then test the restraint with alternating
 // shoulders. A new attack is free to use its entire preparation.
 if(rest&&bindAt<=now&&bind.until>now){
   const age=now-bindAt,close=beat(age,.03,.26,.58),hold=ease((age-.14)/.23);
   const cycle=Math.max(0,age-.52)/(1.14+.079*(seed%6)),turn=Math.floor(cycle);
   const q=cycle-turn,dir=side*(turn%2?-1:1);
   const pull=mech?beat(q,.03,.16,.38):beat(q,.02,.24,.52);
   const catchUp=low?0:beat(q,.21,.41,.63);
   const k=weight*ease((bind.until-now)/.22);
   upper(plan,'bind',k,11*close+4*hold-8*pull+4*catchUp,side*5*close+dir*11*pull,
     dir*(6*pull-3*catchUp),12*close-4*hold+5*pull,-dir*9*pull);
   return;
 }
 if(!(boostAt<=now)||!(boost.strength>0)||!(boost.expiresRound!=null?
    battle.round<boost.expiresRound:boost.until>now))return;
 const age=now-boostAt,engine=boost.id==='SB01',kind=engine?'overdrive':'enrage';
 const k=weight*ease(age/.29)*(boost.until!=null?ease((boost.until-now)/.29):1);
 if(v?.attack){
   // Coil and release around contact. Both additions vanish on the hit
   // frame. Keep the profile tighter on a ranged delivery.
   const load=v.prep?beat(v.t,0,.54,1):0,drive=v.prep?0:beat(v.t,.09,.38,.98);
   const torque=(v.hand??side)*(engine?1.25:1)*(drive-load);
   upper(plan,kind,k*(v.shot?.56:1),8*drive-5*load,8*torque,3*torque,
     4*load-5*drive,-5*torque);
 }else if(rest){
   // Organic breath, paired mechanical locks, or engine pulses at load.
   const cycle=age/(engine?.64:.98+.057*(seed%7))+(seed%11)/11,q=cycle%1;
   const pulse=engine||mech?beat(q,0,.13,.42):beat(q,0,.34,.89);
   const echo=low?0:beat(q,.43,.57,.77);
   const surge=engine?pulse+.69*echo:mech?pulse+.38*echo:pulse;
   upper(plan,kind,k,5+(engine?6:4)*surge,side*(engine?6:3)*surge,
     side*(engine?4:2)*(pulse-echo),-4-3*surge,-side*3*surge);
 }
}
