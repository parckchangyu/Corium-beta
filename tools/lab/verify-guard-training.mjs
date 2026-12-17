import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import vm from 'node:vm';
import {seeded,shippedDist} from './sim.mjs';

const root=process.argv[2]||shippedDist;
const read=file=>readFileSync(join(root,file),'utf8');
const factions=[...read('index.html').matchAll(/<script src="\.\/(territos\/factions\/[a-z0-9_]+\.js)(?:\?[^"]*)?"><\/script>/g)].map(m=>m[1]);
assert.ok(factions.length);
const code=['territos/captains.js',...factions,'territos/v17/season.js',
  'territos/v17/environment.js','territos/v17/combat-art.js','territos/battle-v15.js'].map(read).join('\n;\n');

const tutorial=file=>readFileSync(new URL('./beta/tutorial/'+file+'.js',import.meta.url),'utf8');
const helpers=tutorial('training').split('  function field(')[1].split('  function unfocus')[0];
function exercise(){
  mute=true;Math.random=seeded(517);
  const fixed=()=>.999,session={id:'07'};
  function cleanField(){state=null;selection=null;particles=[];shots=[];frameRemainder=0}
  function resize(){}
  const startBase=start;
  const course=globalThis.TacticsTraining({start:field,spawn})['07'];
  const losses=[],cards=[];
  function capture(item,title){
    const text=typeof item.text==='function'?item.text():item.text;
    assert.ok(!text.includes('\\n'));
    cards.push({title,text,next:item.next||(item.hold||!item.done?'다음':'')});
  }
  for(const item of course){
    item.enter?.();
    const title=typeof item.title==='function'?item.title():item.title;
    capture(item,title);
    const hero=state.captains[0];
    if(item.play){
      for(let i=0;i<1200&&!item.done();i++)tick(BATTLE_STEP);
      if(losses.length<2)losses.push(hero.hp-hero.curhp);
    }else if(item.done){
      if(item.tiles)item.tiles[0].click();
      else if(item.focus==='#readyBtn')state.ready[0]=true;
      else if(item.focus.includes('guard'))assert.ok(planGuard(hero));
      else hero.mode=item.focus.includes('move')?'move':'attack';
    }
    if(item.done)assert.ok(item.done(),title);
  }
  assert.ok(losses[0]>0);
  assert.ok(Math.abs(losses[0]*(1-unitById('U10').defense)-losses[1])<1e-6);
  const info=globalThis.BasicTraining({start:field,spawn,note:assert.fail})['08A'];
  const seen=[];
  for(const item of info.slice(8)){
    item.enter?.();
    const title=typeof item.title==='function'?item.title():item.title;
    if(item.checkpoint)seen.push(title);
    capture(item,title);
    if(item.play){
      for(let i=0;i<1200&&!item.done();i++)tick(BATTLE_STEP);
    }else if(item.done){
      if(item.tiles)item.tiles()[0].click();
      else if(item.focus==='#readyBtn')state.ready[0]=true;
      else state.captains[0].mode='attack';
    }
    if(item.done)assert.ok(item.done(),title);
  }
  assert.equal(seen.length,6);
  return {losses,seen,cards};
}
const el={classList:{add(){},remove(){}},addEventListener(){},getContext(){return {}},style:{}};
const result=vm.runInNewContext(`(function(){
  function updateHUD(){} function renderMenu(){} function uiSound(){}
  function showCaptain(){} function updateSlots(){}
  ${seeded}
  ${code}
  ${tutorial('tactics')}
  ${tutorial('lessons')}
  return (${exercise.toString().replace('const startBase=start;',()=> 'const startBase=start; function field('+helpers)})();
})()`,{assert,document:{getElementById:()=>el},performance:{now:()=>0},setTimeout(){},window:{}});
console.log(process.argv.includes('--cards')?JSON.stringify(result.cards):['Training 07 and 08A role drills passed',result.losses,result.seen]);
