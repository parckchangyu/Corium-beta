import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {rankMark,rankOrder,stageFragment,arrivalPanel,castChoice} from './presentation.mjs';

const root=process.env.CORIUM_PLAYER;
const read=path=>readFileSync(resolve(root,path),'utf8');
const growthSource=readFileSync(new URL('../elite-growth.js',import.meta.url),'utf8');
function roster(){
  const data={growth:{U01:{level:1,fragments:13},U02:{level:30,promoted:false},
    U03:{level:5,fragments:19},U04:{level:2,fragments:16}}};
  const context=vm.createContext({
    profileData:data,owned:u=>u.id!=='U05',unitById:id=>({id,faction:'union',cost:190,role:'수호'}),
    FactionRegistry:{get:()=>({color:'#80aaff'})},PortraitArt:{url:id=>id+'.webp'}
  });
  const ui=vm.runInContext([growthSource,
    'const growthAdapter={status:u=>EliteGrowth.status(profileData,u.id)};',
    rankMark,rankOrder,stageFragment,arrivalPanel,
    '({rankMark,rankOrder,stageFragment,arrivalPanel,status:growthAdapter.status})'
  ].join('\n'),context);
  return {data,ui};
}
test('headquarters uses the original fragment thresholds and separates unowned units',()=>{
  const {data,ui}=roster(),previous=structuredClone(data);
  const units=['U05','U01','U02','U03','U04'].map(id=>({id}));
  assert.equal(ui.rankMark(units[0]),'');
  assert.match(ui.rankMark(units[1]),/Lv\.1/);
  assert.match(ui.rankMark(units[2]),/승급/);
  assert.match(ui.rankMark(units[3]),/Lv\.5/);
  assert.match(ui.rankMark(units[4]),/성장/);
  assert.deepEqual(units.sort(ui.rankOrder).map(u=>u.id),['U02','U04','U01','U03','U05']);
  const label={closest:()=>({toggleAttribute:(_,on)=>{label.ready=on}})};
  ui.stageFragment(ui.status({id:'U03'}),{querySelector:()=>label},true);
  assert.equal(label.ready,false);
  assert.match(label.textContent,/1개 더 필요/);
  assert.deepEqual(data,previous);
});
test('replaying a duplicate receipt shows the credited balance without adding it again',()=>{
  const {data,ui}=roster(),previous=structuredClone(data);
  const duplicate={id:'U01',duplicate:true,fragments:10};
  for(let i=0;i<10;i++)assert.match(ui.arrivalPanel(duplicate),/13 \/ 15/);
  assert.match(ui.arrivalPanel({id:'U04',duplicate:true}),/성장 가능/);
  assert.match(ui.arrivalPanel({id:'U03'}),/◆ 190/);
  assert.equal(ui.arrivalPanel({id:'U03',practice:true}),'');
  assert.deepEqual(data,previous);
});
test('character switcher only offers published skills belonging to that character',()=>{
  const caster={id:'U01',name:'존 머서'},key=s=>s.kind+'/'+s.id;
  const rows=[{kind:'passive',id:'a',name:'협동',holders:[caster]},
    {kind:'active',id:'b',name:'넉백',holders:[caster]},
    {kind:'active',id:'c',name:'다른 스킬',holders:[{id:'U02'}]}];
  const choose=vm.runInNewContext('('+castChoice+')',{
    sourceUnit:caster.id,key,esc:String,data:()=>rows,
    SkillCatalog:{unitSkills:()=>({passive:[rows[0]],active:[rows[1],rows[2],{id:'hidden'}]})}
  });
  const select=choose(rows[0],caster);
  assert.match(select,/passive\/a" selected/);
  assert.match(select,/active\/b/);
  assert.doesNotMatch(select,/active\/c|hidden/);
  assert.doesNotMatch(choose(rows[1],null),/select/);
});
test('packaged skill preview advances two actual ticks, holds the result, then resumes',{skip:!root},()=>{
  const source=read('territos/v17/skill-demo.js');
  const body=source.slice(source.indexOf('function playback('),source.indexOf('function loop(ms)'));
  const context=vm.createContext({spec:{},cycle:1,phase:'playing',rate:.5,paused:false,
    remainder:.03,previous:7,steps:0,frames:0,wakes:0});
  vm.runInContext('function step(){steps++} function paint(){frames++} function wake(){wakes++} '+body,context);
  const run=action=>vm.runInContext('playback("'+action+'")',context);
  assert.equal(run('advance').paused,true);
  assert.equal(context.steps,2);
  assert.equal(context.remainder,0);
  assert.equal(context.frames,1);
  assert.equal(context.wakes,0);
  context.phase='done';run('advance');
  assert.equal(context.steps,2);
  assert.equal(run('pause').paused,false);
  assert.equal(context.wakes,1);
  assert.equal(context.rate,.5);
});
test('assembled player ships the collection, training and preview UI together',{skip:!root},()=>{
  for(const [file,keys] of Object.entries({
    'territos/v17/expedition.js':['stageFragment(g,pane,owned(u))','data-reset-house','rankOrder(a,b)'],
    'territos/v17/shell.js':['arrivalPanel(items[index])','receiptHint'],
    'territos/v17/skill-book.js':['data-advance','castChoice(s,caster)','data-reset-book'],
    'beta-portal.js':['data-resume-lesson','b.dataset.resumeLesson===next']
  })){
    const source=read(file);new vm.Script(source,{filename:file});
    for(const key of keys)assert.ok(source.includes(key),file+' missing '+key);
  }
});
