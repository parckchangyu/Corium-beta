import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';

// No retained wound state. A pause, replay seek, replacement foreman or
// restored delivery must produce the pose for the sampled health and time.
function crewStrain302(u,time){
  if(!(u.hp>0&&u.hp<u.maxhp&&Number.isFinite(u.maxhp)))return 0;
  const loss=1-u.hp/u.maxhp;
  const amount=loss*(.35+.65*loss*(3-2*loss));
  // Ease from the last authored pose, even when scrubbing in reverse.
  // No previous-frame state or dependence on the rendering frame rate.
  const hit=u.impact,strike=u.foreman?null:u.strike;
  let release=(u.crewSpawnAt??-Infinity)+.75;
  if(Number.isFinite(hit?.at)&&hit.at<=time)release=Math.max(release,hit.at+(hit.result?hitSpan(hit):.24));
  if(Number.isFinite(strike?.at)&&strike.at<=time){
    const span=Number.isFinite(strike.duration)&&strike.duration>0?strike.duration:.19;
    release=Math.max(release,strike.at+span);
  }
  if(Number.isFinite(u.healedAt)&&u.healedAt<=time)release=Math.max(release,u.healedAt+.8);
  const handoff=u.carry?u.loadedAt:u.unloadedAt;
  if(Number.isFinite(handoff)&&handoff<=time)release=Math.max(release,handoff+(u.carry?.44:.90));
  return amount*easeCrew((time-release)/.18);
}

// The sampler restores every joint from crewBase before the next frame.
// Transfer, impact, mining and heal clips keep their original joint tracks.
function braceCrew302(row,rig,u,cycle,moving,amount,height,depth){
  const {chest,head,legs}=rig;
  const side=((u.serial||0)+(u.side||0))%2?1:-1;
  const support=moving?.5+.5*side*Math.cos(2*Math.PI*cycle):.5;
  const pitch=amount*(u.carry?.157:.219)*(.86+.29*support);
  const bank=-side*amount*(.092+.079*support);
  chest.rotation.x+=pitch;
  chest.rotation.z+=bank;
  head.rotation.x+=amount*(moving?.049:.099);
  head.rotation.z-=bank*.62;
  if(u.carry&&!moving){
    // Moving cargo uses the normal full socket solve below. At rest only
    // transfer the extra lean, leaving the fitted idle placement intact.
    const point=row.cargo.position,h=height-.64,c=Math.cos(pitch),s=Math.sin(pitch);
    const vertical=h*Math.cos(bank);
    point.z+=vertical*s+depth*(c-1);
    point.y+=vertical*c-h-depth*s;
    point.x-=h*Math.sin(bank);
  }
  // The low shoulder trails. The other arm draws in to brace the body.
  for(const leg of legs){
    const weak=leg.sign===side,arm=leg.arm.rotation;
    arm.x-=amount*((weak?.65:.47)*arm.x+pitch*.6+(weak?0:.19));
    arm.z-=bank*.72;
    leg.elbow.rotation.x-=amount*(weak?.058:.42);
  }
}

// The crown socket and ore are children of the shuttle. Bank around the
// existing body pivot, leaving its board point, shadows and travel intact.
function listSquire302(body,s,u,time,amount){
  const damaged=((u.serial||0)+(u.side||0))&1;
  const side=damaged?1:-1;
  const oscillation=globalThis.CORIUM_VIEW?.quality==='low'?0:
    Math.sin(time*10.7+(u.serial||0)*1.91)*amount;
  const dip=amount*(.205+.028*oscillation);
  body.rotation.z-=side*dip;
  body.rotation.x+=amount*.068;
  body.position.y-=amount*(.031+.006*oscillation);
  s.wings[damaged].rotation.z-=side*amount*(.115+.046*oscillation);
  s.wings[1-damaged].rotation.x-=amount*.135;
}

function replaceOnce(src,needle,replacement){
  if(src.split(needle).length!==2)throw Error('Trooper injury anchor: '+needle);
  return src.replace(needle,()=>replacement);
}

export async function installCrew302(root){
  const crew=join(root,'assets/three/crew-motion.js');
  const royal=join(root,'assets/three/monarch-squire.js');
  let [a,b]=await Promise.all([readFile(crew,'utf8'),readFile(royal,'utf8')]);
  if(a.includes('function crewStrain302(')||b.includes('function listSquire302('))throw Error('Trooper injuries already mounted');
  a=replaceOnce(a,'export function poseCrew(',`export ${crewStrain302}

${braceCrew302}

export function poseCrew(`);
  a=replaceOnce(a,'profile,healing,serial,relief){','profile,healing,serial,relief,strain,side){');
  // Compress into the affected leg *before* solving each knee. Both sole
  // targets, the relief probes and the three-step travel phase stay fixed.
  a=replaceOnce(a,'const pelvis=.442-.022*drive*drive-(heavy?.007:loaded?.004:0);',
    `const injuredSide=(serial+side)%2?1:-1;
 const settle=strain*(.017+.011*injuredSide*weight);
 const pelvis=.442-.022*drive*drive-(heavy?.007:loaded?.004:0)-settle;`);
  a=replaceOnce(a,' const load=transferBeat(u,time,reduced,terminal);\n','');
  a=replaceOnce(a,' const reset=resetBeat(u,time,reduced,terminal);\n','');
  a=replaceOnce(a,' if(stride)walkCrew(row,rig,cycle,loaded,heavy,profile,state===\'heal\',u.serial||0,p.moving?p.footRelief:null);',
    ` const load=transferBeat(u,time,reduced,terminal);
 const reset=resetBeat(u,time,reduced,terminal);
 const strain=rig&&!working&&!reaction&&!contact&&!load&&!reset?crewStrain302(u,time):0;
 if(stride)walkCrew(row,rig,cycle,loaded,heavy,profile,state==='heal',u.serial||0,p.moving?p.footRelief:null,strain,u.side||0);`);
  a=replaceOnce(a,' if(stride&&loaded){',
    ` if(strain)braceCrew302(row,rig,u,cycle,stride,strain,height,depth);
 if(stride&&loaded){`);
  b=replaceOnce(b,'import {transferBeat,resetBeat,heavyLoad}', 'import {transferBeat,resetBeat,heavyLoad,crewStrain302}');
  b=replaceOnce(b,'export function poseSquire(',`${listSquire302}

export function poseSquire(`);
  b=replaceOnce(b,'  info.motion=motion;info.mineVariant=mining?i:null;',
    `  if(!reduced&&!exit&&!reacting&&!contact&&!mining&&!transfer&&!reset){
    const strain=crewStrain302(u,time);
    if(strain)listSquire302(body,s,u,time,strain);
  }
  info.motion=motion;info.mineVariant=mining?i:null;`);
  await Promise.all([writeFile(crew,a),writeFile(royal,b)]);
}
