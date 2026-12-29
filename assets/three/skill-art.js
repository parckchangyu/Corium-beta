// Match the simulation's cast, release and (where present) delayed impact.
// Every active shares the same renderer in 8x8 play and 5x5 demonstrations.
const TAU=Math.PI*2,clamp=t=>Math.min(1,Math.max(0,t));
const castSpan={FU05:.20,FB05:.25,FA05:.15,FM05:.15,FU03:.22,FU04:.15,FB03:.20,FB04:.20,FA03:.18,FA04:.25,FM03:.18,FM04:.16,C01:.25,C02:.35,C03:.1,C04:.15,C05:.15,C06:.2,C07:.15,C08:.15,C09:0,FU01:.25,FU02:.15,FB01:.25,FB02:.2,FA01:.25,FA02:.25,SU01:.35,SU02:.30,SB01:.15,SB02:.25,SA01:.25,SA02:.20,FM01:.15,FM02:.1,SM01:.15,SM02:.25};
const lifeSpan={FU05:.60,FB05:.42,FA05:.41,FM05:.64,FU03:.57,FU04:.84,FB03:.72,FB04:.55,FA03:.79,FA04:.88,FM03:.82,FM04:.56,C01:.43,C03:.38,C04:.41,C05:.66,C07:.69,C08:.58,C09:.34,FU01:.56,FU02:.71,SU01:1.1,SU02:.55,FB01:.48,FB02:.8,SB01:.51,SB02:.43,FA01:.86,FA02:.63,SA01:.60,SA02:.48,FM01:.61,FM02:.39,SM01:.72,SM02:1};
const ink={U:0x6cdeff,B:0xff7739,A:0x68f9b0,M:0xffce64};

function skillTravel(age){
  const u=clamp(age/.28),r=.09;
  return u<r?u*u/(2*r*(1-r)):u>1-r?1-(1-u)**2/(2*r*(1-r)):(u-r*.5)/(1-r);
}
function skillBank(id,v){
  return (id==='SA02'?.456:id==='FB03'?.173:.078)*Math.sin(Math.PI*v);
}
export function drawSkill(c,age,{point,color,reduced,particles,pulse,beam,spark,ribbon,physical=false,crowding,low=false}){
 if(age<0||!Number.isFinite(age)||!Number.isFinite(c.x)||!Number.isFinite(c.y))return;
 if((c.effect==='trap'||c.id==='SB02'||c.effect==='snare'||c.id==='FA05')&&c.side&&c.phase!=='impact')return;
 const cast=c.phase==='cast',impact=c.phase==='impact',key=c.id,house=key[1];
 const life=cast?castSpan[key]??.25:impact?.63:lifeSpan[key]??.62;
 if(age>=life)return;
 const t=age/life,q=1-(1-t)**3,alpha=(1-t*t)*.91,wave=Math.sin(t*Math.PI);
 const a=point(c.src?.x??c.x,c.src?.y??c.y,.46),b=point(c.x,c.y,.085);
 const r=Math.max(.48,Number(c.radius)||.58),mint=0x78ffbc,gold=0xffca66,red=0xff7041,white=0xe3fcfd,accent=ink[house]??color;
 const off=(p,x=0,y=0,z=0)=>{const v=p.clone();v.x+=x;v.y+=y;v.z+=z;return v};
 const ring=(p,R,col=color,opacity=1,vertical=false)=>pulse(p,col,R,opacity*alpha,vertical);
 // Tighten airborne details while preserving the ground radius and timing.
 const air=1-.54*(crowding?.get(c)||0);
 const line=(p,v,w=.023,col=color,opacity=1)=>beam(p,v,col,w,opacity*alpha*air);
 const dot=(p,s=.06,col=white)=>{if(particles)spark(p,col,s,alpha*air)};
 const spoke=(p,d,h,j)=>off(p,d*Math.cos(j),h,d*Math.sin(j));
 if(key[0]==='P'&&key.length===4){
   const guide=c.glyph,sign=c.side?-1:1;
   const tier=c.tier785||0,serial=Number(key.slice(2));
   if(cast){
     if(reduced){ring(b,.34,accent,.65);return}
     const radius=.49-.29*q;
     ring(a,.13+.18*(1-q),accent,.67);
     dot(a,.06+.09*q,white);
     if(tier>=2)ring(b,.56-.34*q,tier===3?gold:accent,.72,true);
     for(let i=0;i<3;i++){
       const d=i*TAU/3+t*sign;
       line(spoke(b,radius,.04,d),spoke(b,radius+.12,.04,d),.025,accent);
     }
     if(a.distanceTo(b)>.65)line(a,b,.011,accent,.42);
     return;
   }
   const list=c.points||[c],compact=low||air<.7;
   let prior=a;
   for(const [i,p] of list.entries()){
     const at=point(p.x,p.y,.11),tip=off(at,0,.28);
     const phase=clamp((t-(c.shape==='chain'?i*.14:0))*1.5),rise=Math.sin(phase*Math.PI);
     if(!phase)continue;
     const origin=c.shape==='chain'?prior:a;
     prior=tip;
     if(reduced){ring(at,.36,guide==='heal'?mint:accent,.7);continue}
     const dir=Math.atan2(tip.z-origin.z,tip.x-origin.x);
     const support=['heal','boost','shield'].includes(guide);
     const chroma=support?(guide==='heal'?mint:guide==='boost'?gold:accent):accent;
     const angle=dir+serial*2.39996,span=.44+.045*tier;
     const sweep=(fn,w,hue,opacity=1)=>{
       if(!compact&&particles&&ribbon)ribbon(fn,w*air,hue,alpha*opacity*air);
       else line(fn(0),fn(1),w*.45,hue,opacity);
     };
     // One focal burst per cast. Secondary chain links keep their own contact spark.
     const beat=clamp(phase*1.32),blast=1-(1-beat)**3;
     if(i===0&&beat<1){
       const sparkColor=tier===3?gold:white;
       const n=compact?3:5+2*tier;
       for(let j=0;j<n;j++){
         const d=angle+j*TAU/n,flight=.62+.31*Math.sin(j*23.3+serial);
         const mote=f=>spoke(at,span*flight*(.35+f*1.28),
           .09+(support?.87*f:.42*(1-f)+Math.sin(f*Math.PI)*flight*.38),d+(support?f*1.2:0));
         const head=mote(blast);
         line(mote(Math.max(0,blast-.18*(1-beat))),head,.025*(1-beat),j%2?chroma:sparkColor,1-beat);
         if(!compact)dot(head,.056*(1-beat),j%2?chroma:sparkColor);
       }
       ring(at,span*(.4+blast),chroma,.89*(1-beat));
       if(tier>=1)ring(at,span*(.2+.75*blast),sparkColor,.63*(1-beat));
       if(tier>=2&&!compact){
         // Split coronas rise around supports and rake along the strike direction on hits.
         for(const turn of [-1,1]){
           const edge=f=>spoke(at,span*(.86+.35*blast),
             .08+(support?.64*beat:.34*f),angle+turn*(f*1.92+q*2.4));
           sweep(edge,.073*(1-beat),chroma,.88);
         }
       }
       if(tier===3){
         const flare=off(tip,0,.16),length=.69*(1-beat)**2;
         line(off(flare,0,-.28),off(flare,0,length*2.5),.065*(1-beat),gold,.95);
         line(spoke(flare,length,0,dir),spoke(flare,length,0,dir+Math.PI),.042*(1-beat),white);
         dot(flare,.22*(1-beat));
       }
     }
     if(c.shape==='chain'&&phase<.8){
       const route=f=>{
         const zig=Math.sin(Math.PI*f)*(.1+.02*tier)*Math.sin(phase*23+f*22+serial);
         return spoke(origin.clone().lerp(tip,f),zig,.12*Math.sin(Math.PI*f),dir+Math.PI/2);
       };
       sweep(route,.082+.013*tier,accent,.78);
       for(let j=0;j<5;j++)line(route(j/5),route((j+1)/5),.018,white);
       dot(tip,.13*rise,white);
     }
     if(guide==='heal'||guide==='boost'||guide==='shield'){
       if(i<3)line(origin,tip,.014,accent,.48);
       const hue=guide==='heal'?mint:guide==='boost'?gold:accent;
       ring(at,.27+.17*q,hue,.6);
       if(i===0&&!compact){
         for(let k=0;k<2;k++){
           const stem=f=>spoke(at,.28+.14*Math.sin(f*Math.PI),.05+.74*f,angle+k*Math.PI+phase*3.8-2.2*f);
           sweep(stem,.055+.008*tier,hue,.85);
           dot(stem(phase),.08,white);
         }
       }
       const n=guide==='shield'?6:3;
       for(let j=0;j<n;j++){
         const d=j*TAU/n+phase*.48;
         const anchor=spoke(at,.31,.04+phase*.36,d);
         if(guide==='shield'){
           line(anchor,spoke(at,.31,.04+phase*.36,d+TAU/n),.024,hue);
           if(!compact)line(anchor,off(anchor,0,.24*rise),.012,hue,.66);
         }else{
           line(anchor,off(anchor,0,.15),.023,hue);
           line(off(anchor,-.06,.07),off(anchor,.06,.07),.019,hue);
         }
       }
     }else if(guide==='bind'){
       for(let j=0;j<4;j++){
         const d=j*TAU/4+phase*.62;
         line(spoke(at,.42,0,d),spoke(at,.19,.58*rise,d+.84),.032,accent);
       }
       ring(at,.39-.16*rise,accent,.82);
       ring(off(at,0,.5*rise),.22+.1*(1-rise),white,.66);
     }else if(guide==='slash'||guide==='dash'){
       const cuts=key==='PA07'?3:key==='PU06'?2:1;
       for(let k=0;k<cuts;k++){
         const u=clamp(phase*cuts-k);if(!u||u===1)continue;
         const swing=(k%2?-1:1)*sign;
         const blade=f=>spoke(tip,.42,.33-f*.56,dir+swing*(f-.5)*3);
         sweep(f=>blade(u-(1-f)*.35),.12+tier*.019,accent,.93);
         if(tier>=1&&!compact)sweep(f=>off(blade(u-(1-f)*.38),0,-.09),.042,tier===3?gold:white,.72);
         for(let j=0;j<4;j++)line(blade(u-j*.055),blade(u-(j+1)*.055),.04-j*.007,j?accent:white);
       }
       if(guide==='dash')line(origin,tip,.046,accent,.8*rise);
     }else if(guide==='pull'||guide==='push'){
       line(origin,tip,guide==='pull'?.028:.017,accent);
       const dest=p.end?point(p.end.x,p.end.y,.32):tip;
       const wavefront=tip.clone().lerp(dest,q);
       for(const side of [-1,1])line(wavefront,spoke(wavefront,.29,0,dir+side*2.42+(guide==='pull'?Math.PI:0)),.038,white);
       if(!p.end)ring(at,.45*q,red,.8,true);
     }else{
       const shot=origin.clone().lerp(tip,clamp(phase*3));
       line(origin,shot,guide==='shot'?.025:.038,accent,.88);
       if(phase<.5&&c.shape!=='chain'){
         const tracer=f=>origin.clone().lerp(tip,clamp(phase*3-(1-f)*.47));
         sweep(tracer,.079+tier*.023,accent);
         line(tracer(0),shot,.027,white);
         if(tier>=1)for(const side of [-1,1])
           line(spoke(tracer(0),.075*side,.014,dir+Math.PI/2),shot,.017,tier===3?gold:accent);
       }
       dot(shot,.09+.014*tier);
       if(guide==='drain')dot(tip.clone().lerp(origin,phase),.096,red);
       if(phase>.22)ring(at,.12+phase*.38,accent,.75);
     }
     if(!compact&&i<3)dot(off(tip,0,.23*rise),.055,accent);
   }
   return;
 }

 const end=c.arrival?point(c.arrival.x,c.arrival.y,.085):b,middle=off(b,0,.34);
 if(c.phase==='release'&&(c.link||c.bloom||c.snag)){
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
 // The 3D view supplies the physical prop, telegraph and impact. Keep only
 // complementary trails. The stand-alone line painter still supports replays.
 if(physical&&!cast&&!(key==='SM01'&&impact&&c.riposte)){
   if(key==='SM02'&&impact)return;
   if(key==='SU01'&&impact){
     if(!reduced&&particles&&t<.43)line(b,off(b,0,1.86*(1-t)),.037*(1-t),white,.91);
     return;
   }
   if(['FA02','FB01','FB02','SB01','SB02','FM01','C07','C08','SM01'].includes(key))return;
   if(!impact&&['FA01','SM02'].includes(key))return;
   if(key==='FU01'){ring(b,.55-.22*q,red,.65);return}
   if(key==='C05'){ring(b,.5-.22*q,white,.57);return}
   if(key==='SU01'&&!impact){ring(b,r*(1-t),red,.6);return}
 }
 if(reduced){
   if(cast)return;
   if(key==='SM01'&&impact&&c.riposte){
     ring(off(a,0,-.38),.31,gold,.79);ring(b,.27,c.inherited?white:gold,.78);
   }
   else if(key==='FM05')ring(off(a,0,-.375),r,gold,.65);
   else if(key==='FU04'||key==='FB03')ring(c.landing?point(c.landing.x,c.landing.y,.085):end,.34,accent,.65);
   else if(key==='SA02'){ring(end,.34,gold,.63);ring(b,.34,mint,.63)}
   else ring(b,r*.65,color,.65);
   return;
 }
 const angle=Math.atan2(b.z-a.z,b.x-a.x);
 const rel=(p,z,x,h)=>off(p,Math.cos(angle)*z-Math.sin(angle)*x,h,Math.sin(angle)*z+Math.cos(angle)*x);
 const path=(fn,width,col=accent,v=1)=>{if(particles&&ribbon)ribbon(fn,width*air,col,alpha*v*air)};
 const arc=(p,radius,h,ang,span,w,col=accent)=>path(f=>spoke(p,radius,h,ang+span*f),w,col);
 const signs=[-1,1];
 // The return stroke is its own event. It starts at the blocked ally even
 // when the original knight has already moved or left the board.
 if(key==='SM01'&&impact&&c.riposte){
   if(age>=.45)return;
   const glow=c.inherited?white:gold;
   const v=clamp((age-.046)/.143),fade=1-clamp((age-.18)/.19);
   const from=a.clone().lerp(middle,Math.min(.36,.32/Math.max(.01,Math.hypot(a.x-b.x,a.z-b.z))));
   const edge=from.clone().lerp(middle,v),tip=rel(edge,.08,0,.035);
   if(age<.25){
     const latch=1-age/.25;
     line(rel(from,0,-.18,.13),rel(from,0,.18,.13),.031,gold,latch);
     for(const s of signs)line(rel(from,0,s*.18,.13),off(from,0,-.18),.038,glow,latch);
   }
   if(v>0&&fade>0){
     const h=from.clone().lerp(middle,clamp(v-.63+.63*(1-fade)));
     line(h,tip,.067,gold,.94*fade);line(off(h,0,.029),off(tip,0,.029),.025,white,fade);
     for(const s of signs)line(rel(edge,-.14,s*.084,0),tip,.037,glow,fade);
   }
   const f=clamp((age-.168)/.281);
   if(f>0){
     const cut=1-(1-f)**3;
     line(rel(middle,0,.31-.63*cut,.33-.68*cut),rel(middle,0,.31-.63*f,.33-.68*f),.071,white,1-f);
     for(const s of signs)line(rel(middle,0,s*.12,.08),rel(middle,0,s*.46*cut,.23*cut),.032,gold,1-f);
     ring(b,.16+.24*cut,gold,.65*(1-f));
   }
   return;
 }
 function rays(p,count,length,col,h=0,angle0=0){
   for(let j=0;j<count;j++){
     const k=angle0+j*TAU/count;
     line(spoke(p,q*length*.56,h*.42,k),spoke(p,q*length+.06,h,k),.021*(1-t*.7),col);
   }
 }
 if(cast){
   // Tighten at the feet first. No target damage or blast during the tell.
   const at=off(a,0,-.38),d=.38-.18*t;
   if(key==='SA02'||key==='SM01'){
     const col=key==='SA02'?mint:gold;
     line(off(at,0,.12),off(at,0,.31).lerp(middle,t),.018,col,.83);
     ring(b,.38-.115*t,col,.81);
   }
   if(house==='U'){
     for(const sign of signs)line(rel(at,sign*d,-d,.04),rel(at,sign*d,d,.04),.018,accent);
   }else if(house==='B'){
     for(let j=0;j<4;j++)line(spoke(at,d,.07,j*1.57+t),spoke(at,d*.81,.23,j*1.57+t+.38),.025,j%2?gold:red);
   }else if(house==='A'){
     for(const sign of signs)path(f=>spoke(at,d*(1-f*.7),f*.62,t+f*2+sign*1.57),.057,mint);
   }else if(house==='M'){
     for(let n=0;n<4;n++)line(spoke(at,d,.012,n*TAU/4),spoke(at,d,.012,(n+1)*TAU/4),.016,gold);
   }else{
     for(const sign of signs)arc(at,d,.015,angle+t+sign*1.57,2,.046);
   }
   ring(at,d,color,.46);dot(off(at,0,.12+.41*t),.052,accent);return;
 }
 switch(key){
 case 'C01':
   path(f=>rel(a.clone().lerp(middle,.12+f*.88),0,.15*(.4-f),.44*(1-f)+.18*Math.sin(f*Math.PI)-.21*q),.115*(1-t),gold);
   rays(middle,5,.40,gold,.18*wave,angle+.4);
   ring(b,.1+.39*q,color,.83);break;
 case 'C03':
   for(const s of signs){
     const z=rel(middle,0,s*.16,-.04),start=rel(a,0,s*.14,-.18);
     line(start.clone().lerp(z,t),z,.024*(1-t));
     path(f=>rel(start.clone().lerp(z,f),0,s*.13*Math.sin(f*Math.PI),.08*Math.sin(TAU*f)),.083*(1-t));
   }
   ring(b,.09+.22*t);break;
 case 'C04':{
   const front=b.clone().lerp(end,clamp(age/.28));
   for(const s of signs){
     line(rel(front,-.26,.26*s,.23),rel(front,.11,0,.23),.033,white);
     path(f=>rel(front,-.35+.50*f,s*(.34-.24*f),.13+.18*Math.sin(f*Math.PI)),.088);
   }
   ring(front,.16+.30*wave,color,.67,true);break;
 }
 case 'C05':
   for(const s of signs){
     path(f=>spoke(b,.40-.18*q,.05+.59*f,s*TAU*f+q*2.3),.061);
     line(spoke(b,.48,.01,angle+s*1.57),spoke(b,.19,.27,angle+s*1.57),.022,white);
   }
   for(let n=0;n<3;n++)ring(off(b,0,.09+n*.155),.42-.21*q,n===1?white:color,.80);break;
 case 'C07':
   for(let j=0;j<6;j++){
     const v=j*TAU/6;
     line(spoke(b,.37,.07,v),spoke(b,.34,.19+q*.44,v+.12),.016);
     line(spoke(b,.34,.19+q*.44,v+.12),off(b,0,.23+q*.63),.012,white,.76);
   }
   arc(b,.39,.08+.48*q,-q*4,5,.062);ring(b,.38);break;
 case 'C08':
   for(const s of signs){
     const h=.22+.43*q;
     line(off(b,s*.17,h),off(b,0,h+.22),.024,gold);
     line(off(b,s*.14,h-.15),off(b,0,h+.04),.018,white);
     path(f=>off(b,s*(.29+.11*Math.sin(Math.PI*f)),.09+.69*q*f,.14*Math.sin(f*TAU)),.086,gold);
   }break;
 case 'C09':
   // Taper the two wakes into the landing point and leave the body clear.
   for(const s of signs){
     const reach=Math.min(1,.32+t*1.49);
     const wake=f=>{
       const m=reach*(t*t+(1-t*t)*f);
       return rel(a.clone().lerp(middle,m),0,s*(.09+.13*Math.sin(Math.PI*m)),
         -.19+.078*s+.064*Math.sin(Math.PI*f));
     };
     const width=(.012+.044*wave)*(1-t),hue=s<0?white:accent;
     if(ribbon&&particles)path(wake,width,hue,.79);
     else line(wake(0),wake(1),width*.6,hue,.6);
   }
   break;
 // Union. Range ticks, reticles, angular field boundaries and extraction gates.

 // Cue coordinates are snapshots of the participants at the instant of release.
 case 'FU03':{
   const origins=c.partner?[a,point(c.partner.x,c.partner.y,.46)]:[a];
   for(const origin of origins){
     const front=origin.clone().lerp(middle,clamp(t*4));
     line(origin,front,.013,accent,.66);
     line(origin.clone().lerp(middle,clamp(t*4-.35)),front,.033,white);
     dot(front,.075,gold);
   }
   for(let j=0;j<4;j++)arc(b,.47-.25*q,.1,j*TAU/4+.14,.98,.044,accent);
   break;
 }
 case 'FU04':{
   const dest=c.landing?point(c.landing.x,c.landing.y,.085):end;
   const base=b.clone().lerp(dest,clamp(age/.28));
   if(!physical){
     line(a,off(base,0,.36),.023,white);
     dot(a.clone().lerp(off(base,0,.36),1-q),.06,accent);
   }
   for(const sign of signs){
     const h=.34*wave;
     line(rel(base,0,.27*sign,h),rel(base,0,0,h+.16),.031,accent);
     arc(base,.34,.045,angle+sign*TAU/4-.77,1.54,.055,white);
   }
   break;
 }
 case 'FU05':{
   if(!impact){
     if(!physical)ring(b,.92*r,accent);
     break;
   }
   // A single low flare. The hit stays below the health bar.
   const f=1-clamp(age/.31),core=off(b,0,.35);
   if(f>0)for(const d of signs){
     line(off(core,d*.72*(1-f),0),off(core,d*1.04,0),.048*f,white,.9);
     line(off(core,0,d*.25*(1-f)),off(core,0,d*.46),.034*f,white,.7);
   }
   rays(b,8,r,accent,.2*wave,TAU/16);
   ring(b,r*q,white,.66);break;
 }
 case 'FB03':{
   const dest=c.landing?point(c.landing.x,c.landing.y,.46):a;
   const yaw=Math.atan2(dest.z-a.z,dest.x-a.x);
   const wake=(v,d)=>spoke(a.clone().lerp(dest,v),skillBank(key,v)+d*.124,-.313,yaw+TAU/4);
   const v=skillTravel(age),tail=skillTravel(age-.123);
   if(v>tail)for(const d of signs){
     const curve=f=>wake(tail+f*(v-tail),d);
     line(curve(.46),curve(1),.03,d>0?red:gold);
     path(curve,.053,red,.74);
   }
   if(c.amount>0){
     // A loot trail curves back to the raider. A shot travels outwards.
     for(let j=0;j<3;j++){
       const k=clamp((age-.048*j)/.421);
       if(k<=0||k>=1)continue;
       const gem=f=>off(middle.clone().lerp(dest,f),0,Math.sin(f*Math.PI)*(.29+j*.072));
       const p=gem(k);
       line(gem(Math.max(0,k-.14)),p,.03,j===1?0xeebbff:gold);
       dot(p,.063,white);
     }
   }else{
     const f=clamp(age/.105),hit=clamp((age-.072)/.214);
     if(f>0&&hit<1)line(a.clone().lerp(middle,clamp(f-.56+.56*hit)),a.clone().lerp(middle,f),.046,gold,1-hit);
     if(hit>0&&hit<1)for(const d of signs)line(middle,rel(middle,.18,d*.31*hit,.19*hit),.032,red,1-hit);
   }
   if(age<.21)ring(b,.34*(1-age/.21),red);
   break;
 }
 case 'FB05':{
   if(!impact){
     if(!physical)ring(b,r,red);
     break;
   }
   if(!physical)ring(b,r*q,gold);
   for(let j=0;j<6;j++){
     const v=TAU*j/6+.17,tip=spoke(b,r*.74*q,.41*wave,v);
     line(spoke(b,.33*r*q,.2*wave,v),tip,.019*(1-t),red);
     dot(tip,.049*(1-t),gold);
   }
   break;
 }
 case 'FA05':{
   if(!impact){
     if(!physical)ring(b,.32*wave,mint);
     break;
   }
   for(const sign of signs){
     path(f=>spoke(b,.41-.12*q,f*.54*q,sign*(f*3.11+q)),.055,mint);
   }
   if(c.drain!==false){
     const curve=f=>rel(middle.clone().lerp(a,f),0,.08*Math.sin(f*TAU),.23*Math.sin(f*Math.PI));
     const k=clamp(t*1.38);
     path(f=>curve(clamp(k-(1-f)*.32)),.064,mint);
     dot(curve(k),.073,white);
   }
   break;
 }
 case 'FM05':{
   const origin=off(a,0,-.375);
   const v=skillTravel(age),tail=skillTravel(age-.145);
   if(v>tail)for(const sign of signs){
     const trail=f=>{
       const u=tail+(v-tail)*f;
       return rel(origin.clone().lerp(b,u),0,skillBank(key,u)+sign*(.14+.14*(1-f)),.09+.155*f);
     };
     path(trail,.061,sign>0?gold:white);
     line(trail(.31),trail(1),.023,gold);
   }
   // The crown is planted on the vacated cell. The hit fans out here.
   const burst=clamp(age/.33);
   if(burst<1)for(let j=0;j<4;j++){
     const ang=TAU*j/4;
     arc(origin,r*(1-(1-burst)**3),.145*Math.sin(burst*Math.PI),ang+.11,1.25,.051*(1-burst),gold);
   }
   const h=Math.sin(Math.PI*clamp((age-.05)/.53));
   if(h>0)for(const d of signs){
     const tip=off(origin,d*.242,.284*h),dip=off(origin,d*.116,.148*h),heel=off(origin,d*.172,.057);
     line(off(origin,0,.33*h),dip,.04,white,h);line(dip,tip,.039,gold,h);
     line(tip,heel,.034,gold,h);line(heel,off(origin,0,.057),.042,gold,h);
   }
   break;
 }
 case 'FB04':
   for(const s of signs){
     const v=rel(middle,0,s*.31*(1-q),.17-.37*q);
     line(rel(middle,0,s*.38,.26),v,.037,gold);
     if(c.salvage)line(v,v.clone().lerp(a,q),.028,red);
   }
   rays(b,6,.41,red,.41*wave,.2);break;
 case 'FA03':
   for(let j=0;j<6;j++){
     const v=TAU*j/6+t*.86,p=spoke(b,.34*(1-t),.13+1.1*(1-q),v);
     line(p,off(p,0,.11),.023,mint);dot(p,.04,white);
     arc(b,.19+.36*q,.11*wave,v,.51,.038,mint);
   }
   ring(middle,.25*wave,mint,.82,true);break;
 case 'FA04':
   for(const v of c.links||[]){
     const goal=point(v.x,v.y,.32);
     for(const sign of signs){
       const curve=f=>{const p=a.clone().lerp(goal,f);p.y+=.28*Math.sin(f*Math.PI);p.x+=sign*.12*Math.sin(f*TAU);return p};
       path(f=>curve(f*q),.044,sign<0?mint:white,.84);
       dot(curve(q),.063,mint);
     }
     ring(off(goal,0,-.21),.34*wave,mint);
   }break;
 case 'FM03':{
   const center=off(middle,0,.31+.24*q);line(a,center,.018,gold);
   for(let j=0;j<10;j++){
     const v=t+TAU*j/10;
     line(spoke(center,.32,j%2?.03:.22,v),spoke(center,.32,j%2?.22:.03,v+TAU/10),.025,j%2?white:gold);
   }
   ring(center,.33,gold);break;
 }
 case 'FM04':
   path(f=>rel(middle,.55*Math.sin(f*Math.PI)-.27,.56-f*1.12,.49-f*.76),.084,gold);
   for(let j=0;j<4;j++)line(spoke(b,.41,.05,TAU*j/4),spoke(b,.41,.05,TAU*(j+1)/4),.035,white);
   rays(b,4,.53,gold,.32*wave);break;
 case 'FU01':
   ring(middle,.47-.23*q,gold,.72,true);
   for(let n=0;n<4;n++){
     const v=n*TAU/4;
     line(spoke(b,.63-.20*q,.04,v),spoke(b,.43-.19*q,.04,v),.019,white);
     arc(b,.49-.19*q,.05,v+.18,1.17,.045);
   }
   line(a,middle,.011,accent,.54);break;
 case 'FU02':
   for(let j=0;j<8;j++){
     const v=j*TAU/8,top=.08+.24*wave;
     line(spoke(b,r,top,v),spoke(b,r,top,v+TAU/8),.022,accent);
     if(j%2===0)line(spoke(b,r,.02,v),spoke(b,r,top+.08,v),.022,white);
   }
   ring(b,r*q,color,.65);break;
 case 'SU01':
   if(impact){
     line(b,off(b,0,.35+3.5*(1-q)),.018+.12*(1-q),white);ring(b,r*q,gold);rays(b,8,r,gold,.15*wave);
     for(const s of signs)path(f=>off(b,.15*s*Math.sin(f*Math.PI),f*2.5*(1-q)),.12,accent);
   }else{
     ring(b,r,red,.63);ring(b,r*(1-t),gold);line(b,off(b,0,2.2),.008,red,.56);
     for(let j=0;j<4;j++)arc(b,r,.04,t*2+j*1.57,.56,.048);
   }break;
 case 'SU02':
   for(const p of [b,end]){
     for(const s of signs)line(off(p,s*.26),off(p,s*.26,.19+wave*.69),.022,accent);
     ring(p,.32,white);
   }
   path(f=>off(b.clone().lerp(end,f),0,.57*Math.sin(f*Math.PI)),.066);
   for(let j=0;j<3;j++)dot(off(b.clone().lerp(end,clamp(q-j*.12)),0,wave*.56),.061,accent);break;
 // Black Comet. Broken ratchets and trailing embers, abrupt load changes.
 case 'FB01':{
   const to=middle.clone().lerp(off(end,0,.33),clamp(age/.28));
   line(a,to,.014,gold);
   for(let j=0;j<7;j++)dot(a.clone().lerp(to,(j+1-t)/7),j%2?.052:.035,j%2?gold:white);
   for(const s of signs)path(f=>rel(to,.16*Math.sin(f*Math.PI),s*(.18-.17*f),f*.19-.10),.075);
   ring(to,.18-.07*t,red,.9,true);break;
 }
 case 'FB02':{
   if(impact){rays(b,7,r,red,.38*wave,.1);ring(b,.1+r*q,gold);
     for(let n=0;n<5;n++)dot(spoke(b,r*q*.76,.48*wave,n*2.4),.066,red);break}
   const at=z=>off(a.clone().lerp(b,z),0,Math.sin(Math.PI*z)*.96);
   const fly=clamp(age/.42);
   if(fly<1){line(at(Math.max(0,fly-.12)),at(fly),.035,gold);path(f=>at(Math.max(0,fly-.39+.39*f)),.055)}
   dot(at(fly),.1,red);if(fly===1)ring(b,r*(1.1-t),red);break;
 }
 case 'SB01':
   for(const s of signs){
     line(off(b,s*.2,.26),off(b,s*(.08+.16*q),.64*q),.039,red);
     for(let j=0;j<3;j++){
       const h=(j+q)/3;
       dot(off(b,s*(.21+.13*h),h*.89,-.21*h),.072*(1-t),j?gold:red);
     }
     path(f=>off(b,s*(.19+.14*Math.sin(f*Math.PI)),.16+.64*f,-.18*f),.071);
   }break;
 case 'SB02':
   if(impact){rays(b,7,.58,red,.66*wave);ring(b,.48*q,gold);break}
   for(let j=0;j<3;j++)line(spoke(b,.39-.23*q,.08,j*TAU/3),b,.035,gold);
   dot(off(b,0,.09),.068,red);break;
 // Astra. Curves unfurl from the earth. Paired strands exchange endpoints.
 case 'FA01':
   if(impact){ring(b,r*q,mint);for(let j=0;j<4;j++)dot(spoke(b,.28*(1-t),.12+t*.72,j*1.57+t*4),.06,mint);break}
   for(let j=0;j<5;j++){
     const v=j*TAU/5;
     path(f=>spoke(b,.46*q*Math.sin(f*2),.60*q*f,v+.7*f),.073);
     dot(spoke(b,.42*q,.60*q,v+.7),.067,gold);
   }
   ring(b,r*q,mint,.58);break;
 case 'FA02':
   for(let j=-2;j<=2;j++){
     const p=off(b,j*.14),h=(.88-Math.abs(j)*.18)*q;
     line(p,off(p,j*.037,h),.038,mint);
     path(f=>off(p,-.15*Math.sin(f*2),h*(.4+.6*f),f*.14),.065,gold);
   }break;
 case 'SA01':
   for(let j=0;j<6;j++){
     const z=(t*1.22+j/6)%1;dot(spoke(middle.clone().lerp(a,z),.12,Math.sin(z*Math.PI)*.3,z*TAU),.074,mint);
   }
   path(f=>rel(middle.clone().lerp(a,f),0,.11*Math.sin(TAU*f+t*6),.24*Math.sin(f*Math.PI)),.068);
   ring(a,.23*q,mint,1,true);break;
 case 'SA02':{
   const head=skillTravel(age),tail=skillTravel(age-.133);
   for(const s of signs){
     const col=s>0?mint:gold,from=s>0?a:middle,to=s>0?middle:a;
     const step=v=>rel(from.clone().lerp(to,v),0,s*skillBank(key,v),-.31+.125*Math.sin(Math.PI*v));
     if(head>tail){
       const curve=f=>step(tail+f*(head-tail));
       path(curve,.071,col);
       line(curve(.48),curve(1),.029,col,.83);
       dot(curve(.91),.069,white);
     }
     const settle=clamp((age-.225)/.248);
     if(settle>0){
       const foot=off(to,0,-.36);
       ring(foot,.17+.23*Math.sin(settle*Math.PI/2),col,1-settle);
     }
   }
   break;
 }
 // Monarch. A planted standard, a pair of advancing rails, a folded
 // escutcheon and a bell whose strike only appears at the actual pulse.
 case 'FM01':{
   const top=off(b,0,.24+.61*q),tip=off(top,.32,-.12,.10);
   line(b,top,.026,gold);line(top,tip,.041,white);
   for(const s of signs)line(tip,off(top,.43,-.13+s*.12,.18),.024,gold);
   for(let j=0;j<4;j++)line(spoke(b,.43,.02,j*TAU/4),spoke(b,.43,.02,(j+1)*TAU/4),.019,gold);
   break;
 }
 case 'FM02':
   for(const s of signs){
     const v=rel(middle,0,s*.21,-.2),p=rel(a,0,s*.20,-.26);
     path(f=>p.clone().lerp(v,t+(1-t)*f),.08);
     line(v,rel(middle,.18,0,-.16),.028,gold);
     for(let j=0;j<2;j++)dot(p.clone().lerp(v,clamp(q-j*.16)),.061,white);
   }break;
 case 'SM01':
   line(a,middle,.017,gold,.72);
   for(const s of signs){
     const corner=rel(b,.08,s*.32*q,.60),ridge=rel(b,.04,0,.77);
     line(ridge,corner,.025,gold);line(corner,off(b,0,.10),.024,white);
     path(f=>rel(b,.04,s*.25*q*Math.sin(Math.PI*f),.10+f*.66),.066);
   }
   ring(b,.34,gold);break;
 case 'SM02':
   if(impact){
     for(let n=0;n<3;n++)if(t>=n*.12)ring(off(b,0,.05+n*.13),r*clamp((t-n*.12)*1.7),n===1?white:gold);
     rays(b,6,r*.82,gold,.19*wave,Math.PI/6);
     line(b,off(b,0,1.07*(1-t)),.044*(1-t),white);
   }else{
     ring(b,r,gold,.65);
     for(let j=0;j<4;j++)arc(b,r*(1-.59*t),.06,TAU*j/4+.34,1.14,.065);
     dot(off(b,0,.22+.54*(1-t)),.065,gold);
   }break;
 // Historical cue IDs in saved replays only.
 case 'C02':if(!impact)ring(a,.26*(1-t),white,.72,true);else{ring(b,r*q);rays(b,8,r,color)}break;
 case 'C06':line(off(b,-.20,.45),off(b,.20,.45),.05,mint);line(off(b,0,.25),off(b,0,.65),.05,mint);break;
 default:ring(b,.12+r*q);
 }
}

// Passive events remain secondary to aim, actor silhouettes and active telegraphs.
export function drawPassive(c,age,{point,pulse,beam,spark,ribbon,particles,reduced,crowding}){
 if(!Number.isFinite(c.x)||!Number.isFinite(c.y)||age<0||age>=.66)return;
 const t=age/.66,q=1-(1-t)**2,a=(1-t)*.84*(1-.8*(crowding?.get(c)||0));
 const b=point(c.x,c.y,.24),owner=c.unit&&Number.isFinite(c.unit.x)&&Number.isFinite(c.unit.y)?point(c.unit.x,c.unit.y,.38):b;
 const ice=0x9fe7ff,gold=0xffcd72,green=0x88ffbd,ore=0xd6a5ff;
 const at=(p,x=0,y=0,z=0)=>{const v=p.clone();v.x+=x;v.y+=y;v.z+=z;return v};
 const ring=(p,r,col,v=true)=>pulse(p,col,r,a,v);
 const line=(p,v,col,w=.021)=>beam(p,v,col,w,a);
 const gem=(p,col,r=.048)=>{if(particles)spark(p,col,r,a)};
 if(reduced){ring(b,.25,ice,false);return}
 const h=.18+.23*q,up=at(b,0,h);
 const arc=(p,col,n)=>{for(let j=0;j<n;j++)gem(at(p,.23*Math.cos(j*TAU/n+t*3),h,.23*Math.sin(j*TAU/n+t*3)),col)};
 // Short curved accents stay below the head and share the strike batch.
 const stroke=(fn,col,w=.029)=>{if(particles&&ribbon)ribbon(fn,w,col,a)};
 const lift=(col,turn=1)=>{for(const s of [-1,1])stroke(f=>{
   const angle=(q+.49*f)*TAU*turn;
   return at(b,s*.21*Math.cos(angle),-.16+.48*q+.17*f,s*.21*Math.sin(angle));
 },col)};
 switch(c.type){
 case 'succession':
   for(const s of [-1,1])stroke(f=>at(b,s*.23*(1-f),-.13+.45*q+.17*f,0),gold,.044);
   ring(at(b,0,-.12),.31*(1-q),gold,false);break;
 case 'cooperation':
   for(const s of [-1,1]){
     ring(at(up,s*(.084+.14*(1-q))),.13,ice);
     stroke(f=>at(up,s*(.084+.26*(1-f)*(1-q)),.10*Math.sin(Math.PI*f)),ice);
   }break;
 case 'plunder':{
   const path=f=>at(b.clone().lerp(owner,1-(1-f)**2),0,.4*Math.sin(f*Math.PI));
   stroke(f=>path(Math.max(0,t-.32*(1-f))),ore,.042);
   gem(path(t),ore,.10);ring(owner,.25*q,ore);break
 }
 case 'resonance':lift(green);arc(b,green,3);ring(b,.34*q,green,false);break;
 case 'sacrifice':lift(ice,-.65);if(c.protectedAt)line(owner,point(c.protectedAt.x,c.protectedAt.y,.38),ice);ring(owner,.33,ice);break;
 case 'pursuit':for(const s of [-1,1]){
   stroke(f=>at(up.clone().lerp(owner,(1-q)*(1-f)),0,s*.12*(1-f)),gold);
   line(at(up,-.24,s*.13),up,gold);
 }break;
 case 'ricochet':{
   // A single contracting sight on the hit cell, independent of later movement.
   const center=at(b,0,-.16),r=.38-.16*q;
   ring(center,r,ice,false);
   for(const s of [-1,1]){
     line(at(center,s*(r-.06)),at(center,s*(r+.09)),ice);
     line(at(center,0,0,s*(r-.06)),at(center,0,0,s*(r+.09)),ice);
   }
   break;
 }
 case 'splash':
   stroke(f=>at(b,.42*q*Math.cos(TAU*f),.26*Math.sin(t*Math.PI),.42*q*Math.sin(TAU*f)),gold);
   if(c.unit?.id==='U13')for(const sign of [-1,1])line(at(up,sign*.21),at(up,sign*.09),ice);
   for(let j=0;j<5;j++)gem(at(b,.42*q*Math.cos(j*TAU/5),Math.sin(t*Math.PI)*.26,.42*q*Math.sin(j*TAU/5)),gold,.07);break;
 case 'suppression':for(const s of [-1,1]){
   stroke(f=>at(b,s*.26,.38*(1-q)-.14*f,.22*(1-f)),gold);
   line(at(b,s*.26,-.14,-.23),at(b,s*.26,-.14,.23),gold,.036);
   line(at(b,s*.26,-.14),at(b,s*.26,.31*(1-q)),gold);
 }break;
 case 'aid':
   lift(green,-.58);
   if(c.unit?.id==='A08')for(let j=0;j<6;j++){
     const edge=n=>at(up,.29*Math.cos(n*.5),.10*q,.29*Math.sin(n*.5));
     line(edge(j),edge(j+1),green);
   }
   line(at(up,-.17),at(up,.17),green,.032);line(at(up,0,-.17),at(up,0,.17),green,.032);break;
 case 'screen':
   for(const s of [-1,1])stroke(f=>at(b,s*.29*Math.sin(f*Math.PI/2),h-.36*f,.09*(1-f)),ice);
   if(c.unit?.id==='A14'){
     const plate=up.clone().lerp(owner,.28);
     for(const sign of [-1,1]){
       line(at(plate,0,.24),at(plate,sign*.16),ice);
       line(at(plate,sign*.16),at(plate,0,-.24),green);
     }
   }
   for(const s of [-1,1])line(at(b,s*.29,-.1),at(b,s*.29,h),ice);break;
 case 'brace':for(const s of [-1,1])line(at(up,s*.2),at(up,0,-.15),ice,.043);break;
 case 'shell':ring(up,.19+.19*q,ice);ring(b,.3,ice,false);break;
 case 'linked':line(owner,b,ice,.013);ring(b,.11+.11*q,ice);break;
 case 'drill':for(let j=0;j<3;j++)ring(at(b,0,h-j*.12),.19-j*.046,gold,false);break;
 case 'charge':line(at(b,0,-.16),at(b,0,h),gold,.046);arc(b,gold,2);break;
 case 'sight':ring(up,.31-.19*q,ice);gem(up,ice);break;
 case 'cargo':for(const s of [-1,1])gem(at(b,s*.25*q,h),ore,.086);break;
 case 'finish':line(at(b,-.28,.36),at(b,.28,-.11),0xff9a7b,.032);break;
 case 'lone':ring(owner,.38-.27*q,gold,false);break;
 case 'mine':gem(up,ore,.118);ring(b,.16+q*.13,ore,false);break;
 case 'rage':for(const s of [-1,1])line(b,at(b,s*.16,h),0xff8062,.036);break;
 case 'medic':ring(up,.16,green);gem(up,green);break;
 case 'workshop':ring(at(up,.12,.12),.09,gold);line(at(up,.07,.07),at(up,-.16,-.16),ice);break;
 case 'root':for(let j=0;j<3;j++)line(at(b,.23*Math.cos(j*TAU/3),-.14,.23*Math.sin(j*TAU/3)),up,green);break;
 default:ring(up,.2,ice);
 }
}
