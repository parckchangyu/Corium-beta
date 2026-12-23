import assert from 'node:assert/strict';
import test from 'node:test';
import '../dist/territos/v17/battle-art.js';
import {ROSTER_MOTION,planMotion,motionMemory} from '../dist/territos/v17/union-action-polish.js';
import {drawStrike} from '../dist/territos/v17/strike-art.js';
import {recordMiss,missedBeat} from '../dist/territos/v17/battle-life.js';
import {basicRange} from '../dist/territos/v17/basic-attacks.js';

const art=globalThis.CoriumBattleArt;
const roster=Object.keys(ROSTER_MOTION);
const battle={phase:'action',teams:['union','black_comet'],troops:[],captains:[]};
const durations={walk:.76,attack:.52,hit:.36,critical:.66,idle:2.4,skill:.62};
function actor(id='U09'){
  return {id,x:2,y:2,sx:1,sy:2,hp:160,curhp:160,side:0,live:true,deployment:1,
    stepAt:2,stepDuration:.45,locomotion:{at:2,entry:false,exit:false},rng:basicRange(id)};
}
function sample(u,p,name,age,active=true,options={}){
  const memory=motionMemory();
  if(!active)delete globalThis.CoriumBattleArt;
  try{
    return planMotion(u.id,u,{field:true,yaw:0,...p},2+age,battle,{name,time:age},durations,memory,options);
  }finally{globalThis.CoriumBattleArt=art}
}
test('all 80 actors preserve planted feet and the original contact in six strike variants',()=>{
  assert.equal(roster.length,80);
  const kinds=new Set();
  for(const id of roster){
    const u=actor(id);
    delete u.stepAt;delete u.locomotion;
    for(let take=0;take<6;take++){
      const strike=Object.freeze({at:2,duration:u.rng>1?.26:.31,tx:2,ty:3,sx:2,sy:2,
        result:take===4?'graze':'hit',take,finishing:take===5});
      const unit=Object.freeze({...u,strike});
      const name=take===5?'critical':'attack';
      const contact=sample(unit,{},name,0);
      assert.deepEqual(contact.offsets,sample(unit,{},name,0,false).offsets,id);
      if(strike.finishing)assert.deepEqual(sample(unit,{},name,.075).offsets,sample(unit,{},name,.075,false).offsets,id);
      const t=strike.finishing?.18:.085;
      const tail=sample(unit,{},name,t),bare=sample(unit,{},name,t,false);
      assert.ok(Object.values(tail.offsets).flat().every(Number.isFinite),id);
      assert.deepEqual(tail.shift,bare.shift,id);
      for(const k of Object.keys(tail.offsets))if(!['chest','head'].includes(k))
        assert.deepEqual(tail.offsets[k],bare.offsets[k],id+' '+k);
      assert.notDeepEqual(tail.offsets.chest,bare.offsets.chest,id);
      kinds.add(tail.delivery.kind);
    }
  }
  for(const kind of ['slam','sweep','thrust','aim','bow','spell','shot','shield','pole','lob'])assert.ok(kinds.has(kind),kind);
});

test('a moving load leads and then settles, with no changed plant, reverse or reduced gesture',()=>{
  const u=actor('U01');
  for(const turn of [-Math.PI,-1.57,.785,Math.PI]){
    for(const progress of [0,.10,.23,.48,.83,1]){
      const p={turn,moving:true,progress};
      const a=sample(u,p,'walk',progress*.45),b=sample(u,p,'walk',progress*.45,false);
      assert.deepEqual(a.gait,b.gait);
      assert.deepEqual(a.offsets.left_foot,b.offsets.left_foot);
      assert.deepEqual(a.offsets.right_foot,b.offsets.right_foot);
      if(progress===0||progress===1)assert.deepEqual(a.offsets,b.offsets);
      else assert.notDeepEqual(a.offsets.chest,b.offsets.chest);
    }
  }
  for(const options of [{showcase:true},{reduced:true},{terminal:true}]){
    const p={turn:1.3,moving:true,progress:.16};
    assert.deepEqual(sample(u,p,'walk',.072,true,options),sample(u,p,'walk',.072,false,options));
  }
  const hit={...u,role:'수호',impact:{at:2,result:'hit',sx:2,sy:3}};
  assert.notDeepEqual(sample(hit,{},'hit',.067).offsets,sample(hit,{},'hit',.067,false).offsets);
  hit.impact.sy=1;
  assert.deepEqual(sample(hit,{},'hit',.067).offsets,sample(hit,{},'hit',.067,false).offsets);
});

class P{
  constructor(x,y,z){Object.assign(this,{x,y,z})}
  clone(){return new P(this.x,this.y,this.z)}
  lerp(b,t){this.x+=(b.x-this.x)*t;this.y+=(b.y-this.y)*t;this.z+=(b.z-this.z)*t;return this}
}
const pos=(x,y,h=.3)=>new P(x-3.5,h,y-3.5);
function frame(options={}){
  const paths=[],objects=[];
  function check(p){
    assert.ok([p.x,p.y,p.z].every(Number.isFinite),JSON.stringify(p));
    return [p.x,p.y,p.z];
  }
  function put(name,p,...v){
    assert.ok(v.flat().every(Number.isFinite),name);
    objects.push({name,p:check(p),v});
  }
  const paint={point:(...v)=>pos(...v),ships:[],hull:side=>new P(0,0,side?4:-4),
    pulse(){},beam(){},spark(){},particles:true,reduced:false,ribbon(path,w,color,opacity){
      assert.ok([w,color,opacity].every(Number.isFinite));
      const line=Array.from({length:13},(_,k)=>check(path(k/12)));
      paths.push({line,w,color,opacity});
    },...options};
  return {paint,put,paths,objects};
}
test('a loaded trooper counterbalances cargo only on a live moving haul',()=>{
  const u=Object.freeze({carry:24,loadedAt:1,stepAt:2,stepDuration:.72,hp:15});
  function act(over={},reduced=false,motion='haul'){
    const chest={rotation:{x:0,z:0}},head={rotation:{x:0,z:0}};
    const row={external:{crewBase:[1],joints:new Map([['chest',chest],['head',head]])},
      cargo:{visible:true,position:new P(0,.46,0),rotation:{z:0}},g:{userData:{unitArt:{motion}}}};
    art.pose(row,{...u,...over},{moving:true},2.25,reduced,battle);
    return [chest.rotation.x,head.rotation.x,row.cargo.position.y];
  }
  const [c,h,load]=act();
  assert.ok(c>0&&h<0&&load!==.46);
  for(const v of [act({carry:0}),act({loadedAt:2}),act({},true),act({},false,'heal'),act({},false,'hit')])
    assert.deepEqual(v,[0,0,.46]);
});

test('spent cases and hand magic share the real snapshot, avoid through-cover trails and expire in one draw',()=>{
  function emit(eliteId,settings={},bypass=false){
    const sh=Object.freeze({x:2,y:2,tx:3,ty:4,eliteId,take:0,side:0,faction:'union',result:'hit',bypass});
    const f=frame(settings);
    if(settings.crowded)f.paint.crowding=new Map([[sh,.63]]);
    assert.ok(drawStrike(sh,.19,null,f.paint));
    art.props(battle,1,f.paint,[],f.put);
    art.props(battle,1,f.paint,[],()=>assert.fail('a second case escaped the same draw'));
    return f;
  }
  for(const id of ['U09','U12','B10']){
    const q=emit(id).objects.find(o=>o.name==='spentBrass');
    assert.ok(q,id);
    assert.ok(Math.hypot(q.p[0]+1.5,q.p[2]+1.5)<.64);
  }
  for(const id of ['A03','A13','A19','A09']){
    const marks=emit(id).objects.map(o=>o.name);
    assert.ok(marks.includes(id==='A09'?'giltChip':'leafChip'),id);
    assert.ok(!marks.includes('spentBrass')&&!marks.includes('sunburst'));
  }
  for(const opt of [{low:true},{crowded:true},{particles:false},{reduced:true},{ships:null}])
    assert.equal(emit('U09',opt).objects.length,0);
  assert.equal(emit('U09').paths.length-emit('U09',{},true).paths.length,1);
});

test('miss, evade, blocked and four actual damage contacts remain distinct with effects off',()=>{
  function read(kind,age=.08,reduced=true){
    const f=frame({particles:!reduced,reduced});
    const row={g:{position:pos(2,2,0),visible:true,rotation:{y:0}}},u=Object.freeze(actor());
    const actors=new Map([[u,row]]),time=3+age;
    const state={...battle,damageCues:new Map()};
    if(['miss','evade','blocked'].includes(kind)){
      recordMiss(u,kind,3,{x:3,y:4});
      art.pose(row,u,{},time,reduced,state,missedBeat(u,time));
    }else{
      state.damageCues.set(u,{x:u.x,y:u.y,amount:3,at:3,contacts:{[kind]:{result:kind,sx:2,sy:3}}});
    }
    art.field(state,time,f.paint,actors);
    return f.paths.map(x=>x.line);
  }
  const signatures=new Set();
  for(const k of ['miss','evade','blocked','graze','hit','intercept','predicted']){
    const a=read(k);
    assert.ok(a.length>0,k);
    signatures.add(JSON.stringify(a));
    assert.deepEqual(a,read(k,.18),k+' has no travel in reduced mode');
    assert.equal(read(k,-.01).length,0);
    assert.equal(read(k,.34).length,0);
  }
  assert.equal(signatures.size,7);
  for(const key of ['graze','hit','intercept','predicted'])assert.deepEqual(read(key,.08,false),[]);
  for(const line of read('blocked'))for(const [x,,z] of line)assert.ok(Math.hypot(x+1.5,z+1.5)<.5);
  for(const line of read('miss'))for(const [x,,z] of line)assert.ok(Math.hypot(x+.5,z-.5)<.35);
});

test('released skills and all four command signatures draw only for the actual recipients',()=>{
  const cue={at:2,x:2,y:2,src:{x:1,y:1},side:0,id:'C09',phase:'release'};
  function release(c,at=2.11,opts={}){
    const f=frame(opts);
    art.props({...battle,skillCues:[Object.freeze(c)]},at,f.paint,new Map(),f.put);
    return f.objects;
  }
  assert.equal(release(cue).length,4);
  for(const phase of ['cast','cancel','interrupted','impact'])assert.equal(release({...cue,phase}).length,0);
  assert.equal(release({...cue,side:1,id:'SB02'}).length,0);
  assert.equal(release(cue,1.99).length,0);
  assert.equal(release(cue,2.36).length,0);
  const tiles=[{x:2,y:2},{x:1,y:3},{x:3,y:3}];
  const unit={...actor('M01'),ascended:true};
  const actors=new Map([[unit,{g:{position:pos(2,2,0),rotation:{y:0},visible:true}}]]);
  function render(faction,age,change={},options={}){
    const c=Object.freeze({...cue,caster:1,tiles,faction,...change});
    const f=frame(options);
    art.props({...battle,ultimateCues:[c]},2+age,f.paint,actors,f.put);
    return f;
  }
  const wing=render('union',1.58);
  assert.equal(wing.paths.length,2);
  for(const mark of wing.paths)assert.deepEqual(mark.line.at(-1),[-1.5,.49,-1.5]);
  assert.equal(render('black_comet',.37).objects.filter(o=>o.name==='hook').length,2);
  assert.equal(render('astra',.35).paths.length,tiles.length);
  assert.equal(render('astra',.35,{tiles:[]}).objects.length,0);
  assert.equal(render('monarch',.495).objects.filter(o=>o.name==='giltChip').length,5);
  assert.equal(render('monarch',.495,{caster:2}).objects.length,0);
  for(const [faction,age] of [['union',1.59],['black_comet',.32],['astra',.36],['monarch',.41]]){
    for(const opt of [{reduced:true},{low:true},{ships:null},{particles:false}])
      assert.equal(render(faction,age,{},opt).objects.length,0);
    assert.equal(render(faction,-.1).objects.length,0);
    assert.equal(render(faction,2.1).objects.length,0);
  }
});
