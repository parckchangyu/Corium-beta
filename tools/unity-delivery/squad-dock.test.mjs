import assert from 'node:assert/strict';
import {copyFileSync,mkdirSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {runInNewContext} from 'node:vm';
import {squadDock} from './squad-dock.mjs';
import {updateTraining} from './squad-training.mjs';

const root=process.env.CORIUM_PLAYER||'.';
const paths=['territos/v17/tactics.js','beta-portal.js','territos/v17/expedition.js'];
function patch(dir){
  squadDock(dir);
  updateTraining(dir);
  return paths.map(path=>readFileSync(join(dir,path),'utf8'));
}
function fixture(){
  const dir=mkdtempSync(join(tmpdir(),'corium-dock-'));
  try{
    mkdirSync(join(dir,'territos/v17'),{recursive:true});
    for(const path of paths)copyFileSync(join(root,path),join(dir,path));
    const result=patch(dir);
    assert.deepEqual(patch(dir),result,'reapplying the dock migration must leave the same game');
    return result;
  }finally{
    rmSync(dir,{recursive:true,force:true});
  }
}
const [tactics,training]=fixture();
const dock=tactics.slice(tactics.indexOf('const CorpsDock='),tactics.indexOf('let carrierPage='));
test('elite evade and pursuit keep their slots but unlock only in action',()=>{
  const state={phase:'command'},unit={side:0,live:true,autoShotsLeft:1};
  let remaining=0;
  const source=tactics.slice(tactics.indexOf('const ActionDock786='),tactics.indexOf('function syncCaptain()'));
  const actions=runInNewContext(source+'\nActionDock786',{
    state, CaptainHUD:{dial:()=>''}, FieldAbilities:{status:()=>({name:remaining?'COOLDOWN':'READY',remaining})},
    commandSkillState:()=>'ready', pursuitLeft786:()=>remaining, canPursue786:()=>!remaining
  });
  const html=actions.buttons(unit);
  assert.deepEqual([...html.matchAll(/data-action-command="(\w+)"/g)].map(m=>m[1]),['evade','pursue']);
  assert.equal(actions.buttons({side:1}),'');
  const controls=['evade','pursue'].map(actionCommand=>({
    dataset:{actionCommand},badge:{},querySelector(){return this.badge},style:{setProperty(){}},
    setAttribute(){},classList:{toggle(){}}
  }));
  const panel={querySelectorAll:()=>controls};
  function check(phase,status,disabled,badge=''){
    state.phase=phase;
    assert.equal(actions.buttons(unit),html);
    actions.sync(unit,panel);
    for(const b of controls){
      assert.equal(b.disabled,disabled);
      assert.equal(b.dataset.status,status);
      assert.equal(b.badge.textContent,badge);
      assert.equal(b.badge.hidden,!badge);
    }
  }
  check('command','LOCKED',true);
  check('action','READY',false);
  remaining=2;
  check('action','COOLDOWN',true,'2');
  check('command','LOCKED',true);
  check('action','COOLDOWN',true,'2');
});
test('carrier opens into three categories and exposes only the selected operation',()=>{
  assert.ok(tactics.includes("carrierPage=state.corps?'home':'ops'"));
  assert.doesNotMatch(dock,/squadTabs|data-corps-action="recall"/);
  assert.match(dock,/back\.hidden=carrierPage==='home'/);
  assert.match(dock,/strip\.hidden=!enemy&&!\['buy','up'\]\.includes\(carrierPage\)/);
  const render=runInNewContext(`let carrierPage;
    ${dock.replace('return {build,sync,sail};','return {layout};')}
    page=>{carrierPage=page;const el={dataset:{}};CorpsDock.layout(el);return el.innerHTML}`,{});
  const home=render('home');
  assert.deepEqual([...home.matchAll(/data-carrier-page="(\w+)"/g)].map(m=>m[1]),['buy','up','sail']);
  assert.equal((home.match(/<svg /g)||[]).length,3);
  assert.doesNotMatch(home,/data-sail|data-recruit|data-corps-action/);
  assert.match(render('buy'),/data-recruit/);
  assert.match(render('up'),/squadFacts.*data-corps-action="cap".*data-corps-action="tier"/);
  assert.deepEqual([...render('sail').matchAll(/data-sail="(\d)"/g)].map(m=>m[1]),['0','1','2','3']);
  assert.equal(render('home'),home);
});
test('training navigates categories and opens production for the convoy checkpoint',()=>{
  const ops=training.slice(training.indexOf('    operations:['),training.indexOf('    upgrades:['));
  assert.match(ops,/tab\('buy'.*\n.*data-corps-role="fire"/);
  assert.equal(training.split("focus:'[data-carrier-back]'").length-1,2);
  assert.match(training,/showCarrier\(\);\s*carrierPage='buy';syncCarrier\(\);\s*},\s*focus:'\[data-recruit\]'/);
});
