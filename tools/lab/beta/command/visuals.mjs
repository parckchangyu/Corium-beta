import {lightField} from './grounding.mjs';
export {physicalActing} from './acting.mjs';
export {contactLight} from './grounding.mjs';

// New physical gestures sampled on the cast and release phases. Coordinates
// follow combat-choreography's local skeleton. No textures or scene clones.
const poses={
 FU03:['split-aim',.28,[6,-18,4,-72,-51,12,11,3],[12,8,-5,-88,-66,7,17,-4],[-4,16,-4,-52,-34,3,8,3]],
 FU04:['haul-to-cover',.42,[5,-20,6,-34,-67,3,19,-3],[17,12,-7,-77,-64,-3,16,-9],[-16,-21,4,-6,-34,-9,35,9]],
 FU05:['high-lob',.26,[-12,-33,8,-111,-24,28,25,2],[19,15,-8,-58,-26,8,13,-11],[13,26,-11,-13,14,-8,22,-9]],
 FB03:['snatch-and-slip',.33,[9,-32,8,-17,-46,-8,23,-4],[24,16,-12,-92,-14,22,33,-13],[-17,-37,15,-41,-53,-12,19,6]],
 FB05:['tar-pitch',.35,[16,26,-9,32,-33,11,26,-9],[8,-24,9,-72,5,18,14,-4],[-8,-31,5,-58,-27,-4,22,6]],
 FB04:['strip',.24,[-11,24,-6,-98,-46,15,20,-8],[21,-21,8,-74,-38,-5,32,-13],[6,-31,9,-14,-68,9,16,-4]],
 FA03:['dewfall',.42,[-7,-9,-4,-104,-90,31,12,-8],[7,6,2,-59,-68,42,18,3],[12,9,4,-32,-43,11,10,6]],
 FA04:['offer',.36,[16,6,6,-43,-47,-13,21,7],[-14,-8,-3,-78,-79,55,8,-11],[7,3,5,-34,-37,24,12,4]],
 FA05:['seed-barbs',.37,[-5,-14,6,-64,-42,14,7,-4],[26,6,-4,-21,-10,0,32,9],[9,14,-7,-44,-20,20,14,-1]],
 FM05:['counter-thrust',.39,[18,24,-6,-18,-63,9,32,6],[14,-28,11,-98,13,17,21,-6],[-11,-14,6,-44,-25,34,22,-5]],
 FM03:['decree',.38,[-5,-17,5,-118,-23,11,15,-8],[10,8,-5,-82,-42,12,16,-5],[3,2,1,-49,-33,6,7,0]],
 FM04:['engrave',.26,[-13,-32,7,-102,-49,18,27,-7],[24,22,-8,-81,-35,8,31,-13],[13,33,-7,-24,-48,19,21,-6]]
};
const steps={
 FU03:[[-2,-4,2],[5,1,9],[0,2,6]],FU04:[[-3,-3,-7],[7,1,16],[-8,-1,-13]],
 FU05:[[-6,-3,-11],[7,4,16],[3,5,8]],FB05:[[-5,4,-5],[8,-4,15],[1,-2,2]],
 FA05:[[1,-2,5],[7,2,13],[1,3,7]],FM05:[[4,-5,8],[-6,4,13],[-2,1,-12]],
 FB03:[[-4,-2,-7],[8,3,16],[-8,-4,-14]],FB04:[[-3,3,-8],[9,-3,16],[4,-4,10]],
 FA03:[[-2,-2,-4],[3,2,5],[3,1,7]],FA04:[[3,1,7],[-4,0,-6],[0,0,2]],
 FM03:[[-2,-1,-2],[5,3,9],[2,2,4]],FM04:[[-7,-3,-10],[11,4,19],[6,5,12]]
};
const accents={
 FU03:[.54,.12,.46,7,11,-4,6,2],FU04:[.46,.34,.59,-11,-9,5,6,-4],
 FU05:[.53,.21,.6,7,11,3,-9,-2],FB05:[.58,.23,.64,-5,-13,-6,-4,4],
 FA05:[.71,.18,.58,10,6,-4,12,-3],FM05:[.49,.11,.46,-8,16,-6,4,-7],
 FB03:[.54,.18,.61,-13,21,-5,-6,8],FB04:[.48,.16,.53,16,-14,7,7,-6],
 FA03:[.45,.28,.63,6,6,3,-9,3],FA04:[.68,.25,.62,-14,-8,2,-8,-5],
 FM03:[.63,.21,.64,9,8,-6,5,0],FM04:[.51,.14,.48,14,15,-4,8,2]
};
export function choreography(s,one){
  for(const [anchor,data] of [['export const SKILL_POSES=Object.freeze({',poses],['const base={',steps],['const accents={',accents]]){
    s=one(s,anchor,anchor+'\n '+JSON.stringify(data).slice(1,-1)+',');
  }
  // Load both knees, draw the trailing leg inward, then catch the landing.
  // The shin/ankle pair cancel at the sole and the weapon grip stays intact.
  s=one(s,'   const knee=bend*(.87+sign*.12);',`   const moving=key==='SA02'||key==='FB03'||key==='FM05';
   const brace=moving?(casting?ease(t/.68)*9:11*ease((t-.35)/.26)*(1-ease((t-.61)/.24))):0;
   const knee=bend*(.87+sign*.12)+brace*(sign>0?1.16:.81);`);
  return s;
}

// Display only. Use the same 9% acceleration ramp at both ends of an
// unchained step as CombatArt.position. Never advance a simulation clock.
const travel=`
function skillTravel(age){
  const u=clamp(age/.28),r=.09;
  return u<r?u*u/(2*r*(1-r)):u>1-r?1-(1-u)**2/(2*r*(1-r)):(u-r*.5)/(1-r);
}
function skillBank(id,v){
  return (id==='SA02'?.456:id==='FB03'?.173:.078)*Math.sin(Math.PI*v);
}`;

const counter=`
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
 }`;

const swap=` case 'SA02':{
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
`;
const effects=`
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
   rays(b,4,.53,gold,.32*wave);break;`;
export function skillArt(s,one){
  s=one(s,'export function drawSkill',travel+'\nexport function drawSkill');
  s=one(s," if(physical&&!cast){"," if(physical&&!cast&&!(key==='SM01'&&impact&&c.riposte)){");
  s=one(s," const signs=[-1,1];"," const signs=[-1,1];"+counter);
  s=one(s,` case 'SA02':
   for(const s of signs){
     const step=z=>rel(a.clone().lerp(middle,z),0,s*.22*Math.sin(Math.PI*z),s*.23*Math.sin(TAU*z));
     path(step,.066,s>0?mint:gold);dot(step(s>0?t:1-t),.083);
   }break;
`,swap);
  s=one(s,"   if(house==='U'){",`   if(key==='SA02'||key==='SM01'){
     const col=key==='SA02'?mint:gold;
     line(off(at,0,.12),off(at,0,.31).lerp(middle,t),.018,col,.83);
     ring(b,.38-.115*t,col,.81);
   }
   if(house==='U'){`);
  s=one(s,"(c.effect==='trap'||c.id==='SB02')","(c.effect==='trap'||c.id==='SB02'||c.effect==='snare'||c.id==='FA05')");
  s=one(s,'if(reduced){if(!cast)ring(b,r*.65,color,.65);return}',`if(reduced){
   if(cast)return;
   if(key==='SM01'&&impact&&c.riposte){
     ring(off(a,0,-.38),.31,gold,.79);ring(b,.27,c.inherited?white:gold,.78);
   }
   else if(key==='FM05')ring(off(a,0,-.375),r,gold,.65);
   else if(key==='FU04'||key==='FB03')ring(c.landing?point(c.landing.x,c.landing.y,.085):end,.34,accent,.65);
   else if(key==='SA02'){ring(end,.34,gold,.63);ring(b,.34,mint,.63)}
   else ring(b,r*.65,color,.65);
   return;
 }`);
  s=one(s,'const castSpan={','const castSpan={FU05:.20,FB05:.25,FA05:.15,FM05:.15,FU03:.22,FU04:.15,FB03:.20,FB04:.20,FA03:.18,FA04:.25,FM03:.18,FM04:.16,');
  s=one(s,'const lifeSpan={','const lifeSpan={FU05:.60,FB05:.42,FA05:.41,FM05:.64,FU03:.57,FU04:.84,FB03:.72,FB04:.55,FA03:.79,FA04:.88,FM03:.82,FM04:.56,');
  return one(s," case 'FU01':",effects+"\n case 'FU01':");
}

// Zones own long-lived warnings, not the bounded queue of one-shot cues.
// The warning follows the carrier's logical cell, the physical prop its rig.
const warnings=`
    case 'flash':
    case 'fuse':{
      const attached=z.effect==='fuse',host=attached&&valid(z.host)&&z.host.live?z.host:null;
      const tile=host||z,center=floor(tile),ink=attached?red:ice;
      for(const cell of paint.dangerCells?.(tile,z.s?.radius??1)||[tile]){
        const at=floor(cell);
        if(side)put('warningCell',at,.95);
        put('warningCorners',lift(at,.025),motion?.94-.27*t:.93);
      }
      const head=host&&actors?.get(host)?.g;
      const goal=host?radial(head?.position||center,head?.rotation?.y??0,.317,.61):lift(center,.157);
      const from=origin(z,z.source,lift(valid(z.source)?floor(z.source):center,.53));
      const travel=motion?clamp(age/(attached?.22:.29)):1;
      const arc=f=>lift(from.clone().lerp(goal,f),(attached?1.68:2.9)*f*(1-f));
      const at=arc(travel);
      if(detail&&travel<1)ribbon(v=>arc(Math.max(0,travel-.37*(1-v))),.051,ink,.84);
      if(attached){
        // Lit end of the fuse burns towards its socket, never a strobe.
        put('bomb',at,.74,.16+travel*PI,0,-.17);
        const tip=lift(at,.129+.216*(1-t));
        paint.beam(lift(at,.128),tip,amber,.019,.92);
        shine('sunburst',tip,.142+.05*t,.86);
        put('cinder',tip,1.36,.7);
      }else{
        put('beacon',at,1.23,travel*PI,.4*sin(PI*travel));
        shine('frost',lift(at,.19),.15+.19*t,.47+.41*t);
      }
      pulse(lift(center,.053),ink,.44,.63);
      const countdown=motion?.44-.34*t:.26;
      around(4,a=>put('reticle',radial(center,a,countdown,.082),.84,a+PI));
      break;
    }
    case 'snare':{
      const v=grow(age,.27);
      shadow(p,.31*v);
      put('sigil',lift(p,.029),v*.81);
      around(4,a=>{
        put('root',p,[v*.71,v*.27,v*.71],a+.22);
        put('sprig',radial(p,a,.19,.08),.94*v,a,-.34);
      });
      shine('pollen',lift(p,.17),.18,.39+.12*sin(clock*3));
      break;
    }`;
const sustained=`
      case 'FU04':
        // The tow completes in .28s; the guard remains on the rescued ally.
        around(4,a=>{
          const turn=a+PI/4;
          put('mantlet',radial(p,turn,.36*scale,.06*scale),[.79*scale,s,.74*scale],turn,-.32);
        });
        break;
      case 'FU05':{
        // A crossed sight and a short orbit, clear of the HP bar.
        const hub=lift(p,.81*scale);
        for(const dir of sidePair){
          const a=clock*1.45+dir*PI/2,tip=radial(hub,a,.382*scale,.013);
          put('glint',tip,1.33,a,.2,dir*.1);
          const tail=radial(hub,a-.69,.365*scale,.013);
          paint.beam(lift(tail,.077),lift(tip,-.077),ice,.023,.89);
          paint.beam(lift(tail,-.077),lift(tip,.077),ice,.026,.92);
        }
        break;
      }
      case 'FA05':
        around(4,a=>{
          put('root',p,[.9*scale,.44*s,.9*scale],a);
          put('sprig',radial(p,a,.23*scale,.31*s),s,a+.57);
        });
        break;`;
const recoil=`
      if(c.id==='SM01'&&c.riposte&&motion&&valid(c.src)&&age<.4){
        const src=floor(c.src),yaw=Math.atan2(p.x-src.x,p.z-src.z);
        const parry=1-smooth((age-.06)/.16),attack=clamp((age-.168)/.228);
        if(parry>0){
          const guard=radial(src,yaw,.34+.13*(1-parry),.42);
          // The flash is a reflection on the shield. Its arc can outlive
          // the shield itself if the blow consumed the last hit point.
          shine('gilt',guard,.39,parry*.71);
          if(detail)for(const d of sidePair)put(d>0?'wing':'wingLeft',guard,.88*parry,yaw,0,d*(.66-.51*parry));
        }
        if(attack>0&&attack<1){
          const power=1-attack,at=lift(p,.39),glow=c.inherited?'ivoryFlash':'gilt';
          shine(glow,at,.35,power*.71*(1-.52*overlap));
          if(detail&&overlap<.48)around(c.inherited?5:3,(a,j)=>{
            const chip=radial(p,a+yaw,.16+.25*ease(attack),.36+.21*sin(PI*attack)+.06*(j%2));
            put('giltChip',chip,.089*power,a+attack*3,attack*6);
          });
        }
      }`;
const departure=`
    // A short kick at the starting foot, a separate plant at the landing.
    // The latter remains visible if the skill takes a new order immediately.
    if(detail&&overlap<.55&&(c.id==='FM05'||c.id==='FB03'||c.id==='FU04'||c.id==='SA02')){
      const swap=c.id==='SA02',tow=c.id==='FU04';
      const from=tow?p:src,to=valid(c.landing)?floor(c.landing):p;
      const aim=Math.atan2(to.x-from.x,to.z-from.z);
      const kick=age/.18,plant=(age-.228)/.218;
      if(kick<1&&!swap)for(const d of sidePair){
        const dust=radial(from,aim+PI+d*.65,.1+.26*ease(kick),.045+.036*kick);
        put('veil',dust,[.115+.075*kick,.075,.52*sin(PI*kick)]);
      }
      if(plant>0&&plant<1){
        const gain=sin(PI*plant),tint=swap?'pollen':tow?'frost':c.id==='FM05'?'gilt':'sunburst';
        for(const d of sidePair){
          const at=radial(to,aim+d*1.12,.17+.25*ease(plant),.045);
          put(tint,at,[.18,.082,gain*.68]);
          if(swap){
            const opposite=radial(src,aim+PI+d*1.12,.17+.25*ease(plant),.045);
            put('gilt',opposite,[.18,.082,gain*.66]);
          }else if(!paint.low)put('veil',at,[.141+.073*plant,.084,.45*gain]);
        }
      }
    }`;
const bloom=`    case 'SA02':
      if(detail&&t<1)for(const d of sidePair){
        const base=d>0?p:src,angle=yaw+(d<0?PI:0);
        const gain=sin(PI*t)*(1-.47*overlap);
        around(3,a=>{
          const turn=a+angle+1.36*f;
          put('petal',radial(base,turn,.294,.02),.67*gain,turn,-.74+.33*f);
        });
        shine(d>0?'pollen':'gilt',lift(base,.14),.36,.56*gain);
      }break;`;
const releaseProps=`
    case 'FU04':{
      if(age>.43)break;
      const landing=valid(c.landing)?floor(c.landing):end;
      const anchor=grip(caster(c))||lift(src,.48);
      const latch=lift(p.clone().lerp(landing,f),.43);
      const gain=1-smooth((age-.28)/.15);
      const at=anchor.clone().lerp(latch,gain);
      if(gain>0){
        put('hook',at,.61*gain,yaw,PI/2,.35);
        paint.beam(anchor,at,ice,.019,gain*.92);
        shine('frost',at,.18,.68*gain);
        if(detail)for(let j=1;j<5;j++)put('link',anchor.clone().lerp(at,(j-.9*f)/5),.71*gain,yaw-PI/2,j%2?PI/2:0);
      }
      break;
    }
    case 'FB03':{
      const landing=valid(c.landing)?floor(c.landing):src;
      if(motion&&c.amount>0&&age<.421){
        const reach=age/.421;
        const chip=lift(p.clone().lerp(landing,reach),.41+.29*sin(PI*reach));
        put('oreJaw',chip,1.55*sin(PI*reach),yaw+q*PI);
        shine('gilt',chip,.24,sin(PI*reach)*.72);
      }else if(!c.amount&&age<.15){
        shine('sunburst',grip(caster(c),false)||lift(src,.42),.31,.73*(1-age/.15));
      }
      break;
    }
    case 'FM05':
      if(age<.54){
        const power=1-smooth((age-.28)/.26);
        put('resonance',lift(src,.048),[.46*power,power,.46*power],PI/4);
        shine('gilt',lift(src,.12),.36,power*.38);
        if(motion)for(const d of sidePair){
          const v=skillTravel(age),wing=sin(PI*clamp(age/.382));
          const flank=radial(src.clone().lerp(p,v),yaw+d*PI/2,.19-skillBank(c.id,v)*d,.14);
          put(d>0?'wing':'wingLeft',flank,.93*wing,yaw+PI,0,d*(.62-.48*wing));
        }
      }
      break;`;
export function objects(s,one){
  s=one(s,'export function stageSkills',travel+'\nexport function stageSkills');
  s=one(s,`    case 'SA02':
      if(t<1)for(const base of [src,p])around(6,a=>{
        if(a===0)shine('pollen',lift(base,.41),.48,.79*sin(PI*t));
        put('petal',radial(base,a+f*1.86,.259,.031),sin(PI*t)*.81,a+f*1.86,-.78);
      });break;`,bloom);
  s=one(s,"(c.effect==='trap'||c.id==='SB02')","(c.effect==='trap'||c.id==='SB02'||c.effect==='snare'||c.id==='FA05')");
  s=one(s,"if(z.effect==='trap'&&side)continue;","if((z.effect==='trap'||z.effect==='snare')&&side)continue;");
  s=one(s,"    switch(z.effect){","    switch(z.effect){"+warnings);
  s=one(s,"      switch(v.id){","      switch(v.id){"+sustained);
  s=one(s,"    switch(c.id){",departure+"\n    switch(c.id){"+releaseProps);
  s=one(s,"    if(c.phase==='impact'){","    if(c.phase==='impact'){"+recoil);
  s=one(s,"if(c.id==='FB02')put('bomb',hand",`if(c.id==='FU05')put('beacon',hand,ease(v*3),.34,0,-.21);
      else if(c.id==='FB02'||c.id==='FB05')put('bomb',hand`);
  return one(s,"if(c.id==='FB02'||c.id==='SB02'||c.id==='SU01')burst",`if(c.id==='FU05'){
        const f=1-smooth(age/.29);
        shine('ivoryFlash',lift(p,.43),.58,f*.73*(1-.5*overlap));
        shine('frost',lift(p,.21),.93,f*.49);
      }
      if(c.id==='FA05')shine('pollen',lift(p,.26),.42,1-smooth(age/.53));
      if(c.id==='FB05'||c.id==='FB02'||c.id==='SB02'||c.id==='SU01')burst`);
}

const bankedStep=`
  // Swap partners pass on opposite shoulders instead of clipping through
  // one another at mid-stride. Sample ground height again on a hillside.
  // A later order, a displaced caster or a reused deployment cannot inherit
  // a turn. Leave the authoritative position and normal stride untouched.
  function skillFoot(e,battle,u,p,q,time){
    if(!p.moving||e.reduced||u.stepDuration!==.28||u.locomotion||u.deployment==null)return;
    const age=time-u.stepAt;
    if(!(age>0&&age<.28))return;
    const c=battle.skillCues?.findLast(c=>c.phase==='release'&&c.side===u.side&&c.at===u.stepAt&&
      (c.id==='SA02'&&(c.caster===u.deployment||c.displaced===u.deployment)||
        (c.id==='FB03'||c.id==='FM05')&&c.caster===u.deployment));
    if(!c)return;
    const to=c.id==='FB03'?c.landing:c.caster===u.deployment?c:c.src;
    if(!to||to.x!==u.x||to.y!==u.y)return;
    const dx=u.x-u.sx,dz=u.y-u.sy,len=Math.hypot(dx,dz);
    if(!(len>.08))return;
    const v=p.travel??skillTravel(age),side=skillBank(c.id,v)/len;
    q.copy(pos(e,p.x-dz*side,p.y+dx*side));
  }`;
// Skill-book theatre only. All stone, edge facets and inlay share the
// existing vertex-colour batch. Nothing to upload or animate per frame.
const slate=`
  function theatreTile(quad,x,y){
    const X=x-3.5,Z=y-3.5,seed=x*73+y*19;
    const noise=(a,b)=>Math.sin(a*127.1+b*311.7+seed);
    const focus=1.12-.052*((x-3)**2+(y-5)**2);
    const stone=new T.Color(0x3a505b).multiplyScalar(focus+.046*Math.sin(seed));
    const rim=new T.Color(0x937951),sand=new T.Color(0xd9bb79);
    const along=(d,u,v,h=0)=>[X+d[0]*v-d[1]*u,h,Z+d[1]*v+d[0]*u];
    const n=10,edge=.461;
    // Sparse mineral flecks and broad shifts in tone, clear under telegraphs.
    for(let i=0;i<n;i++)for(let j=0;j<n;j++){
      const l=edge*(2*i/n-1),r=edge*(2*(i+1)/n-1);
      const a=edge*(2*j/n-1),b=edge*(2*(j+1)/n-1);
      const grain=.048*noise(i,j)+.041*noise(i>>1,j>>1);
      const tone=stone.clone().multiplyScalar(1+grain-.07*(l+a));
      quad([[X+l,0,Z+a],[X+r,0,Z+a],[X+r,0,Z+b],[X+l,0,Z+b]],tone);
    }
    for(const d of [[1,0],[0,1],[-1,0],[0,-1]]){
      const border=Math.abs(x-3+d[0])>2||Math.abs(y-5+d[1])>2;
      const strip=(l,r,v,w,h,k,color)=>quad([along(d,l,v,h),along(d,l,w,k),along(d,r,w,k),along(d,r,v,h)],color);
      // Small cut edge, continuous under the grid at every viewing angle.
      quad([along(d,-edge,edge),along(d,-.5,.5,-.023),along(d,.5,.5,-.023),along(d,edge,edge)],
        border?rim:stone.clone().multiplyScalar(d[0]+d[1]>0?.55:1.28));
      if(!border)continue;
      for(let j=0;j<8;j++){
        const l=j/8-.5,r=(j+1)/8-.5;
        const foot=-.183-.018*noise(j,d[0]);
        strip(l,r,.5,.5,-.023,-.078,stone.clone().multiplyScalar(.56+.13*noise(j,1)));
        strip(l,r,.5,.5,-.078,-.102,j===0||j===7?rim:stone.clone().multiplyScalar(.94));
        strip(l,r,.5,.5,-.102,foot,stone.clone().multiplyScalar(.33+.11*noise(j,2)));
      }
      for(const side of [-1,1]){
        const m=.382*side;
        strip(m-.066,m+.066,.425,.452,.002,.002,sand);
      }
    }
  }`;
export function renderer(s,one){
  s=lightField(s,one);
  s=one(s,'  function makeSurface(i,e,style){',slate+'\n  function makeSurface(i,e,style){');
  s=one(s,'      const z=tile(x,y),X=x-3.5,Z=y-3.5;',`      if(e.preview){theatreTile(quad,x,y);continue}
      const z=tile(x,y),X=x-3.5,Z=y-3.5;`);
  s=one(s,'opacity:e.preview?.56:.16','opacity:e.preview?.23:.16');
  s=one(s,'  function worldFoot(e,p,lane=null){',travel+bankedStep+'\n  function worldFoot(e,p,lane=null){');
  s=one(s,'      const pass=troop&&!exit&&traffic?.get(u);',`      if(!troop&&!exit&&!showcase)skillFoot(e,current,u,p,q,time);
      const pass=troop&&!exit&&traffic?.get(u);`);
  s=one(s,"pending?.id==='SB02'&&u.side?null:", "(pending?.id==='SB02'||pending?.id==='FA05')&&u.side?null:");
  // Borrow the live sight stencil. The miniature is cropped from the stock grid.
  s=one(s,'    const paint={point,lanePoint,crowding:',`    const dangerCells=(cell,r)=>{
      const cells=attackCells({x:cell.x,y:cell.y},r);
      return e.preview?cells.filter(p=>p.x>=1&&p.x<=5&&p.y>=3&&p.y<=7):cells;
    };
    const paint={point,lanePoint,dangerCells,crowding:`);
  return one(s,"if(z.effect==='wall'||z.effect==='trap'&&side)continue;",
    "if(z.effect==='wall'||z.effect==='flash'||z.effect==='fuse'||(z.effect==='trap'||z.effect==='snare')&&side)continue;");
}

export function feedback(s,one){
  const old="if(['FM01','FM02','SM01','SM02'].includes(s.id)){";
  s=one(s,'const cues=state.skillCues;if(cues.length>=30)cues.shift();','const cues=state.skillCues;');
  s=one(s,'    cues.push(cue);',`    // A concealed trap must not rotate a visible rig, displace a public cue or play audio.
    if(s.id==='FA05'&&u.side&&phase!=='impact')return cue;
    if(s.id==='SA02'&&phase==='release')cue.displaced=t.deployment;
    if(cues.length>=30)cues.shift();
    cues.push(cue);`);
  return one(s,old,"if(['FM01','FM02','SM01','SM02','FU04','FU05','FB03','FB05','FA05','FM05'].includes(s.id)){");
}

export function sound(s,one){
  // A shield check, then the return cut. Same spatial voice as the hit.
  s=one(s,'  const houses={',`  dress('cin/SM01/impact','plate',1.15,.72,'cut',1.21,.59,.123);
  tails['cin/SM01/impact']=['slash',1.28,.37,.127];
  const houses={`);
  // Material layers use the existing licensed cue and field banks. Delayed
  // throws only play a light arming sound until a real impact is emitted.
  s=one(s,"  const cinematicLayers={",`  const cinematicLayers={
    FU04:['haul','withdraw','close',1.19,.072],FU05:['open','rifle','tag',1.13,.054],
    FB03:['close','slash','haul',1.24,.047],FB05:['haul','fall','mineHit',.73,.096],
    FA05:['leaf','mineHit','leaf',.92,.118],FM05:['tag','deploy','slash',1.06,.046],`);
  s=one(s,"  const skillMaterials={",`  const skillMaterials={
    FU04:['latch','links','plate','sweep',1.1],FU05:['latch','sweep','crack','plate',1.24],
    FB03:['cloth','cut','links','latch',1.18],FB05:['links','latch','blast','rumble',.93],
    FA05:['leaves','bark','bark','leaves',1.04],FM05:['plate','jet','body','bronze',1.09],`);
  return s.replaceAll("const delayed=['SU01','FB02','SB02','SM02'].includes(id)",
    "const delayed=['SU01','FB02','SB02','SM02','FU05','FB05','FA05'].includes(id)");
}
