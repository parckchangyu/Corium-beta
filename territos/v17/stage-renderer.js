// Combat events modulate music only. The board and its lighting are
// independent of attack timing, including when commands resume early.
globalThis.CoriumDirection=(()=>{
  'use strict';
  const tracks=new WeakMap();
  const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
  const ease=v=>clamp(v)**2*(3-2*clamp(v));
  const gate=(t,a,b,c)=>ease((t-a)/(b-a))*(1-ease((t-b)/(c-b)));
  const visible=p=>Number.isFinite(p?.x)&&Number.isFinite(p.y)&&p.x>=0&&p.y>=0&&p.x<=9&&p.y<=9;
  const past=(now,at)=>Number.isFinite(at)?now-at:Infinity;
  function read(scene,now){
    let rank=0,incoming=0,peak=0;
    const accent=value=>{if(value>.005)rank=Math.max(rank,value)};
    for(const c of scene.ultimateCues||[]){
      const t=now-c.at;
      if(t<0||t>2.8)continue;
      if(c.faction==='union'&&c.tiles?.length===3){
        const lift=gate(t,.18,1.91,2.36),flight=gate(t,.68,2.02,2.29);
        const blast=gate(t,1.999,2.042,2.46);
        incoming=Math.max(incoming,lift);
        peak=Math.max(peak,blast);
        accent(gate(t,-.1,.52,2.82)*1.25+.56*lift+1.64*flight+1.8*blast);
      }else if(visible(c)){
        accent(1.56*gate(t,-.06,.25,1.34));
        peak=Math.max(peak,.51*gate(t,.16,.44,1.1));
      }
    }
    for(const f of scene.fallen||[]){
      const t=past(now,f.at);
      if(!f.id||f.id.startsWith('T-')||!visible(f)||t<0||t>1.08)continue;
      accent(2.10*gate(t,-.15,.47,1.08));
    }
    for(const u of scene.captains||[]){
      if(!u.live||!visible(u))continue;
      const wind=u.windup,t=past(now,wind?.at);
      if(wind&&t>=0&&t<(wind.duration||.45)){
        const f=t/(wind.duration||.45);
        accent(.42*ease(f+.25));
        incoming=Math.max(incoming,.38*f);
      }
      const h=u.impact,age=past(now,h?.at);
      if(age>=0&&age<.64&&h.result){
        const crit=h.result==='predicted',side=h.result==='intercept';
        const weight=crit?1.61:side?.68:h.result==='graze'?.49:.9;
        accent(weight*(1-ease((age-.10)/.54)));
        peak=Math.max(peak,gate(age,-.06,.035,crit?.38:.24)*(crit?.87:.30));
      }
    }
    for(const cue of scene.skillCues||[]){
      if(cue.side&&(cue.id==='SB02'||cue.effect==='trap'))continue;
      const t=now-cue.at;
      if(t<0||t>.61)continue;
      if(cue.phase==='cast'&&visible(cue.src))accent(.52*gate(t,-.03,.12,.46));
      if((cue.phase==='impact'||cue.phase==='release')&&(visible(cue)||visible(cue.src)))
        accent((cue.phase==='impact'?1.26:.73)*gate(t,-.09,.073,.61));
    }
    return {rank,peak,incoming};
  }
  function advance(scene,time,reduced,cinema){
    if(!scene||!Number.isFinite(time)||reduced||cinema||scene.phase!=='action'||scene.winner!=null){
      if(scene)tracks.delete(scene);
      return;
    }
    let s=tracks.get(scene);
    if(!s||s.round!==scene.round||time<s.time){
      s={time,round:scene.round,since:time,heat:0,decay:0};
      tracks.set(scene,s);
    }
    const dt=Math.min(.12,time-s.time);
    const {rank,peak,incoming}=read(scene,time);
    const start=gate(Math.max(time-s.since,scene.time||0),0,.23,.96);
    const target=clamp(start*.31+incoming*.81+peak*.56+rank*.32);
    s.heat+=(target-s.heat)*(1-Math.exp(-dt*(rank?10:3)));
    s.decay=Math.max(peak,s.decay*Math.exp(-dt*5));
    s.release=Number.isFinite(scene.left)?ease(scene.left/.79):1;
    s.time=time;s.peak=peak;s.incoming=incoming;
    if(typeof FieldMusic!=='undefined')FieldMusic.followAction?.(scene,time);
  }
  function frame(scene){return scene?.phase==='action'?tracks.get(scene):undefined}
  // Only small, direct hits on a surviving elite can recede early.
  // Keep all tactical outcomes, finishing blows and mixed receipts intact.
  function quietLoss(unit,hit){
    return !!(unit.id&&unit.live&&hit.amount>0&&hit.amount<unit.hp*.10&&
      !hit.critical&&!hit.protected&&hit.sacrifice==null&&hit.parts?.hit===hit.amount&&
      Object.keys(hit.parts).length===1);
  }
  // Text shares a single layout per paint. Reserve silhouettes, crowns,
  // health bars and the score area before placing a single point of damage.
  const placements=new WeakMap();
  function captions(scene,w,h,time,lookup){
    const blocked=[],reserved=[],gap=3;
    for(const group of [scene.captains,scene.troops])for(const u of group||[]){
      const hud=lookup(u);
      if(!hud||hud.hidden)continue;
      if(hud.rect)reserved.push(hud.rect);
      if(hud.body)blocked.push(hud.body);
    }
    const overlap=(a,b)=>Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))
                         *Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top));
    const top=h>300?48:36;
    function place(key,cx,cy,width,height){
      const hw=Math.min(width/2+gap,w/2-1),hh=height/2+gap;
      const old=placements.get(key);
      const reuse=old&&old.w===w&&old.h===h&&time>=old.time&&time-old.time<=.28;
      let best=Infinity,pt;
      function tryAt(dx,dy){
        const x=clamp(cx+dx,hw+1,w-hw-1),y=clamp(cy+dy,top+hh,h-hh-2);
        const r={left:x-hw,right:x+hw,top:y-hh,bottom:y+hh};
        let cost=Math.abs(x-cx)+1.23*Math.abs(y-cy);
        if(reuse)cost+=.82*Math.hypot(x-old.x,y-old.y);
        for(const a of reserved)cost+=overlap(a,r)*3;
        for(const a of blocked)cost+=overlap(a,r)*.78;
        if(cost<best){pt={x,y,r};best=cost}
      }
      if(reuse)tryAt(old.dx,old.dy);
      tryAt(0,0);
      if(best>1){
        const dir=cx<w/2?-1:1;
        for(const d of [-1,0,1,2,-2]){
          const y=(height+6)*d;
          if(d)tryAt(0,y);
          for(const side of [dir,-dir]){
            tryAt(side*(hw+15),y);
            tryAt(side*(hw+35),y);
          }
        }
      }
      reserved.push(pt.r);
      placements.set(key,{x:pt.x,y:pt.y,dx:pt.x-cx,dy:pt.y-cy,w,h,time});
      return pt;
    }
    return {place};
  }
  return Object.freeze({advance,frame,read,captions,quietLoss});
})();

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
  function witness(plan,u,p,time,battle,rotate){
  if(plan.name!=='idle'||plan.phase!=='idle'||!p.field||p.moving||p.lookAhead||
     p.pivot||p.watch?.turning||plan.forced||plan.status||plan.reaction||
     plan.company||plan.combatRest||plan.alert||plan.inertia||plan.duel||
     plan.response?.kind==='flinch'||plan.plantAge!=null||plan.accent&&plan.accent!=='watch'||
     battle.phase!=='action'||battle.winner!=null||u.hidden||!u.live)return;
  const since=Math.max(u.entryAt??-Infinity,u.stepAt??-Infinity,u.strike?.at??-Infinity,u.impact?.at??-Infinity);
  let priority=0,turn=0,dip=0;
  function observe(point,dead){
    if(!point||point.hidden||point.at<since)return;
    const dx=point.x-p.x,dz=point.y-p.y,d=Math.hypot(dx,dz);
    if(!(d>.08&&d<(dead?2.7:1.9)))return;
    const t=(time-point.at-.043*d)/(dead?.72:.36);
    if(!(t>0&&t<1))return;
    const weight=Math.sin(Math.PI*Math.sqrt(t))**2*(1-.24*d);
    const score=weight*(dead?2:1);
    if(score<=priority)return;
    const bearing=Math.atan2(dx,dz)-(p.yaw||0);
    priority=score;
    turn=Math.atan2(Math.sin(bearing),Math.cos(bearing));
    turn=Math.max(-1,Math.min(1,turn))*weight*(dead?24:-8);
    dip=(dead?9:13)*weight;
  }
  for(const f of battle.fallen||[])if(f.id&&f.side===u.side&&!f.id.startsWith('T-'))observe(f,true);
  for(const other of battle.captains||[]){
    const h=other.impact;
    if(other!==u&&other.live&&!other.hidden&&h?.loss>0&&
       (h.result==='predicted'||h.result==='hit'))observe(h,false);
  }
  if(!priority)return;
  rotate(plan,'head',dip*.65,turn,-.12*turn);
  rotate(plan,'chest',dip*.54,.34*turn,.13*turn);
}
function carryBeat(row,u,p,time,reduced){
  if(reduced||u.id||!p.moving||!(u.carry>0)||!row.cargo?.visible||
     row.g.userData.unitArt?.motion!=='haul'||time-u.loadedAt<.44||
     !Number.isFinite(u.stepAt)||!(u.stepDuration>0))return;
  const t=(time-u.stepAt)/u.stepDuration;
  if(!(t>0&&t<1))return;
  const envelope=Math.sin(Math.PI*t)**2*Math.min(1,u.carry/20);
  const shift=Math.sin(2*Math.PI*t-.57)*envelope;
  if(row.squire){
    row.body.rotation.z+=.066*shift;
    row.cargo.position.y-=.024*envelope;
    return;
  }
  const chest=row.external?.joints?.get('chest');
  if(!chest||!row.external.crewBase?.length)return;
  const settle=envelope*(.5+.5*Math.cos(Math.PI*4*t-.55));
  chest.rotation.x+=.061*settle;
  chest.rotation.z+=.026*shift;
  row.cargo.position.y-=.053*settle;
  row.cargo.rotation.z-=.082*shift;
}
  function articulate(plan,u,p,time,battle){
    if(battle?.phase!=='action'||battle.winner!=null||!alive(u)||
       p.forced||p.miss||p.relock||p.backStep||plan.forced||plan.delivery?.skill)return;
    witness(plan,u,p,time,battle,rotate);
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
    carryBeat(row,u,p,time,reduced);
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
/* battle-art 261–270 */
const chambers270={"U04":[0.9,0.17,0.45,0.67,12,"sunburst"],"U09":[1.2,0.24,0.54,0.72,8,"ivoryFlash"],"U10":[1.07,0.22,0.49,0.61,10,"sunburst"],"U12":[1.15,0.21,0.51,0.81,9,"ivoryFlash"],"U13":[0.84,0.16,0.41,0.66,13,"sunburst"],"U14":[1.09,0.24,0.56,0.59,11,"sunburst"],"U17":[0.96,0.19,0.46,0.74,11,"frost"],"B09":[1.24,0.25,0.56,0.74,9,"gilt"],"B10":[0.79,0.15,0.4,0.76,14,"sunburst"],"B19":[0.88,0.18,0.48,0.69,12,"gilt"],"M13":[0.83,0.17,0.45,0.6,13,"gilt"]};
const relief270={"union":["alloyChip","frost"],"black_comet":["cinderChip","sunburst"],"astra":["leafChip","pollen"],"monarch":["giltChip","gilt"]};
const cuts270={"C01":["cut",3,0.32,0.46,0.32],"C03":["rush",3,0.16,0.14,0.29],"C04":["push",4,0.21,0.17,0.31],"C05":["snare",4,0.49,0.54,0.47],"C07":["wall",4,0.36,0.51,0.52],"C08":["rise",3,0.23,0.74,0.48],"C09":["rush",2,0.24,0.08,0.22],"FU01":["snare",3,0.52,0.12,0.37],"FU02":["wall",5,0.51,0.33,0.54],"FU03":["cross",4,0.11,0.41,0.29],"FU04":["push",4,0.16,0.33,0.33],"FU05":["shock",4,0.41,0.32,0.3],"SU01":["burst",5,0.56,0.68,0.44],"SU02":["push",3,0.13,0.48,0.34],"FB01":["push",4,0.09,0.26,0.35],"FB02":["burst",5,0.54,0.54,0.42],"FB03":["rush",3,0.21,0.23,0.32],"FB04":["take",3,0.17,0.32,0.42],"FB05":["burst",5,0.43,0.69,0.52],"SB01":["rise",4,0.32,0.56,0.41],"SB02":["burst",4,0.38,0.4,0.36],"FA01":["bloom",4,0.47,0.45,0.56],"FA02":["wall",5,0.29,0.57,0.46],"FA03":["bloom",3,0.32,0.68,0.49],"FA04":["give",4,0.11,0.34,0.52],"FA05":["snare",5,0.47,0.34,0.41],"SA01":["take",4,0.13,0.46,0.54],"SA02":["swap",4,0.33,0.22,0.32],"FM01":["rise",4,0.19,0.86,0.52],"FM02":["rush",4,0.22,0.22,0.32],"FM03":["give",3,0.21,0.31,0.39],"FM04":["cut",4,0.38,0.36,0.39],"FM05":["rush",3,0.31,0.19,0.33],"SM01":["wall",4,0.34,0.49,0.46],"SM02":["shock",5,0.51,0.48,0.56]};
function firearm(style,start,fit,step,count,ax,az,age,paint,put){
  const {hand,kind,family}=fit;
  const mount=family==='mount',aim=kind==='aim';
  const light=style?.[5]??(mount?'sunburst':'frost');
  const width=style?.[1]??(mount?.29:.18);
  const shift=(forward,side,up)=>{
    const p=start.clone();
    p.x+=ax*forward-az*side;p.y+=up;p.z+=az*forward+ax*side;return p;
  };
  // One low-opacity plume over a burst. The sub-shot clock drives the
  // individual ports, not the preview FPS or an extra combat event.
  put('veil',shift(.04+.20*age,hand*.033*age,.026+.22*age),
    [width*(.45+.99*age),.06+.092*age,(mount?.54:.34)*(1-age)]);
  for(let j=0;j<count;j++){
    const delay=j*step;
    if(delay>=1||delay>age)break;
    const t=(age-delay)/(1-delay);
    const flash=1-t/(mount?.36:aim?.27:count===1?.24:.19);
    if(flash>0){
      const widthNow=width*(.7+.3*flash);
      put(light,shift(.045,0,0),[widthNow,widthNow*(aim?.49:.84),.78*flash]);
      if(aim||mount){
        put('ivoryFlash',shift(.07+.12*(1-flash),0,0),[widthNow*.65,.076,.66*flash]);
      }else if(style){
        for(const k of [-1,1])put(light,shift(.037,.083*k,.056*k*hand),
          [.072,.047,.44*flash]);
      }
    }
    if(!style)continue; // Energy emitters and carrier mounts have no brass.
    const [weight,,speed,up,spin]=style;
    const side=hand*(.04+(speed-.046*j)*t),back=.137+(.088+.023*j)*t;
    const q=shift(-back,side,0);
    const floor=paint.point(q.x+paint.mid,q.z+paint.mid,.029).y;
    const gravity=1.53,drop=Math.max(0,q.y-floor);
    const landing=(up+Math.sqrt(up*up+4*gravity*drop))/(2*gravity);
    const since=t-landing;
    // Analytic first ground contact and a single short, damped bounce.
    q.y=since<=0?Math.max(floor,q.y+up*t-gravity*t*t):
      floor+Math.max(0,since*(.33-gravity*since));
    const widthCase=weight*Math.min(1,Math.max(0,(1-t)/.21));
    const turn=Math.min(t,landing+.16)*spin;
    put('spentBrass',q,widthCase,Math.atan2(ax,az)+.33*j,1.05+turn,hand*(.42+.61*turn));
    if(t>.14&&t<.53)put('gilt',q,[.085,.058,.51*Math.sin(Math.PI*(t-.14)/.39)]);
  }
}
function bootScatter(actors,time,paint,put){
  let left=3;
  for(const [u,row] of actors){
    const hit=u.strike;
    if(!u.id||!hit?.melee||!(hit.result==='hit'||hit.result==='predicted')||
      u.hidden||u.live===false||row.exit||!row.g.visible||hit.at<(u.entryAt??0))continue;
    const t=(time-hit.at)/.26;
    if(!(t>=0&&t<1))continue;
    const dx=hit.tx-hit.sx,dz=hit.ty-hit.sy,r=Math.hypot(dx,dz);
    if(!(r>0&&Number.isFinite(r)))continue;
    const kind=row.g.userData?.unitArt?.motionPolish?.delivery;
    if(!kind)continue;
    const heavy=kind==='slam'||kind==='shield',sweep=kind==='sweep';
    const p=paint.point(hit.sx,hit.sy,.048);
    const k=1-t,drift=t*(2-t),sign=hit.take%2?-1:1;
    for(const side of [-1,1]){
      const lateral=side*(.16+drift*(heavy?.27:.15))+(sweep?sign*.14*drift:0);
      const back=.09-(heavy?.33:.24)*drift;
      const q=p.clone();
      q.x+=(dx*back-dz*lateral)/r;q.z+=(dz*back+dx*lateral)/r;
      q.y+=.061*drift;
      put('veil',q,[(heavy?.23:.15)*(.69+drift),.083+.074*t,.53*k]);
      q.y+=Math.sin(t*Math.PI)*(heavy?.15:.073);
      put('rock',q,(heavy?.061:.044)*k,side*t*4,sign*t*6);
    }
    if(!--left)break;
  }
}
function contactMarks(state,time,paint,tints){
  if(!paint.ribbon?.face||!paint.ribbon.extra||paint.low)return;
  let left=3;
  for(const [u,receipt] of state.damageCues||[]){
    if(!u.id||u.hidden||!(receipt.amount>0||receipt.sacrifice>0))continue;
    const age=time-receipt.at;
    if(!(age>=.045&&age<.30))continue;
    const x=receipt.x??u.x,z=receipt.y??u.y;
    if(!Number.isFinite(x)||!Number.isFinite(z))continue;
    const parts=receipt.contacts?Object.values(receipt.contacts):u.impact?.at===receipt.at?[u.impact]:[];
    for(const part of parts){
      const key=part.result;
      if(key!=='graze'&&key!=='intercept'&&key!=='hit')continue;
      const t=(age-.045)/.255,q=1-(1-t)**3;
      const root=paint.point(x,z,.53);
      const bearing=Math.atan2((part.sx??x)-x,(part.sy??z+1)-z);
      root.x+=.25*Math.sin(bearing);root.z+=.25*Math.cos(bearing);
      const line=(x,y,u,v,width=.055)=>paint.ribbon.extra(
        f=>paint.ribbon.face(root,x+(u-x)*f,y+(v-y)*f,.38),width,tints[key],.89*(1-t*t));
      if(key==='intercept'){
        for(const s of [-1,1])line(0,-.13+.07*q,s*.21,.095+.07*q,.073);
      }else if(key==='graze'){
        const slide=(q-.5)*.19;
        line(-.21+slide,-.108,.21+slide,.115,.043);
      }else{
        const d=.11+.082*q;
        for(const s of [-1,1])line(-d,s*d,d,-s*d);
      }
      if(!--left)return;
    }
  }
}
function skillRelief(state,time,paint,put,materials,recipes){
  const list=state.skillCues;
  if(!list?.length)return;
  const xy=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y);
  const {sin,cos,PI}=Math;
  let left=3;
  for(let k=list.length-1;k>=0&&left;k--){
    const c=list[k],id=c.id;
    if(!Object.hasOwn(recipes,id)||!xy(c)||paint.crowding?.get(c)>.32)continue;
    const [path,n,riseWidth,height,span]=recipes[id],age=time-c.at;
    if(!(age>=0&&age<span))continue;
    // Do not paint planned, armed, hidden, or cancelled effects. A moving
    // fuse, a sprung trap and a healing grove use their actual pulse point.
    const late=path==='shock'||path==='burst'||id==='FA01'||id==='FA05';
    if(c.phase!==(late?'impact':'release')||
        !late&&(c.effect==='snare'||c.effect==='trap'))continue;
    const material=materials[state.teams?.[c.side]];
    if(!material)continue;
    const [chip,light]=material,t=age/span;
    const forced=path==='push',movement=forced||path==='rush'||path==='swap';
    const to=movement?(c.landing??(forced?c.arrival:c)):c;
    if(!xy(to)||movement&&!forced&&!xy(c.src))continue;
    const root=paint.point(c.x,c.y,.057);
    const src=xy(c.src)?paint.point(c.src.x,c.src.y,.057):root;
    const origin=forced?root:src,dest=movement?paint.point(to.x,to.y,.057):root;
    if(movement&&dest.x===origin.x&&dest.z===origin.z)continue;
    const yaw=Math.atan2(dest.x-origin.x,dest.z-origin.z);
    for(let j=0;j<n;j++){
      const f=(t-j*.043)/(1-j*.043);
      if(!(f>0&&f<1))continue;
      const q=1-(1-f)**3,fade=sin(f*PI)**.64;
      const s=j%2?-1:1,a=yaw+j*2*PI/n;
      let p=root.clone(),angle=a,tilt=0,roll=0;
      const move=(b,r,y)=>{p.x+=sin(b)*r;p.z+=cos(b)*r;p.y+=y};
      if(movement){
        const reverse=path==='swap'&&s<0;
        p=(reverse?dest:origin).clone().lerp(reverse?origin:dest,f);
        move(yaw+PI/2,s*riseWidth*fade,height*fade);
        angle=yaw;tilt=.54*(1-2*f);roll=s*1.32;
      }else if(path==='cross'||path==='give'||path==='take'){
        let start=src,end=root;
        if(path==='cross'&&s<0){
          if(!xy(c.partner))continue;
          start=paint.point(c.partner.x,c.partner.y,.057);
        }else if(id==='FA04'){
          const target=c.links?.[j%2];
          if(!xy(target))continue;
          end=paint.point(target.x,target.y,.057);
        }else if(path==='take'){
          if(id==='FB04'&&!(c.salvage>0))continue;
          start=root;end=src;
        }
        angle=Math.atan2(end.x-start.x,end.z-start.z);
        p=start.clone().lerp(end,f);
        move(angle+PI/2,s*riseWidth*fade,.27+height*fade*(path==='cross'?.23:1));
        tilt=1.1-2*f;roll=s*4*f;
      }else if(path==='cut'){
        move(yaw+PI/2,riseWidth*(2*q-1),.12+height*(1-q)+j*.061);
        angle=yaw+PI/2;tilt=.68;roll=f*3;
      }else if(path==='burst'||path==='shock'){
        const vertical=path==='burst';
        move(a,riseWidth*(.19+.81*q),.021+height*4*f*(1-f)*(vertical?1:.32));
        tilt=vertical?j+6*f:.5*fade;roll=vertical?s*5*f:0;
      }else if(path==='wall'){
        move(a,riseWidth*(.63+.37*q),height*q);tilt=PI*.5;roll=.44*(1-q);
      }else if(path==='rise'){
        angle=a+2.2*f;move(angle,riseWidth*(1-.55*q),height*f);tilt=-1.14;
      }else if(path==='snare'){
        move(a,riseWidth*(1-.63*q),.075+height*(1-q));tilt=-1.26*q;
      }else if(path==='bloom'){
        angle=a+f;move(angle,riseWidth*fade,height*q);tilt=1.52*(1-q);
      }
      put(chip,p,.116*fade,angle,tilt,roll);
      put(light,p,[.127*fade,.122*fade,.64*fade]);
    }
    left--;
  }
}
function commandRelief(state,time,paint,actors,put,materials){
  let left=2;
  for(const c of state.ultimateCues||[]){
    const age=time-c.at,faction=c.faction;
    if(!materials[faction]||!(age>=0&&age<2.48))continue;
    const [chip,light]=materials[faction];
    const {sin,cos,PI}=Math;
    let pivot,t;
    if(faction==='union'){
      if(c.tiles?.length!==3)continue;
      t=(age-2)/.48;
    }else if(faction==='monarch'){
      t=(age-.495)/.6;
      if(!(t>0&&t<1))continue;
      for(const [u,row] of actors){
        if(u.id&&u.ascended&&u.live!==false&&!u.hidden&&row.g.visible&&!row.exit&&
          u.side===c.side&&u.deployment===c.caster){pivot=row.g.position;break}
      }
      if(!pivot)continue;
    }else{
      if(faction==='astra'&&!c.tiles?.length)continue;
      const bay=paint.hull?.(1-c.side);
      if(!bay)continue;
      t=faction==='astra'?(age-.56)/.66:(age-.34)/.64;
      pivot=bay.clone();
      if(faction==='black_comet')pivot.lerp(paint.point(paint.mid,paint.mid,.54),.38);
    }
    if(!(t>0&&t<1))continue;
    const q=1-(1-t)**3,k=sin(t*PI);
    for(let j=0;j<6;j++){
      const s=j%2?-1:1,a=PI*j/3;
      let p,b=a,tilt,scale;
      if(faction==='union'){
        const tile=c.tiles[j>>1];
        if(!Number.isFinite(tile?.x)||!Number.isFinite(tile?.y))continue;
        p=paint.point(tile.x,tile.y,.074);
        p.x+=s*q*.28;p.z+=s*q*(j<2?-.21:.18);
        p.y+=.64*t*(1-t);tilt=5*t;scale=.11;
      }else{
        p=pivot.clone();
        if(faction==='black_comet'){
          p.x+=sin(a)*(.21+.58*q);p.z+=cos(a)*(.24+.6*q);
          p.y+=.43+2.6*t*(1-t);tilt=6*t;scale=.136;
        }else if(faction==='astra'){
          b=a+2.7*q;const r=.58*(1-q)+.1;
          p.x+=cos(b)*r;p.z+=sin(b)*r;p.y+=.32+.51*t+.22*sin(b);
          tilt=PI*.35;scale=.139;
        }else{
          b=a+.24*q;const r=.25+.19*k;
          p.x+=cos(b)*r;p.z+=sin(b)*r;p.y+=.94-.74*q;
          tilt=(1-q)*.73;scale=.121;
        }
      }
      put(chip,p,scale*k,b,tilt,s*t*4);
      put(light,p,[.158*k,.126*k,.69*k]);
    }
    if(!--left)return;
  }
}
function transitionRelief(state,time,paint,actors,put,materials){
  const {sin,cos,PI}=Math;
  let left=4;
  for(const [u,row] of actors){
    if(!u.id||u.hidden||!row.g.visible)continue;
    const exit=row.exit,dead=exit?.name==='death',boarding=exit?.name==='retreat';
    const key=boarding&&u.recalledAt===exit.at?'astra':u.faction??state.teams?.[u.side];
    const material=materials[key];
    if(!material)continue;
    let t,bay,again=false;
    if(dead)t=(time-exit.at-.18)/.59;
    else if(boarding)t=(time-exit.at-.055)/.51;
    else{
      if(exit||!row.spawnFacing?.ground||row.spawnFacing.at!==u.entryAt||
        u.live===false||u.stepAt!=null)continue;
      t=(time-u.entryAt-(key==='monarch'?.38:.58))/.34;
    }
    if(!(t>0&&t<1))continue;
    if(boarding){
      bay=paint.bay?.(u.side);
      if(!bay)continue;
    }else if(!dead){
      again=state.captains?.some(old=>old!==u&&old.side===u.side&&old.id===u.id&&
        old.deployment<u.deployment&&old.live===false);
    }
    const [chip,light]=material,k=sin(PI*t),q=1-(1-t)**3;
    for(let j=0;j<(again?6:4);j++){
      const b=j*PI*(again?1/3:.5)+(row.g.rotation?.y||0);
      const p=(exit?row.g.position:row.spawnFacing.ground).clone();
      let r,h,spin;
      if(dead){
        r=.14+.24*q;h=.032+.42*(1-t*t)+.071*k;spin=4*t+j;
      }else if(boarding){
        p.lerp(bay,t*.51);r=.28*(1-q);h=.22+.20*k;spin=t*2;
      }else{
        r=.44-.28*q;h=.055+(again?.43:.19)*q;spin=-1.36*q;
      }
      p.x+=r*cos(b);p.z+=r*sin(b);p.y+=h;
      put(chip,p,.105*k,b,spin,t*3);
      if(!dead)put(light,p,[.141*k,.114*k,.68*k]);
    }
    if(!--left)return;
  }
}
  const ejecta=new WeakMap();
  function shot(point,sh,t,start,b,fit,variant,finish,ribbon,spacing=0){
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
      items.push({id:sh.eliteId,start,t,ax,az,fit,sign,step:spacing/(sh.duration||.26),count:spacing===.055?3:spacing?2:1});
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
    for(const {id,start,t,ax,az,fit,sign,step,count} of list){
      const k=1-t;
      if(fit.kind==='spell'||fit.kind==='bow'){
        const petal=fit.kind==='spell',bloom=sin(PI*t);
        const q=shift(start,ax*.19*t-az*.124*sign*bloom,.08+.20*t,az*.19*t+ax*.124*sign*bloom);
        put(petal?'leafChip':'giltChip',q,.066*k,sign*5*t,2.2*t,sign*2.7);
        put(petal?'pollen':'gilt',q,[.18*k,.112*k,.86*k]);
        continue;
      }
      firearm(chambers270[id],start,fit,step,count,ax,az,t,paint,put);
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
      const bank=base.clone().lerp(paint.point(paint.mid,paint.mid,.54),.38);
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
    if(paint.detail270&&state.winner==null){
      transitionRelief(state,time,paint,actors,put,relief270);
      if(state.phase==='action'){
        bootScatter(actors,time,paint,put);
        skillRelief(state,time,paint,put,relief270,cuts270);
        commandRelief(state,time,paint,actors,put,relief270);
      }
    }
    for(const c of state.ultimateCues||[]){
      const age=time-c.at;
      if(age>=0&&age<2)commandProps(c,age,paint,put,actors);
    }
  }


  // Non-contact orders are never sent to the hit painter. Two scuffs in
  // empty ground, an open pair of escape marks, or a stop at the muzzle.
  function noContact(u,row,m,age,paint){
    const blocked=m.kind==='blocked',evade=m.kind==='evade',ink=resultTints[m.kind];
    if(!ink||!xy(u)||(!blocked&&(!xy(m)||m.x<0||m.y<0||m.x>2*paint.mid||m.y>2*paint.mid)))return;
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
function weaponEdges(actors,paint,time){
  let budget=5;
  for(const [u,row] of actors){
    const e=u.impact;
    if(!e?.weaponId||u.hidden||!row.g.visible||row.exit||e.result==='intercept')continue;
    const r=row.g.userData.unitArt?.motionPolish?.response;
    if(r?.kind!=='contact'||r.at!==e.at)continue;
    const t=(time-e.at)/(e.result==='predicted'?.264:.186);
    if(!(t>=0&&t<1))continue;
    const dx=e.sx-e.x,dz=e.sy-e.y,len=Math.hypot(dx,dz);
    if(!(len>.01&&Number.isFinite(len)))continue;
    const ax=dx/len,az=dz/len,q=1-(1-t)**2;
    const tint=e.result==='graze'?resultTints.graze:e.result==='predicted'?0xffa9df:0xffdda2;
    const alpha=.89*(1-t*t),w=.052*(1-.55*t);
    const root=paint.point(e.x,e.y,.465);
    const at=(along,across,lift)=>shift(root,ax*along+az*across,lift,az*along-ax*across);
    const line=(a,b,size=1,rise=0,bend=0,ink=tint)=>
      stroke(paint.ribbon,a,b,w*size,ink,alpha,rise,ax*bend,az*bend);
    const side=r.edge,kind=r.weapon;
    if(kind==='sweep'){
      line(at(.17,side*(q*.30-.31),-.19+.13*q),at(.20,side*(.11+.32*q),.06+.16*q),1.15,.038,.11);
      line(at(.20,side*(q*.35-.19),-.22+.17*q),at(.20,side*(.12+.25*q),.09*q),.55,.024,.066);
    }else if(kind==='slam'||kind==='lob'){
      for(const s of sides){
        line(at(.12,s*.081,-.36),at(.096,s*(.22+.25*q),-.36-.018*q),1.18,.066*(1-q),.062);
      }
    }else if(kind==='thrust'||kind==='pole'){
      line(at(.16+.12*q,0,0),at(.34+.25*q,0,.066*q),1.16,.014);
      line(at(.18+.15*q,.04*side,.014),at(.24+.25*q,.089*side,.14*q),.64);
    }else if(kind==='spell'){
      for(const s of sides){
        line(at(.18,s*(.25-.08*q),-.22+.37*q),at(.26,s*.22,.01+.35*q),.88,.041,.083,0x89ffdb);
      }
    }else if(kind==='shield'||kind==='close'){
      const d=kind==='shield'?.31:.2;
      line(at(.17,-d,-.08+.12*q),at(.17,d,-.08+.12*q),1.23,.12,.14*q);
    }else{
      const span=kind==='aim'?.38:kind==='bow'?.19:.265;
      for(const s of sides){
        line(at(.19,s*.046,.045),at(.25+q*span*.5,s*(.068+span*q),s*side*.23*q+.075),.84,.031);
      }
    }
    if(!--budget)return;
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
    if(!paint.reduced&&paint.particles){
      contactMarks(state,time,paint,resultTints);
      return;
    }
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
  return Object.freeze({articulate,pose,shot,props,field,weaponEdges});
})();

// CORIUM Three.js 3D presentation. The shipped JS simulation remains authoritative.
// The overlay canvas contains only tactical UI and text; all physical scene objects and effects are Three meshes.
globalThis.CoriumThree=(()=>{
  'use strict';
  const root=new URL('../../assets/three/',document.currentScript.src);
  const preview=!!globalThis.CORIUM_SKILL_PREVIEW, TAU=Math.PI*2, EL=Math.asin(23/42), PIX=42*Math.SQRT2, HEIGHT=PIX*Math.cos(EL);
  const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)), smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
  const fleet={monarch:[0xc3cfda,0x292f44,0xffbd51],union:[0x718e9d,0x263d4b,0x5ce8ff],black_comet:[0x8c4643,0x28242d,0xff854c],astra:[0x7eab82,0x304a40,0x97f6b5]};
  const regions=[{soil:0xaca578,cliff:0x646b52,water:0x174756,foam:0x519b9b},{soil:0xae755c,cliff:0x63443d,water:0x3e3439,foam:0x816053},{soil:0x668b5d,cliff:0x435e48,water:0x203e37,foam:0x51836c},{soil:0x81728d,cliff:0x4a405d,water:0x242035,foam:0x826ab1}];
  let climate,scenery,headlands,lighting,movement,regional,crewTraffic,crewAwareness,createTrails,drawStrike,createSkillObjects,flight,makeSquire,poseSquire,returnPath;
  let T,unitArt,drawSkill,drawPassive,externalCarriers=new Map(),unionFlight=null,carrierLoadState='legacy',raw,nativeTexture,coastPlan,shoreTexture,cliffTexture,sandTexture,waterTexture,pixelPlan,exteriorPlan,heightData,ready=false,problem='',last=null,instances=new Map(),loadState='loading';
  const meshes=new Map(), materials=new Map();
  function decode(buffer){
    const v=new DataView(buffer);let at=0;const take=n=>{if(at+n>v.byteLength)throw Error('Truncated Blender geometry');const p=at;at+=n;return p};
    const bytes=n=>new Uint8Array(buffer,take(n),n),text=n=>new TextDecoder().decode(bytes(n));
    const int=()=>v.getInt32(take(4),true),float=()=>v.getFloat32(take(4),true);
    if(text(8)!=='CORIUM3D'||int()!==1)throw Error('Native terrain header');
    const count=int();if(count!==56)throw Error('Native terrain material batch count '+count);
    let triangles=0;const groups=[];
    for(let k=0;k<count;k++){
      const len=int();if(len<1||len>4096)throw Error('Native material name');
      const name=text(len),rgb=[float(),float(),float()],painted=v.getUint8(take(1))===1,n=int(),ni=int();
      if(n<3||n>60000||ni!==n||ni%3)throw Error('Native terrain vertex count');
      const positions=new Float32Array(n*3),normals=new Float32Array(n*3),uv=new Float32Array(n*2),indices=new Uint16Array(ni);
      for(let i=0;i<n;i++){for(let a=0;a<3;a++)positions[i*3+a]=float();for(let a=0;a<3;a++)normals[i*3+a]=float();for(let a=0;a<2;a++)uv[i*2+a]=float()}
      for(let i=0;i<ni;i++){const index=int();if(index<0||index>=n)throw Error('Native terrain index');indices[i]=index}
      triangles+=ni/3;groups.push({name,rgb,painted,positions,normals,uv,indices});
    }
    if(at!==v.byteLength||triangles!==63516||!groups.some(g=>g.painted))throw Error('Native terrain provenance mismatch');
    return {groups,triangles};
  }
  const fetchOk=async name=>{const r=await fetch(new URL(name,root));if(!r.ok)throw Error(name+' HTTP '+r.status);return r};
  function loadStep(value,label){
    const status=document.querySelector('.fieldRecovery .fieldLoading');
    if(status){status.querySelector('progress').value=value;status.querySelector('span').textContent=label}
  }
  async function loadField(firstActors,teams){
    problem='';loadState='loading';
    try{
      const terrain300=preview?null:Promise.all([
        fetchOk('coastal.bytes').then(r=>r.arrayBuffer()),fetchOk('stage1.json').then(r=>r.json())
      ]).then(values=>({values}),error=>({error}));
      T=await import(new URL('three.module.min.js',root).href);
      loadStep(2,'전투 효과와 유닛 목록 불러오는 중');
      const [{loadEliteArt},unitPlan,skillArt,strikeArt,objects,life,weather,lightModule]=await Promise.all([import(new URL('stage-loader.js?rev=0fbaa345aa70315c8f',root).href),fetchOk('unit-art-v1313.json').then(r=>r.json()),import(new URL('skill-art.js?rev=77b4dbadfd2e38395822bad0ef871338489042de',root).href),import(new URL('strike-art.js?rev=77b4dbadfd2e38395822bad0ef871338489042de',root).href),import(new URL('stage-objects.js?rev=0fbaa345aa70315c8f',root).href),import(new URL('battle-life.js?rev=77b4dbadfd2e38395822bad0ef871338489042de',root).href),import(new URL('stage-weather.js?rev=0fbaa345aa70315c8f',root).href),import(new URL('field-light.js?rev=77b4dbadfd2e38395822bad0ef871338489042de',root).href)]);
      movement=life;climate=weather;lighting=lightModule;
      ({crewTraffic,crewAwareness,createSkillObjects,flight,makeSquire,poseSquire,returnPath}=objects);({createTrails,drawStrike}=strikeArt);drawSkill=skillArt.drawSkill;drawPassive=skillArt.drawPassive;
      unitArt=await loadEliteArt(T,unitPlan,root);
      if(!preview)Platoon.catalog();
      loadStep(3,'지형과 출전 부대 불러오는 중');
      const firstModels=Promise.all(firstActors.filter(id=>unitArt.hasModel(id)).map(id=>unitArt.whenReady(id)));
      if(!preview){
        const carriers=(async()=>{
        try{const mod=await import(new URL('union-carrier.js?rev=77b4dbadfd2e38395822bad0ef871338489042de',root).href);return {flight:mod.unionFlight,...await mod.loadCarriers(T,root,teams)};}
        catch(err){console.warn('[CORIUM CARRIER]',err);return {ships:new Map(),state:'fallback'}}
        })();

        const [bin,manifest,tex,plan,cliff,sand,shore,ext,water,pixel,art,sceneryModule,coastModule]=await Promise.all([
          ...[0,1].map(index=>terrain300.then(r=>{if(r.error)throw r.error;return r.values[index]})),
          new T.TextureLoader().loadAsync(new URL('coastal-pixel-floor-v1306.png',root).href),
          fetchOk('coastal-tiles-v1302.json').then(r=>r.json()),
          new T.TextureLoader().loadAsync(new URL('coastal-pixel-cliff-v1306.png',root).href),
          new T.TextureLoader().loadAsync(new URL('coastal-pixel-sand-v1306.png',root).href),
          new T.TextureLoader().loadAsync(new URL('coastal-shore-v1303.png',root).href),
          fetchOk('coastal-exterior-v1303.json').then(r=>r.json()),
          new T.TextureLoader().loadAsync(new URL('coastal-pixel-water-v1306.png',root).href),
          fetchOk('coastal-pixel-v1306.json').then(r=>r.json()),
          import(new URL('region-art.mjs?v=grove-7&rev=77b4dbadfd2e38395822bad0ef871338489042de',root).href),import(new URL('region-scenery.js?rev=77b4dbadfd2e38395822bad0ef871338489042de',root).href),import(new URL('coast-relief.js?rev=77b4dbadfd2e38395822bad0ef871338489042de',root).href)]);
        const [fleet,models]=await Promise.all([carriers,firstModels]);
        if(models.some(model=>!model))throw Error('Convoy model unavailable');
        externalCarriers=fleet.ships;carrierLoadState=fleet.state;
        unionFlight=fleet.flight;remainingCarriers=fleet.remaining;
        loadStep(4,'첫 화면 구성 중');
        regional=art;scenery=sceneryModule;headlands=coastModule;
        if(ext.schema!==1||ext.revision!=='exterior-v1303'||ext.sourceTriangles!==63516||ext.span!==16||ext.seaLevel!==-1.08||ext.distanceRange!==2)throw Error('Coastal exterior provenance');
        exteriorPlan=ext;cliffTexture=cliff;sandTexture=sand;shoreTexture=shore;
        if(pixel.revision!=='pixel-v1306'||pixel.texelsPerTile!==64||pixel.presets!==27)throw Error('Pixel material catalog');pixelPlan=pixel;waterTexture=water;
        for(const map of [cliff,sand,tex,water]){map.colorSpace=map===water?T.NoColorSpace:T.SRGBColorSpace;map.wrapS=map.wrapT=map===tex?T.ClampToEdgeWrapping:T.RepeatWrapping;map.magFilter=T.NearestFilter;map.minFilter=T.NearestMipmapNearestFilter;map.generateMipmaps=true;map.anisotropy=1;map.needsUpdate=true}
        shore.colorSpace=T.NoColorSpace;shore.wrapS=shore.wrapT=T.ClampToEdgeWrapping;shore.generateMipmaps=false;shore.minFilter=shore.magFilter=T.LinearFilter;
        if(plan.schema!==1||plan.revision!=='coastal-v1302'||plan.rows.length!==8||plan.rows.some(r=>r.length!==8)||Object.keys(plan.presets).length!==27||new Set(plan.rows.flat()).size!==27||plan.rows.flat().some(k=>!plan.presets[k]))throw Error('Coastal art catalog');
        coastPlan=plan;
        raw=decode(bin);heightData=manifest.heights;
        if(manifest.schema!==1||manifest.version!=='1.241.0'||heightData?.length!==64||heightData.some(x=>!Number.isFinite(x)))throw Error('Coastal height data');
        nativeTexture=tex;refineExteriorNormals(raw.groups);
      }
      ready=true;loadState='ready';globalThis.dispatchEvent(new Event('corium-three-ready'));
    }catch(e){problem=String(e.message||e);loadState='failed';console.error('[CORIUM THREE]',e)}
  }
  let load,firstActors=[],firstTeams,remainingCarriers,finishingCarriers;
  function completeFleet(){
    if(!remainingCarriers)return;
    finishingCarriers??=remainingCarriers().then(status=>{carrierLoadState=status})
      .catch(()=>{carrierLoadState='fallback'}).finally(()=>{remainingCarriers=null});
  }
  function requestField(match){
    if(!load){
      if(!preview){
        const view=document.createElement('link');
        view.rel='preload';view.as='image';view.crossOrigin='anonymous';
        view.href=new URL('regions/opening.webp?v=grove-7',root).href;document.head.append(view);
      }
      if(match?.convoyTrial){
        firstTeams=match.teams.slice();
        firstActors=[...new Set([...match.captains.map(c=>c.id),...match.troops.map(t=>'T-'+match.teams[t.side])])];
      }
      load=loadField(firstActors,firstTeams);
    }
    return load;
  }
  if(preview||!document.getElementById('coriumBoot'))requestField();
  else loadState='idle';
  function fieldAvailability(input,match){
    requestField(match);
    const i=instances.get(input);
    if(problem||i?.lost)return 'failed';
    if(!ready)return 'loading';
    if(!match?.convoyTrial&&remainingCarriers){completeFleet();return 'loading'}
    return i?.current===match&&i.frames>0?'painted':'ready';
  }
  function retryField(input){
    if(loadState==='failed'){load=loadField(firstActors,firstTeams);return}
    if(ready){problem='';release(input)}
  }
  function heightAt(x,y){
    if(!heightData||x<=0||y<=0||x>=7||y>=7)return 0;
    const i=Math.floor(x),j=Math.floor(y),u=smooth((x-i-.15)/.70),v=smooth((y-j-.15)/.70);
    return (heightData[j*8+i]*(1-u)+heightData[j*8+i+1]*u)*(1-v)+(heightData[(j+1)*8+i]*(1-u)+heightData[(j+1)*8+i+1]*u)*v;
  }
  const isCoast=stage=>stage>=1&&stage<=5;
  const fieldSpan=e=>e?.boardSize??e?.state?.boardSize??10;
  const fieldMid=e=>(fieldSpan(e)-1)/2;
  const nativeField=new Map();
  function mappedSurface(stage,n){
    if(n===8)return surfaceAPI.originalSurface(stage);
    if(nativeField.has(stage))return nativeField.get(stage);
    const source=surfaceAPI.originalSurface(stage),scale=8/n;
    const sample=(x,y)=>source.standingHeight((x+.5)*scale-.5,(y+.5)*scale-.5);
    const adapted={...source,standingHeight:sample,height:sample,tileHeight:sample};
    nativeField.set(stage,adapted);
    return adapted;
  }
  const surfaceAPI={
    passage,
    modeFor:stage=>isCoast(stage)?!!heightData:!!regional&&stage>=6&&stage<=20,
    resolveRotation:(_stage,rotation)=>rotation,
    surface:(stage=1,n=10)=>mappedSurface(stage,n),
    originalSurface:(stage=1)=>!isCoast(stage)&&regional?regional.surface(stage):({base:0,min:Math.min(...heightData),max:Math.max(...heightData),standingHeight:heightAt,height:heightAt,tileHeight:(x,y)=>heightData[Math.round(y)*8+Math.round(x)]||0,edges:[],levels:[0],divisions:12}),
    regularGrid:(plane,unproject,boardSize=10)=>{
      const tileOutline=(x,y)=>[[x-.5,y-.5],[x+.5,y-.5],[x+.5,y+.5],[x-.5,y+.5]].map(p=>plane(...p));
      return {tileOutline,segments:(x,y)=>{const p=tileOutline(x,y);return p.map((a,i)=>[a,p[(i+1)%4]])},pick:(sx,sy)=>{const q=unproject(sx,sy),x=Math.floor(q.x+.5),y=Math.floor(q.y+.5);return x>=0&&x<boardSize&&y>=0&&y<boardSize?{x,y}:{x:-1,y:-1}}};
    }
  };
  const geom=(key,fn)=>{if(!meshes.has(key))meshes.set(key,fn());return meshes.get(key)};
  const box=()=>geom('box',()=>new T.BoxGeometry(1,1,1)),sphere=()=>geom('sphere',()=>new T.SphereGeometry(1,10,8)),crystal=()=>geom('crystal',()=>new T.OctahedronGeometry(1)),rock=()=>geom('rock',()=>new T.IcosahedronGeometry(1,0));
  const cylinder=()=>geom('cylinder',()=>new T.CylinderGeometry(1,1,1,9)),ring=()=>geom('ring',()=>new T.TorusGeometry(1,.045,5,32));
  function mat(color,emissive=false){const key=color+'/'+emissive;if(!materials.has(key))materials.set(key,new T.MeshStandardMaterial({color,roughness:.76,metalness:emissive?.18:.24,emissive:emissive?color:0,emissiveIntensity:emissive?.65:0}));return materials.get(key)}
  function part(parent,g,m,x,y,z,sx,sy,sz){const o=new T.Mesh(g,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
  function freeObject(o){const gs=new Set(),ms=new Set();o.traverse(x=>{if(x.isInstancedMesh)x.dispose();if(x.userData.ownGeometry&&x.geometry)gs.add(x.geometry);if(x.userData.ownMaterial&&x.material)for(const m of Array.isArray(x.material)?x.material:[x.material])ms.add(m)});gs.forEach(g=>g.dispose());ms.forEach(m=>m.dispose());o.removeFromParent()}
  function ownMesh(group,g,m){const o=new T.Mesh(g,m);o.userData.ownGeometry=true;o.userData.ownMaterial=true;o.receiveShadow=true;group.add(o);return o}
  function setCamera(i,e,w,h){
    const a=(e.rotation||0)*Math.PI/2,co=Math.cos(a),si=Math.sin(a),k=PIX*e.scale,p=(e.plane||e.point)(fieldMid(e),fieldMid(e));
    const cam=i.camera;cam.position.set((co-si)/Math.SQRT2*Math.cos(EL)*30,Math.sin(EL)*30,(co+si)/Math.SQRT2*Math.cos(EL)*30);
    cam.lookAt(0,0,0);cam.left=-p.x/k;cam.right=(w-p.x)/k;cam.top=p.y/k;cam.bottom=-(h-p.y)/k;cam.updateProjectionMatrix();cam.updateMatrixWorld();
    i.w=w;i.h=h;
  }
  function height(e,x,y){return e.preview?0:(e.surface?.standingHeight(x,y)||0)/HEIGHT}
  // Project model-space sole samples through the final facing and lane.
  // Keep the actor's existing vertical offset (spawn, lane and shadow).
  function footRelief(e,g){
    const x=g.position.x+fieldMid(e),z=g.position.z+fieldMid(e),scale=g.scale.y;
    const c=Math.cos(g.rotation.y)*scale,s=Math.sin(g.rotation.y)*scale;
    const base=height(e,x,z);
    return (dx,dz)=>(height(e,x+c*dx+s*dz,z-s*dx+c*dz)-base)/scale;
  }
  function pos(e,x,y,lift=0){return new T.Vector3(x-fieldMid(e),height(e,x,y)+lift,y-fieldMid(e))}
  function unprojectDelta(e,dx,dy){
    const a=(e.rotation||0)*Math.PI/2,c=Math.cos(a),s=Math.sin(a),vx=dx/(42*e.scale),vy=dy/(23*e.scale);
    return {x:((c+s)*vx+(c-s)*vy)/2,y:((s-c)*vx+(c+s)*vy)/2};
  }
function bindSoles(r){
  const soles=[];
  for(const name of ['left_foot','right_foot']){
    const node=r.nodes.get(name);
    for(const {mesh,bounds} of r.feet){
      const b=bounds?.[name],index=mesh.skeleton.bones.indexOf(node);
      if(index<0||!Number.isFinite(b?.ground))continue;
      const at=new T.Vector3((b.x0+b.x1)*.5,b.ground,(b.z0+b.z1)*.5);
      at.applyMatrix4(mesh.bindMatrix).applyMatrix4(mesh.skeleton.boneInverses[index]);
      soles.push({node,at,left:name==='left_foot'});
      break;
    }
  }
  return soles;
}
function groundActor(row,e,u,current,showcase,p){
  const {shadow,polish:r,ore}=row.external;
  if(!r||!ore)return;
  const {soleL,soleR,slope}=shadow.material.uniforms;
  soleL.value.z=0;soleR.value.z=0;slope.value.set(0,0);
  shadow.position.y=.012;ore.value.set(0,0,0,0);
  if(!shadow.visible||showcase||e.preview||!row.g.visible||u.hidden||row.exit||
    globalThis.CORIUM_VIEW?.quality==='low'||!(row.g.scale.y>.01&&shadow.scale.x>.1))return;
  // The tangent plane follows the standing surface through turns. Reuse
  // the walk solve if available. Do not change the actor's contact height.
  const relief=e.surface?.standingHeight?p.footRelief||footRelief(e,row.g):null;
  const dx=relief?clamp((relief(.15,0)-relief(-.15,0))/.30,-.42,.42):0;
  const dz=relief?clamp((relief(0,.15)-relief(0,-.15))/.30,-.42,.42):0;
  slope.value.set(dx*shadow.scale.x/shadow.scale.y,dz*shadow.scale.z/shadow.scale.y);
  shadow.position.y+=dx*shadow.position.x+dz*shadow.position.z;
  const soles=r.contactSoles??=bindSoles(r);
  r.inverse.copy(row.g.matrixWorld).invert();
  for(const {node,at,left} of soles){
    const v=r.v.copy(at).applyMatrix4(node.matrixWorld).applyMatrix4(r.inverse);
    const lift=v.y-dx*v.x-dz*v.z;
    const pressure=1-smooth((lift-.014)/.111);
    const contact=left?soleL.value:soleR.value;
    contact.set((v.x-shadow.position.x)/shadow.scale.x,(v.z-shadow.position.z)/shadow.scale.z,pressure);
  }
  // Weight all nearby crystals to avoid a visible flip at the bisector.
  // This is local reflected colour, independent of combat and camera yaw.
  let x=0,z=0,total=0;
  for(const m of current.mines||[]){
    const a=m[0]-fieldMid(e)-row.g.position.x,b=m[1]-fieldMid(e)-row.g.position.z;
    const d2=a*a+b*b;
    if(!(d2<4))continue;
    const energy=(1-smooth((d2-.56)/3.44));
    x+=a*energy;z+=b*energy;total+=energy;
  }
  if(total>0){
    const down=-.29*total,len=Math.hypot(x,down,z);
    ore.value.set(x/len,down/len,z/len,Math.min(1,total));
  }
}

function skillTravel(age){
  const u=clamp(age/.28),r=.09;
  return u<r?u*u/(2*r*(1-r)):u>1-r?1-(1-u)**2/(2*r*(1-r)):(u-r*.5)/(1-r);
}
function skillBank(id,v){
  return (id==='SA02'?.456:id==='FB03'?.173:.078)*Math.sin(Math.PI*v);
}
  // Swap partners pass on opposite shoulders instead of clipping through
  // one another at mid-stride. Sample ground height again on a hillside.
  // A later order, a displaced caster or a reused deployment cannot inherit
  // a turn. Leave the authoritative position and normal stride untouched.
  function skillFoot(e,battle,u,p,q,time){
    if(!p.moving||e.reduced||u.stepDuration!==.28||u.locomotion||u.deployment==null)return;
    const age=time-u.stepAt;
    if(!(age>0&&age<.28))return;
    const c=battle.skillCues?.findLast(c=>c.phase==='release'&&c.side===u.side&&c.at===u.stepAt&&
      (c.id==='SA02'&&(c.caster===u.deployment||c.displaced===u.deployment)||
        (c.id==='FB03'||c.id==='FM05')&&c.caster===u.deployment));
    if(!c)return;
    const to=c.id==='FB03'?c.landing:c.caster===u.deployment?c:c.src;
    if(!to||to.x!==u.x||to.y!==u.y)return;
    const dx=u.x-u.sx,dz=u.y-u.sy,len=Math.hypot(dx,dz);
    if(!(len>.08))return;
    const v=p.travel??skillTravel(age),side=skillBank(c.id,v)/len;
    q.copy(pos(e,p.x-dz*side,p.y+dx*side));
  }
  function worldFoot(e,p,lane=null){
    if(lane==null)return pos(e,p.x,p.y);
    const at=e.point(p.x,p.y),f=CombatArt.foot(e,p.x,p.y,lane),d=unprojectDelta(e,f.x-at.x,f.y-at.y);
    return pos(e,p.x+d.x,p.y+d.y);
  }
  function makeInstance(input){
    const canvas=document.createElement('canvas');canvas.className='corium-three-world';canvas.dataset.renderer='three';canvas.setAttribute('aria-hidden','true');
    const css=getComputedStyle(input);canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;z-index:'+(css.zIndex==='auto'?'0':css.zIndex)+';';
    input.style.background='transparent';input.style.position=css.position==='static'?'relative':css.position;input.style.zIndex=css.zIndex==='auto'?'0':css.zIndex;
    let renderer;
    try{renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:input.id==='stage',powerPreference:'high-performance'})}
    catch(error){throw new Error('WebGL 2 initialization failed',{cause:error})}
    input.parentNode.insertBefore(canvas,input);
    renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
    renderer.shadowMap.enabled=false; // geometry stays readable on mobile without expensive shadow-map passes
    const scene=new T.Scene();scene.background=new T.Color(0x152b34);
    const hemi=new T.HemisphereLight(0xc7e8ff,0x6b6859,2.05);scene.add(hemi);
    const key=new T.DirectionalLight(0xfff3dc,2.65);key.position.set(-6,12,8);scene.add(key);
    const rim=new T.DirectionalLight(0x97b8ef,.65);rim.position.set(5,5,-8);scene.add(rim);
    const camera=new T.OrthographicCamera(-10,10,10,-10,.1,150);
    const i={canvas,input,renderer,scene,camera,hemi,key,rim,ground:new T.Group(),actors:new T.Group(),props:new T.Group(),fx:new T.Group(),actorsByUnit:new Map(),planGhosts:new Map(),ships:[],effects:[],used:0,stage:null,frames:0,propLayout:null,nativeTriangles:0,w:0,h:0,ratio:0};
    if(!preview)i.lighting=lighting.createLighting(T,i);
    i.wind=climate.grassUniforms(T);
    scene.add(i.ground,i.actors,i.props,i.fx);i.trails=createTrails(T,i.fx);i.skillObjects=createSkillObjects(T,i.fx);
    canvas.addEventListener('webglcontextlost',ev=>{ev.preventDefault();if(i.disposed)return;i.lost=true;problem='WebGL context lost';});
    canvas.addEventListener('webglcontextrestored',()=>{
      if(i.disposed||instances.get(input)!==i)return;
      i.lost=false;i.frames=0;problem='';
    });
    instances.set(input,i);return i;
  }
  // Use the real Blender mesh and preserve every position and triangle.
  // Only shade moderate angles more smoothly; deep rock fractures remain crisp.
  function refineExteriorNormals(groups){
    const eligible=g=>/^(?:Sandstone |V010 rock kit |V013 shore blend)/.test(g.name);
    const family=g=>g.name.startsWith('Sandstone ')?0:g.name.startsWith('V010 rock kit ')?1:2;
    const keys=new Map();
    for(const g of groups){
      if(!eligible(g))continue;const p=g.positions,n=g.normals;
      for(let j=0;j<p.length;j+=3){
        const key=family(g)+':'+Math.round(p[j]*10000)+','+Math.round(p[j+1]*10000)+','+Math.round(p[j+2]*10000);
        if(!keys.has(key))keys.set(key,[]);keys.get(key).push({n,j,x:n[j],y:n[j+1],z:n[j+2]});
      }
    }
    for(const list of keys.values())for(const v of list){
      let x=0,y=0,z=0,count=0;
      for(const u of list){const dot=v.x*u.x+v.y*u.y+v.z*u.z;if(dot<.67)continue;const w=dot*dot;x+=u.x*w;y+=u.y*w;z+=u.z*w;count+=w}
      if(!count)continue;const len=Math.hypot(x,y,z)||1;
      x=.48*v.x+.52*x/len;y=.48*v.y+.52*y/len;z=.48*v.z+.52*z/len;
      const d=Math.hypot(x,y,z)||1;v.n[v.j]=x/d;v.n[v.j+1]=y/d;v.n[v.j+2]=z/d;
    }
  }
  // Signed distance sampled from the exact above-water native island triangles.
  // Negative on land, positive offshore, works at every camera heading.
  const shoreGLSL='float coastDistance(vec2 p){vec2 uv=p/16.0+0.5;return texture2D(coastShore,clamp(uv,0.0,1.0)).r*4.0-2.0;}\n';
  function coastalWater(i){
    // Cheap two-sample pixel water. The signed-distance map is unchanged,
    // while the wave pattern has discrete texels and stepped foam tones.
    const m=new T.ShaderMaterial({uniforms:{t:{value:0},gust:{value:0},coastShore:{value:shoreTexture},waterDetail:{value:waterTexture},deep:{value:new T.Color(0x174d64)},shallow:{value:new T.Color(0x4a999a)},foam:{value:new T.Color(0xdce8d2)}},
      vertexShader:'varying vec3 wp;void main(){wp=(modelMatrix*vec4(position,1.0)).xyz;wp.xz/=length(modelMatrix[0].xyz);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader:'uniform float t,gust;uniform sampler2D coastShore,waterDetail;uniform vec3 deep,shallow,foam;varying vec3 wp;\n'+shoreGLSL+
        'void main(){vec2 p=floor(wp.xz*48.0+0.5)/48.0;float d=coastDistance(p);\n'+
        'float time=floor(t*12.0)/12.0;float wave=texture2D(waterDetail,p*.38+vec2(time*.018,-time*.011)).r;\n'+
        'float shallowBand=floor((1.0-smoothstep(.01,1.7,d))*7.0+0.5)/7.0;\n'+
        'vec3 c=mix(deep*(.83+.30*wave),shallow*(.84+.21*wave),shallowBand);\n'+
        'float crest=smoothstep(.77,.96,wave)*.12;float dd=max(0.0,d)+.052*(wave-.5);\n'+
        'float shift=.055+(.06+.054*gust)*sin(time*.85+dot(p,vec2(.9,1.1)));float surf=(1.0-smoothstep(.035,.105,abs(dd-shift)))*smoothstep(-.07,.02,d);\n'+
        'float roll=.29+.10*sin(time*.65+dot(p,vec2(.7,-.9)));float lace=(1.0-smoothstep(.025,.08,abs(dd-roll)))*step(.39,wave);\n'+
        'float spray=texture2D(waterDetail,p*.74-vec2(.023,.014)*time).r;\n'+
        'float retreat=fract(time*.18+sin(dot(p,vec2(.76,.61)))*.047);\n'+
        'float line=1.0-smoothstep(.016,.073,abs(dd-(.19+.53*retreat+.086*spray)));\n'+
        'float backwash=line*sin(retreat*3.14159)*smoothstep(.32,.72,spray);\n'+
        'float wash=floor(clamp(surf*(.50+.30*wave)+lace*(.27+.16*gust)+crest+(.37+.15*gust)*backwash,0.0,.88)*8.0+.5)/8.0;\n'+
        'c=mix(c,foam,wash);gl_FragColor=vec4(c,1.0);\n#include <colorspace_fragment>\n}'});
    const mesh=ownMesh(i.ground,new T.PlaneGeometry(100,100),m);mesh.rotation.x=-Math.PI/2;mesh.position.y=-1.08;mesh.renderOrder=2;i.water=m;
  }
  // Art-only vertex lighting and dominant-face UV projection. Texture details
  // are deliberately hand-paletted, not PBR micro-noise. No per-pixel normal
  // derivatives or 3-way texture blending are needed on mobile.
  const coastRockGroup=name=>/Sandstone|rock kit|pebble|stone plane|tidal stone|shore blend/.test(name);
  function coastArtAttributes(g,group){
    const p=group.positions,n=group.normals,idx=group.indices,count=p.length/3;
    const shades=new Float32Array(count*3),artUV=new Float32Array(count*2),mix=new Float32Array(count*2);
    const isBeach=/shore blend/.test(group.name),rocky=coastRockGroup(group.name),green=/grass|meadow|turf|fern|leaf|pine|blade|straw/.test(group.name);
    const ramp=(a,b,v)=>smooth((v-a)/(b-a));
    const original=new T.Color().setRGB(...group.rgb);
    const tint=green?original.clone().lerp(new T.Color(0x82934f),.24):original;
    const col=rocky||group.painted?new T.Color(1,1,1):tint;
    for(let k=0;k<count;k++){
      const x=p[k*3],y=p[k*3+1],z=p[k*3+2],nx=n[k*3],ny=n[k*3+1],nz=n[k*3+2];
      const sun=clamp((-nx*.52+ny*.76+nz*.39)*.5+.5);
      const shade=(rocky?.44:.53)+(rocky?.62:.48)*sun+.13*Math.max(0,ny),wet=rocky?1-ramp(-1.08,-.48,y):0;
      const scale=(group.painted?.98:1)*shade;
      shades.set([col.r*scale*(1-.29*wet),col.g*scale*(1-.20*wet),col.b*scale*(1-.14*wet)],k*3);
      const slope=Math.abs(ny);
      const sand=isBeach?ramp(.48,.84,slope)*(1-.82*ramp(.13,.65,y)):0;
      const join=isBeach?(1-ramp(0,.68,Math.max(Math.abs(x),Math.abs(z))-4))*ramp(.54,.89,slope):0;
      mix.set([sand,join],k*2);
    }
    // Select one projection for every actual source triangle. Blender's
    // export has independent triangle corner vertices: no position edit.
    for(let j=0;j<idx.length;j+=3){
      const a=idx[j]*3,b=idx[j+1]*3,c=idx[j+2]*3;
      const ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2],vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2];
      const nx=Math.abs(uy*vz-uz*vy),ny=Math.abs(uz*vx-ux*vz),nz=Math.abs(ux*vy-uy*vx);
      const axis=ny>=nx&&ny>=nz?1:nx>=nz?0:2;
      for(let k=0;k<3;k++){const v=idx[j+k],x=p[v*3],y=p[v*3+1],z=p[v*3+2];
        artUV[v*2]=(axis===0?z:x)*.36;artUV[v*2+1]=(axis===1?z:y)*.36+(axis===1?.17:0);
      }
    }
    g.setAttribute('color',new T.BufferAttribute(shades,3));g.setAttribute('coastUV',new T.BufferAttribute(artUV,2));g.setAttribute('coastMix',new T.BufferAttribute(mix,2));
  }
  function coastMaterial(group){
    if(group.painted)return new T.MeshBasicMaterial({map:nativeTexture,vertexColors:true,side:T.DoubleSide,toneMapped:false});
    const material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false});
    if(!coastRockGroup(group.name))return material;
    const beach=/shore blend/.test(group.name);
    material.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,{cliffArt:{value:cliffTexture},sandArt:{value:sandTexture},fieldArt:{value:nativeTexture}});
      shader.vertexShader='attribute vec2 coastUV,coastMix;varying vec2 vCoastUV,vCoastMix,vCoastXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvCoastUV=coastUV;vCoastMix=coastMix;vCoastXZ=position.xz;');
      shader.fragmentShader='uniform sampler2D cliffArt,sandArt,fieldArt;varying vec2 vCoastUV,vCoastMix,vCoastXZ;\n'+shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\nvec3 artColor=texture2D(cliffArt,vCoastUV).rgb;\n'+
        (beach?'artColor=mix(artColor,texture2D(sandArt,vCoastXZ*.25).rgb,vCoastMix.x);\nartColor=mix(artColor,texture2D(fieldArt,clamp(vCoastXZ/8.0+.5,.002,.998)).rgb,vCoastMix.y*.94);\n':'')+'diffuseColor.rgb*=artColor;');
    };
    material.customProgramCacheKey=()=> 'coast-pixel-v1306-'+(beach?'beach':'rock');
    return material;
  }
  function createWater(i,style){
    const m=new T.ShaderMaterial({uniforms:{t:{value:0},base:{value:new T.Color(style.water)},foam:{value:new T.Color(style.foam)}},
      vertexShader:'varying vec3 wp;void main(){wp=(modelMatrix*vec4(position,1.0)).xyz;wp.xz/=length(modelMatrix[0].xyz);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader:'uniform float t;uniform vec3 base;uniform vec3 foam;varying vec3 wp;void main(){float a=sin(wp.x*2.4+wp.z*1.2+t*.68)+sin(wp.x*.8-wp.z*2.0+t*.42);float b=sin(wp.x*8.0+wp.z*4.0+sin(wp.z*.8+t)*2.0+t*.8);float crest=smoothstep(1.5,1.95,a+.18*b);vec3 col=mix(base*.67,base*1.24,(a+2.0)*.25);gl_FragColor=vec4(mix(col,foam,crest*.44),1.0); #include <colorspace_fragment> }'.replace(' #include','\n#include').replace('fragment> }','fragment>\n}')});
    const mesh=ownMesh(i.ground,new T.PlaneGeometry(100,100),m);mesh.rotation.x=-Math.PI/2;mesh.position.y=-1.08;i.water=m;
  }
  // Paint only on the playable floor. Terrain and props retain normal depth
  // testing, and the miniature pass covers the paint at each visible pixel.
  function markMineFloor(i,material){
    const uniforms=i.mineMarks??={
      workTiles:{value:Array.from({length:6},()=>new T.Vector4(-10,-10,0,0))},
      workDown:{value:new T.Vector2()},
      workOpacity:{value:0},workProjection:{value:new T.Vector2()}
    };
    material.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,uniforms);
      shader.vertexShader='uniform vec2 workProjection; varying vec2 workGrid;\n'+
        shader.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\nworkGrid=(modelMatrix*vec4(position,1.)).xz+vec2('+((i.boardSize-1)/2)+')-position.y*workProjection;');
      // Five stencilled numerals in the tile plane. Their vertical axis faces
      // the camera even while it turns. Depth comes from the floor itself.
      shader.fragmentShader=`varying vec2 workGrid;
        uniform vec4 workTiles[6];
        uniform vec2 workDown;
        uniform float workOpacity;
        float strokeDistance(vec2 p, vec2 a, vec2 b){
          vec2 v=b-a;
          return length(p-a-v*clamp(dot(p-a,v)/dot(v,v),0.0,1.0));
        }
        float mineDigit(vec2 p,float n){
          vec2 tl=vec2(-0.106,-0.193),tr=vec2(0.106,-0.193);
          vec2 bl=vec2(-0.106,0.193),br=vec2(0.106,0.193);
          if(n<1.5){
            vec2 top=vec2(0.012,-0.193);
            return min(strokeDistance(p,vec2(-0.074,-0.112),top),
              min(strokeDistance(p,top,vec2(0.012,0.193)),strokeDistance(p,bl,br)));
          }
          float cap=min(strokeDistance(p,tl,tr),strokeDistance(p,bl,br));
          if(n<2.5){
            vec2 elbow=vec2(0.106,-0.059);
            return min(cap,min(strokeDistance(p,tr,elbow),strokeDistance(p,elbow,bl)));
          }
          if(n<3.5)return min(cap,min(strokeDistance(p,tr,br),strokeDistance(p,vec2(-0.054,0.0),vec2(0.106,0.0))));
          vec2 ml=vec2(-0.106,0.012),mr=vec2(0.106,0.012);
          if(n<4.5)return min(strokeDistance(p,tr,br),min(strokeDistance(p,tl,ml),strokeDistance(p,ml,mr)));
          return min(cap,min(strokeDistance(p,tl,ml),min(strokeDistance(p,ml,mr),strokeDistance(p,mr,br))));
        }
        `+
        shader.fragmentShader.replace('#include <colorspace_fragment>',`#include <colorspace_fragment>
          if(workOpacity>0.0){
            vec2 cell=floor(workGrid+0.5);
            float side=-1.0, digit=0.0;
            for(int k=0;k<6;k++){
              if(all(equal(cell,workTiles[k].xy))){side=workTiles[k].z;digit=workTiles[k].w;}
            }
            // Rounded, inset corners stay legible at both phone and desktop zoom.
            vec2 d=abs(workGrid-cell);
            float edge=max(d.x,d.y);
            float corner=length(vec2(edge-0.415,max(0.0,0.21-min(d.x,d.y))));
            float aa=clamp(max(fwidth(workGrid.x),fwidth(workGrid.y)),0.004,0.037);
            if(side>=0.0 && edge<0.495){
              vec3 tint=side<0.5?vec3(0.965,0.86,1.0):
                        (side<1.5?vec3(0.44,1.0,0.89):vec3(1.0,0.60,0.46));
              float width=max(0.017,aa*0.62);
              float rim=width+max(0.013,aa*0.6);
              float ink=1.0-smoothstep(width-aa*0.51,width+aa*0.51,corner);
              float shadow=1.0-smoothstep(rim-aa*0.51,rim+aa*0.51,corner);
              vec3 base=mix(gl_FragColor.rgb,tint,(workOpacity>0.9?0.22:0.10)*(1.0-smoothstep(0.40,0.43,edge)));
              vec3 paint=mix(mix(base,vec3(0.15,0.09,0.20),0.65*shadow),tint,ink);
              gl_FragColor.rgb=mix(gl_FragColor.rgb,paint,workOpacity);
              vec2 offset=workGrid-cell;
              vec2 inkPos=vec2(dot(offset,vec2(workDown.y,-workDown.x)),dot(offset,workDown));
              float sd=mineDigit(inkPos*vec2(1.32,1.08),digit);
              float shade=1.0-smoothstep(0.069-aa*0.55,0.069+aa*0.55,sd);
              float glyph=1.0-smoothstep(0.039-aa*0.55,0.039+aa*0.55,sd);
              vec3 chalk=digit<1.5?vec3(1.0,0.87,0.49):vec3(1.0,0.96,1.0);
              gl_FragColor.rgb=mix(mix(gl_FragColor.rgb,vec3(0.16,0.10,0.21),shade),chalk,glyph);
            }
          }`);
    };
    material.customProgramCacheKey=()=> 'corium-mine-floor-v2-'+i.boardSize;
    return material;
  }
  function updateMineMarks(i,e,current,showcase){
    const marks=i.mineMarks;
    if(!marks)return;
    marks.workOpacity.value=0;
    if(showcase||e.preview||!current.mineFaces)return;
    // Project the actual floor fragment onto the straight tactical datum.
    const a=(e.rotation||0)*Math.PI/2,c=Math.cos(a),s=Math.sin(a);
    marks.workDown.value.set(c-s,c+s).normalize();
    marks.workProjection.value.set(c-s,c+s).multiplyScalar(e.master?HEIGHT/46:0);
    let n=0;
    for(const [index,faces] of current.mineFaces.entries()){
      if(!current.mines[index])continue;
      for(const p of faces){
        const owner=current.captains.find(u=>u.live&&u.x===p.x&&u.y===p.y)||
          current.troops.find(t=>t.hp>0&&t.mode==='mining'&&t.mine===index&&t.x===p.x&&t.y===p.y);
        marks.workTiles.value[n++].set(p.x,p.y,owner?owner.side+1:0,index+1);
      }
    }
    while(n<6)marks.workTiles.value[n++].set(-10,-10,0,0);
    marks.workOpacity.value=e.mineOpacity??.82;
  }
  function addNative(i){
    for(const group of raw.groups){
      const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(group.positions,3));g.setAttribute('normal',new T.BufferAttribute(group.normals,3));g.setAttribute('uv',new T.BufferAttribute(group.uv,2));g.setIndex(new T.BufferAttribute(group.indices,1));g.computeBoundingSphere();
      coastArtAttributes(g,group);const m=coastMaterial(group);
      if(group.painted)markMineFloor(i,m);
      const o=ownMesh(i.ground,g,m);o.name='Blender V022 / '+group.name;
    }
    i.nativeTriangles=raw.triangles;
  }

  function theatreTile(quad,x,y,mid){
    const X=x-mid,Z=y-mid,seed=x*73+y*19;
    const noise=(a,b)=>Math.sin(a*127.1+b*311.7+seed);
    const focus=Math.max(.54,1.12-.024*(X*X+Z*Z));
    const stone=new T.Color(0x3a505b).multiplyScalar(focus+.046*Math.sin(seed));
    const rim=new T.Color(0x937951),sand=new T.Color(0xd9bb79);
    const along=(d,u,v,h=0)=>[X+d[0]*v-d[1]*u,h,Z+d[1]*v+d[0]*u];
    const n=10,edge=.461;
    // Sparse mineral flecks and broad shifts in tone, clear under telegraphs.
    for(let i=0;i<n;i++)for(let j=0;j<n;j++){
      const l=edge*(2*i/n-1),r=edge*(2*(i+1)/n-1);
      const a=edge*(2*j/n-1),b=edge*(2*(j+1)/n-1);
      const grain=.048*noise(i,j)+.041*noise(i>>1,j>>1);
      const tone=stone.clone().multiplyScalar(1+grain-.07*(l+a));
      quad([[X+l,0,Z+a],[X+r,0,Z+a],[X+r,0,Z+b],[X+l,0,Z+b]],tone);
    }
    for(const d of [[1,0],[0,1],[-1,0],[0,-1]]){
      const border=Math.abs(X+d[0])>mid||Math.abs(Z+d[1])>mid;
      const strip=(l,r,v,w,h,k,color)=>quad([along(d,l,v,h),along(d,l,w,k),along(d,r,w,k),along(d,r,v,h)],color);
      // Small cut edge, continuous under the grid at every viewing angle.
      quad([along(d,-edge,edge),along(d,-.5,.5,-.023),along(d,.5,.5,-.023),along(d,edge,edge)],
        border?rim:stone.clone().multiplyScalar(d[0]+d[1]>0?.55:1.28));
      if(!border)continue;
      for(let j=0;j<8;j++){
        const l=j/8-.5,r=(j+1)/8-.5;
        const foot=-.183-.018*noise(j,d[0]);
        strip(l,r,.5,.5,-.023,-.078,stone.clone().multiplyScalar(.56+.13*noise(j,1)));
        strip(l,r,.5,.5,-.078,-.102,j===0||j===7?rim:stone.clone().multiplyScalar(.94));
        strip(l,r,.5,.5,-.102,foot,stone.clone().multiplyScalar(.33+.11*noise(j,2)));
      }
      for(const side of [-1,1]){
        const m=.382*side;
        strip(m-.066,m+.066,.425,.452,.002,.002,sand);
      }
    }
  }
  function makeSurface(i,e,style){
    const board=new T.Group();i.ground.add(board);
    const start={x:0,y:0,n:fieldSpan(e)};
    const surface=e.surface, tile=(x,y)=>e.preview?0:(surface?.tileHeight(x,y)||0)/HEIGHT;
    const a=[],colors=[],indices=[];let v=0;
    const c=new T.Color(style.soil),tmp=new T.Color();
    function quad(p,color){for(const xyz of p){a.push(...xyz);tmp.copy(color);colors.push(tmp.r,tmp.g,tmp.b)}indices.push(v,v+2,v+1,v,v+3,v+2);v+=4}
    for(let y=start.y;y<start.y+start.n;y++)for(let x=start.x;x<start.x+start.n;x++){
      if(e.preview){theatreTile(quad,x,y,fieldMid(e));continue}
      const z=tile(x,y),X=x-fieldMid(e),Z=y-fieldMid(e);
      const tint=c.clone().multiplyScalar(.86+.19*((Math.sin(x*73+y*19+e.stage*3)+1)/2));
      quad([[X-.5,z,Z-.5],[X+.5,z,Z-.5],[X+.5,z,Z+.5],[X-.5,z,Z+.5]],tint);
      if(!e.preview){for(const [dx,dz] of [[1,0],[0,1],[-1,0],[0,-1]]){
        const next=tile(x+dx,y+dz);if(x+dx>=0&&x+dx<fieldSpan(e)&&y+dz>=0&&y+dz<fieldSpan(e)&&next>=z-.0001)continue;
        const bottom=(x+dx<0||x+dx>=fieldSpan(e)||y+dz<0||y+dz>=fieldSpan(e))?-1.0:next;
        const xx=X+dx*.5,zz=Z+dz*.5,ux=dz*.5,uz=-dx*.5;
        quad([[xx-ux,z,zz-uz],[xx+ux,z,zz+uz],[xx+ux,bottom,zz+uz],[xx-ux,bottom,zz-uz]],new T.Color(style.cliff));
      }}
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(a,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();
    const floor=new T.MeshStandardMaterial({vertexColors:true,roughness:.94,side:T.DoubleSide});
    ownMesh(board,g,e.preview?floor:markMineFloor(i,floor));
    if(!e.preview&&typeof TerrainRelief!=='undefined'){
      const rim=TerrainRelief.perimeter(e.stage);if(rim?.points&&rim?.indices){
        const p=[],rgb=[];for(const q of rim.points){p.push(q.x-3.5,q.z/HEIGHT,q.y-3.5);const t=c.clone().lerp(new T.Color(style.cliff),clamp((q.z-(surface?.base||0))/55)*.7);rgb.push(t.r,t.g,t.b)}
        const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));geo.setIndex(Array.from(rim.indices));geo.computeVertexNormals();ownMesh(board,geo,new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide}));
        if(rim.outer?.length){const wall=[];for(let n=0;n<rim.outer.length;n++){const a=rim.outer[n],b=rim.outer[(n+1)%rim.outer.length];wall.push(a.x-3.5,a.z/HEIGHT,a.y-3.5,b.x-3.5,b.z/HEIGHT,b.y-3.5,b.x-3.5,-1,b.y-3.5,a.x-3.5,a.z/HEIGHT,a.y-3.5,b.x-3.5,-1,b.y-3.5,a.x-3.5,-1,a.y-3.5)}const gg=new T.BufferGeometry();gg.setAttribute('position',new T.Float32BufferAttribute(wall,3));gg.computeVertexNormals();ownMesh(board,gg,new T.MeshStandardMaterial({color:style.cliff,roughness:1,side:T.DoubleSide}))}
      }
    }
  }
  function grid(i,e){
    i.reliefGridLine=null;
    // The tactical datum is independent of visual hill heights.
    // The shared, perfectly straight lines share the exact camera and pick plane.
    if(e.master&&!e.preview){
      const p=[],r=fieldSpan(e)/2;for(let k=0;k<=2*r;k++){const a=k-r;p.push(-r,0,a,r,0,a,a,0,-r,a,0,r)}
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));
      const line=new T.LineSegments(g,new T.LineBasicMaterial({color:0x233a31,transparent:true,opacity:.38,depthTest:false,depthWrite:false,toneMapped:false}));line.visible=false;
      line.name='CORIUM logical '+i.boardSize+'x'+i.boardSize+' grid';line.scale.set(8/i.boardSize,1,8/i.boardSize);line.renderOrder=30;line.userData.ownGeometry=line.userData.ownMaterial=true;i.ground.add(line);i.gridLine=line;return;
    }
    i.gridLine=null;
    const start={x:0,y:0,n:fieldSpan(e)},p=[];
    const n=start.n,gridHeight=(x,y,cx,cy)=>e.preview?0:e.master?height(e,x,y):(e.surface?.tileHeight(cx,cy)||0)/HEIGHT;
    for(let y=start.y;y<start.y+n;y++)for(let x=start.x;x<start.x+n;x++){
      const edges=[[[x-.5,y-.5],[x+.5,y-.5]],[[x+.5,y-.5],[x+.5,y+.5]],[[x+.5,y+.5],[x-.5,y+.5]],[[x-.5,y+.5],[x-.5,y-.5]]];
      for(const [a,b] of edges)for(let j=0;j<4;j++)for(const t of [j/4,(j+1)/4]){const u=a[0]+(b[0]-a[0])*t,v=a[1]+(b[1]-a[1])*t;p.push(u-fieldMid(e),gridHeight(u,v,x,y)+.025,v-fieldMid(e))}
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    const line=new T.LineSegments(g,new T.LineBasicMaterial({color:0x263b33,transparent:true,opacity:e.preview?.23:.16,depthWrite:false}));line.userData.ownGeometry=line.userData.ownMaterial=true;i.ground.add(line);i.reliefGridLine=line;
  }
  function clearGroup(group){for(const o of [...group.children])freeObject(o)}
function districtPlan(stage){
  if(!Number.isInteger(stage)||stage<1||stage>20)throw new RangeError('Expected S1 stage 1–20');
  const region=Math.floor((stage-1)/5),variant=(stage-1)%5;
  const title=[
    '파동산호','남빛 수정패','별물결 군락','여명 산호초','황혼의 진주초',
    '청록 공명환','홍옥 첨탑','자기장 아치','쌍성 광맥','비취 결정핵',
    '이끼 우산버섯','등불 초롱꽃','청록 나선초','금빛 수액송이','자수정 겹꽃',
    '현무암 분기공','용암 계단','쌍둥이 분화구','부유 화산탄','흑요석 화맥'
  ][stage-1];
  const blocks=[];
  const {sin,cos,PI}=Math;
  const sea=1,foam=2,lamp=3,piston=4,rubble=5,bud=6,pollen=7,melt=8,cinder=9,slag=10;
  const ink=0x262936,steel=0x4b5864,bone=0xe6d7ac,gold=0xfba743;
  let side,radial,along,bed,phase;
  function block(x,y,z,w,h,d,color,motion=0,angle=0,tilt=0,offset=0){
    const a=side*PI/2;
    // World placement and rotation use the same transform, even on the back.
    const X=x+along,Z=z+radial;
    blocks.push({x:X*cos(a)+Z*sin(a),y:bed+y,z:Z*cos(a)-X*sin(a),
      w,h,d,color,yaw:a+angle,tilt,motion,phase:phase+offset,side});
  }
  function rod(x,y,u,v,z,r,color,motion=0){
    block((x+u)/2,(y+v)/2,z,Math.hypot(u-x,v-y)+r*.33,r,r,color,motion,0,Math.atan2(v-y,u-x));
  }
function facet303(x,y,z,w,h,d,color,yaw,tilt,motion,cut,glow=0,offset=0){
  block(x,y,z,w,h,d,color,motion,yaw,tilt,offset);
  const b=blocks[blocks.length-1];
  b.cut=cut;b.glow=glow;
}
function shore(small){
  const shell=[0x3478ac,0x4261a9,0x287c91,0x614b9e,0x456798][variant];
  const light=[0x50f1d3,0x89ddff,0x92f6c3,0x86d5ff,0x71ffeb][variant];
  const fruit=[0xff926b,0xf8ac6e,0xff7799,0xffae82,0xff7192][variant];
  const count=small?4:7,size=small?.74:1,spin=.34*variant+.61*side;
  for(let j=0;j<count;j++){
    const a=spin+j*2*PI/count,c=cos(a),s=.66*sin(a);
    const h=size*(.48+.13*sin(j*2.4+phase)+.05*(variant%2));
    const r=size*(.277+.035*cos(j*1.7));
    facet303(r*c,.12,r*s,.31,.35,.27,j%2?0x253255:0x1f4869,-a,-.55,0,.47);
    facet303(r*c,.16+h*.37,r*s,.135,h,.23,shell,-a,-.49,sea,.67);
    facet303((r+.135*size)*c,.177+h*.73,(r+.135*size)*s,.098,.17,.173,
      j%3?light:fruit,-a,-.43,sea,.89,.62,j*1.19);
  }
  const h=size*(.74+.078*cos(phase+variant));
  facet303(0,.17,0,.44,.41,.45,0x213655,spin,0,0,.42);
  facet303(0,h*.58,0,.26,h*.63,.25,0x407188,spin,0,sea,.7);
  facet303(0,h-.042,0,.275,.24,.27,fruit,spin,0,sea,-.81,.21);
  facet303(0,h+.142,0,.275,.14,.27,0xffddac,spin,0,lamp,.91,.6);
  for(let j=0;j<8;j++){
    const a=spin+j*PI/4,r=(small?.437:.64)+.025*sin(j*5);
    facet303(r*cos(a),.027,r*sin(a)*.77,.27+.13*sin(j),.026,.053,
      j%3?0x479ba5:light,-a-PI/2,0,foam,.64,.21,j*1.9);
  }
  for(let j=0;j<3;j++){
    const a=j*2.4+spin;
    facet303(.36*cos(a),h*.66+.10*j,.33*sin(a),.053,.073,.056,light,
      -a,.41,pollen,.68,0,j*2.27);
  }
}
function satellite303(){
  const turn=side*.66+variant*.93;
  if(region===1){
    // A floating split nodule, captured between two opposite magnetic arcs.
    const copper=[0xf9a34b,0xff9473,0xf1c16a,0xff9e68,0xffbd65][variant];
    for(let j=0;j<4;j++){
      const a=turn+j*PI/2,h=.17+.09*cos(a*4);
      facet303(.29*cos(a),.035,.21*sin(a),.36,h+.13,.23,j%2?0x763837:0x483043,-a,-.34,0,.45);
    }
    for(const s of [-1,1]){
      const yaw=.23*cos(turn),c=cos(yaw),z=-sin(yaw);
      for(let j=0;j<4;j++){
        const a=-1.03+j*.58,r=.435;
        facet303(s*c*r*cos(a),.373+r*sin(a),s*z*r*cos(a),.086,.267,.104,
          j%2?0x76394a:0xb85b32,yaw,s*a,0,.25);
        facet303(s*c*(r-.048)*cos(a),.373+(r-.048)*sin(a),s*z*(r-.048)*cos(a),
          .033,.214,.075,copper,yaw,s*a,0,.12,.59,j*1.31+s);
      }
    }
    facet303(0,.301,0,.337,.231,.318,0x31516a,turn,0,slag,-.85);
    facet303(0,.446,0,.338,.058,.319,0x8efbff,turn,0,slag,.05,.81);
    facet303(0,.578,0,.332,.208,.314,0x478ba5,turn,0,slag,.89);
  }else if(region===2){
    // A two-layer, offset corolla. Warm nectar and pale anthers above
    // folded turquoise leaves, with the existing pollen and bloom clocks.
    const petal=[0xff936b,0xe67faa,0xffad70,0xec797d,0xf08ab8][variant];
    for(let j=0;j<8;j++){
      const a=turn+j*PI*.25,c=cos(a),s=sin(a),r=.275+.042*sin(j*3.72);
      facet303(r*c,.126,r*s,.169,.612,.221,j%2?0x22675c:0x359587,-a,-1.07,bud,.89);
      facet303(r*.79*c,.302+.042*sin(a*5),r*.79*s,.137,.491,.192,
        j%2?petal:0xeb637e,-a,-.74,bud,.79,.22,j*1.78);
      facet303(r*.41*c,.462,r*.41*s,.078,.34,.119,
        j%2?0xffd193:petal,-a,-.433,bud,.86,.34,j*.63);
    }
    facet303(0,.435,0,.21,.30,.212,0xbd4d59,turn,0,bud,-.53);
    facet303(0,.591,0,.215,.115,.217,0xffebb5,turn,0,bud,.65,.48);
  }else{
    // Tilted plates over a hot fissure. The skin on either side is
    // separated by a thinner molten band sharing the rock's vertical drift.
    for(let j=0;j<7;j++){
      const a=turn+j*2.4,c=cos(a),s=sin(a),r=.30+.035*cos(j*4);
      const h=.277+.114*sin(a*2.5),tilt=-.43-.13*cos(j*3),v=sin(-tilt),w=cos(tilt);
      const segment=(y,length,width,hex,cut,glow=0)=>{
        facet303((r+y*v)*c,y*w-.023,(r+y*v)*s,width,length,width,hex,
          -a,tilt,0,cut,glow,j*1.83);
      };
      segment(.5*h,h,.211,j%2?0x382640:0x4c394c,-.23);
      segment(h+.029,.060,.215,j%2?0xff7d42:0xffad55,.06,.84);
      segment(h+.121,.135,.205,0x7e4452,.76);
    }
    facet303(0,.11,0,.42,.24,.433,0xa73937,turn,0,0,.25);
    facet303(0,.265,0,.337,.176,.33,0xff9932,turn,0,melt,.61,.37);
    facet303(0,.542,0,.22,.248,.226,0x582535,turn,.57,slag,.37);
    facet303(0,.678,0,.119,.106,.133,0xffce71,turn,.57,slag,.68,.56);
  }
  const count=region===1?0:5;
  for(let j=0;j<count;j++){
    const a=turn+j*2.4;
    facet303(.387*cos(a),.32+.045*sin(a),.311*sin(a),.05,.093,.055,
      region===2?0xffe291:0xff9037,-a,.55,region===2?pollen:cinder,.81,.26,j*1.37);
  }
}
function quarry(){
  const light=[0x71ebef,0xffb7ea,0x9b9fff,0xffbf79,0xb0ffcb][variant];
  const stone=[0x513452,0x423452,0x352945,0x533344,0x312f42][variant];
  const spin=phase*.3,centers=variant===3?[-.22,.22]:[0];
  for(let j=0;j<7;j++){
    const a=spin+2*PI*j/7;
    facet303(.49*cos(a),.04,.26*sin(a),.32,.19+.07*cos(a*4),.24,
      j%2?stone:0x8c4843,-a,.28*sin(a),0,.62);
  }
  for(const sign of [-1,1]){
    const n=[4,3,5,3,4][variant];
    for(let j=0;j<n;j++){
      const f=j/(n-1),sweep=[.37,.16,.47,.12,.32][variant];
      const x=sign*(.57-sweep*f*f),y=.17+f*(variant===2?.51:.47);
      const z=.13*sin(spin+f*3)*sign,tilt=sign*(.1+f*1.12);
      facet303(x,y,z,.175,.215,.216,stone,spin,tilt,0,.39);
      facet303(x-sign*.038,y+.031,z-.093,.079,.13,.061,light,spin,tilt,0,.51,.47,f);
    }
  }
  for(const x of centers){
    const h=variant===1?.36:.228,w=variant===3?.182:.269;
    for(const sign of [-1,1])
      facet303(x,.442+sign*(.027+h/2),0,w,h,w,sign>0?light:0x875da1,spin,0,piston,.96*sign,.28);
    facet303(x,.442,0,w*.85,.028,w*.85,0xffeed9,spin,0,piston,0,.63);
  }
  for(let j=0;j<5;j++){
    const a=j*2.4+spin;
    facet303(.37*cos(a),.21+.10*sin(a),.23*sin(a),.057,.106,.055,light,-a,.6,rubble,.87,.34,j*1.38);
  }
}
  function grove(small){
    const petal=[0x4285ae,0x9575d6,0x36aa9d,0xdb824d,0x9a6bd2][variant];
    const sap=[0xaaefff,0xffcbaa,0xabffd9,0xffd572,0xf1c8ff][variant];
    const size=small?.62:(side%2?.89:1),h=size*(variant===1?.69:.49);
    for(let j=0;j<7;j++){
      const a=j*2.399,d=.17+.071*sin(j*6);
      block(d*cos(a),.094,d*sin(a),.454,.085,.116,j%2?0x255154:0x448574,0,-a,.41+.42*cos(j));
    }
    block(0,h*.42,0,.095,h*1.15,.103,0x496850);
    if(variant===0){
      for(let j=0;j<3;j++){
        const r=(.59-.135*j)*size;
        block(0,h+.089*j,0,r,.113,r,j===0?sap:petal,bud,.59);
      }
      for(const x of [-.12,.12])block(x*size,h+.239,0,.065,.047,.087,sap,bud,.59);
    }else if(variant===1){
      for(const sign of [-1,1]){
        rod(0,h*.73,sign*.24,h+.026,0,.05,0x536542);
        block(sign*.24,h-.11,0,.175,.18,.175,petal,bud,.49);
        block(sign*.24,h-.228,0,.133,.116,.132,sap,bud,.49);
      }
    }else if(variant===2){
      for(let j=0;j<9;j++){
        const a=j*1.43;
        block(.104*cos(a),.17+j*h*.123,.104*sin(a),.262,.062,.133,j%3?petal:sap,bud,-a,.26);
      }
    }else if(variant===3){
      for(let j=0;j<7;j++){
        const a=j*2.388;
        block(.152*cos(a),h*.4+j*.064,.152*sin(a),.17,.234,.183,j%3?petal:sap,bud,a,.153*cos(a));
      }
    }else{
      for(let j=0;j<8;j++){
        const a=j*.785398;
        block(.147*cos(a),h-.036*(j%2),.147*sin(a),.32,.079,.16,petal,bud,-a,j%2?.85:.34);
      }
      block(0,h+.07,0,.171,.148,.18,sap,bud,.51);
    }
    for(let j=0;j<5;j++)block(.39*cos(j*5),.377,.297*sin(j),.047,.058,.042,sap,pollen,j,.55,1.2*j);
  }
  function basin(small){
    const basalt=[0x2b2339,0x473249,0x674052],bright=variant===4?0xff9265:0xffb63d;
    function vent(x,r){
      block(x,.14,0,r*1.76,.37,r*1.4,basalt[0],0,.31);
      for(let j=0;j<8;j++){
        const a=PI*j/4,h=.193+.132*(.5+cos(a*3)*.5);
        block(x+r*cos(a),h*.49,.84*r*sin(a),r*.69,h+.15,r*.85,basalt[j%3],0,-a,.11*sin(a));
      }
      block(x,.332,0,r*1.4,.043,r*1.17,0xe45128,melt,.25);
      block(x,.363,0,r*.83,.03,r*.71,bright,melt,.16);
    }
    if(variant===2&&!small){
      vent(-.292,.225);vent(.291,.235);
    }else vent(0,small?.239:.344);
    if(variant===1||variant===4){
      for(let j=0;j<5;j++){
        const x=.14+j*.111,h=.27-j*.056;
        block(x,h*.36,0,.152,h+.136,.238,basalt[j%3]);
        block(x,h+.068,.026*cos(j),.145,.06,.111-.009*j,bright,melt);
      }
    }
    if(variant===3||variant===4){
      for(const s of [-1,1]){
        block(s*.236,.519,0,.177,.198,.188,basalt[1],slag,.24,s*.343,s);
        block(s*.236,.434,0,.191,.057,.189,0xff6731,slag,.24,s*.343,s);
      }
    }
    for(let k=0;k<6;k++)block(.219*cos(k),.284,.21*sin(k),.044,.09,.037,k%2?bright:0xff7639,cinder,k,.32,k*1.22);
  }
  // Alternate a feature and a smaller satellite around each corner. Inner
  // edges clear both approaches even when looking along a side mid-turn.
  for(side=0;side<4;side++){
    for(const small of [false,true]){
      phase=side*1.73+variant*2.48+(small?.77:0);
      // The four shores are asymmetric. The furthest exposed sandstone
      // lies at 6.00, 6.05, 6.35 and 6.30 cells along the four normal axes.
      along=region===0?(small?-3.12:3.34)+.039*cos(phase):(small?-1:1)*(3.48+.118*cos(phase));
      radial=region===0?[6.51,6.56,6.86,6.81][side]+.022*sin(phase):5.92+.098*sin(phase);
      const t=Math.min(1,Math.max(0,(Math.abs(along)-2.25)/1.55));
      bed=region===0?-1.08:t*t*(3-2*t)*(.12+.07*cos((side%2?2:3)*along+(side%2?-3:2)*radial));
      // A soft contact at the actual rim height. There is no extra terrain.
      if(region){
        const size=small?.78:1;
        block(0,0,0,(region===1?1.55:1.03)*size,.008,.84*size,0x120f20,11);
      }
      if(region&&small)satellite303();
      else [shore,quarry,grove,basin][region](small);
    }
  }

  // Shape the existing petals, lava lips and reef plates before rasterization.
  for(const b of blocks){
    if(region===0&&b.motion===sea&&b.cut&&b.h>.13){
      b.cut=Math.sign(b.cut)*Math.min(.97,Math.abs(b.cut)+.11);
      b.glow+=.045*(1+sin(b.phase+variant));
    }
    if(region===2&&b.cut==null){
      if(b.motion===bud){b.cut=.53+.19*cos(b.phase+b.y*7);b.glow=.16+.08*cos(b.phase)}
      else if(!b.motion)b.cut=b.h>.15?-.34:.51;
    }
    if(region===3&&b.cut==null){
      if(!b.motion)b.cut=.21+.17*sin(b.x*17+b.z*9);
      if(b.motion===slag)b.cut=b.h>.1?.58:-.33;
      if(b.motion===melt){b.cut=-.36;b.glow=.15}
    }
  }
  return {blocks,title,region,variant};
}
function mountDistrict(T,i,stage){
  const {blocks,title,region,variant}=districtPlan(stage);
  const geo=new T.BoxGeometry(1,1,1);
  geo.setAttribute('action',new T.InstancedBufferAttribute(
    Float32Array.from(blocks.flatMap(b=>[b.motion,b.phase])),2));
  geo.setAttribute('facet303',new T.InstancedBufferAttribute(
    Float32Array.from(blocks.flatMap(b=>[b.cut||0,b.glow||0])),2));
  const uniforms={clock:{value:0},activeCue:{value:0},driftOn:{value:0},safeGlow:{value:1}};
  const material=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:true,toneMapped:false,forceSinglePass:true,
    vertexShader:`
      attribute vec2 action,facet303;
      uniform float clock,activeCue,driftOn,safeGlow;
      varying vec3 tone;
      varying vec2 corner;
      varying float contact;
      void main(){
        
        vec3 shape=position;
        shape.xz*=1.-.5*abs(facet303.x)-shape.y*facet303.x;
        vec3 p=(instanceMatrix*vec4(shape,1.)).xyz;
        vec3 n=normalize(mat3(instanceMatrix)*normal);
        float bright=.57+.26*max(n.y,0.)+.41*max(dot(n,vec3(-.63,.72,.27)),0.);
        float m=action.x, phase=action.y, t=clock;
        float sway=sin(1.8*t+phase);
        float light=0.;
        if(m==1.||m==3.){
          // The luminous crown follows the same swell as its shell.
          #if DISTRICT == 0
            p.y+=.037*sway;
          #endif
          if(m==3.)light=.50+.36*sin(2.9*t+phase);
        }else if(m==2.){
          float phaseWave=sin(3.1*t+phase);
          p.xz+=.058*phaseWave*normalize(p.xz);
          bright*=.8+.3*phaseWave;
        }else if(m==4.){
          p.y+=.041*sin(6.1*t+phase)*(1.-activeCue);
        }else if(m==5.){
          float f=fract(t*.53+phase);
          p.y+=(.18+.14*activeCue)*(1.-f*f)*driftOn;
          p.xz+=.073*vec2(f,sway)*driftOn;
        }else if(m==6.){
          p.x+=.023*sway;
          light=.18+.084*sway+.45*activeCue;
        }else if(m==7.){
          p.y+=.206*abs(sway);
          p.xz+=.071*vec2(cos(1.5*t+phase),sin(1.1*t+phase));
          light=1.05+.56*sway+activeCue;
        }else if(m==8.){
          p.y+=.017*sway;
          light=(.44+.17*sin(4.1*t+phase)+activeCue)*safeGlow;
        }else if(m==9.){
          float f=fract(t*.58+phase);
          p.y+=(.241+.085*activeCue)*f;
          p.xz+=.062*f*vec2(sway,sin(phase));
          light=(.89+.22*sway)*safeGlow;
        }else if(m==10.){
          p.y+=.069*sway;
          light=.09+.088*sway;
        }
        if((m==7.||m==9.)&&driftOn==0.){
          gl_Position=vec4(2.,2.,2.,1.);
          return;
        }
        corner=uv*2.-1.;
        contact=0.;
        if(m==11.){
          if(normal.y<.5){
            gl_Position=vec4(2.,2.,2.,1.);
            return;
          }
          contact=1.;
          vec2 land=abs(p.xz);
          float rim=max(land.x,land.y)-4.;
          float bank=smoothstep(2.25,3.80,min(land.x,land.y));
          p.y=.018+bank*smoothstep(0.,1.6,rim)*(.12+.07*cos(3.*p.x+2.*p.z));
          #if DISTRICT == 1
            p.y-=.98*smoothstep(1.75,5.75,rim);
          #else
            p.y+=.23*smoothstep(1.75,5.75,rim);
          #endif
        }
        if(facet303.y>0.){
          float gleam=.5+.5*sin(t*1.57+phase+position.y*1.2);
          light+=facet303.y*(.48+.76*gleam+.31*activeCue)*safeGlow;
        }
        tone=instanceColor*(bright+light);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 tone;
      varying vec2 corner;
      varying float contact;
      void main(){
        float alpha=1.;
        vec2 cell=floor(corner*8.)/8.;
        float grain=fract(dot(cell,vec2(13.73,17.77)));
        float edge=max(abs(corner.x),abs(corner.y));
        vec3 rgb=tone*(.91+.15*grain-.19*step(.943,edge));
        if(contact>.5){
          alpha=.54*(1.-smoothstep(.28,1.,dot(cell,cell)));
          if(alpha<.022)discard;
        }

        vec3 ramp=floor(sqrt(max(rgb,vec3(0.)))*31.+.24+.52*grain)/31.;
        gl_FragColor=vec4(ramp*ramp,alpha);
        #include <colorspace_fragment>
      }`,
    defines:{DISTRICT:region}
  });
  const mesh=new T.InstancedMesh(geo,material,blocks.length);
  mesh.name='S1 / '+title;
  mesh.userData.ownGeometry=true;
  mesh.userData.ownMaterial=true;
  mesh.userData.noCast=true;
  const transform=new T.Object3D(),color=new T.Color();
  blocks.forEach((b,k)=>{
    transform.position.set(b.x,b.y,b.z);
    transform.scale.set(b.w,b.h,b.d);
    transform.rotation.set(0,b.yaw,b.tilt,'YXZ');
    transform.updateMatrix();
    mesh.setMatrixAt(k,transform.matrix);
    mesh.setColorAt(k,color.setHex(b.color));
  });
  i.ground.add(mesh);
  function step(view,scene,time,low,showcase){
    const moving=!view.reduced&&!low&&!showcase&&!(i.pacing?.step>0);
    const air=moving&&globalThis.CORIUM_VIEW?.particles!==false;
    uniforms.clock.value=moving?Math.floor(time*15)/15:0;
    uniforms.driftOn.value=air?1:0;
    uniforms.safeGlow.value=region===3&&scene.environment?.warning ? .41 : 1;
    const kind=region===1?'fall':region===2?'bloom':'pulse';
    let response=0;
    if(region&&moving)for(const cue of scene.environment?.cues||[]){
      const age=time-cue.at;
      if(cue.type===kind&&age>=0&&age<1)response=Math.max(response,Math.sin(age*Math.PI));
    }
    uniforms.activeCue.value=response;
  }
  return {step,info:()=>({title,region,variant,instances:mesh.count,batches:1,
    clock:uniforms.clock.value,drift:!!uniforms.driftOn.value,response:uniforms.activeCue.value})};
}
  function terrain(i,e){
    if(i.stage===e.stage&&i.boardSize===fieldSpan(e))return;
    i.boardSize=fieldSpan(e);
    const artScale=e.master&&!e.preview?i.boardSize/8:1;
    i.ground.scale.set(artScale,1,artScale);
    i.groundLight=climate.groundLight(e.preview?0:e.stage);
    i.hemi.groundColor.setHex(i.groundLight.ground);
    i.region?.dispose();i.region=null;i.water=null;
    clearGroup(i.ground);clearGroup(i.props);clearPlanGhosts(i);for(const row of i.actorsByUnit.values()){clearModelSelection(row);row.monarch?row.texture?.dispose():unitArt.disposeRow?.(row)}clearGroup(i.actors);i.actorsByUnit.clear();i.ships=[];i.propLayout=null;i.nativeTriangles=0;i.coastDecor=null;i.coastDecorInfo=[];i.exteriorDetails=[];i.stage=e.stage;i.mineMarks=null;
    const style=e.preview?{soil:0x557079,cliff:0x304551,water:0x10232c,foam:0x354c59}:regions[clamp(Math.floor((e.stage-1)/5),0,3)];
    if(isCoast(e.stage)&&raw){coastalWater(i);addNative(i);const sample=coastSampler(raw.groups);coastExterior(i,sample);coastRim(i,sample)}
    else if(e.master&&!e.preview&&regional)i.region=regional.mount(T,root,i,e,style,ownMesh,markMineFloor);
    else {createWater(i,style);makeSurface(i,e,style)}
    i.weather=e.preview?null:climate.createWeather(T,i,(x,y)=>height(e,x,y));
    i.district=e.master&&!e.preview&&e.stage>=1&&e.stage<=20?mountDistrict(T,i,e.stage):null;
    grid(i,e);
    i.scenery=e.master&&!e.preview?scenery.mountScenery(T,i,e,ownMesh):null;
    
    i.frontier=i.input.id==='stage'&&!e.preview&&e.master&&e.boardSize===10&&e.stage>=1&&e.stage<=20
      ?globalThis.CoriumFrontier?.mount(T,i,e,ownMesh,cliffTexture):null;
    i.headlands=i.scenery&&isCoast(e.stage)?headlands.mountHeadlands(T,i,e.stage,cliffTexture,ownMesh):null;
    if(!e.preview&&i.lighting){
      i.lighting.season(e.stage);
      i.ground.traverse(o=>{
        if(o.isMesh&&o.material&&!o.material.transparent&&(o.name.startsWith('Blender V022 / ')||o.name.endsWith(' / ground')))
          i.lighting.receive(o.material);
      });
    }
  }
  // CORIUM v1.307: three independent authored native carrier silhouettes.
  // All models use +Z for the nose and the Z axis for the long hull.
  // Geometry is built once per faction, baked into two material batches.
  // The art budget stays small even with hundreds of individually modeled parts.
  const carrierAssets=new Map();
  const CARRIER_ART_REV='carrier-v1308';
  const carrierStyles={
    monarch:{concept:'royal sky fortress',id:'MONARCH / 천공성채',pulse:2.8,key:0xffc05c,support:0xb29259,tech:['twin rails','crown bridge','gold beacon']},
    union:{concept:'maglev orbital assault railway',id:'UNION / FRONTIER EXPRESS',pulse:3.1,key:0x59cce9,support:0x397f9c,tech:['split magnetic spine','field couplers','vector nacelles','angular command canopy']},
    astra:{concept:'biotech timber arcship',id:'ASTRA / VERDANT ARK',pulse:1.5,key:0xa4e69d,support:0x578862,tech:['crystal resonance cage','energy leaf vanes','living rune conduits','levitation nodes']},
    black_comet:{concept:'asymmetric gravity-forge citadel',id:'BLACK COMET / IRON MAW',pulse:4.6,key:0xe97e70,support:0x9c3e3b,tech:['exposed gravity furnace','salvage mandibles','mismatched thruster arrays','patched heat radiators']}
  };
  function carrierBuilder(){
    const batches=[{p:[],c:[]},{p:[],c:[]}];let parts=0;const paletteCounts=new Map();
    const q=new T.Quaternion(),m=new T.Matrix4(),nm=new T.Matrix3(),v=new T.Vector3(),n=new T.Vector3();
    const zero=[0,0,0],one=[1,1,1],light=new T.Vector3(-.46,.82,.34).normalize();
    function mesh(g,col,pos=zero,scale=one,rot=zero,glow=false){
      const a=g.getAttribute('position'),norm=g.getAttribute('normal'),ix=g.getIndex(),b=batches[glow?1:0],color=new T.Color(col);
      paletteCounts.set(col,(paletteCounts.get(col)||0)+(ix?ix.count:a.count));
      q.setFromEuler(new T.Euler(...rot));m.compose(new T.Vector3(...pos),q,new T.Vector3(...scale));nm.getNormalMatrix(m);
      for(let j=0;j<(ix?ix.count:a.count);j++){
        const k=ix?ix.getX(j):j;v.fromBufferAttribute(a,k).applyMatrix4(m);n.fromBufferAttribute(norm,k).applyMatrix3(nm).normalize();
        const sun=Math.max(0,n.dot(light)),shade=glow?1:.54+.46*sun+.13*Math.max(0,n.y);
        b.p.push(v.x,v.y,v.z);b.c.push(color.r*shade,color.g*shade,color.b*shade);
      }
      parts++;
    }
    function block(x,y,z,w,h,l,c,rot=zero,glow=false){mesh(box(),c,[x,y,z],[w,h,l],rot,glow)}
    const cyl=()=>geom('carrier-cylinder-10',()=>new T.CylinderGeometry(1,1,1,10,1,false));
    const cone=()=>geom('carrier-cone-9',()=>new T.ConeGeometry(1,1,9));
    const torus=()=>geom('carrier-torus-10',()=>new T.TorusGeometry(1,.13,5,12));
    function pipe(a,b,r,c,glow=false){
      const start=new T.Vector3(...a),end=new T.Vector3(...b),d=end.clone().sub(start),len=d.length();if(len<1e-5)return;
      const rot=new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()));
      const at=start.add(end).multiplyScalar(.5);mesh(cyl(),c,at.toArray(),[r,len,r],[rot.x,rot.y,rot.z],glow);
    }
    function tube(x,y,z,r,length,c,axis='z',glow=false){
      mesh(cyl(),c,[x,y,z],[r,length,r],axis==='z'?[Math.PI/2,0,0]:axis==='x'?[0,0,Math.PI/2]:zero,glow);
    }
    function rim(x,y,z,r,c,axis='z',glow=false){
      mesh(torus(),c,[x,y,z],[r,r,r],axis==='x'?[0,Math.PI/2,0]:axis==='y'?[Math.PI/2,0,0]:zero,glow);
    }
    function face(a,b,c,color,glow=false){
      const dest=batches[glow?1:0],col=new T.Color(color);paletteCounts.set(color,(paletteCounts.get(color)||0)+3);
      const normal=new T.Vector3(...b).sub(new T.Vector3(...a)).cross(new T.Vector3(...c).sub(new T.Vector3(...a))).normalize();
      const shade=glow?1:.54+.46*Math.max(0,normal.dot(light))+.13*Math.max(0,normal.y);
      for(const p of [a,b,c]){dest.p.push(...p);dest.c.push(col.r*shade,col.g*shade,col.b*shade)}
    }
    function quad(a,b,c,d,col,glow=false){face(a,b,c,col,glow);face(a,c,d,col,glow)}
    // Rings along Z, with a bevelled rectangular cross-section. A varying
    // radius gives real sculpted bow/stern and armored roof profiles.
    function loft(rings,colors){
      const ring=r=>{
        const [z,w,bot,top]=r,h=top-bot;
        return [[-w*.68,bot,z],[w*.68,bot,z],[w,bot+h*.23,z],[w,top-h*.22,z],[w*.75,top,z],[-w*.75,top,z],[-w,top-h*.22,z],[-w,bot+h*.23,z]];
      };
      const rr=rings.map(ring);
      for(let i=0;i<rr.length-1;i++)for(let j=0;j<8;j++){
        const k=(j+1)%8;quad(rr[i][j],rr[i][k],rr[i+1][k],rr[i+1][j],colors[j%colors.length]);
      }
      for(let i of [0,rr.length-1]){
        const r=rr[i],center=[0,(rings[i][2]+rings[i][3])*.5,rings[i][0]];
        for(let j=0;j<8;j++){let k=(j+1)%8;if(i===0)face(center,r[k],r[j],colors[0]);else face(center,r[j],r[k],colors[0]);}
      }
      parts++;
    }
    function armor(x,y,z,w,h,l,c,edge){
      // A real bevelled block instead of the original simple cubes.
      loft([[z-l/2,w*.39,y-h*.34,y+h*.32],[z-l*.43,w/2,y-h/2,y+h/2],[z+l*.43,w/2,y-h/2,y+h/2],[z+l/2,w*.39,y-h*.34,y+h*.32]],[c,c,edge,c,edge,c,edge,c]);
      if(x!==0){
        // The helper loft is centered around x=0. Translate only this part.
        // Caller uses offset armor via the block helper where needed.
        throw Error('centered armor required');
      }
    }
    function finish(meta){
      const geometry=batches.map(b=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(b.p,3));g.setAttribute('color',new T.Float32BufferAttribute(b.c,3));g.computeBoundingBox();g.computeBoundingSphere();return g});
      const bounds=geometry[0].boundingBox.clone().union(geometry[1].boundingBox),size=bounds.getSize(new T.Vector3());
      if(!meta?.attachment&&(!Number.isFinite(size.z)||size.z/size.x<2.7||size.z>3.80||size.x>1.35||size.y>1.18))throw Error('Carrier model envelope '+JSON.stringify(size.toArray()));
      return {geometry,bounds,parts,triangles:geometry.reduce((sum,g)=>sum+g.attributes.position.count/3,0),meta,size:size.toArray(),keyVertices:paletteCounts.get(meta.key)||0,supportVertices:paletteCounts.get(meta.support)||0,colors:paletteCounts.size};
    }
    return {mesh,block,pipe,tube,rim,face,quad,loft,armor,finish,cyl,cone,torus};
  }
  function buildUnion(B){
    // An orbital railway, not a steam locomotive. Three long articulated
    // modules share a sharp split magnetic chassis. Broad navy/cyan armor
    // reads even when the carrier is only 100 CSS pixels long.
    const {block,pipe,tube,rim,loft,armor,mesh,face,quad}=B;
    const key=0x59cce9,blue=0x397f9c,ice=0xc0faff,steel=0x8097a7,ivory=0xc8d4d5,navy=0x263e59,deep=0x142739,gun=0x435666,gold=0xc6aa72;
    for(const [z,l] of [[1.06,1.35],[-.04,.86],[-1.15,.99]]){
      armor(0,-.02,z,.76,.18,l,deep,steel);
      for(const side of [-1,1]){
        // Long split maglev rails, suspended beneath the car bodies.
        block(side*.32,-.16,z,.21,.16,l*.94,navy);
        block(side*.422,-.15,z,.035,.086,l*.82,blue);
        block(side*.443,-.15,z,.016,.045,l*.72,key,undefined,true);
        for(const zz of [z-l*.28,z+l*.28]){
          block(side*.33,-.237,zz,.24,.095,.22,gun);
          block(side*.33,-.290,zz,.15,.035,.14,key,undefined,true);
          block(side*.33,-.313,zz,.079,.015,.076,ice,undefined,true);
        }
      }
    }
    // Magnetic couplers and luminous gap rings rather than railway buffers.
    for(const z of [.36,-.62]){
      block(0,.04,z,.24,.14,.19,deep);
      for(const zz of [z-.045,z+.045]){rim(0,.04,zz,.144,steel);rim(0,.04,zz,.098,key,'z',true)}
      for(const side of [-1,1])pipe([side*.25,-.07,z-.105],[side*.25,-.07,z+.105],.026,blue,true);
    }
    // Sculpted locomotive nose: a stretched wedge with a split central
    // field intake and raised angular command cockpit. No round boiler.
    const bow=[[.43,.405,-.045,.41],[.64,.415,-.055,.52],[1.12,.38,-.06,.43],[1.49,.29,-.05,.29],[1.76,.18,-.025,.14],[1.85,.09,-.02,.07]];
    loft(bow,[deep,gun,navy,blue,ivory,blue,navy,gun]);
    for(const side of [-1,1]){
      const P=[side*.402,.31,.61],Q=[side*.37,.32,1.12],R=[side*.275,.23,1.50],S=[side*.145,.11,1.78];
      const A=[side*.388,.18,.57],C=[side*.356,.16,1.16],D=[side*.24,.115,1.53];
      quad(P,A,C,Q,blue);quad(Q,C,D,R,key);face(R,D,S,key);
      pipe(P,Q,.014,ice,true);pipe(Q,R,.014,key,true);pipe(R,S,.012,key,true);
      // swept nacelles integrated into the nose silhouette
      const F=[side*.35,-.08,.76],G=[side*.54,.01,1.03],H=[side*.57,.11,1.37],I=[side*.25,.09,1.71];
      quad(F,G,H,I,gun);face(G,[side*.55,.18,1.04],H,blue);pipe(G,H,.02,key,true);pipe(H,I,.017,ice,true);
      block(side*.46,.025,1.04,.13,.13,.37,navy,[0,side*.16,0]);tube(side*.46,.025,.86,.066,.035,key,'z',true);
      block(side*.24,.04,1.76,.07,.06,.047,key,undefined,true);
    }
    // Open central accelerator seam, twin beam lights.
    loft([[1.17,.10,.34,.43],[1.47,.065,.22,.32],[1.79,.035,.09,.17]],[deep,deep,gun,gun,deep,gun,gun,deep]);
    pipe([0,.425,1.17],[0,.29,1.48],.022,key,true);pipe([0,.29,1.48],[0,.15,1.79],.019,ice,true);
    // Cab glass is a wrap-around dark canopy with turquoise panes.
    loft([[.47,.22,.38,.48],[.58,.31,.42,.61],[.86,.29,.41,.62],[1.04,.22,.36,.53],[1.13,.10,.35,.43]],[deep,navy,deep,blue,navy,blue,deep,navy]);
    for(const side of [-1,1]){
      const a=[side*.308,.47,.60],b=[side*.285,.48,.86],c=[side*.213,.42,1.045],d=[side*.23,.535,1.025],e=[side*.29,.58,.86],f=[side*.31,.565,.60];
      quad(a,b,e,f,0x245e79);quad(b,c,d,e,key,true);pipe(a,f,.011,ivory);pipe(b,e,.012,deep);pipe(f,e,.013,ice,true);
      pipe([side*.27,.58,.59],[side*.23,.61,.47],.018,steel);
      block(side*.19,.596,.53,.043,.018,.15,key,undefined,true);
    }
    block(0,.635,.66,.18,.045,.22,ivory);block(0,.66,.66,.095,.018,.18,key,undefined,true);for(const side of [-1,1])block(side*.095,.648,.66,.022,.025,.20,gold);
    // Two elongated troop modules: angular wedge shoulders, broad blue
    // insignia panels, readable blast doors with key-colored surrounds.
    for(const [z,l] of [[-.075,.85],[-1.14,1.02]]){
      loft([[z-l/2,.33,.015,.35],[z-l*.40,.435,.025,.49],[z+l*.39,.435,.025,.49],[z+l/2,.32,.015,.35]],[deep,gun,blue,ivory,navy,ivory,blue,gun]);
      armor(0,.486,z,.68,.10,l*.79,navy,steel);
      for(const side of [-1,1]){
        block(side*.443,.24,z,.019,.19,l*.82,blue);
        block(side*.457,.32,z,.013,.060,l*.77,key);
        block(side*.463,.33,z,.012,.022,l*.71,ice,undefined,true);
        block(side*.458,.145,z,.024,.125,l*.29,deep);
        block(side*.477,.15,z,.022,.087,l*.195,steel);
        block(side*.491,.15,z,.010,.020,l*.17,key,undefined,true);
        for(const j of [-1,1]){
          const zz=z+j*l*.30;block(side*.461,.29,zz,.018,.12,l*.18,deep);
          block(side*.474,.30,zz,.013,.060,l*.11,key,undefined,true);
          pipe([side*.452,.08,zz-.04],[side*.452,.39,zz-.04],.016,ivory);
          // bold chevron insignia, integrated into armor not text
          const x=side*.478;face([x,.205,zz-.050],[x,.265,zz],[x,.205,zz+.050],ivory);
        }
        const a=[side*.42,.44,z-l*.37],b=[side*.43,.40,z+l*.27],c=[side*.29,.55,z+l*.38],d=[side*.29,.55,z-l*.30];
        quad(a,b,c,d,blue);pipe(c,d,.014,key,true);
      }
      block(0,.561,z,.32,.036,l*.64,ivory);
      for(let j=0;j<3;j++)block(0,.585,z+(j-1)*l*.21,.24,.021,l*.13,navy);
      block(0,.601,z,.11,.019,l*.61,key,undefined,true);
      for(const side of [-1,1])block(side*.225,.54,z,.067,.045,l*.59,gun);
    }
    // Two large aft vector drives, enclosed by angular housings and
    // visibly luminous field exhausts. They do not look like train wheels.
    for(const side of [-1,1]){
      block(side*.27,.10,-1.67,.28,.24,.23,gun,[0,side*.055,0]);tube(side*.27,.10,-1.775,.118,.12,deep);
      rim(side*.27,.10,-1.835,.108,ivory);rim(side*.27,.10,-1.848,.074,key,'z',true);
      tube(side*.27,.10,-1.852,.055,.024,ice,'z',true);
      block(side*.39,.31,-1.62,.10,.088,.12,blue);block(side*.39,.36,-1.62,.058,.015,.084,key,undefined,true);
    }
  }
  function buildAstra(B){
    // A living timber vessel grown around an ancient resonance engine.
    // Broad green panels and pale gold ribs are part of the hull itself.
    const {block,pipe,tube,rim,loft,mesh,face,quad}=B;
    const key=0xa4e69d,green=0x578862,leaf=0x366d56,deep=0x28483e,jade=0x6bab79,pale=0xd5f8b7,wood=0xa56f47,bark=0x684735,light=0xcfa46d,wood2=0x8c5a3d,ivory=0xe8d9ab,gold=0xdab974,bronze=0xa38347;
    const profile=[[-1.82,.035,-.025,.25],[-1.55,.30,-.18,.25],[-1.18,.46,-.28,.23],[-.62,.51,-.31,.23],[.20,.52,-.31,.23],[.79,.44,-.24,.29],[1.28,.29,-.13,.36],[1.64,.11,-.025,.45],[1.82,.025,.19,.49]];
    loft(profile,[bark,wood2,wood,light,wood,light,wood2,bark]);
    for(const side of [-1,1]){
      for(let j=0;j<profile.length-1;j++){
        const a=profile[j],b=profile[j+1],pt=(r,t)=>{const [z,w,bot,top]=r;return [side*w*(t>.8?.84:1.008),bot+(top-bot)*t,z]};
        for(const t of [.25,.43,.60])pipe(pt(a,t),pt(b,t),.008,bark);
        const p=pt(a,.67),q=pt(b,.67),r=pt(b,.83),u=pt(a,.83);
        quad(p,q,r,u,green);pipe(p,q,.013,gold);pipe(u,r,.012,key,true);
      }
    }
    // Ribs and branch-like swept filigree; actual geometry, no painted
    // rectangular spaceship overlays.
    for(const [z,w,bot,top] of profile.slice(1,-1)){
      const h=top-bot;
      const r=[[-w*.75,top+.018,z],[-w*.99,top-h*.20,z],[-w*.90,bot+h*.25,z],[-w*.53,bot-.005,z],[0,bot-.03,z],[w*.53,bot-.005,z],[w*.90,bot+h*.25,z],[w*.99,top-h*.20,z],[w*.75,top+.018,z]];
      for(let k=0;k<r.length-1;k++)pipe(r[k],r[k+1],.021,k===0||k===7?gold:bronze);
    }
    // Timber deck and long emerald canopy shaped like a seed pod.
    for(const [z,w,l] of [[-1.04,.55,.43],[-.48,.79,.59],[.17,.80,.61],[.77,.60,.43],[1.18,.37,.31]]){
      for(let j=-2;j<=2;j++)block(j*w/5,.259+(z>.8?.05:0),z,w/5-.009,.036,l,j%2?wood:light);
    }
    loft([[-1.10,.10,.26,.39],[-.92,.29,.26,.52],[-.60,.32,.27,.61],[-.27,.25,.26,.53],[-.05,.10,.27,.40]],[deep,wood2,green,jade,leaf,jade,green,wood2]);
    for(const side of [-1,1]){
      const z=[-.92,-.66,-.39,-.16];
      for(let j=0;j<3;j++){
        const a=[side*(j===2?.25:.30),.31,z[j]],b=[side*(j===0?.31:j===1?.29:.16),.32,z[j+1]],c=[b[0],.45,b[2]],d=[a[0],.49,a[2]];
        quad(a,b,c,d,deep);quad([a[0]+side*.012,.345,a[2]+.025],[b[0]+side*.012,.345,b[2]-.025],[c[0]+side*.012,.424,c[2]-.025],[d[0]+side*.012,.457,d[2]+.025],key,true);
        pipe(a,d,.017,gold);pipe(d,c,.014,gold);
      }
      // Green raised deck inlays reinforce the hull's faction color.
      block(side*.275,.57,-.59,.05,.026,.35,green,[0,0,side*.14]);
      // Living circuitry: broad forked veins run along the timber side.
      for(const z0 of [-.81,.21]){
        const x=side*.526;
        const points=[[x,.026,z0-.20],[x,.099,z0-.07],[x,.085,z0+.08],[x,.18,z0+.19]];
        for(let j=0;j<points.length-1;j++)pipe(points[j],points[j+1],.018,key,true);
        pipe(points[1],[x,.19,z0-.14],.011,pale,true);
        mesh(crystal(),key,[x+side*.014,.091,z0+.08],[.032,.056,.052],[0,.38,0],true);
      }
      // Luminous energy-leaf vanes fan rearwards, held by golden branches.
      const P=[side*.24,.33,-.10],A=[side*.45,.44,-.59],C=[side*.59,.51,-1.12],D=[side*.37,.35,-1.51],M=[side*.40,.55,-.91];
      face(P,A,M,green);face(A,C,M,jade);face(C,D,M,leaf);face(D,P,M,deep);
      face(P,[side*.37,.47,-.52],M,key,true);face(M,[side*.52,.50,-1.03],C,key,true);
      pipe(P,M,.021,gold);pipe(M,C,.018,gold);pipe(M,D,.014,bronze);pipe(A,C,.016,ivory);
      for(const end of [[side*.46,.47,-.80],[side*.42,.47,-1.18]])pipe(M,end,.012,key,true);
      // Floating crystal actuator enclosed in curved levitation hoops.
      const x=side*.34,actuatorZ=-.97;
      mesh(crystal(),key,[x,-.20,actuatorZ],[.095,.165,.095],[0,.4,0],true);
      rim(x,-.13,actuatorZ,.123,gold,'y');rim(x,-.25,actuatorZ,.117,key,'y',true);
      pipe([side*.47,.055,actuatorZ+.07],[x,-.105,actuatorZ+.07],.025,gold);
      pipe([side*.47,.055,actuatorZ-.10],[x,-.105,actuatorZ-.10],.025,bronze);
    }
    // A large faceted energy heart and ribbed cage are the ship's
    // sci-fantasy focal point, visible from every heading.
    tube(0,.295,.48,.21,.067,deep,'y');rim(0,.35,.48,.205,gold,'y');rim(0,.38,.48,.163,key,'y',true);
    mesh(crystal(),key,[0,.48,.48],[.136,.186,.136],[0,.37,0],true);
    mesh(crystal(),pale,[0,.54,.48],[.068,.13,.068],[0,.37,0],true);
    for(let j=0;j<6;j++){
      const a=j*TAU/6,rad=.19,P=[Math.cos(a)*rad,.34,.48+Math.sin(a)*rad],Q=[Math.cos(a)*.157,.52,.48+Math.sin(a)*.157],R=[Math.cos(a)*.057,.668,.48+Math.sin(a)*.057];
      pipe(P,Q,.021,gold);pipe(Q,R,.015,gold);
    }
    // Ornamental branching prow and rear field exhaust.
    for(const side of [-1,1]){
      pipe([side*.19,.35,1.23],[side*.15,.47,1.45],.027,bronze);
      pipe([side*.15,.47,1.45],[side*.06,.57,1.70],.022,gold);
      pipe([side*.06,.57,1.70],[0,.60,1.81],.017,gold);
    }
    mesh(crystal(),key,[0,.52,1.68],[.063,.096,.063],[0,.4,0],true);
    tube(0,-.06,-1.49,.13,.15,deep);rim(0,-.06,-1.59,.11,gold);rim(0,-.06,-1.60,.074,key,'z',true);
    tube(0,-.06,-1.612,.049,.018,pale,'z',true);
  }
  function buildComet(B){
    // A crooked, repurposed orbital refinery: large red armor zones,
    // exposed incandescent reactor, asymmetric clamp and mismatched drives.
    const {block,pipe,tube,rim,loft,armor,mesh,face,quad}=B;
    const key=0xe97e70,red=0x9c3e3b,blood=0x682d35,coal=0x27272e,iron=0x46434a,gun=0x5e6062,edge=0xa59889,rust=0xa56347,copper=0xb78058,hot=0xffc371,core=0xff8e66,whitehot=0xffe1a0;
    armor(0,-.045,-.02,.86,.19,3.25,coal,iron);
    for(const side of [-1,1]){
      block(side*.36,-.15,-.01,.16,.14,3.05,coal);
      for(const z of [-1.28,-.70,.67,1.31]){
        block(side*.39,-.155,z,.15,.16,.26,red);
        block(side*.468,-.155,z,.018,.081,.18,key);
        block(side*.39,-.245,z,.12,.036,.15,core,undefined,true);
      }
    }
    // A front command bunker and two giant magnetic salvage mandibles.
    loft([[.52,.43,-.025,.41],[.72,.435,.01,.52],[1.24,.36,.00,.45],[1.52,.25,-.035,.23]],[coal,iron,blood,red,gun,red,blood,iron]);
    block(-.145,.555,.99,.47,.08,.48,red,[0,-.09,.04]);block(-.15,.603,.99,.40,.025,.36,key,[0,-.09,0]);
    for(const side of [-1,1]){
      block(side*.374,.255,1.03,.038,.18,.36,red,[0,side*.06,side*.045]);
      block(side*.405,.272,1.03,.024,.073,.29,key,undefined,true);
      const A=[side*.29,.09,1.29],P=[side*.48,.04,1.55],Q=[side*(side===1?.57:.51),.07,1.70],R=[side*.34,-.02,1.82];
      pipe(A,P,.082,iron);pipe(P,Q,.074,gun);pipe(Q,R,.055,edge);
      pipe([side*.34,.23,1.30],[side*.49,.13,1.60],.045,copper);
      pipe(P,Q,.027,core,true);block(side*.45,.18,1.53,.10,.08,.18,red,[0,side*.31,0]);
      tube(side*.408,.12,1.27,.078,.07,coal,'x');tube(side*.45,.12,1.27,.045,.024,key,'x',true);
    }
    // Suspended furnace with armored containment ribs and hot inner
    // surfaces. Break the box silhouette with a wide spherical-ish core.
    tube(0,.225,.035,.34,.72,coal);tube(0,.225,.04,.302,.67,blood);
    mesh(sphere(),rust,[0,.235,.06],[.32,.34,.36]);
    for(const z of [-.32,-.12,.13,.38]){rim(0,.235,z,.335,iron);rim(0,.235,z+.016,.31,red)}
    for(const side of [-1,1]){
      tube(side*.326,.235,.06,.205,.095,coal,'x');
      rim(side*.38,.235,.06,.179,edge,'x');rim(side*.408,.235,.06,.143,key,'x',true);
      tube(side*.429,.235,.06,.115,.016,core,'x',true);
      tube(side*.442,.235,.06,.064,.012,whitehot,'x',true);
      for(let j=-2;j<=2;j++)block(side*.453,.235+j*.044,.06,.019,.018,.230,coal);
      // Distinct heat radiators carry the key red over a substantial surface.
      block(side*.345,.045,.055,.18,.075,.62,red);
      for(const z of [-.17,-.02,.14,.29]){
        block(side*.429,.065,z,.08,.12,.12,iron,[0,side*.10,side*.18]);
        block(side*.476,.065,z,.014,.072,.088,key);
      }
      pipe([side*.31,.46,-.30],[side*.37,.52,.03],.042,copper);
      pipe([side*.37,.52,.03],[side*.24,.46,.40],.042,rust);
    }
    block(.055,.565,.02,.37,.069,.48,coal,[0,.07,0]);
    for(const z of [-.16,-.035,.09,.22])block(.055,.61,z,.31,.035,.055,red);
    block(.055,.635,.02,.13,.018,.34,key,undefined,true);
    // Rear modules are visibly different heights and shapes; the left
    // salvaged thruster is not a mirrored copy of the right one.
    armor(0,.20,-1.02,.84,.39,1.10,iron,gun);
    block(.18,.43,-1.06,.47,.24,.69,blood,[0,.08,-.08]);
    block(.18,.575,-1.08,.50,.07,.62,red,[0,.08,-.045]);block(.18,.62,-1.08,.39,.019,.49,key,[0,.08,0]);
    block(-.22,.38,-1.14,.37,.21,.59,iron,[0,-.07,.08]);
    tube(-.28,.51,-.81,.104,.27,gun,'y');tube(-.28,.663,-.81,.13,.06,red,'y');rim(-.28,.699,-.81,.085,edge,'y');
    tube(-.28,.708,-.81,.048,.012,core,'y',true);
    tube(.27,.51,-1.37,.08,.18,coal,'y');tube(.27,.616,-1.37,.108,.052,red,'y');tube(.27,.649,-1.37,.056,.014,key,'y',true);
    for(const side of [-1,1]){
      for(const [j,z] of [-1.43,-1.14,-.88,-.55,.60,.87].entries()){
        const col=[red,gun,blood,iron][(j+(side>0?2:0))%4],l=[.23,.19,.18][j%3];
        block(side*.428,.18+(j%2)*.045,z,.082,.22,l,col,[.03*(j%2),.06*(j-3),side*.12]);
        block(side*.477,.25,z,.018,.038,l*.78,j%2?edge:key);
        for(const k of [-1,1])block(side*.481,.15,z+k*l*.32,.015,.027,.025,coal);
      }
      // Mismatched side gravity assemblies, with coarse readable cogs.
      const z=side===1?-1.15:-.71,x=side*.463,y=.10;
      tube(x,y,z,.15,.105,coal,'x');rim(side*.53,y,z,.14,gun,'x');
      for(let j=0;j<8;j++){const a=j*TAU/8;block(side*.53,y+Math.cos(a)*.148,z+Math.sin(a)*.148,.052,.061,.061,j%2?edge:red,[a,0,0]);}
      tube(side*.568,y,z,.072,.025,key,'x',true);tube(side*.584,y,z,.034,.009,core,'x',true);
    }
    // Salvage boom, with a low asymmetric hooked arm and hydraulics.
    const A=[-.17,.38,.41],P=[-.19,.64,.70],Q=[-.49,.45,1.16];
    pipe(A,P,.062,red);pipe(P,Q,.060,gun);pipe([-.12,.48,.53],[-.36,.54,1.01],.034,copper);
    tube(...Q,.075,.12,coal,'x');pipe(Q,[-.56,.25,1.37],.045,edge);pipe(Q,[-.41,.28,1.42],.041,red);
    // Rear field drives: one large circular nozzle, one compact paired
    // nozzle. Red striped exhaust shrouds tie the technology to the faction.
    tube(-.22,.025,-1.66,.171,.24,coal);rim(-.22,.025,-1.79,.155,red);rim(-.22,.025,-1.807,.115,key,'z',true);tube(-.22,.025,-1.818,.071,.020,core,'z',true);
    for(const y of [-.07,.16]){
      tube(.25,y,-1.65,.10,.25,gun);rim(.25,y,-1.785,.091,red);tube(.25,y,-1.799,.059,.02,key,'z',true);
    }
    for(const side of [-1,1])pipe([side*.31,.35,-.73],[side*.40,.45,-1.38],.037,copper);
  }
  function carrierAsset(faction){
    const id=carrierStyles[faction]?faction:'union';
    if(carrierAssets.has(id))return carrierAssets.get(id);
    const B=carrierBuilder();
    ({monarch:buildMonarch,union:buildUnion,astra:buildAstra,black_comet:buildComet})[id](B);
    const asset=B.finish(carrierStyles[id]);carrierAssets.set(id,asset);return asset;
  }
  function shipModel(faction){
    if(externalCarriers.has(faction))return externalCarriers.get(faction).instantiate();
    const asset=carrierAsset(faction),g=new T.Group();g.name=asset.meta.id;g.userData.carrierArt=CARRIER_ART_REV;
    const solid=new T.Mesh(asset.geometry[0],new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false}));
    const glow=new T.Mesh(asset.geometry[1],new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false}));
    solid.userData.ownMaterial=glow.userData.ownMaterial=true;g.add(solid,glow);
    g.userData.glow=glow.material;g.userData.pulse=asset.meta.pulse;
    return g;
  }
  // The ship is a native mesh; the old sprite anchor alone did not guarantee
  // clearance once hull depth and hover height were projected onto the board.
  const carrierBounds=new Map(),carrierPoseCache=new WeakMap();
  const COAST_HULL_GAP=.12,COAST_HULL_SCALE=.86;
  function localShipCorners(faction){
    if(carrierBounds.has(faction))return carrierBounds.get(faction);
    const b=(externalCarriers.get(faction)??carrierAsset(faction)).bounds,corners=[];
    for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z])corners.push(new T.Vector3(x,y,z));
    carrierBounds.set(faction,corners);return corners;
  }
  function convexHull(points){
    const a=points.slice().sort((p,q)=>p.x-q.x||p.y-q.y);
    const cross=(o,p,q)=>(p.x-o.x)*(q.y-o.y)-(p.y-o.y)*(q.x-o.x);
    const half=ps=>{const h=[];for(const p of ps){while(h.length>=2&&cross(h[h.length-2],h[h.length-1],p)<=1e-8)h.pop();h.push(p)}h.pop();return h};
    return half(a).concat(half(a.slice().reverse()));
  }
  // Additional hull inertia on the existing voyage. Ease in and out before
  // computing the projected corners, so picking and clearance follow the bank.
  function carrierTrim(e,side,faction){
    const leg=e.state.voyages?.[side];
    if(!leg||e.reduced||e.state.carrierHP?.[side]<=0)return null;
    const t=(e.time-leg.at)/1.2;
    if(!(t>0&&t<1))return null;
    const dir=Math.sign(leg.delta)||1;
    const arc=(a,b,c)=>smooth((t-a)/(b-a))*(1-smooth((t-b)/(c-b)));
    if(faction==='black_comet'){
      // Punch out early, then counter-bank hard on a short final approach.
      const drive=arc(0,.24,.83),brake=arc(.62,.84,1);
      return {lift:.103*drive-.038*brake,pitch:-.084*drive+.087*brake,roll:dir*(-.12*drive+.057*brake)};
    }
    if(faction==='astra'){
      // A long climbing glide, nose already level before the descent.
      const glide=arc(0,.54,1);
      return {lift:.185*glide,pitch:-.052*arc(0,.28,.63)+.043*arc(.51,.75,.97),roll:-dir*.069*glide};
    }
    if(faction==='monarch'){
      // Rise vertically before turning. Set the heavy hull down in two beats.
      const rise=arc(0,.35,.92),seat=arc(.75,.91,1);
      return {lift:.136*rise-.046*seat,pitch:-.035*rise+.056*arc(.47,.71,.95),roll:-dir*.043*arc(.14,.52,.86)};
    }
    return null;
  }
function keelLoss(faction,t){
  const chord=(a,b)=>{const q=clamp((t-a)/(b-a));return q*q*(3-2*q)};
  const arc=Math.sin(Math.PI*t);
  switch(faction){
    case 'union':return {roll:.17*(chord(.04,.33)-chord(.34,.71)),pitch:-.085*arc,lift:.08*arc};
    case 'astra':return {roll:-.095*arc,pitch:-.165*arc,lift:.152*arc};
    case 'monarch':return {lift:.145*(chord(0,.42)-chord(.46,.63))-.08*(chord(.63,.71)-chord(.75,.88)),pitch:.085*chord(.46,.63)*arc};
    default:return null;
  }
}
function hullImpulse(e,side,p,yaw){
  if(e.reduced||e.preview)return;
  const hit=e.state.hullHits?.[side],dt=e.time-hit?.at;
  if(!hit?.from||!(dt>=0&&dt<.55))return;
  const dx=p.wx-hit.from.x,dz=p.wy-hit.from.y,dist=Math.hypot(dx,dz);
  if(!(dist>.01))return;
  const t=dt/.55;
  const k=Math.sin(t*Math.PI*2.24)*(1-t)**2*(.032+.042*Math.min(1,(hit.amount||0)/75))/dist;
  return {pitch:(dx*Math.sin(yaw)+dz*Math.cos(yaw))*k,roll:(dz*Math.sin(yaw)-dx*Math.cos(yaw))*k};
}
function finaleStrokes(i,s,time,paint){
  if(paint.low||paint.reduced||!paint.particles||!paint.ribbon?.extra||
     (!s.ultimateCues?.length&&s.phase!=='ended'))return;
  const {sin,cos,PI}=Math,point=paint.point;
  const shift=(p,a,r,h=0,w=0)=>{
    const q=p.clone();
    q.x+=cos(a)*r-sin(a)*w;q.z+=sin(a)*r+cos(a)*w;q.y+=h;
    return q;
  };
  const valid=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y);
  const ease=t=>1-(1-t)**3;
  const colors={union:0x8cdeff,black_comet:0xff9149,astra:0x83fabc,monarch:0xffcf61};
  let left=8;
  function trail(path,width,color,power){
    if(!left||!(power>.04))return;
    if(paint.ribbon.extra(path,width,color,power)===false)left=0;
    else left--;
  }
  if(s.phase==='ended'){
    const age=time-s.elapsed;
    if(!(age>=0&&age<1.15))return;
    for(const side of [0,1]){
      if(s.carrierHP?.[side]!==0)continue;
      const p=paint.hull(side);
      if(!p)continue;
      const from=s.hullHits?.[side]?.from;
      const a=valid(from)?Math.atan2(from.y-paint.mid-p.z,from.x-paint.mid-p.x):side*PI;
      // First the struck side, then a travelling rupture on the far side.
      for(let n=0;n<4;n++){
        const t=(age-.07*n)/.87;
        if(!(t>0&&t<1))continue;
        const k=ease(t),c=colors[s.teams[side]]||0xffbd78;
        trail(f=>shift(p,a+n*PI/2+(f-.5)*1.27,.46+k*(1.14+.16*sin(PI*f)),
          .28+.21*sin(t*PI)-.23*k),.064*(1-.6*t),n?c:0xffebbd,.84*sin(t*PI));
      }
    }
    return;
  }
  for(const cue of s.ultimateCues||[]){
    const age=time-cue.at,c=colors[cue.faction];
    if(!left||!valid(cue)||!(age>0&&age<2.8)||!c)continue;
    if(cue.faction==='union'&&cue.tiles?.length===3&&cue.tiles.every(valid)){
      // A three-point formation converges on the selected wing immediately
      // before the existing bomber trails arrive. Never follow a moving unit.
      const t=(age-.12)/1.08;
      if(!(t>0&&t<1))continue;
      const [tip,l,r]=cue.tiles;
      const a=Math.atan2(tip.y-(l.y+r.y)/2,tip.x-(l.x+r.x)/2);
      for(const v of cue.tiles){
        const p=point(v.x,v.y,.12);
        trail(f=>shift(p,a,-(1-ease(t))*(2.6+f)-.34*f,.11+.86*(1-t)+.19*f),
          .061,c,.86*sin(PI*t));
      }
    }else if(cue.faction==='black_comet'){
      // Fold the broken seal into the raider's hold in the wake of the crush.
      const t=(age-.37)/1.03,src=paint.hull(1-cue.side),dest=paint.hull(cue.side);
      if(!(t>0&&t<1)||!src||!dest)continue;
      const a=Math.atan2(dest.z-src.z,dest.x-src.x);
      for(let n=0;n<3;n++){
        const u=(t-.085*n)/.83;
        if(!(u>0&&u<1))continue;
        trail(f=>{
          const v=u-(1-f)*Math.min(.10,u,1-u);
          return shift(src.clone().lerp(dest,v),a,0,.37+sin(PI*v)*(1.32-.25*n),.42*(n-1)*sin(PI*v));
        },.052,n===1?0xffda89:c,.84*sin(u*PI));
      }
    }else if(cue.faction==='astra'&&cue.tiles?.length){
      // Unfurl paired leaves above the actual return dock.
      const t=(age-.48)/.88,dock=paint.hull(1-cue.side);
      if(!(t>0&&t<1)||!dock)continue;
      for(const sign of [-1,1])for(const edge of [-1,1]){
        trail(f=>shift(dock,.71+t*.86,sign*f*.81*ease(t),.26+f*ease(t)*.91+.23*sin(PI*f),
          edge*.19*sin(PI*f)*ease(t)),.046,c,.77*sin(t*PI));
      }
    }else if(cue.faction==='monarch'){
      const t=(age-.39)/.99;
      if(!(t>0&&t<1)||cue.caster==null)continue;
      const u=s.captains?.find(v=>v.live&&v.side===cue.side&&v.deployment===cue.caster);
      const row=u&&i.actorsByUnit?.get(u);
      if(!row?.g?.visible||row.exit)continue;
      for(let n=0;n<4;n++){
        trail(f=>shift(row.g.position,(n+f)*PI/2+ease(t)*.85,.28+.14*t+.09*sin(f*PI),
          .93+.22*ease(t)+.21*(1-Math.abs(2*f-1))),.048,c,.91*sin(t*PI));
      }
    }
  }
}
function fieldRatio(i,scene,ratio,now,target,playing){
  if(i.current!==scene||!i.pacing||i.pacing.base!==ratio){
    i.pacing={base:ratio,step:0,slow:0,fast:0};
  }
  const p=i.pacing,span=now-p.last;
  p.last=playing?now:undefined;
  if(!playing||!(span>0&&span<500)||p.target!==target){
    p.slow=p.fast=0;p.target=target;
  }else{
    const budget=1000/target;
    // A sustained GPU stall used to be filtered out as a resume gap.
    // Never accelerate the simulation or change the tactical overlay.
    const debt=span>Math.max(100,budget*3)?3:span>budget*1.45?1:-2;
    p.slow=Math.max(0,p.slow+debt);
    p.fast=Math.max(0,p.fast+(span<budget*1.16?1:-6));
    if(p.slow>=30||p.fast>=180){
      p.step=Math.max(0,Math.min(2,p.step+(p.slow>=30?1:-1)));
      p.slow=p.fast=0;
    }
  }
  return ratio<=1?ratio:Math.max(1,ratio*[1,.87,.75][p.step]);
}
  function carrierVisual(e,side,p){
    if(!T||e.preview||(!e.master&&!externalCarriers.has(e.state.teams[side])))return p;
    let cached=carrierPoseCache.get(e);if(!cached){cached=[];carrierPoseCache.set(e,cached)}
    if(cached[side])return cached[side];
    const faction=e.state.teams[side],base=e.plane(p.wx,p.wy),delta=unprojectDelta(e,p.x-base.x,0);
    const radialX=p.wx-fieldMid(e),radialZ=p.wy-fieldMid(e),len=Math.hypot(radialX,radialZ)||1;
    const nx=radialX/len,nz=radialZ/len;
    const sink=e.state.carrierHP?.[side]<=0?clamp((e.time-e.state.elapsed)/1.15):0;
    const flight=faction==='union'&&externalCarriers.has(faction)&&unionFlight?unionFlight(e,side,p):null;
    const trim=flight||carrierTrim(e,side,faction);
    const keel=sink&&!e.reduced?keelLoss(faction,sink):null;
    const bob=e.reduced?0:Math.sin(e.time*(flight?1.45:1.7)+side)*(flight?.phase==='docked'?.024:.035);
    const originalY=(base.y-p.y)/e.scale/HEIGHT+.12;
    // Less excessive hover on the coastal stage, but retain transit lift.
    const y=Math.max(.24,originalY-.12)+(p.lift||0)/HEIGHT+bob-sink*.48+(trim?.lift||0)+(keel?.lift||0);
    let x=radialX+delta.x,z=radialZ+delta.y;
    const yaw=Math.atan2(radialX,radialZ)+Math.PI/2,kick=hullImpulse(e,side,p,yaw);
    const rotation=[sink*.22+(trim?.pitch||0)+(keel?.pitch||0)+(kick?.pitch||0),yaw,
      (p.roll||0)+(trim?.roll||0)+(keel?.roll||0)+(kick?.roll||0)],euler=new T.Euler(...rotation);
    // Scale the entire GLB hull and its attached effects together. Projection,
    // grid clearance and picking must use the same scale as the rendered ship.
    const scale=COAST_HULL_SCALE*(faction==='black_comet'&&externalCarriers.has(faction)?(1.2/COAST_HULL_SCALE):1);
    const corners=localShipCorners(faction).map(v=>v.clone().multiplyScalar(scale).applyEuler(euler));
    // Convert the projection of the *entire* bounding volume onto the exact
    // board datum, using the same inverse projection as tactical picking.
    const footprint=(x,z)=>corners.map(v=>{
      const ground=unprojectDelta(e,0,-(y+v.y)*HEIGHT*e.scale);
      return {x:x+v.x+ground.x,z:z+v.z+ground.y};
    });
    let points=footprint(x,z);
    const ax=Math.sign(nx),az=Math.sign(nz),minX=Math.min(...points.map(v=>v.x*ax)),minZ=Math.min(...points.map(v=>v.z*az));
    // A square has two possible outward separating axes in each quadrant.
    // Pick the smallest radial translation that clears either one; this
    // remains continuous around a corner and requires no camera movement.
    const dx=Math.abs(nx)>.001?Math.max(0,(fieldSpan(e)/2+COAST_HULL_GAP-minX)/Math.abs(nx)):Infinity;
    const dz=Math.abs(nz)>.001?Math.max(0,(fieldSpan(e)/2+COAST_HULL_GAP-minZ)/Math.abs(nz)):Infinity;
    const push=Math.min(dx,dz);x+=nx*push;z+=nz*push;points=footprint(x,z);
    const clearance=Math.max(Math.min(...points.map(v=>v.x*ax))-fieldSpan(e)/2,Math.min(...points.map(v=>v.z*az))-fieldSpan(e)/2);
    const screen=corners.map(v=>{const q=e.plane(x+v.x+fieldMid(e),z+v.z+fieldMid(e));return {x:q.x,y:q.y-(y+v.y)*HEIGHT*e.scale}});
    const hull=convexHull(screen),anchor=e.plane(x+fieldMid(e),z+fieldMid(e));
    const pose={...p,logicalWx:p.wx,logicalWy:p.wy,wx:x+fieldMid(e),wy:z+fieldMid(e),x:anchor.x,y:anchor.y-y*HEIGHT*e.scale,
      visual:{x,y,z,scale,rotation,hull,clearance,push,footprint:points,side,faction,flight}};
    cached[side]=pose;return pose;
  }
  function carrierHit(p,x,y){
    const h=p?.visual?.hull;if(!h||h.length<3)return false;
    let positive=false,negative=false;
    for(let j=0;j<h.length;j++){const a=h[j],b=h[(j+1)%h.length],c=(b.x-a.x)*(y-a.y)-(b.y-a.y)*(x-a.x);if(c>1e-6)positive=true;if(c< -1e-6)negative=true;if(positive&&negative)return false}
    return true;
  }
  function ships(i,e,current,time,showcase){
    if(e.preview)return;
    for(let side=0;side<2;side++){
      const faction=current.teams[side];let row=i.ships[side];
      if(!row||row.faction!==faction){if(row)freeObject(row.g);const g=shipModel(faction);i.actors.add(g);row=i.ships[side]={g,faction,size:(externalCarriers.get(faction)??carrierAsset(faction)).bounds.getSize(new T.Vector3())};lighting.fitRunningLights(T,row)}
      const p=TerritosWorld.pose(e,side);row.visual=p.visual||null;row.thrust=p.thrust||0;
      row.unload=-Infinity;
      for(const u of current.troops||[])if(u.side===side&&u.unloadedAt>row.unload)row.unload=u.unloadedAt;
      const pulse=e.reduced?.92:faction==='black_comet'?.85+.12*Math.sin(time*row.g.userData.pulse+side)+.03*Math.sin(time*12.8):.91+.09*Math.sin(time*row.g.userData.pulse+side);
      if(row.g.userData.glow)row.g.userData.glow.color.setScalar(clamp(pulse+.08*(p.thrust||0),.7,1));
      if(p.visual){const v=p.visual;row.g.position.set(v.x,v.y,v.z);row.g.rotation.set(...v.rotation);row.g.scale.setScalar(v.scale);continue}
      row.g.scale.setScalar(1);const base=e.plane(p.wx,p.wy);
      const offset=unprojectDelta(e,p.x-base.x,0),sink=!showcase&&current.carrierHP?.[side]<=0?clamp((time-current.elapsed)/1.15):0;
      row.g.position.set(p.wx-fieldMid(e)+offset.x,(base.y-p.y)/e.scale/HEIGHT+(p.lift||0)/HEIGHT+.12+(e.reduced?0:Math.sin(time*1.7+side)*.035)-sink*.48,p.wy-fieldMid(e)+offset.y);
      row.g.rotation.set(sink*.22,Math.atan2(p.wx-fieldMid(e),p.wy-fieldMid(e))+Math.PI/2,p.roll||0);
    }
  }

  function buildMonarch(B){
  const silver=0xc7cbd0,shade=0x737e89,gold=0xb29259,amber=0xffc05c,slate=0x293549;
  B.loft([[-1.74,.32,-.13,.08],[-1.50,.46,-.22,.22],[-.50,.5,-.25,.25],[.85,.37,-.19,.19],[1.6,.15,-.1,.13],[1.84,.03,.01,.05]],
    [slate,shade,silver,gold,silver,gold,silver,shade]);
  B.loft([[-1.1,.12,.17,.27],[-.74,.30,.2,.39],[-.38,.26,.2,.38],[.5,.12,.2,.28],[1.4,.02,.08,.13]],[slate,shade,slate,gold,silver,gold,slate,shade]);
  // Three castellated vanes and twin propulsion rails.
  for(const k of [-1,0,1]){
    const x=.23*k,h=k?.34:.46;
    B.block(x,.26+h/2,-.85,.14,h,.31,silver,[-.18,0,0]);
    B.block(x,.26+h,-.88,.15,.04,.33,gold);
    B.block(x,.18+h,-.70,.085,.085,.035,amber,undefined,true);
    B.tube(x,0,-1.69,.099,.18,slate);
    B.rim(x,0,-1.79,.091,gold);
    B.tube(x,0,-1.80,.068,.02,amber,'z',true);
  }
  for(const s of [-1,1]){
    B.pipe([s*.36,.14,.37],[s*.09,.10,1.58],.028,gold);
    B.block(s*.48,-.026,-.61,.20,.25,1.98,slate);
    B.tube(s*.49,-.02,-1.49,.143,.37,shade);
    B.rim(s*.49,-.02,-1.69,.12,gold);
    B.tube(s*.49,-.02,-1.7,.089,.02,amber,'z',true);
    for(let j=0;j<6;j++){
      const z=-1.3+j*.29;
      B.block(.49*s,.088,z,.202,.12,.25,silver,[0,0,-.40*s]);
      B.block(.59*s,.012,z,.026,.032,.19,amber,undefined,true);
    }
    B.pipe([s*.31,.25,-.81],[s*.56,.12,-1.19],.032,gold);
  }
  B.rim(0,.307,.14,.144,gold,'y');
  B.tube(0,.303,.14,.101,.03,amber,'y',true);
}
  function royalPiece(u){
  const g=new T.Group(),body=new T.Group(),cargo=new T.Group(),outline=new T.Group();
  const id=u.id||'T-monarch',elite=!!u.id,edge=u.side?0xff9677:0x87e2fa;
  g.add(body);body.add(cargo,outline);
  function part(parent,geo,color,x,y,z){
    const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({color,roughness:.66}));
    Object.assign(mesh.userData,{ownGeometry:true,ownMaterial:true});
    parent.add(mesh);mesh.position.set(x,y,z);return mesh;
  }
  const row={g,body,cargo,outline,monarch:true,scale:1};
  g.userData.unitArt={id,faction:'monarch',signature:'royal-piece-'+id,revision:'1.400'};
  if(elite){
    part(body,new T.CylinderGeometry(.24,.28,.065,12),0x273549,0,.038,0);
    part(body,new T.CylinderGeometry(.246,.246,.018,12),edge,0,.073,0);
    const canvas=document.createElement('canvas');canvas.width=256;canvas.height=300;
    const ctx=canvas.getContext('2d'),img=new Image(),texture=new T.CanvasTexture(canvas);
    texture.colorSpace=T.SRGBColorSpace;row.texture=texture;
    const panel=part(body,new T.PlaneGeometry(.62,.73),0xffffff,0,.50,0);
    panel.material.dispose();
    panel.material=new T.MeshBasicMaterial({map:texture,alphaTest:.4,side:T.DoubleSide});
    row.panel=panel;
    const paint=()=>{
      ctx.clearRect(0,0,256,300);
      ctx.save();ctx.beginPath();ctx.moveTo(128,4);ctx.lineTo(248,39);ctx.lineTo(248,214);
      ctx.lineTo(128,296);ctx.lineTo(8,214);ctx.lineTo(8,39);ctx.closePath();ctx.clip();
      ctx.fillStyle='#172539';ctx.fillRect(0,0,256,300);
      if(img.naturalWidth)ctx.drawImage(img,0,0,256,384);
      ctx.fillStyle='#152337';ctx.fillRect(0,199,256,110);
      ctx.lineWidth=19;ctx.strokeStyle=u.side?'#ff9575':'#9adff4';ctx.stroke();
      ctx.textAlign='center';ctx.fillStyle='#ffe2a3';ctx.font='bold 51px sans-serif';ctx.fillText(id,128,248);
      ctx.restore();texture.needsUpdate=true;
    };
    paint();img.onload=paint;img.src=PortraitArt.url(id);
    texture.addEventListener('dispose',()=>{img.onload=null});
  }else{
    makeSquire(T,row,u.side);
  }
  return row;
}
  function animateRoyal(i,row,u,time,exit,p,reduced){
  if(row.squire)poseSquire(row,u,p,time,reduced,exit);
  if(row.panel)row.panel.quaternion.copy(row.g.quaternion).invert().multiply(i.camera.quaternion);
  if(exit)row.body.scale.setScalar(1-clamp((time-exit.at)/(exit.name==='death'?.75:.55)));
}
  function royalSignals(i,current,point){
  for(const u of current.captains||[]){
    if(!u.live||u.inheritedAt!==current.round||!u.inheritedSpeed)continue;
    pulse(i,point(u.x,u.y,.094),0xffd27a,.31,.64);
    if(u.inheritedSpeed>10)pulse(i,point(u.x,u.y,.09),0xffd27a,.39,.5);
  }
}
  function actorModel(u,faction){
    if(faction==='monarch'&&!unitArt.hasModel?.(u.id))return royalPiece(u);
    return unitArt.instantiate(u.id||('T-'+faction),u.side||0);
  }
// Composite field equipment. Reuse the renderer's vertex-color batcher so
// bolts, treads, vents and the breech of each weapon cost no extra draws.
const PlatoonGear=(()=>{
  const cache=new Map(),seals=new Map();
  const livery={
    union:[0x315da6,0xf2eee1,0x59cce9],
    black_comet:[0x9d3929,0xf9ac30,0xe97e70],
    astra:[0x407b46,0xe5c789,0xa4e69d],
    monarch:[0xe0e1e3,0x8565db,0xe3cea0]
  };
  function stamp(faction){
    if(seals.has(faction))return seals.get(faction);
    const cv=document.createElement('canvas');cv.width=cv.height=96;
    const c=cv.getContext('2d'),seal=globalThis.CoriumHouseSeal?.(faction);
    if(!seal)return null;
    c.scale(1.5,1.5);
    const plaque=new Path2D('M1 1H63V41L32 63 1 41Z');
    c.fillStyle='#101e2c';c.fill(plaque);
    c.strokeStyle=FactionRegistry.get(faction).color;c.lineWidth=2.35;c.stroke(plaque);
    c.translate(6.4,4.2);c.scale(.8,.8);
    c.fillStyle=FactionRegistry.get(faction).color;c.fill(new Path2D(seal),'evenodd');
    const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;
    const ink=new T.MeshBasicMaterial({map,alphaTest:.43,toneMapped:false});
    seals.set(faction,ink);return ink;
  }
  function build(faction,tier,role,section){
    const key=[faction,tier,role,section].join('/');
    if(cache.has(key))return cache.get(key).clone();
    const b=carrierBuilder(),[shell,trim,light]=livery[faction],black=0x172332,steel=0x8391a1;
    const {armor,block,pipe,tube,face}=b;
    const pirate=faction==='black_comet',grove=faction==='astra',knight=faction==='monarch';
    const rail=grove?0x754629:knight?0x46507d:black,accent=knight?0xe5ba56:trim;
    const gem=(x,y,z,r,c)=>b.mesh(crystal(),c,[x,y,z],[r,.14,r],[0,0,0]);
    const g=new T.Group();g.name='Kit '+key;
    if(section==='body'){
      // Small kit for offline play. These bodies never depend on a different
      // house's vehicle or palette. Feet at 0, crowns near 1, facing +Z.
      const medium=tier===2,large=tier===3;
      const stone=(x,y,z,w,h,d,c,roll=0)=>b.mesh(rock(),c,[x,y,z],[w,h,d],[0,0,roll]);
      const tooth=(x,y,z,w,h,d,c,roll=0)=>b.mesh(crystal(),c,[x,y,z],[w,h,d],[0,0,roll]);
      if(grove){
        // A fleet hare, a stag and a woolly mastodon. Their moving paws
        // and muzzles use a quadruped layout, even for the largest mount.
        const fur=large?0x704125:medium?0x975c2e:0xbe8558;
        const hips=large?.295:medium?.138:.184,spine=medium?.499:.391;
        stone(0,spine,-.042,hips*1.42,large?.336:.213,.415,fur);
        stone(0,spine+.12,-.083,hips*1.369,.17,.326,shell);
        const crown=medium?.697:.572;
        pipe([0,spine,.12],[0,crown,.248],large?.21:.114,fur);
        stone(0,crown,.285,large?.265:.169,large?.273:.153,.166,fur);
        stone(0,crown-.066,.392,.122,.097,.126,trim);
        for(const s of [-1,1]){
          stone(.082*s,crown+.03,.41,.033,.033,.034,black);
          for(const z of [-1,1]){
            const knee=[s*hips,.189,z*.252];
            pipe([s*hips,spine,z*.202],knee,large?.111:medium?.041:.062,fur);
            pipe(knee,[s*hips,.066,z*.223],large?.094:.035,fur);
            stone(s*hips,.053,z*.228,large?.109:.063,.06,.11,rail);
          }
          if(large){
            stone(s*.229,.626,.16,.157,.214,.081,fur,s*.24);
            pipe([s*.097,.488,.324],[s*.174,.297,.476],.054,trim);
            tooth(s*.194,.371,.529,.049,.16,.059,trim,-s*.26);
          }else if(medium){
            pipe([s*.081,crown+.064,.241],[s*.258,.948,.157],.027,trim);
            for(let j=0;j<3;j++)pipe([s*(.13+j*.045),.799+.054*j,.213],[s*(.124+j*.05),.88+.054*j,.245],.015,trim);
            tooth(.17*s,crown,.252,.036,.115,.058,shell,-.96*s);
          }else{
            stone(.107*s,.773,.231,.063,.215,.074,fur,-.212*s);
            stone(.107*s,.783,.267,.035,.158,.05,trim,-.212*s);
            stone(.127*s,.289,-.284,.149,.217,.16,fur);
          }
        }
        if(large)pipe([0,.477,.415],[0,.157,.477],.083,fur);
        else if(!medium)stone(0,.48,-.422,.111,.123,.137,trim);
      }else if(knight){
        const gold=0xe8b857;
        if(!large&&!medium){
          // Polished porcelain helper, central lens, two tool arms and aerial.
          b.mesh(sphere(),shell,[0,.434,0],[.351,.36,.361]);
          b.mesh(sphere(),rail,[0,.474,.175],[.316,.179,.227]);
          b.rim(0,.486,.391,.084,gold);tube(0,.486,.39,.061,.047,light);
          tube(0,.16,0,.186,.119,gold,'y');
          tube(0,.108,0,.116,.094,trim,'y');
          pipe([0,.692,0],[.046,.922,-.047],.021,rail);
          stone(.046,.926,-.047,.059,.059,.059,gold);
          for(const s of [-1,1]){
            tube(.325*s,.443,0,.126,.122,gold,'x');
            pipe([.35*s,.379,0],[.404*s,.224,.071],.042,rail);
            stone(.397*s,.22,.101,.085,.099,.091,shell);
          }
        }else{
          // Brass siege engine. A wheeled undercarriage supports a real
          // counterweight arm, a battlement or a torsion bow.
          const tower=role==='guard'||role==='support',thrower=role==='fire'||role==='mining';
          const x=large?.348:.267;
          armor(0,.191,0,x*1.77,.187,.786,rail,gold);
          for(const s of [-1,1])for(const z of [-1,1]){
            tube(s*x,.144,z*.284,.15,.119,rail,'x');
            b.rim(s*(x+.067),.144,z*.284,.125,gold,'x');
            tube(s*(x+.067),.144,z*.284,.054,.04,shell,'x');
          }
          if(tower){
            const top=large?1.011:.647;
            for(const s of [-1,1])for(const z of [-1,1]){
              pipe([s*.171,.259,z*.246],[s*.158,top,z*.209],.041,gold);
              block(s*.156,top+.106,z*.195,.128,.188,.126,shell);
            }
            armor(0,top*.645,0,.323,top*.628,.416,shell,rail);
            armor(0,top,0,.496,.119,.564,shell,gold);
            block(0,top-.113,.225,.217,.047,.047,trim);
          }else if(thrower){
            for(const s of [-1,1])for(const z of [-1,1])
              pipe([s*.132,.247,z*.298],[s*.121,.608,0],.045,gold);
            tube(0,.608,0,.069,.411,rail,'x');
            pipe([0,.359,.202],[0,.964,-.264],.053,shell);
            stone(0,.353,.217,.148,.115,.127,rail);stone(0,.964,-.264,.124,.101,.118,gold);
          }else{
            tube(0,.39,0,.143,.273,gold,'y');
            block(0,.558,0,.111,.116,.832,shell);
            for(const s of [-1,1]){
              pipe([0,.52,.251],[s*.369,.52,.121],.048,gold);
              pipe([s*.369,.52,.121],[0,.54,-.302],.014,trim);
            }
            tooth(0,.598,.428,.083,.08,.127,trim);
          }
        }
      }else if(pirate&&!large&&!medium){
        // Patchwork shirt, weathered boots, rolled trousers, rough wooden lid.
        const skin=0xb67959;
        stone(0,.535,0,.179,.215,.119,0x814734,-.109);
        stone(0,.805,.036,.126,.145,.129,skin);
        stone(0,.895,.019,.14,.079,.145,shell,-.142);
        block(0,.794,.146,.136,.027,.017,rail);
        tooth(-.164,.766,-.008,.047,.126,.04,shell,-.412);
        pipe([-.128,.658,.104],[.156,.391,.111],.024,rail);
        for(const s of [-1,1]){
          pipe([s*.144,.617,0],[s*.217,.418,s*.062+.104],.052,skin);
          pipe([s*.086,.379,0],[s*.121,.191,s*.075],.066,0x503329);
          pipe([s*.12,.184,s*.075],[s*.126,.06,s*.057],.048,skin);
          stone(s*.121,.049,s*.063+.032,.073,.051,.092,rail);
        }
        if(role==='guard')for(const j of [-1,0,1])
          block(j*.128,.452,.238,.117,.367+j*.062,.047,j?0x70442a:shell,[.08,.028,j*.092]);
      }else if(pirate){
        // Improvised boiler, exposed cylinders, odd wheel sizes and a bent stack.
        const bronze=0xc0853a;
        block(0,.19,.018,.486,.104,.831,0x6f3921);
        tube(-.047,.35,-.047,.188,.615,0x57402e);
        for(const z of [-.29,.079,.219])tube(-.047,.354,z,.197,.032,bronze);
        tube(-.047,.348,.266,.156,.041,rail);
        for(const s of [-1,1]){
          for(const z of [-1,1]){
            const r=z<0?.197:.121;
            tube(s*.302,r,z*.274,r,.137,rail,'x');
            b.rim(s*.381,r,z*.274,r*.73,bronze,'x');
            tube(s*.38,r,z*.274,r*.294,.061,steel,'x');
          }
          pipe([s*.22,.29,-.243],[s*.274,.296,.176],.056,steel);
        }
        pipe([.148,.307,-.228],[.177,.621,-.25],.069,rail);
        tube(.182,.624,-.252,.085,.061,bronze,'y');
        tube(-.081,.576,-.163,.067,.148,shell,'y');
        if(large){
          pipe([-.212,.273,-.074],[-.258,.778,-.23],.081,rail);
          tube(-.257,.789,-.227,.093,.065,bronze,'y');
          for(const s of [-1,1])pipe([s*.208,.37,-.072],[s*.193,.694,-.106],.026,steel);
          block(0,.687,-.106,.469,.028,.299,shell,[.08,0,-.132]);
        }
        if(role==='guard')for(let k=-3;k<=3;k++)tooth(k*.089,.194,.374,.054,.197,.076,k%2?trim:steel);
      }else if(large){
          armor(0,.236,-.019,.68,.313,.785,shell,rail);
          armor(0,.411,-.062,.56,.135,.513,rail,steel);
          armor(0,.509,-.02,.471,.171,.36,shell,trim);
          for(const s of [-1,1]){
            block(s*.362,.128,0,.197,.252,.837,black);
            for(let k=-2;k<=2;k++)tube(.397*s,.124,k*.156,.081,.164,steel,'x');
            block(s*.364,.254,0,.18,.106,.824,shell);
            block(s*.359,.286,.402,.113,.067,.063,light);
            block(s*.324,.315,.096,.048,.015,.431,trim);
          }
      }else{
        armor(0,.553,0,medium?.444:.322,medium?.414:.297,.297,shell,rail);
        const hood=medium?.843:.88;
          armor(0,hood,.023,medium?.31:.264,.221,.237,shell,trim);
          block(0,hood,.132,.223,.077,.041,rail);
          block(0,hood,.149,.181,.044,.021,0xffb859);
          pipe([-.159,.541,-.172],[-.167,.998,-.177],.015,steel);
        for(const s of [-1,1]){
          const hip=s*(medium?.141:.093),shoulder=s*(medium?.287:.212);
          const z=0;
          pipe([hip,.406,0],[hip,.119,z],medium?.084:.058,rail);
          block(hip,.169,z,medium?.151:.119,.219,.139,shell);
          block(hip,.051,z+.025,.143,.102,.225,black);
          stone(shoulder,.656,0,.114,.141,.167,shell);
          pipe([shoulder,.606,0],[shoulder,.422,.134],medium?.081:.054,rail);
          block(shoulder,.677,.129,.125,.041,.039,trim);
          if(medium&&role==='guard'){
            block(shoulder,.472,.185,.224,.536,.129,shell,[0,-s*.23,0]);
            block(shoulder,.439,.246,.068,.416,.028,trim);
          }
        }
      }
    }else if(section==='device'){
      if(role==='guard'){
        const width=tier===3?.759:.521;
        armor(0,0,.028,width,.681,.119,rail,steel);
        armor(0,0,.081,width-.06,.603,.048,shell,accent);
        for(const s of [-1,1]){
          block(s*(width/2-.067),0,.109,.029,.524,.02,accent);
          block(s*(width/2-.069),s*.279,.084,.117,.085,.073,steel);
        }
        block(0,.146,.119,.253,.038,.021,light);
      }else if(role==='rush'){
        for(const s of [-1,1]){
          tube(s*.172,-.016,.134,.075,.232,rail);
          tube(s*.172,-.016,.239,.088,.083,shell);
          const a=[s*.119,.031,.264],b=[s*.232,.027,.248],c=[s*.19,.119,.478],d=[s*.176,-.103,.264];
          face(a,b,c,trim);face(c,b,d,steel);face(d,a,c,light);face(a,d,b,steel);
        }
      }else if(role==='control'){
        tube(0,0,.123,.117,.241,rail);
        for(const s of [-1,1]){
          block(.109*s,0,.18,.076,.14,.297,shell);
          block(.101*s,0,.325,.044,.073,.081,light);
        }
        for(const z of [.175,.232])tube(0,0,z,.14,.025,trim);
      }else if(role==='support'){
        armor(0,.011,.053,.347,.274,.213,shell,rail);
        block(0,.016,.174,.19,.065,.028,0xdfffc6);
        block(0,.016,.177,.064,.191,.027,0xdfffc6);
        for(const s of [-1,1]){
          tube(s*.178,.147,0,.042,.32,steel,'y');
          tube(s*.178,.306,0,.046,.089,light,'y');
        }
      }else if(role==='mining'){
        tube(0,0,.072,.073,.177,rail);
        for(let j=0;j<4;j++)tube(0,0,.164+.041*j,.108-.022*j,.054,j%2?trim:steel);
        for(const s of [-1,1])pipe([s*.107,0,.05],[s*.097,.079,.247],.023,rail);
      }else{
        const rifle=role==='sniper';
        armor(0,0,.045,rifle?.136:.215,.149,.228,shell,rail);
        tube(0,.008,.221,rifle?.031:.051,rifle?.457:.26,rail);
        tube(0,.008,rifle?.41:.34,rifle?.047:.072,.078,steel);
        if(rifle){
          tube(0,.101,.061,.039,.176,rail);
          tube(0,.101,.152,.025,.031,light);
        }else for(const s of [-1,1])tube(s*.081,0,.222,.027,.207,accent);
      }
    }
    const data=b.finish({attachment:true});
    const geometry=data.geometry[0];data.geometry[1].dispose();
    geometry.computeVertexNormals();
    const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.62,metalness:.17,side:T.DoubleSide});
    g.add(new T.Mesh(geometry,material));
    cache.set(key,g);return g.clone();
  }
  function sign(faction,size){
    const ink=stamp(faction);if(!ink)return null;
    const plate=new T.Mesh(geom('unit:crest',()=>new T.PlaneGeometry(1,1)),ink);
    plate.name='Regimental seal';plate.scale.setScalar(size);
    return plate;
  }
  function dispose(){
    for(const g of cache.values())for(const part of g.children){part.geometry.dispose();part.material.dispose()}
    for(const m of seals.values()){m.map.dispose();m.dispose()}
    cache.clear();seals.clear();
  }
  return {build,sign,dispose};
})();

// Soft bind for unrigged GLBs. Coordinates and pivots are in the member's
// normalized, foot-centred space. Mesh data are shared between deployments,
// while every pose and every skeleton has an independent transform palette.
const FieldRig=(()=>{
  const gate=(a,b,v)=>smooth((v-a)/(b-a));
  function bind(model,faction,tier,role){
    const H=model.height,W=model.width,D=model.depth;
    const hull=model.tracked,wing=model.locomotion==='hover',beast=model.locomotion==='beast';
    const shape=model.pivot,nodes=[],old=new Set();

    shape.updateMatrixWorld(true);
    shape.traverse(o=>{
      if(o.isMesh)nodes.push(o);
    });
    if(!nodes.length)throw Error('Empty squad asset');
    const badge={joint:0,position:new T.Vector3(),score:-Infinity};
    const band=hull?.458:beast?.477:wing?.304:.601;
    const attachments=[];
    const points=[[0,0,0],[0,.49,0],[0,.797,.03]];
    for(const side of [-1,1]){
      points.push([side*.215,beast?.373:.443,beast?-.235:.017]);
      points.push([side*.289,beast?.388:.695,beast?.235:.004]);
    }
    for(const o of nodes){
      const geo=o.geometry.clone().applyMatrix4(o.matrixWorld),p=geo.attributes.position;
      const indices=new Uint8Array(p.count*4),weights=new Float32Array(p.count*4);
      for(let j=0;j<p.count;j++){
        const x=p.getX(j)/W,y=p.getY(j)/H,z=p.getZ(j)/D;
        const k=j*4,i=x<0?3:5,edge=gate(.07,.265,Math.abs(x));
        const high=gate(.40,.66,y),low=1-gate(.23,.493,y);
        let leg=0,arm=0,head=0,torso=0;
        if(hull){
          // Wheels, axles and track beds stay rigid under suspension.
          torso=gate(.54,.861,y);
        }else if(wing){
          arm=gate(.24,.45,Math.abs(x));
          torso=(1-arm)*high;
        }else if(beast){
          const pad=(1-gate(.198,.425,y))*gate(.025,.159,Math.abs(x));
          arm=pad*gate(-.108,.108,z);leg=pad-arm;
          head=(1-pad)*gate(.081,.331,z)*gate(.36,.71,y);
          torso=(1-pad-head)*gate(.238,.557,y);
        }else{
          const limb=role==='guard'?gate(.182,.33,Math.abs(x)):edge;
          arm=limb*gate(.17,.442,y)*(1-gate(.765,.941,y));
          leg=(1-arm)*low*gate(.004,.117,Math.abs(x));
          head=(1-arm-leg)*gate(.739,.886,y);
          torso=(1-arm-leg-head)*high;
        }
        // At most four influences after combining the two central groups.
        // Preserve the rigid front armour on tracked vehicles.
        const pairs=[[i,leg],[i+1,arm],[2,head],[1,torso],[0,Math.max(0,1-leg-arm-head-torso)]];
        let total=0,count=0;
        for(const [bone,w] of pairs)if(w>.00001&&count<4){
          indices[k+count]=bone;weights[k+count]=w;total+=w;count++;
        }
        for(let l=0;l<count;l++)weights[k+l]/=total;
        // Place the house seal on the actual breastplate. A long muzzle or
        // a flanking blade must not move the insignia into empty space.
        const score=z-5.6*Math.max(0,Math.abs(x)-.081)-4.1*Math.max(0,Math.abs(y-band)-.064);
        if(score>badge.score){
          badge.score=score;badge.position.set(0,band*H,p.getZ(j)+.009);
          let best=0;
          for(let l=1;l<count;l++)if(weights[k+l]>weights[k+best])best=l;
          badge.joint=indices[k+best];
        }
      }
      geo.setAttribute('skinIndex',new T.Uint8BufferAttribute(indices,4));
      geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
      for(const m of Array.isArray(o.material)?o.material:[o.material])if(m.map?.isTexture){
        m.map.anisotropy=Math.max(4,m.map.anisotropy);
      }
      attachments.push({geo,mat:o.material});old.add(o.geometry);
    }
    if(!model.fieldKit)for(const g of old)g.dispose();
    model.bind={attachments,badge,points:points.map(([x,y,z])=>new T.Vector3(x*W,y*H,z*D)),beast,wing,hull};
    // Retain only the geometry used for rendering and later disposal.
    model.pivot=new T.Group();
    for(const a of attachments)model.pivot.add(new T.Mesh(a.geo,a.mat));
  }
  function create(model,n){
    const {points,attachments}=model.bind;
    const root=new T.Group(),joints=points.map((p,i)=>{
      const joint=new T.Bone();joint.name='Field hinge '+i;joint.position.copy(p);root.add(joint);return joint;
    });
    root.updateMatrixWorld(true);
    const skeleton=new T.Skeleton(joints);skeleton.calculateInverses();n.skeleton=skeleton;
    for(const a of attachments){
      const mesh=new T.SkinnedMesh(a.geo,a.mat);
      mesh.bind(skeleton,new T.Matrix4());
      mesh.frustumCulled=false;mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);
    }
    return root;
  }
  function sample(n,t,step,air,look,fire,side,work,hit,guard,weld,die,aim,weight){
    const {points,beast,wing,hull}=n.model.bind;
    const joints=n.skeleton.bones,h=n.h;
    const settle=guard?.117:0;
    const service=weld*(.65+.35*Math.sin(t*9));
    for(let k=1;k<7;k++){joints[k].position.copy(points[k]);joints[k].rotation.set(0,0,0)}
    if(hull){
      joints[1].rotation.y=look*.49+fire*side*.085;
      joints[1].rotation.x=-.053*fire+.08*hit+.134*work-.055*aim+.071*service;
      joints[1].position.z-=.039*h*fire;
      return;
    }
    joints[2].rotation.set(.088*air-.051*hit+.144*service-.07*aim,look,.052*fire*side);
    joints[1].rotation.set(.036*air+.181*work-.185*hit+.18*service+.064*weight,step*.052+.093*side*fire,0);
    joints[1].position.y+=(.009*air-.029*hit-settle*.35)*h;
    for(const s of [-1,1]){
      const k=s===-1?3:5,leg=joints[k],arm=joints[k+1],lead=s*step;
      if(wing){
        arm.rotation.set(.06*look,.14*s*step,.165*s*air-.18*s*fire+.28*s*die+s*(.09*service+.11*aim+.08*work));
        arm.position.y+=h*(.022*air-.036*hit);
        continue;
      }
      const advance=beast?.202:.255;
      // Counter the body's vertical travel on the supporting foot. The
      // opposite diagonal continues to lift on a four-legged miniature.
      const rise=h*(beast?.047:.031)*step*step*n.loading;
      leg.position.y-=rise;if(beast)arm.position.y-=rise;
      leg.rotation.x=advance*lead;
      leg.position.y+=h*.044*Math.max(0,lead);
      if(beast){
        arm.rotation.x=-lead*.23+.125*fire;
        arm.position.y+=h*.049*Math.max(0,-lead);
      }else{
        arm.rotation.set(-lead*.144*(1-.85*Math.max(aim,fire))-.16*fire-.212*work-settle-.166*aim+.204*service-.131*weight,.122*s*fire*side,.046*air*s);
        arm.position.z+=.062*h*(fire+settle);
      }
    }
  }
  return {bind,create,sample};
})();

// One tactical actor and one HUD for each formation. The per-member clocks,
// geometry and corpses below are display state only, never a battle input.
const Platoon=(()=>{
  const human=.72,heights=[0,human*.93,human*1.33,human*1.77],motion={
    union:      {drift:.55,lean:.040,kick:.059,rate:.97},
    black_comet:{drift:1.32,lean:.118,kick:.108,rate:1.04},
    astra:      {drift:1.05,lean:.058,kick:.062,rate:.94},
    monarch:    {drift:.28,lean:.026,kick:.044,rate:1.02}
  };
  const stageSlots=[[],[[.246,.246],[-.251,.135],[.181,-.249]],
    [[-.246,.110],[.246,-.110]],[[0,0]]];
  const slots=[[],[[0,.235],[-.227,-.151],[.227,-.151]],[[-.252,0],[.252,0]],[[0,0]]];
  const templates=new Map(),records=new Map(),registry=new Map();
  const key=(f,r,t)=>f+'/'+r+'/'+t;
  const arc=a=>Math.atan2(Math.sin(a),Math.cos(a));
  const fraction=n=>n-Math.floor(n);
  const hash=(n,k)=>fraction(Math.sin(n*27.123+k*348.18)*45971.142);
  let loader,ended=false;
  const skinHeight=new Map();
function stageWalk(row,u,p,time){
  const prev=row.stepClock;
  if(!prev||time<prev.at){
    row.stepClock={at:time,x:p.x,y:p.y,metres:p.moving?p.travel||0:0,mix:p.moving?1:0};
    return;
  }
  if(time===prev.at)return;
  const distance=Math.hypot(p.x-prev.x,p.y-prev.y);
  if(distance<1.48&&(p.moving||prev.mix>.55))prev.metres+=distance;
  // The authority can send a single stationary sample at the seam.
  // Keep support through that instant, then settle on a real stop.
  if(p.moving)prev.stop=null;
  else prev.stop??=prev.at+.034;
  const dt=p.moving?time-prev.at:Math.max(0,time-Math.max(prev.at,prev.stop));
  prev.mix=clamp(prev.mix+dt*(p.moving?8.2:-8.2));
  prev.at=time;prev.x=p.x;prev.y=p.y;
}
function footfall(n,row,u){
  // Mirrors Actors.Noise and ActorMotion.Weapon for the approved WebGL rig.
  // Cache all per-soldier constants. Only the distance and load can vary.
  if(n.period==null){
    const noise=k=>{
      let m=(n.seed*4933+k*79687)>>>0;
      m=Math.imul(m^(m>>>16),0x7feb352d);
      return ((m^(m>>>15))&65535)/65535;
    };
    const weight=({guard:1.21,rush:.84,fire:1.24,sniper:1.08,control:.94,support:.98})[u.role]||1.05;
    const mass=weight*(.87+.13*u.tier),rate=.90+.20*noise(2);
    const delay=.10+.25*(n.index+noise(1))/(4-u.tier);
    n.period=(n.model.locomotion==='beast'?1.84:n.tank?2.87:2.34)*rate/Math.sqrt(mass);
    n.stepOffset=delay*(row.faction==='black_comet'?2.6:1.72);
  }
  const clock=row.stepClock,rate=u.carry?1/Math.sqrt(1.1):1;
  const cycles=clock.metres*n.period,phase=TAU*(cycles*rate+n.stepOffset);
  // Unity rescales the whole route when cargo changes. Bridge the shortest
  // difference in the hips for one weight transfer, then lock to the legs.
  // A new route or a load change at rest needs no correction.
  if(n.route!==clock||!clock.mix){
    n.route=clock;n.carryArc=0;n.loadAt=clock.at;
  }else if(n.loadRate!==rate){
    const diff=TAU*cycles*(n.loadRate-rate)+n.carryArc*(1-smooth((clock.at-n.loadAt)/.21));
    n.carryArc=Math.atan2(Math.sin(diff),Math.cos(diff));
    n.loadAt=clock.at;
  }
  n.loadRate=rate;
  if(clock.at-n.loadAt>=.21)n.carryArc=0;
  return n.carryArc?phase+n.carryArc*(1-smooth((clock.at-n.loadAt)/.21)):phase;
}
  function elite(row,faction){
    // Authored models have different hat and equipment heights. Normalize
    // the baseline once, before flight, locomotion and HUD projection.
    const factor=({astra:1.30,monarch:1.10})[faction]||1;
    const h=skinHeight.get(row.g.userData.unitArt?.id)||1;
    if(row.outline?.isMesh){
      row.outline.geometry=geom('elite:base',()=>new T.RingGeometry(.918,1,40));
      row.outline.rotation.x=-Math.PI/2;
    }
    row.eliteScale=factor;
    row.scale=human*factor/h;
    row.g.scale.setScalar(row.scale);
  }
  function catalog(){
    for(const spec of unitArt.externalEntries?.()||[])skinHeight.set(spec.id,spec.height);
    fetch(new URL('squads/manifest.json',root),{cache:'no-cache'}).then(r=>r.ok?r.json():null).then(m=>{
      if(ended)return;
      for(const spec of m?.models||[]){
        if(!/^(?:squads\/)?[a-z0-9_.-]+\.glb$/i.test(spec.file))continue;
        registry.set(key(spec.faction,spec.role,spec.tier),spec);
        if(spec.role==='mining'&&spec.tier===1)request(spec.faction,spec.role,spec.tier);
      }
    }).catch(()=>{}); // The installed stock crew remain playable offline.
  }
  function discardAsset(scene){
    const geo=new Set(),mat=new Set(),maps=new Set();
    scene.traverse(m=>{
      if(m.geometry)geo.add(m.geometry);
      if(m.material)for(const k of Array.isArray(m.material)?m.material:[m.material]){
        mat.add(k);for(const t of Object.values(k))if(t?.isTexture)maps.add(t);
      }
    });
    for(const g of geo)g.dispose();
    for(const m of mat)m.dispose();
    for(const t of maps){t.dispose();t.source?.data?.close?.()}
  }
  function request(f,r,t){
    const id=key(f,r,t),spec=registry.get(id);
    if(!spec||ended)return null;
    if(records.has(id))return records.get(id).template;
    const rec={template:null,status:'loading'};records.set(id,rec);
    const url=new URL(spec.file.replace(/^squads\//,''),new URL('squads/',root));
    if(spec.sha256)url.searchParams.set('sha',spec.sha256);
    loader??=import(new URL('examples/jsm/loaders/GLTFLoader.js',root).href);
    loader.then(({GLTFLoader})=>new GLTFLoader().loadAsync(url.href)).then(model=>{
      if(ended||records.get(id)!==rec){discardAsset(model.scene);return}
      const a=new T.Group();a.add(model.scene);a.rotation.y=(spec.yaw||0)*Math.PI/180;
      let data;
      try{data=fit(a,id,f,r,t,spec)}
      catch(error){discardAsset(a);throw error}
      rec.template=data;rec.status='ready';templates.set(id,data);
    }).catch(error=>{rec.status='fallback';rec.error=String(error.message||error)});
    return null;
  }
  function fit(a,id,f,r,t,spec,fieldKit=false){
    a.updateMatrixWorld(true);
    const box3=new T.Box3().setFromObject(a,true),dims=box3.getSize(new T.Vector3());
    if(![dims.x,dims.y,dims.z].every(n=>n>0&&Number.isFinite(n)))throw Error('Invalid dimensions '+id);
    const locomotion=spec.locomotion??(spec.tank?(f==='union'?'track':'wheel'):
      f==='monarch'?'hover':f==='astra'&&t<3?'beast':'foot');
    const tracked=locomotion==='wheel'||locomotion==='track';
    // Keep three foot anchors in the tile. Length can use extra room in a pair.
    const w=[0,.453,.497,.951][t],d=[0,.432,.767,.95][t];
    const natural=Math.min(w/dims.x,d/dims.z,heights[t]/dims.y);
    const sy=Number.isFinite(spec.height)&&spec.height>0?spec.height/dims.y:
      tracked?(spec.tank?Math.min(natural,.623/dims.y):natural):heights[t]/dims.y;
    const sx=Math.min(sy,w/dims.x),sz=Math.min(sy,d/dims.z);
    const pivot=new T.Group();pivot.scale.set(sx,sy,sz);
    a.position.set(-.5*(box3.max.x+box3.min.x),-box3.min.y,-.5*(box3.max.z+box3.min.z));
    pivot.add(a);
    const data={pivot,id,users:0,tracked,locomotion,height:dims.y*sy,width:dims.x*sx,depth:dims.z*sz,fieldKit};
    FieldRig.bind(data,f,t,r);
    data.textured=data.bind.attachments.some(({geo,mat})=>geo.attributes.uv&&
      (Array.isArray(mat)?mat:[mat]).some(m=>m.map?.isTexture));
    return data;
  }
  function stock(f,r,t){
    const variant=f==='monarch'&&t>1?(r==='support'?'guard':r==='mining'?'fire':r==='guard'||r==='fire'?r:'line'):r==='guard'?r:'line';
    const base=key(f,variant,t)+'-field';
    if(!templates.has(base)){
      const locomotion=f==='monarch'?(t===1?'hover':'wheel'):f==='astra'?'beast':
        f==='black_comet'&&t>1?'wheel':f==='union'&&t===3?'track':'foot';
      const spec={locomotion,tank:t===3&&locomotion==='track',height:f==='monarch'&&t===1?.521:null};
      templates.set(base,fit(PlatoonGear.build(f,t,r,'body'),'field-kit',f,r,t,spec,true));
    }
    return templates.get(base);
  }
  function instance(faction,u,model,j){
    const t=u.tier,r=u.role,tank=model.tracked;
    const pivot=new T.Group(),deck=new T.Group(),swing=new T.Group();
    const index=u.members[j].index??j,seed=(u.serial+31*u.side+1)*17+index*331;
    const h=model.height;
    const jnt={pivot,deck,swing,index,seed,h,tank,model,delay:.1+.25*hash(seed,1),rate:.90+.20*hash(seed,2)};
    pivot.name=faction+' '+r+' '+u.serial+' / '+index;
    pivot.add(deck);deck.add(swing);
    const scene=FieldRig.create(model,jnt);deck.add(scene);
    const width=Math.min(h*.181,model.width*.32);
    const mount=PlatoonGear.sign(faction,width);
    if(model.fieldKit&&!(r==='guard'&&(faction!=='union'||t>1))&&!(faction==='monarch'&&t>1&&r==='fire')){
      const device=jnt.device=PlatoonGear.build(faction,t,r,'device');
      const scale=tank?Math.min(.77,model.width*.87):t===2?.67:.63;
      device.scale.set(scale*(t===2?.92:1),scale,scale);
      swing.add(device);
    }
    if(mount){
      if(r==='guard'&&jnt.device){
        mount.position.set(0,-.007,.122);jnt.device.add(mount);
      }else{
        const {badge}=model.bind;
        const anchor=jnt.skeleton.bones[badge.joint];
        mount.position.copy(badge.position).sub(anchor.position);
        anchor.add(mount);
      }
    }
    if(r==='mining'){
      const gem=jnt.cargo=part(deck,crystal(),mat(0xc682ff,true),0,h*.87,-model.depth*.32,.083,.13,.077);
      gem.visible=false;
    }
    const flash=jnt.flash=part(swing,crystal(),mat(r==='support'?0x87ffba:0xffc560,true),0,0,0,1,1,1);
    flash.visible=false;
    const shadow=jnt.shadow=part(pivot,geom('platoon:shadow',()=>new T.CircleGeometry(1,16)),shadowInk(),
      0,.013,0,model.width*.481,model.depth*.452,.15);
    shadow.rotation.x=-Math.PI/2;shadow.castShadow=false;shadow.receiveShadow=false;
    return jnt;
  }
  function shadowInk(){
    if(!materials.has('platoon:shadow'))materials.set('platoon:shadow',new T.MeshBasicMaterial({color:0x111725,transparent:true,opacity:.24,depthWrite:true}));
    return materials.get('platoon:shadow');
  }
  function build(i,u,faction,model){
    const g=new T.Group(),body=new T.Group();
    model.users++;model.wasUsed=true;
    if(!model.fieldKit){
      // A long campaign may see every house and tier. Leave room for the
      // active battle and discard older detached GLBs before the next one.
      const recent=records.get(model.id);records.delete(model.id);records.set(model.id,recent);
      const limit=globalThis.navigator?.maxTouchPoints?18:32;
      if(records.size>limit)for(const [id,r] of records){
        if(records.size<=limit)break;
        if(!r.template?.wasUsed||r.template.users>0)continue;
        discardAsset(r.template.pivot);templates.delete(id);records.delete(id);
      }
    }
    g.add(body);i.actors.add(g);
    const id='T-'+faction,rows=u.members.map((_,j)=>instance(faction,u,model,j));
    for(const member of rows)body.add(member.pivot);
    g.name='Platoon '+u.side+'/'+u.serial;g.userData.trooper=true;
    g.userData.unitArt={id,role:u.role,tier:u.tier,formation:rows.length,model:model?.id??'field-kit'};
    // Finale cargo and pack-fill effects expect a body-local transform.
    const cargo=new T.Object3D();cargo.visible=false;body.add(cargo);
    const row={g,body,cargo,platoon:rows,model,tier:u.tier,role:u.role,faction,scale:rows[0].h};
    i.actorsByUnit.set(u,row);return row;
  }
  function release(row){
    if(row.platoon.length)row.model.users--;
    for(const n of row.platoon)n.skeleton.dispose();
    row.platoon.length=0;
  }
  function reconcile(i,live){
    i.hasPlatoons=false;i.hasFieldElites=false;
    // The network projection creates new objects. Preserve the rig and the
    // animation cursor by side/serial across packets, never across variants.
    const roster=new Map(),cells=new Map();
    for(const [old,row] of i.actorsByUnit)if(row.platoon)roster.set(old.side+'/'+old.serial,old);
    for(const u of live){
      if(u.id&&u.live!==false)i.hasFieldElites=true;
      if(!u.members?.length)continue;
      i.hasPlatoons=true;
      const src=roster.get(u.side+'/'+u.serial);
      if(src&&src!==u&&!i.actorsByUnit.has(u)){
        const row=i.actorsByUnit.get(src);i.actorsByUnit.delete(src);i.actorsByUnit.set(u,row);
      }
      if(!u.hp)continue;
      const cell=u.x+'/'+u.y;
      if(!cells.has(cell))cells.set(cell,[]);
      cells.get(cell).push(u);
    }
    i.stack=new Map();
    for(const list of cells.values())if(list.length>1){
      list.sort((a,b)=>a.side-b.side||a.serial-b.serial);
      list.forEach((u,j)=>{const angle=(j+.5)*TAU/list.length;
        i.stack.set(u,{x:Math.sin(angle)*.156,y:Math.cos(angle)*.156})});
    }
  }
  function pose(n,row,u,m,p,e,time,current,exit,goal){
    const {h,deck,pivot,swing,device,seed,index,delay,tank,model}=n;
    const f=row.faction,profile=motion[f],role=u.role;
    const dead=!(m.hp>0)||!!exit,deathAt=m.fellAt??exit?.at;
    const fall=(m.fellAt!=null&&row.effects?row.effects.age(m.fellAt,time):time-deathAt)*n.rate;
    pivot.visible=!dead||(!e.reduced&&fall>=0&&fall<1.16);
    if(!pivot.visible){n.activity='down';return}
    const still=e.reduced,alive=!dead&&!still,walking=alive&&(p.moving||row.unityGait&&row.stepClock.mix===1&&
      time<=row.stepClock.stop),loaded=!!u.carry;
    const strike=m.strike,visualAge=row.effects?.age;
    const elapsed=visualAge?visualAge(strike,time):time-(strike?.at??-100);
    const impact=visualAge?visualAge(m.impact,time):time-(m.impact?.at??-100);
    const planning=current.phase==='command';

    // Shared public clock, separate lungs and handling. The quick soldier
    // snaps into place; the steady one rolls through a longer recovery.
    const speed=(1+n.pace)*profile.rate;
    const clock=still?0:((dead?deathAt:time)+delay)*speed;
    const wing=model.locomotion==='hover',beast=model.locomotion==='beast';
    const raider=f==='black_comet',geared=f==='monarch',organic=f==='astra';
    const guard=role==='guard',rush=role==='rush',sniper=role==='sniper';
    const cannon=role==='fire',support=role==='support',control=role==='control';
    const ranged=!strike?.melee&&u.rng!==1&&role!=='guard'&&role!=='rush';
    const combat=u.mode==='combat';
    const brace=alive&&guard?(combat?1:impact>=0?1-smooth((impact-.17)/.21):0):0;
    const weld=alive&&u.mode==='repair',mining=alive&&u.mode==='mining';
    // Long, quiet beats separate a quick flank check, regrip, shoulder
    // drop and sentry hold. No per-frame randomness or periodic hard cuts.
    const loop=clock/(geared?2.48:3.42)+seed*.217;
    const phase=fraction(loop),bar=Math.floor(loop),accent=hash(seed,bar+51);
    const idle=(bar+seed)%5,watch=idle===0||idle===1;
    const scan=smooth((phase-.065-.15*accent)/(.12+.13*accent))*
      (1-smooth((phase-.47-.12*accent)/.26));
    const shift=smooth((phase-.06)/(.26+.16*accent))*(1-smooth((phase-.55)/.4));
    const check=scan*(1-.36*smooth((phase-.38)/.15));
    const breath=clock*(organic?3.86:raider?3.08:2.72)+n.phase+.22*Math.sin(clock*1.04+n.phase);
    const inhale=alive?Math.sin(breath):0;
    const repairClock=weld?clock/(.71+delay)+seed*.136:0;
    const service=fraction(repairClock),grip=hash(seed,Math.floor(repairClock)+33);
    const wrench=smooth(service/(.16+.15*grip))*(1-smooth((service-.36-.24*grip)/.32));
    const carry=alive&&loaded?1:0;

    // Extraction progress determines the actual tool contact. Each worker
    // raises the tool at a different speed, then catches its weight.
    const work=mining?((m.progress||0)+index*.19+Math.min(.05,Math.max(0,time-current.elapsed))*(u.workRate||0))/.86:0;
    const cut=fraction(work),chip=visualAge?visualAge(m.chippedAt,time):time-(m.chippedAt??-100);
    const digging=mining&&m.progress<5-(u.members.length-1-index)*.18-1e-8;
    const stroke=Math.floor(work),ore=hash(seed,stroke+75);
    const hoist=.17+.09*ore,drop=.68+.11*ore+.14*n.pace;
    const wind=digging?smooth((cut-hoist)/(drop-hoist-.056)):0;
    const driveTool=digging?smooth((cut-drop)/(1-drop)):0;
    const catchTool=digging&&work>=1?1-smooth(cut*speed/.26):0;
    const chipBeat=mining&&chip>=0?1-smooth(chip*speed/.155):0;
    const leverage=.53+.40*ore;
    const dig=Math.max(chipBeat,catchTool)-leverage*wind+(1+leverage)*driveTool;
    const scoop=(wind-driveTool)*(.18*ore-.09)+chipBeat*.062*n.hand;
    const interval=u.cadence??(sniper?3.4:control?2.7:2.35);
    // Contact time selects reach, hold, recovery and the return path.
    // A charge can dig in, cut across the body or pass on a shorter line.
    // Heavy fire rolls through the rear support before dropping to aim.
    const stamp=elapsed>=0?strike?.at??0:0;
    const take=Math.floor(stamp/interval)+seed;
    const force=hash(seed,Math.round(stamp*20)+21),style=take%4;
    const hand=take&1?1:-1;
    const mass=(.88+.12*u.tier)*(cannon||guard?1.17:rush?.84:1);
    const span=(ranged?.39:.43)*mass*(.89+.22*force)/speed;
    const action=!dead&&elapsed>=0&&elapsed<(still?.12:span);
    // The public contact and recovery times are fixed. Between them the
    // lead soldier accelerates into the catch and the rear rank rolls in.
    // The warp has unit slope at both ends and cannot reverse a gesture.
    const raw=action&&!still?elapsed/span:0;
    const release=raw+n.handling*raw*raw*(1-raw)*(1-raw);
    const lock=.065+.092*force;
    const attack=action?(still?.25:1-smooth((release-lock)/(.91-lock))):0;
    const follow=attack*Math.sin(Math.PI*release);
    const recoilPeak=.078+.049*force;
    const kick=action&&!still&&ranged?attack*(.47+.53*smooth(release/recoilPeak))*
      (1-smooth((release-recoilPeak)/(cannon?.54:sniper?.31:.41)))*
      (support?.18:control?.53:cannon?1.28:sniper?1.03:1)*(.86+.29*force):0;
    const settle=action&&!still?smooth((release-.22)/.27)*(1-smooth((release-.53)/.47)):0;
    const returnArm=smooth((release-.37)/.32)*(1-smooth((release-.69)/.31));
    // Compression, deflection, then a short counterbalance. A hit does
    // not restart the stride, create a return strike or rewind the tool.
    const wound=alive&&impact>=0&&impact<.72;
    const severity=wound?hash(seed,Math.round(m.impact.at*20)+47):0;
    const repel=wound?clamp(impact*speed/(.32+.115*severity)):0;
    const hit=wound?(.47+.53*smooth(repel/.17))*(1-smooth((repel-.19)/.59))*
      (.82+.36*severity)*(brace?.72:1):0;
    const catchHit=smooth((repel-.40)/.28)*(1-smooth((repel-.68)/.32));
    const incoming=wound&&Number.isFinite(m.impact?.sx)&&Number.isFinite(m.impact?.sy)?
      Math.atan2(m.impact.sx-p.x,m.impact.sy-p.y)-goal:0;
    const sideHit=hit*Math.sin(incoming),frontHit=hit*Math.cos(incoming);
    const bankHit=(hit-.43*catchHit)*Math.sin(incoming);
    // A ready clock may be cancelled. It can only raise a weapon, never
    // start an attack or draw a flash without a confirmed contact.
    const until=(m.nextAt??Infinity)-time;
    const planned=Number.isFinite(until)&&until>0?m.nextAt:0;
    const alternate=planned&&!action?((Math.floor(planned/interval)+seed)&1?1:-1):hand;
    const loadTime=(sniper?.68:guard?.39:support?.48:.32)*mass/speed*
      (.90+.23*hash(seed,Math.round(planned*20)+21));
    const readyAt=alive&&!planning&&combat&&until>0&&!action?clamp(1-until/loadTime):0;
    const windup=readyAt+n.handling*readyAt*readyAt*(1-readyAt)*(1-readyAt);
    // Uncoil before contact without moving the base through the target.
    // A cancelled preparation cannot trigger a lunge, flash or recoil.
    const accelerate=windup&&!ranged?smooth((windup-.57)/.43):0;
    const prepare=(.74*smooth(windup/.54)+.26*smooth((windup-.61)/.32))*(1-.91*accelerate);
    const cock=smooth(windup/.42)*(1-smooth((windup-.47)/.53));
    const aim=ranged?Math.max(prepare,attack):0;
    const cycle=n.travel,plant=Math.sin(cycle*Math.PI);
    // Three weight transfers per tile, now three per second at walking
    // pace. Preserve reach while softening the run's lift and forward lean.
    // Only locomotion responds to slow terrain, never work or combat beats.
    const loading=n.loading=.52+.48*clamp(.5/(u.stepDuration||1));
    const drive=(row.unityGait&&alive?smooth(row.stepClock.mix):walking?smooth(plant*4):0)*loading;
    const swingPhase=Math.PI*(3*cycle+(u.ix||0)+(u.iy||0)+index)+
      plant*(n.pace*3.7+.36*Math.sin(n.phase));
    const phaseAngle=row.unityGait?footfall(n,row,u):swingPhase;
    const planted=alive&&row.unityGait?smooth(row.stepClock.mix):walking?1:0;
    const stride=planted*Math.sin(phaseAngle);
    const trail=planted*loading*Math.sin(phaseAngle-.78);
    // Passing: hip over the support leg. Contact: knee takes the load.
    // Preserve the opposition of the arms and feet even on the last step.
    const transfer=planted*Math.sin(phaseAngle-.28);
    const plantWeight=planted*Math.cos(phaseAngle*2-.27);
    n.footPhase=phaseAngle;n.footWeight=planted;
    const rest=alive&&!walking&&!combat&&!mining&&!weld&&!action;
    const since=time-(u.stepAt??-100)-(u.stepDuration||0);
    const relax=rest?smooth(since*speed/.26):0;
    const drift=relax*(geared?.71:.55+.52*profile.drift);
    // The native shader animates the head, upper limbs and weapon on top
    // of the stage pose. Keep a smaller, slower adjustment at the feet.
    const survey=sniper?.46:guard?.59:control?.89:support?.71:.64;
    const glance=(watch?(idle===0?-.32:.43)*check*(.72+.46*accent):.085*inhale*shift)*
      (row.unityGait?survey:1);
    const sway=drift*n.hand*(idle===2?.038*shift:.015*inhale*shift)*(row.unityGait?.49:1);
    const adjust=idle===3?relax*check:0;
    const sentry=alive&&combat&&!walking&&!action?
      (1-prepare)*(1-hit)*smooth((elapsed-span)/.21)*Math.sin(phase*Math.PI)**2:0;
    const tip=dead?smooth(fall/.58):0,sink=dead?smooth((fall-.76)/.40):0;
    const lower=.023*brace;
    const deploy=alive&&u.crewSpawnAt!=null?1-smooth((time-u.crewSpawnAt)/delay):0;
    const weight=carry;
    const recoil=still?0:attack-(ranged?.25:.40)*follow;
    n.activity=dead?'death':hit?'hit':action?alternate>0?'strike':'volley':weld?'repair':
      mining?'mine':walking?loaded?'haul':'walk':loaded?'carry':brace?'shield':u.mode==='combat'?'aim':'idle-'+idle;
    if(goal!=null){
      const desired=row.unityGait?goal-row.g.rotation.y:arc(goal-row.g.rotation.y);
      pivot.rotation.y=desired;
    }else pivot.rotation.y=0;

    // These transforms are shared with Unity's FollowStage. The shader
    // separately flexes legs, sleeves, vanes, paws and mounted weapons.
    const breathWeight=alive?(sniper&&combat?.23:1)*(1-.85*aim)*(1-.75*drive):0;
    const air=breathWeight*inhale;
    const weightShift=idle===2?relax*shift:0;
    // A control emitter changes shoulder at the end of its wind-up. Let
    // the stock pass through centre before release instead of flipping
    // the full arc in the first recoil frame. This never fires a weapon.
    const uncoil=smooth((windup-.58)/.42);
    const draw=prepare*(1-uncoil);
    const press=guard?.153*attack-.092*prepare+.105*accelerate:rush?.196*attack-.146*prepare+.14*accelerate:
      support?-.106*(.55*draw+.45*prepare)+.122*follow:control?.13*draw-.081*follow:
      (sniper?.135:cannon?.088:.064)*aim;
    const sweep=guard?.12*attack+.073*follow-.06*prepare+.073*accelerate:rush?.209*attack+.21*follow-.19*prepare+.136*accelerate:
      support?.19*follow-.16*draw:control?.16*attack-.15*draw+.124*uncoil:
      (sniper?.031:.079)*attack-.063*follow;
    const altitude=wing&&!dead?.084+(still?0:(.031*inhale+.013*Math.sin(breath*1.81))*(1-.56*planted-.23*aim)):0;
    // An upright soldier transfers load through the knee, not by
    // rocking the entire deck. Retain the heavy push on four legs.
    const spring=!tank&&!wing?(beast?.009:.003)*loading*(planted-plantWeight):0;
    const change=row.unityGait&&alive?4*planted*(1-planted)*loading:0;
    const takeOff=walking?change:0,brake=walking?0:change;
    // The base has regained its footing before the shoulder or barrel
    // finishes damping. Only the upper gesture continues into the hold.
    const pushThrough=smooth(release/.13)*(1-smooth((release-.15)/.32));
    const slide=ranged?-profile.kick*(kick*.82-.16*settle)*smooth((.36-elapsed)/.15):
      ((guard?.062:.096)*attack+(guard?.019:.032)*pushThrough-.028*follow)*
        smooth((.52-elapsed)/.17)-.035*prepare;
    const flex=geared?.48:organic?1.25:1;
    const recoilBank=raider?.172:geared?.04:.075;
    const patrol=sentry*(control?.11*inhale:(sniper?.024:.127)*n.hand*(accent-.54)*2);
    const guardLoad=brace*sentry*(.62+.38*inhale);
    // A quiet guard check, a shoulder set before aiming and a weight
    // change on the outside foot. Keep the reticle steady during the shot.
    const observe=sentry*(guard?.044:sniper?.021:control?.093:.069)*n.shoulder;
    const ready=observe*(watch?n.hand:Math.sin(breath*.46+n.phase));
    const stagger=hit*(.037+.061*severity)*(severity>.5?1:-1);
    const cutAcross=style===0?.68:style===1?1.26:style===2?.94:1.13;
    const reach=style===0?1.21:style===1?.86:style===2?.99:.93;
    let pitch=drive*(.72*profile.lean+(rush?.054:.023))+.005*trail+.027*takeOff-.019*brake+
      press*(1+attack*(reach-1))-.092*kick+.038*settle+.188*dig-.136*frontHit+
      .051*catchHit*Math.cos(incoming)-.055*returnArm-.053*cock-.087*adjust+.049*guardLoad+
      .073*brace+.045*carry+.04*air*flex+.085*weightShift+
      (weld?.07+.16*wrench:0);
    let twist=glance*drift*n.hand+alternate*(sweep*cutAcross-.087*returnArm)+
      patrol+.019*trail*flex+scoop+stagger*Math.cos(incoming)+
      n.hand*(.127*dig-.092*wrench+.062*weightShift+.132*adjust)-.105*bankHit;
    let bank=(row.unityGait?.004:.009)*transfer*flex+sway*1.17+.091*bankHit+.043*hit*n.hand+
      n.hand*(.054*dig+.037*wrench-.071*adjust+.042*cock-.04*guardLoad)+
      alternate*(recoilBank*kick-.093*follow+.052*returnArm);
    // The shoulder, knee and trailing gear catch the same impulse in
    // sequence. Use the deck, shared by Unity and the Three.js fallback.
    const braceAt=guard?.24:cannon?.31:sniper?.166:.21;
    const catchBody=smooth(release/braceAt)*(1-smooth((release-braceAt)/.36));
    const recover=smooth((release-.36)/.31)*(1-smooth((release-.67)/.33));
    const shoulder=n.shoulder*(geared?.73:organic?1.13:1);
    const weightDrop=guard?.04:cannon?.035:rush?.03:sniper?.008:.016;
    const sinkBody=shoulder*(weightDrop*catchBody+.011*cock);
    const heel=shoulder*(catchBody-.57*recover);
    const recoilSide=alternate*shoulder;
    const catchSide=(guard?-.016:rush?.021:support?-.015:.009)*alternate*heel;
    if(alive){
      twist+=ready+.049*sideHit-.035*catchHit*Math.sin(incoming);
      bank-=.46*ready+.042*frontHit*n.hand;
      pitch+=observe*.39+.042*catchHit;
      if(guard){
        pitch+=.09*heel-.041*prepare;
        bank-=recoilSide*(.065*catchBody-.04*recover);
      }else if(rush){
        twist+=recoilSide*(.115*catchBody-.066*recover-.081*cock);
        bank-=recoilSide*(.073*catchBody-.024*recover);
      }else if(support||control){
        pitch+=(support?-.101:.064)*heel;
        twist+=recoilSide*(support?.142:-.11)*(catchBody-.72*recover);
        bank+=recoilSide*(.055*prepare-.067*catchBody);
      }else if(cannon||sniper){
        pitch+=shoulder*((cannon?-.078:-.037)*kick+.053*catchBody-.023*recover);
        twist+=recoilSide*(cannon?-.086:-.041)*(kick-.59*recover);
      }
    }
    // Lead with the shoulders, shift weight onto the outside leg, turn
    // through the short arc, then catch the torso over the planted foot.
    const track=alive&&n.turn;
    const q=track?clamp((time-track.at)/track.span):0;
    const amount=track?track.gap/Math.PI:0;
    const load=smooth(q/.19)*(1-smooth((q-.19)/.26));
    const sweepTurn=smooth((q-.12)/.34)*(1-smooth((q-.46)/.36));
    const stop=smooth((q-.54)/.21)*(1-smooth((q-.75)/.25));
    twist+=amount*(.175*load+.111*sweepTurn-.115*stop);
    pitch+=Math.abs(amount)*(.073*load-.049*stop);
    bank+=amount*(-.054*load+.082*sweepTurn-.024*stop);
    // Follow-through pivots around the brace. The carrier of a load
    // shortens the counter-rotation. Rifles stay tucked in at the cheek.
    if(alive&&!tank&&!wing){
      const lock=1-.59*aim-.31*carry;
      twist+=.018*lock*transfer-.016*trail*aim;
      pitch+=.006*plantWeight*loading+.035*pushThrough*(guard||rush?1:.28);
      bank+=.002*trail*lock-.027*alternate*accelerate;
    }
    if(wing&&!dead){
      bank+=.055*air+.012*stride+.125*(hit-.48*attack);
      pitch+=drive*(.072+.041*plant)+.042*attack-.052*hit;
      twist+=.077*air;
    }else if(beast){
      pitch+=.028*stride*stride+.028*air+.059*attack;
      bank+=.009*trail;
    }else if(raider&&alive){
      bank+=(n.hand*.024+.031*Math.sin(.7*breath))*(1-.94*planted)+.003*trail;
      pitch+=.046-.041*attack;
    }
    if(tank){
      // Keep the wheel line planted. The tower takes the larger motion.
      pitch=.42*pitch+(model.locomotion==='wheel'?.016:.007)*stride;
      bank*=.26;twist*=.69;
    }
    deck.rotation.set(pitch+tip*(tank?.38:1.34),twist+(wing?tip*1.35:0),bank+tip*(wing?.48:.26));
    const gaze=n.hand*(idle===2?-.24*inhale*shift:.34*scan);
    FieldRig.sample(n,clock,stride,inhale,drift*gaze+amount*.19*load+patrol,
      recoil,alternate,dig,hit,brace,wrench,tip,aim,weight);
    const vertical=spring-.007*takeOff-.012*brake+.013*air*flex-.026*weightShift-.037*hit-lower-
      .019*prepare-.022*wrench-.024*Math.max(0,dig)+(support?.036*follow:0)-
      Math.abs(amount)*(.043*load+.026*stop)+.009*catchHit-.013*adjust-
      sinkBody-.063*observe+(support?.024*catchBody:0);
    deck.position.set((tank?.22:1)*(sway-.002*transfer-.037*sideHit+
        amount*(.041*sweepTurn-.027*load)+catchSide-.112*ready+
        n.hand*.019*dig+alternate*(rush?.048*follow:.013*kick)),
      altitude+vertical*h*(tank?.32:1),
      (tank?.68:1)*(slide*(1+attack*(reach-1))+.044*dig-.046*frontHit+.024*wrench));
    // With no warning (first attack, target switch or a simultaneous hit)
    // catch the jump from the preceding pose over a very short compression.
    // Contact itself, weapon trails and damage still use the original tick.
    const impactTime=Math.max(action?strike.at:-Infinity,hit?m.impact.at:-Infinity);
    const contactAge=impactTime===strike?.at?elapsed:impact;
    const previous=row.postures[index];
    if(alive&&previous?.sample&&Number.isFinite(impactTime)&&
       impactTime!==previous.contact&&contactAge<.09){
      previous.contact=impactTime;
      previous.caught=previous.sample.slice();
    }
    if(alive&&previous?.caught&&previous.contact===impactTime){
      const span=hit?.065:ranged?.052:guard?.077:.086;
      const weight=(hit?.49:ranged?.43:.64)*(1-smooth(contactAge/span));
      const from=previous.caught,r=deck.rotation,d=deck.position;
      r.x+=(from[0]-r.x)*weight;
      r.y+=(from[1]-r.y)*weight;
      r.z+=(from[2]-r.z)*weight;
      d.x+=(from[3]-d.x)*weight;
      d.y+=(from[4]-d.y)*weight;
      d.z+=(from[5]-d.z)*weight;
      if(!weight)previous.caught=null;
    }
    // Carry a cancelled wind-up, a worker's last downstroke or a guard's
    // lowered stance into the new mode. Confirmed contacts own their tick.
    const pose=row.postures[index]??={};
    const mode=planning?'command':walking?'step':weld?'repair':mining?'mine':combat?'combat':'rest';
    const r=deck.rotation,d=deck.position;
    if(dead&&pose.fallen){
      // Keep the last lean, recoil or hover height through the impact.
      // The original fall and removal clocks continue underneath.
      const {start,source}=pose.fallen;
      const keep=1-smooth(fall/(wing?.29:tank?.17:.23));
      if(start&&keep){
        r.x+=start[0]*keep;r.y+=start[1]*keep;r.z+=start[2]*keep;
        d.x+=start[3]*keep;d.y+=start[4]*keep;d.z+=start[5]*keep;
      }
      if(source!=null){
        const side=Math.sin(source-goal),front=Math.cos(source-goal);
        const force=tank?.28:beast?.74:1;
        const push=force*smooth(fall/.145);
        const impulse=force*smooth(fall/.096)*(1-smooth((fall-.096)/.22));
        d.x-=.037*side*push;d.z-=.043*front*push;
        r.x-=.106*front*impulse;r.y-=.068*side*impulse;
        r.z+=.148*side*impulse;
        if(side<-.22)r.z-=2*tip*(wing?.48:.26);
      }
    }
    if(!alive||action||hit)pose.from=null;
    else if(pose.sample&&pose.mode&&
        (pose.mode!==mode||pose.preparing&&pose.due!==m.nextAt)){
      pose.from=pose.sample.slice();pose.at=time;
      if(mode==='step'&&pose.mode!=='command'&&u.stepAt<=time)pose.at=u.stepAt;
    }
    if(pose.from){
      const blend=1-smooth((time+row.settling-pose.at)*speed/(mode==='step'?.099:row.unityGait&&mode==='combat'?.214:.16)),v=pose.from;
      if(!blend)pose.from=null;
      else{
        r.x+=(v[0]-r.x)*blend;r.y+=(v[1]-r.y)*blend;r.z+=(v[2]-r.z)*blend;
        d.x+=(v[3]-d.x)*blend;d.y+=(v[4]-d.y)*blend;d.z+=(v[5]-d.z)*blend;
      }
    }
    if(planning&&alive){
      // Recoil and deflection finish on the cue clock. Release any
      // remaining march, aim or tool posture into the common idle layer.
      // No stride, mining progress or queued attack advances here.
      const recent=time-strike?.at<span||time-m.impact?.at<.38;
      const quiet=smooth(row.settling/(recent?.47:.31));
      const keep=1-quiet;
      if(keep){
        r.x*=keep;r.y*=keep;r.z*=keep;
        d.x*=keep;d.z*=keep;d.y=d.y*keep+(wing?.084:0)*quiet;
      }else{
        r.set(0,0,0);d.set(0,wing?.084:0,0);n.activity='idle-'+idle;
      }
    }
    pose.mode=alive?mode:null;
    pose.preparing=windup>0;pose.due=m.nextAt;
    const v=pose.sample??=[];
    v[0]=r.x;v[1]=r.y;v[2]=r.z;v[3]=d.x;v[4]=d.y;v[5]=d.z;
    deck.scale.setScalar(Math.max(.001,1-sink-.47*deploy));
    n.shadow.visible=!dead||tip<.82;
    if(n.cargo){n.cargo.visible=loaded&&!dead;n.cargo.rotation.y=clock*.79}
    const sensor=tank?h*.72:h*.574;
    swing.rotation.y=alternate*attack*.085+drift*scan*(idle===1?.34:-.082);
    if(device){
      const side=role==='guard'?.025:role==='support'?.025:-.134;
      device.position.set(side,sensor+.03*aim-.042*lower+.021*stride,
        (tank?model.depth*.317:.202)+(brace?.045:0)-.037*kick);
      device.rotation.set((role==='mining'?.28+.283*dig:0)-aim*.104-kick*.21+.12*attack*alternate,
        .035*stride+attack*alternate*.076,-sway+.064*hit);
    }
    const flash=n.flash;

    const age=row.effects?.age;
    const chipAge=age?age(m.chippedAt,time):time-m.chippedAt;
    const flare=age?age(strike,time):elapsed;
    const spark=age?age(m.impact,time):impact;
    const weaponFlash=globalThis.CoriumSkillFX?.active!==true&&(action&&ranged&&flare<.092||hit>.74&&spark<.19);
    flash.visible=!still&&!!(weld&&current.phase!=='command'||weaponFlash||
      mining&&chipAge>=0&&chipAge<.092);
    if(flash.visible){
      const k=Math.max(0,flare)/.092;
      const ignition=f==='union'?1-.34*k:f==='black_comet'?.94+.23*Math.sin(k*21+seed):
        f==='astra'?.74+.39*Math.sin(k*Math.PI):k<.48?1.17:.66;
      const radius=weld?.027+.018*Math.abs(Math.sin(14*clock)):
        (.042+.032*attack)*(action&&ranged?ignition:1);
      flash.scale.set(radius,radius,2.02*radius);
      flash.position.set(weld?.13*Math.sin(clock*7):device?.position.x??0,
        (tank?h*.72:mining?.176:h*.59)+(weld?.075*Math.sin(clock*11):0),
        model.depth*.49);
    }
  }
  function frame(i,e,current,u,faction,p,time,exit){
    const model=request(faction,u.role,u.tier)??stock(faction,u.role,u.tier);
    let row=i.actorsByUnit.get(u);
    const prior=row;
    if(row&&(row.model!==model||row.tier!==u.tier||row.role!==u.role||row.faction!==faction)){
      if(row.platoon)release(row);else unitArt.disposeRow?.(row);
      freeObject(row.g);i.actorsByUnit.delete(u);row=null;
    }
    row??=build(i,u,faction,model);
    if(prior?.faced&&prior!==row){
      // An arriving GLB replaces the offline body in its current turn.
      row.g.rotation.y=prior.g.rotation.y;
      for(const k of ['faced','target','lastTime','slotX','slotZ','tight','bearings','arcs','postures','stepClock','settling'])row[k]=prior[k];
    }
    row.exit=exit;row.cargo.visible=!!u.carry;

    // The formation follows the route. Each member faces its own work.
    if(current.phase==='command'&&Number.isFinite(current.elapsed))time=current.elapsed;
    row.effects=globalThis.CoriumEffects?.forScene(current);
    // Only release a turn already in progress. The step, target search
    // and order deadlines stay on the shared simulation clock.
    const planning=current.phase==='command';
    const settling=planning?(row.effects?.offset(time)||0):0;
    const finishTurn=Math.max(0,settling-(row.settling||0));
    row.settling=settling;
    const reset=!row.faced||e.reduced||time<row.lastTime||time-row.lastTime>.75;
    const previousTime=row.lastTime;
    const dt=reset?0:time-previousTime;
    row.unityGait=!!i.stagePresented;
    stageWalk(row,u,p,time);
    const top=i.stack.get(u),blend=reset?1:-Math.expm1(-dt*13);
    row.slotX=(row.slotX||0)*(1-blend)+(top?.x||0)*blend;
    row.slotZ=(row.slotZ||0)*(1-blend)+(top?.y||0)*blend;
    row.tight=(row.tight??1)*(1-blend)+(top?.79:1)*blend;
    const dx=row.slotX,dz=row.slotZ;
    row.g.position.copy(pos(e,p.x+dx,p.y+dz));
    const mine=u.mode==='mining'&&current.mines[u.mine];
    const started=p.moving&&Number.isFinite(u.ix)&&Number.isFinite(u.iy);
    // At deployment a fighter can be assigned a sector as well as a
    // worker. Keep that initial bearing until a route or visible contact.
    const sector=!row.faced&&current.mines[u.mine];
    const x=started?u.x-u.ix:sector?sector[0]-u.x:0;
    const y=started?u.y-u.iy:sector?sector[1]-u.y:0;
    const heading=x||y?Math.atan2(x,y):row.faced?row.target:u.side?Math.PI:0;
    // Symmetric two- and three-person layouts may keep their nearest
    // orientation. A U-turn should not make soldiers orbit their centre.
    const count=row.platoon.length,yaw=row.g.rotation.y;
    const turn=arc((heading-yaw)*count)/count;
    // Turning a loaded wedge by 60 degrees on a reversal used to drag
    // planted soldiers around each other. Turn each member on its own feet.
    row.g.rotation.y=row.unityGait?(u.side?Math.PI:0):reset?heading:yaw+turn*(-Math.expm1(-dt*9));
    row.faced=true;row.target=heading;row.lastTime=time;
    if(reset||!row.bearings){row.bearings=[];row.arcs=[];row.postures=[]}
    // Start looking into a visible engagement before the first shot.
    // Use public positions only, never enemies' intended orders or routes.
    // Hysteresis keeps two nearby enemies from taking turns every frame.
    let watch=null,best=Infinity;
    if(u.role!=='mining'&&!mine&&!exit&&!e.reduced&&
       (u.mode==='combat'||!started||(p.travel??0)>.66)){
      const consider=v=>{
        if(v.hidden||v.side===u.side||v.live===false||(v.curhp??v.hp)<=0)return;
        const dist=Math.hypot(v.x-p.x,v.y-p.y);
        if(dist<.22||dist>(u.rng||1)+.49)return;
        const id=v.id||'t'+v.serial;
        const score=dist-(row.sighted===id?.42:0);
        if(score<best){best=score;watch=v}
      };
      for(const v of current.captains||[])consider(v);
      for(const v of current.troops||[])consider(v);
    }
    row.sighted=watch&&(watch.id||'t'+watch.serial);
    // The second and third gunners can see a squadmate's shot before
    // their own trigger. Do not look ahead at a queued target.
    let report=null;
    if(u.mode==='combat')for(const friend of u.members){
      const r=friend.strike;
      if(r&&time>=r.at&&(row.effects?.age(r,time)??time-r.at)<.38&&(!report||r.at>report.at))report=r;
    }
    const c=Math.cos(row.g.rotation.y),s=Math.sin(row.g.rotation.y);
    const base=row.g.position.y,profile=motion[faction];
    for(const n of row.platoon){
      const at=u.members[n.index],m=at&&(at.index??n.index)===n.index?at:u.members.find(v=>v.index===n.index);
      if(!m){n.pivot.visible=false;continue}
      const spot=(row.unityGait?stageSlots:slots)[u.tier][n.index],stagger=profile.drift*(row.unityGait&&count===2?.002:.016);
      const ox=spot[0]*row.tight+(count===1?0:stagger*(hash(n.seed,6)-.5)),
        oz=spot[1]*row.tight+(count===1?0:stagger*(hash(n.seed,7)-.5));
      // Ease the visible followers into a step, along the same segment.
      // Zero at both foot plants. Do not carry an offset across teleports.

      // Each fireteam has a point, a steady pace and a tail. Swap the
      // flanks on alternate deployments. The derivative stays positive,
      // and the stagger eases out before the next shared foot plant.
      if(n.pace==null){
        const left=(u.serial+u.side)%2===0?1:-1;
        const slot=count===1?0:count===2?(n.index===0?left:-left):
          n.index===0?1:n.index===(left>0?1:2)?-1:0;
        const scatter=hash(n.seed,16)-.5;
        n.pace=slot*.17+.072*scatter;
        n.offset=slot*(.111+.024*hash(n.seed,17))+.018*scatter;
        n.phase=hash(n.seed,18)*TAU;
        n.hand=hash(n.seed,19)<.5?-1:1;
        n.handling=1.6*(hash(n.seed,20)-.5)+.84*slot;
        n.shoulder=.81+.38*hash(n.seed,21);
      }
      const f=clamp(p.travel??p.progress??0);
      const staggerEnvelope=4*f*(1-f);
      const lag=!e.reduced&&started&&m.hp>0?
        -staggerEnvelope*staggerEnvelope*(row.unityGait?count===1?0:count===2?.034:.153:1)*(n.offset+.009*Math.sin(TAU*f+n.phase)):0;
      n.travel=f-lag;
      const ax=(u.ix-u.x||0)*lag,az=(u.iy-u.y||0)*lag;

      let tx=c*ox+s*oz+ax,tz=c*oz-s*ox+az;
      if(row.unityGait){
        const spanX=count===3?.272:count===2?.251:.024;
        const spanZ=count===3?.283:count===2?.116:.024;
        tx=clamp(dx+tx,-spanX,spanX)-dx;
        tz=clamp(dz+tz,-spanZ,spanZ)-dz;
      }
      // A squad can finish its crossing after one member falls. Keep the
      // casualty on the ground where the hit landed, even if the surviving
      // members turn, leave the tile or receive a new network snapshot.
      const state=row.postures[n.index]??={};
      const px=p.x+dx,pz=p.y+dz;
      if(m.hp>0){
        state.groundX=px+tx;state.groundZ=pz+tz;
        state.fallen=null;
      }else if(Number.isFinite(m.fellAt)&&time>=m.fellAt){
        if(state.fallen?.at!==m.fellAt){
          const k=dt>0?clamp((time-m.fellAt)/dt):0;
          const x=px+tx,z=pz+tz;
          const struck=Math.abs(m.impact?.at-m.fellAt)<.001&&
            Number.isFinite(m.impact.sx)&&Number.isFinite(m.impact.sy);
          state.fallen={at:m.fellAt,x:x+k*((state.groundX??x)-x),
            z:z+k*((state.groundZ??z)-z),start:state.sample?.slice(),
            source:struck?Math.atan2(m.impact.sx-x,m.impact.sy-z):null};
        }
        tx=state.fallen.x-px;tz=state.fallen.z-pz;
      }
      n.pivot.position.set(c*tx-s*tz,height(e,p.x+dx+tx,p.y+dz+tz)-base,s*tx+c*tz);

      const shot=m.strike,age=row.effects?.age(shot,time)??time-(shot?.at??-100);
      // A shot briefly takes priority over the march. Never rotate the
      // other two members to follow it or sample a future shot.
      const focus=age>=0&&age<(started?.34:u.mode==='combat'?(u.cadence||2.35):.86);
      const ready=report&&report!==shot&&m.nextAt>time&&m.nextAt-time<.4;
      const cue=ready?report:focus?shot:null;
      const gx=(cue?cue.tx:mine?.[0]??watch?.x)-p.x-dx-tx;
      const gz=(cue?cue.ty:mine?.[1]??watch?.y)-p.y-dz-tz;
      // The hips absorb the turn after the gaze commits. Keep the path
      // continuous when a new order replaces the original mid-pivot.
      const old=row.bearings[n.index];
      let track=row.arcs[n.index];
      // Fan out the outside sentries. Their assigned bearing contracts on
      // the march and yields completely to any real target or mining job.
      const edge=row.unityGait&&count>1&&!e.reduced?Math.sign(spot[0]-spot[1]):0;
      const patrol=edge*(.138+.05*n.shoulder)*(n.tank?.7:u.role==='mining'?.61:1);
      const route=heading+patrol*(1-.82*smooth(row.stepClock.mix));
      const facing=gx*gx+gz*gz>.0025?Math.atan2(gx,gz):
        started||old==null||row.unityGait&&!cue&&!watch&&!mine&&u.mode!=='combat'?route:track?.to??old;
      const free=m.hp>0&&!exit&&!e.reduced;
      const wanted=free?facing:old??facing;
      const gap=arc(wanted-(old??wanted)),amount=Math.abs(gap);
      let goal=old??wanted;
      if(!free||old==null){
        row.arcs[n.index]=track=null;
      }else if(dt>0||finishTurn&&track){
        const urgent=focus&&!ready&&(age<.16||shot.at>=previousTime);
        const redirect=dt>0&&(!track||Math.abs(arc(wanted-track.to))>.16);
        if(redirect&&amount<=.115)row.arcs[n.index]=track=null;
        if(amount>.115&&redirect){
          const weight=n.tank?1.22:n.model.locomotion==='beast'?.94:1;
          const length=(.105+.176*Math.sqrt(amount/Math.PI))*weight/(1+n.pace*.54);
          const start=cue?cue.at:started&&!watch?u.stepAt:time;
          // A missed frame can cover the entire turn. Sample a new order
          // from its timestamp, but never replay an old order when tracking
          // a moving target or returning to a route after a shot.
          const marked=Number.isFinite(start)&&start<=time&&start>=previousTime;
          const at=marked?start-(urgent?.006:0):time;
          track=row.arcs[n.index]={from:old,to:wanted,gap,at,
            span:length*(urgent?.78:1),rush:urgent};
        }
        if(track){
          if(finishTurn)track.at-=finishTurn;
          const q=clamp((time-track.at)/track.span);
          const lead=track.rush?0:.13;
          const rotate=smooth((q-lead)/(.84-lead));
          const settle=smooth((q-.42)/.58);
          if(!planning)track.adjust=arc(wanted-track.to);
          const adjust=track.adjust||0;
          goal=track.from+track.gap*rotate+adjust*settle;
          if(q===1)row.arcs[n.index]=track=null;
        }else{
          goal=old+gap*(-Math.expm1(-dt*17*(1+n.pace)));
        }
      }
      n.turn=track;
      row.bearings[n.index]=goal;
      pose(n,row,u,m,p,e,time,current,exit,goal);
    }
    row.g.visible=row.platoon.some(n=>n.pivot.visible);
    const first=row.platoon.find(n=>n.pivot.visible&&n.activity!=='death')??row.platoon.find(n=>n.pivot.visible);
    if(first?.cargo){
      first.deck.updateMatrix();first.pivot.updateMatrix();
      row.cargo.position.copy(first.cargo.position).applyMatrix4(first.deck.matrix).applyMatrix4(first.pivot.matrix);
    }
    if(first)Object.assign(row.g.userData.unitArt,{motion:first.activity,visibleMembers:row.platoon.filter(n=>n.pivot.visible).length});
  }
  function info(i){
    return [...(i?.actorsByUnit||[])].flatMap(([u,row])=>row.platoon?[{
      side:u.side,serial:u.serial,faction:row.faction,role:row.role,tier:row.tier,asset:row.model.id,tracked:row.model.tracked,locomotion:row.model.locomotion,textured:row.model.textured,
      members:row.platoon.map(n=>({index:n.index,visible:n.pivot.visible,mode:n.activity,height:n.h,flash:n.flash.visible,
        bones:n.skeleton.bones.length,phase:n.deck.rotation.toArray().slice(0,3),
        offset:n.pivot.position.toArray(),delay:n.delay,rate:n.rate}))
    }]:[]);
  }
  function freeGpu(){
    records.clear();
    for(const a of templates.values())if(a.fieldKit){
      for(const part of a.bind.attachments)part.geo.dispose();
    }else discardAsset(a.pivot);
    templates.clear();PlatoonGear.dispose();
  }
  function dispose(){
    ended=true;registry.clear();skinHeight.clear();freeGpu();
  }
  return {catalog,elite,reconcile,frame,info,release,freeGpu,dispose};
})();


  function actors(i,e,current,time,showcase){
    const onStage=i.input.id==='stage'&&!showcase&&!e.preview&&current.winner==null;
    const poseTail=onStage?globalThis.CoriumPoseClock.frame(current):0;
    if(!e.preview&&!showcase&&!current.convoyTrial&&i.warmedMatch!==current){
      i.warmedMatch=current;
      unitArt.prefetch?.([...(current.hand||[]),...(current.enemyHand||[]),...(current.squadIds||[]).flat()]);
    }
    const live=[...(current.captains||[]).filter(u=>u.live!==false),...(current.troops||[]).filter(u=>u.hp>0)],terminal=new Map();
    // Loaded models and native actors may play exits; these snapshots
    // do not enter the battle entity list, targeting, collision or victory logic.
    const statuses=unitArt.externalStatus?.()||{};
    if(!e.reduced){
      for(const u of current.fallen||[]){
        const id=u.id||'T-'+(u.faction||current.teams[u.side]);
        const available=id==='T-monarch'||statuses[id]?.status==='ready'||(u.id&&!statuses[id]);
        if((available||u.members?.length)&&time-u.at>=0&&globalThis.CoriumEffects.forScene(current).age(u,time)<Math.min(u.hold??1.05,1.2)){
          // Move the visible rig into its short-lived snapshot. A new
          // deployment with the same portrait always receives a fresh rig.
          if(!i.actorsByUnit.has(u))for(const [old,actor] of i.actorsByUnit){
            if(old.fell&&old.side===u.side&&old.removedAt===u.at&&
              (u.id?old.id===u.id:!old.id&&u.serial!=null&&old.serial===u.serial)){
              i.actorsByUnit.delete(old);i.actorsByUnit.set(u,actor);break;
            }
          }
          terminal.set(u,{name:'death',at:globalThis.CoriumEffects.forScene(current).stamp(u.at)});live.push(u);
        }
      }
      for(const u of current.boarders||[])if(u.id&&(!statuses[u.id]||statuses[u.id].status==='ready')&&time-u.boardAt>=0&&globalThis.CoriumEffects.forScene(current).age(u.boardAt,time)<.58&&!live.includes(u)){terminal.set(u,{name:'retreat',at:globalThis.CoriumEffects.forScene(current).stamp(u.boardAt)});live.push(u)}
    }
    const positions=!e.preview&&!showcase&&current.winner==null&&
      (current.phase==='command'||current.phase==='action')
      ?movement.fieldPositions(live,terminal,time+poseTail,CombatArt.position,statuses,current.teams):null;
    const traffic=!e.reduced&&!showcase&&current.troops?.length>1?crewTraffic(current.troops,time):null;
    const companyFrame=!e.reduced&&!showcase&&!e.preview&&current.phase==='command'?
      {rig:v=>i.actorsByUnit.get(v)?.external?.durations}:null;
    const peerYaw=v=>i.actorsByUnit.get(v)?.fieldFacing?.yaw;
    Platoon.reconcile(i,live);
    const keep=new Set(live);
    for(const [u,row] of i.actorsByUnit)if(!keep.has(u)){clearModelSelection(row);row.monarch?row.texture?.dispose():unitArt.disposeRow?.(row);freeObject(row.g);i.actorsByUnit.delete(u)}
    for(const u of live){
      const faction=u.faction||current.teams[u.side],troop=!u.id;

      if(troop&&u.members?.length&&!showcase&&!e.preview){
        const exit=terminal.get(u),p=exit?u:positions?.get(u)??CombatArt.position(u,time);
        if(!exit&&positions&&!positions.has(u))positions.set(u,p);
        Platoon.frame(i,e,current,u,faction,p,time,exit);
        continue;
      }
      let row=i.actorsByUnit.get(u);
      if(!row){
        row=actorModel(u,faction);
        // Scale once, at the feet, for both rigged crew and the Monarch shuttle.
        if(troop){row.g.userData.trooper=true;row.scale*=.70;row.g.scale.multiplyScalar(.70)}
        // Enlarge the visible elite at the same foot anchor. World-space
        // hit tests and health bars continue to project the actual mesh.
        else if(!e.preview&&!showcase){Platoon.elite(row,faction)}
        i.actorsByUnit.set(u,row);i.actors.add(row.g);
      }
      const exit=terminal.get(u),p=exit?u:showcase?u:positions?.get(u)??CombatArt.position(u,time),lane=troop?(u.lane??u.variant):null,q=worldFoot(e,p,lane);
      if(!troop&&!exit&&!showcase)skillFoot(e,current,u,p,q,time);
      const pass=troop&&!exit&&traffic?.get(u);
      if(pass){
        q.x+=pass.x;q.z+=pass.y;
        q.y=height(e,q.x+fieldMid(e),q.z+fieldMid(e));
      }
      if(row.appearance){row.body.scale.setScalar(1);row.body.rotation.z=0;row.appearance=null}
      row.exit=exit;
      if(row.external?.bounce){
        const light=row.external.bounce.value;
        if(showcase||e.preview)light.set(0,0,0);
        else light.fromArray(i.groundLight.gain);
      }
      if(exit){
        row.mineClock=null;
        updateModelSelection(row,false,u.side);
        if(exit.name==='retreat'&&!e.preview&&!showcase){const h=TerritosWorld.pose(e,u.side);
          const dock=i.ships[u.side]?.g.position||{x:h.wx-fieldMid(e),y:q.y,z:h.wy-fieldMid(e)};
          const route=returnPath(faction,u.recalledAt===exit.at,time-exit.at);
          q.x+=(dock.x-q.x)*route.travel;q.z+=(dock.z-q.z)*route.travel;
          q.y+=(dock.y-q.y)*route.travel+route.lift;
          row.body.scale.setScalar(route.scale);}
        if(exit.name==='death'&&!row.faced&&Number.isFinite(u.sx)&&Number.isFinite(u.sy))row.g.rotation.y=Math.atan2(u.sx-u.x,u.sy-u.y);
        row.g.position.copy(q);if(row.monarch)animateRoyal(i,row,u,time,exit,p,e.reduced);else unitArt.animate(row,u,p,time,e.reduced,showcase,current,exit);continue;
      }
      const age=time-(u.entryAt??-100),fieldElite=!e.preview&&!troop&&!showcase;
      // Match the command clock's endpoint tolerance. For example,
      // (43.5 - 43.2) / .30 is just below one. The next attack already
      // owns that frame. Leave the handoff between two live steps alone.
      if(fieldElite&&p.moving&&!u.locomotion?.exit&&time+1e-8>=u.stepAt+u.stepDuration)p.moving=false;
      // Latch the actual outbound vector once per deployment. +Z is the
      // normalized model front; world X/Z correspond to grid x/y.
      // Do not derive elite launch heading from player/enemy or camera angle.
      if(row.spawnFacing&&row.spawnFacing.at!==u.entryAt)row.spawnFacing=null;
      if(fieldElite&&!row.spawnFacing&&Number.isFinite(u.entryAt)&&age>=0&&u.stepAt==null&&(!row.faced||age<.70)){
        const h=TerritosWorld.pose(e,u.side),dx=u.x-h.wx,dz=u.y-h.wy;
        const hullTop=h.visual&&faction==='union'&&externalCarriers.has(faction)?h.visual.y+externalCarriers.get(faction).bounds.max.y*h.visual.scale:q.y+1.15;
        const dropHeight=faction==='union'&&externalCarriers.has(faction)?Math.max(1.38,hullTop-q.y+.14):0;
        const origin=new T.Vector3(h.wx-fieldMid(e),h.visual?.y??q.y+.53,h.wy-fieldMid(e));
        row.spawnFacing={yaw:Math.atan2(dx,dz),wx:h.wx,wy:h.wy,at:u.entryAt,released:false,dropHeight,
          ground:q.clone(),origin,faction,side:u.side,scale:row.g.scale.y};
      }
      const heading=row.spawnFacing,launch=fieldElite&&heading&&age>=0&&age<.58&&u.stepAt==null&&!u.strike&&!u.impact;
      row.g.userData.dropHeight=0;
      if(launch&&!e.reduced){
        row.appearance=flight(heading,age);
        q.copy(row.appearance.foot);row.g.userData.dropHeight=row.appearance.lift;
      }
      row.g.position.copy(q);const from=troop?{x:u.ix,y:u.iy}:{x:u.sx,y:u.sy};
      const strike=u.strike&&time>=u.strike.at&&time-u.strike.at<.45&&
        !(fieldElite&&movement.afterStrikeStep(u,time));
      const windup=u.windup&&time>=u.windup.at&&time-u.windup.at<(u.windup.duration??.45)+(troop?0:.05)
        &&(troop||!strike||u.strike.at<u.windup.at);
      const preparation=windup?{x:u.windup.tx,y:u.windup.ty}:null;
      const course=p.moving?{x:u.x,y:u.y}:null;
      const facing=fieldElite&&movement.fieldFacing(row,u);
      // Field actors turn on public events. A queued attack can point elsewhere
      // than the resolved strike and can outlive a later movement command.
      let directedCast,directedRelease;
      let aim=windup?preparation:strike?{x:u.strike.tx,y:u.strike.ty}:course;
      if(fieldElite&&!launch&&!e.reduced){
        p.field=true;p.companyFrame=companyFrame;p.peerYaw=peerYaw;p.nearby=positions;
        p.cross=movement.crossBeat(u,current,p,time,i.camera.position);
        if(i.input.id==='stage'&&typeof BattleRead!=='undefined')
          p.relock=movement.relockFrame(u,BattleRead.get(u),time,current);
        p.forced=movement.forcedFrame(u,p,time,current);
        p.miss=p.relock||p.forced?null:movement.missedBeat(u,time);
        // A first attack can fail without a wind-up or a strike. Face its
        // tile during recovery, leaving a live skill free to take priority.
        if(p.miss&&!p.moving&&!windup)aim=p.miss;
      }
      // Aim only at the active cast/release. Never expose a hidden mine's target.
      if(!troop&&!e.reduced){
        const pending=current.castQueue?.findLast(c=>c.unit===u&&c.at>=time);
        const recent=current.skillCues?.findLast(c=>c.phase==='release'&&c.side===u.side&&c.caster!=null&&c.caster===u.deployment&&c.at<=time&&time-c.at<.32&&(!strike||c.at>=u.strike.at));
        // A self-cast has no direction. Its release tile can already be
        // behind the actor when the next step starts during the same cue.
        const directed=recent&&(recent.src?.x!==recent.x||recent.src?.y!==recent.y);
        const target=(pending?.id==='SB02'||pending?.id==='FA05')&&u.side?null:pending?.target??(directed?recent:null);
        if(target&&!(u.side&&target.effect==='trap')&&Number.isFinite(target.x)&&Number.isFinite(target.y)&&Math.hypot(target.x-u.x,target.y-u.y)>.01){
          if(pending&&target===pending.target)directedCast=pending;
          else if(target===recent)directedRelease=recent;
          aim=target;if(fieldElite&&heading&&!launch)heading.released=true;
        }
      }
      const firing=troop&&strike&&time-u.strike.at<(u.strike.duration??.19);
      if(troop&&!firing&&u.mode==='mining'&&current.mines[u.mine])aim={x:current.mines[u.mine][0],y:current.mines[u.mine][1]};
      // Keep the landing heading until the unit acts or settles into its watch.
      if(fieldElite&&heading&&!launch&&(p.moving||u.stepAt!=null||strike||windup||p.miss))heading.released=true;
      const planned=!aim&&(fieldElite?movement.previewAim(u,current.phase):u.order?.to);
      if(planned){
        aim=planned;
        if(heading&&age>=1.26)heading.released=true;
      }
      // A displaced unit skids along the impulse while looking back at the
      // encounter. Its next deliberate movement or cast owns the heading.
      if(p.forced&&aim===course){
        facing.yaw=Number.isFinite(row.lastYaw)?row.lastYaw:p.forced.yaw;
        aim=null;
      }
      if(fieldElite&&!launch&&!e.reduced&&!p.forced&&(!p.moving||aim===course)){
        movement.retreatStep(u,p,current,facing,row.lastYaw,time);
        if(p.moving&&p.backStep)aim=null;
      }
      if(fieldElite&&heading&&(launch||!heading.released))row.g.rotation.y=heading.yaw;
      else if(aim&&Number.isFinite(aim.x)&&Number.isFinite(aim.y)){
        const mining=troop&&!firing&&u.mode==='mining';
        const dx=aim.x-(mining?q.x+fieldMid(e):p.moving?p.x:u.x),dz=aim.y-(mining?q.z+fieldMid(e):p.moving?p.y:u.y);
        if(Math.hypot(dx,dz)>.001)row.g.rotation.y=Math.atan2(dx,dz);
        else if(facing&&!p.moving)row.g.rotation.y=facing.yaw;
      }else if(facing)row.g.rotation.y=facing.yaw;
      else if(Number.isFinite(from.x)&&Number.isFinite(from.y)&&Math.hypot(u.x-from.x,u.y-from.y)>.01)row.g.rotation.y=Math.atan2(u.x-from.x,u.y-from.y);
      else if(!row.faced)row.g.rotation.y=u.side?Math.PI:0;
      // Turn during the plant. Keep a single origin for the whole cue, even
      // on repeated draws of a paused frame. Never delay contact or a cast.
      if(fieldElite&&!launch&&!p.moving&&!e.reduced&&windup&&aim===preparation&&row.faced&&
         Number.isFinite(row.lastYaw)&&Number.isFinite(aim.x)&&Number.isFinite(aim.y)){
        const w=u.windup;
        if(row.pivotAt!==w.at){row.pivotAt=w.at;row.pivotFrom=row.lastYaw}
        const span=Math.min(.15,.78*Math.max(.001,w.duration??.18));
        const progress=(time-w.at)/span;
        if(progress>=0&&progress<1){
          const a=row.g.rotation.y-row.pivotFrom;
          p.sightTurn={arc:Math.atan2(Math.sin(a),Math.cos(a)),t:progress};
        }
        if(progress<1){
          const arc=row.g.rotation.y-row.pivotFrom;
          row.g.rotation.y=row.pivotFrom+Math.atan2(Math.sin(arc),Math.cos(arc))*smooth(progress);
        }
      }else row.pivotAt=null;
      // Turn the chassis through the shortest arc during a change of
      // course. Contact, cast and spawn heading stay frame-accurate.
      if(!e.reduced&&!p.relock&&course&&aim===course&&row.faced&&Number.isFinite(row.lastYaw)&&!launch){
        const a=row.g.rotation.y;
        if(row.turnAt!==u.stepAt||!Number.isFinite(row.turnFrom)){row.turnAt=u.stepAt;row.turnFrom=row.lastYaw}
        const f=smooth(clamp((p.progress??1)/.32));
        p.turn=Math.atan2(Math.sin(a-row.turnFrom),Math.cos(a-row.turnFrom));
        
        const regroup=fieldElite?globalThis.CoriumFieldPolish?.turn(u,p):null;
        row.g.rotation.y=row.turnFrom+p.turn*(regroup??f);
      }else row.turnAt=null;
      if(fieldElite){
        const intercept=strike&&!windup&&u.strike.result==='intercept'&&!directedRelease;
        movement.fieldPivot(row,p,time,current,u,directedCast,intercept?u.strike:directedRelease);
      }
      if(p.relock)row.g.rotation.y=p.relock.yaw;
      // Planning a shot still takes priority. While choosing a cell
      // (no confirmed aim yet) use exactly the same view as during idle.
      const watching=movement.faceNearest(row,u,p,current,positions,time,e.reduced,!!aim||launch);
      if(watching){
        if(heading)heading.released=true;
        row.previewTurn=null;
      }
      // A close-range threat can take the shoulders without snapping the entire stance.
      if(fieldElite&&current.phase==='action'&&!e.reduced&&!launch&&!aim&&!p.moving&&!p.forced&&!p.pivot&&!p.relock&&
         (!heading||heading.released)&&Number.isFinite(row.lastYaw)&&row.watch400!=null&&time>=row.watch400&&time-row.watch400<.2){
        const arc=row.g.rotation.y-row.lastYaw;
        row.g.rotation.y=row.lastYaw+Math.atan2(Math.sin(arc),Math.cos(arc))*(1-Math.exp(-17*(time-row.watch400)));
      }
      row.watch400=time;
      if(facing&&!planned&&!p.moving)facing.yaw=row.g.rotation.y;
      if(fieldElite)movement.commandTurn(row,p,time,!!planned,
        !watching&&!e.reduced&&!launch&&(!heading||heading.released)&&u.side===0&&!p.moving&&(!aim||!!planned));
      row.lastYaw=row.g.rotation.y;row.faced=true;
      if(troop){
        row.mineClock=null;
        if(u.mode==='mining'&&!e.reduced){
          const progress=(u.progress||0)+Math.max(0,time-current.elapsed)*(u.workRate||0);
          row.mineClock={cycles:CombatArt.miningCycles(progress,u.variant),contact:CombatArt.miningContactPhase};
        }
      }
      if(!e.preview&&!showcase&&!e.reduced&&p.moving&&row.external&&e.surface?.standingHeight){
        p.footRelief=footRelief(e,row.g);
      }
      if(row.monarch)animateRoyal(i,row,u,time,null,p,e.reduced);else {
        const display=onStage&&fieldElite&&!launch?globalThis.CoriumPoseClock.sample(u,p,time,current,poseTail):null;
        if(display)unitArt.animate(row,display.u,display.p,display.time,e.reduced,showcase,display.battle);
        else unitArt.animate(row,u,p,time,e.reduced,showcase,current);
      }
      if(!e.preview&&!showcase)globalThis.CoriumBattleArt?.pose(row,u,p,time,e.reduced,current,e.reduced&&fieldElite?movement.missedBeat(u,time):p.miss);
      if(row.appearance){
        row.body.scale.setScalar(Math.max(.001,row.appearance.size));
        row.body.rotation.z=row.appearance.bank;
      }
      if(row.external?.shadow)row.external.shadow.visible=!(row.g.userData.dropHeight>.08||row.appearance?.size<.3);
      if(row.external?.polish)groundActor(row,e,u,current,showcase,p);
    }
    if(!showcase&&!e.preview)crewAwareness(current,time,i.actorsByUnit,e.reduced,i.ships,globalThis.CORIUM_VIEW?.quality==='low');
  }
  // A second, visual-only micro-prop layer. No gameplay registrations,
  // collision shapes, picking objects, or changes to the authoritative map.
  const artRand=(n,j=0)=>{const a=Math.sin(n*127.1+j*311.7+1302)*43758.5453;return a-Math.floor(a)};
  function grassMaterial(i){
    const material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false});
    climate.bendTufts(material,i.wind);
    return material;
  }
  function coastTuftGeometry(){
    const p=[],c=[];
    for(let j=0;j<9;j++){
      const a=j*2.399963,bx=Math.cos(a)*.032,bz=Math.sin(a)*.032;
      const h=.065+.073*artRand(j,1),l=.023+.045*artRand(j,2),w=.008+.006*artRand(j,3),nx=-Math.sin(a)*w,nz=Math.cos(a)*w;
      const mid=[bx+Math.cos(a)*l*.38,h*.52,bz+Math.sin(a)*l*.38],tip=[bx+Math.cos(a)*l,h,bz+Math.sin(a)*l];
      const a0=[bx+nx,0,bz+nz],a1=[bx-nx,0,bz-nz],a2=[mid[0]+nx*.5,mid[1],mid[2]+nz*.5],a3=[mid[0]-nx*.5,mid[1],mid[2]-nz*.5];
      const base=new T.Color(0x4d603b),center=new T.Color(j%3?0x81954a:0x89934d),top=new T.Color(j%3?0xb2bb69:0xd2bf79);
      for(const [v,col] of [[a0,base],[a1,base],[a2,center],[a1,base],[a3,center],[a2,center],[a2,center],[a3,center],[tip,top]]){p.push(...v);c.push(col.r,col.g,col.b)}
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.computeVertexNormals();return g;
  }
  function coastInstances(parent,name,geometry,material,rows){
    if(!rows.length){geometry.dispose();material.dispose();return}
    const m=new T.InstancedMesh(geometry,material,rows.length),o=new T.Object3D();m.name=name;
    for(let k=0;k<rows.length;k++){const r=rows[k];o.position.set(r.x,r.y,r.z);o.rotation.set(r.rx||0,r.angle||0,r.rz||0);o.scale.set(r.sx,r.sy,r.sz);o.updateMatrix();m.setMatrixAt(k,o.matrix);if(r.color!==undefined)m.setColorAt(k,new T.Color(r.color))}
    m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;
    m.computeBoundingSphere();m.userData.ownGeometry=m.userData.ownMaterial=true;parent.add(m);
  }
  function coastScatter(i,e,current){
    if(i.coastDecor)freeObject(i.coastDecor);
    const g=new T.Group();g.name='Coastal art / non-interactive details';i.ground.add(g);i.coastDecor=g;g.scale.set(8/i.boardSize,1,8/i.boardSize);
    const blocks=new Set([...(current.mines||[]),...(current.obstacles||[])].map(a=>a.join(',')));
    const records=[],grass=[],pebbles=[],shells=[];
    // Every decoration anchor is near a tile corner and has a tiny bounded footprint.
    function add(kind,x,y,dx,dz,seed){
      const wx=x-fieldMid(e)+dx,wz=y-fieldMid(e)+dz,z=height(e,x+dx,y+dz),angle=artRand(seed,6)*TAU;
      const info={kind,cell:[x,y],dx,dz,radius:.11,height:.145};
      if(kind==='grass'){
        const size=.77+.23*artRand(seed,3);grass.push({x:wx,y:z+.006,z:wz,sx:size,sy:size,sz:size,angle});
      }else if(kind==='pebble'){
        const size=.041+.020*artRand(seed,5);pebbles.push({x:wx,y:z+.012,z:wz,sx:size,sy:size*.43,sz:size*.7,angle,color:[0xa4a08d,0x8d8877,0xc0ad91][seed%3]});info.radius=.072;info.height=.05;
      }else if(kind==='shell'){
        shells.push({x:wx,y:z+.012,z:wz,sx:.039,sy:.017,sz:.031,angle,color:0xd7c6a5});info.radius=.045;info.height=.035;
      }else if(kind==='wood'){
        const o=new T.Group();o.position.set(wx,z+.01,wz);o.rotation.y=angle;g.add(o);
        // A small broken timber/metal fragment, never a deck or an artificial berth.
        const timber=part(o,box(),mat(0x938369),0,.025,0,.18,.032,.052);timber.rotation.y=.2;
        const scrap=part(o,box(),mat(0x6d756a),.018,.047,.036,.076,.023,.05);scrap.rotation.y=-.38;
        info.radius=.12;info.height=.07;
      }else if(kind==='rope'){
        const o=new T.Group();o.position.set(wx,z+.017,wz);g.add(o);
        const a=part(o,ring(),mat(0x9b8663),0,0,0,.067,.067,.067);a.rotation.x=Math.PI/2;
        const b=part(o,ring(),mat(0xb39a71),.008,.009,0,.048,.048,.048);b.rotation.x=Math.PI/2;
        const tail=part(o,box(),mat(0x8a7657),.075,0,.016,.061,.013,.014);tail.rotation.y=angle;
        info.radius=.12;info.height=.035;
      }
      records.push(info);
    }
    const atlas=q=>Math.floor((q+.5)*8/i.boardSize);
    for(let y=1;y<i.boardSize-1;y++)for(let x=1;x<i.boardSize-1;x++){
      if(blocks.has(x+','+y))continue;
      const k=y*i.boardSize+x,entry=coastPlan.presets[coastPlan.rows[atlas(y)][atlas(x)]];
      const corner=j=>[((j&1)?1:-1)*(.31+artRand(k,j+4)*.025),((j&2)?1:-1)*(.31+artRand(k,j+8)*.025)];
      const j=k%4,p=corner(j);
      if(entry.weights[2]>.26){add('grass',x,y,...p,k);if(entry.weights[2]>.48)add('grass',x,y,...corner((j+2)%4),k+64)}
      else if(entry.detail==='wood')add('wood',x,y,...p,k);
      else if(entry.detail==='debris')add('rope',x,y,...p,k);
      else if(entry.weights[3]>.15||entry.detail==='gravel'||artRand(k,2)>.38)add('pebble',x,y,...p,k);
      else if(entry.weights[0]>.6)add('shell',x,y,...p,k);
      if(entry.weights[3]>.43)add('pebble',x,y,...corner((j+1)%4),k+128);
    }
    const stoneMat=()=>new T.MeshStandardMaterial({color:0xffffff,roughness:1,flatShading:true});
    coastInstances(g,'Interior coastal grass',coastTuftGeometry(),grassMaterial(i),grass);
    coastInstances(g,'Interior pebbles',new T.IcosahedronGeometry(1,0),stoneMat(),pebbles);
    coastInstances(g,'Small shells',new T.SphereGeometry(1,7,4),stoneMat(),shells);
    i.coastDecorInfo=records;
  }
  // Static Blender batches have identity transforms and double-sided triangles.
  // Index their XZ footprints just for the two downward placement passes. Keep
  // the original group/triangle order for ties. Never used for gameplay picks.
  function coastSampler(groups){
    const bins=new Map(),a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
    const point=new T.Vector3(),normal=new T.Vector3(),ray=new T.Ray();
    ray.direction.set(0,-1,0);
    for(const group of groups){
      if(!/^(?:Sandstone |V013 shore blend|V010 rock kit )/.test(group.name))continue;
      const kit=group.name.startsWith('V010 rock kit '),p=group.positions,idx=group.indices;
      for(let j=0;j<idx.length;j+=3){
        a.fromArray(p,idx[j]*3);b.fromArray(p,idx[j+1]*3);c.fromArray(p,idx[j+2]*3);
        const x0=Math.floor(Math.min(a.x,b.x,c.x)),x1=Math.floor(Math.max(a.x,b.x,c.x));
        const z0=Math.floor(Math.min(a.z,b.z,c.z)),z1=Math.floor(Math.max(a.z,b.z,c.z));
        for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){
          const key=x+','+z;
          if(!bins.has(key))bins.set(key,[]);
          bins.get(key).push(p,idx[j]*3,idx[j+1]*3,idx[j+2]*3,kit);
        }
      }
    }
    return (x,y,z,withKit)=>{
      const rows=bins.get(Math.floor(x)+','+Math.floor(z));
      if(!rows)return;
      ray.origin.set(x,y,z);
      let best=null;
      for(let k=0;k<rows.length;k+=5){
        if(!withKit&&rows[k+4])continue;
        const p=rows[k];
        a.fromArray(p,rows[k+1]);b.fromArray(p,rows[k+2]);c.fromArray(p,rows[k+3]);
        if(!ray.intersectTriangle(a,b,c,false,point)||y-point.y>4||best&&point.y<=best.y)continue;
        best={y:point.y,slope:Math.abs(T.Triangle.getNormal(a,b,c,normal).y)};
      }
      return best;
    };
  }
  // Exterior decorations never share a cell with a destructible prop.
  // Keep their GPU buffers with the stage, not with the interior scatter.
  function coastRim(i,sample){
    const g=new T.Group(),edgeGrass=[],edgeStones=[];
    g.name='Coastal art / outer rim';i.ground.add(g);
    for(const sx of [-1,1])for(const sz of [-1,1])for(let j=0;j<17;j++){
      const seed=(sx+2)*100+(sz+2)*20+j,x=sx*(4.21+.54*artRand(seed,1)),z=sz*(4.12+.53*artRand(seed,2));
      const hit=sample(x,2,z,false);
      if(!hit||hit.y<-.48||hit.slope<.53)continue;
      const size=1.+.82*artRand(seed,3);
      edgeGrass.push({x,y:hit.y+.012,z,sx:size,sy:size,sz:size,angle:artRand(seed,5)*TAU,color:j%4===0?0xffe787:0xfffcd6});
      if(j%2===0)edgeStones.push({x:x+sx*.06,y:hit.y+.024,z:z+sz*.045,sx:.059,sy:.027,sz:.046,angle:artRand(seed,6)*TAU,color:0xb6a48b});
    }
    coastInstances(g,'Exterior coastal grass',coastTuftGeometry(),grassMaterial(i),edgeGrass);
    coastInstances(g,'Exterior pebbles',new T.IcosahedronGeometry(1,0),new T.MeshStandardMaterial({color:0xffffff,roughness:1,flatShading:true}),edgeStones);
    i.coastExteriorCount=edgeGrass.length+edgeStones.length;
  }
  // Additional sediment ledges and tide debris are noninteractive geometry.
  // Sample the true exterior surface; never place them on the 8x8 or site fronts.
  function beddingRockGeometry(){
    const p=[],colors=[],sides=9,levels=[0,.17,.40,.68,1],radii=[.78,1,.91,.76,.46];
    const palette=[0x8b7b67,0xae987a,0x796f62,0xc5b195];
    const v=(j,k)=>{
      const a=k*TAU/sides+.10*Math.sin(j*1.9),r=radii[j]*(.86+.13*artRand(k,77));
      return [Math.cos(a)*r+.08*j/4,levels[j]+(j===0||j===4?0:.035*Math.sin(k*1.7+j)),Math.sin(a)*r];
    };
    function tri(a,b,c,n,k){const color=new T.Color(palette[n%4]).multiplyScalar(.94+.08*artRand(k,n));for(const q of [a,b,c]){p.push(...q);colors.push(color.r,color.g,color.b)}}
    for(let k=0;k<sides;k++){
      const n=(k+1)%sides;for(let j=0;j<4;j++){tri(v(j,k),v(j+1,k),v(j,n),j,k);tri(v(j,n),v(j+1,k),v(j+1,n),j,k)}
      tri(v(4,k),[.08,1,0],v(4,n),3,k);
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();return g;
  }
  function coastExterior(i,sample){
    const group=new T.Group();group.name='Natural exterior / sediment and intertidal details';i.ground.add(group);
    const records=[],ledges=[],stones=[],grass=[],shells=[];
    const occupied=[];
    // Conservative all-heading projection envelope, including each prop's
    // full bounding radius and height. Reserve all four central site corridors.
    for(let k=0;k<520;k++){
      if(records.length>=34)break;
      const a=k*2.39996323,r=4.5+3.05*artRand(k,23),x=Math.cos(a)*r,z=Math.sin(a)*r;
      if(maxAbs(x,z)<4.42||Math.min(Math.abs(x),Math.abs(z))<2.78)continue;
      const hit=sample(x,2.5,z,true);if(!hit)continue;
      const {y:h,slope}=hit;
      if(h<-1.03||h>.21||slope<.32)continue;
      const kind=h<-.63?(k%3===0?'shell':'tidalStone'):k%4===0?'grass':'ledge';
      const radius=kind==='ledge'?.115+.045*artRand(k,2):kind==='grass'?.095:.065;
      const high=kind==='ledge'?.105+.065*artRand(k,5):kind==='grass'?.135:.045;
      const reach=Math.max(Math.abs(h),Math.abs(h+high))*1.54;
      const clearance=maxAbs(x,z)-radius-reach-4;
      if(clearance<.045||occupied.some(o=>Math.hypot(o.x-x,o.z-z)<o.radius+radius+.09))continue;
      occupied.push({x,z,radius});const angle=artRand(k,4)*TAU;
      records.push({kind,x,z,ground:h,radius,height:high,clearance});
      if(kind==='ledge')ledges.push({x,y:h-.025,z,sx:radius,sy:high,sz:radius*.72,angle});
      else if(kind==='grass')grass.push({x,y:h+.007,z,sx:.95,sy:.95,sz:.95,angle});
      else if(kind==='shell')shells.push({x,y:h+.014,z,sx:.035,sy:.018,sz:.025,angle,color:0xd2c5aa});
      else stones.push({x,y:h+.018,z,sx:.051,sy:.029,sz:.046,angle,color:[0x857e6b,0xa29c83,0x777a6e][k%3]});
    }
    function maxAbs(x,z){return Math.max(Math.abs(x),Math.abs(z))}
    coastInstances(group,'Layered coastal sandstone fragments',beddingRockGeometry(),new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false}),ledges);
    coastInstances(group,'Intertidal wet stones',new T.IcosahedronGeometry(1,1),new T.MeshStandardMaterial({roughness:.63,flatShading:true}),stones);
    coastInstances(group,'Coastal strand shells',new T.SphereGeometry(1,7,4),new T.MeshStandardMaterial({roughness:.83}),shells);
    coastInstances(group,'Exterior dune grasses',coastTuftGeometry(),grassMaterial(i),grass);
    i.exteriorDetails=records;
  }
  function coastContact(g,e,p,radius){
    // A conforming, soft contact shadow without a mobile shadow-map pass.
    const geo=new T.PlaneGeometry(radius*2,radius*2,10,10);geo.rotateX(-Math.PI/2);
    const a=geo.getAttribute('position'),base=height(e,p.x,p.y);
    for(let k=0;k<a.count;k++)a.setY(k,height(e,p.x+a.getX(k),p.y+a.getZ(k))-base+.012);
    a.needsUpdate=true;geo.computeBoundingSphere();
    const m=new T.ShaderMaterial({transparent:true,depthWrite:false,
      vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader:'varying vec2 v;void main(){vec2 q=(v-0.5)*2.0;float d=dot(q,q);float a=0.40*exp(-2.8*d)*(1.0-smoothstep(0.55,1.0,d));gl_FragColor=vec4(0.075,0.063,0.050,a);}'});
    const o=ownMesh(g,geo,m);o.renderOrder=1;
  }
  function coastCrystalGeometry(){
    const positions=[],colors=[];
    const rings=[{y:0,r:.70},{y:.19,r:1},{y:.76,r:.89}];
    const at=(r,j)=>{const a=j*TAU/6;return [Math.cos(a)*r.r,r.y,Math.sin(a)*r.r]};
    const tip=[.22,1,0.08],bottom=new T.Color(0x351453),body=new T.Color(0x9451c6),top=new T.Color(0xeaceff);
    function tri(a,b,c,k){for(const p of [a,b,c]){positions.push(...p);const v=p[1],col=v<.24?bottom.clone().lerp(body,v/.24):body.clone().lerp(top,clamp((v-.24)/.76));col.multiplyScalar(.58+.50*((k%3)/2));colors.push(col.r,col.g,col.b)}}
    for(let j=0;j<6;j++){
      const k=(j+1)%6;
      for(let n=0;n<2;n++){const a=at(rings[n],j),b=at(rings[n],k),c=at(rings[n+1],j),d=at(rings[n+1],k);tri(a,c,b,j);tri(b,c,d,j)}
      tri(at(rings[2],j),tip,at(rings[2],k),j);tri([0,0,0],at(rings[0],j),at(rings[0],k),j);
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();return g;
  }
  function coastRockGeometry(){
    const g=new T.IcosahedronGeometry(1,1),a=g.getAttribute('position');
    for(let k=0;k<a.count;k++){
      const x=a.getX(k),y=a.getY(k),z=a.getZ(k),f=1+.075*Math.sin(x*14.9+y*8.3+z*10.2)+.047*Math.cos(x*6.9-y*13.2+z*9.7);
      a.setXYZ(k,x*f,y*f,z*f);
    }g.computeVertexNormals();return g;
  }
  // Instances share one prism in object space. Keep that coordinate system
  // for the facet shader and Raycaster's contact point on every crystal.
  function oreBatch(g,name,geometry,material,transforms){
    const body=new T.InstancedMesh(geometry,material,transforms.length),o=new T.Object3D();
    body.name=name;
    transforms.forEach(({x,y,z,rx=0,ry=0,rz=0,sx,sy,sz,color},j)=>{
      o.position.set(x,y,z);o.rotation.set(rx,ry,rz);o.scale.set(sx,sy,sz);o.updateMatrix();
      body.setMatrixAt(j,o.matrix);
      if(color!=null)body.setColorAt(j,new T.Color(color));
    });
    body.castShadow=body.receiveShadow=true;
    body.computeBoundingBox();body.computeBoundingSphere();
    g.add(body);
    return body;
  }
  function crystalHalo(g){
    const key='ore-halo';
    if(!materials.has(key)){
      const m=new T.ShaderMaterial({
        uniforms:{intensity:{value:.58}},transparent:true,depthWrite:false,
        blending:T.AdditiveBlending,toneMapped:false,
        vertexShader:`
          varying vec2 glowUV;
          void main(){
            glowUV=uv*2.-1.;
            vec4 centre=modelViewMatrix*vec4(0.,0.,0.,1.);
            centre.xy+=position.xy;
            gl_Position=projectionMatrix*centre;
          }`,
        fragmentShader:`
          varying vec2 glowUV;
          uniform float intensity;
          void main(){
            vec2 p=floor(glowUV*30.+.5)/30.;
            float r=length(p);
            float halo=pow(max(0.,1.-r),2.);
            float lobe=(1.-smoothstep(.014,.076,abs(p.x)))*.22+(1.-smoothstep(.02,.057,abs(p.y)))*.42;
            float intensityAtPixel=(halo+.32*lobe*max(0.,1.-r))*intensity;
            gl_FragColor=vec4(.72,.17,.98,intensityAtPixel);
          }`
      });
      materials.set(key,m);
    }
    const halo=new T.Mesh(geom('ore-bloom-card',()=>new T.PlaneGeometry(.94,.94)),materials.get(key));
    halo.position.y=.55;halo.name='Corium / refracted light';halo.frustumCulled=false;g.add(halo);
  }
  // Rich and regular deposits are deliberately distinct meshes with the same one-cell collision.
  function mineModel(g,e,p){
    const big=p.rich===true,seed=p.x*17+p.y*43;
    g.userData.mineTier=big?'large':'small';g.userData.mineYield=big?20:10;
    if(isCoast(e.stage)&&coastPlan){g.userData.coastMine=true;coastContact(g,e,p,big?.49:.36)}
    const rgeo=geom('coastal-faceted-rock',coastRockGeometry),cg=geom('coastal-prism',coastCrystalGeometry);
    if(e.master&&!isCoast(e.stage))coastContact(g,e,p,big?.68:.49);
    const palette=e.stage>=16?[0x312638,0x513e51,0x49334f,0xbe694d]:e.stage>=11?[0x314d47,0x497864,0x384256,0x738c6a]:
      e.stage>=6?[0x6a3b3d,0x965847,0x523644,0xba7954]:[0x51455e,0x71637a,0x46394f,0x87758d];
    // Large has its own mineral foundation, tall central spire and radiating crystals.
    const count=big?8:4,rr=big?.29:.17,stones=[];
    for(let j=0;j<count;j++){
      const a=j*TAU/count+seed*.4,r=rr*(.78+.19*artRand(seed,j));
      stones.push({x:Math.cos(a)*r,y:.055,z:Math.sin(a)*r,rx:.13,ry:a,rz:.12,
        sx:big?.125:.10,sy:big?.10:.064,sz:big?.12:.088,color:palette[j%4]});
    }
    stones.push({x:0,y:big?.08:.05,z:0,sx:big?.32:.21,sy:big?.13:.075,sz:big?.31:.20,color:0x51495e});
    oreBatch(g,'Corium / mineral bed',rgeo,mat(0xffffff),stones);
    const key=big?'rich-prism':'regular-prism';
    if(!materials.has(key))materials.set(key,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:big?.29:.43,metalness:.12,emissive:big?0x743cce:0x492176,emissiveIntensity:big?.32:.13}));
    const cm=materials.get(key),n=big?9:3,prisms=[];
    scenery?.finishPrism?.(cm);
    for(let j=0;j<n;j++){
      const a=j*2.399963+seed*.1,r=j===0?0:big?(j<5?.17:.29):.12;
      const h=big?(j===0?.77:j<5?.48+.09*artRand(seed,j):.25+.07*artRand(seed,j)):(j===0?.35:.17+.07*artRand(seed,j));
      const w=big?(j===0?.15:j<5?.10:.065):(j===0?.09:.055);
      prisms.push({x:Math.cos(a)*r,y:big?.10:.065,z:Math.sin(a)*r,
        sx:w,sy:h,sz:w*.92,rx:Math.sin(a)*(j===0?.06:.24),ry:a,rz:Math.cos(a)*(j===0?.06:.22)});
    }
    oreBatch(g,'Corium / faceted ore',cg,cm,prisms).userData.vein=true;
    if(big){
      const seams=[];
      for(let j=0;j<5;j++){
        const a=j*TAU/5;
        seams.push({x:Math.cos(a)*.20,y:.13,z:Math.sin(a)*.20,ry:-a,sx:.13,sy:.012,sz:.025});
      }
      oreBatch(g,'Corium / seams',box(),mat(0xa475df,true),seams);
      if(e.master&&!e.preview)crystalHalo(g);
    }
    g.updateMatrixWorld(true);
    const b=new T.Box3().setFromObject(g,true),s=b.getSize(new T.Vector3());
    g.userData.mineHeight=s.y;g.userData.mineSize=[s.x,s.y,s.z];
  }
  // Separate collision stones from the purple mine bases. Fractured ledges
  // share the cliff atlas, light direction and projection of the island rim.
  function coastProp(g,e,p){
    coastContact(g,e,p,.48);
    const seed=p.x*17+p.y*43,coords=[],tones=[];
    function slab(x,z,w,d,h,angle,variant){
      const sides=8,c=Math.cos(angle),s=Math.sin(angle);
      const rand=n=>artRand(seed+variant*67,n);
      const rings=[[-.08,.81],[.17,1],[.65,.92],[.72,.83],[.91,.79],[1,.57]];
      const levels=rings.map(([y,r],j)=>Array.from({length:sides},(_,k)=>{
        const a=k*TAU/sides+.22*(rand(k)-.5),radius=r*(.86+.22*rand(k+10)+.06*rand(k+33+j));
        const u=w*(Math.cos(a)*radius+.16*y),v=d*(Math.sin(a)*radius-.07*y);
        return [x+c*u-s*v,h*(y+.13*(rand(k+21)-.5)-.12*Math.cos(a)*y),z+s*u+c*v];
      }));
      function tri(a,b,c,tone){
        for(const v of [a,b,c]){coords.push(...v);tones.push(tone)}
      }
      for(let k=0;k<sides;k++){
        const n=(k+1)%sides;
        for(let j=0;j<levels.length-1;j++){
          const a=levels[j],b=levels[j+1],tone=[.56,.96,.58,1.03,1.18][j];
          tri(a[k],b[k],a[n],tone);tri(a[n],b[k],b[n],tone);
        }
        tri(levels[5][k],[x,h*1.07,z],levels[5][n],1.26);
      }
    }
    const turn=artRand(seed,2)*TAU;
    slab(-.095,-.04,.292,.276,.47,turn,0);
    slab(.17,.077,.216,.186,.29,turn+.73,1);
    slab(-.11,.23,.156,.113,.17,turn-.36,2);
    slab(.245,-.16,.12,.098,.13,turn+1.5,3);
    for(let k=0;k<5;k++){
      const a=turn+k*2.4;
      slab(.354*Math.cos(a),.354*Math.sin(a),.068,.052,.05+.04*artRand(seed,k),a,k+4);
    }
    const geo=new T.BufferGeometry(),positions=new Float32Array(coords);
    geo.setAttribute('position',new T.BufferAttribute(positions,3));geo.computeVertexNormals();
    coastArtAttributes(geo,{name:'Sandstone obstacle',rgb:[1,1,1],positions,
      normals:geo.getAttribute('normal').array,indices:Uint16Array.from(tones,(_,k)=>k)});
    const uv=geo.getAttribute('coastUV'),color=geo.getAttribute('color');
    for(let k=0;k<tones.length;k++){
      uv.setXY(k,uv.getX(k)*1.22+p.x*.26,uv.getY(k)*1.22+p.y*.31);
      const light=tones[k]*Math.min(1,.64+positions[k*3+1]*3);
      color.setXYZ(k,color.getX(k)*light,color.getY(k)*light,color.getZ(k)*light);
    }
    geo.setAttribute('uv',uv);geo.deleteAttribute('coastUV');geo.deleteAttribute('coastMix');
    ownMesh(g,geo,new T.MeshBasicMaterial({map:cliffTexture,vertexColors:true,side:T.DoubleSide,toneMapped:false})).name='Coastal sandstone cover';
  }
  // The engine can mutate coordinate arrays in place. Snapshot only the
  // primitive coordinates and skip list construction on ordinary frames.
  function sameTiles(saved,tiles,rocks=false){
    const n=tiles?.length||0;
    if(saved.length!==n*2)return false;
    for(let k=0;k<n;k++){
      const p=tiles[k];
      if(saved[k*2]!== (rocks?p.x:p[0])||saved[k*2+1]!== (rocks?p.y:p[1]))return false;
    }
    return true;
  }
  function props(i,e,current,time){
    const layout=i.propLayout,mines=current.mines,obstacles=current.obstacles,rocks=current.environment?.rocks;
    if(!layout||!sameTiles(layout.mines,mines)||!sameTiles(layout.obstacles,obstacles)||!sameTiles(layout.rocks,rocks,true)){
      const list=(mines||[]).map((p,index)=>({kind:'mine',x:p[0],y:p[1],rich:index===0}));
      for(const [x,y] of obstacles||[])list.push({kind:'rock',x,y});
      for(const r of rocks||[])if(!isCoast(e.stage)&&!list.some(p=>p.x===r.x&&p.y===r.y))list.push({kind:'rock',x:r.x,y:r.y});
      if(isCoast(e.stage)&&coastPlan&&!i.coastDecor)coastScatter(i,e,current);
      // Preserve the meshes of unchanged deposits and cover. Reorder the
      // children as before so drawing and HUD queries follow the current map.
      const old=i.props.children.slice();
      for(const p of list){
        const name=p.kind+':'+p.x+','+p.y;
        const at=old.findIndex(g=>g.name===name&&g.userData.rich===p.rich);
        if(at>=0){i.props.add(old.splice(at,1)[0]);continue}
        const g=new T.Group();i.props.add(g);g.position.copy(pos(e,p.x,p.y));g.name=name;g.userData.rich=p.rich;
        if(p.kind==='mine'){mineModel(g,e,p);continue}
        if(isCoast(e.stage)&&coastPlan){coastProp(g,e,p);continue}
        if(i.region){coastContact(g,e,p,.63);regional.obstacle(T,g,e.stage,p,artRand,ownMesh);continue}
        for(let n=0;n<3;n++){const a=n*2.4;part(g,rock(),mat(regions[clamp(Math.floor((e.stage-1)/5),0,3)]?.cliff||0x61717d),Math.cos(a)*.16,.17,Math.sin(a)*.14,.30,.34,.28)}
      }
      for(const gone of old)freeObject(gone);
      const coords=points=>(points||[]).flatMap(p=>[p[0],p[1]]);
      i.propLayout={mines:coords(mines),obstacles:coords(obstacles),rocks:(rocks||[]).flatMap(p=>[p.x,p.y])};
    }
    if(i.region){
      regional.animateProps(i.props,current,e,time);
      for(const prop of i.props.children){
        const body=prop.userData.rock?.body;
        if(body)body.scale.y=1;
      }
    }
    const corona=materials.get('ore-halo');
    if(corona)corona.uniforms.intensity.value=globalThis.CORIUM_VIEW?.quality==='low'?0:
      e.reduced?.68:.68+.08*Math.sin(time*1.7);
    for(const [key,base,amp] of [['rich-prism',.32,.13],['regular-prism',.13,.035]]){
      const m=materials.get(key);if(m)m.emissiveIntensity=base+(e.reduced?0:amp*(.5+.5*Math.sin(time*1.7)));
    }
  }
  function mineInfo(){return (last?.props.children||[]).filter(g=>g.userData.mineTier).map(g=>({name:g.name,tier:g.userData.mineTier,yield:g.userData.mineYield,size:g.userData.mineSize,meshes:g.children.length}));}
  function effect(i,g,color,opacity){
    if(i.used>=220)return null;let m=i.effects[i.used++];
    if(!m){m=new T.Mesh(g,new T.MeshBasicMaterial({transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor}));i.fx.add(m);i.effects.push(m)}
    m.geometry=g;m.material.color.set(color);m.material.opacity=clamp(opacity);m.visible=true;m.rotation.set(0,0,0);m.scale.set(1,1,1);return m;
  }
  function pulse(i,p,color,r,opacity,vertical=false){const m=effect(i,ring(),color,opacity);if(!m)return;m.position.copy(p);m.scale.setScalar(Math.max(.035,r));if(!vertical)m.rotation.x=Math.PI/2}
  function spark(i,p,color,r,opacity){const m=effect(i,crystal(),color,opacity);if(m){m.position.copy(p);m.scale.setScalar(Math.max(.015,r))}}
  function beam(i,a,b,color,r,opacity){const d=b.clone().sub(a),len=d.length();if(len<.001)return;const m=effect(i,cylinder(),color,opacity);if(m){m.position.copy(a).addScaledVector(d,.5);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());m.scale.set(r,len,r)}}
function createReadImpact(){
  const marks=[],leads=new Map();
  let enabled=false;
  function prepare(i,e,current,time,showcase){
    marks.length=0;leads.clear();
    enabled=i.input.id==='stage'&&!showcase&&!e.preview&&!e.reduced&&
      globalThis.CORIUM_VIEW?.particles!==false&&typeof BattleRead!=='undefined';
    if(!enabled)return;
    for(const source of current.captains||[]){
      const cue=BattleRead.get(source);
      if(!cue||!Number.isFinite(cue.x)||!Number.isFinite(cue.y))continue;
      const dt=time-cue.at;
      if(!(dt>=0&&dt<(cue.kind==='predicted'?.46:.235)))continue;
      if(cue.kind==='predicted')leads.set(source,cue);
      else if(cue.kind!=='relock')continue;
      marks.push(cue);
    }
  }
  // Several contact categories can share one receipt. Identify the opening
  // by target AND tick and leave every non-prediction contact untouched.
  function first(target,at){
    if(!enabled)return undefined;
    for(const cue of leads.values())if(cue.target===target&&cue.at===at)return true;
    return false;
  }
  function primary(source,shot){
    if(!enabled)return true;
    const cue=leads.get(source);
    return !!cue&&source.strike?.at===cue.at&&shot.tx===cue.x&&shot.ty===cue.y&&
      (shot.take==null||shot.take===source.strike.take);
  }
  // Close the same four corner marks used to order this attack. Align the
  // squares to the board even when the player has rotated the camera.
  function lock(i,paint,cue,dt,heavy){
    const close=smooth(dt/(heavy?.089:.12));
    const fade=1-smooth((dt-(heavy?.135:.11))/(heavy?.16:.125));
    if(fade<=0)return;
    const r=.455-(heavy?.138:.087)*close;
    const len=(heavy?.225:.181)-.035*close,w=(heavy?.052:.043)*(.65+.35*fade);
    const tone=heavy?(dt<.068?0xffdb76:0xff389b):0x60ffbb;
    for(const a of [-1,1])for(const b of [-1,1]){
      for(let j=0;j<2;j++){
        const bar=effect(i,box(),tone,.93*fade);if(!bar)return;
        const x=a*(r-(j?len:0)*.5),z=b*(r-(j?0:len)*.5);
        bar.position.copy(paint.point(cue.x+x,cue.y+z,.073));
        bar.scale.set(j?len+w:w,.034,j?w:len+w);
      }
    }
  }
  // Short ballistic slivers kick on the second audio transient. Travel
  // direction comes from the source at impact, not the moving actor.
  function shards(i,paint,cue,dt){
    const age=dt-.064;if(age<0||age>.27)return;
    const cx=cue.x-(cue.sx??cue.x),cz=cue.y-(cue.sy??cue.y);
    const angle=Math.atan2(cz,cx),root=paint.point(cue.x,cue.y,.48);
    const low=globalThis.CORIUM_VIEW?.quality==='low';
    for(let j=0;j<(low?4:8);j++){
      const span=.207+.021*(j%4),t=clamp(age/span);if(t>=1)continue;
      const a=angle+(j%2?1:-1)*(.28+.196*(j>>1));
      const dx=Math.cos(a),dz=Math.sin(a),dist=.49+.113*((j*7)%4);
      const path=q=>{
        const p=root.clone(),s=.105+dist*q*(1.78-.78*q);
        p.x+=dx*s;p.z+=dz*s;
        p.y+=(.76+.18*(j%3))*q-1.16*q*q;
        return p;
      };
      const tint=j%3===1?0xff4298:0xffcd63;
      const tail=Math.max(0,t-.24*(1-.62*t));
      if(t>0)paint.ribbon(f=>path(tail+(t-tail)*f),.043*(1-.58*t),tint,1-t*t,.54);
      if(j<4)spark(i,path(t),tint,.054*(1-t),1-t*t);
    }
  }
  function draw(i,paint,time){
    for(const cue of marks){
      const dt=time-cue.at,heavy=cue.kind==='predicted';
      lock(i,paint,cue,dt,heavy);
      if(heavy)shards(i,paint,cue,dt);
    }
  }
  return {prepare,primary,first,draw,info:()=>({predicted:leads.size,relock:marks.length-leads.size})};
}
function extraBudget(pacing,view){
  if(view?.quality==='low'||pacing?.step>1)return 0;
  return view?.fps===30||pacing?.step>0?8:22;
}
// Use the existing pooled scene effects after primary actions. Reserve headroom
// for gameplay cues. Nothing drawn here contributes to traces or selection.
function aftermath400(i,s,time,paint){
  const limited=paint.low||i.pacing?.step>0||globalThis.CORIUM_VIEW?.endurance;
  const cap=Math.min(196,i.used+(limited?10:38));
  if(i.used>=cap||paint.reduced||!paint.particles)return;
  if(!limited&&s.shine400?.length&&s.winner==null){
    for(const [u,row] of i.actorsByUnit){
      const dt=time-u.entryAt;
      if(!u.id||u.side||!u.live||!(dt>=.52&&dt<1.38)||!s.shine400.includes(u.id)||i.used+5>cap)continue;
      const t=(dt-.52)/.86;
      for(let k=0;k<5;k++){
        const a=k*1.257+2*t;
        const v=row.g.position.clone().add(new T.Vector3(.37*Math.sin(a),.11+.63*t,.37*Math.cos(a)));
        paint.spark(v,k%2?0x92faff:0xffdf8b,.036,.9*Math.sin(t*Math.PI));
      }
    }
  }
  if(s.phase!=='action')return;
  const {beam,spark,point,region}=paint;
  const colors=[0x8ce5fb,0xffad6b,0xb4ffb1,0xff7946],dust=colors[region]||colors[0];
  const offset=(at,x,y,z)=>new T.Vector3(at.x+x,at.y+y,at.z+z);
  // Keep simultaneous side impacts spatially distinct even when the body
  // can only take one large recoil. Never synthesize a block or a damage event.
  for(const [u,row] of i.actorsByUnit){
    if(!u.id||!u.live||!row.g.visible)continue;
    const hits=globalThis.CoriumContact400?.get(u);
    if(!hits)continue;
    for(let n=hits.length-1;n>=0&&i.used<cap;n--){
      const hit=hits[n],age=time-hit.at;
      if(age>.24)break;
      if(age<0)continue;
      const t=age/.24,side=(hit.serial%2?1:-1),heavy=hit.kind==='predicted';
      const c=heavy?0xff759d:hit.kind==='intercept'?0x7fc7ff:hit.near?0xffe5ac:0xffb270;
      const at=offset(row.g.position,.18*hit.dx,.31+.047*(hit.serial%4),.18*hit.dy);
      for(let k=0;k<(limited?1:heavy?4:2)&&i.used<cap;k++){
        const turn=k%2?side:-side;
        const arc=f=>{
          const x=f*(.14+.044*k),z=f*turn*(.08+.034*k);
          return offset(at,x*hit.dx-z*hit.dy,f*(.26+.08*k)-.34*f*f,x*hit.dy+z*hit.dx);
        };
        beam(arc(Math.max(0,t-.31)),arc(t+.04),c,.012*(1-t)+.003,.92*(1-t));
      }
    }
  }
  if(limited)return;
  for(const u of s.fallen||[]){
    if(!u.id||time<u.at||time-u.at>1.04)continue;
    const a=time-u.at,base=point(u.x,u.y,.025);
    for(let k=0;k<5&&i.used<cap;k++){
      const angle=k*2.4+u.side,r=.06+.44*(1-Math.exp(-4*a));
      const y=Math.max(0,.31+(1.05+k*.12)*a-4.9*a*a)+.05*Math.abs(Math.sin(16*a))*(1-a);
      const at=offset(base,Math.sin(angle)*r,y,Math.cos(angle)*r);
      beam(at,offset(at,.07*Math.sin(angle+9*a),.04*Math.cos(8*a),.06*Math.cos(angle)),k%2?dust:0xbccbd4,.018,(1-a)*.69);
    }
  }
  for(let side=0;side<2&&i.used<cap;side++){
    const hull=paint.hull(side),life=s.carrierHP?.[side]/s.carrierMaxHP;
    if(!hull||!(life>0&&life<.68))continue;
    for(let k=0;k<(life<.33?6:2)&&i.used<cap;k++){
      const f=(time*.76+k*.387)%1,x=(k%2?1:-1)*.31;
      const a=offset(hull,x+.16*f,.39+f*.62,.17*Math.sin(k*5+time*2));
      spark(a,k%2?0xffac4b:0xff6334,.027*(1-f)+.014,.87*(1-f));
    }
  }
  // Tracks are anchored to casualties still in the match history.
  let marks=0;
  for(let j=s.captains.length-1;j>=0&&i.used<cap&&marks<6;j--){
    const u=s.captains[j];
    if(!u.fell||u.curhp>0||!Number.isFinite(u.removedAt))continue;
    const age=time-u.removedAt;
    if(age<0||age>65)continue;
    marks++;
    const at=point(u.x,u.y,.026);
    const f=Math.min(1,age*2)*(1-age/65);
    beam(offset(at,-.16,0,.07),offset(at,.11,0,-.11),dust,.019,.27*f);
    if(i.used<cap)spark(offset(at,.14,.013,-.09),dust,.038,.27*f);
  }
  for(const [u,row] of i.actorsByUnit){
    if(!u.id||!u.live||u.stepAt==null||!row.g.visible||i.used>=cap)continue;
    const a=time-u.stepAt;
    if(a<0||a>.38)continue;
    const at=point(u.sx??u.x,u.sy??u.y,.022),t=a/.38;
    if(region===0)paint.pulse(at,dust,.08+.22*t,.23*(1-t));
    else for(let k=0;k<3&&i.used<cap;k++){
      const h=region===1?.32*t*(1-t):t*(region===2?.27:.43);
      spark(offset(at,(k-1)*t*.22,h,.11*Math.sin(k*4+t*3)*t),dust,.019+.015*(1-t),.52*(1-t));
    }
  }
}

  function fx(i,e,current,time,shots,showcase,low){
    // The overlay owns strikes, receipts and named abilities. Hide their
    // legacy copies only in this pass. Preserve the original cue/actor objects
    // for motion, UI, network replay and non-roster powers.
    const authored=!showcase&&globalThis.CoriumSkillFX?.active===true;
    if(authored){
      shots=[];
      const owned=c=>!!c?.id&&globalThis.CoriumChoreography?.[c.id.slice(1)]?.skill===c.id;
      const filtered=current.skillCues?.some(owned);
      if(filtered||current.damageCues?.size)current={...current,damageCues:null,
        skillCues:filtered?current.skillCues.filter(c=>!owned(c)):current.skillCues};
    }
    i.used=0;
    const tone=side=>side?0xffa06f:0x8ae8ff;
    const point=(x,y,h=.3)=>pos(e,x,y,h);
    i.trails.begin(i.camera,extraBudget(i.pacing,globalThis.CORIUM_VIEW));
    const lanePoint=(x,y,lane)=>{const foot=worldFoot(e,{x,y},lane);foot.y+=.268;return foot};
    const dangerCells=(cell,r)=>{
      return attackCells({x:cell.x,y:cell.y},r);
    };
    const paint={point,mid:fieldMid(e),lanePoint,dangerCells,crowding:i.skillObjects.crowding(current,time,e.reduced,shots),
      region:Math.floor((e.stage-1)/5),receipts:true,hull:side=>i.ships[side]?.g.position,physical:true,reduced:e.reduced,particles:globalThis.CORIUM_VIEW?.particles!==false,
      ships:e.preview||showcase?null:i.ships,low,
      bay:side=>{const row=i.ships[side];return row?.g.localToWorld(new T.Vector3(0,row.size.y*.48,0))},
      ribbon:i.trails.ribbon,pulse:(...v)=>pulse(i,...v),beam:(...v)=>beam(i,...v),spark:(...v)=>spark(i,...v)};
    for(const sh of shots||[]){
      if(!Number.isFinite(sh.x)||!Number.isFinite(sh.tx))continue;
      // Shots lose one fixed step of life in their birth tick. Interpolate
      // within that tick so the trail starts at the same instant as the pose.
      const step=typeof BATTLE_STEP==='number'?BATTLE_STEP:.05;
      const fraction=clamp((time-current.elapsed)/step);
      const life=(sh.life||0)+(sh.eliteId&&Number.isFinite(fraction)?step*(1-fraction):0);
      if(sh.friendAt!=null&&(time<sh.friendAt||time-sh.friendAt>=sh.duration))continue;
      const t=sh.friendAt!=null?(time-sh.friendAt)/sh.duration:clamp(1-life/(sh.duration||.35)),color=sh.result==='predicted'?0xffd178:(fleet[sh.faction]||fleet.union)[2];
      if(coriumContact(sh)){
        const hit=sh.targetLane!=null?lanePoint(sh.tx,sh.ty,sh.targetLane):point(sh.tx,sh.ty,.40);
        pulse(i,hit,color,.22+t*.42,(1-t)*.84,true);
        continue;
      }
      if(sh.eliteId){
        // Withdrawn deployments remain in the battle history. A late effect
        // without its original rig must use the recorded point, never a new pose.
        const owner=current.captains.find(u=>u.side===sh.side&&u.id===sh.eliteId&&u.deployment===sh.deployment);
        paint.readLead=sh.result!=='predicted'||i.readImpact.primary(owner,sh);
        if(drawStrike(sh,t,i.actorsByUnit.get(owner),paint))continue;
      }
      const a=!sh.eliteId&&sh.lane!=null?lanePoint(sh.x,sh.y,sh.lane):point(sh.x,sh.y,.48);
      const b=sh.targetLane!=null?lanePoint(sh.tx,sh.ty,sh.targetLane):point(sh.tx,sh.ty,.40);
      let tracer=false;
      if(!low&&!sh.eliteId&&!paint.reduced&&paint.particles&&t<.78&&!sh.bypass&&
        !['miss','evade','blocked'].includes(sh.result)&&(!paint.crowding||paint.crowding.size<=6)){
        const arc=sh.kind==='근접',side=sh.side?-1:1;
        tracer=paint.ribbon.extra(f=>{
          const u=arc?f:Math.min(1,.14+1.21*t+.39*f),p=a.clone().lerp(b,u);
          const h=Math.sin(Math.PI*u);
          p.y+=h*(arc?.13:.06);
          if(arc)p.x+=h*side*.14;
          return p;
        },arc?.041:.028,color,.82*(1-t/.78));
      }
      if(sh.kind==='근접'){pulse(i,b,color,.22+t*.42,(1-t)*.84,true)}
      else if(!tracer){const end=a.clone().lerp(b,clamp(t*3));beam(i,a.clone().lerp(end,Math.max(0,t-.22)),end,color,.024*(1-t*.7),.88*(1-t))}
      pulse(i,b,color,.12+.34*t,(1-t)*.7,true);
      // One brief directional accent on actual predicted contact. Use the
      // existing effect pool, with no camera displacement or simulation pause.
      if(sh.result==='predicted'&&paint.readLead&&!e.reduced&&globalThis.CORIUM_VIEW?.particles!==false){
        const k=sh.kind==='근접'?t:(t-.28)/.72;
        if(k>=0&&k<1){
          const angle=Math.atan2(sh.ty-sh.y,sh.tx-sh.x);
          for(const tilt of [-.86,-.36,.36,.86]){
            const dx=Math.cos(angle+tilt),dy=Math.sin(angle+tilt);
            const near=.09+k*.44,far=near+.27*(1-k);
            beam(i,point(sh.tx+dx*near,sh.ty+dy*near,.35+.18*k),
              point(sh.tx+dx*far,sh.ty+dy*far,.54+.19*k),0xffdc78,.018,(1-k)*.96);
          }
        }
      }
    }
    for(const [u,row] of i.actorsByUnit)if(row.mineClock){
      const tile=current.mines?.[u.mine];
      row.mineClock.vein=tile&&i.props.getObjectByName('mine:'+tile[0]+','+tile[1]);
    }
    if(e.sequence?.kind==='result'&&paint.particles&&!e.reduced&&i.input.id==='stage'){
      const finalLoads=BattleFinale.read(current,CFG.goal).deposits;
      if(finalLoads.length)paint.finalDrop=u=>finalLoads.includes(u);
    }
    paint.detail270=!low&&!e.reduced&&paint.particles&&!(i.pacing?.step>0)&&i.used<150&&
      (!paint.crowding||paint.crowding.size<=8);
    i.skillObjects.draw(current,time,paint,i.actorsByUnit);i.stageArrival=!!paint.arriving;
    if(!authored&&!showcase&&!e.preview)globalThis.CoriumBattleArt?.field(current,time,paint,i.actorsByUnit);
    if(current.skillCues?.length||current.passiveCues?.length){
      for(const c of current.skillCues||[]){
        paint.color=tone(c.side);
        const contact=/^P[UABM][0-9]{2}$/.test(c.id)&&coriumContact({id:c.id.slice(1)});
        const arc=contact&&(!c.glyph||['drain','burst','shot'].includes(c.glyph));
        drawSkill(arc?{...c,glyph:'slash'}:c,time-c.at,paint);
      }
      for(const c of current.passiveCues||[])drawPassive(c,time-c.at,paint);
    }
    royalSignals(i,current,point);
    for(const z of current.zones||[]){const side=z.side??z.source?.side??0;if(z.effect==='wall'||z.effect==='flash'||z.effect==='fuse'||(z.effect==='trap'||z.effect==='snare')&&side)continue;if(!Number.isFinite(z.x)||!Number.isFinite(z.y))continue;pulse(i,point(z.x,z.y,.07),tone(side),Math.max(.38,z.radius??z.s?.radius??.5),.30)}
    if(!e.preview&&regional)regional.events(i,e,current,time,{point,pulse,spark,beam,effect,rock,box});
    // The elite rig owns its contact, landing and material fragments.
    for(const u of current.fallen||[]){
      if(u.id||e.reduced||!paint.particles)continue;
      const t=(time-u.at)/.9;
      if(t<0||t>=1)continue;
      pulse(i,point(u.x,u.y,.08),0xffb093,.25+t*.65,(1-t)*.6);
      for(let n=0;n<5;n++){
        const a=n*2.4;
        spark(i,point(u.x+Math.cos(a)*t*.5,u.y+Math.sin(a)*t*.5,.12+Math.sin(t*Math.PI)*.3),0xffcf9b,.055*(1-t),1-t);
      }
    }
    for(const u of current.troops||[]){
      if(u.hp<=0)continue;
      const chip=globalThis.CoriumEffects.forScene(e.state).age(u.chippedAt??-10,time)/.27;
      if(chip>=0&&chip<1&&current.mines?.[u.mine]&&!e.reduced&&paint.particles){
        const [x,y]=current.mines[u.mine],worker=i.actorsByUnit.get(u);
        // Freeze the chip origin when struck, including the last stroke before hauling.
        const face=worker?.oreMark?.mine===u.mine&&worker.oreMark.at===u.chippedAt
          ?worker.oreMark.point:point(x,y,.23);
        for(let n=0;n<5;n++){
          const a=n*2.4+(u.variant||0),q=face.clone();
          q.x+=Math.cos(a)*chip*.26;q.z+=Math.sin(a)*chip*.26;q.y+=Math.sin(chip*Math.PI)*(.11+.037*n);
          spark(i,q,n%2?0xffe0ff:0xc088ff,.049*(1-chip),1-chip);
        }
      }
    }
    for(const side of [0,1]){const ship=i.ships[side]?.g;if(!ship)continue;
      const hit=current.hullHits?.[side],age=(time-(hit?.at??-10))/.42,p=ship.position.clone().add(new T.Vector3(0,.2,0));
      if(!authored&&age>=0&&age<1){pulse(i,p,0xffab70,.4+age*.8,1-age);
        if(hit?.from&&!low&&paint.particles&&!paint.reduced&&age<.68){
          const from=point(hit.from.x,hit.from.y,.42),bay=paint.bay(side)??p;
          const angle=Math.atan2(from.z-bay.z,from.x-bay.x);
          for(const sign of [-1,1])paint.ribbon.extra(f=>{
            const u=age*(.8+.6*f),dist=.11+.48*u;
            const q=bay.clone();
            q.x+=Math.cos(angle+sign*.63)*dist;
            q.z+=Math.sin(angle+sign*.63)*dist;
            q.y+=.84*u-.89*u*u;
            return q;
          },.046,0xffbd76,.96*(1-age/.68));
        }
      }
    }
    // Union-specific presentation: the fused hull stays intact. Thruster glow,
    // braking wash and the fast drop are external, pooled visual effects.
    if(!e.preview&&!e.reduced&&globalThis.CORIUM_VIEW?.particles!==false){
      for(const side of [0,1]){
        const row=i.ships[side],g=row?.g,v=row?.visual,f=v?.flight;
        if(!g?.userData.externalCarrier||!f)continue;
        g.updateMatrixWorld(true);
        const glow=0x8edfff,thrust=f.thrust||0;
        if(thrust>.035){
          // Four rear nozzles from the inspected hull; normalized -Z is aft.
          for(const x of [-.59,.59])for(const y of [-.18,.12]){
            const a=g.localToWorld(new T.Vector3(x,y,-1.42)),b=g.localToWorld(new T.Vector3(x,y,-1.63-.55*thrust));
            beam(i,a,b,glow,.050+.04*thrust,.50+.35*thrust);
            spark(i,a,0xd7f6ff,.075,.75);
          }
        }
        if(f.phase==='brake'||f.phase==='settle'){
          const power=f.phase==='brake'?Math.max(.20,thrust):f.settle;
          for(const x of [-.46,.46])for(const z of [-.75,.75]){
            const a=g.localToWorld(new T.Vector3(x,-.48,z)),b=a.clone().add(new T.Vector3(0,-.33-.32*power,0));
            beam(i,a,b,glow,.055,.48*power);
          }
          pulse(i,g.position.clone().add(new T.Vector3(0,-.60,0)),glow,.52+.35*(1-power),.32*power);
        }
      }
      for(const [u,row] of i.actorsByUnit){
        const h=row.spawnFacing,age=time-(u.entryAt??-100);
        if(!u.id||u.faction!=='union'||!h||!h.dropHeight||u.stepAt!=null||u.live===false||age<0||age>.95)continue;
        const ground=pos(e,u.x,u.y,.022),a=row.g.position;
        if(age<.58){
          const power=clamp(age/.58);
          pulse(i,ground,0x79cdea,.20+.15*power,.20+.40*power);
        }else{
          const t=clamp((age-.58)/.37),op=1-t;
          pulse(i,ground,0x9ae8ff,.20+.58*t,.82*op);
          pulse(i,ground,0xe7f9ff,.10+.31*t,.65*op);
          for(let j=0;j<7;j++){const angle=j*2.4,r=.13+.46*t;spark(i,ground.clone().add(new T.Vector3(Math.cos(angle)*r,.04+Math.sin(t*Math.PI)*.12,Math.sin(angle)*r)),j%2?0x7d9da8:0xcde8ee,.026+.03*op,.47*op)}
        }
      }
    }
    if(!e.preview&&!showcase)regionalDetails(i,e,current,time,paint);
    if(!authored)i.readImpact.draw(i,paint,time);
    if(!e.preview&&!showcase)fieldTraces(i,e,current,time,paint);
    if(!e.preview&&!showcase&&!low&&!e.reduced&&paint.particles&&paint.ribbon&&current.phase==='action')
      if(!authored)globalThis.CoriumBattleArt?.weaponEdges(i.actorsByUnit,paint,time);
    if(!showcase)impactStrokes(i,current,time,paint);
    if(!showcase)skillFinishPass(i,current,time,paint);
    if(!showcase&&!e.preview)finaleStrokes(i,current,time,paint);
    if(!e.preview&&!showcase){
      paint.busy303=i.pacing?.step>0||i.used>150;
      if(!authored)i.trails.cuts303.draw(current,time,paint);
    }
    i.trails.end();
    if(!showcase&&!e.preview)aftermath400(i,current,time,paint);
    for(let n=i.used;n<i.effects.length;n++)i.effects[n].visible=false;
  }
  // Regional details spend only the effect slots left after combat and never
  // enter the pick list. All offsets are in board space, including at 90° yaw.
function fieldTraces(i,e,s,time,paint){
  if(e.reduced||!paint.particles||paint.low||s.phase!=='action'||i.used>=185)return;
  const region=s.environment?.kind;
  if(!region)return;
  const limit=Math.min(i.used+12,190);
  for(const [u,row] of i.actorsByUnit){
    if(i.used+4>limit)break;
    if(!row.g?.visible||u.live===false||u.hp<=0||!(u.stepDuration>0))continue;
    const dt=time-u.stepAt-u.stepDuration*.84;
    if(!(dt>=0&&dt<.39))continue;
    const from=row.g.position,dx=u.x-u.ix,dz=u.y-u.iy,len=Math.hypot(dx,dz);
    if(!len||len>1.45)continue;
    const t=dt/.39,fade=(1-t)**1.5;
    const track=(d,h,f)=>{
      const a=from.clone();
      a.x+=(-dx*f-dz*d)/len;a.z+=(-dz*f+dx*d)/len;a.y+=h+.03;
      return a;
    };
    if(region==='none'){
      // Two swept-back whitecaps, each shedding a falling droplet.
      for(const side of [-1,1]){
        const r=side*(.09+.22*t),h=t*(1-t)*.68;
        paint.beam(track(.08*side,.01,.08),track(r,.016,.21+.19*t),0x7adde6,.021,.67*fade);
        paint.spark(track(r,h,.16+t*.21),0xd3faff,.034+.008*t,.91*fade);
      }
    }else if(region==='rockfall'){
      for(let n=0;n<4;n++){
        const r=(.14+.22*t)*(n%2?1:-1),v=.12+.06*n;
        paint.spark(track(r,v*t*(1-t)*2,.16+v*t),n%2?0xe59463:0xf5ca87,.054-.024*t,.86*fade);
      }
    }else if(region==='vein'){
      for(let n=0;n<3;n++){
        const h=.11+.088*n;
        paint.spark(track(.165*Math.sin(3*t+n*2),t*h*1.5,.12+h),n?0xadffe1:0xffcf8f,.052-.026*t,.93*fade);
      }
    }else if(region==='pulse'){
      for(const side of [-1,1]){
        const d=side*.14,h=t*.24,r=.052*Math.sin(6*t);
        const a=track(d+r,h,.25),b=track(d-r,h+.075,.245);
        paint.beam(a,b,0xff8d43,.017,.86*fade);
        paint.beam(b,track(d+r,h+.14,.23),0xffe298,.012,.71*fade);
      }
    }
  }
}
function skillFinishPass(i,s,time,paint){
  const cues=s.skillCues,orders=s.ultimateCues;
  if((!cues?.length&&!orders?.length)||!paint.particles||paint.low||paint.reduced||
      !paint.ribbon||i.used>=196||!Number.isFinite(time))return;
  const {point,ribbon,spark}=paint;
  const {sin,cos,PI}=Math,tau=2*PI,ice=0x61ceff,fire=0xff8535,leaf=0x67ffc2,gold=0xffcb66;
  const sat=x=>Math.min(1,Math.max(0,x)),ease=x=>1-(1-sat(x))**3;
  const fade=x=>x<=0||x>=1?0:Math.min(1,x*9)*(1-x*x)**2;
  const xy=v=>Number.isFinite(v?.x)&&Number.isFinite(v?.y);
  const axis=(a,b)=>Math.atan2(b.z-a.z,b.x-a.x);
  const offset=(p,a,d,h=0,w=0)=>{
    const r=p.clone();
    r.x+=cos(a)*d-sin(a)*w;r.z+=sin(a)*d+cos(a)*w;r.y+=h;
    return r;
  };
  const arc=(a,b,t,lift)=>{
    const p=a.clone().lerp(b,t);p.y+=4*lift*t*(1-t);return p;
  };
  // This runs after the original warnings, hits, and all critical strips.
  // No more than 16 extra strips in one batch and four existing pool slots.
  let left=16,tips=Math.min(4,196-i.used);
  function stroke(path,width,hue,power,core=.67){
    if(left<=0||!(power>.025&&width>.001))return;
    left--;ribbon(path,width,hue,Math.min(.96,power),core);
  }
  function tip(p,hue,size,power){
    if(tips<=0||!(power>.04)||!spark)return;
    tips--;spark(p,hue,size,power);
  }
  function tracks(p,a,t,hue,radius=.51,skew=0){
    // Opposing open arcs. Their gap leaves the central aim mark visible.
    if(!(t>0&&t<1))return;
    const q=ease(t),k=fade(t);
    for(let n=0;n<2;n++){
      const start=a+n*PI-.98+skew*q;
      stroke(f=>offset(p,start+1.94*f,radius*(.46+.54*q),.025+.07*(1-q)*sin(PI*f)),
        .031+.036*(1-t),hue,.86*k);
    }
  }
  function thread(a,b,t,hue,lift,width=.047){
    if(!(t>0&&t<1))return;
    const head=sat(1.43*t),tail=sat(1.43*t-.43),k=sin(PI*t);
    stroke(f=>arc(a,b,tail+(head-tail)*f,lift),width,hue,k);
  }
  function scatter(p,a,t,hue,count,size){
    // Wide base, short hot tips, ballistic falloff. Vary the parabolas
    // deterministically, including on paused frames and network snapshots.
    if(!(t>0&&t<1))return;
    for(let j=0;j<count&&left;j++){
      const angle=a+j*tau/count,h=(.19+.092*(j%3))*size;
      stroke(f=>{
        const v=t*(.69+.31*f);
        return offset(p,angle,(.13+.54*v)*size,.026+4*h*v*(1-v));
      },.036+.022*(1-t),j%2?0xffdc8f:hue,fade(t));
    }
  }
  function bloom(p,a,t,hue,count=3){
    if(!(t>0&&t<1))return;
    const q=ease(t);
    for(let n=0;n<count&&left;n++){
      const d=a+n*tau/count;
      stroke(f=>offset(p,d+.91*f+.7*q,.08+(.18+.16*q)*sin(f*PI),.04+(.36+.28*q)*f),
        .055,hue,.86*fade(t),.47);
    }
  }
  function flash(p,a,t,hue,weight=1){
    if(!(t>0&&t<1))return;
    const q=ease(t),power=fade(t);
    for(const sign of [-1,1]){
      stroke(f=>offset(p,a,(f-.51)*(.38+.54*q),.3+(.5-f)*.42*sign,.11*sign*sin(f*PI)),
        .069*weight,hue,power);
    }
    tip(offset(p,a,0,.31),hue,.097*weight,power);
  }
  function living(c){
    if(c.caster==null)return null;
    const owner=s.captains?.find(u=>u.live&&u.side===c.side&&u.deployment===c.caster);
    const row=owner&&i.actorsByUnit?.get(owner);
    return row?.g?.visible&&!row.exit?row.g:null;
  }
  // Keep the existing ship, shell and crown animation in charge of timing.
  // Each finisher has a different silhouette, even without colour.
  for(const c of orders||[]){
    const age=time-c.at;
    if(!(age>=0&&age<2.8)||!xy(c)||!left)continue;
    if(c.faction==='union'&&c.tiles?.length===3&&c.tiles.every(xy)){
      const [front,l,r]=c.tiles;
      const a=Math.atan2(front.y-(l.y+r.y)/2,front.x-(l.x+r.x)/2);
      const origin=point(front.x,front.y,.032);
      if(age<2){
        // Two condensation streaks track the actual bomber pass.
        const fly=(age-.91)/1.23;
        if(fly>0&&fly<1){
          for(const sign of [-1,1])stroke(f=>{
            const v=Math.max(0,fly-(1-f)*.26);
            return offset(origin,a,(v-.55)*6-.32,1.24+.19*cos(PI*v),sign*(.26+.11*(1-f)));
          },.063,ice,.75*sin(PI*fly),.4);
        }
        for(let n=0;n<3;n++){
          const p=c.tiles[n],t=(age-1.47-.039*n)/(.53-.039*n);
          if(t>0&&t<1){
            const from=offset(origin,a,-.27+n*.08,1.32),to=point(p.x,p.y,.032);
            stroke(f=>arc(from,to,t*(.7+.3*f),.15),.052,0xffb057,.9*sin(t*PI));
          }
        }
      }else for(const cell of c.tiles){
        // Stay on the three designated cells, even if the targets moved.
        const p=point(cell.x,cell.y,.061),t=(age-2)/.68;
        tracks(p,a,t,fire,.63);
        scatter(p,a+.2,t,fire,3,.91);
      }
    }else if(c.faction==='black_comet'&&age<1.28){
      const hull=paint.hull?.(1-c.side);
      const at=hull?offset(hull,0,0,.39).lerp(point(paint.mid,paint.mid,.54),.38):
        point(c.bank?.x??c.x,c.bank?.y??c.y,.89);
      const lock=sat(age/.37);
      if(lock<1)for(const sign of [-1,1]){
        stroke(f=>offset(at,.53,sign*(.96-.68*lock),(.5-f)*.53,.12*sin(PI*f)),
          .064,fire,.84*sin(PI*lock));
      }
      flash(at,.53,(age-.34)/.36,0xffc25c,1.36);
      scatter(at,1.17,(age-.37)/.84,fire,6,1.2);
    }else if(c.faction==='astra'&&age<1.24){
      const root=point(c.x,c.y,.055);
      bloom(root,.23,age/.9,leaf,4);
      // One return gate at the receiving carrier. The original individual
      // leaves still show which positions were recalled.
      const dock=paint.hull?.(1-c.side);
      if(dock&&c.tiles?.length){
        const v=(age-.58)/.65;
        if(v>0&&v<1){
          const at=offset(dock,0,0,.49);
          for(const d of [-1,1])stroke(f=>offset(at,d*f*PI,.13+.56*(1-v),.42*sin(f*PI)*d),
            .064,leaf,sin(PI*v));
        }
      }
    }else if(c.faction==='monarch'&&age<1.19){
      const model=living(c);
      if(!model)continue;
      const base=model.position,yaw=PI/2-model.rotation.y;
      const q=sat(age/.495);
      if(q<1)for(const d of [-1,1]){
        stroke(f=>offset(base,yaw+d*(.4+1.6*f),.48-.24*q,.065+.91*f*q),
          .052,gold,sin(q*PI));
      }
      tracks(base,yaw,(age-.45)/.68,gold,.62,.26);
      const glow=fade((age-.46)/.41);
      if(glow)tip(offset(base,yaw,0,1.02),gold,.12,glow);
    }
  }
  function skill(c){
    const id=c.id,age=time-c.at,hit=c.phase==='impact';
    if(!(age>=0&&age<.8)||!xy(c)||typeof id!=='string'||paint.crowding?.get(c)>.46)return;
    if(!hit&&c.side&&(id==='SB02'||id==='FA05'||c.effect==='trap'||c.effect==='snare'))return;
    const hue=id[1]==='U'?ice:id[1]==='B'?fire:id[1]==='A'?leaf:id[1]==='M'?gold:
      id==='C08'?0xff6e45:c.side?0xffa578:0x9deaff;
    // A queued cast can be cancelled. An instant cast has no wind-up and
    // must not play the same animation twice on its release tick.
    if(c.phase==='cast'){
      const pending=s.castQueue?.find(v=>v.id===id&&v.at>time&&v.unit?.side===c.side&&
        v.unit.live&&v.unit.deployment===c.caster);
      if(!pending)return;
      const src=living(c)?.position||(xy(c.src)&&point(c.src.x,c.src.y,.05));
      if(!src)return;
      const q=age/(pending.at-c.at),yaw=.31+q*.72;
      for(const sign of [-1,1])stroke(f=>offset(src,yaw+sign*(.3+f*1.64),
        .24+.22*(1-q),.12+.29*q*f),.042,hue,.77*sin(PI*q));
      return;
    }
    if(!hit&&c.phase!=='release')return;
    const b=point(c.x,c.y,.06),src=xy(c.src)?point(c.src.x,c.src.y,.06):b;
    const a=axis(src,b),top=offset(b,a,0,.34),hand=offset(src,a,0,.43);
    if(hit){
      // The impact carries the resolved position, especially for a moving fuse.
      switch(id){
        case 'SU01':tracks(b,0,age/.56,ice,.78);scatter(b,.78,age/.42,ice,4,1.06);break;
        case 'FU05':flash(b,0,age/.33,ice,1.3);break;
        case 'FB02':scatter(b,.4,age/.48,fire,5,1.12);break;
        case 'FB05':scatter(b,a,age/.6,fire,4,.86);tracks(b,a,age/.47,gold,.62);break;
        case 'SB02':scatter(b,a,age/.33,fire,3,.74);break;
        case 'FA01':bloom(b,0,age/.61,leaf);break;
        case 'FA05':bloom(b,a,age/.37,leaf,4);break;
        case 'SM01':if(c.riposte)flash(b,a,(age-.162)/.24,c.inherited?0xfff2ce:gold);break;
        case 'SM02':
          for(let n=0;n<3;n++)tracks(b,a+n*.63,(age-.097*n)/.53,gold,.48+.19*n);
          break;
      }
      return;
    }
    switch(id){
      case 'C01':case 'FM04':
        flash(b,a,age/.29,hue,id==='C01'?1.28:.89);
        tracks(b,a,(age-.046)/.37,hue,.49,id==='FM04'?.91:0);
        break;
      case 'C03':case 'C04':case 'C09':case 'FU04':case 'FB01':case 'FB03':
      case 'SU02':case 'SA02':case 'FM02':case 'FM05':{
        const pushed=id==='C04'||id==='FB01'||id==='FU04'||id==='SU02';
        const from=pushed?b:src;
        const dest=xy(c.landing)?c.landing:pushed?c.arrival:c;
        if(!xy(dest))break;
        const to=point(dest.x,dest.y,.06),yaw=axis(from,to);
        const dodge=id==='C09',swap=id==='SA02',span=dodge?.19:.28;
        const t=sat(age/span),q=t<.09?t*t/.1638:t>.91?1-(1-t)**2/.1638:(t-.045)/.91;
        // Follow the recorded displacement; do not chase a subsequent move.
        if(q>0&&q<1)for(const d of [-1,1]){
          const bank=swap?d*.456:id==='FB03'?.173:id==='FM05'?.078:0;
          stroke(f=>{
            const v=q*(.24+.76*f),at=swap&&d<0?arc(to,from,v,.12):arc(from,to,v,dodge?.04:.1);
            return offset(at,yaw,0,.035+.14*f,d*(dodge?.102:.14)+bank*sin(PI*v));
          },dodge?.031:.049,hue,.78*sin(PI*q));
        }
        tracks(to,yaw,(age-span+.044)/.27,hue,dodge?.33:.43);
        if(swap)tracks(src,yaw,(age-span+.044)/.27,gold,.39);
        // Follow-ups use the additional points written by the resolver.
        if(id==='FM02'&&xy(c.link))flash(point(c.link.x,c.link.y,.06),a,(age-.23)/.26,gold);
        if(id==='FB01'&&c.snag)scatter(to,yaw,(age-.25)/.32,fire,3,.68);
        if(swap&&c.bloom>0)bloom(src,a,(age-.232)/.43,leaf);
        break;
      }
      case 'C05':case 'FU01':{
        const q=ease(age/.28);
        for(let n=0;n<3;n++){
          const d=a+n*tau/3;
          stroke(f=>offset(b,d,.65-.39*q+.17*f,id==='C05'?.53*(1-f):.04),.044,hue,fade(age/.48));
        }
        break;
      }
      case 'C07':case 'FU02':case 'SM01':case 'FA02':case 'FM01':{
        const v=age/.57,r=id==='FU02'?.67:id==='FA02'?.27:.39;
        for(const d of [-1,1])stroke(f=>offset(b,a+d*(.22+2.62*f),r,
          .026+ease(v)*sin(f*PI)*(id==='FM01'?.76:.46)),.047,hue,fade(v));
        break;
      }
      case 'SB01':case 'C08':{
        const q=ease(age/.48);
        for(const d of [-1,1])stroke(f=>offset(b,a+d*(.43+1.2*f),.38-.21*f,
          .04+f*q*(id==='SB01'?.54:.89)),.067,hue,fade(age/.52));
        break;
      }
      case 'FU03':
        thread(hand,top,age/.182,ice,.029);
        if(xy(c.partner))thread(point(c.partner.x,c.partner.y,.5),top,age/.19,ice,.036);
        if(xy(c.link))tracks(point(c.link.x,c.link.y,.06),a,(age-.162)/.36,ice,.39);
        break;
      case 'FA03':bloom(b,a,age/.62,leaf);break;
      case 'FA04':
        for(const target of c.links||[])if(xy(target)&&left)thread(hand,point(target.x,target.y,.33),age/.51,leaf,.35);
        break;
      case 'SA01':case 'FB04':
        flash(b,a,age/.31,hue,.77);
        if(id==='SA01'||c.salvage>0)thread(top,hand,(age-.11)/.41,hue,.24,.058);
        break;
      case 'FM03':thread(hand,top,age/.36,gold,.42);tracks(b,a,(age-.19)/.38,gold,.44,.76);break;
      case 'FB02':case 'FU05':case 'FB05':case 'FA01':case 'SB02':case 'FA05':
        // A flag for arming, not a second explosion. In particular, never
        // draw a persistent line to the old cell of an attached fuse.
        tracks(b,a,age/.34,hue,.31,-.59);
        break;
      case 'SU01':case 'SM02':tracks(b,a,age/.55,hue,.64,.78);break;
    }
  }
  // Prefer a delayed impact or confirmed chain over ordinary launches.
  for(let priority=1;priority>=0&&left;priority--){
    for(let j=(cues?.length||0)-1;j>=0&&left;j--){
      const c=cues[j];
      if(+(c.phase==='impact'||!!c.link||!!c.bloom||!!c.snag)===priority)skill(c);
    }
  }
}
function impactStrokes(i,s,time,paint){
  if(!paint.particles||paint.reduced||paint.low||s.phase!=='action'||!s.skillCues?.length)return;
  const limit=Math.min(196,i.used+8);
  for(let j=s.skillCues.length-1;j>=0&&i.used+4<=limit;j--){
    const c=s.skillCues[j],age=time-c.at;
    if(c.phase!=='impact'||!(age>=0&&age<.38)||!Number.isFinite(c.x)||!Number.isFinite(c.y)||
        paint.crowding?.get(c)>.4)continue;
    if(c.id!=='SU01'&&c.id!=='FB02'&&c.id!=='FA01'&&c.id!=='SM02')continue;
    const p=paint.point(c.x,c.y,.09),t=age/.38,q=1-(1-t)**3;
    const radius=Math.min(1,c.radius||.58);
    const at=(angle,d,h)=>{
      const v=p.clone();
      v.x+=Math.cos(angle)*radius*d;v.z+=Math.sin(angle)*radius*d;v.y+=h;
      return v;
    };
    for(let n=0;n<4;n++){
      const a=n*Math.PI*.5;
      if(c.id==='SU01'){
        // Four square alignment ticks recoil from the orbital beam.
        paint.beam(at(a,.27+.40*q,.018),at(a,.46+.48*q,.018),0x8edfff,.034,.88*(1-t));
      }else if(c.id==='FB02'){
        // Fragments tumble outward and drop back into the blast.
        const angle=a+n*.18+.45,height=(n%2?1.1:1.8)*t*(1-t);
        paint.beam(at(angle,.18+.53*q,height),at(angle+.14*t,.30+.63*q,height+.11-.2*t),
          n%2?0xff843f:0xffd175,.042,.92*(1-t*t));
      }else if(c.id==='FA01'){
        // Paired shoots turn inward as the seed opens.
        paint.beam(at(a+.28*q,.48,.03),at(a+.68*q,.47-.24*q,.04+.45*q),
          n%2?0x69f6ad:0xcaffba,.034,.84*(1-t));
      }else{
        // A single diamond passes underneath the bell's existing rings.
        const d=.39+.54*q;
        paint.beam(at(a,d,.02),at(a+Math.PI*.5,d,.02),0xffcc65,.028,.82*(1-t));
      }
    }
  }
}
  function regionalDetails(i,e,current,time,paint){
    const env=current.environment;
    if(!env||!paint.particles||e.reduced||i.used>=200)return;
    const limit=Math.min(220,i.used+(paint.low?6:15)),p=paint.point;
    if(env.kind==='none'){
      for(const u of current.troops||[]){
        if(i.used+2>limit)break;
        if(!u.carry||u.hp<=0||u.mode!=='back')continue;
        const actor=i.actorsByUnit.get(u)?.g;
        if(!actor?.visible)continue;
        const a=actor.position.clone();a.y+=.024;
        const flicker=.5+.5*Math.sin(time*5+(u.serial||0));
        pulse(i,a,0xc08aff,.16+flicker*.04,.21+.19*flicker);
        const b=a.clone();b.x+=.075;b.z-=.025;b.y+=.045;
        spark(i,b,0xe6baff,.045,.6);
      }
    }else if(env.kind==='rockfall'){
      for(const c of env.cues||[]){
        const t=(time-c.at-0.42)/.8;
        if(c.type!=='fall'||t<0||t>=1)continue;
        for(let n=0;n<7&&i.used<limit;n++){
          const angle=n*2.4+c.x+c.y,r=.35+t*(.25+.035*n);
          const h=.035+.23*4*t*(1-t);
          spark(i,p(c.x+Math.cos(angle)*r,c.y+Math.sin(angle)*r,h),n%2?0xe4ab7d:0xe67e51,.052-.025*t,.84*(1-t));
        }
      }
    }else if(env.kind==='vein'&&env.current!=null&&env.next!=null){
      const a=current.mines[env.current],b=current.mines[env.next];
      if(!a||!b)return;
      const count=paint.low?3:6;
      for(let n=0;n<count&&i.used<limit;n++){
        const t=(time*.32+n/count)%1;
        const x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t+.08*Math.sin(13*t);
        spark(i,p(x,y,.07),n%2?0xb0f3d9:0xdfbaff,.044,.75*Math.sin(t*Math.PI));
      }
    }else if(env.kind==='pulse'&&env.warning){
      const {x,y,size}=env.warning,late=current.phase==='action'?clamp(1-current.left/2):0;
      const strength=.22+.1*Math.sin(time*4)+late*.55;
      const span=size-.22;
      for(let n=0;n<4&&i.used+3<=limit;n++){
        const dx=n%2?-1:1,dy=n<2?1:-1;
        const corner=p(x+(size-1)/2-dx*span/2,y+(size-1)/2-dy*span/2,.065);
        let from=corner;
        for(const [a,b] of [[.16,.05],[.2,.18],[.39,.26]]){
          const to=corner.clone();to.x+=dx*a;to.z+=dy*b;
          beam(i,from,to,0xff8c4e,.024,strength);from=to;
        }
      }
    }
  }
  function sightHints(g,e,scene){
    if(scene.phase!=='command'||typeof selection==='undefined'||!selection?.live||
       selection.side!==0||selection.mode!=='attack'||typeof attackOrigin!=='function')return;
    const u=selection,origin=attackOrigin(u),range=FieldAbilities.stat(u,'rng');
    if(range<2||inOrderBerth(u,origin))return;
    const seen=new Set(),bypass=u.role==='저격',k=Math.max(3,Math.min(7,e.scale*5));
    g.save();g.lineWidth=2;g.lineJoin='round';
    for(const target of scene.captains){
      if(!target.live||target.side===u.side||!basicAttackInRange(origin,target,range))continue;
      const contact={};
      if(lineOfSight(origin,target,false,contact,u,target)||!Number.isFinite(contact.x))continue;
      const key=contact.x+','+contact.y;
      if(seen.has(key))continue;
      seen.add(key);
      const p=e.point(contact.x,contact.y);
      // A broken cross marks cover. The marksman's bent arrow clears it.
      const lines=bypass?[[[-1,.6],[0,-.7],[1,.6]],[[.15,.6],[1,.6],[1,-.3]]]:
        [[[-.8,-.8],[.8,.8]],[[-.8,.8],[.8,-.8]]];
      g.beginPath();
      for(const line of lines)line.forEach(([dx,dy],j)=>g[j?'lineTo':'moveTo'](p.x+k*dx,p.y+k*dy));
      g.lineWidth=4;g.strokeStyle='#081920';g.stroke();
      g.lineWidth=2;g.strokeStyle=bypass?'#c9ff96':'#ffbc87';g.stroke();
    }
    g.restore();
  }
  const GRID_TONES=Object.freeze({
    showcase:{inner:.08,outer:.18},
    idle:{inner:.16,outer:.29},
    targeting:{inner:.23,outer:.35},
    action:{inner:.075,outer:.19}
  });
  function gridAppearance(e,showcase){
    const mode=showcase?'showcase':e.gridMode==='targeting'?'targeting':e.state?.phase==='action'?'action':'idle';
    return {mode,...GRID_TONES[mode]};
  }
  function drawPixelGrid(g,i,e,showcase){
    // Exact datum segments remain. Terrain art is visible during idle and
    // combat. Only actual legal target tiles receive the existing highlight.
    const a=i.gridLine?.geometry.getAttribute('position');if(!a)return;
    const style=gridAppearance(e,showcase);i.gridAppearance=style;
    g.save();g.lineWidth=Math.max(.55,Math.min(.83,e.scale*.68));
    function stroke(outer){
      const ink=e.stage>=16?'223,207,179':e.stage>=6?'39,24,33':'34,44,30';
      g.strokeStyle='rgba('+ink+','+(outer?style.outer:style.inner)+')';g.beginPath();
      for(let k=0;k<a.count;k+=2){
        const x=a.getX(k),z=a.getZ(k),u=a.getX(k+1),v=a.getZ(k+1);
        const rim=(x===u&&Math.abs(x)===i.boardSize/2)||(z===v&&Math.abs(z)===i.boardSize/2);
        if(rim!==outer)continue;
        const p=e.plane(x+fieldMid(e),z+fieldMid(e)),q=e.plane(u+fieldMid(e),v+fieldMid(e));g.moveTo(p.x,p.y);g.lineTo(q.x,q.y);
      }
      g.stroke();
    }
    stroke(false);stroke(true);g.restore();i.overlayGridSegments=a.count/2;
  }
  // Per-actor selection materials: the rest of the faction and the GLB
  // source material remain untouched. No new geometry or gameplay state.
  // Selection is a separate screen-space silhouette; never tint the body.
  function clearModelSelection(row){
    if(row.platoon)Platoon.release(row);row.selected=false;}
  function updateModelSelection(row,on,side){
    row.selected=!!on;
    if(row.eliteScale&&row.outline?.material){
      const c=side?0xff9178:0x87e9ff,r=(on?.347:.302)/row.scale;
      row.outline.material.color.setHex(on?0xdbff8e:c);
      row.outline.material.opacity=on?.98:.72;
      row.outline.scale.set(r,r,.045/row.scale);
      row.outline.visible=row.g.visible&&!row.exit&&!row.g.userData.plannedGhost&&!(row.g.userData.dropHeight>.1);
      return;
    }
    if(row.outline&&!row.monarch){
      row.outline.material.color.setHex(side?0xff9178:0x7ce6ef);
      row.outline.material.opacity=.72;
      row.outline.scale.set(.205,.205,.060);
    }
  }
  // Keep the planned destination readable over bright coast terrain while
  // leaving the unit at its current position fully opaque.
  const planGhostOpacity=.68;
  function disposeGhost(row){row.monarch?row.texture?.dispose():unitArt.disposeRow?.(row);freeObject(row.g);}
  function clearPlanGhosts(i){for(const row of i.planGhosts.values())disposeGhost(row);i.planGhosts.clear();}
  function updatePlanGhosts(i,e,current,time,showcase){
    const routes=!showcase&&!e.preview&&current.phase==='command'?e.plannedMoves:new Map();
    const active=routes||new Map();
    for(const [u,row] of i.planGhosts)if(!active.has(u)||u.live===false){disposeGhost(row);i.planGhosts.delete(u)}
    for(const [u,path] of active){
      if(!path?.length||!u.live||u.side!==0)continue;
      const end=path.at(-1),before=path.at(-2)||u;
      let row=i.planGhosts.get(u);
      if(!row){
        row=actorModel(u,u.faction);i.planGhosts.set(u,row);i.actors.add(row.g);
        row.g.name='planned-movement:'+u.id;row.g.userData.plannedGhost=true;
        Platoon.elite(row,u.faction||current.teams[u.side]);
      }
      row.g.position.copy(pos(e,end.x,end.y,.018));row.g.rotation.y=Math.atan2(end.x-before.x,end.y-before.y);
      row.destination={x:end.x,y:end.y};
      if(row.monarch)animateRoyal(i,row,u,time);else unitArt.animate(row,u,{x:end.x,y:end.y,moving:false},time,true,true,current);
      if(!row.g.visible)continue; // Approved GLB pending: never reveal old art.
      if(!row.ghostStyled){
        row.body.traverse(mesh=>{
          if(!mesh.isMesh||mesh===row.cargo)return;
          const old=mesh.material,clones=(Array.isArray(old)?old:[old]).map(m=>{
            const copy=row.monarch?m:m.clone();
            copy.transparent=true;copy.opacity=planGhostOpacity;copy.depthWrite=false;
            if(copy.color)copy.color.lerp(new T.Color(0x8addeb),.34);
            if(copy.isMeshStandardMaterial){copy.roughness=1;copy.metalness=0;copy.emissive.setHex(0x277e98);copy.emissiveIntensity=.36}
            row.ghostMaterial=copy;copy.needsUpdate=true;return copy;
          });
          mesh.material=Array.isArray(old)?clones:clones[0];mesh.userData.ownMaterial=true;
          // All body materials come from shared source art; do not dispose them.
        });
        row.ghostStyled=true;
      }
      row.cargo.visible=false;row.outline.visible=false;if(row.external?.shadow)row.external.shadow.visible=false;
      row.g.updateMatrixWorld(true);
    }
  }
  function commandArtInfo(){
    const i=last;if(!i)return null;
    return {selected:[...i.actorsByUnit].filter(([u,row])=>row.selected).map(([u,row])=>({id:u.id,side:u.side,materialMeshes:0,outlineOnly:true,visible:row.g.visible})),
      ghosts:[...i.planGhosts].map(([u,row])=>({id:u.id,side:u.side,destination:row.destination,visible:row.g.visible,styled:!!row.ghostStyled,external:!!row.external,signature:row.g.userData.unitArt?.signature,opacity:row.ghostMaterial?.opacity}))};
  }
  // Battle, skill previews and the dossier share one miniature sampling grid
  // and the same display-space luminance steps.
  const miniatureStyle=Object.freeze({
    ratio:dpr=>Math.min(dpr,.96),
    bands:20, strength:.44,
    get shader(){return luminanceShader(this)}
  });
  function luminanceShader(style){
      return `float lum=dot(gl_FragColor.rgb,vec3(0.2126,0.7152,0.0722));
        float band=floor(lum*${style.bands}.0+0.5)/${style.bands}.0;
        gl_FragColor.rgb=clamp(gl_FragColor.rgb+vec3((band-lum)*${style.strength}),0.0,1.0);`;
  }
  // Small crew share the same lighting but use a finer grid on dense displays.
  // Only the crew use this extra color/depth target. The base pass still owns
  // the terrain and the elite selection mask.
  const crewStyle=Object.freeze({
    ratio:dpr=>Math.min(dpr,1.44),bands:24,strength:.32,
    get shader(){return luminanceShader(this)}
  });
  function drawCrew(i,pp,w,h,ratio){
    const renderer=i.renderer,width=Math.max(1,Math.round(w*ratio)),height=Math.max(1,Math.round(h*ratio));
    if(!pp.crew){
      const target=new T.WebGLRenderTarget(width,height,{type:pp.target.texture.type,
        minFilter:T.NearestFilter,magFilter:T.NearestFilter,generateMipmaps:false});
      target.depthTexture=new T.DepthTexture(width,height,T.UnsignedIntType);
      target.depthTexture.minFilter=target.depthTexture.magFilter=T.NearestFilter;
      const material=new T.ShaderMaterial({
        transparent:true,depthTest:true,depthWrite:true,depthFunc:T.LessEqualDepth,
        uniforms:{colorMap:{value:target.texture},depthMap:{value:target.depthTexture},eliteMask:{value:pp.mask.texture},eliteDepth:{value:pp.mask.depthTexture},focus:{value:new T.Vector4()},enableCrewFade:{value:0}},
        vertexShader:pp.material.vertexShader,
        fragmentShader:`varying vec2 vUv;
          uniform sampler2D colorMap,depthMap,eliteMask,eliteDepth;
          uniform vec4 focus;uniform float enableCrewFade;
          void main(){
            vec4 c=texture2D(colorMap,vUv);
            if(c.a<0.01)discard;
            gl_FragDepth=texture2D(depthMap,vUv).r;
            gl_FragColor=vec4(c.rgb/c.a,c.a);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
            ${crewStyle.shader}

            if(enableCrewFade>.5){
              vec4 elite=texture2D(eliteMask,vUv);
              float nearFocus=1.-smoothstep(.35,1.,length((vUv-focus.xy)*focus.zw));
              float overlap=step(.5,elite.a)*step(gl_FragDepth,texture2D(eliteDepth,vUv).r);
              gl_FragColor.rgb*=1.-.28*nearFocus;
              gl_FragColor.a*=mix(1.-.20*nearFocus,mix(.32,.16,step(.8,elite.r)),overlap);
            }
          }`
      });
      const scene=new T.Scene(),quad=new T.Mesh(pp.quad.geometry,material);
      quad.frustumCulled=false;scene.add(quad);pp.crew={target,material,scene};
    }
    const {target,scene}=pp.crew;
    const fade=pp.crew.material.uniforms;
    fade.enableCrewFade.value=i.hasPlatoons&&i.hasFieldElites?1:0;
    fade.focus.value.copy(pp.focus);
    target.setSize(width,height);
    renderer.setRenderTarget(target);renderer.clear(true,true,true);
    renderer.render(i.scene,i.camera);
    renderer.setRenderTarget(null);renderer.render(scene,pp.camera);
  }
  // Use the resolved landscape color only. Keep depth, tactical picking,
  // the miniature layer, effects and the full-resolution HUD untouched.
  function landscapePass(i,pp){
    if(preview||i.e.preview||globalThis.CORIUM_VIEW?.quality==='low')return;
    const w=i.canvas.width,h=i.canvas.height;
    let pass=pp.landscape;
    if(!pass){
      const material=new T.ShaderMaterial({
        depthTest:false,depthWrite:false,toneMapped:false,transparent:true,
        uniforms:{art:{value:null},mixAmount:{value:0}},
        vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader:`uniform sampler2D art;
          uniform float mixAmount;
          void main(){
            // Nearest sample per 2x2 block, mixed over the original artwork.
            ivec2 p=ivec2(gl_FragCoord.xy)/2*2;
            vec3 tile=texelFetch(art,p,0).rgb;
            gl_FragColor=vec4(tile,mixAmount);
          }`
      });
      const scene=new T.Scene(),quad=new T.Mesh(pp.quad.geometry,material);
      quad.frustumCulled=false;scene.add(quad);
      pass=pp.landscape={scene,material,texture:null};
    }
    if(pass.texture?.image.width!==w||pass.texture?.image.height!==h){
      pass.texture?.dispose();
      pass.material.uniforms.art.value=pass.texture=new T.FramebufferTexture(w,h);
    }
    // A 2x2 block covers more of the world on lower-density displays.
    pass.material.uniforms.mixAmount.value=.16*Math.min(2,i.ratio);
    i.renderer.copyFramebufferToTexture(pass.texture);
    i.renderer.render(pass.scene,pp.camera);
  }

  // Preserve the actual depth of solid terrain in the small actor framebuffer,
  // then composite its nearest-filtered color AND depth before drawing VFX.
  // Resolve the world effects on the same grid as the miniatures. By now the
  // actor color is on screen, so reuse its attachment AND its terrain depth.
  // Keep the crew silhouette and the independent HUD at their original sizes.
  function pixelEffects(i,pp,refine){
    pp.fxActive=i.fx.children.some(m=>m.visible);
    if(!pp.fxActive)return;
    const r=i.renderer;
    if(!pp.fxScene){
      const material=new T.ShaderMaterial({
        transparent:true,premultipliedAlpha:true,depthTest:false,depthWrite:false,
        uniforms:{colorMap:{value:pp.target.texture}},
        vertexShader:pp.material.vertexShader,
        fragmentShader:`varying vec2 vUv;
          uniform sampler2D colorMap;
          void main(){
            vec4 raw=texture2D(colorMap,vUv);
            float light=max(max(raw.r,raw.g),raw.b);
            if(max(raw.a,light)<.001)discard;
            // The stored RGB is already premultiplied. Pure emission has
            // zero coverage and must add light without erasing the backdrop.
            float coverage=max(raw.a,min(1.,sqrt(light)));
            gl_FragColor=vec4(raw.rgb/max(.001,coverage),1.);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
            ${miniatureStyle.shader}
            gl_FragColor=vec4(gl_FragColor.rgb*coverage,raw.a);
          }`
      });
      const quad=new T.Mesh(pp.quad.geometry,material);
      quad.frustumCulled=false;pp.fxScene=new T.Scene();pp.fxScene.add(quad);
      pp.fxMaterial=material;
    }
    r.setRenderTarget(pp.target);
    r.clear(true,false,false);
    if(refine){
      const m=pp.crew.material;
      m.colorWrite=false;
      try{r.render(pp.crew.scene,pp.camera)}finally{m.colorWrite=true}
    }
    r.render(i.scene,i.camera);
    r.setRenderTarget(null);
    r.render(pp.fxScene,pp.camera);
  }
function selectionWindow(i,pp){
  const region=pp.material.uniforms.selectionWindow.value;
  for(const [u,row] of i.actorsByUnit){
    if(!row.selected||!row.g.visible)continue;
    const b=i.unitHud?.get(u)?.body;
    if(!b){region.set(0,0,1,1);return row}
    const dx=3/pp.width,dy=3/pp.height;
    region.set(b.left/i.w-dx,1-b.bottom/i.h-dy,b.right/i.w+dx,1-b.top/i.h+dy);
    return row;
  }
}
  function actorPixelPass(i,w,h){
    const r=i.renderer,scene=i.scene,cam=i.camera,groups=[i.ground,i.props,i.actors,i.fx];
    const low=globalThis.CORIUM_VIEW?.quality==='low';
    const ratio=lighting.actorResolution(w,h,i.ratio,low,preview||i.e.preview),pw=Math.max(1,Math.round(w*ratio)),ph=Math.max(1,Math.round(h*ratio));
    if(!i.pixelPass){
      const type=r.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType;
      const target=new T.WebGLRenderTarget(pw,ph,{type,minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthBuffer:true,stencilBuffer:false,generateMipmaps:false});
      target.texture.generateMipmaps=false;
      target.depthTexture=new T.DepthTexture(pw,ph,T.UnsignedIntType);
      target.depthTexture.minFilter=target.depthTexture.magFilter=T.NearestFilter;
      const depthOnly=new T.MeshBasicMaterial({colorWrite:false,depthWrite:true,side:T.DoubleSide,toneMapped:false});
      const mask=new T.WebGLRenderTarget(pw,ph,{minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthBuffer:true,generateMipmaps:false});
      mask.depthTexture=new T.DepthTexture(pw,ph,T.UnsignedIntType);
      mask.depthTexture.minFilter=mask.depthTexture.magFilter=T.NearestFilter;
      const maskMaterial=new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide,toneMapped:false});
      const material=new T.ShaderMaterial({uniforms:{colorMap:{value:target.texture},depthMap:{value:target.depthTexture},selectionMap:{value:mask.texture},selectionDepth:{value:mask.depthTexture},selectionEnabled:{value:0},selectionWindow:{value:new T.Vector4(0,0,1,1)},texel:{value:new T.Vector2(1/pw,1/ph)}},transparent:true,depthTest:true,depthFunc:T.AlwaysDepth,depthWrite:true,toneMapped:true,
        vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}',
        fragmentShader:`varying vec2 vUv;
          uniform sampler2D colorMap,depthMap,selectionMap,selectionDepth;
          uniform vec4 selectionWindow;uniform float selectionEnabled;uniform vec2 texel;
          float selectedAt(vec2 p){
            p=clamp(p,texel*.5,vec2(1.)-texel*.5);
            return step(.5,texture2D(selectionMap,p).a)*step(texture2D(selectionDepth,p).r,texture2D(depthMap,p).r+0.00008);
          }
          void main(){
            vec4 c=texture2D(colorMap,vUv);float depth=texture2D(depthMap,vUv).r;
            // The body pixels themselves are never modified for selection.
            // Only the one-texel exterior of the visible silhouette is drawn.
            if(selectionEnabled>.5 &&
               all(greaterThanEqual(vUv,selectionWindow.xy)) &&
               all(lessThanEqual(vUv,selectionWindow.zw)) &&
               selectedAt(vUv)<.5){
              float edge=0.;float accent=0.;float z=1.;
              for(int j=0;j<4;j++){
                vec2 dir=j==0?vec2(1.,0.):j==1?vec2(-1.,0.):j==2?vec2(0.,1.):vec2(0.,-1.);
                vec2 uv=clamp(vUv+dir*texel,texel*.5,vec2(1.)-texel*.5);
                float hit=selectedAt(uv),sd=texture2D(selectionDepth,uv).r;
                if(hit>.5&&sd<=depth+0.00012){edge=1.;accent=max(accent,texture2D(selectionMap,uv).r);z=min(z,sd);}
              }
              if(edge>.5){gl_FragColor=accent>.8?vec4(.83,.98,.61,1.):vec4(.70,.87,.95,.44);gl_FragDepth=z;return;}
            }
            if(c.a<0.01)discard;
            gl_FragColor=vec4(c.rgb/max(c.a,0.01),c.a);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
            ${miniatureStyle.shader}
            gl_FragDepth=depth;
          }`});
      const quad=new T.Mesh(new T.PlaneGeometry(2,2),material),composite=new T.Scene();quad.frustumCulled=false;composite.add(quad);
      i.pixelPass={target,depthOnly,mask,maskMaterial,material,quad,composite,camera:new T.Camera(),width:pw,height:ph,ratio,frames:0,outlined:0};
    }
    const pp=i.pixelPass;
    if(pp.width!==pw||pp.height!==ph){pp.target.setSize(pw,ph);pp.mask.setSize(pw,ph);pp.material.uniforms.texel.value.set(1/pw,1/ph);pp.width=pw;pp.height=ph;pp.maskReady=false;}
    pp.ratio=ratio;
    const original={background:scene.background,override:scene.overrideMaterial,target:r.getRenderTarget(),autoClear:r.autoClear,clear:r.getClearColor(new T.Color()),alpha:r.getClearAlpha(),visible:groups.map(g=>g.visible)};
    const visibility=(a,b,c,d)=>{[a,b,c,d].forEach((v,j)=>groups[j].visible=original.visible[j]&&v)};
    const hidden=[];
    // Keep the ground shadows on the original terrain depth grid. Drawing a
    // transparent shadow with a resampled depth produces horizontal stripes.
    function crewVisibility(fine){
      for(const group of i.actors.children){
        if(!group.visible)continue;
        if(!group.userData.trooper){
          if(fine){hidden.push(group);group.visible=false}
          continue;
        }
        for(const part of group.children){
          if(!part.visible)continue;
          const shadow=!!(part.isMesh&&part.material?.transparent&&!part.material.depthWrite);
          if(shadow===fine){hidden.push(part);part.visible=false}
        }
      }
    }
    function skipDepth(m){return !m||m.transparent||m.depthWrite===false||m.depthTest===false}
    function opaqueOnly(group){
      group.traverseVisible(o=>{
        if(o.isLine||o.isPoints||o.isSprite||o.isMesh&&(Array.isArray(o.material)?o.material.some(skipDepth):skipDepth(o.material))){
          hidden.push(o);o.visible=false;
        }
      });
    }
    function restoreHidden(){for(const o of hidden)o.visible=true;hidden.length=0}
    r.info.autoReset=false;r.info.reset();
    const timing=i.passTime??=new Float64Array(7);
    try{
      timing[0]=performance.now();
      r.setRenderTarget(null);r.autoClear=true;
      i.lighting?.render(i.lastArtTime,low);
      timing[1]=performance.now();
      visibility(true,true,false,false);r.render(scene,cam);
      timing[2]=performance.now();
      r.autoClear=false;
      landscapePass(i,pp);
      timing[3]=performance.now();
      r.setRenderTarget(pp.target);scene.background=null;r.setClearColor(0x000000,0);r.clear(true,true,true);
      opaqueOnly(i.ground);opaqueOnly(i.props);scene.overrideMaterial=pp.depthOnly;
      r.render(scene,cam);restoreHidden();scene.overrideMaterial=original.override;
      timing[4]=performance.now();
      visibility(false,false,true,false);
      // Leave low-resolution mode on the inexpensive shared pass.
      const crewRatio=crewStyle.ratio(i.ratio);
      const refine=(crewRatio>Math.max(1,ratio)||i.hasPlatoons&&i.hasFieldElites)&&i.actors.children.some(o=>o.visible&&o.userData.trooper);
      pp.crewRatio=refine?crewRatio:ratio;
      if(refine)crewVisibility(false);
      r.render(scene,cam);restoreHidden();
      const chosen=selectionWindow(i,pp);
      pp.material.uniforms.selectionEnabled.value=chosen?1:0;pp.outlined=0;
      pp.focus??=new T.Vector4();
      pp.focus.set(-4,-4,1,1);
      if(chosen){
        const head=chosen.g.position.clone();head.y+=chosen.scale*.48;head.project(cam);
        const d=Math.max(.01,PIX*i.e.scale*1.63);
        pp.focus.set(.5+.5*head.x,.5+.5*head.y,w/d,h/d);
      }
      const silhouettes=[];
      if(i.hasFieldElites&&!i.e.preview){
        for(const row of i.actorsByUnit.values())if(row.eliteScale&&row.g.visible&&!row.exit&&row!==chosen)silhouettes.push(row);
      }
      const many=silhouettes.length>0;
      if(many){
        pp.material.uniforms.selectionEnabled.value=1;
        pp.material.uniforms.selectionWindow?.value.set(0,0,1,1);
      }
      if(chosen||many||!pp.maskReady||pp.hadSilhouette){
        r.setRenderTarget(pp.mask);r.clear(true,true,true);pp.maskReady=true;
      }
      pp.hadSilhouette=!!chosen||many;
      if(many){
        const roots=new Set(silhouettes.map(row=>row.g));
        for(const obj of i.actors.children)if(obj.visible&&!roots.has(obj)){hidden.push(obj);obj.visible=false}
        for(const row of silhouettes)for(const obj of row.g.children)if(obj.visible&&obj!==row.body){hidden.push(obj);obj.visible=false}
        try{
          pp.maskMaterial.color.setScalar(.21);scene.overrideMaterial=pp.maskMaterial;r.render(scene,cam);
        }finally{pp.maskMaterial.color.setScalar(1);scene.overrideMaterial=original.override;restoreHidden()}
      }
      if(chosen){
        for(const obj of i.actors.children)if(obj!==chosen.g&&obj.visible){hidden.push(obj);obj.visible=false;}
        for(const obj of chosen.g.children)if(obj!==chosen.body&&obj.visible){hidden.push(obj);obj.visible=false;}
        if(chosen.cargo?.visible){hidden.push(chosen.cargo);chosen.cargo.visible=false;}
        try{scene.overrideMaterial=pp.maskMaterial;r.render(scene,cam);pp.outlined=1;}
        finally{scene.overrideMaterial=original.override;restoreHidden();}
      }
      r.setRenderTarget(null);
      // AlwaysDepth writes sampled miniature depth only where its alpha is
      // nonzero. Thus the following effects respect actor and terrain depth.
      r.render(pp.composite,pp.camera);
      if(refine){
        crewVisibility(true);
        drawCrew(i,pp,w,h,crewRatio);restoreHidden();
      }
      timing[5]=performance.now();
      visibility(false,false,false,true);
      pixelEffects(i,pp,refine);pp.frames++;
      timing[6]=performance.now();
    }finally{
      restoreHidden();scene.background=original.background;scene.overrideMaterial=original.override;
      groups.forEach((g,j)=>g.visible=original.visible[j]);r.setClearColor(original.clear,original.alpha);r.setRenderTarget(original.target);r.autoClear=original.autoClear;r.info.autoReset=true;
    }
  }
  function freePixelPass(i){
    const p=i.pixelPass;if(!p)return;
    p.fxMaterial?.dispose();p.crew?.target.dispose();p.crew?.material.dispose();
    p.landscape?.texture.dispose();p.landscape?.material.dispose();
    p.target.dispose();p.target.depthTexture?.dispose();p.mask.dispose();p.mask.depthTexture?.dispose();p.maskMaterial.dispose();p.depthOnly.dispose();p.material.dispose();p.quad.geometry.dispose();i.pixelPass=null;
  }
  // A conservative bound of each skinned vertex in each influencing bone's
  // bind space. The convex combination of the transformed points is contained
  // by their union. This follows the real animation without scanning all
  // vertices every frame, including shields, weapons and raised arms.
  const boneEnvelopeCache=new WeakMap();
  function boneEnvelopes(mesh){
    const geo=mesh.geometry;if(boneEnvelopeCache.has(geo))return boneEnvelopeCache.get(geo);
    const p=geo.attributes.position,ix=geo.attributes.skinIndex,sw=geo.attributes.skinWeight;
    if(!p||!ix||!sw||!mesh.skeleton){boneEnvelopeCache.set(geo,null);return null}
    const boxes=mesh.skeleton.bones.map(()=>new T.Box3()),trans=mesh.skeleton.boneInverses.map(m=>m.clone().multiply(mesh.bindMatrix));
    const v=new T.Vector3(),q=new T.Vector3();
    for(let j=0;j<p.count;j++){
      v.fromBufferAttribute(p,j);
      for(let k=0;k<4;k++)if(sw.getComponent(j,k)>.000001){
        const index=ix.getComponent(j,k);
        if(boxes[index])boxes[index].expandByPoint(q.copy(v).applyMatrix4(trans[index]));
      }
    }
    boneEnvelopeCache.set(geo,boxes);return boxes;
  }
  function actorScreenBounds(i,row,viewProjection,posed=false){
    if(!posed)row.g.updateMatrixWorld(true);
    const b={left:Infinity,right:-Infinity,top:Infinity,bottom:-Infinity},v=new T.Vector3(),m=new T.Matrix4(),skinned=new T.Matrix4();
    const include=(box,matrix)=>{
      if(!box||box.isEmpty())return;
      m.multiplyMatrices(viewProjection,matrix);
      for(let k=0;k<8;k++){
        v.set(k&1?box.max.x:box.min.x,k&2?box.max.y:box.min.y,k&4?box.max.z:box.min.z).applyMatrix4(m);
        const x=(v.x+1)*i.w*.5,y=(1-v.y)*i.h*.5;
        if(Number.isFinite(x)&&Number.isFinite(y)){b.left=Math.min(b.left,x);b.right=Math.max(b.right,x);b.top=Math.min(b.top,y);b.bottom=Math.max(b.bottom,y)}
      }
    };
    row.body.traverseVisible(mesh=>{
      if(!mesh.isMesh||!mesh.geometry)return;
      const bones=mesh.isSkinnedMesh?boneEnvelopes(mesh):null;
      if(bones){
        const bind=mesh.matrixWorld.clone().multiply(mesh.bindMatrixInverse);
        for(let k=0;k<bones.length;k++)if(!bones[k].isEmpty()){
          skinned.multiplyMatrices(bind,mesh.skeleton.bones[k].matrixWorld);include(bones[k],skinned);
        }
      }else{
        if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();include(mesh.geometry.boundingBox,mesh.matrixWorld);
      }
    });
    return Number.isFinite(b.top)?b:null;
  }
  // Slide only the order glyph along its own bar. The back rank can be
  // directly behind that glyph, especially on a short landscape viewport.
  function placeCommandIcons(hud,previous,width){
    const rows=[...hud.values()].filter(h=>!h.hidden);
    for(const [u,h] of hud){
      const icon=h.icons?.find(it=>it.kind==='command');
      if(!icon||!h.bar)continue;
      const half=icon.size/2,ink=icon.text==='!'?half*.55:half+1;
      const faces=[],blocked=[];
      for(const other of rows){
        if(other!==h&&Math.abs(icon.y-other.headY)<half+other.headRadius)
          faces.push(other);
        const b=other.bar;
        if(b&&icon.y+half>b.y-1.5&&icon.y-half<b.y+b.height+1.5)
          blocked.push([b.x-1.5-ink,b.x+b.width+1.5+ink]);
        for(const it of other.icons)if(it!==icon&&Math.abs(it.y-icon.y)<half+it.size/2+1){
          const gap=it.size/2+ink+1;
          blocked.push([it.x-gap,it.x+gap]);
        }
      }
      if(!faces.some(f=>Math.abs(icon.x-f.x)<ink+f.headRadius+2))continue;
      const left=Math.max(h.bar.x,ink),right=Math.min(h.bar.x+h.bar.width,width-ink);
      const old=previous?.get(u),lastIcon=old?.icons?.find(it=>it.kind==='command');
      const anchor=lastIcon?h.x+(lastIcon.x-old.x):icon.x;
      // Prefer the previous side through idle sway. Consider bar edges and
      // the exact limits of narrow gaps between other bars and insignia.
      let best=icon.x,score=-Infinity;
      for(const x of [icon.x,anchor,left,right,...blocked.flat()]){
        if(x<left||x>right||blocked.some(([l,r])=>x>l&&x<r))continue;
        let clearance=2;
        for(const f of faces)clearance=Math.min(clearance,Math.abs(x-f.x)-ink-f.headRadius);
        const value=clearance-.05*Math.abs(x-anchor)-.02*Math.abs(x-icon.x);
        if(value>score){best=x;score=value}
      }
      icon.x=best;
      h.rect.left=Math.min(h.rect.left,best-half-2);
      h.rect.right=Math.max(h.rect.right,best+half+2);
    }
  }
  // Keep the HP anchor, width and fill intact. Only fade the columns where
  // the bar (including its 1.5px frame) crosses another actor's face.
  function protectFaces(hud){
    const faces=[...hud.values()].filter(h=>!h.hidden&&Number.isFinite(h.headY));
    for(const h of hud.values()){
      const b=h.bar;if(!b)continue;
      for(const f of faces){
        if(f===h)continue;
        const dy=Math.max(0,b.y-1.5-f.headY,f.headY-b.y-b.height-1.5);
        if(dy>=f.headRadius)continue;
        const dx=Math.sqrt(f.headRadius*f.headRadius-dy*dy);
        if(f.x+dx<=b.x-1.5||f.x-dx>=b.x+b.width+1.5)continue;
        (h.faceBands??=[]).push([Math.floor(f.x-dx),Math.ceil(f.x+dx)]);
      }
      h.faceBands?.sort((a,b)=>a[0]-b[0]);
    }
  }
  function buildUnitHud(i,e,current,time,showcase){
    const previous=i.unitHud,hud=new Map();i.unitHud=hud;if(showcase)return;
    const vp=new T.Matrix4().multiplyMatrices(i.camera.projectionMatrix,i.camera.matrixWorldInverse),items=[];
    const clampPx=(n,a,b)=>Math.max(a,Math.min(b,n));
    for(const [u,row] of i.actorsByUnit){
      if(row.exit||(u.id?u.live===false:u.hp<=0))continue;
      if(!row.g.visible){hud.set(u,{hidden:true});continue}
      const body=actorScreenBounds(i,row,vp,true);if(!body){hud.set(u,{hidden:true});continue}
      if(body.right<0||body.left>i.w||body.bottom<0||body.top>i.h){hud.set(u,{hidden:true});continue}
      const troop=!u.id,chief=troop&&u.foreman,sc=e.scale,icons=[];
      const barWidth=clampPx((troop?11:25)*sc,troop?13:27,troop?31:66);
      const barHeight=clampPx((troop?1.65:2.8)*sc,troop?2:3,troop?3.5:5.5);
      if(chief)icons.push({kind:'foreman',color:'#ffe1a0'});
      if(!troop){
        if(current.squadIds?.[u.side]?.[0]===u.id)icons.push({kind:'crown',color:'#ffce6c'});
        if(current.phase==='command'&&u.side===0){
          const ordered=typeof hasFieldOrder==='function'&&hasFieldOrder(u);
          icons.push({kind:'command',text:ordered?'✓':'!',color:ordered?'#9bf2cf':'#ffbd66'});
        }
        if(u.suppressedRound!=null&&u.suppressedRound>=current.round)icons.push({kind:'suppressed',text:'↓',color:'#f6ac64'});
      }
      if(current.phase==='action')icons.length=0;
      const iconSize=clampPx((troop?8:12)*sc,troop?9:12,troop?14:19),gap=4;
      const iconW=icons.length?icons.length*(iconSize+3)-3:0,iconH=icons.length?iconSize:0;
      const width=Math.max(barWidth+4,iconW+4,10),height=barHeight+(barHeight&&iconH?gap:0)+iconH+4;
      // Bounds already include the current animated pose. Follow the head joint
      // horizontally, so a long outstretched arm cannot pull the bar sideways.
      const joint=row.head?.parent?new T.Vector3().setFromMatrixPosition(row.head.matrixWorld).applyMatrix4(vp):null;
      const headX=joint?(joint.x+1)*i.w*.5:NaN;
      const x=headX>=body.left&&headX<=body.right?headX:(body.left+body.right)/2;
      const bottom=body.top-4;
      const rect={left:x-width/2,right:x+width/2,top:bottom-height,bottom};
      const headY=joint?(1-joint.y)*i.h*.5:NaN;
      items.push({u,body,chief,barWidth,barHeight,icons,iconSize,iconW,gap,x,rect,headY});
    }
    // Never offset a health bar to make room for another unit.
    for(const a of items){
      const {x,rect}=a;
      const bar={x:x-a.barWidth/2,y:rect.bottom-a.barHeight-2,width:a.barWidth,height:a.barHeight};
      const iconBottom=bar?bar.y-a.gap:rect.bottom-2,iconY=iconBottom-a.iconSize/2;
      const icons=a.icons.map((it,j)=>({...it,x:x-a.iconW/2+a.iconSize/2+j*(a.iconSize+3),y:iconY,size:a.iconSize}));
      const headRadius=clampPx((a.body.bottom-a.body.top)*.12,3,12);
      hud.set(a.u,{hidden:false,body:a.body,rect,x,bar,icons,headY:a.headY,headRadius});
    }
    protectFaces(hud);
    if(current.phase==='command')placeCommandIcons(hud,previous,i.w);
  }
  // Sample the last drawn pose only on input. A head can lean into the
  // next tile during a strike; a hand or trailing garment is not a target.
  function bodyHit(input,current,x,y){
    const i=instances.get(input);
    if(!i?.unitHud||i.current!==current)return null;
    const v=new T.Vector3();
    function project(bone){
      v.setFromMatrixPosition(bone.matrixWorld).project(i.camera);
      return {x:(v.x+1)*i.w*.5,y:(1-v.y)*i.h*.5,z:v.z};
    }
    let best=null,nearest=Infinity;
    for(const u of current.captains){
      const h=i.unitHud.get(u);
      if(!u.live||!h||h.hidden)continue;
      const b=h.body;
      if(x<b.left||x>b.right||y<b.top||y>b.bottom)continue;
      const nodes=i.actorsByUnit.get(u)?.external?.polish?.nodes;
      if(!nodes)continue;
      let a=project(nodes.get('head'));
      for(const name of ['chest','pelvis']){
        const end=project(nodes.get(name)),dx=end.x-a.x,dy=end.y-a.y;
        const t=clamp(((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy||1));
        const depth=a.z+t*(end.z-a.z),radius=h.headRadius*(name==='chest'?1:1.22);
        if(depth<nearest&&(x-a.x-t*dx)**2+(y-a.y-t*dy)**2<=radius*radius){
          nearest=depth;best=u;
        }
        a=end;
      }
    }
    return best;
  }
  // Reuse the actual posed model bounds at tap time, including height and zoom.
  function ghostHit(x,y,owners){
    if(!last?.planGhosts.size||!owners.length)return null;
    const vp=new T.Matrix4().multiplyMatrices(last.camera.projectionMatrix,last.camera.matrixWorldInverse);
    let best=null,nearest=Infinity;
    for(const u of owners){
      const row=last.planGhosts.get(u),end=u.route.at(-1);
      if(!row?.g.visible||row.destination.x!==end.x||row.destination.y!==end.y)continue;
      const r=actorScreenBounds(last,row,vp);
      if(!r||x<r.left||x>r.right||y<r.top||y>r.bottom)continue;
      const distance=Math.hypot(x-(r.left+r.right)/2,y-(r.top+r.bottom)/2);
      if(distance<nearest){best=u;nearest=distance}
    }
    return best;
  }
  function unitHud(u){return last?.unitHud?.get(u)||null}
  function unitHudInfo(){return [...(last?.unitHud||[])].map(([u,h])=>({id:u.id||'trooper',side:u.side,serial:u.serial??u.deployment,foreman:!!u.foreman,...h}));}
  function pixelLayerInfo(){
    const p=last?.pixelPass;return p?{mode:'selective-nearest-depth',width:p.width,height:p.height,ratio:p.ratio,frames:p.frames,outlined:p.outlined,selectionStyle:'silhouette-only',luminanceBands:miniatureStyle.bands,strength:miniatureStyle.strength,
      trooperRatio:p.crewRatio,effects:{active:p.fxActive,ratio:p.ratio,bands:miniatureStyle.bands,depth:true},
      landscape:p.landscape?{block:2,strength:p.landscape.material.uniforms.mixAmount.value}:null,world:[last.canvas.width,last.canvas.height],scope:['elite','trooper','carrier'],terrain:false,ui:false}:null;
  }
// Installed in the Three renderer. Coordinates are in the normalized hull
// frame (+Z bow); sockets sampled on the four approved v1.413 GLB decks.
// A single instanced batch shares terrain/ship depth with other pixel FX.
function scorchedDeck(row,sockets,hit,time,block,low,e){
  const t=time-hit?.at;
  if(!(t>=0&&t<4.8&&hit.amount>0)||!hit.from)return;
  const g=row.g;
  if(row.scorch?.event!==hit){
    const dx=hit.from.x-fieldMid(e)-g.position.x,dz=hit.from.y-fieldMid(e)-g.position.z;
    if(!Number.isFinite(dx+dz))return;
    const a=Math.atan2(dx,dz)-g.rotation.y;
    const x=Math.sin(a),z=Math.cos(a);
    let mark=sockets[0],best=-Infinity;
    for(const point of sockets){
      const proximity=x*point[0]+z*point[2];
      if(proximity>best){best=proximity;mark=point}
    }
    row.scorch={event:hit,mark,a,x,z};
  }
  const {mark:[x,y,z],a,x:dx,z:dz}=row.scorch;
  const r=(.67+.33*Math.min(1,hit.amount/65))*Math.min(1,4.8-t);
  block(x,y+.034,z,.15*r,.051*r,.38*r,0x302536,a);
  block(x-.055*dz,y+.04,z+.055*dx,.105*r,.049*r,.24*r,0x55434a,a-.33);
  const glow=Math.max(0,1-t/1.32);
  block(x,y+.068,z,.054*glow,.027*glow,.23*glow,t<.19?0xffdf95:0xff612c,a,0,1.73);
  if(low)return;
  for(let j=0;j<6;j++){
    const f=(t-.125*j)/.92;
    if(!(f>0&&f<1))continue;
    const size=(.105+.065*f)*(1-f*f);
    block(x+dx*.14*f+.19*f*f,y+.083+.64*f,z+dz*.11*f-.185*f*f,
      size,size*1.21,size,f<.07?0xffaa57:f<.5?0x514652:0x968887,a+f*2,.16*f);
  }
}
function rimMotion(stage,time,block){
  const region=Math.floor((stage-1)/5),tau=2*Math.PI;
  if(!(region>=0&&region<4&&Number.isFinite(time)))return;
  const {sin,cos}=Math;
  const speed=[.35,.62,.21,.47][region];
  for(let j=0;j<12;j++){
    const edge=j%4,lane=j%3;
    const clock=.618034*j+.163*stage+time*speed;
    const t=clock-Math.floor(clock),rise=sin(Math.PI*t);
    const along=(edge%2?-1:1)*(2.05+lane*.63);
    const x=edge===0?4.25:edge===2?-4.25:along;
    const z=edge===1?4.25:edge===3?-4.25:along;
    const dx=edge===0?1:edge===2?-1:0,dz=edge===1?1:edge===3?-1:0;
    const a=j*2.4+t*tau,light=1.16+rise*.44;
    if(region===0){
      // A breaking wave rises and fans out as two droplets.
      const arc=4*t*(1-t),k=.12+.44*t;
      const u=x+dx*k,v=z+dz*k,h=-.42+arc*(.78+.057*lane);
      block(u,h,v,.083*rise,.118*rise,.08*rise,0xacedea,a,.7,light);
      block(u+dz*.17*t,h+.24*arc,v-dx*.17*t,.056*rise,.06*rise,.056*rise,0xe0fff7,a,.35,light);
    }else if(region===1){
      // Dust and a tumbling shale chip slide down the outside face.
      const s=.095*rise,k=t*.4;
      const u=x+dx*k,v=z+dz*k;
      block(u,.82-1.31*t*t,v,s,s*.68,s*1.58,0xaf7554,a,t*8,1.23);
      block(u+.24*t,.22+rise*.18,v-.11*t,.13*rise,.065*rise,.09*rise,0xce9968,a,.11,1.1);
    }else if(region===2){
      // Pairs of leaves roll around a drifting violet spore.
      const u=x+.15*sin(a),v=z+.16*cos(a),h=1.34-1.23*t+.075*sin(a*2);
      block(u,h,v,.094*rise,.026*rise,.19*rise,j%2?0x91db96:0x5ec3ad,a,.83*sin(a),light);
      block(u+.11,h+.065,v,.045*rise,.06*rise,.045*rise,0xdfacff,a,0,2);
    }else{
      // Thermal drafts accelerate orange flecks away from the fissure.
      const u=x+.14*sin(a)*t,v=z+.12*cos(a)*t,h=.04+.48*t+.76*t*t;
      block(u,h,v,.056*rise,.14*rise,.049*rise,t<.42?0xffdc77:0xe46538,a,.18,2);
      block(u,h-.103*t,v,.036*rise,.072*rise,.033*rise,0xff8042,a,.11,1.47);
    }
  }
}
function packFill(u,row,time,elapsed,point,block,low){

  if(row.platoon){
    for(const n of row.platoon){
      const member=u.members.find(m=>m.index===n.index);
      if(!n.cargo||!n.pivot.visible||!(member?.hp>0))continue;
      packFill({...u,progress:member.progress},{g:row.g,body:n.deck,cargo:n.cargo,exit:row.exit},time,elapsed,point,block,low);
    }
    return;
  }
  if(u.id||u.mode!=='mining'||u.carry||u.hidden||!(u.hp>0)||!row.g.visible||
     row.exit||row.cargo?.visible||!Number.isFinite(u.progress))return;
  const work=u.progress+Math.min(.05,Math.max(0,time-elapsed))*(u.workRate||0);
  const fraction=Math.min(1,work/5);
  if(!(fraction>.08))return;
  const slots=low?1:u.mine===0?3:2;
  const home=row.squire?point.set(0,.16,-.14):point.copy(row.cargo.position);
  row.body.localToWorld(home);
  const yaw=row.g.rotation.y,c=Math.cos(yaw),s=Math.sin(yaw);
  for(let n=0;n<slots;n++){
    const k=Math.min(1,Math.max(0,(fraction-.25*n)*2));
    const offset=(n===0?0:n===1?1:-1)*.068;
    const size=.064*k*(u.mine===0?1.2:1);
    block(home.x+offset*c,home.y+size*.55,home.z-offset*s,
      size,size*(1.24+fraction),size,n===0?0xe1a9ff:0xa079fa,yaw+.67,n===1?-.31:.19,1.61);
  }
}
function brokenPlate(points,faction,side,tier,ratio,time,block,economy){
  if(!(ratio>0&&ratio<=.75)||tier===4)return;
  const [x,y,z]=points[2],dir=side?-1:1;
  const leaf=faction==='astra',alloy=faction==='monarch';
  const edge=leaf?0xc5ae7c:alloy?0xd9c478:faction==='union'?0x9cacb9:0xb77b55;
  const ember=leaf?0x88efaf:alloy?0xffbc53:faction==='union'?0x65d4fc:0xff8244;
  const gap=.025+tier*.019,angle=dir*(leaf?.65:.34);
  const rise=.085+.04*tier;
  block(x,y+.043,z,.26+gap,.078,.51,0x24232e,angle);
  block(x+gap*dir,y+rise,z+.04,.18,.054,.42,edge,angle,.14+tier*.17);
  if(!tier)return;
  const glow=.85+.18*Math.cos(4.3*time+side);
  block(x-.066*dir,y+.101,z,.064,.036,.33,ember,angle,.06,glow+tier*.31);
  if(economy||tier<2)return;
  block(x-.13*dir,y+.11,z-.12,.086,.077,.29,edge,-angle,.12*tier);
  block(x+.14*dir,y+.16,z+.12,.09,.055,.18,0x524857,angle+.27,.5);
  if(tier===3)block(x-.11*dir,y+.19,z+.1,.047,.127,.066,0xff6840,angle,.28,1.38*glow);
}
function hullWake(house,points,phase,delta,sunk,block){
  if(!(phase>0&&phase<1))return;
  const {sin,cos,PI}=Math,dir=Math.sign(delta)||1;
  const comet=house==='black_comet',leaf=house==='astra',royal=house==='monarch';
  const glow=comet?0xff8e47:leaf?0x96f8af:royal?0xffcb66:0x89e6ff;
  if(!sunk){
    // Acceleration leaves a broken pair of light trails at the stern.
    // In the brake interval the rails split outward and roll off the sides.
    const power=sin(PI*phase),brake=Math.max(0,(phase-.63)/.37);
    const spread=leaf?.83:royal?.53:comet?.44:.59;
    const z0=leaf?1.06:royal?1.14:comet?1.26:1.42;
    for(const s of [-1,1])for(let j=0;j<4;j++){
      const t=(phase*(comet?3.6:leaf?1.67:2.7)+j*.25)%1;
      const w=.098*power*sin(PI*t);
      const spin=leaf?PI*2*t:0;
      const x=s*(spread+t*(.10+.31*brake))+dir*t*power*.13;
      const y=-.13-.16*brake+(leaf?.114*sin(spin*2):royal?.083*(j%2):0);
      const z=-dir*(z0+t*(comet?.81:.60));
      block(x,y,z,w*(royal?1.8:1),w*.79,w*(leaf?1.64:2.68),glow,s*brake*.65,spin,1.72);
    }
    return;
  }
  // Vent, then separation. Hot metal falls in a short parabola. Tree
  // fragments flutter, mechanical petals lock, exhaust vents longitudinally.
  const anchor=points[2],start=comet?.24:leaf?.08:royal?.41:.17;
  const q=(phase-start)/(1-start);
  if(!(q>0&&q<1))return;
  for(let j=0;j<10;j++){
    const t=(q-(j%3)*.061)/(1-(j%3)*.061);
    if(!(t>0&&t<1))continue;
    const a=PI*.2*j+(leaf?t*1.21:0);
    const r=.17+(royal?.79:1.04)*t*(2-t);
    const h=leaf?.91:comet?.72:royal?.48:.64;
    const x=anchor[0]+r*cos(a),z=anchor[2]+r*(comet?.91:1.34)*sin(a);
    const y=anchor[1]+.14+h*4*t*(1-t)-t*.25;
    const scale=.104*sin(t*PI)**.62;
    block(x,y,z,scale*(royal?1.53:.94),scale*(leaf?.27:.6),scale*(leaf?1.9:1.25),
      t<.4||j%2?glow:0x635b63,a,royal?.28:leaf?9*t:5*t,t<.36?2.03:1.17);
  }
}
function createFinaleCarriers(T){
  const sockets={
    union:      [[-.4,.47,-1],[.2,.42,.8],[0,.62,0]],
    black_comet:[[-.2,.05,-.9],[.2,.02,.7],[0,.73,.1]],
    astra:      [[-.2,.22,-.8],[.2,.18,.6],[0,.36,-.2]],
    monarch:    [[-.4,.24,-.9],[.4,.10,.6],[0,.15,.1]]
  };
  const legacy=[[0,.42,-.85],[0,.37,.7],[0,.48,0]];
  const holdPoint=new T.Vector3();
  let sceneryCount=0,armourCount=0,wakeCount=0;
  const limit=112,tiers=[0,0],tints=[null,null],tau=2*Math.PI;
  const pose=new T.Object3D(),world=new T.Matrix4(),ink=new T.Color();
  let batch=null,count=0,ship,low=false;
  const clamp=x=>Math.max(0,Math.min(x,1));
  const fract=x=>x-Math.floor(x);
  // Never consume the battle RNG, even while a replay is being scrubbed.
  const noise=n=>fract(Math.sin(n*127.1+3.4)*43758.5453);
  function mount(group){
    const geometry=new T.BoxGeometry(1,1,1),normal=geometry.getAttribute('normal'),colors=[];
    for(let k=0;k<normal.count;k++){
      const shade=.69+.29*normal.getY(k)+.11*normal.getX(k);
      colors.push(shade,shade,shade);
    }
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    batch=new T.InstancedMesh(geometry,new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),limit);
    batch.name='Carrier damage';batch.frustumCulled=false;batch.count=0;
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
    batch.setColorAt(0,ink);batch.instanceColor.setUsage(T.DynamicDrawUsage);
    group.add(batch);
  }
  function block(x,y,z,w,h,l,color,spin=0,tilt=0,light=1){
    if(count>=limit||Math.min(w,h,l)<.006)return;
    pose.position.set(x,y,z);pose.scale.set(w,h,l);pose.rotation.set(tilt,spin,tilt*.59);
    pose.updateMatrix();
    batch.setMatrixAt(count,ship?world.multiplyMatrices(ship.matrixWorld,pose.matrix):pose.matrix);
    batch.setColorAt(count++,ink.setHex(color).multiplyScalar(light));
  }
  // GLB instances share a material, even across two separate canvases.
  // Isolate the sinking ship, then restore the original before re-use.
function fractureComet(g,tint,t){
  if(!tint)return;
  if(!tint.breakup){
    const part=tint.parts.find(x=>x.source.map&&x.part.geometry?.attributes.position)?.part;
    if(!part)return;
    const local=new T.Matrix4().copy(g.matrixWorld).invert().multiply(part.matrixWorld);
    const source=part.geometry,index=source.index,position=source.attributes.position;
    const z=local.elements,depth=k=>z[2]*position.getX(k)+z[6]*position.getY(k)+z[10]*position.getZ(k)+z[14];
    const bins=[[],[]];
    for(let j=0,n=index?.count??position.count;j<n;j+=3){
      const a=index?index.getX(j):j,b=index?index.getX(j+1):j+1,c=index?index.getX(j+2):j+2;
      bins[depth(a)+depth(b)+depth(c)>0?1:0].push(a,b,c);
    }
    if(!bins.every(b=>b.length))return;
    const halves=bins.map((ids,j)=>{
      const geometry=source.clone();
      geometry.applyMatrix4(local);geometry.setIndex(ids);
      const mesh=new T.Mesh(geometry,part.material);
      mesh.name=j?'Wreck / bow':'Wreck / stern';
      g.add(mesh);
      return mesh;
    });
    tint.breakup={part,halves,visible:part.visible};
    part.visible=false;
  }
  const a=clamp((t-.19)/.87),separate=a*a*(3-2*a);
  for(let j=0;j<2;j++){
    const h=tint.breakup.halves[j],sign=j?1:-1;
    h.position.set(sign*.094*separate,.106*Math.sin(Math.PI*a)-a*a*(j?.12:.24),sign*.24*separate);
    h.rotation.set(-sign*.18*separate,sign*.105*separate,sign*.18*separate);
  }
}
  function releaseWreck(tint){
    const w=tint?.breakup;if(!w)return;w.part.visible=w.visible;
    for(const h of w.halves){h.removeFromParent();h.geometry.dispose()}
    tint.breakup=null;
  }
  function restore(side){
    const tint=tints[side];if(!tint)return;releaseWreck(tint);
    for(const {part,source,local} of tint.parts){
      if(part.material===local)part.material=source;
      local.dispose();
    }
    tints[side]=null;
  }
  function fadeHull(side,g,age,faction){
    if(tints[side]?.g!==g)restore(side);
    if(!g?.userData?.externalCarrier)return;
    if(!tints[side]){
      const parts=[];
      g.traverse(part=>{
        if(!part.isMesh||!part.material?.color)return;
        const source=part.material,local=source.clone();
        parts.push({part,source,local});part.material=local;
      });
      tints[side]={g,parts};
    }
    const delay=faction==='monarch'?.49:faction==='union'?.24:0;
    const value=1-.80*clamp((age-delay)/(.96-delay));
    for(const {source,local} of tints[side].parts){
      local.color.copy(source.color).multiplyScalar(value);
      if(local.emissive)local.emissive.copy(source.emissive).multiplyScalar(value*value);
    }
  }
  function vent(point,t,tier){
    const [x,y,z]=point,burn=tier>=2;
    block(x,y+.009,z,.18,.052,.26,0x342735,.25);
    block(x+.055,y+.018,z+.11,.09,.045,.13,0x534755,-.4);
    const steps=low?3:5;
    for(let j=0;j<steps;j++){
      const a=fract(t*(burn?1.26:.92)+j/steps),s=(.085+.093*Math.sin(a*Math.PI))*(1-a*a);
      block(x-.15*a+.045*Math.sin(j*3+t*3),y+.064+a*(burn?.86:.62),z-.12*a,
        s,s*1.17,s,a<.46?0x454551:a<.75?0x75737b:0xa49b97,a*.9);
    }
    if(!burn)return;
    for(let j=0;j<3;j++){
      const a=fract(t*2+j/3),s=.136*(1-.74*a);
      block(x+.04*Math.sin(a*6+j),y+.078+a*.25,z+.05*(j-1),s,s*1.75,s,
        a<.4?0xffed98:0xff6e26,a,.12+a*.31,1.95);
    }
    for(let j=0;j<(low?2:5);j++){
      const a=fract(t*1.55+noise(j)),s=.046*(1-a*a);
      block(x+a*(noise(j+5)-.56)*.68,y+.12+1.43*a-1.14*a*a,z+a*(noise(j+15)-.5),
        s,s*1.62,s,0xffb947,j,a*3,2.5);
    }
  }
  function damage(points,t,tier,faction){
    vent(points[0],t,tier);
    if(tier>=2)vent(points[1],t+.37,tier);
    if(tier<3)return;
    const [x,y,z]=points[2],alarm=.5+.5*Math.cos(t*6.4);
    block(x,y+.064,z,.15,.10,.15,0xff3728,0,0,1.1+2.2*alarm);
    block(x,y+.118,z,.085,.035,.085,0xff9353,0,0,.25+2.6*alarm);
    const choke=.72+.24*Math.sin(8*t)+.13*Math.sin(21*t);
    const hue=faction==='astra'?0xa2f995:faction==='monarch'?0xfaca70:faction==='black_comet'?0xff7129:0x75deff;
    for(let k=-1;k<=1;k+=2){
      const union=faction==='union'&&ship.userData.externalCarrier;
      block(k*(union?.59:.15),union?.12:points[0][1],union?-1.44:-1.12,
        .095,.092,.3*choke,hue,0,0,1.5*choke);
    }
  }
  // Twin engine exhaust, then a sequential loss of power down the spine.
  function blackout(t){
    for(let k=-1;k<=1;k+=2){
      const a=clamp((t-(k+1)*.11)/.61),r=Math.sin(a*Math.PI);
      const x=k*.59;
      block(x,.12,-1.48,.22*r,.2*r,.5*r,0xc0fbff,0,0,2.8);
      for(let n=0;n<(low?6:11);n++){
        const angle=n*2.4,spread=a*(.18+.53*noise(n));
        block(x+spread*Math.cos(angle),.14+spread*Math.sin(angle)+.41*r,-1.48-a*(.33+.55*noise(n+4)),
          .067*r,.072*r,(.1+.2*noise(n+1))*r,n%3?0x81e1ff:0xff9f4f,angle*.2,a*.7,1.95);
      }
    }
    for(let n=0;n<8;n++){
      const z=-1.22+n*.30,light=clamp((.34+.08*n-t)/.14);
      block(0,n<6?.615:.48,z,.27,.055,.094,0x99eaff,0,0,2.3*light);
    }
  }
  // Three delayed bursts. Thin, spinning iron plates leave each blast
  // under gravity; cooler soot outlives the hot core.
  function salvage(points,t){
    for(let j=0;j<3;j++){
      const a=(t-j*.185)/.76;if(a<0||a>=1)continue;
      const [x,y,z]=points[[0,2,1][j]],r=Math.sin(Math.PI*Math.sqrt(a));
      block(x,y+.08+.46*a,z,.42*r,.54*r,.40*r,a<.29?0xffd383:a<.5?0xfc682d:0x51444b,a*3,a*2,a<.5?2:1);
      for(let n=0;n<(low?6:12);n++){
        const angle=n*2.4+j,reach=a*(.48+noise(n+3)*.66),size=.12*(1-a*a);
        const plate=n%3===0;
        block(x+reach*Math.cos(angle),y+.1+a*(2.12+noise(n)*1.17)-3.3*a*a,z+reach*Math.sin(angle),
          size,plate?.044:size,size*(plate?1.8:.85),plate?0x8f6556:a<.54?0xff8a29:0x5a4941,angle+a*7,a*8,plate?1:1.8);
      }
    }
  }
  // A final ribbon of sap light releases drifting leaves along the keel.
  function shed(t){
    const f=clamp(t/.57);
    for(let k=-3;k<=3;k++){
      const s=.15*(1-f);
      block(0,.41+.26*f-.02*k*k,k*.27,s,s,s*1.6,0xaaffc0,k,.67,2.1);
    }
    for(let j=0;j<(low?12:24);j++){
      const a=(t-.2*noise(j))/.95;if(a<0||a>=1)continue;
      const b=j*2.4+a*1.6,spread=.17+a*(.41+noise(j+8)*.65);
      const x=spread*Math.cos(b),y=.28+a*(2.28+noise(j+6)*.93)-2.66*a*a;
      const z=(noise(j+4)-.5)*1.83+spread*Math.sin(b)*.57,s=.104*(1-a*a);
      block(x,y,z,s,.034,s*1.68,j%4===0?0xffda75:a<.48?0xb4f595:0x71955a,b,a*6+j,1.34);
      block(x,y+.025,z,s*.32,.029,s*1.55,0xffefab,b,a*6+j,1.18);
    }
  }
  // Hinges lock in pairs. Golden segmented arcs collapse into a cold core.
  function lock(t){
    const a=clamp(t/.55),stop=1-(1-a)**3,collapse=clamp((t-.5)/.52);
    for(let j=-3;j<=3;j++)for(let k=-1;k<=1;k+=2){
      const q=clamp((t-.046*(3-j))/.19);
      block(k*(.49-.09*q),.16+.13*(1-q),.31*j,.22,.069,.118,q>.89?0x525b6a:0xffbb4a,0,k*(1-q)*.9);
    }
    const core=.24*(1-collapse)*(1+.35*Math.sin(a*Math.PI));
    block(0,.47,.11,core,core,core,0xffedc0,.78,stop*2,3.2);
    for(let j=0;j<12;j++){
      const b=j*tau/12+stop*2.1,r=(.53+.07*Math.sin(a*Math.PI))*(1-collapse);
      block(r*Math.sin(b),.47+r*.5*Math.cos(b),.11+r*.73*Math.cos(b),r*.28,.071,r*.13,
        collapse<.5?0xffc35f:0xbae7ff,b,.45,1.8);
    }
  }
  function update(i,e,current,time,showcase){
    const view=globalThis.CORIUM_VIEW;
    const enabled=!e.preview&&!e.reduced&&!showcase&&view?.particles!==false;
    const max=current.carrierMaxHP||current.economy?.carrierHP||800;
    const age=Math.max(0,time-current.elapsed);
    low=view?.quality==='low';count=0;
    for(let side=0;side<2;side++){
      const row=i.ships[side],hp=enabled&&row?current.carrierHP?.[side]:undefined;
      const tier=tiers[side]=hp==null?0:hp<=0?4:hp<=max*.1?3:hp<=max*.25?2:hp<=max*.5?1:0;
      const sunk=tier===4&&current.phase==='ended';
      fadeHull(side,sunk?row.g:null,age,row?.faction);
      if(sunk&&row.faction==='black_comet'&&age>.19){
        row.g.updateWorldMatrix(true,true);
        fractureComet(row.g,tints[side],age);
      }else releaseWreck(tints[side]);
      const hit=current.hullHits?.[side];
      const fresh=enabled&&hp>0&&hp<max&&time>=hit?.at&&time-hit.at<4.8&&current.phase!=='ended';
      if(!fresh&&!tier||tier===4&&(!sunk||age>=1.15))continue;
      if(!batch)mount(i.fx);
      ship=row.g;ship.updateWorldMatrix(true,false);
      const points=ship.userData.externalCarrier?sockets[row.faction]||legacy:legacy;
      if(fresh)scorchedDeck(row,points,hit,time,block,low||i.pacing?.step>0,e);
      if(!tier)continue;
      if(!sunk)damage(points,time+side*.37,tier,row.faction);
      else if(row.faction==='black_comet')salvage(points,age);
      else if(row.faction==='astra')shed(age);
      else if(row.faction==='monarch')lock(age);
      else blackout(age);
    }
    const hullCount=count;
    if(enabled)for(let side=0;side<2;side++){
      const row=i.ships[side],hp=current.carrierHP?.[side];
      if(!row||!(hp>0&&hp<=max*.75))continue;
      if(!batch)mount(i.fx);
      ship=row.g;ship.updateWorldMatrix(true,false);
      const points=ship.userData.externalCarrier?sockets[row.faction]||legacy:legacy;
      brokenPlate(points,row.faction,side,tiers[side],hp/max,time,block,low||i.pacing?.step>0);
    }
    armourCount=count-hullCount;
    if(enabled&&!low&&!(i.pacing?.step>0)&&i.used<150){
      for(let side=0;side<2;side++){
        const row=i.ships[side],voyage=current.voyages?.[side];
        const sunk=tiers[side]===4&&current.phase==='ended';
        if(!row||!sunk&&(!voyage||current.winner!=null||!(current.carrierHP?.[side]>0)))continue;
        const phase=sunk?age/1.15:(time-voyage.at)/1.2;
        if(!(phase>0&&phase<1)||count>=limit)continue;
        if(!batch)mount(i.fx);
        ship=row.g;ship.updateWorldMatrix(true,false);
        const points=ship.userData.externalCarrier?sockets[row.faction]||legacy:legacy;
        hullWake(row.faction,points,phase,voyage?.delta,sunk,block);
      }
    }
    wakeCount=count-hullCount-armourCount;
    ship=null;
    if(enabled&&i.input?.id==='stage'&&!e.sequence&&current.winner==null&&
       current.matchMode!=='tutorial'&&(current.phase==='command'||current.phase==='action')){
      const economy=low||i.pacing?.step>0||i.used>=120;
      if(!batch)mount(i.fx);
      const ceiling=Math.min(limit,count+(economy?12:42));
      for(const u of current.troops||[]){
        if(count>=ceiling)break;
        if(u.mode!=='mining')continue;
        const row=i.actorsByUnit.get(u);
        if(row)packFill(u,row,time,current.elapsed,holdPoint,block,economy);
      }
      if(!economy&&count+24<=limit)rimMotion(e.stage,time,(x,y,z,...args)=>block(x*i.boardSize/8,y,z*i.boardSize/8,...args));
    }
    sceneryCount=count-hullCount-armourCount;
    if(!batch)return;
    batch.count=count;batch.visible=count>0;
    if(count)batch.instanceMatrix.needsUpdate=batch.instanceColor.needsUpdate=true;
    ship=null;
  }
  function dispose(){
    restore(0);restore(1);
    if(batch){batch.removeFromParent();batch.dispose();batch.geometry.dispose();batch.material.dispose();batch=null;}
    count=sceneryCount=armourCount=wakeCount=0;tiers.fill(0);
  }
  return {update,dispose,info:()=>({count:count-sceneryCount-armourCount,armourCount,sceneryCount,wakeCount,tiers:tiers.slice(),split:tints.map(t=>!!t?.breakup)})};
}

// Use the visible troop pose (including lane/rig offsets), then the exact
// hatch transform used for ordinary receipts. No targeting or path changes.
function drawFinaleCargo(i,e,current,time,showcase){
  i.finaleCargo=0;
  if(showcase||e.preview||i.input.id!=='stage'||!current.corium||typeof BattleFinale==='undefined')return;
  const info=BattleFinale.read(current,CFG.goal);
  BattleFinale.hud(current,info,e.reduced);
  globalThis.CoriumFinaleSound?.update(current,info.pressure);
  if(globalThis.CORIUM_VIEW?.particles===false)return;
  const gold=0xffdb82;
  for(const t of info.loads){
    const row=i.actorsByUnit.get(t);
    if(!row?.g.visible)continue;
    i.finaleCargo++;
    const foot=row.g.position.clone(),chip=row.cargo?.visible?
      row.cargo.getWorldPosition(new T.Vector3()):foot.clone().add(new T.Vector3(0,.42,0));
    const beat=e.reduced?.5:.5+.5*Math.cos(time*4.55);
    foot.y+=.052;
    pulse(i,foot,gold,.255+.04*beat,.52+beat*.26);
    spark(i,chip,gold,.104+beat*.027,.70);
    if(!e.reduced){
      chip.y+=.15+.032*beat;
      spark(i,chip,0xfff4d4,.04+.014*beat,.84);
    }
  }
  if(!info.deposits.length||e.sequence?.kind!=='result'||e.reduced)return;
  const age=e.sequence.age;
  // A single arcing trail per final load. Impact rings are shared per ship
  // even if several troopers unload in the same simulation step.
  const hit=new Set();
  for(const t of info.deposits){
    const ship=i.ships[t.side];if(!ship)continue;
    const to=ship.g.localToWorld(new T.Vector3(0,ship.size.y*.48,0));
    const start=worldFoot(e,t,t.lane);start.y+=.30;
    const arc=n=>{
      const p=clamp(n),q=start.clone().lerp(to,p*p*(3-2*p));
      q.y+=Math.sin(p*Math.PI)*.66;
      return q;
    };
    const travel=(age-.07)/.62;
    if(travel<1){
      const tip=arc(travel);
      spark(i,tip,0xfff3bd,.125,.98);
      spark(i,tip,0xce8fff,.18,.33);
      for(let k=0;k<4;k++){
        const a=travel-k*.055;
        if(a>0)beam(i,arc(a),arc(a-.055),k<2?gold:0xc498ff,.037-.006*k,.85-.16*k);
      }
    }else if(!hit.has(t.side)){
      hit.add(t.side);
      const p=clamp((age-.69)/.55),fade=(1-p)**2;
      pulse(i,to,gold,.17+.90*p,fade);
      pulse(i,to,0xb89aff,.15+.57*p,fade*.83,true);
      spark(i,to,0xffebb0,.25*fade,fade);
      for(let k=0;k<7;k++){
        const a=k*2.4;
        const q=to.clone().add(new T.Vector3(Math.cos(a)*p*.49,Math.sin(p*Math.PI)*(.24+.06*k),Math.sin(a)*p*.49));
        spark(i,q,k%2?gold:0xf5dcff,.057*(1-p),1-p);
      }
    }
  }
}

  function begin(input,w,h,ratio,e,current,time,showcase,shots){
    const g=input.getContext('2d',{alpha:true});if(!g)return null;
    if(input.width!==Math.round(w*ratio))input.width=Math.round(w*ratio);if(input.height!==Math.round(h*ratio))input.height=Math.round(h*ratio);
    g.setTransform(ratio,0,0,ratio,0,0);g.clearRect(0,0,w,h);
    if(!ready){requestField(current);g.fillStyle='#d0e3e7';g.font='14px system-ui';g.textAlign='center';g.fillText(problem?'전장을 불러올 수 없어요':'3D 전장 불러오는 중',w/2,h/2);return null}
    try{
      const i=instances.get(input)||makeInstance(input);last=i;if(i.lost)return null;
      // The reel owns the closing pose. Only freeze behind the live outcome
      // dialog/report. A replay can sample the sinking before either is open.
      if(!showcase&&!e.preview&&current.phase==='ended'&&Number.isFinite(current.elapsed)){
        if(e.sequence?.kind==='result')time=current.elapsed+e.sequence.age;
        else if(input.id==='stage'&&e.state===current&&
          (document.getElementById('outcomeLayer')?.open||(typeof menu!=='undefined'&&menu==='result')))
          time=current.elapsed+1.25;
      }
      // All four districts share the same quality budget and landscape treatment.
      const low=globalThis.CORIUM_VIEW?.quality==='low',economy300=h<=540&&(globalThis.navigator?.connection?.saveData||globalThis.navigator?.deviceMemory<=4),
        budget=h<=540?(economy300?900000:1350000):2400000;
      const baseRatio=low?Math.min(ratio,1):Math.min(2,Math.max(1,ratio),Math.max(1,Math.sqrt(budget/Math.max(1,w*h))));
      const adapt=!low&&input.id==='stage'&&!e.preview&&!showcase&&h<=540&&baseRatio>1;
      const artRatio=adapt?fieldRatio(i,current,baseRatio,performance.now(),globalThis.CORIUM_VIEW?.fps===30?30:60,
        !document.hidden&&!current.pause&&!e.sequence&&current.matchMode!=='tutorial'&&
        (current.phase==='command'||current.phase==='action')):baseRatio;
      if(!adapt)i.pacing=null;
      if(i.w!==w||i.h!==h||i.requestedRatio!==ratio||i.ratio!==artRatio){i.requestedRatio=ratio;i.ratio=artRatio;i.renderer.setPixelRatio(artRatio);i.renderer.setSize(w,h,false)}
      i.canvas.style.imageRendering='auto';
      setCamera(i,e,w,h);terrain(i,e);updateMineMarks(i,e,current,showcase);if(i.water)i.water.uniforms.t.value=e.reduced?0:time;
      i.region?.step(e,time);
      i.scenery?.step(e,current,time);
      i.headlands?.step(time,low,e.reduced);
      if(i.reliefGridLine&&!e.preview){i.gridAppearance=gridAppearance(e,showcase);i.reliefGridLine.material.opacity=input.id==='stage'&&!showcase?0:i.gridAppearance.inner;}
      if(i.current!==current||time<i.lastArtTime)i.skillObjects.clearArrivals();
      i.lastArtTime=time;
      (i.readImpact??=createReadImpact()).prepare(i,e,current,time,showcase);
      ships(i,e,current,time,showcase);actors(i,e,current,time,showcase);props(i,e,current,time);fx(i,e,globalThis.CoriumEffects.forScene(current).scene(current),time,shots,showcase,low);
      (i.finaleCarriers??=createFinaleCarriers(T)).update(i,e,current,time,showcase);
      drawFinaleCargo(i,e,current,time,showcase);
      i.weather?.step(e,current,time,low,showcase);
    i.district?.step(e,current,time,low,showcase);
      i.e=e;i.current=current;
      for(const [u,row] of i.actorsByUnit){
        if(row.g.visible)lighting.finishActor(row.g,u.faction||current.teams[u.side]);
        updateModelSelection(row,!showcase&&!e.preview&&row.g.visible&&u.live!==false&&!!u.id&&typeof selection!=='undefined'&&u===selection,u.side);
      }
      for(const [side,row] of i.ships.entries())if(row?.g){
        lighting.finishActor(row.g,row.faction,true);
        row.runLights?.(time,e.reduced,e.scale*PIX*lighting.actorResolution(w,h,artRatio,low,false),current.carrierHP?.[side]??800,current.carrierMaxHP||800,row.thrust||0);
      }
      updatePlanGhosts(i,e,current,time,showcase);
      const automatic=i.scene.matrixWorldAutoUpdate;
      try{
        i.scene.updateMatrixWorld();
        i.scene.matrixWorldAutoUpdate=false;
        buildUnitHud(i,e,current,time,showcase);
        const drawStart=performance.now();
          i.stagePresented=!showcase&&!e.preview&&input.id==='stage'&&
             !!globalThis.CoriumPaintStage?.(i,e,current,time,w,h);
          if(i.stagePresented)globalThis.CoriumTacticalLayer(i,e,current);
          else actorPixelPass(i,w,h);
          i.lastSubmitMs=performance.now()-drawStart;i.frames++;
      }finally{i.scene.matrixWorldAutoUpdate=automatic}
      
      if(!showcase&&!e.preview&&input.id==='stage'&&globalThis.CoriumStraightGrid){
        globalThis.CoriumStraightGrid(g,e,gridAppearance(e,false));i.overlayGridSegments=2*(i.boardSize+1);
      }else if(i.gridLine)drawPixelGrid(g,i,e,showcase);else i.overlayGridSegments=0;
      
      if(i.stagePresented&&!showcase&&!e.preview&&!e.reduced&&!e.sequence&&i.stageSteps?.length)
        globalThis.CoriumFieldPolish?.tracks(g,e,i,time,climate.surfaceContact,low);
      globalThis.CoriumSkillFX?.draw(g,e,current,time,shots,i);
      if(!e.preview&&!showcase){
        globalThis.CoriumSquadInspector?.frame(i,e,current,g);
        sightHints(g,e,current);
      }
      if(input.id==='stage'&&!e.preview&&!showcase)globalThis.CoriumDisplayReport?.frame(current,i.passTime);
      return g;
    }catch(err){if(problem!==String(err.message||err)){problem=String(err.message||err);console.error('[CORIUM THREE]',err)}g.fillStyle='#fff';g.font='14px system-ui';g.fillText('전장 화면을 다시 연결해 주세요',10,25);return null}
  }
  function gridInfo(){
    const i=last,a=i?.gridLine?.geometry.getAttribute('position');if(!a)return null;
    const points=[];for(let j=0;j<a.count;j++)points.push({x:a.getX(j)+fieldMid(i),y:a.getZ(j)+fieldMid(i),z:a.getY(j)});
    const miningTiles=i.mineMarks?.workOpacity.value?i.mineMarks.workTiles.value.filter(p=>p.w>0).map(p=>({x:p.x,y:p.y,number:p.w})):[];
    return {columns:i.boardSize,rows:i.boardSize,cells:i.boardSize**2,miningTiles,segments:a.count/2,points,material:i.region?'season1-relief':'pixel-v1306',opacity:i.gridAppearance?.inner??.16,outerOpacity:i.gridAppearance?.outer??.29,mode:i.gridAppearance?.mode??'idle',overlaySegments:i.overlayGridSegments||0};
  }
  function coastInfo(){const i=last;if(!isCoast(i?.stage)||!coastPlan)return null;return {revision:coastPlan.revision,cells:i.boardSize**2,sourceCells:coastPlan.rows.flat().length,presets:Object.keys(coastPlan.presets).length,texture:[nativeTexture.image.width,nativeTexture.image.height],pixelRevision:pixelPlan.revision,texelsPerTile:pixelPlan.texelsPerTile,nearest:nativeTexture.magFilter===T.NearestFilter,decor:i.coastDecorInfo||[],exterior:i.coastExteriorCount||0,mines:i.props.children.filter(g=>g.userData.coastMine).length};}
  function exteriorInfo(){const i=last;if(!isCoast(i?.stage)||!exteriorPlan)return null;return {revision:'pixel-v1306',sourceShoreRevision:exteriorPlan.revision,shoreSize:[shoreTexture.image.width,shoreTexture.image.height],cliffSize:[cliffTexture.image.width,cliffTexture.image.height],sandSize:[sandTexture.image.width,sandTexture.image.height],waterSize:[waterTexture.image.width,waterTexture.image.height],sourceTriangles:exteriorPlan.sourceTriangles,landFraction:exteriorPlan.landFraction,details:i.exteriorDetails||[]};}
  function carrierInfo(){
    const i=last;if(!i?.e?.master)return [];
    const e=i.e,rows=[];
    for(const row of i.ships){
      const v=row.visual;if(!v)continue;
      row.g.updateMatrixWorld(true);
      const p=localShipCorners(row.faction).map(c=>c.clone().applyMatrix4(row.g.matrixWorld));
      const world=p.map(q=>{const d=unprojectDelta(e,0,-q.y*HEIGHT*e.scale);return {x:q.x+d.x,z:q.z+d.y}});
      const clearance=Math.max(...[1,-1].flatMap(sign=>[Math.min(...world.map(q=>q.x*sign))-fieldSpan(e)/2,Math.min(...world.map(q=>q.z*sign))-fieldSpan(e)/2]));
      const hull=convexHull(p.map(q=>{const a=q.clone().project(i.camera);return {x:(a.x+1)*i.w/2,y:(1-a.y)*i.h/2}}));
      rows.push({side:v.side,faction:row.faction,art:row.g.userData.carrierArt,sourceSha256:row.g.userData.sourceSha256??null,external:!!row.g.userData.externalCarrier,flight:v.flight,rotation:v.rotation,clearance,expected:v.clearance,push:v.push,scale:v.scale,hull,center:{x:v.x,y:v.y,z:v.z}});
    }
    return rows;
  }
  function carrierArtInfo(){return Object.fromEntries(Object.keys(carrierStyles).map(f=>{if(externalCarriers.has(f))return [f,externalCarriers.get(f).info];const a=carrierAsset(f);return [f,{revision:CARRIER_ART_REV,concept:a.meta.concept,name:a.meta.id,parts:a.parts,triangles:a.triangles,size:a.size,aspect:a.size[2]/a.size[0],batches:a.geometry.length,keyColor:'#'+a.meta.key.toString(16).padStart(6,'0'),supportColor:'#'+a.meta.support.toString(16).padStart(6,'0'),keyVertices:a.keyVertices,supportVertices:a.supportVertices,colors:a.colors,tech:a.meta.tech}]}))}
  function unitArtInfo(){return unitArt?.info()||[]}
  function squadInfo(){return Platoon.info(last)}
  function actorInfo(){return last?[...last.actorsByUnit].map(([u,r])=>({...r.g.userData.unitArt,side:u.side,visible:r.g.visible,awaitingExternal:!!r.awaitingExternal,cargo:r.cargo.visible,position:r.g.position.toArray(),yaw:r.g.rotation.y,launchYaw:r.spawnFacing?.yaw??null,launchReleased:r.spawnFacing?.released??null,dropHeight:r.g.userData.dropHeight??0,scale:r.scale,hud:last.unitHud?.get(u)??null})):[]}
  function state(){const i=last;return {contacts303:i?.trails?.cuts303?.count()??0,mode:problem?'failed':ready?'three':'loading',reason:problem,loadState,revision:T?.REVISION??null,unitArtRevision:unitArt?.revision??null,externalElites:unitArt?.externalStatus?.()??{},carrierLoadState,frames:i?.frames||0,artRatio:i?.ratio,qualityStep:i?.pacing?.step||0,stage:i?.stage??null,region:i?.region?.info()??null,scenery:i?.scenery?.info()??null,lighting:i?.lighting?.info()??null,nativeTriangles:i?.nativeTriangles||0,nativeBatches:raw?.groups.length||0,actors:i?.actorsByUnit.size||0,props:i?.props.children.length||0,ships:i?.ships.length||0,effects:i?.used||0,skillObjects:i?.skillObjects?.info()??{},weather:i?.weather?.info()??{},triangles:i?.renderer.info.render.triangles||0,drawCalls:i?.renderer.info.render.calls||0,lastSubmitMs:i?.lastSubmitMs||0,worldRatio:i?.ratio||0,gridOverlaySegments:i?.overlayGridSegments||0,bufferPixels:i?i.canvas.width*i.canvas.height:0,directDisplay:!!i?.canvas.isConnected,legacyFrames:0,pixiLoaded:!!globalThis.PIXI}};
  function passage(u){
    const row=last?.actorsByUnit.get(u),v=row?.appearance?.foot;
    return v?projected(v.x+fieldMid(last),v.z+fieldMid(last),v.y):null;
  }
  function projected(x,y,z=0){if(!last)return null;const p=new T.Vector3(x-fieldMid(last),z,y-fieldMid(last)).project(last.camera);return {x:(p.x+1)*last.w/2,y:(1-p.y)*last.h/2}}
function freeFieldGpu300(meshes,materials,carrierAssets,externalCarriers,unitArt,maps){
  const resources=new Set([...meshes.values(),...materials.values(),...maps]);
  for(const asset of carrierAssets.values())for(const g of asset.geometry)resources.add(g);
  for(const ship of externalCarriers.values()){
    // The rigid clone and template share their meshes, maps and materials.
    ship.instantiate().traverse(o=>{
      if(!o.isMesh)return;
      resources.add(o.geometry);
      for(const m of Array.isArray(o.material)?o.material:[o.material]){
        resources.add(m);
        for(const t of Object.values(m))if(t?.isTexture)resources.add(t);
      }
    });
  }
  for(const r of resources)r?.dispose();
  unitArt?.freeGpu300?.();
  Platoon.freeGpu();
}
  function release(input){const i=instances.get(input);if(!i)return;i.lighting?.dispose();i.region?.dispose();clearGroup(i.ground);clearPlanGhosts(i);for(const row of i.actorsByUnit.values()){clearModelSelection(row);row.monarch?row.texture?.dispose():unitArt.disposeRow?.(row)}i.actorsByUnit.clear();clearGroup(i.actors);clearGroup(i.props);i.trails.dispose();i.skillObjects.dispose();i.finaleCarriers?.dispose();for(const o of i.effects)o.material.dispose();freePixelPass(i);i.disposed=true;
    if(!preview&&instances.size===1)freeFieldGpu300(meshes,materials,carrierAssets,externalCarriers,unitArt,
      [nativeTexture,waterTexture,shoreTexture,cliffTexture,sandTexture]);
    i.renderer.dispose();i.renderer.forceContextLoss?.();i.canvas.remove();instances.delete(input);if(last===i)last=null}
  function dispose(){for(const input of [...instances.keys()])release(input);Platoon.dispose();meshes.forEach(x=>x.dispose());materials.forEach(x=>x.dispose());unitArt?.dispose();externalCarriers.forEach(ship=>ship.dispose());externalCarriers.clear();nativeTexture?.dispose();waterTexture?.dispose();shoreTexture?.dispose();cliffTexture?.dispose();sandTexture?.dispose();for(const a of carrierAssets.values())for(const g of a.geometry)g.dispose();carrierAssets.clear();carrierBounds.clear();meshes.clear();materials.clear();last=null}
  addEventListener('pagehide',ev=>{if(!ev.persisted)dispose()});
  function prefetchElites(ids){requestField().then(()=>{if(ready){completeFleet();unitArt?.prefetch?.(ids)}});}
  return Object.freeze({recordMiss:(...args)=>movement?.recordMiss(...args),
    recordVolley:(...args)=>movement?.recordVolley(...args),
    recordCombatBeat:(...args)=>movement?.recordCombatBeat(...args),
    recordShieldBreak:(...args)=>movement?.recordShieldBreak(...args),
    recordStatusStart:(...args)=>movement?.recordStatusStart(...args),
    dioramaInfo:()=>last?.district?.info()??null,fieldAvailability,retryField,graphicsFailure:()=>/webgl|context lost/i.test(problem),begin,state,projected,release,dispose,readImpactInfo:()=>last?.readImpact?.info(),firstRead:(unit,at)=>last?.readImpact?.first(unit,at),finaleInfo:()=>({...last?.finaleCarriers?.info(),cargo:last?.finaleCargo??0}),surfaceAPI,get load(){return requestField()},gridInfo,coastInfo,exteriorInfo,carrierVisual,carrierHit,carrierInfo,carrierArtInfo,unitArtInfo,actorInfo,squadInfo,mineInfo,prefetchElites,ghostHit,bodyHit,unitHud,unitHudInfo,pixelLayerInfo,miniatureStyle,commandArtInfo});
})();
