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
  // Keep a stagger inside each half-second crossing. Both endpoints agree
  // with CombatArt.position. The wave and member position use the same phase.
  swap("for(const k of ['faced','from','target','start','lastTime'])row[k]=prior[k];",
    "for(const k of ['faced','target','lastTime','slotX','slotZ','tight','bearings'])row[k]=prior[k];");
  section('    const top=i.stack.get(u),dx=', '    const c=Math.cos(row.g.rotation.y)',`
    ${marker}
    const reset=!row.faced||e.reduced||time<row.lastTime||time-row.lastTime>.75;
    const dt=reset?0:time-row.lastTime;
    const top=i.stack.get(u),blend=reset?1:-Math.expm1(-dt*13);
    row.slotX=(row.slotX||0)*(1-blend)+(top?.x||0)*blend;
    row.slotZ=(row.slotZ||0)*(1-blend)+(top?.y||0)*blend;
    row.tight=(row.tight??1)*(1-blend)+(top?.79:1)*blend;
    const dx=row.slotX,dz=row.slotZ;
    row.g.position.copy(pos(e,p.x+dx,p.y+dz));
    const mine=u.mode==='mining'&&current.mines[u.mine];
    const started=p.moving&&Number.isFinite(u.ix)&&Number.isFinite(u.iy);
    const x=started?u.x-u.ix:!row.faced?(current.mines[u.mine]?.[0]-u.x||0):0;
    const y=started?u.y-u.iy:!row.faced?(current.mines[u.mine]?.[1]-u.y||0):0;
    const heading=x||y?Math.atan2(x,y):row.faced?row.target:u.side?Math.PI:0;
    // Symmetric two- and three-person layouts may keep their nearest
    // orientation. A U-turn should not make soldiers orbit their centre.
    const count=row.platoon.length,yaw=row.g.rotation.y;
    const turn=arc((heading-yaw)*count)/count;
    row.g.rotation.y=reset?heading:yaw+turn*(-Math.expm1(-dt*9));
    row.faced=true;row.target=heading;row.lastTime=time;
    if(reset||!row.bearings)row.bearings=[];
    // The second and third gunners can see a squadmate's shot before
    // their own trigger. Do not look ahead at a queued target.
    let report=null;
    if(u.mode==='combat')for(const friend of u.members){
      const r=friend.strike;
      if(r&&time>=r.at&&time-r.at<.38&&(!report||r.at>report.at))report=r;
    }`);
  swap('const ox=spot[0]*(top?.79:1)+stagger*(hash(n.seed,6)-.5),\n        oz=spot[1]*(top?.79:1)+stagger*(hash(n.seed,7)-.5);',
    'const ox=spot[0]*row.tight+stagger*(hash(n.seed,6)-.5),\n        oz=spot[1]*row.tight+stagger*(hash(n.seed,7)-.5);');
  section('      const f=p.travel??p.progress??0;', '      const ax=(u.ix-u.x||0)*lag',`
      // Each fireteam has a point, a steady pace and a tail. Swap the
      // flanks on alternate deployments. The derivative stays positive,
      // and all roots cross the same cell boundary on the half-second.
      if(n.pace==null){
        const left=(u.serial+u.side)%2===0?1:-1;
        const slot=count===1?0:count===2?(n.index===0?left:-left):
          n.index===0?1:n.index===(left>0?1:2)?-1:0;
        const scatter=hash(n.seed,16)-.5;
        n.pace=slot*.17+.072*scatter;
        n.offset=slot*(.111+.024*hash(n.seed,17))+.018*scatter;
        n.phase=hash(n.seed,18)*TAU;
        n.hand=hash(n.seed,19)<.5?-1:1;
      }
      const f=clamp(p.travel??p.progress??0);
      const lag=!e.reduced&&started&&m.hp>0?
        -4*f*(1-f)*(n.offset+.009*Math.sin(TAU*f+n.phase)):0;
      n.travel=f-lag;`);
  section('      const shot=m.strike,recent=', '      pose(n,row,u,m,p,e,time,current,exit,goal);',`
      const shot=m.strike,age=time-(shot?.at??-100);
      // A shot briefly takes priority over the march. Never rotate the
      // other two members to follow it or sample a future shot.
      const focus=age>=0&&age<(started?.34:u.mode==='combat'?(u.cadence||2.35):.86);
      const ready=report&&report!==shot&&m.nextAt>time&&m.nextAt-time<.4;
      const cue=ready?report:focus?shot:null;
      const gx=(cue?cue.tx:mine?.[0])-p.x-dx-tx;
      const gz=(cue?cue.ty:mine?.[1])-p.y-dz-tz;
      const old=row.bearings[n.index];
      const facing=gx*gx+gz*gz>.0025?Math.atan2(gx,gz):
        started||old==null?heading:old;
      const wanted=m.hp>0&&!exit?facing:old??heading;
      const gap=arc(wanted-(old??wanted));
      const rate=(n.tank?10:16)*(1+n.pace)*(focus?1.3:1);
      const lead=focus&&age<.1&&dt>0?.76*gap:0;
      const turnBy=clamp(gap*(-Math.expm1(-rate*dt)),-rate*dt,rate*dt);
      const goal=old==null?wanted:old+(Math.abs(lead)>Math.abs(turnBy)?lead:turnBy);
      row.bearings[n.index]=goal;`);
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
    const combat=u.mode==='combat',brace=alive&&guard&&(combat||impact>=0&&impact<.3);
    const weld=alive&&u.mode==='repair',mining=alive&&u.mode==='mining';
    const loop=clock/(geared?2.48:3.42)+seed*.217;
    const phase=fraction(loop),idle=((Math.floor(loop)%3)+3)%3;
    const scan=smooth((phase-.13)/.22)*(1-smooth((phase-.56)/.29));
    const shift=smooth((phase-.06)/.37)*(1-smooth((phase-.55)/.4));
    const breath=clock*(organic?3.86:raider?3.08:2.72)+n.phase;
    const inhale=alive?Math.sin(breath):0;
    const service=weld?fraction(clock/(.71+delay)+seed*.136):0;
    const wrench=smooth(service/.21)*(1-smooth((service-.54)/.31));
    const carry=alive&&loaded?1:0;

    // Extraction progress determines the actual tool contact. Each worker
    // raises the tool at a different speed, then catches its weight.
    const work=mining?((m.progress||0)+index*.19+Math.min(.05,Math.max(0,time-current.elapsed))*(u.workRate||0))/.86:0;
    const cut=fraction(work),chip=time-(m.chippedAt??-100);
    const digging=mining&&m.progress<5-(u.members.length-1-index)*.18-1e-8;
    const wind=digging?smooth((cut-.2)/(.45-.47*n.pace)):0;
    const driveTool=digging?smooth((cut-.72-.24*n.pace)/(.28-.24*n.pace)):0;
    const catchTool=digging&&work>=1?1-smooth(cut*speed/.26):0;
    const chipBeat=mining&&chip>=0?1-smooth(chip*speed/.155):0;
    const dig=Math.max(chipBeat,catchTool)-.72*wind+1.72*driveTool;
    const interval=u.cadence??(sniper?3.4:control?2.7:2.35);
    const alternate=((Math.floor((strike?.at??0)/interval)+seed)&1)?1:-1;
    const mass=(.88+.12*u.tier)*(cannon||guard?1.17:rush?.84:1);
    const span=(ranged?.39:.43)*mass/speed;
    const action=!dead&&elapsed>=0&&elapsed<(still?.12:span);
    const release=action&&!still?elapsed/span:0;
    const attack=action?(still?.25:1-smooth((release-.1)/.90)):0;
    const follow=attack*Math.sin(Math.PI*release);
    const kick=action&&!still&&ranged?attack*Math.exp(-release*4.7)*
      (support?.18:control?.53:cannon?1.28:sniper?1.03:1):0;
    const settle=action&&!still?smooth((release-.22)/.27)*(1-smooth((release-.53)/.47)):0;
    const hit=alive&&impact>=0?(.53+.47*smooth(impact*speed/.066))*(1-smooth((impact*speed-.068)/.25)):0;
    const incoming=hit&&Number.isFinite(m.impact?.sx)&&Number.isFinite(m.impact?.sy)?
      Math.atan2(m.impact.sx-p.x,m.impact.sy-p.y)-goal:0;
    const sideHit=hit*Math.sin(incoming),frontHit=hit*Math.cos(incoming);
    // A ready clock may be cancelled. It can only raise a weapon, never
    // start an attack or draw a flash without a confirmed contact.
    const until=(m.nextAt??Infinity)-time;
    const loadTime=(sniper?.68:guard?.39:support?.48:.32)*mass/speed;
    const prepare=alive&&combat&&until>0&&!action?smooth(1-until/loadTime):0;
    const aim=ranged?Math.max(prepare,attack):0;
    const cycle=n.travel,plant=Math.sin(cycle*Math.PI);
    const drive=walking?smooth(plant*4):0;
    const swingPhase=Math.PI*(3*cycle+(u.ix||0)+(u.iy||0)+index)+
      plant*(n.pace*3.7+.36*Math.sin(n.phase));
    const stride=walking?Math.sin(swingPhase):0;
    const trail=drive*Math.sin(swingPhase-.78);
    const rest=alive&&!walking&&!combat&&!mining&&!weld&&!action;
    const since=time-(u.stepAt??-100)-(u.stepDuration||0);
    const relax=rest?smooth(since*speed/.26):0;
    const drift=relax*(geared?.71:.55+.52*profile.drift);
    const glance=idle===0?-.25*scan:idle===1?.37*scan:.085*inhale*shift;
    const sway=drift*n.hand*(idle===2?.038*shift:.015*inhale*shift);
    const tip=dead?smooth(fall/.58):0,sink=dead?smooth((fall-.76)/.40):0;
    const lower=brace?.023:0;
    const deploy=alive&&u.crewSpawnAt!=null?1-smooth((time-u.crewSpawnAt)/delay):0;
    const weight=carry;
    const recoil=still?0:attack-(ranged?.25:.40)*follow;`);
  section('    deck.rotation.set((walking?profile.lean:0)', '    deck.scale.setScalar(Math.max(.001,1-sink',`
    // These transforms are shared with Unity's FollowStage. The shader
    // separately flexes legs, sleeves, vanes, paws and mounted weapons.
    const breathWeight=alive?(sniper&&combat?.23:1)*(1-.85*aim)*(1-.75*drive):0;
    const air=breathWeight*inhale;
    const weightShift=idle===2?relax*shift:0;
    const press=guard?.178*attack-.092*prepare:rush?.234*attack-.146*prepare:
      support?-.106*prepare+.122*follow:control?.13*prepare-.081*follow:
      (sniper?.135:cannon?.088:.064)*aim;
    const sweep=guard?.12*attack+.073*follow-.06*prepare:rush?.27*attack+.25*follow-.23*prepare:
      support?.19*follow-.16*prepare:control?.16*attack-.15*prepare:
      (sniper?.031:.079)*attack-.063*follow;
    const altitude=wing&&!dead?.084+(still?0:.038*inhale+.018*Math.sin(breath*1.81)):0;
    const spring=walking&&!tank&&!wing?(beast?.047:.031)*stride*stride:0;
    // The base has regained its footing before the shoulder or barrel
    // finishes damping. Only the upper gesture continues into the hold.
    const slide=ranged?-profile.kick*(kick*1.18-.2*settle)*smooth((.36-elapsed)/.15):
      ((guard?.107:.154)*attack-.039*follow)*smooth((.52-elapsed)/.17)-.046*prepare;
    const flex=geared?.48:organic?1.25:1;
    const recoilBank=raider?.172:geared?.04:.075;
    const patrol=alive&&combat&&!action&&!prepare&&!walking&&control?.11*inhale:0;
    let pitch=drive*(profile.lean+(rush?.074:.034))+.022*trail+
      press-.127*kick+.038*settle+.197*dig-.166*frontHit+
      (brace?.073:0)+.045*carry+.04*air*flex+.085*weightShift+
      (weld?.07+.16*wrench:0);
    let twist=glance*drift*n.hand+alternate*sweep+patrol+.056*trail*flex+
      n.hand*(.127*dig-.092*wrench+.062*weightShift)-.105*sideHit;
    let bank=.073*stride*flex+sway*1.17+.077*sideHit+.043*hit*n.hand+
      n.hand*(.054*dig+.037*wrench)+alternate*(recoilBank*kick-.093*follow);
    if(wing&&!dead){
      bank+=.103*air+.043*stride+.147*(hit-.48*attack);
      pitch+=drive*(.072+.041*plant)+.042*attack-.052*hit;
      twist+=.077*air;
    }else if(beast){
      pitch+=.062*stride*stride+.041*air+.059*attack;
      bank+=.038*trail;
    }else if(raider&&alive){
      bank+=n.hand*.034+.041*Math.sin(.7*breath)+.045*trail;
      pitch+=.046-.041*attack;
    }
    if(tank){
      // Keep the wheel line planted. The tower takes the larger motion.
      pitch=.42*pitch+(model.locomotion==='wheel'?.055:.021)*stride;
      bank*=.26;twist*=.69;
    }
    deck.rotation.set(pitch+tip*(tank?.38:1.34),twist+(wing?tip*1.35:0),bank+tip*(wing?.48:.26));
    const gaze=n.hand*(idle===2?-.24*inhale*shift:.34*scan);
    FieldRig.sample(n,clock,stride,inhale,drift*gaze,
      recoil,alternate,dig,hit,brace,wrench,tip,aim,weight);
    const vertical=spring+.013*air*flex-.026*weightShift-.037*hit-lower-
      .019*prepare-.022*wrench-.024*Math.max(0,dig)+(support?.036*follow:0);
    deck.position.set((tank?.22:1)*(sway-.017*stride-.037*sideHit+
        n.hand*.019*dig+alternate*(rush?.048*follow:.013*kick)),
      altitude+vertical*h*(tank?.32:1),
      (tank?.68:1)*(slide+.044*dig-.046*frontHit+.024*wrench));`);
  swap('const advance=beast?.202:.255;',`const advance=beast?.202:.255;
      // Counter the body's vertical travel on the supporting foot. The
      // opposite diagonal continues to lift on a four-legged miniature.
      const rise=h*(beast?.047:.031)*step*step;
      leg.position.y-=rise;if(beast)arm.position.y-=rise;`);
  swap('arm.rotation.set(-lead*.144-.16*fire', 'arm.rotation.set(-lead*.144*(1-.85*Math.max(aim,fire))-.16*fire');
  return source.slice(0,start)+text+source.slice(end);
}
