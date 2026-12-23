// New physical gestures sampled on the cast and release phases. Coordinates
// follow combat-choreography's local skeleton. No textures or scene clones.
const poses={
 FU03:['split-aim',.28,[6,-18,4,-72,-51,12,11,3],[12,8,-5,-88,-66,7,17,-4],[-4,16,-4,-52,-34,3,8,3]],
 FU04:['lock-shields',.34,[12,-10,3,-44,-52,-20,19,4],[-8,13,6,-72,-67,39,18,-7],[5,9,5,-46,-56,23,10,-4]],
 FB03:['snatch',.32,[9,-26,6,-24,-49,-7,19,0],[19,13,-8,-81,-16,23,26,-11],[-16,-31,9,-33,-62,-14,21,4]],
 FB04:['strip',.24,[-11,24,-6,-98,-46,15,20,-8],[21,-21,8,-74,-38,-5,32,-13],[6,-31,9,-14,-68,9,16,-4]],
 FA03:['dewfall',.42,[-7,-9,-4,-104,-90,31,12,-8],[7,6,2,-59,-68,42,18,3],[12,9,4,-32,-43,11,10,6]],
 FA04:['offer',.36,[16,6,6,-43,-47,-13,21,7],[-14,-8,-3,-78,-79,55,8,-11],[7,3,5,-34,-37,24,12,4]],
 FM03:['decree',.38,[-5,-17,5,-118,-23,11,15,-8],[10,8,-5,-82,-42,12,16,-5],[3,2,1,-49,-33,6,7,0]],
 FM04:['engrave',.26,[-13,-32,7,-102,-49,18,27,-7],[24,22,-8,-81,-35,8,31,-13],[13,33,-7,-24,-48,19,21,-6]]
};
const steps={
 FU03:[[-2,-4,2],[5,1,9],[0,2,6]],FU04:[[1,-2,4],[-2,0,6],[0,1,2]],
 FB03:[[-5,-2,-7],[10,3,17],[-7,-5,-11]],FB04:[[-3,3,-8],[9,-3,16],[4,-4,10]],
 FA03:[[-2,-2,-4],[3,2,5],[3,1,7]],FA04:[[3,1,7],[-4,0,-6],[0,0,2]],
 FM03:[[-2,-1,-2],[5,3,9],[2,2,4]],FM04:[[-7,-3,-10],[11,4,19],[6,5,12]]
};
const accents={
 FU03:[.54,.12,.46,7,11,-4,6,2],FU04:[.65,.23,.56,-8,6,4,3,-5],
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
   const start=off(a,0,-.36);
   for(const p of [start,b])for(let j=0;j<6;j++){
     const v=TAU*j/6,h=.07+.39*wave;
     line(spoke(p,.41,h,v),spoke(p,.41,h,v+TAU/6),.024,accent);
     line(spoke(p,.41,0,v),spoke(p,.41,h,v),.015,white,.77);
   }
   line(start,b,.025,accent);dot(start.clone().lerp(b,t),.085,white);break;
 }
 case 'FB03':
   for(let j=0;j<5;j++){
     const k=clamp(t*1.55-j*.115),p=middle.clone().lerp(a,k);
     p.y+=Math.sin(k*Math.PI)*(.25+j*.08);
     line(off(p,-.05,.05),off(p,.05,-.05),.048,j%2?red:gold);dot(p,.055,white);
   }
   ring(b,.43*(1-t),red);break;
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
  s=one(s,'const castSpan={','const castSpan={FU03:.22,FU04:.15,FB03:.20,FB04:.20,FA03:.18,FA04:.25,FM03:.18,FM04:.16,');
  s=one(s,'const lifeSpan={','const lifeSpan={FU03:.57,FU04:.84,FB03:.72,FB04:.55,FA03:.79,FA04:.88,FM03:.82,FM04:.56,');
  return one(s," case 'FU01':",effects+"\n case 'FU01':");
}
