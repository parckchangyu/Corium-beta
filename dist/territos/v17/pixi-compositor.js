// Ordered native PixiJS sprites and a bounded Canvas compatibility queue.
// Simulation is never accessed here. The caller supplies the projection and painter order.
globalThis.CoriumGpuDraw=(()=>{
  const MAX_SLICES=32,MAX_SPRITES=2400,MAX_SOURCES=64,MAX_FRAMES=2400,MAX_TEXTURE_BYTES=96*1024*1024,MAX_VECTOR_GROUPS=256,MAX_PRIMITIVES=4096;
  const merge=(a,b)=>!a?b:!b?a:[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])];
  const expand=(b,n)=>b&&[b[0]-n,b[1]-n,b[2]+n,b[3]+n];
  const valid=b=>b&&b.every(Number.isFinite);
  function rect(m,x,y,w,h){
    const p=[[x,y],[x+w,y],[x+w,y+h],[x,y+h]].map(([u,v])=>[m.a*u+m.c*v+m.e,m.b*u+m.d*v+m.f]);
    return [Math.min(...p.map(v=>v[0])),Math.min(...p.map(v=>v[1])),Math.max(...p.map(v=>v[0])),Math.max(...p.map(v=>v[1]))];
  }
  function project(m,x,y){return [m.a*x+m.c*y+m.e,m.b*x+m.d*y+m.f]}
  function quad(m,x,y,w,h){return [[x,y],[x+w,y],[x+w,y+h],[x,y+h]].map(([u,v])=>project(m,u,v))}
  function solidColor(value){
    if(typeof value!=='string')return null;
    let s=value.trim().toLowerCase();
    if(s==='transparent')return {color:0,alpha:0};
    if(s==='black')return {color:0,alpha:1};
    if(s==='white')return {color:0xffffff,alpha:1};
    if(/^#[0-9a-f]{3,8}$/.test(s)){
      s=s.slice(1);if(s.length===3||s.length===4)s=[...s].map(c=>c+c).join('');
      if(s.length!==6&&s.length!==8)return null;
      return {color:parseInt(s.slice(0,6),16),alpha:s.length===8?parseInt(s.slice(6),16)/255:1};
    }
    const m=/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)$/.exec(s);
    if(!m)return null;
    const [r,g,b]=m.slice(1,4).map(n=>Math.max(0,Math.min(255,Math.round(Number(n)))));
    return {color:r*65536+g*256+b,alpha:m[4]===undefined?1:Math.max(0,Math.min(1,Number(m[4])))};
  }
  function convex(points){
    if(!points||points.length<3||points.length>64||points.some(p=>!p.every(Number.isFinite)))return false;
    let sign=0;
    for(let i=0;i<points.length;i++){
      const a=points[i],b=points[(i+1)%points.length],c=points[(i+2)%points.length];
      const z=(b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]);
      if(Math.abs(z)<1e-7)continue;
      if(sign&&Math.sign(z)!==sign)return false;sign=Math.sign(z);
    }
    if(!sign)return false;
    // A convex winding must also turn exactly once; reject stars/self intersections.
    let turn=0;
    for(let i=0;i<points.length;i++){
      const a=points[i],b=points[(i+1)%points.length],c=points[(i+2)%points.length];
      const ux=b[0]-a[0],uy=b[1]-a[1],vx=c[0]-b[0],vy=c[1]-b[1];
      if(Math.hypot(ux,uy)<1e-7||Math.hypot(vx,vy)<1e-7)return false;
      turn+=Math.atan2(ux*vy-uy*vx,ux*vx+uy*vy);
    }
    return Math.abs(Math.abs(turn)-Math.PI*2)<.001;
  }
  // Uniform transforms allow Canvas stroke widths to be preserved exactly.
  // Nonuniform scaling, dashed and curved paths remain on the compatibility path.
  function uniformScale(m){
    const a=Math.hypot(m.a,m.b),b=Math.hypot(m.c,m.d);
    if(a<1e-8||Math.abs(a-b)>1e-5*Math.max(a,b)||Math.abs(m.a*m.c+m.b*m.d)>1e-5*a*b)return 0;
    return a;
  }
  function arcPoints(m,x,y,rx,ry,rotation,a,b,ccw=false){
    if(![x,y,rx,ry,rotation,a,b].every(Number.isFinite)||rx<0||ry<0)return null;
    const tau=2*Math.PI,delta=b-a;
    let span=ccw?-(((-delta%tau)+tau)%tau):((delta%tau)+tau)%tau;
    if((ccw&&-delta>=tau)||(!ccw&&delta>=tau))span=ccw?-tau:tau;
    const n=Math.max(1,Math.min(64,Math.ceil(Math.abs(span)*10))),co=Math.cos(rotation),sn=Math.sin(rotation),points=[];
    for(let i=0;i<=n;i++){const t=a+span*i/n,u=rx*Math.cos(t),v=ry*Math.sin(t);points.push(project(m,x+co*u-sn*v,y+sn*u+co*v))}
    return points;
  }
  // Sample simple Bezier paths in device space; complex paths still use Canvas.
  function curvePoints(start,controls,end){
    if(!start||!end||![start,...controls,end].every(p=>p.length===2&&p.every(Number.isFinite)))return null;
    const points=[start,...controls,end],length=points.slice(1).reduce((n,p,i)=>n+Math.hypot(p[0]-points[i][0],p[1]-points[i][1]),0);
    const steps=Math.max(8,Math.min(48,Math.ceil(length/4))),out=[];
    if(controls.length!==1&&controls.length!==2)return null;
    for(let i=1;i<=steps;i++){
      const t=i/steps,u=1-t;
      const weights=controls.length===1?[u*u,2*u*t,t*t]:[u*u*u,3*u*u*t,3*u*t*t,t*t*t];
      let x=0,y=0;for(let j=0;j<weights.length;j++){x+=points[j][0]*weights[j];y+=points[j][1]*weights[j]}
      out.push([x,y]);
    }
    return out;
  }
  function imageSize(im){return [im.naturalWidth||im.videoWidth||im.width||0,im.naturalHeight||im.videoHeight||im.height||0]}
  function imageArgs(im,args){
    const [w,h]=imageSize(im);if(!w||!h)return null;
    if(args.length===2)return [0,0,w,h,args[0],args[1],w,h];
    if(args.length===4)return [0,0,w,h,...args];
    if(args.length===8)return args.slice();
    return null;
  }
  function kind(im){
    if(im.coriumSpriteCells)return 'prop';
    if(im.coriumSpriteKind)return im.coriumSpriteKind;
    const src=im.currentSrc||im.src||'';
    if(/-crew-\d+\.webp/.test(src))return 'trooper';
    if(/(?:-hulls|berths)\.webp/.test(src))return 'carrier';
    if(/\/figures\/(?:[UBA](?:-rig)?)\.webp/.test(src))return 'elite';
    if(/\/vfx\//.test(src))return 'vfx';
    return 'image';
  }
  function isStable(im){return !!im&&(im.tagName==='IMG'&&im.complete&&im.naturalWidth>0||im.coriumSpriteCells||im.coriumStaticSprite)}
  function create(P,app){
    const sources=new Map(),spritePool=[],rasterPool=[],vectorPool=[];
    const POOL_IDLE_FRAMES=180;let lastSpritePeak=0,lastRasterPeak=0,lastVectorPeak=0;
    let clock=0,textureBytes=0,textureFrames=0;
    const maxTexture=app.renderer.gl?.getParameter(app.renderer.gl.MAX_TEXTURE_SIZE)||4096;
    function releaseRaster(slot){slot.sprite.destroy();slot.texture.destroy(true);slot.canvas.width=0;slot.canvas.height=0}
    function trimPool(pool,keep,release){while(pool.length>keep){const item=pool.pop();if(item)release(item)}}
    function trimPools(){
      if(clock%POOL_IDLE_FRAMES!==0)return;
      trimPool(spritePool,lastSpritePeak,n=>n.destroy());
      trimPool(rasterPool,lastRasterPeak,releaseRaster);
      trimPool(vectorPool,lastVectorPeak,n=>n.destroy());
      lastSpritePeak=lastRasterPeak=lastVectorPeak=0;
    }
    function clearRect(g,b){g.save();g.setTransform(1,0,0,1,0,0);g.clearRect(b[0],b[1],b[2]-b[0],b[3]-b[1]);g.restore()}
    function dropSource(im,row){
      for(const t of row.frames.values())t.destroy(false);row.base.destroy(true);
      textureBytes-=row.bytes;textureFrames-=row.frames.size;sources.delete(im);
    }
    function room(bytes,frames,slots){
      const fits=()=>textureBytes+bytes<=MAX_TEXTURE_BYTES&&textureFrames+frames<=MAX_FRAMES&&sources.size+slots<=MAX_SOURCES;
      if(fits())return true;
      const old=[...sources].filter(([,r])=>r.last!==clock).sort((a,b)=>a[1].last-b[1].last);
      for(const [im,row] of old){dropSource(im,row);if(fits())return true}
      return fits();
    }
    function trim(){for(const [im,row] of sources)if(row.last<clock-600)dropSource(im,row)}
    function texture(im,a){
      const [sx,sy,sw,sh]=a,[iw,ih]=imageSize(im);
      let row=sources.get(im);
      if(!row){
        const bytes=iw*ih*4;if(!room(bytes,0,1))return null;
        const base=P.Texture.from(im,true);base.source.scaleMode='nearest';
        row={base,frames:new Map(),last:clock,bytes};sources.set(im,row);textureBytes+=bytes;
      }
      row.last=clock;
      if(sx===0&&sy===0&&sw===iw&&sh===ih)return row.base;
      const k=[sx,sy,sw,sh].join('/');
      if(!row.frames.has(k)){
        if(!room(0,1,0))return null;
        row.frames.set(k,new P.Texture({source:row.base.source,frame:new P.Rectangle(sx,sy,sw,sh)}));textureFrames++;
      }
      return row.frames.get(k);
    }
    function begin(g,w,h){
      clock++;app.stage.removeChildren();trim();trimPools();
      const W=g.canvas.width,H=g.canvas.height,dpr=g.getTransform().a||1,full=[0,0,W,H];
      let dirty=null,path=null,simple=null,pathClosed=false,strokePaths=[],strokeCurrent=null,clip=0,stack=[],spriteCursor=0,rasterCursor=0,rasterPixels=0,vectorCursor=0,nativePrimitives=0,batch=null,closed=false;
      const nativeByKind={},methods=new Map();
      const pixelLimit=W*H*3;
      g.save();clearRect(g,full);
      const mark=(b,margin=3)=>{
        if(g.globalAlpha===0)return;
        if(g.globalCompositeOperation!=='source-over')throw Error('Unsupported destination blend in GPU migration');
        if(!valid(b)||g.shadowBlur||g.shadowOffsetX||g.shadowOffsetY||g.filter&&g.filter!=='none'&&!/^brightness\(/.test(g.filter))b=full;
        batch=null;dirty=merge(dirty,expand(b,margin));
      };
      const markRect=(x,y,w,h,margin=3)=>mark(rect(g.getTransform(),x,y,w,h),margin);
      const addPath=(x,y,w=0,h=0)=>{path=merge(path,rect(g.getTransform(),x,y,w,h))};
      const strokeMargin=()=>{const m=g.getTransform();return 4+g.lineWidth*Math.max(Math.hypot(m.a,m.b),Math.hypot(m.c,m.d))*Math.max(1,g.miterLimit||1)};
      function clippedBounds(){
        if(!dirty)return null;
        const b=[Math.max(0,Math.floor(dirty[0])),Math.max(0,Math.floor(dirty[1])),Math.min(W,Math.ceil(dirty[2])),Math.min(H,Math.ceil(dirty[3]))];
        return b[2]>b[0]&&b[3]>b[1]?b:null;
      }
      function canSplit(){
        const b=clippedBounds();if(!b)return true;
        return clip===0&&rasterCursor<MAX_SLICES-4&&rasterPixels+(b[2]-b[0])*(b[3]-b[1])<=pixelLimit;
      }
      function flush(){
        const b=clippedBounds();dirty=null;if(!b)return;
        if(clip)throw Error('Unbalanced clip at presentation layer boundary');batch=null;
        const x=b[0],y=b[1],width=b[2]-x,height=b[3]-y;
        const rw=Math.ceil(width/32)*32,rh=Math.ceil(height/32)*32;
        if(rasterCursor>=MAX_SLICES||rw>maxTexture||rh>maxTexture)throw Error('Compatibility raster budget exceeded');
        let slot=rasterPool[rasterCursor];
        if(!slot||slot.canvas.width<rw||slot.canvas.height<rh||slot.canvas.width*slot.canvas.height>rw*rh*4){
          if(slot)releaseRaster(slot);
          const c=document.createElement('canvas');c.width=rw;c.height=rh;
          const t=P.Texture.from(c,true);t.source.scaleMode='nearest';
          slot={canvas:c,texture:t,sprite:new P.Sprite(t)};rasterPool[rasterCursor]=slot;
        }
        rasterCursor++;
        const ctx=slot.canvas.getContext('2d');ctx.clearRect(0,0,slot.canvas.width,slot.canvas.height);
        ctx.imageSmoothingEnabled=false;ctx.drawImage(g.canvas,x,y,width,height,0,0,width,height);
        slot.texture.source.update();slot.sprite.position.set(x/dpr,y/dpr);slot.sprite.scale.set(1/dpr);
        slot.sprite.alpha=1;app.stage.addChild(slot.sprite);
        rasterPixels+=width*height;clearRect(g,b);
      }
      function nativePolygon(points){
        if(!convex(points)||clip||g.globalCompositeOperation!=='source-over'||g.filter&&g.filter!=='none'||g.shadowBlur||g.shadowOffsetX||g.shadowOffsetY||nativePrimitives>=MAX_PRIMITIVES||(!batch&&vectorCursor>=MAX_VECTOR_GROUPS)||!canSplit())return false;
        const paint=solidColor(g.fillStyle);if(!paint)return false;
        const alpha=paint.alpha*g.globalAlpha;if(alpha===0)return true;
        flush();
        if(!batch){
          batch=vectorPool[vectorCursor]||(vectorPool[vectorCursor]=new P.Graphics());
          vectorCursor++;batch.clear();app.stage.addChild(batch);
        }
        batch.poly(points.flatMap(p=>[p[0]/dpr,p[1]/dpr])).fill({color:paint.color,alpha});
        nativePrimitives++;return true;
      }
      function strokePoint(point,move=false){
        if(!strokePaths)return;
        if(move||!strokeCurrent){strokeCurrent={points:[point],closed:false};strokePaths.push(strokeCurrent)}
        else if(strokeCurrent.closed){strokeCurrent={points:[strokeCurrent.points[0],point],closed:false};strokePaths.push(strokeCurrent)}
        else strokeCurrent.points.push(point);
      }
      function strokeArc(x,y,rx,ry,rotation,a,b,ccw){
        if(!strokePaths)return;
        const q=arcPoints(g.getTransform(),x,y,rx,ry,rotation,a,b,ccw);if(!q){strokePaths=null;return}
        for(const p of q)strokePoint(p);
      }
      function nativeStroke(paths){
        if(!paths||!paths.length||clip||g.globalCompositeOperation!=='source-over'||g.filter&&g.filter!=='none'||g.shadowBlur||g.shadowOffsetX||g.shadowOffsetY||nativePrimitives>=MAX_PRIMITIVES||(!batch&&vectorCursor>=MAX_VECTOR_GROUPS)||!canSplit()||g.getLineDash().some(x=>x>0))return false;
        const paint=solidColor(g.strokeStyle),scale=uniformScale(g.getTransform());
        if(!paint||!scale||paths.some(p=>p.points.length>96||p.points.some(q=>!q.every(Number.isFinite))))return false;
        const alpha=paint.alpha*g.globalAlpha;if(!alpha)return true;
        const drawable=paths.filter(p=>p.points.length>=2);if(!drawable.length)return false;
        flush();
        if(!batch){batch=vectorPool[vectorCursor]||(vectorPool[vectorCursor]=new P.Graphics());vectorCursor++;batch.clear();app.stage.addChild(batch)}
        for(const path of drawable){const a=path.points;batch.moveTo(a[0][0]/dpr,a[0][1]/dpr);for(let i=1;i<a.length;i++)batch.lineTo(a[i][0]/dpr,a[i][1]/dpr);if(path.closed)batch.closePath()}
        batch.stroke({color:paint.color,alpha,width:scale*g.lineWidth/dpr,cap:g.lineCap,join:g.lineJoin,miterLimit:g.miterLimit,alignment:.5});
        nativePrimitives++;return true;
      }
      function pathPoint(x,y,move){
        if(!simple)return;
        if(pathClosed||move&&simple.length){simple=null;return}
        simple.push(project(g.getTransform(),x,y));
      }
      function ellipsePath(x,y,rx,ry,rotation,a,b,ccw){
        if(!simple||simple.length||Math.abs(b-a)<Math.PI*2-1e-6){simple=null;return}
        const m=g.getTransform(),c=Math.cos(rotation),s=Math.sin(rotation),dir=ccw?-1:1;
        for(let i=0;i<32;i++){
          const t=a+dir*Math.PI*2*i/32,u=rx*Math.cos(t),v=ry*Math.sin(t);
          simple.push(project(m,x+c*u-s*v,y+s*u+c*v));
        }
        pathClosed=true;
      }
      function nativeImage(im,args){
        if(!isStable(im)||clip||g.globalCompositeOperation!=='source-over'||g.filter&&g.filter!=='none'||g.shadowBlur||g.shadowOffsetX||g.shadowOffsetY||spriteCursor>=MAX_SPRITES||!canSplit())return false;
        const a=imageArgs(im,args);if(!a||!a.every(Number.isFinite))return false;
        const [sx,sy,sw,sh,x,y,w,h]=a,[iw,ih]=imageSize(im);
        if(sx<0||sy<0||sw<=0||sh<=0||w<=0||h<=0||sx+sw>iw||sy+sh>ih||iw>maxTexture||ih>maxTexture)return false;
        if(g.globalAlpha===0)return true;
        const m=g.getTransform(),s=texture(im,a);if(!s)return false;
        flush();batch=null;
        let node=spritePool[spriteCursor];if(!node){node=new P.Sprite(s);spritePool[spriteCursor]=node}
        spriteCursor++;node.texture=s;node.anchor.set(0);node.alpha=g.globalAlpha;
        node.setFromMatrix(new P.Matrix(m.a*w/sw/dpr,m.b*w/sw/dpr,m.c*h/sh/dpr,m.d*h/sh/dpr,(m.a*x+m.c*y+m.e)/dpr,(m.b*x+m.d*y+m.f)/dpr));
        app.stage.addChild(node);
        const type=kind(im);nativeByKind[type]=(nativeByKind[type]||0)+1;
        return true;
      }
      const proxy=new Proxy(g,{
        get(target,key){
          const value=Reflect.get(target,key,target);if(typeof value!=='function')return value;
          if(methods.has(key))return methods.get(key);
          const method=(...a)=>{
            switch(key){
              case 'save':stack.push(clip);break;
              case 'restore':if(stack.length)clip=stack.pop();else throw Error('Unbalanced Canvas restore');break;
              case 'clip':clip++;break;

              case 'beginPath':path=null;simple=[];pathClosed=false;strokePaths=[];strokeCurrent=null;break;
              case 'moveTo':case 'lineTo':pathPoint(a[0],a[1],key==='moveTo');strokePoint(project(g.getTransform(),a[0],a[1]),key==='moveTo');addPath(a[0],a[1]);break;
              case 'closePath':pathClosed=true;if(strokeCurrent)strokeCurrent.closed=true;break;
              case 'rect':{const q=quad(g.getTransform(),...a.slice(0,4));if(simple&&!simple.length){simple=q;pathClosed=true}else simple=null;if(strokePaths){strokeCurrent={points:q,closed:true};strokePaths.push(strokeCurrent)}addPath(a[0],a[1],a[2],a[3]);break}
              case 'roundRect':simple=null;strokePaths=null;addPath(a[0],a[1],a[2],a[3]);break;
              case 'arc':ellipsePath(a[0],a[1],a[2],a[2],0,a[3],a[4],a[5]);strokeArc(a[0],a[1],a[2],a[2],0,a[3],a[4],a[5]);addPath(a[0]-a[2],a[1]-a[2],a[2]*2,a[2]*2);break;
              case 'ellipse':{ellipsePath(...a);strokeArc(...a);const r=Math.max(Math.abs(a[2]),Math.abs(a[3]));addPath(a[0]-r,a[1]-r,2*r,2*r);break}
              case 'arcTo':simple=null;strokePaths=null;path=full;break;
              case 'quadraticCurveTo':case 'bezierCurveTo':{
                simple=null;const m=g.getTransform(),q=[];
                for(let i=0;i<a.length;i+=2){addPath(a[i],a[i+1]);q.push(project(m,a[i],a[i+1]))}
                const start=strokeCurrent?.closed?strokeCurrent.points[0]:strokeCurrent?.points.at(-1);
                const samples=curvePoints(start,q.slice(0,-1),q.at(-1));
                if(!samples)strokePaths=null;else for(const p of samples)strokePoint(p);
                break;
              }
              case 'fill':if((!a.length||a[0]==='nonzero')&&nativePolygon(simple))return;mark(a[0]&&typeof a[0]==='object'?full:path||full);break;
              case 'stroke':if(!a.length&&nativeStroke(strokePaths))return;mark(a[0]&&typeof a[0]==='object'?full:path||full,strokeMargin());break;
              case 'fillRect':if(nativePolygon(quad(g.getTransform(),...a.slice(0,4))))return;markRect(a[0],a[1],a[2],a[3]);break;
              case 'strokeRect':if(nativeStroke([{points:quad(g.getTransform(),...a.slice(0,4)),closed:true}]))return;markRect(a[0],a[1],a[2],a[3],strokeMargin());break;
              case 'fillText':case 'strokeText':{
                const m=target.measureText(String(a[0])),font=Number(/([\d.]+)px/.exec(target.font)?.[1]||20),r=m.width+font*1.5;
                markRect(a[1]-r,a[2]-font*2,r*2,font*4,key==='strokeText'?strokeMargin():4);break;
              }
              case 'drawImage':{
                if(nativeImage(a[0],a.slice(1)))return;
                const b=imageArgs(a[0],a.slice(1));if(b)markRect(b[4],b[5],b[6],b[7]);else mark(full);break;
              }
              case 'putImageData':case 'clearRect':throw Error('Direct pixel mutation requires legacy Canvas fallback');
            }
            return value.apply(target,a);
          };
          methods.set(key,method);return method;
        },
        set(target,key,value){return Reflect.set(target,key,value,target)}
      });
      function append(node){flush();batch=null;app.stage.addChild(node)}
      function close(){if(!closed){while(stack.length){g.restore();stack.pop()}g.restore();closed=true}}
      function finish(){
        if(stack.length||clip)throw Error('Unbalanced Canvas state at frame end');
        flush();close();app.renderer.render({container:app.stage,clear:true});
        lastSpritePeak=Math.max(lastSpritePeak,spriteCursor);lastRasterPeak=Math.max(lastRasterPeak,rasterCursor);lastVectorPeak=Math.max(lastVectorPeak,vectorCursor);
        return {nativeSprites:spriteCursor,nativeByKind:{...nativeByKind},nativePrimitives,vectorGroups:vectorCursor,rasterSlices:rasterCursor,rasterPixels,textureBytes,textureSources:sources.size,textureFrames,poolSprites:spritePool.length,poolVectors:vectorPool.length,poolRasterBytes:rasterPool.reduce((sum,slot)=>sum+(slot?slot.canvas.width*slot.canvas.height*4:0),0)};
      }
      return {ctx:proxy,append,finish,abort:close,canSplit};
    }
    function destroy(){
      app.stage.removeChildren();
      for(const node of spritePool)node.destroy();
      for(const node of vectorPool)node.destroy();
      for(const slot of rasterPool)if(slot)releaseRaster(slot);
      for(const [im,row] of sources)dropSource(im,row);
    }
    return {begin,destroy};
  }
  return Object.freeze({create,imageArgs,rect,quad,solidColor,convex,uniformScale,arcPoints,curvePoints});
})();
