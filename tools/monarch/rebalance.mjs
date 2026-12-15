// Fields are [HP, ATK, deployment price]. Use a full 80-row sheet to avoid unreviewed defaults.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {one} from './rules.mjs';
const sheet=JSON.parse(readFileSync(new URL('./trial-values.json',import.meta.url)));
export function applyTrial(units,economy){
  assert.equal(units.length,80);
  assert.equal(Object.keys(sheet.stats).length,80);
  for(const u of units){
    const [hp,atk,cost]=sheet.stats[u.id];
    assert([hp,atk,cost].every(x=>Number.isInteger(x)&&x>0)&&cost<=300&&cost%5===0,u.id);
    const mov=sheet.movement?.[u.id]??u.mov;
    const rng=sheet.range?.[u.id]??u.rng;
    assert(Number.isInteger(rng)&&rng>=1&&rng<=4);
    assert(Number.isInteger(mov)&&mov>=1&&mov<=5);
    Object.assign(u,{hp,atk,cost,mov,rng});
  }
  economy.personalHealing={...sheet.healing};
  for(const id of ['root','workshop','medic'])assert(sheet.healing[id]>0&&sheet.healing[id]<=1);
  // The initial Monarch package stored these values only in SeasonActives.
  economy.skills.SM02??={range:3,radius:1,power:.70,duration:1,castTime:.25,cooldownRounds:3};
  for(const [id,power] of Object.entries(sheet.power)){
    assert(economy.skills[id]?.power>0&&power>0&&power<=2);
    economy.skills[id].power=power;
  }
  return units;
}
export function recoveryRules(src){
  src=one(src,'function heal(id,name,description,amount,targets){',`function heal(id,name,condition,targets){
    const rate=()=>state?.economy?.personalHealing?.[id]??globalThis.CORIUM_RELEASE?.economy?.personalHealing?.[id]??(${JSON.stringify(sheet.healing)})[id];
    const description=(settings,u)=>condition+' 최대 체력의 '+Number((100*rate()*(id==='root'?(u?.healingReceived??1):1)).toFixed(2))+'%를 회복합니다';`);
  src=one(src,'const actual=FieldAbilities.recoveryAmount(t,amount);','const actual=FieldAbilities.recoveryAmount(t,(t.id?t.hp:t.maxhp)*rate());');
  const old=src.slice(src.indexOf("  heal('medic'"),src.indexOf('  return {nearMine}'));
  assert(old.includes('42,neighborsOf')&&old.includes('32,teamCrew')&&old.includes('30,u=>nearMine'));
  return one(src,old,`  heal('medic','응급 처치','액션 종료 시 주변 1칸에서 체력 비율이 가장 낮은 다른 아군 엘리트 1기가 자신의',neighborsOf);
  heal('workshop','현장 정비','액션 종료 시 주변 2칸에서 체력 비율이 가장 낮은 아군 트루퍼 1기가 자신의',teamCrew);
  heal('root','광맥 착근','광산 주변 1칸에서 액션을 마치면 자신의',u=>nearMine(u)?[u]:[]);
`);
}
export function ratioLabels(src){
  return one(src,"'공격력 × '+s.power","'공격력의 '+Number((s.power*100).toFixed(2))+'%'");
}
