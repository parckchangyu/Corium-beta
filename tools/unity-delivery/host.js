// The existing account application owns every screen, order and save.
// Only its board is presented by Unity. The board never captures a pointer.
(()=>{
  'use strict';
  const query=new URLSearchParams(location.search);
  let wantsRoom=query.get('mode')==='friends'&&!location.hash;
  const activeBuild='__BUILD__';
  const capable='__CAPABLE__'==='yes';
  const doc=document.documentElement;
  // Keep compatibility mode for this match only. A later sortie may have
  // a healthy WebGL context. Never start a new player on every failed frame.
  const failed=new WeakSet();
  let frame=null, board=null, active=false, sample=null, onlinePreview=false;
  let lastPaint=0, stopTimer, preload=false;
  // The command application owns the sole WebGL slot. Book and treasury
  // srcdocs register their *outer* frame here, as does the dossier. A stage
  // never waits for an old preview's next IntersectionObserver notification.
  const preview=!!globalThis.CORIUM_SKILL_PREVIEW;
  const players=preview?parent.CoriumPlayers:(window.CoriumPlayers=playerOwner());
  function playerOwner(){
    const views=new Set();
    let showing=null,closing=0,watch;
    function deactivate(){
      const old=showing;
      showing=null;
      if(old)old.change(false);
    }
    function refresh(){
      const main=document.getElementById?.('main');
      const blocked=document.hidden||main?.classList.contains('hide');
      const modal=document.querySelector?.('dialog[open]');
      let next=null;
      for(const item of views){
        if(!item.node.isConnected){item.remove();continue}
        if(!blocked&&item.inView&&item.media?.matches!==false&&
           (!modal||modal.contains(item.node)))next=item;
      }
      if(showing===next)return;
      deactivate();
      if(!next||closing)return;
      // Going to the menu can leave a warm board for up to a second.
      if(frame)stop();
      if(closing||!views.has(next))return;
      showing=next;
      next.change(true);
    }
    function observe(node,change,media){
      const item={node,change,media,inView:typeof IntersectionObserver==='undefined'};
      const observer=item.inView?null:new IntersectionObserver(([entry])=>{
        item.inView=entry.isIntersecting;
        refresh();
      });
      item.remove=()=>{
        if(!views.delete(item))return;
        observer?.disconnect();
        media?.removeEventListener('change',refresh);
        if(showing===item)deactivate();
        if(!views.size){
          watch?.disconnect();watch=null;
          document.removeEventListener('visibilitychange',refresh);
        }
        queueMicrotask(refresh);
      };
      if(!views.size){
        document.addEventListener('visibilitychange',refresh);
        watch=new MutationObserver(refresh);
        watch.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class','open','hidden']});
      }
      views.add(item);
      media?.addEventListener('change',refresh);
      observer?.observe(node);
      refresh();
      return item.remove;
    }
    function retire(child,container=child){
      if(!child)return;
      child.id='';
      child.style.opacity='0';
      let done;
      try{done=child.contentWindow?.CoriumQuit?.()}catch{}
      if(!done?.then||container.isConnected===false){container.remove();return}
      // Unity's Quit() finishes on the next engine tick. Keep the owning
      // document around for that tick but never trap someone on a lost GPU.
      closing++;
      let settled=false;
      function finish(){
        if(settled)return;
        settled=true;
        clearTimeout(timer);
        container.remove();
        closing--;
        refresh();
      }
      const timer=setTimeout(finish,850);
      done.then(finish,finish);
    }
    return {observe,retire,allowed:node=>showing?.node===node&&!closing,
      battle(){deactivate();return !closing}};
  }
  function stop(){
    clearTimeout(stopTimer);
    const old=frame;
    terrain=null;frame=null;active=false;sample=null;board=null;onlinePreview=false;delete doc.dataset.coriumStage;
    if(old)players.retire(old);
  }
  function fallback(){
    if(sample?.view)failed.add(sample.view);
    stop();
    doc.dataset.coriumStage='compatibility';
    return false;
  }
  function ready(child){
    return !!child?.CoriumStage&&!!child.CoriumGame&&child.coriumView==='battle'&&
      child.coriumExpected>0&&child.coriumLoaded===child.coriumExpected;
  }
  let terrain;
  function landscape(stage){
    if(typeof Image!=='function'||!(stage>=1&&stage<=20))return;
    const pic=new Image(),name=['coast','quarry','grove','core'][Math.floor((stage-1)/5)];
    pic.fetchPriority='high';
    pic.src='terrain-'+name+'.webp?rev='+activeBuild;
    const low=globalThis.CORIUM_VIEW?.quality==='low'||!!globalThis.navigator?.connection?.saveData;
    return {pic,stage,low,deadline:performance.now()+14000,air:0,contacts:CoriumContactField()};
  }
  // Three short-range pools of indirect light. Sample only public, confirmed
  // events; follow the same time and projectile delay as the foreground FX.
  // Each lamp is [x,z,1/r^2,gain,red,green,blue,rim fraction].
  function surfaceLamps(terrain,view,e,time,poses){
    if(!terrain)return;
    const dst=terrain.lamps??=new Float32Array(24);
    dst.fill(0);
    if(e.reduced||terrain.low||globalThis.CORIUM_VIEW?.particles===false)return;
    const clock=globalThis.CoriumEffects?.forScene(view);
    const age=c=>clock?clock.age(c,time):time-c.at;
    const limit=3;
    function spot(p,r,intensity,tone,wave){
      if(!p||p.hidden||!Number.isFinite(p.x)||!Number.isFinite(p.y)||!(intensity>.009&&intensity<=1))return;
      const x=p.x-4.5,z=p.y-4.5;
      if(Math.abs(x)>5.5||Math.abs(z)>5.5)return;
      let place=0,weak=Infinity;
      for(let i=0;i<limit;i++){
        const k=8*i;
        if(dst[k+3]&&(dst[k]-x)**2+(dst[k+1]-z)**2<.0625){
          if(dst[k+3]>=intensity)return;
          place=k;break;
        }
        if(dst[k+3]<weak){weak=dst[k+3];place=k}
      }
      if(dst[place+3]>=intensity)return;
      dst[place]=x;dst[place+1]=z;dst[place+2]=1/(r*r);dst[place+3]=intensity;
      dst[place+4]=(tone>>16)/255;dst[place+5]=((tone>>8)&255)/255;
      dst[place+6]=(tone&255)/255;dst[place+7]=wave;
    }
    function house(v){return v==='U'?0x61dcff:v==='B'?0xff6834:v==='A'?0x86ff98:0xffc056}
    for(const cue of view.skillCues||[]){
      if(!cue||cue.hidden||!/^P[UBAM]\d\d$/.test(cue.id)||!['release','impact'].includes(cue.phase))continue;
      const t=age(cue)/.448;
      if(!(t>=0&&t<1))continue;
      const tone=cue.glyph==='heal'?0x62ffb0:house(cue.id[1]);
      const spread=1-(1-t)**3;
      spot(cue,.88+.86*spread,.68*(1-t)**1.54,tone,spread);
      if(cue.points?.length)for(const pt of cue.points)spot(pt,.75+.46*spread,.37*(1-t)**2,tone,spread);
    }
    const contact=(hit,u,fallback,elapsed)=>{
      if(!hit||u.hidden||hit.loss===0||!(hit.loss>0||hit.amount>0||hit.protected)||hit.result==='miss'||hit.result==='evade')return;
      const spec=globalThis.CoriumChoreography?.[hit.weaponId];
      const take=spec?globalThis.CoriumAttackPose?.(hit.weaponId,hit.serial,hit.stroke||0):0;
      const kind=spec?.kinds?.[take]||spec?.kind;
      const t=elapsed-(kind==='lob'?.065:kind==='bow'||kind==='spell'?.045:0);
      const big=hit.result==='predicted',metal=hit.result==='blocked'||hit.result==='intercept';
      const q=t/(big?.355:metal?.264:.20);
      if(!(q>=0&&q<1))return;
      const where=Number.isFinite(hit.x)&&Number.isFinite(hit.y)?hit:Number.isFinite(fallback.x)?fallback:u;
      spot(where,(big?1.04:metal?.8:.64)*(.76+.48*q),
        (big?.56:metal?.28:hit.result==='graze'?.111:.257)*(1-q)**2,
        big?0xff6743:metal?0x74eaff:0xffc56e,0);
    };
    if(view.damageCues?.size&&view.damageCues.entries)for(const [u,c] of view.damageCues){
      if(!u||u.hidden||!c)continue;
      const elapsed=age(c);
      if(!(elapsed>=0&&elapsed<.46))continue;
      if(c.contacts)for(const key in c.contacts)contact(c.contacts[key],u,c,elapsed);
      else contact(u.impact?.at===c.at?u.impact:c,u,c,elapsed);
    }
    for(const group of [view.captains,view.troops])if(group)for(const u of group){
      if(!u||u.hidden||!u.impact||view.damageCues?.has?.(u)||u.impact.at<(u.entryAt??0))continue;
      contact(u.impact,u,u,age(u.impact));
    }
    for(const p of poses||[])if(p?.member===-1&&p.ingress>0&&p.shellRelease>=0&&p.shellRelease<1){
      const t=p.shellRelease,h=Math.max(0,p.lift||0);
      spot(p,.77+.47*t,.44*(1-t)/(1+5*h*h),house(p.id?.[0]),t);
    }
  }
  // The dock and grid are floor paint. Upload only the two PUBLIC occupied
  // sites, local selection mode and a four-bit mask of legal home cells.
  // During a voyage neither the old dock nor the destination is marked.
  function deckPaint(terrain,view,e){
    if(!terrain||e.preview||!view.site||typeof dockedSite!=='function')return;
    const home=dockedSite(view,0),away=dockedSite(view,1);
    const deck=terrain.deck??=new Float32Array(4);
    deck[0]=home==null?0:home+1;
    deck[1]=away==null?0:away+1;
    deck[2]=e.gridMode==='targeting'?3:view.phase==='action'?2:1;
    deck[3]=typeof popup!=='undefined'&&popup==='carrier'?1:0;
    if(typeof selectedTag!=='undefined'&&selectedTag){
      deck[3]=2;
      if(home!=null){
        const cells=border(home);
        for(let k=0;k<4;k++)if(deploymentCell(0,cells[k]))deck[3]+=1<<k;
      }
    }
  }
  function open(i){
    terrain=landscape(sample.view.stageId);
    if(terrain)terrain.mines=sample.view.mines;
    frame=document.createElement('iframe');
    frame.title='코리움 전장';frame.id='corium-match';frame.tabIndex=-1;
    frame.setAttribute('aria-hidden','true');frame.setAttribute('inert','');
    frame.style.cssText='position:absolute;inset:0;width:100%;height:100%;opacity:0;border:0;pointer-events:none;z-index:'+(i.canvas.style.zIndex||'0');
    frame.src='./unity-beta/?stage='+activeBuild;
    board=i.canvas;
    board.parentNode.insertBefore(frame,board);
    doc.dataset.coriumStage='warming';
    // A slow or failed player cannot leave a player trapped under the cover.
    // The server's clock continues in online rooms.
    const online=['friend','duel'].includes(sample.view.matchMode);
    const timeout=()=>{
      if(active||!frame)return;
      if(document.hidden){stopTimer=setTimeout(timeout,1000);return}
      const player=frame.contentWindow;
      if(ready(player))return;
      // Two WebGL players can take longer to warm on a shared GPU. Release
      // input at the normal deadline. Keep a healthy, pending player around
      // until the solo deadline so the polished map can still take over.
      if(online&&!onlinePreview&&player?.CoriumStage&&!player.coriumStageFailed){
        onlinePreview=true;
        stopTimer=setTimeout(timeout,33000);
        return;
      }
      fallback();
    };
    stopTimer=setTimeout(timeout,online?12000:45000);
  }
  function push(w){
    return w.CoriumGame.BindField(sample.view,sample.time,sample.camera);
  }
  window.CoriumStageWait=view=>{
    if(!frame||active||sample?.view!==view)return null;
    const child=frame.contentWindow;
    if(child?.coriumStageFailed||ready(child))return 'paint';
    return onlinePreview?null:'pending';
  };
  window.CoriumAttachStage=w=>{
    if(!capable||!frame||w!==frame.contentWindow||!sample)return false;
    try{
      w.coriumFieldBed=terrain;
      return push(w);
    }catch{return fallback()}
  };
  // An elite can be deployed after the field opened. The first frame
  // still reports the PREVIOUS population until the player consumes our
  // packet. Use the warm, already animated rig for that gap as well.
  function launchModels(i,child,poses,time){
    const loans=i.launchModels??=new Set();
    loans.clear();
    if(!i.actorsByUnit)return;
    const synced=ready(child);
    for(const [u,row] of i.actorsByUnit){
      if(!u.id||u.live===false||!row.g.visible||!Number.isFinite(u.entryAt))continue;
      const age=time-u.entryAt;
      if(row.launchAt!==u.entryAt){
        row.launchAt=u.entryAt;
        row.pendingLaunch=active&&age>=0&&age<1.32;
        row.popBefore=child.coriumExpected;
        row.observedAt=time;
      }
      if(!row.pendingLaunch)continue;
      if(age<0||age>10||synced&&(child.coriumExpected!==row.popBefore||time-row.observedAt>.12)){
        row.pendingLaunch=false;
        continue;
      }
      if(!row.external?.scene)continue;
      const pose=poses.find(v=>v.id===u.id&&v.side===u.side&&v.serial===u.deployment);
      if(!pose?.joints)continue;
      loans.add(row.g);
      // The player still receives and imports this actor, with its complete
      // pose. Both renderers must not display an opaque body on the same frame.
      pose.scale=.001;
    }
  }
  window.CoriumPaintStage=(i,e,view,time,w,h)=>{
    if(!capable||!view||failed.has(view)||view!==state||e.preview||i.input.id!=='stage'||!w||!h)return false;
    try{
      if(board&&(board!==i.canvas||sample?.view!==view))stop();
      if(!frame&&!(preview?players.allowed(frameElement):players.battle()))return false;
      const stamp=performance.now();
      if(terrain&&!view.pause&&!e.reduced&&!document.hidden)
        terrain.air+=Math.max(0,Math.min(100,stamp-lastPaint))*.001;
      lastPaint=stamp;
      const camera=CoriumStageCamera(e,w,h);
      camera.reduced=!!e.reduced;
      camera.authored=!!window.CoriumSkillFX?.active;
      camera.selected=typeof selection!=='undefined'&&selection?.id||'';
      camera.poses=CoriumStagePoses(i,e,time);
      globalThis.CoriumStageMotion?.(view,camera.poses,time,terrain?.air,e.reduced);
      sample={view,time,camera};
      if(!frame)open(i);
      // Never sample queued orders or destination ghosts. Only the body
      // transforms about to be displayed and the currently surviving cover.
      deckPaint(terrain,view,e);
      surfaceLamps(terrain,view,e,time,camera.poses);
      terrain?.contacts.update(camera.poses,view.obstacles,view.mines);
      const child=frame.contentWindow;
      if(child.coriumStageFailed)return fallback();
      if(!child.CoriumStage||!child.CoriumGame)return false;
      launchModels(i,child,camera.poses,time);
      if(!push(child))return fallback();
      // Never replace a responsive running board with loading placeholders.
      if(!active&&ready(child)){
        if(terrain&&!terrain.pic.complete&&lastPaint<terrain.deadline)return false;
        child.coriumFinishGround?.();
        if(child.coriumStageFailed)return fallback();
        clearTimeout(stopTimer);onlinePreview=false;active=true;frame.style.opacity='1';doc.dataset.coriumStage='unity';
      }
      e.groundMarks=!!(active&&terrain?.deck&&child.coriumDeckReady);
      return active;
    }catch(ex){console.warn('CORIUM field fallback',ex.name);return fallback()}
  };
  // Preserve the familiar planned silhouettes and authored skill overlays. Skip
  // the old terrain, model and post-processing passes once Unity is presenting.
  // The launch rig lives in i.fx. It is independent of skill cues. The
  // detached comet vehicle still needs frames if its pilot dies or moves.
  window.CoriumTacticalLayer=(i,e,view)=>{
    const r=i.renderer,s=i.scene,hidden=[],bg=s.background,alpha=r.getClearAlpha();
    try{
      const relief=i.frontier;
      s.background=null;r.setClearAlpha(0);
      if(relief){
        relief.step({...e,airTime:terrain?.air});
        for(const obj of i.ground.children)if(obj.visible&&obj!==relief.mesh){
          obj.visible=false;hidden.push(obj);
        }
        relief.mesh.visible=true;
      }
      for(const obj of s.children)if(obj.visible&&!obj.isLight&&obj!==i.actors&&obj!==i.fx&&(!relief||obj!==i.ground)){
        obj.visible=false;hidden.push(obj);
      }
      for(const obj of i.actors.children)if(obj.visible&&!obj.userData.plannedGhost&&!i.launchModels?.has(obj)){
        obj.visible=false;hidden.push(obj);
      }
      r.setRenderTarget(null);
      if(relief||i.stageArrival||i.launchModels?.size||i.planGhosts.size||view?.skillCues?.length||view?.ultimateCues?.length||e.sequence)
        r.render(s,i.camera);
      else r.clear();
    }finally{
      if(i.frontier)i.frontier.mesh.visible=false;
      for(const obj of hidden)obj.visible=true;
      s.background=bg;r.setClearAlpha(alpha);
    }
  };
  // Draw one continuous segment per edge on the logical plane. The terrain
  // still has height; its silhouettes cannot bend a legal move or grid line.
  window.CoriumStraightGrid=(ctx,e,style)=>{
    if(e.groundMarks)return;
    const size=e.boardSize||10;
    ctx.save();
    if(!active||!frame?.contentWindow?.coriumBedReady)globalThis.CoriumTileArt?.draw(ctx,e,style);
    globalThis.CoriumFrontier?.atmosphere(ctx,{...e,airTime:terrain?.air});
    ctx.lineWidth=Math.max(.65,Math.min(1.12,e.scale*.82));
    const ink=e.stage>=16?'242,214,183':e.stage>=6?'27,22,35':'21,39,34';
    for(const rim of [false,true]){
      const contrast=style.mode==='action'?.048:style.mode==='idle'?.089:.03;
      ctx.strokeStyle='rgba('+ink+','+((rim?style.outer:style.inner)+contrast)+')';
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
    if(preview)return;
    if(frame&&(!state||!board?.isConnected||(!document.hidden&&performance.now()-lastPaint>750&&
       !document.getElementById('main')?.classList.contains('hide')))){
      stop();
    }
    if(!frame&&!state&&doc.dataset.coriumStage==='compatibility')delete doc.dataset.coriumStage;
    if(!window.FriendLink)return;
    if(wantsRoom&&FriendLink.available()&&!document.querySelector('#coriumBoot,dialog[open]')&&!FriendField.active()){
      wantsRoom=false;
      if(!FriendLink.room()&&!FriendLink.code()&&!document.querySelector('.friendLobby')){
        showMenu('stages');Expedition.friendsScreen();
      }
    }
    if(capable&&!frame&&!preload&&!navigator.connection?.saveData&&
       (FriendLink.room()?.seat!=null||document.getElementById('main')?.dataset.screen==='stages')){
      preload=true;
      for(const url of __PREFETCH__){
        const link=document.createElement('link');link.rel='prefetch';link.as='fetch';link.href=url;
        link.crossOrigin='anonymous';document.head.append(link);
      }
    }
  }
  if(!preview)setInterval(maintain,330);
  addEventListener('pagehide',stop);
})();

// A single 64 KiB light mask, sampled by the ground before the tactical
// lines. The mask lives on the XZ plane, not on the rotating camera.
// Reuse the typed arrays and only rasterize a changed set of footprints.
function CoriumContactField(){
  const pixels=new Uint8Array(256*256),density=16;
  let seen=new Int32Array(256),index=0,count=-1,changed=false;
  const field={pixels,version:0,update};
  function remember(v){
    if(index===seen.length){
      const more=new Int32Array(index*2);more.set(seen);seen=more;
    }
    if(seen[index]!==v){changed=true;seen[index]=v}
    index++;
  }
  // Minor overlap darkens the penumbra. The umbra is bounded even when
  // several members cross a cell as a formation.
  function spot(x,y,width,length,sine,cosine,opacity){
    const r=Math.max(width,length)*density;
    const a=(x+3.5)*density-.5,b=(y+3.5)*density-.5;
    const i0=Math.max(0,Math.ceil(a-r)),i1=Math.min(255,Math.floor(a+r));
    const j0=Math.max(0,Math.ceil(b-r)),j1=Math.min(255,Math.floor(b+r));
    const ux=cosine/(density*width),uy=-sine/(density*width);
    const vx=sine/(density*length),vy=cosine/(density*length);
    for(let j=j0;j<=j1;j++){
      let u=(j-b)*uy+(i0-a)*ux,v=(j-b)*vy+(i0-a)*vx,offset=j*256+i0;
      for(let i=i0;i<=i1;i++,u+=ux,v+=vx,offset++){
        const m=1-u*u-v*v;
        if(m<=0)continue;
        const alpha=opacity*m*m;
        pixels[offset]+=Math.round((255-pixels[offset])*alpha);
      }
    }
  }
  function track(x,y,r,k){
    remember(Math.round(x*96));remember(Math.round(y*96));remember(r);remember(k);
  }
  // StageMotion uses scale=0 on an elite to keep its normal animated
  // transform. A crew member uses scale=0 for a fully collapsed body.
  // Use the same interpretation for cache invalidation and rasterization.
  function footprint(v){
    const scale=v.contact??(v.member===-1&&v.scale===0?1:v.scale??1);
    return Math.max(0,Math.min(1,scale));
  }
  function update(poses,cover,mines){
    index=0;changed=false;
    if(cover)for(const p of cover)track(p[0],p[1],0,1);
    if(mines)for(const p of mines)track(p[0],p[1],0,2);
    for(const v of poses){
      const hull=v.member===-2;
      track(v.x,v.y,hull?Math.round(v.yaw*2):Math.round((v.lift||0)*24),
        hull?-1:(v.member===-1?64:0)+Math.round(footprint(v)*30));
    }
    if(!changed&&index===count)return false;
    count=index;pixels.fill(0);
    if(cover)for(const p of cover){
      spot(p[0]+.17,p[1]-.11,.48,.77,.82,-.572,.61);
      spot(p[0],p[1],.44,.42,0,1,.85);
    }
    if(mines)for(let i=0;i<mines.length;i++){
      const p=mines[i],r=i===0?1.23:1;
      spot(p[0]+.13*r,p[1]-.09*r,.47*r,.68*r,.82,-.572,.54);
      spot(p[0],p[1],.39*r,.39*r,0,1,.84);
    }
    for(const v of poses){
      const x=v.x,y=v.y;
      if(v.member===-2){
        const theta=v.yaw*Math.PI/180;
        spot(x+.1,y-.09,.99,1.89,Math.sin(theta),Math.cos(theta),.84);
        continue;
      }
      const elite=v.member===-1,pressure=footprint(v)/
        (1+3.8*Math.max(0,v.lift||0));
      if(pressure<=.02)continue;
      const stride=elite?1:.67;
      spot(x+.205*stride,y-.143*stride,.29*stride,.59*stride,.82,-.572,.67*pressure);
      spot(x,y,.31*stride,.27*stride,0,1,.92*pressure);
    }
    field.version++;return true;
  }
  return field;
}
