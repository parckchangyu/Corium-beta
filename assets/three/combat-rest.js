import {attackFitting,attackPose,joinedArms} from './armament.js?rev=77c390d5d0cabf7ebbaa6eed0b2778411bf0ae8e';

// Only published events load a rig. A strike can appear in several receipts
// on the same tick; a simultaneous counter and hit count once each. Recording
// at emission makes the cadence independent of dropped or repeated frames.
const runs=new WeakMap();
const sameLife=(r,u)=>r&&r.deployment===u.deployment&&r.entry===u.entryAt;
export function recordCombatBeat(u,at,kind){
 if(!u?.id||u.hidden||!Number.isFinite(at)||at<u.entryAt||
    !(kind==='strike'||kind==='impact')||u[kind]?.at!==at||
    kind==='impact'&&!(u.impact.loss>0))return;
 let r=runs.get(u);
 // Even the slowest current ten-second volley fits within this gap.
 if(!sameLife(r,u)||r.at!==at){
   const continues=sameLife(r,u)&&at>r.at&&at-r.at<=1.05;
   r={deployment:u.deployment,entry:u.entryAt,at,attacks:continues?r.attacks:0,hits:continues?r.hits:0};
   runs.set(u,r);
 }
 if(!r[kind])r[kind==='strike'?'attacks':'hits']++;
 r[kind]=u[kind];
 if(kind==='strike'){
   // The last hit and commandStart may share a tick. Remember the public
   // result now so a new order can neither reveal nor erase it next round.
   r.last=u.strike.result!=='intercept'&&u.order?.kind==='attack'&&u.order.remaining===0;
 }
}

const ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
const beat=(t,a,b,c)=>ease((t-a)/(b-a))*(1-ease((t-b)/(c-b)));
const notch=(t,a,b)=>ease((t-a)/.06)*(1-ease((t-b)/.09));
const fixed=new Set(['rifle','heavy','mount','bow','pole','staff']);

// The last stroke retracts into the stance. Elbows stay together on a
// fixed grip. The head clears the returning shoulder before the torso settles.
function stow(id,u,plan,add,r,age,take){
 const index=attackPose(id,u.deployment,r.strike.take??0);
 const {family,hand,kind,shot}=attackFitting(id,index,u.rng);
 const mech=id[0]==='M',heavy=family==='heavy'||kind==='slam'||kind==='lob';
 const bow=kind==='bow',spell=kind==='spell',shield=kind==='shield';
 const t=(age-.55)/((heavy?1.06:spell?1.02:.85)+.036*take);
 if(!(t>0&&t<1))return;
 const tuck=mech?notch(t,.02,.27):beat(t,0,shot?.26:.34,.69);
 const open=mech?notch(t,.42,.70):beat(t,.25,.60,1);
 const scan=mech?notch(t,.34,.54):beat(t,.19,.52,.91);
 const sign=take%2?hand:-hand;
 const reach=spell?-5:shield?3:heavy?9:bow?4:shot?6:7;
 const curl=bow?14:spell?-12:heavy?9:shot?5:12;
 // Gaze tracking keeps the eyes on the threat instead of looking away.
 const arc=(plan.focus||plan.watch?.gaze) ? .24 : 1;
 add('chest',reach*tuck-3*open,hand*curl*(tuck-.43*open),hand*(heavy?5:3)*tuck);
 add('head',3*tuck-6*scan,-hand*curl*tuck*.75+sign*arc*(mech?18:14)*scan,-hand*2*tuck);
 if(!joinedArms(id)&&!fixed.has(family)){
   const arm=hand>0?'right_':'left_';
   add(arm+'upper_arm',(shield?-9:11)*tuck-4*open,hand*5*tuck,-hand*6*tuck);
   add(arm+'forearm',-13*tuck+3*open);
 }
 return kind;
}

// Short exertion after a real exchange. Unlike the persistent low-HP pose,
// this fades even if the unit does not heal. Mechanicals re-seat in two stops.
function catchBreath(id,plan,add,r,age,take){
 const count=r.attacks+r.hits;
 if(count<2)return 0;
 // Diminishing returns keep short bursts visible while still separating
 // a complete 12-beat volley from the fastest 27-beat one.
 const work=count-1+.35*r.hits;
 const load=Math.min(1,1.24*work/(work+9));
 const start=r.impact?.result==='predicted'?1.92:r.impact?.result==='hit'?1.34:r.last?1.12:.83;
 const t=(age-start)/(.89+.67*load+.04*take);
 if(!(t>0&&t<1))return 0;
 const gain=.29+.71*load,side=take%2?1:-1;
 const mech=id[0]==='M';
 const a=mech?notch(t,.03,.26):beat(t,0,.23,.58);
 const b=mech?notch(t,.48,.65):beat(t,.40,.68,1);
 const weight=gain*(a+(.38+.36*load)*b);
 const lean=side*(id[0]==='B'?5:2);
 add('chest',(mech?6:8)*weight,lean*(a-b)*gain,lean*weight);
 add('head',(mech?7:4)*weight-4*b*gain,-lean*weight,id[0]==='A'?5*side*weight:0);
 if(!mech&&plan.rest){
   plan.rest.air+=(1-plan.rest.air)*weight;
   plan.rest.late+=(1-plan.rest.late)*weight*.74;
 }
 return weight;
}

export function layerCombatRest(id,plan,u,p,now,battle,memory={}){
 const r=runs.get(u);
 if(!sameLife(r,u)||!p.field||battle?.winner!=null||
    !(battle?.phase==='action'||battle?.phase==='command')||
    u.hidden||u.live===false||u.curhp<=0)return;
 const age=now-r.at;
 if(!(age>=0&&age<3.6))return;
 const after=at=>Number.isFinite(at)&&at>=r.at&&at<=now;
 if(plan.rewind)memory.restCut=null;
 if(plan.name==='skill'||plan.name==='cast'||plan.name==='dodge'){
   memory.restCut=r;return;
 }
 if(memory.restCut===r||after(u.stepAt)||after(u.healedAt)||after(u.windup?.at)||
    r.strike&&u.strike!==r.strike||r.impact&&u.impact!==r.impact||
    u.strike?.at>r.at||u.impact?.at>r.at||
    battle.phase==='action'&&u.commands?.[u.actionIndex])return;
 if(plan.name!=='idle'||plan.phase!=='idle'||plan.accent&&plan.accent!=='watch'||
    plan.fieldStrain||plan.company||plan.culture||plan.alert||plan.duel||plan.personal||
    plan.habit||plan.status||plan.pivot||plan.volley||plan.forced||plan.inertia||plan.turnStep||
    plan.plantAge!=null||p.moving||p.relock||p.miss||p.forced||p.lookAhead||p.watch?.turning||p.pivot)return;
 const add=(joint,x,y=0,z=0)=>{
   const a=plan.offsets[joint]??=[0,0,0];
   a[0]+=x;a[1]+=y;a[2]+=z;
 };
 const take=((r.strike?.take??r.impact?.take??0)+Number(id.slice(1))+(u.deployment||0))&3;
 const gear=r.last&&!r.impact?stow(id,u,plan,add,r,age,take):undefined;
 const effort=catchBreath(id,plan,add,r,age,take);
 if(gear||effort)plan.combatRest={gear,effort,take,attacks:r.attacks,hits:r.hits};
}
