// The same triangulated 10 × 10 world-space patch provides terrain, foot heights and touch picking.
const TerrainRelief=(()=>{
  const tables=new Map(),textures=new WeakMap(),surfaces=new Map(),perimeters=new Map();
  const stride=41,step=.25,texSize=896;
  function forStage(stage){
    if(tables.has(stage))return tables.get(stage);
    const data=ReliefOperations[stage-1],heights=Uint8Array.from(atob(data.grid),c=>c.charCodeAt(0));
    function height(x,y){
      if(x<=-1.5||y<=-1.5||x>=8.5||y>=8.5)return 0;
      const u=(x+1.5)/step,v=(y+1.5)/step,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,n=j*stride+i;
      const low=heights[n],right=heights[n+1],down=heights[n+stride],high=heights[n+stride+1];
      return a+b<=1?low+a*(right-low)+b*(down-low):high+(1-b)*(right-high)+(1-a)*(down-high);
    }
    const result={height,max:data.max,heights};
    tables.set(stage,result);return result;
  }
  // Visual-only playable terrain for every operation. Simulation never reads
  // these heights. All four outer rows/columns are flat at the berth datum.
  function visualSurface(stage){
    if(!Number.isInteger(stage)||stage<1||stage>20)return null;
    if(surfaces.has(stage))return surfaces.get(stage);
    const base=forStage(stage).max/2,divisions=4,step=1/divisions,n=8*divisions+1;
    const values=new Float64Array(n*n);
    const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
    const bump=(x,y,cx,cy,rx,ry)=>{
      const r=((x-cx)/rx)**2+((y-cy)/ry)**2;return r>=1?0:(1-r)**2;
    };
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const x=-.5+i*step,y=-.5+j*step;
      const t=clamp(Math.min(x,y,7-x,7-y)/.9),fade=t*t*(3-2*t);
      const region=Math.floor((stage-1)/5),shift=stage===1?0:Math.sin(stage*1.39)*.39,twist=stage===1?0:Math.cos(stage*.91)*.36;
      const strength=[1,1.06,.94,1.04][region];
      const variation=stage===1?1:.91+.09*Math.sin(stage*.73);
      values[j*n+i]=base+fade*strength*variation*(15*bump(x,y,2.05+shift,2.35+twist,2.2,2.05)+12*bump(x,y,5.02-twist,4.85-shift,2.25,2.15)-9*bump(x,y,4.4+twist,2.85-shift,1.95,2.1));
    }
    let maxSlope=0;
    for(let j=0;j<n-1;j++)for(let i=0;i<n-1;i++){
      const k=j*n+i,a=values[k],b=values[k+1],c=values[k+n],d=values[k+n+1];
      maxSlope=Math.max(maxSlope,Math.hypot(b-a,c-a)/step,Math.hypot(d-c,d-b)/step);
    }
    // With this slope bound the 42:23 projection is one-to-one for all
    // headings, including intermediate camera rotations. No hidden cells.
    if(maxSlope>=19.5){
      const k=19.4/maxSlope;
      for(let i=0;i<values.length;i++)values[i]=base+(values[i]-base)*k;
      maxSlope*=k;
    }
    const min=Math.min(...values),max=Math.max(...values);
    function height(x,y){
      if(x<=0||y<=0||x>=7||y>=7)return base;
      const u=(x+.5)*divisions,v=(y+.5)*divisions,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=j*n+i;
      const nw=values[k],ne=values[k+1],sw=values[k+n],se=values[k+n+1];
      return a+b<=1?nw+a*(ne-nw)+b*(sw-nw):se+(1-b)*(ne-se)+(1-a)*(sw-se);
    }
    function light(x,y){
      const dx=(height(x+step,y)-height(x-step,y))/(2*step),dy=(height(x,y+step)-height(x,y-step))/(2*step);
      return clamp((dx*.78+dy*.63)/15-(base-height(x,y))/100,-1,1);
    }
    // The smooth field is the design source only. A playable top is one rigid
    // unit square translated vertically; no corner is pulled toward a neighbour.
    const cells=Array.from({length:64},(_,i)=>base+3*Math.round((height(i%8,Math.floor(i/8))-base)*.65/3));
    // A six-pixel maximum riser preserves readable tile centres and avoids
    // tall occluding steps. The four berth rows never change elevation.
    for(let pass=0;pass<8;pass++)for(let y=1;y<7;y++)for(let x=1;x<7;x++){
      const i=y*8+x,v=cells[i],n=[cells[i-1],cells[i+1],cells[i-8],cells[i+8],cells[i-9],cells[i-7],cells[i+7],cells[i+9]];
      const lo=Math.max(...n)-6,hi=Math.min(...n)+6;
      if(lo<=hi)cells[i]=Math.max(lo,Math.min(hi,v));
    }
    const tileHeight=(x,y)=>{
      const i=Math.floor(x+.5),j=Math.floor(y+.5);
      return i>=0&&i<8&&j>=0&&j<8?cells[j*8+i]:base;
    };
    const levels=[...new Set(cells)].sort((a,b)=>b-a);
    const edges=[];
    for(let y=0;y<8;y++)for(let x=0;x<8;x++){
      for(const [dx,dy] of [[1,0],[0,1]]){
        const nx=x+dx,ny=y+dy;if(nx>=8||ny>=8)continue;
        const h=tileHeight(x,y),n=tileHeight(nx,ny);if(h===n)continue;
        const a=dx?[x+.5,y-.5]:[x-.5,y+.5],b=dx?[x+.5,y+.5]:[x+.5,y+.5];
        const high=h>n?[x,y]:[nx,ny],low=h>n?[nx,ny]:[x,y];
        edges.push({a,b,high,low,top:Math.max(h,n),bottom:Math.min(h,n)});
      }
    }
    // Short visual interpolation for moving feet at a terrace lip. Standing
    // actors, markers and the actual tile top always use the same tile height.
    function standingHeight(x,y){
      const i=Math.floor(x),j=Math.floor(y),a=clamp((x-i-.42)/.16),b=clamp((y-j-.42)/.16);
      const u=a*a*(3-2*a),v=b*b*(3-2*b);
      return (1-v)*((1-u)*tileHeight(i,j)+u*tileHeight(i+1,j))+v*((1-u)*tileHeight(i,j+1)+u*tileHeight(i+1,j+1));
    }
    const result=Object.freeze({base,min,max,maxSlope,divisions,step,height,light,
      tileHeight,standingHeight,levels:Object.freeze(levels),edges:Object.freeze(edges),terraceRange:levels[0]-levels.at(-1)});
    surfaces.set(stage,result);return result;
  }
  // Two distinct systems: playable heightfield above, unselectable exterior
  // highland below. The exterior is a continuous annulus, never more tiles.
  // All four site corridors are level even when their carriers are absent.
  const profiles=[
    {id:'quay',depth:54,width:1.58,extra:1.03,peak:47,rough:.12},
    {id:'quarry',depth:104,width:1.58,extra:1.3199999999999998,peak:68,rough:.12},
    {id:'grove',depth:96,width:1.58,extra:1.2000000000000002,peak:56,rough:.12},
    {id:'core',depth:116,width:1.58,extra:1.27,peak:65,rough:.12}
  ];
  function groundUV(stage,x,y,reflect=false){
    const fold=v=>v<-.5?-1-v:v>7.5?15-v:v;
    if(reflect){x=fold(x);y=fold(y)}
    const coast=stage<=5;
    return coast?[(115+(x+.5)*192)/1766,(115+(y+.5)*192)/1766]:[(x+.5)/8,(y+.5)/8];
  }
  function perimeter(stage){
    if(!Number.isInteger(stage)||stage<1||stage>20)return null;
    if(perimeters.has(stage))return perimeters.get(stage);
    const profile=profiles[Math.floor((stage-1)/5)],base=visualSurface(stage).base;
    const segments=16,radials=6,sideWidth=segments+1,perSide=sideWidth*(radials+1);
    const clamp=v=>Math.max(0,Math.min(1,v)),smooth=v=>{v=clamp(v);return v*v*(3-2*v)};
    function vertex(side,i,j){
      const t=i/segments,r=j/radials,p=((side*segments+i)%(4*segments))/(4*segments)*Math.PI*2;
      const a=8*t-4,[x,y]=[[a,-4],[4,a],[-a,4],[-4,-a]][side];
      // 4.48 world tiles of completely level site frontage, plus an
      // outward-flaring buffer. The active site never controls the art.
      const mask=smooth((Math.abs(t-.5)-.28)/.22);
      const wave=Math.sin(p*5+stage*.82)*.62+Math.cos(p*9-stage*.51)*.38;
      const width=profile.width+mask*(profile.extra+profile.rough*wave);
      const d=width*r,f=1+d/4;
      const clear=Math.max(0,(Math.abs(t-.5)-.28)*8*f/Math.hypot(1,.56));
      // Irregular ridge crests rather than four identical folded ramps.
      // Periodic noise keeps corner joins exact; the distance envelopes below
      // still protect every site and the playable projection at every heading.
      const form=.94+.05*Math.sin(p*3+stage*.82)+.025*Math.cos(p*7-stage*.44)+.01*Math.sin(p*15+stage);
      const cap=profile.peak*form*(.94+.06*Math.sin(Math.PI*r)-.07*smooth((r-.76)/.24));
      // The two distance envelopes protect the playable boundary and all
      // four open sites, while broad cap variations form natural highlands.
      const z=base+Math.min(25*d,25*clear,cap);
      return {x:3.5+x*f,y:3.5+y*f,z,t,r,side,mask,light:0};
    }
    const points=[],indices=[],outer=[];
    for(let side=0;side<4;side++){
      const start=points.length;
      for(let j=0;j<=radials;j++)for(let i=0;i<=segments;i++)points.push(vertex(side,i,j));
      for(let j=0;j<radials;j++)for(let i=0;i<segments;i++){
        const k=start+j*sideWidth+i;
        indices.push(k,k+1,k+sideWidth,k+1,k+sideWidth+1,k+sideWidth);
      }
      for(let i=0;i<segments;i++)outer.push(points[start+radials*sideWidth+i]);
      for(let j=0;j<=radials;j++)for(let i=0;i<=segments;i++){
        const v=points[start+j*sideWidth+i];
        if(v.mask===0)continue;
        const a=points[start+j*sideWidth+Math.max(0,i-1)],b=points[start+j*sideWidth+Math.min(segments,i+1)];
        const c=points[start+Math.max(0,j-1)*sideWidth+i],d=points[start+Math.min(radials,j+1)*sideWidth+i];
        const ux=b.x-a.x,uy=b.y-a.y,uz=b.z-a.z,vx=d.x-c.x,vy=d.y-c.y,vz=d.z-c.z,det=ux*vy-uy*vx;
        if(Math.abs(det)>1e-8){
          const dx=(uz*vy-uy*vz)/det,dy=(ux*vz-uz*vx)/det;
          v.light=Math.max(-1,Math.min(1,(dx*.78+dy*.63)/35))*smooth(v.r*6);
        }
      }
    }
    // Bound every actual triangle gradient, not just vertex heights.
    // The continuous highland surface does not fold over itself in the
    // orthographic projection: 30.5<23*sqrt(2).
    let maxSlope=0;
    for(let i=0;i<indices.length;i+=3){
      const a=points[indices[i]],b=points[indices[i+1]],c=points[indices[i+2]];
      const ux=b.x-a.x,uy=b.y-a.y,uz=b.z-a.z,vx=c.x-a.x,vy=c.y-a.y,vz=c.z-a.z,det=ux*vy-uy*vx;
      if(Math.abs(det)<1e-9)throw Error('Degenerate exterior triangle');
      maxSlope=Math.max(maxSlope,Math.hypot((uz*vy-uy*vz)/det,(ux*vz-uz*vx)/det));
    }
    if(maxSlope>30.5){
      const k=30.5/maxSlope;
      for(const v of points){v.z=base+(v.z-base)*k;v.light*=k}
      maxSlope*=k;
    }
    const peak=Math.max(...points.map(v=>v.z-base));
    const rings=[outer,...[.22,.58,1].map(f=>outer.map(v=>({
      x:3.5+(v.x-3.5)*(1+.024*f),y:3.5+(v.y-3.5)*(1+.024*f),
      z:v.z+(-profile.depth-v.z)*f
    })))];
    const result={stage,region:profile.id,depth:profile.depth,base,peak,maxSlope,segments,radials,perSide,points,indices,outer,rings};
    perimeters.set(stage,result);return result;
  }
  function texture(image){
    if(!textures.has(image)){
      const canvas=document.createElement('canvas');canvas.width=canvas.height=texSize;
      const g=canvas.getContext('2d',{willReadFrequently:true});g.imageSmoothingEnabled=false;g.drawImage(image,0,0,texSize,texSize);
      textures.set(image,new Uint32Array(g.getImageData(0,0,texSize,texSize).data.buffer));
      canvas.width=canvas.height=1;
    }
    return textures.get(image);
  }
  // Traverse only the horizontal span inside each triangle. Elevation is a valid
  // near-depth comparison along an orthographic view ray, including overhanging silhouettes.
  function triangle(a,b,c,buf,material,blend=false){
    if(a.y>b.y)[a,b]=[b,a];if(b.y>c.y)[b,c]=[c,b];if(a.y>b.y)[a,b]=[b,a];
    const ac=c.y-a.y;if(ac<.001)return;
    const ab=b.y-a.y,bc=c.y-b.y,g=(b.y-a.y)/ac;
    const gap=b.x-(a.x+g*(c.x-a.x));if(Math.abs(gap)<.001)return;
    const du=(b.u-a.u-g*(c.u-a.u))/gap,dv=(b.v-a.v-g*(c.v-a.v))/gap,dz=(b.z-a.z-g*(c.z-a.z))/gap;
    const xstep=(c.x-a.x)/ac,ustep=(c.u-a.u)/ac,vstep=(c.v-a.v)/ac,zstep=(c.z-a.z)/ac;
    const start=Math.max(0,Math.ceil(a.y-.5)),end=Math.min(buf.h,Math.ceil(c.y-.5));
    for(let y=start;y<end;y++){
      const scan=y+.5,dy=scan-a.y,l=a.x+dy*xstep;
      const r=scan<b.y?a.x+dy*(b.x-a.x)/ab:b.x+(scan-b.y)*(c.x-b.x)/bc;
      const x0=Math.max(0,Math.ceil(Math.min(l,r)-.5)),x1=Math.min(buf.w,Math.ceil(Math.max(l,r)-.5));
      const off=x0+.5-l;
      let u=a.u+dy*ustep+off*du,v=a.v+dy*vstep+off*dv,z=a.z+dy*zstep+off*dz;
      for(let k=y*buf.w+x0,limit=k+x1-x0;k<limit;k++,u+=du,v+=dv,z+=dz){
        if(z<buf.depth[k]-(blend?.002:0))continue;
        const pixel=material[Math.max(0,Math.min(texSize-1,v|0))*texSize+Math.max(0,Math.min(texSize-1,u|0))],alpha=pixel>>>24;
        if(!alpha)continue;
        if(blend&&alpha<255){
          const dst=buf.pixels[k],mix=shift=>Math.round(((pixel>>>shift&255)*alpha+(dst>>>shift&255)*(255-alpha))/255);
          buf.pixels[k]=(255<<24)|(mix(16)<<16)|(mix(8)<<8)|mix(0);
        }else buf.pixels[k]=pixel;
        buf.depth[k]=z;
      }
    }
  }
  let buffer;
  function draw(g,pt,stage,image,density=1){
    if(!image?.naturalWidth)return;
    const field=forStage(stage),a=pt(-1.5,-1.5),b=pt(8.5,-1.5),c=pt(-1.5,8.5),d=pt(8.5,8.5);
    for(const corner of [a,b,c,d]){corner.x*=density;corner.y*=density}
    const left=Math.floor(Math.min(a.x,b.x,c.x,d.x)),top=Math.floor(Math.min(a.y,b.y,c.y,d.y)-field.max*density-1);
    const w=Math.ceil(Math.max(a.x,b.x,c.x,d.x))-left+1,h=Math.ceil(Math.max(a.y,b.y,c.y,d.y))-top+1;
    if(!buffer){const canvas=document.createElement('canvas');buffer={canvas,ctx:canvas.getContext('2d')}}
    // Reuse a fixed capacity during orbit instead of reallocating for every small angle change.
    const buf=buffer;
    if(!(buf.w>=w&&buf.h>=h)){
      buf.w=Math.max(buf.w||0,w,854);buf.h=Math.max(buf.h||0,h,520);
      buf.canvas.width=buf.w;buf.canvas.height=buf.h;buf.image=buf.ctx.createImageData(buf.w,buf.h);
      buf.pixels=new Uint32Array(buf.image.data.buffer);buf.depth=new Float32Array(buf.w*buf.h);
    }
    buf.pixels.fill(0);buf.depth.fill(-1);
    const nodes=buf.nodes??=Array.from({length:stride*stride},()=>({}));
    for(let j=0;j<stride;j++)for(let i=0;i<stride;i++){
      const n=j*stride+i,v=nodes[n],fx=i/(stride-1),fy=j/(stride-1);
      v.z=field.heights[n]*density;v.x=a.x-left+fx*(b.x-a.x)+fy*(c.x-a.x);
      v.y=a.y-top+fx*(b.y-a.y)+fy*(c.y-a.y)-v.z;
      v.u=fx*(texSize-.001);v.v=fy*(texSize-.001);
    }
    const painted=texture(image);
    for(let j=0;j<stride-1;j++)for(let i=0;i<stride-1;i++){
      const n=j*stride+i;
      triangle(nodes[n],nodes[n+1],nodes[n+stride],buf,painted);
      triangle(nodes[n+1],nodes[n+stride+1],nodes[n+stride],buf,painted);
    }
    buf.ctx.putImageData(buf.image,0,0,0,0,w,h);
    g.save();g.imageSmoothingEnabled=false;g.drawImage(buf.canvas,0,0,w,h,left/density,top/density,w/density,h/density);g.restore();
  }
  // Exact surface in the emergency Canvas path, using the same diagonal
  // split as the GPU mesh. Only this fallback allocates a raster buffer.
  function drawVisual(g,pt,stage,image,density=1,materials={}){
    const field=visualSurface(stage);
    if(!field||!image?.naturalWidth)return false;
    const tex=texture(image),rim=perimeter(stage);
    const node=(x,y,h,uv=groundUV(stage,x,y))=>{
      const p=pt(x,y,0),z=h*density,[u,v]=uv;
      return {x:p.x*density,y:p.y*density-z,z,u:Math.max(0,Math.min(texSize-.001,u*(texSize-.001))),v:Math.max(0,Math.min(texSize-.001,v*(texSize-.001)))};
    };
    const tiles=Array.from({length:64},(_,i)=>{
      const x=i%8,y=Math.floor(i/8),h=field.tileHeight(x,y);
      return [[x-.5,y-.5],[x+.5,y-.5],[x+.5,y+.5],[x-.5,y+.5]].map(([u,v])=>node(u,v,h));
    });
    const exterior=rim.points.map(p=>node(p.x,p.y,p.z,groundUV(stage,p.x,p.y,true)));
    const ridge=materials.ridge?.naturalWidth?texture(materials.ridge):null;
    const ridgeNodes=ridge?rim.points.map(p=>node(p.x,p.y,p.z,[p.t,p.r])):[];
    const walls=field.edges.map((f,i)=>{
      const u=(i%4)*.20,v=Math.min(.6,(f.top-f.bottom)/32),[a,b]=[f.a,f.b];
      return [node(...a,f.top,[u,0]),node(...b,f.top,[u+.20,0]),node(...b,f.bottom,[u+.20,v]),node(...a,f.bottom,[u,v])];
    });
    const wall=materials.wall?.naturalWidth?texture(materials.wall):tex;
    const all=[...tiles.flat(),...exterior,...ridgeNodes,...walls.flat()];
    const left=Math.floor(Math.min(...all.map(p=>p.x)))-1,top=Math.floor(Math.min(...all.map(p=>p.y)))-1;
    const w=Math.ceil(Math.max(...all.map(p=>p.x)))-left+2,h=Math.ceil(Math.max(...all.map(p=>p.y)))-top+2;
    for(const p of all){p.x-=left;p.y-=top}
    if(!buffer){const canvas=document.createElement('canvas');buffer={canvas,ctx:canvas.getContext('2d')}}
    const buf=buffer;
    if(!(buf.w>=w&&buf.h>=h)){
      buf.w=Math.max(buf.w||0,w,854);buf.h=Math.max(buf.h||0,h,520);
      buf.canvas.width=buf.w;buf.canvas.height=buf.h;buf.image=buf.ctx.createImageData(buf.w,buf.h);
      buf.pixels=new Uint32Array(buf.image.data.buffer);buf.depth=new Float32Array(buf.w*buf.h);
    }
    buf.pixels.fill(0);buf.depth.fill(-Infinity);
    const quad=(q,material)=>{triangle(q[0],q[1],q[3],buf,material);triangle(q[1],q[2],q[3],buf,material)};
    for(let i=0;i<rim.indices.length;i+=3){
      const [a,b,c]=rim.indices.slice(i,i+3);
      triangle(exterior[a],exterior[b],exterior[c],buf,tex);
    }
    if(ridge)for(let i=0;i<rim.indices.length;i+=3){
      const [a,b,c]=rim.indices.slice(i,i+3);triangle(ridgeNodes[a],ridgeNodes[b],ridgeNodes[c],buf,ridge,true);
    }
    for(const q of tiles)quad(q,tex);
    for(const q of walls)quad(q,wall);
    buf.ctx.putImageData(buf.image,0,0,0,0,w,h);
    g.save();g.imageSmoothingEnabled=false;g.drawImage(buf.canvas,0,0,w,h,left/density,top/density,w/density,h/density);g.restore();
    return true;
  }
  return {forStage,visualSurface,perimeter,groundUV,draw,drawVisual};
})();
