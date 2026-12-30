// The last pose pass before hand/foot IK. The rig sees public events only.
// No per-frame counters, no speculative contacts or additional strikes.
;globalThis.CoriumEliteAction=(()=>{
  'use strict';
  const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
  const span=(t,a,b)=>ease((t-a)/(b-a));
  const wave=(t,a,b,c)=>span(t,a,b)*(1-span(t,b,c));
  const limit=(n,min,max)=>Math.max(min,Math.min(n,max));
  // Start of extension during windup, hold and end of the main reach
  // after contact, chest pitch, counter-turn, lateral bank, compression.
  // All timing is relative to the individual strike's public duration.
  const strokes={
    close: [.66,.115,.59, 28,23, 7,.029],
    sweep: [.52,.167,.76, 21,46,14,.018],
    pole:  [.59,.182,.78, 31,17, 4,.025],
    thrust:[.63,.143,.68, 29,21, 6,.021],
    slam:  [.44,.301,.86, 40,14,10,.053],
    shield:[.48,.277,.80, 34,10, 4,.045],
    bow:   [.15,.307,.87, 11,34, 7,.011],
    spell: [.42,.193,.89, 24,27,11,.020],
    shot:  [.22,.088,.54, 17,13, 5,.018],
    aim:   [.10,.126,.72, 15, 7, 3,.016],
    lob:   [.24,.214,.83, 22,12, 9,.042]
  };
  function add(pose,key,x,y,z){
    const a=pose[key]??=[0,0,0];
    a[0]+=x;a[1]+=y;a[2]+=z;
  }
  // Constrain the combined upper-body pose. Earlier layers already account
  // for injury, left/right grips, pursuit and cover. Simply adding rotations
  // here would bury the face in a shield or break the sight axis.
  function steer(pose,pitch,yaw,bank,mix){
    if(!mix)return;
    const hip=pose.pelvis,chest=pose.chest??=[0,0,0],head=pose.head??=[0,0,0];
    for(let j=0;j<3;j++){
      const old=(hip?.[j]||0)+chest[j],target=j===0?pitch:j===1?yaw:bank;
      const bound=j===0?44:j===1?59:29;
      const change=limit(old+mix*(target-old),-bound,bound)-old;
      chest[j]+=change;
      head[j]=limit(head[j]-change*(j===2?.56:.79),-47,47);
    }
  }
  // The clip hand repeats after six poses. Keep the path, but carry the
  // previous foot plant and weapon mass into this particular exchange.
  function cadence(u,v,event){
    const strike=u.strike,previous=v.prep?strike?.at:strike?.at-strike?.interval;
    const gap=event.at-previous;
    const chain=gap>0&&gap<.68 ? 1-span(gap,.18,.68) : 0;
    const landed=event.at-(u.stepAt+u.stepDuration);
    const arrival=u.locomotion&&landed>=0&&landed<.24?1-span(landed,0,.24):0;
    const take=(strike?.take??-1)+(v.prep?1:0);
    const beat=take*2.399963+(u.deployment||0)*.917+Number(u.id.slice(1))*.743;
    const lift=Math.sin(beat),bank=Math.cos(beat);
    const fast=chain*.48+arrival*.29;
    return {lift,bank,fast};
  }
  // A dropped frame must not restart a 75 ms blend halfway through a
  // 150 ms windup. Keep ordinary idles and cancelled poses on their splice.
  function splice(plan,u,motion,previous,now){
    const at=plan.phase==='windup'?u.windup?.at:
      plan.name==='hit'?u.impact?.at:plan.delivery?.attack?u.strike?.at:
      motion.skillId?motion.startedAt:plan.gait?u.stepAt:null;
    return Number.isFinite(at)&&at>=previous&&at<=now?at:now;
  }

  // A swept grip can cross the IK pole, flipping the free elbow almost
  // 180 degrees in one sample. Take a bounded arc in local joint space.
  // Only solve the upper body. The impact event, lower body and boot
  // contacts still use the exact simulation frame.
  const limits=[
    ['chest',15],['head',13],
    ['right_upper_arm',25],['right_forearm',29],['right_hand',33],
    ['left_upper_arm',25],['left_forearm',29],['left_hand',33]
  ];
  function settle(r,plan,u,now,field){
    if(!field||plan.forced||plan.relock||plan.outcome||plan.collapse||
       plan.name==='deploy'||plan.name==='dodge'||!Number.isFinite(now)){
      r.jointTravel=null;
      return;
    }
    const s=r.jointTravel??={at:-Infinity,axes:limits.map(([name,rate])=>{
      const q=r.nodes.get(name).quaternion;
      return {q,previous:q.clone(),rate};
    })};
    const dt=now-s.at;
    const active=s.deployment===u.deployment&&dt>=0&&dt<.125&&!plan.rewind;
    // Arrival often has no windup at all. Start the impulse on the same
    // frame, but don't jump from carry to a fully extended elbow in one
    // sample. Fresh or discontinuous poses have no prior arc to preserve.
    const contact=plan.phase==='release'&&s.phase!=='gather'&&s.phase!=='release';
    // Repeated samples of a paused frame neither coast nor advance.
    const repeat=active&&!dt&&s.key===r.key;
    const impulse=plan.phase==='impact'||plan.phase==='release'||plan.name==='hit';
    // A corner rotates the entire rig already. Keep the carried weapon
    // quieter than a deliberate snap into a hit or release.
    const scale=dt*(impulse ? 1.17 : plan.gait ? .69 : 1);
    for(const {q,previous,rate} of s.axes){
      if(repeat)q.copy(previous);
      else if(active&&dt>0&&!contact){
        const arc=rate*scale;
        // Roll into the speed limit. A hard clamp switched a fast wrist
        // between its authored velocity and a constant speed every frame.
        const knee=.62*arc;
        if(arc<Math.PI&&Math.abs(q.dot(previous))<Math.cos(.5*knee)){
          const a=q.angleTo(previous);
          if(a>knee){
            const distance=knee-(arc-knee)*Math.expm1((knee-a)/(arc-knee));
            q.slerp(previous,1-distance/a).normalize();
          }
        }
      }
      previous.copy(q);
    }
    s.at=now;s.deployment=u.deployment;s.key=r.key;s.phase=plan.phase;
  }

  // Behind the lead boot the second ankle used to follow nearly half
  // of the lunge, even on a rifle shot. Anchor it at bind, lift the free
  // foot on a single arc and drive the body between those two supports.
  // Angles are applied by the existing leg solver on the final hip pose.
  function plant(plan,spec,t,fast,variation){
    const g=plan.balance,v=plan.delivery;
    // landStep applies its own easing AFTER the leg solve. Use exactly
    // the same destinations on both sides of the last landing sample.
    if(!g||!plan.shift||v.brace)return;
    const {prep,kind,shot,hand,i}=v;
    const heavy=kind==='slam'||kind==='shield',tip=kind==='pole'||kind==='thrust';
    const reach=shot?0:heavy?.174:tip?.134:kind==='sweep'?.15:.19;
    const stride=reach*(1-.28*fast+.08*variation+.08*(i%3-1));
    const landing=heavy?.74:tip?.81:.70;
    const reset=heavy?.55:tip?.32:.43;
    const lead=prep?span(t,.06,landing):1-span(t,reset,1);
    const push=prep?span(t,.29,.98):1-span(t,heavy?.26:.17,heavy?.92:.79);
    const support=prep?span(t,0,.72):1-span(t,.72,1.12);
    const arc=4*lead*(1-lead);
    const gather=prep?wave(t,0,heavy?.55:.42,1):0;
    const catchUp=prep?0:wave(t,.01,heavy?.32:.22,.72);
    const load=(spec.load/34)*.024+(heavy?.026:shot?.009:.015);
    // Knee flexion scales roughly with the square root of depth near
    // extension. Square the entry and exit ramps to avoid a knee snap.
    const lower=load+.013*gather+.018*catchUp;
    g.depth=limit((.39*g.depth+lower)*support*support,0,.142);
    g.front=stride*lead;
    g.back=0;g.width=0;
    g.lift=(prep?.24:.19)*stride*arc;
    g.support=support;
    g.travel=stride*.58*push;
    const shift=plan.shift;
    shift[0]=limit(.55*shift[0]+hand*(.019*push-.03*gather),-.086,.086);
    shift[1]=limit(.44*shift[1]-.023*gather+.011*catchUp,-.062,.061);
    // A short pre-turn comes from the waist. The shoulders delay their
    // reversal until the loaded leg is under the body.
    const torque=kind==='sweep'?10:shot?3:heavy?5:7;
    const coil=hand*torque*(gather-.51*catchUp);
    add(plan.offsets,'pelvis',2*gather,-coil,hand*(1.5*gather-.85*catchUp));
    add(plan.offsets,'chest',-2*gather,coil*.82,-hand*1.5*gather);
  }

  function stride(plan,spec,u,p){
    const g=plan.gait;
    if(!g||!plan.shift||!Number.isFinite(g.phase)||!g.load||p.backStep||
       u.passing||plan.reaction||plan.recoveryLayer)return;
    // Transfer over a narrow base. The boot IK already translates the
    // knee over the planted sole, so a second hip swing reads as waddling.
    // All four clocks here are continuous when two tiles share a contact.
    const phase=Math.PI*2*g.phase;
    const mass=g.heavy?1.17:spec.faction==='astra'?.84:1;
    const machine=spec.faction==='monarch',loose=spec.faction==='black_comet';
    const lag=machine?.12:g.heavy?.38:loose?.30:.22;
    const bend=g.bend?1-span(g.f,.38,.68):0;
    const load=g.load*(1-.35*bend);
    const pace=limit((1/(u.stepDuration||1)-.65)/2.65,0,1);
    const drive=(.7+.30*pace)*load;
    const side=-g.lead*Math.sin(phase-.22)*drive;
    const follow=-g.lead*Math.sin(phase-lag)*drive;
    const settle=(1-Math.cos(2*(phase-.34)))*.5*drive;
    const bank=limit((p.turn||0)/1.57,-1,1)*wave(g.f,0,.19,.61);
    const swing=machine?.69:loose?1.15:1;
    plan.shift[0]=plan.shift[0]*(1-.58*g.load)+side*.0036*mass-.009*bank;
    g.compression=(g.compression||0)+settle*(.004+.002*pace)*mass;
    // Use a small pelvis lead. Counter the combined bank at the neck
    // while keeping gaze changes from actual targets and corners.
    const o=plan.offsets;
    const hip=o.pelvis??=[0,0,0],chest=o.chest??=[0,0,0],head=o.head??=[0,0,0];
    const horizon=hip[2]+chest[2]+head[2];
    hip[2]*=1-.65*g.load;
    chest[2]*=1-.70*g.load;
    hip[2]+=.28*side+.68*bank;
    chest[2]+=-.46*side+1.4*bank;
    head[2]=horizon*(1-.75*g.load)-(1-.10*g.load)*(hip[2]+chest[2]);
    hip[1]+=.62*follow;
    chest[1]-=1.32*follow*swing;
    head[1]+=(1.32*swing-.62)*follow;
    const push=Math.sin(2*phase-.81)*drive;
    hip[0]+=.23*push;
    chest[0]+=.35*push*mass;
    head[0]-=(.23+.35*mass)*push;
    const followTarget=span(Math.abs(g.nearYaw||0),0,.15);
    const wounded=span(plan.burden302?.level||0,0,.32);
    const stable=g.load*(1-bend)*(1-followTarget)*(1-wounded);
    if(stable){
      // Several carry poses also lean into every step. Blend the sum
      // toward the travel speed. Retain a fraction of that individual's
      // posture and all deliberate changes of direction or injury.
      const bodyPitch=hip[0]+chest[0],eyeLine=bodyPitch+head[0];
      const start=g.first?wave(g.f,0,.19,.47):0;
      const stop=g.last?wave(g.f,.59,.85,1):0;
      const aim=(g.heavy?4.4:loose?4.1:3.1)+4.5*pace+3.9*start-3.3*stop+.45*push;
      const adjust=stable*.63*(aim-bodyPitch);
      chest[0]+=adjust;
      head[0]-=adjust+stable*.56*eyeLine;
      const turn=stable*(hip[1]+chest[1]);
      chest[1]-=.39*turn;
      head[1]+=.39*turn;
    }
    if(spec.fused||spec.mounted||plan.linked||
       !['fist','claw','blade','twin','shield','dual'].includes(spec.gear))return;
    const wrist=-g.lead*Math.sin(phase-lag-.44)*drive;
    for(const sign of [-1,1]){
      const arm=sign>0?'left_':'right_';
      const free=sign!==spec.hand||spec.alternating;
      const force=swing*(free?1:.36);
      add(o,arm+'upper_arm',sign*3.7*follow*force,0,sign*1.6*settle*force);
      add(o,arm+'forearm',-force*(3.2*settle+4.6*sign*follow),0,0);
      add(o,arm+'hand',3.6*force*sign*wrist,0,sign*force*1.3*push);
    }
  }

  // Stationary skills used to move both ankles with the casting pelvis.
  // Keep the feet in place through cast -> release. A walking cast retains
  // the route solver; shields keep their own wider guard stance.
  function plantSkill(plan,spec,motion){
    const v=plan.delivery;
    if(!v?.skill||v.brace||!plan.shift||plan.balance||plan.arrival||
       spec.skill!==motion.skillId||!plan.variant?.startsWith(spec.id+'/'))return;
    const t=v.t,casting=plan.name==='cast';
    if(!Number.isFinite(t)||!casting&&plan.name!=='skill')return;
    const support=casting?span(t,0,.32):1-span(t,.72,1);
    const press=casting?wave(t,0,.48,1):wave(t,0,spec.peak,.85);
    const step=plan.shift;
    const lean=Math.hypot(step[0],step[1]);
    const depth=support*(.036+spec.load*.0013+.027*press)+.23*lean;
    plan.balance={lead:spec.hand,support,pivot:0,width:0,travel:0,front:0,
      back:0,depth:Math.min(.144,depth),lift:0};
  }
  // Tempo belongs to the exchange. Evaluate the same curve at any frame
  // rate, preserving both endpoint times and velocities, including replays.
  function timing(t,spec,lift,fast){
    if(t<=0||t>=1)return t;
    const pace=.117*lift+.041*(4.4-spec.period)+.14*fast;
    return t+4*t*t*(1-t)*(1-t)*pace;
  }
  // Counterfire from cover shares the guard solver's fixed, wide stance.
  // Move the stock first, then the carrying shoulder, then the rear knee.
  function counter(plan,spec,t,variation){
    const v=plan.delivery,b=v.brace,hand=v.hand;
    const gun=v.shot&&v.kind!=='spell',heavy=v.kind==='lob'||b.wide;
    const set=v.prep?span(t,.05,.78):1-span(t,.13,.69);
    const pulse=v.prep?0:wave(t,0,gun?.145:.235,.55);
    const push=v.prep?0:wave(t,.055,heavy?.36:.26,.75);
    const returnToGuard=v.prep?0:wave(t,.32,.63,1);
    const force=(plan.reaction?.42:1)*(spec.faction==='monarch'?.8:1)*(.94+.1*variation);
    const lean=gun?3*set-(heavy?16:11)*pulse+5*returnToGuard:
      (heavy?10:7)*set+6*pulse-4*returnToGuard;
    const turn=hand*((gun?-8:11)*pulse+3*set-5*returnToGuard);
    const hip=hand*3*(push-.6*returnToGuard);
    b.depth=limit(b.depth+force*(.009*set+(heavy?.032:.021)*push),0,.206);
    plan.shift[0]=limit(plan.shift[0]+force*.005*hip,-.086,.086);
    plan.shift[1]=limit(plan.shift[1]+force*((gun?-.026:.019)*push+.008*set),-.068,.068);
    const o=plan.offsets;
    add(o,'pelvis',force*2*push,-force*hip,0);
    const chest=o.chest??=[0,0,0];
    steer(o,chest[0]+o.pelvis[0]+force*(lean-2*push),
      chest[1]+o.pelvis[1]+force*(turn+hip),
      chest[2]+o.pelvis[2]+force*hand*3*(pulse-push),1);
  }
  function attack(plan,u,now,spec){
    const v=plan.delivery,{kind,prep,hand,shot,i}=v;
    const profile=strokes[kind],event=prep?u.windup:u.strike;
    if(!profile||!event||!(event.at>=Math.max(u.entryAt??0,u.deployedAt??0))||
      !(event.duration>0&&event.at<=now))return;
    // Auto-fire carries a real animation stamp but no damage verdict.
    const auto=event.result===null&&Number.isFinite(event.tx)&&Number.isFinite(event.ty)&&
      Number.isFinite(event.beat);
    if(!prep&&!auto&&
      !['hit','predicted','structure','graze','blocked','intercept'].includes(event.result))return;
    const [start,hold,end,lean,twist,side,dip]=profile;
    const machine=spec.faction==='monarch',rough=spec.faction==='black_comet';
    const caster=kind==='spell',draw=kind==='bow',gun=shot&&!draw&&!caster;
    const heavy=kind==='slam'||kind==='shield'||kind==='lob';
    const sweep=kind==='sweep',cross=sweep&&v.family!=='twin'&&i%2?-hand:hand;
    const late=(plan.name==='critical'||event.finishing) ? .09 : 0;
    const {lift,bank,fast}=cadence(u,v,event);
    const t=timing((now-event.at)/event.duration,spec,lift,fast);
    if(v.brace){
      if(t<=1&&plan.shift)counter(plan,spec,t,lift);
      return;
    }
    const rhythm=([0,.03,-.025,.043,.025,-.036][i]||0)+.023*lift-.044*fast;
    const strength=(plan.reaction?.5:1)*(event.result==='graze'?.65:1);
    const sink=event.result==='blocked'||event.result==='intercept';
    const intent=prep?span(t,0,.44):1-span(t,.52+late,1.07+late);

    // One reach per event. The previous layers blended distinct clocks and
    // could re-extend a withdrawn weapon in the second half of a stroke.
    const extension=prep?span(t,start+rhythm,(gun||draw) ? .81 : 1):
      1-span(t,hold+rhythm+late,end+rhythm+late-(sink?.10:0));
    v.drive=extension;
    if(!prep&&t>=1.12+late){
      // Clips outlast the contact stamp, especially criticals. Do not
      // reintroduce a sliding ankle during the final return to neutral.
      plant(plan,spec,t,fast,lift);
      return;
    }
    const wind=prep?intent*(1-extension):0;
    const weight=prep?0:wave(t,0,heavy?.28:.17,.64+late);
    const catchUp=prep?0:wave(t,hold+late,heavy?.71:.57,1.07+late);
    const load=(prep?.74*wind:weight+.46*catchUp)*strength;
    const balance=plan.balance;
    if(balance&&balance.support>0){
      // Apply before plantFeet so both boots retain the authored targets.
      balance.depth=Math.min(.164,balance.depth+dip*load*balance.support);
    }
    let pitch,yaw,roll;
    if(gun){
      // Brace during the sight picture. Kicks on a burst are already fitted
      // to individual muzzle stamps. Let the stock settle after the volley.
      const kick=prep?0:wave(t,-.036,kind==='lob'?.224:.129,kind==='lob'?.64:.47);
      const recoil=spec.salvo>1?.52*kick+.48*v.kick:kick;
      pitch=prep?lean*intent:lean*(1-span(t,0,.22))-lean*1.39*recoil+11*catchUp;
      yaw=hand*(twist*(prep?intent:extension)-14*recoil+7*catchUp);
      roll=hand*side*(.64*intent+recoil-.83*catchUp);
    }else if(draw){
      pitch=prep?-lean*intent:-lean*extension+12*catchUp;
      yaw=hand*(twist*intent+11*wind-17*weight);
      roll=hand*side*(weight-intent);
    }else{
      const pull=kind==='slam'?32:kind==='shield'?11:sweep?16:20;
      pitch=lean*extension-pull*wind+(heavy?9:-11)*catchUp;
      yaw=cross*(twist*wind-(sweep?19:twist*.82)*extension-
        (sweep?37:caster?10:5)*weight+17*catchUp);
      roll=cross*side*(wind-.63*extension+(sweep?1.42:.46)*weight-.58*catchUp);
    }
    // The hands arrive first with a point. Heavy blades continue down,
    // long shafts retract on axis and a shield meets resistance squarely.
    // The counterweight is a separate, slower beat with no further reach.
    const brace=prep?0:wave(t,.03,heavy?.36:.24,.74+late);
    const settle=prep?0:wave(t,.34,heavy?.82:.71,1.10+late);
    const returning=settle*(1-fast*.55);
    const steel=kind==='pole'||kind==='thrust';
    const oppose=sink?1.32:event.result==='graze'?.48:1;
    const tension=wind+brace-.68*returning;
    const weightShift=heavy?7.5:gun?3.3:5;
    pitch+=weightShift*((heavy?.81:.45)*brace-returning*.62+
      lift*tension*.56-fast*wind)*oppose;
    yaw+=cross*(sweep?11:steel?3.5:6.5)*(bank*tension-.63*returning);
    roll+=cross*(gun?3:5)*lift*(wind+returning-.47*brace);
    if(balance?.support>0&&!plan.reaction){
      const k=balance.support*strength;
      // plantFeet re-solves both soles after this short redistribution.
      plan.shift[0]=limit(plan.shift[0]+k*cross*(.018*bank*wind-.023*returning),-.14,.14);
      const resist=gun?-.019:heavy?-.024:steel?-.013:.009;
      plan.shift[1]=limit(plan.shift[1]+k*(resist*oppose*brace-.016*returning),-.14,.14);
      balance.depth=Math.min(.164,balance.depth+k*.014*returning);
    }
    // Oppose the weapon through the neck and trailing shoulder. Keep the
    // original stance accents, especially adjacent left/right-hand strikes.
    // Pull the shoulder around the rib cage while the pelvis is already
    // braking. Keep the gaze on the target through recoil and recovery.
    const braking=prep?0:wave(t,.082,heavy?.39:.274,.82);
    const damp=spec.faction==='astra'?1.11:machine?.71:1;
    const decel=strength*damp*(.85+.15*bank)*(braking-.64*returning);
    const pivot=cross*(sweep?7:steel?3:gun?2:4)*decel;
    const counterLean=(gun?-4:heavy?5:2)*decel;
    add(plan.offsets,'pelvis',counterLean,pivot,0);
    add(plan.offsets,'chest',-counterLean,-pivot,0);
    add(plan.offsets,'head',-2.3*decel,cross*3*decel,-.22*pivot);
    const mix=strength*intent*(spec.salvo>1?.51:machine?.79:.72);
    steer(plan.offsets,pitch,yaw,roll,mix);
    plant(plan,spec,t,fast,lift);
    if(!mix||spec.fused||spec.mounted||plan.linked||gun||draw)return;
    const grip=v.kineticGrip??={};
    const lead=grip.lead??=[0,0,0,0,0,0];
    const arc=sweep?wind-weight:0,stop=kind==='slam'?wind-weight:0;
    lead[0]+=cross*.071*arc*mix;
    lead[1]+=(.072*stop+.024*wind-.033*catchUp)*mix;
    lead[2]+=(.024*extension-.045*wind-.058*catchUp)*mix;
    lead[3]+=(-18*stop+8*catchUp)*mix;
    lead[4]+=cross*18*arc*mix;
    // A close blow chambers the elbow before the hand accelerates.
    // After a block the fist folds early, while an open cut follows
    // through. Each correction is zero at the public contact stamp.
    if(!caster){
      const drawBack=prep?wave(t,.02,heavy?.39:.32,.82):0;
      const rebound=prep?0:wave(t,.015,sink?.17:heavy?.39:.26,.66);
      const catchForce=(sink?1.45:oppose)*rebound;
      const chamber=(steel?.62:sweep?.84:1)*drawBack;
      lead[2]-=(.046*chamber+.035*catchForce)*mix;
      lead[1]+=(heavy?.055:.029)*mix*(chamber-.67*catchForce);
      lead[0]+=cross*(steel?.008:.033)*mix*(chamber-.46*catchForce);
      lead[3]+=mix*(heavy?10:6)*(chamber-catchForce);
    }
    // Break the weapon line only after contact. A shaft stays parallel,
    // a shield rolls out and a blade follows the cutting shoulder.
    if(!prep&&!steel){
      const drift=returning*mix;
      const tip=kind==='slam'?15:kind==='shield'?-7:sweep?10:4;
      lead[3]+=tip*drift;
      lead[4]+=cross*(sweep?17:kind==='shield'?12:6)*drift;
      lead[1]+=(kind==='slam'?-.064:kind==='close'?.057:.033)*drift;
    }
    // Never move a secondary hand off a shared shaft.
    if(v.family==='fist'||v.family==='claw'||v.family==='twin'){
      const off=grip.other??=[0,0,0,0,0,0];
      off[0]-=hand*(rough?.052:.034)*weight*mix;
      off[1]+=.063*extension*mix;
      off[2]-=.062*extension*mix;
    }
  }
  // Only the resolved receipt is authoritative. Its source and victim
  // coordinates stay valid if either unit has since moved or disappeared.
  const windows={intercept:.16,graze:.225,hit:.295,predicted:.46};
  function receive(plan,u,p,now,spec){
    const hit=u.impact;
    if(!hit||!(hit.loss>0&&u.hp>0)||hit.result!==plan.reaction||
       !(hit.at>=Math.max(0,u.entryAt??0,u.deployedAt??0)))return;
    const t=(now-hit.at)/windows[hit.result];
    if(!(t>=0&&t<1))return;
    const dx=hit.sx-hit.x,dz=hit.sy-hit.y,len=Math.hypot(dx,dz);
    if(!(len>1e-4&&Number.isFinite(len)))return;
    const a=p.yaw||0,cs=Math.cos(a),sn=Math.sin(a);
    const side=(dx*cs-dz*sn)/len,front=(dx*sn+dz*cs)/len;
    const braced=plan.delivery?.brace;
    const guard=hit.result==='intercept',glance=hit.result==='graze';
    const critical=hit.result==='predicted',machine=spec.faction==='monarch';
    const shield=spec.weapon==='shield';
    const seed=hit.at*1.37+(hit.stroke||0)*2.4+(hit.take||0)*1.61+
      (hit.serial||0)*.39+(u.deployment||0)*1.06;
    const turn=Math.sin(seed),lean=Math.cos(seed);
    const near=Math.abs(side)>.15?Math.sign(side):turn>0?1:-1;
    const weapon=globalThis.CoriumChoreography?.[hit.weaponId];
    const kind=weapon?.kinds?.[globalThis.CoriumAttackPose?.(hit.weaponId,hit.serial,hit.stroke||0)]||weapon?.kind;
    const blunt=kind==='slam'||kind==='shield'||kind==='lob';
    const cut=kind==='sweep',point=kind==='pole'||kind==='thrust'||kind==='aim';
    // One dominant reaction for simultaneous strikes. A rapid second hit
    // catches a loaded leg instead of repeating another full extension.
    let previous=Infinity;
    for(const e of globalThis.CoriumContact400?.get(u)||[]){
      const dt=hit.at-e.at;
      if(e.loss>0&&dt>1e-6&&e.at>=(u.entryAt??0))previous=Math.min(previous,dt);
    }
    const stagger=1-span(previous,.09,.39);
    const intensity=span(Math.sqrt(hit.loss/u.hp),.08,.55);
    const power=(.53+.57*intensity)*(machine?.88:1)*(1-.27*stagger);
    const start=point?.079:blunt?.143:.108;
    const impact=wave(t,-.055,start+.023*turn,.44+.035*lean);
    const lag=wave(t,.055,start+.13,.54);
    const catchUp=wave(t,.18,machine?.42:.54+.042*lean,.85);
    const restore=wave(t,.48,.746+.035*turn,1);
    const force=power*(critical?1.19:guard?.57:glance?.71:1);
    const blow=impact*force,recoil=lag*force,load=catchUp*force;
    const push=(blunt?1.17:point?.87:1)*(critical?1.23:1);
    const individual=plan.name==='hit'&&!p.moving&&!plan.arrival&&!braced;
    const torso=plan.offsets;
    if(individual){
      let pitch,twist,bank;
      if(guard){
        pitch=(shield?12:8)*blow+6*load;
        twist=near*(13*blow-6*load);
        bank=near*(5*recoil-3*load);
      }else if(glance){
        pitch=8*blow-5*restore;
        twist=near*(40*blow+12*recoil-15*load);
        bank=near*(18*recoil-7*load);
      }else{
        const arc=push*(point?34:31)*blow;
        pitch=-front*arc+(blunt?26:19)*load+turn*6*recoil-6*restore;
        twist=near*((cut?28:point?9:15)*blow+(6+8*lean)*recoil-11*load);
        bank=side*arc+near*((cut?10:4)*recoil-5*load);
      }
      steer(torso,pitch,twist,bank,(.81-.15*intensity)*(1-span(t,.78,1)));
      // Hit clips have no locomotion IK by default. Keep the bind stance
      // under both hips while the knees take the load and the far foot
      // catches it. Raise only a heel on a heavy impact. No grid offset.
      if(!plan.delivery&&!plan.balance&&plan.shift){
        const anchor=1-span(t,.74,1);
        const contact=guard?.018:glance?.027:critical?.099:.065;
        const dip=contact*(.22*blow+.52*recoil+load*(1+.33*stagger));
        const shift=plan.shift;
        const lateral=glance?near*.035*lag:0;
        shift[0]=limit(.47*shift[0]-.045*side*blow-lateral*front,-.102,.102);
        shift[1]=limit(.47*shift[1]-.039*front*blow+lateral*side,-.112,.112);
        plan.balance={lead:near,support:anchor,pivot:0,travel:0,width:0,
          front:0,back:0,depth:Math.min(.148,dip+.34*Math.hypot(...shift)),
          lift:critical&&!machine?.023*recoil:0};
        plan.delivery={e:0};
      }
      if(!spec.fused&&!spec.mounted&&!plan.linked){
        // Let the exposed arm yield first. The other arm closes across the
        // centre later. Preserve the grip of any two-handed prop.
        const paired=spec.weapon==='pole'||spec.weapon==='bow'||spec.weapon==='rifle'||
          spec.weapon==='heavy'||spec.weapon==='staff';
        if(!paired)for(const sign of [-1,1]){
          const arm=sign===1?'left_':'right_',same=sign===near;
          const raise=(same?recoil:load)*(shield&&sign===spec.hand?1.21:1);
          const cast=(same?blow:recoil)*(glance?-1:1);
          add(torso,arm+'upper_arm',13*cast-17*raise,near*(7*cast-4*raise),sign*9*raise);
          add(torso,arm+'forearm',-15*raise+5*restore,sign*6*cast,-near*4*raise);
          add(torso,arm+'hand',-6*cast+5*raise,near*4*raise,sign*6*cast);
        }
      }
    }else if(braced){
      // Keep both shield grips and the brace solver, absorb into the rear
      // knee, then tip the outer edge back toward the source.
      braced.depth=Math.min(.206,braced.depth+.031*(recoil+.74*load));
      braced.flinch=Math.min(1,braced.flinch+.48*blow);
      add(torso,'chest',-9*front*blow+6*load,near*(8*blow-4*load),side*8*recoil);
    }else{
      // A moving or attacking unit keeps its gait and fitted contact.
      const k=p.moving?.66:.43;
      add(torso,'chest',k*(-10*front*blow+4*load),k*near*7*recoil,k*side*10*blow);
    }
    // The neck trails the first impulse, the hips absorb it later. Oppose
    // the rib cage to keep the grip aligned through a simultaneous trade.
    const k=individual?1:.56;
    const absorb=(machine?.7:1)*k*(recoil-.68*load);
    if(!p.moving&&!braced){
      add(torso,'pelvis',-3*front*absorb,4*near*absorb,3*side*absorb);
      add(torso,'chest',3*front*absorb,-4*near*absorb,-3*side*absorb);
    }
    add(torso,'head',k*(guard?9*blow:front*(4*blow-8*recoil)+8*load),
      k*near*(8*load-6*restore)+3*near*absorb,-k*near*5*recoil);
  }
  function alert(plan,u,now,spec){
    if(plan.phase!=='idle'||plan.name!=='idle'||plan.reaction||plan.inertia||
      plan.watch?.turning||plan.company||plan.alert||plan.culture||u.windup||u.rejoining)return;
    const since=now-Math.max(u.entryAt??0,u.deployedAt??0,u.impact?.at??0,u.strike?.at??0,
      Number.isFinite(u.stepAt)?u.stepAt+(u.stepDuration||0):0);
    const amount=span(since,.2,.61);
    if(!amount)return;
    const seed=Number(spec.id.slice(1))*1.931+(u.side||0)*3.07+(u.deployment||0)*2.53;
    const loop=(now/spec.period+seed)%1;
    const machine=spec.faction==='monarch',scout=spec.preferred==='scan';
    const organic=spec.faction==='astra',h=spec.hand;
    const flick=wave(loop,.085,machine?.15:.24,.48)-.62*wave(loop,.57,.685,.89);
    const eyes=span(loop,.045,.107)-span(loop,.34,.423)-
      .63*(span(loop,.542,.633)-span(loop,.78,.93));
    const breath=machine?0:Math.sin(now*(2.06+.23*Math.sin(seed))+seed);
    const set=amount*(machine?.71:organic?1.18:1);
    const sway=h*(spec.preferred==='shift'?8:4)*flick;
    const dip=spec.preferred==='check'||spec.preferred==='adjust'?5:2;
    // A quick look leads the slower carriage of armour. Mechanical rigs
    // lock on the bearing instead of sharing an organic breathing cycle.
    add(plan.offsets,'head',set*(dip*flick-1.25*breath),set*h*(scout?16:10)*eyes,-set*sway*.71);
    add(plan.offsets,'chest',set*(1.68*breath-dip*flick*.46),set*h*6*flick,set*sway);
  }
  function apply(id,plan,u,p,now,battle,motion){
    const spec=globalThis.CoriumChoreography?.[id];
    if(!spec||!p.field||u.hidden||u.live===false||u.curhp<=0||battle?.winner!=null||
       p.backStep||p.forced||p.relock||p.pivot||p.miss||p.lookAhead||motion.walk||
       plan.forced||plan.status||plan.collapse||plan.relock||plan.pivot||plan.turnStep||
       plan.outcome||plan.name==='death'||plan.name==='dodge'||plan.name==='deploy'||plan.name==='retreat')return;
    if(!motion.skillId&&plan.reaction&&battle?.phase==='action')receive(plan,u,p,now,spec);
    if(plan.gait&&p.moving&&plan.name==='walk')stride(plan,spec,u,p);
    if(p.moving||plan.gait||plan.delivery?.brace&&(!plan.delivery.attack||motion.skillId))return;
    if(motion.skillId){
      const v=plan.delivery;
      plantSkill(plan,spec,motion);
      if(!v?.skill||spec.fused||spec.mounted||plan.linked||plan.name==='dodge')return;
      // A glance to the active hand before release, then back to the target.
      // Never change the cast endpoints or the authored grip.
      const mark=wave(v.t,0,v.casting?.62:.32,1);
      if(mark)add(plan.offsets,'head',(v.casting?4:-3)*mark,spec.hand*5*mark,-spec.hand*2*mark);
      return;
    }
    if(plan.delivery?.attack){
      if(battle.phase==='action')attack(plan,u,now,spec);
    }else if(!globalThis.CoriumBearing)alert(plan,u,now,spec);
  }
  // Raise the carried weapon at the end of an approach, without
  // forecasting an attack. Only the public positions of visible enemies
  // matter. The simulation still owns target selection, damage and VFX.
  function approach(r,plan,u,battle,now,yaw){
    const stepping=plan.name==='walk'&&plan.gait?.last;
    const prior=r.approachGrip;
    const arriving=plan.name==='idle'&&prior&&prior.at===u.stepAt&&
      prior.serial===u.deployment&&prior.round===battle.round;
    const age=now-u.stepAt-u.stepDuration;
    if((!stepping&&!arriving)||!Number.isFinite(age)||age<-.16||age>=.15||
       !Number.isFinite(yaw)||plan.rewind||plan.forced||plan.collapse||
       plan.pivot||plan.turnStep||plan.status||plan.reaction||plan.relock||
       plan.delivery?.attack||plan.delivery?.skill||plan.linked||
       u.windup||u.autoShotsLeft===0||u.locomotion?.regroup||
       u.stepAt==null||u.stepDuration<=0){
      r.approachGrip=null;
      return 0;
    }
    if(stepping){
      const spec=globalThis.CoriumChoreography?.[u.id];
      if(!spec||spec.fused||spec.mounted)return 0;
      const sx=Math.sin(yaw),sy=Math.cos(yaw),range=u.rng||spec.range;
      const facing=v=>{
        if(v.side===u.side||v.live===false||v.hidden||v.moving||
           (v.curhp??v.hp??1)<=0)return false;
        const dx=v.x-u.x,dy=v.y-u.y,d=Math.hypot(dx,dy);
        // Long-range fire uses axial cells, including on approach.
        return d>0&&Math.max(Math.abs(dx),Math.abs(dy))<=range&&
          (range<=2||dx===0||dy===0)&&
          dx*sx+dy*sy>.69*d;
      };
      if(!battle.captains?.some(facing)&&!battle.troops?.some(facing)){
        r.approachGrip=null;
        return 0;
      }
      if(!prior||prior.at!==u.stepAt||prior.serial!==u.deployment||prior.round!==battle.round)
        r.approachGrip={at:u.stepAt,serial:u.deployment,round:battle.round};
    }
    return .4*span(age,-.16,0)*(1-span(age,.05,.15));
  }
  return Object.freeze({apply,splice,settle,approach});
})();
