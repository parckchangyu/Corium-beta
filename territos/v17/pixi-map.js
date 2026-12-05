// CORIUM v1.200: native PixiJS 2.5D battlefield renderer.
// Native WebGL presentation with a separate, lazily acquired emergency renderer. No simulation writes.
globalThis.CoriumPixi=(()=>{
  const VERSION='8.23.0',ROOT='./territos/v17/terrain/';
  const regions=['quay','quarry','grove','core'];
  const styles={
    quay:{depth:64,base:0x063b49,stone:0x705664,tint:0xf5dfc7,grid:0x764f47},
    quarry:{depth:104,base:0x38232e,stone:0x8d473d,tint:0xf0c5a9,grid:0x713c31},
    grove:{depth:96,base:0x153831,stone:0x645039,tint:0xd5ddad,grid:0x33492c},
    core:{depth:116,base:0x201c38,stone:0x453353,tint:0xd6c6ea,grid:0x827096}
  };
  const query=new URLSearchParams(location.search),preview=!!globalThis.CORIUM_SKILL_PREVIEW;
  let mode=query.get('renderer')==='canvas'?'disabled':'idle',reason='',app,scene,frame,frames=0,lastStage=0;
  let recoveryAttempts=0,retryAfter=0,initializingSince=0,waitingSince=0,waitingStage=null,legacyFrames=0,legacyContextAcquisitions=0;
  const legacyContexts=new WeakMap(),LOAD_LIMIT_MS=15000;
  const MAX_CONTEXT_RECOVERIES=1;
  const sources=new Map();let compositor,vfx,display,displaySize='',lastStats={nativeSprites:0,nativeByKind:{},rasterSlices:0,rasterPixels:0};
  const active=()=>Boolean(frame?.recording&&mode==='pixi');
  const isRecording=g=>active()&&frame.recording.ctx===g;
  function state(){return {mode,reason,recoveryAttempts,version:app?globalThis.PIXI?.VERSION:null,frames,lastStage,waitingStage,legacyFrames,legacyContextAcquisitions,nativeMeshes:scene?.nativeMeshes||0,directDisplay:!!display?.isConnected&&display.style.visibility==='visible',...lastStats}}
  function hideDisplay(){const target=document.getElementById('stage');if(display)display.style.visibility='hidden';if(target)target.style.opacity=''}
  function showDisplay(){const target=document.getElementById('stage');if(display&&target){display.style.visibility='visible';target.style.opacity='0'}}
  function release(){
    try{frame?.recording?.abort()}catch{}frame=null;hideDisplay();
    const old=app;app=null;
    if(old){
      try{old.stage?.removeChildren()}catch{}
      for(const clean of [()=>releaseScene(),()=>compositor?.destroy(),()=>vfx?.destroy()])try{clean()}catch(error){console.warn('[CORIUM renderer cleanup]',error)}
      try{old.destroy({removeView:true,releaseGlobalResources:false},{children:true})}catch(error){console.warn('[CORIUM renderer cleanup]',error)}
    }
    display?.remove();display=null;compositor=null;vfx=null;displaySize='';scene=null;waitingStage=null;waitingSince=0;sources.clear();
  }
  function fallback(error,recoverable=false){
    if(mode==='fallback'||mode==='disposed')return;
    reason=String(error?.message||error||'WebGL unavailable');mode='fallback';
    console.warn('[CORIUM PixiJS fallback]',error?.stack||reason);
    retryAfter=recoverable&&recoveryAttempts<MAX_CONTEXT_RECOVERIES?performance.now()+1500:0;
    release();
  }
  function dispose(){if(mode==='disposed')return;mode='disposed';release()}
  function start(){
    if(mode!=='idle')return;
    mode='loading';initializingSince=performance.now();
    const load=globalThis.PIXI?Promise.resolve():new Promise((resolve,reject)=>{
      const script=document.createElement('script');script.src='./assets/vendor/pixi-'+VERSION+'.min.js';
      script.onload=resolve;script.onerror=()=>reject(Error('local PixiJS vendor missing'));document.head.appendChild(script);
    });
    load.then(async()=>{
      if(mode!=='loading')return;
      const P=globalThis.PIXI;
      if(P?.VERSION!==VERSION)throw Error('PixiJS version mismatch');
      const initializing=new P.Application();
      try{await initializing.init({width:2,height:2,preference:'webgl',autoStart:false,sharedTicker:false,
        backgroundAlpha:0,antialias:false,resolution:1,preserveDrawingBuffer:false,
        powerPreference:'low-power'});}catch(error){
        try{initializing.destroy({removeView:true,releaseGlobalResources:false},{children:true})}catch{}
        throw error;
      }
      if(mode!=='loading'){initializing.destroy({removeView:true,releaseGlobalResources:false},{children:true});return}
      app=initializing;app.stop();display=app.canvas;display.id='pixi-stage';
      display.setAttribute('aria-hidden','true');
      Object.assign(display.style,{position:'absolute',inset:'0',width:'100%',height:'100%',pointerEvents:'none',visibility:'hidden'});
      const input=document.getElementById('stage');
      if(!input?.parentNode)throw Error('Battlefield presentation surface unavailable');
      input.parentNode.insertBefore(display,input);
      const ownedDisplay=display;
      display.addEventListener('webglcontextlost',ev=>{ev.preventDefault();if(display===ownedDisplay&&mode==='pixi')fallback('WebGL context lost',true)},{once:true});
      compositor=globalThis.CoriumGpuDraw.create(P,app);vfx=globalThis.CoriumPixiVfx.create(P);mode='pixi';
      if(preview)globalThis.dispatchEvent(new Event('corium-pixi-ready'));
    }).catch(fallback);
  }
  function source(name){
    if(!sources.has(name)){
      const im=new Image();im.decoding='async';im.src=ROOT+name+'.webp?pixi=1';sources.set(name,im);
    }
    return sources.get(name);
  }
  const ready=im=>!!im?.complete&&im.naturalWidth>0;
  function crop(im,x,y,w,h,dw=w,dh=h){
    const c=document.createElement('canvas');c.width=dw;c.height=dh;
    const g=c.getContext('2d');g.imageSmoothingEnabled=false;
    g.drawImage(im,x,y,w,h,0,0,dw,dh);return c;
  }
  function texture(im,x,y,w,h,dw=w,dh=h){
    const P=globalThis.PIXI,t=P.Texture.from(crop(im,x,y,w,h,dw,dh),true);
    t.source.scaleMode='nearest';return t;
  }
  function mesh(root,tex,count=4,uvs=null,indices=null){
    const P=globalThis.PIXI,m=new P.MeshSimple({texture:tex,vertices:new Float32Array(count*2),
      uvs:uvs||new Float32Array([0,0,1,0,1,1,0,1]),indices:indices||new Uint32Array([0,1,2,0,2,3])});
    m.autoUpdate=false;root.addChild(m);return m;
  }
  function setPoints(m,points){
    const v=m.vertices;for(let i=0;i<points.length;i++){v[i*2]=points[i].x;v[i*2+1]=points[i].y}
    m.geometry.getBuffer('aPosition').update();
  }
  const ring=[[-.72,-.72],[7.72,-.72],[7.72,7.72],[-.72,7.72]];
  const atSide=(side,t,d)=>[[t,7.5+d],[7.5+d,7-t],[7-t,-.5-d],[-.5-d,t]][side];
  const project=(e,x,y,z=0)=>{const p=e.plane(x,y);return {x:p.x,y:p.y-z*e.scale}};
  function releaseScene(){
    if(!scene)return;
    for(const root of [scene.back,scene.board,scene.grid])root.destroy({children:true});
    for(const t of scene.textures){const resource=t.source?.resource;t.destroy(true);if(resource?.tagName==='CANVAS'){resource.width=0;resource.height=0}}
    scene=null;
  }
  function build(stage){
    const P=globalThis.PIXI,id=sectorFor(stage).terrain,idx=regions.indexOf(id),k=DistrictArt.kit(stage);
    const authored=source(id==='quay'?'coastal-diorama-v4':'regional-diorama-v4');
    if(!ready(authored)||authored.naturalWidth!==768||authored.naturalHeight!==768||!ready(k.edge)||!ready(k.floor))return null;
    if(scene?.stage===stage)return scene;
    releaseScene();
    const back=new P.Container(),board=new P.Container(),textures=[],style=styles[id];
    const tex=(...a)=>{const t=texture(...a);textures.push(t);return t};
    const offsets=[[0,0,384],[15,21,360],[24,0,360],[0,33,350],[34,28,350]];
    const [ox,oy,n]=offsets[(stage-1)%5];
    const tx=id==='quay'?0:(idx%2)*384,ty=id==='quay'?0:Math.floor(idx/2)*384;
    const ground=tex(authored,tx+ox,ty+oy,n,n);
    const wall=id==='quay'?tex(authored,384,0,384,384):tex(k.edge,0,0,512,256);
    const dock=id==='quay'?tex(authored,384,384,384,384):tex(k.edge,0,256,512,128);
    const far=id==='quay'?tex(authored,0,384,384,384):tex(k.floor,0,0,k.floor.naturalWidth,k.floor.naturalHeight);
    const fill=new P.Graphics();back.addChild(fill);
    const sky=id==='quay'?new P.TilingSprite({texture:far,width:1,height:1}):new P.Sprite(far);
    back.addChild(sky);const atmosphere=new P.Graphics();back.addChild(atmosphere);
    const contact=new P.Graphics();board.addChild(contact);
    // Each side is a single continuous mesh with a vertically oriented authored rock texture.
    const cliffs=[],segments=12,uvs=new Float32Array((segments+1)*4),indices=[];
    for(let i=0;i<=segments;i++){uvs.set([i/segments,0,i/segments,1],i*4);if(i<segments){const a=i*2;indices.push(a,a+2,a+3,a,a+3,a+1)}}
    for(let i=0;i<4;i++){const m=mesh(board,wall,(segments+1)*2,uvs.slice(),new Uint32Array(indices));cliffs.push(m)}
    const top=mesh(board,ground);
    const lip=new P.Graphics();board.addChild(lip);
    const ramps=[];
    for(let side=0;side<4;side++)for(const span of [[1.56,5.44,-.02,.29],[3.18,3.82,.29,.86]])ramps.push({side,span,m:mesh(board,dock)});
    const marks=new P.Graphics();board.addChild(marks);
    const grid=new P.Graphics();
    scene={stage,id,style,back,board,fill,sky,atmosphere,contact,cliffs,top,lip,ramps,marks,grid,textures,segments,
      nativeMeshes:1+cliffs.length+ramps.length,backgroundKey:null,boardKey:null,gridKey:null};
    return scene;
  }
  function updateBackground(s,w,h){
    s.fill.clear().rect(0,0,w,h).fill(s.style.base);
    if(s.id==='quay'){
      s.sky.width=w;s.sky.height=h;s.sky.tileScale.set(.72);s.sky.tilePosition.set(0,0);
    }else{
      const n=s.sky.texture.width,m=s.sky.texture.height,fit=Math.max(w/n,h/m)*1.06;
      s.sky.scale.set(fit);s.sky.position.set((w-n*fit)/2,(h-m*fit)/2);
    }
    s.atmosphere.clear().rect(0,0,w,h).fill({color:s.style.base,alpha:s.id==='quay'?.08:.38});
  }
  function updateBoard(s,e){
    const lift=TerrainRelief.forStage(s.stage).max/2,depth=s.style.depth;
    const upper=ring.map(([x,y])=>project(e,x,y,lift));
    const lower=ring.map(([x,y])=>project(e,x,y,-depth));
    s.contact.clear();
    const shadow=lower.flatMap(p=>[p.x+5*e.scale,p.y+4*e.scale]);
    s.contact.poly(shadow).fill({color:0x101523,alpha:s.id==='quay'?.42:.25});
    if(s.id==='quay')s.contact.poly(lower.flatMap(p=>[p.x,p.y])).stroke({color:0x7ac8c9,alpha:.65,width:Math.max(1,2*e.scale)});
    for(let side=0;side<4;side++){
      const a=ring[side],b=ring[(side+1)%4],m=s.cliffs[side],v=[];
      m.visible=upper[(side+1)%4].x<upper[side].x-.001;
      m.tint=side%2?0xe5d3d1:0xafa7bd;
      for(let i=0;i<=s.segments;i++){
        const t=i/s.segments,x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t;
        const jag=6*Math.sin(t*Math.PI*6+side+s.stage*.7)*Math.sin(Math.PI*t);
        const flare=.12+.09*Math.sin(Math.PI*t);
        v.push(project(e,x,y,lift),project(e,x+(x-3.5)*flare/4.22,y+(y-3.5)*flare/4.22,-depth+jag));
      }
      setPoints(m,v);
    }
    setPoints(s.top,upper);
    s.lip.clear().poly(upper.flatMap(p=>[p.x,p.y])).stroke({color:s.style.stone,width:Math.max(1,2.5*e.scale),alpha:.95});
    for(const {side,span,m} of s.ramps){
      const [l,r,d0,d1]=span;
      const corner=(t,d)=>{const [x,y]=atSide(side,t,d);return project(e,x,y,lift*Math.max(0,Math.min(1,(.86-d)/.57))+.5)};
      setPoints(m,[corner(l,d0),corner(r,d0),corner(r,d1),corner(l,d1)]);
    }
    // Subtle bevel line distinguishes the real 8x8 board from the narrow decorative rim.
    s.marks.clear().poly([[-.5,-.5],[7.5,-.5],[7.5,7.5],[-.5,7.5]].flatMap(([x,y])=>{const p=e.gridPoint(x,y);return [p.x,p.y]}))
      .stroke({color:s.style.grid,alpha:.72,width:Math.max(.8,1.2*e.scale)});
  }
  function begin(input,w,h,stage,resolution){
    const surface=input?.canvas||input;
    if(surface?.id!=='stage')return null;
    if(mode==='fallback'&&retryAfter&&performance.now()>=retryAfter&&document.visibilityState!=='hidden'){
      retryAfter=0;recoveryAttempts++;mode='idle';
    }
    start();
    if(mode==='loading'&&performance.now()-initializingSince>LOAD_LIMIT_MS)fallback('PixiJS initialization timed out');
    if(mode!=='pixi')return null;
    try{
      if(!preview){
        const s=build(stage);
        if(!s){
          if(waitingStage!==stage){waitingStage=stage;waitingSince=performance.now()}
          if(performance.now()-waitingSince>LOAD_LIMIT_MS)fallback('Battlefield texture loading timed out');
          return null;
        }
      }
      waitingStage=null;waitingSince=0;
      w=Math.max(1,Math.round(w));h=Math.max(1,Math.round(h));
      const ratio=resolution??input?.getTransform?.().a??1,key=[w,h,ratio].join('/');
      if(key!==displaySize){app.renderer.resize(w,h,ratio);displaySize=key;display.style.width='100%';display.style.height='100%'}
      const recording=compositor.begin(surface,w,h,ratio);
      vfx.reset({...globalThis.CORIUM_VIEW,reduceMotion:!!globalThis.CORIUM_VIEW?.reduceMotion||!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches});
      frame={stage,w,h,ratio,recording};return recording.ctx;
    }catch(error){fallback(error);return null}
  }
  function needsLegacy(){
    return mode==='disabled'||mode==='fallback'||(recoveryAttempts>0&&(mode==='loading'||waitingStage!==null));
  }
  // Never initialize a 2D context on the input surface during normal WebGL play.
  // This is a whole-frame emergency renderer, not a PixiJS compositing layer.
  function legacyContext(input,w,h,ratio=1){
    if(!needsLegacy())return null;
    const surface=input?.canvas||input;
    if(!surface)return null;
    const pw=Math.max(1,Math.round(w*ratio)),ph=Math.max(1,Math.round(h*ratio));
    if(surface.width!==pw)surface.width=pw;
    if(surface.height!==ph)surface.height=ph;
    let g=input?.canvas?input:legacyContexts.get(surface);
    if(!g){g=surface.getContext?.('2d',{alpha:true});if(g){legacyContexts.set(surface,g);legacyContextAcquisitions++}}
    if(!g||g.isContextLost?.())return null;
    g.setTransform(ratio,0,0,ratio,0,0);legacyFrames++;
    return g;
  }
  function drawBackground(g,w,h,time,stage,e){
    if(!isRecording(g))return false;
    const s=scene,key=[stage,w,h].join('/');
    if(s.backgroundKey!==key){updateBackground(s,w,h);s.backgroundKey=key}
    frame.recording.append(s.back);return true;
  }
  function drawBase(g,e){
    if(!isRecording(g)||frame.stage!==e.stage)return false;
    const s=scene,p=e.gridPoint(3.5,3.5);
    const key=[e.stage,frame.w,frame.h,p.x,p.y,e.rotation,e.scale].join('/');
    if(s.boardKey!==key){updateBoard(s,e);s.boardKey=key}
    frame.recording.append(s.board);return true;
  }
  function drawGrid(g,e){
    if(!isRecording(g)||!frame.recording.canSplit())return false;
    const s=scene,d=s.grid,p0=e.gridPoint(3.5,3.5);
    const key=[e.stage,frame.w,frame.h,p0.x,p0.y,e.rotation,e.scale].join('/');
    if(s.gridKey===key){frame.recording.append(d);return true}
    d.clear();
    for(let i=0;i<=8;i++){
      const v=i-.5,a=e.gridPoint(v,-.5),b=e.gridPoint(v,7.5),c=e.gridPoint(-.5,v),p=e.gridPoint(7.5,v);
      d.moveTo(a.x,a.y).lineTo(b.x,b.y).moveTo(c.x,c.y).lineTo(p.x,p.y);
    }
    d.stroke({color:s.style.grid,width:Math.max(.65,.92*e.scale),alpha:s.id==='core'?.34:.46});
    s.gridKey=key;frame.recording.append(d);return true;
  }
  function drawVfx(g,kind,e,data,time){
    if(!isRecording(g)||!vfx)return false;
    const node=vfx.draw(kind,e,data,time);
    if(node)frame.recording.append(node);
    return true;
  }
  // The old art transforms provide exact jet, tool and hatch anchors. The VFX itself
  // is generated entirely as GPU scene objects and particles, in that local space.
  function drawLocalVfx(g,kind,data,time){
    if(!isRecording(g)||!vfx)return false;
    const node=vfx.draw(kind,{scale:1,reduced:!!data.reduced},data,time);
    if(node){const m=g.getTransform(),r=frame.ratio;node.setFromMatrix(new globalThis.PIXI.Matrix(m.a/r,m.b/r,m.c/r,m.d/r,m.e/r,m.f/r));node.alpha=g.globalAlpha;frame.recording.append(node)}
    return true;
  }
  function drawSilhouette(g,color,draw){
    return isRecording(g)&&frame.recording.withSilhouette(color,draw);
  }
  function present(g){
    if(!isRecording(g))return false;
    const current=frame;lastStats={...current.recording.finish(),...vfx.stats()};frames++;lastStage=current.stage;frame=null;reason='';showDisplay();return true;
  }
  return Object.freeze({start,begin,present,dispose,abort:fallback,drawBackground,drawBase,drawGrid,drawVfx,drawLocalVfx,drawSilhouette,active,isRecording,needsLegacy,legacyContext,state});
})();
