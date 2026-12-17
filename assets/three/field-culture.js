// Borrow an existing exchange or personal gesture. No second idle clock,
// reservations, draw-order state, extra cue or change of grip.
import {fitting,joinedArms} from './armament.js?rev=d6be560bab9a62de7439eaf5ceb7d238f490cd89';
import {hitSpan} from './impact-art.js?rev=d6be560bab9a62de7439eaf5ceb7d238f490cd89';

const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
const beat=(t,a,b,c)=>smooth((t-a)/(b-a))*(1-smooth((t-b)/(c-b)));
const visible=(v,now)=>v.live!==false&&!v.hidden&&!(v.curhp<=0||v.hp<=0||v.entryAt>now||v.deployedAt>now);
const health=v=>v.hp>0?v.curhp/v.hp:NaN;
const earlier=(a,b)=>(a.deployment??0)-(b.deployment??0)||(a.id<b.id?-1:1);
const braced=new Set(['heavy','rifle','bow','twin','dual','pole','hammer']);

function nearest(units,u,now,radiusSq,accept){
 let best,distance=radiusSq;
 for(const v of units){
   if(v===u||!visible(v,now)||!accept(v))continue;
   const d=(u.x-v.x)**2+(u.y-v.y)**2;
   if(d>.01&&(d<distance||d===distance&&(!best||earlier(v,best)<0))){
     best=v;distance=d;
   }
 }
 return best;
}

function bearing(u,p,v){
 const a=Math.atan2(v.x-(p.x??u.x),v.y-(p.y??u.y))-(p.yaw??0);
 return Math.atan2(Math.sin(a),Math.cos(a));
}

// A clipped outward sweep, a shorter return, then two different flanks.
// On fixed grips the head and chest carry the signal on their own.
function signal(u,p,peer,company,free,s,add){
 const {age:t,take,kind}=company,answer=kind==='answer';
 const side=Math.sin(bearing(u,p,peer));
 const out=Math.abs(side)<.04?(answer?1:-1):-Math.sign(side);
 const lift=beat(t,.04,.3,.91)*(answer?.66:1);
 const flick=beat(t,.21,.44,.69)+((take&1)?.65*beat(t,.60,.72,.92):0);
 const look=beat(t,.72,1.08,1.54),follow=beat(t,.82,1.21,1.58);
 add('head',3*flick-3*look,34*out*look,-3*out*look);
 add('chest',-4*lift,10*out*follow,-4*s*lift);
 if(free){
   add(free+'upper_arm',-31*lift,-9*s*lift,-14*s*flick);
   add(free+'forearm',-42*lift+16*flick,14*out*flick);
   add(free+'hand',-14*flick,-17*s*flick);
 }
 return {kind:answer?'check-flank':'hand-signal',peer:peer.id};
}

// The two glances have different onsets. Both chassis latch and release
// on the leader's clock, including the small second detent.
function synchronize(company,add){
 const t=company.syncAge;
 if(!(t>.55&&t<1.49))return;
 const square=smooth((t-.55)/.13)-smooth((t-1.14)/.35);
 const click=beat(t,.65,.75,.88)+.56*beat(t,.94,1.01,1.15);
 add('chest',-7*square+3*click);
 add('head',4*square-9*click);
 return {kind:'sync',peer:company.peer};
}

export function fieldCulture(id,u,p,now,battle,add,company,gesture){
 if(battle?.phase!=='command'||battle.winner!=null||p.moving||p.field===false||!visible(u,now))return;
 const hit=now-u.impact?.at;
 if(hit>=0&&hit<hitSpan(u.impact))return;
 const units=battle.captains||[],f=id[0];
 let peer;
 if(company){
   if(f!=='U'&&f!=='M'||company.kind!=='signal'&&company.kind!=='answer'||!(company.age>0&&company.age<1.58))return;
   peer=units.find(v=>v!==u&&v.side===u.side&&v.id===company.peer&&visible(v,now));
   if(!peer)return;
   if(f==='M')return company.captain?synchronize(company,add):undefined;
 }else if(!gesture||!(gesture.age>0&&gesture.age<1.72)||f==='U')return;
 const {family,hand:s}=fitting(id,0);
 const free=joinedArms(id)||braced.has(family)?null:s>0?'right_':'left_';
 if(company)return signal(u,p,peer,company,free,s,add);

 const {kind,age:t,take}=gesture;
 if(f==='B'&&(kind==='tilt'||kind==='shift')){
   // A local, visible health lead. Look at the closest rival before
   // throwing the chin up and beckoning twice with a loose wrist.
   const foe=nearest(units,u,now,9,v=>v.side!==u.side);
   if(!foe||!(health(u)>=.65&&health(u)>=health(foe)+.2))return;
   const a=bearing(u,p,foe);
   if(Math.abs(a)>1.92)return;
   const turn=Math.sin(a),lean=beat(t,0,.41,1.55),curl=beat(t,.12,.49,1.64);
   const tease=beat(t,.34,.51,.75)+((take&1)?.65:1)*beat(t,.73,.96,1.26);
   add('head',-12*tease+4*lean,26*turn*lean,10*s*curl);
   add('chest',-8*lean+6*tease,12*turn*curl,-7*s*lean);
   if(free){
     add(free+'upper_arm',-32*lean,0,-18*s*curl);
     add(free+'forearm',-21*curl-21*tease,22*s*curl);
     add(free+'hand',-27*tease,14*s*curl);
   }
   return {kind:'taunt',peer:foe.id};
 }
 if(f==='A'&&(kind==='scan'||kind==='tilt')){
   // Only one neighbour offers a hand. The palm opens low, then folds
   // back toward the heart, well below a casting silhouette.
   const hurt=nearest(units,u,now,5,v=>v.side===u.side&&health(v)<=.65&&health(v)<health(u));
   if(!hurt||nearest(units,hurt,now,5,v=>v.side===u.side&&health(v)>health(hurt))!==u)return;
   const side=Math.max(-1,Math.min(1,bearing(u,p,hurt)));
   const gaze=beat(t,0,.32,1.72),offer=beat(t,.13,.68,1.46),draw=beat(t,.72,1.14,1.69);
   add('head',7*gaze+5*draw,28*side*gaze,-8*side*offer);
   add('chest',10*offer-3*draw,13*side*offer,4*side*draw);
   if(free){
     add(free+'upper_arm',-34*offer-13*draw,13*side*offer,-9*s*offer);
     add(free+'forearm',-11*offer-31*draw,19*s*draw);
     add(free+'hand',14*offer-8*draw,17*s*offer);
   }
   return {kind:'tend',peer:hurt.id};
 }
 if(f==='M'&&(kind==='check'||kind==='adjust')&&health(u)<=.65){
   // A sustained fault after the initial hit reaction. Test the hinge,
   // back off one notch, then seat it in two short, uneven steps.
   const fold=smooth(t/.28)-smooth((t-1.23)/.46);
   const release=beat(t,.31,.47,.69),seat=beat(t,.69,.78,.95)+.48*beat(t,1,1.07,1.21);
   add('head',13*fold-8*seat,-16*s*fold,4*s*release);
   add('chest',4*fold-5*seat,6*s*release,5*s*(fold-release));
   if(free){
     add(free+'upper_arm',-17*fold,0,-12*s*fold);
     add(free+'forearm',-36*fold+21*release-8*seat);
     add(free+'hand',13*release-16*seat,-13*s*fold);
   }
   return {kind:'joint-check'};
 }
}
