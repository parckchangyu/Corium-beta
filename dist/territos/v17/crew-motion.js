import {contactPose,hitSpan} from './impact-art.js';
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

// Tempo, forward lean and the visible cargo anchor above each pack.
const profiles={
 'T-union':[1.68,.09,.946,-.222],
 'T-black_comet':[1.34,.16,1.035,-.253],
 'T-astra':[1.21,.055,.907,-.223]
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

export function poseCrew(row,u,p,time,reduced,terminal,pose,clock){
 const a=row.external,d=a.durations;
 // AnimationMixer skips writes for unchanged keys on paused or scrubbed frames.
 // Undo the last additive layer before sampling any clip, including an exit.
 const base=a.crewBase;
 if(base){
   for(let i=0;i<base.length;i+=4)base[i].set(base[i+1],base[i+2],base[i+3]);
   base.length=0;
 }
 row.g.userData.unitArt.awareness=null;
 const [tempo,lean,height,depth]=profiles[row.art.u.id];
 const loaded=!!u.carry,heavy=heavyLoad(u.carry)&&!terminal,working=u.mode==='mining',phase=time+(u.serial||0)*.127;
 const reaction=crewReaction(u,time,reduced);
 let state='idle',clip='idle',t=phase%d.idle;
 if(terminal){
   state=clip=terminal.name;t=reduced?d[clip]:time-terminal.at;
 }else if(reaction){
   state=clip=reaction.name;
   // Strike is stamped on contact. Skip the mining wind-up.
   t=d[clip]*(clip==='attack'?.47+.53*reaction.progress:reaction.progress);
 }else if(working){
   state='mine';clip=a.scene?'idle':'attack';t=a.scene?0:(phase*tempo%1)*d.attack;
 }else if(p.moving||loaded){
   state=loaded?'haul':'walk';
   if(p.moving){clip='walk';t=(phase*(loaded?.88:1.12))%d.walk}
 }
 const contact=!reduced&&!terminal&&u.impact?.result?contactPose(u,time,row.g.rotation?.y):null;
 const mobileHit=!!(contact&&state==='hit'&&a.scene&&p.moving&&!working);
 if(mobileHit){clip='walk';t=(phase*(loaded?.88:1.12))%d.walk}
 else if(contact&&state==='hit'&&a.scene){clip='idle';t=0}
 if(reduced&&!terminal)pose(row,'idle',0);
 else pose(row,clip,t);
 row.g.userData.unitArt.motion=state;
 row.g.userData.unitArt.mineVariant=null;
 if(a.scene&&!reduced&&!terminal&&(!reaction||mobileHit)){
   if(working)workPose(row,u,time,clock);
   else if(!p.moving){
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
   else if(p.moving){
     const step=t/d.walk*Math.PI*2,cycle=Math.floor(phase*(loaded?.88:1.12)/d.walk);
     const accent=[1,-.4,-1,.7][cycle%4]*Math.sin(step*.5)**2;
     row.body.rotation.z=(loaded?.046:.025)*Math.sin(step)+accent*.025;
     row.body.rotation.y=.051*accent;
     row.body.position.y=.014*(1-Math.cos(2*step));
   }
 }
 row.body.rotation.x=loaded&&!terminal&&!reduced?lean+(heavy?.071:0):0;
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
 const moving=loaded&&!terminal&&(!reaction||mobileHit)&&!reduced&&p.moving&&!working;
 const beat=moving?4*Math.PI*t/d.walk:0;
 row.cargo.position.set(0,height,depth);
 row.cargo.rotation.z=moving?.084*Math.sin(beat-.57):0;
 if(moving&&a.scene){
   // Two hands carry the load, then catch up as the carrier brakes.
   const pull=Math.sin(Math.PI*Math.max(0,Math.min(1,p.progress??.5)));
   const brace=Math.max(0,Math.sin(beat-.66))**2;
   row.body.rotation.x+=.022*Math.cos(beat-.45)+.053*pull;
   row.body.position.y-=(heavy?.039:.025)*brace;
   row.cargo.position.z-=.033*pull;
   row.cargo.position.x=.021*Math.sin(beat*.5-.74);
   row.cargo.position.y+=.012*(1-Math.cos(beat-.51));
   row.cargo.rotation.z+=.028*Math.sin(beat*.5-.29);
   row.body.position.x=.019*Math.sin(beat*.5)+(mobileHit?contact.shift[0]*.76:0);
 }
 // Keep a double load astride the pack, even at the crest of a step.
 row.cargo.rotation.y=reduced?0:heavy?.13*Math.sin(phase*1.7):phase*1.7;
 const load=transferBeat(u,time,reduced,terminal);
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
 if(heavy)row.cargo.position.x-=.056;
 const reset=resetBeat(u,time,reduced,terminal);
 if(reset&&!working&&(!reaction||reaction.name==='heal')){
   row.body.rotation.z+=.087*reset;
   row.body.rotation.x-=.09*Math.abs(reset);
   row.body.position.y-=.019*Math.abs(reset);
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
   const from=u.ix+8*u.iy,to=u.x+8*u.y;
   const key=Math.min(from,to)*64+Math.max(from,to);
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
 const joints=crewBones(row.external),base=row.external.crewBase??=[];
 const add=(name,x,y=0,z=0)=>{
   const r=joints.get(name)?.rotation;
   if(!r)return;
   base.push(r,r.x,r.y,r.z);r.set(r.x+x,r.y+y,r.z+z);
 };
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
// Lock an onlooker to a resolved hit, even if workers cross mid-reaction.
// Keep only its serial and relative direction, never a rig or battle object.
const responders=new WeakMap();
export function crewAwareness(battle,time,actors,reduced=false){
 const crews=[[],[]];
 for(const u of battle.troops||[]){
   const row=actors.get(u);
   if(!row)continue;
   const info=row.g.userData.unitArt;
   info.awareness=null;
   if(reduced||!(time>=0)||battle.winner!=null||row.exit||u.hidden||u.hp<=0||!row.g.visible||
      !(row.external?.scene||row.squire)||info.transfer||resetBeat(u,time)||
      !['idle','walk','haul'].includes(info.motion))continue;
   crews[u.side].push(u);
 }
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
         const dx=hit.x-3.5-p.x,dz=hit.y-3.5-p.z,d=Math.hypot(dx,dz);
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
