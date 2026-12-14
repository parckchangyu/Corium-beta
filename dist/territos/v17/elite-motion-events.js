import {hitSpan} from './impact-art.js';
// Pure presentation selector. All timestamps use the battle elapsed clock.
export const COMMON_CLIPS=Object.freeze(['idle','walk','attack','guard','hit','dodge','critical','heal','death','deploy','retreat','cast','skill']);
const elapsed=(now,at)=>Number.isFinite(at)?now-at:Infinity;
// Only the local player's plans are visible before action begins.
export function guarding(u,p,battle){
 if(p.moving||u.live===false)return false;
 if(battle?.phase==='command')return u.side===0&&u.order?.kind==='guard';
 return battle?.phase==='action'&&u.commands?.[u.actionIndex]==='guard';
}
export function selectEliteMotion(u,p,now,battle,durations,{reduced=false,showcase=false,terminal=null}={}){
 const d=name=>durations[name]||0;
 const clip=(name,t)=>({name,time:Math.min(Math.max(0,t),Math.max(0,d(name)-.00001))});
 const active=(name,at)=>{const t=elapsed(now,at);return d(name)>0&&t>=0&&t<d(name)?clip(name,t):null};
 if(terminal)return clip(terminal.name,reduced?d(terminal.name):elapsed(now,terminal.at));
 const watching=!showcase&&guarding(u,p,battle);
 if(reduced)return watching?clip('guard',d('guard')):clip('idle',0);
 const cues=battle?.skillCues||[];
 const visible=c=>!u.side||showcase||c.id!=='SB02'&&c.effect!=='trap';
 const release=cues.findLast(c=>visible(c)&&c.phase==='release'&&c.at<=now&&c.side===u.side&&
   (c.caster!=null?c.caster===u.deployment:showcase&&c.src?.x===u.x&&c.src?.y===u.y));
 const casting=battle?.castQueue?.findLast(c=>visible(c)&&c.unit===u&&c.at>=now);
 // The simulation stamps deployment IDs only on release. Casts carry a
 // source tile and a queue entry with the actual unit reference.
 const cast=casting&&cues.findLast(c=>c.phase==='cast'&&c.side===u.side&&c.at<=now&&c.id===casting.id&&
   (c.caster!=null?c.caster===u.deployment:c.src?.x===u.x&&c.src?.y===u.y));
 const tagged=(m,c)=>({...m,skillId:c.id,effect:c.effect,startedAt:c.at});
 if(cast&&(!release||cast.at>release.at)){
   const span=Math.max(.001,casting.at-cast.at);
   return tagged(clip('cast',elapsed(now,cast.at)/span*d('cast')),cast);
 }
 const dodge=release?.effect==='evade'?active('dodge',release.at):null;
 if(dodge)return tagged(dodge,release);
 const critical=u.strike?.result==='predicted'&&(battle?.economy?.tactics?.predicted??1)>1?active('critical',u.strike.at):null;
 const skill=release&&release.effect!=='evade'?active('skill',release.at):null;
 if(skill&&(!critical||release.at>=u.strike.at))return tagged(skill,release);
 if(critical)return critical;
 const ageHit=elapsed(now,u.impact?.at),span=u.impact?.result?hitSpan(u.impact):d('hit');
 const hit=d('hit')>0&&ageHit>=0&&ageHit<span?clip('hit',d('hit')*ageHit/span):null;
 const attack=active('attack',u.strike?.at);
 // Overlay recoil during an exchange without swallowing the next strike.
 if(attack&&u.impact?.result&&(u.strike.at>=u.impact.at||
    !p.moving&&(now-u.strike.at<.105||u.strike.finishing)))return attack;
 // Recoil is still layered on the torso during a visible preparation.
 if(hit&&u.impact?.result&&!p.moving&&u.windup&&elapsed(now,u.windup.at)>=0&&
    now-u.windup.at<u.windup.duration)return clip('idle',0);
 // Preserve the current footfall when a moving unit takes contact.
 if(hit&&u.impact?.result&&p.moving&&d('walk'))return clip('walk',now%d('walk'));
 if(hit||attack)return hit||attack;
 const heal=active('heal',u.healedAt);if(heal)return heal;
 if(!showcase&&!p.moving&&u.stepAt==null){
   const age=elapsed(now,u.entryAt);
   // Secondary compression, hinges and recovery use the same battle clock.
   // An order, strike or hit always takes precedence over the entrance.
   const duration=u.id?.[0]==='M'?1.19:u.id?.[0]==='U'?1.14:d('deploy');
   if(d('deploy')&&age>=0&&age<duration&&(!watching||age<.58))return clip('deploy',age);
 }
 if(p.moving)return clip('walk',now%d('walk'));
 if(watching){
   const age=Number.isFinite(u.actionAt)?Math.max(0,(battle.time??0)-u.actionAt):d('guard');
   return clip('guard',age);
 }
 return clip('idle',now%d('idle'));
}
