import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';
import {makeCuts303,weight303} from './install.mjs';

const root=process.env.CORIUM_PLAYER;
const check=(name,fn)=>test(name,{skip:!root},fn);
const asset=part=>import(pathToFileURL(join(root,'assets/three',part+'.js')));
const T=root&&await asset('three.module.min'),gear=root&&await asset('armament');
function sample(){
  const stage=new T.Group(),cam=new T.OrthographicCamera(-4,4,4,-4,.1,100);
  const cuts=makeCuts303(T,stage,gear.attackFitting,gear.attackPose);
  const mesh=stage.children[0];
  const unit={id:'B01'},target={x:4,y:4,at:3,amount:35};
  const state={winner:null,phase:'action',damageCues:new Map([[unit,target]])};
  const ev={at:3,result:'hit',sx:4,sy:3,serial:4,stroke:0,take:0,weaponId:'U07',loss:35};
  target.contacts={hit:ev};
  function draw(age,quality={},yaw=0){
    cam.position.set(6*Math.sin(yaw),7,6*Math.cos(yaw));cam.lookAt(0,0,0);cam.updateMatrixWorld();
    cuts.begin(cam);cuts.draw(state,3+age,{point:(x,y,h)=>new T.Vector3(x-4,h,y-4),particles:true,...quality});
    if(!mesh.visible)return [];
    const len=mesh.geometry.drawRange.count;
    assert.ok(len>0&&len<=2304&&len%3===0);
    const points=mesh.geometry.getAttribute('position').array.subarray(0,3*len);
    assert.ok(points.every(v=>Number.isFinite(v)&&Math.abs(v)<2));
    return Array.from(points);
  }
  return {state,target,unit,draw,ev,cuts,stage};
}

check('303 · 80 fittings preserve the original impact tile across four camera angles, deterministic seek and disposal',()=>{
  const {draw,ev,stage,cuts}=sample();
  for(const faction of 'UBAM')for(let i=1;i<=20;i++){
    ev.weaponId=faction+String(i).padStart(2,'0');
    for(const theta of [0,Math.PI/2,Math.PI,Math.PI*1.5]){
      const live=draw(.066,{},theta);assert.ok(live.length);
      draw(.156,{},theta);
      assert.deepEqual(live,draw(.066,{},theta));
    }
  }
  assert.equal(stage.children.length,1);
  cuts.dispose();
  assert.equal(stage.children.length,0);
});
check('303 · separate impact silhouettes, suppressed false contacts and density budget',()=>{
  const {draw,ev,target,state,unit,cuts}=sample();
  const signatures=new Set();
  for(const result of ['graze','intercept','predicted','hit']){
    ev.result=result;target.contacts={[result]:ev};
    const full=draw(.04);
    signatures.add(String(full));
    assert.ok(full.length>draw(.04,{low:true}).length||result==='intercept');
    assert.equal(draw(.40).length,0);
  }
  assert.equal(signatures.size,4);
  for(const key of ['miss','evade','blocked']){
    ev.result=key;assert.equal(draw(.04).length,0);
  }
  ev.result='hit';
  for(const opt of [{particles:false},{reduced:true}])assert.equal(draw(.04,opt).length,0);
  assert.equal(draw(-.001).length,0);
  for(const patch of [{loss:0},{at:2.96},{weaponId:'T-01'},{sx:NaN},{weaponId:null}]){
    target.contacts={hit:{...ev,...patch}};assert.equal(draw(.06).length,0);
  }
  target.contacts={hit:ev};
  for(const k of [0,1,2]){
    state.winner=k;assert.equal(draw(.06).length,0);
  }
  state.winner=null;
  state.phase='command';assert.equal(draw(.06).length,0);state.phase='action';
  const one=draw(.03);
  target.contacts={hit:ev,graze:{...ev,result:'graze'}};
  assert.deepEqual(draw(.03),one);
  for(let i=0;i<24;i++)state.damageCues.set({...unit},target);
  draw(.03);assert.equal(cuts.count(),6);
  draw(.03,{busy303:true});assert.equal(cuts.count(),3);
});
test('303 · contact sound reads this event only and preserves the voice count',()=>{
  const original={sprite:'body',speed:1,level:.2},gear={type:id=>id};
  const impact={at:2,result:'hit',loss:22,take:1};
  const mix=(id,kind='receive/hit',time=2)=>weight303(original,kind,{impact:{...impact,weaponId:id}},time,gear);
  for(const [id,name] of Object.entries({hammer:'smash',blade:'edge',coil:'bark',scope:'heavy',fist:'body'})){
    const choice=mix(id);
    assert.equal(choice.sprite,name);assert.ok(choice.speed>.7&&choice.speed<1.5&&choice.level<=.33);
    assert.deepEqual(Object.keys(choice),Object.keys(original));
  }
  for(const name of ['read/impact','receive/intercept','receive/graze','receive/predicted','weapon/hammer']){
    assert.equal(mix('hammer',name),original);
  }
  assert.equal(mix('hammer','receive/hit',2.1),original);
  assert.equal(mix(null),original);
  assert.equal(weight303(null,'receive/hit',null,2,gear),null);
});
check('303 · field renderer, strike batch and effects palette installed together',async()=>{
  for(const [file,key] of [['assets/three/strike-art.js','makeCuts303('],['territos/v17/three-renderer.js','i.trails.cuts303.draw('],
      ['territos/v17/sound.js','weight303(pickEngagement(kind)'],['territos/battle-v15.js',"||kind==='receive/hit'?position:null"]]){
    assert.ok((await readFile(join(root,file),'utf8')).includes(key),file);
  }
});
