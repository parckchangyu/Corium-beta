import {fitting,joinedArms} from './armament.js?rev=431ca4be311867aae1e890568d9f9f4ff105a4fb';

const clamp=t=>Math.max(0,Math.min(1,t));
const smooth=t=>clamp(t)**2*(3-2*clamp(t));
const settle=.18;
const twoHands=new Set(['rifle','heavy','pole','twin','dual','bow','hammer','staff']);

// The carrier of the cue is the caster. The destination, step stamp and
// displaced deployment belong to the recipient. An old recording without
// the deployment tag is safe to use only for an exact tile-to-tile match.
export function forcedFrame(u,p,now,battle){
 const at=u.stepAt,span=u.stepDuration,age=now-at;
 if(!u.id||u.live===false||u.hidden||u.curhp<=0||p.field===false||battle?.phase!=='action'||
    battle.winner!=null||u.entryAt>at||u.locomotion?.at===at||!Number.isFinite(at)||
    !Number.isFinite(span)||!(span>0&&age>=0&&age<span+settle))return;
 const cues=battle.skillCues;
 for(let i=(cues?.length||0)-1;i>=0;i--){
   const c=cues[i];
   if(c.at!==at||c.phase!=='release'||c.side===u.side||c.arrival?.x!==u.x||c.arrival?.y!==u.y)continue;
   const kind=c.id==='C04'?'push':c.id==='FB01'?'pull':null;
   if(!kind||c.effect!==kind)continue;
   // An interrupted stride can start between cells. Trust its deployment
   // and use the logical impulse, never the diagonal from that partial step.
   if(c.displaced===undefined?u.sx!==c.x||u.sy!==c.y:c.displaced===null||c.displaced!==u.deployment)continue;
   const dx=u.x-c.x,dz=u.y-c.y;
   if(Math.abs(dx)+Math.abs(dz)!==1)continue;
   const yaw=kind==='pull'?Math.atan2(dx,dz):Math.atan2(-dx,-dz);
   return {kind,at,age,span,travel:clamp(age/span),dx,dz,yaw};
 }
}

// The slide is already part of CombatArt.position. Put the effort into the
// skeleton, keeping the unit root, contact time and both grips unchanged.
export function layerForced(id,plan,u,p,now,battle,options={}){
 if(!p.field||options.reduced||options.terminal||options.showcase||p.relock||p.miss||
    plan.phase!=='idle'||plan.accent?.startsWith('command-'))return;
 const frame=p.forced??forcedFrame(u,p,now,battle);
 if(!frame)return;
 const {kind,at,age,span,dx,dz}=frame,pull=kind==='pull';
 const {family,hand}=fitting(id,0),metal=id[0]==='M';
 const heavy=family==='heavy'||family==='shield'||family==='hammer';
 // Rotate the lead even for a skill fired at the same tick in later rounds.
 const take=(Number(id.slice(1))*2+(u.deployment||0)+Math.round(at*20)+(battle.round||0)+id.charCodeAt(0))&3;
 const low=options.low||globalThis.CORIUM_VIEW?.quality==='low';
 const scale=(heavy?.83:id[0]==='B'?1.12:1)*(.91+.056*take);
 const t=age/span,end=1+settle/span;
 const beat=(a,b,c)=>smooth((t-a)/(b-a))*(1-smooth((t-b)/(c-b)));
 // A blow throws the shoulders back immediately. A hook first meets
 // resistance in the heels, then drags the chest past the supporting foot.
 const drive=beat(pull?.12:0,(pull?.56:.19)+.031*take,pull?1.24:.95);
 const resist=pull?beat(0,.16,.49):0;
 const brake=beat(.49,.96+(metal?0:.045),end);
 const drag=beat(.04,pull?.64:.43,1.18);
 const rebound=beat(.81,metal?1.10:1.21,end);
 const yaw=p.yaw??frame.yaw,s=Math.sin(yaw),c=Math.cos(yaw);
 const forward=dx*s+dz*c,side=dx*c-dz*s;
 const lead=Math.abs(side)>.45?Math.sign(side):(take&1?hand:-hand);
 const impulse=scale*((pull?24:29)*drive-13*resist-(metal?7:12)*rebound);
 const turn=lead*((pull?16:10)*drag-6*brake)+7*side*drive;
 const roll=-side*impulse+lead*(4*drag-3*brake);
 const pitch=forward*impulse+9*brake;
 const add=(joint,x,y=0,z=0)=>{
   const a=plan.offsets[joint]??=[0,0,0];
   a[0]+=x;a[1]+=y;a[2]+=z;
 };
 add('pelvis',pitch*.22,turn*.27,roll*.2);
 add('chest',pitch*.78,turn*.73,roll*.8);
 add('head',-.62*pitch+6*rebound,-.59*turn,-.68*roll);
 const shift=.038*drive-.045*drag+.046*brake-.027*rebound;
 plan.shift[0]+=side*shift+lead*.022*brake;
 plan.shift[1]+=forward*shift;
 // One trailing boot skids. The opposite knee takes the load before the
 // shoulders settle. The flex, shin and ankle angles cancel at the sole.
 for(const j of [-1,1]){
   const limb=j===1?'left_':'right_',front=j===lead;
   const bend=(front?8:14)*drag+(front?19:11)*brake+(front?4:12)*resist;
   const reach=(front?1:-1)*forward*(14*drag+5*brake);
   const spread=j*(4+5*Math.abs(side))*(drag+.45*brake);
   add(limb+'thigh',-bend-reach,-spread*.55,spread);
   add(limb+'shin',1.8*bend);
   add(limb+'foot',reach-.8*bend,0,-spread);
 }
 if(!low&&!joinedArms(id)&&!twoHands.has(family)){
   const free=hand===1?'right_':'left_';
   add(free+'upper_arm',forward*14*drag-12*brake,-hand*7*drive,-hand*(pull?16:23)*drag);
   add(free+'forearm',-14*resist-11*brake);
 }
 plan.blend=Math.min(.043,plan.blend);
 plan.forced={kind,take,lead,phase:t>=1?'settle':t>.72?'brace':t>.31?'slide':pull?'resist':'recoil'};
}
