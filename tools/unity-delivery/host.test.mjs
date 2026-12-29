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
