// Sample only the current deployment and visible positions. A withdrawn or
// fallen elite stays in captains, with removedAt set on leaving the field.
const ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
const beat=(t,a,b,c)=>ease((t-a)/(b-a))*(1-ease((t-b)/(c-b)));
const entered=u=>Math.max(u.entryAt??-Infinity,u.deployedAt??-Infinity);

export function fieldStrain(id,u,p,now,battle,add,tracking=false){
 if(!u.live||u.hidden||u.curhp<=0||p.moving||p.lookAhead||p.miss||p.field===false||
    (battle?.phase!=='command'&&battle?.phase!=='action')||battle.winner!=null)return;
 const start=entered(u),age=now-start;
 if(!Number.isFinite(age)||age<=.8)return;
 const x=p.x??u.x,y=p.y??u.y,yaw=p.yaw??0;
 if(!Number.isFinite(yaw)||!(x>=0&&x<=(battle.boardSize??8)-1&&y>=0&&y<=(battle.boardSize??8)-1))return;
 let ally=false,leftAt=start,nearby,flanks=0,left=0,right=0;
 for(const v of battle.captains||[]){
   if(v===u||v.hidden||entered(v)>now)continue;
   if(v.side===u.side){
     if(v.id===id)continue;
     if(v.live&&v.curhp>0)ally=true;
     else if(v.removedAt>leftAt&&v.removedAt<=now)leftAt=v.removedAt;
     continue;
   }
   if(!v.live||v.curhp<=0)continue;
   const pos=v.stepAt!=null&&typeof CombatArt!=='undefined'?CombatArt.position(v,now):v;
   const dx=pos.x-x,dy=pos.y-y,r=Math.hypot(dx,dy);
   if(!(r>.05&&r<2.35))continue;
   const weight=ease((2.35-r)/.85)*ease((now-entered(v)-.52)/.45);
   if(!weight)continue;
   const nx=dx/r,ny=dy/r,side=nx*Math.cos(yaw)-ny*Math.sin(yaw);
   // Two close units in the same sector
   // aren't a pincer. As they separate past 110°, check both shoulders.
   nearby??=[];
   for(const a of nearby){
     const angle=ease((-(nx*a.nx+ny*a.ny)-.342)/.54);
     const q=angle*Math.min(weight,a.weight);
     flanks=Math.max(flanks,q);
     left=Math.max(left,q*-side,q*-a.side);
     right=Math.max(right,q*side,q*a.side);
   }
   nearby.push({nx,ny,side,weight});
 }
 const alone=ally||leftAt===start?0:ease((now-leftAt-.2)/.82);
 // A late replacement starts fresh even if the match has gone to round 15.
 // The HP sag lives in impact-art. Here injuries only deepen an existing cue.
 const service=ease(((battle.round??1)-2)/13)*ease((age-12)/68);
 if(!(flanks||alone||service&&!tracking))return;
 const hurt=u.hp>0?ease(1-u.curhp/u.hp):0;
 const pressure=(flanks+(1-flanks)*alone)*ease((age-.8)/.45);
 const brace=pressure*(.76+.24*hurt);
 const wear=service*(.74+.26*hurt)*(1-.58*pressure);

 // Offset the cadence per deployment. Each check returns to rest before
 // changing its lead side or the timing of the second glance.
 const f=id[0],seed=f.charCodeAt(0)+Number(id.slice(1))*11+(u.deployment||0)*2+(u.side||0)*3;
 const cycle=age/(4.3+(seed%9)*.17)+(seed%19)/19;
 const n=Math.floor(cycle),t=cycle-n,take=(seed+n)%4;
 const dir=take%2?1:-1,mech=f==='M';
 const first=mech?ease((t-.03)/.05)-ease((t-.29)/.07):beat(t,.03,.15+.025*take,.43);
 const echo=(mech?ease((t-.48)/.05)-ease((t-.67)/.08):beat(t,.48,.62,.86))*(take<2?.62:1);
 const check=dir*(first-echo);
 const reach=check>0?right:left;
 const scan=check*brace*(.56+.17*flanks+.27*reach);
 const lag=beat(t,.13,.3,.64),dip=lag*wear,lean=dir*dip;
 if(f==='U'){
   // Reset the shoulders and bring the eyes up before straightening.
   add('chest',3*wear+4*dip+5*brace,6*scan,2*lean);
   add('head',4*dip-6*brace-5*wear*echo,23*scan,-2*lean);
 }else if(f==='B'){
   // Turn with the loaded shoulder, then peer back across it.
   add('chest',4*wear+4*dip+6*brace,10*scan-5*lean,6*lean+4*scan);
   add('head',-2*wear-5*brace+5*dip,19*scan+7*lean,-4*lean-6*scan);
 }else if(f==='A'){
   // Listen with a tilted head, letting the torso follow in a shallow arc.
   add('chest',2*wear+3*dip+3*brace,5*scan+3*lean,-3*lean);
   add('head',-5*wear*first+3*dip-4*brace,21*scan,8*lean+8*scan);
 }else if(mech){
   // Separate optical and chassis stops, without an organic breathing loop.
   const lock=wear*(ease((t-.22)/.05)-ease((t-.54)/.08));
   add('chest',2*wear+3*lock+4*brace,7*scan,0);
   add('head',4*lock-5*brace,26*scan-6*dir*lock,0);
 }
 return {kind:flanks?'surrounded':alone?'alone':'weathered',service,alone,flanks,take};
}
