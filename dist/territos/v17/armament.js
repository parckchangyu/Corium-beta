// Model-space fittings for the approved miniatures. Side, bind pitch and
// transverse offset describe the scanned prop, independent of combat stats.
import {basicRange} from './basic-attacks.js';
import {LAND} from './deployment.js';
const fittings={
 U01:['shield',-1,0,61], U02:['shield',1], U03:['fist',1], U04:['rifle',-1,-60,19],
 U05:['fist',-1], U06:['blade',1,-59,-27,'SSTSST'], U07:['hammer',-1,-71], U08:['pole',-1,82],
 U09:['rifle',-1,-69,10], U10:['heavy',-1,-44,5], U11:['mount',1], U12:['rifle',-1,-63,14],
 U13:['rifle',1,-81], U14:['heavy',1,-77], U15:['device',1,-50], U16:['heavy',1,-39,-21],
 U17:['rifle',1,-62], U18:['device',-1,-43], U19:['mount',-1], U20:['device',1,-18],
 B01:['shield',1,0,-34], B02:['pole',1,84], B03:['pole',-1,87], B04:['fist',-1],
 B05:['fist',1], B06:['claw',1], B07:['pole',1,83], B08:['fist',-1],
 B09:['rifle',-1,-60,11], B10:['dual',-1,-65], B11:['mount',1], B12:['device',1,-56],
 B13:['claw',1,-66], B14:['device',-1,-48], B15:['staff',1,37], B16:['staff',1,24],
 B17:['mount',1], B18:['device',-1,-61], B19:['rifle',-1,-72,10], B20:['rifle',1,-69],
 A01:['shield',1,0,-58], A02:['fist',1], A03:['staff',1,39], A04:['hammer',-1,-56],
 A05:['twin',-1,-59,21,'SSSTSS'], A06:['pole',1,85], A07:['fist',-1], A08:['pole',1,86],
 A09:['bow',1,2,-55], A10:['mount',1], A11:['dual',-1,-57], A12:['mount',-1],
 A13:['staff',1,31], A14:['staff',1,44], A15:['staff',-1,29], A16:['pole',1,83],
 A17:['staff',1,32], A18:['device',1,-28], A19:['device',-1,-11], A20:['staff',-1,48],
 M01:['shield',1,0,-46], M02:['shield',-1], M03:['shield',1,0,-60], M04:['fist',-1],
 M05:['pole',-1,-33,21], M06:['blade',-1,-64,15,'TTSTST'], M07:['blade',1,-73,-6,'TSTSTS'],
 M08:['blade',-1,-32,-32,'SSSTTS'], M09:['hammer',-1,-66], M10:['fist',1], M11:['blade',1,-64,-15,'TSTTST'],
 M12:['mount',-1], M13:['dual',1,-54], M14:['device',1,-20], M15:['shield',-1],
 M16:['rifle',-1,-63], M17:['fist',1], M18:['heavy',1,-46], M19:['mount',1], M20:['dual',1,-44]
};
const {sin,PI}=Math,D=PI/180,clamp=t=>Math.max(0,Math.min(1,t)),smooth=t=>clamp(t)**2*(3-2*clamp(t));
// Five scans have fused upper limbs. Keep both arms in their authored pose.
const fused=new Set(['U07','U10','U11','U12','U14']);
export function joinedArms(id){return fused.has(id)}
export function fitting(id,i){
 const [family,side,pitch=0,yaw=0,sequence]=fittings[id];
 const change=['dual','twin','fist'].includes(family)&&i%2;
 const hand=change?-side:side;
 const thrust=family==='pole'||sequence?.[i]==='T';
 const cut=sequence?.[i]==='S'||family==='claw';
 return {family,hand,pitch,yaw:change?-yaw:yaw,thrust,cut};
}
// Only the basic attack and overwatch use the contact grip. Keep the
// scanned prop and its original hand for skills, walking and deployment.
const grips={
 U16:'hammer',U18:'fist',U19:'hammer',U20:'fist',
 B12:'fist',B14:'fist',B15:'club',B16:'club',B17:'fist',B20:'claw',
 A11:'twin',A18:'fist',
 M14:'hammer',M16:'shield',M18:'fist',M19:'tool',M20:'fist'
};
export function attackFitting(id,i,range=basicRange(id)){
 const cfg=fitting(id,i),shot=range>1;
 if(!shot&&grips[id]){
   cfg.family=grips[id];
   if(id==='B12')cfg.hand=-1;
   cfg.cut=['claw','twin','club'].includes(cfg.family);
   cfg.thrust=cfg.family==='tool';
   if(cfg.family==='club')cfg.pitch=74;
   if(cfg.thrust)cfg.pitch=-78;
 }
 const {family,thrust,cut}=cfg;
 let kind;
 if(!shot)kind=family==='shield'||family==='pole'?family:thrust?'thrust':cut?'sweep':family==='hammer'?'slam':'close';
 else if(family==='bow')kind='bow';
 else if(family==='staff'||id==='A19')kind='spell';
 else if(range===3)kind='aim';
 else kind=family==='mount'?'lob':'shot';
 return {...cfg,range,shot,kind};
}
const labels={
 slam:['drop','low-crush','high-crush','overhead','side-fall','short-drop'],
 spell:['gather','weave','raise','release','fan','fold'],
 bow:['draw','low-draw','rise','full-draw','lean','tight-draw'],
 aim:['line','kneel','track','steady','bank','tuck'],
 lob:['arc','anchor','loft','press','veer','dip'],
 shield:['set-push','low-shove','step-press','check-drive','flare','wedge'],
 pole:['probe','low-lunge','high-line','long-step','wide-line','short-step'],
 shot:['settle','low-brace','snap-back','stepped','tilt','close-brace'],
 sweep:['cross','reverse','rising','overhand','wide','inside'],
 thrust:['point','low-point','riposte','deep-point','outside','short-point'],
 close:['drive','return','lift','drop','hook','tuck']
};
// Even and odd slots stay interleaved for alternating grips. Every six
// contacts visit all six poses. Rotate by two for the next pass, so each pose
// sees all three weight transfers in 18 hits. Change the order on each new
// phrase without reading render history or consuming the simulation RNG.
const phrases=[
 [0,3,4,1,2,5],[2,1,0,5,4,3],[4,5,0,3,2,1],
 [0,5,2,1,4,3],[4,3,2,5,0,1],[2,3,0,1,4,5]
];
export function attackPose(id,deployment,take){
 // Adjacent roster slots often deploy together. Keep their opening hands
 // staggered even when both the unit number and deployment increment.
 const seed=deployment==null?0:deployment*7+Number(id.slice(1))*8+id.charCodeAt(0);
 const phrase=phrases[(Math.floor(take/18)+Math.floor(seed/6))%phrases.length];
 return (phrase[take%6]+seed+2*Math.floor(take/6))%6;
}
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
 ]
};
// Fold the actual miniature. Joint positions are relative to the rest rig,
// never to the preceding frame. Knees, trunk, shoulders and wrists unlatch
// on offset beats. Gear stays skinned to the same hand throughout.
export const stowedTips={
 M05:[-.167,-.232,.332],M06:[-.080,-.262,.199],M07:[-.032,-.443,-.105],
 M08:[.178,-.232,.320],M11:[.004,-.447,-.009]
};
function foldEntry(id,age,plan,v){
 const ramp=(a,b)=>smooth((age-a)/(b-a)),beat=(a,b,c)=>ramp(a,b)*(1-ramp(b,c));
 const {family,hand}=v,shield=family==='shield',long=family==='blade'||family==='pole'||family==='hammer';
 const tuck=1-ramp(.475,.81),lock=beat(.38,.434,.547),open=beat(.48,.735,.95);
 const trunk=1-ramp(.556,.913),rise=beat(.755,.95,1.14),turn=(1-ramp(0,.404))*54;
 const chin=1-ramp(.68,.91),lead=hand*(shield?1:-1);
 const pose=plan.offsets={};
 plan.weight=0;plan.shift=[lead*.022*open,-.104*tuck+.031*open];
 plan.phase=age<.38?'folded':age<.49?'compress':age<.73?'extend':age<.99?'unfold':'lock';
 pose.pelvis=[-7*tuck+3*lock,turn+lead*11*open,lead*3*open];
 pose.chest=[65*trunk+7*lock-10*rise,hand*9*open,0];
 pose.head=[25*chin-18*open+5*rise,-lead*8*open,0];
 for(const s of [-1,1]){
   const l=s>0?'left_':'right_',main=s===hand,offset=s===lead?0:.055;
   const leg=1-ramp(.458+offset,.816+offset),step=beat(.526+offset,.68+offset,.91+offset);
   const elbowDelay=main?.052:0,arm=1-ramp(.559+elbowDelay,.862+elbowDelay);
   const flick=beat(.595+elbowDelay,.792+elbowDelay,1.12+elbowDelay);
   const fist=1-ramp(.697+elbowDelay,.966+elbowDelay);
   const hip=-105*leg-7*lock+(s===lead?-12:13)*step;
   const knee=151*leg+6*lock+9*step;
   pose[l+'thigh']=[hip,-s*(4*leg+11*step),s*(-5*leg+8*step)];
   pose[l+'shin']=[knee,0,0];
   pose[l+'foot']=[-hip-knee-4*leg,0,-s*(-5*leg+8*step)];
   pose[l+'upper_arm']=[-41*arm-18*flick,-s*7*arm,s*(8*arm+(main?49:36)*flick)];
   pose[l+'forearm']=[-(main&&shield?70:103)*arm-28*flick,-s*27*arm,-s*9*arm];
   pose[l+'hand']=[(main&&long?55:21)*fist+7*flick,s*(main&&long?48:11)*fist,s*8*flick];
 }
 Object.assign(v,{fold:tuck,chin,tip:stowedTips[id],rack:1-ramp(.66,.976),armFold:1-ramp(.56,.86),e:0,drive:0,kick:0});
}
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

export function fitMotion(id,plan,motion,t,now,entry,variant,range,approach){
 const prep=plan.phase==='windup',attack=prep||['critical','attack'].includes(plan.name);
 const skill=!!motion.skillId&&['skill','cast','dodge'].includes(plan.name),deploy=plan.name==='deploy';
 const walk=plan.name==='walk';
 if(!attack&&!skill&&!walk&&!deploy)return;
 const i=attack?variant:walk?(motion.stride??Math.floor(now/.60))%4:0;
 // The accents change each tile, but a carried prop stays in the same hand.
 const cfg=attack?attackFitting(id,i,range):fitting(id,walk?0:i);
 const {family,hand,cut,kind}=cfg;
 const shot=attack?cfg.shot:['rifle','heavy','dual','bow','mount','device'].includes(family);
 const v=plan.delivery={...cfg,i:walk?0:i,t,attack,prep,skill,deploy,walk,shot};
 // Keep the individual effort, posture and foot lead authored in stageBody.
 if(attack){
   plan.variant=family+'-'+labels[kind][i];plan.variantIndex=i;
   plan.weight=0;plan.linked=null;
   const e=prep?smooth(t*2.3):1-smooth((t-.38)/.62);
   // The last two stances open wide into a side lean or compress and
   // rebound. The actor's approach only colours the pose inside the beat.
   const start=[.49,.61,.34,.67,.55,.25][i],stop=[.125,.27,.088,.31,.21,.075][i];
   // Long aiming settles early. A caster gathers until late in the windup
   // and opens the free hand on contact, without a mechanical recoil.
   const spell=kind==='spell',aim=kind==='aim',draw=kind==='bow';
   const gather=aim?start*.52:spell?.64:start;
   const drive=prep?smooth((t-gather)/(1-gather)):1-smooth((t-stop)/[.48,.44,.46,.59,.61,.35][i]);
   const kick=prep||spell?0:sin(PI*clamp(t/[.39,.55,.34,.64,.58,.30][i]));
   const release=prep?0:smooth(t/.24);
   const strong=plan.name==='critical'?1.15:1;
   const load=[.87,1.23,.73,1.08,.96,1.19][i]*strong;
   const open=i===4,compact=i===5;
   const approachLean=approach==='arrival'?7:approach==='volley'?-3:approach==='opening'?-5:approach==='finish'?6:0;
   const bank=open?-.039:compact?.026:0;
   const k=(shot?14:11)*e*load+drive*(shot?1:6),lead=hand*(shot?-1:1);
   const turn=(spell?hand*(28-36*drive):draw?hand*(19+14*drive):shot?hand*(aim?12:16):cut?hand*(i%2?-1:1)*(17-34*drive):hand*(9-25*drive))
     +hand*(open?14-8*drive:compact?-11:0);
   const roll=hand*[-4,8,3,-7,-14,11][i]*e;
   const lean=(spell?8*drive-7*(e-drive):shot?10*e-(draw?2:aim?5:8)*kick:12*drive-6*(e-drive))*load
     +(approachLean+(open?-4:compact?6:0))*e;
   const add=(name,x,y=0,z=0)=>{
     const a=plan.offsets[name]||[0,0,0];
     plan.offsets[name]=[x+a[0]*.54,y+a[1]*.52,z+a[2]*.55];
   };
   add('pelvis',lean*.27,turn*e*.33,roll*.27);
   add('chest',lean*.73,turn*e*.67,roll*.73);
   add('head',-lean*.69+(shot?6*e:0),-turn*e*.84,-roll*.7);
   for(const s of [-1,1]){
     const l=s>0?'left_':'right_',bend=k*(s===lead?1:.64);
     const step=s*lead*([8,11,6,14,9,4][i]*e+drive*4);
     add(l+'thigh',-bend-step,-s*5*e,s*e*4);
     add(l+'shin',bend*1.77);
     add(l+'foot',step-.77*bend,0,-s*e*4);
   }
   plan.shift[0]=plan.shift[0]*.54+lead*(.013*load+bank)*e;
   plan.shift[1]=plan.shift[1]*.47+(shot?-.027*kick:.061*drive*load);
   Object.assign(v,{e,drive,kick,release,approach});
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
   if(id[0]==='M')return foldEntry(id,now-(entry??now),plan,v);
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
   const drive=!aim?.11:casting?smooth((t-.57)/.43):1-smooth((t-.16)/.62);
   const kick=aim&&!casting?sin(PI*clamp(t/.52)):0;
   const release=casting?smooth(t*2):1-smooth((t-.32)/.65);
   Object.assign(v,{e:release*(aim?.96:.94),drive,kick,aim});
 }
}

// Joint targets are in the actor's local frame. The pole vector keeps the
// elbow below the shoulder while both wrists share a prop alignment.
function solve(T,r,side,point,pitch,yaw,roll,weight,cross=0){
 const prefix=side>0?'left_':'right_',bone=k=>r.nodes.get(prefix+k);
 const a=bone('upper_arm'),b=bone('forearm'),c=bone('hand'),hip=r.nodes.get('pelvis'),chest=r.nodes.get('chest');
 const parent=hip.quaternion.clone().multiply(chest.quaternion);
 const arm=a.position.clone().applyQuaternion(parent).add(chest.position.clone().applyQuaternion(hip.quaternion));
 const v=new T.Vector3(...point).sub(arm),l=b.position.length(),m=c.position.length(),d=Math.min(l+m-.0001,Math.max(Math.abs(l-m)+.001,v.length()));
 const n=v.normalize(),x=(l*l-m*m+d*d)/(2*d),h=Math.sqrt(Math.max(0,l*l-x*x));
 const pole=new T.Vector3(side*(.74+.27*cross),-1+.78*cross,-.41);
 pole.addScaledVector(n,-pole.dot(n)).normalize();
 const elbow=n.clone().multiplyScalar(x).addScaledVector(pole,h);
 const rot=(from,to)=>new T.Quaternion().setFromUnitVectors(from.clone().normalize(),to.normalize());
 const upper=rot(b.position,elbow.clone()),fore=rot(c.position,n.multiplyScalar(d).sub(elbow));
 const wrist=new T.Quaternion().setFromEuler(new T.Euler(D*pitch,D*yaw,D*roll,'YXZ'));
 a.quaternion.slerp(parent.invert().multiply(upper),weight);
 b.quaternion.slerp(upper.invert().multiply(fore),weight);
 c.quaternion.slerp(fore.invert().multiply(wrist),weight);
}

// Hold a low silhouette throughout overwatch. The 0.36s source clip ends
// once, so breathing and discrete glances follow battle time, not clip time.
export function braceGuard(id,plan,profile,now,still=false){
 const cfg=attackFitting(id,0),g=cfg.family,s=cfg.hand;
 const seed=Number(id.slice(1))+id.charCodeAt(0),wide=g==='shield'||g==='heavy'||g==='hammer';
 const lead=g==='shield'||g==='pole'?s:-s;
 const cycle=now*(2*PI/(2.37+.13*(seed%7)))+seed;
 const breath=still||id[0]==='M'?0:sin(cycle),sway=still?0:sin(.53*cycle+.5);
 const look=still?0:Math.tanh(2.3*sin(.74*cycle))*smooth(1.3*Math.abs(sin(.74*cycle)));
 const hit=plan.name==='hit',strike=plan.name==='attack'||plan.name==='critical';
 const effort=strike?plan.delivery.drive:0;
 const flinch=hit?1-smooth(plan.t/.23):0;
 const returnBeat=hit?sin(PI*clamp((plan.t-.06)/.19)):0;
 const keep=1-.40*effort,headTurn=look*(g==='shield'?10:15);
 const depth=(wide?.157:g==='pole'?.139:.147)+.004*((seed%3)-1)-.005*breath-.043*effort+.012*flinch+.009*returnBeat;
 const lean=(wide?33:cfg.shot?30:36)+profile.guard[0]*.24+breath*1.4;
 const turn=(g==='shield'?-s*17:s*19)+profile.guard[1]*.28+2*sway;
 const tilt=lead*4+profile.guard[2]*.23+1.3*sway;
 const offsets=plan.offsets;
 function base(k,x,y,z){
   const a=offsets[k]||[0,0,0],w=strike?.71*effort:flinch;
   offsets[k]=[x*keep+a[0]*w,y*keep+a[1]*w,z*keep+a[2]*w];
 }
 base('pelvis',lean*.31+3*returnBeat,turn*.34,tilt*.22);
 base('chest',lean*.69,turn*.66,tilt*.78+2.5*lead*returnBeat);
 base('head',-lean*.89+1.1*breath,-turn*.88+headTurn,-tilt*.84);
 plan.weight=0;plan.linked=null;
 plan.shift=[lead*.014+.009*sway,-.053+.036*effort-.015*flinch];
 const guard={...cfg,id,lead,depth,breath,look,wide,flinch,effort};
 plan.delivery??={};
 plan.delivery.brace=guard;
 if(!strike)plan.delivery.e=0;
 if(plan.name==='guard')plan.blend=.235;
}

// Place the two soles independently from the miniature's bind pose. Different
// models already stand at different widths and have different ankle offsets.
function plantFeet(T,r,g,stepping=false){
 const hip=r.nodes.get('pelvis'),origin=r.rest.get('pelvis').p;
 hip.position.y=origin.y-g.depth;
 const inv=hip.quaternion.clone().invert();
 for(const side of [-1,1]){
   const prefix=side>0?'left_':'right_',get=k=>r.nodes.get(prefix+k);
   const a=get('thigh'),b=get('shin'),c=get('foot');
   const sole=a.position.clone().add(b.position).add(c.position);
   const front=side===g.lead;
   const x=stepping?sole.x+side*g.width:side*Math.max(g.wide?.204:.185,Math.abs(sole.x)+.035);
   const z=stepping?sole.z+(front?g.front:g.back):.32*sole.z-.043+side*g.lead*(g.wide?.099:.112);
   const y=stepping&&front?sole.y+g.lift:sole.y;
   const pivot=stepping?(g.pivot||0)*(front?.42:1):0;
   const target=new T.Vector3(x,y,z-Math.sin(pivot)*x).add(origin).sub(hip.position);
   target.sub(a.position.clone().applyQuaternion(hip.quaternion));
   const l=b.position.length(),m=c.position.length(),d=Math.max(Math.abs(l-m)+.0001,Math.min(l+m-.0001,target.length()));
   const axis=target.normalize(),along=(l*l-m*m+d*d)/(2*d);
   const pole=new T.Vector3(side*(side===g.lead?.38:.66),0,1);
   pole.addScaledVector(axis,-pole.dot(axis)).normalize();
   const knee=axis.clone().multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,l*l-along*along)));
   const upper=new T.Quaternion().setFromUnitVectors(b.position.clone().normalize(),knee.clone().normalize());
   const lower=new T.Quaternion().setFromUnitVectors(c.position.clone().normalize(),axis.multiplyScalar(d).sub(knee).normalize());
   const flat=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),pivot+side*(front?.11:.26)*(stepping?g.support:1));
   const plant=stepping?smooth(g.support/.25):1;
   a.quaternion.slerp(inv.clone().multiply(upper),plant);
   b.quaternion.slerp(upper.invert().multiply(lower),plant);
   c.quaternion.slerp(lower.invert().multiply(flat),plant);
 }
}

function cover(T,r,g){
 const {family,hand:s,pitch,yaw,breath,look,flinch}=g;
 const hold=(side,x,y,z,p,a=0,b=0,w=1)=>solve(T,r,side,
   [x,y+.005*breath+.017*flinch,z-.033*flinch],p,a+look*2,b,w);
 const close=()=>hold(-s,-s*.127,.243,.236,-83,-s*18,-s*11);
 if(family==='shield'){
   hold(s,s*.062,g.id==='U01'?.215:.171,.321,pitch-4,yaw,-s*6);
   close();
 }else if(family==='pole'||family==='club'||family==='tool'){
   hold(s,s*.195,.129,.212,pitch+(pitch>0?-26:18),yaw-s*17,-s*8);
   hold(-s,-s*.063,.20,.325,-68,s*14,s*9);
 }else if(family==='rifle'||family==='heavy'){
   const y=family==='heavy'?.194:.235;
   hold(s,s*.09,y,.244,pitch-8,yaw-s*17,s*7);
   hold(-s,-s*.037,y-.015,.339,-78,-s*16,s*17);
 }else if(family==='blade'||family==='hammer'||family==='claw'||family==='twin'){
   hold(s,s*.158,.154,.294,pitch-(family==='hammer'?33:41),yaw-s*39,-s*14);
   if(family==='twin')hold(-s,-s*.185,.129,.259,pitch-28,-yaw+s*15,s*12);
   else close();
 }else if(family==='staff'||family==='bow'){
   const staff=family==='staff';
   hold(s,s*.257,staff?(g.id==='A15'||g.id==='A17'?.263:.235):.182,.256,staff?pitch*.71:8,yaw*.4,s*10);close();
 }else if(family==='device'||family==='dual'||family==='mount'){
   hold(s,s*.147,.217,.26,pitch-17,yaw-s*12,s*7);
   if(family==='dual')hold(-s,-s*.161,.201,.278,pitch-12,-yaw+s*16,-s*9);
   else close();
 }else{
   hold(s,s*.122,.255,.259,-98,-s*12,s*15);close();
 }
}

export function deliver(T,r,v,balance){
 if(!v)return;
 if(v.brace){
   plantFeet(T,r,v.brace);
   cover(T,r,v.brace);
 }else if(balance?.support>0)plantFeet(T,r,balance,true);
 if(v.fold!=null){
   if(r.id==='M01'&&v.fold>0){
     // The lip of M01’s left plate sits below the elbow at full compression.
     const chest=r.nodes.get('pelvis').quaternion.clone().multiply(r.nodes.get('chest').quaternion);
     r.nodes.get('left_upper_arm').position.add(new T.Vector3(0,.046*v.fold,0).applyQuaternion(chest.invert()));
   }
   // Recess the helm between the shoulders and slide the elbows up the
   // bracers. Retract only local joint offsets, never the complete mesh.
   const slide=(key,f)=>r.nodes.get(key).position.multiplyScalar(1-f);
   slide('head',.65*v.chin);slide('chest',.32*v.fold);
   for(const side of ['left_','right_']){
     slide(side+'forearm',.19*v.armFold);slide(side+'hand',.17*v.armFold);
     slide(side+'shin',.21*v.fold);slide(side+'foot',.29*v.fold);
     const sign=side==='left_'?1:-1;
     r.nodes.get(side+'thigh').position.x-=sign*.024*v.fold;
     r.nodes.get(side+'foot').position.x-=sign*.023*v.fold;
     if(v.tip&&sign===v.hand&&v.rack>0){
       const parent=new T.Quaternion();
       for(const key of ['pelvis','chest',side+'upper_arm',side+'forearm'])parent.multiply(r.nodes.get(key).quaternion);
       const axis=new T.Vector3(...v.tip).normalize(),back=new T.Vector3(.18*sign,.52,-.86).normalize();
       const rest=new T.Quaternion().setFromUnitVectors(axis,back);
       const wrist=r.nodes.get(side+'hand');
       wrist.quaternion.slerp(parent.invert().multiply(rest),v.rack).normalize();
     }
   }
   return;
 }
 if(v.e<=0)return;
 const {family:g,hand:s,pitch,yaw,i,t,e,drive:d,kick:k}=v;
 const h=v.attack?[.012,-.102,.091,-.029,.061,-.068][i]:0,turn=i%2?-1:1;
 const arc=v.attack&&i===4?.059:v.attack&&i===5?-.038:0;
 const cross=v.cross||0;
 const hold=(side,x,y,z,p,a=0,bank=0,w=1)=>solve(T,r,side,
   [x+side*(.028*cross+arc*(side===s?1:.55)),y+.068*cross,z],p,a,bank,clamp(e*w),cross);
 const ready=()=>hold(-s,-s*.134,.145,.173,-52,9*s,0,v.skill?.37:.91);
 // The prop follows its fitted wrist. Leave the other hand free to cue a
 // release, so two users of the same skill need not share a casting arm.
 if(v.key){
   const f=v.reach,q=v.hold,back=q-f,off=-s;
   const free=(x,y,z,p,a=0,roll=0,w=1)=>hold(off,off*x,y,z,p,off*a,off*roll,w);
   const coverItem=()=>{
     if(g==='shield')hold(s,s*.151,.154,.259,pitch+8,yaw,4*s,.94);
     else if(g==='staff')hold(s,s*.262,.222,.193,pitch*.67,yaw,s*7);
     else if(g==='mount')hold(s,s*.183,.136,.163,-44,-s*20,s*14,.64);
     else hold(s,s*.209,.151,.212,pitch-7,yaw+s*15,s*9,.77);
   };
   switch(v.key){
   case 'FB02':
     coverItem();free(.25-.13*f,.253+.105*back+.042*f,-.02+.38*f,-108+56*f,13-32*f,23*back,1.28);return;
   case 'FB01':
     if(g==='pole')hold(s,s*(.19-.095*f),.125,.093+.246*f,pitch-7-29*back,yaw,0);
     else hold(s,s*.142,.179,.128+.253*f,pitch-4,yaw+s*11,s*7);
     free(.136,.15+.045*back,.269-.142*f,-77,-10);return;
   case 'SB02':case 'FM01':
     coverItem();free(.163,.214+.09*back-.22*f,.1+.203*f,-58+26*f,15);return;
   case 'FA02':case 'FA01':
     if(g==='staff')hold(s,s*.239,.194+.138*f,.19+.085*f,pitch*.48-19*f,yaw,17*s);
     else coverItem();
     free(.215+.04*f,.046+.36*f,.242,-65-56*f,-12,27*f,1.19);return;
   case 'SU01':case 'SU02':case 'FU02':
     coverItem();free(.14+.063*back,.18+.203*back+.083*f,.084+.254*f,-98+37*f,10-36*f,-14);return;
   case 'SM01':case 'SM02':
     coverItem();free(.042+.14*f,.295-.163*f,.155+.14*f,-95+56*f,-17,21);return;
   case 'SA01':case 'SA02':
     coverItem();free(.145+.096*back,.167+.112*f,.328-.218*f,-64-36*f,-27,38*f);return;
   case 'C09':
     if(g==='shield'||g==='staff')coverItem();
     else hold(s,s*.206,.093,.128,pitch+11,yaw+21*s,s*19,.71);
     free(.201,.093+.108*back,.161-.15*f,-42,32,14,.55);return;
   case 'C05':case 'C07':case 'C08':
     coverItem();
     if(v.key==='C05')free(.14+.118*back,.153+.085*back,.144+.159*f,-59-16*back,-18+19*f,27);
     if(v.key==='C07')free(.051+.177*f,.176+.081*f,.214,-78-14*f,-19,39*f);
     if(v.key==='C08')free(.155,.157+.243*f,.151,-52-62*f,11,-8);
     return;
   }
 }

 const tuck=v.deploy||v.walk||v.skill&&!v.aim;
 if(v.kind==='spell'){
   const rise=1-d,open=v.release;
   if(g==='staff'){
     hold(s,s*(.232-.081*d),.176+h*.57+.092*rise,.128+.158*d,
       pitch*d-9*rise+7*open,yaw-8*s*d,turn*7);
     hold(-s,-s*(.068+.175*d),.245+h*.42-.088*d,.158+.14*d,
       -93+39*d,s*(22-33*d),s*(17-33*open));
   }else{
     // A19 channels through the palm, with a delayed secondary wrist.
     hold(s,s*(.224-.124*d),.291+h*.61-.061*d,.133+.22*d,-91+39*d,-s*15,turn*12);
     hold(-s,-s*(.157+.055*open),.155+.086*rise,.18+.077*open,-65,-s*16,-s*18);
   }
 }else if(v.kind==='bow'){
   // The drawing hand travels back during preparation, then clears the
   // string. Keep the bow arm extended through the release.
   hold(s,s*.088,.221+h*.73,.248+.098*d,pitch+5*v.release,yaw,turn*8);
   hold(-s,-s*(.062+.09*d+.064*v.release),.244+h*.73,
     .26-.224*d-.062*v.release,-73,24*s,12*s);
 }else if(v.attack&&g==='mount'){
   const loft=v.kind==='lob',brace=loft?.033:.065;
   hold(s,s*.178,.188+h*.54+brace+.052*d,.142+.107*d-.054*k,-48-17*d,-s*12,s*12,.85);
   hold(-s,-s*.12,.145+.032*d,.157+.062*d,-66,-s*17,-s*9);
 }else if(g==='rifle'||g==='heavy'||g==='dual'||g==='device'){
   const low=tuck?.105:0,y=.251+h*.64-low+(g==='heavy'?-.065:g==='device'?-.023:0);
   const aim=v.kind==='aim',gun=g==='dual'||g==='device'||v.attack&&r.id==='U17';
   const reach=.197+(aim?.024:.046)*d-(aim?.032:.056)*k;
   hold(s,s*(gun?.14:.072),y,reach+(gun?.118:0),pitch-8*k+low*210,yaw,turn*(i+1)*1.75);
   if(gun){
     if(g==='dual')hold(-s,-s*.17,y-.053,reach-.021,pitch+14+k*5,-yaw,s*7);
     else ready();
   }else hold(-s,-s*.008,y-.046,reach+.102,-76,-21*s,s*22,v.skill&&!v.aim?.52:1);
 }else if(g==='shield'){
   const pivot=v.attack?[0,.065,-.043,.04,.011,.015][i]:0;
   hold(s,s*(.17-.097*d+pivot),.065+h+.053*d,.157+.215*d,pitch+3-6*d-46*h,yaw+3*turn,turn*4);
   if(v.attack)hold(-s,-s*(.138+.092*d),.136-h*.7,.187-.122*d,-49+27*d,14*s,5*s);
   else ready();
 }else if(v.thrust){
   const high=pitch>0,base=high?.079:.053;
   hold(s,s*(.234-.116*d),base+h*.78+.036*d,.091+.283*d,pitch+(high?-1:1)*(tuck?48:18*(1-d))+h*56,yaw-6*s*d,0);
   if(v.skill&&!v.aim||!high)ready();
   else hold(-s,-s*.03,base+h*.67+.019,.197+.136*d,-76,-24*s,12*s,.83);
 }else if(v.cut||g==='hammer'){
   const wind=1-d,follow=v.prep?0:smooth((t-.01)/.37),lift=g==='hammer'||i===3;
   const sweep=g==='twin'?1:turn;
   const across=lift?.06+arc*(wind-follow)*2:sweep*(.229*wind-.201*follow);
   const raise=lift?.26-arc:i===2?-.172:i===1?.055:i===4?.204:i===5?-.096:.143;
   hold(s,s*(.098+across),.115+raise*(wind-follow*.7)+(.04+h*.69)*d,.17+.165*d,pitch-raise*198*(wind-follow*.63),yaw+s*sweep*(48*wind-37*follow),s*8*sweep);
   if(g==='twin')hold(-s,-s*(.166+.10*d),.15-.12*d+.092*follow,.083+.17*wind,pitch+29-29*follow,-yaw-17*s,-21*s);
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
