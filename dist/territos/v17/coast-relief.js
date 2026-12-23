// The four rocky headlands belong to the ocean side of the native coastline.
// No additional tile, collidable terrain, physics state, or scenery clock.
const up=[0,1,0],tau=Math.PI*2;
const blend=(a,b,k)=>a.map((v,j)=>v+(b[j]-v)*k);
const sat=x=>Math.min(1,Math.max(0,x));
const norm=v=>{const s=Math.hypot(...v)||1;return v.map(x=>x/s)};
function normal(a,b,c){
  const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2];
  const p=c[0]-a[0],q=c[1]-a[1],r=c[2]-a[2];
  return norm([y*r-z*q,z*p-x*r,x*q-y*p]);
}

// Nearly vertical joints cross a shallow bedding plane. A common prevailing
// dip ties several split, slumped blocks together instead of piling spheres.
export function cutHeadlands(stage){
  if(!Number.isInteger(stage)||stage<1||stage>5)throw RangeError('Coastal operation expected');
  let seed=140501+stage*1163;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  const positions=[],colors=[],foliage=[],bounds=[];
  const sun=norm([-11.5,9,1.72]),palette=[
    [[.047,.040,.069],[.32,.208,.149],[.94,.531,.206]],
    [[.036,.049,.077],[.237,.179,.155],[.704,.522,.304]],
    [[.046,.061,.081],[.25,.188,.136],[.855,.597,.273]],
    [[.065,.046,.081],[.36,.171,.135],[1,.385,.118]],
    [[.046,.043,.085],[.245,.167,.189],[.846,.424,.235]]
  ][stage-1];
  function face(a,b,c,ref,value,straw=false){
    let n=normal(a,b,c);
    if(n[0]*ref[0]+n[1]*ref[1]+n[2]*ref[2]<0)n=n.map(x=>-x);
    const facing=n[0]*sun[0]+n[1]*sun[1]+n[2]*sun[2];
    const gain=sat((facing+.17)*.98);
    const hue=straw?value:blend(blend(palette[0],palette[1],sat(.28+.5*n[1]+gain)),palette[2],gain*gain*.91);
    for(const v of [a,b,c]){
      const height=sat((v[1]-.16)*1.37);
      const rim=straw?0:sat((v[1]-.52)*1.8)*gain*gain;
      const strength=straw?.63+.72*(v[3]||0):value*(.51+.31*height+.36*gain);
      positions.push(v[0],v[1],v[2]);foliage.push(straw?v[3]||0:0);
      colors.push(hue[0]*strength+rim*.29,hue[1]*strength+rim*.16,hue[2]*strength+rim*.043);
    }
  }
  // Each discrete stone gets one conservative box, including the wind
  // envelope of all the leaves. A single offset applies to every face.
  function seal(first){
    const sx=Math.sign(positions[first]),sz=Math.sign(positions[first+2]);
    let x=10,z=10,top=0;
    for(let j=first;j<positions.length;j+=3){
      x=Math.min(x,sx*positions[j]-.039*foliage[j/3]);
      z=Math.min(z,sz*positions[j+2]);top=Math.max(top,positions[j+1]);
    }
    for(let j=first;j<positions.length;j+=3)bounds.push(x*sx,z*sz,top);
  }
  function stone(x,z,w,d,top,lean,azimuth,small){
    const first=positions.length;
    const n=small?5:7,cs=Math.cos(azimuth),sn=Math.sin(azimuth),level=top-(small?.43:.97);
    const points=Array.from({length:n},(_,j)=>{
      const a=(j+.29*rnd())*tau/n,dx=w*Math.cos(a)*(.68+rnd()*.34),dz=d*Math.sin(a)*(.73+rnd()*.3);
      return [cs*dx-sn*dz,sn*dx+cs*dz,top+.13*dx-.084*dz+(.014+.193*rnd())*(small?.35:1)];
    });
    const s=.75+rnd()*.38;
    let foot;
    for(const [h,r,k] of (small?[[0,1.1,.64],[.63,.92,1],[1,.59,1.17]]:
      [[0,1.04,.65],[.46,1,.90],[.50,.87,.68],[.82,.704,1],[1,.38,1.21]])){
      const ring=points.map(([dx,dz,peak])=>{
        const p=r*(.945+.076*rnd());
        return [x+dx*p+lean*h,h===0?Math.min(level,-.12):level+(peak-level)*h,z+dz*p+.12*lean*h];
      });
      if(foot)for(let j=0;j<n;j++){
        const l=(j+1)%n,a=foot[j],b=foot[l],u=ring[j],v=ring[l],ref=[(a[0]+b[0])/2-x,.07,(a[2]+b[2])/2-z];
        const tint=s*k*(.81+rnd()*.28);
        face(a,b,u,ref,tint);face(u,b,v,ref,tint*(.91+.19*rnd()));
      }
      foot=ring;
    }
    const cap=[x+lean,top+(small?.045:.147),z+.12*lean];
    for(let j=0;j<n;j++)face(foot[j],foot[(j+1)%n],cap,up,(.91+.18*rnd())*s);
    seal(first);
  }
  function tuft(x,z,h,v){
    const first=positions.length;
    for(let j=0;j<10;j++){
      const a=j*2.4,off=.05+.13*rnd(),dx=Math.cos(a)*off,dz=Math.sin(a)*off;
      const wide=.015+.025*rnd(),len=(.19+.2*rnd())*v;
      const crown=[x+dx*1.47+.06,h+len,z+dz*1.46,1],root=[x+dx*.42,h-.097,z+dz*.42,0];
      const l=[x+dx*.83-.017,h+len*.45,z+dz*.83-wide,.38],r=[x+dx*.83+.017,h+len*.45,z+dz*.83+wide,.38];
      const color=[[.655,.471,.066],[.94,.695,.163],[.268,.293,.045],[.446,.47,.052]][j%4];
      face(root,l,r,up,color,true);face(l,crown,r,up,color,true);
    }
    seal(first);
  }
  for(let side=0;side<4;side++){
    const sx=side&1?-1:1,sz=side&2?-1:1;
    for(const swap of [false,true]){
      const tall=(side+Number(swap)+stage)%2===0;
      const length=tall?1.22:.91;
      const current=.11*(rnd()-.5);
      const place=(u,v)=>swap?[v*sx,u*sz]:[u*sx,v*sz];
      const angle=(swap?1.57:0)+.42*(rnd()-.5);
      for(const [u,v,w,d,h] of [[5.2,2.93,.365,.454,.97],[5.09,3.38,.42,.35,.86],
        [4.81,3.10,.302,.375,.65],[5.27,3.94,.39,.45,.70],[4.90,3.78,.27,.462,.58],
        [5.06,4.45,.34,.418,.64],[4.65,3.56,.231,.24,.49],[4.72,2.71,.208,.22,.44]]){
        const [x,z]=place(u,v+current),y=h*length+.14*rnd();
        stone(x,z,w*1.18,d*1.09,y,.29*sx*(rnd()-.48),angle,false);
      }
      const [u,v]=place(4.91,3.30+current);
      tuft(u,v,.68*length,.81);
      for(let j=0;j<13;j++){
        const [x,z]=place(4.43+rnd()*.35,2.5+rnd()*1.86);
        const r=.06+.112*rnd();
        const h=.192+(Math.max(Math.abs(x),Math.abs(z))-4.3)*.79+r*.78;
        if(j===2||j===11)tuft(x,z,h-.08,.76);
        stone(x,z,r,r*(.79+.79*rnd()),h,.02*sx,angle+j,true);
      }
    }
  }
  return {positions,colors,foliage,bounds};
}

const vertex=`
  varying vec3 cliffColor,cliffPoint;
  attribute float leaf;
  attribute vec3 rockTone,shelfBox;
  uniform float wind;
  void main(){
    vec3 p=position;
    if(leaf>0.) p.x+=leaf*.039*sin(wind*2.27+p.z*5.52+p.x*3.88);
    // The signed camera direction gives the horizontal reach of a vertical
    // edge projected to y=0. Always leave a full 8x8 opening. When the
    // camera comes around, sink the complete block into its original bank.
    vec2 slope=sign(shelfBox.xy)*cameraPosition.xz/cameraPosition.y;
    vec2 clearance=max(vec2(0.),abs(shelfBox.xy)-4.043);
    vec2 room=clearance/max(vec2(.002),slope);
    float allowed=max(room.x,room.y);
    float excess=max(0.,shelfBox.z-allowed);
    p.y-=excess;
    cliffPoint=p;
    cliffColor=rockTone;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }`;
const fragment=`
  varying vec3 cliffColor,cliffPoint;
  uniform sampler2D mineral;
  void main(){
    vec2 lattice=floor((cliffPoint.xz+vec2(.41,.63)*cliffPoint.y)*48.);
    vec3 chip=texture2D(mineral,lattice*(1./94.)).rgb;
    float strata=fract(5.3*cliffPoint.y-.55*cliffPoint.x+.79*cliffPoint.z+chip.r*.61);
    float band=.98-.21*step(.90,strata)+.07*step(.965,strata);
    vec3 natural=cliffColor*(.64+1.11*chip.r)*band;
    natural+=vec3(.011,.016,.038)*(1.-smoothstep(.34,.96,cliffPoint.y));
    natural*=mix(.59,1.06,smoothstep(.06,.79,cliffPoint.y));
    gl_FragColor=vec4(natural,1.);
    #include <colorspace_fragment>
  }`;

// A narrow reflected path in world space rather than a filter over the UI.
// Share the foam, wave and spray samples already fetched by coastalWater.
const reflection=`
  if(duskStrength>0.){
    float toSun=smoothstep(4.3,9.5,-p.x);
    float axis=abs(p.y+.19*p.x+.75);
    float cone=1.-smoothstep(.25,3.9,axis);
    float halo=toSun*cone*cone*duskStrength;
    float ripples=sin(dot(p,vec2(27.,25.))+spray*5.8+coastTime*currentWind*1.52);
    float chop=sin(16.*p.x+22.*p.y+wave*6.+coastTime*currentWind*1.12);
    float molten=smoothstep(.66,.96,ripples*.78+chop*.29)*smoothstep(.33,.75,wave);
    vec3 sunset=vec3(1.,.503,.148);
    vec3 sea=gl_FragColor.rgb;
    sea*=mix(vec3(.73,.95,1.),vec3(1.),smoothstep(.17,.67,wash));
    sea=mix(sea,vec3(.302,.15,.146),halo*.52);
    sea+=halo*(.08+1.72*molten)*sunset;
    float breaker=step(.69,abs(.54*chop+.55*ripples))*smoothstep(.33,.78,spray);
    sea+=vec3(.105,.226,.257)*breaker*(1.-smoothstep(.25,1.45,d));
    gl_FragColor.rgb=sea;
  }
`;

export function mountHeadlands(T,i,stage,mineral,ownMesh){
  const cut=cutHeadlands(stage),geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(cut.positions,3));
  geo.setAttribute('rockTone',new T.Float32BufferAttribute(cut.colors,3));
  geo.setAttribute('shelfBox',new T.Float32BufferAttribute(cut.bounds,3));
  geo.setAttribute('leaf',new T.Float32BufferAttribute(cut.foliage,1));
  const wind={value:0},mat=new T.ShaderMaterial({
    vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide,transparent:true,
    forceSinglePass:true,depthWrite:true,toneMapped:false,uniforms:{wind,mineral:{value:mineral}}
  });
  const group=ownMesh(i.ground,geo,mat);
  group.name='Quay / jointed sandstone and sea oats';
  const water=i.water,duskStrength={value:0};
  const exposure=[1,.42,.61,1.15,.76][stage-1];
  if(water?.uniforms?.coastTime){
    water.uniforms.duskStrength=duskStrength;
    water.fragmentShader='uniform float duskStrength;\n'+water.fragmentShader.replace(
      '#include <colorspace_fragment>',reflection+'\n#include <colorspace_fragment>');
  }
  return {caster:group,step(time,low,reduce){
    group.visible=!low;
    wind.value=low||reduce?0:Math.floor(time*12)/12;
    duskStrength.value=low?0:exposure;
  }};
}
