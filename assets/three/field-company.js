// Read only public positions and receipts, never planned paths or targets.
// Each gesture runs on battle time so pausing and replay do not add impulses.
import {hitSpan} from './impact-art.js?rev=5ef106df02ea4ef913780f99c13113adccf74710';
import {missedBeat} from './battle-life.js?rev=5ef106df02ea4ef913780f99c13113adccf74710';
import {preparing,selectEliteMotion} from './elite-motion-events.js?rev=5ef106df02ea4ef913780f99c13113adccf74710';
const families={U:'union',B:'black_comet',A:'astra',M:'monarch'};
export function captainSignal(u,state,now){
 if(!u.id||!state?.ultimateCues?.length)return;
 return state.ultimateCues.findLast(e=>e.side===u.side&&e.faction===(u.faction||families[u.id[0]])&&
   (e.caster!=null?e.caster===u.deployment:e.owner?e.owner===u.id:state.commanders?.[u.side]?.id===u.id)
   &&now>=e.at&&now-e.at<.87);
}
export function readiness(u,battle){
 if(u.side!==0)return;
 if(battle.ready?.[0]||u.commandComplete)return 'ready';
 if(u.order?.kind==='attack')return 'attack';
 if(u.route?.length)return 'move';
 if(u.holdOrdered||u.commands?.length||u.order?.kind)return 'hold';
}
const visible=u=>u.live!==false&&!u.hidden&&!(u.curhp<=0)&&!(u.hp<=0);
const earlier=(a,b)=>(a.deployment??0)-(b.deployment??0)||(a.id<b.id?-1:a.id>b.id?1:0);
const clamp=x=>Math.min(1,Math.max(0,x));
const ease=x=>clamp(x)**2*(3-2*clamp(x));
const beat=(t,a,b,c)=>ease((t-a)/(b-a))*(1-ease((t-b)/(c-b)));
const distance=(a,b)=>(a.x-b.x)**2+(a.y-b.y)**2;
function glance(u,other,yaw){
 const a=Math.atan2(other.x-u.x,other.y-u.y)-yaw;
 return Math.max(-1,Math.min(1,Math.atan2(Math.sin(a),Math.cos(a))/1.32));
}

// Assign a heavy impact to one nearby witness. A busy witness can miss
// the beat. Never pass the glance down a row of newly idle neighbours.
function witnessed(u,battle,now){
 let latest,source;
 for(const v of battle.captains||[]){
   if(v===u||u.side!==v.side||!visible(v))continue;
   const hit=v.impact,dt=now-hit?.at;
   if(!(dt>=.085&&dt<.89)||latest?.at>hit.at)continue;
   if(hit.result!=='predicted'&&!(hit.result==='hit'&&v.hp>0&&hit.loss>=v.hp*.16))continue;
   const at=Number.isFinite(hit.x)&&Number.isFinite(hit.y)?hit:v;
   const d=distance(u,at);
   if(!(d>.01&&d<=5)||u.entryAt>hit.at||u.stepAt>hit.at)continue;
   let nearest=true;
   for(const w of battle.captains){
     if(w===u||w===v||w.side!==u.side||!visible(w)||w.entryAt>hit.at||w.stepAt>hit.at)continue;
     const r=distance(w,at);
     if(r>.01&&(r<d||r===d&&earlier(w,u)<0)){nearest=false;break}
   }
   if(nearest&&(!latest||hit.at>latest.at||hit.at===latest.at&&earlier(v,source)<0)){
     latest=hit;source=v;
   }
 }
 if(latest)return {target:source,point:Number.isFinite(latest.x)&&Number.isFinite(latest.y)?latest:source,age:now-latest.at};
}

// A frame gets one shared decision per side. Reuse the actual actor clips
// and the public motion selector. A rig still loading cannot send a cue.
const previewDurations={idle:2.6,walk:.48,attack:.42,critical:.58,guard:.54,hit:.27,dodge:.32,heal:.64,deploy:.62,cast:.40,skill:.62};
function available(u,battle,now,start,frame){
 if(readiness(u,battle)||captainSignal(u,battle,now)||preparing(u,now)||missedBeat(u,now))return false;
 if(u.entryAt>start-1.19||u.stepAt<=now&&u.stepAt+(u.stepDuration??.48)+.45>start)return false;
 if(u.impact?.at<=now&&u.impact.at>start-2.12||u.strike?.at<=now&&u.strike.at>start-1.72)return false;
 if(witnessed(u,battle,now))return false;
 const durations=frame?frame.rig(u):previewDurations;
 return !!durations&&selectEliteMotion(u,{},now,battle,durations).name==='idle';
}

// Four uneven opportunities. Jitter successive passages on the battle clock,
// so a pause, resize or reversed draw order cannot advance either performer.
const openings=[0,9.73,21.16,31.68];
function exchange(side,battle,now,frame){
 const time=now-3.82-side*3.5;
 if(time<0||!battle.captains||battle.captains.length<2)return;
 const pass=Math.floor(time/42),local=time-pass*42;
 let index=3;
 while(index>0&&local<openings[index])index--;
 const cycle=pass*4+index;
 const elapsed=local-openings[index]-(pass*(index+3)%11)*.067;
 if(elapsed<=0||elapsed>=2.10)return;
 const start=now-elapsed;
 const peers=battle.captains.filter(a=>a.side===side&&visible(a)&&!(a.entryAt>start)).sort(earlier);
 const captain=battle.commanders?.[side]?.id??peers.find(a=>a.isSquadCaptain)?.id;
 let best=Infinity,first,second;
 for(let i=0;i<peers.length;i++)for(let j=i+1;j<peers.length;j++){
   const a=peers[i],b=peers[j],d=distance(a,b);
   if(!(d>.01&&d<=4))continue;
   const captainPair=captain&&(a.id===captain||b.id===captain);
   const score=d+((i*3+j*7+cycle*5)%11)*.22-(captainPair&&cycle%2===0?4:0);
   if(score<best){
     best=score;
     const reverse=captainPair?b.id===captain:(cycle+i)%2;
     first=reverse?b:a;second=reverse?a:b;
   }
 }
 // Never redirect half of an exchange when its original partner becomes busy.
 if(!first||!available(first,battle,now,start,frame)||!available(second,battle,now,start,frame))return;
 const take=(cycle+(first.deployment||0)+2*(second.deployment||0))&3;
 const span=1.72+take*.12,delay=.225+((take+index)%4)*.052;
 if(elapsed>=span)return;
 const syncAge=elapsed*1.58/span;
 // The reply begins after the signal and settles before the caller relaxes.
 const reply=(elapsed-delay)*1.58/(span-delay-.065);
 return {first,second,captain:first.id===captain,take,syncAge,reply};
}

export function companyPose(u,battle,now,yaw,part,add,joined,hand,frame){
 if(!visible(u)||!['command','action'].includes(battle?.phase))return;
 const mech=u.id?.[0]==='M',quick=part==='tense'||part==='fiery';
 const hit=u.impact,age=now-hit?.at;
 if(age>=0&&age<hitSpan(hit))return;
 const watch=witnessed(u,battle,now);
 if(watch){
   const t=watch.age-(quick?.09:mech?.11:.16);
   const side=glance(u,watch.point,yaw);
   const flinch=beat(t,0,.11,.38)*(part==='veteran'?.5:1);
   const look=beat(t,0,mech?.105:.18,.64),follow=beat(t,.075,.26,.67);
   if(look||follow){
     add('head',8*flinch-3*follow,33*side*look,-4*side*look);
     add('chest',7*flinch,11*side*follow,4*side*follow);
     return {kind:'witness',peer:watch.target.id};
   }
 }
 // A later attack, step or heal supersedes a sore shoulder.
 const strike=u.strike,received=age>=0&&!(strike?.at>hit.at&&strike.at<=now);
 const event=received?hit:strike,dt=now-event?.at;
 if(dt>=0&&dt<2.12&&event.at>= (u.entryAt??-Infinity)&&
    !(u.stepAt>=event.at&&u.stepAt<=now)&&!(u.healedAt>=event.at&&u.healedAt<=now)){
   const strong=event.result==='predicted';
   if(received&&(strong||event.result==='hit')){
     const t=(dt-hitSpan(hit)-.10)/(strong?1.36:.94);
     const take=(hit.take??0)%2;
     const x=(hit.sx-(hit.x??u.x))*Math.cos(yaw)-(hit.sy-(hit.y??u.y))*Math.sin(yaw);
     const s=Math.abs(x)>.1?Math.sign(x):hand;
     const hold=beat(t,0,.23,.8),easeOff=beat(t,.20,.55,1);
     if(hold||easeOff){
       add('chest',8*hold-4*easeOff,s*(9*hold-6*easeOff),-s*(7*hold+2*easeOff));
       add('head',10*hold-6*easeOff,s*(take?11:-9)*hold,s*6*easeOff);
       if(!joined){
         const shoulder=s>0?'left_':'right_';
         add(shoulder+'upper_arm',-15*hold+9*easeOff,4*s*easeOff,12*s*hold);
         add(shoulder+'forearm',-16*hold);
       }
       return {kind:mech?'realign':'shoulder',side:s};
     }
   }else if(!received&&(event.finishing||strong)){
     const t=dt-.67,k=beat(t,0,.24,.78),late=beat(t,.14,.46,1.02);
     if(k||late){
       add('chest',-7*k+4*late,hand*(10*k-5*late),-hand*4*k);
       add('head',6*late,-hand*12*k);
       if(!joined)add((hand>0?'left_':'right_')+'forearm',-12*late);
       return {kind:'release'};
     }
   }
 }
 if(battle.phase!=='command')return;
 const pair=frame?(frame[u.side]??=exchange(u.side,battle,now,frame)||false):exchange(u.side,battle,now);
 if(!pair||u!==pair.first&&u!==pair.second)return;
 const answer=u===pair.second,target=answer?pair.first:pair.second;
 const {take,syncAge,captain}=pair,t=answer?pair.reply:syncAge;
 if(t<=0||t>=1.58)return;
 const side=glance(u,target,yaw);
 const turn=beat(t,0,mech?.15:.24+.037*take,1.37),body=beat(t,.10,.43,1.58);
 const nod=beat(t,.32,.57,.96)*(answer?1:.48);
 const again=take===2||take===3?beat(t,.78,1.03,1.31):0;
 const tilt=take&1?-1:1;
 add('head',(captain?16:11)*nod-(answer?0:5)*turn+(answer?6:-3)*again,
   side*(31*turn-8*again),-4*side*body+tilt*3*turn);
 add('chest',(captain?6:2)*nod+2*again,10*side*body,2*side*body);
 return {kind:answer?'answer':'signal',peer:target.id,captain,take,age:t,syncAge};
}

// During a gear check, pause at the grip, listen, then return to the task.
// A passing footstep can replace the ordinary second check with a side glance.
export function maintenance(u,battle,now,yaw,gesture,add,joined,s){
 const {age:t,take,kind}=gesture;
 if(kind!=='check'&&kind!=='adjust')return;
 let source;
 for(const v of battle.troops||[]){
   if(!visible(v)||v.stepAt>now||!(v.stepAt>=now-t&&now-v.stepAt<.78))continue;
   const d=distance(u,v);
   if(d>.01&&d<=4&&(!source||v.stepAt>source.stepAt||
     v.stepAt===source.stepAt&&v.serial<source.serial))source=v;
 }
 const side=source?glance(u,source,yaw):((take&1)?1:-1);
 const listen=source?beat(now-source.stepAt,0,.16,.78)*beat(t,.12,.39,1.34):
   take===1||take===3?beat(t,.37,.72,1.08):0;
 const resume=beat(t,.78,1.17,1.65);
 add('head',-15*listen+7*resume,side*(29*listen-7*resume),-6*side*listen);
 add('chest',-3*listen+4*resume,6*side*listen,0);
 if(!joined){
   const free=s>0?'right_':'left_';
   add(free+'forearm',-11*listen-(take===2?21:11)*resume);
   add(free+'hand',-13*resume,9*s*resume);
 }
 return listen>0?(source?'footfall':'listen'):resume>0?'resume':undefined;
}
