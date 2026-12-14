import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {demo} from '../tools/monarch/demo.mjs';
import {actives} from '../tools/monarch/rules.mjs';
import {stageSkills} from '../dist/territos/v17/skill-objects.js';

class Point {
  constructor(x,y,z){Object.assign(this,{x,y,z})}
  clone(){return new Point(this.x,this.y,this.z)}
  lerp(b,t){for(const k of ['x','y','z'])this[k]+=(b[k]-this[k])*t;return this}
  distanceTo(b){return Math.hypot(this.x-b.x,this.y-b.y,this.z-b.z)}
}
const point=(x,z,h)=>new Point(x,h,z);
const noop=()=>{},paint={point,particles:true,pulse:noop,spark:noop,beam:noop,ribbon:fn=>fn(.5)};
function draw(state,t,seen=new WeakMap(),actors,extra){
  const objects=[];
  const put=(name,p,size,...angles)=>{
    assert.ok([p.x,p.y,p.z,size,...angles].flat().every(Number.isFinite),name);
    if(size)objects.push({name,p,size,angles});
  };
  const before=JSON.stringify(state);
  stageSkills(state,t,{...paint,...extra},actors,put,seen);
  assert.equal(JSON.stringify(state),before);
  return objects;
}
const target={x:3,y:4},src={x:1,y:4};
const zone=(effect,duration,side=0)=>({...target,source:{...src,side},s:{duration,radius:1},effect,until:duration+1});
const event=(id,phase='release',at=1,side=0)=>({id,at,side,src,phase,...target});
const has=(ops,key)=>ops.some(o=>o.name===key);

test('23 live definitions each stage a distinct physical object or movement',()=>{
  const shapes={C01:'slab',C03:'shock',C04:'shock',C05:'chain',C07:'shell',C08:'fire',C09:'feather',
    FU01:'scanner',FU02:'mantlet',SU01:'orbiter',SU02:'lift',FB01:'hook',FB02:'bomb',SB01:'motor',SB02:'mine',
    FA01:'bud',FA02:'root',SA01:'sprig',SA02:'petal',FM01:'standard',FM02:'wing',SM01:'aegis',SM02:'bell'};
  const spec=actives(readFileSync('dist/territos/factions/actives.js','utf8'));
  const keys=[];
  for(const [,id,effect] of spec.matchAll(/define\('([A-Z0-9]+)','[^']+','[^']+','(\w+)'/g)){
    keys.push(id);
    const cue={...event(id),effect,arrival:{x:2,y:4}};
    const state={round:1,captains:[],skillCues:[cue]};
    if(['bomb','grove','wall','trap','orbital','bell'].includes(effect))state.zones=[zone(effect,1)];
    if(effect==='standard')state.royalMarks=[{...target,side:0,round:1}];
    if(['mark','cover','bind','overdrive','shield','oath','boost'].includes(effect))
      state.captains=[{...target,live:true,activeEffects:{[effect]:{id,strength:1,until:5}}}];
    const ops=draw(state,id==='SU01'?1.86:1.132);
    assert.ok(has(ops,shapes[id]),id);
  }
  assert.deepEqual(keys.sort(),Object.keys(shapes).sort());
});

test('roots grow from terrain, persist through command and leave with the blocked tile',()=>{
  const z={...zone('wall',2),createdAt:1,expiresRound:5};
  const state={round:3,zones:[z],wallCells:new Set([35])};
  const height=t=>draw(state,t).find(o=>o.name==='root').size[1];
  assert.ok(height(1.045)<height(1.4));
  state.round=4;
  const solid=draw(state,61);
  assert.equal(solid.filter(o=>o.name==='root').length,5);
  assert.deepEqual(solid,draw(state,61,new WeakMap(),null,{reduced:true,particles:false}));
  state.wallCells.clear();assert.deepEqual(draw(state,61),[]);
  state.wallCells.add(35);state.round=5;assert.deepEqual(draw(state,62),[]);
});

test('arm, contact, removal and trap secrecy depend on simulation state',()=>{
  for(const [id,effect,prop,blast] of [['FB02','bomb','bomb','flare'],['SU01','orbital','orbiter','plasma'],['SB02','trap','mine','flare']]){
    const z=zone(effect,1),cast=event(id,'cast',.9);
    const state={skillCues:[cast]};
    assert.deepEqual(draw(state,.95),[]);
    state.skillCues.push(event(id));state.zones=[z];
    const pre=draw(state,1.92);
    assert.ok(has(pre,prop)&&!has(pre,blast));
    if(id==='FB02'){
      const at=t=>draw(state,t).find(o=>o.name===prop).p;
      assert.ok(at(1.31).y>at(1.01).y&&at(1.31).y>at(1.79).y);
      assert.ok(at(1.01).x<at(1.31).x&&at(1.31).x<at(1.79).x);
    }
    if(id==='SB02'){
      z.source.side=1;state.skillCues.forEach(c=>c.side=1);
      assert.deepEqual(draw(state,1.5),[]);
    }
    state.zones=[];assert.deepEqual(draw(state,1.98),[]);
    state.skillCues.push(event(id,'impact',2,z.source.side));
    const impact=draw(state,2.16);
    assert.ok(has(impact,blast)&&!has(impact,prop));
    assert.deepEqual(draw(state,2.8),[]);
  }
});

test('equipment follows rendered positions and cannot survive death, expiration or absorption',()=>{
  const u={...target,activeEffects:{mark:{id:'FU01',until:5},shield:{id:'SM01',strength:10,until:8}}};
  const state={captains:[u]},seen=new WeakMap(),position=new Point(0,0,0);
  const actors=new Map([[u,{g:{position}}]]);
  const at=t=>draw(state,t,seen,actors);
  at(1);
  const x=()=>at(2).find(o=>o.name==='scanner').p.x;
  const start=x();position.x=2;assert.equal(x(),start+2);
  assert.ok(has(at(2),'aegis'));u.activeEffects.shield.strength=0;assert.ok(!has(at(2),'aegis'));
  assert.deepEqual(at(5),[]);u.live=false;assert.deepEqual(at(3),[]);
});

test('an ordinary succession trail never turns into a standard on its own',()=>{
  const m={...target,side:0,round:4},state={round:4,royalMarks:[m]},seen=new WeakMap();
  assert.deepEqual(draw(state,1,seen),[]);
  state.skillCues=[event('FM01')];assert.ok(has(draw(state,1.4,seen),'mast'));
  state.skillCues=[];assert.ok(has(draw(state,9,seen),'standard'));
  state.round=5;assert.deepEqual(draw(state,10,seen),[]);
});

test('Monarch skills keep the Three.js 5x5 view when available',()=>{
  const src=readFileSync('dist/territos/v17/skill-demo.js','utf8')
    .replace('function paintScene(g,width,height){','function paintScene(width,height,dpr){ CoriumThree.begin();');
  const view=demo(src);
  assert.match(view,/stepElites\(\[actor\]\)/);
  assert.doesNotMatch(view,/paintOrders/);
  assert.match(view,/if\(t==='standard'\)/);
});

test('concurrent bomb casts use their own free wrist and freeze the launch after release',()=>{
 const first={...src,side:0,id:'B11',deployment:41,live:true};
 const other={...first,x:2,id:'B12',deployment:42};
 const actors=new Map();
 function attach(u,h){
   const nodes=new Map([['right_hand',{getWorldPosition:()=>point(u.x,u.y,h)}],['left_hand',{getWorldPosition:()=>point(u.x,u.y,h+.5)}]]);
   actors.set(u,{g:{position:new Point(0,0,0)},external:{polish:{nodes,id:u.id}}});
 }
 attach(first,.62);attach(other,.75);
 const seen=new WeakMap(),zoneA={...zone('bomb',.8),source:first},zoneB={...zone('bomb',.8),source:other};
 const state={captains:[first,other],castQueue:[first,other].map(unit=>({id:'FB02',unit,at:1})),
   skillCues:[first,other].map(u=>({...event('FB02','cast',.7),src:{x:u.x,y:u.y}}))};
 const bombs=t=>draw(state,t,seen,actors).filter(o=>o.name==='bomb').map(o=>o.p);
 const start=[point(1,4,.62),point(2,4,.75)];
 assert.deepEqual(bombs(.99),start);
 state.castQueue=[];state.zones=[zoneA,zoneB];
 state.skillCues=[first,other].map(u=>({...event('FB02'),caster:u.deployment,src:{x:u.x,y:u.y}}));
 assert.deepEqual(bombs(1),start);
 const mid=bombs(1.25);
 first.x=7;other.live=false;actors.delete(other);
 assert.deepEqual(bombs(1.25),mid);
 assert.equal(bombs(1.62)[0].x,target.x);
 assert.equal(bombs(1.81).length,0);
});

test('one impact produces a timed bell peal or a fading atmospheric burst',()=>{
 const draws=(id,t,settings)=>draw({skillCues:[event(id,'impact')]},1+t,new WeakMap(),null,settings);
 const peals=t=>draws('SM02',t).filter(o=>o.name==='resonance').length;
 assert.deepEqual([.05,.15,.26,.75].map(peals),[1,2,3,0]);
 for(const id of ['FB02','SU01','SB02']){
   const flash=id==='SU01'?'frost':'sunburst';
   assert.ok(has(draws(id,.04),flash),id);
   assert.ok(has(draws(id,.22),"ash"));
   assert.ok(!has(draws(id,.22,{particles:false}),"ash"));
   assert.ok(!has(draws(id,.04,{reduced:true}),flash));
   assert.equal(draws(id,.8).length,0);
 }
});
