// The same triangulated 10 × 10 world-space patch provides terrain, foot heights and touch picking.
const TerrainRelief=(()=>{
  const tables=new Map(),textures=new WeakMap(),surfaces=new Map();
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
  // A visual-only, continuous heightfield for the first coastal operation.
  // Its triangles, height interpolation, shade, grid and inverse projection
  // share the same samples. The battle engine never reads these elevations.
  function visualSurface(stage){
    if(stage!==1)return null;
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
      values[j*n+i]=base+fade*(15*bump(x,y,2.05,2.35,2.2,2.05)+12*bump(x,y,5.02,4.85,2.25,2.15)-9*bump(x,y,4.4,2.85,1.95,2.1));
    }
    const min=Math.min(...values),max=Math.max(...values);
    let maxSlope=0;
    for(let j=0;j<n-1;j++)for(let i=0;i<n-1;i++){
      const k=j*n+i,a=values[k],b=values[k+1],c=values[k+n],d=values[k+n+1];
      maxSlope=Math.max(maxSlope,Math.hypot(b-a,c-a)/step,Math.hypot(d-c,d-b)/step);
    }
    // With this slope bound the 42:23 projection is one-to-one for all
    // headings, including intermediate camera rotations. No hidden cells.
    if(maxSlope>=20)throw Error('Visual terrain slope exceeds picking bound');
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
    const result=Object.freeze({base,min,max,maxSlope,divisions,step,height,light});
    surfaces.set(stage,result);return result;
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
  function triangle(a,b,c,buf,material){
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
        if(z<buf.depth[k])continue;
        buf.depth[k]=z;buf.pixels[k]=material[(v|0)*texSize+(u|0)];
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
  function drawVisual(g,pt,stage,image,density=1){
    const field=visualSurface(stage);
    if(!field||!image?.naturalWidth)return false;
    const coords=[-1.5,-1.1,...Array.from({length:33},(_,i)=>-.5+i*.25),8.1,8.5];
    const n=coords.length,tex=texture(image);
    const nodes=coords.flatMap(y=>coords.map(x=>{
      const p=pt(x,y,0),z=field.height(x,y)*density;
      return {x:p.x*density,y:p.y*density-z,z,u:Math.max(0,Math.min(texSize-.001,(x+1.1)/9.2*(texSize-.001))),v:Math.max(0,Math.min(texSize-.001,(y+1.1)/9.2*(texSize-.001)))};
    }));
    const left=Math.floor(Math.min(...nodes.map(p=>p.x)))-1,top=Math.floor(Math.min(...nodes.map(p=>p.y)))-1;
    const w=Math.ceil(Math.max(...nodes.map(p=>p.x)))-left+2,h=Math.ceil(Math.max(...nodes.map(p=>p.y)))-top+2;
    for(const p of nodes){p.x-=left;p.y-=top}
    if(!buffer){const canvas=document.createElement('canvas');buffer={canvas,ctx:canvas.getContext('2d')}}
    const buf=buffer;
    if(!(buf.w>=w&&buf.h>=h)){
      buf.w=Math.max(buf.w||0,w,854);buf.h=Math.max(buf.h||0,h,520);
      buf.canvas.width=buf.w;buf.canvas.height=buf.h;buf.image=buf.ctx.createImageData(buf.w,buf.h);
      buf.pixels=new Uint32Array(buf.image.data.buffer);buf.depth=new Float32Array(buf.w*buf.h);
    }
    buf.pixels.fill(0);buf.depth.fill(-Infinity);
    for(let j=0;j<n-1;j++)for(let i=0;i<n-1;i++){
      const k=j*n+i;
      triangle(nodes[k],nodes[k+1],nodes[k+n],buf,tex);
      triangle(nodes[k+1],nodes[k+n+1],nodes[k+n],buf,tex);
    }
    buf.ctx.putImageData(buf.image,0,0,0,0,w,h);
    g.save();g.imageSmoothingEnabled=false;g.drawImage(buf.canvas,0,0,w,h,left/density,top/density,w/density,h/density);g.restore();
    return true;
  }
  return {forStage,visualSurface,draw,drawVisual};
})();
