import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const player=readFileSync(new URL('player.js',import.meta.url),'utf8');
function setup(env={}){
  runInNewContext(player,env);
  return env.CoriumFieldUX;
}
test('Replacement uses a real seat and excludes the captain and departing ally',()=>{
  const unitById=id=>({id,faction:'union',name:id,role:id==='B'?'지원':'화력',cost:190});
  const ids=['A','B','C','D','E'],used=[];
  const FormationTactics={
    analyze(next){used.push(next.slice());return {counts:{}}},
    differences(){return {gained:[],lost:used.at(-1).length===5?[{extra:'표식 전파'}]:[]}}
  };
  const ux=setup({unitById,FormationTactics,DECK_SIZE:5});
  assert.equal(ux.recruitHint(unitById('F'),ids),'C 교체 · 표식 전파 해제');
  assert.deepEqual(used,[ids,['A','B','F','D','E']]);
  assert.equal(ux.recruitHint(unitById('F'),ids.slice(0,3)),'빈자리 합류 · 화력');
  assert.deepEqual(used.at(-1),['A','B','C','F']);
  assert.equal(ux.recruitHint(unitById('A'),ids),'');
  assert.equal(ux.recruitHint(unitById('A'),[]),'첫 탑승 · 캡틴');
});
test('Defeat tips are specific, dismissible, and subordinate to observed order failures',()=>{
  const ui=[],node=()=>({dataset:{},setAttribute(){},append(b,x){this.start=b;this.skip=x},remove(){ui.splice(0)}});
  const pane={querySelector:selector=>selector==='.reportNote'?{before:b=>ui.push(b)}:ui[0]};
  const ux=setup({document:{createElement:node},Training:{},supplyPending:false});
  const s={winner:1,matchMode:'campaign',endReason:'ore-goal',deposits:[200,100]};
  ux.debrief(pane,s);assert.equal(ui.length,0);
  s.deposits=[100,200];ux.debrief(pane,s);ux.debrief(pane,s);
  assert.equal(ui.length,1);assert.equal(ui[0].start.dataset.practice,'02');
  ui[0].skip.onclick();ux.debrief(pane,s);assert.equal(ui.length,0);
  const loss={...s,endReason:'carrier-destroyed'};
  ux.debrief(pane,loss);assert.equal(ui[0].start.dataset.practice,'09D');ui.length=0;
  ux.struggle(loss,{side:0},'06');ux.debrief(pane,loss);assert.equal(ui[0].start.dataset.practice,'06');
});
