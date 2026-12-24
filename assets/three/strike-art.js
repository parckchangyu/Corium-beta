import {attackFitting,attackPose,stowedTips} from './armament.js?rev=195534ffe731ea36c70d43a75358e2dd84fd0da4';
import {PERFORMANCE} from './elite-performance.js?rev=195534ffe731ea36c70d43a75358e2dd84fd0da4';

// One reusable, depth-tested strip batch per battlefield. Separate from
// the existing tactical cues so a busy volley cannot starve delayed warnings.
export function createTrails(T,parent){
 const limit=152,steps=12,lanes=5,stride=(steps+1)*lanes;
 const position=new T.BufferAttribute(new Float32Array(limit*stride*3),3).setUsage(T.DynamicDrawUsage);
 const color=new T.BufferAttribute(new Float32Array(limit*stride*4),4).setUsage(T.DynamicDrawUsage);
 const geo=new T.BufferGeometry(),indices=[];
 for(let n=0;n<limit;n++)for(let j=0;j<steps;j++)for(let k=0;k<lanes-1;k++){
   const base=stride*n+j*lanes+k;
   indices.push(base,base+lanes,base+1,base+1,base+lanes,base+lanes+1);
 }
 geo.setAttribute('position',position);geo.setAttribute('color',color);geo.setIndex(indices);
 const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,transparent:true,side:T.DoubleSide,depthWrite:false,toneMapped:false}));
 mesh.material.forceSinglePass=true;mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=2;parent.add(mesh);
 let used=0;
 const normal=new T.Vector3(),tangent=new T.Vector3(),eye=new T.Vector3(),tint=new T.Color(),sample=new T.Vector3();
 const cross=[-1,-.29,0,.29,1],alpha=[0,.76,1,.80,0];
 function ribbon(path,width,hex,opacity,core=1){
   if(used===limit||opacity<=.005||width<=.001)return;
   tint.set(hex);
   let a=path(0),b=path(1/steps),prev=a;
   for(let j=0;j<=steps;j++){
     const f=j/steps;
     tangent.subVectors(b,prev);normal.crossVectors(eye,tangent).normalize();
     const shape=Math.pow(Math.sin(f*Math.PI),.62)*(.54+.68*f);
     for(let k=0;k<lanes;k++){
       const idx=used*stride+j*lanes+k;
       sample.copy(a).addScaledVector(normal,cross[k]*width*shape);
       position.setXYZ(idx,sample.x,sample.y,sample.z);
       if(k===2)color.setXYZW(idx,tint.r+(1-tint.r)*core,tint.g+(.985-tint.g)*core,tint.b+(.91-tint.b)*core,opacity);
       else color.setXYZW(idx,tint.r,tint.g,tint.b,alpha[k]*opacity);
     }
     prev=a;a=b;if(j+2<=steps)b=path((j+2)/steps);
   }
   used++;
 }
 // Keep short result marks legible from either diagonal. A line in a
 // fixed vertical world plane can collapse to a dot on a camera turn.
 const right=new T.Vector3(),up=new T.Vector3();
 ribbon.face=(p,x,y,lift=0)=>p.clone().addScaledVector(right,x).addScaledVector(up,y).addScaledVector(eye,-lift);
 return {
   begin(camera){
     used=0;camera.getWorldDirection(eye);
     right.setFromMatrixColumn(camera.matrixWorld,0).normalize();
     up.setFromMatrixColumn(camera.matrixWorld,1).normalize();
   },
   ribbon,
   end(){
     mesh.visible=used>0;geo.setDrawRange(0,used*steps*(lanes-1)*6);
     if(used)for(const attr of [color,position]){
       attr.clearUpdateRanges();attr.addUpdateRange(0,used*stride*attr.itemSize);attr.needsUpdate=true;
     }
   },
   dispose(){mesh.removeFromParent();geo.dispose();mesh.material.dispose()}
 };
}

// Snapshot once per actual hit. In particular, an arcing trail must not
// follow a unit into a later cell or flip when another order turns it around.
// Mesh-local points on the visible edge of each fitted prop. They follow
// the animated wrist throughout all six stances. Positive-Y endpoints on
// the upright props become the leading end when the pose turns forward.
const accents={
 ...stowedTips,
 U06:[.128,-.173,.197],U07:[-.022,-.173,.184],U08:[-.007,.519,.081],
 B02:[.027,.479,.059],B03:[-.032,.528,.147],B07:[.029,.467,.042],
 A04:[-.020,-.194,.163],A06:[.044,.621,.040],A08:[.038,.444,.040],
 M09:[-.055,-.115,.162],
 U04:[-.102,-.18,.131],U09:[-.057,-.355,.138],U10:[.002,-.289,.213],U12:[-.061,-.353,.179],
 U13:[.015,-.431,-.017],U14:[-.005,-.327,.034],U15:[-.067,-.408,.033],U16:[.082,-.269,.09],U17:[.039,-.177,.055],
 B09:[-.065,-.282,.175],B19:[-.054,-.217,.092],B20:[.012,-.205,.169],
 // A03 rests on the handle. A19 releases from the open palm.
 A13:[.065,.419,.051],A14:[.075,.341,.060],A15:[-.017,.372,.076],
 A17:[.086,.419,.105],A20:[.065,.390,-.020],
 A16:[.048,.385,.055],B15:[.061,.489,.044],B16:[.010,.262,.060]
};
// Independent right/left bind-space samples, not mirror copies.
const pairedTips={
 A05:[[-.145,-.282,.285],[-.036,-.392,.075]],
 A11:[[.020,-.448,.010],[-.018,-.448,.018]],
 B10:[[-.027,-.178,.169],[.033,-.179,.160]]
};
// These five mounts are bound to the torso. Their effects must follow
// the shoulder even when the wrist is moving into a supporting gesture.
const mounts={
 U11:[.148,.222,-.008], B11:[.212,.391,.041], A10:[.386,.445,.134],
 A12:[-.306,.337,.195], M12:[-.247,.303,-.051]
};
const origins=new WeakMap();
function snapshot(sh,source,row,target){
 const cache=origins.get(sh);if(cache)return cache;
 // A late first render may find the actor already in the next tile. Check
 // its feet separately so a long tip beyond the tile still qualifies.
 const root=row?.g?.position;
 const departed=root&&Math.hypot(root.x-source.x,root.z-source.z)>.52;
 const rig=departed?null:row?.external?.polish;
 const variant=Number.isInteger(sh.take)?attackPose(sh.eliteId,sh.deployment,sh.take):Math.max(0,rig?.memory?.index??0);
 const fit=attackFitting(sh.eliteId,variant,sh.rng);
 const mount=fit.shot&&mounts[sh.eliteId];
 function edge(hand,fallback){
   const joint=rig?.nodes.get(mount?'chest':hand<0?'right_hand':'left_hand');
   if(!joint)return fallback;
   const tip=mount||pairedTips[sh.eliteId]?.[hand<0?0:1]||accents[sh.eliteId];
   const p=tip?joint.localToWorld(source.clone().set(...tip)):joint.getWorldPosition(source.clone());
   const tolerance=!fit.shot?(tip?1.48:1.22):tip?1.12:.76;
   return p.distanceTo(source)<tolerance?p:fallback;
 }
 const start=edge(fit.hand,source);
 const second=fit.family==='twin'?edge(-fit.hand,start):start;
 // Resolve the leading edge once. Preserve the original lane, including grazes.
 const near=sh.targetLane!=null?.089:.15;
 const contact=target.clone(),angle=Math.atan2(target.z-source.z,target.x-source.x);
 contact.x-=Math.cos(angle)*near;contact.z-=Math.sin(angle)*near;
 contact.y+=[.035,-.071,.085,-.024,.066,-.052][variant];
 const rec={start,variant,fit,second,contact};
 origins.set(sh,rec);return rec;
}
const clamp=t=>Math.min(1,Math.max(0,t));
// Follow the actor's original attack plane. Only the after-image uses
// faction geometry. It cannot place an extra contact or reveal an order.
const wakes={
 U:[0x59d8ff,.76], B:[0xff7336,.54], A:[0x5bf3b0,.33], M:[0xffcd69,.57]
};
export function drawStrike(sh,t,row,{point,lanePoint,bay,low,ribbon:strip,spark,pulse,particles,reduced,receipts,crowding,readLead=true}){
 const score=PERFORMANCE[sh.eliteId];
 if(!score||t<0||t>=1)return false;
 const hull=sh.tx<0||sh.tx>7||sh.ty<0||sh.ty>7;
 const a=point(sh.x,sh.y,.46),target=(hull?bay?.(1-sh.side):null)??(sh.targetLane!=null&&lanePoint?
   lanePoint(sh.tx,sh.ty,sh.targetLane):point(sh.tx,sh.ty,.467));
 if(reduced||!particles){pulse(target,score.tint,.18,.60*(1-t),true);return true}
 const {start,variant,fit,second,contact:b}=snapshot(sh,a,row,target);
 const {arc,rise,style,carry}=score;
 const faction=sh.eliteId[0],[ink,core]=wakes[faction];
 const key=sh.result==='predicted'&&readLead||sh.result==='intercept';
 // Preserve the contact point and the defender's coloured result. Shorten
 // the visual weight of the afterimage where several trails converge.
 const overlap=crowding?.get(sh)||0;
 const ribbon=(path,w,col,o,white=key?1:core)=>strip(path,w*(1-.36*overlap),col,o*(1-.61*overlap),white);
 const heavy=sh.result==='predicted'&&readLead,accent=sh.result==='predicted'?0xffc045:score.tint;
 const scale=(heavy?1.27:sh.result==='intercept'?.54:sh.result==='graze'?.71:1)*(variant===2?1.09:1),angle=Math.atan2(b.z-a.z,b.x-a.x);
 const dx=Math.cos(angle),dz=Math.sin(angle),flip=variant%2?-1:1;
 const lateral=arc/65*flip,up=rise/60,fade=(1-t*t)**2;
 const offset=(p,z,x,h)=>{const v=p.clone();v.x+=dx*z-dz*x;v.z+=dz*z+dx*x;v.y+=h;return v};
 const seg=(p,q,w,col=accent,alpha=fade)=>ribbon(f=>p.clone().lerp(q,f),w,col,alpha);
 const wave=f=>Math.sin(Math.PI*f),out=1-(1-t)**3;
 const thick=.088*scale*(1-.64*t);
 // After the contact beat the wake clears in the actual direction of the
 // exchange. Use long streaks only on a major hit or a braced deflection.
 const block=sh.result==='intercept';
 // Reuse the secondary line of a blow as a faction silhouette.
 const signature=(path,width,reverse=false)=>{
   const sign=(reverse?-1:1)*flip,alpha=.90*fade;
   if(faction==='A'){
     // Two tapering veins open apart, curl, then converge at the tip.
     for(const side of [-1,1])ribbon(f=>{
       const arch=wave(f),sway=side*arch*(.10+.12*f)*(1-.48*out);
       return offset(path(f),-.085*arch,sign*sway,.12*arch+sway*.69);
     },width*(side>0?.78:.48),ink,alpha,.21);
   }else if(faction==='M'){
     // A short angular facet with a bright bevel, articulated in two pieces.
     const heel=path(.06),corner=offset(path(.58),-.05,.16*sign,.16),tip=path(1);
     ribbon(f=>heel.clone().lerp(corner,f),width*.98,ink,alpha,.28);
     ribbon(f=>corner.clone().lerp(tip,f),width*.72,ink,alpha,.61);
   }else if(faction==='B'){
     // A ragged, trailing pair of hot fragments.
     for(const j of [0,1])ribbon(f=>offset(path(.16+.31*j+.29*f),
       -.18*(1-f),(.14-.31*j)*sign*(1-f),(.16-.28*j)*(1-f)-.08*out),
       width*(.74-.24*j),ink,alpha,.18);
   }else{
     ribbon(f=>offset(path(f),-.082,.095*sign,.045),width*.53,ink,alpha,.39);
   }
 };
 if((block||heavy)&&t<.93){
   const u=clamp(t/.93),fan=heavy?4:3;
   const heat=heavy?0xff61ad:0x86deff;
   for(let j=0;j<fan;j++){
     const brightness=j<2?1:clamp(1-1.8*overlap);
     if(!brightness)continue;
     const side=(j%2?1:-1)*flip,v=clamp((u-j*.024)*1.08);
     if(v<=0||v>=1)continue;
     const path=q=>offset(b,(block?-.44:.60)*q,
       side*(.25+.095*j)*q,.07+(.32+.084*(j%3))*4*q*(1-q)-.42*q*q);
     const head=path(v),bias=Math.min(v,.29*(1-v)+.025);
     ribbon(x=>path(v-(1-x)*bias),.025+.018*(1-v),heat,.88*(1-v*v)*brightness);
     if(j<2)spark(head,heat,.045*(1-v),.85*(1-v*v)*(1-.58*overlap));
   }
 }
 // A very brief compression, followed by separating streaks. One event.
 if(!receipts&&t<.33){
   const bright=(1-t/.33)**2*(sh.result==='graze'?.53:1);
   spark(b,0xfff6da,.092*scale*bright,.92*bright);
   seg(offset(b,0,-.13*bright,-.07*flip),offset(b,0,.13*bright,.07*flip),.047*scale,accent,bright);
 }
 if(!fit.shot){
   if(fit.thrust){
     const tip=offset(b,.10+out*.17,lateral*.037,up*.073);
     seg(start.clone().lerp(tip,out*.88),tip,thick*.76);
     signature(f=>start.clone().lerp(tip,out*.88+(1-out*.88)*f),thick*.93);
   }else if(fit.family==='hammer'){
     // An overhead accent breaks into a low spreading fan, with no extra hit.
     const front=offset(b,.05,0,-.24*out);
     ribbon(f=>{
       const v=(1-f)*(1-out);
       return offset(front.clone().lerp(start,v),0,.16*flip*wave(v),.34*wave(v));
     },thick*1.55,accent,fade);
     for(const s of [-1,1])ribbon(f=>offset(front,.24*f,s*(.06+.34*f)*out,.11*wave(f)-.083*f),thick*.52,accent,fade);
   }else if(fit.family==='shield'||fit.family==='fist'){
     const d=fit.family==='shield'?.44:.25;
     const front=offset(b,-.026+.135*out,lateral*.061,.006);
     const rim=f=>offset(front,-.22*(2*f-1)**2,(2*f-1)*d,(f-.5)*up+.11*wave(f));
     ribbon(rim,thick,accent,fade);
     signature(rim,thick);
     seg(start.clone().lerp(front,out*.75),front,thick*.69,0xfff5cf);
   }else{
     // Cut plane rotates with the authored swing. Trim from the tail on recovery.
     const trail=(f,origin=start,sign=1)=>{
       const u=out*.73+f*(1-.73*out),v=wave(u);
       const bank=[.18,-.16,-.238,.41,.285,-.095][variant]*sign;
       const endpoint=offset(b,.12*out,-.19*flip*out*sign,-.6*bank*out);
       return offset(origin.clone().lerp(endpoint,u),.073*v,
         (.19*flip+.17*lateral)*v*sign,(bank+.13*up)*v);
     };
     ribbon(f=>trail(f),thick*1.37,accent,fade);
     if(fit.family==='twin'){
       ribbon(f=>trail(f,second,-1),thick*.78,accent,.81*fade);
       signature(f=>trail(f,second,-1),thick,true);
     }else{
       signature(f=>trail(f),thick*1.12);
     }
   }
 }else{
   // Contact is at t=0. These are decaying tracers, not a delayed second hit.
   const spell=fit.kind==='spell',bow=fit.kind==='bow',aim=fit.kind==='aim';
   const height=fit.kind==='lob'?.79:spell?.32:bow?.19:.036;
   const path=f=>{
     const u=t*.88+(1-t*.88)*f;
     // Keep the muzzle and contact snapshots fixed. Bank to the same
     // side on successive shots so the arc reads even along the camera axis.
     if(sh.bypass){
       const arch=4*u*(1-u);
       return offset(start.clone().lerp(b,u),0,.32*arch,1.22*arch);
     }
     const sway=spell?.17*Math.sin(2*Math.PI*u)*flip:aim?0:lateral*.16;
     return offset(start.clone().lerp(b,u),0,sway*wave(u),height*wave(u));
   };
   ribbon(path,thick*(sh.bypass?.74:aim?.48:bow?.54:.74),accent,fade);
   if(faction==='A'||faction==='M'||style==='brace'||style==='scan')
     signature(path,thick*.81);
   if(spell){
     // Open a pair of leaf veins from the animated hand or staff tip.
     // No extra projectile, damage event or delayed contact.
     for(const side of [-1,1])ribbon(f=>offset(start,.27*f*fade,
       side*.105*wave(f)*fade,.14*f*fade),thick*.54,ink,fade);
   }else if(!bow&&t<.40)spark(start,accent,.088*scale*(1-t/.4),1-t/.4);
 }
 // Metallic splinters, ember tails, branching leaf curves, heraldic points.
 const count=receipts?1:heavy?5:3;
 for(let j=0;j<count;j++){
   const az=j*2.4+lateral+.37*variant,len=(.18+.07*(j%3))*carry*scale;
   const ray=f=>{
     const h=len*(out+.6*f*(1-t));
     const x=Math.cos(az)*h,y=Math.sin(az)*h;
     if(faction==='A')return offset(b,y,x+.09*wave(f)*flip,h+.12*wave(f));
     if(faction==='M')return offset(b,y*.35,x,h*(j===1?1.56:.86));
     if(faction==='B')return offset(b,y,x,h*(.64+j*.28)-t*t*.25);
     return offset(b,y+.05,x,h*(j%2?.72:-.46));
   };
   ribbon(ray,.026*scale,accent,fade*.90);
 }
 if(heavy&&!receipts){
   pulse(b,0xffdc77,.16+out*.28,fade*.69,true);
   // Offset arcs contract onto the point of the prediction.
   for(const s of [-1,1])ribbon(f=>{
     const theta=Math.PI*(.13+.73*f)+.59*out;
     return offset(b,0,s*.4*(1-out)*Math.cos(theta),s*.39*(1-out)*Math.sin(theta));
   },thick*.56,0xffc139,fade);
 }
 // The secondary material pass borrows the original event snapshot. No
 // re-sampling of animated mounts, roster lookups or future attack data.
 if(!low&&(sh.result!=='predicted'||heavy)&&overlap<.39&&(!crowding||crowding.size<=6))
   globalThis.CoriumBattleArt?.shot(point,sh,t,start,b,fit,variant,
     row?.g?.userData?.unitArt?.motionPolish?.rhythm==='finish',ribbon);
 return true;
}
