// Small, coherent groups of movement beyond the playable rim. The existing
// motes are the distant layer. These are silhouettes in the same world space
// as the ground and use its clock, including pauses, replays and camera turns.
const {PI,sin,cos,abs,max,min,floor}=Math;
const fract=x=>x-floor(x);
const clamp=x=>min(1,max(0,x));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
const sea=-1.066; // just over the opaque -1.08 water plane
// Locations of orange pools common to the four projected core views.
const vents=[[-3.05,6.4,.1],[6.85,-3,.14],[-7.35,-2.75,.15],[-4.75,6.05,.15]];
const slopes=[[-5.45,3.1],[5.65,-3.6],[3.3,5.52],[-3.3,-5.8]];
const clearings=[[-5.22,3.24],[5.57,-3.4],[3.1,5.1],[-3.4,-5.5]];
const projection=Math.sqrt(42*42-23*23)/23;
const hexX=[.5,-.5,-1,-.5,.5,1],hexY=[.866,.866,0,-.866,-.866,0];

export function mountWildlife(T,ground,{stage,profile}){
  const region=floor((stage-1)/5),strength=profile.strength;
  // Largest batch is four shafts with their glints, at most 4 × 186 vertices.
  const geometry=new T.BufferGeometry(),capacity=768;
  const positions=new T.BufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage);
  const colors=new T.BufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position',positions);
  geometry.setAttribute('color',colors);
  const material=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,
    toneMapped:false,side:T.DoubleSide});
  material.forceSinglePass=true;
  const mesh=new T.Mesh(geometry,material);
  mesh.name='Outer terrain / '+['shoals','scree','canopy rays','lava fountains'][region];
  mesh.renderOrder=3;mesh.frustumCulled=false;mesh.visible=false;
  ground.add(mesh);

  // Cast each vertex back down the orthographic viewing ray. Fade out on
  // approach to the projected board even while rotating between quadrants.
  const color=new T.Color();
  let count=0,rightX,rightZ,clock,low,rotation,warning,disposed=false;
  function vertex(x,y,z,a){
    const edge=min(max(abs(x),abs(z)),max(abs(x+y*projection*rightZ),abs(z-y*projection*rightX)));
    positions.setXYZ(count,x,y,z);
    colors.setXYZW(count++,color.r,color.g,color.b,a*smooth((edge-4.22)*1.95));
  }
  // Camera-facing, feathered, six-facet puff. Also used for illuminated air.
  function halo(x,y,z,w,h,hex,opacity){
    if(opacity<.006)return;
    color.setHex(hex);
    let u=w,v=0;
    for(let j=0;j<6;j++){
      const nx=hexX[j]*w,ny=hexY[j]*h;
      vertex(x,y,z,opacity);
      vertex(x+u*rightX,y+v,z+u*rightZ,0);
      vertex(x+nx*rightX,y+ny,z+nx*rightZ,0);
      u=nx;v=ny;
    }
  }
  function fleck(x,y,z,w,h,hex,a){
    color.setHex(hex);
    const dx=w*rightX,dz=w*rightZ;
    vertex(x-dx,y,z-dz,a);vertex(x,y+h,z,a);vertex(x+dx,y,z+dz,a);
    vertex(x-dx,y,z-dz,a);vertex(x,y-h,z,a);vertex(x+dx,y,z+dz,a);
  }
  // A falling shaft widens toward the moss. The same tapered strip inverted
  // and tightly pinched forms the hot centre of a rising plume.
  function shaft(x,y,z,w,dx,dy,dz,r,hex,a,top){
    const bx=x+dx,bz=z+dz,by=y+dy;
    color.setHex(hex);
    for(let s=-1;s<=1;s+=2){
      const u=s*rightX,v=s*rightZ;
      vertex(x,y,z,a);vertex(x+u*w,y,z+v*w,0);vertex(bx,by,bz,top);
      vertex(x+u*w,y,z+v*w,0);vertex(bx+u*r,by,bz+v*r,0);vertex(bx,by,bz,top);
    }
  }

  // A glide alternates with a few wing beats. Fish school under the shadow
  // in echelon, keeping to the blue side of the beach. Land depth clips both.
  function shoals(){
    const t=clock*(.93+strength*.26);
    for(let side=0;side<(low?2:4);side++){
      const a=PI*.5*side,dx=sin(a),dz=cos(a);
      const q=fract(t*.044+side*.318+stage*.075);
      const travel=15*q-7.5,depth=6.72+.29*sin(t*.56+side);
      for(let j=0;j<(low?3:6);j++){
        const f=travel-.245*j-j%2*.12,d=depth+.23*sin(j*2.4+t*.83)+.058*j;
        const x=d*dz+f*dx,z=f*dz-d*dx;
        const h=.123+.024*cos(j*4.1),w=.048+.011*cos(j*4.1);
        const tail=.048*sin(t*9+j*1.64);
        const alpha=sin(PI*q)*(.38+.1*cos(t*.77+j));
        color.setHex(0x052e3d);
        for(let s=-1;s<=1;s+=2){
          vertex(x+dx*h,sea,z+dz*h,.62*alpha);
          vertex(x+dz*w*s,sea,z-dx*w*s,alpha);
          vertex(x-dx*h+tail*dz,sea,z-dz*h-tail*dx,alpha);
        }
        vertex(x-dx*h*.81+tail*dz,sea,z-dz*h*.81-tail*dx,alpha);
        vertex(x-dx*h*1.55+(tail+w)*dz,sea,z-dz*h*1.55-(tail+w)*dx,alpha);
        vertex(x-dx*h*1.55+(tail-w)*dz,sea,z-dz*h*1.55-(tail-w)*dx,alpha);
        const shine=max(0,sin(.9*t+j*2.1))**12;
        if(!low&&shine>.2)fleck(x,sea+.018,z,.051,.018,0x95efd5,alpha*shine);
      }
      const flight=fract((t+side*4.9)*.048+.1);
      if(flight>.41)continue;
      const u=flight/.41,f=7.8-15.6*u,d=6.85+.49*cos(PI*u+side);
      const x=d*dz+f*dx,z=f*dz-d*dx;
      const aShadow=.34*sin(PI*u),wing=.52+.11*sin(t*7.5)*max(0,sin(t*1.87));
      color.setHex(0x062435);
      for(let s=-1;s<=1;s+=2){
        const wx=s*dz*wing,wz=-s*dx*wing;
        vertex(x-.09*dx,sea,z-.09*dz,aShadow);
        vertex(x+.15*dx,sea,z+.15*dz,aShadow);
        vertex(x+.5*wx-.12*dx,sea,z+.5*wz-.12*dz,aShadow);
        vertex(x+.15*dx,sea,z+.15*dz,aShadow);
        vertex(x+.5*wx-.12*dx,sea,z+.5*wz-.12*dz,aShadow);
        vertex(x+wx+.17*dx,sea,z+wz+.17*dz,aShadow*.65);
      }
    }
  }

  function scree(){
    const t=clock*(.77+strength*.48);
    for(let j=0;j<(low?2:4);j++){
      const [x,z]=slopes[j],sx=Math.sign(x),sz=Math.sign(z);
      const q=fract(t*.106+j*.409+stage*.27);
      for(let k=0;k<(low?3:6);k++){
        const u=fract(q-.034*k),fade=sin(PI*u);
        const px=x+1.65*(u-.49)+.34*cos(k*5),pz=z+.76*(u-.49)+.4*sin(k*2);
        const h=.29+.48*u+.14*sin(t*.82+k);
        halo(px,h,pz,(.51+.53*u)*(.81+.15*sin(k)),.18+.43*u,
          k%2?0xf3b872:0xe4a581,(.07+.16*strength)*fade);
      }
      // A short grounded cascade, separate from the tactical rockfall cue.
      // Keep it out along the unsupported highland, never on a playable cell.
      if(q>.34)continue;
      for(let n=0;n<4;n++){
        const u=(q-.022*n)*4;
        if(u<=0||u>=1)continue;
        const px=x+sx*u*(.66+.13*n),pz=z+sz*u*(.62+.29*cos(n*2.3));
        const h=.15+.17*abs(sin(PI*2.5*u))*(1-u)-.2*u*u;
        const size=.052+.017*cos(n*2.6),a=.82*sin(PI*u);
        fleck(px,h,pz,size,size*(.82+.32*cos(14*u)),0x5f3930,a);
        fleck(px,h+.019,pz,size*.82,size*.33,0xf5b977,a);
      }
    }
  }

  function canopy(){
    const t=clock,night=stage>=14,beam=night?0xb8b2ff:0xffefb0;
    for(let j=0;j<(low?2:4);j++){
      const [x,z]=clearings[j],sway=sin(.51*t+j*1.7);
      const dx=-.82+.19*sway,dz=.36+.12*cos(.34*t+j);
      const a=(night?.095:.16)*(.74+.24*sin(.78*t+3*j)+.11*sin(1.2*t-j));
      shaft(x,.13,z,.51,dx,2.55,dz,.23,beam,a,a*.14);
      if(!low)shaft(x+.47,.13,z,.12,dx,2.3,dz,.085,beam,a*.81,a*.12);
      halo(x,.19,z,.53,.22,night?0xb199ff:0xefda8a,a*.82);
      // Grouped insects pulse in pairs around a root. A glint only brightens
      // as it drifts into the shaft, in contrast to constant distant motes.
      for(let k=0;k<(low?3:6);k++){
        const p=t*(.65+.044*k)+j*2+k*3.71;
        const u=.28+.19*sin(p*.65+4);
        const px=x+u*dx+.45*cos(p),pz=z+u*dz+.33*sin(p*1.29);
        const h=.16+2.55*u+.13*sin(p*1.83);
        const flash=(.5+.5*cos(2*p))**3;
        const shine=(.28+.64*flash)*(.75+.24*cos(p*.47+j));
        const tint=night?0xf1cdff:0xffeb8d;
        if(shine>.35)halo(px,h,pz,.12,.14,night?0xb790ff:0xffd468,.59*shine);
        fleck(px,h,pz,.031,.039,tint,shine);
      }
    }
  }

  function fountains(){
    const t=clock*(.59+.46*strength);
    for(let j=0;j<(low?2:4);j++){
      const [x,z,y]=vents[j];
      const q=fract(t*(.247+j*.012)+j*.37+.18);
      const beat=sin(PI*q)**5;
      const power=beat*(.31+.64*strength+(warning?.18:0));
      const h=.09+power*(1+.12*sin(t*11+j));
      halo(x,y+.08,z,.52,.24+.5*h,0xff7412,.22+.46*power);
      shaft(x,y,z,.24,.08*h,h,.04,.032,0xffbb32,.68,.2*power);
      shaft(x,y,z,.107,.053*h,h*.75,0,.016,0xfff3a4,.95,.43*power);
      for(let k=0;k<(low?3:8);k++){
        const u=(q-.35-.019*k)/.47;
        if(u<=0||u>=1)continue;
        const angle=k*2.4+j,rad=(.24+.52*strength)*u;
        const px=x+cos(angle)*rad,pz=z+sin(angle)*rad;
        const lift=(.44+.92*strength)*(.98+.28*sin(4.2*k));
        const py=y+4*u*(1-u)*lift;
        const size=.043-.022*u;
        fleck(px,py,pz,size,size*(1+1.6*abs(1-2*u)),u<.53?0xffed8b:0xff7e18,.94*(1-u*u));
      }
    }
  }

  function step(frame){
    if(disposed)return;
    if(frame.reduced||globalThis.CORIUM_VIEW?.particles===false){
      mesh.visible=false;return;
    }
    const rate=frame.low?10:18;
    const now=floor(frame.time*rate)/rate,yaw=frame.rotation||0;
    const alerted=!!frame.scene?.environment?.warning;
    if(mesh.visible&&now===clock&&yaw===rotation&&frame.low===low&&alerted===warning)return;
    clock=now;rotation=yaw;low=frame.low;warning=alerted;
    const a=(rotation+.5)*PI/2;
    rightX=sin(a);rightZ=-cos(a);
    count=0;
    if(region===0)shoals();
    if(region===1)scree();
    if(region===2)canopy();
    if(region===3)fountains();
    mesh.visible=count>0;
    geometry.setDrawRange(0,count);
    positions.needsUpdate=colors.needsUpdate=true;
  }
  return {step,dispose(){
    if(disposed)return;
    disposed=true;mesh.removeFromParent();geometry.dispose();material.dispose();
  }};
}
