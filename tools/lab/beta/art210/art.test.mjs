import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {contactLight,witness,carryBeat,depthMix} from './animation.mjs';
import {scorchedDeck,rimMotion,packFill} from './landscape.mjs';

const player=process.env.CORIUM_PLAYER;
const read=path=>readFileSync(resolve(player,path),'utf8');
const renderer=read('territos/v17/three-renderer.js');
const loader=read('assets/three/elite-glb-loader-v1.js');
const sound=read('territos/v17/sound.js');
const T=await import(pathToFileURL(resolve(player,'assets/three/three.module.min.js')));

test('191–200 hooks are present in the final assembled release',()=>{
  for(const fn of [witness,carryBeat,scorchedDeck,rimMotion,packFill])assert.ok(renderer.includes(fn.toString()));
  assert.ok(loader.includes(contactLight.toString())&&loader.includes('shader.uniforms.contactAxis=contactAxis;'));
  assert.ok(sound.includes(depthMix.toString())&&sound.includes('depthMix(sp,kind,rank,density)'));
  assert.ok(renderer.includes('witness(plan,u,p,time,battle,rotate);'));
});

test('191 · 80 elite IDs light only the receiving side at positive contact and clear on exit',()=>{
  const axis=new T.Vector4(),tint=new T.Color(),colors=new Set();
  const impact={sx:2,sy:3,x:3,y:3,at:1,loss:24,result:'hit'};
  for(const group of 'UBAM')for(let n=1;n<=20;n++){
    const unit={id:group+String(n).padStart(2,'0'),impact};
    for(const result of ['hit','graze','intercept','predicted']){
      impact.result=result;
      contactLight(axis,tint,unit,1.02,true);
      assert.ok(axis.w>0&&axis.x<0&&axis.z===0);
      colors.add(tint.getHex());
      for(const [time,enabled] of [[1.02,false],[.96,true],[1.3,true]]){
        contactLight(axis,tint,unit,time,enabled);assert.equal(axis.w,0);
      }
    }
    contactLight(axis,tint,{...unit,entryAt:1.01},1.03,true);assert.equal(axis.w,0);
    for(const result of ['miss','evade','blocked']){
      contactLight(axis,tint,{impact:{...impact,result}},1.02,true);assert.equal(axis.w,0);
    }
    contactLight(axis,tint,{lastHit:{...impact,loss:0}},1.02,true);assert.equal(axis.w,0);
  }
  assert.equal(colors.size,4);
});

test('192–193 · a single idle reaction follows an ally or a public hit, never a hidden or future cue',()=>{
  const ally=Object.freeze({id:'U02',side:0,at:2,x:3,y:3});
  const u=Object.freeze({id:'U01',side:0,live:true,entryAt:1});
  const run=(fallen=[],captains=[],context={})=>{
    const joints={};
    witness({name:'idle',phase:'idle',...context},u,{x:2,y:3,field:true},2.17,
      {phase:'action',fallen,captains},(_,k,...v)=>{joints[k]=v});
    return joints;
  };
  const hit={live:true,impact:{...ally,loss:11,result:'hit'}};
  const turn=run([ally]),brace=run([],[hit]);
  assert.ok(turn.head[1]>0&&brace.head[1]<0);
  assert.deepEqual(run([ally],[hit]),turn);
  for(const f of [{at:2.4},{hidden:true},{x:6},{side:1}])assert.deepEqual(run([{...ally,...f}]),{});
  assert.deepEqual(run([],[{...hit,hidden:true}]),{});
  for(const mode of [{name:'attack'},{status:'root'},{reaction:'hit'}])assert.deepEqual(run([ally],[hit],mode),{});
});

test('194 · the attack direction picks the deck scar, turns stay local and the debris cools',()=>{
  const row={g:new T.Group()},points=[[0,.28,-1],[0,.35,1]];
  const hit={at:1,amount:50,from:{x:3.5,y:6}};
  const marks=(t,h=hit,low=false)=>{
    const list=[];scorchedDeck(row,points,h,t,(...p)=>list.push(p),low);return list;
  };
  const first=marks(1.42);
  assert.ok(first.length>3&&first[0][2]>0&&first.flat().every(Number.isFinite));
  row.g.rotation.y=Math.PI;
  assert.deepEqual(marks(1.42),first);
  assert.ok(marks(1.42,{...hit})[0][2]<0);
  assert.equal(marks(.8).length,0);
  assert.equal(marks(6).length,0);
  assert.equal(marks(1.42,hit,true).length,3);
});

test('195–198 · four deterministic silhouettes stay outside the grid with a 24-block cap',()=>{
  const samples=new Set();
  for(const stage of [1,6,11,16]){
    function draw(time){
      const list=[];rimMotion(stage,time,(...args)=>list.push(args));
      assert.ok(list.length>0&&list.length<=24&&list.flat().every(Number.isFinite));
      for(const [x,,z] of list)assert.ok(Math.max(Math.abs(x),Math.abs(z))>4);
      return list;
    }
    const a=draw(1);assert.deepEqual(a,draw(1));assert.notDeepEqual(a,draw(1.15));samples.add(JSON.stringify(a));
  }
  assert.equal(samples.size,4);
});

test('199 · pack fill follows real progress and yields cleanly to heavy hauling and reduced motion',()=>{
  const u={mode:'mining',mine:0,hp:20,progress:4};
  const g=new T.Group(),body=new T.Group(),cargo=new T.Group();
  g.add(body);body.add(cargo);cargo.visible=false;
  const row={g,body,cargo};
  const collect=()=>{
    const blocks=[];packFill(u,row,1,1,new T.Vector3(),(...v)=>blocks.push(v),false);return blocks;
  };
  const full=collect();
  assert.equal(full.length,3);u.progress=1;assert.ok(collect()[0][3]<full[0][3]);
  u.carry=20;assert.deepEqual(collect(),[]);
  const run=(load,reduced=false)=>{
    cargo.visible=true;cargo.position.y=0;g.userData.unitArt={motion:'haul'};
    row.external={crewBase:[1],joints:new Map([['chest',new T.Group()]])};
    carryBeat(row,{...u,carry:load,stepAt:2,stepDuration:1,loadedAt:1},{moving:true},2.5,reduced);
    return cargo.position.y;
  };
  assert.ok(run(20)<run(10)&&run(10)<0);assert.equal(run(20,true),0);
});

test('200 · reflections widen close up while distant shots stay audible and protected cues stay centred',()=>{
  const mix=(distance,kind='weapon/pistol',rank=1,world=true)=>{
    const sp={world,distance,gain:1,pan:.4};depthMix(sp,kind,rank,1);return sp;
  };
  const near=mix(0),far=mix(1.8),step=mix(1.8,'step');
  assert.ok(near.gain>far.gain&&far.gain>step.gain&&step.gain>0);
  assert.ok(near.reflection<far.reflection&&near.reflectedPan<far.reflectedPan&&far.reflectedPan<0);
  for(const protectedCue of [mix(1,'watch/breach',6),mix(1,'select'),mix(1,'weapon/pistol',1,false)]){
    assert.equal(protectedCue.gain,1);assert.equal(protectedCue.reflection,undefined);
  }
});

test('overlay reuses the live damage batch, scales back under load and releases on reduced motion',()=>{
  const start=renderer.indexOf('function scorchedDeck('),end=renderer.indexOf('function drawFinaleCargo(',start);
  assert.ok(start>0&&end>start);
  const create=Function(renderer.slice(start,end)+';return createFinaleCarriers')();
  const layer=create(T),i={input:{id:'stage'},fx:new T.Group(),actorsByUnit:new Map(),ships:[]};
  const scene={phase:'action',troops:[],carrierHP:[800,800],elapsed:1};
  const frame=(e={},showcase=false)=>layer.update(i,{stage:1,...e},scene,1.03,showcase);
  frame();assert.equal(i.fx.children.length,1);
  const batch=i.fx.children[0];assert.ok(batch.isInstancedMesh&&batch.visible&&batch.count<=24);
  assert.ok(batch.instanceMatrix.array.every(Number.isFinite));
  for(const e of [{preview:true},{reduced:true},{sequence:{kind:'intro'}}]){
    frame(e);assert.equal(batch.count,0);assert.ok(!batch.visible);
  }
  frame({},true);assert.equal(batch.count,0);
  i.pacing={step:1};frame();assert.equal(batch.count,0);
  i.ships=[{faction:'union',g:new T.Group()}];
  scene.carrierHP[0]=750;
  scene.hullHits=[{at:1,amount:50,from:{x:4,y:3}}];
  frame();assert.ok(batch.count>0&&batch.count<=3);
  scene.carrierHP[0]=60;i.pacing=null;frame();
  assert.ok(batch.count<=112&&layer.info().tiers[0]===3);
  frame({reduced:true});assert.equal(batch.count,0);
  layer.dispose();assert.equal(i.fx.children.length,0);
});
