// The match owns the path and the hit frames. The rig may only move inside
// its own footprint. All accents are sampled, never integrated per frame.
import {fitting} from './armament.js';
const {sin,cos,abs}=Math;
const limit=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const ease=x=>limit(x)**2*(3-2*limit(x));
const beat=(x,a,b,c)=>ease((x-a)/(b-a))*(1-ease((x-b)/(c-b)));
const since=(now,at)=>Number.isFinite(at)?now-at:Infinity;
const families={U:'union',B:'black_comet',A:'astra',M:'monarch'};
export function captainSignal(u,state,now){
 if(!u.id||!state?.ultimateCues?.length)return;
 return state.ultimateCues.findLast(e=>e.side===u.side&&e.faction===(u.faction||families[u.id[0]])&&
   (e.caster!=null?e.caster===u.deployment:e.owner?e.owner===u.id:state.commanders?.[u.side]?.id===u.id)
   &&now>=e.at&&now-e.at<.87);
}
export function lifeMotion(id,plan,u,p,now,battle,t,memory,options){
 const {family,hand:s}=fitting(id,0),d=plan.offsets,name=plan.name,f=id[0];
 const plated=family==='heavy'||family==='shield'||family==='hammer',long=family==='staff'||family==='pole';
 const seed=Number(id.slice(1))*7+(u.deployment||0)*11+f.charCodeAt(0);
 const add=(key,x,y=0,z=0)=>{
   const v=d[key]??=[0,0,0];v[0]+=x;v[1]+=y;v[2]+=z;
 };
 const center=(x,y,z,k=.64)=>{
   add('pelvis',x*.3,y*.41,z*.36);add('chest',x*.7,y*.59,z*.64);add('head',-k*x,-k*y,-.56*z);
 };
 const lower=(q,split=0)=>{
   for(const j of [-1,1]){
     const limb=j>0?'left_':'right_',leg=q*(1+.13*j*s);
     add(limb+'thigh',-leg-j*split,0,j*q*.13);
     add(limb+'shin',leg*1.83);add(limb+'foot',-.83*leg+j*split,0,-j*q*.13);
   }
 };
 const shift=(x,z)=>{plan.shift=[limit(plan.shift[0]+x,-.14,.14),limit(plan.shift[1]+z,-.14,.14)]};
 if(plan.rewind){memory.step=null;memory.stop=null}
 const angle=p.yaw??0;
 if(name==='walk'){
   if(!memory.step||memory.step.at!==u.stepAt){
     const prev=memory.step;
     const desired=Number.isFinite(u.sx)&&Number.isFinite(u.sy)&&Number.isFinite(u.x)&&Number.isFinite(u.y)
       ?Math.atan2(u.x-u.sx,u.y-u.sy):angle;
     const change=prev&&now-prev.last<.19?desired-prev.yaw:0;
     memory.step={at:u.stepAt,turn:Math.atan2(sin(change),cos(change)),yaw:angle};
   }
   const m=memory.step;m.last=now;m.yaw=angle;memory.stop=null;
   const chain=u.locomotion?.at===u.stepAt?u.locomotion:null;
   const q=limit(p.progress??t),start=chain?.entry?0:beat(q,-.14,.13,.53);
   const brake=chain?.exit?0:beat(q,.58,.91,1.18);
   const turn=limit(m.turn/1.57,-1,1)*beat(q,-.11,.14,.54);
   const mass=plated?1.24:long?.94:1;
   center((10*start-8*brake)*mass,-14*turn,9*turn);
   add('head',-3*brake,22*turn);lower(mass*(5*start+9*brake),s*(4*brake-3*start));
   shift(-.036*turn,.032*start-.024*brake);
   plan.accent=abs(turn)>.12?'pivot':brake>.12?'brake':start>.12?'push':'stride';
 }else if(memory.step&&!memory.stop){
   memory.stop={at:now-memory.step.last<.15?now:-Infinity,sign:sin(memory.step.last*9)>0?1:-1};memory.step=null;
 }
 const stop=since(now,memory.stop?.at);
 if(stop>=0&&stop<.21&&['idle','guard','attack','skill','cast'].includes(name)){
   const k=(1-ease(stop/.21))*(name==='idle'?1:.48);
   center(-4*k,3*memory.stop.sign*k,0);lower(6*k,3*memory.stop.sign*k);
   shift(0,-.017*k);plan.accent='plant';
 }
 if(name==='idle'&&plan.phase==='idle'){
   // Give each figure a different, slow check of its surroundings. Use
   // absolute time so repeated pauses and seeking are stable.
   const cycle=5.4+(seed%8)*.38,clock=now+(seed%37)*.31;
   const n=Math.floor(clock/cycle),age=clock-n*cycle;
   const dir=(seed+n)%2?1:-1;
   const scan=beat(age,.18,.53,1.62),look=beat(age,.08,.43,1.44);
   const settle=beat(age,1.19,1.63,2.31),mech=f==='M';
   if((n+seed)%3===0){
     const check=beat(age,.1,.8,1.72);
     add('head',11*check,-11*s*check);center(4*check,-7*s*check,3*s*settle,.2);
     for(const j of [-1,1]){
       const arm=j>0?'left_':'right_';
       add(arm+'upper_arm',-(plated?7:4)*check,0,j*2*settle);
       add(arm+'forearm',-(long?5:9)*check);
     }
     shift(.012*s*settle,0);if(check>.02)plan.accent=mech?'servo':'adjust';
   }else{
     const head=mech?beat(age,.12,.27,.92)+.54*beat(age,.84,1,1.33):look;
     add('head',2*settle,dir*(mech?22:16)*head,-2*dir*look);
     center(0,dir*(8*scan-3*settle),2*dir*scan,.18);
     shift(dir*.014*scan,0);if(head>.02)plan.accent='scan';
   }
 }
 if(name==='guard'){
   let near=2.31,target;
   for(const other of battle?.captains||[]){
     if(other.side===u.side||other.live===false)continue;
     const r=Math.hypot(other.x-u.x,other.y-u.y);
     if(r<near&&r>.02){near=r;target=other}
   }
   if(target){
     const a=Math.atan2(target.x-u.x,target.y-u.y)-angle;
     const q=ease((2.31-near)/1.2),side=limit(Math.atan2(sin(a),cos(a)),-1,1)*q;
     add('head',3*q,22*side);add('chest',2*q,8*side);plan.accent='track';
   }
 }
 if(name==='dodge'){
   const burst=beat(t,-.06,.19,.58),air=beat(t,.13,.44,.78),catchUp=beat(t,.49,.74,1);
   const style=plated?'brace':long?'pivot':f==='M'?'glide':family==='twin'||family==='blade'?'slip':'sidestep';
   const [lean,tilt,yaw,dip]={brace:[22,7,16,17],pivot:[13,11,37,10],glide:[6,4,14,6],slip:[25,22,32,12],sidestep:[14,16,23,10]}[style];
   const lead=((u.deployment??seed)%2?1:-1)*s;
   center(lean*(burst+.52*catchUp),lead*yaw*(air-.33*catchUp),lead*tilt*(air-.6*catchUp));
   lower(dip*(burst+.79*catchUp),lead*(air*12-catchUp*5));
   shift(lead*.067*air,-.044*burst);plan.accent=style;
 }else if(name==='heal'){
   const draw=beat(t,-.09,.19,.61),rise=beat(t,.18,.54,1),wake=beat(t,.44,.68,1);
   const [tilt,yaw,roll,knee]=({U:[7,-4,1,5],B:[13,14,-9,9],A:[-7,7,3,4],M:[14,0,0,11]})[f];
   center(tilt*draw-8*rise,s*yaw*rise,s*roll*draw);lower(knee*draw);
   add('head',f==='M'?11*draw-7*wake:-6*rise);
   for(const j of [-1,1])add((j===1?'left':'right')+'_upper_arm',-5*rise,0,j*(f==='A'?17:5)*rise);
   plan.accent='renew-'+f;
 }else if(name==='death'){
   const loss=u.lastHit||u.impact;
   const k=({predicted:1.65,graze:.71,intercept:.52,hit:1})[loss?.result]||1;
   const from=Math.atan2((loss?.sx??u.sx??u.x)-u.x,(loss?.sy??u.sy??u.y)-u.y)-angle;
   const side=sin(from),front=cos(from),kick=beat(t,-.03,.085,.33),fall=beat(t,.09,.34,.84);
   const brace=beat(t,.04,.24,.58);
   center(-16*k*front*kick+({U:12,A:6,B:9,M:18})[f]*brace,9*s*fall,side*k*(17*kick+8*fall),.18);
   lower((f==='M'?15:9)*brace,s*5*brace);
   add('head',-8*front*kick+11*fall);shift(-side*.066*k*fall,-front*.067*k*fall);
   if(f==='M')for(const j of [-1,1])add((j===1?'left':'right')+'_forearm',-32*fall);
   plan.accent='fall-'+f+'-'+(loss?.result||'hit');
 }else if(name==='retreat'){
   const age=since(now,options.terminal?.at),q=Number.isFinite(age)?limit(age/.58):t;
   const ready=beat(q,-.05,.21,.56),lift=ease((q-.21)/.53);
   const recall=u.recalledAt!=null&&u.recalledAt===options.terminal?.at;
   const [pitch,tilt,twist,curl]=({U:[-7,2,-3,7],B:[23,12,-16,11],A:[-11,5,27,6],M:[43,0,0,32]})[recall?'A':f];
   center(12*ready+pitch*lift,twist*lift,tilt*s*lift);lower(13*ready+curl*lift,s*5*ready);
   for(const j of [-1,1]){
     const l=j===1?'left_':'right_';
     add(l+'upper_arm',-(f==='M'?42:13)*lift,0,j*(f==='A'?22:5)*lift);
     add(l+'forearm',-(f==='M'?41:12)*lift);
   }
   plan.accent=recall?'recall':'return-'+f;
 }
 // Preserve the action currently executing when a captain fires an instant order.
 const cue=captainSignal(u,battle,now);
 if(cue&&!options.terminal&&name!=='dodge'&&name!=='hit'){
   const age=now-cue.at,load=beat(age,-.06,.13,.39),lift=beat(age,.055,.285,.76),lock=beat(age,.27,.51,.86);
   const [pitch,yaw,roll,knee,reach]=({U:[5,18,3,8,45],B:[13,-28,12,10,49],A:[-15,17,-4,9,65],M:[17,0,0,15,38]})[f];
   const free=['idle','guard','walk','heal'].includes(name),amount=free?1:.29;
   center((pitch*load-9*lift+3*lock)*amount,s*yaw*(lift-.25*lock)*amount,s*roll*load*amount);
   if(free&&name!=='walk')lower(knee*load,s*6*lift);
   if(free)for(const j of [-1,1]){
     const l=j===1?'left_':'right_',r=f==='A'||f==='M'||j!==s?1:.31;
     add(l+'upper_arm',-(reach*lift-10*load)*r,0,j*(f==='A'?31:12)*lift*r);
     add(l+'forearm',-23*load*r+7*lift*r);
   }
   add('head',-6*lift,0);plan.accent='command-'+f;
 }
}
