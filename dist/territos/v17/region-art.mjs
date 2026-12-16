import {land,grade} from './diorama-land.mjs';
export {land,grade};
export {scatter} from './diorama-cover.mjs';
export {dressMine} from './mine-diorama.mjs';
export {dressObstacle} from './diorama-obstacles.mjs';
export {mountRim} from './diorama-rim.mjs';
// Season 1. The simulation owns every coordinate, durable rock and event.
// All dimensions are in cells, including the orthographic Blender projection.
const keys=['quay','quarry','grove','core'];
const unit=42*Math.SQRT2*Math.cos(Math.asin(23/42));
const tau=Math.PI*2,clamp=x=>Math.min(1,Math.max(0,x));
const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
const turn=n=>((n%4)+4)%4;
const index=stage=>Math.floor((stage-1)/5);
// Shared corner values for the 64 art tiles, ordered in world rows. A
// continuous moss bank can cross any number of cells. Low values are loam.
const groveBanks=[
  '997236889',
  '879502798',
  '358843129',
  '105754236',
  '631120681',
  '883126982',
  '563478871',
  '801583156',
  '933781269'
];
const cubic=(a,b,c,d,t)=>b+.5*t*((c-a)+t*((2*a-5*b+4*c-d)+t*(3*(b-c)+d-a)));
function bank(u,v){
  const i=Math.floor(u),j=Math.floor(v);
  function row(y){
    const q=groveBanks[Math.max(0,Math.min(8,y))];
    const w=k=>Number(q[Math.max(0,Math.min(8,i+k))]);
    return cubic(w(-1),w(0),w(1),w(2),u-i);
  }
  return cubic(row(j-1),row(j),row(j+1),row(j+2),v-j)/9;
}
// Blender samples the identical world field. No grid-line based displacement.
// Anchor the centre of every stand and keep the four approaches level.
export function groveProfile(x,z){
  const u=x+4+.24*Math.sin(2.47*z+.43*x)+.09*Math.sin(4.6*x-3*z);
  const v=z+4+.26*Math.sin(1.83*x-1.24*z)+.08*Math.cos(5.4*z+2.3*x);
  const ripple=Math.sin(x*5.3+z*2.47)*Math.cos(5.23*z-x*1.45);
  const cover=bank(u,v)+.072*ripple+.032*Math.sin(x*11.13-z*8.23);
  const crown=ease((cover-.24)/.51);
  const margin=ease((3.5-Math.max(Math.abs(x),Math.abs(z)))/.63);
  const centre=Math.hypot(x-Math.floor(x)-.5,z-Math.floor(z)-.5);
  const base=(crown-.43)*2.7+.48*ripple+.53*Math.sin(2.9*x+3.4*z);
  return {cover,lift:margin*ease(centre/.39)*base};
}

// Follow the edges of the moss banks in world space. The same soft pockets
// colour the low growth and the tips above it in all five operations.
function groveViolet(x,z){
  const r=Math.max(Math.abs(x),Math.abs(z));
  if(r>=4.65)return 0;
  const cover=groveProfile(x,z).cover;
  const bankShade=1-ease(Math.abs(cover-.425)/.48);
  const breaks=.52+.23*Math.sin(2.3*x+1.6*z)+.21*Math.cos(1.5*x-2.2*z)+.1*Math.sin(4.6*z-.87*x);
  return (.075+.925*bankShade)*(.10+.90*ease((breaks-.195)/.64))*(1-ease((r-3.58)/1.07));
}

const fields=new Map();
// Original authoring surface for the baked plate UVs. Live relief is land(stage).
export function surface(stage){
  if(fields.has(stage))return fields.get(stage);
  const table=TerrainRelief.visualSurface(stage);
  const tileHeight=(x,y)=>table.tileHeight(x,y)-table.base;
  const grove=index(stage)===2;
  function sample(x,y){
    if(x<=0||y<=0||x>=7||y>=7)return 0;
    const i=Math.floor(x),j=Math.floor(y),a=ease((x-i-.13)/.74),b=ease((y-j-.13)/.74);
    const bed=(1-b)*((1-a)*tileHeight(i,j)+a*tileHeight(i+1,j))+b*((1-a)*tileHeight(i,j+1)+a*tileHeight(i+1,j+1));
    return grove?bed+groveProfile(x-3.5,y-3.5).lift:bed;
  }
  // Cache the sculpted grid once per stage. Walking samples only blend
  // adjacent vertices, so the field functions never run in the frame loop.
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
  const id=index(stage),ref=surface(5*id+1),live=land(stage);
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
  if(id===2){
    const tint=new Float32Array(n*n);
    for(let k=0;k<tint.length;k++)tint[k]=groveViolet(p[3*k],p[3*k+2]);
    geo.setAttribute('mossTint',new T.BufferAttribute(tint,1));
  }
  geo.setIndex(idx);geo.computeVertexNormals();
  geo.setAttribute('soil',new T.BufferAttribute(grade(geo,stage),3));
  return geo;
}
const vertexShader=`
  attribute float bakeHeight;attribute vec3 soil;
  #if REGION == 2
    attribute float mossTint;
    varying float violet;
  #endif
  uniform vec2 axisA,axisB;
  varying vec2 uvA,uvB,land;
  varying float grade;varying vec3 soilLight; varying vec2 relief;
  vec2 viewUV(vec2 az){
    vec2 p=vec2(dot(position.xz,vec2(az.y,-az.x)),dot(position.xz,az));
    return vec2(p.x,-p.y*(23.0/42.0)+bakeHeight*0.836725)/vec2(28.,18.)+.5;
  }
  void main(){
    #include <begin_vertex>
    uvA=viewUV(axisA);uvB=viewUV(axisB);land=position.xz;soilLight=soil;relief=vec2(position.y,length(normal.xz));
    #if REGION == 2
      violet=mossTint;
      // Grazing light catches the high side of a hummock, with cooler hollows.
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
    varying float violet;
  #endif
  uniform sampler2D viewA,viewB,inlayMap;
  uniform vec4 atlasA,atlasB;
  vec2 tileUV(vec2 p,vec4 tile){
    if(tile.x<.5)p=clamp(1.-abs(mod(p,2.)-1.),.004,.996);
    return p*tile.xy+tile.zw;
  }
  uniform float blend,t,loaded,airDensity,intensityMap,climateTime,reducedCost,thermal,surge;
  uniform vec3 landTint,airColor,hotspot;
  uniform vec4 flux;
  uniform vec3 base;
  varying vec2 uvA,uvB,land;
  varying float grade;varying vec3 soilLight; varying vec2 relief;
  void main(){
    float r=max(abs(land.x),abs(land.y));
    float rim=smoothstep(4.05,6.1,r);
    vec3 c=base*(1.-.56*rim);
    if(loaded>0.){
      c=texture2D(viewA,tileUV(uvA,atlasA)).rgb;
      if(blend>0.)c=mix(c,texture2D(viewB,tileUV(uvB,atlasB)).rgb,blend);
    }
    vec2 cell=floor(land*54.)/54.;
    float edge=smoothstep(3.1,5.2,r);
    float haze=smoothstep(4.35,10.5,r);
    float drift=sin(dot(cell,vec2(.85,.37))-climateTime*.47+.72*sin(cell.y*1.5-climateTime*.12));
    c*=landTint*(1.+grade*(.16+.84*edge))*(1.-.11*edge)*soilLight;
    float infield=1.-smoothstep(2.88,3.56,r);
    float noiseHash=fract(sin(dot(floor(cell*39.),vec2(12.2,54.12)))*1476.);
    float shale=relief.x*29.+cell.x*.75+sin(cell.y*3.7+cell.x*.67)*.43+.29*noiseHash;
    float rockface=smoothstep(.09,.31,relief.y)*infield;
    float lode=sin(shale*2.75)+.35*cos(shale*6.4)-.2;
    float stone=clamp(rockface*(.75+noiseHash*.6),0.,1.);
    #if REGION == 1
      c*=1.+stone*(.21*floor(lode*2.5)*.5-.084);
      c+=vec3(.19,.063,.026)*stone*smoothstep(.74,.84,lode);
    #elif REGION == 3
      float seam=abs(cell.x*.78-cell.y*.43+.21*sin(cell.y*2.7)+.109*cos(9.*cell.x)+.11*noiseHash+.44);
      c*=1.+stone*(.21*floor(lode*2.5)*.5-.067);
      c+=vec3(.5,.091,.025)*(1.-smoothstep(.011,.059,seam))*infield*(.51+.43*sin(cell.y*6.));
    #elif REGION == 2
      c*=1.+infield*(.18*noiseHash-.08);
      c+=vec3(.005,.031,.007)*infield*smoothstep(.069,.17,relief.x);
    #endif
    // Keep the central plane readable. Reserve high contrast for live actors.
    float greyscale=dot(c,vec3(.2126,.7152,.0722));
    c=mix(c,vec3(greyscale),.047*(1.-edge));
    #if REGION == 1
      float wind=sin(dot(land,vec2(.63,1.74))-t*.43+.9*sin(land.x*.86-t*.3));
      float gust=smoothstep(.32,1.,wind)*(.5+.5*sin(land.y*1.8-t*.36));
      float cloud=smoothstep(.01,.87,drift+.22*wind);
      c*=1.04-intensityMap*cloud*(.13+.13*edge);
      // Dust separates successive ridges, with a warmer stratum near the lip.
      c=mix(c,airColor,(.013+.126*gust)*rim*intensityMap);
      c=mix(c,airColor,haze*airDensity*(.41+.37*cloud));
      c+=vec3(.041,.018,.007)*smoothstep(3.96,4.65,r)*(1.-smoothstep(4.8,6.7,r))*gust;
    #elif REGION == 2
      // Keep the canopy blue-green. Only attenuate excess violet, leaving
      // the white points of light, neutral bark and bright leaves intact.
      float excess=max(0.,c.b-max(c.g,c.r*.78));
      float outside=smoothstep(3.58,4.8,r);
      float sap=smoothstep(.035,.175,excess);
      c=max(vec3(0.),c+outside*excess*vec3(-.027,.056,-.205));
      // Pigment in the shade, with some green still showing on lit moss.
      float luma=dot(c,vec3(.2126,.7152,.0722));
      float shade=1.-smoothstep(.13,.43,luma);
      vec3 heather=vec3(1.32,.54,2.30)*luma+vec3(.016,0.,.044)*shade;
      c=mix(c,heather,violet*(.18+.43*shade));
      // Short reflected light on the moss under the actual ore. No fixed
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
      float veil=smoothstep(.16,.91,drift+.31*sway);
      c*=.98+shaft*(.14+rim*.18)-.13*veil;
      c=mix(c,airColor,(.015+.16*rim+.32*haze)*airDensity*(.61+.39*veil));
      c+=vec3(.026,.046,.018)*shaft*(1.-rim)*(.5+.5*landTint.g);
      c+=sap*vec3(.078,.026,.16)*intensityMap*rim;
      if(surge>=0.){
        // Two narrow, undulating veins cross only during a confirmed handover.
        vec2 line=flux.zw-flux.xy,offset=cell-flux.xy;
        float u=dot(offset,line)/max(.01,dot(line,line));
        float dist=dot(offset,vec2(-line.y,line.x))/max(.1,length(line));
        float path=sin(u*14.)*.094*sin(u*3.14159);
        float root=min(abs(dist-path),abs(dist+path*1.67));
        float tip=1.-smoothstep(.01,.34,abs(u-surge*1.3+.08));
        float gate=smoothstep(-.04,.12,u)*(1.-smoothstep(.88,1.04,u));
        c+=vec3(.168,.091,.35)*tip*gate*(1.-smoothstep(.012,.084,root));
      }
      c+=sap*(1.-.28*outside)*vec3(.043,.012,.13)*(.5+.5*sin(t*1.75+land.x+land.y));
    #elif REGION == 3
      float lava=smoothstep(.09,.39,c.r-c.b)*smoothstep(3.96,4.55,r);
      float flow=sin(land.x*4.+land.y*9.+t*2.6+.8*sin(land.y*15.+t));
      float wave=.5+.5*sin(t*1.45-1.3*length(land));
      // A two-texel disturbance samples molten areas only. Never refract
      // actor pixels, directional warnings, the tactical grid or mine marks.
      if(lava>.08&&reducedCost<.5&&loaded>0.&&blend==0.){
        vec2 warp=floor(2.5*vec2(flow,sin(cell.y*13.+climateTime*3.)))/vec2(2016.,1296.);
        vec3 moved=texture2D(viewA,tileUV(uvA+warp,atlasA)).rgb*landTint;
        c=mix(c,moved,.33*lava*intensityMap);
      }
      float heat=.45+.62*intensityMap+thermal*.47;
      float clinker=smoothstep(.43,.86,flow-.22*drift);
      c*=1.-lava*(.47*(1.-intensityMap)+.29*clinker);
      c+=lava*(.55+.32*flow+.35*wave)*vec3(.25,.10,.012)*heat;
      c+=edge*(1.-lava)*vec3(.076,.014,.004)*heat*(.36+.4*wave+.35*thermal);
      c=mix(c,airColor,haze*.32*airDensity);
      if(hotspot.z>=0.){
        // Dying glow under a resolved 2x2 pulse. No new target outline.
        vec2 p=cell-hotspot.xy;
        float heatLoss=(1.-smoothstep(.0,1.2,hotspot.z))*(1.-smoothstep(.22,1.,length(p)));
        c+=heatLoss*vec3(.14,.041,.006);
      }
    #endif
    // Pigment is fixed to the actual terrain as the camera changes atlas.
    // Composite before the mining digits and before the separate actor pass.
    if(r<4.){
      vec4 a=texture2D(inlayMap,land*.125+.5);
      c*=a.r*2.;
      #if REGION == 1
        c*=mix(vec3(1.),vec3(.51,.73,.97),a.a);
        c=mix(c,c*vec3(.75,.78,.55)+vec3(.32,.18,.068),a.g);
        c+=vec3(.55,.37,.14)*a.b;
      #elif REGION == 2
        c*=mix(vec3(1.),vec3(.94,1.29,.71),a.a);
        c=mix(c,c*vec3(.36,.69,.78)+vec3(.009,.118,.176),a.g);
        c+=mix(vec3(.12,.25,.092),vec3(.16,.41,.46),a.g)*a.b;
      #elif REGION == 3
        float heat=.73+.27*sin(3.7*cell.x+cell.y*4.3-climateTime*1.56);
        c+=vec3(.22,.026,.003)*a.g*heat+vec3(.71,.135,.018)*a.b*(.58+heat);
        c+=vec3(.089,.07,.102)*a.a;
      #endif
    }
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }`;

// Continuous planting in world coordinates. Each entry describes the main
// species for one patch (sedge, folded leaves, fern or violet understory).
// The shared moss field decides where the groups can take root.
const understory=[
  'fslsvsfl','slsslfsl','llfssssf','svslssls',
  'llsssfsl','sfssllfs','slvssfsl','vfslflsv'
];
export function grovePlants(surface){
  const positions=[],colors=[],bend=[],indices=[],shadows=[];
  const linear=n=>Math.pow(n/255,2.2);
  const palette=[
    [0x183d32,0x44845a,0x92c36b,0xd1dc80],
    [0x143734,0x317654,0x73b875,0xbbdd88],
    [0x163336,0x256c60,0x51ab85,0xade3a4],
    [0x243345,0x48547a,0x967fc3,0xd6bbef]
  ].map(p=>p.map(k=>[linear(k>>16),linear(k>>8&255),linear(k&255)]));
  let state=0;
  const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
  const height=(x,z)=>surface.height(x+3.5,z+3.5)/unit;
  function frond(x,z,a,h,len,w,pal,fern,violet){
    const dx=Math.cos(a),dz=Math.sin(a),base=height(x,z)-.014;
    const l=.69+.43*rand(),lean=(rand()-.5)*.43;
    function point(t,side,drop,index,tint){
      const reach=len*(.3*t+.7*t*t),across=side*w+lean*t*t*len;
      const lift=h*(1.55*t-.67*t*t)-drop;
      positions.push(x+dx*reach-dz*across,base+lift,z+dz*reach+dx*across);
      const c=pal[index],light=l*tint;
      const k=t*t*violet,tip=palette[3][index];
      colors.push((c[0]+(tip[0]-c[0])*k)*light,(c[1]+(tip[1]-c[1])*k)*light,(c[2]+(tip[2]-c[2])*k)*light);
      bend.push(t*t*h);
      return bend.length-1;
    }
    const foot=point(0,0,0,0,1);
    let last=[foot,foot,foot];
    for(let j=1;j<=2;j++){
      const t=j===1?.36:.75,s=j===1?1:.68;
      const next=[point(t,-s,w*.3,j,.73),point(t,0,0,j,1.12),point(t,s,w*.34,j,.95)];
      for(let b=0;b<2;b++){
        indices.push(last[b],next[b],next[b+1]);
        if(j>1)indices.push(last[b],next[b+1],last[b+1]);
      }
      last=next;
    }
    const tip=point(1,0,0,3,.98);
    indices.push(last[0],tip,last[1],last[1],tip,last[2]);
    if(fern)for(let k=0;k<5;k++){
      const t=.29+.122*k;
      for(const s of [-1,1]){
        const side=3.1*(1-.58*t)*s;
        const a=point(t,0,0,1,.85),b=point(t+.17,side,.009,3,.83);
        const c=point(t+.115,0,0,2,1.08),d=point(t+.083,side*.64,0,2,.85);
        indices.push(a,d,c,d,b,c);
      }
    }
  }
  function plant(x,z,h,kind,rich){
    const fern=kind==='f',broad=kind!=='s';
    const count=fern?4:broad?6:8,angle=rand()*tau;
    const color=kind==='v'?3:rich>.77&&rand()<.65?0:broad?2:1;
    const violet=ease((groveViolet(x,z)-.18)/.48);
    shadows.push([x,z,h*(fern?1.05:.83)]);
    for(let j=0;j<count;j++){
      const a=angle+j*2.39996+.43*rand();
      const outer=j/count,b=h*(.77+.36*rand());
      const length=b*(.22+outer*(fern?1.16:broad?.8:.57));
      const w=b*(fern?.082:broad?.163:.087)*(.78+.48*rand());
      const base=b*outer*.18;
      frond(x+base*Math.cos(a),z+base*Math.sin(a),a,b*(1.12-.49*outer),length,w,palette[color],fern,violet);
    }
  }
  const clear=(x,z)=>Math.hypot(x-Math.floor(x)-.5,z-Math.floor(z)-.5);
  for(let row=0;row<8;row++)for(let col=0;col<8;col++){
    state=(Math.imul(row*8+col+3,0x9e3779b9)^0xd8bf052e)>>>0;
    const kind=understory[row][col];
    // Place a small family along a contour instead of a sprig per cell.
    for(let k=0;k<5;k++){
      const x=col-4+rand(),z=row-4+rand(),d=clear(x,z);
      if(d<.33)continue;
      const cover=groveProfile(x,z).cover;
      if(cover<.26||cover>1.03||rand()>.56)continue;
      const rim=ease((Math.max(Math.abs(x),Math.abs(z))-2.5)/1.31);
      const h=(.134+.116*rand()+.108*rim)*(.68+.32*ease((d-.32)/.2));
      const type=k<2||rim>.5?kind:'s';
      plant(x,z,h,type,cover);
      for(let j=0;j<3;j++){
        const a=rand()*tau,dist=h*(.51+.62*rand());
        const u=x+Math.cos(a)*dist,v=z+Math.sin(a)*dist;
        if(clear(u,v)>.285&&groveProfile(u,v).cover>.27)plant(u,v,h*(.32+.32*rand()),'s',cover);
      }
    }
  }
  return {positions,colors,bend,indices,shadows};
}

import {grassGLSL} from './field-weather.js';
function mountUnderstory(T,ground,surface,t,ownMesh,wind,light){
  const p=grovePlants(surface),g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p.positions,3));
  g.setAttribute('pigment',new T.Float32BufferAttribute(p.colors,3));
  g.setAttribute('bend',new T.Float32BufferAttribute(p.bend,1));
  g.setIndex(p.indices);
  const m=new T.ShaderMaterial({uniforms:{t,...wind,...light},side:T.DoubleSide,toneMapped:false,
    vertexShader:grassGLSL+`attribute vec3 pigment;attribute float bend;
      varying vec3 rgb;uniform float t;uniform vec3 landTint;
      void main(){
        vec3 p=position;rgb=pigment*landTint;
        float wave=sin(t*1.29+p.x*1.23+p.z*1.64+.54*sin(p.z*2.3-t*.85));
        p.xz+=vec2(.031,.016)*wave*bend;
        p+=sweepGrass(p.xz,bend);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`varying vec3 rgb;
      void main(){
        gl_FragColor=vec4(rgb,1.);
        #include <colorspace_fragment>
      }`});
  ownMesh(ground,g,m).name='Grove / living understory';
  // Soft contact under each rooted cluster. All shadows share a single draw.
  const pos=[],alpha=[],ix=[];
  for(const [x,z,r] of p.shadows){
    const start=alpha.length;
    for(let k=-1;k<9;k++){
      const a=k*tau/9,b=k<0?0:r;
      const u=x+Math.cos(a)*b,v=z+Math.sin(a)*b;
      pos.push(u,surface.height(u+3.5,v+3.5)/unit+.013,v);
      alpha.push(k<0?.55:0);
      if(k>=0)ix.push(start,start+1+k,start+1+(k+1)%9);
    }
  }
  const sg=new T.BufferGeometry();
  sg.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  sg.setAttribute('opacity',new T.Float32BufferAttribute(alpha,1));sg.setIndex(ix);
  const sm=new T.ShaderMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,
    vertexShader:`attribute float opacity;varying float v;
      void main(){v=opacity;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying float v;void main(){gl_FragColor=vec4(.025,.067,.074,v);}`});
  sm.forceSinglePass=true;
  ownMesh(ground,sg,sm).name='Grove / understory contact';
}

// Requests belong to a mounted region, never a global material. A late
// completion after a menu change cannot paint the next battlefield.
export function mount(T,root,i,e,style,ownMesh,markMineFloor){
  const id=index(e.stage),key=keys[id],loader=new T.TextureLoader();
  const haze=motes(T,i.ground,id);
  let alive=true,opening=null;
  loader.load(new URL('regions/opening.webp?v=grove-7',root).href,tex=>{
    if(!alive){tex.dispose();return}
    tex.colorSpace=T.SRGBColorSpace;tex.generateMipmaps=false;tex.minFilter=T.LinearFilter;opening=tex;
  },undefined,()=>{});
  const u={...i.atmosphere?.uniforms,atlasA:{value:new T.Vector4()},atlasB:{value:new T.Vector4()},viewA:{value:null},viewB:{value:null},axisA:{value:new T.Vector2()},axisB:{value:new T.Vector2()},
    blend:{value:0},t:{value:0},base:{value:new T.Color(style.soil)},loaded:{value:0}};
  if(id===2)u.deposits={value:Array.from({length:3},()=>new T.Vector3())};
  const m=new T.ShaderMaterial({uniforms:u,defines:{REGION:id},vertexShader,fragmentShader,toneMapped:false});
  const geo=terrainGeometry(T,e.stage);
  const mesh=ownMesh(i.ground,geo,markMineFloor(i,m));mesh.name='S1 '+key+' / ground';
  if(id===2)mountUnderstory(T,i.ground,land(e.stage),u.t,ownMesh,i.wind,i.atmosphere?.uniforms);
  const reliefTriangles=geo.index.count/3;
  const cache=new Map();
  function request(q){
    if(cache.has(q))return cache.get(q);
    const entry={q,texture:null};cache.set(q,entry);
    loader.load(new URL('regions/'+key+'-'+q+'.webp'+(id===2?'?v=grove-7':''),root).href,tex=>{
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
