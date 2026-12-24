import test from 'node:test';
import assert from 'node:assert/strict';
import {skillFinishPass,skillFinishes} from './skill-finishes.mjs';

class Point{
  constructor(x,y,z){Object.assign(this,{x,y,z});}
  clone(){return new Point(this.x,this.y,this.z);}
  lerp(b,t){for(const k of ['x','y','z'])this[k]+=(b[k]-this[k])*t;return this;}
}
const cue=(id,extra={})=>({id,at:0,x:4,y:3,src:{x:2,y:3},side:0,caster:2,phase:'release',
  links:[{x:3,y:4}],arrival:{x:3,y:3},...extra});
const actor={live:true,side:0,deployment:2};
function render(cues,time=.1,orders=[],paint={},state={},used=0){
  const lines=[],tips=[],g={visible:true,position:new Point(5,.05,3),rotation:{y:.4}};
  const i={actorsByUnit:new Map([[actor,{g}]]),used};
  const s={skillCues:cues,ultimateCues:orders,captains:[actor],...state};
  const before=JSON.stringify(s);
  skillFinishPass(i,s,time,{
    point:(x,z,y)=>new Point(x,y,z),hull:side=>new Point(3,.1,side?7:0),particles:true,
    ribbon(path,width,hue,power,core){
      assert.ok(width>0&&power>0&&power<=1&&core>0&&Number.isFinite(hue));
      const points=Array.from({length:13},(_,j)=>path(j/12));
      for(const p of points)assert.ok([p.x,p.y,p.z].every(Number.isFinite));
      lines.push(points);
    },
    spark(p,hue,size,power){i.used++;tips.push(p);},...paint
  });
  assert.equal(JSON.stringify(s),before);
  assert.ok(lines.length<=16&&tips.length<=4&&i.used<=196);
  return {lines,tips};
}
const count=(...args)=>render(...args).lines.length;
const ids=['C01','C03','C04','C05','C07','C08','C09'];
for(const f of 'UBAM')for(const n of ['F01','F02','F03','F04','F05','S01','S02'])ids.push(n[0]+f+n.slice(1));
test('All 35 active releases draw, settle and leave state unchanged',()=>{
  for(const id of ids){
    assert.ok(count([cue(id)])>0,id);
    assert.equal(count([cue(id)],-.1),0);
    assert.equal(count([cue(id)],.82),0);
  }
});
test('A cancelled cast and hidden mines do not leak, delayed impacts follow their resolved coordinates',()=>{
  const cast=cue('C01',{phase:'cast'});
  assert.equal(count([cast]),0);
  assert.equal(count([cast],.1,[],{},{castQueue:[{id:'C01',at:.25,unit:actor}]}),2);
  for(const id of ['SB02','FA05'])assert.equal(count([cue(id,{side:1})]),0);
  for(const id of ['SB02','FA05','SU01','FU05','FB02','FB05','FA01','SM01','SM02']){
    const impact=cue(id,{phase:'impact',side:1,riposte:true,x:6});
    const {lines}=render([impact],.235);
    assert.ok(lines.length>0,id);
    assert.ok(lines.flat().every(p=>p.x>5),id);
  }
});
test('Displacement follows the right participant and the actual dodge duration',()=>{
  const at=(id,extra={},age=.14)=>render([cue(id,extra)],age).lines.map(row=>row.at(-1));
  const [out,back]=at('SA02',{},.07);
  assert.ok(out.x>3&&back.x<3&&out.z<3&&back.z>3);
  const [pull]=at('FB01');
  assert.ok(Math.abs(pull.x-3.5)<1e-6);
  const [evade]=at('C09',{},.095);
  assert.ok(Math.abs(evade.x-3)<1e-6);
  const [rescue]=at('FU04',{landing:{x:3,y:3}});
  assert.ok(Math.abs(rescue.x-3.5)<1e-6);
});
test('Follow-ups use confirmed links only',()=>{
  for(const [id,extra] of [['FU03',{link:{x:6,y:3}}],['FB01',{snag:1}],['SA02',{bloom:1}],['FM02',{link:{x:2,y:2}}]]){
    assert.ok(count([cue(id,extra)],.34)>count([cue(id)],.34),id);
  }
});
test('Distinct bomber, breach, return and crown timing, including caster loss',()=>{
  const launch={...cue(''),tiles:[{x:4,y:4},{x:3,y:3},{x:5,y:3}]};
  const order=(faction,time,state)=>count([],time,[{...launch,faction}],{},state);
  assert.equal(order('union',.4),0);
  assert.ok(order('union',1.7)>0);
  assert.equal(order('union',2.14),15);
  assert.ok(order('black_comet',.5)>0);
  assert.ok(order('astra',.72)>0);
  assert.ok(order('monarch',.58)>0);
  assert.equal(order('monarch',.58,{captains:[]}),0);
  for(const faction of ['union','black_comet','astra','monarch'])assert.equal(order(faction,2.9),0);
});
test('Saturated frames, motion and particle settings clamp added work',()=>{
  const cues=Array.from({length:20},()=>cue('C01'));
  for(const flag of [{reduced:true},{low:true},{particles:false},{crowding:new Map(cues.map(c=>[c,.5]))}]){
    assert.equal(count(cues,.1,[],flag),0);
  }
  assert.equal(count(cues,.1,[],{},{},196),0);
  assert.equal(render(cues,.1,[],{},{},195).tips.length,1);
  assert.equal(count(cues),16);
});
test('The hook attaches once to non-showcase frames after weapon accents',()=>{
  const source='function impactStrokes(i,s,time,paint){\n    if(!showcase)impactStrokes(i,current,time,paint);\n}';
  const result=skillFinishes(source,(s,key,v)=>{assert.equal(s.split(key).length,2);return s.replace(key,()=>v);});
  assert.equal(result.split('if(!showcase)skillFinishPass(').length,2);
  assert.doesNotThrow(()=>new Function(result));
});
