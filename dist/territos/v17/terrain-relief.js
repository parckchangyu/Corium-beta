// The same triangulated 10 × 10 world-space patch provides terrain, foot heights and touch picking.
const TerrainRelief=(()=>{
  const tables=new Map(),textures=new WeakMap();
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
  function texture(image){
    if(!textures.has(image)){
      const canvas=document.createElement('canvas');canvas.width=canvas.height=texSize;
      const g=canvas.getContext('2d',{willReadFrequently:true});g.drawImage(image,0,0,texSize,texSize);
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
  // Orbit uses the same vertices, diagonal splits and depth order as the CPU bake.
  // Keep one small GPU surface across maps. A lost or unavailable context uses the rasterizer below.
  let orbit;
  function orbitSurface(){
    if(orbit!==undefined)return orbit;
    orbit=null;
    const target=document.createElement('canvas');
    target.width=864;target.height=540;
    const gl=target.getContext('webgl',{alpha:true,antialias:false,depth:true,preserveDrawingBuffer:false});
    if(!gl)return null;
    function shader(type,source){
      const sh=gl.createShader(type);gl.shaderSource(sh,source);gl.compileShader(sh);return sh;
    }
    const program=gl.createProgram();
    gl.attachShader(program,shader(gl.VERTEX_SHADER,
      'attribute vec3 vertex; uniform vec2 origin,across,along,extent; varying vec2 uv; void main(){uv=vertex.xy; vec2 p=origin+across*uv.x+along*uv.y-vec2(0.,vertex.z); gl_Position=vec4(2.*p.x/extent.x-1.,1.-2.*p.y/extent.y,-vertex.z/256.,1.);}'));
    gl.attachShader(program,shader(gl.FRAGMENT_SHADER,
      'precision mediump float; varying vec2 uv; uniform sampler2D ground; void main(){gl_FragColor=texture2D(ground,uv);}'));
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))return null;
    gl.useProgram(program);
    const index=[];
    for(let y=0;y<stride-1;y++)for(let x=0;x<stride-1;x++){
      const i=y*stride+x;index.push(i,i+1,i+stride,i+1,i+stride+1,i+stride);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(index),gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    const vertex=gl.getAttribLocation(program,'vertex');
    gl.enableVertexAttribArray(vertex);gl.vertexAttribPointer(vertex,3,gl.FLOAT,false,0,0);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    for(const flag of [gl.TEXTURE_MAG_FILTER,gl.TEXTURE_MIN_FILTER])gl.texParameteri(gl.TEXTURE_2D,flag,gl.NEAREST);
    for(const flag of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,flag,gl.CLAMP_TO_EDGE);
    gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
    const [origin,across,along,extent]=['origin','across','along','extent'].map(k=>gl.getUniformLocation(program,k));
    gl.uniform2f(extent,target.width,target.height);
    let material;
    orbit=(g,a,b,c,left,top,image,field)=>{
      if(gl.isContextLost())return false;
      if(image!==material){
        const verts=new Float32Array(stride*stride*3);
        field.heights.forEach((z,i)=>{verts[i*3]=(i%stride)/(stride-1);verts[i*3+1]=Math.floor(i/stride)/(stride-1);verts[i*3+2]=z});
        gl.bufferData(gl.ARRAY_BUFFER,verts,gl.STATIC_DRAW);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
        material=image;
      }
      gl.uniform2f(origin,a.x-left,a.y-top);gl.uniform2f(across,b.x-a.x,b.y-a.y);gl.uniform2f(along,c.x-a.x,c.y-a.y);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.drawElements(gl.TRIANGLES,index.length,gl.UNSIGNED_SHORT,0);
      g.drawImage(target,left,top);return true;
    };
    return orbit;
  }
  let buffer;
  function draw(g,pt,stage,image,density=1){
    if(!image?.naturalWidth)return;
    const field=forStage(stage),a=pt(-1.5,-1.5),b=pt(8.5,-1.5),c=pt(-1.5,8.5),d=pt(8.5,8.5);
    for(const corner of [a,b,c,d]){corner.x*=density;corner.y*=density}
    const left=Math.floor(Math.min(a.x,b.x,c.x,d.x)),top=Math.floor(Math.min(a.y,b.y,c.y,d.y)-field.max*density-1);
    const w=Math.ceil(Math.max(a.x,b.x,c.x,d.x))-left+1,h=Math.ceil(Math.max(a.y,b.y,c.y,d.y))-top+1;
    if(density===1&&w<=864&&h<=540&&orbitSurface()?.(g,a,b,c,left,top,image,field))return;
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
  return {forStage,draw};
})();
