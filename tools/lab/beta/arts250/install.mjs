import {stanceLoad,formationClose} from './poses.mjs';
import {tracerWake,extraBudget,brokenPlate,ultimatePan,laneMix} from './effects.mjs';

// Hook only the assembled Three player. The source clips, rules, HUD picking,
// simulations, account state and sound files have no release-specific forks.
export async function installArts250(read,write){
  const changes=new Map();
  function mount(file,edits){
    let src=read(file);
    for(const [before,after] of edits){
      const site=src.indexOf(before);
      if(site<0||site!==src.lastIndexOf(before))throw Error('arts250 '+file+' hook '+before.slice(0,67));
      src=src.replace(before,()=>String(after));
    }
    changes.set(file,src);
  }
  mount('assets/three/union-action-polish.js',[
    ['function weaponImpulse(',stanceLoad+'\nfunction weaponImpulse('],
    ['     shoulderMotion(id,plan,u,p,now,c,motion);',
     '     shoulderMotion(id,plan,u,p,now,c,motion);\n     if(!motion.skillId)stanceLoad(plan,u,p,now,battle);'],
    ['technique:plan.technique,approachLoad:', 'technique:plan.technique,stanceLoad:plan.stanceLoad,approachLoad:']
  ]);
  mount('assets/three/strike-art.js',[
    ['function salvoSpacing(',tracerWake+'\nfunction salvoSpacing('],
    ['   const path=f=>track(t*.88+(1-t*.88)*f);',
     '   const path=f=>track(t*.88+(1-t*.88)*f);\n   if(detailed&&!block&&sh.result!=="graze"){path.tracer=fit.kind;path.age=t}'],
    ['     const shape=Math.pow(Math.sin(f*Math.PI),.62)*(.54+.68*f);',
     '     const ridge=path.tracer?tracerWake(path.tracer,path.age,f):0;\n     const shape=Math.pow(Math.sin(f*Math.PI),.62)*(.54+.68*f)*(1+ridge);'],
    ['else color.setXYZW(idx,tint.r,tint.g,tint.b,alpha[k]*opacity);',
     'else color.setXYZW(idx,tint.r,tint.g,tint.b,Math.min(1,alpha[k]*opacity*(1+.27*ridge)));'],
    ['   begin(camera){\n     remaining=22;', '   begin(camera,secondary=22){\n     remaining=secondary;']
  ]);
  mount('territos/v17/three-renderer.js',[
    ['  function fx(i,e,current,time,shots,showcase,low){',
     extraBudget+'\n  function fx(i,e,current,time,shots,showcase,low){'],
    ['i.trails.begin(i.camera);','i.trails.begin(i.camera,extraBudget(i.pacing,globalThis.CORIUM_VIEW));'],
    ['function createFinaleCarriers(T){',brokenPlate+'\nfunction createFinaleCarriers(T){'],
    // Keep all damage/escape slots available to both sides. Armour is
    // structural detail, not an active danger or sinking effect.
    ['  let sceneryCount=0;', '  let sceneryCount=0,armourCount=0;'],
    ['    const hullCount=count;\n    ship=null;', `    const hullCount=count;
    if(enabled)for(let side=0;side<2;side++){
      const row=i.ships[side],hp=current.carrierHP?.[side];
      if(!row||!(hp>0&&hp<=max*.75))continue;
      if(!batch)mount(i.fx);
      ship=row.g;ship.updateWorldMatrix(true,false);
      const points=ship.userData.externalCarrier?sockets[row.faction]||legacy:legacy;
      brokenPlate(points,row.faction,side,tiers[side],hp/max,time,block,low||i.pacing?.step>0);
    }
    armourCount=count-hullCount;
    ship=null;`],
    ['sceneryCount=count-hullCount;', 'sceneryCount=count-hullCount-armourCount;'],
    ['count=sceneryCount=0;tiers.fill(0);', 'count=sceneryCount=armourCount=0;tiers.fill(0);'],
    ['count:count-sceneryCount,sceneryCount,tiers:tiers.slice()', 'count:count-sceneryCount-armourCount,armourCount,sceneryCount,tiers:tiers.slice()']
  ]);
  mount('territos/v16/world.js',[
    ['  function envFor(w,h,scene,number,showcase,cam,time=scene.elapsed||0) {',
      ultimatePan+'\n  function envFor(w,h,scene,number,showcase,cam,time=scene.elapsed||0) {'],
    ['    const ox=snap(center.x+(showcase?0:cam.dx)),oy=snap(center.y+(showcase?0:cam.dy));\n',''],
    ['    if(!showcase&&Number.isFinite(cam.orbit))rotation+=cam.orbit;',
     '    if(!showcase&&Number.isFinite(cam.orbit))rotation+=cam.orbit;\n    if(!showcase&&!reduced&&!sequence&&age>=1.2)ultimatePan(scene,time,center,rotation,scale,w,h);\n    const ox=snap(center.x+(showcase?0:cam.dx)),oy=snap(center.y+(showcase?0:cam.dy));']
  ]);
  mount('assets/three/final-pose.js',[
    ['export function outcomePose(',formationClose+'\nexport function outcomePose('],
    ['   arm(13*hold,16*hold,0);\n }\n}',
     '   arm(13*hold,16*hold,0);\n }\n if(!draw&&p.field)formationClose(f,u,p,battle,t,win,effort,add);\n}']
  ]);
  mount('territos/v17/sound.js',[
    ['  function spatial(position,rank=1){',laneMix+'\n  function spatial(position,rank=1){'],
    ['    lastSpatial={kind,...sp};',
     '    if(!override&&battle&&inMatch&&!globalThis.CORIUM_SKILL_PREVIEW)laneMix(active,at,sp,kind,rank);\n    lastSpatial={kind,...sp};']
  ]);
  for(const [file,src] of changes)write(file,src);
}
