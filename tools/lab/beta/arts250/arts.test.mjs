// CORIUM_PLAYER is a disposable assembled Three release.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {stanceLoad,formationClose} from './poses.mjs';
import {tracerWake,extraBudget,brokenPlate,ultimatePan,laneMix} from './effects.mjs';
import {installArts250} from './install.mjs';

const player=process.env.CORIUM_PLAYER;
const read=p=>readFileSync(resolve(player,p),'utf8');
const moduleFor=p=>player&&import(pathToFileURL(resolve(player,'assets/three',p+'.js')));
const art=await moduleFor('union-action-polish');
const motion=await moduleFor('elite-motion-events');
const gear=await moduleFor('armament');
const integrated=(name,fn)=>test(name,{skip:!player},fn);
const durations={idle:1,walk:.5,attack:.45,hit:.31,guard:.36,skill:.5,cast:.35,critical:.56,death:.89,dodge:.51};
const strike={at:2,beat:0,take:0,result:'hit',sx:2,sy:3,tx:2,ty:4,duration:.26};
const impact={at:2,sx:2,sy:4,x:2,y:3,weaponId:'U06',stroke:0,result:'hit',loss:31};
function frame(id,unit,battle={},options={},now=2.1){
  const u={id,x:2,y:3,side:0,hp:100,curhp:84,live:true,deployment:2,entryAt:0,
    rng:gear.attackFitting(id,0).range,role:'전사',...unit};
  const state={elapsed:now,phase:'action',skillCues:[],captains:[u],troops:[],passiveCues:[],shots:[],
    left:8,site:[0,2],teams:['union','black_comet'],...battle};
  const p={field:true,x:2,y:3,yaw:0},before=JSON.stringify([p,u,state]);
  const clip=motion.selectEliteMotion(u,p,now,state,durations,options);
  const plan=art.planMotion(id,u,p,now,state,clip,durations,art.motionMemory(),options);
  assert.equal(JSON.stringify([p,u,state]),before);
  for(const v of Object.values(plan.offsets))assert.ok(v.every(Number.isFinite),id);
  return plan;
}

integrated('221–230 · the running build has every effect and rejects a second installation',async()=>{
  const contains=(src,fn)=>assert.ok(read(src).includes(fn.toString()),fn.name);
  contains('assets/three/union-action-polish.js',stanceLoad);
  contains('assets/three/final-pose.js',formationClose);
  contains('assets/three/strike-art.js',tracerWake);
  contains('territos/v17/three-renderer.js',brokenPlate);
  contains('territos/v17/three-renderer.js',extraBudget);
  contains('territos/v16/world.js',ultimatePan);
  contains('territos/v17/sound.js',laneMix);
  let writes=0;
  await assert.rejects(installArts250(read,()=>writes++),/arts250/);
  assert.equal(writes,0);
});

integrated('221, 222, 224 · every production ID samples resolved hits, plants only in melee and offloads wounds',()=>{
  for(const house of 'UBAM')for(let i=1;i<=20;i++){
    const id=house+String(i).padStart(2,'0');
    assert.equal(frame(id,{impact}).stanceLoad,'catch-sweep',id);
    assert.ok(!frame(id,{curhp:84}).stanceLoad);
    assert.equal(frame(id,{curhp:14}).stanceLoad,house==='M'?'lock':'limp',id);
    const delivery=frame(id,{strike});
    assert.equal(!!delivery.stanceLoad,!delivery.delivery.shot,id);
  }
  for(const [unit,battle,options] of [
    [{strike:{...strike,result:'evade'}}],[{strike:{...strike,result:'miss'}}],
    [{impact:{...impact,loss:0}}],[{strike},{},{reduced:true}],[{curhp:14},{phase:'command'}],
    [{curhp:20},{},{showcase:true}]
  ])assert.ok(!frame('U01',unit,battle,options).stanceLoad);
});
test('221 · head lags the ribs, material changes compression and feet never move',()=>{
  function sample(weapon,now){
    const plan={name:'hit',response:{kind:'contact',edge:-1,weapon},offsets:{}};
    stanceLoad(plan,{impact,hp:100,curhp:25},{field:true},now,{phase:'action'});
    assert.deepEqual(Object.keys(plan.offsets),['chest','head']);
    return plan.offsets;
  }
  assert.ok(sample('slam',2.11).chest[0]>sample('aim',2.11).chest[0]);
  assert.ok(sample('slam',2.06).head[0]<0&&sample('slam',2.19).head[0]>0);
});
test('222 · both ankle corrections cancel the attacking knee rotation',()=>{
  const plan={name:'attack',delivery:{attack:true,kind:'slam',hand:1,t:.32},offsets:{}};
  stanceLoad(plan,{strike,hp:100,curhp:25},{field:true},2.11,{phase:'action'});
  for(const leg of ['right_','left_']){
    const sum=['thigh','shin','foot'].reduce((n,key)=>n+plan.offsets[leg+key][0],0);
    assert.ok(Math.abs(sum)<1e-8);
  }
});
test('223, 230 · a glint inside the original arc, mobile degrades secondary detail before contact',()=>{
  for(const k of ['aim','bow','lob','spell','shot']){
    const peak=t=>Array.from({length:13},(_,idx)=>tracerWake(k,t,idx/12)).reduce(
      (p,v,i)=>v>p.v?{v,i}:p,{v:0,i:0});
    assert.ok(peak(.15).i<peak(.65).i);
    assert.equal(peak(1).v,0);
  }
  assert.equal(extraBudget(null,{}),22);
  assert.equal(extraBudget({step:1},{}),8);
  assert.equal(extraBudget(null,{fps:30}),8);
  assert.equal(extraBudget({step:2},{}),0);
  assert.equal(extraBudget(null,{quality:'low'}),0);
});
test('225 · one bounded damage pass per hull, none on a healthy hull or during the sinking',()=>{
  for(const faction of ['union','astra','black_comet','monarch']){
    for(const [tier,hp,n] of [[0,.76,0],[0,.75,2],[1,.5,3],[2,.25,5],[3,.1,6],[4,0,0]]){
      const a=[];
      brokenPlate([[],[],[0,.4,0]],faction,1,tier,hp,1,(...args)=>a.push(args),false);
      assert.ok(a.flat().every(Number.isFinite));assert.equal(a.length,n);
    }
  }
});
test('226 · shared camera moves toward visible cues and returns, no shift in tutorial, commands or result',()=>{
  const pan=(faction,t,scene={},rotation=0)=>{
    const center={x:0,y:0};
    const tile={x:5,y:1},cue={...tile,bank:tile,faction,at:0,tiles:[{...tile,to:tile}]};
    ultimatePan({phase:'action',ultimateCues:[cue],...scene},t,center,rotation,1.2,568,320);
    return center;
  };
  for(const f of ['union','astra','black_comet','monarch']){
    const center=pan(f,.5);
    assert.ok(center.x<0&&Math.hypot(center.x,center.y)<=10.561);
    assert.ok(pan(f,.5,{},2).x>0);
    for(const extra of [{phase:'command'},{winner:0},{matchMode:'tutorial'},{ultimateCues:[]}]){
      assert.deepEqual(pan(f,.5,extra),{x:0,y:0});
    }
    for(const t of [-.01,0,2.7])assert.deepEqual(pan(f,t),{x:0,y:0});
  }
});
test('227, 228 · eight closing responses are distinct and do not target a hidden captain',()=>{
  const samples=new Set();
  for(const f of 'UBAM')for(const win of [true,false]){
    const run=leader=>{
      const r=[];
      formationClose(f,{x:3,y:2,side:0},{yaw:0},{captains:leader?[leader]:[]},.72,win,1,(...a)=>r.push(a));
      return JSON.stringify(r);
    };
    const leader={side:0,x:1,y:2,isSquadCaptain:true,live:true,curhp:60};
    assert.equal(run({...leader,hidden:true}),run(null));
    samples.add(run(leader));
  }
  assert.equal(samples.size,8);
});
test('229 · a close hit clears space in its lane without masking a warning or the other side',()=>{
  const voices=[{battle:true,sp:{world:true,pan:.44},started:3,kind:'read/impact',layers:new Set([1])}];
  const sample=(pan,kind,rank,t)=>{
    const sp={gain:1,pan,world:true,reflection:.14};
    laneMix(voices,t,sp,kind,rank);return sp;
  };
  assert.ok(sample(.44,'weapon/auto',1,3.01).gain<1);
  assert.ok(sample(.44,'step',0,3.01).gain<sample(.44,'weapon/auto',1,3.01).gain);
  assert.equal(sample(-.44,'step',0,3.01).gain,1);
  assert.equal(sample(.44,'watch/breach',6,3.01).gain,1);
  assert.equal(sample(.44,'step',0,3.31).gain,1);
});
