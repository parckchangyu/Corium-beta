import {hitSpan} from './impact-art.js?rev=7bf57e0faff23a0a37768008b6607f2c919a7e7e';

// Performance direction for the signed 15-joint miniatures. Values are authored,
// never assigned by ID order. Local +Z is forward, -X is the right side.
// Gesture, lead, lateral sweep, vertical arc, supporting knee load, accent time,
// afterswing, highlight. Geometry and reach have no gameplay meaning.
const scores={
 U01:['wall','L',-18,  4,24,.37,.74,0x79dfff],
 U02:['wall','L', 35, 12,17,.44,.58,0x98f8e6],
 U03:['cut', 'R', 52,-24,16,.28,.87,0xffbc87],
 U04:['snap','R', 15,  7,12,.22,.61,0x76cbff],
 U05:['punch','R',34,  8,22,.21,.95,0xffc27d],
 U06:['cut', 'L',-63, 29,14,.18,1.1,0x73fff7],
 U07:['drop','R', 12,-68,31,.42,1.2,0xffab54],
 U08:['drive','R',-9, 13,23,.32,.82,0x83caff],
 U09:['sight','R', 4,  3,18,.49,.51,0xc6f9ff],
 U10:['brace','R', 9, -7,25,.35,.95,0xffb04a],
 U11:['lob', 'L',-19, 48,28,.46,1.1,0xffce8b],
 U12:['sight','R',-6, 11,21,.31,1.2,0x77acff],
 U13:['scan','L',-24, 13, 9,.35,.41,0x84f4ff],
 U14:['brace','L',-15,18,24,.42,1.06,0x97a1ff],
 U15:['scan','L',-41, -6,11,.24,.68,0xff8d82],
 U16:['drop', 'L',-21,  4,14,.27,.72,0x5ff5d2],
 U17:['snap', 'L',-19, 24,16,.45,.63,0x80ffc7],
 U18:['punch','L',-30, 16,18,.26,.83,0x88e6ff],
 U19:['drop', 'L', 16,-24,15,.38,.77,0xffcf77],
 U20:['punch','L',-34,  8,10,.17,.54,0xa4caff],
 B01:['hook','L',-43,-12,26,.43,1.16,0xff973a],
 B02:['drive','L',-25, 11,20,.24,.99,0xff7245],
 B03:['drive','R',16, 20,24,.45,1.22,0xffa13f],
 B04:['lift','R', 25, 25,18,.36,1.15,0xffcb4c],
 B05:['punch','L',-14,-9,25,.32,1.12,0xff632a],
 B06:['cut', 'R', 67, 16,16,.16,1.03,0xff9655],
 B07:['drive','L',-18,-24,30,.38,.96,0xffcb6e],
 B08:['punch','R',27, 23,19,.18,.94,0xff782c],
 B09:['sight','R',13, -3,21,.47,.64,0xffcc89],
 B10:['snap','R', 26, 12,17,.22,.95,0xff9137],
 B11:['lob', 'R',  7, 58,30,.48,1.24,0xff622c],
 B12:['punch','R',26, -9,15,.25,.91,0xc5a2ff],
 B13:['hook','L',-52, 16,23,.39,1.05,0xffbd65],
 B14:['punch','R', 43, 31,11,.21,.72,0xff8f55],
 B15:['cut',  'L',-30,-16,13,.25,.57,0xffd140],
 B16:['cut',  'L',-37, 13,12,.19,.77,0xff924f],
 B17:['punch','R', 26, 12,19,.51,.68,0xffc276],
 B18:['snap', 'R', 22,  6,17,.29,.96,0xff5c36],
 B19:['scan','R', 41,  5,12,.23,.66,0xffb24e],
 B20:['hook', 'L',-21, 30,21,.31,1.13,0xff7f42],
 A01:['wall','R', 13, -4,29,.49,.76,0x66ffc0],
 A02:['cut', 'R', 44, 27,18,.31,.74,0xbefca5],
 A03:['lift','L',-27, 22,14,.52,.69,0xf5db8c],
 A04:['drop','R', 35,-54,27,.38,1.13,0x72f3ab],
 A05:['cut', 'R', 72,-13,13,.19,1.18,0x96ffcf],
 A06:['drive','L',-20,21,17,.29,.97,0xe8ff84],
 A07:['punch','R',23,-15,21,.34,1.09,0x78ffad],
 A08:['cut', 'L',-57, 37,23,.41,1.25,0xc6fe89],
 A09:['draw','L',-24,  7,15,.48,.87,0xe4ff9b],
 A10:['lob', 'R', 15, 38,26,.43,1.17,0x89ffb6],
 A11:['cut', 'R', 56,  3,11,.23,.96,0xffd978],
 A12:['sight','L',-11, 6,13,.43,.61,0x63fce5],
 A13:['hook','L',-49,-19,19,.35,1.01,0xb4ff75],
 A14:['scan','L',-34, 18,11,.31,.72,0x93ffe0],
 A15:['lift','R', 21, 28,22,.50,.82,0xffdc83],
 A16:['cut', 'L',-42, 22,14,.26,.95,0x6cf3c3],
 A17:['lift','L',-33, 26,15,.46,.82,0xa3ff9a],
 A18:['punch','R', 37,  9,20,.41,.93,0xbafacb],
 A19:['scan','R', 44, 11,10,.34,.52,0xffee93],
 A20:['lift','R', 46, 37,16,.39,1.06,0xa8ff79],
 M01:['wall','L',-28, -7,25,.42,.83,0xffdc79],
 M02:['lift','R', 18, 33,19,.39,.75,0xffca59],
 M03:['wall','R', 16,-15,32,.51,1.12,0xffebae],
 M04:['wall','R', 32,  8,15,.24,.89,0xffcd64],
 M05:['drive','R', 7, -8,26,.30,1.12,0xffb242],
 M06:['cut', 'R', 54,-31,14,.23,1.05,0xffdb85],
 M07:['drive','L',-16, 7,22,.32,.91,0xffd98e],
 M08:['cut', 'R', 61, 21,15,.29,1.14,0xffbc52],
 M09:['drop','R', 21,-63,30,.46,1.17,0xffb73d],
 M10:['punch','R',29, 14,24,.23,1.17,0xffcd53],
 M11:['cut', 'L',-48, 13,12,.15,.94,0xffe193],
 M12:['sight','R', 8,  9,17,.44,.71,0xffd787],
 M13:['brace','R',16,  8,19,.26,.84,0xffba48],
 M14:['drop', 'R', 25,-11,17,.43,.67,0xffed9f],
 M15:['wall','R', 36,  2,26,.40,.91,0xffca78],
 M16:['wall', 'R', 23,  9,14,.32,.68,0xffb953],
 M17:['hook','R', 44,-15,24,.33,1.02,0xffad4c],
 M18:['punch','R', 32, 17,15,.31,.76,0xffde91],
 M19:['drive','R', 13, 26,18,.48,.73,0xffeeac],
 M20:['punch','R', 21, -6,12,.25,.59,0xffc468]
};
export const PERFORMANCE=Object.freeze(Object.fromEntries(Object.entries(scores).map(([id,[style,hand,arc,rise,load,peak,carry,tint]])=>
 [id,Object.freeze({style,hand,arc,rise,load,peak,carry,tint})])));

// Key poses. Columns: pelvis travel (cm), body pitch, axial turn, roll,
// lead shoulder, elbow, trailing shoulder, wrist, lead leg. A new strike
// can interrupt the tail without ever generating an extra damage cue.
// Coupled shoulder / elbow / wrist curves for long silhouettes. Their
// orientation in the source sculpt varies even within one action family.
// Three poses in degrees: anticipation, contact, follow-through.
const carryAngles={
 U09:['right',[-55,-22,-14],[-46,-16,-12],[-39,-19,-10]],
 U10:['right',[-41,-21,-13],[-34,-19,-11],[-25,-19,-9]],
 U12:['right',[-45,-19,-11],[-40,-13,-9],[-33,-14,-7]],
 B09:['right',[-39,-29,-14],[-35,-25,-15],[-28,-23,-12]],
 U07:['right',[-84,-46,-11],[-68,-28,-8],[-27,-12, 3]],
 M09:['right',[-85,-38,-13],[-64,-27,-6],[-29,-8, 9]],
 M06:['right',[-55,-48,-15],[-69,-33,-9],[-41,-27,7]],
 M08:['right',[-51,-48,-21],[-61,-27,-5],[-36,-11,18]],
 M05:['right',[-29,-32,-7],[-64,-22,-11],[-38,-20,-3]],
 A08:['left', [-14,-30,48],[-37,-24,103],[-26,-13,70]],
 A06:['left', [-10,-23,25],[-38,-20,109],[-36,-9,78]],
 U08:['right',[-12,-18,32],[-40,-16,104],[-28,-7,74]],
 B03:['right',[-15,-34,51],[-29,-20,94],[-21,-15,69]]
};
const gestures={
 wall: [[-3,  7,-12, 3,-10,-22, -7,  2, 4],[ 8, 10,  8,-3,-21,  7,  9,-5,14],[ 3, 6,  1, 0, -4,-15,-2, 4, 8]],
 punch:[[-5, -5,-20, 6, 17,-32,-15,  4,-4],[10,  9, 19,-4,-32, 12, 18,-9,16],[ 5, 4, 24,-7,-15, -6, 8, 7, 9]],
 cut:  [[-4, -6,-28,-6, -6,-24,-17, 13,-4],[ 7,  6, 13, 5,-20,  5, 17,-9,11],[ 4, 8, 31, 7,  4,  6, 7,-8, 7]],
 drop: [[-6,-14,-11,-4,-46,-26,-21, -8,-7],[ 8, 15,  8, 4,-12, 10, 10, 8,15],[ 5,17, 14, 6,  9,  4, 6, 5,10]],
 drive:[[-6,  3,-17, 4, 16,-22,-20,  8,-7],[11, 11,  6,-6,-25,  8, 15,-4,18],[ 7, 6, 12,-3,-12,  1, 9, 1,10]],
 hook: [[-2,  5,-19, 6,  7, -9, -6,  1,-3],[ 6,  9,  7,-8,-26, -1, 15, 3,14],[-6,-7, 27,-7,  8,-29,-2,-9,-6]],
 sight:[[ 2,  5, -8, 3,-33,-19,-23, -4, 6],[ 0,  2, -6, 3,-27,-15,-19, 0, 4],[-4,-3, -4, 1,-20,-11,-9, 2, 3]],
 snap: [[-2,  3,-14, 6,-18,-28, -9, -6, 7],[ 3,  0, 12,-3,-30, -7,  5,-4, 9],[-2,-7, 17,-5,-21,-18, 3, 6, 5]],
 brace:[[ 3,  9, -7, 2,-20,-23,-22,  0, 8],[ 0,  4,  1, 0,-23,-12,-20, 3,10],[-5,-5,  6,-3,-16,-18,-9, 4, 5]],
 lob:  [[-4, -8,-18, 5, 11,-28,-18, -5,-3],[ 4, -6, 12,-7,-28,-17,  5, 3, 8],[ 5,10, 21,-8,-10, -5,11, 7,12]],
 draw: [[ 2,  3,-27, 3,-16,-38,-31, -4, 4],[ 1, -4, -7,-3,  9,-15,-24, 6, 6],[-3,-7,  5,-4, 12, -4,-9, 9, 1]],
 scan: [[-1,  4,-14, 2, -6,-30,-11,  5, 4],[ 2,  1,  8,-3,-21,-12, -6,-5, 7],[ 0,-2, 16,-1, -7,-11, 0,-3, 4]],
 lift: [[-3, 11,-13, 5,  8,-24,  4, -8,-3],[ 2, -7,  8,-5,-28,-11,-21, 6, 6],[ 1,-9, 15,-3,-21, -5,-9,10, 3]]
};
const clamp=t=>Math.min(1,Math.max(0,t));
const ease=t=>{t=clamp(t);return t*t*(3-2*t)};
const mix=(a,b,t)=>a+(b-a)*t;
const pulse=t=>Math.sin(Math.PI*clamp(t));
const curve=(v,k)=>v.map(n=>n*k);
const zero=Array(9).fill(0);
function between(a,b,t){return a.map((v,i)=>mix(v,b[i],ease(t)))}
export function stageBody(id,c,plan,t,critical){
 const score=PERFORMANCE[id];if(!score)return;
 const {style,hand,arc,rise,load,peak,carry}=score;
 const {offsets:o,phase,variantIndex:idx}=plan;
 const add=(k,x,y=0,z=0)=>{const a=o[k]??[0,0,0];o[k]=[a[0]+x,a[1]+y,a[2]+z]};
 const side=hand==='R'?1:-1,tilt=arc/65,lead=side>0?'right':'left',back=side>0?'left':'right';
 const strength=c.arms[side>0?0:1],other=c.arms[side>0?1:0];
 const legs=(knee,step,bank)=>{
   for(const [leg,s] of [[lead,1],[back,-1]]){
     const bend=knee*(s>0?1:.68);
     add(leg+'_thigh',-bend-step*s,0,bank);
     add(leg+'_shin',bend*1.78);
     add(leg+'_foot',-.78*bend+step*s,0,-bank);
   }
 };
 const cycle=Math.PI*2*t;
 if(phase==='windup'||plan.name==='attack'||plan.name==='critical'){
   const [wind,hit,follow]=gestures[style],prep=phase==='windup',flip=idx===1?-1:1;
   const turn=side*flip,heavy=critical?1.16:idx===2?1.06:1;
   // Tension peaks before contact. The torso leads the wrist on the way in,
   // then the wrist follows through while the body catches its weight.
   const key=u=>{
     if(prep)return u<.67?between(zero,wind,u/.67):between(wind,hit,.70*((u-.67)/.33)**2);
     const hold=critical?.11:.045;
     if(u<hold)return hit;
     if(u<peak)return between(hit,curve(follow,carry),(u-hold)/(peak-hold));
     const reset=peak+(1-peak)*.64;
     const catchPose=curve(wind,.13*carry);
     return u<reset?between(curve(follow,carry),catchPose,(u-peak)/(reset-peak)):between(catchPose,zero,(u-reset)/(1-reset));
   };
   const [travel,pitch,yaw,roll,shoulder,elbow,opposite,wrist,step]=key(t);
   const envelope=prep?ease(t*1.7):1-ease(t),loadBeat=prep?ease(t*2.1)*(1-.52*ease((t-.64)/.36)):1-ease(t/.85);
   const drive=pulse((t-.02)/.66),brake=prep?0:pulse((t-.26)/.60);
   const sway=tilt*flip*envelope;
   plan.shift=[.031*sway*heavy,travel*.011*heavy];
   add('pelvis',pitch*.27,yaw*.31*turn,roll*.25*turn);
   add('chest',pitch*.69*heavy-rise*.085*envelope,yaw*.72*turn+6*sway,roll*.68*turn);
   add('head',-pitch*.48+brake*2+(style==='sight'?7*envelope:0),-yaw*.52*turn-4*sway,-roll*.52*turn);
   add(lead+'_upper_arm',shoulder*strength,turn*strength*yaw*.43,strength*(9*sway+roll*turn));
   add(lead+'_forearm',strength*elbow,0,turn*strength*wrist*.48);
   add(lead+'_hand',strength*key(t-.06*drive)[7],strength*turn*4*drive);
   add(back+'_upper_arm',other*opposite,-turn*other*6*drive,-4*other*sway);
   add(back+'_forearm',other*(-10*envelope-7*brake));
   const linked=carryAngles[id];
   if(linked){
     const [limb,raised,contact,follow]=linked,entry=id==='U09'||id==='U12'?.58:.79;
     const pose=prep?(t<entry?between(zero,raised,t/entry):between(raised,contact,.52*(t-entry)/(1-entry))):t<=peak?between(contact,follow,(t-.075)/(peak-.075)):between(follow,zero,(t-peak)/(1-peak));
     const amount=prep?ease(t/.28):1-ease((t-peak)/(1-peak));
     plan.linked={limb,pose,amount};
   }else{
     const driveAngle={cut:-29,punch:-31,hook:-24,drive:-25,wall:-18,snap:-31,brace:-22,scan:-19,lift:-14,lob:-17,draw:-11}[style]||0;
     const extension=prep?ease(t)*.44:1-ease((t-.12)/.65);
     add(lead+'_upper_arm',driveAngle*extension*strength);
     add(lead+'_forearm',-11*extension*strength);
   }
   legs(load*(loadBeat*.71+brake*.31),step*.95,-sway*4);
 }else if(phase==='idle'){
   const amt=.26+.07*Math.sin(cycle+peak*6);
   add('chest',amt*load*.19,amt*arc*.22,-amt*rise*.10);
   add('head',-amt*load*.17,-amt*arc*.15,amt*rise*.08);
   add(lead+'_forearm',-amt*strength*(16+load*.4));add(back+'_forearm',-amt*other*14);
   legs(load*amt*.4,amt*carry*6,tilt*amt*3);
 }else if(['deploy','retreat','heal','death'].includes(phase)){
   const landing=phase==='deploy',exit=phase==='retreat',fall=phase==='death';
   const k=landing?pulse((t-.14)/.61):fall?pulse(t/.70):pulse(t);
   const lean=exit?1:fall?-1:landing?1:-.6;
   add('chest',k*lean*load*.36,k*arc*.18,k*rise*.12);
   add('head',-k*lean*4,-k*arc*.12);
   add(lead+'_forearm',-k*strength*(11+load*.5));add(back+'_upper_arm',-k*other*14);
   legs(k*load*(landing?.74:.34),k*lean*5,-tilt*k*3);
   plan.shift=[tilt*.031*k,lean*k*.048*carry];
 }
}

// The approved meshes are single, UV-split surfaces. In some authored rigs a
// rectangular hand mask also catches the outer edge of a boot. Work on the
// decoded skin attributes once at load, before SkeletonUtils clones the model.
// Follow triangle islands below the belt; never diffuse across empty space.
export function isolateFootWeights(geometry,id){
 const {position:p,skinWeight:w,skinIndex:j}=geometry.attributes;
 const index=geometry.index?.array;
 if(!index||!p||!j||!w)return 0;
 const n=p.count,map=new Map(),parent=new Int32Array(n),height=new Float32Array(n);
 const root=a=>{while(parent[a]!==a){parent[a]=parent[parent[a]];a=parent[a]}return a};
 const link=(a,b)=>{const x=root(a),y=root(b);if(x!==y)parent[x]=y};
 for(let i=0;i<n;i++){
   height[i]=p.getY(i);
   const key=Math.round(p.getX(i)*1e5)+262144*(Math.round(height[i]*1e5)+262144*Math.round(p.getZ(i)*1e5));
   if(!map.has(key))map.set(key,i);
   parent[i]=map.get(key);
 }
 const part=new Int8Array(n),sole=new Uint8Array(n),mixed=new Uint8Array(n);
 // Check the boot before its triangles join a low cloak. The next cut
 // separates long implements from greaves. Preserve that choice above it.
 for(const top of [.125,.32,.425,.535]){
   for(let k=0;k<index.length;k+=3){
     const a=index[k],b=index[k+1],c=index[k+2];
     if(height[a]<top&&height[b]<top)link(a,b);
     if(height[b]<top&&height[c]<top)link(b,c);
     if(height[a]<top&&height[c]<top)link(a,c);
   }
   const counts=new Uint32Array(n),arms=new Float32Array(n),ground=new Uint32Array(n);
   const feet=top<=.32?new Uint32Array(n):null,hipLeak=top===.125?new Uint8Array(n):null;
   for(let i=0;i<n;i++)if(height[i]<top){
     const r=root(i);counts[r]++;
     if(height[i]<.09&&Math.abs(p.getX(i))<.17)ground[r]++;
     for(let k=i*4;k<i*4+4;k++){
       const bone=j.array[k],weight=w.array[k];
       if(bone>=3&&bone<=8)arms[r]+=weight;
       if(height[i]<.03){
         if(feet&&(bone===11||bone===14)&&weight>.85)feet[r]++;
         if(hipLeak&&bone===0&&weight>.02)hipLeak[r]=1;
       }
     }
   }
   for(let i=0;i<n;i++)if(height[i]<top&&!part[i]){
     const r=root(i),fraction=arms[r]/counts[r];
     if(hipLeak){
       if(hipLeak[r]&&feet[r]>=15&&ground[r]>15)sole[i]=1;
       continue;
     }
     if(counts[r]>=12&&fraction>.62)part[i]=1;
     else if(ground[r]>15&&fraction<.25)part[i]=-1;
     // A hand mask can cover most of one boot (U15). Remember the
     // ambiguous island, giving the higher cuts a chance to resolve it.
     else if(feet&&ground[r]>15&&feet[r]>=15)mixed[i]=1;
   }
 }
 let edits=0;
 for(let i=0;i<n;i++){
   if(part[i]===1)continue;
   const calf=part[i]===0&&mixed[i],legIsland=part[i]===-1||calf;
   if(!legIsland&&!sole[i])continue;
   const y=height[i],leg=p.getX(i)<0?9:12;
   let caught=false,belt=false;
   for(let h=i*4;h<i*4+4;h++)if(w.array[h]>.001){
     if(legIsland&&j.array[h]>=3&&j.array[h]<=8)caught=true;
     if(sole[i]&&j.array[h]===0)belt=true;
   }
   if(!caught&&!belt)continue;
   const foot=1-ease((y-.065)/.063),thigh=ease((y-.18)/.12),hip=ease((y-.38)/.12);
   // Fade each correction back to the authored skin before its own cut.
   const blend=!caught?ease((y-.06)/.065):calf?ease((y-.24)/.08):ease((y-.43)/.105);
   rebind(i,blend,[[leg+2,foot],[leg+1,1-foot-thigh],[leg,thigh-hip],[0,hip]]);
 }
 // A17's central sash was captured by a single shin. Share its load
 // across the belt and thighs, feathering to the original skirt edges.
 if(id==='A17'){
   for(let i=0;i<n;i++){
     const x=p.getX(i),y=height[i],z=p.getZ(i);
     const mask=ease((y-.115)/.035)*ease((.446-y)/.112)*
       ease((x+.064)/.030)*ease((.109-x)/.033)*ease((z+.068)/.044);
     if(mask>0)rebind(i,1-.67*mask,[[0,.2],[9,.4],[12,.4]]);
   }
 }
 function rebind(i,blend,targets){
   const original=new Map();
   for(let h=i*4;h<i*4+4;h++)original.set(j.array[h],(original.get(j.array[h])||0)+w.array[h]*blend);
   for(const [bone,weight] of targets){
     original.set(bone,(original.get(bone)||0)+weight*(1-blend));
   }
   const keep=[...original].sort((a,b)=>b[1]-a[1]).slice(0,4),s=keep.reduce((n,x)=>n+x[1],0);
   for(let k=0;k<4;k++){j.array[i*4+k]=keep[k]?.[0]??0;w.array[i*4+k]=(keep[k]?.[1]??0)/s}
   edits++;
 }
 if(edits){j.needsUpdate=true;w.needsUpdate=true}
 return edits;
}

// Secondary beats use the same elapsed clock as the clip. They never move
// the tile transform. Preserve the shared common-skill score across houses.
const accents={
 FU01:[  6,-11, 4, 9], FU02:[ 12, 12, 6,17], SU01:[-12,-16, 8,12], SU02:[ 7, 16,-4,10],
 FB01:[-14, 34,-8,17], FB02:[ 17, 38,-8,19], SB01:[-12,-15, 8,21], SB02:[22, 23, 5,21],
 FA01:[ 16, -8, 4,15], FA02:[-15, 12, 6,19], SA01:[-13, 26, 8,12], SA02:[ 3,-24,-9,15],
 FM01:[ 19,  8,-5,19], FM02:[ 12,-21, 8,13], SM01:[ 10, 19, 6,20], SM02:[16,-18,-5,16]
};
export function finishMotion(id,plan,motion,t,now){
 const score=PERFORMANCE[id],d=plan.delivery;
 if(!score||d?.brace||d?.fold!=null)return;
 const {arc,rise,load,peak,carry}=score,hand=d?.hand??(score.hand==='R'?-1:1);
 const bias=arc/68,height=rise/68,weight=load/24;
 const add=(k,x,y=0,z=0)=>{
   const b=plan.offsets[k]??=[0,0,0];b[0]+=x;b[1]+=y;b[2]+=z;
 };
 const legs=(bend,split,open=0,lead=hand)=>{
   for(const sign of [-1,1]){
     const l=sign>0?'left_':'right_',n=bend*(sign===lead?1:.77),reach=split*sign*lead;
     add(l+'thigh',-n-reach,-sign*open*.74,sign*open);
     add(l+'shin',n*1.83);
     add(l+'foot',reach-n*.83,0,-sign*open);
   }
 };
 const shift=(x,z)=>{
   plan.shift=[plan.shift[0]+x,plan.shift[1]+z].map(n=>Math.max(-.142,Math.min(.142,n)));
 };
 const body=(a,b,c,focus=.7)=>{
   add('pelvis',.27*a,.33*b,.25*c);
   add('chest',.73*a,.67*b,.75*c);
   add('head',-focus*a,-focus*b,-.76*c);
 };
 const beat=(start,top,end)=>ease((t-start)/(top-start))*(1-ease((t-top)/(end-top)));
 if(motion.skillId&&d){
   const key=motion.skillId,cast=motion.name==='cast';
   const hold=cast?ease(t/.86):1-ease((t-.24)/.62);
   const drive=cast?ease((t-.59)/.41):1-ease((t-.11)/.59);
   const catchStep=cast?0:beat(.22,.49,.96);
   d.key=key;d.hold=hold;d.reach=drive;d.casting=cast;
   if(key[0]==='C'){
     // All seven share the same body timing. The fitted arm rig still
     // respects the leading wrist and size of the prop on each miniature.
     if(key==='C09'){
       const land=beat(.27,.53,.89),push=beat(-.22,.05,.32);
       body(16*push+19*land,-14*push+11*land,14*push-10*land,.84);
       legs(17*push+26*land,11*push-6*land,6*land,1);
       shift(.018*land,-.024*push+.036*land);
       // Look past the carrying shoulder, then catch its weight. Keep the
       // existing slip's legs and grips, and free the gaze for a new lock.
       const heavy=d.family==='shield'||d.family==='heavy'||d.family==='hammer';
       const check=beat(0,.11,.36),catchLoad=beat(.29,heavy?.59:.50,.86);
       const settle=beat(.53,heavy?.77:.70,.98);
       // A low, long fitting needs clearance on the catch. Lift the
       // shoulder instead of digging the far end into the terrain.
       const long=d.family==='rifle'||d.family==='pole'||d.family==='staff';
       const dip=long?-2.6*catchLoad+settle:6*catchLoad-3*settle;
       const bank=hand*((heavy?2:long?3:7)*check-(long?1:heavy?2:4)*catchLoad);
       add('chest',dip,-(long?1.6:4)*hand*check,bank);
       add('head',-4*check-.73*dip,(heavy?9:13)*hand*check,-.84*bank);
     }else{
       const [push,brake,yaw,weight]=({C01:[14,9,15,14],C03:[17,13,-9,15],C04:[17,9,-13,12],
         C05:[-10,8,14,9],C07:[-7,9,-6,11],C08:[-13,15,7,17]})[key];
       body(push*drive+brake*catchStep,yaw*(2*drive-hold),4*catchStep);
       const bend=weight*(.44*hold+.67*catchStep);
       for(const l of ['left_','right_']){
         add(l+'thigh',-bend);add(l+'shin',bend*1.82);add(l+'foot',-.82*bend);
       }
     }
   }else if(accents[key]){
     const [pitch,yaw,bank,bend]=accents[key];
     const accent=.65+peak*.61,coil=hold-drive;
     body((pitch*(drive-.57*coil)+catchStep*6)*accent,
       hand*yaw*(drive-.62*coil-.21*catchStep)+6*bias*hold,hand*bank*hold+height*4*drive);
     legs(bend*(hold*.39+coil*.33+catchStep*.58)*(.55+.45*weight),6*(drive-coil)*carry,3.2*hold);
     shift((.012*hand+.014*bias)*hold,.028*drive-.024*coil-.011*catchStep);
   }
   return;
 }
 if(d?.attack){
   const [apex,base,turn,bank,step,brake]=[
     [.43, 3,  9, -3,  3,.39],
     [.58,14,-14,  9, -5,.54],
     [.31, 8, 18, -7,  5,.33],
     [.63,11, -8, -9,  8,.64],
     [.52, 5, 22,-11, -3,.60],
     [.26,17, -6,  6,  2,.27]
   ][d.i];
   const rush=d.prep?0:beat(-.12,.056,.29),settle=d.prep?0:beat(.13,brake,.985);
   const force=(plan.name==='critical'?1.36:1)*(.72+carry*.4);
   const resist=d.kind==='spell'?.32:d.kind==='bow'?-.22:d.shot?-1:1,coil=d.prep?beat(0,apex,1):0;
   const reach=d.drive,twist=hand*turn*(coil-.47*reach-.81*settle);
   body(force*(resist*(7*rush+2*reach)-6*coil+4*settle),
     twist*(d.shot?.46:1),hand*bank*(coil+.63*reach-.62*settle));
   add('head',3*settle,-hand*2*rush);
   const sink=base*(coil+(d.i===2?.04:.63)*reach+.57*settle);
   legs(sink*(.68+.32*weight),step*(coil+.41*reach-.86*settle),3*coil+2*settle);
   shift(.003*hand*bank*(coil+reach-settle),
     .0025*step*(reach-coil)+.021*resist*rush-.032*settle);
   return;
 }
 switch(plan.name){
 case 'idle':{
   if(!plan.rest)break;
   const {air,late,drift,look,core,lens}=plan.rest;
   if(id[0]==='M'){
     // Index, hold, return. No breathing or soft tissue expansion.
     body(-1.3*core,4*look,0);
     add('head',-3*core+2*lens,13*look,0);
     add(hand<0?'left_forearm':'right_forearm',-4*lens);
     break;
   }
   const breath=2*air-1,lag=2*late-1;
   body(-3.1*breath,3*bias*drift,1.8*drift*carry);
   add('head',.86*lag+1.2*look,11*look,-look*1.5);
   legs(1.9*weight*(1-breath),0);
   for(const side of [-1,1]){
     const l=side<0?'right_':'left_';
     add(l+'upper_arm',1.9*lag,side*.8*lag,side*1.7*lag);
     add(l+'forearm',-2.1*lag+side*1.3*look);
   }
   shift(.012*drift*carry,.005*breath);break;
 }
 case 'deploy':{
   const pulse=beat(.30,.77,1),follow=beat(.63,.9,1);
   body((pulse*6-follow*3)*weight,8*bias*pulse,4*height*follow);
   add('head',-6*follow,7*bias*follow);break;
 }
 case 'heal':case 'retreat':case 'death':case 'dodge':{
   const loadBeat=beat(0,.2,.51),open=beat(.13,.51,.94),stop=beat(.37,.71,1);
   if(plan.name==='heal'){
     body(9*loadBeat-12*open,5*hand*open,2*stop,.32);legs(8*loadBeat+3*stop,0);
     add('head',-7*open+3*stop,4*bias*stop);
   }else if(plan.name==='death'){
     body(16*loadBeat-8*open,hand*15*open,10*bias*stop,.3);
     legs(18*loadBeat,7*open);add('head',14*open-5*stop);
   }else{
     body(15*loadBeat+9*stop,-18*hand*open,6*hand*loadBeat);
     add('head',-5*open,-hand*19*loadBeat);
     legs(11*loadBeat+13*stop,8*open,4*loadBeat);
     shift(hand*.024*open,-.031*loadBeat);
   }break;
 }
 }
}

// Direction of the fitted barrel in its own hand's bind frame. For the long
// guns use the major axis of the distal, wrist-weighted barrel vertices. For
// short or forked fittings use the grip-to-muzzle line. B10 alternates two
// different pistols. Joined scans and chest mounts keep the original solve.
const bores={
 U04:[-.382,-.798,.467],U09:[-.195,-.917,.347],U13:[.035,-.999,-.039],
 U17:[.206,-.934,.290],B09:[-.250,-.806,.537],B19:[-.269,-.940,.208],
 B10:[-.217,-.823,.525]
};
const secondPistol=[.215,-.841,.497];
// The same six nominal contact heights and inset as the elite shot trail.
// No live opponent, hidden order, line of sight or hit test is consulted.
const heightBias=[.035,-.071,.085,-.024,.066,-.052];
const radians=Math.PI/180;

function sightRig(T,nodes){
 const arm=key=>({upper:nodes.get(key+'upper_arm'),fore:nodes.get(key+'forearm'),hand:nodes.get(key+'hand')});
 return {right:arm('right_'),left:arm('left_'),chest:new T.Quaternion(),parent:new T.Quaternion(),
   turn:new T.Quaternion(),world:new T.Quaternion(),tmp:new T.Vector3(),wrist:new T.Vector3(),
   shoulder:new T.Vector3(),from:new T.Vector3(),to:new T.Vector3()};
}

// Both shoulders are children of the chest. Rotate the supporting arm just
// enough to follow the new grip around the firing wrist. Its elbow bend, bone
// lengths and the wrist's existing roll stay intact. All inputs are local.
function followGrip(s,arm){
 const {from,to,shoulder,parent,chest,tmp,turn,wrist,world}=s;
 shoulder.copy(arm.upper.position).applyQuaternion(chest);
 parent.copy(chest).multiply(arm.upper.quaternion);
 from.copy(arm.fore.position).applyQuaternion(parent);
 from.add(tmp.copy(arm.hand.position).applyQuaternion(parent.multiply(arm.fore.quaternion)));
 to.copy(from).add(shoulder).sub(wrist).applyQuaternion(world).add(wrist).sub(shoulder);
 parent.copy(chest).invert();
 from.applyQuaternion(parent).normalize();to.applyQuaternion(parent).normalize();
 arm.upper.quaternion.premultiply(turn.setFromUnitVectors(from,to)).normalize();
}

function fitBarrel(T,r,delivery,actor,root,axis){
 const {prep,t,hand,i,kick}=delivery;
 const lock=prep?ease((t-.18)/.69):1-ease((t-.28)/.49);
 if(!(lock>0))return;
 const shot=actor.strike,scale=root.scale.z;
 let distance=delivery.range,side=0;
 if(!prep){
   if(!shot||shot.melee)return;
   const dx=shot.tx-shot.sx,dz=shot.ty-shot.sy,yaw=root.rotation.y;
   const sin=Math.sin(yaw),cos=Math.cos(yaw);
   distance=dx*sin+dz*cos;side=dx*cos-dz*sin;
   // A missing, overlapping or already passed target is not a sight line.
   if(!(distance>.38&&Math.abs(side)<.5*distance))return;
 }
 if(!(distance>0&&scale>0))return;
 const s=r.sight??=sightRig(T,r.nodes);
 const {chest,parent,from,to,turn,tmp,wrist,world}=s;
 const arm=hand<0?s.right:s.left;
 const hip=r.nodes.get('pelvis'),spine=r.nodes.get('chest');
 chest.copy(hip.quaternion).multiply(spine.quaternion);
 parent.copy(chest).multiply(arm.upper.quaternion);
 wrist.copy(arm.upper.position).applyQuaternion(chest);
 wrist.add(tmp.copy(arm.fore.position).applyQuaternion(parent));
 wrist.add(tmp.copy(arm.hand.position).applyQuaternion(parent.multiply(arm.fore.quaternion)));
 // The wrist-to-target vector is transformed into the forearm's frame.
 // Rotating directly in that frame preserves twist even at steep angles.
 const raise=prep?0:(r.id==='B10'?.092:delivery.kind==='aim'?.037:.062)*kick;
 to.set(side/scale,(.467+heightBias[i])/scale,(distance-.15)/scale);
 to.sub(hip.position).sub(tmp.copy(spine.position).applyQuaternion(hip.quaternion)).sub(wrist);
 if(!(to.z>.12))return;
 to.y+=raise*to.z;
 from.set(axis[0],axis[1],axis[2]).normalize().applyQuaternion(arm.hand.quaternion);
 to.normalize().applyQuaternion(parent.invert());
 turn.setFromUnitVectors(from,to);
 // Bound the added wrist excursion during short-range shots and interrupts.
 const limit=24*radians,angle=2*Math.acos(Math.min(1,turn.w));
 if(!(angle>1e-6))return;
 turn.slerp(world.identity(),1-lock*Math.min(1,limit/angle));
 arm.hand.quaternion.premultiply(turn).normalize();
 if(r.id!=='B10'&&r.id!=='U17'){
   world.multiplyQuaternions(turn,parent).premultiply(parent.invert());
   followGrip(s,hand<0?s.left:s.right);
 }
}

const wave=(t,a,b,c)=>ease((t-a)/(b-a))*(1-ease((t-b)/(c-b)));
function addRotation(r,key,x,y,z){
 r.euler.set(x*radians,y*radians,z*radians,'XYZ');
 r.nodes.get(key).quaternion.multiply(r.delta.setFromEuler(r.euler)).normalize();
}

// Called after the fitting and the interrupt blend on a fresh pose. Each
// gesture uses public clip time, so paused draws and seeks add no momentum.
export function settleUpperBody(T,r,plan,u,p,now,root){
 const v=plan.delivery;
 if(plan.forced||plan.relock||plan.gait||v?.brace||v?.skill||p.moving||p.forced||p.miss||p.backStep)return;
 const firing=v?.attack,hit=plan.reaction&&u.impact;
 if(!firing&&!(hit&&plan.name==='hit'))return;
 let pitch=0,yaw=0,bank=0,nod=0;
 const mechanical=r.id[0]==='M';
 if(firing){
   const {t,prep,hand,shot,kind}=v;
   const load=prep?wave(t,0,.46,1):0;
   const release=prep?0:wave(t,0,shot?.17:.26,.53);
   const catchUp=prep?0:wave(t,.27,mechanical?.52:.63,.96);
   const settle=prep?0:wave(t,.52,.77,1);
   const hard=kind==='shield'||kind==='slam',aim=kind==='aim';
   const force=plan.name==='critical'?1.22:1;
   // Inhale on the lift, unload into the plant, then return the chin after
   // the ribs. Servo-driven armour uses a shorter opposed braking stroke.
   pitch=force*((mechanical?0:-2.4)*load+(shot?-2.3:hard?4.4:3.1)*release+
     (mechanical?-2.7:shot?3.6:-2.8)*catchUp+(mechanical?1.1:-1.35)*settle);
   yaw=hand*(aim?1.3:hard?4.6:2.8)*(load-.8*release+.52*catchUp);
   bank=hand*(shot?1.4:3.5)*(release-.72*catchUp);
   nod=(mechanical?.7:1.8)*(settle-catchUp);
 }
 if(hit){
   const age=(now-hit.at)/hitSpan(hit);
   if(age>0&&age<1){
     const dx=hit.sx-(hit.x??u.x),dz=hit.sy-(hit.y??u.y),angle=root.rotation.y;
     const lateral=dx*Math.cos(angle)-dz*Math.sin(angle);
     const side=Math.abs(lateral)>.08?Math.sign(lateral):0;
     const degree=plan.reaction==='intercept'?.36:plan.reaction==='graze'?.52:plan.reaction==='predicted'?1.24:1;
     const mass=degree*(firing?.59:1)*(mechanical?.66:1);
     const absorb=mass*wave(age,0,.135,.42),catchUp=mass*wave(age,.13,.39,.81);
     const recover=mass*wave(age,.38,.68,1);
     // The struck shoulder folds first. The chin follows it and settles
     // later. A simultaneous shot keeps its grip and does not fire again.
     yaw+=side*(-4.8*absorb+2.6*catchUp);
     bank+=side*(3.4*absorb-1.9*recover);
     pitch+=2.7*catchUp-1.5*recover;
     nod+=-2*absorb+5.3*catchUp-2.6*recover;
   }
 }
 if(pitch||yaw||bank||nod){
   addRotation(r,'chest',pitch,yaw,bank);
   addRotation(r,'head',nod-.78*pitch,-.71*yaw,-.82*bank);
 }
 const axis=bores[r.id];
 if(axis&&firing&&v.shot)
   fitBarrel(T,r,v,u,root,r.id==='B10'&&v.hand>0?secondPistol:axis);
}
