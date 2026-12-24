// A single footfall leaves a brief local trace. Never allocate a mesh or
// consume budget reserved for the combat, read and targeting layers.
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

export function traces(s,one){
  const hook='    i.readImpact.draw(i,paint,time);';
  s=one(s,hook,hook+'\n    if(!e.preview&&!showcase)fieldTraces(i,e,current,time,paint);');
  const head='  function regionalDetails(i,e,current,time,paint){';
  return one(s,head,fieldTraces+'\n'+head);
}

// The command adapter has already resolved the release. Use its snapshots,
// never a second collision test. No cue means no extra geometry.
export function skills(s,one){
  s=one(s,'beam,spark,ribbon,physical=false,crowding}', 'beam,spark,ribbon,physical=false,crowding,low=false}');
  const open=" if(c.phase==='release'&&(c.link||c.bloom||c.snag)){";
  const close=' // The 3D view supplies the physical prop, telegraph and impact.';
  if(s.indexOf(open)<0||s.indexOf(open)!==s.lastIndexOf(open)||s.indexOf(close)<s.indexOf(open))
    throw Error('Missing command release art');
  const old=s.slice(s.indexOf(open),s.indexOf(close));
  return one(s,old,open+`
   const target=c.link?point(c.link.x,c.link.y,.085):end;
   const compact=low||air<.76||!particles;
   if(reduced){
     ring(target,c.bloom?.39:c.snag?.25:.32,c.bloom?mint:c.snag?gold:accent,.76);
   }else if(c.link&&key==='FU03'){
     // Start promptly, from the marked target. Short transfers must still
     // reach the next unit before the ordinary shot disperses.
     const v=clamp(t*2.78),tip=off(target,0,.35);
     const head=middle.clone().lerp(tip,v);
     if(v<1){
       line(middle.clone().lerp(tip,clamp(v-.56)),head,.037,accent);
       if(!compact)dot(head,.085,white);
     }
     if(v>.7&&t<.68)ring(target,.21+.16*t,accent,.89);
   }else if(c.link&&key==='FM02'){
     // The previous knight's imprint is b, the destination of the advance.
     // Lift a thin stroke to the new blade, then leave a tapering cut.
     const v=clamp((t-.22)*1.76),yaw=Math.atan2(target.z-b.z,target.x-b.x);
     const radius=Math.hypot(target.x-b.x,target.z-b.z);
     const cut=f=>spoke(b,radius*(.89+.16*Math.sin(Math.PI*f)),.54-.34*f,yaw+(f-.5)*1.42);
     const blade=spoke(b,.38,.43,yaw-.71);
     if(t<.46)line(b,blade,.032,gold,1-t/.46);
     if(v>0&&v<1){
       line(blade,cut(0),.024,gold,1-v);
       if(!compact&&ribbon)ribbon(f=>cut(Math.max(0,v-.37*(1-f))),.106*air,gold,alpha*air);
       line(cut(Math.max(0,v-.14)),cut(v),.038,white);
       if(!compact)dot(cut(v),.077,gold);
     }
     if(v>.75&&!compact)line(cut(.78),cut(1),.021,gold,.72);
   }else if(c.bloom&&key==='SA02'&&age>.21){
     const v=clamp((age-.21)/.29),count=compact?3:5;
     for(let j=0;j<count;j++){
       const z=j*TAU/count+.38*v,d=.16+.26*v;
       const root=spoke(target,.115,.012,z),tip=spoke(target,d,.03+.12*v,z);
       for(const side of [-1,1]){
         const mid=spoke(target,d*.74,.04+.055*v,z+side*.29);
         line(root,mid,.021,mint);line(mid,tip,.023,side>0?white:mint);
       }
       if(!compact)dot(tip,.049,white);
     }
   }else if(c.snag&&key==='FB01'&&age>.17){
     const v=clamp((age-.17)/.19),d=.245+.2*(1-v)**2;
     for(let j=0;j<6;j++){
       const z=j*TAU/6;
       line(spoke(target,d,j%2?.158:.04,z),spoke(target,d,j%2?.04:.158,z+TAU/6),.033,gold);
     }
     if(!compact&&v>.79)ring(target,.285,gold,.77);
   }
 }
`);
}
