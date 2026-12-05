// CORIUM v1.211: native PixiJS 2.5D battlefield renderer.
// Native WebGL presentation with a separate, lazily acquired emergency renderer. No simulation writes.
globalThis.CoriumPixi=(()=>{
  const VERSION='8.23.0',ROOT='./assets/native-renderer/';
  const styles={
    quay:{depth:54,base:0x092c40,stone:0x756a59,tint:0xf5dfc7,grid:0x4b4e44},
    quarry:{depth:104,base:0x38232e,stone:0x8d473d,tint:0xf0c5a9,grid:0x713c31},
    grove:{depth:96,base:0x153831,stone:0x645039,tint:0xd5ddad,grid:0x33492c},
    core:{depth:116,base:0x201c38,stone:0x453353,tint:0xd6c6ea,grid:0x827096}
  };
  const query=new URLSearchParams(location.search),preview=!!globalThis.CORIUM_SKILL_PREVIEW;
  let mode=query.get('renderer')==='canvas'?'disabled':'idle',reason='',app,scene,frame,frames=0,lastStage=0;
  let recoveryAttempts=0,retryAfter=0,initializingSince=0,waitingSince=0,waitingStage=null,legacyFrames=0,legacyContextAcquisitions=0;
  const legacyContexts=new WeakMap(),LOAD_LIMIT_MS=15000;
  const MAX_CONTEXT_RECOVERIES=1;
  const GRAIN_SIZES=Object.freeze([2,4,6,8]);
  let requestedGrain=2,grainRequestedAt=0,grainError='',lastGrainNotice='';
  const sources=new Map();let compositor,vfx,display,displaySize='',lastStats={nativeSprites:0,nativeByKind:{},rasterSlices:0,rasterPixels:0};
  const active=()=>Boolean(frame?.recording&&mode==='pixi');
  const isRecording=g=>active()&&frame.recording.ctx===g;
  function state(){return {mode,reason,recoveryAttempts,version:app?globalThis.PIXI?.VERSION:null,frames,lastStage,waitingStage,legacyFrames,legacyContextAcquisitions,nativeMeshes:scene?.nativeMeshes||0,coastalArt:scene?.id==='quay'?'unit-matched-coast-v1':null,carrierBaseMeshes:scene?.ramps?.length||0,surfaceRelief:!!scene?.reliefMesh,surfaceHeightRange:scene?.heightRange||0,surfaceTriangles:scene?.tiles?.triangleCount||0,exteriorHighland:!!scene?.exterior,exteriorTriangles:scene?.perimeter?.indices.length/3||0,exteriorHeight:scene?.perimeter?.peak||0,flatSiteCount:scene?.perimeter?4:0,coastalGrain:scene?.grain||0,requestedGrain,tilePixels:scene?.id==='quay'?coastalCatalog.tile.size:0,detailPixels:scene?.id==='quay'?coastalCatalog.detail.cell:0,detailPages:scene?.detailTextures?.length||0,cliffTexturePixels:scene?.textures?.[1]?.width||0,tilesetCells:scene?.tiles?.count||0,tilesetVariants:scene?.id==='quay'?64:0,detailViews:scene?.id==='quay'?32:0,detailHeading:scene?.detailHeading||0,tileBevels:scene?.tileBevels||0,microRelief:scene?.microRelief||0,groundTexturePixels:scene?.textures?.[0]?.width||0,terrainTextureBytes:scene?.textures?.reduce((sum,t)=>sum+t.width*t.height*4,0)||0,waterTexturePixels:scene?.id==='quay'?scene.sky.texture.width:0,renderResolution:app?.renderer?.resolution||0,bufferPixels:display?display.width*display.height:0,shoreVertices:scene?.perimeter?.outer.length||0,worldWater:!!scene?.waterProjected,reefCount:scene?.reefs?.length||0,directDisplay:!!display?.isConnected&&display.style.visibility==='visible',...lastStats}}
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
    release();notifyGrain();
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
      const [font]=await Promise.all([globalThis.CoriumGpuDraw.loadFont(),preview?Promise.resolve():loadCoastalCatalog()]);
      if(mode!=='loading')return;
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
      Object.assign(display.style,{position:'absolute',inset:'0',width:'100%',height:'100%',pointerEvents:'none',visibility:'hidden',imageRendering:'pixelated'});
      const input=document.getElementById('stage');
      if(!input?.parentNode)throw Error('Battlefield presentation surface unavailable');
      input.parentNode.insertBefore(display,input);
      const ownedDisplay=display;
      display.addEventListener('webglcontextlost',ev=>{ev.preventDefault();if(display===ownedDisplay&&mode==='pixi')fallback('WebGL context lost',true)},{once:true});
      compositor=globalThis.CoriumGpuDraw.create(P,app,{font});vfx=globalThis.CoriumPixiVfx.create(P);mode='pixi';
      if(preview)globalThis.dispatchEvent(new Event('corium-pixi-ready'));
    }).catch(fallback);
  }
  function source(name){
    if(!sources.has(name)){
      const im=new Image();im.decoding='async';im.onerror=()=>{im.coriumLoadFailed=true};
      im.src=ROOT+name+'.webp?v=1.211&ridge=18';sources.set(name,im);
    }
    return sources.get(name);
  }
  function grainAssets(stage,grain=2){
    if(!GRAIN_SIZES.includes(grain))throw Error('Invalid coastal grain size');
    const coastal=stage>=1&&stage<=5,suffix=coastal&&grain!==2?'-p'+grain:'';
    return {boardName:'board-'+String(stage).padStart(2,'0')+suffix,tileName:coastal?'quay-tiles'+suffix:null};
  }
  function pruneSurfaceSources(boardName,tileName,previous=null){
    const keep=new Set([boardName,tileName,previous?.boardName,previous?.tileName]);
    for(const key of sources.keys())if((key.startsWith('board-')||/^quay-tiles(?:-p[468])?$/.test(key))&&!keep.has(key))sources.delete(key);
  }
  function grainStatus(){
    const available=mode==='pixi'&&scene?.id==='quay';
    const active=available?scene.grain:0;
    return {available:!!available,active,requested:requestedGrain,pending:!!available&&active!==requestedGrain,error:grainError};
  }
  function notifyGrain(){
    const key=JSON.stringify(grainStatus());
    if(key===lastGrainNotice)return;
    lastGrainNotice=key;
    if(typeof globalThis.dispatchEvent==='function'&&typeof Event==='function')globalThis.dispatchEvent(new Event('corium-grain'));
  }
  function setCoastalGrain(value){
    if(!GRAIN_SIZES.includes(value)||!grainStatus().available)return false;
    requestedGrain=value;grainError='';grainRequestedAt=performance.now();
    notifyGrain();return true;
  }
  const ready=im=>!!im?.complete&&im.naturalWidth>0;
  function texture(im){
    const P=globalThis.PIXI,t=P.Texture.from(im,true);
    t.source.scaleMode='nearest';t.source.autoGenerateMipmaps=false;return t;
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
  // Terrain art uses the exact same affine world basis as tactical picking.
  // Never rotate a screen-space painting or perspective background under the board.
  function coastalOutline(stage,segments=12){
    const sides=[];
    for(let side=0;side<4;side++){
      const a=ring[side],b=ring[(side+1)%4],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy),points=[];
      for(let i=0;i<=segments;i++){
        if(i===0){points.push(a.slice());continue}
        if(i===segments){points.push(b.slice());continue}
        const t=i/segments,mid=Math.abs(t-.5)<.25;
        const swell=mid?0:Math.sin(Math.PI*t)*(.16+.13*Math.sin(i*2.73+side*1.8+stage*.71));
        points.push([a[0]+dx*t+dy/len*swell,a[1]+dy*t-dx/len*swell]);
      }
      sides.push(points);
    }
    return sides;
  }
  function waterLayout(e,w,h,depth,span=8){
    const o=project(e,0,0,-depth),x=project(e,1,0,-depth),y=project(e,0,1,-depth);
    const a=x.x-o.x,b=x.y-o.y,c=y.x-o.x,d=y.y-o.y,det=a*d-b*c;
    if(Math.abs(det)<1e-8)throw Error('Invalid orthographic water basis');
    const corners=[[0,0],[w,0],[w,h],[0,h]].map(([sx,sy])=>{
      const u=sx-o.x,v=sy-o.y;return {x:(d*u-c*v)/det,y:(a*v-b*u)/det};
    });
    const left=Math.floor(Math.min(...corners.map(p=>p.x))/span)*span-span;
    const right=Math.ceil(Math.max(...corners.map(p=>p.x))/span)*span+span;
    const top=Math.floor(Math.min(...corners.map(p=>p.y))/span)*span-span;
    const bottom=Math.ceil(Math.max(...corners.map(p=>p.y))/span)*span+span;
    return {a,b,c,d,left,right,top,bottom,origin:project(e,left,top,-depth),span};
  }
  // Motion is independent of cached terrain geometry.
  function waterMotion(time,width,height,reduced=false){
    if(reduced)return {x:0,y:0,foamAlpha:0};
    const t=Number.isFinite(time)?time:0,wrap=(v,n)=>((v%n)+n)%n;
    return {x:wrap((t*9+3*Math.sin(t*.65))*width/384,width),y:wrap((t*4.5+2*Math.sin(t*.48))*height/384,height),
      foamAlpha:.24+.24*(.5+.5*Math.sin(t*1.7))};
  }
  function berthRamps(id){
    // CORIUM art rule: no distinct carrier base tile, dock, landing platform
    // or ramp in ANY region. Logical base cells and boarding are unchanged.
    return [];
  }
  function fan(root,tex,points,minX,minY,width,height){
    const uvs=new Float32Array((points.length+1)*2),idx=[];
    const cx=points.reduce((a,p)=>a+p[0],0)/points.length,cy=points.reduce((a,p)=>a+p[1],0)/points.length;
    uvs.set([(cx-minX)/width,(cy-minY)/height],0);
    points.forEach(([x,y],i)=>{uvs.set([(x-minX)/width,(y-minY)/height],(i+1)*2);idx.push(0,i+1,(i+1)%points.length+1)});
    return {node:mesh(root,tex,points.length+1,uvs,new Uint32Array(idx)),points:[[cx,cy],...points]};
  }
  // Reefs are independent orthographic geometry outside all playable and docking
  // coordinates. They use the authored stone/ground materials, never a second board.
  const reefSites=[[-5.8,-4.2,.74,24],[1.1,-6.8,.55,13],[8.5,-7.7,1.05,33],[13.4,-2.4,.64,17],
    [15.8,5.8,.9,25],[11.9,12.7,1.1,32],[4.4,15.1,.54,13],[-3.8,13.8,.83,27],[-8.9,7.2,.63,19],[-11.6,1.3,1.0,28]];
  function buildReefs(P,root,ground,wall,stage){
    return reefSites.map(([x,y,r,height],n)=>{
      const group=new P.Container(),foam=new P.Graphics();group.addChild(foam);root.addChild(group);
      const points=Array.from({length:7},(_,i)=>{
        const a=i*Math.PI*2/7+.19*n,rr=r*(.72+.23*Math.sin(i*2.4+n+stage*.27));
        return [x+Math.cos(a)*rr,y+Math.sin(a)*rr];
      });
      const faces=points.map(()=>mesh(group,wall));
      const top=fan(group,ground,points,x-r,y-r,r*2,r*2);top.node.tint=0xb9b6a6;
      return {group,foam,points,faces,top,height,x,y};
    });
  }
  function updateReefs(s,e){
    const depth=s.style.depth;
    for(const r of s.reefs){
      const lower=r.points.map(([x,y])=>project(e,r.x+(x-r.x)*1.28,r.y+(y-r.y)*1.28,-depth));
      const upper=r.points.map(([x,y])=>project(e,x,y,-depth+r.height));
      r.foam.clear().poly(lower.flatMap(p=>[p.x,p.y])).stroke({color:0x2b9f9e,alpha:.72,width:Math.max(1,7*e.scale)});
      r.foam.poly(lower.flatMap(p=>[p.x,p.y])).stroke({color:0xc0eee4,alpha:.75,width:Math.max(.65,1.5*e.scale)});
      for(let i=0;i<r.faces.length;i++){
        const j=(i+1)%r.faces.length,m=r.faces[i];
        m.visible=upper[j].x<upper[i].x-.001;
        m.tint=i%2?0xd0c8b7:0x979fa8;
        setPoints(m,[upper[i],upper[j],lower[j],lower[i]]);
      }
      setPoints(r.top.node,r.top.points.map(([x,y])=>project(e,x,y,-depth+r.height)));
    }
  }
  // Purely visual micro-relief. All logical tiles remain on the same grid
  // plane. Use a dedicated integer hash, never the simulation's random stream.
  function reliefBlocked(state){
    const blocked=new Set();
    for(const [x,y] of [...(state?.mines||[]),...(state?.obstacles||[])])blocked.add(y*8+x);
    for(const key of state?.wallCells||[])blocked.add(key);
    return blocked;
  }
  function microReliefPlan(stage,blocked=new Set()){
    if(stage<1||stage>5)return [];
    const result=[];
    for(let y=1;y<=6;y++)for(let x=1;x<=6;x++){
      if(blocked.has(y*8+x))continue;
      const hash=(Math.imul(x+17,73856093)^Math.imul(y+31,19349663)^Math.imul(stage+1,83492791))>>>0;
      if(hash%3===0)continue;
      // Opposite the existing decorative sprite anchor, away from tile centre.
      const ox=((hash>>>7)&1)?-.28:.28,oy=((hash>>>11)&1)?-.27:.27;
      const type=['stone','turf','sand','grass'][(hash>>>15)%4];
      const radius=.088+((hash>>>21)%5)*.009;
      const height=type==='stone'?3.6+hash%4*.65:type==='grass'?2.2:1.9+hash%3*.55;
      result.push({x,y,u:x+ox,v:y+oy,type,radius,height,seed:hash});
    }
    return result;
  }
  function microOutline(item){
    return Array.from({length:6},(_,i)=>{
      const a=i*Math.PI/3+((item.seed>>>8)%23)*.03,r=item.radius*(.78+((item.seed>>>(i*3))&7)*.03);
      return [item.u+Math.cos(a)*r,item.v+Math.sin(a)*r];
    });
  }
  const microColors={
    stone:{top:0xc9b898,light:0xe3cfaa,mid:0x9f9284,dark:0x776e65},
    turf:{top:0x9da75c,light:0xb7bc73,mid:0x7f8c4a,dark:0x64723d},
    sand:{top:0xc5aa77,light:0xdfc18b,mid:0xb49763,dark:0x95784d},
    grass:{top:0x93a052,light:0xb4bf70,mid:0x728340,dark:0x536334}
  };
  // Use projected strips, not raised tile blocks. The north/west-facing
  // edge catches light and the opposite edge gets a narrow contact shade.
  // Every strip stays inside its own tile and underneath gameplay highlights.
  function drawMicroSurface(s,e,blocked){
    const g=s.surfaceRelief;g.clear();
    const poly=(p,color,alpha=1)=>g.poly(p.flatMap(q=>[q.x,q.y])).fill({color,alpha});
    const at=(x,y,z=0)=>{const p=e.gridPoint(x,y);return {x:p.x,y:p.y-z*e.scale}};
    const tones={quay:[0xe6d2a2,0x514b35],quarry:[0xffc39a,0x512b2b],grove:[0xc6d5a0,0x253b28],core:[0xcdb9df,0x29213c]}[s.id];
    const width=.038,inset=.025;
    for(let y=0;y<8;y++)for(let x=0;x<8;x++){
      const h=.5-inset,h2=h-width;
      const outer=[at(x-h,y-h),at(x+h,y-h),at(x+h,y+h),at(x-h,y+h)];
      const inner=[at(x-h2,y-h2),at(x+h2,y-h2),at(x+h2,y+h2),at(x-h2,y+h2)];
      const center=at(x,y);
      for(let i=0;i<4;i++){
        const j=(i+1)%4,a=outer[i],b=outer[j];
        const lit=((a.x+b.x)*.5-center.x)+((a.y+b.y)*.5-center.y)*1.4<0;
        poly([a,b,inner[j],inner[i]],lit?tones[0]:tones[1],lit?.12:.17);
      }
    }
    s.tileBevels=64;
    const items=microReliefPlan(s.stage,blocked).sort((a,b)=>at(a.u,a.v).y-at(b.u,b.v).y);
    s.microRelief=items.length;
    for(const item of items){
      const ink=microColors[item.type],base=microOutline(item);
      const ground=base.map(([x,y])=>at(x,y));
      const raised=base.map(([x,y])=>at(item.u+(x-item.u)*.72,item.v+(y-item.v)*.72,item.height));
      // The tiny contact shadow stays on the tile's plane; the sides and top
      // are projected from that same plane and never affect collision or picking.
      poly(ground.map(p=>({x:p.x+1.8*e.scale,y:p.y+1.2*e.scale})),0x393b29,.25);
      for(let i=0;i<base.length;i++){
        const j=(i+1)%base.length;
        if(ground[j].x>=ground[i].x)continue;
        const shade=ground[j].y<ground[i].y?ink.mid:ink.dark;
        poly([ground[i],ground[j],raised[j],raised[i]],shade,.94);
      }
      poly(raised,ink.top,.96);
      // Facets, not screen-space circles: a small angled cap and darker edge.
      const cap=at(item.u,item.v,item.height+.25);
      const edge=raised.reduce((n,p,i)=>p.x+p.y<raised[n].x+raised[n].y?i:n,0);
      poly([raised[edge],raised[(edge+1)%6],cap,raised[(edge+5)%6]],ink.light,.78);
      if(item.type==='grass'){
        for(let i=0;i<3;i++){
          const u=item.u+(i-1)*.036,v=item.v+(i%2)*.027,z=4.8+i*.85;
          poly([at(u-.019,v,1),at(u+.021,v,1),at(u+.039*(i-1),v-.035,z)],i===1?ink.light:ink.mid,.96);
        }
      }
    }
  }
  // Data and image pages are produced together by the deterministic offline
  // tile compiler. No Canvas or per-frame texture construction.
  let coastalCatalog=null;
  function validateCoastalCatalog(c){
    const t=c?.tile,d=c?.detail;
    if(c?.schema!==4||c?.artDirection!=='unit-matched-coast-v1'||JSON.stringify(t?.grains)!=='[2,4,6,8]'||t?.size!==192||t.padding!==4||t.columns!==8||t.variants!==4||t.width!==1600||t.height!==1600||t.boardWidth!==1766||
        !Array.isArray(t.layouts)||t.layouts.length!==5||!t.layouts.every(row=>Array.isArray(row)&&row.length===64&&row.every(n=>Number.isInteger(n)&&n>=0&&n<64))||
        d?.cell!==128||d.views!==32||d.variants!==3||d.width!==2048||d.height!==1536||d.density!==4||d.pages!==2||d.headingsPerPage!==16||
        JSON.stringify(d.anchor)!=='[64,80]'||d.kinds?.join('/')!=='stone/turf/sand/grass')throw Error('Invalid coastal game art catalog');
    for(const row of t.layouts)for(let y=0;y<8;y++)for(let x=0;x<8;x++){
      const i=y*8+x,m=row[i]>>2;
      if(x<7){const n=row[i+1]>>2;if(((m>>1)&1)!==(n&1)||((m>>2)&1)!==((n>>3)&1))throw Error('Coastal tile east seam')}
      if(y<7){const n=row[i+8]>>2;if(((m>>3)&1)!==(n&1)||((m>>2)&1)!==((n>>1)&1))throw Error('Coastal tile south seam')}
    }
    return c;
  }
  async function loadCoastalCatalog(){
    if(!coastalCatalog){
      const response=await fetch(ROOT+'quay-tileset.json?v=1.211');
      if(!response.ok)throw Error('Coastal tile catalog missing');
      coastalCatalog=validateCoastalCatalog(await response.json());
    }
    return coastalCatalog;
  }
  function tileGeometry(meta,stage,divisions=1){
    const step=meta?meta.size+2*meta.padding:0,n=divisions+1,per=n*n,points=[],uvs=[],indices=[];
    (meta?meta.layouts[stage-1]:Array.from({length:64},(_,i)=>i)).forEach((id,i)=>{
      const x=i%8,y=Math.floor(i/8),u=meta?(id%meta.columns*step+meta.padding)/meta.width:x/8,v=meta?(Math.floor(id/meta.columns)*step+meta.padding)/meta.height:y/8,
        du=meta?meta.size/meta.width:1/8,dv=meta?meta.size/meta.height:1/8,k=i*per;
      for(let j=0;j<n;j++)for(let l=0;l<n;l++){
        const a=l/divisions,b=j/divisions;
        points.push([x-.5+a,y-.5+b]);uvs.push(u+du*a,v+dv*b);
      }
      for(let j=0;j<divisions;j++)for(let l=0;l<divisions;l++){
        const p=k+j*n+l;
        // NW, NE, SW / NE, SE, SW: identical to visualSurface.height.
        indices.push(p,p+1,p+n,p+1,p+n+1,p+n);
      }
    });
    return {points,uvs:new Float32Array(uvs),indices:new Uint32Array(indices),triangleCount:indices.length/3};
  }
  function tileMesh(root,tex,meta,stage,field){
    const geo=tileGeometry(meta,stage,field?.divisions||1);
    // Orthographic overlap is resolved by elevation, not row-major order.
    const order=Array.from({length:64},(_,i)=>i).sort((a,b)=>field.tileHeight(a%8,Math.floor(a/8))-field.tileHeight(b%8,Math.floor(b/8)));
    const chunk=geo.indices.length/64,sorted=new Uint32Array(geo.indices.length);
    order.forEach((cell,i)=>sorted.set(geo.indices.subarray(cell*chunk,(cell+1)*chunk),i*chunk));
    return {...geo,indices:sorted,node:mesh(root,tex,geo.points.length,geo.uvs,sorted),count:64};
  }
  function makeReliefLighting(root,tex,tiles,field){
    // A tiny pre-baked light ramp maps the sampled slope into warm light
    // and cool shadow. One native mesh; no per-frame raster or extra tiles.
    tex.source.scaleMode='linear';
    const uvs=new Float32Array(tiles.points.length*2);
    tiles.points.forEach(([x,y],i)=>{uvs[i*2]=(.5+127*(field.light(x,y)+1))/256;uvs[i*2+1]=.5});
    return mesh(root,tex,tiles.points.length,uvs,tiles.indices.slice());
  }
  function makeTerraceWalls(root,tex,field){
    const uvs=[],indices=[];
    for(let i=0;i<field.edges.length;i++){
      const f=field.edges[i],u=(i%4)*.20,v=Math.min(.6,(f.top-f.bottom)/32),k=i*4;
      uvs.push(u,0,u+.20,0,u+.20,v,u,v);
      indices.push(k,k+1,k+2,k,k+2,k+3);
    }
    return field.edges.length?mesh(root,tex,field.edges.length*4,new Float32Array(uvs),new Uint32Array(indices)):null;
  }
  function updateTerraceWalls(s,e,field){
    if(!s.terraceWalls)return;
    const points=[];
    for(const f of field.edges){
      const h=e.plane(...f.high),l=e.plane(...f.low);
      const a=project(e,...f.a,f.top),b=project(e,...f.b,f.top);
      // Back-facing risers are not painted on top of the nearer plateau.
      if(l.y<=h.y)points.push(a,a,a,a);
      else points.push(a,b,project(e,...f.b,f.bottom),project(e,...f.a,f.bottom));
    }
    setPoints(s.terraceWalls,points);
  }
  function makeExterior(root,ground,wall,ridge,light,perimeter){
    const {points,indices,outer,segments}=perimeter,uv=[],ruv=[],luv=[];
    for(const p of points){
      uv.push(...TerrainRelief.groundUV(perimeter.stage,p.x,p.y,true));
      ruv.push(p.t,p.r);luv.push((.5+127*(p.light+1))/256,.5);
    }
    const faceUV=[],faceIndices=[];
    for(let i=0;i<outer.length;i++){
      const t=(i%segments)/segments,t1=t+1/segments,k=i*4;
      faceUV.push(t,0,t1,0,t1,1,t,1);
      faceIndices.push(k,k+1,k+2,k,k+2,k+3);
    }
    // One wall mesh, one continuous exterior surface, authored rock material
    // and a slope-light layer. No extra gameplay cells or carrier tiles.
    const cliffs=mesh(root,wall,outer.length*4,new Float32Array(faceUV),new Uint32Array(faceIndices));
    const groundNode=mesh(root,ground,points.length,new Float32Array(uv),new Uint32Array(indices));
    const ridgeNode=mesh(root,ridge,points.length,new Float32Array(ruv),new Uint32Array(indices));
    const shadeNode=mesh(root,light,points.length,new Float32Array(luv),new Uint32Array(indices));
    return {cliffs,groundNode,ridgeNode,shadeNode};
  }
  function updateExterior(s,e){
    const f=s.perimeter,n=f.outer.length,top=f.outer.map(v=>project(e,v.x,v.y,v.z));
    const bottom=f.rings[3].map(v=>project(e,v.x,v.y,v.z)),faces=[];
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      // Hidden outward faces collapse; keep stable GPU allocations.
      if(top[j].x>=top[i].x)faces.push(top[i],top[i],top[i],top[i]);
      else faces.push(top[i],top[j],bottom[j],bottom[i]);
    }
    setPoints(s.exterior.cliffs,faces);
    const points=f.points.map(v=>project(e,v.x,v.y,v.z));
    for(const node of [s.exterior.groundNode,s.exterior.ridgeNode,s.exterior.shadeNode])setPoints(node,points);
  }
  function detailHeading(rotation,views=32){return ((Math.round(rotation*views/4)%views)+views)%views}
  function detailFrame(item,meta,heading){
    return {page:Math.floor(heading/meta.headingsPerPage),x:(heading%meta.headingsPerPage)*meta.cell,y:(meta.kinds.indexOf(item.type)*meta.variants+item.seed%meta.variants)*meta.cell};
  }
  function drawCoastalSprites(s,e,blocked){
    const P=globalThis.PIXI,meta=coastalCatalog.detail,heading=detailHeading(e.rotation,meta.views);
    const items=microReliefPlan(s.stage,blocked).sort((a,b)=>e.gridPoint(a.u,a.v).y-e.gridPoint(b.u,b.v).y);
    s.detailRoot.removeChildren();
    for(let i=0;i<items.length;i++){
      const item=items[i],f=detailFrame(item,meta,heading),key=f.page+'/'+f.x+'/'+f.y;
      if(!s.detailFrames.has(key))s.detailFrames.set(key,new P.Texture({source:s.detailTextures[f.page].source,frame:new P.Rectangle(f.x,f.y,meta.cell,meta.cell)}));
      const texture=s.detailFrames.get(key);
      const node=s.detailPool[i]||(s.detailPool[i]=new P.Sprite(texture));
      node.texture=texture;
      node.anchor.set(meta.anchor[0]/meta.cell,meta.anchor[1]/meta.cell);
      const p=e.gridPoint(item.u,item.v);
      node.position.set(p.x,p.y);node.scale.set(e.scale/meta.density*(item.type==='turf'?1.12:item.type==='grass'?1.08:1.04));
      s.detailRoot.addChild(node);
    }
    s.microRelief=items.length;s.tileBevels=0;s.detailHeading=heading;
  }
  function releaseScene(){
    if(!scene)return;
    for(const node of scene.detailPool||[]){node.removeFromParent();node.destroy()}
    for(const t of scene.detailFrames?.values()||[])t.destroy(false);
    for(const root of [scene.back,scene.board,scene.grid])root.destroy({children:true});
    for(const t of scene.textures)t.destroy(true);
    scene=null;
  }
  function build(stage){
    const P=globalThis.PIXI,id=sectorFor(stage).terrain,k=DistrictArt.kit(stage);
    const grain=id==='quay'?requestedGrain:0,current=scene?.stage===stage?scene:null,field=TerrainRelief.visualSurface(stage),perimeter=TerrainRelief.perimeter(stage);
    if(current&&current.grain===grain)return current;
    const {boardName,tileName}=grainAssets(stage,grain||2);
    pruneSurfaceSources(boardName,tileName,scene);
    const boardImage=source(boardName),
      wallImage=source(id+'-wall'),dockImage=source(id+'-dock'),
      skyImage=source(id==='quay'?'quay-sky':id+'-floor');
    const coastalImages=id==='quay'?[source(tileName),source('quay-detail'),source('quay-detail-b')]:[];
    const lightImage=source(id+'-relief-light'),ridgeImage=source(id+'-ridge');
    const pendingImages=[boardImage,wallImage,dockImage,skyImage,k.edge,k.objects,k.floor,...coastalImages,lightImage,ridgeImage];
    if(!pendingImages.every(ready)){
      // A comparison selection never blanks the current match. Only replace
      // the scene when both the new atlas and its matching rim are decoded.
      if(current&&current.id==='quay'){
        if(pendingImages.some(im=>im?.coriumLoadFailed)||performance.now()-grainRequestedAt>LOAD_LIMIT_MS){
          requestedGrain=current.grain;grainError='새 타일을 불러오지 못했습니다';
          pruneSurfaceSources(current.boardName,current.tileName);
        }
        return current;
      }
      return null;
    }
    if(id==='quay'&&(!coastalCatalog||boardImage.naturalWidth!==coastalCatalog.tile.boardWidth||boardImage.naturalHeight!==coastalCatalog.tile.boardWidth||coastalImages[0].naturalWidth!==coastalCatalog.tile.width||coastalImages[0].naturalHeight!==coastalCatalog.tile.height||coastalImages.slice(1).some(im=>im.naturalWidth!==coastalCatalog.detail.width||im.naturalHeight!==coastalCatalog.detail.height)||wallImage.naturalWidth!==1024||wallImage.naturalHeight!==256||skyImage.naturalWidth!==768||skyImage.naturalHeight!==768))throw Error('Coastal atlas dimensions');
    releaseScene();
    pruneSurfaceSources(boardName,tileName);
    const back=new P.Container(),board=new P.Container(),textures=[],style=styles[id];
    const tex=im=>{const t=texture(im);textures.push(t);return t};
    const ground=tex(boardImage),wall=tex(wallImage),dock=tex(dockImage),far=tex(skyImage);
    const light=tex(lightImage),ridge=tex(ridgeImage);light.source.scaleMode='linear';
    const fill=new P.Graphics();back.addChild(fill);
    const sky=id==='quay'?new P.TilingSprite({texture:far,width:1,height:1}):new P.Sprite(far);
    back.addChild(sky);const atmosphere=new P.Graphics();back.addChild(atmosphere);
    const reefRoot=new P.Container();back.addChild(reefRoot);
    const reefs=id==='quay'?buildReefs(P,reefRoot,ground,wall,stage):[];
    const contact=new P.Graphics();board.addChild(contact);
    const shoreWave=new P.Graphics();board.addChild(shoreWave);
    const exterior=makeExterior(board,ground,wall,ridge,light,perimeter);
    const shore=id==='quay'?perimeter.outer:null;
    const tiles=tileMesh(board,shore?tex(coastalImages[0]):ground,shore?coastalCatalog.tile:null,stage,field);
    const reliefMesh=makeReliefLighting(board,light,tiles,field);
    const terraceWalls=makeTerraceWalls(board,wall,field);
    const detailTextures=shore?coastalImages.slice(1).map(tex):[];
    const surfaceRelief=new P.Graphics();board.addChild(surfaceRelief);
    const detailRoot=new P.Container();board.addChild(detailRoot);
    const lip=new P.Graphics();board.addChild(lip);
    const rampUnderlay=new P.Graphics();board.addChild(rampUnderlay);
    const ramps=[];
    for(let side=0;side<4;side++)for(const span of berthRamps(id))ramps.push({side,span,m:mesh(board,dock)});
    const rampTrim=new P.Graphics();board.addChild(rampTrim);
    const marks=new P.Graphics();board.addChild(marks);
    const grid=new P.Graphics();
    scene={stage,id,grain,boardName,tileName,style,back,board,fill,sky,atmosphere,contact,shoreWave,perimeter,exterior,shore,tiles,reliefMesh,terraceWalls,heightRange:field.terraceRange,detailTextures,detailRoot,detailPool:[],detailFrames:new Map(),surfaceRelief,tileBevels:0,microRelief:0,lip,ramps,rampUnderlay,rampTrim,marks,grid,textures,reefs,waterProjected:false,
      nativeMeshes:6+(terraceWalls?1:0)+ramps.length+reefs.reduce((n,r)=>n+r.faces.length+1,0),backgroundKey:null,boardKey:null,gridKey:null};
    return scene;
  }
  function updateBackground(s,w,h,e){
    s.fill.clear().rect(0,0,w,h).fill(s.style.base);
    if(s.id==='quay'){
      const q=waterLayout(e,w,h,s.style.depth),px=s.sky.texture.width/q.span,py=s.sky.texture.height/q.span;
      s.sky.width=(q.right-q.left)*px;s.sky.height=(q.bottom-q.top)*py;
      s.sky.tileScale.set(1);
      s.sky.setFromMatrix(new globalThis.PIXI.Matrix(q.a/px,q.b/px,q.c/py,q.d/py,q.origin.x,q.origin.y));
      s.waterProjected=true;updateReefs(s,e);
    }else{
      const n=s.sky.texture.width,m=s.sky.texture.height,fit=Math.max(w/n,h/m)*1.06;
      s.sky.scale.set(fit);s.sky.position.set((w-n*fit)/2,(h-m*fit)/2);
    }
    s.atmosphere.clear().rect(0,0,w,h).fill({color:s.style.base,alpha:s.id==='quay'?.06:.38});
  }
  function updateBoard(s,e,blocked){
    const f=s.perimeter,depth=f.depth,foot=f.rings[3].map(v=>project(e,v.x,v.y,v.z));
    s.contact.clear();s.shoreWave.clear();
    const shadow=foot.flatMap(p=>[p.x+5*e.scale,p.y+4*e.scale]);
    s.contact.poly(shadow).fill({color:0x101523,alpha:s.id==='quay'?.42:.25});
    if(s.id==='quay'){
      const xy=foot.flatMap(p=>[p.x,p.y]);
      for(const [color,width,alpha] of [[0x1a6773,20,.33],[0x408c8f,10,.38],[0x82b2ae,4,.40],[0xc3d5ca,1.6,.49]])
        s.contact.poly(xy).stroke({color,alpha,width:Math.max(.65,width*e.scale)});
      const outer=f.rings[3].map(v=>project(e,3.5+(v.x-3.5)*1.04,3.5+(v.y-3.5)*1.04,-depth));
      s.shoreWave.poly(outer.flatMap(p=>[p.x,p.y])).stroke({color:0xb5d2cb,width:Math.max(.7,1.7*e.scale),alpha:.66});
    }
    updateExterior(s,e);
    const field=TerrainRelief.visualSurface(s.stage),per=(field.divisions+1)**2;
    const points=s.tiles.points.map(([x,y],i)=>{
      const cell=Math.floor(i/per);return project(e,x,y,field.tileHeight(cell%8,Math.floor(cell/8)));
    });
    setPoints(s.tiles.node,points);setPoints(s.reliefMesh,points);
    updateTerraceWalls(s,e,field);
    if(s.id==='quay')drawCoastalSprites(s,e,blocked);
    const rim=f.outer.map(v=>project(e,v.x,v.y,v.z));
    s.lip.clear().poly(rim.flatMap(p=>[p.x,p.y])).stroke({color:s.style.stone,width:Math.max(.6,.9*e.scale),alpha:.55});
    // This is the ONLY tactical boundary. Nothing in the exterior receives
    // grid lines, interaction markers, spawn coordinates or movement cells.
    const corners=[[-.5,-.5],[7.5,-.5],[7.5,7.5],[-.5,7.5]];
    s.marks.clear().poly(corners.flatMap(([x,y])=>{const p=e.gridPoint(x,y);return [p.x,p.y]}))
      .stroke({color:s.style.grid,alpha:.82,width:Math.max(.8,1.4*e.scale)});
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
    const s=scene,p=e.plane(0,0),key=s.id==='quay'?[stage,w,h,p.x,p.y,e.rotation,e.scale].join('/'):[stage,w,h].join('/');
    if(s.backgroundKey!==key){updateBackground(s,w,h,e);s.backgroundKey=key}
    if(s.id==='quay'){
      const motion=waterMotion(time,s.sky.texture.width,s.sky.texture.height,e.reduced);
      s.sky.tilePosition.set(motion.x,motion.y);
      s.shoreWave.alpha=motion.foamAlpha;
    }
    frame.recording.append(s.back);return true;
  }
  function drawBase(g,e){
    if(!isRecording(g)||frame.stage!==e.stage)return false;
    const s=scene,p=e.gridPoint(3.5,3.5),blocked=s.id==='quay'?reliefBlocked(e.state):new Set();
    const key=[e.stage,frame.w,frame.h,p.x,p.y,e.rotation,e.scale,[...blocked].sort((a,b)=>a-b).join(',')].join('/');
    if(s.boardKey!==key){updateBoard(s,e,blocked);s.boardKey=key}
    frame.recording.append(s.board);return true;
  }
  function drawGrid(g,e){
    if(!isRecording(g)||!frame.recording.canSplit())return false;
    const s=scene,d=s.grid,p0=e.gridPoint(3.5,3.5);
    const key=[e.stage,frame.w,frame.h,p0.x,p0.y,e.rotation,e.scale].join('/');
    if(s.gridKey===key){frame.recording.append(d);return true}
    d.clear();
    for(let y=0;y<8;y++)for(let x=0;x<8;x++){
      const points=e.tileOutline(x,y);
      points.forEach((p,j)=>j?d.lineTo(p.x,p.y):d.moveTo(p.x,p.y));
      d.lineTo(points[0].x,points[0].y);
    }
    d.stroke({color:s.style.grid,width:Math.max(.65,.92*e.scale),alpha:s.id==='core'?.34:s.id==='quay'?.45:.46});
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
    const current=frame;lastStats={...current.recording.finish(),...vfx.stats()};frames++;lastStage=current.stage;frame=null;reason='';showDisplay();notifyGrain();return true;
  }
  return Object.freeze({start,begin,present,dispose,abort:fallback,drawBackground,drawBase,drawGrid,drawVfx,drawLocalVfx,drawSilhouette,active,isRecording,needsLegacy,legacyContext,state,grainStatus,setCoastalGrain,artGeometry:Object.freeze({coastalOutline,waterLayout,waterMotion,berthRamps,microReliefPlan,microOutline,reliefBlocked,validateCoastalCatalog,detailHeading,detailFrame,grainAssets,tileGeometry})});
})();
