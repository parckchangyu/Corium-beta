// Secondary acting on the public pose timeline, before grip and foot IK.
// No hidden orders, wall clock, per-frame random choices or extra targets.
;globalThis.CoriumBearing=(()=>{
  'use strict';
  const clip=n=>n<=0?0:n>=1?1:n;
  const smooth=n=>{const t=clip(n);return t*t*(3-2*t)};
  const rise=(t,a,b)=>smooth((t-a)/(b-a));
  const beat=(t,a,b,c,d)=>rise(t,a,b)*(1-rise(t,c,d));
  const priority={scan:0,check:1,adjust:1,shift:2,tilt:3,signature:3};
  // Two different orders with the same first pose. Neighbouring phrases
  // cannot repeat, even across a shuffle boundary.
  const order=[[0,2,1,3],[0,1,3,2],[0,3,2,1]];
  function add(o,key,x,y,z){
    const q=o[key]??=[0,0,0];
    q[0]+=x;q[1]+=y;q[2]+=z;
  }
  function pivot(spec,o,arc,t,moving,aiming){
    if(!Number.isFinite(t)||!(t>0&&t<1)||!Number.isFinite(arc)||Math.abs(arc)<.055)return;
    const clock=spec.faction==='monarch',weight=spec.gear==='heavy'||spec.gear==='hammer'||spec.gear==='shield';
    const force=Math.min(1,Math.abs(arc)*.65)*(moving?.85:aiming?.7:1);
    const side=Math.sign(arc),dir=side*force;
    const eye=beat(t,0,clock?.12:.18,.21,.58);
    const swivel=beat(t,.04,weight?.38:.29,.43,.78);
    const catchFoot=beat(t,.34,.65,.70,1);
    const check=beat(t,.62,clock?.77:.83,.85,1);
    // Eyes break first. The loaded shoulder lags one beat, the pelvis
    // resists and the upper body brakes on the receiving foot.
    add(o,'head',force*(1.4*swivel-2*check),dir*(9*eye-4*swivel-2*check),-dir*2.8*catchFoot);
    add(o,'chest',force*((weight?5:3)*catchFoot-1.7*check),
      dir*(7.5*swivel-(clock?1:4)*check),dir*(3.8*catchFoot-2.2*swivel));
    if(aiming)return;
    add(o,'pelvis',1.2*force*catchFoot,-dir*4.5*swivel,dir*1.4*catchFoot);
    if(!spec.fused&&!spec.mounted&&spec.melee&&spec.gear!=='pole'){
      const near=side>0?'left_':'right_';
      add(o,near+'upper_arm',3.8*force*catchFoot,-dir*4*swivel,dir*3*check);
      add(o,near+'forearm',force*(-5*catchFoot+2*check),0,0);
    }
  }
  function rest(spec,plan,u,p,now){
    if(plan.name!=='idle'||plan.phase!=='idle'||plan.gait||plan.inertia||plan.arrival||
       plan.delivery?.attack||plan.delivery?.brace||plan.recoveryLayer||plan.company||
       plan.culture||plan.alert||u.windup||u.rejoining||p.watch?.turning)return;
    const seed=Number(spec.id.slice(1))*41+spec.id.charCodeAt(0)*17+(u.deployment||0)*13+(u.side||0)*11;
    const elapsed=now-(u.entryAt??0);
    const last=Math.max((u.entryAt??0)+1.04,u.strike?.at??-1,u.impact?.at??-1,u.healedAt??-1,
      Number.isFinite(u.stepAt)?u.stepAt+(u.stepDuration||0):-1);
    const force=rise(now-last,.24,.64)*((plan.combatRest||plan.duel)?.42:1);
    if(!force)return;
    const clock=elapsed/spec.period+(seed%89)/89,slot=Math.floor(clock);
    const take=(seed+Math.floor(slot/4))%3;
    const gesture=(order[take][slot%4]+priority[spec.preferred])%4;
    const hash=(seed*37+slot*71+Math.floor(slot/3)*29)%101;
    const k=hash/100,sign=(hash%2?1:-1)*spec.hand;
    const mech=spec.faction==='monarch',bio=spec.faction==='astra',rogue=spec.faction==='black_comet';
    const drive=force*(bio?1.16:rogue?1.08:1),o=plan.offsets;
    const t=clip((clock-slot-(.06+.22*k))/(.59-.21*k));
    if(t<=0||t>=1)return;
    const first=beat(t,.01,mech?.096:.17,.37,.61);
    const echo=beat(t,.51,mech?.64:.71,.76,.94);
    const roll=beat(t,.10,.34,.48,.87);
    const settle=beat(t,.39,.54,.66,1);
    const glance=drive*sign*(first-(mech?.24:.51)*echo);
    const momentum=drive*sign*(roll-(mech?.15:.39)*settle);
    const target=Math.min(1,Math.abs(p.watch?.gaze??0)/16);
    const free=1-.82*target;
    if(gesture===0){
      // Check the flank, then the near edge. A moving threat owns the eyes.
      add(o,'head',drive*(2*echo-first),free*(spec.role==='저격'?18:13)*glance,-2*momentum);
      add(o,'chest',.8*drive*roll,free*6.5*momentum,1.6*momentum);
    }else if(gesture===1){
      // Check the active hand. Never break a two-handed or fused grip.
      const hand=spec.hand,prefix=hand>0?'left_':'right_';
      add(o,'head',free*drive*(8*first-2*echo),free*hand*drive*6*roll,hand*drive*3*roll);
      add(o,'chest',drive*(3*roll-2*settle),-hand*drive*3*roll,0);
      if(!spec.fused&&!spec.mounted&&['shield','fist','blade','dual','device','claw'].includes(spec.gear)){
        const brace=spec.gear==='shield'?1.33:1;
        add(o,prefix+'upper_arm',-drive*6*roll*brace,0,hand*drive*3*roll);
        add(o,prefix+'forearm',-drive*10*settle*brace,hand*drive*4*roll,0);
        add(o,prefix+'hand',drive*4*settle,0,hand*drive*5*echo);
      }
    }else if(gesture===2){
      // Change the loaded leg without moving the root or the planted toes.
      add(o,'pelvis',1.4*drive*roll,-2*momentum,2.7*momentum);
      add(o,'chest',-2*drive*settle,5*momentum,-6*momentum);
      add(o,'head',drive*settle,-3*momentum,2*momentum);
    }else{
      // Servo indexing, checking the sights, a wary glance over one shoulder,
      // or a lifted chin and unfurling chest on living Astra rigs.
      const lift=bio?-7:rogue?4:mech?2:-2;
      add(o,'head',drive*lift*(first-.38*echo),free*(mech?16:rogue?15:7)*glance,(rogue?6:2)*momentum);
      add(o,'chest',drive*(bio?-5:2)*roll,(rogue?8:4)*momentum,(bio?5:2)*momentum);
    }
  }
  function apply(id,plan,u,p,now,battle,motion){
    const spec=globalThis.CoriumChoreography?.[id];
    if(!spec||!p.field||!plan.offsets||!Number.isFinite(now)||u.live===false||u.hidden||
       u.curhp<=0||battle?.winner!=null||p.forced||p.backStep||p.relock||p.pivot||p.miss||
       plan.reaction||plan.forced||plan.status||plan.collapse||plan.outcome||plan.pivot||
       motion.skillId||u.locomotion?.regroup&&p.moving||
       !['idle','walk','guard'].includes(plan.name))return;
    if(p.sightTurn)return pivot(spec,plan.offsets,p.sightTurn.arc,p.sightTurn.t,false,true);
    if(p.turnStep||p.moving){
      const t=p.moving?(p.progress??1)/.32:p.turnProgress??p.turnStep.progress;
      return pivot(spec,plan.offsets,p.turnStep?.turn??p.turn,t,p.moving,false);
    }
    rest(spec,plan,u,p,now);
  }
  return Object.freeze({apply});
})();
