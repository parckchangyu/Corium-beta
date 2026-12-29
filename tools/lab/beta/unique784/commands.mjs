import {readFile} from 'node:fs/promises';

export async function installCommands(patch,one){
  const source=await readFile(new URL('pursuit.js',import.meta.url),'utf8');
  const abilities=s=>one(s,'const requested=id||u.skillId;',`const requested=id||u.skillId;
    // C09 is the existing movement resolver and animation key, not a roster skill.
    if(requested==='C09'&&u.actionCommands?.includes('evade'))return SeasonActives.configured(skills.get('C09'));`);
  const actives=s=>one(s,"state.phase==='action'&&u.activeSkills.includes('C09')&&!CoriumEnergy.stunned(u)",
    "state.phase==='action'&&u.actionCommands?.includes('evade')&&!CoriumEnergy.stunned(u)");
  await patch('territos/factions/actives.js',actives);
  await patch('territos/factions/abilities.js',s=>one(abilities(s),
    "if(state?.matchMode==='friend')return !side&&(FieldAbilities.isAutomatic(id)",
    "if(state?.matchMode==='friend'&&id==='C09')return !side&&state.phase==='action'&&status(u,id).name==='READY'&&FriendField.order(u,'evade');\n    if(state?.matchMode==='friend')return !side&&(FieldAbilities.isAutomatic(id)"));
  for(const file of ['campaign-study.js','territos/battle-v15.js'])await patch(file,s=>{
    const client=file==='territos/battle-v15.js';
    if(!client)s=actives(abilities(s));
    const logic=client?one(source,'if(!canPursue786(u))return false;',`if(!canPursue786(u))return false;
  if(state.matchMode==='friend')return !u.side&&FriendField.order(u,'pursue');`):source;
    s=one(s,"activeSkills:['C09',chosen].filter(Boolean)","activeSkills:[chosen].filter(Boolean),actionCommands:['evade','pursue']");
    s=one(s,'originalId:occupant?.id||null,originalDeployment:occupant?.deployment,',
      'originalId:occupant?.id||null,originalDeployment:occupant?.deployment,originalSerial:occupant?.serial,');
    s=one(s,'function cancelFreeAim305(u){',logic+'\nfunction cancelFreeAim305(u){\n  u.chase786=null;');
    s=one(s,'cp.autoShotsLeft=attackCount(cp);','cp.lastFoe786=cp.chase786=null;\n      cp.autoShotsLeft=attackCount(cp);');
    s=one(s,'cp.suppressionActive=cp.suppressedRound===state.round?', 'cp.lastFoe786=cp.chase786=null;cp.suppressionActive=cp.suppressedRound===state.round?');
    s=one(s,'    normalImpact(cp,target,power,hits,{result,aim:to,',`    if(CoriumEnergy.enabled())cp.lastFoe786=foeRef786(target);
    normalImpact(cp,target,power,hits,{result,aim:to,`);
    s=one(s,'function freeTarget305(u,origin,range){',`function freeTarget305(u,origin,range){
  if(u.chase786)return chaseAim786(u,origin,range);`);
    s=one(s,'function freeStep305(u,occupied,range){\n  const policy=doctrine400(state,u);',`function freeStep305(u,occupied,range){
  // Initial approach stays autonomous. Following an escaping opponent
  // after contact requires an explicit command, even in press formation.
  if(!u.chase786&&resolveFoe786(u,u.lastFoe786))return null;
  const policy=u.chase786?null:doctrine400(state,u);`);
    s=one(s,'  if(!freeReady305(u))return;',`  if(!freeReady305(u))return;
  if(u.chase786&&!resolveFoe786(u,u.chase786)){
    u.chase786=u.order=u.windup=null;
    u.motion.freeAimCancelled=true;
  }`);
    if(client)s=one(s,'    m.didEngage=true;\n    u.pursuitAim=u.windup=null;',`    m.didEngage=true;
    if(u.chase786&&v.id)BattleRead.reacquire(u,u.order,v);
    u.pursuitAim=u.windup=null;`);
    return s;
  });
}
