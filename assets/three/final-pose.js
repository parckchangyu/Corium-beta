import {fitting,joinedArms} from './armament.js?rev=ffebdb179ef9e1b2e6d1aca3fef8c73d0f568ef0';
// Authored in local rig space, degrees. +Z is forward. Sample the simulation
// clock directly, including holds, dropped frames and replays.
const clamp=x=>Math.min(1,Math.max(0,x));
const ease=x=>clamp(x)**2*(3-2*clamp(x));
const ramp=(t,a,b)=>ease((t-a)/(b-a));
const pulse=(t,a,b,c)=>ramp(t,a,b)*(1-ramp(t,b,c));
const arms=['left_','right_'];

// Sample only the existing 1.25 s result reel. A last contact, landing,
// recall or fall keeps its own pose. Never start a new action or turn a tile.
const endings={
 U:['salute','stoop'],B:['cheer','shrug'],A:['bloom','bow'],M:['oath','standby']
};
function formationClose(f,u,p,battle,t,win,effort,add){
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
export function outcomePose(id,plan,u,p,now,battle,options={}){
 if(battle?.phase!=='ended'||![0,1,2].includes(battle.winner)||!battle.endReason||
    options.reduced||options.showcase||options.terminal||u.live===false||u.curhp<=0||u.hidden||
    plan.name!=='idle'||plan.phase!=='idle'||p.moving||p.miss||plan.accent?.startsWith('command-'))return;
 const f=id[0],reason=battle.endReason,draw=battle.winner===2,win=u.side===battle.winner;
 const hull=reason==='carrier-destroyed'||reason==='both-carriers-lost';
 const seed=Number(id.slice(1))*7+(u.deployment||0)*3+u.side;
 const delay=u.isSquadCaptain?.045:.09+.031*(seed%7);
 const t=Math.min(now-battle.elapsed,1.25)-delay;
 if(!(t>0))return;
 const {family,hand}=fitting(id,0),s=-hand,free=s>0?'left_':'right_';
 const tired=u.hp>0&&Number.isFinite(u.curhp)?ease((.54-u.curhp/u.hp)/.44):0;
 const effort=(1-.53*tired)*(reason.startsWith('round-score')?.78:1);
 const style=draw?'pause':endings[f][win?0:1];
 plan.accent='outcome-'+style;
 plan.outcome={result:draw?'draw':win?'win':'loss',reason,style,effort};
 const add=(key,x,y=0,z=0)=>{
   const v=plan.offsets[key]??=[0,0,0];v[0]+=x;v[1]+=y;v[2]+=z;
 };
 // Keep both hands bound on joined scans. An occupied off hand stays
 // near its rest position, with the movement carried through the trunk.
 const reach=joinedArms(id)?0:['dual','twin','bow','heavy'].includes(family)?.36:1;
 const arm=(lift,fold,open)=>{
   if(!reach)return;
   add(free+'upper_arm',-lift*reach,0,s*open*reach);
   add(free+'forearm',-fold*reach);
 };
 const gather=pulse(t,0,.19,.42),peak=.47+.038*(seed%4);
 const crest=pulse(t,.15,peak,.99)*effort,hold=ramp(t,.42,.90);
 const late=pulse(t,.36,peak+.15,.96)*effort;
 const recoil=hull?pulse(t,0,.13,.36):0;
 const bend=(win?6:4)*gather+(tired*7+(win?0:draw?2:6))*hold;
 for(const [i,limb] of arms.entries()){
   const knee=bend*(i===seed%2?1:.76);
   add(limb+'thigh',-knee);add(limb+'shin',1.84*knee);add(limb+'foot',-.84*knee);
 }
 // A sinking carrier draws the shoulders back before the response.
 // A score victory begins with a look down and a quieter release.
 add('chest',5*gather-13*recoil+4*tired*hold,s*6*gather);
 add('head',(hull?-5:9)*gather+6*recoil,s*(hull?18:8)*gather);
 if(draw){
   add('head',7*hold,s*18*crest,-s*6*late);
   add('chest',5*hold,-s*8*late);
 }else if(win){
   const rise=crest+(hull?.48:.26)*hold*effort;
   if(f==='U'){
     // Unit acknowledgment, then a compact signal above the shoulder.
     add('chest',-10*rise,s*12*crest);
     add('head',10*late-6*rise,-s*18*crest);
     arm((hull?62:38)*rise,50*rise+18*late,11*crest);
   }else if(f==='B'){
     // A rolling shoulder carries the fist through a second, short pump.
     const pump=pulse(t,.57,.78,1)*effort;
     add('chest',-19*rise+6*late,-s*21*crest,s*12*late);
     add('head',-8*crest+s*2*late,s*19*late);
     arm((hull?81:52)*rise+22*pump,39*crest+26*pump,23*rise);
   }else if(f==='A'){
     // Open out from the chest, following the hand with the chin.
     add('chest',-11*rise,s*18*late,-s*7*crest);
     add('head',-12*late,s*15*crest,s*6*late);
     arm(40*rise,31*crest-21*late,(hull?33:49)*late+13*rise);
   }else{
     // Two indexed joints lock in sequence. No organic overshoot.
     const lock=effort*ramp(t,.28,.43),seal=effort*ramp(t,.52,.64);
     add('chest',9*gather-13*lock,0,0);
     add('head',15*lock-(hull?19:11)*seal);
     arm(32*lock+(hull?19:0)*seal,49*seal,7*lock);
   }
 }else if(f==='U'){
   add('chest',12*hold,-s*11*crest);add('head',14*hold,s*13*late);
   arm(18*crest,31*late,0);
 }else if(f==='B'){
   add('chest',10*hold,-s*23*crest,s*12*late);
   add('head',11*hold,s*26*(crest-late));
   arm(31*crest-23*late,18*crest,22*crest);
 }else if(f==='A'){
   add('chest',17*hold,0,-s*5*late);add('head',12*late+8*hold);
   arm(22*crest,34*crest,16*late);
 }else{
   add('head',18*ramp(t,.19,.33));add('chest',14*ramp(t,.44,.63));
   arm(13*hold,16*hold,0);
 }
 if(!draw&&p.field)formationClose(f,u,p,battle,t,win,effort,add);
}

export function fallStyle(id,u,yaw){
 const h=u.lastHit||u.impact||u;
 const angle=Math.atan2((h.sx??u.x??0)-(u.x??0),(h.sy??u.y??0)-(u.y??0))-yaw;
 const flank=Math.sin(angle),front=Math.cos(angle);
 const seed=(Number(id.slice(1))+(h.take||0)+(u.deployment||0));
 const side=Math.abs(flank)>.12?Math.sign(flank):seed%2?1:-1;
 const kind=id[0]==='M'?'shutdown':Math.abs(flank)>.68?'side':front<-.3?'forward':
   h.result==='predicted'?'back':seed%2?'kneel':'sit';
 return {kind,side,flank,front,seed};
}
export function collapse(plan,id,u,yaw,t,power){
 const {kind,side:s,flank,front,seed}=fallStyle(id,u,yaw);
 const time=t*(1+(power-1)*.14+((seed%5)-2)*.012);
 const at=(a,b)=>ramp(time,a,b),hit=pulse(time,-.025,.09,.34)*power;
 const knee=at(.085,.395),down=at(.29,.79),late=at(.55,.995);
 const rebound=pulse(time,.64,.75,.95);
 const mech=kind==='shutdown',kneel=kind==='kneel',forward=kind==='forward';
 const lateral=kind==='side',sit=kind==='sit';
 const p=plan.offsets={};
 // Neutralize the old single rigid fall. Fold the leg chain first and let
 // the solver below find the floor from the actual skinned body.
 plan.weight=0;plan.ground=false;plan.collapse=kind;
 const bend=knee*(mech?1:1-.85*down);
 const dip=at(.1,.34),hinge=at(.33,.68);
 const reach=at(.03,.29)*(1-.58*late);
 let x=0,y=0,z=0,spine=0;
 if(mech){
   x=12*dip+24*hinge;
   y=s*(11*dip-8*late);
   spine=8*dip+23*at(.48,.77);
 }else if(lateral){
   x=8*bend-9*down;
   y=17*s*down;
   z=s*(12*knee+70*down+6*late-6*rebound);
   spine=13*bend+15*late;
 }else if(forward||kneel){
   x=(kneel?6:18)*dip+(kneel?11:61)*at(kneel?.42:.23,.81);
   z=s*(10*dip+6*down);
   spine=9*dip+(kneel?52:7)*down-9*rebound;
 }else{
   x=-(sit?18:32)*dip-56*down+6*rebound;
   y=-s*13*down;
   z=s*(5*knee+6*down);spine=(sit?21:6)*knee-(sit?40:8)*late;
 }
 plan.settle=at(.32,.81);
 p.pelvis=[x-6*front*hit,y,z+5*flank*hit];
 p.chest=[spine-16*front*hit,12*s*(knee-.56*late),9*flank*hit+s*(lateral?8:4)*knee];
 p.head=[-10*front*hit+(mech?31*at(.21,.52):15*bend+6*late),s*(9*hit+16*late),-6*s*down];
 for(const [i,arm] of arms.entries()){
   const j=i?-1:1,lead=j===s;
   const fold=at(lead?.08:.155,lead?.32:.49);
   let thigh,shin;
   if(mech||kneel){
     thigh=-(lead?22:69)*fold-x+(lead?14:50)*down;
     shin=(lead?106:94)*fold+(lead?5:30)*down;
   }else if(lateral){
     thigh=-(lead?35:45)*fold+(lead?13:34)*down;
     shin=(lead?58:87)*fold-(lead?20:61)*down;
   }else if(forward){
     thigh=-(lead?27:41)*fold+(lead?17:38)*down;
     shin=(lead?71:85)*fold-(lead?34:68)*late;
   }else{
     thigh=-(lead?51:34)*fold+(lead?18:10)*down+(sit?-10:0)*down;
     shin=(lead?82:56)*fold-(lead?28:23)*down;
   }
   p[arm+'thigh']=[thigh,j*(6*fold+5*down),j*(6*fold+(lead?5:12)*down)];
   p[arm+'shin']=[shin,0,0];
   p[arm+'foot']=[-(x+thigh+shin)*(1-down*.94)+(kneel||mech?30:0)*down,j*6*late,-j*4*late];
   const drag=at(lead?.27:.39,lead?.77:.91);
   const brace=mech?37*hinge:forward||kneel?(lead?74:39)*at(.17,.51):lateral?(lead?32:4)*hinge:-17*drag;
   p[arm+'upper_arm']=[-brace-(lead?25:11)*reach+s*j*9*hit,j*6*hinge,
     j*((lead?19:30)*reach+(mech?2:lateral?9:18)*drag)];
   if(lateral){
     const a=p[arm+'upper_arm'];
     a[2]=a[2]*(1-down)+s*(lead?-21:11)*down;
     a[0]-=lead?23*down:46*down;
   }else if(kneel||mech){
     p[arm+'upper_arm'][0]+=(mech?32:lead?43:2)*down;
   }
   p[arm+'forearm']=[-(mech?59:lead?53:30)*fold+(mech?18:lead?39:13)*late,0,0];
   p[arm+'hand']=[-9*at(.49,.73)+17*late,0,j*10*drag];
 }
 plan.shift=[-.114*flank*down,-front*(.04*knee+.092*down)];
}
// Cache the support vertices for six extremes of each load-bearing joint,
// including the back and front of the skull. Gear cannot prop up the body.
export function supportVertices(geometry,bones){
 const {position,skinIndex,skinWeight}=geometry.attributes;
 const slots=bones.map(b=>/arm|hand/.test(b.name)?null:new Array(6));
 for(let i=0;i<position.count;i++){
   let n=4*i;
   for(let k=n+1;k<4*i+4;k++)if(skinWeight.array[k]>skinWeight.array[n])n=k;
   const group=slots[skinIndex.array[n]];if(!group)continue;
   const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
   for(let j=0;j<6;j++){
     const value=(j<2?x:j<4?y:z)*(j%2?-1:1);
     if(!group[j]||group[j].value<value)group[j]={i,value};
   }
 }
 return [...new Set(slots.flat().filter(Boolean).map(b=>b.i))];
}
