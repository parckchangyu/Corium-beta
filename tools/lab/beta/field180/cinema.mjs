// Orient the impulse along the incoming shot, projected onto the hull's
// longitudinal and transverse axes. Feed it into the existing projection
// before clearance, pickup and attachments are calculated.
export function hullImpulse(e,side,p,yaw){
  if(e.reduced||e.preview)return;
  const hit=e.state.hullHits?.[side],dt=e.time-hit?.at;
  if(!hit?.from||!(dt>=0&&dt<.55))return;
  const dx=p.wx-hit.from.x,dz=p.wy-hit.from.y,dist=Math.hypot(dx,dz);
  if(!(dist>.01))return;
  const t=dt/.55;
  const k=Math.sin(t*Math.PI*2.24)*(1-t)**2*(.032+.042*Math.min(1,(hit.amount||0)/75))/dist;
  return {pitch:(dx*Math.sin(yaw)+dz*Math.cos(yaw))*k,roll:(dz*Math.sin(yaw)-dx*Math.cos(yaw))*k};
}

// Draw only after the warnings, damage indicators and weapon paths. Use
// the optional remainder of the existing strip batch, with no new meshes.
export function finaleStrokes(i,s,time,paint){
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
      const a=valid(from)?Math.atan2(from.y-3.5-p.z,from.x-3.5-p.x):side*PI;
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
