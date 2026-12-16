// Run from the repository root with the same unpacked three@0.180.0
// package as build-three-pages.mjs. No network or WebGL required.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {surface} from '../../dist/territos/v17/region-art.mjs';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {firstBoot,bootBeats} from '../../dist/territos/v17/walk-cycle.js';
import {basicRange} from '../../dist/territos/v17/basic-attacks.js';
import {selectEliteMotion} from '../../dist/territos/v17/elite-motion-events.js';
import {isolateFootWeights} from '../../dist/territos/v17/elite-performance.js';
import {ROSTER_MOTION,makePoseRig,applyPolishedPose} from '../../dist/territos/v17/union-action-polish.js';

const moduleAt=path=>import(pathToFileURL(resolve(process.argv[2]||'node_modules/three',path)));
const T=await moduleAt('build/three.module.js');
const {GLTFLoader}=await moduleAt('examples/jsm/loaders/GLTFLoader.js');
const loader=new GLTFLoader(),v=new T.Vector3();
const span=series=>Math.max(...series)-Math.min(...series);

async function actor(id,depth=.012){
 const folder=id.startsWith('M')?'monarch':'roster-v4';
 const bytes=await readFile('source-assets/three/'+folder+'/'+id+'.glb');
 // Avoid texture decoding in Node. Preserve the binary data and all
 // original positions, skin weights, animation channels and poses.
 const size=bytes.readUInt32LE(12),json=JSON.parse(bytes.subarray(20,20+size));
 delete json.textures;delete json.images;delete json.samplers;
 json.materials=json.materials.map(()=>({}));
 bytes.write(JSON.stringify(json).padEnd(size,' '),20,size);
 const {scene,animations}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
 const body=new T.Group(),g=new T.Group();
 g.scale.setScalar(.96);g.userData.unitArt={};g.add(body);body.add(scene);
 scene.traverse(m=>{if(m.isSkinnedMesh)isolateFootWeights(m.geometry,id)});
 const clips=new Map(animations.map(c=>[c.name,c]));
 const durations=Object.fromEntries(animations.map(c=>[c.name,c.duration]));
 const polish=makePoseRig(T,scene,clips,id);
 const row={body,g,external:{polish,durations}};
 const {mesh}=polish.feet[0],{position:p,skinIndex:j,skinWeight:w}=mesh.geometry.attributes;
 // Sample all low vertices independently of the runtime support-point cache.
 const soles=['right_foot','left_foot'].map(name=>{
   const foot=mesh.skeleton.bones.findIndex(b=>b.name===name);
   const points=[];
   for(let i=0;i<p.count;i++)for(let k=i*4;k<i*4+4;k++){
     if(j.array[k]===foot&&w.array[k]>.85)points.push(i);
   }
   const floor=Math.min(...points.map(i=>p.getY(i)));
   const patch=points.filter(i=>p.getY(i)<floor+depth);
   assert.ok(patch.length,id+' '+name);
   return (grade,travel)=>{
     let x=0,y=Infinity,z=0;
     for(const i of patch){
       mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld);
       x+=v.x;z+=v.z;
       const level=grade?grade(v.x,v.z-travel):0;
       y=Math.min(v.y-level,y);
     }
     return {x:x/patch.length,y,z:z/patch.length};
   };
 });
 const hip=polish.nodes.get('pelvis'),head=polish.nodes.get('head');
 const u={id,live:true,rng:basicRange(id),side:0,deployment:1,sx:2,x:2};
 const battle={phase:'action',captains:[u]};
 return (at,stepDuration,travel,continuous,footRelief,plane=footRelief)=>{
   const time=at+travel*stepDuration;
   Object.assign(u,{stepDuration,sy:0,y:1,stepAt:at,locomotion:{at,entry:continuous,exit:continuous,index:1}});
   const p={footRelief,field:true,moving:true,x:2,y:travel,travel,progress:travel,yaw:0};
   g.position.z=travel;
   const motion=selectEliteMotion(u,p,time,battle,durations,{});
   assert.ok(applyPolishedPose(T,row,u,p,time,battle,motion,{}),id);
   const [r,l]=soles.map(sample=>sample(plane,travel));
   return {r,l,roll:hip.rotation.z*180/Math.PI,headX:head.matrixWorld.elements[12]};
 };
}

const results=[],slopes=[],ids=Object.keys(ROSTER_MOTION);
assert.equal(ids.length,80);
for(const id of ids){
 const pose=await actor(id);
 for(const [at,d,continuous] of [[0,.5,true],[1,.3,true],[2,.5,false]]){
   const series=Array.from({length:101},(_,i)=>pose(at,d,i/100,continuous));
   const beats=bootBeats({id,side:0,stepAt:at,locomotion:{at}});
   const drift=(side,i,span=22)=>{
     const a=series[i][side],b=series[i+span][side];
     return Math.hypot(a.x-b.x,a.z-b.z);
   };
   const [lead,rear]=firstBoot(id)>0?['r','l']:['l','r'];
   const result={id,d,continuous,first:drift(lead,27),second:drift(rear,77),
     // Keep the original windows above, and measure each boot's own
     // planted interval with room for the heel roll and the final brake.
     contact:Math.max(Math.abs(series[Math.ceil(100*beats.front)][lead].y),
       Math.abs(series[Math.ceil(100*beats.rear)][rear].y)),
     leadPlant:drift(lead,Math.round(100*beats.front)+2,18),
     rearPlant:drift(rear,Math.round(100*beats.rear)+2,18),
     roll:span(series.map(s=>s.roll)),head:span(series.map(s=>s.headX)),
     ground:Math.max(...series.map(({r,l})=>Math.abs(Math.min(r.y,l.y))))};
   const why=JSON.stringify(result);
   assert.ok(result.roll<2&&result.head<.04&&result.ground<.004,why);
   assert.ok(result.first<.004&&result.second<(continuous?.004:.05),why);
   assert.ok(result.contact<.004&&result.leadPlant<.004&&result.rearPlant<(continuous?.004:.05),why);
   for(const side of ['r','l'])assert.ok(Math.max(...series.map(s=>s[side].y))>.032,why);
   results.push(result);
 }
 // Compare the skinned soles against an independent sloped plane. Check
 // both directions and lateral banks, then return to flat ground.
 for(const [x,z] of [[.06,.15],[-.06,-.15],[.13,0],[-.13,0],[0,0]]){
   const grade=x||z?(dx,dz)=>x*dx+z*dz:null;
   const series=Array.from({length:41},(_,i)=>pose(3+slopes.length%5,.5,i/40,true,grade));
   const ground=Math.max(...series.map(({r,l})=>Math.abs(Math.min(r.y,l.y))));
   const rise=['l','r'].map(k=>Math.max(...series.map(s=>s[k].y)));
   const why=JSON.stringify({id,x,z,ground,rise});
   assert.ok(ground<.012&&Math.min(...rise)>.025,why);
   slopes.push(ground);
 }
}
for(const [d,continuous] of [[.5,true],[.3,true],[.5,false]]){
 const subset=results.filter(r=>r.d===d&&r.continuous===continuous);
 const stats={d,continuous,models:subset.length};
 for(const key of ['first','second','contact','leadPlant','rearPlant','roll','head','ground']){
   const values=subset.map(r=>r[key]).sort((a,b)=>a-b);
   stats[key]={median:(values[39]+values[40])/2,max:values.at(-1)};
 }
 console.log(JSON.stringify(stats));
}
console.log(JSON.stringify({slopeChecks:slopes.length,worstContact:Math.max(...slopes)}));

// Also exercise the renderer's actual model-to-board projection. The
// comparison uses world coordinates, independent of the sampled IK targets.
const read=name=>readFile('dist/territos/v17/'+name+'.js','utf8');
globalThis.TerrainRelief=vm.runInNewContext(
 (await read('terrain/relief-data'))+'\n'+(await read('terrain-relief'))+'\nTerrainRelief',{atob});
const renderer=await read('three-renderer');
const section=(from,to)=>{
 const start=renderer.indexOf(from),end=renderer.indexOf(to,start);
 assert.ok(start>=0&&end>start,from);
 return renderer.slice(start,end);
};
const {heightAt,footRelief,HEIGHT}=vm.runInNewContext([
 section('  const preview=', '  const fleet='),
 section('  function heightAt(', '  const isCoast='),
 section('  function height(e,','  function pos('),
 '({heightAt,footRelief,HEIGHT})'
].join('\n'),{heightData:JSON.parse(await readFile('source-assets/three/stage1.json','utf8')).heights});
const four=await Promise.all(['U03','B08','A17','M01'].map(id=>actor(id,.034)));
const contacts=[];
for(let stage=1;stage<=20;stage++){
 const standingHeight=stage<=5?heightAt:surface(stage).standingHeight;
 const edges=[];
 for(let cell=0;cell<64;cell++)for(const [dx,dy] of [[1,0],[0,1],[-1,0],[0,-1]]){
   const x=cell%8,y=Math.floor(cell/8);
   if(x+dx<0||x+dx>7||y+dy<0||y+dy>7)continue;
   const rise=Math.abs(standingHeight(x,y)-standingHeight(x+dx,y+dy));
   edges.push({x,y,dx,dy,rise});
 }
 // Sample twelve steep directed edges, regardless of occupancy.
 edges.sort((a,b)=>b.rise-a.rise);
 for(const {x,y,dx,dy} of edges.slice(0,12)){
   for(const f of [.27,.32,.38,.43,.49,.77,.82,.88,.93,.99]){
     const cx=x+dx*f,cy=y+dy*f,base=standingHeight(cx,cy);
     const g={position:{x:cx-3.5,z:cy-3.5},rotation:{y:Math.atan2(dx,dy)},scale:{y:.96}};
     const sample=footRelief({surface:{standingHeight}},g);
     const plane=(a,b)=>(standingHeight(cx+dy*a+dx*b,cy-dx*a+dy*b)-base)/HEIGHT;
     for(const pose of four){
       const {l,r}=pose(1,.5,f,true,sample,plane);
       const gap=Math.abs(Math.min(l.y,r.y));
       assert.ok(gap<.012,JSON.stringify({stage,x,y,dx,dy,f,gap}));
       contacts.push(gap);
     }
   }
 }
}
console.log(JSON.stringify({stages:20,samples:contacts.length,worstTerrainGap:Math.max(...contacts)}));
