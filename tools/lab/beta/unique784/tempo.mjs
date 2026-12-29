import {readFile} from 'node:fs/promises';
export async function installTempo(patch,one){
  function cadence(s){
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
    // Trooper contact uses a separate timer from the 1.44 s walk.
    s=one(s,'  const speed=TROOP_STEP_SECONDS,previous=t.move;',`  const contact=CoriumEnergy.enabled()&&state.phase==='action'?TROOP_CONTACT_SECONDS/attackTempo785:TROOP_CONTACT_SECONDS;
  const speed=TROOP_STEP_SECONDS,previous=t.move;`);
    s=one(s,'previous+1e-9>=TROOP_CONTACT_SECONDS||t.move+1e-9<TROOP_CONTACT_SECONDS','previous+1e-9>=contact||t.move+1e-9<contact');
    s=one(s,'t.move-TROOP_CONTACT_SECONDS','t.move-contact');
    s=one(s,"  const damage=trooperAttackPower(18+state.upgrades[t.side][0]*2)",`  const rate=CoriumEnergy.enabled()&&state.phase==='action'?attackTempo785:1;
  const damage=trooperAttackPower(18+state.upgrades[t.side][0]*2)/rate`);
    return s;
  }
  for(const path of ['campaign-study.js','territos/battle-v15.js'])await patch(path,cadence);
  const recover=await readFile(new URL('recover.js',import.meta.url),'utf8');
  await patch('assets/three/union-action-polish.js',s=>{
    s=one(s,'export function applyPolishedPose(',recover+'\nexport function applyPolishedPose(');
    return one(s,' if(field)settleUpperBody(T,r,plan,u,p,now,row.g);',
      ' recover785(r,plan,u,p,now,battle,motion,field);\n if(field)settleUpperBody(T,r,plan,u,p,now,row.g);');
  });
}
