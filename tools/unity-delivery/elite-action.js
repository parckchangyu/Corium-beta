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
    const rhythm=[0,.03,-.025,.043,.025,-.036][i]||0;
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
    // Never move a secondary hand off a shared shaft.
    if(v.family==='fist'||v.family==='claw'||v.family==='twin'){
      const off=grip.other??=[0,0,0,0,0,0];
      off[0]-=hand*(rough?.052:.034)*weight*mix;
      off[1]+=.063*extension*mix;
      off[2]-=.062*extension*mix;
    }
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
       p.moving||p.backStep||p.forced||p.relock||p.pivot||p.miss||p.lookAhead||motion.walk||
       plan.forced||plan.status||plan.collapse||plan.relock||plan.pivot||plan.turnStep||
       plan.outcome||plan.delivery?.brace||plan.gait)return;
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
    }else alert(plan,u,now,spec);
  }
  return Object.freeze({apply});
})();
