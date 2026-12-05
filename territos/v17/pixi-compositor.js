// Native PixiJS presentation. Paint state is JavaScript-only; there is no Canvas raster compositor.
// Simulation is never accessed here. The caller supplies the projection and painter order.
globalThis.CoriumGpuDraw=(()=>{
  const MAX_SPRITES=2400,MAX_SOURCES=64,MAX_FRAMES=2400,MAX_TEXTURE_BYTES=96*1024*1024,MAX_VECTOR_GROUPS=256,MAX_PRIMITIVES=4096;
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
  // Accept single, non-self-intersecting polygons, including concave silhouettes.
  function simplePolygon(points){
    if(!points||points.length<3||points.length>128||points.some(p=>!p.every(Number.isFinite)))return null;
    const same=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<1e-6;
    const p=points.filter((v,i)=>!i||!same(v,points[i-1]));
    if(p.length>2&&same(p[0],p.at(-1)))p.pop();
    if(p.length<3)return null;
    if(convex(p))return p;
    const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
    const on=(a,b,c)=>Math.abs(cross(a,b,c))<1e-7&&c[0]>=Math.min(a[0],b[0])-1e-7&&c[0]<=Math.max(a[0],b[0])+1e-7&&c[1]>=Math.min(a[1],b[1])-1e-7&&c[1]<=Math.max(a[1],b[1])+1e-7;
    let area=0;
    for(let i=0;i<p.length;i++){
      const a=p[i],b=p[(i+1)%p.length];area+=a[0]*b[1]-a[1]*b[0];
      for(let j=i+2;j<p.length;j++){
        if(i===0&&j===p.length-1)continue;
        const c=p[j],d=p[(j+1)%p.length],u=cross(a,b,c),v=cross(a,b,d),w=cross(c,d,a),z=cross(c,d,b);
        if((u*v<0&&w*z<0)||on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b))return null;
      }
    }
    return Math.abs(area)>1e-6?p:null;
  }
  function inversePoint(m,p){
    const det=m.a*m.d-m.b*m.c;if(!Number.isFinite(det)||Math.abs(det)<1e-8)return null;
    const x=p[0]-m.e,y=p[1]-m.f;
    return [(m.d*x-m.c*y)/det,(-m.b*x+m.a*y)/det];
  }
  function dashedPath(path,dashes,offset=0){
    let pattern=dashes.slice();if(pattern.length%2)pattern=pattern.concat(pattern);
    if(!pattern.length||pattern.every(v=>v===0))return [path];
    if(pattern.some(v=>!Number.isFinite(v)||v<1e-6)||!Number.isFinite(offset))return null;
    const total=pattern.reduce((a,b)=>a+b,0),pts=path.closed?[...path.points,path.points[0]]:path.points;
    let phase=((offset%total)+total)%total,index=0;
    while(phase>=pattern[index]){phase-=pattern[index];index=(index+1)%pattern.length}
    let remain=pattern[index]-phase,current=null,out=[],steps=0;
    for(let i=1;i<pts.length;i++){
      const a=pts[i-1],b=pts[i],length=Math.hypot(b[0]-a[0],b[1]-a[1]);if(length<1e-8)continue;
      for(let pos=0;pos<length-1e-8;){
        if(++steps>1024)return null;
        const next=Math.min(length,pos+remain),at=t=>[a[0]+(b[0]-a[0])*t/length,a[1]+(b[1]-a[1])*t/length];
        if(index%2===0){if(!current){current={points:[at(pos)],closed:false};out.push(current)}current.points.push(at(next))}
        remain-=next-pos;pos=next;
        if(remain<1e-8){index=(index+1)%pattern.length;remain=pattern[index];current=null}
        if(out.length>256)return null;
      }
    }
    return out;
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
    if(!im)return 'missing';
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
  function fontSpec(value){
    const m=/^\s*(.*?)\s*([\d.]+)px\s+(.+)$/i.exec(value||'');if(!m)return null;
    const fontSize=Number(m[2]);if(!Number.isFinite(fontSize)||fontSize<=0||fontSize>256)return null;
    const pre=m[1].trim().split(/\s+/);
    return {fontSize,fontFamily:m[3].split(',').map(v=>v.trim().replace(/^['"]|['"]$/g,'')),
      fontStyle:pre.find(v=>v==='italic'||v==='oblique')||'normal',
      fontWeight:pre.find(v=>/^(?:bold|bolder|lighter|[1-9]00)$/.test(v))||'normal'};
  }
  function brightness(value){
    if(!value||value==='none')return 1;
    const m=/^brightness\(([\d.]+)(%)?\)$/.exec(value);
    if(!m)return null;const n=Number(m[1])/(m[2]?100:1);return Number.isFinite(n)&&n>=0&&n<=3?n:null;
  }
  // All text geometry is derived from immutable, build-time bitmap glyph metrics.
  // No Pixi Text, BitmapFont auto-generation, CanvasTextMetrics, or browser font rasterizer.
  async function loadFont(base='./assets/native-renderer/'){
    const response=await fetch(base+'glyphs.json');
    if(!response.ok)throw Error('Native glyph manifest unavailable');
    const meta=await response.json();
    if(!Number.isFinite(meta.size)||meta.size<=0||!Number.isFinite(meta.ascent)||!Number.isFinite(meta.descent)||
       !Array.isArray(meta.pages)||meta.pages.length<1||meta.pages.length>4||!meta.glyphs?.[63])throw Error('Invalid native glyph atlas');
    const load=(i,kind,dim)=>new Promise((resolve,reject)=>{
      const im=new Image();im.decoding='async';im.coriumSpriteKind='glyph';im.coriumGlyphAtlas=true;
      im.onload=()=>im.naturalWidth===dim.width&&im.naturalHeight===dim.height?resolve(im):reject(Error('Glyph atlas dimensions'));
      im.onerror=()=>reject(Error('Native glyph page unavailable'));
      im.src=base+'glyph-'+String(i).padStart(2,'0')+'-'+kind+'.webp';
    });
    const pages=await Promise.all(meta.pages.map(async(dim,i)=>{
      if(!Number.isInteger(dim.width)||!Number.isInteger(dim.height)||dim.width<1||dim.height<1||dim.width>2048||dim.height>2048)throw Error('Invalid glyph page size');
      const [fill,stroke]=await Promise.all(['fill','stroke'].map(kind=>load(i,kind,dim)));
      return {fill,stroke};
    }));
    for(const row of Object.values(meta.glyphs)){
      if(!Array.isArray(row)||row.length!==8||!row.every(Number.isFinite))throw Error('Invalid glyph geometry');
      const [page,x,y,w,h,,,advance]=row,dim=meta.pages[page];
      if(!dim||x<0||y<0||w<0||h<0||advance<0||x+w>dim.width||y+h>dim.height)throw Error('Glyph outside atlas');
    }
    return {meta,pages};
  }
  function glyphLayout(font,text,size){
    const {meta}=font,scale=size/meta.size,rows=[];
    let advance=0,missing=0;
    for(const ch of String(text)){
      let row=meta.glyphs[ch.codePointAt(0)];
      if(!row){row=meta.glyphs[63];missing++}
      rows.push({row,advance:advance*scale});
      advance+=row[7];
    }
    return {rows,scale,width:advance*scale,ascent:meta.ascent*scale,descent:meta.descent*scale,missing};
  }
  // A lightweight, Canvas-shaped command vocabulary for the existing art routines.
  // It never obtains a 2D context or draws into the input surface.
  function paintState(P,surface,ratio=1,font=null){
    const initial={globalAlpha:1,globalCompositeOperation:'source-over',filter:'none',
      shadowBlur:0,shadowOffsetX:0,shadowOffsetY:0,fillStyle:'#000000',strokeStyle:'#000000',
      lineWidth:1,lineCap:'butt',lineJoin:'miter',miterLimit:10,lineDashOffset:0,
      font:'10px sans-serif',textAlign:'start',textBaseline:'alphabetic',
      imageSmoothingEnabled:true,imageSmoothingQuality:'low'};
    let values={...initial},m={a:ratio,b:0,c:0,d:ratio,e:0,f:0},dash=[],saved=[];
    const g={canvas:surface,
      save(){saved.push({values:{...values},m:{...m},dash:dash.slice()})},
      restore(){const row=saved.pop();if(row){values=row.values;m=row.m;dash=row.dash}},
      getTransform(){return {...m}},
      setTransform(a,b,c,d,e,f){
        const q=typeof a==='object'?a:{a,b,c,d,e,f};
        if(['a','b','c','d','e','f'].every(k=>Number.isFinite(q[k])))m={a:q.a,b:q.b,c:q.c,d:q.d,e:q.e,f:q.f};
      },
      transform(a,b,c,d,e,f){
        if(![a,b,c,d,e,f].every(Number.isFinite))return;
        const p=m;m={a:p.a*a+p.c*b,b:p.b*a+p.d*b,c:p.a*c+p.c*d,d:p.b*c+p.d*d,e:p.a*e+p.c*f+p.e,f:p.b*e+p.d*f+p.f};
      },
      translate(x,y){g.transform(1,0,0,1,x,y)},
      scale(x,y){g.transform(x,0,0,y,0,0)},
      rotate(a){const c=Math.cos(a),s=Math.sin(a);g.transform(c,s,-s,c,0,0)},
      getLineDash(){return dash.slice()},
      setLineDash(a){if(a.every(n=>Number.isFinite(n)&&n>=0))dash=a.length%2?[...a,...a]:a.slice()},
      measureText(text){
        const spec=fontSpec(values.font);
        if(!spec||!font)throw Error('Native glyph metrics unavailable');
        const m=glyphLayout(font,text,spec.fontSize);
        return {width:m.width,fontBoundingBoxAscent:m.ascent,fontBoundingBoxDescent:m.descent};
      }
    };
    for(const key of Object.keys(initial))Object.defineProperty(g,key,{enumerable:true,get:()=>values[key],set(value){
      if(key==='globalAlpha'){if(Number.isFinite(value)&&value>=0&&value<=1)values[key]=value;return}
      if(key==='lineWidth'||key==='miterLimit'){if(Number.isFinite(value)&&value>0)values[key]=value;return}
      if(key==='font'&&!fontSpec(value))return;
      values[key]=value;
    }});
    for(const key of ['beginPath','closePath','moveTo','lineTo','rect','roundRect','arc','ellipse','arcTo','quadraticCurveTo','bezierCurveTo','clip','fill','stroke','fillRect','strokeRect','fillText','strokeText','drawImage','putImageData','clearRect','createRadialGradient','createLinearGradient','createPattern','getImageData','createImageData']){
      g[key]=()=>{};
    }
    return g;
  }
  function create(P,app,{font=null}={}){
    const sources=new Map(),spritePool=[],vectorPool=[],groupPool=[],filters=new Map();
    const MAX_TEXTS=384,MAX_GROUPS=96;
    const POOL_IDLE_FRAMES=180;let lastSpritePeak=0,lastVectorPeak=0,lastGroupPeak=0;
    let clock=0,textureBytes=0,textureFrames=0;
    const maxTexture=app.renderer.gl?.getParameter(app.renderer.gl.MAX_TEXTURE_SIZE)||4096;
    function trimPool(pool,keep,release){while(pool.length>keep){const item=pool.pop();if(item)release(item)}}
    function releaseGroup(slot){slot.content.mask=null;slot.content.removeChildren();slot.wrapper.destroy({children:true})}
    function trimPools(){
      if(clock%POOL_IDLE_FRAMES!==0)return;
      trimPool(spritePool,lastSpritePeak,n=>n.destroy());
      trimPool(vectorPool,lastVectorPeak,n=>n.destroy());
      trimPool(groupPool,lastGroupPeak,releaseGroup);
      lastSpritePeak=lastVectorPeak=lastGroupPeak=0;
    }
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
        const base=P.Texture.from(im,true);base.source.scaleMode=im.coriumGlyphAtlas?'linear':'nearest';base.source.autoGenerateMipmaps=false;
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
    function begin(input,w,h,ratio){
      clock++;app.stage.removeChildren();for(const slot of groupPool)slot.content.removeChildren();trim();trimPools();
      const surface=input?.canvas||input,dpr=ratio??input?.getTransform?.().a??1;
      const g=paintState(P,surface,dpr,font);
      let simple=null,pathClosed=false,strokePaths=[],strokeCurrent=null,stack=[],spriteCursor=0,vectorCursor=0,nativePrimitives=0,batch=null,closed=false;
      const nativeByKind={},methods=new Map();
      let imageFailure='unknown';
      let root=app.stage,textCursor=0,glyphSprites=0,missingGlyphs=0,groupCursor=0,nativeMasks=0,nativeEffects=0,activeOp='unknown';
      g.save();
      function rejectPaint(){
        if(g.globalAlpha===0)return;
        throw Error('Non-native paint in Pixi presentation: '+activeOp+(activeOp==='drawImage'?' ('+imageFailure+')':''));
      }
      const canSplit=()=>true;
      function nativePolygon(points){
        points=simplePolygon(points);
        if(!points||g.globalCompositeOperation!=='source-over'||g.filter&&g.filter!=='none'||g.shadowBlur||g.shadowOffsetX||g.shadowOffsetY||nativePrimitives>=MAX_PRIMITIVES||(!batch&&vectorCursor>=MAX_VECTOR_GROUPS))return false;
        const paint=solidColor(g.fillStyle);if(!paint)return false;
        const alpha=paint.alpha*g.globalAlpha;if(alpha===0)return true;
        if(!batch){
          batch=vectorPool[vectorCursor]||(vectorPool[vectorCursor]=new P.Graphics());
          vectorCursor++;batch.clear();if(batch.setFromMatrix&&P.Matrix)batch.setFromMatrix(new P.Matrix());root.addChild(batch);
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
        if(!paths||!paths.length||g.globalCompositeOperation!=='source-over'||g.filter&&g.filter!=='none'||g.shadowBlur||g.shadowOffsetX||g.shadowOffsetY||nativePrimitives>=MAX_PRIMITIVES||(!batch&&vectorCursor>=MAX_VECTOR_GROUPS))return false;
        const paint=solidColor(g.strokeStyle),m=g.getTransform(),scale=uniformScale(m),dashes=g.getLineDash();
        if(!paint||paths.some(p=>p.points.length>128||p.points.some(q=>!q.every(Number.isFinite))))return false;
        const local=!scale||dashes.some(v=>v>0);
        if(local){paths=paths.map(p=>({...p,points:p.points.map(q=>inversePoint(m,q))}));if(paths.some(p=>p.points.some(q=>!q)))return false;
          if(dashes.some(v=>v>0)){const rows=paths.map(p=>dashedPath(p,dashes,g.lineDashOffset||0));if(rows.some(p=>!p))return false;paths=rows.flat()}
          if(vectorCursor>=MAX_VECTOR_GROUPS||!P.Matrix)return false;
        }
        const alpha=paint.alpha*g.globalAlpha;if(!alpha)return true;
        const drawable=paths.filter(p=>p.points.length>=2);if(!drawable.length)return false;
        if(local)batch=null;
        if(!batch){batch=vectorPool[vectorCursor]||(vectorPool[vectorCursor]=new P.Graphics());vectorCursor++;batch.clear();if(batch.setFromMatrix&&P.Matrix)batch.setFromMatrix(new P.Matrix());root.addChild(batch)}
        const div=local?1:dpr;
        for(const path of drawable){const a=path.points;batch.moveTo(a[0][0]/div,a[0][1]/div);for(let i=1;i<a.length;i++)batch.lineTo(a[i][0]/div,a[i][1]/div);if(path.closed)batch.closePath()}
        batch.stroke({color:paint.color,alpha,width:local?g.lineWidth:scale*g.lineWidth/dpr,cap:g.lineCap,join:g.lineJoin,miterLimit:g.miterLimit,alignment:.5});
        if(local){batch.setFromMatrix(new P.Matrix(m.a/dpr,m.b/dpr,m.c/dpr,m.d/dpr,m.e/dpr,m.f/dpr));batch=null}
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
      function nativeImage(im,args,tint=0xffffff,opacity=1){
        const bright=brightness(g.filter);
        imageFailure='unknown';
        const reject=reason=>{imageFailure=reason;return false};
        if(im?.tagName==='IMG'&&(!im.complete||!im.naturalWidth))return true;
        if(!isStable(im))return reject('unstable '+kind(im));
        if(g.globalCompositeOperation!=='source-over'||bright===null||bright!==1&&!P.ColorMatrixFilter||g.shadowBlur||g.shadowOffsetX||g.shadowOffsetY)return reject('unsupported paint state');
        if(spriteCursor>=MAX_SPRITES)return reject('sprite budget');
        const a=imageArgs(im,args);if(!a||!a.every(Number.isFinite))return reject('invalid image geometry');
        const [sx,sy,sw,sh,x,y,w,h]=a,[iw,ih]=imageSize(im);
        if(sx<0||sy<0||sw<=0||sh<=0||w<=0||h<=0||sx+sw>iw||sy+sh>ih||iw>maxTexture||ih>maxTexture)return reject('texture bounds '+kind(im));
        if(g.globalAlpha===0)return true;
        const m=g.getTransform(),s=texture(im,a);if(!s)return reject('texture budget '+kind(im));
        batch=null;
        let node=spritePool[spriteCursor];if(!node){node=new P.Sprite(s);spritePool[spriteCursor]=node}
        spriteCursor++;node.texture=s;node.anchor.set(0);node.tint=tint;node.alpha=g.globalAlpha*opacity;
        if(bright!==1){node.filters=[effectFilter('brightness',bright)]}else node.filters=null;
        node.setFromMatrix(new P.Matrix(m.a*w/sw/dpr,m.b*w/sw/dpr,m.c*h/sh/dpr,m.d*h/sh/dpr,(m.a*x+m.c*y+m.e)/dpr,(m.b*x+m.d*y+m.f)/dpr));
        root.addChild(node);
        const type=kind(im);nativeByKind[type]=(nativeByKind[type]||0)+1;
        return true;
      }
      function effectFilter(type,value){
        const key=type+'/'+value;
        if(!filters.has(key)){
          const f=new P.ColorMatrixFilter();
          if(type==='brightness')f.brightness(value,false);
          else {const color=value;f.matrix=[0,0,0,0,((color>>16)&255)/255,0,0,0,0,((color>>8)&255)/255,0,0,0,0,(color&255)/255,0,0,0,1,0]}
          filters.set(key,f);
        }
        return filters.get(key);
      }
      function acquireGroup(points,filter){
        if(!P.Container||groupCursor>=MAX_GROUPS)return null;
        batch=null;
        let slot=groupPool[groupCursor];
        if(!slot){
          const wrapper=new P.Container(),content=new P.Container(),mask=new P.Graphics();
          wrapper.addChild(mask,content);slot={wrapper,content,mask};groupPool[groupCursor]=slot;
        }
        groupCursor++;slot.content.removeChildren();slot.content.mask=null;
        slot.mask.clear();slot.mask.visible=!!points;slot.mask.renderable=!!points;
        if(points){slot.mask.poly(points.flatMap(p=>[p[0]/dpr,p[1]/dpr])).fill(0xffffff);slot.content.mask=slot.mask;nativeMasks++}
        slot.content.filters=filter?[filter]:null;
        root.addChild(slot.wrapper);return slot.content;
      }
      function withSilhouette(color,draw){
        if(!P.ColorMatrixFilter)return false;
        const child=acquireGroup(null,effectFilter('silhouette',color));if(!child)return false;
        const parent=root;root=child;nativeEffects++;
        try{draw()}finally{root=parent;batch=null}
        return true;
      }
      function nativeText(key,a){
        if(!font||g.globalCompositeOperation!=='source-over'||g.filter&&g.filter!=='none'||g.shadowBlur||g.shadowOffsetX||g.shadowOffsetY||textCursor>=MAX_TEXTS)return false;
        const spec=fontSpec(g.font),stroke=key==='strokeText',paint=solidColor(stroke?g.strokeStyle:g.fillStyle);
        if(!spec||!paint||!Number.isFinite(a[1])||!Number.isFinite(a[2])||a.length>3)return false;
        const content=String(a[0]);if(!content||paint.alpha*g.globalAlpha===0)return true;
        const layout=glyphLayout(font,content,spec.fontSize);
        let x=a[1],baseline=a[2];
        if(g.textAlign==='center')x-=layout.width/2;
        else if(g.textAlign==='right'||g.textAlign==='end')x-=layout.width;
        if(g.textBaseline==='top'||g.textBaseline==='hanging')baseline+=layout.ascent;
        else if(g.textBaseline==='middle')baseline+=(layout.ascent-layout.descent)/2;
        else if(g.textBaseline==='bottom'||g.textBaseline==='ideographic')baseline-=layout.descent;
        textCursor++;missingGlyphs+=layout.missing;
        const size=layout.scale;
        for(const {row,advance} of layout.rows){
          const [page,sx,sy,sw,sh,left,top]=row;
          if(!sw||!sh)continue;
          const im=font.pages[page][stroke?'stroke':'fill'];
          if(!nativeImage(im,[sx,sy,sw,sh,x+advance+left*size,baseline+top*size,sw*size,sh*size],paint.color,paint.alpha))return false;
          glyphSprites++;
        }
        return true;
      }
      const proxy=new Proxy(g,{
        get(target,key){
          const value=Reflect.get(target,key,target);if(typeof value!=='function')return value;
          if(methods.has(key))return methods.get(key);
          const method=(...a)=>{
            activeOp=String(key);
            switch(key){
              case 'save':stack.push(root);break;
              case 'restore':{
                if(!stack.length)throw Error('Unbalanced Canvas restore');
                const previous=stack.pop();if(previous!==root){root=previous;batch=null}break;
              }
              case 'clip':{
                if((!a.length||a[0]==='nonzero')&&convex(simple)){
                  const child=acquireGroup(simple,null);if(child){root=child;return}
                }
                throw Error('Unsupported Pixi clip path');
              }

              case 'beginPath':simple=[];pathClosed=false;strokePaths=[];strokeCurrent=null;break;
              case 'moveTo':case 'lineTo':pathPoint(a[0],a[1],key==='moveTo');strokePoint(project(g.getTransform(),a[0],a[1]),key==='moveTo');break;
              case 'closePath':pathClosed=true;if(strokeCurrent)strokeCurrent.closed=true;break;
              case 'rect':{const q=quad(g.getTransform(),...a.slice(0,4));if(simple&&!simple.length){simple=q;pathClosed=true}else simple=null;if(strokePaths){strokeCurrent={points:q,closed:true};strokePaths.push(strokeCurrent)}break}
              case 'roundRect':simple=null;strokePaths=null;break;
              case 'arc':ellipsePath(a[0],a[1],a[2],a[2],0,a[3],a[4],a[5]);strokeArc(a[0],a[1],a[2],a[2],0,a[3],a[4],a[5]);break;
              case 'ellipse':{ellipsePath(...a);strokeArc(...a);break}
              case 'arcTo':simple=null;strokePaths=null;break;
              case 'quadraticCurveTo':case 'bezierCurveTo':{
                simple=null;const m=g.getTransform(),q=[];
                for(let i=0;i<a.length;i+=2)q.push(project(m,a[i],a[i+1]));
                const start=strokeCurrent?.closed?strokeCurrent.points[0]:strokeCurrent?.points.at(-1);
                const samples=curvePoints(start,q.slice(0,-1),q.at(-1));
                if(!samples)strokePaths=null;else for(const p of samples)strokePoint(p);
                break;
              }
              case 'fill':if(!a.length&&simple?.length===0&&strokePaths?.length===0)return;
                if((!a.length||a[0]==='nonzero')&&nativePolygon(simple||((strokePaths?.length===1)?strokePaths[0].points:null)))return;
                return rejectPaint();
              case 'stroke':if(!a.length&&strokePaths?.every(p=>p.points.length<2))return;
                if(!a.length&&nativeStroke(strokePaths))return;
                return rejectPaint();
              case 'fillRect':if(!a[2]||!a[3]||g.globalAlpha===0)return;
                if(nativePolygon(quad(g.getTransform(),...a.slice(0,4))))return;
                return rejectPaint();
              case 'strokeRect':if(!a[2]&&!a[3]||g.globalAlpha===0)return;
                if(nativeStroke([{points:quad(g.getTransform(),...a.slice(0,4)),closed:true}]))return;
                return rejectPaint();
              case 'fillText':case 'strokeText':
                if(nativeText(key,a))return;
                return rejectPaint();
              case 'drawImage':
                if(nativeImage(a[0],a.slice(1)))return;
                return rejectPaint();
              case 'putImageData':case 'clearRect':case 'getImageData':case 'createImageData':
              case 'createRadialGradient':case 'createLinearGradient':case 'createPattern':
                throw Error('Canvas-only operation in Pixi presentation: '+key);
            }
            return value.apply(target,a);
          };
          methods.set(key,method);return method;
        },
        set(target,key,value){return Reflect.set(target,key,value,target)}
      });
      function append(node){batch=null;root.addChild(node)}
      function close(){if(!closed){while(stack.length){g.restore();stack.pop()}g.restore();closed=true}}
      function finish(){
        if(stack.length||root!==app.stage)throw Error('Unbalanced presentation state at frame end');
        close();app.renderer.render({container:app.stage,clear:true});
        lastSpritePeak=Math.max(lastSpritePeak,spriteCursor);lastVectorPeak=Math.max(lastVectorPeak,vectorCursor);lastGroupPeak=Math.max(lastGroupPeak,groupCursor);
        return {nativeSprites:spriteCursor,nativeByKind:{...nativeByKind},nativePrimitives,vectorGroups:vectorCursor,rasterSlices:0,rasterPixels:0,textureBytes,textureSources:sources.size,textureFrames,nativeTexts:textCursor,glyphSprites,missingGlyphs,bitmapText:!!font,nativeMasks,nativeEffects,rasterReasons:{},rasterImageReasons:{},strict:true,nativePaintState:true,poolSprites:spritePool.length,poolVectors:vectorPool.length,poolTexts:0,poolRasterBytes:0};
      }
      return {ctx:proxy,append,finish,abort:close,canSplit,withSilhouette};
    }
    function destroy(){
      app.stage.removeChildren();for(const slot of groupPool)releaseGroup(slot);
      for(const f of filters.values())f.destroy();
      for(const node of spritePool)node.destroy();
      for(const node of vectorPool)node.destroy();
      for(const [im,row] of sources)dropSource(im,row);
    }
    return {begin,destroy};
  }
  return Object.freeze({create,imageArgs,rect,quad,solidColor,convex,uniformScale,arcPoints,curvePoints,fontSpec,brightness,simplePolygon,inversePoint,dashedPath,paintState,loadFont,glyphLayout});
})();
