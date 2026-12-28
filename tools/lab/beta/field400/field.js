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
