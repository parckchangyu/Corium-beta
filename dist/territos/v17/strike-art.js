import {fitting} from './armament.js';
import {PERFORMANCE} from './elite-performance.js';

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
 function ribbon(path,width,hex,opacity){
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
       if(k===2)color.setXYZW(idx,1,.985,.91,opacity);
       else color.setXYZW(idx,tint.r,tint.g,tint.b,alpha[k]*opacity);
     }
     prev=a;a=b;if(j+2<=steps)b=path((j+2)/steps);
   }
   used++;
 }
 return {
   begin(camera){used=0;camera.getWorldDirection(eye)},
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
// the animated wrist throughout the four stances, including the off hand.
const accents={
 U04:[-.102,-.18,.131],U09:[-.057,-.355,.138],U10:[.002,-.289,.213],U12:[-.061,-.353,.179],
 U13:[.015,-.431,-.017],U14:[-.005,-.327,.034],U16:[.082,-.269,.09],U17:[.039,-.177,.055],
 B09:[-.065,-.282,.175],B10:[-.027,-.183,.157],B19:[-.054,-.217,.092],B20:[.012,-.205,.169],
 A11:[-.049,-.179,.079]
};
const origins=new WeakMap();
function snapshot(sh,source,row,target){
 const cache=origins.get(sh);if(cache)return cache;
 const rig=row?.external?.polish;
 const variant=Math.max(0,rig?.memory.index??0),fit=fitting(sh.eliteId,variant);
 const hand=rig?.nodes.get(fit.hand<0?'right_hand':'left_hand');
 const tip=accents[sh.eliteId];
 const p=hand&&tip?hand.localToWorld(source.clone().set(tip[0]*(fit.family==='dual'?-fit.hand:1),tip[1],tip[2])):hand?.getWorldPosition(source.clone());
 const tolerance=sh.kind==='근접'?1.22:tip?1.12:.76;
 const start=p&&p.distanceTo(source)<tolerance?p:source;
 const other=fit.family==='twin'&&rig?.nodes.get(fit.hand<0?'left_hand':'right_hand');
 const second=other?other.getWorldPosition(source.clone()):start;
 // Resolve the leading edge once. Preserve the original lane, including grazes.
 const near=sh.targetLane!=null?.089:.15;
 const contact=target.clone(),angle=Math.atan2(target.z-source.z,target.x-source.x);
 contact.x-=Math.cos(angle)*near;contact.z-=Math.sin(angle)*near;
 contact.y+=[.035,-.071,.085,-.024][variant];
 const rec={start,variant,fit,second,contact};
 origins.set(sh,rec);return rec;
}
const clamp=t=>Math.min(1,Math.max(0,t));
export function drawStrike(sh,t,row,{point,lanePoint,ribbon,spark,pulse,particles,reduced,receipts}){
 const score=PERFORMANCE[sh.eliteId];
 if(!score||t<0||t>=1)return false;
 const a=point(sh.x,sh.y,.46),target=sh.targetLane!=null&&lanePoint?
   lanePoint(sh.tx,sh.ty,sh.targetLane):point(sh.tx,sh.ty,.467);
 if(reduced||!particles){pulse(target,score.tint,.18,.60*(1-t),true);return true}
 const {start,variant,fit,second,contact:b}=snapshot(sh,a,row,target);
 const {arc,rise,style,carry}=score;
 const heavy=sh.result==='predicted',accent=heavy?0xffc045:score.tint;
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
 if((block||heavy)&&t<.93){
   const u=clamp(t/.93),fan=heavy?4:3;
   const heat=heavy?0xff61ad:0x86deff;
   for(let j=0;j<fan;j++){
     const side=(j%2?1:-1)*flip,v=clamp((u-j*.024)*1.08);
     if(v<=0||v>=1)continue;
     const path=q=>offset(b,(block?-.44:.60)*q,
       side*(.25+.095*j)*q,.07+(.32+.084*(j%3))*4*q*(1-q)-.42*q*q);
     const head=path(v),bias=Math.min(v,.29*(1-v)+.025);
     ribbon(x=>path(v-(1-x)*bias),.025+.018*(1-v),heat,.88*(1-v*v));
     if(j<2)spark(head,heat,.045*(1-v),.85*(1-v*v));
   }
 }
 // A very brief compression, followed by separating streaks. One event.
 if(!receipts&&t<.33){
   const bright=(1-t/.33)**2*(sh.result==='graze'?.53:1);
   spark(b,0xfff6da,.092*scale*bright,.92*bright);
   seg(offset(b,0,-.13*bright,-.07*flip),offset(b,0,.13*bright,.07*flip),.047*scale,accent,bright);
 }
 if(sh.kind==='근접'){
   if(fit.thrust){
     const tip=offset(b,.10+out*.17,lateral*.037,up*.073);
     seg(start.clone().lerp(tip,out*.88),tip,thick*.76);
     seg(offset(tip,-.24*fade,.013,.03),tip,thick*.28,0xffffbf);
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
     ribbon(f=>offset(front,-.22*(2*f-1)**2,(2*f-1)*d,(f-.5)*up+.11*wave(f)),thick,accent,fade);
     seg(start.clone().lerp(front,out*.75),front,thick*.69,0xfff5cf);
   }else{
     // Cut plane rotates with the authored swing. Trim from the tail on recovery.
     const trail=(f,origin=start,sign=1)=>{
       const u=out*.73+f*(1-.73*out),v=wave(u);
       const bank=[.18,-.16,-.238,.41][variant]*sign;
       const endpoint=offset(b,.12*out,-.19*flip*out*sign,-.6*bank*out);
       return offset(origin.clone().lerp(endpoint,u),.073*v,
         (.19*flip+.17*lateral)*v*sign,(bank+.13*up)*v);
     };
     ribbon(f=>trail(f),thick*1.37,accent,fade);
     if(fit.family==='twin'){
       ribbon(f=>trail(f,second,-1),thick*.78,accent,.81*fade);
     }else{
       ribbon(f=>offset(trail(f),-.085,-.08*up,.08*lateral),thick*.37,accent,fade*.58);
     }
   }
 }else{
   // Contact is at t=0. These are decaying tracers, not a delayed second hit.
   const path=f=>{
     const u=t*.88+(1-t*.88)*f;
     const height=style==='lob'?.79:style==='lift'?.43:style==='draw'?.19:.036;
     return offset(start.clone().lerp(b,u),0,lateral*wave(u)*.34,height*wave(u));
   };
   ribbon(path,thick*(style==='sight'?.48:.74),accent,fade);
   if(style==='brace'||style==='scan'||style==='draw'){
     ribbon(f=>offset(path(f),0,(.11+up*.1)*wave(f)*flip,.07*wave(f)),thick*.33,accent,fade*.7);
   }
   if(t<.40)spark(start,accent,.088*scale*(1-t/.4),1-t/.4);
 }
 // Metallic splinters, ember tails, branching leaf curves, heraldic points.
 const faction=sh.eliteId[0],count=receipts?1:heavy?5:3;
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
 return true;
}
