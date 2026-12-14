import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import '../dist/territos/v17/action-direction.js';
import {attackBeat,planMotion,motionMemory,ROSTER_MOTION} from '../dist/territos/v17/union-action-polish.js';
const director=globalThis.CoriumDirection;
const camera=()=>({dx:0,dy:0,zoom:null});
const scene=()=>({phase:'action',winner:null,round:4,captains:[],site:[0,2],left:8});
const flare=(x,y,at=1,result='hit')=>({x,y,live:true,impact:{sx:x,sy:y+1,at,result}});
const shot=()=>({at:0,faction:'union',tiles:[{x:4,y:3},{x:3,y:4},{x:5,y:4}]});
const world=vm.runInNewContext(readFileSync(new URL('../dist/territos/v16/world.js',import.meta.url),'utf8')+';TerritosWorld',{
 TerrainRelief:{forStage:()=>({height:()=>0,max:0})},
 SignatureFX:{camera:()=>{throw Error('skill displaced board')}}
});
function sample(s,t,c){
 director.advance(s,t,false,false);
 const e=world.envFor(844,390,s,1,false,c,t);
 return Array.from({length:64},(_,n)=>{
   const x=n%8,y=n>>3,p=e.gridPoint(x,y),cell=e.pickGrid(p.x,p.y);
   assert.equal(cell.x,x);assert.equal(cell.y,y);
   return [p.x,p.y];
 });
}
test('No hidden trap, unissued plan, pending impact, or standing target attracts attention',()=>{
 const s=scene();
 s.captains.push({...flare(3,3,12),order:{to:{x:2,y:1}}});
 s.skillCues=[{id:'SB02',effect:'trap',side:1,at:1,phase:'release',x:3,y:3}];
 assert.deepEqual(director.read(s,1.1),{rank:0,peak:0,incoming:0});
 s.ultimateCues=[shot()];
 assert.equal(director.read(s,1.98).peak,0);
 assert.ok(director.read(s,2.05).peak>.94);
 assert.ok(!director.read(s,2.95).rank);
});
test('Music responds to simultaneous impacts independently of iteration order or target coordinates',()=>{
 const s=scene();
 s.captains=[flare(1,1),flare(6,5,1,'predicted'),flare(5,5)];
 const cue=director.read(s,1.05);
 assert.ok(cue.rank>1.5&&cue.peak>.8);
 s.captains.reverse();assert.deepEqual(director.read(s,1.05),cue);
 assert.deepEqual(Object.keys(cue).sort(),['incoming','peak','rank']);
});
test('All 64 tile centers remain fixed across windup, impact, elimination and Steelwing',()=>{
 const c=Object.freeze(camera()),s=Object.freeze({...scene(),ultimateCues:[shot()],
    fallen:[{id:'A05',x:3,y:4,at:1.14}],captains:[flare(6,6,1,'predicted'),{x:1,y:3,live:true,windup:{at:.1,duration:.2}}],
    skillCues:[{id:'C02',phase:'impact',at:.92,x:1,y:7}]});
 const before=JSON.stringify(s),base=sample(s,0,c);
 for(let i=1;i<=90;i++)assert.deepEqual(sample(s,i/30,c),base);
 assert.equal(JSON.stringify(s),before);
 assert.equal(director.lighting,undefined);
 assert.equal(director.view,undefined);
});
test('Manual zoom and pan remain in effect through the next round',()=>{
 const s={...scene(),ultimateCues:[shot()]};
 const base=sample(s,0,camera());
 for(const c of [{...camera(),zoom:2.33},{...camera(),dx:-20,dy:25}]){
   const adjusted=sample(s,0,c);
   assert.notDeepEqual(adjusted,base);
   for(let i=0;i<66;i++)assert.deepEqual(sample(s,i/30,c),adjusted);
   s.phase='command';s.round++;
   assert.deepEqual(sample(s,2.25,c),adjusted);
   s.phase='action';
 }
});
test('Local contact holds resolve on schedule with four distinct follow-through timings on 80 rigs',()=>{
 for(const critical of [false,true]){
   const span=critical?.55:.31;
   const curves=new Set();
   for(let j=0;j<4;j++){
     const q=Array.from({length:101},(_,i)=>attackBeat(j,span*i/100,span,critical));
     assert.equal(q[0],0);assert.equal(q.at(-1),1);assert.equal(q[3],0);
     assert.ok(q.every((v,i)=>!i||q[i-1]<=v));
     curves.add(q.join(','));
   }
   if(!critical)assert.equal(curves.size,4);
 }
 for(const id of Object.keys(ROSTER_MOTION)){
   const mem=motionMemory();
   for(let j=0;j<4;j++){
     const u={id,x:2,y:1,strike:{at:1+j,duration:.26},side:0,deployment:1};
     const read=t=>planMotion(id,u,{},1+j+t,{}, {name:'attack',time:t},{attack:.48},mem);
     const pose=read(0);
     assert.equal(pose.phase,'impact');
     assert.equal(read(.01).t,pose.t);
     assert.equal(read(.31).phase,'recover');
   }
 }
});
test('Early command return needs no recentering frames or input lock',()=>{
 const c=camera(),s={...scene(),left:4,ultimateCues:[shot()]};
 const initial=sample(s,0,c);
 for(let i=0;i<52;i++)assert.deepEqual(sample(s,i/30,c),initial);
 s.round++;s.phase='command';s.left=40;
 for(let i=52;i<=78;i++)assert.deepEqual(sample(s,i/30,c),initial);
 assert.equal(director.frame(s),undefined);assert.equal(s.left,40);
});
test('Music clears after a win, reduced motion, launch sequence or clock reset',()=>{
 for(const reason of ['reduced','cinema','stale','winner']){
   const s={...scene(),ultimateCues:[shot()]};
   for(let i=0;i<=20;i++)director.advance(s,i/20,false,false);
   assert.ok(director.frame(s).heat>0);
   if(reason==='winner')s.winner=1;
   director.advance(s,reason==='stale'?.4:1.03,reason==='reduced',reason==='cinema');
   if(reason==='stale')assert.equal(director.frame(s).heat,0);
   else assert.equal(director.frame(s),undefined);
 }
});
test('Stacked labels clear the timer, figure, health bar, damage numbers and each other',()=>{
 const boxes=[{left:298,top:99,right:334,bottom:157},{left:298,top:78,right:334,bottom:97}];
 const unit={}, hud={body:boxes[0],rect:boxes[1]};
 const keys=[{},{},{},{}],pts=[];
 for(const now of [0,.05]){
   const lay=director.captions({captains:[unit]},640,320,now,()=>hud);
   const occupied=boxes.slice();
   keys.forEach((key,j)=>{
     const pt=lay.place(key,316,67,j===0?68:40,j===0?30:15);
     const b=pt.r;
     assert.ok(b.top>=48&&b.left>=0&&b.right<=640&&b.bottom<=320);
     for(const a of occupied)assert.ok(a.right<=b.left||a.left>=b.right||a.bottom<=b.top||a.top>=b.bottom);
     if(now)assert.deepEqual(pt,pts[j]);else pts.push(pt);
     occupied.push(b);
   });
 }
});
test('A public Steelwing approach modulates music without focusing or dimming the scene',()=>{
 const s={...scene(),ultimateCues:[shot()]};
 for(let i=0;i<=104;i++){
   const t=i/50;
   director.advance(s,t,false,false);
   const f=director.frame(s);
   if(t>=1.12&&t<2)assert.equal(f.peak,0);
   if(t===2.06)assert.ok(f.peak>.9);
   for(const k of ['lead','second','scale','energy','x','y'])assert.ok(!(k in f));
 }
});
test('Only light, ordinary damage can recede. Every decisive or tactical receipt retains its emphasis',()=>{
 const u=Object.freeze({id:'U09',hp:210,live:true});
 const receipt=Object.freeze({amount:7,parts:Object.freeze({hit:7})});
 assert.equal(director.quietLoss(u,receipt),true);
 for(const edit of [{amount:21,parts:{hit:21}},{critical:true},{sacrifice:1},{protected:true},
   {parts:{hit:6,graze:1}},{parts:{predicted:7}},{parts:{intercept:7}},{parts:{graze:7}},{parts:null}])
   assert.equal(director.quietLoss(u,{...receipt,...edit}),false);
 for(const edit of [{live:false},{id:null},{hp:70}])
   assert.equal(director.quietLoss({...u,...edit},receipt),false);
});
