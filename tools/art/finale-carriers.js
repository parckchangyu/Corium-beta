// Installed in the Three renderer. Coordinates are in the normalized hull
// frame (+Z bow); sockets sampled on the four approved v1.413 GLB decks.
// A single instanced batch shares terrain/ship depth with other pixel FX.
function createFinaleCarriers(T){
  const sockets={
    union:      [[-.4,.47,-1],[.2,.42,.8],[0,.62,0]],
    black_comet:[[-.2,.05,-.9],[.2,.02,.7],[0,.73,.1]],
    astra:      [[-.2,.22,-.8],[.2,.18,.6],[0,.36,-.2]],
    monarch:    [[-.4,.24,-.9],[.4,.10,.6],[0,.15,.1]]
  };
  const legacy=[[0,.42,-.85],[0,.37,.7],[0,.48,0]];
  const limit=112,tiers=[0,0],tints=[null,null],tau=2*Math.PI;
  const pose=new T.Object3D(),world=new T.Matrix4(),ink=new T.Color();
  let batch=null,count=0,ship,low=false;
  const clamp=x=>Math.max(0,Math.min(x,1));
  const fract=x=>x-Math.floor(x);
  // Never consume the battle RNG, even while a replay is being scrubbed.
  const noise=n=>fract(Math.sin(n*127.1+3.4)*43758.5453);
  function mount(group){
    const geometry=new T.BoxGeometry(1,1,1),normal=geometry.getAttribute('normal'),colors=[];
    for(let k=0;k<normal.count;k++){
      const shade=.69+.29*normal.getY(k)+.11*normal.getX(k);
      colors.push(shade,shade,shade);
    }
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    batch=new T.InstancedMesh(geometry,new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),limit);
    batch.name='Carrier damage';batch.frustumCulled=false;batch.count=0;
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
    batch.setColorAt(0,ink);batch.instanceColor.setUsage(T.DynamicDrawUsage);
    group.add(batch);
  }
  function block(x,y,z,w,h,l,color,spin=0,tilt=0,light=1){
    if(count>=limit||Math.min(w,h,l)<.006)return;
    pose.position.set(x,y,z);pose.scale.set(w,h,l);pose.rotation.set(tilt,spin,tilt*.59);
    pose.updateMatrix();world.multiplyMatrices(ship.matrixWorld,pose.matrix);
    batch.setMatrixAt(count,world);
    batch.setColorAt(count++,ink.setHex(color).multiplyScalar(light));
  }
  // GLB instances share a material, even across two separate canvases.
  // Isolate the sinking ship, then restore the original before re-use.
  function restore(side){
    const tint=tints[side];if(!tint)return;
    for(const {part,source,local} of tint.parts){
      if(part.material===local)part.material=source;
      local.dispose();
    }
    tints[side]=null;
  }
  function fadeHull(side,g,age,faction){
    if(tints[side]?.g!==g)restore(side);
    if(!g?.userData?.externalCarrier)return;
    if(!tints[side]){
      const parts=[];
      g.traverse(part=>{
        if(!part.isMesh||!part.material?.color)return;
        const source=part.material,local=source.clone();
        parts.push({part,source,local});part.material=local;
      });
      tints[side]={g,parts};
    }
    const delay=faction==='monarch'?.49:faction==='union'?.24:0;
    const value=1-.80*clamp((age-delay)/(.96-delay));
    for(const {source,local} of tints[side].parts){
      local.color.copy(source.color).multiplyScalar(value);
      if(local.emissive)local.emissive.copy(source.emissive).multiplyScalar(value*value);
    }
  }
  function vent(point,t,tier){
    const [x,y,z]=point,burn=tier>=2;
    block(x,y+.009,z,.18,.052,.26,0x342735,.25);
    block(x+.055,y+.018,z+.11,.09,.045,.13,0x534755,-.4);
    const steps=low?3:5;
    for(let j=0;j<steps;j++){
      const a=fract(t*(burn?1.26:.92)+j/steps),s=(.085+.093*Math.sin(a*Math.PI))*(1-a*a);
      block(x-.15*a+.045*Math.sin(j*3+t*3),y+.064+a*(burn?.86:.62),z-.12*a,
        s,s*1.17,s,a<.46?0x454551:a<.75?0x75737b:0xa49b97,a*.9);
    }
    if(!burn)return;
    for(let j=0;j<3;j++){
      const a=fract(t*2+j/3),s=.136*(1-.74*a);
      block(x+.04*Math.sin(a*6+j),y+.078+a*.25,z+.05*(j-1),s,s*1.75,s,
        a<.4?0xffed98:0xff6e26,a,.12+a*.31,1.95);
    }
    for(let j=0;j<(low?2:5);j++){
      const a=fract(t*1.55+noise(j)),s=.046*(1-a*a);
      block(x+a*(noise(j+5)-.56)*.68,y+.12+1.43*a-1.14*a*a,z+a*(noise(j+15)-.5),
        s,s*1.62,s,0xffb947,j,a*3,2.5);
    }
  }
  function damage(points,t,tier,faction){
    vent(points[0],t,tier);
    if(tier>=2)vent(points[1],t+.37,tier);
    if(tier<3)return;
    const [x,y,z]=points[2],alarm=.5+.5*Math.cos(t*6.4);
    block(x,y+.064,z,.15,.10,.15,0xff3728,0,0,1.1+2.2*alarm);
    block(x,y+.118,z,.085,.035,.085,0xff9353,0,0,.25+2.6*alarm);
    const choke=.72+.24*Math.sin(8*t)+.13*Math.sin(21*t);
    const hue=faction==='astra'?0xa2f995:faction==='monarch'?0xfaca70:faction==='black_comet'?0xff7129:0x75deff;
    for(let k=-1;k<=1;k+=2){
      const union=faction==='union'&&ship.userData.externalCarrier;
      block(k*(union?.59:.15),union?.12:points[0][1],union?-1.44:-1.12,
        .095,.092,.3*choke,hue,0,0,1.5*choke);
    }
  }
  // Twin engine exhaust, then a sequential loss of power down the spine.
  function blackout(t){
    for(let k=-1;k<=1;k+=2){
      const a=clamp((t-(k+1)*.11)/.61),r=Math.sin(a*Math.PI);
      const x=k*.59;
      block(x,.12,-1.48,.22*r,.2*r,.5*r,0xc0fbff,0,0,2.8);
      for(let n=0;n<(low?6:11);n++){
        const angle=n*2.4,spread=a*(.18+.53*noise(n));
        block(x+spread*Math.cos(angle),.14+spread*Math.sin(angle)+.41*r,-1.48-a*(.33+.55*noise(n+4)),
          .067*r,.072*r,(.1+.2*noise(n+1))*r,n%3?0x81e1ff:0xff9f4f,angle*.2,a*.7,1.95);
      }
    }
    for(let n=0;n<8;n++){
      const z=-1.22+n*.30,light=clamp((.34+.08*n-t)/.14);
      block(0,n<6?.615:.48,z,.27,.055,.094,0x99eaff,0,0,2.3*light);
    }
  }
  // Three delayed bursts. Thin, spinning iron plates leave each blast
  // under gravity; cooler soot outlives the hot core.
  function salvage(points,t){
    for(let j=0;j<3;j++){
      const a=(t-j*.185)/.76;if(a<0||a>=1)continue;
      const [x,y,z]=points[[0,2,1][j]],r=Math.sin(Math.PI*Math.sqrt(a));
      block(x,y+.08+.46*a,z,.42*r,.54*r,.40*r,a<.29?0xffd383:a<.5?0xfc682d:0x51444b,a*3,a*2,a<.5?2:1);
      for(let n=0;n<(low?6:12);n++){
        const angle=n*2.4+j,reach=a*(.48+noise(n+3)*.66),size=.12*(1-a*a);
        const plate=n%3===0;
        block(x+reach*Math.cos(angle),y+.1+a*(2.12+noise(n)*1.17)-3.3*a*a,z+reach*Math.sin(angle),
          size,plate?.044:size,size*(plate?1.8:.85),plate?0x8f6556:a<.54?0xff8a29:0x5a4941,angle+a*7,a*8,plate?1:1.8);
      }
    }
  }
  // A final ribbon of sap light releases drifting leaves along the keel.
  function shed(t){
    const f=clamp(t/.57);
    for(let k=-3;k<=3;k++){
      const s=.15*(1-f);
      block(0,.41+.26*f-.02*k*k,k*.27,s,s,s*1.6,0xaaffc0,k,.67,2.1);
    }
    for(let j=0;j<(low?12:24);j++){
      const a=(t-.2*noise(j))/.95;if(a<0||a>=1)continue;
      const b=j*2.4+a*1.6,spread=.17+a*(.41+noise(j+8)*.65);
      const x=spread*Math.cos(b),y=.28+a*(2.28+noise(j+6)*.93)-2.66*a*a;
      const z=(noise(j+4)-.5)*1.83+spread*Math.sin(b)*.57,s=.104*(1-a*a);
      block(x,y,z,s,.034,s*1.68,j%4===0?0xffda75:a<.48?0xb4f595:0x71955a,b,a*6+j,1.34);
      block(x,y+.025,z,s*.32,.029,s*1.55,0xffefab,b,a*6+j,1.18);
    }
  }
  // Hinges lock in pairs. Golden segmented arcs collapse into a cold core.
  function lock(t){
    const a=clamp(t/.55),stop=1-(1-a)**3,collapse=clamp((t-.5)/.52);
    for(let j=-3;j<=3;j++)for(let k=-1;k<=1;k+=2){
      const q=clamp((t-.046*(3-j))/.19);
      block(k*(.49-.09*q),.16+.13*(1-q),.31*j,.22,.069,.118,q>.89?0x525b6a:0xffbb4a,0,k*(1-q)*.9);
    }
    const core=.24*(1-collapse)*(1+.35*Math.sin(a*Math.PI));
    block(0,.47,.11,core,core,core,0xffedc0,.78,stop*2,3.2);
    for(let j=0;j<12;j++){
      const b=j*tau/12+stop*2.1,r=(.53+.07*Math.sin(a*Math.PI))*(1-collapse);
      block(r*Math.sin(b),.47+r*.5*Math.cos(b),.11+r*.73*Math.cos(b),r*.28,.071,r*.13,
        collapse<.5?0xffc35f:0xbae7ff,b,.45,1.8);
    }
  }
  function update(i,e,current,time,showcase){
    const view=globalThis.CORIUM_VIEW;
    const enabled=!e.preview&&!e.reduced&&!showcase&&view?.particles!==false;
    const max=current.carrierMaxHP||current.economy?.carrierHP||800;
    const age=Math.max(0,time-current.elapsed);
    low=view?.quality==='low';count=0;
    for(let side=0;side<2;side++){
      const row=i.ships[side],hp=enabled&&row?current.carrierHP?.[side]:undefined;
      const tier=tiers[side]=hp==null?0:hp<=0?4:hp<=max*.1?3:hp<=max*.25?2:hp<=max*.5?1:0;
      const sunk=tier===4&&current.phase==='ended';
      fadeHull(side,sunk?row.g:null,age,row?.faction);
      if(!tier||tier===4&&(!sunk||age>=1.15))continue;
      if(!batch)mount(i.fx);
      ship=row.g;ship.updateWorldMatrix(true,false);
      const points=ship.userData.externalCarrier?sockets[row.faction]||legacy:legacy;
      if(!sunk)damage(points,time+side*.37,tier,row.faction);
      else if(row.faction==='black_comet')salvage(points,age);
      else if(row.faction==='astra')shed(age);
      else if(row.faction==='monarch')lock(age);
      else blackout(age);
    }
    if(!batch)return;
    batch.count=count;batch.visible=count>0;
    if(count)batch.instanceMatrix.needsUpdate=batch.instanceColor.needsUpdate=true;
    ship=null;
  }
  function dispose(){
    restore(0);restore(1);
    if(batch){batch.removeFromParent();batch.dispose();batch.geometry.dispose();batch.material.dispose();batch=null;}
    count=0;tiers.fill(0);
  }
  return {update,dispose,info:()=>({count,tiers:tiers.slice()})};
}
