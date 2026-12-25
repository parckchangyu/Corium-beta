// Local bone angles in degrees, evaluated after the upper-body motion and
// before the sole / grip solvers. Do not alter the animation clip or clock.
export function stanceLoad(plan,u,p,now,battle){
  if(!p.field||p.moving||p.lookAhead||p.pivot||p.backStep||p.relock||p.forced||p.miss||
     plan.forced||plan.status||plan.arrival||plan.recoveryLayer||plan.delivery?.skill||
     plan.delivery?.brace||plan.watch?.turning||plan.outcome||u.live===false||u.hidden||
     !(u.curhp>0)||battle?.phase!=='action'||battle.winner!=null)return;
  const ramp=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
  const pulse=(t,a,b,c)=>ramp((t-a)/(b-a))*(1-ramp((t-b)/(c-b)));
  const add=(name,x,y=0,z=0)=>{
    const a=plan.offsets[name]??=[0,0,0];
    a[0]+=x;a[1]+=y;a[2]+=z;
  };
  let left=0,right=0,sway=0,twist=0,tag;
  const hit=u.impact,v=plan.delivery;
  if(plan.response?.kind==='contact'&&plan.name==='hit'&&hit?.result&&hit.loss>0&&
    hit.at>=Math.max(u.entryAt??0,u.deployedAt??0)){
    // Contact never moves a foot. The chest absorbs the resolved
    // impulse first, followed by the neck, then a controlled recovery.
    const kind=plan.response.weapon,edge=Math.sign(plan.response.edge)||1;
    const heavy=kind==='slam'||kind==='shield'||kind==='lob';
    const cut=kind==='sweep'||kind==='bow',magic=kind==='spell';
    const t=(now-hit.at)/(hit.result==='predicted'?.46:hit.result==='graze'?.22:.295);
    const stress=hit.result==='intercept'?.32:hit.result==='graze'?.4:hit.result==='predicted'?1.15:1;
    const load=pulse(t,.02,heavy?.38:.18,.68),lag=pulse(t,.13,heavy?.58:.4,.96);
    if(!(load||lag))return;
    const bend=heavy?7.5:magic?-5:cut?2:-4;
    const sweep=cut?8:heavy?2:5;
    const press=stress*(load-.36*lag),snap=stress*(lag-.57*load);
    add('chest',bend*press,sweep*edge*press,-edge*(magic?6:2)*press);
    add('head',bend*snap,-sweep*edge*snap,-edge*(cut?7:4)*snap);
    plan.stanceLoad='catch-'+kind;
    return;
  }else if(v?.attack&&!v.prep&&!v.shot&&!plan.reaction&&u.strike&&
      now>=u.strike.at&&['hit','predicted','intercept','graze'].includes(u.strike.result)){
    // Load the attacking leg first, then the opposite heel. Match the
    // animation's contact hold and leave the two grip constraints intact.
    const t=v.t,hand=v.hand===-1?-1:1,heavy=v.kind==='slam'||v.kind==='shield';
    const edge=v.kind==='sweep'&&v.i%2?-hand:hand;
    const gain=u.strike.result==='predicted'?1.1:u.strike.result==='hit'?1:.52;
    const push=pulse(t,0,heavy?.33:.19,.64)*gain,brake=pulse(t,.24,.57,.96)*gain;
    if(!(push||brake))return;
    const front=(heavy?8.5:6.5)*push+1.3*brake,back=1.9*push+(heavy?6:4)*brake;
    left=edge>0?front:back;right=edge>0?back:front;
    twist=(v.kind==='sweep'?6:2.8)*(push-.67*brake)*edge;
    sway=edge*(1.9*push-1.25*brake);
    tag='plant-'+v.kind;
  }else if(plan.phase==='idle'&&plan.name==='idle'&&!plan.reaction&&!plan.inertia&&
           !plan.alert&&!plan.combatRest&&!plan.company&&!plan.duel&&!plan.turnStep&&
           !/^(command|order)-/.test(plan.accent)&&u.curhp<u.hp*.49){
    // Favour the leg opposite the last visible contact. A low-health
    // mechanical unit transfers load in two steps instead of breathing.
    const since=Math.max(u.entryAt??0,u.deployedAt??0,u.strike?.at??0,hit?.at??0,
      u.stepAt==null?0:u.stepAt+(u.stepDuration||0));
    const age=now-since;
    if(!(age>.6))return;
    const stress=ramp((.49-u.curhp/u.hp)/.43)*ramp((age-.6)/.55);
    const mech=u.id?.[0]==='M',t=(age/(mech?2.52:2.16)+(u.deployment||0)*.19)%1;
    const flex=mech?ramp((t-.04)/.09)-ramp((t-.54)/.1):pulse(t,0,.24,.77);
    const load=stress*(.42+.58*flex);
    const side=hit&&hit.at>=(u.entryAt??0)?Math.sign((hit.sx-hit.x)*Math.cos(p.yaw||0)-
      (hit.sy-hit.y)*Math.sin(p.yaw||0)):0;
    const lead=side||((u.deployment||0)%2?-1:1);
    left=load*(lead>0?10:3);right=load*(lead>0?3:10);
    sway=lead*3.7*load;twist=lead*(mech?2:5)*load;
    tag=mech?'lock':'limp';
  }else return;
  // Thigh + shin + ankle contribution sums to zero at both soles.
  for(const side of ['left_','right_']){
    const n=side==='left_'?left:right;
    add(side+'thigh',-n);add(side+'shin',1.8*n);add(side+'foot',-.8*n);
  }
  add('pelvis',0,twist,sway);
  add('chest',0,-.53*twist,-.44*sway);
  add('head',0,-.47*twist,-.56*sway);
  plan.stanceLoad=tag;
}

// The existing captain gesture leads a second, smaller response down the
// squad. Use the settled battle snapshot, never a live or hidden target.
export function formationClose(f,u,p,battle,t,win,effort,add){
  const leader=battle.captains?.find(a=>a.live&&a.curhp>0&&!a.hidden&&a.side===u.side&&a.isSquadCaptain);
  const self=leader===u;
  const dx=leader?leader.x-u.x:0,dz=leader?leader.y-u.y:0;
  const gap=Math.hypot(dx,dz);
  const at=t-(self?.27:.36+Math.min(.19,.04*gap));
  if(!(at>0)||!Number.isFinite(effort))return;
  const ease=v=>v<=0?0:v>=1?1:v*v*(3-2*v);
  const a=ease(at/.18),b=ease((at-.22)/.21),lift=(a-.56*b)*effort;
  const side=gap?Math.sign(dx*Math.cos(p.yaw||0)-dz*Math.sin(p.yaw||0))||1:u.side?-1:1;
  const look=gap?side*lift:0;
  if(win){
    // The captain gives the signal. Close ranks, laugh, look skyward,
    // or engage two mechanical locks in quick succession.
    if(f==='U'){
      add('head',(self?-7:11)*lift,19*look);add('chest',-4*lift,7*look);
    }else if(f==='B'){
      add('pelvis',0,-6*side*lift,4*side*lift);
      add('head',-11*lift+5*b*effort,17*look,7*side*lift);
    }else if(f==='A'){
      add('chest',-7*lift,6*look);add('head',-8*lift,16*look,8*side*lift);
    }else{
      add('head',-9*(a-b)*effort,16*side*a*effort);
      add('chest',-5*b*effort,-6*side*b*effort);
    }
  }else{
    // Losing squads try to regroup, hesitate, bow, or power down in order.
    if(f==='U'){add('head',8*lift,22*look);add('chest',3*lift,8*look)}
    else if(f==='B'){add('chest',4*lift,-11*side*lift);add('head',12*lift,20*look,-8*side*lift)}
    else if(f==='A'){add('pelvis',5*lift);add('head',6*lift,11*look,7*side*lift)}
    else{add('pelvis',8*b*effort);add('head',8*(a-b)*effort,0,-7*side*a*effort)}
  }
}
