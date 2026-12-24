// These functions are copied into the GLB sampler at build time. Resolve
// weapon, facing and step phase from the same receipts as the base clips.
// A seek, a dropped frame or a duplicate render cannot advance any gesture.
function pressureWave(cues,u,now){
  if(!cues)return null;
  let best=null;
  for(let i=cues.length-1;i>=0;i--){
    const c=cues[i],age=now-c.at;
    if(c.phase!=='impact'||!(age>=0&&age<.63)||u.entryAt>c.at||u.deployedAt>c.at||
      u.impact?.at>=c.at||!['FB02','FB05','SB02','SU01','SM02','FU05'].includes(c.id))continue;
    const dx=c.x-u.x,dz=c.y-u.y,d=Math.hypot(dx,dz);
    if(!(d>=.75&&d<2.65))continue;
    const t=(age-d*.057)/.46;
    if(!(t>0&&t<1))continue;
    const force=smooth(t/.21)*(1-smooth((t-.21)/.79))*(1.24-.35*d);
    if(!best||best.force<force)best={dx:dx/d,dz:dz/d,force,at:c.at};
  }
  return best;
}

function fieldGesture(id,plan,u,p,now,battle,c){
  if(!battle||u.live===false||u.hidden||u.curhp<=0||plan.forced||plan.relock||p.miss)return;
  const add=(key,x,y=0,z=0)=>{
    const a=plan.offsets[key]??=[0,0,0];
    a[0]+=x;a[1]+=y;a[2]+=z;
  };
  const f=id[0],slot=Number(id.slice(1)),yaw=p.yaw||0;
  const pulse=(t,a,b,d)=>smooth((t-a)/(b-a))*(1-smooth((t-b)/(d-b)));
  const hit=u.impact;
  if(plan.reaction){
    if(!/^[UBAM](?:0[1-9]|1[0-9]|20)$/.test(hit?.weaponId)||u.entryAt>hit.at||u.deployedAt>hit.at)return;
    const serial=Number.isInteger(hit.serial)&&hit.serial>=0?hit.serial:null;
    const take=Number.isInteger(hit.stroke)&&hit.stroke>=0?hit.stroke:0;
    const index=attackPose(hit.weaponId,serial,take);
    const {kind,hand}=attackFitting(hit.weaponId,index);
    const dx=hit.sx-hit.x,dz=hit.sy-hit.y,r=Math.hypot(dx,dz);
    if(!(r>0&&Number.isFinite(r)))return;
    const side=(dx*Math.cos(yaw)-dz*Math.sin(yaw))/r;
    const front=(dx*Math.sin(yaw)+dz*Math.cos(yaw))/r;
    const cross=Math.abs(side)>.25?Math.sign(side):hand;
    const edge=hand*(index%2?-1:1);
    // The result animation owns the initial stagger. Add a short weight
    // transfer through the ribs, then let the head and pauldron settle.
    const result=plan.reaction,armoured=result==='intercept';
    const t=(now-hit.at)/(armoured?.16:result==='graze'?.225:result==='predicted'?.46:.295);
    if(!(t>=0&&t<1))return;
    const gain=(armoured?.32:result==='graze'?.51:result==='predicted'?1.15:1)*
      (plan.delivery?.brace?.46:plan.name==='hit'?1:plan.delivery?.attack?.27:.46)/
      Math.max(.86,c.weight);
    const press=gain*pulse(t,0,.19,.74),lag=gain*pulse(t,.105,.384,1);
    let pitch=0,turn=0,roll=0;
    switch(kind){
      case 'sweep': turn=13*edge*press;roll=7*edge*lag;pitch=2*press;break;
      case 'slam': pitch=12*press-4*lag;roll=5*cross*lag;break;
      case 'shield': pitch=-9*front*lag;roll=10*side*lag;turn=4*cross*press;break;
      case 'pole': pitch=-9*front*press;roll=8*side*press;turn=-7*cross*lag;break;
      case 'thrust': pitch=7*press;turn=9*cross*lag;roll=5*side*press;break;
      case 'bow': turn=-6*cross*press;roll=5*cross*lag;pitch=3*lag;break;
      case 'spell': pitch=5*press-9*lag;turn=8*hand*lag;roll=-3*hand*press;break;
      case 'aim': pitch=-8*front*press;turn=-11*cross*press;roll=8*side*lag;break;
      case 'shot': turn=6*cross*press;pitch=-5*front*press;roll=6*side*press;break;
      case 'lob': pitch=6*press-7*front*lag;roll=10*side*lag;turn=5*hand*press;break;
      default: turn=7*cross*press;pitch=5*lag;roll=5*cross*press;
    }
    add('chest',pitch,turn,roll);
    add('head',-.43*pitch-4*front*lag,-.49*turn,-.62*roll+3*cross*lag);
    plan.response={kind:'contact',weapon:kind,edge,at:hit.at};
    return;
  }
  if(plan.status||plan.delivery?.attack||plan.phase==='windup'||plan.recoveryLayer)return;
  const idle=plan.name==='idle'&&plan.phase==='idle'&&!p.moving;
  const gait=plan.name==='walk'&&plan.gait;
  if(!idle&&!gait&&plan.phase!=='guard')return;
  const gear=attackFitting(id,0,u.rng),s=-gear.hand;
  const free=s>0?'left_':'right_';
  const reach=joinedArms(id)||['dual','twin','heavy','bow','mount','rifle'].includes(gear.family)
    ?0:c.arms[s>0?1:0];
  const arm=(raise,fold,open)=>{
    if(!reach)return;
    add(free+'upper_arm',-raise*reach,0,s*open*reach);
    add(free+'forearm',-fold*reach);
  };
  // A captain calls the finish, escorts answer on a delayed beat. Let
  // the existing result reel retain the final salute, cheer, bloom or oath.
  if(plan.outcome?.result==='win'){
    const lead=u.isSquadCaptain,delay=lead?.32:.48+(slot%4)*.033;
    const t=now-battle.elapsed-delay;
    const amount=plan.outcome.effort;
    const crest=pulse(t,.04,.26,.60)*amount,settle=pulse(t,.29,.48,.63)*amount;
    add('head',-6*crest+7*settle,s*(lead?-9:14)*crest,-s*3*settle);
    add('chest',f==='B'?-7*crest:-3*crest,s*(lead?9:-6)*crest,s*(f==='A'?6:3)*settle);
    if(f==='U')arm(3*crest,7*settle,6*crest);
    if(f==='B')arm(13*crest,-6*crest,8*crest);
    if(f==='A')arm(5*crest,-6*crest,13*settle);
    if(f==='M')arm(-6*settle,10*crest,2*crest);
    if(crest+settle>0)plan.response={kind:'victory',lead:!!lead};
    return;
  }
  const command=battle.phase==='command'&&idle&&!plan.accent?.startsWith('order-');
  if((!command&&battle.phase!=='action')||battle.winner!=null||plan.pivot||plan.arrival||plan.turnStep)return;
  if(!command&&!gait){
    const wave=pressureWave(battle.skillCues,u,now);
    if(wave){
      const a=wave.force*(plan.delivery?.brace?.68:1)/Math.max(.84,c.weight);
      const side=wave.dx*Math.cos(yaw)-wave.dz*Math.sin(yaw);
      const front=wave.dx*Math.sin(yaw)+wave.dz*Math.cos(yaw);
      add('head',13*a,-13*side*a,6*side*a);
      add('chest',(7-5*front)*a,-7*side*a,8*side*a);
      if(!plan.delivery?.brace)arm(19*a,23*a,7*a);
      plan.response={kind:'flinch',at:wave.at};
      return;
    }
  }
  if(plan.delivery?.brace||plan.phase==='guard')return;
  const tired=u.hp>0?smooth((.43-u.curhp/u.hp)/.31):0;
  const proud=plan.temperament==='proud',eager=plan.temperament==='fiery';
  const profile=(slot*13%19)/18;
  if(gait){
    if(gait.reverse||gait.bend||u.passing)return;
    const w=gait.load*(.78+.27*profile+.16*gait.run),a=gait.phase*2*Math.PI;
    const foot=Math.sin(a)*gait.lead,carry=Math.sin(a-.32)*gait.lead;
    const brake=.5+.5*gait.compress,step=s*foot;
    // Same heel contacts. Drill keeps the sight line level, hunters
    // drive with the shoulders, robes trail and machinery locks on load.
    switch(f){
      case 'U':
        add('chest',(-2.2+1.6*brake)*w,-3.5*carry*w,-1.8*foot*w);
        add('head',1.4*w,2.3*carry*w,1.5*foot*w);
        arm(6*step*w,5*brake*w,2*w);break;
      case 'B':
        add('chest',(2+4*brake)*w,-5.8*foot*w,4.8*carry*w);
        add('head',-4*brake*w,3*foot*w,-3*carry*w);
        arm(8*step*w,8*brake*w,4.5*w);break;
      case 'A':
        add('chest',(-3+1.4*brake)*w,4.2*carry*w,3.1*foot*w);
        add('head',1.9*w,-2.5*carry*w,-2.5*foot*w);
        arm(-4*s*carry*w,3*w,(5+3*step)*w);break;
      case 'M':{
        const lock=smooth((brake-.39)/.47)*w;
        add('chest',3.6*lock,4.7*carry*w,2.2*foot*lock);
        add('head',-3.6*lock,-4.7*carry*w,-2.2*foot*lock);
        arm(3*step*w,6*lock,2*w);break;
      }
    }
    add('chest',(3*tired+(eager?1.8:proud?-1.2:0))*w,0,s*tired*2.7*w);
    plan.response={kind:'stride',house:f};
    return;
  }
  if(!idle||plan.company||plan.culture||plan.alert||plan.duel||plan.personal||p.lookAhead||
    plan.watch?.turning||plan.inertia||plan.plantAge!=null||plan.accent?.startsWith('command-'))return;
  // Individual rest tempo and hand position follow build and weapon weight.
  // Below 43% HP a quick intake interrupts a slow exhale. Machines briefly
  // lock and release instead. Stay clear of the base combat-look gestures.
  const period=(3.4+.93*profile+.23*c.weight)/(1+.39*tired);
  const clock=Math.max(0,now-(u.entryAt??0));
  const t=(clock/period+.024*slot+.12*(u.side??0))%1;
  const rise=pulse(t,.05,.21,.51),catchUp=pulse(t,.43,.51,.91);
  const hitch=f==='M'?pulse(t,.28,.33,.42):rise+.62*tired*catchUp;
  const k=smooth(clock/.32)*(plan.fieldStrain?.61:command?.72:1);
  const posture=f==='U'?-1.4:f==='B'?3:f==='A'?-2.5:0;
  const easeOff=(posture+(eager?1.6:proud?-1.8:0)+tired*(6-4*hitch))*k;
  add('chest',easeOff,s*(1.6+3.8*profile)*k,s*(1.5*profile+tired*(5.5-2*hitch))*k);
  add('head',-.45*easeOff+(6*tired-3*hitch)*k,-s*(1.4+3*profile)*k,s*3.7*tired*hitch*k);
  arm((f==='M'?6*hitch:3*rise)*k,(4*profile+tired*(15+6*hitch))*k,
    ((f==='A'?6:f==='B'?4:2)*(1-tired)-4*tired)*k);
  plan.response={kind:tired>0?'weary':'rest',house:f};
}

export function physicalActing(s,one){
  const anchor=' // Apply upper-body inertia to the freshly sampled gesture.';
  s=one(s,anchor,' if(p.field&&!options.terminal&&!options.showcase&&!options.reduced&&!motion.skillId)\n   fieldGesture(id,plan,u,p,now,battle,c);\n'+anchor);
  const rig='export function makePoseRig(T,scene,motions,id){';
  s=one(s,rig,pressureWave.toString()+'\n'+fieldGesture.toString()+'\n'+rig);
  return one(s,'motionPolish={revision:plan.revision,style:plan.style,',
    'motionPolish={response:plan.response,revision:plan.revision,style:plan.style,');
}
