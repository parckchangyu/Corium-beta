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
  function attack(plan,u,now,spec){
    const v=plan.delivery,{kind,prep,hand,shot,i}=v;
    const profile=strokes[kind],event=prep?u.windup:u.strike;
    if(!profile||!event||!(event.at>=Math.max(u.entryAt??0,u.deployedAt??0))||
      !(event.duration>0&&event.at<=now)||(!prep&&
      !['hit','predicted','structure','graze','blocked','intercept'].includes(event.result)))return;
    const [start,hold,end,lean,twist,side,dip]=profile;
    const t=(now-event.at)/event.duration;
    const machine=spec.faction==='monarch',rough=spec.faction==='black_comet';
    const caster=kind==='spell',draw=kind==='bow',gun=shot&&!draw&&!caster;
    const heavy=kind==='slam'||kind==='shield'||kind==='lob';
    const sweep=kind==='sweep',cross=sweep&&v.family!=='twin'&&i%2?-hand:hand;
    const late=(plan.name==='critical'||event.finishing) ? .09 : 0;
    const {lift,bank,fast}=cadence(u,v,event);
    const rhythm=([0,.03,-.025,.043,.025,-.036][i]||0)+.023*lift-.044*fast;
    const strength=(plan.reaction?.5:1)*(event.result==='graze'?.65:1);
    const sink=event.result==='blocked'||event.result==='intercept';
    const intent=prep?span(t,0,.44):1-span(t,.52+late,1.07+late);

    // One reach per event. The previous layers blended distinct clocks and
    // could re-extend a withdrawn weapon in the second half of a stroke.
    const extension=prep?span(t,start+rhythm,(gun||draw) ? .81 : 1):
      1-span(t,hold+rhythm+late,end+rhythm+late-(sink?.10:0));
    v.drive=extension;
    if(!prep&&t>=1.12+late)return;
    const wind=prep?intent*(1-extension):0;
    const weight=prep?0:wave(t,0,heavy?.28:.17,.64+late);
    const catchUp=prep?0:wave(t,hold+late,heavy?.71:.57,1.07+late);
    const load=(prep?.74*wind:weight+.46*catchUp)*strength;
    const balance=plan.balance;
    if(balance&&balance.support>0&&!plan.arrival){
      // Apply before plantFeet so both boots retain the authored targets.
      balance.depth=Math.min(.164,balance.depth+dip*load*balance.support);
    }
    let pitch,yaw,roll;
    if(gun){
      // Brace during the sight picture. Kicks on a burst are already fitted
      // to individual muzzle stamps. Let the stock settle after the volley.
      const kick=prep?0:wave(t,-.036,kind==='lob'?.224:.129,kind==='lob'?.64:.47);
      const recoil=spec.salvo>1?.52*kick+.48*v.kick:kick;
      pitch=(prep?lean*intent:-lean*1.39*recoil+11*catchUp);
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
    if(balance?.support>0&&!plan.arrival&&!plan.reaction){
      const k=balance.support*strength;
      // plantFeet re-solves both soles after this short redistribution.
      plan.shift[0]=limit(plan.shift[0]+k*cross*(.018*bank*wind-.023*returning),-.14,.14);
      const resist=gun?-.019:heavy?-.024:steel?-.013:.009;
      plan.shift[1]=limit(plan.shift[1]+k*(resist*oppose*brace-.016*returning),-.14,.14);
      balance.depth=Math.min(.164,balance.depth+k*.014*returning);
    }
    // Oppose the weapon through the neck and trailing shoulder. Keep the
    // original stance accents, especially adjacent left/right-hand strikes.
    const mix=strength*intent*(spec.salvo>1?.39:machine?.73:.65);
    steer(plan.offsets,pitch,yaw,roll,mix);
    if(!mix||spec.fused||spec.mounted||plan.linked||gun||draw)return;
    const grip=v.kineticGrip??={};
    const lead=grip.lead??=[0,0,0,0,0,0];
    const arc=sweep?wind-weight:0,stop=kind==='slam'?wind-weight:0;
    lead[0]+=cross*.071*arc*mix;
    lead[1]+=(.072*stop+.024*wind-.033*catchUp)*mix;
    lead[2]+=(.024*extension-.045*wind-.058*catchUp)*mix;
    lead[3]+=(-18*stop+8*catchUp)*mix;
    lead[4]+=cross*18*arc*mix;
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
    // The eyes return before the weight comes off the catching foot.
    const k=individual?1:.56;
    add(torso,'head',k*(guard?9*blow:-6*front*recoil+8*load),
      k*near*(8*load-6*restore),-k*near*5*recoil);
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
    if(p.moving||plan.delivery?.brace||plan.gait)return;
    if(motion.skillId){
      const v=plan.delivery;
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
  return Object.freeze({apply});
})();
