import {installEnergyTraining} from './training.mjs';
import {readFile} from 'node:fs/promises';
import {autonomy} from './autonomy.mjs';
import {installEnergyRoster} from './roster.mjs';
import {installEnergyUI} from './ui.mjs';
const local=name=>readFile(new URL(name,import.meta.url),'utf8');
export function edit(text,from,to){
  if(text.split(from).length!==2)throw Error('Energy adapter anchor '+from.slice(0,112)+' × '+(text.split(from).length-1));
  return text.replace(from,()=>to);
}
function skills(src){
  const put=(a,b)=>src=edit(src,a,b);
  function after(a,b){put(a,a+'\n    '+b)}
  after('function status(u,id,planning=false){',`if(CoriumEnergy.enabled()){
      if(CoriumEnergy.stunned(u))return {name:'PHASE LOCKED'};
      if(id!=='C09'){
        if(planning||id!==CoriumEnergy.skill(u))return {name:'PHASE LOCKED'};
        if(CoriumEnergy.value(u)<100)return {name:'CHARGING',progress:CoriumEnergy.value(u)/100};
      }
    }`);
  for(const name of ['playerSkill','request','orderSkill']){
    after('function '+name+'(side,u,target,id){',`if(CoriumEnergy.enabled()&&id!=='C09')return false;`);
  }
  after('function release(side,unit,target,s,hits){','const departure=tilePosition(unit);');
  const cooldown='state.cooldowns[key(unit)+\'/\'+s.id]={round:state.round+s.cooldownRounds,start:phaseClock()};';
  put(cooldown,`if(CoriumEnergy.enabled())CoriumEnergy.released(unit,s,target,departure);
    if(!CoriumEnergy.enabled()||s.id==='C09')`+cooldown);
  put('if(round!==state.round||!valid(side,unit,target,id)){',`if(round!==state.round||!valid(side,unit,target,id)||
         CoriumEnergy.enabled()&&!CoriumEnergy.allowed(unit,skillFor(unit,id),target)){`);
  return src;
}
function actives(src){
  const put=(a,b)=>src=edit(src,a,b);
  put('function evade(u,t,cue){','function evade(u,t,cue){\n    if(CoriumEnergy.enabled())cancelFreeAim305(u);');
  put('return {entries,chainHint,chainTarget,defaults,configured,','return {entries,chainHint,chainTarget,score,defaults,configured,');
  put("else if(t.side!==u.side)deal(u,t,s.effect==='bell'&&!dist(t,z)?{...s,power:s.power*1.5}:s,hits,z);",
    `else if(t.side!==u.side){
        const before=hits.length;
        deal(u,t,s.effect==='bell'&&!dist(t,z)?{...s,power:s.power*1.5}:s,hits,z);
        if(hits.length>before)CoriumEnergy.stun(t,s,z);
      }`);
  put("power:s.power*(current(t,'mark')?1.5:1)","power:s.power*(current(t,'mark')||CoriumEnergy.stunned(t)?1.5:1)");
  // The AI may still elect to dodge. Humans never surrender their dodge or their captain.
  put("if(reactToFollowUp(u,enemies)||reactToOpening(u,enemies))continue;",`if(CoriumEnergy.enabled()){
        if(state.phase==='action'&&u.activeSkills.includes('C09')&&!CoriumEnergy.stunned(u))react(u,enemies);
        continue;
      }
      if(reactToFollowUp(u,enemies)||reactToOpening(u,enemies))continue;`);
  return src;
}
function battle(src,energy,worker){
  const put=(a,b)=>src=edit(src,a,b);
  const after=(a,b)=>put(a,a+'\n  '+b);
  src=autonomy(src);
  if(worker)src=src.replaceAll('globalThis.CoriumEnergy?.','CoriumEnergy?.').replaceAll('globalThis.CoriumEnergy.','CoriumEnergy.');
  put('const CFG={openingCorium:200,command:50,action:15,actionSafety:60,',energy+'\n'+
    (worker?'':'globalThis.CoriumEnergy=CoriumEnergy;\n')+'const CFG={openingCorium:200,command:30,action:30,actionSafety:60,');
  after("state.matchMode=scenario.mode??'campaign';",`// Empty skillSides explicitly disables autonomous skills for isolated
  // demonstration boards. The room authority has two human seats.
  state.energyCombat=scenario.energyCombat??(state.matchMode==='friend'||
    state.matchMode!=='tutorial'&&scenario.skillSides?.length!==0);`);
  put('function makeCaptain(id,side,x,y){let u=statsFor(id,side);return {...u,side,x,y,',`function makeCaptain(id,side,x,y){let u=statsFor(id,side);
  if(CoriumEnergy.enabled()){
    const chosen=CoriumEnergy.skill(u);
    u={...u,energy:20,activeSkills:['C09',chosen].filter(Boolean),skillId:chosen};
  }
  return {...u,side,x,y,`);
  after('function recordCommand(cp,key){',`if(CoriumEnergy.enabled()&&state.phase==='command'&&['move','attack','guard'].includes(key)){
    // Validate the next order before committing. A bad target never erases the old one.
    if(key!=='move'){cp.route=[];cp.holdOrdered=false}
    if(key!=='attack'){cp.order=null;cp.pursuitAim=null;cp.pursuitMark=null}
    cp.commands=(cp.commands||[]).filter(k=>k===key||key==='move'&&k==='withdraw');
    cp.skillTargets={};
  }`);
  after('function plannedOrigin(cp,key){',`if(CoriumEnergy.enabled()&&state.phase==='command'&&key!=='withdraw')return cp;`);
  after("cp.route=chosen.path;if(cp.route.length)recordCommand(cp,'move');",
    "if(CoriumEnergy.enabled()&&cp.route.length)return;");
  after('cp.walkIndex=0;cp.shotsFired=0;cp.windup=null;cp.missReason=null;cp.attackClosed=false;',`  if(CoriumEnergy.enabled()){
      cp.autoShotsLeft=attackCount(cp);
      cp.tileNextAt=0;cp.predictionExpired=false;
      cp.pursuitMark=null;cp.pursuitAim=null;
      cp.energyNext=state.elapsed;
    }`);
  after('state.actionDeadline=Math.max(CFG.actionSafety,state.actionBudget+5);state.left=state.actionBudget;',
    'if(CoriumEnergy.enabled())state.actionBudget=state.actionMinimum=state.actionDeadline=state.left=CFG.action;');
  after('function eliteActionsPending(){','if(CoriumEnergy.enabled())return state.time+1e-8<CFG.action;');
  after('function followAfterSkill(u){','if(CoriumEnergy.enabled()&&!u.order?.autoAdvance)return;');
  put('const occupant=foeAt(cp,to);\n  const old=',`const occupant=foeAt(cp,to);
  if(CoriumEnergy.enabled()&&!order.autoAdvance){
    if(!basicAttackInRange(cp,to,range)||!basicAttackSight(cp,to))return {result:'blocked'};
    if(!occupant)return {result:'miss'};
    return {result:order.occupied||!occupant.id?'hit':'predicted',target:occupant};
  }
  const old=`);
  after('function advanceQueuedCommand(cp,hits,movers,deferredAttacks){',`if(CoriumEnergy.enabled()){
    if(CoriumEnergy.stunned(cp))return;
    if(currentCommand(cp)==='attack'&&!cp.order?.autoAdvance){tileFire305(cp,hits);return}
  }`);
  // Acquire from the settled board at action entry. Revalidate on every
  // scheduled shot, with damage still resolved in the usual initiative batch.
  after('cp.guardFocus=null;cp.nextGuardAt=null;cp.intercepts=0;',
    '  if(CoriumEnergy.enabled())cp.guardFocus=findGuardTarget(cp);');
  put('const eligible=u=>u&&u.side!==cp.side&&targetAlive(u)&&attackDistance(cp,u)>=1',
      'const eligible=u=>u&&u.side!==cp.side&&targetAlive(u)&&!baseImmune(u)&&attackDistance(cp,u)>=1');
  put("if(!cp.live||cp.order?.kind!=='guard'||", "if(!cp.live||CoriumEnergy.enabled()&&(CoriumEnergy.stunned(cp)||cp.autoShotsLeft<=0)||cp.order?.kind!=='guard'||");
  put('cp.intercepts++;cp.nextGuardAt=firedAt+volleyWindow/volleys;',
    'cp.intercepts++;if(CoriumEnergy.enabled())cp.autoShotsLeft--;cp.nextGuardAt=firedAt+(CoriumEnergy.enabled()?CFG.action:volleyWindow)/volleys;');
  put('if(lost>0&&!hit.steelwing){RolePassives.confirmed(hit,actual);', 'if(lost>0&&!hit.steelwing){CoriumEnergy.contact(hit,actual);RolePassives.confirmed(hit,actual);');
  put('const movers=[...pendingMoves].filter(cp=>cp.live&&','const movers=[...pendingMoves].filter(cp=>cp.live&&!CoriumEnergy.stunned(cp)&&');
  put("!SeasonActives.current(u,'bind')&&state.elapsed+1e-8>=u.nextMoveAt);","!CoriumEnergy.stunned(u)&&!SeasonActives.current(u,'bind')&&state.elapsed+1e-8>=u.nextMoveAt);");
  put('SeasonActives.ai();battleTick(dt);','SeasonActives.ai();if(CoriumEnergy.enabled())CoriumEnergy.step(dt);battleTick(dt);');
  // A last-second captain order lands on this action's last tick. Never
  // extend the clock, deal the hit during planning or swallow a spent charge.
  put('state.wings.push({source:u,tiles,at:state.elapsed+flight});',
    'const eta=CoriumEnergy.enabled()?Math.min(flight,Math.max(0,CFG.action-state.time)):flight;\n        state.wings.push({source:u,tiles,at:state.elapsed+eta});');
  put("cue(u,'2초 후 폭격',tiles);","cue(u,eta<flight?'긴급 폭격':'2초 후 폭격',tiles);");
  put('state.actionDeadline=Math.max(state.actionDeadline||0,state.time+flight+BATTLE_STEP);',
    'if(!CoriumEnergy.enabled())state.actionDeadline=Math.max(state.actionDeadline||0,state.time+flight+BATTLE_STEP);');
  return src;
}
export async function installEnergy(patch,one=edit){
  const energy=(await Promise.all(['roster.js','energy.js','tactics.js'].map(local))).join('\n;\n');
  await patch('territos/factions/abilities.js',skills);
  await patch('territos/factions/actives.js',actives);
  await patch('territos/battle-v15.js',s=>battle(s,energy,false));
  await patch('campaign-study.js',s=>battle(actives(skills(s)),energy,true));
  await patch('three-build.json',s=>edit(s,'50s command settled in fixed steps after both ready','30s command, 30s action, energy and one field order'));
  await installEnergyUI(patch,one);
  await installEnergyRoster(patch,one);
  await installEnergyTraining(patch,one);
}
