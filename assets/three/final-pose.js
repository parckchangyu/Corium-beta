// Authored in local rig space, degrees. +Z is forward. Sample the simulation
// clock directly, including holds, dropped frames and replays.
const clamp=x=>Math.min(1,Math.max(0,x));
const ease=x=>clamp(x)**2*(3-2*clamp(x));
const ramp=(t,a,b)=>ease((t-a)/(b-a));
const pulse=(t,a,b,c)=>ramp(t,a,b)*(1-ramp(t,b,c));
const arms=['left_','right_'];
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
