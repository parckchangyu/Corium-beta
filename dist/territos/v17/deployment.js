// Coordinates in scene space. entryAt is simulation time, never wall clock.
// The hull gets latched for departure only. The rack follows the live ship.
export const LAND=.58, DOCK=1.32;
const {sin,cos,PI}=Math, clamp=t=>Math.min(1,Math.max(0,t)), smooth=t=>clamp(t)**2*(3-2*clamp(t));
const off=(p,x,y,z)=>{const q=p.clone();q.x+=x;q.y+=y;q.z+=z;return q};
const local=(p,a,x,y,z)=>off(p,x*cos(a)+z*sin(a),y,z*cos(a)-x*sin(a));
export const POD_HIT=.38;
const podHeight=age=>1.67*(1-clamp(age/POD_HIT)**1.84)+.038*sin(PI*clamp((age-POD_HIT)/.14));
export function flight(h,age){
  const f=clamp(age/LAND),arch=sin(PI*f),{ground,origin,faction,yaw}=h;
  let foot=ground.clone(),size=1,bank=0;
  if(faction==='union'){
    const fall=f<.61?1-1.59*f*f:.408361*(1-(f-.61)/.39)**1.72;
    foot=local(foot,yaw,-.12*arch,Math.max(1.68,h.dropHeight)*fall,-.51*(1-smooth(f)));
    bank=-.15*sin(f*PI*2)*arch;
  }else if(faction==='black_comet'){
    const travel=smooth(f*1.16)*.87+.13*smooth((f-.60)/.40);
    foot=local(origin.clone().lerp(ground,travel),yaw,.19*arch,.53*arch,0);
    bank=-.21*sin(PI*2*f)*arch;
  }else if(faction==='astra'){
    size=smooth((f-.30)/.43);
    foot.y+=.19*(1-smooth((f-.64)/.36));
  }else if(faction==='monarch'){
    size=smooth((age-POD_HIT-.055)/.143);
    foot.y+=podHeight(age);
  }
  return {foot,size,bank,lift:Math.max(0,foot.y-ground.y)};
}

// At contact the pack's position and pitch are exactly the last mounted pose.
// The release arc, banking turn and final approach no longer sample the unit.
export function packFlight(h,age,dock){
  const back=age>=LAND, t=clamp((age-LAND)/(DOCK-LAND)), f=clamp(age/LAND);
  const k=h.scale||1,arc=sin(t*PI),peel=smooth(t/.32);
  const yaw=h.yaw+PI*smooth(t/.47);
  const pitch=back?.15+.91*peel*(1-smooth((t-.75)/.25)):.15+.79*sin(f*PI);
  const shoulder=local(back?h.ground:flight(h,age).foot,h.yaw,0,(.678+.116*sin(f*PI))*k,-.165*k);
  const p=back?local(shoulder.clone().lerp(dock,smooth((t-.11)/.89)),h.yaw,
    -.26*arc,.68*arc+.17*peel*(1-t),-.12*peel*(1-t)):shoulder;
  const size=k*(1-smooth((t-.87)/.13));
  return {p,yaw,pitch,roll:back?-.51*sin(t*PI*2)*arc:flight(h,age).bank,size,back};
}
function drawPack(h,age,dock,paint,put){
  const {p,yaw,pitch,roll,size}=packFlight(h,age,dock);
  if(!size)return;
  put('pack',p,size,yaw,pitch,roll);
  for(const s of [-1,1]){
    const x=.167*s*size,y=-.204*size;
    const nozzle=local(p,yaw,x*cos(roll)-y*sin(roll),(x*sin(roll)+y*cos(roll))*cos(pitch),(x*sin(roll)+y*cos(roll))*sin(pitch));
    const power=(.71+.21*sin(age*81+s)+.55*Math.abs(sin(age*5)))*size;
    put('jet',nozzle,[.85*size,1.6*power,.85*size],yaw,pitch,roll);
    if(paint.particles){
      const tip=local(nozzle,yaw,0,-.38*power*cos(pitch),-.38*power*sin(pitch));
      paint.ribbon(x=>nozzle.clone().lerp(tip,x),.048*size,0xff6c28,.77);
      paint.spark(nozzle,0xffe593,.06*size,.93);
    }
  }
}

// Pose-space targets follow the actual GLB as the capsule panels retract.
// The capsule owns its own fall. No second carrier-to-tile slide underneath it.
function crownDrop(h,age,row,paint,put){
  const k=h.scale||1,p=h.ground,a=h.yaw;
  const fall=clamp(age/POD_HIT),touch=age-POD_HIT;
  const open=smooth((touch-.043)/.24),fold=smooth((touch-.24)/.33),settle=smooth((touch-.43)/.26);
  const size=k*(1-settle);if(!size)return;
  const lift=podHeight(age),turn=a+(1-smooth(fall))*.97;
  const jolt=sin(PI*clamp(touch/.13));
  const waist=lift+(.378-.05*jolt)*k;
  const rear=smooth((touch-.108)/.36);
  const hub=off(p,0,lift,0);
  if(rear<1)put('podCore',hub,k*(1-rear),turn+open*.76);
  for(let j=0;j<8;j++){
    const az=turn+(j+.5)*PI/4,side=j<4?1:-1;
    for(const top of [true,false]){
      const v=top?open:smooth((touch-.008)/.21),travel=top?fold:smooth((touch-.17)/.38);
      const sideName=side>0?'left_':'right_';
      const joint=top?(j===0||j===7?'chest':sideName+'upper_arm'):sideName+'shin';
      const delta=(top?.112:.074)*v;
      const y=waist+(top?.16*v:-.106*v)*k;
      const start=local(p,az,0,y,(.305+delta)*k);
      const node=travel&&row.external?.polish?.nodes.get(joint);
      const target=node?node.getWorldPosition(p.clone()):local(p,a,side*(top?.21:.12)*k,(top?.64:.21)*k,0);
      const q=local(target,az,0,0,.061*k);
      const pivot=start.lerp(q,travel);
      // Lower panels telescope into the legs first. The top crown fans
      // out, turns over, and seats against the rising shoulders.
      const s=size*(1-travel*.57);
      const pitch=(top?1.17:-.84)*v*(1-travel)+(top?.34:-.19)*travel;
      const roll=side*(top?-.52:.32)*sin(travel*PI);
      put(top?'podCrown':'podSkirt',pivot,[s,s*(1-.24*travel),s],az+side*.34*travel,pitch,roll);
    }
  }
  if(age<POD_HIT&&paint.particles){
    for(let i=0;i<4;i++){
      const q=local(hub,turn+PI*i/2,0,.42*k,.237*k);
      paint.ribbon(u=>off(q,0,(.35+.58*fall)*u,0),.035,0xffcf68,.68*fall);
    }
  }else if(touch>=0&&touch<.41&&paint.particles){
    const r=touch/.41;
    paint.pulse(off(p,0,.04,0),0xffd780,.22+.52*r,.84*(1-r));
    for(let j=0;j<8;j++){
      const angle=a+j*PI/4;
      const q=local(p,angle,0,.03+.19*sin(r*PI),.26+.43*r);
      paint.spark(q,0xffdd72,(.056-.035*r)*(1-r*r),1-r);
      put('rock',local(p,angle,0,.053+.08*sin(PI*r),.26+.36*r),.048*(1-r*r),angle,r*8);
    }
  }
}

function airDrop(h,age,row,paint,put){
  const k=h.scale||1,a=h.yaw,p=h.ground,air=flight(h,age),hit=age-LAND;
  const deploy=smooth((age-.062)/.188)*(1-smooth((age-.50)/.19));
  const burn=deploy*smooth((age-.245)/.085)*(1-smooth((age-.47)/.11));
  const aim=air.foot;
  if(deploy>.001)for(const side of [-1,1]){
    const g=k*deploy,tilt=.19+.87*(1-deploy);
    const q=local(aim,a,side*(.16+.151*deploy)*k,(.72-.13*smooth((age-.43)/.2))*k,-.103*k);
    put('stabilizer',q,g,a,.22,-side*tilt);
    if(burn>.001&&paint.particles){
      const b=local(q,a,-side*.029*g,-.153*g,-.03*g);
      put('exhaust',b,[1.22*g,(1.8+sin(age*78)*.23)*burn*g,1.22*g],a,.23,-side*.14);
      paint.spark(b,0xc6faff,.066*burn,.89);
      paint.ribbon(t=>local(b,a,-side*t*.04*k,-.57*t*k,-.11*t*k),.048*burn,0x87e5ff,.87*burn);
    }
  }
  if(!paint.particles)return;
  if(age<LAND){
    const wake=sin(PI*clamp(age/.55));
    for(const s of [-1,1]){
      const origin=local(aim,a,s*.164*k,.65*k,-.10*k);
      paint.ribbon(x=>local(origin,a,s*.125*x*k,.95*k*x,-.51*x*(1-age/LAND)),.038*wake,0xcffaff,wake*.72);
    }
  }
  if(hit<-.134||hit>.73)return;
  // Downwash pushes out a low leading wave before the boots hit. On impact,
  // offset clouds roll outwards, with a faster ballistic fan of grit.
  for(let j=0;j<12;j++){
    const b=a+j*2.4,edge=.18+.062*cos(j*7);
    const early=clamp((hit+.134)/.45),q=clamp((hit-.042*(j%3))/.59);
    const radius=.22+.55*(1-(1-q)**2)+.071*sin(j);
    const pos=(d,y)=>local(p,b,0,y,d);
    if(early>0&&early<1){
      const size=.13*sin(early*PI);
      put('dust',pos(.16+.51*early,.047),[size*1.32,.63*size,size],b,early);
    }
    if(q>0&&q<1){
      const d=edge*Math.pow(sin(PI*q),.69);
      put('vapor',pos(radius,.052+.154*q+.071*sin(PI*q)),[d*1.38,d*(.76+.28*sin(j)),d],b,q*1.57);
    }
    const pebble=clamp(hit/(.33+.042*(j%4)));
    if(pebble>0&&pebble<1){
      put('rock',pos(.16+.56*pebble,.036+sin(pebble*PI)*(.22+.094*cos(j))),.047*(1-pebble**3),b,8*pebble);
    }
  }
}

export function stageArrivals(time,paint,actors,put,returns){
  if(paint.reduced){returns.clear();return}
  for(const [u,row] of actors){
    const h=row.spawnFacing;
    if(!h||!h.ground||h.at!==u.entryAt||u.live===false)continue;
    const age=time-h.at;
    if(age<0||age>=DOCK)continue;
    const a=h.yaw,p=h.ground,t=clamp(age/LAND),f=clamp((age-LAND)/.48),fade=1-smooth(f);
    const spoke=(angle,r,y)=>local(p,angle,0,y,r);
    if(h.faction==='black_comet'){
      returns.add(h);
      if(paint.particles&&age>=LAND&&f<1)for(let j=0;j<10;j++){
        const b=a+PI+(j-4.5)*.31,q=spoke(b,.14+(.35+.09*(j%4))*f,.05+.17*sin(f*PI));
        paint.beam(q,local(q,b,0,.023,.105*fade),j%2?0xff7338:0xffdf81,.011,fade);
      }
    }else if(h.faction==='union'){
      airDrop(h,age,row,paint,put);
    }else if(h.faction==='astra'&&f<1){
      const scale=smooth(t/.31)*(1-.18*f)*fade;
      put('sigil',off(p,0,.028,0),scale,a+.63*t+.32*f);
      put('rosette',off(p,0,.034,0),scale,a-.81*t-.24*f);
      paint.pulse(off(p,0,.048+.91*smooth((t-.22)/.62)),0xafffca,.38*scale,.72*sin(PI*t));
      if(paint.particles)for(let j=0;j<8;j++){
        const b=a+j*PI/4+age*2.7;
        put('sprig',spoke(b,.44*scale,.07+(.77+.22*cos(j*9))*smooth((age-.09)/.72)),scale,b,t*3);
      }
    }else if(h.faction==='monarch'&&age<1.08&&u.stepAt==null&&!u.impact&&!u.strike){
      crownDrop(h,age,row,paint,put);
    }
  }
  // Keep detached packs in flight even if their owners move or leave play.
  for(const h of returns){
    const age=time-h.at;
    if(age<0||age>=DOCK){returns.delete(h);continue}
    const ship=paint.hull?.(h.side);
    drawPack(h,age,ship?off(ship,0,.19,0):h.origin,paint,put);
  }
}
