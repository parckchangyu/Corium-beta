import test from 'node:test';
import assert from 'node:assert/strict';
import {makeScenery,mountScenery} from '../dist/territos/v17/region-scenery.js';

test('The full wheel sweep, cable return, sap lanterns and erupting vents stay outside every site',()=>{
  // Bound swept vertices rather than checking only the geometry at rest.
  const features=[[14],[8,9],[10,15],[11,12]];
  for(let stage=1;stage<=20;stage++){
    const {zone,linkage,position,motion,sections}=makeScenery(stage);
    assert.equal(linkage.length,zone===1?motion.length:0);
    assert.ok(position.length/9<8500);
    const seen=Array.from({length:4},()=>new Set());
    for(const {side,first,count} of sections){
      for(let i=first;i<first+count;i++){
        const mode=motion[i];
        if(!features[zone].includes(mode))continue;
        seen[side].add(mode);
        const x=position[3*i],y=position[3*i+1],z=position[3*i+2];
        const u=[z,-x,-z,x][side];
        const distance=[-x,-z,x,z][side];
        let span=Math.abs(u),height=Math.abs(y);
        if(mode===8){
          const centre=.59*.82-.43;
          const radius=Math.hypot(u-linkage[i],y-centre);
          assert.ok(radius<.80);
          span=Math.abs(linkage[i])+radius; height=Math.abs(centre)+radius;
        }else if(mode===9){
          assert.ok([0,1/3,2/3].includes(linkage[i]));
          const start=-2.7*linkage[i],end=2.7+start;
          span=Math.max(Math.abs(u+start),Math.abs(u+end));
          height=Math.max(Math.abs(y+start*.135*.82),Math.abs(y+end*.135*.82));
        }else if(mode===12)height=.29+Math.max(0,y-.29)*1.36;
        else if(mode===14)span+=.082*1.55;
        else if(mode===15){
          assert.ok(span-.035>2.25&&height<.75);
          span+=.035;
        }
        assert.ok(distance>7&&distance>span,'no crossing the logical berth or changing sides');
        assert.ok(distance-1.54*height>4.25,'outside the projected board at any heading');
      }
    }
    for(const kind of features[zone]){
      const active=seen.filter(s=>s.has(kind)).length;
      assert.equal(active,zone===0?2:4);
    }
  }
});

function mount(stage){
  class V{
    set(...components){this.values=components;return this}
    fromArray(array){return this.set(...array)}
    lerp(){return this}
  }
  const T={Vector3:V,Vector4:V,BufferGeometry:class{
    attributes={};
    setAttribute(key,attribute){this.attributes[key]=attribute}
  },Float32BufferAttribute:class{
    constructor(a,k){this.count=a.length/k}
  },ShaderMaterial:class{
    constructor(spec){Object.assign(this,spec)}
  }};
  const ground={children:[]};
  const field={customProgramCacheKey:()=> 'corium-mine-floor-v2',onBeforeCompile(){}};
  ground.children.push({isMesh:true,material:field});
  const art=mountScenery(T,{ground},{stage},(g,geometry,material)=>{
    const o={geometry,material};g.children.push(o);return o;
  });
  assert.equal(ground.children.length,2);
  const {geometry,material}=ground.children[1];
  const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <colorspace_fragment>'};
  field.onBeforeCompile(shader);
  assert.equal(material.uniforms.rimPulse,shader.uniforms.rimPulse);
  if(stage===6)assert.equal(geometry.attributes.station.count,geometry.attributes.position.count);
  else assert.equal(geometry.attributes.station,undefined);
  return [art,shader.uniforms];
}

test('Only the district’s resolved cue drives the shared light. Pausing and rewinding never accumulate motion',()=>{
  const previous=globalThis.CORIUM_VIEW;
  try{
    for(const [stage,effect] of [[6,'fall'],[11,'bloom'],[16,'pulse']]){
      globalThis.CORIUM_VIEW={quality:'high'};
      const [art,u]=mount(stage);
      const scene={environment:{cues:[{type:effect,at:10},{type:'ebb',at:12}]}};
      const untouched=structuredClone(scene);
      const value=(at,view={})=>{art.step(view,scene,at);return u.rimPulse.value};
      assert.equal(value(9.9),0);
      const peak=value(10.2);
      assert.ok(peak>.99&&peak<=1);
      assert.ok(value(10.7)<peak);
      assert.equal(value(12.2),0);
      assert.equal(value(10.2),peak);
      assert.equal(value(10.2,{reduced:true}),0);
      assert.equal(u.coastTime.value,0);
      globalThis.CORIUM_VIEW.quality='low';
      assert.equal(value(10.2),0);
      assert.equal(u.coastTime.value,0);
      assert.equal(u.ridgeDetail.value,0);
      assert.deepEqual(scene,untouched);
      assert.equal(art.info().batches,1);
    }
  }finally{
    if(previous===undefined)delete globalThis.CORIUM_VIEW;
    else globalThis.CORIUM_VIEW=previous;
  }
});
