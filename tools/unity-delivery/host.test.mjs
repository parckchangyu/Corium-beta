import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

test('a slow online field accepts input at 12s and can finish the same Unity scene without reopening it',()=>{
  const source=readFileSync(new URL('host.js',import.meta.url),'utf8')
    .replaceAll('__CAPABLE__','yes').replaceAll('__PREFETCH__','[]');
  let timer,opened=0,closed=0,linked=0;
  const doc={dataset:{}},player={coriumView:'battle',coriumExpected:8,coriumLoaded:0,
    CoriumStage:true,CoriumGame:{BindField:()=>true},coriumFinishGround(){linked++}};
  const document={documentElement:doc,createElement(){
    opened++;
    return {contentWindow:player,setAttribute(){},style:{},remove(){closed++}};
  }};
  const app={document,state:{matchMode:'friend'},location:{search:''},URLSearchParams,performance,
    addEventListener(){},setInterval(){},setTimeout(f,ms){return timer={f,ms}},
    clearTimeout(t){if(t===timer)timer=null},CoriumStageCamera:()=>({}),CoriumStagePoses:()=>[]};
  app.window=app;
  runInNewContext(source,app);
  const i={input:{id:'stage'},canvas:{style:{},parentNode:{insertBefore(){}}}};
  const render=()=>app.CoriumPaintStage(i,{},app.state,1,640,320);
  assert.equal(render(),false);
  assert.equal(timer.ms,12000);
  assert.equal(app.CoriumStageWait(app.state),'pending');
  timer.f();
  assert.equal(app.CoriumStageWait(app.state),null);
  assert.equal(timer.ms,33000);
  assert.equal(render(),false);
  player.coriumLoaded=8;
  assert.equal(render(),true);
  assert.equal(doc.dataset.coriumStage,'unity');
  assert.equal(timer,null);
  assert.deepEqual([opened,closed,linked],[1,0,1]);
  player.coriumLoaded=0;
  app.state={matchMode:'duel'};
  assert.equal(render(),false);
  assert.equal(app.CoriumStageWait(app.state),'pending');
  timer.f();
  timer.f();
  assert.equal(doc.dataset.coriumStage,'compatibility');
  assert.equal(render(),false);
  assert.deepEqual([opened,closed,linked],[2,2,1]);
});

test('an unavailable Unity player falls back once per battle and can recover on the next sortie',()=>{
  const source=readFileSync(new URL('host.js',import.meta.url),'utf8')
    .replaceAll('__CAPABLE__','yes').replaceAll('__PREFETCH__','[]');
  let opened=0,removed=0,tick;
  const doc={dataset:{}},ready={coriumView:'battle',coriumExpected:2,coriumLoaded:2,
    CoriumStage:true,CoriumGame:{BindField:()=>true}};
  const document={documentElement:doc,createElement(){
    opened++;
    return {contentWindow:opened===1?{coriumStageFailed:true}:ready,
      setAttribute(){},style:{},remove(){removed++}};
  }};
  const app={document,state:{},location:{search:''},URLSearchParams,performance,
    addEventListener(){},setInterval(f){tick=f},setTimeout(){},clearTimeout(){},
    CoriumStageCamera:()=>({}),CoriumStagePoses:()=>[]};
  app.window=app;
  runInNewContext(source,app);
  const i={input:{id:'stage'},canvas:{style:{},parentNode:{insertBefore(){}}}};
  const render=()=>app.CoriumPaintStage(i,{},app.state,1,844,390);
  for(let j=0;j<20;j++)assert.equal(render(),false);
  assert.equal(opened,1);assert.equal(removed,1);assert.equal(doc.dataset.coriumStage,'compatibility');
  app.state=null;tick();assert.equal(doc.dataset.coriumStage,undefined);
  app.state={};assert.equal(render(),true);assert.equal(render(),true);
  assert.equal(opened,2);assert.equal(doc.dataset.coriumStage,'unity');
});

test('a new map cannot reveal the previous battlefield or spend the launch clock during activation',()=>{
  const host=readFileSync(new URL('host.js',import.meta.url),'utf8')
    .replaceAll('__CAPABLE__','yes').replaceAll('__PREFETCH__','[]');
  const entry=readFileSync(new URL('entry.js',import.meta.url),'utf8');
  const cover={hidden:true,dataset:{}},doc={dataset:{}},children=[],taps=[];
  const main={classList:{contains:()=>true}},canvas={style:{},parentNode:{insertBefore(){}}};
  const input={id:'stage',addEventListener(kind,fn){if(kind==='touchend')taps.push(fn)}};
  let first=true,renders=0,removed=0;
  const document={documentElement:doc,getElementById:id=>({coriumEntry:cover,main,stage:input}[id]),
    createElement(){
      const child={CoriumStage:true,coriumView:'battle',coriumLoaded:0,coriumExpected:8,
        CoriumGame:{BindField:()=>true}};
      children.push(child);
      return {style:{},contentWindow:child,setAttribute(){},remove(){removed++}};
    }};
  function paint(){
    renders++;
    return app.CoriumPaintStage({canvas,input},{},app.state,0,844,390);
  }
  const app={document,state:{stageId:6,elapsed:0},location:{search:''},URLSearchParams,performance,
    addEventListener(){},setInterval(){},setTimeout(){},clearTimeout(){},MutationObserver:class {observe(){}},
    CoriumStageCamera:()=>({}),CoriumStagePoses:()=>[],CoriumRecovery:{hold(){
      if(!first)return false;
      first=false;paint();return true;
    }},TerritosWorld:{render:paint},cam:{},W:844,H:390,DPR:1,c:input,resize:()=>true};
  app.window=app;
  runInNewContext(host+'\n'+entry,app);
  const hold=()=>app.CoriumEntry.hold(performance.now());
  assert.ok(hold());assert.equal(cover.hidden,false);assert.equal(cover.dataset.region,'1');
  children[0].coriumLoaded=7;
  for(let j=0;j<30;j++)assert.ok(hold());
  assert.equal(renders,1);
  children[0].coriumLoaded=8;
  assert.ok(hold());assert.equal(doc.dataset.coriumStage,'unity');assert.equal(cover.hidden,false);
  assert.ok(hold());assert.equal(cover.hidden,true);assert.equal(hold(),false);
  assert.equal(renders,2);assert.equal(app.state.elapsed,0);
  first=true;app.state={stageId:19,elapsed:0};assert.ok(hold());
  assert.equal(removed,1);assert.equal(cover.dataset.region,'3');
  assert.equal(cover.hidden,false);assert.equal(doc.dataset.coriumStage,'warming');
  children[1].coriumStageFailed=true;assert.ok(hold());assert.ok(hold());
  assert.equal(cover.hidden,true);assert.equal(doc.dataset.coriumStage,'compatibility');
  assert.equal(hold(),false);
  let cancelled=0;
  document.querySelector=()=>true;
  taps[0]({cancelable:true,preventDefault(){cancelled++}});
  document.querySelector=()=>null;
  taps[0]({cancelable:true,preventDefault(){cancelled++}});
  assert.equal(cancelled,1);
});

test('a launch by itself is painted over Unity and terrain and bodies are restored after the pass',()=>{
  const source=readFileSync(new URL('host.js',import.meta.url),'utf8')
    .replaceAll('__CAPABLE__','yes').replaceAll('__PREFETCH__','[]');
  const app={document:{documentElement:{dataset:{}}},location:{search:''},URLSearchParams,
    addEventListener(){},setInterval(){}};
  app.window=app;
  runInNewContext(source,app);
  const obj=()=>({visible:true,userData:{}});
  const body=obj(),ground=obj(),ghost=obj(),fx=obj(),actors={...obj(),children:[body,ghost]};
  ghost.userData.plannedGhost=true;
  let draws=0,clears=0,opacity=.7;
  const scene={children:[ground,fx,actors],background:123};
  const i={scene,actors,fx,planGhosts:new Set(),renderer:{
    getClearAlpha:()=>opacity,setClearAlpha:a=>opacity=a,setRenderTarget(){},
    render(){draws++;assert.equal(opacity,0);assert.equal(scene.background,null);
      assert.ok(fx.visible&&ghost.visible&&!body.visible&&!ground.visible);},
    clear(){clears++}
  }};
  const draw=(arrive,v={})=>{i.stageArrival=arrive;app.CoriumTacticalLayer(i,{},v)};
  draw(false);draw(true);draw(true);draw(false);draw(false,{skillCues:[{}]});
  assert.equal(draws,3);assert.equal(clears,2);
  assert.equal(opacity,.7);assert.equal(scene.background,123);assert.ok(body.visible&&ground.visible);
});

test('a late deployment keeps its warm rig visible from the first packet up to Unity import',()=>{
  const source=readFileSync(new URL('host.js',import.meta.url),'utf8')
    .replaceAll('__CAPABLE__','yes').replaceAll('__PREFETCH__','[]');
  const child={coriumView:'battle',coriumExpected:8,coriumLoaded:8,
    CoriumStage:true,CoriumGame:{BindField:()=>true}};
  const app={document:{documentElement:{dataset:{}},createElement:()=>({
    contentWindow:child,setAttribute(){},style:{},remove(){}})},location:{search:''},state:{},
    URLSearchParams,performance,addEventListener(){},setInterval(){},setTimeout(){},clearTimeout(){},
    CoriumStageCamera:()=>({}),CoriumStagePoses:()=>[{id:'U17',side:0,serial:1,joints:[1],scale:1}]};
  let size=0;
  child.CoriumGame.BindField=(v,t,c)=>{size=c.poses[0].scale;return true};
  app.window=app;
  runInNewContext(source,app);
  const u={id:'U17',deployment:1,side:0,live:true,entryAt:4};
  const row={g:{visible:true,userData:{}},external:{scene:{}}};
  const i={input:{id:'stage'},canvas:{style:{},parentNode:{insertBefore(){}}},actorsByUnit:new Map()};
  const frame=(t,held)=>{
    assert.ok(app.CoriumPaintStage(i,{},app.state,t,844,390));
    assert.equal(i.launchModels.has(row.g),held);
    assert.equal(size,held?.001:1);
  };
  frame(3,false);
  i.actorsByUnit.set(u,row);
  frame(4,true);frame(4,true);
  child.coriumExpected=9;
  frame(4.3,true);frame(6.1,true);
  child.coriumLoaded=9;
  frame(6.1,false);
  child.coriumExpected=10;
  frame(6.2,false);
});

test('Retina field scales continuously by pixel cost on phones, tablets and low quality',()=>{
  const boot=readFileSync(new URL('boot.js',import.meta.url),'utf8');
  const ratio=runInNewContext(boot.slice(0,boot.indexOf('(()=>{'))+'\ncoriumStageRatio');
  for(const [w,h] of [[568,320],[844,390],[852,393],[932,430],[956,440],[1024,768]]){
    const d=ratio(w,h,3,false);
    assert.ok(w*h*d*d<=1860001);
    assert.ok(d>=(h<=440?2:1));
    assert.equal(ratio(w,h,1,false),1);
    assert.ok(ratio(w,h,3,true)<=Math.min(d,1.5));
  }
  assert.ok(Math.abs(ratio(1460,919,2,false)-ratio(1460,920,2,false))<.002);
  assert.ok(ratio(1024,768,2,false)>1.5);
  assert.equal(ratio(844,390,3,false),2.25);
  assert.equal(ratio(844,390,2,false),2);
  assert.equal(ratio(1920,1080,1,false),1);
});
