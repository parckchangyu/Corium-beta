import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {installSkills,skills} from './skills.mjs';

export const units=JSON.parse(readFileSync(new URL('units.json',import.meta.url),'utf8'));
export const records=units.map(u=>({
  id:u.id,faction:u.faction,name:u.name,role:u.role,attack_type:u.range===1?'근접':'원거리',
  hp:u.hp,atk:u.attack,rng:u.range,mov:u.move,spd:u.speed,defense:u.defense,cost:u.cost,
  personalPassives:u.personalPassives??[],activeSkills:u.skills,growthModifiers:{},art:u.look,memory:u.story
}));

// Review only. Append rather than prepend so the approved 80 retain every index.
export function appendRoster(source){
  const start='const UNITS = [',a=source.indexOf(start),end=source.indexOf('\n];',a);
  assert.ok(a>=0&&a===source.lastIndexOf(start)&&end>a,'Unknown roster format');
  const old=JSON.parse(source.slice(a+start.length-1,end+2));
  assert.equal(old.length,80);
  const all=[...old,...records];
  for(const key of ['name','id'])assert.equal(new Set(all.map(u=>u[key])).size,100);
  for(const f of ['union','black_comet','astra','monarch']){
    assert.equal(all.filter(x=>x.faction===f).length,25);
    for(const u of records.filter(x=>x.faction===f)){
      assert.equal(u.rng===3,u.role==='저격');
      assert.equal(u.activeSkills[0],'C09');
      assert.ok(u.mov>0&&u.mov<=5&&u.cost>0&&u.defense>=0&&u.defense<1);
      assert.deepEqual(u.activeSkills.slice(2),skills.filter(s=>s.recipients.includes(u.id)&&s.faction===f).map(s=>s.id));
    }
  }
  return source.slice(0,end)+',\n'+JSON.stringify(records).slice(1,-1)+source.slice(end);
}

export function candidate(source){
  return installSkills(appendRoster(source));
}
