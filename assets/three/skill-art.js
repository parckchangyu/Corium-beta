// Draw into the existing bounded effect pool. Only the simulation can
// release an action or detonate a delayed effect. World coordinates are XZ.
const TAU=Math.PI*2,clamp=t=>Math.min(1,Math.max(0,t));
const castSpan={C01:.25,C02:.35,C03:.1,C04:.15,C05:.15,C06:.2,C07:.15,C08:.15,C09:0,FU01:.25,FU02:.15,FB01:.25,FB02:.2,FA01:.25,FA02:.25,SU01:.35,SU02:.30,SB01:.15,SB02:.25,SA01:.25,SA02:.20};
export function drawSkill(c,age,{point,color,reduced,particles,pulse,beam,spark,actorId}){
 if(age<0||!Number.isFinite(age)||!Number.isFinite(c.x)||!Number.isFinite(c.y))return;
 if((c.effect==='trap'||c.id==='SB02')&&c.side&&c.phase!=='impact')return;
 const cast=c.phase==='cast',impact=c.phase==='impact',key=c.id;
 const life=cast?castSpan[key]??.25:impact?.66:({FB02:.8,SU01:1.1,C09:.34,C03:.39,C02:.28,SA02:.48,FB01:.45,SU02:.50}[key]??.73);
 if(age>=life)return;
 const t=age/life,q=1-(1-t)**3,alpha=(1-t*t)*.89;
 const a=point(c.src?.x??c.x,c.src?.y??c.y,.48),b=point(c.x,c.y,.085);
 const r=Math.max(.48,Number(c.radius)||.58),mint=0x78ffbc,gold=0xffca66,red=0xff7041,white=0xe3fcfd;
 const off=(p,x=0,y=0,z=0)=>{const v=p.clone();v.x+=x;v.y+=y;v.z+=z;return v};
 const ring=(p,R,col=color,opacity=1,vertical=false)=>pulse(p,col,R,opacity*alpha,vertical);
 const line=(p,v,w=.023,col=color,opacity=1)=>beam(p,v,col,w,opacity*alpha);
 const dot=(p,s=.06,col=white)=>{if(particles)spark(p,col,s,alpha)};
 const spoke=(p,d,h,j)=>off(p,d*Math.cos(j),h,d*Math.sin(j));
 const middle=off(b,0,.33);
 if(reduced){if(!cast)ring(b,r*.65,color,.65);return}
 if(cast){
   ring(a,.26-.16*t,color,.85,true);
   for(let n=0;n<3;n++)dot(spoke(a,.39-.32*t,.12-.16*t,t*2+n*TAU/3),.04);
   return;
 }
 const end=c.arrival?point(c.arrival.x,c.arrival.y,.085):b;
 const angle=Math.atan2(b.z-a.z,b.x-a.x),wave=Math.sin(t*Math.PI);
 function rays(p,count,length,col,h=0,angle0=0){
   for(let j=0;j<count;j++){
     const k=angle0+j*TAU/count;
     line(spoke(p,q*length*.56,h*.42,k),spoke(p,q*length+.06,h,k),.019,col);
   }
 }
 function arrows(p,h,col){
   for(const s of [-1,1])line(off(p,s*.155,h-.16),off(p,0,h),.034,col);
 }
 function spiral(p,col){
   for(let n=0;n<4;n++)dot(spoke(p,.3*(1-.55*t),.08+t*.82,n*TAU/4+t*4),.066,col);
 }
 function gates(p,col){
   for(const s of [-1,1])line(off(p,s*.25),off(p,s*.25,.15+.78*wave),.025,col);
   ring(p,.34,col);
 }
 switch(key){
 case 'C01': // impact fan
   line(spoke(middle,.32*(1-q),.51*(1-q),angle+Math.PI),spoke(middle,.19,-.2,angle),.055*(1-t),white);
   rays(middle,5,.43,gold,.14*wave,angle);break;
 case 'C02':
   if(!impact){ring(a,.26*(1-t),white,.72,true);break}
   ring(b,r*q);ring(b,.59*r*q,white,.8);
   rays(b,8,r*q,color,.18*(1-q),Math.PI/8);break;
 case 'C03':
   for(const s of [-1,1]){const p=spoke(a,.14,-.12,angle+s*TAU/4),z=spoke(b,.14,.26,angle+s*TAU/4);
     line(p.clone().lerp(z,t),z,.047*(1-t));}
   ring(b,.14+.22*t);break;
 case 'C04':
   // Fan from the projector, not a persistent shield, and a pressure pulse for the injector.
   if(actorId==='U18'||actorId==='B18'){
     const source=actorId==='U18'?a:middle,col=actorId==='U18'?0x8de9ff:0xff5534;
     const edge=j=>spoke(source,.22+.44*q,.06,angle+(j-3)*.38);
     for(let j=0;j<6;j++)line(edge(j),edge(j+1),.037*(1-t),col);
   }
   for(const s of [-1,1]){
     const front=b.clone().lerp(end,clamp(age/.28));
     line(spoke(front,.3,.2,angle+s*2.33),off(front,0,.2),.046,white);
   }break;
 case 'C05':
   if(actorId==='B19')for(let j=0;j<3;j++){
     const z=(j+t)/3;
     line(a.clone().lerp(middle,z),a.clone().lerp(middle,Math.min(1,z+.14)),.027,0xff936b);
   }
   for(let n=0;n<3;n++)ring(off(b,0,.07+n*.12),.46-.26*q,n===1?white:color);
   break;
 case 'C06':
   line(off(b,-.2,.45+t*.36),off(b,.2,.45+t*.36),.054,mint);
   line(off(b,0,.25+t*.36),off(b,0,.65+t*.36),.054,mint);
   spiral(b,mint);break;
 case 'C07':
   if(actorId==='U14')for(const sign of [-1,1]){
     const corner=off(a,.32*sign,.21*wave);
     line(off(a,0,-.22),corner,.026,white);line(corner,off(a,0,.28),.026,white);
   }
   for(let j=0;j<6;j++){const v=j*TAU/6;
     line(spoke(b,.41,.13,v),spoke(b,.27,.14+q*.60,v+.22),.019);
     line(spoke(b,.27,.14+q*.60,v+.22),off(b,0,.19+q*.61),.014,white);
   }break;
 case 'C08':
   if(actorId==='B03')for(const sign of [-1,1]){
     const port=off(a,.19*sign,.18);
     for(let j=0;j<3;j++)dot(off(port,.15*sign*q,.15*j+.34*q),.085*(1-t),j?0xffb582:0xff6434);
   }
   arrows(b,.44+.54*q,gold);arrows(b,.20+.54*q,white);break;
 case 'C09':
   for(let j=0;j<3;j++){const p=a.clone().lerp(middle,(j+t)/3);line(off(p,0,-.24),off(p,0,.27-j*.045),.045-j*.011,white,.66-.12*j)}
   break;
 case 'FU01':
   ring(middle,.44-.21*q,gold,.8,true);
   for(const s of [-1,1]){
     line(off(middle,s*(.64-.29*q)),off(middle,s*(.41-.29*q)),.022,white);
     line(off(middle,0,s*(.64-.29*q)),off(middle,0,s*(.41-.29*q)),.022,white);
   }break;
 case 'FU02':
   for(let j=0;j<8;j++){const v=j*TAU/8;line(spoke(b,r,.08+.21*q,v),spoke(b,r,.08+.21*q,v+TAU/8),.029);if(j%2===0)line(b,spoke(b,r,.08+.21*q,v),.015,white,.54)}
   break;
 case 'FB01': {
   const target=middle.clone().lerp(off(end,0,.33),clamp(age/.28));
   line(a,target,.017,gold);for(let j=0;j<7;j++)dot(a.clone().lerp(target,(j+1-t)/7),j%2?.056:.038,j%2?gold:white);
   ring(target,.18-.07*t,red,.9,true);break;
 }
 case 'FB02':
   if(impact){rays(b,9,r,red,.46*wave,.1);ring(b,.12+r*q,gold);break}
   {const at=z=>off(a.clone().lerp(b,z),0,Math.sin(Math.PI*z)*.99);
    const fly=clamp(age/.42);line(at(Math.max(0,fly-.12)),at(fly),.049,gold);dot(at(fly),.11,red);
    if(fly===1)ring(b,r*(1.1-t),red)}break;
 case 'FA01':
   if(impact){ring(b,r*q,mint);spiral(b,mint);break}
   for(let j=0;j<5;j++){const v=j*TAU/5;
     line(b,spoke(b,.42*q,.54*q,v),.026,mint);dot(spoke(b,.42*q,.54*q,v),.084,gold)}
   break;
 case 'FA02':
   for(let j=-2;j<=2;j++){const p=off(b,j*.14),h=(.92-Math.abs(j)*.18)*q;
     line(p,off(p,j*.037,h),.048,mint);line(off(p,0,h*.5),off(p,-.11,h*.81,.13),.024,gold)}
   break;
 case 'SU01':
   if(impact){line(b,off(b,0,.35+3.7*(1-q)),.021+.15*(1-q),white);ring(b,q*r,gold);rays(b,8,r,gold);break}
   ring(b,r,red,.6);ring(b,r*(1-t),gold);line(b,off(b,0,2.7),.009,red,.6);break;
 case 'SU02':
   gates(b,color);gates(end,white);
   for(let j=0;j<3;j++)dot(off(b.clone().lerp(end,clamp(q-j*.12)),0,wave*.72),.081,color);
   break;
 case 'SB01':
   for(const s of [-1,1]){const p=off(b,s*.2,.28);line(p,off(p,s*(.08+.13*q),.64*q,-.06),.055,red);arrows(p,.42+.18*q,gold)}
   break;
 case 'SB02':
   if(impact){rays(b,7,.58,red,.66*wave);ring(b,.48*q,gold);break}
   for(let j=0;j<3;j++)line(spoke(b,.39-.23*q,.08,j*TAU/3),b,.039,gold);
   dot(off(b,0,.09),.068,red);break;
 case 'SA01':
   for(let j=0;j<6;j++){const z=(t*1.22+j/6)%1;dot(spoke(middle.clone().lerp(a,z),.12,Math.sin(z*Math.PI)*.3,z*TAU),.08,mint)}
   line(middle,a,.014,mint,.49);ring(a,.23*q,mint,1,true);break;
 case 'SA02':
   for(const s of [-1,1]){const step=z=>spoke(a.clone().lerp(middle,z),s*.2*Math.sin(Math.PI*z),s*.2*Math.sin(TAU*z),angle+TAU/4);
     let from=step(0);for(let j=1;j<=6;j++){let to=step(j/6);line(from,to,.023,s>0?mint:gold);from=to}
     dot(step(s>0?t:1-t),.11)}
   break;
 default:ring(b,.12+r*q);
 }
}

// Passive events remain secondary to aim, actor silhouettes and active telegraphs.
export function drawPassive(c,age,{point,pulse,beam,spark,particles,reduced}){
 if(!Number.isFinite(c.x)||!Number.isFinite(c.y)||age<0||age>=.66)return;
 const t=age/.66,q=1-(1-t)**2,a=(1-t)*.84;
 const b=point(c.x,c.y,.24),owner=c.unit&&Number.isFinite(c.unit.x)&&Number.isFinite(c.unit.y)?point(c.unit.x,c.unit.y,.38):b;
 const ice=0x9fe7ff,gold=0xffcd72,green=0x88ffbd,ore=0xd6a5ff;
 const at=(p,x=0,y=0,z=0)=>{const v=p.clone();v.x+=x;v.y+=y;v.z+=z;return v};
 const ring=(p,r,col,v=true)=>pulse(p,col,r,a,v);
 const line=(p,v,col,w=.021)=>beam(p,v,col,w,a);
 const gem=(p,col,r=.048)=>{if(particles)spark(p,col,r,a)};
 if(reduced){ring(b,.25,ice,false);return}
 const h=.18+.23*q,up=at(b,0,h);
 const arc=(p,col,n)=>{for(let j=0;j<n;j++)gem(at(p,.23*Math.cos(j*TAU/n+t*3),h,.23*Math.sin(j*TAU/n+t*3)),col)};
 switch(c.type){
 case 'cooperation':for(const s of [-1,1])ring(at(up,s*.084),.13,ice);break;
 case 'plunder':{const p=b.clone().lerp(owner,q);gem(at(p,0,.4*Math.sin(t*Math.PI)),ore,.10);ring(owner,.25*q,ore);break}
 case 'resonance':arc(b,green,3);ring(b,.34*q,green,false);break;
 case 'sacrifice':if(c.protectedAt)line(owner,point(c.protectedAt.x,c.protectedAt.y,.38),ice);ring(owner,.33,ice);break;
 case 'pursuit':for(const s of [-1,1])line(at(up,-.24,s*.13),up,gold);break;
 case 'splash':
   if(c.unit?.id==='U13')for(const sign of [-1,1])line(at(up,sign*.21),at(up,sign*.09),ice);
   for(let j=0;j<5;j++)gem(at(b,.42*q*Math.cos(j*TAU/5),Math.sin(t*Math.PI)*.26,.42*q*Math.sin(j*TAU/5)),gold,.07);break;
 case 'suppression':for(const s of [-1,1]){
   line(at(b,s*.26,-.14,-.23),at(b,s*.26,-.14,.23),gold,.036);
   line(at(b,s*.26,-.14),at(b,s*.26,.31*(1-q)),gold);
 }break;
 case 'aid':
   if(c.unit?.id==='A08')for(let j=0;j<6;j++){
     const edge=n=>at(up,.29*Math.cos(n*.5),.10*q,.29*Math.sin(n*.5));
     line(edge(j),edge(j+1),green);
   }
   line(at(up,-.17),at(up,.17),green,.032);line(at(up,0,-.17),at(up,0,.17),green,.032);break;
 case 'screen':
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
