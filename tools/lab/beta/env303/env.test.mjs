// Test the exact compiled functions in the assembled player. The unmodified
// LAB source for maps280 deliberately remains a reproducible older revision.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {runInThisContext} from 'node:vm';
import {fallLead,fallTravel} from '../field-fx/signals.mjs';

const root=process.env.CORIUM_PLAYER;
const check=(name,fn)=>test('303 · '+name,{skip:!root},fn);
const file=path=>resolve(root,path);
const moduleFor=name=>root&&import(pathToFileURL(file('assets/three/'+name+'.js')));
const T=await moduleFor('three.module.min'),scenery=await moduleFor('region-scenery');
const source=root&&readFileSync(file('territos/v17/three-renderer.js'),'utf8');
const near=root&&source.slice(source.indexOf('function districtPlan(stage){'),source.indexOf('  function terrain(i,e){'));
const district=root&&runInThisContext('(()=>{'+near+'\nreturn {districtPlan,mountDistrict}})()');
const stages=Array.from({length:20},(_,i)=>i+1);

check('both coastal decoration layers exclude nautical props while carrier models stay wired',()=>{
  assert.doesNotMatch(near,/buoy|sail|boat|keel|어선|등부표|돛단배|인양선|순시선/i);
  const art=readFileSync(file('assets/three/region-scenery.js'),'utf8');
  assert.doesNotMatch(art,/shipwreck|function crane|gunwale|hoist cable|porthole/i);
  assert.match(source,/function ships\(i,e,current,time,showcase\)/);
  for(const stage of stages.slice(0,5)){
    const {motion,sections}=scenery.makeScenery(stage);
    assert.equal(sections.length,4);
    for(const {side,first,count} of sections){
      const part=motion.slice(first,first+count);
      assert.ok(part.includes(6)&&part.includes(7));
      assert.equal(part.includes(14),side%2===0);
    }
  }
});

check('all 20 near sculpts stay in their swept envelopes at every camera heading',()=>{
  const cot=Math.sqrt(42**2-23**2)/23;
  const up=[0,.037,0,.037,.041,.32,0,.206,.017,.326,.069,0];
  const drift=[0,0,.058,0,0,.073,.023,.071,0,.062,0,0];
  const plans=new Set(),titles=new Set();
  for(const stage of stages){
    const {blocks,title,region}=district.districtPlan(stage);
    assert.ok(blocks.length>0&&blocks.length<=256);
    assert.deepEqual(blocks,district.districtPlan(stage).blocks);
    const lit=blocks.filter(b=>b.glow>0);
    assert.equal(new Set(lit.map(b=>b.side)).size,4);
    plans.add(JSON.stringify(lit));titles.add(title);
    for(const b of blocks){
      assert.ok(Object.values(b).every(Number.isFinite));
      assert.ok(Math.abs(b.cut||0)<=1&&b.w>0&&b.d>0&&b.h>0);
      // A cut only narrows the cross section, so the whole animated form
      // is bounded by the untapered eight corners plus its shader travel.
      const angle=b.yaw-b.side*Math.PI/2,m=b.motion;
      const w=Math.abs(b.w*Math.cos(b.tilt))+Math.abs(b.h*Math.sin(b.tilt));
      const h=b.y+up[m]+.5*(Math.abs(b.w*Math.sin(b.tilt))+Math.abs(b.h*Math.cos(b.tilt)));
      const x=.5*(Math.abs(w*Math.cos(angle))+Math.abs(b.d*Math.sin(angle)))+drift[m];
      const z=.5*(Math.abs(w*Math.sin(angle))+Math.abs(b.d*Math.cos(angle)))+drift[m];
      const across=Math.min(Math.abs(b.x),Math.abs(b.z))-x;
      const radial=Math.max(Math.abs(b.x),Math.abs(b.z))-z;
      assert.ok(across>2.5&&radial-cot*Math.max(.25,h)>4.15,'stage '+stage);
      if(region===0&&m===1)assert.ok(radial>[6.05,6.10,6.40,6.35][b.side]);
    }
  }
  assert.equal(plans.size,20);assert.equal(titles.size,20);
});

check('distant reef fans respect the existing mesh budget and clear carrier paths',()=>{
  for(const n of stages){
    const {position,color,motion,sections}=scenery.makeScenery(n);
    assert.ok(position.length/9<8500&&position.length/9>1000);
    assert.equal(position.length,color.length);
    if(n>5)continue;
    assert.deepEqual(position,scenery.makeScenery(n).position);
    for(const {side,first,count} of sections){
      const axis=side%2?2:0,sign=side<2?-1:1;
      for(let k=first;k<first+count;k++){
        const p=k*3,r=sign*position[p+axis]-(motion[k]===7?.10:0);
        const span=Math.abs(position[p+2-axis])+(motion[k]===14?.082*1.55:.10);
        const height=Math.abs(position[p+1])+(motion[k]===1?.047:0);
        assert.ok(r>7&&r>span&&r-1.54*height>4.25);
      }
    }
  }
});

check('one instanced draw with stable buffers and existing low-power, particles and warning gates',()=>{
  const prior=globalThis.CORIUM_VIEW;
  try{
    for(const stage of stages){
      const i={ground:new T.Group()},r=district.mountDistrict(T,i,stage),mesh=i.ground.children[0];
      const u=mesh.material.uniforms,shape=mesh.geometry.getAttribute('facet303');
      assert.equal(i.ground.children.length,1);
      assert.equal(shape.count,mesh.count);
      assert.equal(mesh.geometry.index.count*mesh.count/3,12*mesh.count);
      const before=[shape.version,mesh.instanceMatrix.version,mesh.instanceColor.version];
      const scene={environment:{warning:true}},initial=structuredClone(scene);
      globalThis.CORIUM_VIEW={particles:true};
      r.step({},scene,2,false,false);
      assert.equal(u.safeGlow.value,stage>15?.41:1);
      assert.equal(r.info().drift,true);
      globalThis.CORIUM_VIEW.particles=false;
      r.step({},scene,3,false,false);
      assert.equal(r.info().drift,false);
      for(const [reduced,low,showcase,step] of [[1,0,0,0],[0,1,0,0],[0,0,1,0],[0,0,0,1]]){
        i.pacing={step};
        r.step({reduced},scene,4,low,showcase);
        assert.equal(r.info().clock,0);
      }
      assert.deepEqual(before,[shape.version,mesh.instanceMatrix.version,mesh.instanceColor.version]);
      assert.deepEqual(scene,initial);
      mesh.dispose();mesh.geometry.dispose();mesh.material.dispose();
    }
  }finally{
    if(prior===undefined)delete globalThis.CORIUM_VIEW;
    else globalThis.CORIUM_VIEW=prior;
  }
});

check('coastal detail follows quality and reduced motion, with BETA rockfall timing intact',()=>{
  const prior=globalThis.CORIUM_VIEW;
  try{
    const water={uniforms:{coastShore:{},deep:{value:new T.Color()},shallow:{value:new T.Color()},
      foam:{value:new T.Color()}},fragmentShader:'#include <colorspace_fragment>'};
    const mount=stage=>{
      const material={customProgramCacheKey:()=> 'corium-mine-floor-v2',onBeforeCompile(){}};
      const i={ground:{children:[{isMesh:true,material}]},water:stage===1?water:null};
      const rim=scenery.mountScenery(T,i,{stage},()=>({}));
      const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <colorspace_fragment>'};
      material.onBeforeCompile(shader);
      return {rim,u:shader.uniforms};
    };
    const shore=mount(1);
    assert.equal(water.uniforms.ridgeDetail,shore.u.ridgeDetail);
    for(const [quality,reduced] of [['low',false],['high',true],['high',false]]){
      globalThis.CORIUM_VIEW={quality};
      shore.rim.step({reduced},{},3);
      assert.equal(water.uniforms.ridgeDetail.value,quality==='low'?0:1);
      assert.equal(water.uniforms.coastTime.value,reduced||quality==='low'?0:3);
    }
    const quarry=mount(6),rock={x:5,y:4,at:3,hp:3,maxHP:3};
    const scene={obstacles:[[5,4]],environment:{kind:'rockfall',rocks:[rock]}};
    for(const f of [0,.5,1]){
      quarry.rim.step({},scene,rock.at+fallLead+f*fallTravel);
      assert.ok(Math.abs(quarry.u.coverRock.value[0].z-f)<1e-6);
    }
  }finally{
    if(prior===undefined)delete globalThis.CORIUM_VIEW;
    else globalThis.CORIUM_VIEW=prior;
  }
});

check('quarry has only resonators and split mineral veins above the rock shelves',()=>{
  const art=readFileSync(file('assets/three/region-scenery.js'),'utf8');
  assert.doesNotMatch(near+art,/굴착기|덤프차|착암기|컨베이어|파쇄기|excavator|cableway|function digger|function ropeway/i);
  for(const stage of stages.slice(5,10)){
    const {sections,position,motion,linkage}=scenery.makeScenery(stage);
    assert.equal(linkage.length,position.length/3);
    for(const label of ['resonator','split-vein']){
      const instances=sections.filter(s=>s.label===label);
      assert.equal(instances.length,4);
      for(const {first,count} of instances){
        const ids=new Set(motion.slice(first,first+count));
        for(const id of [8,9,13])assert.ok(ids.has(id));
      }
    }
  }
});
