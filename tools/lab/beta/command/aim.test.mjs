import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {aimWorld} from './aim.mjs';

function fixture({legal,preview=true,planned=false}){
  const marks=[],segments=[],origin={x:3,y:4},unit=planned?{x:1,y:4,side:0}:{...origin,side:0};
  const target={x:3,y:2};
  const skill={effect:'backstep',id:'FM05',target:'tile',name:'퇴로 각인',radius:1,power:.55};
  const cancel={hidden:false,dataset:{skill:skill.id},textContent:''};
  const g={save(){},translate(x,y){if(x||y)segments.push([x,y])},setLineDash(){},rotate(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},closePath(){},fill(){},restore(){}};
  const template="  function paintWorld(input,w,h,scene,number,cam,time,showcase,presentation=null,ratio=1) {\nconst cells=skill.effect==='evade'?SeasonActives.evasionCells(origin):attackCells(origin,skill.range);\nconst usable=target&&FieldAbilities.valid(selection.side,selection,target,skill.id,planning);\n        if(aim&&FieldAbilities.valid(selection.side,selection,SeasonActives.targetAt(selection,skill,aim),skill.id,planning)){ }\n}";
  const one=(s,a,b)=>{assert.ok(s.includes(a));return s.replace(a,b)};
  const source=aimWorld(template,one);
  const show=vm.runInNewContext(source+'\ndrawSkillAim',{
    state:{captains:[],troops:[]},
    skillAimLabel:s=>s.name,
    dist:(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y),
    SeasonActives:{targetAt:(_u,_s,p)=>p,chainTarget:()=>null},
    FieldAbilities:{stat:()=>100,canAim:(_side,_u,t,_id,planning)=>legal&&t===target&&planning===planned},
    attackCells:p=>[{x:p.x-1,y:p.y},{x:p.x+1,y:p.y}],
    tileLine:(_g,_e,x,y,stroke)=>marks.push([x,y,stroke]),
    tilePosition:p=>({x:p.x,y:p.y}),
    $:()=>cancel
  });
  show(g,{gridPoint:(x,y)=>({x:x*30,y:y*30}),scale:1},skill,unit,planned?origin:unit,planned,preview?target:null,[target]);
  return {marks,segments,label:cancel.textContent,origin,unit,target};
}
test('퇴로 각인 highlights the departure cell separately from its damage radius and retreat arrow',()=>{
  const f=fixture({legal:true});
  assert.deepEqual(f.marks.slice(0,3),[[2,4,'#ffc47d'],[4,4,'#ffc47d'],[3,4,'#8fe9ee']]);
  assert.deepEqual(f.marks.at(-1),[3,2,'#83eaff']);
  assert.deepEqual(f.segments,[[90,120]]);
  assert.equal(f.label,'퇴로 각인 · 적 0기 · 예상 피해 0 · 출발 칸에서 다른 기사 계승');
});
test('an illegal or absent destination never promises the succession action or shows a movement arrow',()=>{
  for(const f of [fixture({legal:false}),fixture({legal:true,preview:false})]){
    assert.deepEqual(f.segments,[]);
    assert.equal(f.label,'퇴로 각인 · 출발 칸에 계승 표식');
  }
});
test('a planned action marks the projected departure cell instead of the unit current cell',()=>{
  const f=fixture({legal:true,planned:true});
  assert.deepEqual(f.marks.find(m=>m[2]==='#8fe9ee'),[3,4,'#8fe9ee']);
  assert.deepEqual(f.segments,[[90,120]]);
  assert.deepEqual(f.unit,{x:1,y:4,side:0});
});
