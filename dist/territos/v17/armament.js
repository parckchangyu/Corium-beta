// Model-space fittings for the approved miniatures. Side, bind pitch and
// transverse offset describe the scanned prop, independent of combat stats.
import {LAND} from './deployment.js';
const fittings={
 U01:['shield',-1,0,61], U02:['shield',1], U03:['fist',1], U04:['rifle',-1,-60,19],
 U05:['fist',-1], U06:['blade',1,-59,-27,'SSTS'], U07:['hammer',-1,-71], U08:['pole',-1,82],
 U09:['rifle',-1,-69,10], U10:['heavy',-1,-44,5], U11:['mount',1], U12:['rifle',-1,-63,14],
 U13:['rifle',1,-81], U14:['heavy',1,-77], U15:['device',1,-50], U16:['heavy',1,-39,-21],
 U17:['rifle',1,-62], U18:['device',-1,-43], U19:['mount',-1], U20:['device',1,-18],
 B01:['shield',1,0,-34], B02:['pole',1,84], B03:['pole',-1,87], B04:['fist',-1],
 B05:['fist',1], B06:['claw',1], B07:['pole',1,83], B08:['fist',-1],
 B09:['rifle',-1,-60,11], B10:['dual',-1,-65], B11:['mount',1], B12:['device',1,-56],
 B13:['claw',1,-66], B14:['device',-1,-48], B15:['staff',1,37], B16:['staff',1,24],
 B17:['mount',1], B18:['device',-1,-61], B19:['rifle',-1,-72,10], B20:['rifle',1,-69],
 A01:['shield',1,0,-58], A02:['fist',1], A03:['staff',1,39], A04:['hammer',-1,-56],
 A05:['twin',-1,-59,21,'SSST'], A06:['pole',1,85], A07:['fist',-1], A08:['pole',1,86],
 A09:['bow',1,2,-55], A10:['mount',1], A11:['dual',-1,-57], A12:['mount',-1],
 A13:['staff',1,31], A14:['staff',1,44], A15:['staff',-1,29], A16:['pole',1,83],
 A17:['staff',1,32], A18:['device',1,-28], A19:['device',-1,-11], A20:['staff',-1,48],
 M01:['shield',1,0,-46], M02:['shield',-1], M03:['shield',1,0,-60], M04:['fist',-1],
 M05:['pole',-1,-33,21], M06:['blade',-1,-64,15,'TTST'], M07:['blade',1,-73,-6,'TSTS'],
 M08:['blade',-1,-32,-32,'SSST'], M09:['hammer',-1,-66], M10:['fist',1], M11:['blade',1,-64,-15,'TSTT'],
 M12:['mount',-1], M13:['dual',1,-54], M14:['device',1,-20], M15:['shield',-1],
 M16:['rifle',-1,-63], M17:['fist',1], M18:['heavy',1,-46], M19:['mount',1], M20:['dual',1,-44]
};
const {sin,PI}=Math,D=PI/180,clamp=t=>Math.max(0,Math.min(1,t)),smooth=t=>clamp(t)**2*(3-2*clamp(t));
export function fitting(id,i){
 const [family,side,pitch=0,yaw=0,sequence]=fittings[id];
 const change=['dual','twin','fist'].includes(family)&&i%2;
 const hand=change?-side:side;
 const thrust=family==='pole'||sequence?.[i]==='T';
 const cut=sequence?.[i]==='S'||family==='claw';
 return {family,hand,pitch,yaw:change?-yaw:yaw,thrust,cut};
}
const ranged=new Set(['rifle','heavy','dual','bow','mount','device']);
const labels={
 shield:['set-push','low-shove','step-press','check-drive'],
 pole:['probe','low-lunge','high-line','long-step'],
 shot:['settle','low-brace','snap-back','stepped'],
 sweep:['cross','reverse','rising','overhand'],
 thrust:['point','low-point','riposte','deep-point'],
 close:['drive','return','lift','drop']
};
// Local pose targets in degrees. Left and right leg pairs are independent.
// time, pitch, yaw, bank, head, L thigh/shin, R thigh/shin, arms, elbow,
// flare, off-hand reach, gear blend, hip drift and displacement.
const drops={
 U:[
  [0,    8,-28,-12,  6,-42,74, 17,48, 17,-39,61, 12,.35,-.03, 0],
  [.19, 28,-18,-11, -9,-69,86, 20,54, 29,-31,46, 33,.44,-.03,-.018],
  [.36,  9, 14,  6, -7,-47,62,  5,49,-17,-43,70,  6,.58, .03,-.016],
  [.50, -6, 12,  5, 12,-29,40,-10,24,-26,-32,40,-14,.71, .03,-.035],
  [.58, 14, -8,  6,  8,-21,23, -7,44,-11,-23,31,-18,.81, .02, .007],
  [.67, 48,-21, 11, 14,-83,81, -3,91,-22,-18,14,-51,.89, .03, .067],
  [.76, 39,-17,  8, 10,-73,72,  1,86,-28,-16,13,-40,.85, .03, .045],
  [.83, 37,-15,  5,-19,-65,72, -5,75,-24,-28,18,-21,.80, .02, .041],
  [.98, 11,  7, -3,-11,-27,33,-10,32, -9,-22,12, 12,.69,-.01, .014],
  [1.07,-3,  4, -1,  0, -3, 6,  0, 4,  7, -7, 5,  2,.24, 0,   0],
  [1.14, 0,  0,  0,  0,  0, 0,  0, 0,  0,  0, 0,  0,  0, 0,   0]
 ],
 M:[
  [0,    43,  0, 0, 23,-78,113,-79,112,  4,-92, 3,  3,.08,0,0],
  [.49,  43,  0, 0, 23,-78,113,-79,112,  4,-92, 3,  3,.08,0,0],
  [.61,  34, -9, 3, 16,-70, 86,-32, 95,-18,-61,12, -3,.21,0,0],
  [.72,  27,-16, 4, 12,-67, 78,-12, 89,-19,-28,34, -9,.48,.013,.018],
  [.82,  19,-12, 3,-11,-48, 57,-13, 60,-33,-24,48,-14,.64,.02,.024],
  [.96,   1,  6,-2, -8,-14, 16, -5, 26,-16,-23,27, 19,.88,-.014,.012],
  [1.04, -4,  5,-1, -2, -4,  8, -2,  7, 12,-31,12,  5,.67,0,0],
  [1.19,  0,  0, 0,  0,  0,  0,  0,  0,  0,  0, 0,  0,  0,0,0]
 ]
};
function articulatedEntry(house,age,plan,v){
 const keys=drops[house],j=keys.findIndex(k=>k[0]>=age);
 const b=keys[j<0?keys.length-1:Math.max(1,j)],a=keys[j<0?keys.length-2:Math.max(0,j-1)];
 const f=smooth((age-a[0])/(b[0]-a[0]));
 const [,lean,turn,bank,look,lf,lk,rf,rk,reach,elbow,spread,free,e,x,z]=a.map((n,i)=>n+f*(b[i]-n));
 const pose=plan.offsets={};
 plan.weight=0;plan.shift=[x,z];
 pose.pelvis=[lean*.24,turn*.35,bank*.26];
 pose.chest=[lean*.76,turn*.65,bank*.74];
 pose.head=[look-lean*.38,-turn*.7,-bank*.58];
 for(const side of [-1,1]){
   const l=side>0?'left_':'right_',thigh=side>0?lf:rf,knee=side>0?lk:rk;
   const out=Math.min(1,knee/44);
   pose[l+'thigh']=[thigh,-side*out*11,side*out*9];
   pose[l+'shin']=[knee,0,0];
   pose[l+'foot']=[-clamp((thigh+knee)/61)*44-Math.min(0,thigh+knee),0,-side*out*8];
   pose[l+'upper_arm']=[reach+(v.hand===side?0:free),-side*spread*.18,side*spread*.73];
   pose[l+'forearm']=[elbow,side*spread*.09,0];
   pose[l+'hand']=[-elbow*.26,0,0];
 }
 const supported=v.shot||v.family==='shield'||v.family==='pole';
 Object.assign(v,{e:supported?e:0,drive:.126,kick:0});
}

export function fitMotion(id,plan,motion,t,now,entry,variant){
 const prep=plan.phase==='windup',attack=prep||['critical','attack'].includes(plan.name);
 const skill=!!motion.skillId&&['skill','cast','dodge'].includes(plan.name),deploy=plan.name==='deploy';
 const walk=plan.name==='walk',guard=plan.name==='guard';
 if(!attack&&!skill&&!walk&&!deploy&&!guard)return;
 const i=attack?variant:walk?Math.floor(now/.60)%4:0;
 const cfg=fitting(id,i),{family,hand,thrust,cut}=cfg;
 const shot=ranged.has(family),kind=labels[family]?family:thrust?'thrust':cut?'sweep':shot?'shot':'close';
 const v=plan.delivery={...cfg,kind,i,t,attack,prep,skill,deploy,walk,guard,shot};
 // Keep the individual effort, posture and foot lead authored in stageBody.
 if(attack){
   plan.variant=family+'-'+labels[kind][i];plan.variantIndex=i;
   plan.weight=0;plan.linked=null;
   const e=prep?smooth(t*2.3):1-smooth((t-.38)/.62);
   const drive=prep?smooth((t-.53)/.47):1-smooth((t-.22)/.57);
   const kick=prep?0:sin(PI*clamp(t/.57));
   const strong=plan.name==='critical'?1.15:1;
   const load=[.87,1.23,.73,1.08][i]*strong;
   const k=(shot?14:11)*e*load+drive*(shot?1:6),lead=hand*(shot?-1:1);
   const turn=shot?hand*16:cut?hand*(i%2?-1:1)*(17-34*drive):hand*(9-25*drive);
   const roll=hand*[-4,8,3,-7][i]*e;
   const lean=(shot?10*e-8*kick:12*drive-6*(e-drive))*load;
   const add=(name,x,y=0,z=0)=>{
     const a=plan.offsets[name]||[0,0,0];
     plan.offsets[name]=[x+a[0]*.54,y+a[1]*.52,z+a[2]*.55];
   };
   add('pelvis',lean*.27,turn*e*.33,roll*.27);
   add('chest',lean*.73,turn*e*.67,roll*.73);
   add('head',-lean*.69+(shot?6*e:0),-turn*e*.84,-roll*.7);
   for(const s of [-1,1]){
     const l=s>0?'left_':'right_',bend=k*(s===lead?1:.64);
     const step=s*lead*([8,11,6,14][i]*e+drive*4);
     add(l+'thigh',-bend-step,-s*5*e,s*e*4);
     add(l+'shin',bend*1.77);
     add(l+'foot',step-.77*bend,0,-s*e*4);
   }
   plan.shift[0]=plan.shift[0]*.54+lead*.013*e*load;
   plan.shift[1]=plan.shift[1]*.47+(shot?-.027*kick:.061*drive*load);
   Object.assign(v,{e,drive,kick});
 }else if(walk){
   // Envelope and first derivative meet at every complete stride.
   const w=sin(t*PI)**2,step=sin(t*PI*2),a=[1,-.45,.52,-1][i]*w;
   plan.offsets.pelvis[1]+=a*5;plan.offsets.chest[0]+=a*4;
   plan.offsets.head[0]-=a*2.6;plan.shift=[a*.016,.013*w*step];
   for(const side of [-1,1]){
     const name=side>0?'left_':'right_';
     const alt=(k,x)=>{const v=plan.offsets[name+k]??=[0,0,0];v[0]+=x};
     alt('thigh',-side*7*a*step);alt('shin',8*a*Math.max(0,step*side));alt('foot',-5*a*side);
   }
   Object.assign(v,{e:shot?.75:.24,drive:.32+.06*step,kick:0});
 }else if(deploy){
   if(drops[id[0]])return articulatedEntry(id[0],now-(entry??now),plan,v);
   const f=clamp((now-(entry??now))/LAND),wave=sin(f*PI),brace=smooth((f-.69)/.31);
   const e=1-smooth((now-(entry??now)-LAND)/.12);
   const [lean,turn,knee,step,reach,bank]=({
    B:[28*wave+15*brace,17-31*brace,18*wave+21*brace,17,25,7*wave],
    A:[-11*wave+7*brace,32*(1-f),6+7*brace,5,52*wave,0],
   })[id[0]];
   const set=(key,x,y=0,z=0)=>plan.offsets[key]=[x*e,y*e,z*e];
   plan.weight=0;plan.shift=[0,0];plan.offsets={};
   set('pelvis',lean*.24,turn*.32,bank*.32);set('chest',lean*.76,turn*.68,bank*.68);
   set('head',-lean*.6+11*(1-brace),-turn*.68,-bank*.52);
   for(const s of [-1,1]){
     const l=s>0?'left_':'right_',bend=knee*(s>0?1:.76);
     set(l+'thigh',-bend-step*s,0,4*s);set(l+'shin',bend*1.83);set(l+'foot',step*s-.83*bend,0,-4*s);
     set(l+'upper_arm',id[0]==='B'?21*wave-34*brace:-reach*.44,0,s*reach*.63);
     set(l+'forearm',-14-reach*.41);
   }
   Object.assign(v,{e:e*(shot?.77:family==='shield'?.74:family==='pole'?.62:.0),drive:.14,kick:0});
 }else{
   const casting=motion.name==='cast',aim=['C01','C04','C05','FB01','FU01','SU01','SA01','SM02','FM02'].includes(motion.skillId);
   const e=guard?smooth(t*2.6):casting?smooth(t*2.1):1-smooth((t-.32)/.68);
   const drive=guard?.31:!aim?.11:casting?smooth((t-.57)/.43):1-smooth((t-.16)/.62);
   const kick=aim&&!casting?sin(PI*clamp(t/.52)):0;
   Object.assign(v,{e:e*(shot||family==='shield'||family==='pole'?.96:.65),drive,kick,aim});
 }
}

// Joint targets are in the actor's local frame. The pole vector keeps the
// elbow below the shoulder while both wrists share a prop alignment.
function solve(T,r,side,point,pitch,yaw,roll,weight){
 const prefix=side>0?'left_':'right_',bone=k=>r.nodes.get(prefix+k);
 const a=bone('upper_arm'),b=bone('forearm'),c=bone('hand'),hip=r.nodes.get('pelvis'),chest=r.nodes.get('chest');
 const parent=hip.quaternion.clone().multiply(chest.quaternion);
 const arm=a.position.clone().applyQuaternion(parent).add(chest.position.clone().applyQuaternion(hip.quaternion));
 const v=new T.Vector3(...point).sub(arm),l=b.position.length(),m=c.position.length(),d=Math.min(l+m-.0001,Math.max(Math.abs(l-m)+.001,v.length()));
 const n=v.normalize(),x=(l*l-m*m+d*d)/(2*d),h=Math.sqrt(Math.max(0,l*l-x*x));
 const pole=new T.Vector3(side*.74,-1,-.41);
 pole.addScaledVector(n,-pole.dot(n)).normalize();
 const elbow=n.clone().multiplyScalar(x).addScaledVector(pole,h);
 const rot=(from,to)=>new T.Quaternion().setFromUnitVectors(from.clone().normalize(),to.normalize());
 const upper=rot(b.position,elbow.clone()),fore=rot(c.position,n.multiplyScalar(d).sub(elbow));
 const wrist=new T.Quaternion().setFromEuler(new T.Euler(D*pitch,D*yaw,D*roll,'YXZ'));
 a.quaternion.slerp(parent.invert().multiply(upper),weight);
 b.quaternion.slerp(upper.invert().multiply(fore),weight);
 c.quaternion.slerp(fore.invert().multiply(wrist),weight);
}

export function deliver(T,r,v){
 if(!v||v.e<=0)return;
 const {family:g,hand:s,pitch,yaw,i,t,e,drive:d,kick:k}=v;
 const h=[0,-.072,.035,-.032][i],turn=i%2?-1:1;
 const hold=(side,x,y,z,p,a=0,bank=0,w=1)=>solve(T,r,side,[x,y,z],p,a,bank,clamp(e*w));
 const ready=()=>hold(-s,-s*.134,.145,.173,-52,9*s,0,v.skill?.37:.91);
 const tuck=v.deploy||v.walk||v.skill&&!v.aim;
 if(g==='rifle'||g==='heavy'||g==='dual'||g==='device'){
   const low=tuck?.105:0,y=.251+h*.64-low+(g==='heavy'?-.065:g==='device'?-.023:0);
   const reach=.197+.046*d-.056*k,gun=g==='dual'||g==='device';
   hold(s,s*(gun?.14:.072),y,reach+(gun?.118:0),pitch-8*k+low*210,yaw,turn*(i+1)*1.75);
   if(gun){
     if(g==='dual')hold(-s,-s*.17,y-.053,reach-.021,pitch+14+k*5,-yaw,s*7);
     else ready();
   }else hold(-s,-s*.008,y-.046,reach+.102,-76,-21*s,s*22,v.skill&&!v.aim?.52:1);
 }else if(g==='shield'){
   hold(s,s*(.17-.097*d),.065+h+.053*d,.157+.215*d,pitch+3-6*d,yaw+3*turn,turn*4);
   ready();
 }else if(v.thrust){
   const high=pitch>0,base=high?.079:.053;
   hold(s,s*(.234-.116*d),base+h*.78+.036*d,.091+.283*d,pitch+(high?-1:1)*(tuck?48:18*(1-d))+h*56,yaw-6*s*d,0);
   if(v.skill&&!v.aim||!high)ready();
   else hold(-s,-s*.03,base+h*.67+.019,.197+.136*d,-76,-24*s,12*s,.83);
 }else if(v.cut||g==='hammer'){
   const wind=1-d,follow=v.prep?0:smooth((t-.01)/.37),lift=g==='hammer'||i===3;
   const across=lift?.08:turn*(.21*wind-.16*follow);
   const raise=lift?.26:i===2?-.119:.14;
   hold(s,s*(.098+across),.115+raise*(wind-follow*.7)+.04*d,.17+.165*d,pitch-raise*198*(wind-follow*.63),yaw+s*turn*(48*wind-37*follow),s*8*turn);
   if(g==='twin')hold(-s,-s*.221,.11-.065*d,.124+.09*wind,pitch+29,-yaw-17*s,-21*s);
   else ready();
 }else if(g==='bow'){
   hold(s,.089,.221+h,.32,pitch,yaw,turn*8);hold(-s,-.119,.26+h,.07+.16*k,-73,24,12);
 }else if(g==='staff'){
   hold(s,s*(.24-.113*d),.108+h+.044*d,.139+.157*d,pitch*d,-s*8,turn*8);ready();
 }else if(g==='mount'){
   hold(s,s*.145,.242+h,.148,-41,-12*s,9*s,.54);ready();
 }else{
   hold(s,s*(.176-.102*d),.135+h+.067*d,.123+.235*d,-75+13*(1-d),-12*s,turn*16);ready();
 }
}
