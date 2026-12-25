import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {carriage,loadGrip} from './motion.mjs';
import {chambers,firearm,bootScatter,contactMarks} from './exchange.mjs';
import {relief,cuts,skillRelief,commandRelief,transitionRelief} from './scenes.mjs';
import {hullWake,roomResponse} from './fleet.mjs';
import {installCombat270} from './install.mjs';

const player=process.env.CORIUM_PLAYER;
const integrated=(name,fn)=>test(name,{skip:!player},fn);
const read=p=>readFileSync(resolve(player,p),'utf8');
const moduleFor=p=>player&&import(pathToFileURL(resolve(player,'assets/three',p+'.js')));
const art=await moduleFor('union-action-polish');
const motion=await moduleFor('elite-motion-events');
const gear=await moduleFor('armament');
const durations={idle:1,walk:.5,attack:.45,hit:.31,guard:.36,skill:.5,cast:.35,critical:.56,death:.89,dodge:.51};
const strike={at:2,beat:0,take:0,result:'hit',sx:2,sy:3,tx:2,ty:4,duration:.26};
const impact={at:2,sx:2,sy:4,x:2,y:3,weaponId:'U06',stroke:0,result:'hit',loss:31};
const units=Array.from('UBAM').flatMap(h=>carriage[h].map((_,i)=>h+String(i+1).padStart(2,'0')));
function frame(id,unit,options={},now=2.1){
  const u={id,x:2,y:3,side:0,hp:100,curhp:84,live:true,deployment:2,entryAt:0,
    rng:gear.attackFitting(id,0).range,role:'전사',...unit};
  const state={elapsed:now,phase:'action',skillCues:[],captains:[u],troops:[],passiveCues:[],shots:[],
    left:8,site:[0,2],teams:['union','black_comet']};
  const p={field:true,x:2,y:3,yaw:0},before=JSON.stringify([p,u,state]);
  const clip=motion.selectEliteMotion(u,p,now,state,durations,options);
  const plan=art.planMotion(id,u,p,now,state,clip,durations,art.motionMemory(),options);
  assert.equal(JSON.stringify([p,u,state]),before);
  for(const v of Object.values(plan.offsets))assert.ok(v.every(Number.isFinite),id);
  return plan;
}

integrated('261–270 · assembled player embeds the tested passes once and refuses a second mount',async()=>{
  for(const [file,list] of [
    ['assets/three/union-action-polish.js',[loadGrip]],
    ['territos/v17/three-renderer.js',[firearm,bootScatter,contactMarks,skillRelief,commandRelief,transitionRelief,hullWake]],
    ['territos/v17/sound.js',[roomResponse]]
  ]){
    const src=read(file);
    for(const fn of list)assert.equal(src.split(String(fn)).length,2,fn.name);
  }
  await assert.rejects(installCombat270(player),/already mounted/);
});

integrated('261 · 80 production grips, six attack variants and all 11 delivery kinds yield finite transforms',()=>{
  const kinds=new Set(),brass=[];
  assert.equal(units.length,80);
  assert.equal(new Set(Object.values(carriage).flat().map(String)).size,80);
  for(const id of units){
    for(let take=0;take<6;take++){
      const p=frame(id,{strike:{...strike,take,beat:take}});
      assert.equal(p.gripLoad,'deliver-'+p.delivery.kind,id);
      kinds.add(p.delivery.kind);
      if(!take&&p.delivery.shot&&['rifle','heavy','dual'].includes(p.delivery.family))brass.push(id);
    }
    assert.equal(frame(id,{impact}).gripLoad,'yield-hit',id);
  }
  assert.equal(kinds.size,11);
  assert.deepEqual(brass.sort(),Object.keys(chambers).sort());
  for(const options of [{showcase:true},{reduced:true}])assert.ok(!frame('U07',{strike},options).gripLoad);
  for(const result of ['miss','blocked','evade'])assert.ok(!frame('B01',{strike:{...strike,result}}).gripLoad);
});

// Minimal Vector3 analogue. Throw as soon as a projection becomes nonfinite.
function point(x,y,h=0){
  assert.ok([x,y,h].every(Number.isFinite));
  return {x,y:h,z:y,clone(){return point(this.x,this.z,this.y)},lerp(p,f){
    for(const d of ['x','y','z'])this[d]+=(p[d]-this[d])*f;return this;
  }};
}
const paint={point,hull:side=>point(side?8:-1,3,.2),bay:side=>point(side?8:-1,3,.55)};
function sample(fn){
  const log=[];
  fn((key,p,size,...rotation)=>{
    const row=[p.x,p.y,p.z,...[size].flat(),...rotation];
    assert.ok(row.every(Number.isFinite),key);
    log.push([key,...row]);
  });
  return log;
}
test('262 · use the leading foot only for confirmed hits, end grit on the strike clock',()=>{
  const row={g:{visible:true,userData:{unitArt:{motionPolish:{delivery:'slam'}}}}};
  const at=(result,now)=>sample(put=>bootScatter([[{id:'U07',strike:{...strike,melee:true,result}},row]],now,paint,put));
  assert.deepEqual(at('hit',2.13).map(r=>r[0]),['veil','rock','veil','rock']);
  assert.deepEqual(at('hit',2.13),at('hit',2.13));
  for(const key of ['miss','evade','blocked','graze','intercept'])assert.deepEqual(at(key,2.12),[]);
  assert.equal(at('hit',2.29).length,0);
});

test('263 · multishot ports use real sub-shot spacing, distinct flashes, no spent case on a mount',()=>{
  const fire=(id,t,count,hand=1)=>sample(put=>firearm(chambers[id],point(0,0,.52),
    {kind:id==='U09'?'aim':'shot',family:id==='U11'?'mount':'rifle',hand},
    .055/.26,count,1,0,t,paint,put));
  const cases=rows=>rows.filter(r=>r[0]==='spentBrass');
  for(const [t,n] of [[.02,1],[.23,2],[.44,3],[.95,3]])assert.equal(cases(fire('U10',t,3)).length,n);
  assert.equal(cases(fire('U11',.14,1)).length,0);
  assert.equal(fire('U09',.04,1)[1][0],'ivoryFlash');
  assert.equal(fire('U10',.04,1)[1][0],'sunburst');
  for(const id of Object.keys(chambers))for(let t=.01;t<1;t+=.05){
    const r=cases(fire(id,t,1))[0];
    assert.ok(r[2]>=.029,id);
    assert.equal(r[3],-cases(fire(id,t,1,-1))[0][3]);
  }
});

test('264 · higher loss shifts weight farther, flank mirrors, yaw rotates and age releases',()=>{
  function reaction(loss,sx,now=2.13,yaw=0){
    const plan={reaction:'hit',name:'hit',offsets:{}};
    loadGrip(plan,{curhp:49,hp:100,impact:{...impact,sy:3,sx,loss}},{yaw},now,carriage.U[0]);
    return plan.offsets;
  }
  const a=reaction(32,1),b=reaction(32,3);
  assert.equal(a.pelvis[2],-b.pelvis[2]);
  assert.ok(Math.abs(a.pelvis[2])>Math.abs(reaction(2,1).pelvis[2]));
  assert.ok(Math.abs(reaction(32,1,2.13,Math.PI/2).pelvis[2])<1e-5);
  for(const prefix of ['left_','right_']){
    const sum=['thigh','shin','foot'].reduce((s,j)=>s+a[prefix+j][0],0);
    assert.ok(Math.abs(sum)<1e-6);
  }
  assert.deepEqual(reaction(0,1),{});
  assert.deepEqual(reaction(32,1,2.5),{});
});

test('265 · distinct chevron, slash and cross, no contact stamp for a dodge or concealed target',()=>{
  function marks(result,hidden=false){
    const log=[],u={id:'A02',impact:{...impact,result},hidden,x:3,y:4};
    const ribbon={face:(p,x,y)=>[x,y],extra:path=>log.push([path(0),path(1)])};
    contactMarks({damageCues:[[u,{at:2,amount:6}]]},2.12,{...paint,ribbon},{});
    return log;
  }
  assert.equal(marks('graze').length,1);
  assert.equal(marks('hit').length,2);
  assert.notDeepEqual(marks('intercept'),marks('hit'));
  assert.deepEqual(marks('hit',true),[]);
  for(const key of ['evade','predicted','miss','blocked'])assert.deepEqual(marks(key),[]);
});

const cast={at:2,side:0,x:4,y:3,src:{x:2,y:3},partner:{x:3,y:4},
  arrival:{x:5,y:3},links:[{x:4,y:2},{x:4,y:3}],salvage:12};
const delayed=['FU05','SU01','FB02','FB05','SB02','FA01','FA05','SM02'];
test('266 · 35 registered skills each produce distinct bounded relief from resolution records only',()=>{
  const poses=new Set();
  for(const id of Object.keys(cuts)){
    const entry={...cast,id,phase:delayed.includes(id)?'impact':'release'};
    const source=JSON.stringify(entry);
    const run=(phase,at=2.107)=>sample(put=>skillRelief(
      {skillCues:[{...entry,phase}],teams:['union']},at,paint,put,relief,cuts));
    const active=run(entry.phase);
    assert.ok(active.length>=2&&active.length<=10,id);
    assert.deepEqual(active,run(entry.phase));
    assert.deepEqual(run('cast'),[]);
    if(delayed.includes(id))assert.deepEqual(run('release'),[]);
    assert.deepEqual(run(entry.phase,3),[]);
    assert.equal(source,JSON.stringify(entry));
    poses.add(JSON.stringify(active));
  }
  assert.equal(poses.size,35);
});

integrated('266 · skill table exactly matches the active combat registry',()=>{
  const src=read('territos/factions/actives.js'),ids=JSON.parse(src.match(/briefs=(\{[^\n]+\});/)[1]);
  assert.deepEqual(Object.keys(ids).sort(),Object.keys(cuts).sort());
});

test('267 · command stages follow recorded targets, with no phantom ascension',()=>{
  const caster={id:'M02',side:0,deployment:1,ascended:true};
  const actors=[[caster,{g:{position:point(1,2),visible:true}}]];
  for(const [faction,time] of Object.entries({union:2.25,black_comet:.5,astra:.79,monarch:.65})){
    const cue={side:0,caster:1,faction,at:0,tiles:[{x:2,y:4},{x:1,y:3},{x:3,y:3}]};
    const run=(t,models)=>sample(put=>commandRelief({ultimateCues:[cue]},t,paint,models,put,relief));
    assert.equal(run(time,actors).length,12);
    assert.deepEqual(run(2.67,actors),[]);
    if(faction==='monarch')assert.deepEqual(run(time,[]),[]);
    if(faction==='union'){cue.tiles.pop();assert.deepEqual(run(time,actors),[])}
  }
});

test('268 · falling, boarding and redeployment are separate, time-limited paths',()=>{
  const u={id:'U01',deployment:2,side:0,entryAt:2,faction:'union'};
  const row={g:{visible:true,position:point(3,4)},spawnFacing:{at:2,ground:point(3,4)}};
  const run=(t,exit,captains=[])=>sample(put=>transitionRelief({captains},t,paint,[[u,{...row,exit}]],put,relief));
  assert.equal(run(2.7).length,8);
  assert.equal(run(2.7,null,[{...u,deployment:1,live:false}]).length,12);
  assert.equal(run(2.3,{name:'death',at:2}).length,4);
  assert.equal(run(2.3,{name:'retreat',at:2}).length,8);
  assert.deepEqual(run(3,{name:'death',at:2}),[]);
  row.g.visible=false;assert.deepEqual(run(2.7),[]);
});

test('269 · each ship emits a bounded wake and one finite breakup arc with no stale debris',()=>{
  const wakes=new Set(),breakups=new Set();
  for(const house of Object.keys(relief)){
    const draw=(phase,sunk)=>{const log=[];hullWake(house,[[],[],[.1,.4,.1]],phase,-1,sunk,(...row)=>{
      assert.ok(row.every(Number.isFinite));log.push(row);
    });return log};
    const trail=draw(.31,false),blast=draw(.64,true);
    assert.equal(trail.length,8);
    assert.equal(blast.length,10);
    assert.deepEqual(draw(1,true),[]);
    assert.deepEqual(draw(-.2,false),[]);
    assert.deepEqual(trail,draw(.31,false));
    wakes.add(JSON.stringify(trail));breakups.add(JSON.stringify(blast));
  }
  assert.equal(wakes.size,4);assert.equal(breakups.size,4);
});

test('270 · dry onset stays in place, reflection narrows by depth, optional foley yields to crowding',()=>{
  const sp={world:true,pan:.66,distance:.28,gain:.72},tail=()=>({level:.24,delay:62});
  const near=tail(),far=tail(),crowd=tail(),bank={};
  const extra=roomResponse('weapon/scope',sp,.1,near,bank);
  assert.equal(extra.sprite,'bolt');assert.equal(extra.howl,bank);assert.ok(extra.optional);
  assert.deepEqual(sp,{world:true,pan:.66,distance:.28,gain:.72});
  assert.ok(near.pan>0&&near.pan<sp.pan);
  assert.ok(!roomResponse('weapon/scope',{...sp,distance:1.6},.1,far,bank));
  assert.ok(!roomResponse('weapon/scope',sp,.9,crowd,bank));
  assert.ok(far.pan<near.pan&&far.level<near.level&&far.delay>near.delay&&crowd.level<near.level);
  for(const kind of ['step','select','alarm','read/impact']){
    const t=tail();assert.ok(!roomResponse(kind,sp,0,t,bank));assert.deepEqual(t,tail());
  }
});
