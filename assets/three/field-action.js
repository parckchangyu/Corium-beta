// The native art uses separate arm and leg groups. Combine the 15-joint
// choreography on their pivots without changing the simulation or root cell.
import {selectEliteMotion} from './elite-motion-events.js?rev=00314e2bee2125aae422669a974747ac069b669a';
import {planMotion,motionMemory} from './union-action-polish.js?rev=00314e2bee2125aae422669a974747ac069b669a';
const duration={idle:2.6,walk:.48,attack:.42,critical:.58,guard:.54,hit:.27,dodge:.32,heal:.64,death:.98,deploy:.62,retreat:.58,cast:.40,skill:.62};
const rad=Math.PI/180;
export function prepareFieldPose(row){
 if(!row.limbs||row.mercer)return;
 row.body.rotation.set(0,0,0);row.head.rotation.set(0,0,0);
 for(const l of row.limbs){l.arm.rotation.set(0,0,0);l.leg.rotation.set(0,0,0)}
}
function rotate(obj,v,amplitude=1){
 if(!v)return;
 obj.rotation.x+=v[0]*rad*amplitude;obj.rotation.y+=v[1]*rad*amplitude;obj.rotation.z+=v[2]*rad*amplitude;
}
export function finishFieldPose(row,u,p,now,battle,options){
 if(!row.limbs||row.mercer)return;
 if(row.art.trooper){animatePack(row,u,p,now,options.reduced);return}
 const id=row.g.userData.unitArt.id,motion=selectEliteMotion(u,p,now,battle,duration,options);
 const plan=planMotion(id,u,{...p,yaw:row.g.rotation.y},now,battle,motion,duration,row.motionMemory??=motionMemory(),options);
 if(!plan)return;
 const meta=row.g.userData.unitArt;
 meta.motion=motion.name;meta.motionPolish={style:plan.style,variant:plan.variant,phase:plan.phase,skillId:motion.skillId,clip:plan.clip};
 if(options.reduced||options.showcase&&!motion.skillId)return;
 const v=plan.offsets;
 rotate(row.body,v.chest,.82);rotate(row.body,v.pelvis,.40);rotate(row.head,v.head);
 for(const {s,arm,leg} of row.limbs){
   const side=s>0?'right':'left';
   rotate(arm,v[side+'_upper_arm']);rotate(arm,v[side+'_forearm'],.4);
   rotate(leg,v[side+'_thigh'],.56);
 }
 const t=motion.time/duration[motion.name],arc=Math.sin(Math.PI*t);
 if(motion.name==='guard'){row.limbs[0].arm.rotation.x-=.54*Math.min(1,t*4);row.body.position.y-=.026*Math.min(1,t*3)}
 if(motion.name==='heal'){row.head.rotation.x-=arc*.18;row.limbs[0].arm.rotation.z-=arc*.21}
 if(motion.name==='deploy'){row.body.position.y-=.055*arc;row.head.rotation.x+=.16*arc}
 if(options.terminal){
   row.outline.visible=row.cargo.visible=false;
   const fall=Math.min(1,t*1.4),ease=fall*fall*(3-2*fall);
   if(motion.name==='death'){
     row.body.rotation.x=-ease*1.42;row.body.position.y=ease*.12;
     row.head.rotation.x=.28*ease;
     row.limbs[1].arm.rotation.z+=.64*ease;
   }else{
     row.body.rotation.x+=arc*.32;row.limbs[0].leg.rotation.x-=.46*arc;
     row.limbs[1].arm.rotation.x-=.75*arc;
   }
 }
}
// Small faction-specific cargo carriers ride the existing back harness.
// All materials and geometry are owned by this actor and freed with it.
export function createPack(T,row){
 if(!row.art?.trooper)return;
 const f=row.art.u.faction,pack=new T.Group(),parts=[];
 pack.position.set(0,.59,-.29);row.body.add(pack);
 const add=(geometry,color,x,y,z,tilt=0)=>{
   const m=new T.Mesh(geometry,new T.MeshLambertMaterial({color,flatShading:true}));
   m.position.set(x,y,z);m.rotation.z=tilt;m.userData.ownGeometry=m.userData.ownMaterial=true;
   parts.push(m);pack.add(m);return m;
 };
 const box=(x,y,z,w,h,d,c,a)=>add(new T.BoxGeometry(w,h,d),c,x,y,z,a);
 if(f==='union'){
   for(const s of [-1,1]){
     box(s*.145,0,0,.066,.34,.125,0x426ec1);
     box(s*.145,.135,-.02,.07,.062,.14,0xd8f5ff);
   }
   box(0,-.125,0,.29,.064,.13,0x263b68);
   box(0,-.119,-.076,.16,.032,.02,0xffbc45);
 }else if(f==='black_comet'){
   for(const s of [-1,1])box(s*.14,.012,0,.051,s>0?.45:.34,.10,0xad572f,-s*.22);
   box(.017,-.09,-.053,.37,.075,.064,0xf0ae3f,.15);
   box(-.113,.165,.009,.13,.115,.069,0xa41d2c,-.29);
   box(.16,.195,-.01,.088,.065,.14,0xf25734,.14);
 }else{
   for(const s of [-1,1]){
     add(new T.OctahedronGeometry(1),0x417e66,s*.107,.024,0,-s*.46).scale.set(.078,.216,.073);
     add(new T.OctahedronGeometry(1),0xa2f3bf,s*.163,.171,-.01,-s*.46).scale.set(.046,.105,.038);
   }
   add(new T.TorusGeometry(.108,.022,5,10),0xedc780,0,-.019,-.024);
 }
 row.pack={pack,parts};row.cargo.position.set(0,.634,-.36);
}
function animatePack(row,u,p,now,reduced){
 if(!row.pack)return;
 const {pack,parts}=row.pack,f=row.art.u.faction,busy=u.mode==='mining',loaded=!!u.carry;
 const phase=now*(busy?9:4)+(u.serial||0),wave=reduced?0:Math.sin(phase);
 pack.position.y=.59+(!reduced&&loaded&&p.moving?.018*Math.abs(wave):0);
 row.cargo.rotation.y=reduced?0:now*1.7;
 row.g.userData.unitArt.motion=busy?'mine':loaded?'haul':p.moving?'walk':'idle';
 if(f==='union'){
   for(const j of [0,1,2,3])parts[j].position.y=(j%2?.135:0)+(loaded?.06:busy?.026*wave:0);
   if(busy)row.limbs[0].arm.rotation.x-=.38+.12*wave;
 }else if(f==='black_comet'){
   pack.rotation.z=-.14+(busy?.1*wave:loaded?.05*wave:0);
   if(busy){row.body.rotation.y=.21*wave;row.limbs[0].arm.rotation.z-=.16}
 }else{
   parts[4].rotation.y=busy?.58*wave:0;
   for(const [j,s] of [[0,-1],[2,1]])parts[j].rotation.z=-s*(loaded?.18:busy?.65+.16*wave:.46);
   if(busy){row.limbs[0].arm.rotation.x=-.68-.3*wave;row.body.rotation.x=.065+.04*wave}
 }
 if(loaded)row.body.rotation.x+=f==='black_comet'?.16:f==='union'?.09:.04;
}
