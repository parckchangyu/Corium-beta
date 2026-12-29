import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';
import './poses.js';
const base=join(process.env.CORIUM_PLAYER||'.','assets/three');
const load=file=>import(pathToFileURL(join(base,file)));
const {stageArrivals,flight,LAND,DOCK,TOUCH,packFlight}=await load('stage-deployment.js');
const {Vector3}=await load('three.module.min.js');
const ground=new Vector3(-1,0,2),origin=new Vector3(-1,.67,4);
function setup(faction){
  const h={at:0,faction,ground,origin,yaw:Math.PI,scale:1,dropHeight:2,side:0};
  const u={entryAt:0,stepAt:null,live:true};
  const actors=new Map([[u,{spawnFacing:h}]]);
  const returns=new Set();
  const draw=(t,options={})=>{
    const list=[];
    const paint={particles:true,pulse(){},spark(){},beam(){},ribbon(fn){
      for(const d of [0,.25,.5,.75,1])assert.ok(fn(d).toArray().every(Number.isFinite));
    },hull:()=>origin,...options};
    stageArrivals(t,paint,actors,(name,v)=>{list.push(name);assert.ok(v.toArray().every(Number.isFinite))},returns);
    return {list,active:!!paint.arriving};
  };
  return {actors,returns,draw,h};
}
test('four launch rigs own the tactical pass without a skill, including the hidden frame of summoning',()=>{
  const empty={active:false,list:[]};
  for(const [faction,item] of [['union','stabilizer'],['black_comet','pack'],['astra','sigil'],['monarch','gilt']]){
    const {draw,h}=setup(faction);
    assert.deepEqual(draw(-1),empty);
    for(const t of [.04,.17,.35,.42,.51,LAND,.66,.76,.98,1.1]){
      const frame=draw(t);
      assert.ok(frame.active);
      assert.deepEqual(frame,draw(t));
      if(t===.35)assert.ok(frame.list.includes(item),faction);
    }
    assert.deepEqual(draw(DOCK),empty);assert.deepEqual(draw(.25,{reduced:true}),empty);
    assert.ok(flight(h,faction==='monarch'?TOUCH:LAND).lift<1e-9);
    if(faction==='astra'){
      const g={visible:true,position:ground,rotation:{y:0}};
      const row={g,appearance:flight(h,.1)};
      const out=CoriumStagePoses({actorsByUnit:new Map([[{id:'A02'},row]]),ships:[]},{boardSize:10});
      assert.equal(out[0].scale,.001);
      assert.ok(draw(.35).list.includes('rosette'));
    }
  }
});
test('released comet packs retain their own lifetime and meet the moving carrier exactly once',()=>{
  const {h,actors,draw,returns}=setup('black_comet');
  draw(.31);actors.clear();
  for(const t of [LAND,.723,.95,1.21]){
    const f=draw(t);assert.ok(f.active);assert.equal(f.list.filter(x=>x==='jet').length,2);
  }
  const target=new Vector3(2,.56,2);
  assert.ok(packFlight(h,DOCK,target).p.distanceTo(target)<1e-6);
  assert.equal(draw(DOCK).active,false);assert.equal(returns.size,0);
  assert.equal(draw(.3).active,false);
});
