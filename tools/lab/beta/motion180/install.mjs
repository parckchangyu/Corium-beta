import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';

// Control points in the fitted off-hand frame, in centimetres. The two
// triples describe the extension and the return. A hook retracts along the
// cable, a thrown charge passes overhand and a barrier opens sideways.
// C09 uses the actual lateral displacement instead of the cast clock.
const handArcs={
  C01:[-3,-6,4, 3,-2,-3], C03:[5,-2,-5, -4,3,2], C04:[-2,2,6, 5,-3,-1],
  C05:[4,3,4, -7,-3,-5], C07:[8,3,1, 2,-4,2], C08:[3,7,-2, 6,-2,0],
  FU01:[-3,1,6, -2,0,2], FU02:[6,2,4, 3,0,-1], FU03:[-5,2,5, 7,-1,3],
  FU04:[1,3,5, -5,-4,-6], FU05:[4,6,3, -4,-5,4],
  FB01:[3,0,5, 5,-2,-8], FB02:[2,7,2, -5,-6,5], FB03:[-3,1,5, 7,2,-5],
  FB04:[-6,-2,4, 5,4,-5], FB05:[0,-4,6, 6,3,-4],
  FA01:[7,4,1, 3,2,4], FA02:[-2,8,1, 7,3,2], FA03:[5,6,3, -2,-5,4],
  FA04:[-6,3,-2, 8,1,3], FA05:[4,-5,5, -3,3,2],
  FM01:[0,-8,2, 1,3,-1], FM02:[-4,2,5, 5,-4,-2], FM03:[-5,5,-1, 5,0,6],
  FM04:[7,-3,3, -6,-4,1], FM05:[-5,-1,5, 8,3,-5],
  SU01:[1,7,0, -3,-6,5], SU02:[5,0,4, -5,7,-4],
  SB01:[6,-3,-3, 2,7,3], SB02:[1,-6,4, -4,-1,-5],
  SA01:[4,2,5, -6,2,-7], SA02:[-7,4,2, 8,-2,3],
  SM01:[-6,4,-3, 4,1,5], SM02:[1,-7,4, 6,5,-2]
};

function shoulderMotion(id,plan,u,p,now,c,motion){
  if(u.live===false||u.hidden||u.curhp<=0||p.forced||p.miss||p.relock||p.backStep||
     plan.forced||plan.relock||plan.pivot||plan.turnStep||plan.outcome||plan.collapse)return;
  const v=plan.delivery,s=u.strike,hit=plan.reaction&&u.impact;
  const t=v?.t,h=v?.hand,bound=joinedArms(id),brace=v?.brace;
  const pulse=(q,start,peak,end)=>smooth((q-start)/(peak-start))*(1-smooth((q-peak)/(end-peak)));
  const add=(key,x,y=0,z=0)=>{
    const a=plan.offsets[key]??=[0,0,0];
    a[0]+=x;a[1]+=y;a[2]+=z;
  };
  const lean=(x,y,z,nod=0)=>{
    add('chest',x,y,z);
    add('head',nod-.71*x,-.79*y,-.74*z);
  };
  // Some rifles share the very same array between both IK targets. Split
  // only when the support hand actually leaves the fore-end.
  const adjust=(key,x,y,z,pitch,yaw,bank)=>{
    const grips=v?.kineticGrip;
    if(bound||brace||!grips)return;
    const a=grips[key];
    grips[key]=[a[0]+x,a[1]+y,a[2]+z,a[3]+pitch,a[4]+yaw,a[5]+bank];
  };
  const yaw=p.yaw||0;
  if(v?.skill){
    if(!(t>0&&t<1))return;
    if(motion.skillId==='C09'){
      const dx=u.x-u.sx,dz=u.y-u.sy;
      if(!Number.isFinite(dx+dz)||!Math.hypot(dx,dz))return;
      const cross=(dx*Math.cos(yaw)-dz*Math.sin(yaw))/Math.hypot(dx,dz);
      const turn=cross*(pulse(t,0,.14,.39)-.63*pulse(t,.23,.51,.89));
      lean(0,6*turn,-8*turn);
      plan.technique='slip';
      return;
    }
    const curve=Object.hasOwn(handArcs,motion.skillId)&&handArcs[motion.skillId];
    if(!curve)return;
    const casting=plan.name==='cast',k=(p.moving||motion.walk ? .56:1)*(brace?.43:1)*(hit?.48:1);
    const reach=casting?-.68*pulse(t,.03,.58,1):pulse(t,0,.21,.55);
    const sweep=casting?-.29*pulse(t,.24,.76,1):pulse(t,.17,.52,.94);
    const x=-h*k*(curve[0]*reach+curve[3]*sweep);
    const y=k*(curve[1]*reach+curve[4]*sweep),z=k*(curve[2]*reach+curve[5]*sweep);
    // Lead with the ribs on the scan-joined rigs. On articulated rigs
    // the palm follows the curve, the weapon shoulder counterbalances it.
    const strength=bound?1.28:.83;
    lean(strength*(.65*z-.78*y),strength*1.21*x,-.74*x,-.57*y);
    adjust('other',x*.01,y*.01,z*.01,-1.52*y,1.3*x,1.94*x);
    plan.technique=motion.skillId;
    return;
  }

  // Follow the actual last tile, even if a frame skipped its landing. No
  // future command or target is inspected. Release both sides of the pose
  // at the precise contact, where the fitted weapon already owns the hands.
  const step=u.locomotion,land=u.stepAt+u.stepDuration;
  if(!hit&&!brace&&step&&step.at===u.stepAt&&!step.exit&&u.stepDuration>0&&
      step.at>=(u.entryAt??0)&&Number.isFinite(land)){
    const dx=u.x-u.sx,dz=u.y-u.sy,length=Math.hypot(dx,dz);
    const age=now-land;
    const attacking=v?.attack&&v.approach==='arrival'&&t>0&&t<1;
    const stopping=plan.gait?.last&&plan.name==='walk';
    if((attacking||stopping)&&length>0&&Number.isFinite(length)){
      const side=(dx*Math.cos(yaw)-dz*Math.sin(yaw))/length;
      const front=(dx*Math.sin(yaw)+dz*Math.cos(yaw))/length;
      const speed=clamp(length/u.stepDuration/3.6,.43,1);
      const brake=stopping?pulse(plan.gait.f,.56,.85,1):
        (1-smooth((age-.14)/.48))*pulse(t,0,v.prep?.35:.21,v.prep?1:.78);
      const load=speed*brake,lead=firstBoot(id);
      if(load>0){
        lean((stopping?-5:v.shot?-4:7)*front*load,(12*side+5*lead)*load,
          (8*side-4*lead)*load,2*load);
        plan.approachLoad=load;
      }
    }
  }
  // A guard intercept is an outgoing attack. A parry belongs to a braced
  // actor receiving an actual melee receipt. Preserve the damage reaction.
  if(hit&&Object.hasOwn(ROSTER_MOTION,hit.weaponId)&&hit.at>=(u.entryAt??0)&&
      !attackFitting(hit.weaponId,0).shot&&hit.result!=='graze'){
    const dx=hit.sx-(hit.x??u.x),dz=hit.sy-(hit.y??u.y),r=Math.hypot(dx,dz);
    const cross=v?.attack&&!v.shot&&!v.prep&&Math.abs(s?.at-hit.at)<.085&&
      ['hit','intercept','predicted'].includes(s.result)&&Math.hypot(s.tx-hit.sx,s.ty-hit.sy)<.45;
    const age=now-hit.at;
    if((brace||cross)&&r>0&&Number.isFinite(r)&&age>0&&age<hitSpan(hit)){
      const side=(dx*Math.cos(yaw)-dz*Math.sin(yaw))/r;
      const front=(dx*Math.sin(yaw)+dz*Math.cos(yaw))/r;
      const lead=Math.abs(side)>.18?Math.sign(side):(brace?.hand??h);
      const beat=age/hitSpan(hit);
      const catchUp=pulse(beat,0,.17,.48),deflect=pulse(beat,.12,.47,.92);
      const force=(brace?1:.68)*Math.max(0,front+.36)/1.36;
      if(force>0){
        const sweep=lead*force*(deflect-catchUp);
        lean(-6*force*catchUp,13*sweep,-7*sweep,5*force*deflect);
        if(brace&&!bound){
          // cover() fits both wrists independently of the ribs. Feed it
          // the shared recoil and turn the blocking face on a free grip.
          brace.flinch=clamp(brace.flinch+force*(.72*catchUp-.18*deflect),0,1.28);
          if(['shield','blade','claw','twin'].includes(brace.family)){
            brace.yaw+=16*sweep;
            brace.pitch-=force*(9*catchUp-4*deflect);
          }
        }else if(!brace){
          adjust('lead',.046*sweep,.034*force*catchUp,-.048*force*deflect,6*deflect,12*sweep,-9*sweep);
        }
        plan.exchangeGesture=brace?'parry':'clash';
      }
    }
  }
  if(v?.attack){
    if(!(t>0&&t<1)||!v.prep&&(s?.result==='evade'||s?.at<(u.entryAt??0)))return;
    const k=(hit?.45:1)*(brace?.56:1)*(p.moving?.55:1);
    if(!v.shot){
      if(v.prep||plan.exchangeGesture||!['hit','intercept','predicted','graze'].includes(s?.result))return;
      const skim=s.result==='graze',heavy=v.kind==='slam'||v.kind==='shield';
      const edge=h*(v.kind==='sweep'&&v.i%2?-1:1);
      const catchUp=k*pulse(t,0,heavy?.22:.13,heavy?.48:.34);
      const redirect=k*pulse(t,.14,heavy?.52:.39,.84);
      const side=edge*(skim?catchUp+.48*redirect:redirect-.62*catchUp);
      const alternating=v.family==='fist'||v.family==='twin';
      lean((skim?2:-5)*catchUp+3*redirect,9*side,-5*side);
      adjust('lead',alternating?0:.042*side,.032*redirect,(skim?.027:-.044)*catchUp,7*catchUp,9*side,5*side);
      plan.exchangeGesture=skim?'glance':'check';
      return;
    }
    if(v.kind==='spell'||v.kind==='lob'||v.family==='mount')return;
    const bow=v.kind==='bow',single=v.family==='dual'||v.family==='device'||id==='U17';
    if(v.prep){
      const lock=k*pulse(t,0,v.kind==='aim'?.42:.62,1);
      lean(3*lock,h*4*lock,-h*6*lock,bow?-3*lock:4*lock);
      plan.weaponCycle=bow?'draw':'sight';
      return;
    }
    // Delay the reload until all real muzzle pulses have passed. The
    // subsequent windup, movement or hit immediately takes over the grip.
    const gap=salvoSpacing(id),last=gap===.055?2*gap:gap;
    const dt=now-s?.at-last;
    if(!(dt>0))return;
    const recoil=k*pulse(dt,0,.038,.108)*(1-smooth(t/.63));
    const lower=k*smooth((dt-.043)/.04)*pulse(t,.23,.51,.83);
    const seat=k*smooth((dt-.082)/.05)*pulse(t,.46,.68,1);
    if(!recoil&&!lower&&!seat)return;
    const cant=h*(lower-.44*seat),back=lower-.62*seat;
    lean(-3*recoil+5*lower-3*seat,h*(3*recoil-7*back),8*cant,5*lower-3*seat);
    const lift=bow?.046:.022;
    adjust('lead',.015*cant,-lift*lower,-.028*back,8*lower,-4*cant,12*cant);
    if(!single)adjust('other',h*(bow?.063:.036)*lower,(bow?-.056:-.036)*lower+.034*seat,
      (bow?.07:-.086)*back,16*lower-8*seat,-12*cant,-15*cant);
    plan.weaponCycle=lower||seat?(bow?'nock':'reload'):'recoil';
    return;
  }

  if(hit||plan.status||plan.recoveryLayer||plan.arrival||plan.inertia||plan.watch?.turning||
      !(u.hp>0&&u.curhp>0&&u.curhp/u.hp<.36)||
      !(plan.gait||plan.phase==='idle'||plan.phase==='guard')||
      /^(order|command)-/.test(plan.accent))return;
  const age=now-(u.entryAt??0);
  const effort=smooth((.36-u.curhp/u.hp)/.3)*smooth((age-.54)/.52);
  if(!effort)return;
  // Preserve both sole paths. Unload one shoulder at alternate contacts;
  // a machine locks its actuator instead of inhaling between steps.
  const side=firstBoot(id),mechanical=id[0]==='M';
  const phase=plan.gait?plan.gait.phase:(age/(mechanical?1.86:2.19)+(u.deployment||0)*.19)%1;
  const hitch=mechanical?smooth((phase-.11)/.07)-smooth((phase-.41)/.056):
    pulse(phase,.04,.24,.53)+.39*pulse(phase,.46,.68,.99);
  const amount=effort*(brace?.43:1)*(plan.gait?plan.gait.load:1)*(.26+.74*hitch);
  lean((mechanical?3:5)*amount,side*4*amount,-side*8*amount,(mechanical?7:4)*amount);
  if(!bound&&!brace&&!v?.shot){
    const arm=side>0?'right_':'left_',free=c.arms[side>0?0:1];
    add(arm+'upper_arm',8*free*amount,0,-side*5*free*amount);
    add(arm+'forearm',-17*free*amount);
  }
  plan.injury=amount;
}

// The terminal record is the fallen snapshot, not the living actor. It
// has no p.field flag. Use its original coordinates and battle timestamp.
// The existing skinned support solve seats the torso after this pass.
function landingWeight(id,plan,u,p,now,c){
  const dt=now-u.at,hit=u.lastHit||u;
  if(!(dt>0&&dt<.81))return;
  const dx=hit.sx-u.x,dz=hit.sy-u.y,r=Math.hypot(dx,dz);
  if(!(r>0&&Number.isFinite(r)))return;
  const yaw=p.yaw||0,x=(dx*Math.cos(yaw)-dz*Math.sin(yaw))/r;
  const z=(dx*Math.sin(yaw)+dz*Math.cos(yaw))/r;
  const side=Math.abs(x)>.12?Math.sign(x):firstBoot(id);
  const mass=clamp(c.weight,.77,1.27),machine=id[0]==='M';
  const pulse=(a,b,d)=>smooth((dt-a)/(b-a))*(1-smooth((dt-b)/(d-b)));
  const knee=mass*pulse(.08,.19,.31);
  const roll=pulse(.24,.365,.51)*(hit.result==='predicted'?1.17:1);
  const stop=mass*pulse(.39,.49,.58),echo=pulse(.50,.58+.08*(mass-.77),.78);
  const {chest,head}=plan.offsets;
  chest[0]+=6*knee-z*8*roll+5*stop-3*echo;
  chest[1]+=side*(8*roll-5*echo);
  chest[2]+=x*(10*roll-7*stop+3*echo);
  head[0]+=5*knee-6*stop+(machine?9:6)*echo;
  head[2]+=x*(-8*roll+11*stop-5*echo);
  if(!joinedArms(id)){
    for(const sign of [-1,1]){
      const limb=sign>0?'left_':'right_',near=sign===side;
      const drag=near?roll:stop,release=near?stop:echo;
      plan.offsets[limb+'upper_arm'][2]+=sign*(15*drag-8*release);
      plan.offsets[limb+'forearm'][0]+=11*drag-(machine?7:14)*release;
    }
  }
  plan.landingWeight=stop;
}

export async function installMotion180(output){
  const file=join(output,'assets/three/union-action-polish.js');
  let source=await readFile(file,'utf8');
  function replace(anchor,next){
    if(source.split(anchor).length!==2)throw new Error('Motion 180 expected a unique '+anchor);
    source=source.replace(anchor,()=>next);
  }
  const start='function planLayer(id,u,p,now,battle,motion,durations,memory,options,take){';
  const call='   kineticPhrase(id,plan,u,p,now,c,motion);\n return plan;';
  replace(call,`   {
     kineticPhrase(id,plan,u,p,now,c,motion);
     shoulderMotion(id,plan,u,p,now,c,motion);
   }
 if(options.terminal?.name==='death'&&plan.collapse&&!options.showcase&&!options.reduced)
   landingWeight(id,plan,u,p,now,c);
 return plan;`);
  replace(start,`const handArcs=${JSON.stringify(handArcs)};\n${shoulderMotion}\n${landingWeight}\n${start}`);
  replace('motionPolish={impulse:plan.impulse,',`motionPolish={
   technique:plan.technique,approachLoad:plan.approachLoad,exchangeGesture:plan.exchangeGesture,
   weaponCycle:plan.weaponCycle,injury:plan.injury,landingWeight:plan.landingWeight,impulse:plan.impulse,`);
  await writeFile(file,source);
}
