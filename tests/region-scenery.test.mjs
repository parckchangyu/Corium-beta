import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {finishPrism,makeScenery,mountScenery} from '../dist/territos/v17/region-scenery.js';

const regions=['quay','quarry','grove','core'];
const signature=mesh=>createHash('sha256').update(Buffer.from(new Float32Array(mesh.position).buffer)).digest('hex');

test('All 20 exterior batches clear the board at all orthographic angles and leave open natural approaches',()=>{
  const art=new Set();
  for(let n=1;n<=20;n++){
    const batch=makeScenery(n);
    const {position,color,motion,sections}=batch;
    art.add(signature(batch));
    assert.equal(batch.zone,Math.floor((n-1)/5));
    assert.equal(batch.variant,(n-1)%5);
    assert.equal(new Set(sections.map(s=>s.side)).size,4);
    assert.equal(position.length%9,0);
    assert.ok(position.length/9>1000 && position.length/9<8500);
    assert.equal(color.length,position.length);
    assert.equal(motion.length*3,position.length);
    assert.ok(color.every(c=>Number.isFinite(c)&&c>=0));
    assert.equal(sections.reduce((sum,s)=>sum+s.count,0),motion.length);
    for(const section of sections){
      // An elevated point projects by at most abs(y)/tan(asin(23/42)).
      // Signed clearance on a single side bounds every interpolated point
      // of its triangles, not just vertices at four cardinal orientations.
      const axis=section.side%2?2:0,sign=section.side<2?-1:1;
      let sideClearance=Infinity,corridor=Infinity;
      for(let k=section.first;k<section.first+section.count;k++){
        const p=3*k;
        const radius=sign*position[p+axis];
        const lift=Math.abs(position[p+1]);
        // Worst-case displacements in landmarkVertex.
        const dy=motion[k]===1?.047:motion[k]===5?.14:0;
        const horizontal=motion[k]===2?.069:motion[k]===7?.10:0;
        sideClearance=Math.min(sideClearance,radius-horizontal-4-1.54*(lift+dy));
        corridor=Math.min(corridor,radius-horizontal-7);
      }
      assert.ok(sideClearance>.25,n+' '+section.label+' tilted camera clearance '+sideClearance);
      assert.ok(corridor>0,n+' '+section.label+' berth clearance '+corridor);
    }
  }
  assert.equal(art.size,20);
  assert.throws(()=>makeScenery(0),RangeError);
  assert.throws(()=>makeScenery(21),RangeError);
});

class Vector {
  constructor(...args){this.set(...args)}
  set(...args){this.values=args;return this}
  fromArray(a){return this.set(...a)}
  lerp(other,t){return this.set(...this.values.map((v,k)=>v+(other.values[k]-v)*t))}
}
class Geometry{
  constructor(){this.attributes={}}
  setAttribute(name,a){this.attributes[name]=a}
}
const T={
  BufferGeometry:Geometry,Float32BufferAttribute:class{constructor(a,w){this.count=a.length/w}},
  Vector3:Vector,Vector4:Vector,ShaderMaterial:class{constructor(m){Object.assign(this,m)}}
};
function mount(stage){
  const floor={customProgramCacheKey:()=> 'corium-mine-floor-v2',onBeforeCompile(s){s.uniforms.workOpacity={value:1}}};
  const group={children:[{isMesh:true,material:floor}]},i={ground:group};
  const scenery=mountScenery(T,i,{stage},(g,geometry,material)=>{
    const obj={isMesh:true,geometry,material};g.children.push(obj);return obj;
  });
  assert.equal(group.children.length,2);
  const model=group.children[1],attr=model.geometry.attributes;
  assert.equal(attr.position.count,attr.stoneTone.count);
  assert.equal(attr.position.count,attr.drift.count);
  const shader={vertexShader:'#include <begin_vertex>',fragmentShader:'#include <colorspace_fragment>',uniforms:{}};
  floor.onBeforeCompile(shader);
  assert.equal(shader.uniforms.workOpacity.value,1);
  assert.ok(shader.fragmentShader.includes('#include <colorspace_fragment>'));
  assert.ok(shader.vertexShader.includes('#include <begin_vertex>'));
  assert.equal(model.material.forceSinglePass,true);
  assert.equal(model.material.transparent,true);
  return {scenery,u:shader.uniforms,geo:model.geometry};
}
test('Stage reloads are deterministic and the existing ground label hook survives',()=>{
  for(const stage of [1,6,11,16]){
    assert.equal(signature(makeScenery(stage)),signature(makeScenery(stage)));
    const {scenery,geo}=mount(stage);
    assert.equal(scenery.info().key,regions[(stage-1)/5]);
    assert.equal(scenery.info().triangles,geo.attributes.position.count/3);
    assert.equal(scenery.info().batches,1);
  }
});
test('The ore facet shader composes once on a shared material and keeps the original output block',()=>{
  const m={
    onBeforeCompile(s){s.uniforms.existing={value:this.tag}},
    tag:42,
    customProgramCacheKey:()=> 'prism-base'
  };
  finishPrism(m);
  assert.ok(m.needsUpdate);
  const hook=m.onBeforeCompile;
  finishPrism(m);
  assert.equal(m.onBeforeCompile,hook);
  assert.match(m.customProgramCacheKey(),/^prism-base-ore-edges/);
  const s={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <opaque_fragment>'};
  m.onBeforeCompile(s);
  assert.equal(s.uniforms.existing.value,42);
  assert.match(s.vertexShader,/veinFacet=position/);
  assert.match(s.fragmentShader,/outgoingLight/);
  assert.match(s.fragmentShader,/#include <opaque_fragment>/);
});
test('Ore spill, quarry landing and core dimming follow resolved state and respect reduced motion',()=>{
  const mine=[[3,4],[1,1],[6,6]];
  const rock={x:5,y:4,at:3,hp:3,maxHP:3};
  const scene={mines:mine,obstacles:[[5,4]],environment:{kind:'rockfall',rocks:[rock]}};
  const evidence=structuredClone(scene);
  const {scenery,u}=mount(6);
  scenery.step({},scene,3.16);
  assert.ok(Math.abs(u.coverRock.value[0].values[2]-.5)<.001);
  assert.equal(u.coverRock.value[0].values[3],1);
  assert.equal(u.liveRocks.value,1);
  scenery.step({reduced:true},scene,3.16);
  assert.equal(u.coverRock.value[0].values[3],0);
  assert.equal(u.coastTime.value,0);
  assert.deepEqual(scene,evidence);
  scenery.step({}, {...scene,obstacles:[]},4);
  assert.equal(u.liveRocks.value,0);
  const forest=mount(11);
  const cue={type:'bloom',at:6.7,x:3,y:4};
  const bloom={mines:mine,environment:{kind:'vein',current:0,cues:[cue]}};
  forest.scenery.step({},bloom,7);
  assert.ok(forest.u.sapWave.value>0&&forest.u.sapWave.value<1);
  forest.scenery.step({},bloom,8);
  assert.equal(forest.u.sapWave.value,-1);
  forest.scenery.step({reduced:true},bloom,7);
  assert.equal(forest.u.sapWave.value,-1);
  forest.scenery.step({reduced:true},{mines:mine,environment:{kind:'vein',current:0}},7);
  assert.deepEqual(forest.u.mineral.value[0].values,[-.5,.5,1,1.48]);
  const core=mount(16);
  core.scenery.step({},{phase:'action',environment:{warning:{x:1,y:1,size:2}}},1);
  assert.equal(core.u.quietCore.value,.4);
  core.scenery.step({},{phase:'command',environment:{}},1);
  assert.equal(core.u.quietCore.value,1);
});
