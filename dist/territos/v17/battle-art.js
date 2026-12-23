// CORIUM BETA • contact, mass and material. No timers or simulation writes.
// Poses are additive before the IK pass. Traces and props share the renderer’s
// two existing pools. Every clock is a public, resolved battle event.
globalThis.CoriumBattleArt=(()=>{
  'use strict';
  const {PI,sin,cos}=Math,TAU=PI*2,sides=[-1,1];
  const clamp=x=>Math.min(1,Math.max(0,x));
  const smooth=t=>clamp(t)**2*(3-2*clamp(t));
  const peak=(t,start,top,end)=>smooth((t-start)/(top-start))*(1-smooth((t-top)/(end-top)));
  const xy=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y);
  const alive=u=>u.live!==false&&u.hp!==0&&u.curhp!==0&&!u.hidden;
  const hues={union:0x84ddff,black_comet:0xff893e,astra:0x90ffd7,monarch:0xffd569};
  const glints={union:'frost',black_comet:'sunburst',astra:'pollen',monarch:'gilt'};
  const resultTints={miss:0xe5d6bd,blocked:0xc9cdd0,evade:0xa3f9e3,
    intercept:0x64cfff,graze:0xffdd59,hit:0xff5546,predicted:0xff64b9};

  function rotate(plan,joint,pitch,yaw,roll){
    const r=plan.offsets[joint]??=[0,0,0];
    r[0]+=pitch;r[1]+=yaw;r[2]+=roll;
  }
  // Take the shoulders through a curve while the feet and the torso turn
  // on their existing clocks. No angle integration or pose drift on pause.
  function articulate(plan,u,p,time,battle){
    if(battle?.phase!=='action'||battle.winner!=null||!alive(u)||
       p.forced||p.miss||p.relock||p.backStep||plan.forced||plan.delivery?.skill)return;
    const v=plan.delivery;
    if(plan.name==='walk'&&plan.gait&&p.moving&&!plan.reaction){
      const g=plan.gait,t=clamp(p.progress??g.f);
      const response=g.heavy?1.25:u.role==='돌격'?1.07:.84;
      const turn=Math.max(-1,Math.min(1,(p.turn||0)*2/PI));
      const bank=turn*peak(t,0,.205,.53),aim=turn*peak(t,0,.085,.32);
      const catchUp=turn*peak(t,.23,.42,.83);
      const launch=g.first?peak(t,0,.18,.39):0;
      const stop=g.last?peak(t,.61,.83,1):0;
      const load=response*(4.1*launch-3.5*stop);
      rotate(plan,'chest',load,-9*bank+4.6*catchUp,-5.5*bank+2*catchUp);
      rotate(plan,'head',-.74*load,14*aim+6*bank-4*catchUp,3.5*bank);
      return;
    }
    if(plan.name==='hit'&&(u.role==='수호'||v?.brace)&&u.impact?.result){
      // A shield absorbs a frontal blow, then the shoulder returns. The
      // footprint and the resolved damage category remain unchanged.
      const a=u.impact,t=time-a.at;
      if(t<0||t>=.32||!Number.isFinite(a.sx)||!Number.isFinite(a.sy))return;
      const angle=Math.atan2(a.sx-u.x,a.sy-u.y)-(p.yaw||0);
      const press=(a.result==='graze'?.32:a.result==='intercept'?.54:1)*
        Math.max(0,cos(angle))*(peak(t,0,.066,.181)-.46*peak(t,.095,.182,.32));
      rotate(plan,'chest',6*press,-8*sin(angle)*press,0);
      rotate(plan,'head',-3.4*press,5*sin(angle)*press,0);
      return;
    }
    if(!v?.attack||v.prep||v.brace||plan.reaction||!u.strike||p.moving)return;
    // Use the fitted gesture's normalized clock, including the contact hold
    // for a confirmed finisher. The torso and weapon leave the hold together.
    const s=u.strike,t=v.t;
    if(!(time>s.at&&t>0&&t<1)||s.result==='evade'||s.result==='miss'||s.result==='blocked')return;
    const strong=s.finishing?1.28:s.result==='graze'?.53:s.result==='intercept'?.63:1;
    const rebound=peak(t,0,v.shot?.19:.285,.62)*strong;
    const settle=peak(t,.27,s.finishing?.73:.61,1)*strong;
    const direction=v.hand*(v.i%2?-1:1);
    let pitch=0,yaw=0,roll=0;
    switch(v.kind){
      case 'slam':pitch=8.2*rebound-4.3*settle;roll=v.hand*2.5*rebound;break;
      case 'shield':case 'pole':case 'thrust':
        pitch=-4.7*rebound+2.7*settle;yaw=v.hand*(4*rebound-5*settle);break;
      case 'sweep':yaw=direction*(12*rebound-5.6*settle);roll=direction*4.6*rebound;break;
      case 'spell':pitch=4.8*settle;yaw=v.hand*(8.1*rebound-5.3*settle);break;
      case 'bow':yaw=v.hand*(-7.7*rebound+3*settle);break;
      case 'aim':case 'lob':case 'shot':
        pitch=(v.kind==='aim'?-5.7:v.kind==='lob'?-7.3:-3.1)*rebound+2.1*settle;
        roll=v.hand*(2.7*rebound-1.4*settle);break;
      default:pitch=4.2*rebound;yaw=v.hand*(5.4*rebound-2.1*settle);
    }
    rotate(plan,'chest',pitch,yaw,roll);
    rotate(plan,'head',-.79*pitch,-.67*yaw,-.62*roll);
  }

  const misses=new WeakMap();
  function pose(row,u,p,time,reduced,battle,miss){
    if(u.id){
      if(miss&&battle.phase==='action'&&alive(u))misses.set(row,miss);
      else misses.delete(row);
      return;
    }
    // The crew sampler restores the saved joints before each pose. Transfer,
    // healing and stagger clips own their arms; no changes to their timing.
    const rig=row.external;
    if(reduced||!u.carry||!p.moving||!row.cargo?.visible||!rig?.crewBase?.length||
       row.g.userData.unitArt.motion!=='haul'||!alive(u)||!Number.isFinite(u.stepAt))return;
    const q=(time-u.stepAt)/Math.max(.01,u.stepDuration||.72);
    if(!(q>0&&q<1)||time-u.loadedAt<.44)return;
    const c=rig.joints?.get('chest'),h=rig.joints?.get('head');
    if(!c||!h)return;
    const weight=(u.carry>=20?1:.68)*sin(PI*q)**2;
    const lateral=weight*sin(TAU*q-.57),bob=weight*sin(2*TAU*q-.47);
    c.rotation.x+=.074*weight-.035*bob;c.rotation.z+=.052*lateral;
    h.rotation.x-=.056*weight;h.rotation.z-=.043*lateral;
    row.cargo.position.y+=.034*bob;row.cargo.rotation.z-=.119*lateral;
  }

  const shift=(p,x,y,z)=>{const v=p.clone();v.x+=x;v.y+=y;v.z+=z;return v};
  const polar=(p,a,r,h)=>shift(p,r*sin(a),h,r*cos(a));
  const vertical=(p,x,y)=>shift(p,x,y,0);
  // createTrails samples the line synchronously with a three-point tangent.
  // No allocations per sample, even on a two-sided engraving.
  const nib=[];
  let cursor=0;
  function stroke(ribbon,a,b,width,tint,alpha,arc=0,bendX=0,bendZ=0,core=.39){
    if(alpha<=.005||width<=.001)return;
    const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
    ribbon(f=>{
      cursor=(cursor+1)%3;
      const q=nib[cursor]??=a.clone(),curve=4*f*(1-f);
      q.x=a.x+dx*f+bendX*curve;q.y=a.y+dy*f+arc*curve;q.z=a.z+dz*f+bendZ*curve;
      return q;
    },width,tint,alpha,core);
  }
  // Snapshot-only secondary props. The frame's point projector is a unique
  // key for a single viewport and draw, even when two views share a clock.
  const ejecta=new WeakMap();
  function shot(point,sh,t,start,b,fit,variant,finish,ribbon){
    if(!ribbon||!(t>=0&&t<1)||!point||sh.result==='miss'||sh.result==='evade'||sh.result==='blocked')return;
    const dx=sh.tx-sh.x,dz=sh.ty-sh.y,len=Math.hypot(dx,dz);
    if(!(len>.01))return;
    const ax=dx/len,az=dz/len,sign=variant%2?-1:1;
    const along=(v,f,s,h)=>shift(v,ax*f-az*s,h,az*f+ax*s);
    const w=1-t,decay=w*w,tone=hues[sh.faction]??0xffda8b;
    const primary=sh.result!=='intercept'&&sh.result!=='graze';
    if(fit.shot){
      let items=ejecta.get(point);
      if(!items){items=[];ejecta.set(point,items)}
      if(items.length>=6)return;
      items.push({start,t,ax,az,fit,sign});
      if(fit.kind==='spell'){
        // The twin strands spring toward the actual hand. No duplicate hit.
        const focus=along(start,.07,0,.08*t);
        for(const k of sides)stroke(ribbon,along(start,-.16,k*.24*w,.22*w),focus,.043*w,0x85ffbd,.87*w,
          .054,az*k*.087,-ax*k*.087);
      }else if(fit.kind==='bow'){
        for(const k of sides)stroke(ribbon,along(start,-.03,0,k*.265*w),
          along(start,-.158*w,0,0),.023,0xffefbe,.78*w);
      }else if(fit.kind==='aim'){
        // Do not draw a second straight line through cover on a bypass.
        if(!sh.bypass&&t<.74)stroke(ribbon,along(start,.07,.046,.028),along(b,-.09,.046,.028),
          .022*w,0xc6efff,.87*w);
      }else if(t<.35)stroke(ribbon,along(start,0,-.16*w,0),along(start,0,.16*w,0),.047,0xffeb98,decay,.048);
      return;
    }
    if(!primary||t>.8)return;
    const contrast=finish?1:.66;
    if(fit.kind==='slam'){
      for(const d of sides)stroke(ribbon,along(b,.036,d*.08,-.15),along(b,.07,d*(.26+.29*t),-.25),
        .068*w,0xffaf4e,contrast*w,.09+.085*t);
    }else if(fit.kind==='sweep'){
      // Tight honed edge followed by a slower coloured afterimage.
      stroke(ribbon,along(b,-.26,-sign*.27*w,.215*w),along(b,.074,sign*(.31+.21*t),-.17),
        .042*w,tone,contrast*w,.065,.126*ax,.126*az,.97);
    }else if(fit.kind==='shield'){
      stroke(ribbon,along(b,-.05,-.19,-.21),along(b,-.05,.19,.21),
        .073*w,tone,contrast*decay,0,.14*ax,.14*az);
    }else if(finish){
      stroke(ribbon,along(b,.054,0,.073),along(b,.52,0,.16),.06*w,0xffcb75,.92*w);
    }
  }


  function castResidue(battle,time,paint,put){
    // No pre-fire arcs. The public release receipt owns the stroke. A hidden
    // mine and a queued or cancelled cast cannot spend a light slot.
    const cues=battle.skillCues;
    if(!cues?.length)return;
    let left=4;
    for(let n=cues.length-1;n>=0&&left>0;n--){
      const c=cues[n],dt=time-c.at;
      if(c.phase!=='release'||!xy(c.src)||!xy(c)||!(dt>=0&&dt<.31)||
        c.side&&(c.id==='SB02'||c.effect==='trap')||(paint.crowding?.get(c)??0)>.3)continue;
      const tint=glints[battle.teams?.[c.side]];
      if(!tint)continue;
      left--;
      const t=dt/.31,k=1-t,angle=Math.atan2(c.x-c.src.x,c.y-c.src.y);
      if(c.id==='C09'||c.id==='C03'){
        const p=paint.point(c.src.x,c.src.y,.044);
        for(const s of sides){
          const at=polar(p,angle+PI+s*.79,.071+.242*t,.031+.079*t);
          put('veil',at,[.072+.18*t,.042+.06*t,.58*k]);
          put(tint,at,[.114*k,.061*k,.58*k]);
        }
      }else if(c.id==='C05'||c.id==='C07'||c.id==='C08'){
        const at=paint.point(c.x,c.y,.17+.41*t);
        for(const s of sides)put(tint,polar(at,t*3+s*PI/2,.37-.11*t,0),[.11,.19,.84*k]);
      }else{
        const p=paint.point(c.src.x,c.src.y,.375);
        put(tint,polar(p,angle,.14+.13*t,.04+t*.21),[.212*k,.157*k,.57*k]);
      }
    }
  }

  function munitions(paint,put){
    const list=ejecta.get(paint.point);
    if(!list)return;
    ejecta.delete(paint.point);
    for(const {start,t,ax,az,fit,sign} of list){
      const k=1-t,hand=fit.hand;
      if(fit.kind==='spell'||fit.kind==='bow'){
        const petal=fit.kind==='spell',bloom=sin(PI*t);
        const q=shift(start,ax*.19*t-az*.124*sign*bloom,.08+.20*t,az*.19*t+ax*.124*sign*bloom);
        put(petal?'leafChip':'giltChip',q,.066*k,sign*5*t,2.2*t,sign*2.7);
        put(petal?'pollen':'gilt',q,[.18*k,.112*k,.86*k]);
        continue;
      }
      const travel=.046+.23*t;
      put('veil',shift(start,ax*travel,.034+.201*t,az*travel),[.079+.19*t,.054+.087*t,.43*k]);
      if(t<.31)put('sunburst',start,[.22,.12,.92*(1-t/.31)]);
      if(fit.family!=='rifle'&&fit.family!=='heavy'&&fit.family!=='dual')continue;
      // The extractor is behind the muzzle. At one board cell per model,
      // the free-falling case loses roughly half a torso height in 0.26s.
      const side=hand*(.043+.48*t),back=.146+.087*t;
      const q=shift(start,-ax*back-az*side,.59*t-1.145*t*t,-az*back+ax*side);
      const floor=paint.point(q.x+3.5,q.z+3.5,.027).y;
      const rise=Math.max(0,floor-q.y);
      q.y+=1.24*rise;
      const size=(fit.kind==='aim'?1.16:.875)*(1-smooth((t-.74)/.26));
      put('spentBrass',q,size,Math.atan2(ax,az),1.02+10*t,hand*(.54+6.3*t));
      if(t>.14&&t<.53)put('gilt',q,[.085,.058,.54*sin(PI*(t-.14)/.39)]);
    }
  }

  function commandProps(c,age,paint,put,actors){
    if(c.faction==='union'&&age>=1.28&&age<1.94&&c.tiles?.length===3){
      // Lead light follows the two legs of the exact three-cell V. It never
      // highlights an intervening tile as a fourth damage target.
      const k=(age-1.28)/.66,top=paint.point(c.tiles[0].x,c.tiles[0].y,.49);
      for(let j=1;j<3;j++){
        const edge=paint.point(c.tiles[j].x,c.tiles[j].y,.49);
        const q=edge.clone().lerp(top,smooth(k));q.y+=.17*sin(PI*k);
        put('frost',q,[.105,.19,.83*sin(PI*k)]);
        stroke(paint.ribbon,edge,top,.037,0x8fdfff,.66*sin(PI*k),.17);
      }
    }else if(c.faction==='black_comet'&&age<.78){
      const hull=paint.hull(1-c.side);if(!hull)return;
      const base=shift(hull,0,.39,0);
      const bank=base.clone().lerp(paint.point(3.5,3.5,.54),.38);
      const bearing=Math.atan2(bank.x-base.x,bank.z-base.z);
      const close=smooth(age/.37),spring=smooth((age-.37)/.41);
      const weight=peak(age,0,.18,.78);
      for(const s of sides){
        const heel=polar(base,bearing+s*1.51,.51,.073);
        const reach=polar(bank,bearing+s*.99,.55-.46*close,.44*(1-close));
        const claw=reach.lerp(heel,spring);
        put('hook',claw,.88*weight,bearing,-1.31+s*.28,s*(1.5-close));
        stroke(paint.ribbon,heel,claw,.041,0xf37732,.76*weight,-.14*(1-close));
        for(let j=1;j<5;j++){
          const link=heel.clone().lerp(claw,j/5);
          link.y-=.14*(1-close)*4*(j/5)*(1-j/5);
          put('link',link,.88*weight,bearing+1.57,(j%2)*1.57,.23*s);
        }
      }
    }else if(c.faction==='astra'&&age<.94&&c.tiles?.length){
      const home=paint.hull(1-c.side);
      for(let j=0;j<Math.min(c.tiles.length,5);j++){
        const tile=c.tiles[j];if(!xy(tile))continue;
        // Braid around the existing leaf on its own indexed recall clock.
        // The leaf has already registered the original enemy position.
        const t=(age-.024*(j%5))/.84;
        if(!(t>0&&t<1)||!home&&!xy(tile.to))continue;
        const root=paint.point(tile.x,tile.y,.273);
        const tip=home?shift(home,0,.51,0):paint.point(tile.to.x,tile.to.y,.16);
        const path=f=>{
          const q=root.clone().lerp(tip,smooth(f));
          q.y+=(.56+.115*(j%4))*sin(PI*f);
          return q;
        };
        const heading=Math.atan2(tip.x-root.x,tip.z-root.z);
        const fade=sin(PI*t),swing=.119*fade*(j%2?-1:1);
        const q=path(t),tail=path(Math.max(0,t-.19));
        put('sprig',q,.32*fade,heading,PI*.46,j+t*6);
        stroke(paint.ribbon,tail,q,.038*fade,0x7ff5b2,.88*fade,
          .06*fade,cos(heading)*swing,-sin(heading)*swing);
      }
    }else if(c.faction==='monarch'&&age<.86){
      for(const [u,row] of actors){
        if(!u.id||!alive(u)||!u.ascended||u.side!==c.side||u.deployment!==c.caster||
           !row.g.visible||row.exit)continue;
        const lock=smooth((age-.08)/.415),w=peak(age,0,.43,.86);
        // The vanes lock into the diadem on the existing 495 ms audio cue.
        for(let j=0;j<5;j++){
          const a=j*TAU/5+row.g.rotation.y+(1-lock)*.95;
          const q=polar(row.g.position,a,.52-.327*lock,.35+.659*lock);
          put('giltChip',q,[.104*w,.077*w,.17*w],a,PI/2,0);
          put('gilt',q,[.104*w,.164*w,.78*w]);
        }
        break;
      }
    }
  }
  function props(state,time,paint,actors,put){
    if(!paint.particles||paint.low||paint.reduced||!paint.ships)return;
    munitions(paint,put);
    castResidue(state,time,paint,put);
    for(const c of state.ultimateCues||[]){
      const age=time-c.at;
      if(age>=0&&age<2)commandProps(c,age,paint,put,actors);
    }
  }


  // Non-contact orders are never sent to the hit painter. Two scuffs in
  // empty ground, an open pair of escape marks, or a stop at the muzzle.
  function noContact(u,row,m,age,paint){
    const blocked=m.kind==='blocked',evade=m.kind==='evade',ink=resultTints[m.kind];
    if(!ink||!xy(u)||(!blocked&&(!xy(m)||m.x<0||m.y<0||m.x>7||m.y>7)))return;
    const bearing=xy(m)?Math.atan2(m.x-u.x,m.y-u.y):row.g.rotation.y;
    const c=sin(bearing),d=cos(bearing);
    const root=blocked?polar(row.g.position,bearing,.31,.47):paint.point(m.x,m.y,.066);
    const at=(x,y,z=0)=>shift(root,d*x+c*z,y,-c*x+d*z);
    const t=age/.31,q=(paint.reduced||!paint.particles)?.48:smooth(t);
    const opacity=.96*(1-smooth((t-.36)/.64));
    for(const s of sides){
      if(blocked){
        const face=paint.ribbon.face??vertical;
        stroke(paint.ribbon,face(root,-.18,s*.072,.30),face(root,.18,s*.072,.30),.046,ink,opacity);
      }else if(evade){
        const gap=.071+.184*q,rim=at(s*(gap+.135),.069);
        for(const z of sides)
          stroke(paint.ribbon,at(s*gap,.015,.172*z),rim,.052,ink,opacity);
      }else{
        stroke(paint.ribbon,at(s*.045,0,-.18),at(s*(.07+.044*q),.01,.146+.11*q),
          .042,ink,.83*opacity,.026*q);
      }
    }
  }
  // With sparks and recoil suppressed, keep a small still engraving. Each
  // shape is legible without hue and fades on the simulation clock.
  function quietContact(event,paint,x,z,age){
    const key=event.result;
    if(key!=='intercept'&&key!=='graze'&&key!=='hit'&&key!=='predicted')return;
    const angle=Math.atan2((event.sx??x)-x,(event.sy??z+1)-z);
    const root=polar(paint.point(x,z,.51),angle,.345,0);
    const opacity=.98*(1-smooth((age-.12)/.18)),tint=resultTints[key];
    const face=paint.ribbon.face??vertical;
    const mark=(a,b,c,d,width=.058)=>stroke(paint.ribbon,face(root,a,b,.39),face(root,c,d,.39),width,tint,opacity);
    if(key==='intercept'){
      for(const s of sides)mark(0,-.075,s*.171,.136,.066);
    }else if(key==='graze')mark(-.171,-.099,.171,.099,.043);
    else if(key==='hit'){
      for(const s of sides)mark(-.136,s*.131,.136,-s*.131);
    }else for(const s of sides){
      mark(.023*s,0,.255*s,0,.091);
      mark(0,.023*s,0,.25*s,.087);
    }
  }
  function field(state,time,paint,actors){
    if(!paint.ribbon||state.phase!=='action'||state.winner!=null)return;
    for(const [u,row] of actors){
      const m=misses.get(row);
      if(!m||!u.id||!alive(u)||!row.g.visible||row.exit)continue;
      const age=time-m.at;
      if(age>=0&&age<.31)noContact(u,row,m,age,paint);
    }
    if(!paint.reduced&&paint.particles)return;
    let remaining=12;
    for(const [u,receipt] of state.damageCues||[]){
      const age=time-receipt.at;
      if(!u.id||u.hidden||!(age>=0&&age<.30)||!(receipt.amount>0||receipt.sacrifice>0))continue;
      const x=receipt.x??u.x,z=receipt.y??u.y;
      if(!Number.isFinite(x)||!Number.isFinite(z))continue;
      const parts=receipt.contacts?Object.values(receipt.contacts):u.impact?.at===receipt.at?[u.impact]:[];
      for(const event of parts){
        quietContact(event,paint,x,z,age);
        if(!--remaining)return;
      }
    }
  }
  return Object.freeze({articulate,pose,shot,props,field});
})();
