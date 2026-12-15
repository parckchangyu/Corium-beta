import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import vm from 'node:vm';
import {adaptThreeHealth,adaptThreePicking} from '../tools/art/three-picking.mjs';

const read=file=>readFileSync(new URL('../dist/territos/'+file,import.meta.url),'utf8');
const renderer=read('v17/three-renderer.js');
const helper=(name,next,globals={})=>vm.runInNewContext(
  renderer.slice(renderer.indexOf('function '+name+'('),renderer.indexOf('function '+next+'('))+';'+name,globals);

test('a posed head or torso beats the rear rank, but an arm and a retired model do not',()=>{
  // Projected centres in the 667 x 308 mixed volley fixture at 0.10 seconds.
  const input={},rear={id:'B04',live:true},front={id:'U08',live:true};
  const current={captains:[rear,front]},w=667,h=308;
  class Vector3 {
    setFromMatrixPosition(matrix){Object.assign(this,matrix);return this}
    project(){return this}
  }
  function actor(x,y,z){
    const nodes=new Map(['head','chest','pelvis'].map((key,j)=>[key,{
      matrixWorld:{x:2*(x+2*j)/w-1,y:1-2*(y+7*j)/h,z}
    }]));
    return {external:{polish:{nodes}}};
  }
  const body={left:310,right:366,top:104,bottom:168};
  const i={current,w,h,unitHud:new Map(current.captains.map(u=>[u,{body,headRadius:5}])),
    actorsByUnit:new Map([[rear,actor(335,120,.56)],[front,actor(335,135,.40)]])};
  const hit=helper('bodyHit','ghostHit',{instances:new Map([[input,i]]),T:{Vector3},
    clamp:n=>Math.min(1,Math.max(0,n))});
  assert.equal(hit(input,current,335,135),front);
  assert.equal(hit(input,current,339,148),front);
  assert.equal(hit(input,current,335,120),rear);
  assert.equal(hit(input,current,319,135),null);
  assert.equal(hit(input,{...current},335,135),null);
  assert.equal(hit({},current,335,135),null);
  i.unitHud.get(front).hidden=true;
  assert.equal(hit(input,current,335,135),rear);
  rear.live=false;
  assert.equal(hit(input,current,335,135),null);
});

test('attack and inspection pick the same posed unit, preserving empty, move and skill taps',()=>{
  const base='function fieldBodyAt(x,y){\n  return fallback;\n}';
  const front={id:'A02',side:1},rear={id:'A01',side:1};
  const globals={state:{},c:{},selection:null,CoriumThree:{bodyHit:()=>front},fallback:rear};
  const at=vm.runInNewContext(adaptThreePicking(base)+';fieldBodyAt',globals);
  assert.equal(at(457,192),front);
  for(const mode of ['move','skill','ultimate']){
    globals.selection={mode};assert.equal(at(457,192),rear);
  }
  globals.selection={id:'U04',side:0,mode:'attack'};
  assert.equal(at(457,192),front);
  globals.CoriumThree.bodyHit=()=>null;
  assert.equal(at(457,192),rear);
  globals.fallback=undefined;
  assert.equal(at(457,192),undefined);
  globals.fallback=rear;
  globals.CoriumThree=null;
  assert.equal(at(457,192),rear);
  assert.throws(()=>adaptThreePicking(base+base),/ambiguous/);
});

test('only columns that cross faces fade, retaining the health fraction and animated anchor',()=>{
  const protect=helper('protectFaces','buildUnitHud');
  const bar={x:100,y:80,width:30,height:4};
  const h={bar:{...bar},icons:[],x:115,headY:103,headRadius:6};
  const face=x=>({x,headY:82,headRadius:5});
  const hud=new Map([[0,h],[1,face(116)],[2,face(113)],[3,{...face(125),hidden:true}],[4,face(173)]]);
  protect(hud);
  assert.deepEqual(h.bar,bar);
  assert.deepEqual(Array.from(h.faceBands,v=>[...v]),[[108,118],[111,121]]);
  const world=adaptThreeHealth(read('v16/world.js'));
  const draw=vm.runInNewContext(world.slice(world.indexOf('function drawNativeUnitHud('),
    world.indexOf('function stampUnit('))+';drawNativeUnitHud',{teamColors:['blue','red']});
  const stack=[],segments=[];
  const g={globalAlpha:1,save(){stack.push(this.globalAlpha)},restore(){this.globalAlpha=stack.pop()},
    beginPath(){},rect(x,y,w){this.span=[x,x+w]},clip(){},
    fillRect(x,y,w){if(this.fillStyle==='blue')segments.push([...this.span,this.globalAlpha,w])}};
  draw(g,{side:0,hp:100,curhp:40},h,0,false);
  assert.deepEqual(segments,[[98,108,1,12],[108,118,.26,12],[118,121,.26,12],[121,132,1,12]]);
  assert.equal(g.globalAlpha,1);
  assert.equal(stack.length,0);
});
