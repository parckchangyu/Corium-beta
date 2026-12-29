import {wingPass,salvage,grove,mantle,footwork,contactAccents} from './spectacle.js?rev=c1d7d71c593522d032b95cc6eddad14511a51271';
import {heavyLoad} from './crew-motion.js?rev=c1d7d71c593522d032b95cc6eddad14511a51271';
// World-space follow-through. No timers, hits, RNG, audio or mutations of
// simulation objects. Both the skill theatre and the board use this pass.
const {sin,cos,PI}=Math;
const clamp=t=>Math.min(1,Math.max(0,t)),ease=t=>clamp(t)**2*(3-2*clamp(t));
const beat=(t,a,b,c)=>ease((t-a)/(b-a))*(1-ease((t-b)/(c-b)));
const shift=(p,x,y,z)=>{const q=p.clone();q.x+=x;q.y+=y;q.z+=z;return q};
const up=(p,y)=>shift(p,0,y,0),ring=(p,a,r,y)=>shift(p,sin(a)*r,y,cos(a)*r);
const span=(p,q,t,h=0)=>shift(p,(q.x-p.x)*t,(q.y-p.y)*t+h,(q.z-p.z)*t);
const palette={union:['frost','alloyChip'],black_comet:['sunburst','cinderChip'],astra:['pollen','leafChip'],monarch:['gilt','giltChip']};
const houses={U:'union',B:'black_comet',A:'astra',M:'monarch'};
const pair=[-1,1];
const tone=(put,hue,p,r,a=1)=>{if(r>.001&&a>.001)put(hue,p,[r,r*.82,clamp(a)])};
const range=(n,fn)=>{for(let j=0;j<n;j++)fn(j*2*PI/n,j)};
const angle=(p,q)=>Math.atan2(q.x-p.x,q.z-p.z);
export function returnPath(faction,forced,age){
 const t=clamp(age/.58),key=forced?'astra':faction;
 const [a,b,start,arc]=({union:[.22,1,.81,.61],black_comet:[.27,1,.86,.36],
   astra:[.24,.86,.18,.22],monarch:[.39,.98,.47,.42]})[key];
 const travel=ease((t-a)/(b-a));
 return {travel,lift:arc*sin(PI*t)+.16*travel,scale:Math.max(.002,1-ease((t-start)/(1-start)))};
}
function steelwing(c,t,paint,put,detail){
 const points=c.tiles.map(p=>paint.point(p.x,p.y,.032));
 if(points.length!==3)return;
 if(!paint.reduced)wingPass(points,t,paint,put,detail);
 const center=points[0],a=angle(span(points[1],points[2],.5),center);
 const fly=clamp((t-.91)/1.23);
 if(!paint.reduced&&fly>0&&fly<1){
   const q=ring(center,a,(fly-.55)*6,1.24+.19*cos(PI*fly));
   const zoom=beat(fly,0,.19,1.32)*(1-ease((fly-.84)/.16));
   put('steelwing',q,1.24*zoom,a,.06,.15*sin(2*PI*fly));
   for(const s of pair){
     const exhaust=ring(ring(q,a,-.43*zoom,0),a+s*PI/2,.18*zoom,0);
     tone(put,'frost',exhaust,.18*zoom);
     if(detail)for(let k=1;k<5;k++)tone(put,'veil',ring(exhaust,a,-.19*k,0),(.086+.025*k)*zoom,.48-.08*k);
   }
 }
 for(const [j,p] of points.entries()){
   if(t<2){
     const align=ease((t-1.27)/.67);
     put('reticle',p,.83+.12*(1-align),a+PI*.25*(1-align));
     if(paint.reduced)continue;
     const q=clamp((t-1.47-.039*j)/(.53-.039*j));
     if(q>0){
       const from=ring(center,a,-.27+j*.08,1.32),v=span(from,p,q,.19*sin(PI*q));
       put('bomb',v,.54*ease(q*6),angle(from,p),.34*(1-q),q*2);
       tone(put,'sunburst',up(v,.12),.119,.87);
       if(detail)put('shadow',p,.38+.29*q);
     }
   }else{
     const k=clamp((t-2)/.756),h=1-k;
     if(k>=1)continue;
     tone(put,'sunburst',up(p,.21),paint.reduced?.28:.83*h*h,.91*h);
     if(paint.reduced)continue;
     // A small white core, separated flame tongues, a hollow ground
     // ring, then a rising pressure front. Leave the casualty readable.
     const heat=1-ease((k-.04)/.53);
     paint.pulse?.(up(p,.01),0xffac59,.095+.49*Math.sqrt(k),h*.79);
     if(heat>0){
       put('ivoryFlash',up(p,.184),[.68*heat,.061*heat,.89*heat]);
       put('flare',up(p,.174+.26*k),[.129*heat,.205*heat,.121*heat],a+k*3);
       range(detail?5:2,(b,i)=>{
         const scale=(.72+.42*cos(i*7+j))*heat;
         const fire=ring(p,b+k,.095+.116*k,.018);
         put('fire',fire,[scale,scale*1.45,scale],b,.24,0);
         tone(put,'sunburst',up(fire,.17),.27*heat,.55*heat);
       });
     }
     if(detail&&k<.66)range(4,(b,i)=>{
       const lift=.31+.21*(i%2),q=clamp(k/.66);
       paint.ribbon?.(f=>ring(p,b+a,.55*(q+.29*f),lift*4*q*(1-q)+.12*f),
          .034*(1-q),0xffbc55,.88*(1-q));
     });
     if(detail)range(7,(b,i)=>{
       const x=b+j*.6,w=k*(1.68-.68*k);
       put('rock',ring(p,x,.61*w,.038+(.3+i%3*.17)*4*k*h),.074*h,x+w*7,b+5*w);
       tone(put,'ash',ring(p,x,.24*w,.26+.69*w+i%2*.09),.28+.16*w,beat(k,.03,.31,1)*.68);
     });
   }
 }
}
function breach(c,t,paint,put,detail){
 if(t>1.39)return;
 const enemy=paint.hull?.(1-c.side);
 // Berths are at the outer edge, sometimes directly behind the score.
 // Mount the clamp on the inboard face and tether it to the rival hull.
 const q=enemy?span(up(enemy,.39),paint.point(paint.mid??3.5,paint.mid??3.5,.54),.38):paint.point(c.bank?.x??c.x,c.bank?.y??c.y,.89);
 if(enemy&&!paint.reduced&&t<.71){
   const home=up(enemy,.31),strength=beat(t,-.07,.16,.71);
   paint.ribbon?.(k=>span(home,q,k,.11*sin(PI*k)),.027,0xff9b53,.85*strength);
   if(detail)range(3,(a,j)=>{
     const f=clamp((t-.054*j)/.22);
     if(f>0&&f<1)put('freight',span(home,q,f,.11*sin(PI*f)),.48*sin(PI*f),a+t*4);
   });
 }
 const r=paint.reduced?1:ease(t/.26),fracture=ease((t-.32)/.33);
 const size=2.12*r*(1-fracture);
 if(size>0)put('freight',q,size,t*1.7);
 if(paint.reduced)return;
 salvage(q,t,paint,put,detail);
 const close=beat(t,-.09,.38,.8),open=1-ease((t-.45)/.41);
 if(open>0)range(4,a=>{
   const b=a-.28+.83*close;
   put('breaker',ring(q,b,.61-.327*close,.058+.19*(1-close)),1.25*r*open,b+PI,-.41+.51*close);
 });
 const v=clamp((t-.34)/.92);
 tone(put,'signal',up(q,.093),.55*beat(t,.21,.394,.79));
 if(detail&&v>0&&v<1)range(12,(a,j)=>{
   const h=.13+(.18+.04*(j%4))*4*v*(1-v)-.43*v*v;
   const p=ring(q,a,.09+(.48+.052*(j%3))*v,h);
   if(j%3===0)put('freight',p,.32*(1-v),a+v*6,a-v*7);
   else put('cinderChip',p,.082*(1-v),v*8,a-v*7);
   tone(put,'ash',p,.18*v,.49*(1-v));
 });
}
function recall(c,t,paint,put,detail){
 if(t>1.29)return;
 if(!paint.reduced)grove(c,t,paint,put,detail);
 const mark=paint.point(c.x,c.y,.028),w=beat(t,-.05,.27,1.1);
 const dock=paint.hull?.(1-c.side);
 put('arbor',mark,paint.reduced?.83:1.17*w,.63);
 put('sigil',mark,paint.reduced?.84:w*1.25,-t);
 if(!paint.reduced&&detail)range(9,(a,j)=>{
   put('petal',ring(mark,a+t,.41+.14*cos(j+t*4),.24+.76*t),.86*w,a,t*3,j);
 });
 const seen=new Set();
 for(const [j,m] of c.tiles.entries()){
   const key=m.x+'/'+m.y,base=paint.point(m.x,m.y,.043);
   if(!seen.has(key)&&t<.69){
     put('rosette',base,paint.reduced?.64:beat(t,-.12,.24,.69),t*3);seen.add(key);
   }
   if(paint.reduced)continue;
   const end=dock?up(dock,.51):m.to?paint.point(m.to.x,m.to.y,.16):mark;
   const progress=clamp((t-.024*(j%5))/.84);
   if(progress<=0||progress>=1)continue;
   const size=sin(PI*progress)**.55;
   const path=x=>span(up(base,.23),end,ease(x),(.56+.115*(j%4))*sin(PI*x));
   const p=path(progress);
   if(detail&&paint.ribbon)paint.ribbon(k=>path(Math.max(0,progress-.18*(1-k))),.032*size,0x85ffbd,size);
   put('leafChip',p,.118*size,progress*7,j,progress*5);
   tone(put,'pollen',p,.188*size,.78);
 }
}
function regalia(base,t,turn,put,reduced,detail){
 if(!reduced)mantle(base,t,turn,put,detail);
 const k=reduced?1:ease(t/.44),settle=reduced?0:beat(t,.18,.36,.66);
 const crown=up(base,1.047+.42*(1-k)-.046*settle);
 put('diadem',crown,.68+.21*settle,turn+(1-k)*PI);
 if(!reduced){
   for(const s of pair){
     const pos=ring(base,turn+s*1.57,.171+.38*(1-k),.668+.26*(1-k));
     put('pauldron',pos,.79,turn+(s<0?PI:0),0,s*(1-k));
   }
   if(t<1.07){
     put('coronet',up(base,.059+.63*k),2.02*beat(t,-.18,.21,.83),t*4);
     range(6,a=>tone(put,'gilt',ring(base,a-t,.37,.11+.82*k),.113,1-k));
     tone(put,'frost',crown,.259,settle);
   }
 }
}
function departure(row,u,base,t,key,paint,put,detail){
 const rot=row.g.rotation.y,q=clamp(t/.58),out=1-ease((q-.69)/.31);
 if(key==='union'){
   const h=1+1.09*(1-ease(q/.24)),winch=up(base,h);
   put('winch',winch,.95*out,rot);
   for(const s of pair)paint.ribbon?.(k=>ring(winch,rot+s*1.57,.082+.096*k,k*(.73-h)),.022*out,0x9ae4ff,out);
   if(detail)tone(put,'frost',winch,.19,out);
 }else if(key==='black_comet'){
   const back=ring(base,rot,-.145-.67*(1-ease(q/.24)),.61+.36*(1-ease(q/.24)));
   put('pack',back,.97*out,rot,-.16,.5*(1-ease(q/.24)));
   if(q>.23)for(const s of pair){
     const jet=ring(back,rot+s*PI/2,.158,-.273);
     put('jet',jet,.91*out,rot);tone(put,'sunburst',jet,.22*out);
   }
 }else if(key==='astra'){
   const tile=paint.point(u.x,u.y,.045);
   put('sigil',tile,out,rot+q*PI);put('arbor',tile,.96*beat(q,-.23,.23,.91),rot);
   if(detail)range(6,(a,j)=>put('leafChip',ring(tile,a+q*3,.32*(1-q),.94*q+.05*j),.088*out,rot,a,q*4));
 }else{
   const core=up(base,.49-.18*q);
   for(const s of pair)put('coronet',up(core,s*(.36-.3*ease(q/.55))),1.93*out,s*q*4);
   tone(put,'gilt',core,.33,beat(q,.26,.58,1));
 }
}
// Secondary debris starts at ground contact. Keep the second arc lower
// and shorter, with a continuous position at the bounce and no new hit.
export function landingFragments(u,base,t,key,put){
 const entry=u.lastHit??u;
 const heavy=entry.result==='predicted',leaf=key==='astra';
 const dir=Math.atan2(u.x-(entry.sx??u.x),u.y-(entry.sy??u.y));
 const [light,chip]=palette[key];
 const knee=t-.25,ground=t-.50;
 if(knee>0&&knee<.21){
   const q=knee/.21;
   for(const s of pair)tone(put,'veil',ring(base,dir+s*1.22,.07+.15*q,.044),.117+.04*q,.53*sin(PI*q));
 }
 if(ground<0||ground>=.65)return;
 const origin=ring(base,dir,.113,.032);
 const dust=beat(ground,0,.085,.38);
 if(dust>0)range(4,(a,i)=>{
   const q=ring(origin,dir+a,.12+.49*ground,.015+.084*ground);
   put(key==='black_comet'?'ash':'veil',q,[.19+.12*ground,.072+.13*ground,.48*dust]);
 });
 const n=heavy?7:5;
 for(let i=0;i<n;i++){
   const dt=ground-.013*(i%3);
   if(dt<=0)continue;
   const life=leaf?.58:.28+.036*(i%4),q=dt/life;
   const power=(heavy?1.16:1)*(.77+.23*cos(i*1.9));
   const angle=dir+(i/(n-1)-.5)*3.83+.18*(entry.take||0);
   const size=.075*power*(1-ease((dt-.34)/.26));
   if(size<=0)continue;
   const bounce=clamp((q-1)/.36),air=clamp(q);
   const height=leaf?.34*sin(PI*air):4*(.118+.044*(i%3))*air*(1-air)+.102*bounce*(1-bounce);
   const radius=.08+power*(.47*air+.095*bounce);
   const a=angle+(leaf?.31*sin(air*PI):0);
   const p=ring(origin,a,radius,height);
   put(chip,p,size,a+air*4,air*6+bounce,i*1.8+air*3);
   if(i%2===0&&q<1)tone(put,light,p,size*.87,.74*sin(PI*air));
 }
}
function downfall(row,u,base,t,key,put,detail){
 if(!detail)return;
 const elite=u.id&&!u.id.startsWith('T-');
 if(elite)landingFragments(u,base,t,key,put);
 const entry=u.lastHit||u.impact,heavy=entry?.result==='predicted';
 const hit=Math.atan2((entry?.sx??u.sx??u.x)-u.x,(entry?.sy??u.sy??u.y)-u.y);
 const f=clamp((t-.064)/.89),fade=1-ease((f-.48)/.52),power=heavy?1.48:1;
 if(f<=0||f>=1)return;
 if(key==='union'){
   if(elite)return;
   // Two contact beats at knee and shoulder height.
   for(const [i,b] of [.23,.48].entries()){
     const wave=clamp((t-b)/.36);
     if(wave>0&&wave<1)range(5,a=>tone(put,'veil',ring(base,hit+a,(.09+.28*wave)*power,.045+i*.037),.198+.085*wave,.72*(1-wave)));
   }
 }else if(key==='black_comet'){
   const a=up(base,.32+.04*sin(f*9));
   put('ratchet',ring(a,hit+2.6,.31*f,.23*sin(PI*f)-.27*f),.59*fade,6*f,1+4*f);
   tone(put,'signal',a,.26,fade*(1-ease(f/.61)));
   tone(put,'ash',up(a,.52*f),.32*f,.75*fade);
 }else if(key==='monarch'){
   put('ratchet',up(base,.14),.71*fade,hit-2*ease(f/.5));
   tone(put,'frost',up(base,.24),.21,fade*(1-ease(f/.55)));
 }else{
   put('sprig',up(base,.03),.9*fade,hit);
   tone(put,'pollen',up(base,.55*f+.09),.36*fade,.69);
 }
 if(elite)return;
 const [light,chip]=palette[key];
 range((heavy?9:5)+(key==='astra'?3:0),(a,j)=>{
   const g=clamp((f-j%3*.041)*1.17),h=key==='astra'?.19+.93*g:.19*(1-g)+.35*4*g*(1-g);
   const p=ring(base,hit+PI+(a-PI)*.69,(.085+.34*g)*power,h);
   put(chip,p,.082*fade,a+g*5,7*g,1.4*j-3*g);if(j%3===0)tone(put,light,p,.067*fade);
 });
}
function renewal(base,age,key,put,detail){
 const t=clamp(age/.73),w=beat(t,-.13,.28,1),p=up(base,.18+.59*ease(t));
 if(key==='union'){
   const drone=ring(base,1.26+t*2.2,.37,.83+.31*(1-w));put('medic',drone,1.08*w,-t);
   tone(put,'frost',drone,.126*w);if(detail)tone(put,'frost',p,.27*w,.61);
 }else if(key==='astra'){
   put('rosette',up(base,.043),w,t*1.34);
   range(5,(a,j)=>put('petal',ring(p,a+2*t,.214+.09*(j%2),.05*j),.62*w,a,t*3));
 }else if(key==='black_comet'){
   put('ratchet',ring(p,t*4,.2,0),.74*w,.9,t*6,t*7);
   if(detail)range(5,a=>put('cinderChip',ring(p,a,.28*w,.13*sin(a+4*t)),.056*w,t*6,a));
 }else{
   put('coronet',p,1.56*w,-4*t);
   for(const j of pair)tone(put,'gilt',ring(p,t*3+j*PI/2,.28,0),.15*w);
 }
}
function handling(row,u,base,t,key,paint,put,detail,cues){
 const load=t-(u.loadedAt??Infinity),drop=t-(u.unloadedAt??Infinity);
 const sq=!!row.squire,rot=row.g.rotation.y;
 const anchor=ring(base,rot,sq?-.057:-.15,sq?.411:.68);
 if(detail&&u.mode==='mining'&&u.chippedAt!=null){
   const tick=t-u.chippedAt;
   if(tick>0&&tick<.32){
     const start=ring(base,rot,.39,.24),q=tick/.32;
     for(const j of pair){
       const p=span(start,ring(anchor,rot+j*1.4,.062,0),q,4*q*(1-q)*(.19+.036*j));
       put('splinter',p,.41*sin(PI*q),q*6,.49*j,q*5);
     }
   }
 }
 if(u.carry&&load>=0&&load<.44&&!(drop>=0&&drop<load)){
   const f=clamp(load/.44),lift=sin(PI*f);
   tone(put,'gilt',anchor,.157*lift);
   if(detail)for(const d of pair){
     const j=ring(anchor,rot+d*1.61,.04+.157*(1-f),.11*(1-f));
     tone(put,palette[key][0],j,.086*lift);
   }
   if(detail)range(3,a=>put('alloyChip',ring(anchor,a,.19*(1-f),.044),.035*lift,f*6,a));
 }else if(!u.carry&&drop>=0&&drop<.52&&!paint.finalDrop?.(u)){
   // The two crews can reuse a lane on the same tick. Match the berth too.
   // Once released, ore stays on its own path as the worker turns away.
   const cue=cues?.find(c=>c.at===u.unloadedAt&&c.lane===u.lane&&
     ((c.x===u.x&&c.y===u.y)||(c.x===u.ix&&c.y===u.iy)));
   const f=drop/.52,heavy=heavyLoad(cue?.amount),bay=paint.bay?.(u.side);
   const start=cue&&paint.lanePoint?up(paint.lanePoint(cue.x,cue.y,cue.lane),sq?.035:.112):anchor;
   const end=bay||up(paint.hull?.(u.side)||start,.44);
   const travel=ease(f/.88),yaw=angle(start,end);
   const q=span(start,end,travel,(heavy?.18:.32)*sin(PI*travel));
   // One solid crate. The ship already owns the receipt wink and sound.
   put('freight',q,(heavy?.83:.59)*(1-ease((f-.73)/.27)),yaw+.43*travel,-.21*sin(PI*travel));
 }
}
// One small surface accent following the moving feet, or the downwash
// under a Monarch drone. Existing instance buffers are shared across crews.
export function wake(u,base,time,region,put){
 const t=(time-u.stepAt)/(u.stepDuration||.47);
 if(!Number.isFinite(u.stepAt)||!(t>0&&t<1)||u.mode==='mining'||u.hp<=0)return false;
 const heading=Math.atan2(u.x-u.ix,u.y-u.iy);
 const f=(t*2)%1,amp=sin(PI*f)*(u.carry?1:.69),sign=t>.5?1:-1;
 const q=ring(ring(base,heading,-.067-.21*f,.041+.082*amp),heading+sign*PI/2,.071);
 if(region===0)put('veil',q,[.095,.061,amp*.57]);
 else if(region===1)put('rock',q,.036*amp,heading,6*f);
 else if(region===2)put('leafChip',q,.05*amp,heading+f*1.7,3*f);
 else if(region===3)put('cinderChip',q,.04*amp,heading,5*f);
 else return false;
 return true;
}
// Measured on the centred, +Z-forward GLBs. Fractional hull coordinates
// for a pair of hinges and the inboard stern, waist and bow impact points.
// The pirate ship's tall sail is not its deck.
const mounts={
 union:{hinge:[.19,.40,-.06],rail:[[.38,.22,-.25],[.26,.33,-.09],[.18,.30,.25]]},
 black_comet:{hinge:[.22,.08,-.27],rail:[[.27,.08,-.25],[.33,-.04,-.09],[.25,.04,.28]]},
 astra:{hinge:[.16,.31,-.04],rail:[[.3,.22,-.29],[.27,.19,-.05],[.29,.25,.23]]},
 monarch:{hinge:[.12,.25,.03],rail:[[.24,.34,-.25],[.23,.19,-.04],[.14,.22,.24]]}
};
function carrierLife(state,time,paint,put,side){
 const row=paint.ships[side],g=row?.g,key=row?.faction,rig=mounts[key];
 if(!rig||!g?.visible||!g.userData.externalCarrier||!(state.carrierHP?.[side]>0))return;
 // Use only actual boarding and unloading. A whole recalled squad operates
 // one hatch. Its late close leaves the incoming recall trail readable.
 let board=0;
 for(const u of state.boarders||[]){
   if(u.side!==side||!u.id||u.live!==false||u.hidden||!Number.isFinite(u.boardAt))continue;
   const t=time-u.boardAt;
   board=Math.max(board,u.recalledAt===u.boardAt?beat(t,.60,.84,1.02):beat(t,.31,.56,.94));
 }
 const cargo=Number.isFinite(row.unload)?beat(time-row.unload,.37,.52,.82):0;
 const hit=state.hullHits?.[side],age=time-hit?.at;
 const struck=hit?.amount>0&&age>0&&age<.49;
 if(!struck&&!board&&!cargo)return;
 const yaw=g.rotation.y,size=row.size,scale=g.scale.x;
 g.updateWorldMatrix(true,false);
 const socket=([x,y,z],sign=1)=>g.position.clone().set(sign*x*size.x,y*size.y,z*size.z).applyMatrix4(g.matrixWorld);
 if(struck){
   // The existing beam owns the contact. Small material fragments peel
   // from the nearest rail and fall back inside the hull's footprint.
   const from=hit.from&&paint.point(hit.from.x,hit.from.y,0);
   const along=from?(from.x-g.position.x)*sin(yaw)+(from.z-g.position.z)*cos(yaw):0;
   const at=socket(rig.rail[Math.round(clamp(.5+along/(scale*size.z))*2)]);
   for(let j=0;j<(paint.low?1:3);j++){
     const t=(age-j*.024)/.44;
     if(!(t>0&&t<1))continue;
     const arc=4*t*(1-t),leaf=key==='astra',flick=leaf?.19*sin(t*2*PI):0;
     const p=ring(at,yaw+(j-1)*1.48+flick,.23*t,(.21+.072*j)*arc-.08*t*t);
     put(palette[key][1],p,scale*(leaf?.15:.12)*beat(t,0,.18,1),yaw+j+t*4,t*(leaf?2:7),j-t*3);
   }
 }
 // One short stroke for freight, both hinges for returning personnel.
 // Never add a second crate, receipt light or sound.
 for(const d of pair){
   const open=Math.max(board,d>0?.69*cargo:0);
   if(open<.005||paint.low&&d<0)continue;
   const p=socket(rig.hinge,d),s=scale*open;
   if(key==='union')put('mantlet',p,[1.42*s,s,s],yaw+d*PI/2,-1.57+1.32*open);
   else if(key==='black_comet')put('ratchet',p,1.16*s,yaw+d*open*2.53);
   else if(key==='astra')put('petal',p,1.24*s,yaw+d*(1.23+.64*open),-.49*open);
   else put('vane',p,s,yaw,-.38,-d*(1.28-.82*open));
 }
}
export function finishField(state,time,paint,actors,put){
 const detail=paint.particles&&!paint.reduced;
 if(detail&&paint.ships)for(let side=0;side<2;side++)carrierLife(state,time,paint,put,side);
 for(const c of state.ultimateCues||[]){
   const age=time-c.at;
   if(age<0||age>=2.8)continue;
   if(c.faction==='union')steelwing(c,age,paint,put,detail);
   else if(c.faction==='black_comet')breach(c,age,paint,put,detail);
   else if(c.faction==='astra')recall(c,age,paint,put,detail);
 }
 if(detail)contactAccents(state,time,paint,put);
 let wakes=0;
 for(const [u,row] of actors||[]){
   if(!row.g?.visible||!row.g.position)continue;
   const base=row.g.position,key=u.faction||state.teams?.[u.side]||houses[u.id?.[0]];
   if(!palette[key])continue;
   const exit=row.exit||u.exit;
   if(!exit&&u.ascended&&u.live!==false){
     const cue=state.ultimateCues?.findLast(c=>c.side===u.side&&c.faction==='monarch');
     regalia(base,cue?time-cue.at:2,row.g.rotation.y,put,paint.reduced,detail);
   }
   if(paint.reduced)continue;
   if(exit){
     const age=time-exit.at;
     if(age>=0&&exit.name==='retreat'&&age<.58)departure(row,u,base,age,u.recalledAt===exit.at?'astra':key,paint,put,detail);
     if(age>=0&&exit.name==='death'&&age<1.15)downfall(row,u,base,age,key,put,detail);
   }else if(u.id&&!u.id.startsWith('T-')){
     // Live routes already scatter material on both boot contacts, including
     // braking. Keep the old clock-driven puff only for untracked previews.
     if(!row.fieldFacing||!u.locomotion||u.locomotion.at!==u.stepAt)footwork(row,u,base,time,paint,put);
     const age=time-(u.healedAt??Infinity);
     if(age>=0&&age<.73)renewal(base,age,key,put,detail);
   }else{
     handling(row,u,base,time,key,paint,put,detail,state.deliveryCues);
     if(detail&&wakes<10&&wake(u,base,time,paint.region,put))wakes++;
   }
 }
}
