import {breeze} from './battle-life.js?rev=c1d7d71c593522d032b95cc6eddad14511a51271';
import {characterFor} from './elite-character.js?rev=c1d7d71c593522d032b95cc6eddad14511a51271';

const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const beat=(t,a,b,c)=>smooth((t-a)/(b-a))*(1-smooth((t-b)/(c-b)));
// Same visible windows as region-art.events. A falling rock lands at .32.
const span={fall:.32+.58,break:.58,bloom:.87,ebb:.87,pulse:.64};

// Only look at the public flash, never a forecast or a future destination.
// For a simultaneous shower, keep one stable bearing through the whole beat.
function nearby(env,u,x,y,now){
 if(env.kind==='none')return;
 let best;
 for(const c of env.cues||[]){
   const age=now-c.at,life=span[c.type];
   if(!(age>=0&&age<life)||u.entryAt>c.at||u.deployedAt>c.at||u.stepAt>c.at&&u.stepAt<=now||
      u.impact?.at>=c.at&&u.impact.at<=now)continue;
   const half=c.type==='pulse'?((c.size??1)-1)/2:0;
   const dx=c.x+half-x,dz=c.y+half-y,d=Math.hypot(dx,dz);
   if(!(d<3))continue;
   const cell=c.y*10+c.x;
   if(best&&(age>best.age||age===best.age&&(d>best.d||d===best.d&&cell>=best.cell)))continue;
   best={kind:c.type,age,life,dx,dz,d,cell};
 }
 return best;
}

// Local degrees on just the head and chest, including fused and two-hand rigs.
// Sampling both beats from match time also works on the first frame after a seek.
export function fieldAlert(id,u,p,now,battle,add,tracking=false){
 const env=battle?.environment,part=characterFor(id);
 if(!env||!part||battle.winner!=null||battle.phase!=='command'&&battle.phase!=='action'||
    u.live===false||u.hidden||u.curhp<=0||u.entryAt>now||u.deployedAt>now||
    p.moving||p.lookAhead||p.miss||p.field===false)return;
 const x=p.x??u.x,y=p.y??u.y,yaw=p.yaw??0;
 if(!Number.isFinite(now)||!Number.isFinite(yaw)||!(x>=0&&x<=(battle.boardSize??8)-1&&y>=0&&y<=(battle.boardSize??8)-1))return;
 const cos=Math.cos(yaw),sin=Math.sin(yaw),house=id[0];
 const lag=.014*part.period,force=1.18-.07*part.period;
 const cue=nearby(env,u,x,y,now);
 let turn=0,follow=0,nod=0,brace=0,weight=0;
 if(cue){
   const {kind,age,life,dx,dz,d}=cue,delay=lag+.018*d;
   const side=(dx*cos-dz*sin)/Math.max(.5,d);
   const t=(age-delay)/(life-delay),gain=force*smooth((3-d)/1.85);
   const look=gain*beat(t,0,house==='M'?.15:.27,.86);
   const body=gain*beat(t,.12,house==='B'?.31:.48,1);
   turn=look*side;follow=body*side;
   if(kind==='fall'){
     // Eyes follow the falling stone. Only the landing tucks the chin.
     brace=gain*beat(age,.32,.44,life);
     nod=-9*gain*beat(age,delay,.22,.38)+7*brace;
   }else if(kind==='bloom'||kind==='ebb'){
     // Follow the luminous arc up from the old vein and down to the new one.
     nod=kind==='ebb'?5*look-8*body:-6*look+8*body;
     brace=-.32*body;
   }else{
     nod=(kind==='pulse'?8:5)*look;
     brace=body;
   }
   weight=Math.max(look,body,brace);
 }

 // The same front that bends the grass and hem reaches each miniature at
 // its own world position. Let a nearby flash smoothly take over the gaze.
 if(tracking&&!weight)return;
 const mid=((battle.boardSize??8)-1)/2,wind=breeze(Math.max(0,now-lag),x-mid,y-mid);
 const gust=force*smooth((wind.power-.73)/.22)*(1-smooth(2*weight));
 if(!weight&&!gust)return;
 const cross=(wind.z*sin-wind.x*cos)/wind.power;
 const front=-(wind.x*sin+wind.z*cos)/wind.power;
 turn+=cross*gust*.52;follow+=cross*gust;
 nod+=gust*(2+3*front);brace+=gust*front*.63;
 if(house==='U'){
   // Chin behind the windward shoulder, then square up.
   add('head',nod,16*turn-4*follow,-2*turn);
   add('chest',4*brace,5*follow,-3*follow);
 }else if(house==='B'){
   // Take the load on one shoulder and roll the neck back.
   add('chest',6*brace,7*follow,-6*follow);
   add('head',nod-3*brace,12*turn,6*follow-3*turn);
 }else if(house==='A'){
   // Tip an ear toward the sound. The trunk yields with the gust.
   add('head',nod-5*gust,13*turn+3*follow,-7*turn);
   add('chest',2*brace,3*follow,4*follow);
 }else{
   // Short, level scan and a smaller second correction.
   add('head',.65*nod,15*turn-6*follow);
   add('chest',2*brace,4*follow);
 }
 return {kind:weight?cue.kind:'gust',strength:Math.max(weight,gust)};
}
