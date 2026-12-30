export const {mount,close}=(function dossier(build){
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
})("9d3f0001d296b9aa57");
