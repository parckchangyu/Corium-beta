// CORIUM Three.js 3D presentation. The shipped JS simulation remains authoritative.
// The overlay canvas contains only tactical UI and text; all physical scene objects and effects are Three meshes.
globalThis.CoriumThree=(()=>{
  'use strict';
  const root=new URL('../../assets/three/',document.currentScript.src);
  const preview=!!globalThis.CORIUM_SKILL_PREVIEW, TAU=Math.PI*2, EL=Math.asin(23/42), PIX=42*Math.SQRT2, HEIGHT=PIX*Math.cos(EL);
  const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)), smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
  const fleet={union:[0x718e9d,0x263d4b,0x5ce8ff],black_comet:[0x8c4643,0x28242d,0xff854c],astra:[0x7eab82,0x304a40,0x97f6b5]};
  const regions=[{soil:0xaca578,cliff:0x646b52,water:0x174756,foam:0x519b9b},{soil:0xae755c,cliff:0x63443d,water:0x3e3439,foam:0x816053},{soil:0x668b5d,cliff:0x435e48,water:0x203e37,foam:0x51836c},{soil:0x81728d,cliff:0x4a405d,water:0x242035,foam:0x826ab1}];
  let T,raw,nativeTexture,shoreTexture,heightData,ready=false,problem='',last=null,instances=new Map(),loadState='loading';
  const meshes=new Map(), materials=new Map();
  function decode(buffer){
    const v=new DataView(buffer);let at=0;const take=n=>{if(at+n>v.byteLength)throw Error('Truncated Blender geometry');const p=at;at+=n;return p};
    const bytes=n=>new Uint8Array(buffer,take(n),n),text=n=>new TextDecoder().decode(bytes(n));
    const int=()=>v.getInt32(take(4),true),float=()=>v.getFloat32(take(4),true);
    if(text(8)!=='CORIUM3D'||int()!==1)throw Error('Native terrain header');
    const count=int();if(count!==56)throw Error('Native terrain material batch count '+count);
    let triangles=0;const groups=[];
    for(let k=0;k<count;k++){
      const len=int();if(len<1||len>4096)throw Error('Native material name');
      const name=text(len),rgb=[float(),float(),float()],painted=v.getUint8(take(1))===1,n=int(),ni=int();
      if(n<3||n>60000||ni!==n||ni%3)throw Error('Native terrain vertex count');
      const positions=new Float32Array(n*3),normals=new Float32Array(n*3),uv=new Float32Array(n*2),indices=new Uint16Array(ni);
      for(let i=0;i<n;i++){for(let a=0;a<3;a++)positions[i*3+a]=float();for(let a=0;a<3;a++)normals[i*3+a]=float();for(let a=0;a<2;a++)uv[i*2+a]=float()}
      for(let i=0;i<ni;i++){const index=int();if(index<0||index>=n)throw Error('Native terrain index');indices[i]=index}
      triangles+=ni/3;groups.push({name,rgb,painted,positions,normals,uv,indices});
    }
    if(at!==v.byteLength||triangles!==63516||!groups.some(g=>g.painted))throw Error('Native terrain provenance mismatch');
    return {groups,triangles};
  }
  const fetchOk=async name=>{const r=await fetch(new URL(name,root));if(!r.ok)throw Error(name+' HTTP '+r.status);return r};
  const load=(async()=>{
    try{
      T=await import(new URL('three.module.min.js',root).href);
      if(!preview){
        const [bin,manifest,tex]=await Promise.all([
          fetchOk('coastal.bytes').then(r=>r.arrayBuffer()),fetchOk('stage1.json').then(r=>r.json()),
          new T.TextureLoader().loadAsync(new URL('coastal-floor-v1301.png',root).href)]);
        raw=decode(bin);heightData=manifest.heights;
        if(manifest.schema!==1||manifest.version!=='1.241.0'||heightData?.length!==64||heightData.some(x=>!Number.isFinite(x)))throw Error('Coastal height data');
        nativeTexture=tex;tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;shoreTexture=makeShoreProfile(raw.groups);
      }
      ready=true;loadState='ready';globalThis.dispatchEvent(new Event('corium-three-ready'));
    }catch(e){problem=String(e.message||e);loadState='failed';console.error('[CORIUM THREE]',e)}
  })();
  function heightAt(x,y){
    if(!heightData||x<=0||y<=0||x>=7||y>=7)return 0;
    const i=Math.floor(x),j=Math.floor(y),u=smooth((x-i-.15)/.70),v=smooth((y-j-.15)/.70);
    return (heightData[j*8+i]*(1-u)+heightData[j*8+i+1]*u)*(1-v)+(heightData[(j+1)*8+i]*(1-u)+heightData[(j+1)*8+i+1]*u)*v;
  }
  const surfaceAPI={
    modeFor:stage=>stage===1&&!!heightData,
    resolveRotation:(_stage,rotation)=>rotation,
    surface:()=>({base:0,min:Math.min(...heightData),max:Math.max(...heightData),standingHeight:heightAt,height:heightAt,tileHeight:(x,y)=>heightData[Math.round(y)*8+Math.round(x)]||0,edges:[],levels:[0],divisions:12}),
    regularGrid:(plane,unproject)=>{
      const tileOutline=(x,y)=>[[x-.5,y-.5],[x+.5,y-.5],[x+.5,y+.5],[x-.5,y+.5]].map(p=>plane(...p));
      return {tileOutline,segments:(x,y)=>{const p=tileOutline(x,y);return p.map((a,i)=>[a,p[(i+1)%4]])},pick:(sx,sy)=>{const q=unproject(sx,sy),x=Math.floor(q.x+.5),y=Math.floor(q.y+.5);return x>=0&&x<8&&y>=0&&y<8?{x,y}:{x:-1,y:-1}}};
    }
  };
  const geom=(key,fn)=>{if(!meshes.has(key))meshes.set(key,fn());return meshes.get(key)};
  const box=()=>geom('box',()=>new T.BoxGeometry(1,1,1)),sphere=()=>geom('sphere',()=>new T.SphereGeometry(1,10,8)),crystal=()=>geom('crystal',()=>new T.OctahedronGeometry(1)),rock=()=>geom('rock',()=>new T.IcosahedronGeometry(1,0));
  const cylinder=()=>geom('cylinder',()=>new T.CylinderGeometry(1,1,1,9)),ring=()=>geom('ring',()=>new T.TorusGeometry(1,.045,5,32));
  function mat(color,emissive=false){const key=color+'/'+emissive;if(!materials.has(key))materials.set(key,new T.MeshStandardMaterial({color,roughness:.76,metalness:emissive?.18:.24,emissive:emissive?color:0,emissiveIntensity:emissive?.65:0}));return materials.get(key)}
  function part(parent,g,m,x,y,z,sx,sy,sz){const o=new T.Mesh(g,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
  function freeObject(o){const gs=new Set(),ms=new Set();o.traverse(x=>{if(x.userData.ownGeometry&&x.geometry)gs.add(x.geometry);if(x.userData.ownMaterial&&x.material)ms.add(x.material)});gs.forEach(g=>g.dispose());ms.forEach(m=>m.dispose());o.removeFromParent()}
  function ownMesh(group,g,m){const o=new T.Mesh(g,m);o.userData.ownGeometry=true;o.userData.ownMaterial=true;o.receiveShadow=true;group.add(o);return o}
  function setCamera(i,e,w,h){
    const a=(e.rotation||0)*Math.PI/2,co=Math.cos(a),si=Math.sin(a),k=PIX*e.scale,p=(e.plane||e.point)(3.5,3.5);
    const cam=i.camera;cam.position.set((co-si)/Math.SQRT2*Math.cos(EL)*30,Math.sin(EL)*30,(co+si)/Math.SQRT2*Math.cos(EL)*30);
    cam.lookAt(0,0,0);cam.left=-p.x/k;cam.right=(w-p.x)/k;cam.top=p.y/k;cam.bottom=-(h-p.y)/k;cam.updateProjectionMatrix();cam.updateMatrixWorld();
    i.w=w;i.h=h;
  }
  function height(e,x,y){return e.preview?0:(e.surface?.standingHeight(x,y)||0)/HEIGHT}
  function pos(e,x,y,lift=0){return new T.Vector3(x-3.5,height(e,x,y)+lift,y-3.5)}
  function unprojectDelta(e,dx,dy){
    const a=(e.rotation||0)*Math.PI/2,c=Math.cos(a),s=Math.sin(a),vx=dx/(42*e.scale),vy=dy/(23*e.scale);
    return {x:((c+s)*vx+(c-s)*vy)/2,y:((s-c)*vx+(c+s)*vy)/2};
  }
  function worldFoot(e,p,lane=null){
    if(lane==null)return pos(e,p.x,p.y);
    const at=e.point(p.x,p.y),f=CombatArt.foot(e,p.x,p.y,lane),d=unprojectDelta(e,f.x-at.x,f.y-at.y);
    return pos(e,p.x+d.x,p.y+d.y);
  }
  function makeInstance(input){
    const canvas=document.createElement('canvas');canvas.className='corium-three-world';canvas.dataset.renderer='three';canvas.setAttribute('aria-hidden','true');
    const css=getComputedStyle(input);canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;z-index:'+(css.zIndex==='auto'?'0':css.zIndex)+';';
    input.parentNode.insertBefore(canvas,input);input.style.background='transparent';input.style.position=css.position==='static'?'relative':css.position;input.style.zIndex=css.zIndex==='auto'?'0':css.zIndex;
    const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
    renderer.shadowMap.enabled=false; // geometry stays readable on mobile without expensive shadow-map passes
    const scene=new T.Scene();scene.background=new T.Color(0x152b34);
    const hemi=new T.HemisphereLight(0xc7e8ff,0x6b6859,2.05);scene.add(hemi);
    const key=new T.DirectionalLight(0xfff3dc,2.65);key.position.set(-6,12,8);scene.add(key);
    const rim=new T.DirectionalLight(0x97b8ef,.65);rim.position.set(5,5,-8);scene.add(rim);
    const camera=new T.OrthographicCamera(-10,10,10,-10,.1,150);
    const i={canvas,input,renderer,scene,camera,ground:new T.Group(),actors:new T.Group(),props:new T.Group(),fx:new T.Group(),actorsByUnit:new Map(),ships:[],effects:[],used:0,stage:null,frames:0,propKey:'',nativeTriangles:0,w:0,h:0,ratio:0};
    scene.add(i.ground,i.actors,i.props,i.fx);
    canvas.addEventListener('webglcontextlost',ev=>{ev.preventDefault();i.lost=true;problem='WebGL context lost';});
    canvas.addEventListener('webglcontextrestored',()=>{i.lost=false;problem='';});
    instances.set(input,i);return i;
  }
  // The existing sea level intersects the actual Blender V022 shell.
  // This profile only drives water color; it cannot alter any simulation cells.
  function makeShoreProfile(groups){
    const N=256,level=-1.08,radii=new Float32Array(N);
    for(const g of groups){
      if(!/shore blend|^Sandstone/.test(g.name))continue;
      const p=g.positions,ix=g.indices;
      for(let j=0;j<ix.length;j+=3){
        const points=[];
        for(let k=0;k<3;k++){
          const a=ix[j+k]*3,b=ix[j+(k+1)%3]*3;
          const h=p[a+1]-level,h2=p[b+1]-level;
          if(h*h2>=0)continue;
          const f=h/(h-h2);points.push([p[a]+(p[b]-p[a])*f,p[a+2]+(p[b+2]-p[a+2])*f]);
        }
        if(points.length!==2)continue;
        const [a,b]=points,n=Math.max(2,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.024));
        for(let k=0;k<=n;k++){
          const x=a[0]+(b[0]-a[0])*k/n,z=a[1]+(b[1]-a[1])*k/n;
          const at=Math.floor(((Math.atan2(z,x)/TAU+1)%1)*N)%N;
          radii[at]=Math.max(radii[at],Math.hypot(x,z));
        }
      }
    }
    const data=new Uint8Array(N);
    for(let j=0;j<N;j++){
      let r=radii[j];if(!r){for(let k=1;k<N;k++){const a=radii[(j+k)%N],b=radii[(j-k+N)%N];if(a||b){r=a&&b?(a+b)/2:a||b;break}}}
      data[j]=Math.round(clamp((r||6)/10)*255);
    }
    const tex=new T.DataTexture(data,N,1,T.RedFormat);tex.wrapS=T.RepeatWrapping;tex.minFilter=T.LinearFilter;tex.magFilter=T.LinearFilter;tex.needsUpdate=true;return tex;
  }
  function coastalWater(i){
    const m=new T.ShaderMaterial({uniforms:{t:{value:0},shore:{value:shoreTexture},deep:{value:new T.Color(0x163e50)},shallow:{value:new T.Color(0x387a82)},foam:{value:new T.Color(0xc0d5c1)}},
      vertexShader:'varying vec3 wp;void main(){wp=(modelMatrix*vec4(position,1.0)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader:'uniform float t;uniform sampler2D shore;uniform vec3 deep,shallow,foam;varying vec3 wp;\n'+
      'void main(){\n'+
        'vec2 p=wp.xz;float angle=fract(atan(p.y,p.x)/6.283185307+1.0);\n'+
        'float r=texture2D(shore,vec2(angle,0.5)).r*10.0;float d=length(p)-r;\n'+
        'float broad=0.5+0.25*sin(p.x*0.74+p.y*0.51-t*0.18)+0.16*sin(p.x*0.33-p.y*0.86+t*0.21);\n'+
        'float shallows=(1.0-smoothstep(-0.12,1.65,d))*0.78;\n'+
        'vec3 c=mix(deep*(0.86+0.30*broad),shallow,shallows);\n'+
        'float swell=sin(dot(p,vec2(2.0,5.7))+1.45*sin(p.x*0.92-p.y*0.31)-t*0.72);\n'+
        'float fine=sin(dot(p,vec2(-4.4,9.8))+1.0*sin(p.x*1.2+p.y*1.4)+t*0.52);\n'+
        'float cap=smoothstep(0.88,0.995,swell)*smoothstep(-0.18,0.72,sin(p.x*1.27-p.y*0.82+t*0.14));\n'+
        'c*=1.0+0.08*swell+0.028*fine;c=mix(c,foam,cap*0.085);\n'+
        'float edge=max(0.0,d)+0.045*sin(angle*81.6814+t*0.8)+0.025*sin(angle*151.0-t*0.43);\n'+
        'float surf=(1.0-smoothstep(0.025,0.15,abs(edge-0.13)))*smoothstep(-0.16,0.04,d);\n'+
        'float lace=(1.0-smoothstep(0.018,0.10,abs(edge-0.42-0.045*sin(t))))*smoothstep(-0.5,0.5,sin(angle*69.115+t*0.6));\n'+
        'c=mix(c,foam,surf*0.35+lace*0.14);gl_FragColor=vec4(c,1.0);\n'+
        '#include <colorspace_fragment>\n}'});
    const mesh=ownMesh(i.ground,new T.PlaneGeometry(100,100),m);mesh.rotation.x=-Math.PI/2;mesh.position.y=-1.08;i.water=m;
  }
  function coastMaterial(group){
    const name=group.name,color=new T.Color().setRGB(...group.rgb);
    const stone=[0x88765b,0x9e8a6c,0xb2a184,0x716658,0xc0ad8d];
    const kit=[0x706c5b,0x817461,0x9b886c,0x625f51,0xa29378];
    const sandstone=name.match(/Sandstone (\d)$/),rocks=name.match(/rock kit (\d)$/);
    if(sandstone)color.setHex(stone[Number(sandstone[1])%stone.length]);
    else if(rocks)color.setHex(kit[Number(rocks[1])%kit.length]);
    else if(/Dry ochre soil/.test(name))color.setHex(0xbba98a);
    else if(/Olive turf/.test(name))color.setHex(0x909b6c);
    else if(/Coastal meadow/.test(name))color.setHex(0x96a177);
    else if(/Wet intertidal rock|tidal stone/.test(name))color.setHex(0x5e766e);
    const material=new T.MeshStandardMaterial({color:group.painted?0xffffff:color,map:group.painted?nativeTexture:null,roughness:1,metalness:0,side:T.DoubleSide});
    if(!group.painted&&/Sandstone|rock kit|shore blend|pebble|stone plane/.test(name)){
      material.onBeforeCompile=shader=>{
        shader.vertexShader='varying vec3 vCoastRock;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvCoastRock=position;');
        shader.fragmentShader='varying vec3 vCoastRock;\n'+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+
        'float mineral=sin(vCoastRock.x*7.1+vCoastRock.z*5.6+sin(vCoastRock.y*14.0))*sin(vCoastRock.z*10.7-vCoastRock.y*17.2);\n'+
        'float fleck=sin(vCoastRock.x*83.0+vCoastRock.z*27.0)*sin(vCoastRock.y*70.0-vCoastRock.z*91.0);\n'+
        'diffuseColor.rgb*=1.0+0.048*mineral+0.023*fleck;');
      };
      material.customProgramCacheKey=()=> 'coast-mineral-v1301';
    }
    return material;
  }
  function createWater(i,style){
    const m=new T.ShaderMaterial({uniforms:{t:{value:0},base:{value:new T.Color(style.water)},foam:{value:new T.Color(style.foam)}},
      vertexShader:'varying vec3 wp;void main(){wp=(modelMatrix*vec4(position,1.0)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader:'uniform float t;uniform vec3 base;uniform vec3 foam;varying vec3 wp;void main(){float a=sin(wp.x*2.4+wp.z*1.2+t*.68)+sin(wp.x*.8-wp.z*2.0+t*.42);float b=sin(wp.x*8.0+wp.z*4.0+sin(wp.z*.8+t)*2.0+t*.8);float crest=smoothstep(1.5,1.95,a+.18*b);vec3 col=mix(base*.67,base*1.24,(a+2.0)*.25);gl_FragColor=vec4(mix(col,foam,crest*.44),1.0); #include <colorspace_fragment> }'.replace(' #include','\n#include').replace('fragment> }','fragment>\n}')});
    const mesh=ownMesh(i.ground,new T.PlaneGeometry(100,100),m);mesh.rotation.x=-Math.PI/2;mesh.position.y=-1.08;i.water=m;
  }
  function addNative(i){
    for(const group of raw.groups){
      const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(group.positions,3));g.setAttribute('normal',new T.BufferAttribute(group.normals,3));g.setAttribute('uv',new T.BufferAttribute(group.uv,2));g.setIndex(new T.BufferAttribute(group.indices,1));g.computeBoundingSphere();
      const m=coastMaterial(group);
      const o=ownMesh(i.ground,g,m);o.name='Blender V022 / '+group.name;
    }
    i.nativeTriangles=raw.triangles;
  }
  function makeSurface(i,e,style){
    const board=new T.Group();i.ground.add(board);
    const start=e.preview?{x:1,y:3,n:5}:{x:0,y:0,n:8};
    const surface=e.surface, tile=(x,y)=>e.preview?0:(surface?.tileHeight(x,y)||0)/HEIGHT;
    const a=[],colors=[],indices=[];let v=0;
    const c=new T.Color(style.soil),tmp=new T.Color();
    function quad(p,color){for(const xyz of p){a.push(...xyz);tmp.copy(color);colors.push(tmp.r,tmp.g,tmp.b)}indices.push(v,v+2,v+1,v,v+3,v+2);v+=4}
    for(let y=start.y;y<start.y+start.n;y++)for(let x=start.x;x<start.x+start.n;x++){
      const z=tile(x,y),X=x-3.5,Z=y-3.5;
      const tint=c.clone().multiplyScalar(.86+.19*((Math.sin(x*73+y*19+e.stage*3)+1)/2));
      quad([[X-.5,z,Z-.5],[X+.5,z,Z-.5],[X+.5,z,Z+.5],[X-.5,z,Z+.5]],tint);
      if(!e.preview){for(const [dx,dz] of [[1,0],[0,1],[-1,0],[0,-1]]){
        const next=tile(x+dx,y+dz);if(x+dx>=0&&x+dx<8&&y+dz>=0&&y+dz<8&&next>=z-.0001)continue;
        const bottom=(x+dx<0||x+dx>7||y+dz<0||y+dz>7)?-1.0:next;
        const xx=X+dx*.5,zz=Z+dz*.5,ux=dz*.5,uz=-dx*.5;
        quad([[xx-ux,z,zz-uz],[xx+ux,z,zz+uz],[xx+ux,bottom,zz+uz],[xx-ux,bottom,zz-uz]],new T.Color(style.cliff));
      }}
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(a,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();
    ownMesh(board,g,new T.MeshStandardMaterial({vertexColors:true,roughness:.94,side:T.DoubleSide}));
    if(!e.preview&&typeof TerrainRelief!=='undefined'){
      const rim=TerrainRelief.perimeter(e.stage);if(rim?.points&&rim?.indices){
        const p=[],rgb=[];for(const q of rim.points){p.push(q.x-3.5,q.z/HEIGHT,q.y-3.5);const t=c.clone().lerp(new T.Color(style.cliff),clamp((q.z-(surface?.base||0))/55)*.7);rgb.push(t.r,t.g,t.b)}
        const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));geo.setIndex(Array.from(rim.indices));geo.computeVertexNormals();ownMesh(board,geo,new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide}));
        if(rim.outer?.length){const wall=[];for(let n=0;n<rim.outer.length;n++){const a=rim.outer[n],b=rim.outer[(n+1)%rim.outer.length];wall.push(a.x-3.5,a.z/HEIGHT,a.y-3.5,b.x-3.5,b.z/HEIGHT,b.y-3.5,b.x-3.5,-1,b.y-3.5,a.x-3.5,a.z/HEIGHT,a.y-3.5,b.x-3.5,-1,b.y-3.5,a.x-3.5,-1,a.y-3.5)}const gg=new T.BufferGeometry();gg.setAttribute('position',new T.Float32BufferAttribute(wall,3));gg.computeVertexNormals();ownMesh(board,gg,new T.MeshStandardMaterial({color:style.cliff,roughness:1,side:T.DoubleSide}))}
      }
    }
  }
  function grid(i,e){
    // The 8x8 tactical datum is independent of visual hill heights.
    // 18 unique, perfectly straight lines share the exact camera and pick plane.
    if(e.stage===1&&e.master){
      const p=[];for(let k=0;k<=8;k++){const a=k-4;p.push(-4,0,a,4,0,a,a,0,-4,a,0,4)}
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));
      const line=new T.LineSegments(g,new T.LineBasicMaterial({color:0x233a31,transparent:true,opacity:.38,depthTest:false,depthWrite:false,toneMapped:false}));
      line.name='CORIUM logical 8x8 grid';line.renderOrder=30;line.userData.ownGeometry=line.userData.ownMaterial=true;i.ground.add(line);i.gridLine=line;return;
    }
    i.gridLine=null;
    const start=e.preview?{x:1,y:3,n:5}:{x:0,y:0,n:8},p=[];
    const n=start.n,gridHeight=(x,y,cx,cy)=>e.preview?0:e.master?height(e,x,y):(e.surface?.tileHeight(cx,cy)||0)/HEIGHT;
    for(let y=start.y;y<start.y+n;y++)for(let x=start.x;x<start.x+n;x++){
      const edges=[[[x-.5,y-.5],[x+.5,y-.5]],[[x+.5,y-.5],[x+.5,y+.5]],[[x+.5,y+.5],[x-.5,y+.5]],[[x-.5,y+.5],[x-.5,y-.5]]];
      for(const [a,b] of edges)for(let j=0;j<4;j++)for(const t of [j/4,(j+1)/4]){const u=a[0]+(b[0]-a[0])*t,v=a[1]+(b[1]-a[1])*t;p.push(u-3.5,gridHeight(u,v,x,y)+.025,v-3.5)}
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    const line=new T.LineSegments(g,new T.LineBasicMaterial({color:0x263b33,transparent:true,opacity:.56}));line.userData.ownGeometry=line.userData.ownMaterial=true;i.ground.add(line);
  }
  function clearGroup(group){for(const o of [...group.children])freeObject(o)}
  function terrain(i,e){
    if(i.stage===e.stage)return;
    clearGroup(i.ground);clearGroup(i.props);clearGroup(i.actors);i.actorsByUnit.clear();i.ships=[];i.propKey='';i.nativeTriangles=0;i.stage=e.stage;
    const style=e.preview?{soil:0x557079,cliff:0x304551,water:0x10232c,foam:0x354c59}:regions[clamp(Math.floor((e.stage-1)/5),0,3)];
    if(e.stage===1&&raw){coastalWater(i);addNative(i)}else {createWater(i,style);makeSurface(i,e,style)}
    grid(i,e);
  }
  function shipModel(faction){
    const [armor,dark,glow]=fleet[faction]||fleet.union,g=new T.Group();
    const body=part(g,box(),mat(armor),0,.10,0,1.0,.27,2.45);part(g,box(),mat(dark),0,-.055,0,.82,.13,2.15);
    for(const s of [-1,1]){
      const wing=part(g,box(),mat(armor),s*.61,.09,-.16,.48,.13,1.64);wing.rotation.y=s*.16;
      part(g,box(),mat(dark),s*.55,.16,-.42,.29,.20,1.02);
      part(g,box(),mat(glow,true),s*.55,.045,-1.0,.25,.09,.18);
      part(g,box(),mat(glow,true),s*.39,.255,.35,.06,.04,1.28);
    }
    part(g,box(),mat(dark),0,.29,.35,.52,.20,.92);
    part(g,box(),mat(glow,true),0,.405,.55,.43,.06,.25);
    const nose=part(g,crystal(),mat(armor),0,.12,1.13,.48,.19,.43);
    if(faction==='astra'){for(const s of [-1,1]){const leaf=part(g,crystal(),mat(armor),s*.62,.2,.35,.45,.20,.95);leaf.rotation.y=s*.45}}
    if(faction==='black_comet')for(const s of [-1,1]){const tooth=part(g,crystal(),mat(dark),s*.32,.2,1.1,.2,.25,.6);tooth.rotation.z=s*.18}
    return g;
  }
  function ships(i,e,current,time,showcase){
    if(e.preview)return;
    for(let side=0;side<2;side++){
      const faction=current.teams[side];let row=i.ships[side];
      if(!row||row.faction!==faction){if(row)freeObject(row.g);const g=shipModel(faction);i.actors.add(g);row=i.ships[side]={g,faction}}
      const p=TerritosWorld.pose(e,side),base=e.plane(p.wx,p.wy);
      const offset=unprojectDelta(e,p.x-base.x,0),sink=!showcase&&current.carrierHP?.[side]<=0?clamp((time-current.elapsed)/1.15):0;
      row.g.position.set(p.wx-3.5+offset.x,(base.y-p.y)/e.scale/HEIGHT+(p.lift||0)/HEIGHT+.12+(e.reduced?0:Math.sin(time*1.7+side)*.035)-sink*.48,p.wy-3.5+offset.y);
      row.g.rotation.set(sink*.22,Math.atan2(p.wx-3.5,p.wy-3.5)+Math.PI/2,p.roll||0);
    }
  }
  function actorModel(u,faction){
    const [armor,dark,glow]=fleet[faction]||fleet.union,g=new T.Group(),body=new T.Group();g.add(body);
    const troop=!u.id,scale=troop?.67:1,variant=Number((u.id||'00').slice(1))||u.variant||0;
    const broad=u.role==='수호'||variant%5===1?1.18:variant%5===4?.86:1;
    const chest=part(body,box(),mat(armor),0,.44,0,.31*broad,.34,.22);
    part(body,box(),mat(dark),0,.25,0,.24,.15,.19);
    part(body,sphere(),mat(armor),0,.72,0,.125,.135,.12);
    part(body,box(),mat(glow,true),0,.731,.107,.17,.05,.04);
    part(body,box(),mat(glow,true),0,.50,.122,.10,.06,.035);
    const limbs=[];
    for(const s of [-1,1]){
      const arm=new T.Group();arm.position.set(s*.21*broad,.53,0);body.add(arm);
      part(arm,box(),mat(dark),0,-.105,0,.105,.23,.11);
      part(arm,box(),mat(armor),0,-.016,0,.17,.13,.17);
      part(arm,box(),mat(armor),0,-.23,.025,.12,.12,.13);
      const leg=new T.Group();leg.position.set(s*.095,.245,0);body.add(leg);
      part(leg,box(),mat(dark),0,-.10,0,.115,.22,.12);
      part(leg,box(),mat(armor),0,-.215,.035,.14,.10,.19);
      limbs.push({arm,leg,s});
    }
    const weapon=typeof EliteWeapons!=='undefined'&&u.id?EliteWeapons.type(u.id):'tool';
    const hand=limbs[1].arm,melee=u.attack_type==='근접'||['shield','fist','hammer','blade','spear','hook','twin','baton'].includes(weapon);
    if(weapon==='shield'){part(limbs[0].arm,box(),mat(armor),-.035,-.13,.11,.23,.33,.08);part(limbs[0].arm,box(),mat(glow,true),-.035,-.13,.16,.065,.24,.035)}
    else if(melee){part(hand,box(),mat(dark),0,-.25,.14,.075,.08,.27);part(hand,box(),mat(glow,true),0,-.25,.33,.065,.04,weapon==='spear'?.43:.28)}
    else {part(hand,box(),mat(dark),0,-.19,.14,.11,.12,.34);part(hand,box(),mat(glow,true),0,-.15,.24,.065,.045,.19)}
    if(faction==='astra'){for(const s of [-1,1]){const horn=part(body,crystal(),mat(armor),s*.14,.75,-.02,.065,.20,.09);horn.rotation.z=-s*.35}}
    if(faction==='black_comet'){const antenna=part(body,box(),mat(glow,true),.12,.82,-.055,.025,.18,.025);antenna.rotation.z=-.3}
    if(faction==='union')part(body,box(),mat(dark),0,.44,-.145,.22,.25,.10);
    const cargo=part(body,crystal(),mat(0xc67cf6,true),0,.37,-.20,.13,.18,.13);cargo.visible=false;
    const outline=part(g,ring(),mat(u.side?0xff896f:0x7ce6ef,true),0,.025,0,.26,.26,.26);outline.rotation.x=Math.PI/2;
    g.scale.setScalar(scale);
    return {g,body,limbs,cargo,outline,melee,scale};
  }
  function actors(i,e,current,time,showcase){
    const live=[...(current.captains||[]).filter(u=>u.live!==false),...(current.troops||[]).filter(u=>u.hp>0)],keep=new Set(live);
    for(const [u,row] of i.actorsByUnit)if(!keep.has(u)){freeObject(row.g);i.actorsByUnit.delete(u)}
    for(const u of live){
      const faction=u.faction||current.teams[u.side],troop=!u.id;
      let row=i.actorsByUnit.get(u);if(!row){row=actorModel(u,faction);i.actorsByUnit.set(u,row);i.actors.add(row.g)}
      const p=showcase?u:CombatArt.position(u,time),lane=troop?(u.lane??u.variant):null,q=worldFoot(e,p,lane);
      const age=time-(u.entryAt??-100);
      if(!e.preview&&!troop&&!showcase&&!e.reduced&&age>=0&&age<.58&&u.stepAt==null){
        const h=TerritosWorld.pose(e,u.side),t=smooth(age/.58);q.x=(h.wx-3.5)*(1-t)+q.x*t;q.z=(h.wy-3.5)*(1-t)+q.z*t;q.y+=Math.sin(t*Math.PI)*.15;
      }
      row.g.position.copy(q);const from=troop?{x:u.ix,y:u.iy}:{x:u.sx,y:u.sy};
      let aim=u.strike&&time-u.strike.at<.45?{x:u.strike.tx,y:u.strike.ty}:p.moving?{x:u.x,y:u.y}:u.order?.to;
      if(troop&&u.mode==='mining'&&current.mines[u.mine])aim={x:current.mines[u.mine][0],y:current.mines[u.mine][1]};
      if(aim&&Number.isFinite(aim.x)&&Number.isFinite(aim.y)){const dx=aim.x-(p.moving?p.x:u.x),dz=aim.y-(p.moving?p.y:u.y);if(Math.hypot(dx,dz)>.001)row.g.rotation.y=Math.atan2(dx,dz)}
      else if(Number.isFinite(from.x)&&Number.isFinite(from.y)&&Math.hypot(u.x-from.x,u.y-from.y)>.01)row.g.rotation.y=Math.atan2(u.x-from.x,u.y-from.y);
      else if(!row.faced)row.g.rotation.y=u.side?Math.PI:0;
      row.faced=true;
      const motion=e.reduced?0:Math.sin(time*(p.moving?15:3)+(u.serial||0)),walk=p.moving?motion*.56:0;
      const shotAge=time-(u.strike?.at??-100),strike=shotAge>=0&&shotAge<.38?Math.sin(Math.PI*shotAge/.38):0;
      const mining=troop&&u.mode==='mining'&&!e.reduced?Math.sin(time*9+(u.serial||0))*.65:0;
      row.body.position.y=e.reduced?0:p.moving?Math.abs(motion)*.035:motion*.012;
      row.body.rotation.z=(time-(u.impact?.at??-10)<.15)?.12:0;
      for(const l of row.limbs){l.leg.rotation.x=l.s*walk;l.arm.rotation.x=-l.s*walk+(l.s===1?-strike*(row.melee?1.8:.8)-mining:0)}
      row.cargo.visible=!!u.carry;row.outline.visible=!showcase;
    }
  }
  function props(i,e,current,time){
    const list=[...(current.mines||[]).map(p=>({kind:'mine',x:p[0],y:p[1]})),...(current.obstacles||[]).filter(p=>!e.preview||(p[0]>=1&&p[0]<=5&&p[1]>=3&&p[1]<=7)).map(p=>({kind:'rock',x:p[0],y:p[1]}))];
    for(const r of current.environment?.rocks||[])if(!list.some(p=>p.x===r.x&&p.y===r.y))list.push({kind:'rock',x:r.x,y:r.y});
    const key=JSON.stringify(list);if(key!==i.propKey){clearGroup(i.props);i.propKey=key;
      for(const p of list){const g=new T.Group();i.props.add(g);g.position.copy(pos(e,p.x,p.y));g.name=p.kind+':'+p.x+','+p.y;
        if(p.kind==='mine'){
          part(g,rock(),mat(0x51455a),0,.09,0,.37,.13,.34);
          for(let n=0;n<5;n++){const a=n*2.4,r=n?.20:0;const c=part(g,crystal(),mat(n%2?0xc8a0f4:0x9a55e8,true),Math.cos(a)*r,.20+(n?0:.12),Math.sin(a)*r,.11,n?.25:.38,.11);c.rotation.z=Math.sin(a)*.26}
        }else{for(let n=0;n<3;n++){const a=n*2.4;part(g,rock(),mat(regions[clamp(Math.floor((e.stage-1)/5),0,3)]?.cliff||0x61717d),Math.cos(a)*.16,.17,Math.sin(a)*.14,.30,.34,.28)}}
      }
    }
    i.props.children.forEach((g,n)=>{if(list[n]?.kind==='mine')g.children.forEach((m,j)=>{if(j)m.rotation.y=e.reduced?0:time*.42+j})});
  }
  function effect(i,g,color,opacity){
    if(i.used>=220)return null;let m=i.effects[i.used++];
    if(!m){m=new T.Mesh(g,new T.MeshBasicMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending}));i.fx.add(m);i.effects.push(m)}
    m.geometry=g;m.material.color.set(color);m.material.opacity=clamp(opacity);m.visible=true;m.rotation.set(0,0,0);m.scale.set(1,1,1);return m;
  }
  function pulse(i,p,color,r,opacity,vertical=false){const m=effect(i,ring(),color,opacity);if(!m)return;m.position.copy(p);m.scale.setScalar(Math.max(.035,r));if(!vertical)m.rotation.x=Math.PI/2}
  function spark(i,p,color,r,opacity){const m=effect(i,crystal(),color,opacity);if(m){m.position.copy(p);m.scale.setScalar(Math.max(.015,r))}}
  function beam(i,a,b,color,r,opacity){const d=b.clone().sub(a),len=d.length();if(len<.001)return;const m=effect(i,cylinder(),color,opacity);if(m){m.position.copy(a).addScaledVector(d,.5);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());m.scale.set(r,len,r)}}
  function fx(i,e,current,time,shots){
    i.used=0;
    const tone=side=>side?0xffa06f:0x8ae8ff;
    const point=(x,y,h=.3)=>pos(e,x,y,h);
    for(const sh of shots||[]){
      if(!Number.isFinite(sh.x)||!Number.isFinite(sh.tx))continue;
      const t=clamp(1-(sh.life||0)/(sh.duration||.35)),color=sh.result==='predicted'?0xffd178:(fleet[sh.faction]||fleet.union)[2];
      const a=point(sh.x,sh.y,.48),b=point(sh.tx,sh.ty,.40);
      if(sh.kind==='근접'){pulse(i,b,color,.22+t*.42,(1-t)*.84,true)}
      else {const end=a.clone().lerp(b,clamp(t*3));beam(i,a.clone().lerp(end,Math.max(0,t-.22)),end,color,.024*(1-t*.7),.88*(1-t))}
      pulse(i,b,color,.12+.34*t,(1-t)*.7,true);
    }
    for(const c of current.skillCues||[]){
      const age=time-c.at,t=age/1.05;if(t<0||t>=1||c.effect==='trap'&&c.side&&c.phase!=='impact')continue;
      if(!Number.isFinite(c.x)||!Number.isFinite(c.y))continue;
      const color=tone(c.side),a=point(c.src?.x??c.x,c.src?.y??c.y,.5),b=point(c.x,c.y,.08),rad=Math.max(.5,Number(c.radius)||.7);
      const type=c.effect||'damage',op=(1-t)*.92;
      if(c.phase==='cast'){pulse(i,a,color,.15+t*.45,op,true);continue}
      if(['dash','evade','push','pull','swap','evac'].includes(type)){beam(i,a,b.clone().add(new T.Vector3(0,.3,0)),color,.06*(1-t)+.01,op);pulse(i,b,color,.15+t*.55,op)}
      else if(['orbital','bomb','burst'].includes(type)){beam(i,b.clone().add(new T.Vector3(0,3*(1-t)+.4,0)),b,color,.11*(1-t)+.02,op);pulse(i,b,color,.2+rad*t,op);pulse(i,b.clone().add(new T.Vector3(0,.18,0)),0xffedbd,.1+rad*t*.72,op)}
      else if(['heal','grove','boost','shield','cover','overdrive'].includes(type)){const green=type==='heal'||type==='grove'?0x9affae:color;pulse(i,b,green,.28+rad*t*.8,op);for(let n=0;n<5;n++){const a=n*TAU/5; spark(i,b.clone().add(new T.Vector3(Math.cos(a)*.28,t*.85,Math.sin(a)*.28)),green,.065*(1-t),op)}}
      else if(['wall','bind','trap','mark'].includes(type)){pulse(i,b,color,rad*.65,op);for(let n=0;n<4;n++){const a=n*TAU/4;beam(i,b.clone().add(new T.Vector3(Math.cos(a)*.45,0,Math.sin(a)*.45)),b.clone().add(new T.Vector3(Math.cos(a)*.45,.65*(1-t),Math.sin(a)*.45)),color,.025,op)}}
      else {beam(i,a,b.clone().add(new T.Vector3(0,.25,0)),color,.045*(1-t)+.01,op);pulse(i,b,color,.2+rad*t,op)}
      if(!e.reduced&&globalThis.CORIUM_VIEW?.particles!==false)for(let n=0;n<7;n++){const a=n*2.4+(c.at||0),r=.1+t*rad;spark(i,b.clone().add(new T.Vector3(Math.cos(a)*r,Math.sin(t*Math.PI)*(.25+n*.045),Math.sin(a)*r)),color,.045*(1-t),op)}
    }
    for(const z of current.zones||[]){const side=z.side??z.source?.side??0;if(z.effect==='trap'&&side)continue;if(!Number.isFinite(z.x)||!Number.isFinite(z.y))continue;pulse(i,point(z.x,z.y,.07),tone(side),Math.max(.38,z.radius??z.s?.radius??.5),.30)}
    for(const c of current.passiveCues||[]){const t=(time-c.at)/.9;if(t>=0&&t<1&&Number.isFinite(c.x))pulse(i,point(c.x,c.y,.32+t*.4),c.type==='plunder'?0xe1a5ff:0xa8ffc0,.18+.32*t,(1-t)*.65,true)}
    for(const [u,c] of current.damageCues||[]){const t=(time-c.at)/.48;if(t>=0&&t<1&&Number.isFinite(u.x))pulse(i,point(u.x,u.y,.36),0xffba91,.15+.27*t,(1-t)*.68,true)}
    for(const c of current.deliveryCues||[]){const t=(time-c.at)/.75;if(t>=0&&t<1)spark(i,point(c.x,c.y,.3+t*.7),0xe6a6ff,.09*(1-t),1-t)}
    for(const c of current.environment?.cues||[]){const t=(time-c.at)/.9;if(t>=0&&t<1)pulse(i,point(c.x,c.y,.07),c.type==='pulse'?0xe7b3ff:0xffce92,.3+t*(c.size||1),1-t)}
    for(const u of current.fallen||[]){const t=(time-u.at)/.9;if(t>=0&&t<1){pulse(i,point(u.x,u.y,.08),0xffb093,.25+t*.65,(1-t)*.6);for(let n=0;n<5;n++){const a=n*2.4;spark(i,point(u.x+Math.cos(a)*t*.5,u.y+Math.sin(a)*t*.5,.12+Math.sin(t*Math.PI)*.3),0xffcf9b,.055*(1-t),1-t)}}}
    // Visualize persistent barriers, actual mining and cargo receipts, and hull events.
    for(const key of current.wallCells||[]){const x=key%8,y=Math.floor(key/8);if(!Number.isFinite(x)||!Number.isFinite(y))continue;const m=effect(i,box(),0x91d9ff,.23);if(m){m.position.copy(point(x,y,.36));m.scale.set(.88,.72,.88)}}
    for(const u of current.troops||[]){
      if(u.hp<=0)continue;
      const chip=(time-(u.chippedAt??-10))/.27,unload=(time-(u.unloadedAt??-10))/.42;
      if(chip>=0&&chip<1&&current.mines?.[u.mine]&&!e.reduced){const [x,y]=current.mines[u.mine];for(let n=0;n<4;n++){const a=n*2.4;const p=point(x+Math.cos(a)*chip*.38,y+Math.sin(a)*chip*.38,.25+Math.sin(chip*Math.PI)*.22);spark(i,p,0xe4b8ff,.045*(1-chip),1-chip)}}
      if(unload>=0&&unload<1&&i.ships[u.side]){const a=point(u.x,u.y,.3),b=i.ships[u.side].g.position.clone().add(new T.Vector3(0,.25,0));spark(i,a.lerp(b,smooth(unload)).add(new T.Vector3(0,Math.sin(unload*Math.PI)*.35,0)),0xd3a1ff,.075,1-unload*.7)}
    }
    for(const side of [0,1]){const ship=i.ships[side]?.g;if(!ship)continue;
      const hit=current.hullHits?.[side],age=(time-(hit?.at??-10))/.42,p=ship.position.clone().add(new T.Vector3(0,.2,0));
      if(age>=0&&age<1){pulse(i,p,0xffab70,.4+age*.8,1-age);if(hit?.from)beam(i,point(hit.from.x,hit.from.y,.42),p,0xffcb8e,.025,(1-age)*.7)}
      if(current.carrierHP?.[side]===0&&current.phase==='ended'){const t=clamp((time-current.elapsed)/.8);for(let n=0;n<10;n++){const a=n*2.4;spark(i,p.clone().add(new T.Vector3(Math.cos(a)*t,Math.sin(t*Math.PI)*.7,Math.sin(a)*t)),0xffbf77,.07*(1-t),1-t)}}
    }
    for(let n=i.used;n<i.effects.length;n++)i.effects[n].visible=false;
  }
  function begin(input,w,h,ratio,e,current,time,showcase,shots){
    const g=input.getContext('2d',{alpha:true});if(!g)return null;
    if(input.width!==Math.round(w*ratio))input.width=Math.round(w*ratio);if(input.height!==Math.round(h*ratio))input.height=Math.round(h*ratio);
    g.setTransform(ratio,0,0,ratio,0,0);g.clearRect(0,0,w,h);
    if(!ready){g.fillStyle='#d0e3e7';g.font='14px system-ui';g.textAlign='center';g.fillText(problem?'3D renderer: '+problem:'3D 전장 불러오는 중',w/2,h/2);return null}
    try{
      const i=instances.get(input)||makeInstance(input);last=i;if(i.lost)return null;
      if(i.w!==w||i.h!==h||i.requestedRatio!==ratio){i.requestedRatio=ratio;i.ratio=Math.min(ratio,2,Math.sqrt(2400000/(w*h)));i.renderer.setPixelRatio(i.ratio);i.renderer.setSize(w,h,false)}
      setCamera(i,e,w,h);terrain(i,e);i.water.uniforms.t.value=e.reduced?0:time;
      ships(i,e,current,time,showcase);actors(i,e,current,time,showcase);props(i,e,current,time);fx(i,e,current,time,shots);
      i.e=e;i.current=current;i.renderer.render(i.scene,i.camera);i.frames++;
      return g;
    }catch(err){if(problem!==String(err.message||err)){problem=String(err.message||err);console.error('[CORIUM THREE]',err)}g.fillStyle='#fff';g.font='14px system-ui';g.fillText('3D renderer: '+problem,10,25);return null}
  }
  function gridInfo(){
    const i=last,a=i?.gridLine?.geometry.getAttribute('position');if(!a)return null;
    const points=[];for(let j=0;j<a.count;j++)points.push({x:a.getX(j)+3.5,y:a.getZ(j)+3.5,z:a.getY(j)});
    return {columns:8,rows:8,cells:64,segments:a.count/2,points,material:'coastal-v1301'};
  }
  function state(){const i=last;return {mode:problem?'failed':ready?'three':'loading',reason:problem,loadState,revision:T?.REVISION??null,frames:i?.frames||0,stage:i?.stage??null,nativeTriangles:i?.nativeTriangles||0,nativeBatches:raw?.groups.length||0,actors:i?.actorsByUnit.size||0,props:i?.props.children.length||0,ships:i?.ships.length||0,effects:i?.used||0,triangles:i?.renderer.info.render.triangles||0,drawCalls:i?.renderer.info.render.calls||0,bufferPixels:i?i.canvas.width*i.canvas.height:0,directDisplay:!!i?.canvas.isConnected,legacyFrames:0,pixiLoaded:!!globalThis.PIXI}};
  function projected(x,y,z=0){if(!last)return null;const p=new T.Vector3(x-3.5,z,y-3.5).project(last.camera);return {x:(p.x+1)*last.w/2,y:(1-p.y)*last.h/2}}
  function release(input){const i=instances.get(input);if(!i)return;clearGroup(i.ground);clearGroup(i.actors);clearGroup(i.props);for(const o of i.effects)o.material.dispose();i.renderer.dispose();i.canvas.remove();instances.delete(input);if(last===i)last=null}
  function dispose(){for(const input of [...instances.keys()])release(input);meshes.forEach(x=>x.dispose());materials.forEach(x=>x.dispose());nativeTexture?.dispose();shoreTexture?.dispose();meshes.clear();materials.clear();last=null}
  addEventListener('pagehide',ev=>{if(!ev.persisted)dispose()});
  return Object.freeze({begin,state,projected,release,dispose,surfaceAPI,load,gridInfo});
})();
