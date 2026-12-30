// One mesh of district-specific landmarks shares the cell projection. This
// geometry is decorative only. It has no colliders, picking or path costs.
;globalThis.CoriumFrontier=(()=>{
  'use strict';
  const {sin,cos,PI,min,max,floor}=Math;
  const rgb=h=>[(h>>16)/255,((h>>8)&255)/255,(h&255)/255];
  function sculpt(stage,low=false){
    const points=[],tones=[],motion=[],region=floor((stage-1)/5);
    // A few loose petals, spindrift, mica scales or cinders caught in the
    // lee of the big silhouettes. Each has a stationary hinge and a tip.
    const tint=rgb([0xadf7f0,0xffb356,0xf491ba,0xff7f3b][region]);
    const count=low?12:32;
    for(let j=0;j<count;j++){
      const phase=stage*1.905+j*2.399963;
      const sign=j%2?-1:1;
      const x=sign*(6.02+.54*cos(phase)),z=(j%4<2?-1:1)*(4.62+1.31*sin(phase));
      const y=.23+.14*cos(phase*1.69);
      const w=.023+.013*sin(phase*2.13);
      points.push(x-w,y,z,x+w,y+w,z+w,x+2*w,y+w*2,z-w);
      for(let v=0;v<3;v++){
        tones.push(tint[0],tint[1],tint[2]);motion.push(4);
      }
    }
    globalThis.CoriumLandmarks?.(stage,low,points,tones,motion);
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
        float gust=sin(clock*1.56+dot(p.xz,vec2(1.13,.63)));
        float tip=clamp(p.y+.12,0.,1.3);
        p.x+=tip*(.039*gust+.011*sin(clock*3.32+p.z*4.3));
        p.z+=.016*tip*sin(clock*1.31+p.x);
      }else if(drift==3.){
        p.y+=.066*sin(clock*1.54+sign(p.z)*1.9+sign(p.x)*.8);
      }else if(drift>3.5){
        float seed=dot(position.xz,vec2(.83,1.77));
        p.y+=.14*sin(clock*1.82+seed);
        p.xz+=.12*vec2(sin(clock+seed),cos(clock*.8+seed));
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
      float foot=smoothstep(-.32,.12,world.y+.036*seam);
      float air=smoothstep(6.6,10.2,max(abs(world.x),abs(world.z)));
      // Colour reflected by surf, ferric dust, moss or lava, strongest on
      // the exposed underside and kept off the playable ground.
      float rimLight=(.6+.4*sin(world.z*3.3+world.y+.86*clock))*(1.-smoothstep(-.83,.58,world.y));
      c+=bounce*rimLight*.37;
      c+=vec3(.08,.13,.14)*(1.-foot);
      c*=.67+.33*smoothstep(-.08,.45,world.y);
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
      uniforms.clock.value=view.reduced||low?0:view.airTime??view.time;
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
    const zone=floor((e.stage-1)/5),t=e.airTime??e.time??0,glow=glints[zone];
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
        const w=(.84+.53*sin(i))*k*(fire?.96:1.36);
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
