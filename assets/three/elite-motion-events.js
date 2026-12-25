import {hitSpan} from './impact-art.js?rev=1a67cd60964dfbe19b010c3b4d1667865fd8ead8';
import {afterStrikeStep} from './battle-life.js?rev=1a67cd60964dfbe19b010c3b4d1667865fd8ead8';
import {forcedFrame} from './forced-motion.js?rev=1a67cd60964dfbe19b010c3b4d1667865fd8ead8';
// Pure presentation selector. All timestamps use the battle elapsed clock.
export const COMMON_CLIPS=Object.freeze(['idle','walk','attack','guard','hit','dodge','critical','heal','death','deploy','retreat','cast','skill']);
const elapsed=(now,at)=>Number.isFinite(at)?now-at:Infinity;
// A fractional windup can end between 50 ms battle steps. Wait at most
// one step for the simulation to clear the cue or stamp the next strike.
export function preparing(u,now){
 const w=u.windup,age=elapsed(now,w?.at);
 return age>=0&&age<(w?.duration??.18)+.05&&!(u.strike?.at>=w.at&&u.strike.at<=now);
}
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
 // The GLB contains one right/left pair. Skills and ordinary walking
 // must sample the same tile travel, including acceleration and braking.
 const walk=()=>{
   const duration=d('walk');
   if(!Number.isFinite(u.stepAt))return clip('walk',now%duration);
   const chain=u.locomotion?.at===u.stepAt?u.locomotion:null;
   const travel=p.travel??p.progress??(now-u.stepAt)/(u.stepDuration||duration);
   return {...clip('walk',travel*duration),stride:chain?.index??0};
 };
 const tagged=(m,c)=>{
   const skill={...m,skillId:c.id,effect:c.effect,startedAt:c.at};
   // Only an actual route owns the feet. Evades and forced displacements
   // use the dedicated pose even though their position is interpolated.
   if(!showcase&&m.name!=='dodge'&&p.moving&&d('walk')&&u.locomotion&&u.locomotion.at===u.stepAt)skill.walk=walk();
   return skill;
 };
 if(cast&&(!release||cast.at>release.at)){
   const span=Math.max(.001,casting.at-cast.at);
   return tagged(clip('cast',elapsed(now,cast.at)/span*d('cast')),cast);
 }
 const dodge=release?.effect==='evade'?active('dodge',release.at):null;
 if(dodge){
   // Keep the evasive push-off. A new strike may take over as the foot
   // lands (the final ease ramp of CombatArt.position). Clip-only previews
   // have no tile progress, so use the recovery half of the pose.
   const landing=u.stepAt===release.at&&Number.isFinite(p.travel)
     ?p.travel>=.95:dodge.time>=d('dodge')*.5;
   if(!landing||!(u.strike?.at>release.at&&u.strike.at<=now))return tagged(dodge,release);
 }
 const departed=afterStrikeStep(u,now);
 const critical=!departed&&u.strike?.result==='predicted'&&(battle?.economy?.tactics?.predicted??1)>1?active('critical',u.strike.at):null;
 const skill=release&&release.effect!=='evade'?active('skill',release.at):null;
 const attack=departed?null:active('attack',u.strike?.at);
 const newer=(critical||Number.isInteger(u.strike?.beat))&&u.strike.at<=now&&u.strike.at>release?.at;
 if(skill&&!newer)return tagged(skill,release);
 if(critical)return critical;
 const ageHit=elapsed(now,u.impact?.at),span=u.impact?.result?hitSpan(u.impact):d('hit');
 const hit=d('hit')>0&&ageHit>=0&&ageHit<span?clip('hit',d('hit')*ageHit/span):null;
 // An overlapping hit can bend the upper body without recycling the feet.
 // Do not leave a strike active once its own recovery clip has ended.
 if(attack&&u.impact?.result){
   const overlap=u.impact.at-u.strike.at;
   const recovery=Math.max(.2,u.strike.duration||.30)*1.22;
   if(overlap<=0||!p.moving&&(overlap<recovery||u.strike.finishing))return attack;
 }
 // Recoil is still layered on the torso during a visible preparation.
 if(hit&&u.impact?.result&&!p.moving&&preparing(u,now))return clip('idle',0);
 // A resolved impact can overlay the moving torso. The feet keep walking.
 if(!(hit&&u.impact?.result&&p.moving&&d('walk'))){
   if(hit||attack)return hit||attack;
   // Recovery can span a whole step (including the last plant). Do not
   // start a full-body gesture halfway through its tail on arrival.
   if(!watching&&!p.moving&&!preparing(u,now)&&Number.isFinite(u.healedAt)){
     const crossedStep=u.locomotion?.at===u.stepAt&&Number.isFinite(u.stepAt)&&
       u.healedAt<u.stepAt+u.stepDuration;
     if(!crossedStep){
       const heal=active('heal',u.healedAt);if(heal)return heal;
     }
   }
 }
 if(p.moving&&d('walk')){
   // Keep the neutral stance under the forced slide. No recycled stride
   // or fake heel strikes, even when the target is simultaneously hit.
   if(!showcase&&(p.forced??forcedFrame(u,p,now,battle)))return clip('idle',0);
   return walk();
 }
 if(!showcase&&!p.moving&&u.stepAt==null){
   const age=elapsed(now,u.entryAt);
   // Secondary compression, hinges and recovery use the same battle clock.
   // An order, strike or hit always takes precedence over the entrance.
   const duration=u.id?.[0]==='M'?1.19:u.id?.[0]==='U'?1.14:d('deploy');
   if(d('deploy')&&age>=0&&age<duration&&(!watching||age<.58))return clip('deploy',age);
 }
 if(watching){
   const age=Number.isFinite(u.actionAt)?Math.max(0,(battle.time??0)-u.actionAt):d('guard');
   return clip('guard',age);
 }
 return clip('idle',now%d('idle'));
}
