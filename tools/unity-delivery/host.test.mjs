import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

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
