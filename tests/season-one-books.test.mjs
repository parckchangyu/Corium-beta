import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {catalog,fingerprint} from '../tools/lab/store.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
function boot(){
  const c=vm.createContext({state:null,document:{addEventListener(){}},window:{addEventListener(){}}});
  const run=expr=>vm.runInContext(expr,c);
  const files=['captains.js',...Array.from(read('dist/index.html').matchAll(/src="\.\/territos\/(factions\/[a-z0-9_]+\.js)/g),m=>m[1]),
    'v17/season.js','v17/expedition.js','v17/skill-catalog.js'];
  for(const f of files)run(read('dist/territos/'+f));
  run('FactionRegistry.validate()');
  return expr=>JSON.parse(JSON.stringify(run(expr)));
}
test('S1 approved class changes and complete forward and reverse skill assignments',()=>{
  const get=boot(),units=get('SkillCatalog.publicUnits()'),skills=get('SkillCatalog.entries()');
  assert.equal(units.length,60);
  for(const [f,counts] of Object.entries({union:[6,3,5,3,3],black_comet:[2,6,4,6,2],astra:[4,2,4,4,6]})){
    const roster=units.filter(u=>u.faction===f);
    assert.deepEqual(['수호','돌격','화력','제어','지원'].map(k=>roster.filter(u=>u.role===k).length),counts);
    const exclusive=skills.filter(s=>s.kind==='active'&&s.factionId===f);
    assert.equal(exclusive.length,4);
    assert.ok(exclusive.every(s=>s.holders.length===2&&s.holders.every(u=>u.faction===f)));
    assert.equal(new Set(exclusive.flatMap(s=>s.holders.map(u=>u.id))).size,8);
    assert.equal(roster.filter(u=>u.activeSkills.length===2).length,12);
  }
  for(const u of units){
    const mine=skills.filter(s=>s.holders.some(h=>h.id===u.id));
    assert.deepEqual(mine.filter(s=>s.kind==='active').map(s=>s.id).sort(),u.activeSkills.slice().sort());
    assert.deepEqual(mine.filter(s=>s.kind==='passive').map(s=>s.id).sort(),get("FieldAbilities.list(UNITS.find(u=>u.id==='"+u.id+"')).map(p=>p.id).sort()"));
    const s=mine.filter(x=>x.category==='병과');
    assert.equal(s.length,1);assert.equal(s[0].role,u.role);
    assert.equal(u.activeSkills[0],'C09');
    assert.ok(mine.every(s=>s.description));
  }
});
test('passive detail, demo and search use the same elite and released recovery rates',()=>{
  const get=boot();
  get(read('dist/territos/v17/skill-book.js')+`
    const pane={querySelectorAll:()=>[]},nodes={},$=id=>nodes[id]??={};
    const icon=()=>'',PortraitArt={url:()=>''},usableRoster=()=>[],uiSound=()=>{};
    const showMenu=()=>SkillBook.render(),profileData={menuPrefs:{}};
    Expedition.rememberElite=()=>()=>{};
    document.scripts=[];document.querySelector=()=>({src:'skill-book.js'});
    window.matchMedia=()=>({matches:true});
    function openPassive(id,skill){
      SkillBook.links(UNITS.find(u=>u.id===id));
      $('eliteSkillLinks').onclick({target:{closest:()=>({dataset:{skillKey:'passive/'+skill}})}});
      let preview;
      Object.assign($('skillFrame'),{isConnected:true,contentWindow:{SkillDemo:{mount:s=>preview=s}}});
      $('skillFrame').onload();
      return [preview.holder,preview.description,pane.innerHTML.includes('<p>'+preview.description+'</p>')];
    }
    true`);
  for(const [id,skill,value] of [['A01','resonance','3.2%'],['A08','resonance','4%'],['A01','root','24'],['A13','root','30']]){
    const [holder,description,visible]=get(`openPassive('${id}','${skill}')`);
    assert.equal(holder,id);
    assert.ok(visible&&description.includes(value),description);
  }
  assert.deepEqual(get("SkillCatalog.matchingHolders(SkillCatalog.entries().find(s=>s.id==='resonance'),{query:'3.2%'}).holders.map(u=>u.id)"),['A01']);
  assert.match(get("globalThis.CORIUM_RELEASE={economy:{factions:{astra:{healRate:.06}}}};openPassive('A01','resonance')[1]"),/4\.8%/);
});
test('both books search the same unit, faction, skill and role even when names contain spaces',()=>{
  const get=boot();
  assert.deepEqual(get("SkillCatalog.searchUnits(UNITS,'엘리 아사레').map(u=>u.id)"),['U18']);
  assert.ok(get("SkillCatalog.searchUnits(UNITS,'희생').some(u=>u.id==='U18')"));
  assert.equal(get("SkillCatalog.searchUnits(UNITS,'구호').some(u=>u.id==='U18')"),false);
  assert.deepEqual(get("SkillCatalog.filter(SkillCatalog.entries(),{kind:'active',query:'b19',faction:'black_comet',role:'제어'}).map(s=>s.id).sort()"),['C05','C09']);
  assert.equal(get("SkillCatalog.filter(SkillCatalog.entries(),{kind:'active',query:'b19',faction:'black_comet',role:'지원'}).length"),0);
  assert.equal(get("SkillCatalog.filter(SkillCatalog.entries(),{kind:'passive',faction:'union',role:'지원'}).some(s=>s.id==='shell')"),false);
  assert.equal(get("UNITS[0].season='s2';SkillCatalog.publicUnits().length"),59);
  assert.ok(get("SkillCatalog.entries().every(s=>s.holders.every(u=>u.id!=='U01'))"));
});
test('published data, fitting table and catalog agree with the authoritative roster',()=>{
 const units=catalog(read('dist/territos/captains.js')).units;
 const snapshot=JSON.parse(read('infra/beta/balance.json'));
 assert.equal(snapshot.version,fingerprint({units,economy:snapshot.economy}));
 assert.equal(snapshot.economy.factions.astra.healRate,.04);
 const fit=JSON.parse(read('tools/art/roster-v4/fit.json'));
 for(const d of JSON.parse(read('source-assets/three/unit-art-v1313.json')).units){
   const u=units.find(x=>x.id===d.id);
   assert.equal(d.role,fit[u.id].role);assert.equal(d.role,u.role);
   assert.equal(d.specialty,u.specialty);assert.deepEqual(d.skills,u.activeSkills);
   assert.deepEqual(d.passives,u.personalPassives);
 }
});
