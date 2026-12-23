// New physical gestures sampled on the cast and release phases. Coordinates
// follow combat-choreography's local skeleton. No textures or scene clones.
const poses={
 FU03:['split-aim',.28,[6,-18,4,-72,-51,12,11,3],[12,8,-5,-88,-66,7,17,-4],[-4,16,-4,-52,-34,3,8,3]],
 FU04:['haul-to-cover',.42,[5,-20,6,-34,-67,3,19,-3],[17,12,-7,-77,-64,-3,16,-9],[-16,-21,4,-6,-34,-9,35,9]],
 FU05:['high-lob',.26,[-12,-33,8,-111,-24,28,25,2],[19,15,-8,-58,-26,8,13,-11],[13,26,-11,-13,14,-8,22,-9]],
 FB03:['snatch-and-slip',.29,[6,-29,9,-17,-46,-8,23,-4],[23,16,-12,-92,-14,22,28,-13],[-14,-34,16,-41,-53,-12,31,6]],
 FB05:['tar-pitch',.35,[16,26,-9,32,-33,11,26,-9],[8,-24,9,-72,5,18,14,-4],[-8,-31,5,-58,-27,-4,22,6]],
 FB04:['strip',.24,[-11,24,-6,-98,-46,15,20,-8],[21,-21,8,-74,-38,-5,32,-13],[6,-31,9,-14,-68,9,16,-4]],
 FA03:['dewfall',.42,[-7,-9,-4,-104,-90,31,12,-8],[7,6,2,-59,-68,42,18,3],[12,9,4,-32,-43,11,10,6]],
 FA04:['offer',.36,[16,6,6,-43,-47,-13,21,7],[-14,-8,-3,-78,-79,55,8,-11],[7,3,5,-34,-37,24,12,4]],
 FA05:['seed-barbs',.37,[-5,-14,6,-64,-42,14,7,-4],[26,6,-4,-21,-10,0,32,9],[9,14,-7,-44,-20,20,14,-1]],
 FM05:['counter-thrust',.32,[18,24,-6,-18,-63,9,32,6],[12,-28,11,-98,13,17,17,-6],[-10,-14,6,-44,-25,34,30,-5]],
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
  return s;
}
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
   for(const sign of signs){
     const from=rel(a,0,sign*.18,-.24),to=rel(dest,0,sign*.12,-.14);
     line(from.clone().lerp(to,t),from.clone().lerp(to,q),.033,red);
   }
   if(c.amount>0){
     for(let j=0;j<4;j++){
       const k=clamp(t*1.55-j*.115),p=middle.clone().lerp(dest,k);
       p.y+=Math.sin(k*Math.PI)*(.25+j*.08);
       line(off(p,-.05,.05),off(p,.05,-.05),.048,j%2?0xeebbff:gold);dot(p,.055,white);
     }
   }else{
     path(f=>rel(middle,.12*Math.sin(Math.PI*f),.36-.72*f,.29-.55*f),.09*(1-t),gold);
     rays(middle,5,.38,red,.11*wave);
   }
   ring(b,.43*(1-t),red);break;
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
   const v=clamp(age/.28);
   for(const sign of signs){
     const trail=f=>rel(origin.clone().lerp(b,v*(t+(1-t)*f)),0,sign*(.16+.09*(1-f)),.18+.11*f);
     path(trail,.068,sign>0?gold:white);
     line(trail(0),trail(1),.019,gold);
   }
   for(let j=0;j<4;j++){
     const ang=TAU*j/4;
     line(spoke(origin,.43,.06,ang),spoke(origin,.43,.06,ang+TAU/4),.035,white);
     arc(origin,r*q,.15*wave,ang+.11,1.25,.049,gold);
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
  s=one(s,"(c.effect==='trap'||c.id==='SB02')","(c.effect==='trap'||c.id==='SB02'||c.effect==='snare'||c.id==='FA05')");
  s=one(s,'if(reduced){if(!cast)ring(b,r*.65,color,.65);return}',`if(reduced){
   if(cast)return;
   if(key==='FM05')ring(off(a,0,-.375),r,gold,.65);
   else if(key==='FU04')ring(c.landing?point(c.landing.x,c.landing.y,.085):end,.34,accent,.65);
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
      if(age<.35&&detail)for(const d of sidePair){
        const h=age/.35;
        put('veil',radial(src,yaw+d*1.74,h*.33,.066),[.23,.09,.5*sin(PI*h)]);
      }
      if(c.amount>0&&age<.53){
        const reach=smooth(age/.51);
        const chip=lift(p.clone().lerp(landing,reach),.29+.46*sin(PI*reach));
        put('oreJaw',chip,1.48*sin(PI*reach),yaw+q*PI);
        shine('gilt',chip,.29,sin(PI*reach)*.86);
      }
      break;
    }
    case 'FM05':
      if(age<.54){
        const power=1-smooth((age-.28)/.26);
        put('resonance',lift(src,.048),[.46*power,power,.46*power],PI/4);
        around(4,a=>put('glint',radial(src,a,.39*power,.06+.16*power),power*1.28,a));
        shine('gilt',lift(src,.12),.42,power*.55);
        for(const d of sidePair){
          const flank=radial(src.clone().lerp(p,f),yaw+d*PI/2,.22,.14);
          put(d>0?'wing':'wingLeft',flank,.81*power,yaw+PI,0,d*.29);
        }
      }
      break;`;
export function objects(s,one){
  s=one(s,"(c.effect==='trap'||c.id==='SB02')","(c.effect==='trap'||c.id==='SB02'||c.effect==='snare'||c.id==='FA05')");
  s=one(s,"if(z.effect==='trap'&&side)continue;","if((z.effect==='trap'||z.effect==='snare')&&side)continue;");
  s=one(s,"    switch(z.effect){","    switch(z.effect){"+warnings);
  s=one(s,"      switch(v.id){","      switch(v.id){"+sustained);
  s=one(s,"    switch(c.id){","    switch(c.id){"+releaseProps);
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

export function renderer(s,one){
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
    if(cues.length>=30)cues.shift();
    cues.push(cue);`);
  return one(s,old,"if(['FM01','FM02','SM01','SM02','FU04','FU05','FB03','FB05','FA05','FM05'].includes(s.id)){");
}

export function sound(s,one){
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
