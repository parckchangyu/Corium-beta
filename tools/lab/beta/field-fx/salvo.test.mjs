// CORIUM_PLAYER=<assembled player> node --test salvo.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import vm from 'node:vm';

const root=resolve(process.env.CORIUM_PLAYER);
const moduleFor=file=>import(pathToFileURL(resolve(root,'assets/three',file+'.js')));
const T=await moduleFor('three.module.min');
const {createTrails,drawStrike}=await moduleFor('strike-art');
const {attackFitting}=await moduleFor('armament');
const {PERFORMANCE}=await moduleFor('elite-performance');
const source=readFileSync(resolve(root,'territos/v17/three-renderer.js'),'utf8');
const scope={};
vm.runInNewContext(source.slice(source.indexOf('globalThis.CoriumBattleArt=(()=>{')).split('\n})();')[0]+'\n})();',scope);
const art=globalThis.CoriumBattleArt=scope.CoriumBattleArt;
const camera=new T.PerspectiveCamera(),parent=new T.Group(),trails=createTrails(T,parent);
camera.position.set(-2,5,-4);camera.lookAt(0,0,0);camera.updateMatrixWorld();
const point=(x,z,h)=>new T.Vector3(x-3.5,h,z-3.5);
const flag={U:'union',B:'black_comet',A:'astra',M:'monarch'};
function shot(id='U10',extras={}){
  const {shot,range}=attackFitting(id,0);
  return Object.freeze({eliteId:id,x:3,y:2,tx:3,ty:3,take:0,deployment:1,faction:flag[id[0]],
    rng:range,side:0,result:'hit',duration:shot?.26:.31,...extras});
}
const finite=q=>assert.ok([q.x,q.y,q.z].every(Number.isFinite));
function frame(sh,t,overrides={}){
  const parts=[],extra=[],shots=Array.isArray(sh)?sh:[sh];
  const paint={point,particles:true,ships:[],receipts:true,ribbon:trails.ribbon,
    spark:finite,pulse:finite,...overrides};
  const fn=paint.ribbon.extra;
  paint.ribbon.extra=(path,w,h,a)=>{
    if(!fn(path,w,h,a))return false;
    const samples=[path(0),path(.5),path(1)];
    samples.forEach(finite);
    extra.push(samples);
    return true;
  };
  try{
    trails.begin(camera);
    for(const s of shots)assert.equal(drawStrike(s,t,null,paint),true);
    art.props({},0,paint,null,(kind,q)=>{finite(q);parts.push(kind)});
    trails.end();
  }finally{paint.ribbon.extra=fn}
  const geo=parent.children[0].geometry;
  const count=geo.drawRange.count/(12*4*6);
  for(const key of ['position','color']){
    const {array,itemSize}=geo.getAttribute(key);
    assert.ok(array.subarray(0,count*65*itemSize).every(Number.isFinite));
  }
  return {extra,brass:parts.filter(k=>k==='spentBrass').length,count};
}
test('recorded burst times, both sides, one ejection sequence per take even with spread',()=>{
  for(const side of [0,1])for(const [id,interval,count] of [
    ['U10',55,3],['U14',55,3],['U04',74,2],['U13',74,2],['B19',74,2],['U09',0,1],['M13',0,1]
  ]){
    const s=shot(id,{side});
    for(const ms of [0,54,56,73,75,109,111,142]){
      const n=interval?Math.min(count,1+Math.floor(ms/interval)):1;
      assert.equal(frame(s,ms/260).brass,n,id+' '+ms);
      assert.equal(frame([s,{...s,tx:4}],ms/260).brass,n);
    }
  }
});
test('all 80 fittings have finite geometry across contact, recovery, grazing and interception',()=>{
  const ids=Object.keys(PERFORMANCE);
  assert.equal(ids.length,80);
  for(const id of ids)for(const [t,result] of [[0,'hit'],[.33,'intercept'],[.5,'graze'],[.78,'hit'],[.98,'predicted']]){
    const {count}=frame(shot(id,{result}),t);
    assert.ok(count<25,id+' '+count);
  }
  assert.equal(frame(shot('A05'),.5).extra.length,1);
  assert.equal(frame(shot('A05',{result:'intercept'}),.5).extra.length,2);
  assert.equal(frame(shot('U11'),.2).extra.length,3);
});
test('bypass remains banked, carrier aim follows bay, no extra contact after expiry',()=>{
  const bank=frame(shot('U10',{bypass:true}),.174).extra[0];
  assert.ok(bank[1].y>1.55);
  let side;
  const {extra}=frame(shot('U10',{ty:-1}),.24,{bay:n=>{side=n;return new T.Vector3(-2,1,8)}});
  assert.equal(side,1);
  assert.ok(extra[0][2].z>7);
  trails.begin(camera);
  assert.equal(drawStrike(shot(),1,null,{point,ribbon:trails.ribbon}),false);
  trails.end();
});
test('limited visual budget and no new effects with reduced motion, weak devices or unmatched results',()=>{
  for(const options of [{low:true},{particles:false},{reduced:true},{readLead:false},{crowding:{size:7,get(){return 0}}}]){
    const {brass,extra}=frame(shot(),.47,options);
    assert.equal(brass+extra.length,0);
  }
  for(const result of ['miss','evade','blocked']){
    const {brass,extra}=frame(shot('U10',{result}),.47);
    assert.equal(brass+extra.length,0);
  }
  const group=Array.from({length:24},(_,deployment)=>shot('U11',{deployment}));
  assert.equal(frame(group,.2).extra.length,22);
  assert.equal(frame(shot('U11'),.2).extra.length,3);
});
