import assert from 'node:assert/strict';

// The treasury still used retired shared abilities. Use the current roster
// and normal cast queue, including the original preparation and impact times.
// This function is installed in SkillDemo's private exercise scope.
function pairScenario(){
  const reverse=spec.reverse??(frameElement?.dataset.reverse==='1');
  const at=(when,caster,recipient)=>schedule(when,()=>{
    const id=CoriumEnergy.skill(caster),ability=FieldAbilities.skillFor(caster,id);
    const cast=ability&&FieldAbilities.request(0,caster,recipient,id);
    result=cast?ability.name:'시전 대상 없음';
  });
  const first=reverse?1.3:.5,second=reverse?.5:1.3;
  let subject;
  releaseAt=.4;end=2.55;
  customTrigger=()=>true;
  switch(actor.faction){
    case 'union':
      state.teams[1]='black_comet';
      ally=unit('U05',0,3,4);
      target=subject=enemy=unit('B01',1,3,5);
      at(first,actor,enemy);at(second,ally,enemy);
      break;
    case 'black_comet':
      actor.x=1;
      ally=unit('B16',0,3,6);
      target=subject=enemy=unit('U01',1,3,5);
      at(first,ally,enemy);at(second,actor,enemy);
      break;
    case 'astra':{
      actor.y=6;
      ally=unit('A11',0,2,5);
      const officer=unit('A02',0,4,6);
      officer.curhp-=145;
      subject=crew(0,3,6);subject.hp=35;
      target=enemy=unit('U01',1,3,5);
      unit('U04',1,4,5);
      at(first,actor,subject);at(second,ally,enemy);
      break;
    }
    case 'monarch':{
      actor.x=3;actor.y=4;
      ally=unit('M06',0,2,5);
      ally.curhp-=90;
      const guard=unit('M01',0,2,6);
      target=subject=enemy=unit('U01',1,4,5);
      at(.4,actor,ally);
      at(reverse?1.65:1,ally,enemy);
      at(reverse?1:1.65,guard,ally);
      end=2.95;
      break;
    }
    default:return false;
  }
  pairReading=()=>(result?result+'　':'')+describe(subject)+' · HP '+
    number(subject.initialHP)+' → '+number(Math.max(0,hp(subject)));
  return true;
}

// Sent to the browser as a module. Each exhibit owns its own player and
// receiver. Never install a second match, profile or room inside a preview.
function dossier(build){
  let current;
  const turn=Math.PI*2;
  function close(){
    const v=current;
    if(!v)return;
    current=null;
    v.events.abort();
    v.watch.disconnect();
    v.size.disconnect();
    cancelAnimationFrame(v.raf);
    clearInterval(v.timer);
    v.unsubscribe?.();
    if(v.frame)CoriumPlayers.retire(v.frame,v.wrapper);
    else v.wrapper.remove();
    v.control.remove();
  }
  function mount(host,id){
    close();
    if(!host?.isConnected||!/^[UBAM](0[1-9]|1[0-9]|20)$/.test(id))return;
    const stage=host.querySelector('[data-model-stage]'),status=host.querySelector('[data-model-status]');
    const wrapper=document.createElement('iframe'),control=document.createElement('div');
    const v=current={wrapper,control,events:new AbortController(),yaw:.32};
    const listen=(node,event,fn)=>node.addEventListener(event,fn,{signal:v.events.signal});
    function fail(){
      if(current!==v)return;
      close();
      host.dataset.modelState='failed';
      stage.classList.remove('ready');
      status.hidden=false;
      status.textContent='모델을 불러오지 못했습니다.';
    }
    function present(){
      v.raf=0;
      if(current!==v||!v.view)return;
      const aspect=Math.max(1,stage.clientWidth)/Math.max(1,stage.clientHeight);
      const height=Math.max(1.16,1.2/aspect);
      const camera={turn:v.yaw,x:.5,y:.5,width:height*aspect,height,boardSize:10,
        uniformLevel:Number(host.dataset.uniformLevel)||1,promoted:host.dataset.promoted==='true',
        reduced:!!globalThis.CORIUM_VIEW?.reduceMotion};
      // Archived players use quarter turns and project the ground origin at
      // the model's feet. Keep their close-up centred during a rolling update.
      if(!v.native){camera.turn=.5-v.yaw*4/turn;camera.y+=.32/height}
      try{
        const ok=v.frame.contentWindow.CoriumGame.BindField(v.view,0,camera);
        if(ok)return true;
      }catch{}
      fail();
      return false;
    }
    function schedule(){
      if(v!==current)return;
      host.dataset.yaw=String(v.yaw);
      control.setAttribute('aria-valuenow',String(Math.round((v.yaw/turn%1+1)%1*360)));
      if(!v.raf&&v.view)v.raf=requestAnimationFrame(present);
    }
    function attach(w){
      if(current!==v||w!==v.frame?.contentWindow)return false;
      try{
        const unit=JSON.parse(w.CoriumGame.Lobby()).units.find(u=>u.id===id);
        if(!unit)throw Error('Elite missing');
        v.native=!!w.document.querySelector('meta[name="corium-native"]');
        // Only the public roster entry is needed. Keep the same view object
        // throughout rotation so BindField never tears down the loaded rig.
        const captain={...unit,defense:unit.defense/100,curhp:unit.hp,live:true,x:4.5,y:4.5,
          side:0,deployment:1,commands:[],route:[],order:{kind:'idle'}};
        v.view={matchMode:'dossier',boardSize:10,stageId:1,elapsed:0,time:0,phase:'command',round:1,
          teams:[unit.faction,unit.faction==='union'?'black_comet':'union'],captains:[captain],
          // The display camera looks towards +Z. Berth 2 gives heading 0
          // (facing the viewer) after Unity reflects the board's Y axis.
          troops:[],mines:[],obstacles:[],site:[2,0],ready:[false,false],
          carrierHP:[800,800],carrierMaxHP:800,corium:[0,0]};
        return present();
      }catch{fail();return false}
    }
    // Own the child handshake in a separate same-origin window. An open
    // battle's CoriumAttachStage and its private state stay untouched.
    function display(enabled){
      if(v!==current)return;
      if(!enabled){
        clearInterval(v.timer);
        cancelAnimationFrame(v.raf);
        v.raf=0;
        const old=v.frame;
        v.frame=null;v.view=null;
        wrapper.style.opacity='0';
        stage.classList.remove('ready');
        status.hidden=false;
        status.textContent='모델 불러오는 중';
        host.dataset.modelState='loading';
        if(old)CoriumPlayers.retire(old);
        return;
      }
      if(v.frame)return;
      const root=wrapper.contentWindow,d=root.document;
      root.CORIUM_VIEW={quality:globalThis.CORIUM_VIEW?.quality};
      root.CoriumAttachStage=attach;
      const frame=v.frame=d.createElement('iframe');
      frame.src=new URL('../../unity-beta/?stage='+build,import.meta.url).href;
      frame.style.cssText='position:absolute;inset:0;width:100%;height:100%;border:none';
      d.body.append(frame);
      let left=45000;
      v.timer=setInterval(()=>{
        if(document.hidden||current!==v||v.frame!==frame)return;
        const w=frame.contentWindow;
        if(w?.coriumStageFailed||left<=0)return fail();
        left-=100;
        if(!w?.CoriumStage||w.coriumView!=='battle'||!(w.coriumExpected>0)||w.coriumExpected!==w.coriumLoaded)return;
        clearInterval(v.timer);
        wrapper.style.opacity='1';
        host.dataset.modelState='ready';
        host.dataset.modelKind='unity';
        stage.classList.add('ready');
        status.hidden=true;
        status.textContent='';
      },100);
    }
    wrapper.style.cssText='position:absolute;inset:0;width:100%;height:100%;border:none;pointer-events:none;opacity:0';
    wrapper.setAttribute('inert','');
    wrapper.setAttribute('aria-hidden','true');
    wrapper.title=id+' 3D 모델';
    wrapper.tabIndex=-1;
    listen(wrapper,'load',()=>{
      if(v!==current||v.unsubscribe)return;
      if(!globalThis.CoriumPlayers)return fail();
      v.unsubscribe=CoriumPlayers.observe(stage,display);
    });
    wrapper.srcdoc='<!doctype html><html lang="ko"><meta charset="UTF-8"><body style="margin:0;overflow:hidden"></body></html>';
    control.style.cssText='position:absolute;inset:0;z-index:1;touch-action:pan-y;user-select:none;cursor:grab';
    control.tabIndex=0;
    control.setAttribute('role','slider');
    control.setAttribute('aria-label',id+' 3D 모델 회전');
    control.setAttribute('aria-valuemin','0');
    control.setAttribute('aria-valuemax','360');
    let drag;
    listen(control,'pointerdown',e=>{
      if(drag||!e.isPrimary||e.button!==0)return;
      control.setPointerCapture(e.pointerId);
      drag={id:e.pointerId,start:e.clientX,yaw:v.yaw,width:Math.max(1,control.clientWidth)};
      control.style.cursor='grabbing';
    });
    function move(e){
      if(drag?.id!==e.pointerId)return;
      v.yaw=drag.yaw-(e.clientX-drag.start)*turn/drag.width;
      schedule();
    }
    listen(control,'pointermove',move);
    for(const key of ['pointerup','pointercancel','lostpointercapture'])listen(control,key,e=>{
      if(drag?.id!==e.pointerId)return;
      if(key==='pointerup')move(e);
      drag=null;
      control.style.cursor='grab';
    });
    listen(control,'keydown',e=>{
      if(!['Home','End','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
      e.preventDefault();
      v.yaw=e.key==='Home'?0:e.key==='End'?turn-Math.PI/8:
        v.yaw+(['ArrowLeft','ArrowUp'].includes(e.key)?1:-1)*Math.PI/8;
      schedule();
    });
    v.watch=new MutationObserver(records=>{
      if(current!==v)return;
      if(!host.isConnected)return close();
      if(records.some(r=>r.target===host&&r.attributeName?.startsWith('data-')))schedule();
    });
    v.watch.observe(document.body,{childList:true,subtree:true,attributes:true,
      attributeFilter:['class','data-uniform-level','data-promoted']});
    v.size=new ResizeObserver(schedule);
    v.size.observe(stage);
    stage.classList.remove('ready');
    host.dataset.modelState='loading';
    stage.append(wrapper,control);
    schedule();
  }
  addEventListener('pagehide',close);
  return {mount,close};
}

// Run after the board-size and combat updates. Leave their installation
// anchors intact so a published site can also be used as the next input.
export function installUnityGallery(get,put,id){
  assert.match(id,/^[a-f0-9]+$/);
  const path='territos/v17/';
  const replace=(source,before,after)=>{
    const installed=source.includes(after);
    if(installed)return source;
    assert.equal(source.split(before).length,2,'Unexpected gallery anchor '+before.slice(0,58));
    return source.replace(before,()=>after);
  };
  const bridge=s=>s.replaceAll('CoriumThree','CoriumStage');
  const lobby=s=>bridge(s).replace(/^[ \t]*(?:if\(menu==='stages'\))?globalThis\.CoriumStage\?\.prefetchElites\?\.\(.*\);\r?\n/gm,'');
  let shell=lobby(get(path+'shell.js'));
  for(const [before,after] of [
    ["hint:'표식 전후 강타 피해 비교',orders:['표식 → 강타','강타 → 표식']",
     "hint:'채굴 봉쇄와 철갑 분쇄로 한 명을 집중 공격합니다.',orders:['속박 → 기절','기절 → 속박']"],
    ["title:'고철 덫',hint:'지뢰 위로 끌어오기',orders:['지뢰 → 갈고리','갈고리 → 지뢰']",
     "title:'갈고리 연계',hint:'틈새 송곳으로 적이 받는 피해를 높인 뒤 갈고리로 당겨 보세요.',orders:['송곳 → 갈고리','갈고리 → 송곳']"],
    ["hint:'씨앗 위로 부상자 옮기기',orders:['부상자와 전이','시전자와 전이']",
     "hint:'꽃길은 운반대를 치료하고 분광 회전은 적을 튕겨 맞히며 부상자를 치료합니다.',orders:['꽃길 → 회전','회전 → 꽃길']"],
    ["hint:'계승 전후 보호막 비교',orders:['돌진 → 호위','호위 → 돌진']",
     "hint:'쌍기 진군으로 강화한 기사를 문장 교대로 보호합니다.',orders:['참격 → 보호','보호 → 참격']"],
    ['표식 후 강타로 집중 공격','운반 중인 적을 속박하고 타격'],
    ['표식이 사라지기 전에 강타','보호막을 파괴하고 적을 기절시킴'],
    ['갈고리로 당길 칸에 지뢰 설치','틈새 송곳으로 후속 공격 피해 증가'],
    ['고철 폭탄 옆으로 적 당기기','먼 적을 당겨 속박'],
    ['공명 전이로 씨앗 위에 부상자 배치','운반대의 약화를 풀고 치료'],
    ['계승한 기사에게 호위 보호막 ×1.5','부상자에게 이동해 보호막 부여']
  ])shell=replace(shell,before,after);
  put(path+'shell.js',shell);
  put('beta-portal.js',lobby(get('beta-portal.js')).replace('Three.js BETA builder','BETA builder'));
  let book=bridge(get(path+'skill-book.js')).replace('three-renderer|stage-renderer','stage-renderer')
    .replace('figures|world|stage-view','figures|stage-view')
    .replace('    globalThis.CoriumStage?.release(c);\n','')
    .replace('for(const key of ["CoriumChoreography","CoriumAttackPose","CoriumSkillFX","CoriumCombatMotion"])globalThis[key]=parent[key];','');
  // Keep the HUD canvas transparent above the Unity child frame.
  book=replace(book,'overflow:hidden;background:#10232c}</style>',
    'overflow:hidden}body{background:#10232c;position:relative}canvas{background:transparent;position:absolute;inset:0}</style>');
  put(path+'skill-book.js',book);
  let demo=bridge(get(path+'skill-demo.js')).replaceAll('corium-three-ready','corium-unity-ready')
    .replace('the same Three.js model','the same Unity model');
  const start=demo.indexOf('  function pairScenario(){'),end=demo.indexOf('  let pairReading;',start);
  assert.ok(start>=0&&end>start,'Skill demo pair scene missing');
  demo=demo.slice(0,start).replace('choice of real immediate casts','choice of real queued casts')+
    '  '+pairScenario.toString().replaceAll('\n','\n  ')+'\n'+demo.slice(end);
  demo=replace(demo,'    customTrigger=null;\n    shots=[];',
    `    Object.assign(state,{matchMode:'skill-demo',stageId:1,carrierHP:[800,800],carrierMaxHP:800,ready:[false,false]});
    customTrigger=null;
    shots=[];`);
  demo=replace(demo,'    const g=CoriumStage.begin(c,',
    '    e.stage=state.stageId;\n    const g=CoriumStage.begin(c,');
  // A failed Unity frame can be removed before state() inspects its window.
  // Use the owning bridge's failure record even after teardown.
  demo=replace(demo,"    if(!cycle&&globalThis.CoriumStage)send('loading','전장을 준비하는 중');",
    `    if(!globalThis.CoriumStage){send('unavailable','시연 전장을 불러오지 못했습니다');return}
    if(!cycle)send('loading','전장을 준비하는 중');`);
  if(!demo.includes('globalThis.CoriumStage.fieldAvailability?.(c,state)'))demo=replace(demo,'    if(!visible()||paused)return;',
    `    if(!visible()||paused)return;
    if(globalThis.CoriumStage.fieldAvailability?.(c,state)==='failed'){
      send('unavailable','시연 전장을 불러오지 못했습니다');return;
    }`);
  demo=replace(demo,"if(info.mode==='failed'||Object.values(info.externalElites).some(v=>v.status==='failed')){",
    "if(info.mode==='failed'){");
  demo=replace(demo,"if(info.mode==='three'&&models.length>=all().length&&models.every(a=>a.visible&&!a.awaitingExternal))startCycle();",
    "if(info.mode==='unity'&&models.length>=all().filter(targetAlive).length)startCycle();");
  // The outer document sees the dialog, scrolling viewport and match layer.
  // Keep the exercise and its controls, but never keep an invisible player.
  demo=replace(demo,`    config.landscape.addEventListener('change',resume);
    if(typeof IntersectionObserver!=='undefined'&&frameElement){
      observer=new parent.IntersectionObserver(([entry])=>{inView=entry.isIntersecting;resume()});
      observer.observe(frameElement);
    }
    reset();
    if(!state)return;`,`    observer?.disconnect();
    inView=false;
    reset();
    if(!state||phase==='unavailable')return;
    observer={disconnect:parent.CoriumPlayers.observe(frameElement,enabled=>{
      inView=enabled;
      if(!enabled){
        cancelAnimationFrame(raf);raf=0;previous=0;
        globalThis.CoriumStage.dispose();
        return;
      }
      warming=cycle>0;
      resume();
    },config.landscape)};`);
  demo=replace(demo,'  function paint(){\n    const width=c.clientWidth',
    '  function paint(){\n    if(!visible())return;\n    const width=c.clientWidth');
  demo=replace(demo,'  let rate=1,paused=false;',`  let rate=1,paused=false,warming=false;
  function holdFrame(){
    if(!visible()||warming)return;
    document.getElementById('corium-match')?.contentWindow?.CoriumPreviewIdle?.(paused);
  }`);
  demo=replace(demo,'    if(!paused)wake();',`    holdFrame();
    if(!paused||warming)wake();`);
  demo=replace(demo,'    if(!visible()||paused)return;',
    '    if(!visible()||paused&&!warming)return;');
  demo=replace(demo,"    if(phase==='loading'){\n      const renderer=globalThis.CoriumStage,info=renderer.state();",
    `    if(warming){
      paint();
      if(CoriumStage.fieldAvailability(c,state)!=='painted'){wake();return}
      warming=false;
      if(paused){holdFrame();return}
    }
    if(phase==='loading'){
      const renderer=globalThis.CoriumStage,info=renderer.state();`);
  demo=replace(demo,"  addEventListener('resize',()=>{if(spec&&state)paint()});",
    "  addEventListener('resize',()=>{if(spec&&state){paint();if(paused)holdFrame()}});");
  put(path+'skill-demo.js',demo);
  put(path+'elite-dossier-viewer.js','export const {mount,close}=('+dossier.toString()+')('+JSON.stringify(id)+');\n');
}
