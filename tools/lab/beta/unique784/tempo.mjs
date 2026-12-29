import {installRank} from './rank.mjs';
import {installClock} from './clock.mjs';
import {installSiege} from './siege.mjs';
import {readFile} from 'node:fs/promises';
export async function installTempo(patch,one){
  const reply=await readFile(new URL('return-fire.js',import.meta.url),'utf8');
  function cadence(s){
    s=one(s,'function troopStep(t,dt,eliteHits,hits){',reply+'\nfunction troopStep(t,dt,eliteHits,hits){');
    s=one(s,'  t.workRate=0;\n  const docks=', '  t.workRate=0;\n  if(reply785(t,hits))return;\n  const docks=');
    s=one(s,'if(!source.id&&target.id||(!hit.steelwing', 'if(!source.id&&target.id&&!hit.returnFire785||(!hit.steelwing');
    s=one(s,'    if(directLoss>0){','    if(!target.id&&!dead&&lost>0)rememberHit785(target,group);\n    if(directLoss>0){');
    s=s.replace('troopers cannot damage elites.','proximity alone never initiates combat with an elite.');

    // Keep the 30 s phase and original total volley power. For odd shot
    // counts retain the fractional interval, rounding only the visible budget.
    s=one(s,"function attackCount(cp){return Math.max(1,Math.round(FieldAbilities.stat(cp,'spd')/10))}",`const attackTempo785=1.5;
function attackCount(cp){
  const normal=Math.max(1,Math.round(FieldAbilities.stat(cp,'spd')/10));
  return CoriumEnergy.enabled()?Math.ceil(normal*attackTempo785):normal;
}
function interval785(budget){
  const original=Math.round(budget/attackTempo785);
  return CFG.action/(Math.max(1,original)*attackTempo785);
}`);
    s=one(s,'const gap=CFG.action/order.budget;','const gap=interval785(order.budget);');
    s=one(s,'+CFG.action/m.fireBudget;','+interval785(m.fireBudget);');
    s=one(s,'+(CoriumEnergy.enabled()?CFG.action:volleyWindow)/volleys;',
      '+(CoriumEnergy.enabled()?interval785(volleys):volleyWindow/volleys);');
    s=one(s,'const eliteMovePace=2;',`const eliteMovePace=2;
function walkRate785(){return CoriumEnergy.enabled()?1.5:1}
function troopTime785(){return TROOP_STEP_SECONDS/walkRate785()}`);
    s=one(s,'*eliteMovePace);','*eliteMovePace*walkRate785());');
    s=one(s,'.30/eliteMovePace,','.30/eliteMovePace/walkRate785(),');
    s=one(s,'seconds/TROOP_STEP_SECONDS','seconds/troopTime785()');
    s=one(s,'remaining-=TROOP_STEP_SECONDS','remaining-=troopTime785()');
    s=one(s,'  const speed=TROOP_STEP_SECONDS,previous=t.move;',`  const contact=CoriumEnergy.enabled()&&state.phase==='action'?TROOP_CONTACT_SECONDS/attackTempo785:TROOP_CONTACT_SECONDS;
  const speed=troopTime785(),previous=t.move;`);
    s=one(s,'previous+1e-9>=TROOP_CONTACT_SECONDS||t.move+1e-9<TROOP_CONTACT_SECONDS','previous+1e-9>=contact||t.move+1e-9<contact');
    s=one(s,'t.move-TROOP_CONTACT_SECONDS','t.move-contact');
    s=one(s,"  const damage=trooperAttackPower(18+state.upgrades[t.side][0]*2)",`  const rate=CoriumEnergy.enabled()&&state.phase==='action'?attackTempo785:1;
  const damage=trooperAttackPower(18+state.upgrades[t.side][0]*2)/rate`);
    return s;
  }
  for(const path of ['campaign-study.js','territos/battle-v15.js'])await patch(path,cadence);
  await installSiege(patch,one);
  await installClock(patch,one);
  await installRank(patch,one);
  const recover=await readFile(new URL('recover.js',import.meta.url),'utf8');
  await patch('assets/three/union-action-polish.js',s=>{
    s=one(s,'export function applyPolishedPose(',recover+'\nexport function applyPolishedPose(');
    return one(s,' if(field)settleUpperBody(T,r,plan,u,p,now,row.g);',
      ' recover785(r,plan,u,p,now,battle,motion,field);\n if(field)settleUpperBody(T,r,plan,u,p,now,row.g);');
  });
}
