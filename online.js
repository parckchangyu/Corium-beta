// Read the final painted environment, including presentation pans, fractional
// orbit, pinch and the snapped CSS-pixel origin. The parent owns all picking.
;globalThis.CoriumStageCamera = function CoriumStageCamera(e,w,h) {
  if(!e && typeof viewEnv==='function')e=viewEnv();
  if(w==null && typeof W==='number')w=W;
  if(h==null && typeof H==='number')h=H;
  if(!e || !(w>0 && h>0 && e.scale>0))return null;
  const boardSize=e.boardSize??e.state?.boardSize??10;
  const mid=(boardSize-1)*.5;
  // The picking datum is flat. e.point includes actor elevation and would
  // shift the entire board if the middle of this stage sits on a hill.
  const center=(e.plane||e.gridPoint||e.point)(mid,mid);
  const k=42*Math.SQRT2*e.scale;
  const turn=e.rotation??0,x=center.x/w,y=center.y/h,width=w/k,height=h/k;
  if(![turn,x,y,width,height].every(Number.isFinite))return null;
  return {turn,x,y,width,height,boardSize};
};

// Read the authored pose, including interruption, nearest-target turns and
// procedural layers. No account or unrevealed order is sent to the player.
globalThis.CoriumStagePoses=(()=>{
  const names=['pelvis','chest','head','right_upper_arm','right_forearm','right_hand',
    'left_upper_arm','left_forearm','left_hand','right_thigh','right_shin','right_foot',
    'left_thigh','left_shin','left_foot'];
  const skeleton=new WeakMap(),deg=180/Math.PI;
  function palette(scene){
    if(!scene)return;
    if(!skeleton.has(scene)){
      const joints=names.map(k=>scene.getObjectByName(k));
      skeleton.set(scene,joints.every(Boolean)?joints:null);
    }
    const bones=skeleton.get(scene);
    if(!bones)return;
    const q=[];
    for(const bone of bones)q.push(bone.quaternion.x,bone.quaternion.y,bone.quaternion.z,bone.quaternion.w);
    const pos=bones[0].position;q.push(pos.x,pos.y,pos.z);
    return q;
  }
  return function stagePoses(i,e){
    const rows=[],mid=((e.boardSize||10)-1)*.5;
    for(const [u,row] of i.actorsByUnit){
      if(!row.g?.visible)continue;
      const g=row.g,x=g.position.x+mid,y=g.position.z+mid,yaw=g.rotation.y;
      if(u.id){
        rows.push({id:u.id,side:u.side,serial:u.deployment,member:-1,x,y,yaw:yaw*deg,
          lift:row.appearance?.lift||0,scale:row.appearance?.size||0,
          roll:-(row.appearance?.bank||0)*deg,joints:palette(row.external?.scene)});
      }else if(row.platoon){
        const cs=Math.cos(yaw),sn=Math.sin(yaw);
        for(const n of row.platoon){
          if(!n.pivot.visible)continue;
          const p=n.pivot.position,t=n.deck.rotation,d=n.deck.position;
          rows.push({side:u.side,serial:u.serial,member:n.index,
            x:x+cs*p.x+sn*p.z,y:y+cs*p.z-sn*p.x,yaw:(yaw+n.pivot.rotation.y)*deg,
            pitch:t.x*deg,twist:t.y*deg,roll:t.z*deg,dx:d.x,dy:d.y,dz:d.z,scale:n.deck.scale.x});
        }
      }
    }
    for(const [side,row] of i.ships.entries()){
      if(!row?.g)continue;
      const g=row.g,p=g.position,r=g.rotation;
      rows.push({side,member:-2,serial:0,x:p.x+mid,y:p.z+mid,yaw:r.y*deg+90,
        pitch:r.x*deg,roll:r.z*deg,lift:p.y});
    }
    return rows;
  };
})();

// The existing account application owns every screen, order and save.
// Only its board is presented by Unity. The board never captures a pointer.
(()=>{
  'use strict';
  const query=new URLSearchParams(location.search);
  let wantsRoom=query.get('mode')==='friends'&&!location.hash;
  const activeBuild='90439e9668573bffd3';
  const capable='yes'==='yes';
  const doc=document.documentElement;
  let frame=null, board=null, active=false, broken=false, sample=null;
  let lastPaint=0, stopTimer, preload=false;
  function stop(){
    clearTimeout(stopTimer);
    const old=frame;
    frame=null;active=false;sample=null;board=null;delete doc.dataset.coriumStage;
    if(!old)return;
    try{
      const player=old.contentWindow;
      player.CoriumGame?.BindField(null);
      player.CoriumQuit?.();
    }catch{}
    old.remove();
  }
  function fallback(){
    broken=true;stop();
    doc.dataset.coriumStage='compatibility';
    return false;
  }
  function open(i){
    frame=document.createElement('iframe');
    frame.title='코리움 전장';frame.id='corium-match';frame.tabIndex=-1;
    frame.setAttribute('aria-hidden','true');frame.setAttribute('inert','');
    frame.style.cssText='position:absolute;inset:0;width:100%;height:100%;opacity:0;border:0;pointer-events:none;z-index:'+(i.canvas.style.zIndex||'0');
    frame.src='./unity-beta/?stage='+activeBuild;
    board=i.canvas;
    board.parentNode.insertBefore(frame,board);
    doc.dataset.coriumStage='warming';
    stopTimer=setTimeout(()=>{if(!active)fallback()},120000);
  }
  function push(w){
    return w.CoriumGame.BindField(sample.view,sample.time,sample.camera);
  }
  window.CoriumAttachStage=w=>{
    if(!capable||!frame||w!==frame.contentWindow||!sample)return false;
    try{return push(w)}catch{return fallback()}
  };
  window.CoriumPaintStage=(i,e,view,time,w,h)=>{
    if(!capable||broken||!view||view!==state||e.preview||i.input.id!=='stage'||!w||!h)return false;
    try{
      if(board&&board!==i.canvas)stop();
      lastPaint=performance.now();
      const camera=CoriumStageCamera(e,w,h);
      camera.selected=typeof selection!=='undefined'&&selection?.id||'';
      sample={view,time,camera};
      if(!frame)open(i);
      const child=frame.contentWindow;
      if(child.coriumStageFailed)return fallback();
      if(!child.CoriumStage||!child.CoriumGame)return false;
      camera.poses=CoriumStagePoses(i,e);
      if(!push(child))return fallback();
      // Never replace a responsive running board with loading placeholders.
      const ready=child.coriumView==='battle'&&child.coriumExpected>0&&child.coriumLoaded===child.coriumExpected;
      if(!active&&ready){
        clearTimeout(stopTimer);active=true;frame.style.opacity='1';doc.dataset.coriumStage='unity';
      }
      return active;
    }catch(ex){console.warn('CORIUM field fallback',ex.name);return fallback()}
  };
  // Preserve the familiar planned silhouettes and authored skill overlays. Skip
  // the old terrain, model and post-processing passes once Unity is presenting.
  window.CoriumTacticalLayer=(i,e)=>{
    const r=i.renderer,s=i.scene,hidden=[],bg=s.background,alpha=r.getClearAlpha();
    try{
      s.background=null;r.setClearAlpha(0);
      for(const obj of s.children)if(obj.visible&&!obj.isLight&&obj!==i.actors&&obj!==i.fx){
        obj.visible=false;hidden.push(obj);
      }
      for(const obj of i.actors.children)if(obj.visible&&!obj.userData.plannedGhost){
        obj.visible=false;hidden.push(obj);
      }
      r.setRenderTarget(null);
      if(i.planGhosts.size||e.state?.skillCues?.length||e.state?.ultimateCues?.length||e.sequence)
        r.render(s,i.camera);
      else r.clear();
    }finally{
      for(const obj of hidden)obj.visible=true;
      s.background=bg;r.setClearAlpha(alpha);
    }
  };
  // Draw one continuous segment per edge on the logical plane. The terrain
  // still has height; its silhouettes cannot bend a legal move or grid line.
  window.CoriumStraightGrid=(ctx,e,style)=>{
    const size=e.boardSize||10;
    ctx.save();
    ctx.lineWidth=Math.max(.65,Math.min(1.12,e.scale*.82));
    const ink=e.stage>=16?'242,214,183':e.stage>=6?'27,22,35':'21,39,34';
    for(const rim of [false,true]){
      ctx.strokeStyle='rgba('+ink+','+(rim?style.outer:style.inner)+')';
      ctx.beginPath();
      for(let k=0;k<=size;k++){
        if((k===0||k===size)!==rim)continue;
        for(const col of [false,true]){
          const a=col?e.plane(k-.5,-.5):e.plane(-.5,k-.5);
          const b=col?e.plane(k-.5,size-.5):e.plane(size-.5,k-.5);
          ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);
        }
      }
      ctx.stroke();
    }
    ctx.restore();
  };
  function maintain(){
    if(!window.FriendLink)return;
    if(wantsRoom&&FriendLink.available()&&!document.querySelector('#coriumBoot,dialog[open]')&&!FriendField.active()){
      wantsRoom=false;
      if(!FriendLink.room()&&!FriendLink.code()&&!document.querySelector('.friendLobby')){
        showMenu('stages');Expedition.friendsScreen();
      }
    }
    if(frame&&(!state||!board?.isConnected||(!document.hidden&&performance.now()-lastPaint>750&&
       !document.getElementById('main')?.classList.contains('hide')))){
      stop();broken=false;
    }
    if(capable&&!frame&&!preload&&!navigator.connection?.saveData&&
       (FriendLink.room()?.seat!=null||document.getElementById('main')?.dataset.screen==='stages')){
      preload=true;
      for(const url of ["./unity-beta/r-c5a2ed952b8f71e3e88e44d2aa21e4e00a66690c-52497108833/Build/Build-Web.data","./unity-beta/r-c5a2ed952b8f71e3e88e44d2aa21e4e00a66690c-52497108833/Build/Build-Web.wasm"]){
        const link=document.createElement('link');link.rel='prefetch';link.as='fetch';link.href=url;
        link.crossOrigin='anonymous';document.head.append(link);
      }
    }
  }
  setInterval(maintain,330);
  addEventListener('pagehide',stop);
})();
