// Touch presentation only. The roster is loaded by online.js after the original
// scripts, so resolve the attack fitting at strike time, including in previews.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

function coriumContact(source){
  const id=source?.id||source?.eliteId,fit=globalThis.CoriumChoreography?.[id];
  if(fit)return fit.melee===true||fit.delivery==='melee'||fit.range===1;
  return !!(id&&typeof unitById==='function'&&unitById(id)?.rng===1)||
    source?.attack_type==='근접'||source?.kind==='근접'||source?.rng===1||
    source?.role==='guard'||source?.role==='rush'||
    source?.melee===true||source?.strike?.melee===true;
}

function weaponCue(source,fallback,guard=false){
  const id=source?.id||source?.eliteId,fit=globalThis.CoriumChoreography?.[id];
  const contact=coriumContact(source);
  if(!id)return contact?(guard?'guardBlade':'slash'):guard?'guardShot':fallback;
  const type=fit?.weapon||(typeof EliteWeapons!=='undefined'&&EliteWeapons.type(id));
  const prefix=guard?'guard/':'weapon/';
  // An imported miniature may carry a firearm but use a different grip for
  // close combat. Never feed its old firearm cue to any of the three banks.
  if(contact){
    const material={shield:'shield',pole:'spear',fist:'fist',blade:'blade',hammer:'hammer',
      club:'baton',claw:'hook',tool:'baton',twin:'twin',hook:'hook',spear:'spear',baton:'baton'};
    return prefix+(material[type]||'blade');
  }
  if(!fit)return type?prefix+type:guard?'guardShot':fallback;
  const ranged={bow:'bow',staff:'vine',mount:'cannon',device:'field',heavy:'auto',dual:'pistol',rifle:'rifle'};
  return prefix+(fit.kind==='spell'?(fit.faction==='astra'?'vine':'field'):
    fit.kind==='aim'&&type==='rifle'?'scope':ranged[type]||'field');
}

export function guardWeapons(root){
  const writes=[];
  function patch(file,edit){
    const path=join(root,file),before=readFileSync(path,'utf8');
    let code=before;
    edit((anchor,replacement)=>{
      const reason=file+' / '+anchor.slice(0,64);
      if(code.includes(replacement)){
        assert.equal(code.split(replacement).length,2,'duplicate patch '+reason);
        assert(!code.replace(replacement,'').includes(anchor),'partial patch '+reason);
        return;
      }
      assert.equal(code.split(anchor).length,2,'missing or repeated anchor '+reason);
      code=code.replace(anchor,()=>replacement);
    });
    if(code!==before)writes.push([path,code]);
  }
  patch('territos/battle-v15.js',once=>{
    once(`function weaponCue(source,fallback,guard=false){
  const type=source.id&&typeof EliteWeapons!=='undefined'&&EliteWeapons.type(source.id);
  return type?(guard?'guard/':'weapon/')+type:guard?(fallback==='slash'?'guardBlade':'guardShot'):fallback;
}`,coriumContact.toString()+'\n'+weaponCue.toString());
    once("kind=source.attack_type || '사격';","kind=coriumContact(source)?'근접':'사격';");
    once("animateStrike(t,{...target},false,target);audio('rifle',t);",
         "animateStrike(t,{...target},false,target);audio(weaponCue(t,'rifle'),t);");
  });
  patch('territos/factions/actives.js',once=>{
    once("audio(phase==='cast'?'skill':delayed&&phase==='release'?'arming':s.sfx,t);",`{
        const sound=phase==='cast'?'skill':delayed&&phase==='release'?'arming':s.sfx;
        audio(s.owner&&(sound==='shot'||sound==='slash')?weaponCue(u,sound):sound,t);
      }`);
  });
  patch('beta-portal.js',once=>{
    once("const kind=u.attack_type||(r.melee?'근접':'사격');",
         "const kind=coriumContact(u)?'근접':'사격';");
    once("let kind='cin/'+c.id+'/'+c.phase;",`let kind='cin/'+c.id+'/'+c.phase;
      const owner=c.id?.slice(1),fit=globalThis.CoriumChoreography?.[owner];
      if(fit&&fit.skill===c.id)kind=fit.effect==='heal'?'shield':weaponCue({id:owner},'shot');`);
  });
  patch('territos/v17/skill-book.js',once=>{
    once('elite-motion|three-renderer|figures','elite-motion|three-renderer|stage-renderer|figures');
    once('(?:figures|world)','(?:figures|world|stage-view)');
    once('globalThis.CORIUM_SKILL_PREVIEW=true',
      'globalThis.CORIUM_SKILL_PREVIEW=true;for(const key of ["CoriumChoreography","CoriumAttackPose","CoriumSkillFX","CoriumCombatMotion"])globalThis[key]=parent[key];');
  });
  patch('territos/v17/stage-renderer.js',once=>{
    const start='function fx(i,e,current,time,shots,showcase,low){';
    once(start,start+`
    // The overlay owns strikes, receipts and named abilities. Hide their
    // legacy copies only in this pass. Preserve the original cue/actor objects
    // for motion, UI, network replay and non-roster powers.
    const authored=!showcase&&globalThis.CoriumSkillFX?.active===true;
    if(authored){
      shots=[];
      const owned=c=>!!c?.id&&globalThis.CoriumChoreography?.[c.id.slice(1)]?.skill===c.id;
      const filtered=current.skillCues?.some(owned);
      if(filtered||current.damageCues?.size)current={...current,damageCues:null,
        skillCues:filtered?current.skillCues.filter(c=>!owned(c)):current.skillCues};
    }`);
    once('const ranged=!strike?.melee;',
         'const ranged=!strike?.melee&&u.rng!==1&&role!==\'guard\'&&role!==\'rush\';');
    once('flash.visible=!still&&!!(weld||action&&ranged&&elapsed<.092||mining&&chipAge>=0&&chipAge<.092||hit>.74);',
         'flash.visible=!still&&!!(weld||mining&&chipAge>=0&&chipAge<.092||globalThis.CoriumSkillFX?.active!==true&&(action&&ranged&&elapsed<.092||hit>.74));');
    once('if(sh.eliteId){\n        // Withdrawn deployments',`if(coriumContact(sh)){
        const hit=sh.targetLane!=null?lanePoint(sh.tx,sh.ty,sh.targetLane):point(sh.tx,sh.ty,.40);
        pulse(i,hit,color,.22+t*.42,(1-t)*.84,true);
        continue;
      }
      if(sh.eliteId){
        // Withdrawn deployments`);
    // Legacy skill-art treats drains and missing glyphs as gun tracers.
    // Fall back to the contact arc if the overlay was not mounted.
    once('drawSkill(c,time-c.at,paint);',`const contact=/^P[UABM][0-9]{2}$/.test(c.id)&&coriumContact({id:c.id.slice(1)});
        const arc=contact&&(!c.glyph||['drain','burst','shot'].includes(c.glyph));
        drawSkill(arc?{...c,glyph:'slash'}:c,time-c.at,paint);`);
    once('if(!showcase&&!e.preview)globalThis.CoriumBattleArt?.field(',
         'if(!authored&&!showcase&&!e.preview)globalThis.CoriumBattleArt?.field(');
    once('if(age>=0&&age<1){pulse(i,p,0xffab70,.4+age*.8,1-age);',
         'if(!authored&&age>=0&&age<1){pulse(i,p,0xffab70,.4+age*.8,1-age);');
    once('i.readImpact.draw(i,paint,time);','if(!authored)i.readImpact.draw(i,paint,time);');
    once('globalThis.CoriumBattleArt?.weaponEdges(i.actorsByUnit,paint,time);',
         'if(!authored)globalThis.CoriumBattleArt?.weaponEdges(i.actorsByUnit,paint,time);');
    once('i.trails.cuts303.draw(current,time,paint);','if(!authored)i.trails.cuts303.draw(current,time,paint);');
  });
  // Assert every anchor before replacing any file in the staging directory.
  for(const [path,code] of writes)writeFileSync(path,code);
}
