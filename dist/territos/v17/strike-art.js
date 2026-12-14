import {fitting} from './armament.js';
import {PERFORMANCE} from './elite-performance.js';

// One reusable, depth-tested strip batch per battlefield. Separate from
// the existing tactical cues so a busy volley cannot starve delayed warnings.
export function createTrails(T,parent){
 const limit=40,steps=12,lanes=5,stride=(steps+1)*lanes;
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
function snapshot(sh,source,row,score){
 const cache=origins.get(sh);if(cache)return cache;
 const rig=row?.external?.polish;
 const variant=Math.max(0,rig?.memory.index??0),fit=fitting(sh.eliteId,variant);
 const hand=rig?.nodes.get(fit.hand<0?'right_hand':'left_hand');
 const tip=accents[sh.eliteId];
 const p=hand&&tip?hand.localToWorld(source.clone().set(tip[0]*(fit.family==='dual'?-fit.hand:1),tip[1],tip[2])):hand?.getWorldPosition(source.clone());
 const start=p&&p.distanceTo(source)<(tip?1.12:.76)?p:source;
 const rec={start,variant,fit};
 origins.set(sh,rec);return rec;
}
const clamp=t=>Math.min(1,Math.max(0,t));
export function drawStrike(sh,t,row,{point,ribbon,spark,pulse,particles,reduced}){
 const score=PERFORMANCE[sh.eliteId];
 if(!score||t<0||t>=1)return false;
 const a=point(sh.x,sh.y,.46),b=point(sh.tx,sh.ty,.42);
 if(reduced||!particles){pulse(b,score.tint,.18,.60*(1-t),true);return true}
 const {start,variant,fit}=snapshot(sh,a,row,score);
 const {arc,rise,style,carry}=score;
 const heavy=sh.result==='predicted',accent=heavy?0xffc045:score.tint;
 const scale=(heavy?1.27:1)*(variant===2?1.09:1),angle=Math.atan2(b.z-a.z,b.x-a.x);
 const dx=Math.cos(angle),dz=Math.sin(angle),flip=variant%2?-1:1;
 const lateral=arc/65*flip,up=rise/60,fade=(1-t*t)**2;
 const offset=(p,z,x,h)=>{const v=p.clone();v.x+=dx*z-dz*x;v.z+=dz*z+dx*x;v.y+=h;return v};
 const seg=(p,q,w,col=accent,alpha=fade)=>ribbon(f=>p.clone().lerp(q,f),w,col,alpha);
 const wave=f=>Math.sin(Math.PI*f),out=1-(1-t)**3;
 const thick=.088*scale*(1-.64*t);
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
       return offset(front,-.33*v,.24*flip*v,.73*v-.15*v*v);
     },thick*1.55,accent,fade);
     for(const s of [-1,1])ribbon(f=>offset(front,.24*f,s*(.06+.34*f)*out,.11*wave(f)-.083*f),thick*.52,accent,fade);
   }else if(fit.family==='shield'||fit.family==='fist'){
     const d=fit.family==='shield'?.44:.25;
     const front=offset(b,-.22+.35*out,lateral*.12,.045);
     ribbon(f=>offset(front,-.22*(2*f-1)**2,(2*f-1)*d,(f-.5)*up+.11*wave(f)),thick,accent,fade);
     seg(start.clone().lerp(front,out*.75),front,thick*.69,0xfff5cf);
   }else{
     // Cut plane rotates with the authored swing. Trim from the tail on recovery.
     const trail=f=>{
       const u=.69*out+f*(1-.69*out),v=u*2-1;
       return offset(b,.04-.38*v*v,-.57*lateral*v,(variant===2?.47:variant===3?-.45:.50*up)*v+.14*wave(u)+.04);
     };
     ribbon(trail,thick*1.37,accent,fade);
     if(fit.family==='twin'){
       ribbon(f=>offset(trail(f),-.067,.12*flip,(.36-.72*f)*flip),thick*.88,accent,.85*fade);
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
 const faction=sh.eliteId[0],count=heavy?5:3;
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
 if(heavy){
   pulse(b,0xffdc77,.16+out*.28,fade*.69,true);
   // Offset arcs contract onto the point of the prediction.
   for(const s of [-1,1])ribbon(f=>{
     const theta=Math.PI*(.13+.73*f)+.59*out;
     return offset(b,0,s*.4*(1-out)*Math.cos(theta),s*.39*(1-out)*Math.sin(theta));
   },thick*.56,0xffc139,fade);
 }
 return true;
}
