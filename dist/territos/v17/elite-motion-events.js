// Pure presentation selector. All timestamps use the battle elapsed clock.
export const COMMON_CLIPS=Object.freeze(['idle','walk','attack','guard','hit','dodge','critical','heal','death','deploy','retreat','cast','skill']);
const elapsed=(now,at)=>Number.isFinite(at)?now-at:Infinity;
export function selectEliteMotion(u,p,now,battle,durations,{reduced=false,showcase=false,terminal=null}={}){
 const d=name=>durations[name]||0;
 const clip=(name,t)=>({name,time:Math.min(Math.max(0,t),Math.max(0,d(name)-.00001))});
 const active=(name,at)=>{const t=elapsed(now,at);return d(name)>0&&t>=0&&t<d(name)?clip(name,t):null};
 if(terminal)return clip(terminal.name,reduced?d(terminal.name):elapsed(now,terminal.at));
 if(reduced)return clip('idle',0);
 const cues=u.deployment==null?[]:(battle?.skillCues||[]).filter(c=>c.caster===u.deployment&&c.side===u.side&&c.at<=now);
 const release=cues.findLast(c=>c.phase==='release');
 const casting=(battle?.castQueue||[]).findLast(c=>c.unit===u&&c.at>=now);
 const cast=cues.findLast(c=>c.phase==='cast');
 const dodge=release?.effect==='evade'?active('dodge',release.at):null;
 if(dodge)return dodge;
 // Actual hit wins over an ordinary attack, but a confirmed critical/skill
 // must remain visible on the source during simultaneous exchanges.
 const critical=u.strike?.result==='predicted'&&(battle?.economy?.tactics?.predicted??1)>1?active('critical',u.strike.at):null;
 const skill=release&&release.effect!=='evade'?active('skill',release.at):null;
 if(critical||skill)return critical||skill;
 if(casting&&cast&&cast.id===casting.id){
   const span=Math.max(.001,casting.at-cast.at);
   return clip('cast',Math.max(0,elapsed(now,cast.at))/span*d('cast'));
 }
 const hit=active('hit',u.impact?.at),attack=active('attack',u.strike?.at);
 if(hit||attack)return hit||attack;
 const heal=active('heal',u.healedAt);if(heal)return heal;
 const deploy=!showcase&&!p.moving?active('deploy',u.entryAt):null;if(deploy)return deploy;
 if(p.moving)return clip('walk',now%d('walk'));
 if(!showcase&&battle?.phase==='action'&&u.commands?.[u.actionIndex]==='guard'){
   const age=Number.isFinite(u.actionAt)?Math.max(0,(battle.time??0)-u.actionAt):d('guard');
   return clip('guard',age);
 }
 return clip('idle',now%d('idle'));
}
