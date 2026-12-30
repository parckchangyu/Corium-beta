// CORIUM_PLAYER=path/to/assembled-site node --test unity-gallery.test.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import test from 'node:test';
import {runInNewContext} from 'node:vm';
import {installUnityGallery} from './unity-gallery.mjs';

const path='territos/v17/',files={};
const get=file=>files[file]??readFileSync(join(process.env.CORIUM_PLAYER||'.',file),'utf8');
const put=(file,body)=>{files[file]=body};
const player=()=>{
  const realm={};
  runInNewContext(get('unity-beta/battle.js'),realm);
  return realm.CoriumGame;
};
installUnityGallery(get,put,'dad00a');
test('gallery upgrade is byte-stable and keeps the lobby recovery, pair and playback controls',()=>{
  const first={...files};
  installUnityGallery(get,put,'dad00a');
  assert.deepEqual(Object.keys(first),Object.keys(files));
  for(const [key,s] of Object.entries(files)){
    assert.ok(s===first[key],key);
    assert.doesNotMatch(s,/CoriumThree|three-renderer|WebGLRenderer|three\.module|corium-three-ready|prefetchElites/);
  }
  const book=get(path+'skill-book.js'),demo=get(path+'skill-demo.js');
  assert.match(get('beta-portal.js'),/engine\?\.fieldAvailability/);
  assert.match(book,/stage-renderer/);
  assert.match(book,/canvas\{background:transparent/);
  assert.match(book,/demo\.playback\(/);
  assert.match(demo,/corium-unity-ready/);
  assert.match(demo,/pairOrder\(reverse\)/);
  assert.match(demo,/CoriumStage\?\.dispose/);
  installUnityGallery(get,put,'ccca80');
  assert.match(get(path+'elite-dossier-viewer.js'),/"ccca80"/);
  assert.doesNotMatch(get(path+'elite-dossier-viewer.js'),/dad00a/);
});

test('all 80 public turntables use an isolated field, face the camera and release the player',()=>{
  const game=player(),roster=JSON.parse(game.Lobby()).units;
  let update,tick,closed=0,opened=0,wrapper,control;
  const child={CoriumGame:game,CoriumQuit(){closed++},document:{querySelector:()=>true},
    CoriumStage:true,coriumView:'battle',coriumExpected:1,coriumLoaded:0};
  class Node extends EventTarget{
    clientWidth=300;
    clientHeight=430;
    dataset={};
    style={};
    classList={remove(){},add(){}};
    setAttribute(){}
    remove(){}
    closest(){return null}
    setPointerCapture(){}
    append(w,c){wrapper=w;control=c}
  }
  class Observer{observe(){} disconnect(){}}
  const stage=new Node(),host=new Node();
  host.isConnected=true;
  host.querySelector=q=>q==='[data-model-stage]'?stage:new Node();
  host.dataset={promoted:'true',uniformLevel:'5'};
  const root={document:{createElement:()=>({contentWindow:child,style:{}}),body:{append(){opened++}}}};
  let display;
  const realm={URL,AbortController,ResizeObserver:Observer,MutationObserver:Observer,
    CoriumPlayers:{observe(node,change){display=change;return ()=>change(false)},
      retire(frame,outer){frame.contentWindow.CoriumQuit();outer?.remove()}},
    document:{body:{},createElement:()=>Object.assign(new Node(),{contentWindow:root})},
    requestAnimationFrame:fn=>{update=fn;return 1},cancelAnimationFrame(){},
    setInterval:fn=>{tick=fn;return 1},clearInterval(){},addEventListener(){}};
  const module=get(path+'elite-dossier-viewer.js').replace('export const','const')
    .replace('import.meta.url',"'https://example.test/play/territos/v17/elite-dossier-viewer.js'");
  const viewer=runInNewContext(module+';({mount,close})',realm);
  const snapshot=()=>JSON.parse(game.Snapshot());
  const send=(type,props)=>control.dispatchEvent(Object.assign(new Event(type),props));
  assert.equal(roster.length,80);
  for(const unit of roster){
    child.coriumLoaded=0;
    viewer.mount(host,unit.id);
    wrapper.dispatchEvent(new Event('load'));
    assert.equal(opened,closed);
    display(true);
    assert.equal(root.CoriumAttachStage({}),false);
    assert.equal(root.CoriumAttachStage(child),true);
    const s=snapshot();
    assert.deepEqual([s.matchMode,s.boardSize,s.actors.length,s.houses.length,s.mines.length],['dossier',10,1,2,0]);
    const a=s.actors[0];
    assert.deepEqual([a.id,a.faction,a.heading,a.x,a.y,a.hp],[unit.id,unit.faction,0,4.5,4.5,unit.hp]);
    assert.deepEqual([s.camera.promoted,s.camera.uniformLevel,s.camera.turn],[true,5,.32]);
    tick();assert.equal(host.dataset.modelState,'loading');
    child.coriumLoaded=1;
    tick();assert.equal(host.dataset.modelState,'ready');
    send('keydown',{key:'Home'});update();
    assert.equal(snapshot().camera.turn,0);
    send('pointerdown',{button:0,isPrimary:true,pointerId:1,clientX:0});
    send('pointerup',{pointerId:1,clientX:150});update();
    assert.equal(snapshot().camera.turn,-Math.PI);
    assert.equal(snapshot().fieldId,s.fieldId);
    viewer.close();
    assert.equal(root.CoriumAttachStage(child),false);
  }
  assert.equal(closed,80);
});

test('an offscreen lesson never opens Unity and a paused exercise survives loss of its WebGL slot',()=>{
  const demo=get(path+'skill-demo.js'),worker=get('campaign-study.js');
  const events={},idle=[],frames=new Map(),paints=[];
  let notify,seq=0,released=0,showing=false;
  const stage={
    begin(canvas,w,h,dpr,e,state,time){paints.push(time);showing=true},
    state:()=>({mode:'unity'}),actorInfo:()=>showing?[{},{}]:[],
    fieldAvailability:()=>showing?'painted':'ready',
    dispose(){if(showing)released++;showing=false}
  };
  const frameElement={isConnected:true,dataset:{}};
  const realm={self:{},frameElement,structuredClone,devicePixelRatio:1,CoriumStage:stage,
    setTimeout(){},clearTimeout(){},performance:{now:()=>0},CORIUM_SKILL_PREVIEW:true,
    matchMedia:()=>({matches:false}),addEventListener:(name,fn)=>{events[name]=fn},
    requestAnimationFrame(fn){frames.set(++seq,fn);return seq},cancelAnimationFrame:id=>frames.delete(id),
    parent:{CoriumPlayers:{observe(node,fn){assert.equal(node,frameElement);notify=fn;return ()=>fn(false)}}},
    player:{contentWindow:{CoriumPreviewIdle:paused=>idle.push(paused)}}};
  const api=runInNewContext(worker+`
    mute=true; Math.random=seeded(12);c.clientWidth=360;c.clientHeight=180;
    document.getElementById=()=>player;document.addEventListener=addEventListener;
    ${demo}
    SkillDemo
  `,realm);
  function tick(ms){for(const [key,fn] of [...frames]){frames.delete(key);fn(ms)}}
  api.mount({kind:'active',id:'PM06',holder:'M06',template:'damage',preferences:{},
    onStatus(){},landscape:{matches:true,removeEventListener(){}}});
  events.resize();events['corium-unity-ready']();
  assert.equal(paints.length,0);
  notify(true);tick(100);tick(200);tick(300);
  api.playback('pause');
  assert.equal(idle.at(-1),true);
  const held=paints.at(-1);
  notify(false);events.resize();tick(5100);
  assert.equal(showing,false);assert.equal(released,1);
  notify(true);tick(5200);
  assert.ok(showing);assert.equal(paints.at(-1),held);
  assert.equal(idle.at(-1),true);
  api.playback('advance');assert.ok(paints.at(-1)>held);
  api.playback('pause');assert.equal(idle.at(-1),false);
  events.pagehide();
  assert.equal(released,2);assert.equal(frames.size,0);
});

test('real action, passive, pair and ultimate demos wait for Unity and bind complete snapshots through playback',()=>{
  const game=player(),demo=get(path+'skill-demo.js'),worker=get('campaign-study.js');
  let mode,models;
  const stage={
    begin(canvas,w,h,ratio,e,scene,time){
      assert.deepEqual([e.preview,e.stage,e.boardSize],[true,1,10]);
      const center=e.plane(4.5,4.5),cell=42*Math.SQRT2*e.scale;
      const camera={turn:0,x:center.x/w,y:center.y/h,width:w/cell,height:h/cell};
      assert.ok(game.BindField(scene,time,camera));
      models=JSON.parse(game.Snapshot()).actors;
    },
    actorInfo:()=>models,state:()=>({mode})
  };
  const start=demo.indexOf('const FieldSound='),end=demo.indexOf("  document.addEventListener('visibilitychange',resume);");
  assert.ok(start>=0&&end>start);
  const book=runInNewContext(worker+`
    mute=true; Math.random=seeded(84);
    const Expedition={available:()=>[{id:'s1'}]};
    ${get(path+'skill-catalog.js')}
    ${demo.slice(start,end)}
    c.clientWidth=365;c.clientHeight=172;
    return {load(entry){
      cycle=0;paused=false;
      spec={...entry,holder:entry.holders[0].id,landscape:{matches:true},onStatus(){}};
      reset();loop(10);return phase;
    }, play(){
      for(let ms=100;ms<=12000&&phase!=='done';ms+=100)loop(ms);
      return phase;
    },metrics:()=>state.skillMetrics};
    })();
    ;({entries:[...SkillCatalog.entries(),...SkillCatalog.ultimates()],...SkillDemo})
  `,{self:{},frameElement:{isConnected:true,dataset:{}},setTimeout(){},clearTimeout(){},performance:{now:()=>0},
    requestAnimationFrame(){return 1},cancelAnimationFrame(){},structuredClone,CORIUM_SKILL_PREVIEW:true,
    CoriumStage:stage,CORIUM_VIEW:{},devicePixelRatio:1});
  assert.equal(book.entries.length,94);
  const pairs=[...get(path+'shell.js').matchAll(/\{cast:\['([UBAM]\d\d)'/g)]
    .flatMap(([,id])=>[false,true].map(reverse=>({kind:'pair',id:'pair',template:'pair',holders:[{id}],reverse})));
  assert.equal(pairs.length,8);
  for(const entry of [...book.entries,...pairs]){
    mode='warming';
    assert.equal(book.load(entry),'loading',entry.id);
    const s=JSON.parse(game.Snapshot());
    assert.deepEqual([s.matchMode,s.boardSize,s.stage],['skill-demo',10,1]);
    assert.ok(s.actors.length>0,entry.id);
    assert.ok(s.houses.every(h=>h.hp>0&&h.maxhp>=h.hp),entry.id);
    mode='unity';
    assert.equal(book.play(),'done',entry.id);
    assert.ok(JSON.parse(game.Snapshot()).time>0,entry.id);
    if(entry.kind==='pair'){
      const expected={U16:['PU05','PU16'],B13:['PB13','PB16'],A19:['PA11','PA19'],M02:['PM01','PM02','PM06']};
      const fired=Object.entries(book.metrics()).filter(([,m])=>m.casts===1&&!m.failed).map(([id])=>id);
      assert.deepEqual(fired.sort(),expected[entry.holders[0].id],JSON.stringify(entry));
    }
  }
});
