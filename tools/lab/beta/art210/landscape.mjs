// 194. A recent hit leaves a charred furrow at the nearest measured
// hull socket. The mark is deck-local even while the carrier turns.
// Cooling embers and their smoke taper into the existing damage tiers.
export function scorchedDeck(row,sockets,hit,time,block,low){
  const t=time-hit?.at;
  if(!(t>=0&&t<4.8&&hit.amount>0)||!hit.from)return;
  const g=row.g;
  if(row.scorch?.event!==hit){
    const dx=hit.from.x-3.5-g.position.x,dz=hit.from.y-3.5-g.position.z;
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

// 195–198. Outside the 8×8 play area. Each corner has its own repeating
// phase, with a quiet middle section for the four open carrier sites.
export function rimMotion(stage,time,block){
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

// The simulation switches to hauling at five work seconds. Fill the visible
// pack only up to that moment. The baked crystal owns the actual return trip.
export function packFill(u,row,time,elapsed,point,block,low){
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
