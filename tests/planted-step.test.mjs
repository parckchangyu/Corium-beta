import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {stridePose,bootTarget} from '../dist/territos/v17/walk-cycle.js';

const source=readFileSync(new URL('../dist/territos/v17/combat-art.js',import.meta.url),'utf8');
const position=vm.runInNewContext(source+'\nCombatArt.position');
const {sin,cos,PI,atan2,hypot}=Math;
const scale=.96*1.115;

// Use the actual distance clock. The camera and actor rotate in time space.
function sample(id,angle,t,{passing=false,reverse=false,diagonal=false}={}){
 const u={id,sx:2,sy:2,x:diagonal?3:2,y:3,stepAt:0,stepDuration:.5,passing,
   locomotion:{at:0,entry:!passing&&!reverse,exit:!passing&&!reverse}};
 const p=position(u,t*u.stepDuration);
 const from=atan2(u.x-u.sx,u.y-u.sy)-angle;
 const arc=atan2(u.x-p.x,u.y-p.y)-from,k=Math.min(1,p.progress/.32);
 p.turn=atan2(sin(arc),cos(arc));
 p.yaw=reverse?PI:from+p.turn*k*k*(3-2*k);
 p.backStep=reverse;
 p.field=true;
 const plan={delivery:{family:'shield',hand:1},temperament:'precise'};
 stridePose(plan,u,p,t,t*u.stepDuration,42,false,angle,()=>{});
 return {gait:plan.gait,p};
}

// Offset, staggered boots. Reconstruct the actual edge of contact after
// YZX sole rotation, then transform into board coordinates.
function boot({gait,p},front,relief){
 const sign=front?-gait.lead:gait.lead;
 const goal={
   set(x,y,z){Object.assign(this,{x,y,z})},
   lerp(target,t){for(const k of ['x','y','z'])this[k]+=(target[k]-this[k])*t}
 };
 const leg={sign,start:{x:sign*.14,y:.072,z:front?.06:-.172},
   h:.072,offset:.026*sign,toe:.132,heel:-.07,goal};
 bootTarget(leg,gait,scale,relief);
 const {pitch:a,roll:b,yaw:c,h,offset,heel,toe}=leg;
 function contact(edge){
   const y=-h*cos(a)-edge*sin(a),z=edge*cos(a)-h*sin(a);
   const x=offset*cos(b)-y*sin(b);
   const X=goal.x+x*cos(c)+z*sin(c),Z=goal.z-x*sin(c)+z*cos(c);
   return {x:p.x+scale*(X*cos(p.yaw)+Z*sin(p.yaw)),z:p.y+scale*(Z*cos(p.yaw)-X*sin(p.yaw)),
     height:goal.y+offset*sin(b)+y*cos(b)-(relief?.(X,Z)||0)};
 }
 return {lane:sign*goal.x,heel:contact(heel),toe:contact(toe),mid:contact((heel+toe)*.5),pitch:a};
}
const drift=(a,b)=>hypot(a.x-b.x,a.z-b.z);

test('boots keep their own side and land heel first through all eight turn directions',()=>{
 for(const id of ['A10','B04','U02','M06'])for(let n=-4;n<=4;n++)for(const diagonal of [false,true]){
   let plant,count=0;
   for(let k=0;k<50;k++){
     const step=sample(id,n*PI/4,k/50,{diagonal});
     const front=boot(step,true),rear=boot(step,false);
     assert.ok(front.lane>=.046&&rear.lane>=.046);
     const age=step.gait.f-step.gait.beats.front;
     if(age<0||age>.16)continue;
     plant??=front.heel;
     assert.ok(drift(front.heel,plant)<.03,id+' turn '+n);
     assert.ok(Math.abs(front.heel.height)<1e-6);
     count++;
   }
   assert.ok(count>=7);
 }
});

test('a late strike does not snap the knee inward at the start of the planting blend',()=>{
 for(const id of ['A12','A10','M06'])for(const angle of [-PI,PI]){
   const point=t=>boot(sample(id,angle,t),true).mid;
   const t=sample(id,angle,0).gait.beats.front-.18;
   assert.ok(drift(point(t-1e-5),point(t+1e-5))<.0002);
 }
});

test('opposite passing lanes use the curved displacement when planting a heel',()=>{
 for(const id of ['A10','U02']){
   const point=t=>boot(sample(id,0,t,{passing:true}),true).heel;
   const anchor=point(.30);
   for(let i=31;i<=38;i++)assert.ok(drift(anchor,point(i/100))<.002);
 }
});

test('a boot pivots on its toe when braking backwards',()=>{
 const point=t=>boot(sample('M06',0,t,{reverse:true}),false);
 const anchor=point(.85);
 assert.ok(anchor.pitch>.1);
 for(let i=86;i<99;i++){
   const leg=point(i/100);
   assert.ok(leg.pitch<anchor.pitch);
   assert.ok(drift(leg.toe,anchor.toe)<.002);
   assert.ok(Math.abs(leg.toe.height)<1e-6);
 }
});

test('a planted sole stays centred on the ground during a banked pivot',()=>{
 const relief=(x,z)=>.11*x-.08*z;
 for(const angle of [-PI,PI/2])for(const t of [.27,.29,.34,.39]){
   const step=sample('A10',angle,t);
   const flat=boot(step,true),banked=boot(step,true,relief);
   assert.ok(drift(flat.mid,banked.mid)<1e-7);
   assert.ok(Math.abs(flat.mid.height-banked.mid.height)<1e-7);
 }
});
