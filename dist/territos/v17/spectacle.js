// Additional world-space staging. No gameplay callbacks, presentation timers
// or camera displacement. Other units keep their own initiative and visibility.
const {PI,cos,sin}=Math;
const sides=[-1,1];
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>clamp(x)**2*(3-2*clamp(x));
const step=(x,a,b)=>ease((x-a)/(b-a));
const peak=(t,a,b,c)=>step(t,a,b)*(1-step(t,b,c));
const shift=(p,x,y,z)=>{const q=p.clone();q.x+=x;q.y+=y;q.z+=z;return q};
const lift=(p,y)=>shift(p,0,y,0);
const ray=(p,a,d,h=0)=>shift(p,d*sin(a),h,d*cos(a));
const arc=(a,b,f,h=0)=>shift(a,(b.x-a.x)*f,(b.y-a.y)*f+h*4*f*(1-f),(b.z-a.z)*f);
const lamp=(put,k,p,r,v=1)=>{if(v>.005&&r>.002)put(k,p,[r,.81*r,v])};
const face=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);

export function wingPass(points,t,paint,put,detail){
 const c=points[0],yaw=face(arc(points[1],points[2],.5),c);
 // Offset wingmen stay behind the lead aircraft, then peel away from it.
 const f=(t-.91)/1.23;
 if(detail&&f>.085&&f<1.11){
   const gate=peak(f,.085,.38,1.11),diverge=step(f,.62,1);
   for(const d of sides){
     const track=p=>ray(ray(c,yaw,(p-.64)*6,1.135+.17*cos(PI*p)+.15*diverge),yaw+PI/2,d*(.68+diverge*.83));
     const a=yaw+d*.73*diverge,q=track(f);
     put('escort',q,.74*gate,a,.073,d*(.15+.46*diverge));
     lamp(put,'frost',ray(q,a,-.34*gate),.123*gate);
     paint.ribbon?.(u=>track(f-.162*(1-u)),.025*gate,0x9defff,gate*.59);
   }
 }
 if(t<2||t>=2.77)return;
 for(const [i,p] of points.entries()){
   const q=clamp((t-2)/.76),dy=1-step(q,.64,1);
   if(detail){
     put('scar',lift(p,.006),.86*dy,i*1.59);
     for(let k=0;k<4;k++){
       const g=clamp((q-.04*(k%3))*1.5),a=k*1.57+i*1.17;
       if(g>0&&g<1)lamp(put,'veil',ray(p,a,.11+.42*ease(g),.045+.1*g),.13+.17*g,.69*sin(PI*g));
     }
     const plume=peak(q,.02,.23,.9);
     if(plume>0){
       // Keep the density on the far edge of the tile, leaving the target readable.
       lamp(put,'ash',ray(p,yaw-1,.17,.15+.78*q),.24+.29*q,.64*plume);
       lamp(put,'sunburst',ray(p,yaw,.08,.18+.35*q),.34*plume,.81*plume);
     }
   }
 }
}
export function salvage(q,t,paint,put,detail){
 // The broken casing springs outward, then falls back toward the same hull.
 // There is no connection to the side that issued the order.
 const latch=step(t,0,.21),snap=step(t,.26,.4),crack=step(t,.37,.7);
 for(const d of sides){
   const k=peak(t,.01,.19,.88),y=d*(.21-.116*snap+.145*crack);
   if(k>0)put('clampBand',lift(q,y),k*(1.06-.22*snap+.18*crack),d*(1.84*t-.76*snap),.22*d*(1-latch));
 }
 const jolt=peak(t,.285,.37,.58);
 if(jolt>0){
   paint.pulse?.(q,0xff6638,.14+.61*step(t,.28,.59),.86*jolt,true);
   lamp(put,'ivoryFlash',q,.56*jolt,.95*jolt);
 }
 if(!detail||t<.34)return;
 for(let i=0;i<7;i++){
   const f=clamp((t-.34-.012*(i%3))/.69);
   if(f<=0||f>=1)continue;
   const a=i*2.4+.5,h=.28+.156*(i%3);
   const path=z=>ray(q,a,.55*z+.19*sin(PI*z),4*h*z*(1-z)-.36*z*z);
   const gate=1-step(f,.54,.96);
   if(gate<=.005)continue;
   put('splinter',path(f),(.58+.15*(i%4))*gate,a+5*f,.6+f*5,i-f*3);
   if(i%2===0)paint.ribbon?.(u=>path(Math.max(0,f-.17*(1-u))),.035*gate,0xff884b,.78*gate);
 }
}
export function grove(c,t,paint,put,detail){
 const origin=paint.point(c.x,c.y,.064);
 const gate=peak(t,-.06,.31,1.29);
 if(t>1.29)return;
 for(const d of sides){
   const k=peak(t,0,.26,1.16);
   if(k>0)put('bough',ray(origin,.63+PI/2,d*.29,.06),k*.94,.63+(d<0?PI:0),.12,-.17*d);
 }
 if(!detail)return;
 const visited=new Set();
 for(const [i,u] of c.tiles.entries()){
   const key=u.x*32+u.y;
   if(visited.has(key)||visited.size>=8)continue;
   visited.add(key);
   const target=paint.point(u.x,u.y,.092);
   const f=clamp((t-.013*(i%4))/.52);
   if(f<=0||f>=1)continue;
   // A running wave precedes the recall. It is never a permanent obstacle.
   const reach=ease(clamp(f*1.62)),a=face(origin,target),w=sin(PI*f);
   const vine=x=>ray(arc(origin,target,x,.089),a+1.57,.137*sin(PI*x*2));
   paint.ribbon?.(x=>vine(reach*x),.035*w,0x8fffcb,.77*w);
   for(let j=0;j<4;j++){
     const z=.18+.22*j,k=peak(f,.12*j,.12*j+.23,1);
     if(k>0&&z<reach)put('sprig',vine(z),(.45+.23*(j%2))*k,a+1.2*j,-.27);
   }
 }
 if(t>.54){
   const end=paint.hull?.(1-c.side);
   if(end)lamp(put,'pollen',lift(end,.49),.49*gate,.86*gate);
 }
}
export function mantle(base,t,yaw,put,detail){
 // Articulated enamel vanes unfold from behind the shoulders. Keep a compact
 // silhouette once the command cue expires; the gameplay flag owns the end.
 const spring=peak(t,.24,.46,.79);
 for(const d of sides){
   for(let j=0;j<3;j++){
     const f=step(t,.095+j*.061,.385+j*.063);
     if(!f)continue;
     const angle=.095+f*(.27+.36*j)+spring*.13;
     const root=ray(ray(base,yaw,-.135-.035*j,.66-.043*j),yaw+PI/2,d*(.12+.054*f));
     const scale=f*(1-.14*j)*(.83+.15*spring);
     put('vane',root,scale,yaw,-.24,-d*angle);
     if(detail&&t<.93){
       const socket=ray(root,yaw+PI/2,d*.43*scale*sin(angle),.46*scale*cos(angle));
       lamp(put,'gilt',socket,.136,.88*peak(t,.15,.42+j*.06,.91));
     }
   }
 }
 if(t<.86&&detail){
   const f=clamp((t-.23)/.6);
   if(f>0&&f<1)for(let i=0;i<6;i++){
     const a=PI*i/3;
     put('giltChip',ray(base,a,.31+.15*f,.06+.57*f),.074*sin(PI*f),a,f*4);
   }
 }
}

// Each accent belongs to a known beat. Delayed abilities use the real
// impact cue, never an estimate from the remaining cooldown.
const scores={
 C01:['break',.03],C03:['skid',.16],C04:['skid',.24],C05:['pin',.12],
 C07:['plate',.06],C08:['draft',.04],C09:['skid',.13],
 FU01:['lock',.18],FU02:['plate',.11],SU01:['blast',0],SU02:['draft',.17],
 FA01:['sprout',.16],FA02:['sprout',.09],SA01:['bloom',.06],SA02:['bloom',.11],
 FB01:['pin',.12],FB02:['blast',0],SB01:['draft',.12],SB02:['blast',0],
 FM01:['plate',.15],FM02:['skid',.19],SM01:['plate',.1],SM02:['chime',0]
};
export function contactAccents(state,time,paint,put){
 if(!paint.particles||paint.reduced)return;
 const cues=state.skillCues||[];
 let left=6;
 for(let i=cues.length-1;i>=0&&left>0;i--){
   const c=cues[i],score=scores[c.id];
   if(!score||c.phase!==(score[1]===0?'impact':'release'))continue;
   const [kind,start]=score;
   const age=time-c.at-start;
   if(age<0||age>=.42)continue;
   const to=kind==='skid'&&c.arrival?c.arrival:c;
   if(!Number.isFinite(to.x)||!Number.isFinite(to.y))continue;
   left--;
   const p=paint.point(to.x,to.y,.049),q=age/.42,v=sin(PI*q),u=1-(1-q)**3;
   const a=Math.atan2(to.x-(c.src?.x??to.x),to.y-(c.src?.y??to.y));
   const count=kind==='blast'?8:kind==='lock'?4:5;
   for(let n=0;n<count;n++){
     const b=a+n*2*PI/count,r=.12+.18*(n%2);
     if(kind==='skid'){
       const z=ray(p,a+PI+.41*(n-2),.13+.38*u,.05*v);
       lamp(put,'veil',z,.077+.113*u,.61*v);
     }else if(kind==='blast'||kind==='break'){
       const power=kind==='blast'?1.4:1;
       const at=ray(p,b,(r+.29)*u*power,(.18+.12*(n%3))*v);
       put('rock',at,.049*v*power,b+4*q,n+6*q);
       lamp(put,'ash',ray(p,b,.53*u*power,.11*q),.13+.11*q,v*.59);
     }else if(kind==='bloom'||kind==='sprout'){
       const at=ray(p,b+.71*q,r+.13*u,kind==='sprout'?.03:.65*q);
       if(kind==='bloom')put('petal',at,.63*v,b,q*4,n);
       else put('sprig',at,.49*v,b,.3*q);
     }else if(kind==='plate'||kind==='chime'){
       const pos=ray(p,b+q,(kind==='chime'?.13+.52*u:.47-.15*u),.051+.23*v);
       put(c.id[1]==='M'?'giltChip':'alloyChip',pos,.072*v,b+q,3*q,.71*n);
     }else if(kind==='draft'){
       const pos=ray(p,b+q,.28+.13*v,.54*q);
       lamp(put,c.id==='SU02'?'frost':'sunburst',pos,.093*v,.68*v);
     }else if(kind==='lock'){
       const pos=ray(p,b,.51-.26*u,.037);
       lamp(put,'signal',pos,.087*v,.91*v);
     }else if(kind==='pin'){
       put('alloyChip',ray(p,b,.09+.21*u,.26*v),.071*v,b+q,6*q);
     }
   }
 }
}
// Local footfalls and the pinch at the end of a hand-off. Cap the number
// of simultaneous ground accents. A stationary rig produces no foot dust.
export function footwork(row,u,base,time,paint,put){
 const info=row.g?.userData?.unitArt,p=info?.motionPolish;
 if(!p||!paint.particles||paint.reduced||p.reaction)return;
 const yaw=row.g.rotation.y;
 const moving=info.motion==='walk',plant=p.accent==='plant';
 if(!moving&&!plant)return;
 const t=plant?p.plantAge:((time+.009)%.3);
 if(!(t>=0&&t<.168))return;
 const f=t/.168,k=sin(PI*f);
 const d=Math.floor((time+.009)/.3)%2?1:-1;
 const at=ray(ray(base,yaw+PI/2,.127*d),yaw,.084-.247*f,.038);
 lamp(put,'veil',at,(plant?.141:.088)*(.78+.61*f),k*(plant?.75:.5));
 if(plant)put('rock',ray(at,yaw+d*1.7,.108*f,.065*k),.034*k,t*17,d);
}
