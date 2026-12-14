// Season 1. The simulation owns every coordinate, durable rock and event.
// All dimensions are in cells, including the orthographic Blender projection.
const keys=['quay','quarry','grove','core'];
const unit=42*Math.SQRT2*Math.cos(Math.asin(23/42));
const tau=Math.PI*2,clamp=x=>Math.min(1,Math.max(0,x));
const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
const turn=n=>((n%4)+4)%4;
const index=stage=>Math.floor((stage-1)/5);
// Weathered joins dip below the moss. Coordinates use the centred board frame.
// Blender reads this same profile for the reference projection. Leave all
// landing approaches and the centres of the 64 cells at their authored datum.
export function groveProfile(x,z){
  const a=Math.abs(x-Math.round(x)), b=Math.abs(z-Math.round(z));
  const margin=ease((3.5-Math.max(Math.abs(x),Math.abs(z)))/.45);
  const wear=.57+.22*Math.sin(2.7*x+1.65*z)+.16*Math.cos(3.12*z-1.6*x)+.1*Math.sin(9.7*x-7.3*z);
  const corner=ease((.35-a-b)/.28);
  const edge=ease(1-Math.min(a,b)/(.17+.07*wear));
  const hollow=(.48+wear)*edge+.65*corner;
  return {hollow,drop:margin*hollow};
}

const fields=new Map();
export function surface(stage){
  if(fields.has(stage))return fields.get(stage);
  const table=TerrainRelief.visualSurface(stage);
  const tileHeight=(x,y)=>table.tileHeight(x,y)-table.base;
  const grove=index(stage)===2;
  function sample(x,y){
    if(x<=0||y<=0||x>=7||y>=7)return 0;
    const i=Math.floor(x),j=Math.floor(y),a=ease((x-i-.13)/.74),b=ease((y-j-.13)/.74);
    const bed=(1-b)*((1-a)*tileHeight(i,j)+a*tileHeight(i+1,j))+b*((1-a)*tileHeight(i,j+1)+a*tileHeight(i+1,j+1));
    return grove?bed-groveProfile(x-3.5,y-3.5).drop:bed;
  }
  // Cache the sculpted grid once per stage. Walking samples only blend
  // adjacent vertices, so the wear functions never run in the frame loop.
  const sculpt=grove?Float64Array.from({length:85*85},(_,k)=>sample(k%85/12,Math.floor(k/85)/12)):null;
  // Interpolate the same triangles the GPU rasterizes, including on slopes.
  function height(x,y){
    if(x<=0||y<=0||x>=7||y>=7)return 0;
    const col=Math.floor(x*12),row=Math.floor(y*12),i=col/12,j=row/12,d=1/12,u=(x-i)*12,v=(y-j)*12;
    const k=row*85+col;
    const a=sculpt?sculpt[k]:sample(i,j),b=sculpt?sculpt[k+1]:sample(i+d,j);
    const c=sculpt?sculpt[k+85]:sample(i,j+d),f=sculpt?sculpt[k+86]:sample(i+d,j+d);
    return u+v<=1?a+u*(b-a)+v*(c-a):f+(1-u)*(c-f)+(1-v)*(b-f);
  }
  const levels=table.levels.map(h=>h-table.base);
  const result={tileHeight,height,standingHeight:height,base:0,min:Math.min(...levels),max:Math.max(...levels),levels,edges:[],divisions:12};
  fields.set(stage,result);return result;
}

// One continuous mesh. The rim is outside the logical grid. The reference
// height drives the UVs, the current operation's height drives actual depth.
function terrainGeometry(T,stage){
  const id=index(stage),ref=surface(5*id+1),live=surface(stage);
  const coord=Array.from({length:97},(_,i)=>i/12-4);
  for(let j=1;j<=28;j++){const r=4+.125*j;coord.unshift(-r);coord.push(r)}
  for(const r of [8,9,11,14,18,24,32]){coord.unshift(-r);coord.push(r)}
  const n=coord.length,p=[],uvHeight=[],idx=[];
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=coord[i],z=coord[j],k=j*n+i,d=Math.max(Math.abs(x),Math.abs(z))-4;
    const outside=d>0;
    // Broad shell for parallax while travelling. Four flat open approaches.
    const ledge=ease((Math.min(Math.abs(x),Math.abs(z))-2.25)/1.55);
    const rim=ledge*ease(d/1.6)*(.12+.07*Math.cos(3*x+2*z))+
      (id===1?-.98:.23)*ease((d-1.75)/4);
    p.push(x,outside?rim:live.height(x+3.5,z+3.5)/unit,z);
    uvHeight.push(outside?rim:ref.height(x+3.5,z+3.5)/unit);
    if(i&&j)idx.push(k-n-1,k-1,k-n,k-n,k-1,k);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geo.setAttribute('bakeHeight',new T.Float32BufferAttribute(uvHeight,1));
  geo.setIndex(idx);geo.computeVertexNormals();return geo;
}
const vertexShader=`
  attribute float bakeHeight;
  uniform vec2 axisA,axisB;
  varying vec2 uvA,uvB,land;
  varying float grade;
  vec2 viewUV(vec2 az){
    vec2 p=vec2(dot(position.xz,vec2(az.y,-az.x)),dot(position.xz,az));
    return vec2(p.x,-p.y*(23.0/42.0)+bakeHeight*0.836725)/vec2(28.,18.)+.5;
  }
  void main(){
    #include <begin_vertex>
    uvA=viewUV(axisA);uvB=viewUV(axisB);land=position.xz;
    #if REGION == 2
      // Grazing light catches the high side of a seam, with cooler hollows.
      float heightLight=clamp(position.y*.96,-.15,.19);
      grade=clamp(dot(normal.xz,vec2(-1.07,-.72))+heightLight,-.46,.48)
        * (1.-smoothstep(3.75,4.65,max(abs(land.x),abs(land.y))));
    #else
      grade=clamp(dot(normal.xz,vec2(-.43,.37)), -.105,.105);
    #endif
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`;
const fragmentShader=`
  #if REGION == 2
    uniform vec3 deposits[3];
    // Bevels use world space, so a turn never moves a chipped edge. The
    // geometric dip supplies depth, this adds the much finer exposed rock.
    float seed(vec2 p) {
      vec3 f=fract(p.xyx*vec3(.1031,.1030,.0973));
      f+=dot(f,f.yzx+33.33);
      return fract((f.x+f.y)*f.z);
    }
    float broken(vec2 p){
      vec2 i=floor(p),f=fract(p);
      return mix(mix(seed(i),seed(i+vec2(1,0)),f.x),
                 mix(seed(i+vec2(0,1)),seed(i+vec2(1)),f.x),f.y);
    }
    vec3 groveStone(vec3 c,vec2 p,float r){
      if(r>4.2)return c;
      float broad=broken(p*2.4);
      float chip=broken(p*9.1);
      float grit=broken(p*26.7);
      float weather=.48*broad+.34*chip+.18*grit;
      vec2 q=fract(p)-.5;
      vec2 edge=.5-abs(q);
      float corner=seed(floor(p)+sign(q)*.28);
      float cut=.027+.122*corner;
      float nearest=min(edge.x,edge.y);
      float diagonal=(edge.x+edge.y-cut)*.707;
      float d=min(nearest,diagonal)+.135*(weather-.50);
      float aa=clamp(fwidth(d)*.55,.005,.028);
      vec2 dir=(diagonal<nearest?vec2(.707):edge.x<edge.y?vec2(1.,0.):vec2(0.,1.))*sign(q);
      float key=dot(dir,vec2(-.37,-.93));
      float width=.048+.048*weather-.029*key;
      float stone=smoothstep(-aa,aa,d);
      float top=smoothstep(width-aa,width+aa,d);

      float lip=1.-smoothstep(.005,.017+aa,abs(d-width-.006));
      float expose=smoothstep(.24,.67,.54*broad+.32*chip+.14*corner);
      float weight=(1.-smoothstep(3.62,4.15,r+.19*(broad-.5)))*(.23+.67*expose);
      vec3 side=c*(.79+.67*key)*vec3(.94,.96,1.07);
      vec3 face=c*(1.+.095*(chip-.5)+.08*(grit-.5));
      vec3 layer=mix(side,face,top);
      layer+=c*vec3(.73,.72,.50)*lip*(.86+.24*key);
      layer=mix(c*vec3(.34,.45,.58),layer,stone);
      vec3 floorColor=mix(c,layer,weight);
      // Low patches of soft growth cross the low side of the stones.
      float moss=smoothstep(.44,.67,.52*broad+.31*chip+.17*grit);
      float growth=moss*(1.-smoothstep(.02,.22,nearest))*smoothstep(.005,.042,c.g-c.b);
      return mix(floorColor,c*vec3(.91,1.09,.88),.68*growth);
    }
  #endif
  uniform sampler2D viewA,viewB;
  uniform vec4 atlasA,atlasB;
  vec2 tileUV(vec2 p,vec4 tile){
    if(tile.x<.5)p=clamp(1.-abs(mod(p,2.)-1.),.004,.996);
    return p*tile.xy+tile.zw;
  }
  uniform float blend,t,loaded;
  uniform vec3 base;
  varying vec2 uvA,uvB,land;
  varying float grade;
  void main(){
    float r=max(abs(land.x),abs(land.y));
    float rim=smoothstep(4.05,6.1,r);
    vec3 c=base*(1.-.56*rim);
    if(loaded>0.){
      c=texture2D(viewA,tileUV(uvA,atlasA)).rgb;
      if(blend>0.)c=mix(c,texture2D(viewB,tileUV(uvB,atlasB)).rgb,blend);
    }
    c*=1.+grade;
    #if REGION == 1
      float wind=sin(dot(land,vec2(.63,1.74))-t*.43+.9*sin(land.x*.86-t*.3));
      float gust=smoothstep(.32,1.,wind)*(.5+.5*sin(land.y*1.8-t*.36));
      c=mix(c,vec3(1.,.56,.30),rim*(.025+.115*gust));
    #elif REGION == 2
      c=groveStone(c,land,r);
      // Short reflected light on the stone under the actual ore. No fixed
      // mine locations in the diffuse plates, including during an ebb.
      float spill=0.;
      for(int j=0;j<3;j++){
        vec2 delta=land-deposits[j].xy;
        float falloff=max(0.,1.-dot(delta,delta)*(j==0?1.06:1.86));
        spill+=deposits[j].z*falloff*falloff;
      }
      c+=vec3(.079,.009,.154)*spill;
      float sway=sin(2.1*land.x+1.7*land.y+.95*sin(t*.87+land.y));
      float shaft=smoothstep(.5,1.,sway)*(.5+.5*sin(t*.55+land.x));
      c*=.997+shaft*(.05+rim*.16);
      float sap=smoothstep(.035,.175,c.b-max(c.g,c.r*.7));
      c+=sap*vec3(.043,.012,.13)*(.5+.5*sin(t*1.75+land.x+land.y));
    #elif REGION == 3
      float lava=smoothstep(.17,.62,c.r-c.b)*smoothstep(3.96,4.55,r);
      float flow=sin(land.x*4.+land.y*9.+t*2.6+.8*sin(land.y*15.+t));
      float wave=.5+.5*sin(t*1.45-1.3*length(land));
      c+=lava*(.5+.38*flow+.43*wave)*vec3(.26,.098,.01);
      c*=1.+rim*(.065*wave-.03);
    #endif
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }`;

// Requests belong to a mounted region, never a global material. A late
// completion after a menu change cannot paint the next battlefield.
export function mount(T,root,i,e,style,ownMesh,markMineFloor){
  const id=index(e.stage),key=keys[id],loader=new T.TextureLoader();
  const haze=motes(T,i.ground,id);
  let alive=true,opening=null;
  loader.load(new URL('regions/opening.webp',root).href,tex=>{
    if(!alive){tex.dispose();return}
    tex.colorSpace=T.SRGBColorSpace;tex.generateMipmaps=false;tex.minFilter=T.LinearFilter;opening=tex;
  },undefined,()=>{});
  const u={atlasA:{value:new T.Vector4()},atlasB:{value:new T.Vector4()},viewA:{value:null},viewB:{value:null},axisA:{value:new T.Vector2()},axisB:{value:new T.Vector2()},
    blend:{value:0},t:{value:0},base:{value:new T.Color(style.soil)},loaded:{value:0}};
  if(id===2)u.deposits={value:Array.from({length:3},()=>new T.Vector3())};
  const m=new T.ShaderMaterial({uniforms:u,defines:{REGION:id},vertexShader,fragmentShader,toneMapped:false});
  const geo=terrainGeometry(T,e.stage);
  const mesh=ownMesh(i.ground,geo,markMineFloor(i,m));mesh.name='S1 '+key+' / ground';
  const reliefTriangles=geo.index.count/3;
  const cache=new Map();
  function request(q){
    if(cache.has(q))return cache.get(q);
    const entry={q,texture:null};cache.set(q,entry);
    loader.load(new URL('regions/'+key+'-'+q+'.webp',root).href,tex=>{
      if(cache.get(q)!==entry){tex.dispose();return}
      tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.MirroredRepeatWrapping;
      tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
      entry.texture=tex;
    },undefined,err=>{entry.failed=true;console.warn('[CORIUM] '+key+' view '+q,err)});
    return entry;
  }
  function setAxis(v,q){const a=(q+.5)*Math.PI/2;v.set(Math.cos(a),Math.sin(a))}
  function bind(view,axis,atlas,q){
    setAxis(axis.value,q);
    const texture=cache.get(q)?.texture;
    view.value=texture||opening;
    if(texture)atlas.value.set(1,1,0,0);
    else atlas.value.set(1/4,1/3,q/4,(3-id)/3);
  }
  let shown=-1,full=false;
  function step(e,time){
    const r=turn(e.rotation||0),a=Math.floor(r),b=turn(a+1),w=ease((r-a-.12)/.76);
    const near=w<.5?a:b,far=w<.5?b:a,dual=w>0&&w<1;
    const main=request(near);
    if(dual)request(far);
    // Active and adjacent views only. The preview atlas also covers turns
    // on a slow connection and low-quality devices without prefetching.
    const preload=globalThis.CORIUM_VIEW?.quality!=='low';
    if(preload&&main.texture){request(turn(near+1));request(turn(near-1))}
    for(const [q,s] of cache){
      if(q===near||(dual&&q===far)||(preload&&q!==turn(near+2)))continue;
      s.texture?.dispose();cache.delete(q);
    }
    full=!!main.texture;
    shown=full||opening?near:-1;
    const mixViews=dual&&(opening||(cache.get(a)?.texture&&cache.get(b)?.texture));
    bind(u.viewA,u.axisA,u.atlasA,mixViews?a:near);
    bind(u.viewB,u.axisB,u.atlasB,mixViews?b:near);
    u.loaded.value=shown>=0?1:0;u.blend.value=mixViews?w:0;
    u.t.value=e.reduced?0:time;
    if(id===2){
      for(let j=0;j<3;j++){
        const ore=e.state?.mines?.[j],active=e.state?.environment?.current===j;
        const power=(j===0?.86:.57)+(active?.31:0);
        u.deposits.value[j].set((ore?.[0]??0)-3.5,(ore?.[1]??0)-3.5,ore?power:0);
      }
    }
    haze.visible=!e.reduced&&globalThis.CORIUM_VIEW?.particles!==false;
    haze.material.uniforms.t.value=u.t.value;
    haze.material.uniforms.density.value=Math.min(i.ratio*e.scale,2.4);
  }
  const info=()=>({key,reliefTriangles,view:shown,ready:full,preview:!full&&!!opening,blend:u.blend.value,views:cache.size});
  return {step,info,dispose(){alive=false;opening?.dispose();for(const s of cache.values())s.texture?.dispose();cache.clear()}};
}

// One vertex-colour batch per obstacle. Seeded silhouettes stay unchanged
// when another rock spawns. Separate fracture ribbons reveal remaining damage.
export function obstacle(T,g,stage,p,random,ownMesh){
  const id=index(stage),seed=stage*137+p.y*29+p.x*43;
  const r=n=>random(seed,n),angle=r(7)*tau;
  const verts=[],colors=[],fissures=[];
  const color=new T.Color();
  function tri(a,b,c,hex,k=1){
    color.set(hex).multiplyScalar(k);
    verts.push(...a,...b,...c);
    for(let i=0;i<3;i++)colors.push(color.r,color.g,color.b);
  }
  const wood=id===2,basalt=id===3;
  const palette=wood?[0x2f1927,0x503035,0x704237,0x985c45,0x68403b]:
    basalt?[0x1c182a,0x342c42,0x514959,0x72686d,0x4c4156]:
      [0x39242c,0x663837,0x944e39,0xc08057,0xefd5a2];
  function column(x,z,w,h,az,n,variant){
    const stone=!wood,slim=basalt||wood,skew=(slim?.19:.28)*(r(23+variant)-.5);
    const profile=id===1?[[0,.85],[.16,1],[.32,.91],[.37,.89],[.7,.81],[.95,.53],[1,.28]]:wood?[[-.09,1.33],[.24,1.06],[.77,.89],[1,.93],[1.02,.77],[.99,.64],[1,.49],[.98,.21]]:
      [[-.09,.89],[.17,1],[.55,.97],[.62,.94],[.68,.98],[.93,slim?.97:.79],[1,slim?.8:.6]];
    const rings=profile.map(([y,radius],j)=>Array.from({length:n},(_,k)=>{
      const a=az+tau*k/n+(id===1?.26*r(k+variant*15):0);
      const rr=w*radius*(.82+.29*r(120+variant*29+k)+(id===1?.19:.073)*r(k*7+j));
      const tip=(r(320+variant*7+k)-.5)*(wood?.47:basalt?.085:.32);
      return [x+rr*Math.cos(a)+skew*y,(y*(1+tip)-(id===1?.27:.07)*y*Math.sin(a))*h,z+rr*Math.sin(a)*(slim?.94:.83)];
    }));
    for(let j=1;j<rings.length;j++)for(let k=0;k<n;k++){
      const l=(k+1)%n,a=rings[j-1][k],b=rings[j-1][l],c=rings[j][l],d=rings[j][k];
      const band=wood?([0,1,2,2,3,4,3,4][j]):[0,0,1,2,1,2,3][j];
      const col=palette[Math.min(4,band+(r(k+variant*3)>.67?1:0))];
      const tint=basalt&&j===3&&variant%3===0?0xff641a:
        id===1?(j===3&&k%3===0?0xc8804c:palette[Math.min(4,(k+variant)%3+Math.floor(j/4))]):col;
      const light=.68+.47*r(k+variant*13);
      tri(a,d,c,tint,light);tri(c,b,a,tint,light*.95);
      if(j===rings.length-1)tri(d,[x+skew,h*.96,z],c,wood?0x583826:palette[3],.84+.16*r(k));
    }
    if(stone&&variant===0){
      for(let k=0;k<n;k+=2){
        const crack=[];
        for(let j=1;j<rings.length;j++){
          const a=rings[j-1][k],b=rings[j][k],c=rings[j][(k+1)%n];
          const lift=v=>[v[0]*1.044,v[1]+.009,v[2]*1.044];
          crack.push(...lift(a),...lift(b),...lift(b.map((v,k)=>v+.14*(c[k]-v))));
        }
        fissures.push(crack);
      }
    }
  }
  if(wood){
    const size=.17+r(112)*.085;
    column(0,0,size,.31+.22*r(65),angle,11,0);
    const fork=angle+.6;
    column(Math.cos(fork)*.22,Math.sin(fork)*.22,.107,.24+r(89)*.25,fork,8,2);
    // Tapered roots, two-tone leaf fans and resin nodules.
    for(let j=0;j<9;j++){
      const a=angle+j*2.4+r(23+j)*.41,u=Math.cos(a),v=Math.sin(a);
      const pt=(d,h,w=0)=>[u*d-v*w,h,v*d+u*w];
      const root=pt(.41+r(j)*.07,.008),knot=pt(.18,.24+.12*r(65+j));
      tri(pt(.16,0,-.09),root,knot,0x704439);tri(pt(.16,0,.09),knot,root,0x482c2a);
      if(r(j+98)<.33)continue;
      const leaf=pt(.26,.05,.03);
      for(let f=-1;f<2;f++){
        const tip=pt(.34+r(j+f)*.11,.17+r(11+j+f)*.26,.15*f);
        const rib=pt(.34,.215,.07*f);
        tri(leaf,pt(.35,.19,.07*f-.065),tip,0x47956f);
        tri(leaf,tip,pt(.35,.19,.07*f+.065),f?0x67ae72:0xa3bf61);
        if(f===0&&j%2===0)tri(rib,pt(.365,.30,-.03),pt(.37,.29,.035),0xffbd76);
      }
    }
  }else{
    column(-.042,.013,basalt?.17:.29,basalt?.40+.21*r(17):.42+.18*r(28),angle,basalt?6:8,0);
    for(let j=1;j<=(basalt?6:4);j++){
      const a=angle+j*tau/(basalt?6:4)+.17*r(j*32),d=basalt?.222:.237;
      column(d*Math.cos(a),d*Math.sin(a),.094+(basalt?.049:.107)*r(j),.12+r(j+9)*(basalt?.33:.26),a,6,j);
    }
  }
  for(let j=0;j<13;j++){
    const a=j*2.4+angle,d=.32+.105*r(121+j);
    const x=d*Math.cos(a),z=d*Math.sin(a),w=.02+.043*r(j);
    const cap=[x,.038+w,z],v=[x-w,.008,z-w],b=[x+w,.008,z-w],c=[x,.008,z+w];
    tri(v,b,cap,palette[2]);tri(b,c,cap,palette[3]);tri(c,v,cap,palette[1]);
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
  const body=ownMesh(g,geo,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:basalt?.52:.91,flatShading:true}));
  body.name=wood?'Resin heartwood':basalt?'Split basalt':'Banded hematite';
  let scars=null;
  if(fissures.length){
    const seam=new T.BufferGeometry();seam.setAttribute('position',new T.Float32BufferAttribute(fissures.flat(),3));
    scars=ownMesh(body,seam,new T.MeshBasicMaterial({color:0xffcb82,side:T.DoubleSide,toneMapped:false}));scars.visible=false;
  }
  g.userData.rock={body,scars,x:p.x,y:p.y};
}
export function animateProps(group,current,e,time){
  const rocks=current.environment?.rocks||[];
  for(const obj of group.children){
    const o=obj.userData.rock;if(!o)continue;
    const r=rocks.find(p=>p.x===o.x&&p.y===o.y);
    const drop=!e.reduced&&r?.at!=null?clamp((time-r.at)/.32):1;
    const hit=!e.reduced&&r?.hitAt!=null?clamp((time-r.hitAt)/.21):1;
    const damage=r?.maxHP?clamp(1-r.hp/r.maxHP):0;
    o.body.position.y=2.2*(1-drop*drop);
    o.body.rotation.set((1-drop)*.58,1.7*(1-drop),.13*Math.sin(hit*tau)*(1-hit));
    o.body.scale.y=1-.22*damage;
    if(o.scars){
      o.scars.visible=damage>0;
      o.scars.geometry.setDrawRange(0,Math.ceil(o.scars.geometry.attributes.position.count*damage/3)*3);
    }
  }
}

// Read only confirmed events. Do not roll the match RNG or schedule timers.
export function events(i,e,scene,time,{point,pulse,spark,beam,effect,rock,box}){
  const env=scene.environment;
  if(!env||env.kind==='none')return;
  const moving=!e.reduced,particles=moving&&globalThis.CORIUM_VIEW?.particles!==false;
  const t=moving?time:0;
  // Square brackets and discharge follow the exact tactical datum. The
  // existing HUD keeps its four danger cells visible over the actors.
  function square(area,q,opacity,hit){
    const {x,y,size}=area,m=(size-1)*.5,x0=x+m,y0=y+m,r=size/2-.033;
    const h=(hit?.045+.36*q:.055),color=hit?0xffda8a:0xff6f2b;
    for(const sx of [-1,1])for(const sy of [-1,1]){
      const a=point(x0+sx*r,y0+sy*r,h),len=hit?r:.23+.13*q;
      for(const [dx,dy] of [[-sx*len,0],[0,-sy*len]])beam(i,a,point(x0+sx*r+dx,y0+sy*r+dy,h),color,hit?.031:.022,opacity);
    }
    if(hit)for(let y1=y;y1<y+size;y1++)for(let x1=x;x1<x+size;x1++){
      const slab=effect(i,box(),0xff692a,.36*opacity);
      if(slab){slab.position.copy(point(x1,y1,.045));slab.scale.set(.95,.05+.42*q,.95)}
      if(particles)for(let j=0;j<3;j++){
        const a=j*2.4+x1*9+y1;
        spark(i,point(x1+Math.cos(a)*.31,y1+Math.sin(a)*.31,.11+q*(.47+j*.26)),0xffdf8b,.068*(1-q),opacity);
      }
    }
  }
  if(env.warning)square(env.warning,.5+.5*Math.sin(t*(scene.phase==='action'?6:3.1)),.88,false);
  if(env.kind==='vein'&&env.current!=null&&scene.mines[env.current]){
    const [x,y]=scene.mines[env.current],big=env.current===0;
    const beat=.5+.5*Math.sin(t*2.7);
    pulse(i,point(x,y,.075),0xe29bff,(big?.45:.33)+beat*.027,.69);
    // The active mine has an orbit and amber tip even with motion reduced.
    for(let j=0;j<3;j++){
      const a=j*tau/3+t*1.5;
      spark(i,point(x+.32*Math.cos(a),y+.32*Math.sin(a),.21+.088*Math.sin(t*2.1+j)),0xffd99a,.042,.88);
    }
    spark(i,point(x,y,big?.99:.55),0xffebb3,.067+.017*beat,.96);
  }
  const cues=env.cues||[];
  for(const c of cues){
    const dt=time-c.at;
    if(dt<0||dt>=1.2)continue;
    if(c.type==='pulse'){
      const q=clamp(dt/.64);
      if(q<1)square(c,moving?q:0,moving?1-q:.47,true);
    }else if(c.type==='bloom'||c.type==='ebb'){
      const flood=c.type==='bloom',old=flood&&cues.find(d=>d.type==='ebb'&&d.at===c.at);
      const q=clamp(dt/.87),wave=flood?q:1-q;
      if(moving&&q<1)pulse(i,point(c.x,c.y,.115),flood?0xffb5ff:0xa982ff,.18+.48*wave,1-q);
      if(old&&moving&&q<1){
        function path(v){
          const s=ease(v),a=Math.sin(s*Math.PI),x=old.x+(c.x-old.x)*s,y=old.y+(c.y-old.y)*s;
          return point(x+a*.18,y-a*.18,.23+.66*a);
        }
        for(let j=0;j<7;j++){
          const f=q-j*.025;if(f<=0)break;
          beam(i,path(f),path(f-.028),j<2?0xffe2ba:0xb58aff,.037-.0035*j,(1-j/8)*(1-ease((q-.79)/.21)));
        }
        spark(i,path(q),0xffedc2,.088,.92);
      }
    }else if(c.type==='fall'||c.type==='break'){
      const falling=c.type==='fall',age=dt-(falling&&moving?.32:0);
      if(age<0){
        pulse(i,point(c.x,c.y,.056),0xffbd67,.29-age*.57,.79);
        continue;
      }
      const q=clamp(age/.58);if(q>=1)continue;
      pulse(i,point(c.x,c.y,.075),falling?0xffb060:0xffdb9c,moving?.26+.42*q:.4,.78*(1-q));
      if(particles)for(let j=0;j<10;j++){
        const a=2.4*j+c.x,d=.19+(.28+.07*(j%4))*q;
        const flake=effect(i,rock(),j%2?0xeb8744:0xffd59f,(1-q)*.87);if(!flake)break;
        flake.position.copy(point(c.x+d*Math.cos(a),c.y+d*Math.sin(a),.07+q*(1-q)*(.61+.18*(j%5))));
        flake.scale.set(.033,.07,.042).multiplyScalar(1-q*.55);flake.rotation.set(q*5,a,q*7);
      }
    }
  }
}

// One transparent draw for the environmental particles. Keep the battlefield,
// hull approaches and command marks clear even during rotation.
function motes(T,parent,id){
  const p=[];
  for(let j=0;j<154;j++){
    const a=j*2.399963,r=5.55+5.9*((j*.618034)%1);
    const x=r*Math.cos(a),z=r*Math.sin(a);
    if(Math.max(Math.abs(x),Math.abs(z))<5.37)continue;
    p.push(x,(j*.754877666)%1,z);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  const m=new T.ShaderMaterial({
    uniforms:{t:{value:0},density:{value:1}},defines:{REGION:id},
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float t,density;
      varying float shine;
      void main(){
        vec3 p=position;float seed=p.y;
        float f=fract(seed+t*(.068+.052*seed));
        shine=sin(3.14159*f);
        #if REGION == 1
          p.x+=1.3*(f-.5);p.z-=1.8*(f-.5);
          p.y=.21+seed*.53+.075*sin(1.6*t+seed*21.);
          gl_PointSize=2.8*density;shine*=.66;
        #elif REGION == 2
          p.y=.25+f*1.47;p.x+=.22*sin(t*1.1+p.z);
          p.z+=.21*cos(t*.81+seed*19.);
          shine*=.52+.45*sin(seed*97.+2.33*t);
          gl_PointSize=(3.+seed*5.)*density;
        #else
          p.y=.24+1.33*f;p.x+=.17*sin(t*1.71+p.z);
          gl_PointSize=(2.7+seed*2.)*density;
        #endif
        vec4 view=modelViewMatrix*vec4(p,1.);
        shine*=smoothstep(5.82,6.61,abs(view.x)+abs(view.y)*42./23.);
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`
      varying float shine;
      void main(){
        vec2 q=gl_PointCoord-.5;
        float a=1.-smoothstep(.04,.5,length(q));
        vec3 c=vec3(1.,.64,.32);
        #if REGION == 2
          c=mix(vec3(.41,.17,1.),vec3(.95,.88,1.),a*a);
        #elif REGION == 3
          c=vec3(1.,.37,.06);
        #endif
        gl_FragColor=vec4(c,shine*a);
      }`});
  const o=new T.Points(g,m);o.userData.ownGeometry=o.userData.ownMaterial=true;
  o.frustumCulled=false;o.name='S1 ambient / '+keys[id];parent.add(o);return o;
}
