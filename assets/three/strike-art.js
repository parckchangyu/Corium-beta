import {attackFitting,attackPose,stowedTips} from './armament.js?rev=0fb6807a1c569c562ea60ccb6995f393b8f41b7b';
import {PERFORMANCE} from './elite-performance.js?rev=0fb6807a1c569c562ea60ccb6995f393b8f41b7b';

// One reusable, depth-tested strip batch per battlefield. Separate from
// the existing tactical cues so a busy volley cannot starve delayed warnings.
function makeCuts303(T,parent,fitWeapon,pose){
  const limit=2304;
  const geo=new T.BufferGeometry(),material=new T.MeshBasicMaterial({
    vertexColors:true,transparent:true,depthTest:false,depthWrite:false,
    toneMapped:false,side:T.DoubleSide
  });
  material.forceSinglePass=true;
  const mesh=new T.Mesh(geo,material),tint=new T.Color();
  geo.setDrawRange(0,0);mesh.name='CORIUM contact cuts';mesh.visible=false;mesh.frustumCulled=false;
  mesh.renderOrder=5;parent.add(mesh);
  const xyz=new T.BufferAttribute(new Float32Array(3*limit),3).setUsage(T.DynamicDrawUsage);
  const rgba=new T.BufferAttribute(new Float32Array(4*limit),4).setUsage(T.DynamicDrawUsage);
  geo.setAttribute('position',xyz);geo.setAttribute('color',rgba);
  const right=new T.Vector3(),up=new T.Vector3(),dir=new T.Vector3();
  let base,n=0,marks=0,scale,cos,sin;
  function vertex(x,y,alpha){
    const a=(x*cos-y*sin)*scale,b=(x*sin+y*cos)*scale;
    xyz.setXYZ(n,base.x+right.x*a+up.x*b,base.y+right.y*a+up.y*b,base.z+right.z*a+up.z*b);
    rgba.setXYZW(n++,tint.r,tint.g,tint.b,alpha);
  }
  // A tapered lozenge. Separate the rim and the short incandescent core
  // spatially, so even a small figure on a light sand tile reads clearly.
  function slash(x,y,r,h,w,angle,col,alpha,bias=.33){
    if(n+6>limit||alpha<.015||w<.001)return;
    const u=Math.cos(angle),v=Math.sin(angle);
    const a=x+r*u,b=y+r*v,c=x+h*u,d=y+h*v;
    const px=a+(c-a)*bias,py=b+(d-b)*bias;
    tint.set(col);
    vertex(a,b,alpha);vertex(px-v*w,py+u*w,alpha);vertex(c,d,alpha*.65);
    vertex(a,b,alpha);vertex(px+v*w,py-u*w,alpha);vertex(c,d,alpha*.65);
  }
  function cut(angle,start,end,w,edge,alpha){
    slash(0,0,start-.045,end+.055,w*1.23,angle,0x301c3e,alpha*.72);
    slash(0,0,start,end,w,angle,edge,alpha);
    slash(0,0,start+.024,end*.88,w*.55,angle,0xfff9de,alpha);
  }
  function arc(begin,end,r,width,ratio,col,alpha){
    const parts=10;
    tint.set(col);
    for(let j=0;j<parts&&n+6<=limit;j++){
      const f=j/parts,g=(j+1)/parts;
      const a=begin+(end-begin)*f,b=begin+(end-begin)*g;
      const ax=Math.cos(a),ay=ratio*Math.sin(a),bx=Math.cos(b),by=ratio*Math.sin(b);
      const i=r-width*Math.sin(f*Math.PI),k=r-width*Math.sin(g*Math.PI);
      vertex(ax*i,ay*i,alpha);vertex(ax*r,ay*r,alpha);vertex(bx*r,by*r,alpha);
      vertex(ax*i,ay*i,alpha);vertex(bx*r,by*r,alpha);vertex(bx*k,by*k,alpha);
    }
  }
  function burst(event,age,low){
    const key=event.result,id=event.weaponId,turn=event.take||0;
    const read=key==='predicted',graze=key==='graze',guard=key==='intercept';
    const t=age/(read?.335:guard?.171:graze?.184:.251);
    if(t>=1)return;
    const variant=pose(id,event.serial,event.stroke??turn),fit=fitWeapon(id,variant);
    const side=(variant%2?-1:1)*fit.hand;
    const edge=read?0xff368f:guard?0x48ccff:graze?0xffdf32:0xff4936;
    const f=1-t,out=1-f**3;
    const ink=Math.min(1,1.55*f),w=.044+.046*f*f;
    if(graze){
      const tilt=side*.46;
      cut(tilt,-.54+.89*out,.26+.42*out,w*.60,edge,ink);
      if(!low)slash(0,-.094*side,-.61+.89*out,.15+.38*out,.026*f,tilt,edge,ink);
      return;
    }
    if(guard){
      // A parry breaks back toward the attacker.
      for(const sign of [-1,1])cut(Math.PI+sign*.78,.028*out,.24+.27*out,w*.71,edge,ink);
      return;
    }
    const heavy=fit.kind==='slam'||fit.kind==='shield'||fit.family==='fist'||fit.kind==='lob';
    const sweep=fit.cut||fit.family==='blade'||fit.family==='twin';
    const magic=fit.kind==='spell';
    if(sweep){
      const a=side*(.66+.33*out);
      cut(a,-.70+.96*out,.36+.54*out,w*1.2,edge,ink);
      if(!low){
        const start=side>0?-2.54:.34;
        arc(start+1.23*out,start+1.64+1.11*out,.32+.26*out,.093*f,.95,edge,.86*ink);
      }
    }else if(heavy||magic){
      const r=.18+.42*out;
      if(!low)for(const s of [0,Math.PI]){
        arc(.17+s+swing(t),2.84+s+swing(t),r,.115*f,magic?1:.72,edge,ink);
        arc(.31+s+swing(t),2.57+s+swing(t),r,.032*f,magic?1:.72,0xffedb8,ink);
      }
      cut(side*1.21,-.46+.62*out,.21+.32*out,w*1.15,edge,ink);
      cut(-side*.36,-.25+.48*out,.18+.42*out,w*.89,edge,ink);
    }else{
      // A tight entry and a longer exit for a projectile or a thrust.
      cut(0,-.62+.94*out,.20+.66*out,w*(fit.shot?.79:1),edge,ink);
    }
    if(read){
      cut(-side*.86,-.49+.78*out,.32+.48*out,.098*f,edge,ink);
      cut(side*.22,-.32+.64*out,.24+.59*out,.08*f,edge,ink);
    }
    const count=low?2:read?8:heavy?6:4;
    for(let k=0;k<count;k++){
      const a=(k%2?-1:1)*(.37+.61*(k>>1)+.11*((variant+k)%3));
      const dist=(.31+.115*((k+turn)%4))*(heavy?1.07:1);
      const reach=dist*(.57+.7*out);
      const tail=reach-(.14+dist*.31)*Math.sqrt(f);
      const fall=-.21*t*t;
      slash(0,fall,tail-.012,reach+.032,.039*f,a,edge,ink);
      slash(0,fall,tail,reach,.022*f,a,0xffedac,ink);
    }
    function swing(t){return side*(magic?.87:.19)*t}
  }
  function begin(camera){
    mesh.visible=false;n=marks=0;
    right.setFromMatrixColumn(camera.matrixWorld,0).normalize();
    up.setFromMatrixColumn(camera.matrixWorld,1).normalize();
  }
  function draw(state,time,paint){
    if(paint.reduced||!paint.particles||state.phase!=='action'||state.winner!=null||!state.damageCues?.size)return;
    const low=paint.low||paint.busy303||paint.crowding?.size>6;
    const max=low?3:6;
    for(const [u,r] of state.damageCues){
      if(marks>=max)break;
      const age=time-r.at;
      if(!(age>=0&&age<.335&&r.amount>0&&u.id)||u.hidden||u.id.startsWith('T-'))continue;
      const c=r.contacts,event=c?(c.predicted||c.hit||c.graze||c.intercept):u.impact;
      if(!event||event.at!==r.at||!(event.loss>0)||!(/^[UBAM](0[1-9]|1[0-9]|20)$/.test(event.weaponId))||
        !['hit','predicted','graze','intercept'].includes(event.result)||
        ![r.x,r.y,event.sx,event.sy].every(Number.isFinite))continue;
      if(event.result==='predicted'&&globalThis.CoriumThree?.firstRead?.(u,r.at)===false)continue;
      base=paint.point(r.x,r.y,.48);
      dir.subVectors(base,paint.point(event.sx,event.sy,.48));
      const x=dir.dot(right),y=dir.dot(up),len=Math.hypot(x,y);
      if(!(len>.001))continue;
      cos=x/len;sin=y/len;
      scale=(event.result==='predicted'?1.14:1)*(low?.76:1);
      const start=n;
      burst(event,age,low);
      if(n>start)marks++;
    }
    if(!n)return;
    geo.setDrawRange(0,n);
    for(const attr of [xyz,rgba]){
      attr.clearUpdateRanges();attr.addUpdateRange(0,n*attr.itemSize);attr.needsUpdate=true;
    }
    mesh.visible=true;
  }
  return {begin,draw,count:()=>marks,dispose(){mesh.removeFromParent();material.dispose();geo.dispose()}};
}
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
 const cuts303=makeCuts303(T,parent,attackFitting,attackPose);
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
     const ridge=path.tracer?tracerWake(path.tracer,path.age,f):0;
     const shape=Math.pow(Math.sin(f*Math.PI),.62)*(.54+.68*f)*(1+ridge);
     for(let k=0;k<lanes;k++){
       const idx=used*stride+j*lanes+k;
       sample.copy(a).addScaledVector(normal,cross[k]*width*shape);
       position.setXYZ(idx,sample.x,sample.y,sample.z);
       if(k===2)color.setXYZW(idx,tint.r+(1-tint.r)*core,tint.g+(.985-tint.g)*core,tint.b+(.91-tint.b)*core,opacity);
       else color.setXYZW(idx,tint.r,tint.g,tint.b,Math.min(1,alpha[k]*opacity*(1+.27*ridge)));
     }
     prev=a;a=b;if(j+2<=steps)b=path((j+2)/steps);
   }
   used++;
 }
 // Keep short result marks legible from either diagonal. A line in a
 // fixed vertical world plane can collapse to a dot on a camera turn.
 const right=new T.Vector3(),up=new T.Vector3();
 const volleys=new Set();
 ribbon.volley=key=>{if(volleys.has(key)||used>=96)return false;volleys.add(key);return true};
 ribbon.extra=(path,w,col,o)=>{if(remaining<=0||used>=112)return false;remaining--;ribbon(path,w,col,o);return true};
 let remaining=0;
 ribbon.face=(p,x,y,lift=0)=>p.clone().addScaledVector(right,x).addScaledVector(up,y).addScaledVector(eye,-lift);
 return {
   cuts303,begin(camera,secondary=22){
     cuts303.begin(camera);
     remaining=secondary;volleys.clear();used=0;camera.getWorldDirection(eye);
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
   dispose(){cuts303.dispose();mesh.removeFromParent();geo.dispose();mesh.material.dispose()}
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
function tracerWake(kind,t,f){
  const thin=kind==='aim'||kind==='bow',arc=kind==='lob'||kind==='spell';
  const extent=thin?.17:arc?.33:.23;
  const center=.12+.76*(1-(1-t)**(thin?3:arc?1.35:2));
  const dist=Math.min(1,Math.abs(f-center)/extent);
  return (1-dist*dist)**2*(arc?1.21:thin?1.5:.9)*(1-t*t);
}
function salvoSpacing(id){
  if(id==='U10'||id==='U14')return .055;
  if(id==='U04'||id==='U13'||id==='B19')return .074;
  return 0;
}
function drawSalvo(sh,t,fit,start,b,flip,accent,offset,track,spacing,stroke){
  const age=t*(sh.duration||.26),fade=1-t;
  const block=sh.result==='intercept',graze=sh.result==='graze';
  const heavy=fit.kind==='lob'||fit.family==='hammer'||fit.family==='club';
  const rim=block?0xa3ebff:0xffbb64;
  if(fit.shot){
    // Sliding hot segments follow the very same parabola or bank as the
    // original tracer. Trails spread at midflight and meet at the snapshot.
    const shots=spacing===.055?3:spacing?2:1;
    const span=heavy?.15:fit.kind==='aim'?.072:.095;
    for(let j=0;j<shots;j++){
      const u=(age-spacing*j)/span;
      if(u<0||u>=1)continue;
      const sign=j===1?-flip:flip;
      const head=Math.min(1,u*1.48+.07),tail=Math.max(0,u*1.48-.48);
      stroke(f=>{
        const v=tail+(head-tail)*f,swell=v*(1-v)*4;
        const p=track(v);
        return j?offset(p,0,sign*.064*swell,.053*swell):p;
      },heavy?.088:spacing?.047:.035,j?0xffdc90:accent,1-u*u);
      if(j&&u<.55){
        const flash=1-u/.55;
        stroke(f=>offset(start,.23*flash*f,.068*sign*f,.04*f),.069,0xffcc72,flash);
      }
    }
  }else if(!block&&!graze&&!fit.thrust&&
      ['blade','claw','twin'].includes(fit.family)&&t>.19&&t<.91){
    // Curving reverse edge on recovery. No second flash at the victim.
    const u=(t-.19)/.72,lead=1-(1-u)**2;
    stroke(f=>{
      const v=lead*(.31+.69*f);
      return offset(b,-.09-.27*v*v,flip*(.32-.68*v),.22*Math.sin(v*Math.PI)-.19*v);
    },.065*(1-.58*u),accent,Math.sin(Math.PI*u)*.96);
  }
  if(block||graze||heavy||(!fit.shot&&fit.family==='shield')){
    // Braced and glancing blows break sideways. Weighty impacts kick a
    // low pair of hot fragments out, skip once, then cool on the ground.
    for(const side of [-1,1]){
      if(graze&&side!==flip)continue;
      const v0=Math.max(0,t-.17*fade);
      stroke(f=>{
        const u=v0+f*(t-v0),h=u<.65?1.6*u*(.65-u):2*(u-.65)*(1-u);
        return offset(b,(block?-.49:graze?.12:.24)*u,side*(heavy?.56:.39)*u,
          h*(side>0?1.7:1.1)-Math.min(u/.65,1)*.31);
      },heavy?.049:.035,rim,.95*(1-t*t));
    }
  }
}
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
 const detailed=!low&&readLead&&overlap<.39&&(!crowding||crowding.size<=6)&&
    !['miss','evade','blocked'].includes(sh.result)&&
    strip.volley?.(sh.side+'/'+sh.eliteId+'/'+sh.deployment+'/'+sh.take);
 const spacing=detailed&&fit.shot?salvoSpacing(sh.eliteId):0;
 if(detailed&&!fit.shot)drawSalvo(sh,t,fit,start,b,flip,accent,offset,null,0,strip.extra);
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
   const track=u=>{
     // Keep the muzzle and contact snapshots fixed. Bank to the same
     // side on successive shots so the arc reads even along the camera axis.
     if(sh.bypass){
       const arch=4*u*(1-u);
       return offset(start.clone().lerp(b,u),0,.32*arch,1.22*arch);
     }
     const sway=spell?.17*Math.sin(2*Math.PI*u)*flip:aim?0:lateral*.16;
     return offset(start.clone().lerp(b,u),0,sway*wave(u),height*wave(u));
   };
   const path=f=>track(t*.88+(1-t*.88)*f);
   if(detailed&&!block&&sh.result!=="graze"){path.tracer=fit.kind;path.age=t}
   ribbon(path,thick*(sh.bypass?.74:aim?.48:bow?.54:.74),accent,fade*(spacing?.58:1));
   if(detailed)drawSalvo(sh,t,fit,start,b,flip,accent,offset,track,spacing,strip.extra);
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
   if(!strip.volley||detailed)globalThis.CoriumBattleArt?.shot(point,sh,t,start,b,fit,variant,
     row?.g?.userData?.unitArt?.motionPolish?.rhythm==='finish',ribbon,spacing);
 return true;
}
