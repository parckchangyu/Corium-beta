// An original relief pass over the verified Unity player. All coordinates are
// in battlefield cells. Nothing in this file participates in the pick graph.
;globalThis.CoriumFrontier=(()=>{
  'use strict';
  const {sin,cos,PI,hypot,abs,min,max,floor}=Math,TAU=2*PI;
  const plus=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
  const diff=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];
  const blend=(a,b,t)=>plus(mul(a,1-t),mul(b,t));
  const norm=a=>mul(a,1/(hypot(...a)||1));
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const up=[0,1,0],rgb=h=>[(h>>16)/255,((h>>8)&255)/255,(h&255)/255];
  const palettes=[
    [0x1d3745,0x385569,0x607775,0x879882,0xded7a4,0xd5f6cb,0x51e8db],
    [0x3d2631,0x763a37,0xb95638,0xe38b4f,0xffc072,0xffefa4,0x57e9e4],
    [0x152339,0x163c42,0x296052,0x60973e,0xb0d964,0xe2fc89,0x8dffda],
    [0x19172d,0x2e2844,0x473751,0x645177,0x99819a,0xfab14f,0xff4a16]
  ];
  function sculpt(stage,low=false){
    const region=floor((stage-1)/5),variant=(stage-1)%5;
    const coast=region===0,iron=region===1,wood=region===2,core=region===3;
    const ink=palettes[region],points=[],tones=[],motion=[];
    let seed=0,dx,dz;
    const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const range=(a,b)=>a+rnd()*(b-a);
    const radial=(p,a,r,h=0)=>plus(p,[r*cos(a),h,r*sin(a)]);
    const key=norm([-.68,.91,.34]);
    function face(a,b,c,hex,shade=1,kind=0,d=null){
      let v=norm(cross(diff(b,a),diff(c,a)));
      if(v[1]<0)v=mul(v,-1);
      const noon=max(0,v[0]*key[0]+v[1]*key[1]+v[2]*key[2]);
      let k=shade*(.72+.11*v[1]+.31*noon);
      const t=mul(rgb(hex),k);
      const tone=kind===2||kind===3?blend(t,rgb(hex),.54):t;
      for(const p of d?[a,b,c,a,c,d]:[a,b,c]){
        // Clamp at the creative boundary, never at a camera-dependent edge.
        const x=max(2.34,p[0]),z=max(2.34,p[2]);
        const X=dx*x,Z=dz*z;
        const px=x>z?max(X*dx,5.04)*dx:X,pz=z>=x?max(Z*dz,5.04)*dz:Z;
        const y=p[1];
        points.push(px,y,pz);
        const occlusion=max(.44,min(1,.89+.20*y));
        const a=kind===2||kind===3?1:occlusion;
        tones.push(tone[0]*a,tone[1]*a,tone[2]*a+.036*(1-a));
        motion.push(kind);
      }
    }
    // Strata share a broken outline. Each cut has an underside, an illuminated
    // bevel and a sloping lid, with the thin bedding planes kept in register.
    function column(p,w,d,h,top,band=0,n=7){
      const a=rnd()*TAU,q=range(-.21,.24),spin=range(-.35,.35);
      const foot=[],slope=range(-.15,.16);
      for(let j=0;j<n;j++){
        const r=range(.79,1.16),u=cos(a+j*TAU/n)*w*r,v=sin(a+j*TAU/n)*d*r;
        foot.push([u*cos(spin)-v*sin(spin),range(-.044,.044)+slope*u,v*cos(spin)+u*sin(spin)]);
      }
      const ring=(height,r)=>foot.map(([x,y,z])=>plus(p,[x*r+q*w*height,y+h*height,z*r]));
      const layers=band?[[0,1.04,0],[.34,.99,1],[.4,.98,band],[.45,.96,0],[.48,1,1],[.81,.97,2],[.93,.96,1],[1,.84,3]]:
        [[0,1.05,0],[.72,1,1],[.9,.95,2],[1,.75,3]];
      let prev=ring(...layers[0]);
      for(let j=1;j<layers.length;j++){
        const [height,r,k]=layers[j],cur=ring(height,r);
        for(let s=0;s<n;s++){
          const t=(s+1)%n;
          face(prev[s],cur[s],cur[t],ink[k],range(.76,1.13),k===6?3:0,prev[t]);
        }
        prev=cur;
      }
      const head=plus(p,[q*w,h+.025,0]);
      for(let s=0;s<n;s++)face(prev[s],head,prev[(s+1)%n],top,range(.92,1.07));
      return head;
    }
    // Tapered strips share their spine, so roots, limbs and veins can bend.
    function limb(path,width,hex,taper=.16,kind=0,n=5){
      let prev,axis=[1,0,0];
      for(let j=0;j<path.length;j++){
        const p=path[j],v=norm(diff(path[min(path.length-1,j+1)],path[max(0,j-1)]));
        if(abs(v[0])>.97&&j===0)axis=up;
        const side=norm(cross(v,axis));axis=norm(cross(side,v));
        const r=width*(1-(1-taper)*j/(path.length-1)),ring=[];
        for(let s=0;s<n;s++)ring.push(plus(p,plus(mul(axis,r*cos(TAU*s/n)),mul(side,r*sin(TAU*s/n)))));
        if(prev)for(let s=0;s<n;s++){
          const t=(s+1)%n;
          face(prev[s],prev[t],ring[t],hex,.83+.06*s,kind,ring[s]);
        }
        prev=ring;
      }
    }
    function shard(p,h,w,lean,angle,c,light){
      const a=radial(p,angle,h*lean,h*.70),tip=radial(p,angle,h*lean*1.32,h);
      for(let j=0;j<5;j++){
        const s=angle+j*TAU/5,t=s+TAU/5;
        const l=radial(a,s,w*.83,cos(s)*w*.46),r=radial(a,t,w*.83,cos(t)*w*.46);
        const b=radial(p,s,w),d=radial(p,t,w);
        face(b,d,r,c,.56+abs(sin(s*1.63))*.5,0,l);
        face(l,r,tip,j%3?c:light,1.15,2);
        if(j%2)face(l,blend(l,r,.14),blend(l,b,.78),light,.98,2);
      }
    }
    function tuft(p,h,base,tip,petals=false){
      for(let j=0;j<(low?5:9);j++){
        const a=j*2.4+p[0]*3,d=range(.38,1.04)*h,w=h*(petals?.18:.085);
        const elbow=radial(p,a,d*.46,d*.62),end=radial(p,a,d,range(.44,1.15)*d);
        const b=radial(elbow,a+PI*.5,w),c=radial(elbow,a-PI*.5,w);
        face(p,b,c,base,1,1);face(b,c,end,tip,range(.79,1.17),petals?2:1);
      }
    }
    function fan(p,w,high,dark,light,kind=1){
      const a=rnd()*TAU,peak=plus(p,[.03,high,0]);
      const at=j=>radial(p,a+j*TAU/9,w*(.88+.12*cos(j*4)),sin(j*5)*.053);
      for(let j=0;j<9;j++){
        const b=at(j),c=at((j+1)%9),v=blend(b,peak,.45),t=blend(c,peak,.45);
        face(b,c,t,dark,.91+.13*cos(j),kind,v);
        face(v,t,peak,light,1+.14*sin(j),kind);
        face(b,c,plus(p,[0,-.08,0]),dark,.56,kind);
      }
    }
    function pine(p,h,side){
      const trunk=[p,plus(p,[.13*side,h*.48,-.05]),plus(p,[.27*side,h,-.04])];
      limb(trunk,h*.063,0x503e35);
      for(let k=0;k<4;k++){
        const t=.26+k*.16,l=blend(p,trunk[2],t),r=h*(.33-.055*k);
        fan(l,r,h*.34,k%2?0x135256:0x175844,k===3?0x88bc68:0x4a9b71);
      }
    }
    function crown(p,s){
      const a=rnd()*TAU,stalk=0x533546;
      const bend=radial(p,a,s*.32,s*.84),high=radial(p,a+.4,s*.30,s*1.55);
      limb([p,radial(p,a-.28,s*.04,s*.44),bend,high],s*.29,stalk,.24,0,7);
      for(let j=0;j<6;j++){
        const b=a+2.4*j,end=radial(p,b,s*range(.7,1.2),-.28);
        limb([bend,radial(p,b,s*.34,s*.32),radial(p,b,s*.69,.07),end],s*.157,j%2?0x784331:stalk);
      }
      for(let j=0;j<5;j++){
        const b=a+2.4*j,v=radial(bend,b,s*.59,.23*s),cap=radial(v,b,s*.17,range(.22,.65)*s);
        limb([bend,v,cap],s*.11,stalk);
        const colors=[[0x156066,0x6db55d],[0x176367,0x4ab080],[0x28496f,0x7da45a],[0x367855,0xb4bd47],[0x3d4180,0xc378b7]][variant];
        fan(cap,s*.70,s*.40,...colors);
        for(let k=0;k<3;k++){
          const tip=radial(cap,b+k*1.8,s*.35,range(.06,.26)*s);
          fan(tip,s*range(.24,.46),s*.29,...colors);
        }
        const drop=radial(cap,b,s*.56,.02);
        const end=plus(drop,[.07,s*range(-.89,-.47),.09]);
        limb([drop,blend(drop,end,.55),end],.027,0x76ad4e,.52,1,3);
        shard(plus(end,[0,-.2,0]),.23,.076,.05,b,0xff9951,0xffef90);
      }
    }
    function falls(p,w,h){
      for(let i=0;i<5;i++){
        const a=w*(i-2)*.36,f=range(.09,.32),d=h*range(.86,1.1);
        const bank=(x,y,z)=>plus(p,[x+a,y,z+.025*sin(i)]);
        const ribbon=[bank(0,0,0),bank(0,-.17,.28),bank(-.07,-d*.45,.36),bank(.09,-d,.56)];
        limb(ribbon,w*f,core?(i%2?0xffac35:0xee3d17):(i%2?0x8bece7:0x26a6bd),.7,3,4);
        if(!low)tuft(ribbon[3],.25,0x486779,core?0xff9f30:0xd0fff3,true);
      }
    }
    for(let k=0;k<4;k++){
      dx=k%2?1:-1;dz=k<2?-1:1;
      seed=93061*stage+107*k;
      const special=(k+variant)%3===0,amp=range(.91,1.12);
      // Asymmetrical shoulders leading from the flat landing corridor out
      // to a broad summit. No duplicate shelves mirrored about a dock.
      for(let side=0;side<2;side++){
        const local=(r,y,z)=>side?[z,y,r]:[r,y,z];
        for(let j=0;j<6;j++){
          const t=j/5,u=3.0+t*2.91,r=5.75+.42*t+range(-.15,.17);
          const h=(.10+.45*t+range(0,.34))*amp;
          const base=local(r,-1.10,u);
          const top=column(base,side?.59:.75,side?.76:.59,1.1+h,ink[wood?3:2],core?6:iron?4:0,core?6:8);
          if(j%2===0||wood)tuft(top,range(.22,.54),ink[2],ink[wood?4:3]);
          if(wood&&j%2===1)tuft(top,.37,0xa84d90,0xffb4bf,true);
          for(let f=0;f<(low?2:4);f++){
            const b=local(5.24+rnd()*.24,-.30,u+range(-.46,.46)),w=range(.12,.35);
            const q=column(b,w,w*.8,.33+w*range(.25,.79),ink[3],0,5);
            if(f%2===1)tuft(q,range(.13,.34),ink[2],ink[4]);
          }
        }
        // Eroded foot of the cliff. Lower stacks lead into the outer plate.
        for(let j=0;j<(low?4:12);j++){
          const v=range(2.69,4.69),rad=range(5.48,7.86),w=range(.16,.56);
          const p=local(rad,-1.26,v-.44);
          const cap=column(p,w,w*1.28,range(.63,1.53),ink[2],0,6);
          if(j%3===0)tuft(cap,.32,ink[1],ink[3]);
        }
        for(let j=0;j<3;j++){
          const reach=6.94+j*.83;
          const b=local(reach,-1.45,range(3.78,5.23)),h=range(.54,1.38)+.15*j;
          const peak=column(b,range(.67,1.11),.87,1.45+h,ink[2],core?6:iron?4:0,core?6:8);
          for(let m=0;m<(low?3:7);m++){
            const a=m*2.4,q=radial(peak,a,range(.24,.66),-.19);
            const cap=column(q,range(.13,.3),.17,range(.19,.39),ink[3],0,5);
            if(core||iron)shard(cap,range(.1,.39),.084,.42,a,ink[6],ink[5]);
            else tuft(cap,.29,ink[3],ink[4]);
          }
          if(wood)crown(peak,.71);
          if(coast&&j!==1)pine(peak,range(.87,1.56),dx);
          if(iron&&j!==1||core&&j===1)shard(peak,.88,.19,.3,k,ink[6],ink[5]);
        }
      }
      const summit=column([6.64,-1.52,6.44],1.61,1.39,2.38,ink[3],core?6:iron?4:0,9);
      if(coast){
        for(let j=0;j<3;j++){
          const q=column([6.91+j*.33,-.15,5.18+j*.87],.76,.79,1.94-j*.28,0x75a668,0,7);
          pine(q,amp*(j===1?1.91:1.21),j%2?1:-1);
        }
        falls([6.29,1.13,6.82],.63,2.05);
        for(let j=0;j<5;j++)shard([5.47+.33*rnd(),.3,5.58+.76*rnd()],range(.42,.98),.17,.33,j,0x42aebd,0xbbfff1);
      }else if(iron){
        // Thin eroded pillars with iron-rich bedding and exposed geodes.
        const vein=[0x35c5c6,0xf29a54,0x83cae7,0xe9776c,0x74dea6][variant];
        for(let j=0;j<4;j++){
          const p=radial(summit,j*1.89,.9,-.93),w=range(.43,.83);
          const ledge=column(p,w,w*.84,(j===1?2.65:range(1.11,1.78))*amp,0xe59350,4);
          column(ledge,w*.75,w*.72,range(.12,.31),0xf4ae62,0,7);
        }
        for(let j=0;j<7;j++)shard(radial(summit,j*1.27,range(.2,.83)),j===0?1.98:range(.46,1.38),
          j===0?.40:.21,j===0?.18:.66,j*1.27,vein,0xfff9d4);
      }else if(wood){
        crown(summit,special?1.47:1.22);
        for(let j=0;j<8;j++){
          const p=radial(summit,j*2.4,1.07,-.28);
          const cap=plus(p,[.14,range(.14,.59),.12]);
          limb([p,cap],.078,0xc7b890,.66);
          fan(cap,range(.26,.48),.26,0x8e356b,0xff80a5,2);
          tuft(p,.51,0x177168,0x85d968);
        }
      }else{
        for(let j=0;j<8;j++){
          const base=radial(summit,j*TAU/8,1.24,-1.62);
          const h=range(1.1,2.73)+(j===0?.7:0);
          const q=column(base,.52,.54,h,0x654262,6,6);
          if(j%2===0)shard(q,range(.82,1.79),.3,.24,j*.79,0x301b3d,0xff8034);
        }
        for(let j=0;j<4;j++)shard(radial(summit,j*1.57,.41),range(.4,1.26),.24,.4,j*1.57,0xff6016,0xffed85);
        falls([6.3,1.12,6.96],.56,2.35);
      }
    }
    // A small height buffer bakes skylight occlusion into the vertices once.
    // No shadow-map pass or per-frame ray casts on mobile.
    const field=new Float32Array(256*256).fill(-2),samples=[2,-2,512,-512,766,-770,771,-765];
    for(let j=0;j<points.length;j+=3){
      const id=roundCell(points[j])+256*roundCell(points[j+2]);
      if(points[j+1]>field[id])field[id]=points[j+1];
    }
    function roundCell(v){return min(248,max(7,128+Math.round(v*11)))}
    for(let j=0;j<points.length;j+=3){
      if(motion[j/3]>1)continue;
      const p=roundCell(points[j])+256*roundCell(points[j+2]),h=points[j+1];
      let shade=0;
      for(const d of samples)
        shade+=min(1,max(0,(field[p+d]-h-.05)*2.7));
      const k=1-shade*.063;
      tones[j]*=k;tones[j+1]*=k;tones[j+2]*=.25+.75*k;
    }
    return {points,tones,motion};
  }
  // The eye's horizontal projection times cot(pitch) gives the exact offset
  // to the pick plane. Shorten silhouettes on approach, then reject any
  // remaining overlap behind the camera-facing lip and both ship footprints.
  const vertexShader=`
    attribute vec3 paint;
    attribute float drift;
    uniform float clock;
    uniform vec2 parallax;
    varying vec3 pigment,world;
    varying vec2 flatPos;
    varying float kind;
    void main(){
      vec3 p=position;
      if(drift==1.){
        p.x+=.018*sin(clock*1.91+dot(p.xz,vec2(.87,.6)))*clamp(p.y+.18,0.,1.5);
      }

      float approach=dot(normalize(p.xz),parallax);
      float trim=smoothstep(.48,1.47,approach);
      float back=smoothstep(.36,1.16,-approach);
      p.y*=p.y>0.?1.-.74*trim:1.-.88*back;
      p.y-=.11*trim;
      flatPos=p.xz-parallax*p.y;
      pigment=paint;world=p;kind=drift;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`;
  const fragmentShader=`
    uniform float clock;
    uniform vec4 hullA,hullB;
    uniform sampler2D mineral;
    uniform vec3 bounce;
    varying vec2 flatPos;
    varying vec3 pigment,world;
    varying float kind;
    float clearOf(vec4 h){
      vec2 gap=flatPos-h.xy;
      return length(vec2(gap.x-gap.y,gap.x+gap.y)/h.zw);
    }
    float grain(vec3 p){
      p=fract(p*vec3(.1031,.1030,.0973));
      p+=dot(p,p.yxz+33.33);
      return fract((p.x+p.y)*p.z);
    }
    void main(){
      float gap=max(abs(flatPos.x),abs(flatPos.y))-5.;
      if(gap<.012)discard;
      float ships=min(clearOf(hullA),clearOf(hullB));
      if(ships<1.)discard;
      vec3 c=pigment;
      float n=grain(floor(world*vec3(11.,24.,11.)))*.055-.026;
      float seam=sin(16.*world.y+world.z*1.7+sin(world.x*3.));
      if(kind<.5){
        vec2 uv=vec2(dot(world.xz,vec2(.48,-.36)),.28*(world.z+world.x)+world.y*.43);
        float textureLight=sqrt(texture2D(mineral,uv).g);
        c*=.72+.61*textureLight+n+.062*seam;
        c+=vec3(.084,.045,.014)*max(0.,sin(world.x*1.73-world.z*.65+world.y*1.7))*.9;
        c+=vec3(.04,.038,.039)*smoothstep(.92,1.,seam);
      }else if(kind<1.5){
        c*=1.+.06*sin(dot(world.xz,vec2(.5,1.3))+clock)+n;
      }else{
        float t=clock*(kind>2.5?3.6:1.8);
        float spark=.5+.5*sin(t+world.y*6.+dot(world.xz,vec2(1.4,2.7)));
        c+=spark*spark*vec3(.18,.104,.043);
      }
      float foot=smoothstep(-1.32,-.13,world.y+.063*seam);
      float air=smoothstep(6.6,10.2,max(abs(world.x),abs(world.z)));
      // Colour reflected by surf, ferric dust, moss or lava, strongest on
      // the exposed underside and kept off the playable ground.
      float rimLight=(.6+.4*sin(world.z*3.3+world.y+.86*clock))*(1.-smoothstep(-.83,.58,world.y));
      c+=bounce*rimLight;
      c+=vec3(.08,.13,.14)*(1.-foot);
      c*=.74+.26*smoothstep(-.83,.49,world.y);
      c=mix(c,vec3(.081,.123,.218),air*.52);
      float alpha=smoothstep(.012,.116,gap)*smoothstep(1.,1.32,ships)*foot;
      if(alpha<.025)discard;
      gl_FragColor=vec4(c,alpha);
    }`;
  function mount(T,i,e,ownMesh,mineral){
    const low=globalThis.CORIUM_VIEW?.quality==='low',data=sculpt(e.stage,low);
    const geometry=new T.BufferGeometry();
    for(const [key,values,n] of [['position',data.points,3],['paint',data.tones,3],['drift',data.motion,1]])
      geometry.setAttribute(key,new T.Float32BufferAttribute(values,n));
    const bounce=rgb([0x168e97,0xc95d2e,0x225239,0xff5314][floor((e.stage-1)/5)]);
    const uniforms={mineral:{value:mineral},bounce:{value:bounce},clock:{value:0},parallax:{value:new T.Vector2()},
      hullA:{value:new T.Vector4()},hullB:{value:new T.Vector4()}};
    const mat=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,
      transparent:true,side:T.DoubleSide,forceSinglePass:true,toneMapped:false});
    const mesh=ownMesh(i.ground,geometry,mat);
    mesh.name='CORIUM / outer relief';
    mesh.scale.set(1/i.ground.scale.x,1,1/i.ground.scale.z);
    mesh.visible=false;mesh.renderOrder=-32;
    mesh.userData.noCast=true;
    function step(view){
      const a=(view.rotation||0)*PI/2,c=cos(a),s=sin(a),k=Math.sqrt((42/23)**2-1)/Math.SQRT2;
      uniforms.parallax.value.set((c-s)*k,(c+s)*k);
      uniforms.clock.value=view.reduced||low?0:floor(view.time*20)/20;
      for(let j=0;j<2;j++){
        const h=(j?uniforms.hullB:uniforms.hullA).value;
        const hull=i.ships[j]?.visual?.hull;
        if(!hull?.length){h.set(100,100,1,1);continue}
        const origin=view.plane(4.5,4.5);
        let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
        for(const p of hull){
          const x=(p.x-origin.x)/(42*view.scale),y=(p.y-origin.y)/(23*view.scale);
          const u=(x*(c+s)+y*(c-s))*.5,v=(x*(s-c)+y*(c+s))*.5;
          x0=min(x0,u-v);y0=min(y0,u+v);x1=max(x1,u-v);y1=max(y1,u+v);
        }
        h.set((x0+x1+y0+y1)*.25,(y0+y1-x0-x1)*.25,(x1-x0)*.71+.09,(y1-y0)*.71+.09);
      }
    }
    return {mesh,step};
  }
  // Catch lights are projected on the camera plane beyond the four corners.
  // No particle can wander onto an order, a ship, or a unit's silhouette.
  const glints=['#a1fef6','#ffe1a8','#e4ff9d','#ffab48'];
  function atmosphere(g,e){
    if(e.reduced||e.preview||!e.scale||globalThis.CORIUM_VIEW?.particles===false||
       globalThis.CORIUM_VIEW?.quality==='low'||e.stage<1||e.stage>20)return;
    const zone=floor((e.stage-1)/5),t=e.time||0,glow=glints[zone];
    const k=e.scale,cloud=zone===2,fire=zone===3;
    g.save();
    try{
      g.fillStyle=glow;
      for(let j=0;j<64;j++){
        const i=j+e.stage*7,delta=i*2.39996;
        const age=(i*.618034+t*(fire?.32:cloud?.12:.18))%1;
        const r=5.63+sin(delta*3.41)*1.68;
        const d=6.05+.72*cos(delta*4.17)+age*(cloud?.27:.73);
        const dx=j%2?-1:1,dz=j%4<2?-1:1;
        const a=d+.19*sin(delta+t),b=r+.13*cos(delta+t*1.32);
        const p=e.plane(4.5+dx*(j%8<4?a:b),4.5+dz*(j%8<4?b:a));
        const alpha=sin(age*PI)**2;
        const w=(.91+.53*sin(i))*k*(fire?1:1.6);
        g.globalAlpha=alpha*.16;
        g.fillRect(p.x-w*1.6,p.y-w*1.6,w*3.2,w*3.2);
        g.globalAlpha=alpha*.91;
        g.fillRect(p.x-w*.5,p.y-w*.5,w,fire?w*2:w);
        if(j%3===0&&alpha>.63){
          g.globalAlpha=alpha*.65;
          g.fillRect(p.x-2.2*w,p.y-.24*w,w*4.4,w*.48);
          g.fillRect(p.x-.24*w,p.y-2.2*w,w*.48,w*4.4);
        }
      }
    }finally{g.restore()}
  }
  return Object.freeze({mount,sculpt,atmosphere});
})();
