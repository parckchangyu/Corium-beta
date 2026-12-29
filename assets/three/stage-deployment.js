// Coordinates in scene space. entryAt is simulation time, never wall clock.
// The hull gets latched for departure only. The rack follows the live ship.
export const LAND=.58, DOCK=1.32;
const {sin,cos,PI}=Math, clamp=t=>Math.min(1,Math.max(0,t)), smooth=t=>clamp(t)**2*(3-2*clamp(t));
const off=(p,x,y,z)=>{const q=p.clone();q.x+=x;q.y+=y;q.z+=z;return q};
const local=(p,a,x,y,z)=>off(p,x*cos(a)+z*sin(a),y,z*cos(a)-x*sin(a));
export const TOUCH=.38;
const dropHeight=age=>1.67*(1-clamp(age/TOUCH)**1.84);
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
    foot.y+=dropHeight(age);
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
  const size=k*(1.18+.29*peel)*(1-smooth((t-.87)/.13));
  return {p,yaw,pitch,roll:back?-.51*sin(t*PI*2)*arc:flight(h,age).bank,size,back};
}
function drawPack(h,age,dock,paint,put){
  const {p,yaw,pitch,roll,size}=packFlight(h,age,dock);
  if(!size)return;
  put('pack',p,size,yaw,pitch,roll);
  for(const s of [-1,1]){
    const x=.167*s*size,y=-.204*size;
    const nozzle=local(p,yaw,x*cos(roll)-y*sin(roll),(x*sin(roll)+y*cos(roll))*cos(pitch),(x*sin(roll)+y*cos(roll))*sin(pitch));
    if(paint.particles&&paint.ribbon&&age>.018){
      const tail=Math.min(age,age>LAND?.124:.083);
      const tip=packFlight(h,age-tail,dock);
      const mid=packFlight(h,age-tail*.5,dock);
      const port=v=>local(v.p,v.yaw,.167*s*v.size,-.204*v.size*Math.cos(v.pitch),-.204*v.size*Math.sin(v.pitch));
      const q=port(mid),end=port(tip);
      paint.ribbon(t=>{
        const a=1-t;
        return off(nozzle,(q.x-nozzle.x)*2*t*a+(end.x-nozzle.x)*t*t,
          (q.y-nozzle.y)*2*t*a+(end.y-nozzle.y)*t*t,
          (q.z-nozzle.z)*2*t*a+(end.z-nozzle.z)*t*t);
      },.033*size,0xff963c,.72*clamp(age/.12));
    }
    const power=(.71+.21*sin(age*81+s)+.55*Math.abs(sin(age*5)))*size;
    put('jet',nozzle,[.85*size,1.6*power,.85*size],yaw,pitch,roll);
    if(paint.particles){
      const tip=local(nozzle,yaw,0,-.38*power*cos(pitch),-.38*power*sin(pitch));
      paint.ribbon(x=>nozzle.clone().lerp(tip,x),.048*size,0xff6c28,.77);
      if(age>LAND&&age<LAND+.39){
        const v=(age-LAND)/.39;
        put('ash',local(nozzle,yaw,-s*.084*v,-.26*v,-.21*v),[.152*size,.18*size,.56*sin(PI*v)]);
      }
      put('sunburst',nozzle,[.19*size,.24*power,.69*size]);
      paint.spark(nozzle,0xffe593,.06*size,.93);
    }
  }
}

// The visible rig is the entire vehicle. Light follows the hinges of the
// live model. No shell, carrier casing or scale swap is part of this entry.
function crownDrop(h,age,row,paint,put){
  if(!paint.particles)return;
  const k=h.scale||1,p=h.ground,a=h.yaw,t=age-TOUCH;
  const joints=row.external?.polish?.nodes;
  const pivot=(key,side,r,y)=>joints?.get(key)?.getWorldPosition(p.clone())||
    local(p,a,side*r*k,dropHeight(age)+y*k,0);
  for(const s of [-1,1]){
    const l=s>0?'left_':'right_';
    if(t<0){
      const q=pivot(l+'upper_arm',s,.19,.33),power=.36+.56*smooth(age/TOUCH);
      put('gilt',q,[.128*k,.29*k,power*.67]);
      paint.ribbon(u=>local(q,a,s*.047*u,.54*k*power*u,-.053*u),.021*k,0xffcf68,.66*power);
    }
    if(t>=0)for(const [name,start,r,y] of [['shin',.056,.11,.18],['upper_arm',.27,.20,.58],['hand',.47,.31,.42]]){
      const f=(t-start-(s>0?.057:0))/.19;
      if(f<=0||f>=1)continue;
      const q=pivot(l+name,s,r,y),light=sin(PI*f);
      put('gilt',q,[.20*k,.163*k,.84*light]);
      paint.spark(q,0xffebae,.038*k*light,.92*light);
    }
  }
  // A final lock travels from the sternum to the visor after unfolding.
  if(t>.46&&t<.76){
    const u=(t-.46)/.30;
    const q=pivot('chest',0,0,.67).lerp(pivot('head',0,0,.86),smooth(u));
    put('gilt',local(q,a,0,0,.156*k),[.183*k,.097*k,.91*sin(PI*u)]);
  }
  if(t>=0&&t<.41){
    const r=t/.41;
    paint.pulse(off(p,0,.038,0),0xffd780,.22+.5*r,.81*(1-r));
    for(let j=0;j<8;j++){
      const angle=a+j*PI/4;
      const q=local(p,angle,0,.03+.16*sin(r*PI),.26+.40*r);
      paint.spark(q,0xffdd72,(.047-.03*r)*(1-r*r),1-r);
      put('rock',local(p,angle,0,.053+.084*sin(PI*r),.26+.34*r),.041*(1-r*r),angle,r*8);
      if(j%2===0)put('veil',local(p,angle,0,.081,.24+.31*r),[.22,.12,.42*sin(PI*r)]);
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
    const q=local(aim,a,side*(.16+.205*deploy)*k,(.72-.13*smooth((age-.43)/.2))*k,-.103*k);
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
  if(hit>-.084&&hit<.215){
    const f=(hit+.084)/.299;
    for(const s of [-1,1])put('frost',local(p,a,s*(.16+.21*f),.08,0),
      [.22+.23*f,.24-.14*f,.82*sin(PI*f)]);
  }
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
      if(j%2===0)put('veil',pos(radius*.78,.052+.22*q),[.26,.156,.48*sin(PI*q)]);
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
    paint.arriving=true;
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
      const scale=1.16*smooth(t/.31)*(1-.18*f)*fade;
      put('sigil',off(p,0,.028,0),scale,a+.63*t+.32*f);
      if(paint.particles&&scale>.01){
        put('pollen',off(p,0,.085,0),[.64*scale,.21*scale,.61*scale]);
        for(const s of [-1,1])put('pollen',spoke(a+age*5+s*PI/2,.31*scale,.06+.64*t),
          [.082*scale,.58*scale,.84*sin(PI*t)]);
      }
      put('rosette',off(p,0,.034,0),scale,a-.81*t-.24*f);
      if(paint.particles&&t>.53&&f<.87){
        const v=clamp((age-.53*LAND)/.63);
        for(const sign of [-1,1])paint.ribbon(x=>{
          const q=v-(1-x)*.29;
          return spoke(a+sign*PI/2+q*5.71,.328+.088*sin(q*PI),.054+.884*clamp(q));
        },.025*sin(v*PI),0xbfffd6,.63*sin(v*PI));
      }
      paint.pulse(off(p,0,.048+.91*smooth((t-.22)/.62)),0xafffca,.38*scale,.72*sin(PI*t));
      if(paint.particles)for(let j=0;j<8;j++){
        const b=a+j*PI/4+age*2.7;
        put('sprig',spoke(b,.44*scale,.07+(.77+.22*cos(j*9))*smooth((age-.09)/.72)),scale,b,t*3);
      }
    }else if(h.faction==='monarch'&&age<1.14&&u.stepAt==null&&!u.impact&&!u.strike){
      crownDrop(h,age,row,paint,put);
    }
  }
  // Keep detached packs in flight even if their owners move or leave play.
  for(const h of returns){
    const age=time-h.at;
    if(age<0||age>=DOCK){returns.delete(h);continue}
    paint.arriving=true;
    const ship=paint.hull?.(h.side);
    drawPack(h,age,ship?off(ship,0,.19,0):h.origin,paint,put);
  }
}
