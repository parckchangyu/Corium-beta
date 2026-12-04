import test from 'node:test';
import assert from 'node:assert/strict';
import { Battlefield } from '../dist/renderer.js';

function field() {
  const f=Object.create(Battlefield.prototype);
  Object.assign(f,{width:1210,height:720,canvas:{getBoundingClientRect:()=>({left:91,top:38})},insets:{},zoom:1,panX:0,panY:0,angle:0,ui:{},hits:[]});
  f.setInsets({top:42,bottom:105,left:52,right:20});
  return f;
}

test('ground centers round trip through pan, zoom and rotating carrier camera',()=>{
  const f=field();
  for(const angle of [0,.28,Math.PI/2,Math.PI,1.5*Math.PI]) {
    f.angle=angle;f.hits=[];
    for(let x=0;x<8;x++)for(let y=0;y<8;y++)f.addHit(f.tile(x,y),{kind:'tile',x,y});
    for(const zoom of [.8,1,2.1]) {
      f.resetView();f.zoomAt(zoom,580,360);f.panBy(32,-20);
      for(let x=0;x<8;x++)for(let y=0;y<8;y++){const p=f.screenPoint(x,y);assert.deepEqual(f.pick(p.x,p.y),{kind:'tile',x,y})}
    }
  }
});
test('pointer anchor stays on the same projected pixel during zoom',()=>{
  const f=field(),a=f.screenPoint(2,3);
  f.zoomAt(1.6,a.x,a.y);
  const b=f.screenPoint(2,3);
  assert.ok(Math.hypot(a.x-b.x,a.y-b.y)<1e-8);
  f.panBy(15,20);const c=f.screenPoint(2,3);assert.deepEqual(c,{x:b.x+15,y:b.y+20});
  f.resetView();assert.deepEqual(f.getView(),{zoom:1,panX:0,panY:0});
});
test('trooper covers the entire walking interval continuously',()=>{
  const f=field();f.recent=new Map();f.state={elapsed:12.4};
  const u={kind:'trooper',id:'t1',prevX:3,prevY:4,x:4,y:4,lastMove:12,moveAt:12.8};
  assert.ok(Math.abs(f.motion(u).x-3.5)<1e-9);
  f.state.elapsed=12.7;assert.ok(Math.abs(f.motion(u).x-3.875)<1e-9);
});

test('live captains stay selectable when another order ghost overlaps their art',()=>{
  const f=field(),shape=f.tile(2,2);
  f.addHit(shape,{kind:'tile',x:2,y:2});
  f.addHit(shape,{kind:'captain',id:'live'});
  f.addHit(shape,{kind:'captain',id:'planned'},true);
  const p=f.screenPoint(2,2);assert.deepEqual(f.pick(p.x,p.y),{kind:'captain',id:'live'});
});

test('reservation ghosts only represent friendly deployments and movement',()=>{
  const f=field(),ghosts=[];
  const ctx={save(){},restore(){}};
  f.ctx=ctx;f.ui={};f.pulses=[];f.ghost=(...args)=>ghosts.push(args.slice(0,3));
  f.state={phase:'command',players:[{move:null,deployments:[{captainId:'ours',x:3,y:7}]},{move:1,deployments:[{captainId:'hidden',x:3,y:0}]}],units:[
    {kind:'captain',id:'c1',captainId:'friendly',team:0,x:2,y:2,order:{dest:{x:3,y:2}}},
    {kind:'captain',id:'c2',captainId:'opponent',team:1,x:4,y:4,order:{dest:{x:3,y:4}}}
  ]};
  f.plans();assert.deepEqual(ghosts,[['friendly',3,2],['ours',3,7]]);
  f.state.phase='action';ghosts.length=0;f.plans();assert.deepEqual(ghosts,[]);
});

test('departure and death effects inherit the last drawn position only within one match',()=>{
  const f=field(),s={elapsed:1,seed:6,events:[]},e={id:3,unitId:'t1',type:'deposit',from:{x:2,y:6},t:1};
  f.captureDepartures(s);f.state=s;
  const last={x:2.2,y:5.5,z:4,ox:11,oy:-2};
  f.lastPositions.set('t1',last);s.events=[e];f.captureDepartures(s);
  const p=f.world(last.x,last.y,last.z);
  assert.deepEqual(f.departurePoint(e,0,f.sitePose(0)),{x:p.x+11,y:p.y-2});
  assert.deepEqual(f.departurePoint(e,1,f.sitePose(0)),f.world(f.sitePose(0).x,f.sitePose(0).y,24));
  f.lastPositions.set('t1',{x:0,y:0,z:0});f.captureDepartures(s);
  assert.equal(f.departures.get(3).x,last.x);
  const death={...e,type:'death'};f.captureDepartures({...s,events:[death]});
  assert.deepEqual(f.departurePoint(death),f.world(e.from.x,e.from.y));
});

test('guard aiming selects the ground even where a captain overlaps the tile',()=>{
  const f=field(),tile=f.tile(4,4),p=f.screenPoint(4,4);
  f.addHit(tile,{kind:'tile',x:4,y:4});f.addHit(tile,{kind:'captain',id:'cover'});
  f.ui.guardMode=true;assert.deepEqual(f.pick(p.x,p.y),{kind:'tile',x:4,y:4});
  f.ui.guardMode=false;assert.equal(f.pick(p.x,p.y).id,'cover');
});

test('the two near-miss exchanges stop on death, command phase and real fire time',()=>{
  const f=field(),a={id:'c2',x:1,y:2,hp:9,status:'attacking'},b={id:'c3',x:3,y:3,hp:10};
  f.state={phase:'action',units:[a,b]};f.recent=new Map([['engage:c2',{t:2,duration:3,targetId:b.id}]]);
  for(const [at,beat] of [[2.78,.25],[3.95,.64]]){f.visualTime=at;const duel=f.engagements()[0];assert.equal(duel.beat,beat);assert.ok(duel.dodge>0)}
  b.hp=0;assert.deepEqual(f.engagements(),[]);b.hp=10;
  f.state.phase='command';assert.deepEqual(f.engagements(),[]);f.state.phase='action';
  f.visualTime=5;assert.deepEqual(f.engagements(),[]);assert.equal(a.hp,9);assert.equal(b.hp,10);
});

test('guard overlays expose both live tiles and only friendly pending reservations',()=>{
  const f=field(),marks=[];f.guardMark=(tile,_,pending)=>marks.push([tile,pending]);
  f.ctx={setLineDash(){},beginPath(){},closePath(){},moveTo(){},lineTo(){},fill(){},stroke(){},fillRect(){}};
  f.state={phase:'command',players:[{transit:true},{transit:true}],units:[
    {id:'a',kind:'captain',team:0,x:2,y:3,hp:5,guard:{x:1,y:1},order:{type:'guard',target:{x:3,y:3}}},
    {id:'b',kind:'captain',team:1,x:5,y:3,hp:5,guard:{x:4,y:4},order:{type:'guard',target:{x:6,y:6}}}
  ]};
  f.overlays();assert.deepEqual(marks,[[{x:1,y:1},false],[{x:3,y:3},true],[{x:4,y:4},false]]);
});
