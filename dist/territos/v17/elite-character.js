// Stage directions, independent of stats, orders, targeting and battle RNG.
// The favoured accent sits inside a gesture already allocated by idleGesture.
// No extra gesture slots, or changes to another performer's schedule.
const role=(temper,preferred,period)=>Object.freeze({temper,preferred,period});
const cast=Object.freeze({
 // Expedition journals (elite-stories.js). Mercer checks the shield, Okoye
 // echoes two light signals, Nadia checks her wrist, Alma listens for calls.
 U01:role('veteran','check',5.72),     U02:role('precise','signature',4.06),
 U03:role('veteran','adjust',5.38),    U04:role('careful','signature',3.74),
 U05:role('fiery','check',3.42),       U06:role('tense','tilt',2.93),
 U07:role('careful','shift',4.21),     U08:role('precise','check',4.73),
 U09:role('careful','scan',4.47),      U10:role('proud','shift',3.63),
 U11:role('veteran','scan',6.05),      U12:role('proud','tilt',5.36),
 U13:role('precise','scan',4.35),      U14:role('fiery','tilt',3.81),
 U15:role('tense','tilt',3.31),        U16:role('precise','adjust',4.57),
 U17:role('veteran','adjust',5.14),    U18:role('careful','check',3.98),
 U19:role('precise','signature',4.96), U20:role('veteran','signature',5.93),
 // Dock crew. A proud roll for the tall hauler, the impatient piston fist,
 // a still observer behind the cracked sight and a boastful glance upward.
 B01:role('veteran','shift',5.42),     B02:role('proud','adjust',4.15),
 B03:role('fiery','signature',3.32),   B04:role('proud','tilt',3.96),
 B05:role('precise','check',4.32),     B06:role('careful','check',4.24),
 B07:role('proud','signature',4.64),   B08:role('fiery','check',2.87),
 B09:role('veteran','scan',6.27),      B10:role('tense','tilt',2.81),
 B11:role('proud','tilt',4.73),        B12:role('fiery','adjust',3.06),
 B13:role('careful','scan',3.71),      B14:role('tense','scan',2.74),
 B15:role('fiery','tilt',3.58),        B16:role('proud','scan',4.26),
 B17:role('fiery','shift',3.24),       B18:role('proud','check',4.18),
 B19:role('precise','adjust',4.52),    B20:role('tense','check',3.47),
 // Astra. Listening through wood and roots, finding a nest, a delayed
 // choral answer and the conductor waiting for someone else's first beat.
 A01:role('veteran','check',6.16),     A02:role('careful','check',4.61),
 A03:role('veteran','signature',5.79), A04:role('precise','tilt',4.68),
 A05:role('fiery','shift',3.68),       A06:role('careful','adjust',4.57),
 A07:role('fiery','signature',3.88),   A08:role('veteran','adjust',5.61),
 A09:role('careful','scan',5.32),      A10:role('proud','shift',5.22),
 A11:role('precise','adjust',4.99),    A12:role('precise','scan',4.48),
 A13:role('tense','tilt',3.54),        A14:role('careful','tilt',4.77),
 A15:role('tense','signature',3.61),   A16:role('precise','shift',4.04),
 A17:role('proud','check',5.19),      A18:role('proud','adjust',4.86),
 A19:role('careful','signature',4.91), A20:role('veteran','signature',6.38),
 // Inherited memories (tools/monarch/monarch.js). A worn crest, a missing
 // partner, a shared cadence, a recorded horizon and the first empty log.
 M01:role('veteran','check',5.97),     M02:role('proud','shift',4.56),
 M03:role('veteran','adjust',6.24),    M04:role('tense','scan',3.11),
 M05:role('fiery','shift',3.28),       M06:role('careful','scan',3.93),
 M07:role('precise','signature',4.19), M08:role('proud','tilt',4.09),
 M09:role('veteran','shift',5.91),     M10:role('fiery','adjust',3.04),
 M11:role('fiery','scan',2.92),        M12:role('precise','scan',5.12),
 M13:role('careful','tilt',3.84),      M14:role('precise','check',4.38),
 M15:role('proud','signature',5.02),  M16:role('tense','tilt',2.96),
 M17:role('careful','scan',4.14),      M18:role('precise','tilt',4.23),
 M19:role('veteran','signature',5.67), M20:role('tense','adjust',3.36)
});
export function characterFor(id){return Object.hasOwn(cast,id)?cast[id]:undefined}

const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
const pulse=(t,a,b,c)=>smooth((t-a)/(b-a))*(1-smooth((t-b)/(c-b)));

// Angles in local degrees. Use only the trunk and head so fused arms,
// two-handed grips, the support foot and the impact solver stay intact.
export function characterPose(id,state,{now,seed=0,hand=1,gesture,t,add,reduced}){
 const part=characterFor(id);
 if(!part||reduced)return;
 const {temper,preferred,period}=part;
 const release=state==='recover',ready=state==='ready';
 const side=hand;
 let lead,follow;
 if(release){
   // Wait out contact. A short follow-through finishes at the original clip end.
   if(!(t>.28&&t<1))return;
   const lag=(period-4.5)*.046;
   lead=pulse(t,.28,(temper==='precise'?.5:.6)+lag,.93);
   follow=pulse(t,.49,(temper==='tense'?.69:.77)+lag,1);
 }else{
   if(!(ready||state==='idle')||!Number.isFinite(now))return;
   // A changing rest interval with a reproducible onset on pause and seek.
   const clock=now+seed*.617,cycle=Math.floor(clock/period);
   const age=clock-cycle*period-.23-.12*((cycle+seed)%5);
   const machine=id[0]==='M',fast=temper==='tense'||temper==='fiery';
   const q=age/(machine?.79:fast?.91:1.19);
   const amount=(ready?.68:.47)*(1-.12*((seed+2*cycle)%3));
   lead=amount*(machine?smooth(q/.19)*(1-smooth((q-.42)/.23)):pulse(q,0,.32,.84));
   follow=amount*pulse(q,.21,machine?.46:.61,1);
   if(!ready&&gesture){
     // Let the main action through. A favourite has an extra pickup and
     // answer, played on its existing local clock even during a longer take.
     const {age:a,kind,take}=gesture;
     const quiet=1-smooth(a/.24)*(1-smooth((a-1.36)/.36));
     lead*=quiet;follow*=quiet;
     if(kind===preferred){
       const late=(take&1)*.1,answer=take>=2;
       lead+=(answer?.74:1)*pulse(a,.17,.53+late,1.08);
       follow+=(answer?1:.62)*pulse(a,.71,.99+late,1.65);
     }
   }
 }
 if(!lead&&!follow)return;
 // The torso leads for impatient characters. Watchful characters turn
 // their head first, and the veteran keeps a steady gaze while settling.
 switch(temper){
   case 'veteran':
     add('chest',-3*lead+2*follow,-4*side*lead,2*side*follow);
     add('head',2*lead-2*follow,side*(7*lead+3*follow));
     break;
   case 'fiery':
     add('chest',5*lead-2*follow,side*(6*lead-4*follow),-4*side*lead);
     add('head',-3*lead+4*follow,-4*side*lead,3*side*follow);
     break;
   case 'careful':
     add('head',3*lead,side*(11*lead-7*follow),-3*side*lead);
     add('chest',2*follow,4*side*follow,-2*side*follow);
     break;
   case 'proud':
     add('chest',-5*lead,4*side*follow,side*(5*lead-3*follow));
     add('head',-4*lead+2*follow,-7*side*follow,-3*side*lead);
     break;
   case 'tense':
     add('chest',4*lead+2*follow,-3*side*lead,3*side*follow);
     add('head',5*lead-6*follow,side*(-6*lead+8*follow),-2*side*lead);
     break;
   case 'precise':
     add('head',5*lead+4*follow,-3*side*follow);
     add('chest',-2*follow,5*side*(lead-follow),0);
     break;
 }
}
