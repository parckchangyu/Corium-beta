import {contactPose,hitSpan} from './impact-art.js?rev=c1d7d71c593522d032b95cc6eddad14511a51271';
// Season one Tripo crews. The backpack is part of the source mesh.
// Their worker simulation, board position and cargo count stay authoritative.
const crewIds=['T-union','T-black_comet','T-astra'];
export function crewEntries(manifest,catalog){
 const rows=manifest.troopers;
 if(rows==null)return [];
 if(manifest.style!=='miniature-5'||!Array.isArray(rows)||rows.length!==3||
    !crewIds.every(id=>rows.some(m=>m.id===id)&&catalog.troopers.some(m=>m.id===id))||
    new Set([...manifest.models,...rows].map(m=>m.sha256)).size!==manifest.models.length+3)
   throw Error('Invalid crew roster');
 return rows;
}

// The drill, pick and long fork have different reaches and follow-through.
const profiles={
 'T-union':{tempo:1.68,lean:.09,height:.946,depth:-.222,lag:.16,toolRange:.78},
 'T-black_comet':{tempo:1.34,lean:.16,height:1.035,depth:-.253,lag:.29,toolRange:.93},
 'T-astra':{tempo:1.21,lean:.055,height:.907,depth:-.223,lag:.09,toolRange:.67}
};
// Use the actual yield, including in paused/reduced views. The heavy pack
// shares the fitted crystal's geometry and material and adds no idle draws.
export const heavyLoad=amount=>amount>=20;
function fitPack(row,heavy){
 const cargo=row.cargo;
 if(heavy&&!row.extraOre&&cargo.isMesh){
   const shard=row.extraOre=cargo.clone(false);
   shard.userData.ownMaterial=false;
   shard.position.set(1.38,-.18,-.21);
   shard.scale.set(.84,.78,.86);
   shard.rotation.set(.12,0,-.31);
   cargo.add(shard);
 }
 if(row.extraOre)row.extraOre.visible=heavy;
}
// Select before checking expiry: an older gesture must not resume when a
// newer one ends. Strict comparisons preserve attack > hit > heal on ties.
export function crewReaction(u,time,reduced){
 if(reduced)return null;
 const strike=u.foreman?null:u.strike,hit=u.impact;
 let at=-Infinity,name;
 if(Number.isFinite(strike?.at)&&strike.at<=time){at=strike.at;name='attack'}
 if(Number.isFinite(hit?.at)&&hit.at<=time&&hit.at>at){at=hit.at;name='hit'}
 if(Number.isFinite(u.healedAt)&&u.healedAt<=time&&u.healedAt>at){at=u.healedAt;name='heal'}
 if(!name)return null;
 let span=.8;
 if(name==='attack')span=Number.isFinite(strike.duration)&&strike.duration>0?strike.duration:.19;
 if(name==='hit')span=hit.result?hitSpan(hit):.24;
 const progress=(time-at)/span;
 return progress<1?{name,at,progress}:null;
}
// Phase from stable identity and battle time. Inhale, suspend, exhale and
// rest have different lengths. A second, delayed curve carries the shoulders.
export function restCycle(id,u,time){
 const seed=(u.serial??u.deployment??0)*.371+(u.side||0)*.527+
   (parseInt(id.slice(1),10)||id.length)*.618+id.charCodeAt(0)*.139;
 const loop=x=>x-Math.floor(x);
 const cycle=time/(3.04+loop(seed*.61)*1.15)+seed;
 const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
 const breath=f=>ease(f/.36)-ease((f-.412)/.51);
 const pulse=(t,a,b,c)=>ease((t-a)/(b-a))-ease((t-b)/(c-b));
 const f=loop(cycle),scan=loop(cycle*.472+seed*.25);
 const look=(ease((scan-.14)/.083)-ease((scan-.32)/.14))-
   .61*(ease((scan-.69)/.047)-ease((scan-.79)/.09));
 return {air:breath(f),late:breath(loop(cycle-.052)),look,
   drift:Math.sin(2*Math.PI*scan),core:pulse(f,.02,.21,.68),
   lens:pulse(f,.42,.50,.66)+.57*pulse(f,.71,.755,.85)};
}

function crewBones(rig){
 if(!rig.joints){
   rig.joints=new Map();
   rig.scene.traverse(n=>{if(n.isBone)rig.joints.set(n.name,n)});
 }
 return rig.joints;
}

// The GLBs are posed with their boots splayed. Their knees and heels have
// unequal fore/aft offsets (especially on Black Comet). Fit each leg once,
// in its own rest plane. Right then left, in model units: yaw correction,
// sole depth below the ankle, toe and heel support under the rolled boot.
const soleFit={
 'T-union':[[.29,.071,.105,.050],[-.34,.072,.105,.044]],
 'T-black_comet':[[.36,.068,.113,.046],[-.26,.072,.115,.024]],
 'T-astra':[[.51,.072,.113,.048],[-.12,.072,.076,.077]]
};
function crewRig(a,id){
 if(a.gait!==undefined)return a.gait;
 const bones=crewBones(a),hip=bones.get('pelvis');
 if(bones.size!==15||!hip?.position)return a.gait=null;
 const legs=[];
 for(const sign of [-1,1]){
   const side=sign>0?'left_':'right_';
   const thigh=bones.get(side+'thigh'),shin=bones.get(side+'shin'),foot=bones.get(side+'foot');
   if(!thigh?.position||!shin?.position||!foot?.position)return a.gait=null;
   const k=shin.position,f=foot.position;
   legs.push({sign,thigh,shin,foot,arm:bones.get(side+'upper_arm'),elbow:bones.get(side+'forearm'),
     sole:soleFit[id][legs.length],width:k.x+f.x,a:Math.hypot(k.y,k.z),b:Math.hypot(f.y,f.z),
     upper:Math.atan2(-k.z,-k.y),lower:Math.atan2(-f.z,-f.y)});
 }
 return a.gait={bones,hip,legs,chest:bones.get('chest'),head:bones.get('head')};
}

// Three alternating steps per tile. The parity of the actual departure
// tile carries the supporting leg through a turn without reading the route.
function crewStride(u,p,phase,duration){
 const travel=p.travel??p.progress;
 if(!Number.isFinite(travel))return phase*1.5/duration%1;
 // Consecutive berth and serial numbers used to cancel each other.
 // Choose a lead foot and a small advance or delay per worker. Only
 // change the offset during handover, never in the middle of a plant.
 const serial=u.serial||0,mark=serial*.61803398875,half=Math.round(mark);
 const start=(u.ix||0)+(u.iy||0)+serial+half;
 const spread=easeCrew((Math.min(travel,1-travel)-.065)/.16);
 const offset=Math.sin(Math.PI*(mark-half))*(.012+.066*spread);
 return (1+((start&1)+3*travel)%2*.5+offset)%1;
}
function walkCrew(row,rig,t,loaded,heavy,profile,healing,serial,relief,strain,side){
 const {lean,lag,toolRange}=profile;
 const take=Math.sin(2.39996*serial);
 const delay=lag+.067*take+(heavy?.14:loaded?.076:0);
 const angle=2*Math.PI*t,drive=Math.sin(angle),weight=Math.cos(angle);
 const injuredSide=(serial+side)%2?1:-1;
 const settle=strain*(.017+.011*injuredSide*weight);
 const pelvis=.442-.022*drive*drive-(heavy?.007:loaded?.004:0)-settle;
 const shift=.008*weight,turn=-(loaded?.057:.096)*Math.sin(angle-.42*delay);
 const pitch=(loaded?lean+(heavy?.054:0):.073)+.013*Math.cos(2*angle-.38);
 const {hip,chest,head}=rig;
 // Lean over the belt. Banking the whole model around its feet also tips
 // the planted sole and throws the head and the crystal from side to side.
 hip.rotation.set(0,0,0);
 row.body.position.x=shift;
 if(!healing){
   chest.rotation.set(pitch,turn,.009*weight);
   head.rotation.set(-.62*pitch,-.76*turn,-.009*weight);
 }
 const minDrop=.204;
 let support=0,clearance=0;
 for(const l of rig.legs){
   const {sign}=l;
   const q=(2*t+(sign>0?0:1))%2;
   // Roll over the toe, fold the knee, then extend into heel contact.
   const toe=easeCrew((q-.115)/.545)*(1-easeCrew((q-.72)/.48));
   const heel=easeCrew((q-1.10)/.35)*(1-easeCrew((q-1.50)/.26));
   const swing=q>.5&&q<1.5?Math.sin(Math.PI*(q-.5))**2:0;
   const boot=.46*toe-.14*heel;
   const [,height,front,back]=l.sole;
   const sole=height*Math.cos(boot)+(boot>0?front+.118*boot:-back)*Math.sin(boot);
   const wave=sign*drive;
   // Counter actual tile travel under the flat sole. All three models
   // share a .61 rig scale and the renderer's .70 trooper scale.
   const distance=q<1?q:q-2;
   const flat=1-easeCrew((Math.abs(distance)-.10)/.105);
   const follow=-.013-.248*wave*(1-.246*wave*wave)-.055*swing;
   l.z=follow+flat*(-.028-distance/(3*.61*.70)-follow);
   l.pitch=boot;
   l.lift=sole+(loaded?.063:.079)*swing;
   if(relief){
     // The samples include the lateral body shift. Follow the slope
     // under each boot, fading the pitch as the knee comes forward.
     const lane=sign*.125,center=l.z-.025*boot,heelZ=-.06,tipZ=front+.047;
     const rear=relief(lane,center+heelZ),tip=relief(lane,center+tipZ);
     const grade=(tip-rear)/(tipZ-heelZ);
     const slope=Math.max(-.44,Math.min(.44,grade))*(1-.7*swing);
     // Keep the higher edge clear when the step is steeper than the ankle.
     const ground=Math.max(-.15,Math.min(.16,Math.max(rear-heelZ*slope,tip-tipZ*slope)));
     l.pitch-=Math.atan(slope);
     l.lift+=ground+sole*(Math.sqrt(1+slope*slope)-1);
     support+=ground*easeCrew(.5+.9*sign*weight);
     clearance=Math.max(clearance,l.lift-l.thigh.position.y+minDrop);
   }
 }
 hip.position.y=Math.max(Math.min(.50,clearance),pelvis+Math.max(-.063,Math.min(.074,support)));
 for(const l of rig.legs){
   const {sign,thigh,shin,foot,a,b,width,upper,lower,z}=l;
   const x=sign*.103-thigh.position.x-shift;
   // At a terrace lip the boots can straddle different levels. Keep
   // a little flex in the trailing knee instead of locking or stretching.
   const limit=Math.sqrt((a+b-.001)**2+width*width-x*x-z*z);
   const down=Math.max(minDrop,Math.min(limit,hip.position.y+thigh.position.y-l.lift));
   const drop=Math.sqrt(down*down+x*x-width*width);
   const roll=Math.atan2(x,down)-Math.atan2(width,drop);
   const knee=Math.acos(Math.max(-1,Math.min(1,(drop*drop+z*z-a*a-b*b)/(2*a*b))));
   const reach=Math.atan2(-z,drop)-Math.atan2(b*Math.sin(knee),a+b*Math.cos(knee));
   const flex=reach-upper,bend=knee+upper-lower;
   thigh.rotation.set(flex,0,roll,'ZXY');
   shin.rotation.set(bend,0,0);
   foot.rotation.set(l.pitch-flex-bend,l.sole[0],-roll,'XZY');
   // A short opposite arm swing keeps the held tool close to the pack.
   if(healing)continue;
   const arm=sign*Math.sin(angle-delay);
   const arc=(heavy?.135:loaded?.17:.31)*(sign<0?toolRange:1);
   l.arm.rotation.set(-.12-arc*arm,0,sign*.052);
   const catchUp=sign*Math.sin(angle-delay-.18);
   l.elbow.rotation.set(-.19-.11*Math.max(0,catchUp),0,0);
 }
}

function saveTransform(base,v){base.push(v,v.x,v.y,v.z,v.order)}

export function crewStrain302(u,time){
  if(!(u.hp>0&&u.hp<u.maxhp&&Number.isFinite(u.maxhp)))return 0;
  const loss=1-u.hp/u.maxhp;
  const amount=loss*(.35+.65*loss*(3-2*loss));
  // Ease from the last authored pose, even when scrubbing in reverse.
  // No previous-frame state or dependence on the rendering frame rate.
  const hit=u.impact,strike=u.foreman?null:u.strike;
  let release=(u.crewSpawnAt??-Infinity)+.75;
  if(Number.isFinite(hit?.at)&&hit.at<=time)release=Math.max(release,hit.at+(hit.result?hitSpan(hit):.24));
  if(Number.isFinite(strike?.at)&&strike.at<=time){
    const span=Number.isFinite(strike.duration)&&strike.duration>0?strike.duration:.19;
    release=Math.max(release,strike.at+span);
  }
  if(Number.isFinite(u.healedAt)&&u.healedAt<=time)release=Math.max(release,u.healedAt+.8);
  const handoff=u.carry?u.loadedAt:u.unloadedAt;
  if(Number.isFinite(handoff)&&handoff<=time)release=Math.max(release,handoff+(u.carry?.44:.90));
  return amount*easeCrew((time-release)/.18);
}

function braceCrew302(row,rig,u,cycle,moving,amount,height,depth){
  const {chest,head,legs}=rig;
  const side=((u.serial||0)+(u.side||0))%2?1:-1;
  const support=moving?.5+.5*side*Math.cos(2*Math.PI*cycle):.5;
  const pitch=amount*(u.carry?.157:.219)*(.86+.29*support);
  const bank=-side*amount*(.092+.079*support);
  chest.rotation.x+=pitch;
  chest.rotation.z+=bank;
  head.rotation.x+=amount*(moving?.049:.099);
  head.rotation.z-=bank*.62;
  if(u.carry&&!moving){
    // Moving cargo uses the normal full socket solve below. At rest only
    // transfer the extra lean, leaving the fitted idle placement intact.
    const point=row.cargo.position,h=height-.64,c=Math.cos(pitch),s=Math.sin(pitch);
    const vertical=h*Math.cos(bank);
    point.z+=vertical*s+depth*(c-1);
    point.y+=vertical*c-h-depth*s;
    point.x-=h*Math.sin(bank);
  }
  // The low shoulder trails. The other arm draws in to brace the body.
  for(const leg of legs){
    const weak=leg.sign===side,arm=leg.arm.rotation;
    arm.x-=amount*((weak?.65:.47)*arm.x+pitch*.6+(weak?0:.19));
    arm.z-=bank*.72;
    leg.elbow.rotation.x-=amount*(weak?.058:.42);
  }
}

export function poseCrew(row,u,p,time,reduced,terminal,pose,clock){
 const a=row.external,d=a.durations;
 // AnimationMixer skips writes for unchanged keys on paused or scrubbed frames.
 // Undo the last additive layer before sampling any clip, including an exit.
 const base=a.crewBase;
 if(base){
   for(let i=base.length-5;i>=0;i-=5)base[i].set(base[i+1],base[i+2],base[i+3],base[i+4]);
   base.length=0;
 }
 row.g.userData.unitArt.awareness=row.g.userData.unitArt.crewBeat=null;
 const profile=profiles[row.art.u.id],{tempo,lean,height,depth}=profile;
 const loaded=!!u.carry,heavy=heavyLoad(u.carry)&&!terminal,working=u.mode==='mining',phase=time+(u.serial||0)*.127;
 const reaction=crewReaction(u,time,reduced);
 // A .72 s haul sometimes ends just before the next .05 s battle tick.
 // Hold its last support pose across that gap, without advancing the actor.
 const gap=time-u.stepAt-u.stepDuration;
 const moving=p.moving||(!reduced&&p.travel===1&&gap>=0&&gap<=.05);
 const cycle=moving?crewStride(u,p,phase,d.walk):0;
 let state='idle',clip='idle',t=phase%d.idle;
 if(terminal){
   state=clip=terminal.name;t=reduced?d[clip]:time-terminal.at;
 }else if(reaction){
   state=clip=reaction.name;
   // Strike is stamped on contact. Skip the mining wind-up.
   t=d[clip]*(clip==='attack'?.47+.53*reaction.progress:reaction.progress);
 }else if(working){
   state='mine';clip=a.scene?'idle':'attack';t=a.scene?0:(phase*tempo%1)*d.attack;
 }else if(moving||loaded){
   state=loaded?'haul':'walk';
   if(moving)clip='walk';
 }
 const contact=!reduced&&!terminal&&u.impact?.result?contactPose(u,time,row.g.rotation?.y):null;
 const mobileHit=!!(contact&&state==='hit'&&a.scene&&moving&&!working);
 if(mobileHit)clip='walk';
 else if(contact&&state==='hit'&&a.scene){clip='idle';t=0}
 if(clip==='walk')t=cycle*d.walk;
 if(reduced&&!terminal)pose(row,'idle',0);
 else pose(row,clip,t);
 const rig=a.scene&&!reduced&&!terminal&&crewRig(a,row.art.u.id);
 if(rig){
   // Several clips only key one arm or the torso. Restore every overlay
   // before the next mixer sample, including an unchanged or paused key.
   const saved=a.crewBase??=[];
   saveTransform(saved,rig.hip.position);
   for(const bone of rig.bones.values())saveTransform(saved,bone.rotation);
 }
 // A deposit heal may overlap the next departure. Keep its upper-body
 // clip while the feet continue on the same clock as a normal departure.
 const stride=rig&&moving&&!working&&(!reaction||mobileHit||state==='heal');
 const load=transferBeat(u,time,reduced,terminal);
 const reset=resetBeat(u,time,reduced,terminal);
 const strain=rig&&!working&&!reaction&&!contact&&!load&&!reset?crewStrain302(u,time):0;
 if(stride)walkCrew(row,rig,cycle,loaded,heavy,profile,state==='heal',u.serial||0,p.moving?p.footRelief:null,strain,u.side||0);
 row.g.userData.unitArt.motion=state;
 row.g.userData.unitArt.mineVariant=null;
 if(a.scene&&!reduced&&!terminal&&(!reaction||mobileHit)){
   if(working)workPose(row,u,time,clock);
   else if(!moving){
     const {air,late,look,drift}=restCycle(row.art.u.id,u,time);
     const joints=crewBones(a),b=loaded?.62:1;
     // Write absolute deltas against a fixed resting frame. A mixer may
     // skip a key with the same value on consecutive paused frames.
     const apply=(name,x,y,z)=>{
       const bone=joints.get(name);if(!bone)return;
       bone.rotation.set(x*b,y*b,z*b);
     };
     apply('chest',.054-.068*air,.039*drift,.014*drift);
     apply('head',-.046+.044*late,.204*look-.03*drift,-.033*look);
     for(const side of [-1,1]){
       const l=side>0?'left_':'right_';
       apply(l+'upper_arm',-.093-.037*late,.026*look,side*(.052+.042*late));
       apply(l+'forearm',-.133-.071*late,0,0);
     }
     row.body.position.x=.011*drift*b;
   }
 }
 row.body.rotation.x=loaded&&!terminal&&!reduced&&!stride?lean+(heavy?.071:0):0;
 row.g.userData.unitArt.reaction=contact?.result;
 row.g.userData.unitArt.responseIndex=contact?.take;
 if(contact&&a.scene){
   const full=state==='hit';
   if(full){
     const joints=crewBones(a);
     for(const [name,angles] of Object.entries(contact.delta)){
       if(mobileHit&&!['head','chest'].includes(name))continue;
       const joint=joints.get(name);
       if(joint)joint.rotation.set(...angles.map(v=>v*Math.PI/180*.88));
     }
   }else{
     row.body.rotation.x+=contact.pitch*.006;
     row.body.rotation.z=contact.roll*.006;
   }
   row.body.position.x+=contact.shift[0]*.76;
   row.body.position.z+=contact.shift[1]*.76;
 }
 row.cargo.visible=loaded&&!terminal;
 fitPack(row,heavy);
 // A loaded pack settles after each footfall. Keep the cargo motion
 // absolute so a paused or scrubbed battle cannot accumulate transforms.
 const hauling=loaded&&!terminal&&(!reaction||mobileHit)&&!reduced&&moving&&!working;
 row.cargo.position.set(0,height,depth);
 row.cargo.rotation.z=hauling?.084*Math.sin(4*Math.PI*cycle-.57):0;
 if(strain)braceCrew302(row,rig,u,cycle,stride,strain,height,depth);
 if(stride&&loaded){
   // The crystal and GLB are siblings. Follow the pack from its chest
   // pivot, including the actual upper-body reaction on mobile hits.
   const point=row.cargo.position;
   point.set(heavy?-.056:0,height-.64,depth);
   point.applyEuler(rig.chest.rotation).add(rig.chest.position).add(rig.hip.position);
 }
 // Keep a double load astride the pack, even at the crest of a step.
 row.cargo.rotation.y=reduced?0:heavy?.13*Math.sin(phase*1.7):phase*1.7;
 row.g.userData.unitArt.transfer=load?.phase;
 if(load&&a.scene){
   const {q,settle,bend,lock}=load;
   const leading=((u.serial||0)%2?1:-1);
   row.body.rotation.y+=leading*.13*settle;
   row.body.position.z+=.031*bend;
   if(!loaded&&(!reaction||reaction.name==='heal')){
     row.body.rotation.y-=leading*.185*Math.sin(Math.PI*q)**2;
     row.body.rotation.x-=.081*lock;
   }
   row.cargo.position.x=leading*.09*(1-q)**2;
   if(loaded){
     row.cargo.position.y+=(heavy?.083:.139)*settle-.24*(1-q)**3;
     row.cargo.position.z+=.31*(1-q)**2;
     row.cargo.rotation.z+=.24*lock;
   }
   if(!reaction||reaction.name==='heal'){
     row.body.position.y-=(heavy?.062:.043)*settle;
     row.body.rotation.x+=.185*bend-.067*lock;
     row.body.rotation.z=.048*lock;
     const joints=crewBones(a),grip=row.art.u.id==='T-astra'?.72:1;
     for(const j of [-1,1]){
       const arm=j>0?'left_':'right_';
       const drop=settle*(j===leading?.21:.11);
       joints.get(arm+'thigh')?.rotation.set(-drop,0,.046*j*settle);
       joints.get(arm+'shin')?.rotation.set(1.86*drop,0,0);
       joints.get(arm+'foot')?.rotation.set(-.86*drop,0,-.046*j*settle);
       joints.get(arm+'upper_arm')?.rotation.set(-.55*settle*grip,.17*j*settle,j*.29*settle);
       joints.get(arm+'forearm')?.rotation.set(-.67*settle+.15*lock,0,0);
     }
   }
 }
 if(heavy&&(!stride||load))row.cargo.position.x-=.056;
 if(reset&&!working&&(!reaction||reaction.name==='heal')){
   const pivot=stride?rig.chest:row.body;
   pivot.rotation.z+=.087*reset;
   pivot.rotation.x-=.09*Math.abs(reset);
   if(!stride)row.body.position.y-=.019*Math.abs(reset);
 }
}

// The miner may already have left. Overlay only a small upper-body release.
export function resetBeat(u,time,reduced,terminal){
 const t=(time-u.unloadedAt-.41)/.49;
 if(reduced||terminal||u.carry||!Number.isFinite(u.unloadedAt)||!(t>0&&t<1))return 0;
 return (u.serial%2?1:-1)*Math.sin(Math.PI*t)**2;
}

// The authoritative contact clock is passed in by the field renderer. This
// fallback also runs in the isolated art viewer, without the battle globals.
export function mineBeat(u,time,battle){
 const progress=Number.isFinite(u.progress)
   ?u.progress+Math.max(0,time-(battle?.elapsed??time))*(u.workRate||0):time;
 const cycles=battle?.cycles??(progress+((u.variant||0)%3)*.12);
 const phase=cycles-Math.floor(cycles),i=(Math.floor(cycles)+(u.serial||0))%4;
 const ease=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x)};
 const c=battle?.contact??.64,peak=[.35,.41,.28,.38][i];
 const draw=ease(phase/peak)*(1-ease((phase-peak)/(c-peak)));
 const hit=ease((phase-peak)/(c-peak))*(1-ease((phase-c-.028)/(.972-c)));
 const pull=Math.sin(Math.PI*Math.min(1,Math.max(0,(phase-c)/(1-c))));
 return {phase,i,draw,hit,pull};
}
function workPose(row,u,time,clock){
 const rig=row.external;
 crewBones(rig);
 const {i,draw,hit,pull,phase}=mineBeat(u,time,clock);
 const id=row.art.u.id,drill=id==='T-union',fork=id==='T-astra';
 const [lift,bank,bend]=[[1,-6,16],[.71,10,22],[1.23,5,12],[.88,-13,19]][i];
 const set=(k,x,y=0,z=0)=>rig.joints.get(k).rotation.set(x*Math.PI/180,y*Math.PI/180,z*Math.PI/180);
 // Cock and recover the tool on different planes. All four swings
 // keep the authored contact phase, even as crowding changes the clock.
 const cant=[-1,.61,.87,-.46][i],follow=Math.sin(Math.PI*phase)**2;
 const force=hit*lift,raise=draw*lift,lean=10+hit*(drill?19:27)-11*raise;
 const twist=13*draw-17*hit+cant*(11*draw-8*pull),brace=bend*hit+6+4*raise;
 // Contact, compression, then wrist recovery. Follow the ore clock, even
 // when crowding slows the worker down or command time is fast-forwarded.
 const release=Math.max(0,(phase-(clock?.contact??.64))/(1-(clock?.contact??.64)));
 const recoil=Math.sin(Math.PI*release)*(1-release)**2*lift;
 const buzz=drill?Math.sin(109*time)*hit*1.8:0;
 set('pelvis',lean*.24,twist*.35,-4*draw);
 set('chest',lean*.76+buzz-11*recoil,twist*.65,bank*(draw*.6+hit*.53));
 set('head',9-lean*.58+5*recoil+3*pull,-twist*.6-7*cant*pull,-.54*bank*hit);
 const upper=-24-(drill?24:59)*raise-(drill?45:38)*hit+12*pull;
 const elbow=-27-39*raise+12*force;
 set('right_upper_arm',upper,-4*hit,-7-12*draw);
 set('right_forearm',elbow-21*recoil,4*hit,-7*pull);
 const pitch=fork?18+65*hit:drill?-24-24*hit:-22-29*draw+13*hit;
 set('right_hand',pitch-upper-elbow-lean+buzz+14*recoil,6*force,bank*draw-8*pull);
 set('left_upper_arm',-18-(drill?33:12)*hit-13*pull,9*draw,12+9*raise+cant*14*follow);
 set('left_forearm',-34-20*hit-14*recoil,-9-24*force);set('left_hand',-8,5,0);
 for(const s of [-1,1]){
   const side=s<0?'right_':'left_',step=s*(6+5*hit),k=brace*(s>0?1:.73);
   set(side+'thigh',-k-step,s*2,4*s);set(side+'shin',k*1.83);set(side+'foot',step-k*.83,0,-4*s);
 }
 row.g.userData.unitArt.mineVariant=i;
 row.body.position.y=-.39*(1-Math.cos(brace*Math.PI/180));
 row.body.position.z=.103*hit-.024*raise-.054*recoil;
 row.body.position.x=bank*.002*(raise-.82*hit)+.009*pull+cant*.029*follow;
}

// Cargo transfer uses the production pickup and bank clocks, including
// deliveries that restored HP. No second resource or heal event.
export function transferBeat(u,t,reduced,terminal){
 if(reduced||terminal)return null;
 const loaded=!!u.carry,age=t-((loaded?u.loadedAt:u.unloadedAt)??Infinity);
 const span=loaded?.44:.52;
 if(!(age>=0&&age<span))return null;
 const f=age/span,settle=Math.sin(Math.PI*f)**2;
 return {phase:loaded?'load':'unload',q:f,settle,
    bend:settle*(loaded?1:-.69),lock:Math.sin(Math.PI*2*f)*settle};
}

// Group actual steps by destination and undirected edge, never by future
// routes. A right-hand pass separates opposing streams. Endpoints stay fixed.
export function crewTraffic(units,time){
 const tiles=new Map(),edges=new Map(),offsets=new Map();
 for(const u of units){
   if(u.hp<=0||u.mode==='mining'||!Number.isFinite(u.stepAt))continue;
   const progress=(time-u.stepAt)/(u.stepDuration||.47);
   if(!(progress>0&&progress<1))continue;
   const dx=u.x-u.ix,dy=u.y-u.iy,length=Math.hypot(dx,dy);
   if(!(length>0))continue;
   const from=u.ix+10*u.iy,to=u.x+10*u.y;
   const key=Math.min(from,to)*100+Math.max(from,to);
   const row={u,dx:dx/length,dy:dy/length,progress,from,to,key};
   if(!tiles.has(to))tiles.set(to,[]);
   tiles.get(to).push(row);
   edges.set(key,(edges.get(key)||0)|(from<to?1:2));
 }
 for(const group of tiles.values()){
   group.sort((a,b)=>a.u.side-b.u.side||a.u.serial-b.u.serial);
   for(let n=0;n<group.length;n++){
     const {u,dx,dy,progress,key}=group[n];
     const crossing=edges.get(key)===3;
     if(!crossing&&group.length===1)continue;
     const slot=group.length===1?0:2*n/(group.length-1)-1;
     const arc=Math.sin(Math.PI*progress)**2;
     const lane=arc*(crossing?.085+.035*slot:.112*slot);
     offsets.set(u,{x:-dy*lane,y:dx*lane});
   }
 }
 return offsets;
}

// The actor loop has just sampled every walk, cargo socket and transfer. One
// worker per side can acknowledge an escort or duck at an actual allied hit.
// Never use an elite's facing, aim, orders, paths or other planning state.
const easeCrew=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
function crewJoints(row){
 const joints=crewBones(row.external),base=row.external.crewBase??=[];
 return (name,x,y=0,z=0)=>{
   const r=joints.get(name)?.rotation;
   if(!r)return;
   saveTransform(base,r);r.set(r.x+x,r.y+y,r.z+z);
 };
}
function acknowledge(row,look,nod,duck,turn){
 const {squire,body,cargo}=row;
 row.g.userData.unitArt.awareness=duck?'duck':'escort';
 if(squire){
   // The sensor leads a short bank. On contact, fold both wings and drop
   // the hull, carrying the socket and its crystal with it.
   squire.eye.position.x+=.016*turn*look;
   body.rotation.y+=.39*look*turn;
   body.rotation.x+=.13*duck+.12*nod-.055*look;
   body.position.y-=.082*duck;
   for(let j=0;j<2;j++)squire.wings[j].rotation.z+=(j?1:-1)*.23*duck+.11*look*turn;
   return;
 }
 const add=crewJoints(row);
 add('head',.23*duck-.19*look+.23*nod,.54*look*turn,-.07*turn*look);
 add('chest',.26*duck-.045*look,.13*look*turn,.09*turn*duck);
 if(duck){
   // Flex around the ongoing stride, keeping the foot pitch and gait clock.
   const bend=.32*duck;
   for(const side of ['left_','right_']){
     add(side+'thigh',-bend);add(side+'shin',2*bend);add(side+'foot',-bend);
     add(side+'upper_arm',-.34*duck);add(side+'forearm',-.27*duck);
   }
   // The thigh is longer than the shin on all three rigs. Ease the hips
   // back over the feet as the knees fold.
   body.position.y-=.026*duck*duck;
   body.position.z-=.017*duck;
   cargo.position.z+=.105*duck;
   cargo.position.x-=.033*turn*duck;
 }
}

// Work in the local frame of the assigned berth. The outside carrier can
// dock along any edge. Neither the camera nor the next mining route matters.
function dockBearing(row,point){
 if(!point)return Math.PI;
 const {position,rotation}=row.g;
 return Math.atan2(point.x-position.x,point.z-position.z)-rotation.y;
}
// Recruits and replacement chiefs step out of the hatch. The tactical
// root and shadow stay on the berth, and any actual step or hit owns the rig.
function disembark(row,u,age,ship,low){
 const {body,squire}=row,info=row.g.userData.unitArt;
 const lead=(u.serial+u.side)%2?1:-1,chief=!!u.foreman;
 const astra=info.id==='T-astra',comet=info.id==='T-black_comet';
 const t=age/((chief?.55:.61)+(astra?.064:comet?-.035:0)+.012*(u.serial%3));
 if(!(t>=0&&t<1))return false;
 const a=dockBearing(row,ship),side=Math.sin(a),back=Math.cos(a);
 const exit=1-easeCrew(t/(squire?.72:.45));
 const land=easeCrew((t-.28)/.20)-easeCrew((t-.48)/(astra?.46:.33));
 const lift=easeCrew((t-.44)/.29)-easeCrew((t-.73)/.27);
 info.crewBeat=chief?'foreman-return':'step-off';
 body.position.x+=.56*side*exit;
 body.position.z+=.56*back*exit;
 if(squire){
   const open=1-easeCrew((t-.09)/.48);
   body.position.y+=.13*land-.17*exit-.032*lift;
   body.rotation.x+=.21*exit-.12*land;
   body.rotation.z+=lead*(.18*land-.064*lift);
   for(let i=0;i<2;i++){
     const wing=squire.wings[i],sign=i?1:-1;
     wing.rotation.z+=sign*(.94*open-.18*land);
     wing.position.x-=sign*.05*open;
     if(!low)wing.rotation.y+=sign*.37*open;
   }
   if(chief)squire.eye.position.x+=.018*lead*lift;
   return true;
 }
 const add=crewJoints(row),brace=land*(comet?.4:astra?.21:.31);
 const high=1-easeCrew(t/.43);
 body.position.y+=(astra?.42:comet?.21:.32)*high-.20*brace*brace;
 add('chest',brace-.085*lift,-.18*side*exit,lead*(comet?.21:.09)*land);
 add('head',-.52*brace-(chief?.19:.085)*lift,-.36*side*exit,lead*.09*lift);
 for(const sign of [-1,1]){
   const limb=sign>0?'left_':'right_',front=sign===lead;
   const knee=brace+(front?.25*high:.39*(1-easeCrew((t-.22)/.38)));
   const kick=front?.31*high:-.29*(1-easeCrew((t-.17)/.43));
   add(limb+'thigh',-knee-kick);
   add(limb+'shin',2*knee);
   add(limb+'foot',kick-knee);
   add(limb+'upper_arm',kick-.27*land-(chief&&sign>0?.44*lift:0),0,
     sign*(astra?.48:comet?.29:.17)*(high+land));
   if(!low)add(limb+'forearm',-.36*land-(chief&&sign>0?.63*lift:0));
 }
 return true;
}

// Only the load that crossed the target gets the closing beat. Anchor its
// witness by final cell and serial, independent of draw order and replay time.
function bankSalute(battle,time,actors,ships,low){
 const side=battle.winner,t=Math.min(1.25,time-battle.elapsed);
 if(battle.phase!=='ended'||battle.endReason!=='ore-goal'||!(t>.39)||!(side===0||side===1))return;
 const eligible=u=>u.side===side&&u.hp>0&&!u.hidden&&u.live!==false;
 const last=battle.troops?.find(u=>eligible(u)&&u.goalAt===battle.elapsed&&u.unloadedAt===battle.elapsed&&!u.carry);
 if(!last)return;
 const available=u=>{
   const r=actors.get(u);
   if(r?.g.visible&&!r.exit&&(r.external?.scene||r.squire)&&
      ['idle','walk','haul','heal'].includes(r.g.userData.unitArt.motion))return r;
 };
 const row=available(last);
 if(!row)return;
 const a=dockBearing(row,ships?.[side]?.g?.position);
 const flank=Math.sin(a);
 const look=easeCrew((t-.39)/.36),nod=easeCrew((t-.69)/.17)-easeCrew((t-.86)/.23);
 const wave=easeCrew((t-.78)/.24)-.33*easeCrew((t-1.03)/.21);
 // Let the bank, heal and empty harness settle before lifting the free arm.
 if(row.squire){
   row.body.rotation.x-=.29*look-.21*nod;
   row.body.rotation.y+=.44*flank*look;
   for(let i=0;i<2;i++)row.squire.wings[i].rotation.z+=(i?1:-1)*.53*wave;
 }else{
   const add=crewJoints(row);
   add('head',-.39*look+.26*nod,.53*flank*look);
   add('chest',-.12*look,.18*flank*look);
   add('left_upper_arm',-.91*wave,0,.45*wave);
   if(!low)add('left_forearm',-.71*wave);
 }
 row.g.userData.unitArt.crewBeat='bank-goal';
 if(t<=.76)return;
 let witness,best=4;
 for(const u of battle.troops){
   if(u===last||!eligible(u)||u.mode==='mining')continue;
   const d=(u.x-last.x)**2+(u.y-last.y)**2;
   if(d<best||d===best&&(!witness||u.serial<witness.serial)){witness=u;best=d}
 }
 const peer=witness&&available(witness);
 if(!peer)return;
 const face=Math.sin(dockBearing(peer,row.g.position));
 const answer=easeCrew((t-.76)/.22),dip=easeCrew((t-.91)/.15)-easeCrew((t-1.06)/.19);
 if(peer.squire){
   peer.body.rotation.x+=.26*dip-.11*answer;
   peer.squire.eye.position.x+=.019*answer*face;
 }else crewJoints(peer)('head',.32*dip-.11*answer,.68*answer*face);
 peer.g.userData.unitArt.crewBeat='bank-answer';
}
// Lock an onlooker to a resolved hit, even if workers cross mid-reaction.
// Keep only its serial and relative direction, never a rig or battle object.
const responders=new WeakMap();
export function crewAwareness(battle,time,actors,reduced=false,ships,low=false){
 const crews=[[],[]];
 for(const u of battle.troops||[]){
   const row=actors.get(u);
   if(!row)continue;
   const info=row.g.userData.unitArt;
   info.awareness=info.crewBeat=null;
   if(reduced||!(time>=0)||battle.winner!=null||row.exit||u.hidden||u.hp<=0||!row.g.visible||
      !(row.external?.scene||row.squire)||info.transfer||resetBeat(u,time)||
      !['idle','walk','haul'].includes(info.motion))continue;
   if(u.crewSpawnAt!=null&&time-u.crewSpawnAt<.7&&u.stepAt==null&&!u.carry&&info.motion==='idle'&&
      !(u.strike?.at>=u.crewSpawnAt||u.impact?.at>=u.crewSpawnAt)&&
      disembark(row,u,time-u.crewSpawnAt,ships?.[u.side]?.g?.position,low))continue;
   crews[u.side].push(u);
 }
 if(reduced)return;
 if(battle.winner!=null)return bankSalute(battle,time,actors,ships,low);
 for(const [side,crew] of crews.entries()){
   if(!crew.length)continue;
   let observer,strength=0,flank=0;
   const witness=(target,hit)=>{
     const age=time-hit?.at;
     if(target.side!==side||target.hidden||!(age>=.07&&age<.75)||
       (hit.result!=='hit'&&hit.result!=='predicted'))return;
     if(!responders.has(hit)){
       let nearest=null;
       for(const u of crew){
         if(!u.carry||u===target||hit.at<u.loadedAt)continue;
         const g=actors.get(u).g,p=g.position,yaw=g.rotation.y;
         const mid=((battle.boardSize??8)-1)/2,dx=hit.x-mid-p.x,dz=hit.y-mid-p.z,d=Math.hypot(dx,dz);
         if(!(d<1.85)||nearest&&(d>nearest.d||d===nearest.d&&u.serial>=nearest.serial))continue;
         const facing=Math.sign(dx*Math.cos(yaw)-dz*Math.sin(yaw));
         nearest={serial:u.serial,d,facing};
       }
       responders.set(hit,nearest);
     }
     const near=responders.get(hit);
     if(!near)return;
     const u=crew.find(u=>u.serial===near.serial&&u.carry);
     if(!u)return;
     const take=(u.serial+(hit.take||0))%4,t=age-.07-.023*take;
     const pulse=easeCrew(t/(.12+.018*take))*(1-easeCrew((t-.20)/(.33+.025*take)));
     const k=pulse*easeCrew((1.85-near.d)/.78)*(hit.result==='predicted'?1:.83);
     if(k>strength){
       observer=u;strength=k;flank=near.facing||((take&1)?1:-1);
     }
   };
   for(const v of battle.captains||[])if(v.live!==false)witness(v,v.impact);
   for(const v of battle.troops||[])if(v.hp>0)witness(v,v.impact);
   for(const v of battle.fallen||[])witness(v,v.lastHit);
   if(observer){
     acknowledge(actors.get(observer),0,0,strength,flank);
     continue;
   }
   // Stagger crews, then vary how long each worker watches and whether
   // they acknowledge the escort with a nod before looking back.
   const phase=time/2.08+side*.51,slot=Math.floor(phase);
   crew.sort((a,b)=>a.serial-b.serial);
   const u=crew[slot%crew.length],take=(u.serial+Math.floor(slot/crew.length))%4;
   const age=(phase-slot)*2.08-.16-.09*take;
   if(!(age>0&&age<1.22))continue;
   const row=actors.get(u),p=row.g.position,yaw=row.g.rotation.y;
   let angle=0,nearest=2.16;
   for(const v of battle.captains||[]){
     if(v.side!==side||v.live===false||v.hidden)continue;
     const g=actors.get(v)?.g;
     if(!g?.visible||g.userData.dropHeight>0)continue;
     const dx=g.position.x-p.x,dz=g.position.z-p.z,d=Math.hypot(dx,dz);
     if(d<.1||d>=nearest)continue;
     const a=Math.atan2(dx,dz)-yaw;
     angle=Math.atan2(Math.sin(a),Math.cos(a));nearest=d;
   }
   const gate=easeCrew((2.16-nearest)/.65)*easeCrew((2.72-Math.abs(angle))/.83);
   if(!gate)continue;
   const look=gate*easeCrew(age/(.22+.04*take))*(1-easeCrew((age-.51-.076*take)/.46));
   const nod=(take%2?1:.38)*look*easeCrew((age-.34)/.16)*(1-easeCrew((age-.50)/.26));
   if(look)acknowledge(row,look,nod,0,Math.max(-1,Math.min(1,angle)));
 }
}
