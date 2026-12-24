import test from 'node:test';
import assert from 'node:assert/strict';
import {units, records} from './roster.mjs';
import {skills} from './skills.mjs';

// Human approval is required for the actual likeness. These checks cover the brief.
test('Wave 5 · individual concepts for 15 young adults and five autonomous knights',()=>{
  assert.equal(units.length,20);
  for(const field of ['name','face','weapon','concept','look','story','prompt']){
    const all=units.map(u=>u[field]?.trim());
    assert.ok(all.every(Boolean),field);
    assert.equal(new Set(all).size,20,field);
  }
  for(const u of units){
    if(u.id[0]==='M'){
      assert.equal(u.age,null);
      assert.match(u.name,/^제([1-9]|10)대 /);
    }else{
      assert.ok(Number.isInteger(u.age)&&u.age>=21&&u.age<=29);
      assert.ok(u.prompt.includes(String(u.age)));
    }
    assert.ok(!u.name.includes('  '));
  }
});
test('Wave 5 · visible basic weapon class matches the actual reach and unit role',()=>{
  const kits={
    U:['수호1방패','돌격1도끼','저격3저격총','제어2작살총','지원2권총'],
    B:['수호1방패','화력2산탄포','저격3저격총','제어2발사기','지원1가위'],
    A:['수호1방패','돌격1전투낫','저격3장궁','제어2발사기','지원2수액총'],
    M:['수호1방패','화력2단포','저격3저격총','제어1각인창','지원1수리봉']
  };
  for(const u of units){
    const spec=kits[u.id[0]][Number(u.id.slice(1))-21];
    assert.equal(spec.slice(0,3),u.role+u.range);
    assert.ok(u.weapon.includes(spec.slice(3)),u.id);
    assert.equal(u.role==='저격',u.range===3);
    const r=records.find(r=>r.id===u.id);
    assert.equal(r.attack_type,u.range===1?'근접':'원거리');
    assert.equal(r.rng,u.range);
    assert.equal(r.art,u.look);
    assert.equal(r.memory,u.story);
    assert.deepEqual(skills.filter(s=>s.recipients.includes(u.id)).map(s=>s.id),u.skills.slice(2));
  }
});
