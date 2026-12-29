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
    if(reset||!row.bearings)row.bearings=[];`);
  swap('const ox=spot[0]*(top?.79:1)+stagger*(hash(n.seed,6)-.5),\n        oz=spot[1]*(top?.79:1)+stagger*(hash(n.seed,7)-.5);',
    'const ox=spot[0]*row.tight+stagger*(hash(n.seed,6)-.5),\n        oz=spot[1]*row.tight+stagger*(hash(n.seed,7)-.5);');
  swap('n.delay*.22*Math.sin(Math.PI*f):0;',`(.018+.027*n.index+.054*n.delay)*Math.sin(Math.PI*f)**2:0;
      n.travel=clamp(f-lag);`);
  section('      const shot=m.strike,recent=', '      pose(n,row,u,m,p,e,time,current,exit,goal);',`
      const shot=m.strike,age=time-(shot?.at??-100);
      // A shot briefly takes priority over the march. Never rotate the
      // other two members to follow it or sample a future shot.
      const focus=age>=0&&age<(started?.34:u.mode==='combat'?(u.cadence||2.35):.86);
      const gx=(focus?shot.tx:mine?.[0])-p.x-dx-tx;
      const gz=(focus?shot.ty:mine?.[1])-p.y-dz-tz;
      const old=row.bearings[n.index];
      const facing=gx*gx+gz*gz>.0025?Math.atan2(gx,gz):
        started||old==null?heading:old;
      const wanted=m.hp>0&&!exit?facing:old??heading;
      const gap=arc(wanted-(old??wanted));
      const rate=(n.tank?10:16)*n.rate*(focus?1.3:1);
      const goal=old==null?wanted:old+clamp(gap*(-Math.expm1(-rate*dt)),-rate*dt,rate*dt);
      row.bearings[n.index]=goal;`);
  section('    const work=mining?', '    const interval=u.cadence',`
    // The strike of a mining tool belongs to the worker's extraction
    // boundary. Finish a short worker's recovery without looping at the cap.
    const work=mining?((m.progress||0)+index*.19+Math.min(.05,Math.max(0,time-current.elapsed))*(u.workRate||0))/.86:0;
    const cut=fraction(work),chip=time-(m.chippedAt??-100);
    const digging=mining&&m.progress<5-(u.members.length-1-index)*.18-1e-8;
    const dig=digging?smooth((cut-.21)/(.38+delay*.32))*(-.64+1.64*smooth((cut-.72)/.28))
      +(work>=1?1-smooth(cut/.27):0):mining&&chip>=0?1-smooth(chip/.17):0;`);
  section('    const action=!dead&&elapsed>=0', '    const hit=alive&&impact',`
    // The event is contact, not the start of a second wind-up. A heavy
    // launcher settles later than a support pulse. Melee follows through
    // across the body without a muzzle or a backwards gun kick.
    const mass=(.88+.12*u.tier)*(role==='fire'||role==='guard'?1.17:role==='rush'?.84:1);
    const span=(ranged?.29:.36)*mass/speed;
    const action=!dead&&elapsed>=0&&elapsed<(still?.12:span);
    const release=action&&!still?elapsed/span:0;
    const attack=action?(still?.25:1-smooth((release-.10)/.90)):0;
    const follow=attack*Math.sin(Math.PI*release);
    const kick=action&&!still&&ranged?attack*Math.exp(-release*3.8)*
      (role==='support'?.24:role==='control'?.53:role==='fire'?1.13:1):0;`);
  section("    const aim=alive&&u.mode==='combat'?", '    const drift=rest?',`
    const until=(m.nextAt??Infinity)-time;
    const prepare=alive&&u.mode==='combat'&&until>0&&until<.34?smooth(1-until/.34):0;
    const aim=ranged?Math.max(prepare,attack):0;
    const cycle=n.travel,plant=Math.sin(cycle*Math.PI);
    const tempo=.14*(n.rate-1)*Math.sin(TAU*cycle);
    const stride=walking?Math.sin(Math.PI*(3*cycle+(u.ix||0)+(u.iy||0)+index+tempo)):0;
    const drive=walking?smooth(plant*3.6):0;`);
  swap('const recoil=action&&!still?(alternate>0?attack:(.67+.33*Math.cos(26*elapsed))*attack):0;',
    'const recoil=still?0:attack-(ranged?.25:.40)*follow;');
  swap('deck.rotation.set((walking?profile.lean:0)+.11*dig-.119*hit+.13*attack*!ranged+.11*lower+',
    `deck.rotation.set(drive*profile.lean+.11*dig-.119*hit+.11*lower+
      (ranged?(role==='sniper'?.065*aim:0)-.078*kick:.124*attack-.048*follow-.054*prepare)+`);
  swap("alternate*attack*(ranged?.036:.21),",
    "alternate*(ranged?.036*attack-.024*follow:.18*attack+.11*follow-.09*prepare),");
  swap('const bounce=walking&&!tank?(beast?.051:.023)*Math.abs(stride):0;',
    'const bounce=walking&&!tank&&!wing?(beast?.027:.014)*stride*stride:0;');
  swap('deck.rotation.x+=walking?.06+.032*plant:.06*attack-.052*hit;',
    'deck.rotation.x+=drive*(.06+.032*plant)+.06*attack-.052*hit;');
  swap('ranged?-profile.kick*kick:.085*attack);',
    'ranged?-profile.kick*kick:(brace?.045:.083)*attack-.025*follow-.018*prepare);');
  swap('const advance=beast?.202:.255;',`const advance=beast?.202:.255;
      // Counter the body's vertical travel on the supporting foot. The
      // opposite diagonal continues to lift on a four-legged miniature.
      const rise=h*(beast?.027:.014)*step*step;
      leg.position.y-=rise;if(beast)arm.position.y-=rise;`);
  swap('arm.rotation.set(-lead*.144-.16*fire', 'arm.rotation.set(-lead*.144*(1-.85*Math.max(aim,fire))-.16*fire');
  return source.slice(0,start)+text+source.slice(end);
}
