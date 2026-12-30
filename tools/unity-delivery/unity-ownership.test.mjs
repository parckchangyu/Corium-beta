import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import test from 'node:test';

const read=name=>readFileSync(new URL(name,import.meta.url),'utf8')
  .replaceAll('__CAPABLE__','yes').replaceAll('__BUILD__','f00d').replace('__PREFETCH__','[]');
function account(){
  const main={hidden:false,classList:{contains:()=>main.hidden}};
  const events=new Map(),observed=new Map(),timers=new Map();
  let modal=null,mutate,opened=0,removed=0;
  const document={
    documentElement:{dataset:{}},body:{},
    getElementById:id=>id==='main'?main:null,
    querySelector:selector=>selector==='dialog[open]'?modal:null,
    addEventListener:(name,fn)=>events.set(name,fn),removeEventListener:name=>events.delete(name),
    createElement(){
      opened++;
      const player={CoriumGame:{BindField:()=>true},CoriumStage:true,coriumView:'battle',coriumExpected:2,coriumLoaded:2};
      return {style:{},contentWindow:player,setAttribute(){},remove(){removed++}};
    }
  };
  class MutationObserver{constructor(fn){mutate=fn} observe(){} disconnect(){mutate=null}}
  class IntersectionObserver{
    constructor(fn){this.fn=fn}
    observe(node){this.node=node;observed.set(node,this.fn)}
    disconnect(){observed.delete(this.node)}
  }
  const app={document,location:{search:''},URLSearchParams,MutationObserver,IntersectionObserver,queueMicrotask,
    performance,state:{},addEventListener(){},setInterval(){},setTimeout(fn,ms){timers.set(fn,ms);return fn},
    clearTimeout:id=>timers.delete(id),CoriumStageCamera:()=>({}),CoriumStagePoses:()=>[]};
  app.window=app;
  runInNewContext(read('host.js'),app);
  const input={input:{id:'stage'},canvas:{isConnected:true,style:{},parentNode:{insertBefore(){}}}};
  const owner=app.CoriumPlayers;
  const observe=(node,change,media)=>owner.observe(node,change,media);
  return {owner,observe,timers,events,observed,main,
    show(node,value){observed.get(node)([{isIntersecting:value}])},
    dialog(node){modal=node&&{contains:n=>n===node};mutate()},
    hidden(value){document.hidden=value;events.get('visibilitychange')()},
    paint:()=>app.CoriumPaintStage(input,{},app.state,0,640,360),
    counts:()=>[opened,removed],mutate:()=>mutate?.()};
}

test('a hidden or covered preview never owns a second Unity player',async()=>{
  const a=account(),log=[],book={isConnected:true},dossier={isConnected:true};
  let orient;
  const media={matches:false,addEventListener(_,fn){orient=fn},removeEventListener(){orient=null}};
  const remove=a.observe(book,active=>log.push('book '+active),media);
  a.show(book,true);
  assert.deepEqual(log,[]);
  media.matches=true;orient();
  assert.deepEqual(log,['book true']);
  a.dialog(dossier);
  const close=a.observe(dossier,active=>log.push('dossier '+active));
  a.show(dossier,true);
  assert.deepEqual(log,['book true','book false','dossier true']);
  assert.equal(a.owner.allowed(book),false);
  a.hidden(true);a.hidden(false);
  assert.deepEqual(log.slice(-2),['dossier false','dossier true']);
  dossier.isConnected=false;a.mutate();a.dialog(null);
  assert.deepEqual(log.slice(-2),['dossier false','book true']);
  close();remove();await Promise.resolve();
  assert.equal(orient,null);
  assert.equal(a.events.size,0);
  assert.equal(a.observed.size,0);
});

test('battle preempts preview, waits for Quit, then releases its own warm board on the next menu visit',async()=>{
  const a=account(),book={isConnected:true},log=[];
  let settle;
  const old={isConnected:true,id:'corium-match',style:{},remove(){log.push('removed')},
    contentWindow:{CoriumQuit(){log.push('quit');return new Promise(resolve=>{settle=resolve})}}};
  a.observe(book,active=>active?log.push('book'):a.owner.retire(old));
  a.show(book,true);
  a.main.hidden=true;
  assert.equal(a.paint(),false);
  assert.equal(a.paint(),false);
  assert.equal(old.id,'');
  assert.equal(old.style.opacity,'0');
  assert.deepEqual(log,['book','quit']);
  assert.deepEqual(a.counts(),[0,0]);
  settle();await Promise.resolve();
  assert.equal(a.paint(),true);
  assert.deepEqual(a.counts(),[1,0]);
  a.main.hidden=false;a.mutate();
  assert.deepEqual(log,['book','quit','removed','book']);
  assert.deepEqual(a.counts(),[1,1]);
});

test('a missing engine tick cannot block the field and late quit completion cannot remove the new view',async()=>{
  const a=account(),child={style:{},isConnected:true};
  let settle,calls=0;
  child.contentWindow={CoriumQuit:()=>new Promise(resolve=>{settle=resolve})};
  a.owner.retire(child,{isConnected:true,remove(){calls++}});
  assert.equal(a.paint(),false);
  const [timeout,ms]=[...a.timers][0];
  assert.ok(ms>0&&ms<=1000);
  timeout();assert.equal(a.paint(),true);
  settle();await Promise.resolve();
  assert.equal(calls,1);
  assert.deepEqual(a.counts(),[1,0]);
});

function boot(){
  const events={},log=[],frames=new Set();
  const module={pauseMainLoop(){log.push('pause')},resumeMainLoop(){log.push('resume')},
    ctx:{getExtension:()=>({loseContext(){log.push('lost')}})}};
  const instance={Module:module,Quit(){log.push('quit');return Promise.resolve()}};
  const app={location:{origin:'https://example.test',search:'?stage=f00d'},URLSearchParams,
    parent:{location:{origin:'https://example.test'},origin:'https://example.test',CoriumAttachStage:()=>true},
    document:{querySelector:()=>({addEventListener(){},remove(){log.push('started')}})},
    devicePixelRatio:1,coriumGroundMaterial:()=>()=>log.push('free'),navigator:{},
    CoriumGame:{BindField:v=>{if(v===null)log.push('unbind')}},
    addEventListener:(k,fn)=>{events[k]=fn},removeEventListener:k=>{delete events[k]},
    requestAnimationFrame(fn){frames.add(fn);return fn},cancelAnimationFrame(fn){frames.delete(fn)}};
  app.window=app;
  runInNewContext(read('boot.js'),app);
  return {app,events,log,start:()=>app.CoriumStageStarted(instance),
    tick(){for(const fn of [...frames]){frames.delete(fn);fn()}}};
}

test('a cancelled loader cannot reveal or retain a late Unity instance',async()=>{
  const t=boot(),quit=t.app.CoriumQuit();
  assert.equal(t.app.CoriumQuit(),quit);
  t.start();await quit;
  assert.deepEqual(t.log,['quit','free','unbind']);
  assert.equal(t.events.resize,undefined);
});

test('manual stepping refreshes the held canvas and teardown resumes the tick required for Quit',async()=>{
  const t=boot();
  t.start();t.app.CoriumPreviewIdle(true);
  t.tick();t.tick();
  t.app.CoriumPreviewIdle(true);t.tick();t.tick();
  assert.deepEqual(t.log,['started','pause','resume','pause']);
  t.events.pagehide();
  await t.app.CoriumQuit();
  assert.deepEqual(t.log.slice(4),['resume','quit','lost','free','unbind']);
});
