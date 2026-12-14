import {selectEliteMotion} from '../dist/territos/v17/elite-motion-events.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import {flight,packFlight,stageArrivals,LAND,DOCK} from '../dist/territos/v17/deployment.js';
import {ROSTER_MOTION,planMotion,motionMemory} from '../dist/territos/v17/union-action-polish.js';
import {fitting} from '../dist/territos/v17/armament.js';
import {mineBeat,restCycle} from '../dist/territos/v17/crew-motion.js';
class Point{
 constructor(x,y,z){Object.assign(this,{x,y,z})}
 clone(){return new Point(this.x,this.y,this.z)}
 lerp(q,k){for(const x of ['x','y','z'])this[x]+=(q[x]-this[x])*k;return this}
}
const diff=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const berth=(faction,side=0)=>({at:7,origin:new Point(3,.82,2.4),ground:new Point(1,.4,.2),scale:.92,dropHeight:1.38,yaw:-2.403,faction,side});
const paint={particles:true,spark(){},ribbon(){},pulse(){},beam(){}};
const art=(h,age,settings=paint,owners=new Map([[{entryAt:7},{spawnFacing:h}]]),packs=new Set())=>{
 const parts=[];
 stageArrivals(h.at+age,settings,owners,(name,p,...a)=>{
   assert.ok([p.x,p.y,p.z,...a.flat()].every(Number.isFinite));
   parts.push(name);
 },packs);
 return parts;
};
test('four entrances coincide with their tile at contact, then let the rig recover',()=>{
 for(const [faction,key,age] of [['union','dust',.71],['black_comet','pack',.31],['astra','sigil',.31],['monarch','gilt',.31]]){
   const h=berth(faction),p=flight(h,LAND);
   assert.ok(diff(p.foot,h.ground)<1e-7);assert.equal(p.size,1);
   assert.ok(art(h,age).includes(key));assert.deepEqual(art(h,age,{...paint,reduced:true}),[]);
   for(const f of [-1,1.4,4])assert.deepEqual(art(h,f),[]);
   if(faction==='astra')assert.equal(flight(h,.04).size,0);
 }
});
test('Black Comet detaches continuously, survives a change of owner position, follows its own moving hull, then disappears',()=>{
 const dock=new Point(-3,2,-1);
 for(const side of [0,1]){
   const h=berth('black_comet',side),copy=JSON.stringify(h);
   const a=packFlight(h,LAND-1e-7,dock),b=packFlight(h,LAND,dock);
   assert.ok(!a.back&&b.back&&diff(a.p,b.p)<1e-5);
   const c=packFlight(h,DOCK,dock);assert.ok(diff(c.p,dock)<1e-7);assert.equal(c.size,0);
   const world={...paint,hull:s=>{assert.equal(s,side);return dock}},packs=new Set();
   assert.equal(art(h,.35,world,undefined,packs).filter(k=>k==='pack').length,1);
   assert.equal(art(h,.83,world,new Map(),packs).filter(k=>k==='pack').length,1);
   assert.equal(art(h,DOCK+.02,world,new Map(),packs).length,0);
   assert.equal(packs.size,0);assert.equal(JSON.stringify(h),copy);
 }
});
test('all 80 use four successive deliveries with stable windup, contact, repeat and reset',()=>{
 const d={idle:2.4,attack:.52,walk:.6,deploy:.7,critical:.68};
 for(const id of Object.keys(ROSTER_MOTION)){
   const memory=motionMemory(),names=new Set(),walk=new Set();
   const sample=(u,now,name,time)=>planMotion(id,u,{},now,{}, {name,time},d,memory);
   for(let j=0;j<5;j++){
     const wind=sample({windup:{at:j+.8,duration:.2}},j+.95,'idle',0);
     const u=Object.freeze({strike:{at:j+1,duration:.26}});
     const hit=sample(u,j+1,'attack',0);
     assert.equal(wind.variant,hit.variant,id);assert.equal(hit.variantIndex,j%4);
     assert.equal(sample(u,j+1,'attack',0).variant,hit.variant);
     names.add(hit.variant);
   }
   assert.equal(names.size,4,id);
   assert.equal(sample({strike:{at:1}},1,'attack',0).variantIndex,0);
   for(let j=0;j<4;j++)walk.add(JSON.stringify(sample({},1.35+.60*j,'walk',.15).offsets));
   assert.equal(walk.size,4,id);
   for(const idSkill of ['C04','C07','C09']){
     const skill=planMotion(id,{},{},6,{}, {name:idSkill==='C09'?'dodge':'skill',skillId:idSkill,time:.08},d,memory);
     assert.equal(skill.delivery.family,fitting(id,0).family);
   }
 }
 assert.deepEqual([0,1,2,3].map(i=>fitting('M08',i).thrust),[false,false,false,true]);
 assert.deepEqual([0,1,2,3].map(i=>fitting('M06',i).thrust),[true,true,false,true]);
 for(const i of [0,1,2,3])assert.ok(fitting('U08',i).thrust&&!fitting('U01',i).cut);
});
test('a crowded mine changes the time of contact with no extra cycles or elapsed-time drift',()=>{
 const u=Object.freeze({progress:.54,workRate:.5,variant:0,serial:1});
 assert.ok(Math.abs(mineBeat(u,1.2,{elapsed:1}).hit-1)<1e-9);
 assert.deepEqual(mineBeat(u,91,{cycles:1.64,contact:.64}),mineBeat(u,9,{cycles:1.64,contact:.64}));
 const variants=new Set();
 for(let i=0;i<4;i++){
   const v=mineBeat(u,0,{cycles:i+.64,contact:.64});
   assert.ok(Math.abs(v.hit-1)<1e-7);variants.add(v.i);
 }
 assert.equal(variants.size,4);
});

test('Monarch unfolds the visible 20 rigs without spawning a separate container',()=>{
 const h=berth('monarch');
 for(const t of [0,.27,.38,.42,.5,.72,.90,1.14]){
   assert.equal(flight(h,t).size,1);
   assert.ok(!art(h,t).some(k=>/^pod/.test(k)));
   assert.deepEqual(art(h,t,{...paint,particles:false}),[]);
 }
 assert.ok(art(h,.42).includes('rock'));
 assert.deepEqual(art(h,1.14),[]);
 assert.deepEqual(art(h,.72,paint,new Map([[{entryAt:7,stepAt:7.62},{spawnFacing:h}]])),[]);
 for(const id of Object.keys(ROSTER_MOTION).filter(id=>id[0]==='M')){
   const sample=t=>planMotion(id,{entryAt:7},{},7+t,{}, {name:'deploy',time:t},{deploy:.7},motionMemory());
   const poses=[.25,.44,.63,.79,1.189].map(sample);
   assert.deepEqual(poses.map(p=>p.phase),['folded','compress','extend','unfold','lock']);
   assert.equal(poses[0].delivery.fold,1);
   assert.equal(poses[4].delivery.fold,0);
   for(const side of ['left_','right_']){
     const bend=i=>poses[i].offsets[side+'shin'][0];
     assert.ok(bend(0)>125&&bend(1)>bend(0)&&bend(2)<bend(0)&&bend(4)===0);
   }
   assert.ok(poses[2].offsets.chest[0]>40);
   assert.ok(poses[3].offsets.chest[0]<30);
   assert.ok(Object.values(poses[4].offsets).flat().every(x=>Math.abs(x)<.001));
 }
});
test('Union brakes in flight, raises dust before contact and scatters debris only after it',()=>{
 const h=berth('union'),brake=art(h,.385),low=art(h,.52),hit=art(h,.725);
 for(const key of ['stabilizer','exhaust'])assert.equal(brake.filter(x=>x===key).length,2);
 assert.ok(!brake.includes('dust')&&low.includes('dust')&&!low.includes('rock'));
 for(const key of ['dust','vapor','rock'])assert.ok(hit.includes(key));
 assert.deepEqual(art(h,.73,{...paint,particles:false}),[]);
});
test('recovery never delays locomotion, hits or attacks',()=>{
 const d={idle:2.4,hit:.4,attack:.52,walk:.6,deploy:.7};
 for(const [id,end] of [['U01',1.14],['M01',1.19],['A01',.7],['B01',.7]]){
   const name=(now,u={},p={})=>selectEliteMotion({id,entryAt:0,...u},p,now,{},d).name;
   assert.equal(name(end-.02),'deploy');assert.equal(name(end+.02),'idle');
   assert.equal(name(end-.02,{stepAt:.6},{moving:true}),'walk');
   assert.equal(name(end-.02,{impact:{at:end-.08}}),'hit');
   assert.equal(name(end-.02,{strike:{at:end-.08}}),'attack');
 }
});

test('breath follows identity and battle time, with delayed shoulders and no reduced-motion jitter',()=>{
 const group=['U09','B08','A05','M01','T-union','T-black_comet','T-astra','T-monarch'];
 for(const id of group){
   const crew=Object.freeze({serial:1,side:0}),curve=t=>restCycle(id,crew,t);
   assert.notDeepEqual(curve(2),restCycle(id,{serial:2,side:0},2));
   const frames=Array.from({length:251},(_,j)=>curve(j*.02));
   assert.deepEqual(curve(2),frames[100]);
   for(const k of ['air','late','core','lens']){
     assert.ok(frames.every(x=>x[k]>=0&&x[k]<=1));
     assert.ok(frames.some(x=>x[k]>.95)&&frames.some(x=>x[k]<.01));
   }
   assert.ok(frames.some(x=>x.air>x.late+.08));
 }
 for(const id of Object.keys(ROSTER_MOTION)){
   const idle=(now,reduced)=>planMotion(id,{id,side:1,deployment:1},{},now,{},
     {name:'idle',time:0},{idle:2.4},motionMemory(),{reduced});
   assert.notDeepEqual(idle(2).offsets,idle(2.85).offsets,id);
   assert.deepEqual(idle(2,true),idle(2.85,true),id);
   assert.deepEqual(idle(2),idle(2),id);
 }
});
test('all four repeats have separate preparation and recovery on every rig',()=>{
 for(const id of Object.keys(ROSTER_MOTION)){
   const memory=motionMemory(),before=new Set(),after=new Set();
   const key=p=>JSON.stringify([p.shift,p.offsets.chest,p.offsets.left_thigh,p.offsets.right_shin]);
   for(let j=1;j<=4;j++){
     const windup={windup:{at:j-.2,duration:.2}};
     const action={strike:{at:j,duration:.31}};
     const sample=(u,now,name)=>planMotion(id,u,{},now,{}, {name,time:Math.max(0,now-j)},
       {idle:2.4,attack:.52},memory);
     before.add(key(sample(windup,j-.086,'idle')));
     sample(action,j,'attack');
     after.add(key(sample(action,j+.19,'attack')));
   }
   assert.equal(before.size,4,id);
   assert.equal(after.size,4,id);
 }
});
