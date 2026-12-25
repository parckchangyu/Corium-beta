import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {districtPlan,mountDistrict} from './district.mjs';
import {districtSun,recordFalls,mineralScar,activityWeather,marginWeather} from './field.mjs';

const player=process.env.CORIUM_PLAYER;
const moduleFor=name=>import(pathToFileURL(resolve(player,'assets/three',name+'.js')));
const stages=Array.from({length:20},(_,k)=>k+1);
const plans=stages.map(districtPlan);

test('271–274 · 20 distinct exterior assemblies, independent of simulation state',()=>{
  assert.deepEqual(stages.map(districtPlan),plans);
  assert.equal(new Set(plans.map(p=>p.title)).size,20);
  assert.equal(new Set(plans.map(p=>JSON.stringify(p.blocks))).size,20);
  for(const [k,p] of plans.entries()){
    assert.equal(p.variant,k%5);
    assert.equal(p.region,Math.floor(k/5));
    assert.equal(new Set(p.blocks.map(b=>b.side)).size,4);
    for(const m of [[1,2,3],[4,5],[6,7],[8,9]][p.region]){
      assert.ok(p.blocks.some(b=>b.motion===m));
    }
  }
  for(const bad of [0,1.5,21,NaN])assert.throws(()=>districtPlan(bad),RangeError);
});

test('275 · four light angles and five distinct variations preserve the shadow range',()=>{
  const suns=stages.map(districtSun);
  assert.equal(new Set(suns.map(s=>s.gain)).size,4);
  assert.equal(new Set(suns.map(s=>s.y)).size,20);
  for(const s of suns){
    assert.ok(s.gain>=.70&&s.gain<=.92);
    assert.ok(s.y>8&&s.y<13&&s.x<0);
  }
});

test('276 · falling material only settles on contact and each event records once',()=>{
  const s={environment:{cues:[{type:'fall',at:1,x:3,y:4},{type:'break',at:2,x:5,y:3},{type:'warning',at:0}]}};
  const before=structuredClone(s),seen=new WeakSet(),records=[];
  for(const t of [1,1.72,1.73])recordFalls(s,t,seen,(...r)=>records.push(r));
  assert.equal(records.length,0);
  for(const t of [1.74,1.76,2,2.22])recordFalls(s,t,seen,(...r)=>records.push(r));
  assert.deepEqual(records.map(r=>[r[0],r[2],r[3].broken]),[['talus',1.74,false],['talus',2,true]]);
  assert.deepEqual(s,before);
  const marks=[],air=[],m={kind:'talus',round:1,x:3,y:4,seed:1,at:1.74};
  const paint=t=>mineralScar(m,1,t,1,(...v)=>marks.push(v),(...v)=>air.push(v),true);
  paint(1.739);assert.equal(marks.length,0);
  paint(1.8);assert.equal(marks.length,18);assert.equal(air.length,5);
  paint(2.7);assert.equal(air.length,5);
});

test('276 · repeated hits add directional chips, fade over three rounds, respect particle limits',()=>{
  const m={kind:'wear',at:1,x:2,y:3,seed:4,bearing:0,contactAt:3,count:4,round:1};
  const chips=[],air=[];
  for(const round of [1,2,3,4]){
    mineralScar(m,round,3.05,2,(...v)=>chips.push(v),(...v)=>air.push(v),false);
  }
  assert.equal(chips.length,24);
  assert.equal(air.length,0);
  assert.ok(chips[0][6]>chips[8][6]&&chips[8][6]>chips[16][6]);
  assert.ok(chips.every(v=>v[0]>m.x&&v.every(Number.isFinite)));
});

test('277 · regional weather is deterministic, bounded and away from the tactical grid',()=>{
  const forecasts=stages.map(stage=>{
    const air=[];
    marginWeather(Math.floor((stage-1)/5),stage,2.34,{power:.83},(...v)=>air.push(v));
    assert.equal(air.length,16);
    for(const v of air){
      assert.ok(v.every(Number.isFinite));
      assert.ok(Math.max(Math.abs(v[0]),Math.abs(v[2]))>4.3);
      assert.ok(v[6]>=0&&v[6]<=1);
    }
    return air;
  });
  assert.equal(new Set(forecasts.map(v=>v[0][5])).size,4);
});

test('278 · mine and carrier disturbances are tied to the worker, hull, and visible damage',()=>{
  const ship={g:{position:{x:-3.5,z:0},visible:true},thrust:0};
  const i={ships:[ship]},s={carrierHP:[500,800],mines:[[1,2]],troops:[{x:1,y:3,hp:15,mine:0}]};
  const chips=[],air=[],draw=()=>activityWeather(i,s,1.25,2,(...v)=>chips.push(v),(...v)=>air.push(v),{x:.7,z:.4});
  draw();assert.equal(air.length,0);
  s.hullHits=[{at:1}];draw();assert.ok(air.length>0&&air.length<=5);
  air.length=0;s.carrierHP[0]=0;draw();assert.equal(air.length,0);
  s.troops[0].chippedAt=1;draw();
  assert.equal(air.length,3);assert.equal(chips.length,3);
  assert.ok(chips.every(v=>Math.hypot(v[0]-1,v[1]-2)<.43));
  s.troops[0].hidden=true;draw();assert.equal(chips.length,3);
});

test('279 · worst-case animated bounds keep all four frontages and all orbit angles clear',()=>{
  // A vertical pixel projects at most cot(elevation) cells toward the board
  // on either axis, regardless of camera azimuth. Include every motion range.
  const cot= Math.sqrt(42**2-23**2)/23;
  const rise=[0,.037,0,.037,.041,.32,0,.206,.017,.326,.069,0];
  const drift=[0,0,.058,0,0,.073,.023,.071,0,.062,0,0];
  for(const {blocks,region} of plans)for(const b of blocks){
    assert.ok(Object.values(b).every(Number.isFinite));
    assert.ok(b.w>0&&b.d>0&&b.h>0);
    const a=b.yaw-b.side*Math.PI*.5,m=b.motion;
    const w=Math.abs(b.w*Math.cos(b.tilt))+Math.abs(b.h*Math.sin(b.tilt));
    const h=.5*(Math.abs(b.w*Math.sin(b.tilt))+Math.abs(b.h*Math.cos(b.tilt)))+b.y+rise[m];
    const halfWidth=(Math.abs(w*Math.cos(a))+Math.abs(b.d*Math.sin(a)))*.5+drift[m];
    const halfDepth=(Math.abs(w*Math.sin(a))+Math.abs(b.d*Math.cos(a)))*.5+drift[m];
    const across=Math.min(Math.abs(b.x),Math.abs(b.z))-halfWidth;
    const radial=Math.max(Math.abs(b.x),Math.abs(b.z))-halfDepth;
    assert.ok(across>2.5&&radial-cot*Math.max(h,.25)>4.15);
    if(region===0&&m===1)assert.ok(radial>[6.05,6.10,6.40,6.35][b.side]);
  }
});

test('280 · one fixed instanced batch for every district, maximum 3,072 triangles',()=>{
  for(const p of plans)assert.ok(p.blocks.length>0&&p.blocks.length*12<=3072);
});

test('280 · assembled renderer honours motion, adaptive quality, no-particle and preview modes',
  {skip:!player},async()=>{
    const T=await moduleFor('three.module.min');
    const prior=globalThis.CORIUM_VIEW;
    try{
      globalThis.CORIUM_VIEW={particles:true};
      for(const n of stages){
        const i={ground:new T.Group()},m=mountDistrict(T,i,n),mesh=i.ground.children[0];
        const scene={environment:{cues:[{type:['none','fall','bloom','pulse'][m.info().region],at:1}]}};
        const before=structuredClone(scene);
        assert.equal(i.ground.children.length,1);
        assert.ok(mesh.isInstancedMesh&&mesh.userData.ownGeometry&&mesh.userData.ownMaterial);
        assert.ok(mesh.material.transparent&&mesh.userData.noCast);
        assert.equal(mesh.geometry.getAttribute('action').count,mesh.count);
        const versions=[mesh.instanceMatrix.version,mesh.instanceColor.version];
        m.step({},scene,1.5,false,false);assert.ok(m.info().clock>0&&m.info().drift);
        if(n>5)assert.equal(m.info().response,1);
        for(const [reduced,low,showcase,step] of [[1,0,0,0],[0,1,0,0],[0,0,1,0],[0,0,0,1]]){
          i.pacing={step};
          m.step({reduced},scene,1.5,low,showcase);
          assert.equal(m.info().clock,0);assert.equal(m.info().response,0);assert.equal(m.info().drift,false);
        }
        i.pacing=null;globalThis.CORIUM_VIEW.particles=false;
        m.step({},scene,1.5,false,false);assert.equal(m.info().drift,false);
        globalThis.CORIUM_VIEW.particles=true;
        assert.deepEqual([mesh.instanceMatrix.version,mesh.instanceColor.version],versions);
        assert.deepEqual(scene,before);
        mesh.dispose();mesh.geometry.dispose();mesh.material.dispose();
      }
      const renderer=readFileSync(resolve(player,'territos/v17/three-renderer.js'),'utf8');
      assert.match(renderer,/i\.district=e\.master&&!e\.preview/);
      assert.equal(renderer.split('i.district?.step(').length,2);
    }finally{if(prior===undefined)delete globalThis.CORIUM_VIEW;else globalThis.CORIUM_VIEW=prior}
  });

test('280 · packaged history merges hits and clears on match or replay clock reset',
  {skip:!player},async()=>{
    const {groundHistory}=await moduleFor('field-weather');
    const history=groundHistory(),u={live:true,x:4,y:5};
    const hit={result:'hit',x:4,y:5,sx:3,sy:5,at:1};
    const state={captains:[u],round:1,elapsed:1,environment:{cues:[]}};
    u.impact=hit;
    for(let k=0;k<2;k++)history.sample(state,1);
    assert.equal(history.sample(state,1).traces[0].count,1);
    u.impact={...hit,at:1.3};state.elapsed=1.3;
    const m=history.sample(state,1.3).traces[0];
    assert.deepEqual([m.count,m.contactAt,m.bearing],[2,1.3,0]);
    state.elapsed=.25;assert.equal(history.sample(state,.25).traces.length,0);
    state.elapsed=1.7;assert.equal(history.sample(state,1.7).traces.length,1);
    assert.equal(history.sample({...state,captains:[]},2).traces.length,0);
  });
