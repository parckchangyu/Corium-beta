import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {runInNewContext} from 'node:vm';
import {polishSquadGait} from './squad-gait.mjs';

const read=name=>readFileSync(join(process.env.CORIUM_PLAYER||'.',name),'utf8');
const source=read('territos/v17/stage-renderer.js');
const roster=JSON.parse(read('assets/three/squads/manifest.json')).models;
const bridge=readFileSync(new URL('./poses.js',import.meta.url),'utf8');
const slice=(a,b)=>{
  const i=source.indexOf(a),j=source.indexOf(b,i);
  assert.ok(i>=0&&j>i,a);
  return source.slice(i,j);
};
// Invoke the real packaged pose solver and Unity projection. Only the mesh
// loader, height sample and vector storage are replaced with flat fixtures.
const frame=runInNewContext(`
  ${bridge}
  const TAU=Math.PI*2,clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
  const height=()=>0,pos=(e,x,y)=>({x,y:0,z:y});
  const FieldRig={sample:${slice('function sample(n,t,step,air','  return {bind,create,sample}')}};
  ${slice('const human=.72,heights=', '  function elite(row,faction)')}
  ${slice('function pose(n,row,u,m,p,e,time,current,exit,goal)', '  function info(i){')}
  (i,e,current,u,row,p,t)=>{
    function run(){frame(i,e,current,u,row.faction,p,t);return CoriumStagePoses(i,e)}
    request=()=>row.model;
    return run();
  }
`,{request:null});
function vec(){
  return {x:0,y:0,z:0,copy(p){this.set(p.x,p.y,p.z)},set(x,y,z){Object.assign(this,{x,y,z})},setScalar(v){this.set(v,v,v)}};
}
const node=()=>({position:vec(),rotation:vec(),scale:vec(),visible:true,userData:{unitArt:{}}});
function fixture({faction='union',role='fire',tier=1,locomotion='foot'}={}){
  const members=Array.from({length:4-tier},(_,index)=>({index,hp:30,progress:0}));
  const u={x:1,y:2,ix:1,iy:1,serial:1,side:0,tier,role,members,rng:role==='rush'||role==='guard'?1:2};
  const tank=locomotion==='track'||locomotion==='wheel';
  const model={locomotion,depth:.4,bind:{points:Array.from({length:7},vec),hull:tank,wing:locomotion==='hover',beast:locomotion==='beast'}};
  const platoon=members.map(({index})=>({index,h:.66,model,tank,deck:node(),pivot:node(),shadow:node(),swing:node(),flash:node(),
    skeleton:{bones:Array.from({length:7},node)},seed:34+331*index,delay:.12+.09*index,rate:.91+.08*index}));
  const row={g:node(),cargo:node(),tier,role,faction,model,platoon};
  const i={stack:new Map(),actorsByUnit:new Map([[u,row]]),ships:[]},e={};
  return {u,i,e,platoon,at:(t,p={x:u.x,y:u.y})=>frame(i,e,{elapsed:t,mines:[[1,3]]},u,row,p,t)};
}
test('the packaged renderer uses one member movement pass',()=>{
  assert.ok(source.includes('The formation follows the route.'));
  assert.ok(polishSquadGait(source)===source);
});
test('every member crosses once in 0.5 seconds, with stagger and fixed foot plants',()=>{
  assert.equal(roster.length,84);
  for(const spec of roster){
    const a=fixture(spec),before=JSON.stringify(a.u);
    const poses=k=>a.at(k/60,{x:1,y:1+k/30,moving:true,travel:k/30});
    const start=poses(0),ys=start.map(v=>v.y);
    for(let k=1;k<=30;k++){
      const p=poses(k);
      p.forEach((v,j)=>{
        assert.ok([v.x,v.y,v.yaw,v.dx,v.dy,v.dz,v.pitch,v.twist,v.roll,v.scale].every(Number.isFinite));
        assert.ok(v.y>ys[j]);ys[j]=v.y;
      });
      if(k===15)assert.equal(new Set(p.map((v,j)=>(v.y-start[j].y).toFixed(4))).size,p.length);
    }
    ys.forEach((y,j)=>assert.ok(Math.abs(y-start[j].y-1)<1e-7));
    assert.equal(JSON.stringify(a.u),before);
  }
});
test('opposite targets turn soldiers independently without pulling the formation around',()=>{
  const {u,i,at}=fixture();
  u.mode='combat';
  const base=at(0);
  u.members[0].strike={at:.05,tx:2,ty:2};u.members[1].strike={at:.22,tx:0,ty:2};
  const p=at(.05);
  assert.ok(p[0].dz<0&&p[0].yaw>0&&p[0].yaw<90);
  assert.equal(Math.abs(p[1].dz),0);assert.equal(Math.abs(p[1].yaw),0);
  assert.deepEqual(at(.05),p);
  for(let k=4;k<=36;k++)at(k/60);
  const last=at(.6);
  assert.ok(last[0].yaw>60&&last[1].yaw< -60);
  last.forEach((v,j)=>{assert.equal(v.x,base[j].x);assert.equal(v.y,base[j].y);assert.equal(Math.abs(v.dz),0)});
  i.stack.set(u,{x:.15,y:0});
  const next=at(.616);
  assert.ok(next[0].x>last[0].x&&next[0].x-last[0].x<.04);
});
test('melee has a single forward contact, while reduced motion keeps the formation still',()=>{
  const {u,e,at,platoon}=fixture({role:'rush'});
  u.mode='combat';u.members[0].strike={at:1,tx:1,ty:3,melee:true};
  const p=at(1);
  assert.ok(p[0].dz>0);assert.ok(!platoon[0].flash.visible);
  assert.ok(at(1.2)[0].dz<p[0].dz);assert.equal(at(1.6)[0].dz,0);
  e.reduced=true;u.mode='to';
  const moving={x:1,y:1.5,moving:true,travel:.5};
  assert.deepEqual(at(2,moving),at(2.5,moving));
});
