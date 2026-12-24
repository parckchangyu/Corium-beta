// Usage: node check.mjs <assembled Pages directory>
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const art=name=>import(pathToFileURL(resolve(process.argv[2],'assets/three',name+'.js')));
const {planMotion,motionMemory}=await art('union-action-polish');
const {attackFitting}=await art('armament');
const {drawSkill}=await art('skill-art');

function plan(id,{dt=.06,name='attack',hp=100,done=false,reduced=false}={}){
  const u={id,side:0,deployment:1,x:2,y:3,curhp:hp,hp:100,rng:attackFitting(id,0).range,
    strike:{at:1,beat:0},live:true,role:'전사',commandComplete:done};
  const p={field:true,x:2,y:3,yaw:0};
  const battle={elapsed:1+dt,captains:[u],troops:[],phase:'action',skillCues:[],shots:[],
    passiveCues:[],left:8,site:[0,2],teams:['union','black_comet']};
  const before=JSON.stringify(battle);
  const result=planMotion(id,u,p,1+dt,battle,{name,time:dt},{attack:.45,idle:1},motionMemory(),{reduced});
  assert.equal(JSON.stringify(battle),before);
  return result;
}
for(const [id,style] of [['U06','brake'],['B10','snap'],['U09','shoulder']]){
  const impact=plan(id);
  assert.equal(impact.impulse,style);
  assert.equal(impact.phase,'impact');
  assert(impact.offsets.chest.every(Number.isFinite));
  assert.equal(plan(id,{reduced:true}).impulse,undefined);
  assert.equal(plan(id,{name:'idle',dt:1.3,hp:15}).impulse,'wounded');
  assert.equal(plan(id,{name:'idle',dt:.53,done:true}).impulse,'restow');
  assert.equal(plan(id,{name:'idle',dt:1.3,done:true}).impulse,undefined);
}
class Point{
  constructor(x,z,y){Object.assign(this,{x,y,z})}
  clone(){return new Point(this.x,this.z,this.y)}
  lerp(p,t){for(const k of ['x','y','z'])this[k]+=(p[k]-this[k])*t;return this}
}
function paint(id,release,age,options={}){
  const marks=[],point=(...a)=>new Point(...a);
  const draw=name=>(...args)=>marks.push([name,...args]);
  const cue={id,x:2,y:2,src:{x:1,y:2},arrival:{x:1,y:2},side:0,phase:'release',...release};
  const before=JSON.stringify(cue);
  drawSkill(cue,age,{point,particles:true,color:0xffffff,physical:true,
    pulse:draw('ring'),beam:draw('line'),spark:draw('tip'),ribbon:draw('edge'),...options});
  assert.equal(before,JSON.stringify(cue));
  return marks;
}
for(const [id,release,age] of [
  ['FU03',{link:{x:3,y:2}},.12],['FB01',{snag:true},.28],
  ['SA02',{bloom:26},.32],['FM02',{link:{x:3,y:2}},.19]
]){
  const marks=paint(id,release,age),base=paint(id,{},age);
  assert(marks.length>base.length,id+' release cue');
  assert.equal(paint(id,release,2).length,0);
  assert(paint(id,release,age,{low:true}).length<=marks.length);
  assert.equal(paint(id,release,age,{reduced:true})[0][0],'ring');
  if(id==='FU03')assert(marks[0][1].x<marks[0][2].x);
  if(id==='FB01'||id==='SA02')assert(Math.abs(marks[0][1].x-1)<.5);
  if(id==='FM02')assert(marks.some(m=>m[0]==='edge'));
}
console.log('PASS weapon contacts, reduced motion, recovery, injury, four chain snapshots');
