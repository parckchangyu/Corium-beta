// Unity's ActorMotion animates the legs inside its vertex shader. StageMotion
// then replaces the body pose, so the hips must follow that SAME footfall.
// These two functions are embedded next to the packaged Platoon solver.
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

// Visual state is carried by the render row across network packets. No combat
// clocks, visibility, targeting or member records are changed by this pass.
export function polishSquadGait(source){
  const marker='// The formation follows the route. Each member faces its own work.';
  if(source.includes(marker))return source;
  const start=source.indexOf('const FieldRig=(()=>{');
  const end=source.indexOf('  function actors(i,e,current,time,showcase){',start);
  if(start<0||end<=start)throw Error('Squad rig missing');
  let text=source.slice(start,end);
  const swap=(before,after)=>{
    if(text.split(before).length!==2)throw Error('Squad motion anchor: '+before.slice(0,70));
    text=text.replace(before,()=>after);
  };
  const section=(a,b,after)=>{
    const i=text.indexOf(a),j=text.indexOf(b,i+a.length);
    if(i<0||j<i)throw Error('Squad motion section: '+a);
    swap(text.slice(i,j),after+'\n');
  };
  swap('  function elite(row,faction)',stageWalk.toString()+'\n'+footfall.toString()+'\n  function elite(row,faction)');
  // Occupy three corners of a cell on the default isometric projection.
  // The two flanks have different depths, so their silhouettes still
  // separate after a camera orbit. Positions never depend on the camera.
  swap('  const slots=[',`  const stageSlots=[[],[[.246,.246],[-.251,.135],[.181,-.249]],
    [[-.246,.110],[.246,-.110]],[[0,0]]];
  const slots=[`);
  // Keep a stagger inside each one-second crossing. Both endpoints agree
  // with CombatArt.position. The wave and member position use the same phase.
  swap("for(const k of ['faced','from','target','start','lastTime'])row[k]=prior[k];",
    "for(const k of ['faced','target','lastTime','slotX','slotZ','tight','bearings','arcs','postures','stepClock','settling'])row[k]=prior[k];");
  section('    const top=i.stack.get(u),dx=', '    const c=Math.cos(row.g.rotation.y)',`
    ${marker}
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
    }`);
  swap('const spot=slots[u.tier][n.index],stagger=profile.drift*.016;',
    'const spot=(row.unityGait?stageSlots:slots)[u.tier][n.index],stagger=profile.drift*(row.unityGait&&count===2?.002:.016);');
  swap('const ox=spot[0]*(top?.79:1)+stagger*(hash(n.seed,6)-.5),\n        oz=spot[1]*(top?.79:1)+stagger*(hash(n.seed,7)-.5);',
    `const ox=spot[0]*row.tight+(count===1?0:stagger*(hash(n.seed,6)-.5)),
        oz=spot[1]*row.tight+(count===1?0:stagger*(hash(n.seed,7)-.5));`);
  section('      const f=p.travel??p.progress??0;', '      const ax=(u.ix-u.x||0)*lag',`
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
      n.travel=f-lag;`);
  // Reserve the fitted half-width and half-depth of a model at either
  // edge. Stacked groups give up room first, without clipping a root across
  // a cell boundary during a stagger or changing a soldier's scale.
  section('      const tx=c*ox+s*oz+ax,', '      const shot=m.strike,recent=',`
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
      n.pivot.position.set(c*tx-s*tz,height(e,p.x+dx+tx,p.y+dz+tz)-base,s*tx+c*tz);`);
  section('      const shot=m.strike,recent=', '      pose(n,row,u,m,p,e,time,current,exit,goal);',`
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
      row.bearings[n.index]=goal;`);
  swap('const desired=arc(goal-row.g.rotation.y);',
    'const desired=row.unityGait?goal-row.g.rotation.y:arc(goal-row.g.rotation.y);');
  swap('walking=alive&&p.moving,loaded=!!u.carry;',
    `walking=alive&&(p.moving||row.unityGait&&row.stepClock.mix===1&&
      time<=row.stepClock.stop),loaded=!!u.carry;`);
  swap('const fall=(time-deathAt)*n.rate;',
    'const fall=(m.fellAt!=null&&row.effects?row.effects.age(m.fellAt,time):time-deathAt)*n.rate;');
  swap('const strike=m.strike,elapsed=time-(strike?.at??-100),impact=time-(m.impact?.at??-100);',
    `const strike=m.strike,visualAge=row.effects?.age;
    const elapsed=visualAge?visualAge(strike,time):time-(strike?.at??-100);
    const impact=visualAge?visualAge(m.impact,time):time-(m.impact?.at??-100);
    const planning=current.phase==='command';`);
  section('    const speed=n.rate*profile.rate,clock=', '    n.activity=dead?',`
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
    const recoil=still?0:attack-(ranged?.25:.40)*follow;`);
  section('    deck.rotation.set((walking?profile.lean:0)', '    deck.scale.setScalar(Math.max(.001,1-sink',`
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
    v[0]=r.x;v[1]=r.y;v[2]=r.z;v[3]=d.x;v[4]=d.y;v[5]=d.z;`);
  // Keep the pose clock frozen during orders, but let the final muzzle
  // flash, contact glint and ore chip finish on the presentation clock.
  section('    const chipAge=time-m.chippedAt;', '      const ignition=f===',`
    const age=row.effects?.age;
    const chipAge=age?age(m.chippedAt,time):time-m.chippedAt;
    const flare=age?age(strike,time):elapsed;
    const spark=age?age(m.impact,time):impact;
    const weaponFlash=action&&ranged&&flare<.092||hit>.74&&spark<.19;
    flash.visible=!still&&!!(weld&&current.phase!=='command'||weaponFlash||
      mining&&chipAge>=0&&chipAge<.092);
    if(flash.visible){
      const k=Math.max(0,flare)/.092;`);
  swap('const advance=beast?.202:.255;',`const advance=beast?.202:.255;
      // Counter the body's vertical travel on the supporting foot. The
      // opposite diagonal continues to lift on a four-legged miniature.
      const rise=h*(beast?.047:.031)*step*step*n.loading;
      leg.position.y-=rise;if(beast)arm.position.y-=rise;`);
  swap('arm.rotation.set(-lead*.144-.16*fire', 'arm.rotation.set(-lead*.144*(1-.85*Math.max(aim,fire))-.16*fire');
  return source.slice(0,start)+text+source.slice(end);
}
