import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fieldRatio,combatDensity,crowdGain} from './load.mjs';
import {hullImpulse,finaleStrokes} from './cinema.mjs';

test('the optional effects and mix controls reached the packaged player',()=>{
  const read=name=>readFileSync(join(process.env.CORIUM_PLAYER,'territos/v17',name+'.js'),'utf8');
  const renderer=read('three-renderer'),sound=read('sound');
  for(const fn of [hullImpulse,finaleStrokes,fieldRatio])assert.ok(renderer.includes(fn.toString()));
  for(const fn of [combatDensity,crowdGain])assert.ok(sound.includes(fn.toString()));
  assert.ok(renderer.includes('!e.preview)finaleStrokes(i,current,time,paint)'));
  assert.ok(sound.includes('crowdGain(voice,density)'));
});

test('30/60fps pacing ignores pauses, skips single hitches and recovers without flicker',()=>{
  const scene=Object.freeze({phase:'action'}),i={current:scene};
  let t=0;
  const tick=(ms,n,hz=60,active=true,base=2)=>{
    let r;
    while(n--)r=fieldRatio(i,scene,base,t+=ms,hz,active);
    return r;
  };
  assert.equal(tick(34,100,30),2);
  assert.equal(tick(33,29),2);
  assert.equal(tick(5000,1),2);
  assert.equal(tick(60,29),2);
  assert.equal(tick(33,1),1.74);
  assert.equal(tick(33,60),1.5);
  assert.equal(tick(16,250,60,false),1.5);
  assert.equal(tick(16,179),1.5);
  assert.equal(tick(16,2),1.74);
  assert.equal(tick(16,180),2);
  assert.equal(tick(54,80,60,true,1.1),1);
  assert.equal(tick(55,90,60,true,.88),.88);
});

test('dense exchanges prioritise attack, skill and alarm over background work',()=>{
  const crowd=Array.from({length:10},(_,n)=>({kind:'step',rank:0,layers:new Set([n]),battle:true,started:2}));
  assert.equal(combatDensity(crowd.slice(0,3),2),0);
  assert.equal(combatDensity(crowd,2),1);
  assert.ok(combatDensity(crowd,2.5)<.5);
  const level=(kind,rank,battle=true)=>crowdGain({kind,rank,battle},1);
  assert.ok(level('step',0)<level('receive/hit',2));
  assert.ok(level('receive/hit',2)<level('weapon/blade',1));
  assert.equal(level('cin/FU05/release',4),1);
  assert.equal(level('ultimate/impact',5),1);
  assert.equal(level('alarm',6),1);assert.equal(level('select',0,false),1);
});

test('opposite hull strikes give opposite kicks and stop at rest or in reduced motion',()=>{
  const at=3,p={wx:3,wy:4},hit={at,amount:80,from:{x:3,y:2}};
  const e={state:{hullHits:[hit]},time:3.12};
  const first=hullImpulse(e,0,p,0);
  hit.from.y=6;
  assert.ok(first.pitch>0);assert.equal(hullImpulse(e,0,p,0).pitch,-first.pitch);
  assert.ok(hullImpulse(e,0,p,Math.PI/2).roll<0);
  assert.equal(hullImpulse({...e,reduced:true},0,p,0),undefined);
  assert.equal(hullImpulse({...e,time:3.58},0,p,0),undefined);
});

class Point{
  constructor(x,y,z){Object.assign(this,{x,y,z})}
  clone(){return new Point(this.x,this.y,this.z)}
  lerp(v,t){for(const k of ['x','y','z'])this[k]+=(v[k]-this[k])*t;return this}
}
test('four distinct captain silhouettes and hull waves use finite paths and spare strips only',()=>{
  const unit={live:true,side:0,deployment:4},p=new Point(1,.1,2);
  const i={actorsByUnit:new Map([[unit,{g:{visible:true,position:p}}]])};
  const tiles=[{x:2,y:2},{x:1,y:3},{x:3,y:3}];
  const s={captains:[unit],phase:'action',elapsed:2,carrierHP:[800,0],teams:['union','astra']};
  const paths=[];
  const paint={low:false,reduced:false,particles:true,point:(x,y,h)=>new Point(x,h,y),
    hull:side=>new Point(side?5:-5,.4,1),ribbon:{extra(path,width,tint,alpha){
      assert.ok(width>0&&tint>0&&alpha>0&&alpha<=1);
      const points=[0,.25,.5,.75,1].map(path);
      for(const pt of points)assert.ok(Object.values(pt).every(Number.isFinite));
      paths.push(points);return true;
    }}};
  const first=new Set();
  for(const faction of ['union','astra','monarch','black_comet']){
    const cue={faction,tiles,at:1,side:0,caster:4,x:1,y:2};
    s.ultimateCues=[cue,cue,cue];paths.length=0;
    for(const opts of [{low:true},{reduced:true},{particles:false}])finaleStrokes(i,s,1.8,{...paint,...opts});
    finaleStrokes(i,s,4,paint);assert.equal(paths.length,0);
    finaleStrokes(i,s,1.8,paint);assert.equal(paths.length,8);
    first.add(JSON.stringify(paths[0]));
  }
  assert.equal(first.size,4);
  s.phase='ended';paths.length=0;
  finaleStrokes(i,s,2.4,paint);assert.equal(paths.length,4);
  finaleStrokes(i,s,3.25,paint);assert.equal(paths.length,4);
  assert.deepEqual(p,new Point(1,.1,2));
});

import {gradeInlay} from './uniform.mjs';
test('armour inlays progress at ten-level thresholds and gold survives reset',()=>{
  assert.deepEqual([1,9,10,19,20,29,30].map(n=>gradeInlay(n,false)),[0,0,1,1,2,2,3]);
  assert.equal(gradeInlay(1,true),4);
  assert.equal(gradeInlay(undefined,false),0);
  const loader=readFileSync(join(process.env.CORIUM_PLAYER,'assets/three/elite-glb-loader-v1.js'),'utf8');
  assert.ok(loader.includes(gradeInlay.toString()));
  assert.ok(loader.indexOf(gradeInlay.toString())<loader.indexOf('export async function loadEliteArt('),
    'gradeInlay must be visible to both the dossier and field animation paths');
  assert.ok(loader.includes('shader.uniforms.inlay=inlay;'));
});
