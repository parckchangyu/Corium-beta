import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=name=>readFileSync(new URL(name+'.js',import.meta.url),'utf8');
const {exchange400,playExchange400}=Function(src('exchange')+';return {exchange400,playExchange400}')();
const {doctrine400,preference400,follow400}=Function(src('tactics')+';return {doctrine400,preference400,follow400}')();
const records=Function('unitById',src('record')+';return Service400')(()=>({faction:'union'}));
const actor=(x,y,id,side=0)=>({id,x,y,deployment:Number(id.slice(1)),live:true,side,hp:160,curhp:130});
const c=actor(3,3,'U01'),a=actor(3,4,'B02',1),b=actor(4,3,'B03',1),d=actor(2,3,'B04',1);
const hit=(dx,dy,loss=20)=>({dx,dy,loss,at:1,kind:'hit'});
test('one versus three: each loaded shoulder survives simultaneous hits, bounded torso, no ghost hit',()=>{
  const s={captains:[a,b,c,d]},copy=structuredClone(s);
  const wind={at:.8,duration:.2,tx:3,ty:3};
  const incoming={captains:s.captains.map(v=>v===c?c:{...v,windup:wind})};
  const base=exchange400(s,c,.94,0,[]),pre=exchange400(incoming,c,.94,0,[]);
  assert.ok(pre.cover>base.cover&&pre.tight>base.tight);
  const cross=[hit(1,0,46),hit(0,1),hit(-1,0,5)];
  for(let j=0;j<64;j++){
    const yaw=j*Math.PI/32,x=exchange400(s,c,1.066,yaw,cross);
    assert.equal(x.hits,3);assert.ok(Object.values(x).every(Number.isFinite));assert.ok(Math.abs(x.turn)<=26);
  }
  const both=exchange400(s,c,1.066,0,cross);
  assert.ok(both.left>0&&both.right>0&&both.turn<0);
  assert.equal(exchange400(s,c,1.65,0,cross).hits,0);
  assert.deepEqual(copy,s);
});
test('opponent changes recovery, independent of camera and order data',()=>{
  const u={...c,strike:{at:1,tx:3,ty:4,melee:true}};
  const seen={...a,impact:{serial:c.deployment,at:1,result:'hit'}};
  assert.ok(exchange400({captains:[seen]},u,1.18,0,[]).answer>.6);
  assert.equal(exchange400({captains:[a]},u,1.18,0,[]).answer,0);
  assert.equal(exchange400({captains:[{...b,x:7,order:{to:c}}]},c,1.12,0,[]),null);
  playExchange400({}, {},c,{},1,{},{},{},false);
});
test('campaign targeting, cover, warning cells and player / opponent isolation',()=>{
  const s={energyCombat:true,matchMode:'campaign',teams:['union','astra'],orders400:{U01:{focus:'cargo',posture:'line'}},captains:[c,a,b,d,actor(1,3,'U04')]};
  const cargo={carry:10,hp:20},p=doctrine400(s,c);
  assert.ok(preference400(p,c,cargo,s)<preference400(p,c,a,s));
  assert.equal(follow400(s,c,p,{x:4,y:3}),false);
  assert.equal(follow400(s,c,p,{x:3,y:4}),true);
  s.environment={warning:{x:2,y:3,size:2}};
  assert.equal(follow400(s,c,p,{x:3,y:4}),false);
  assert.equal(follow400(s,c,{posture:'hold'},a),false);
  for(const mode of ['friend','duel','tutorial','training-mock'])assert.equal(doctrine400({...s,matchMode:mode},c),null);
  assert.equal(doctrine400({...s,rival:{}},c),null);
});
test('one match per id, redeployments, bounded history and damaged rows',()=>{
  const b={},r={id:'U01',sorties:2,kills:2,mvp:1,dealt:48.6};
  for(let n=1;n<=7;n++)records.settle(b,{stageId:n,faction:'union',result:'win',service400:[r,r]});
  const row=records.clean(b.service400).U01;
  assert.deepEqual(row.recent,[7,6,5,4,3]);assert.equal(row.sorties,14);assert.equal(row.matches,7);
  assert.equal(row.mvp,7);assert.equal(row.best,49);
  assert.deepEqual(records.clean({bad:{matches:1},U01:null}),{});
});
