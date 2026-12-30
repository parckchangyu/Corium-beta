// terrain/sculpt.py bakes these four meshes with Blender. Each vertex has
// 12 fractional position bits and an ambient occlusion value. Each triangle
// has a flat sRGB brush colour, motion type and a detail-group index.
;globalThis.CoriumLandmarks=(()=>{
  'use strict';
  const source='__LANDMARK_DATA__';
  let view;
  function decode(){
    if(source[0]==='_')return null;
    const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    const bytes=new Uint8Array(Math.floor(source.length*3/4));
    let a=0,n=0,bits=0;
    for(let i=0;i<source.length&&source[i]!=='=';i++){
      a=(a<<6)|alphabet.indexOf(source[i]);
      bits+=6;
      if(bits>=8)bytes[n++]=a>>>(bits-=8);
    }
    const data=new DataView(bytes.buffer,0,n);
    if(data.getUint32(0)!==0x52494d31)throw Error('Unrecognized rim mesh');
    return data;
  }
  // All architecture shares the baked coastline's depth buffer, shadow
  // palette, hull exclusion and pick-plane projection. Local +X is across
  // the headland and +Z faces the player on the opening camera.
  const {PI,cos,sin}=Math,TAU=2*PI,H=Math.SQRT1_2;
  const hub=[-5.56,1.77,5.78],spire=[-6.05,2.43,4.96];
  function district(region,v,low,points,tones,motion){
    const bronze=0xb87735,gold=0xffca73,iron=0x39414a,ink=0x202737;
    const X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
    const add=(a,b,s=1)=>[a[0]+s*b[0],a[1]+s*b[1],a[2]+s*b[2]];
    const sub=(a,b)=>add(a,b,-1);
    const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
    const unit=a=>{const d=Math.hypot(...a)||1;return a.map(x=>x/d)};
    const rot=(a,x=X,y=Z)=>add([cos(a)*x[0],cos(a)*x[1],cos(a)*x[2]],y,sin(a));
    let anchor,scale;
    function frame(o,s=1){anchor=o;scale=s}
    function point(a,c,k,lit){
      const [x,y,z]=a,h=scale*H;
      points.push(anchor[0]+(x+z)*h,anchor[1]+y*scale,anchor[2]+(z-x)*h);
      tones.push(Math.min(1,(c>>16)*lit/255),Math.min(1,((c>>8)&255)*lit/255),Math.min(1,(c&255)*lit/255));
      motion.push(k);
    }
    function face(a,b,c,color,k=0,d=null){
      const n=unit(cross(sub(b,a),sub(c,a)));
      // Warm, slanting key and a thin edge highlight on polished bevels.
      const key=Math.abs(.63*n[0]+.73*n[1]+.27*n[2]);
      const lit=k>=10?1:.62+.47*key+.09*key**10;
      point(a,color,k,lit);point(b,color,k,lit);point(c,color,k,lit);
      if(d){point(c,color,k,lit);point(d,color,k,lit);point(a,color,k,lit)}
    }
    // A tapered spar between arbitrary endpoints. Metal, cable and rock
    // profiles use matching seams and separately shaded caps.
    function spar(a,b,r,t,color,k=0,n=low?5:8,twist=0){
      const dir=unit(sub(b,a)),x=unit(cross(dir,Math.abs(dir[2])>.9?Y:Z)),y=cross(dir,x);
      let p=add(a,x,r),q=add(b,rot(twist,x,y),t);
      for(let i=1;i<=n;i++){
        const angle=TAU*i/n,u=add(a,rot(angle,x,y),r),w=add(b,rot(angle+twist,x,y),t);
        if(t>0)face(p,u,w,color,k,q);else face(p,u,w,color,k);
        if(t>0)face(q,w,b,color,k);
        if(r>0)face(p,u,a,color,k);
        p=u;q=w;
      }
    }
    function post(x,z,bottom,top,r,t,c,k=0,n=low?7:12){
      spar([x,bottom,z],[x,top,z],r,t,c,k,n);
    }
    function beam(a,b,r,c,k=0,n=low?4:6){spar(a,b,r,r,c,k,n)}
    function jewel(a,r,h,c,k=11){
      const o=add(a,Y,-h*.18);
      spar(o,add(a,Y,h),r,0,c,k,5);
      spar(o,add(a,Y,-h),r,0,c,k,5);
    }
    function box(o,w,h,d,c,k=0,x=X,y=Y,z=Z){
      const p=[];
      for(let i=0;i<8;i++)p.push(add(add(add(o,x,w*(i&1?.5:-.5)),y,h*(i&2?.5:-.5)),z,d*(i&4?.5:-.5)));
      for(const [a,b,f,g] of [[0,1,3,2],[4,5,7,6],[0,4,6,2],[1,5,7,3],[0,1,5,4],[2,3,7,6]])
        face(p[a],p[b],p[f],c,k,p[g]);
    }
    function ring(o,r,w,c,k=0,x=X,y=Z,n=low?12:24){
      const normal=cross(x,y);
      function rim(a){
        const dir=rot(a,x,y),p=add(o,dir,r);
        return [add(p,dir,-w),add(p,normal,w),add(p,dir,w),add(p,normal,-w)];
      }
      let p=rim(0);
      for(let j=1;j<=n;j++){
        const q=rim(j*TAU/n);
        for(let l=0;l<4;l++){const m=(l+1)%4;face(p[l],p[m],q[m],c,k,q[l])}
        p=q;
      }
    }
    // A camera-facing corona is part of the same triangle batch. The
    // paint attribute stores billboard UV and radius for these six
    // vertices only. The projection and hull cut still run afterwards.
    function gleam(o,r,k){
      const [x,y,z]=o,h=scale*H;
      for(const j of [0,1,3,0,3,2]){
        points.push(anchor[0]+(x+z)*h,anchor[1]+y*scale,anchor[2]+(z-x)*h);
        tones.push(j%2,j>>1,r*scale);
        motion.push(k);
      }
    }
    function pier(){
      frame([-4.58,.10,6.18]);
      const along=[H,0,H],across=[-H,0,H];
      const pt=(s,y,z)=>[H*(s-z),y,H*(s+z)];
      for(const side of [-1,1]){
        box(pt(0,-.03,.24*side),2.44,.13,.09,0x563330,0,along,Y,across);
        for(let j=-1;j<=1;j++){
          const p=pt(j,.20,.30*side);
          beam(add(p,Y,-.53),p,.065,0x91492c);
          beam(add(p,Y,-.06),add(p,Y,-.013),.074,0xffce81);
          if(j<1)beam(add(p,Y,-.04),pt(j+.5,.07,.30*side),.012,0xcd924c);
          if(j>-1)beam(add(p,Y,-.04),pt(j-.5,.07,.30*side),.012,0xcd924c);
        }
      }
      for(let j=0;j<14;j++)box(pt((j-6.5)*.168,.05,0),.155,.068,.69+.05*sin(j*5),
        [0xd48e57,0xbc7041,0xe19956,0xbf8654][j%4],0,along,Y,across);
      for(const a of [-.32,.71]){
        const p=pt(a,.222,.024);
        box(p,.27,.27,.25,0xa35532,0,along,Y,across);
        for(const edge of [-1,1])box(add(p,along,edge*.098),.033,.278,.258,0x493437,0,along,Y,across);
        beam(pt(a-.12,.108,.154),pt(a+.12,.335,.154),.025,0xedb574);
      }
    }
    function lighthouse(){
      pier();
      frame([-6.32,0,4.69],.98+v*.012);
      const cream=0xffe1ab,sea=0x117276,roof=0x328c87;
      // Footing, lime render, rain ledges and the verdigris lantern room.
      for(const [a,b,r,t,c] of [
        [-.29,.64,.78,.64,0x444850],[.64,.92,.64,.54,0x77897e],[.92,1.11,.56,.53,sea],
        [1.11,1.18,.56,.56,bronze],[1.18,1.7,.49,.43,cream],[1.7,1.96,.435,.393,sea],
        [1.96,2.30,.393,.35,cream],[2.30,2.44,.39,.56,iron],[2.44,2.51,.58,.58,gold],
        [2.51,2.57,.53,.52,sea],[2.57,2.61,.35,.32,bronze],[3.05,3.11,.40,.42,gold],
        [3.11,3.37,.45,.09,roof],[3.37,3.45,.095,.061,gold],[3.45,3.74,.024,.014,ink]
      ])post(0,0,a,b,r,t,c);
      post(0,0,2.607,3.06,.274,.274,0x54f7ed,11);
      ring([0,2.83,0],.278,.026,0xe0ffff,11);
      ring([0,2.757,0],.508,.021,0xf9b963);
      for(let j=0;j<8;j++){
        const [x,,z]=rot(j*PI/4);
        post(x*.316,z*.316,2.6,3.055,.033,.034,iron,0,5);
        post(x*.51,z*.51,2.51,2.77,.017,.017,bronze,0,4);
        if(j%2)continue;
        const p=[.445*x,1.48,.445*z],r=rot(j*PI/4);
        box(p,.144,.238,.047,0x213444,0,cross(r,Y),Y,r);
        box(add(p,r,.026),.061,.156,.026,0xffbd68,11,cross(r,Y),Y,r);
      }
      face([0,3.71,0],[0,3.49,0],[-.49,3.59,.09],0xee6034,1);
      if(!low)for(let j=0;j<12;j++){
        const dir=rot(j*PI/6);
        beam(add([0,3.11,0],dir,.45),add([0,3.37,0],dir,.09),.015,0x79bfb0);
      }
      // Narrow caustic bands around the source, not a screen-space flare.
      for(const r of [.39,.483])ring([0,2.83,0],r,.017,0x63fff5,12);
      gleam([0,2.83,0],.865,15);
    }
    function quarry(){
      frame(hub);
      const ore=[0x5bfffa,0x92fadd,0x60edff,0x9afbdf,0x6cfaea][v],steel=0x536067;
      // Counterweighted lift. The gantry sits behind the moving wheel.
      for(const x of [-1.26,-.36]){
        beam([x,-1.92,-.37],[x,.68,-.37],.094,iron);
        for(const y of [-.81,-.11,.54])box([x,y,-.37],.247,.085,.235,bronze);
        beam([x,-1.78,.3],[x,-.65,-.37],.064,steel);
      }
      for(const [x,y,r] of [[-1.26,-1.44,.42],[-.80,-1.63,.62],[-1.55,-1.6,.34]]){
        spar([x-.06,-2.04,-.25],[x,y,-.27],r,r*.72,0x8c4431,0,6,.21);
        spar([x,y,-.27],[x+.08,y+.075,-.3],r*.77,r*.56,0xe28f4f,0,6,.12);
      }
      box([-.74,.66,-.38],1.62,.19,.24,iron);
      beam([-1.26,.53,-.37],[-.92,.77,-.37],.052,bronze);
      beam([-.36,.53,-.37],[-.64,.77,-.37],.052,bronze);
      for(const x of [-1.28,-.36]){
        box([x,.745,-.37],.16,.19,.275,0x613b2e);
        box([x,.83,-.37],.19,.027,.299,gold);
      }
      box([-.74,.77,-.38],1.66,.052,.27,gold);
      beam([-1.18,.56,-.38],[-.39,-.3,-.38],.047,bronze);
      beam([-.43,.56,-.38],[-1.21,-.3,-.38],.047,bronze);
      for(const x of [-1.11,-.72]){
        beam([x,.66,-.27],[x,-1.64,-.27],.019,0xf9a844);
        beam([x,.69,-.52],[x,.69,-.19],.093,gold);
      }
      box([-.915,-.71,-.22],.53,.34,.4,iron,9);
      for(const y of [-.87,-.60])box([-.915,y,-.22],.567,.063,.436,gold,9);
      for(let j=0;j<4;j++)jewel([-1.09+j*.113,-.52,-.21+.054*cos(j)],.088,.13+.063*sin(j*2),ore,9);
      // Turning flywheel, six tapered spokes and twelve square teeth.
      beam([0,0,-.93],[0,0,.19],.19,ink);
      ring([0,0,-.11],.58,.114,iron,0,X,Y);
      ring([0,0,0],.55,.085,bronze,8,X,Y);
      ring([0,0,.065],.546,.031,gold,8,X,Y);
      for(let j=0;j<12;j++){
        const d=rot(j*PI/6,X,Y);
        box(add([0,0,0],d,.642),.113,.128,.155,0xf1ae54,8,d,cross(Z,d),Z);
        if(j%2)continue;
        spar(add([0,0,0],d,.12),add([0,0,0],d,.53),.086,.056,0xdb8637,8,6);
        jewel(add([0,0,.093],d,.55),.035,.044,0x513c3b,8);
      }
      beam([0,0,-.02],[0,0,.22],.204,bronze,8,10);
      beam([0,0,.19],[0,0,.25],.128,gold,8,8);
      beam([0,0,.22],[0,0,.27],.078,ore,11,8);
      gleam([0,0,.29],.304,15);
      frame([-6.28,1.46,5.94]);
      for(let j=0;j<6;j++){
        const a=.28*j+.45;
        spar([.71+j*.14,-1.39,-.17],[.83+j*.14,-.81-.12*cos(a*6),.16],.098,0,j%2?0x159993:0x93f8df,2,5);
      }
    }
    function bloom(center,size,seed){
      frame(center,size);
      const blue=seed%2===0,petal=blue?0x38cdc3:0xd961c4,tip=blue?0xc5fff5:0xffcbe7;
      const stem=0x24766a;
      spar([-.18,-.75,-.15],[.06,.08,0],.085,.035,stem);
      for(let j=0;j<7;j++){
        const d=rot(j*2.4+seed),s=cross(Y,d),a=[0,-.41,0],b=add(a,d,.74);
        b[1]+=.16+.21*sin(j*3.51);
        const mid=add(a,d,.35);mid[1]+=.15;
        face(a,add(mid,s,.19),b,0x1f8274,1);
        face(a,add(mid,s,-.19),b,0x62bf76,1);
      }
      // Interleaved cups of folded, translucent-looking petals. Every
      // facet runs from shadowed throat to reflected colour at the rim.
      for(let layer=0;layer<2;layer++)for(let j=0;j<7;j++){
        const angle=(j+.5*layer)*TAU/7+seed;
        const d=rot(angle),s=cross(Y,d),base=[0,-.122,0];
        const mid=add([0,.067+.12*layer,0],d,.38-.15*layer);
        const top=add([0,.31+.23*layer+.082*sin(5*angle),0],d,.68-.31*layer);
        const fold=add(mid,Y,.115);
        for(const sign of [-1,1]){
          const rim=add(mid,s,sign*(.178-.053*layer));
          face(base,rim,fold,sign===1?petal:blue?0x268fbb:0x8f4bc1,1);
          if(low)face(fold,rim,top,sign===1?tip:petal,1);
          else{
            const ridge=add(add(fold,sub(top,fold),.59),Y,.051);
            const edge=add(add(rim,sub(top,rim),.61),s,sign*(.048-layer*.013));
            face(fold,rim,edge,sign===1?petal:blue?0x49aea8:0xc162ad,1,ridge);
            face(ridge,edge,top,sign===1?tip:petal,1);
          }
        }
      }
      jewel([0,.41,0],.168,.308,0xffe794,11);
      for(let j=0;j<6;j++){
        const p=add([0,.47,0],rot(j*PI/3),.19);
        beam([0,.06,0],p,.014,0xffbc68,1,4);
        jewel(p,.04,.061,0xfffee0,11);
      }
      gleam([0,.48,0],.58,16);
    }
    function grove(){
      bloom([-5.67,.82,6.39],1.04,v);
      bloom([-6.64,1.26,5.19],.82,v+1);
      bloom([-5.12,.37,6.93],.61,v+1);
      bloom([-5.48,1.54,3.12],.6,v);
      bloom([6.27,.16,3.47],.72,v+1);
      bloom([6.12,.12,4.12],.47,v);
      frame([-6.17,0,5.72]);
      for(let j=0;j<(low?7:23);j++){
        const p=[1.10*sin(j*7.81),.63+1.94*(.5+.5*cos(j*2.78)),.76+.55*sin(j*3.82)];
        jewel(p,.026+.012*(j%2),.051,0xeaff82,10+j/30);
        if(!low)gleam(p,.147,18+j/30);
      }
    }
    function core(){
      frame(spire);
      const basalt=0x3c2d4f,alloy=0x945437;
      const lava=0xff8d2f;
      function pylon(x,z,b,h,r){
        const q=(h-b)*.22;
        post(x,z,b,b+q,r,r*.92,basalt,0,6);
        post(x,z,b+q,h-.22,r*.92,r*.55,0x5f4965,0,6);
        post(x,z,h-.23,h-.15,r*.68,r*.67,gold,0,6);
        post(x,z,h-.15,h,r*.65,0,ink,0,6);
        for(let j=0;j<3;j++){
          const d=rot(j*TAU/3+PI/6);
          const p=add([x,b+q,z],d,r*.854),a=add([x,h-.22,z],d,r*.52);
          beam(p,a,.019,lava,11,4);
        }
      }
      for(let j=0;j<5;j++){
        const p=rot(j*TAU/5+.42);
        pylon(p[0]*.71,p[2]*.71,-2.52,-.55+.44*cos(j*3.98),.258);
      }
      post(0,0,-2.6,-.62,.63,.43,basalt,0,8);
      post(0,0,-.66,-.58,.49,.49,gold,0,8);
      post(0,0,-.59,-.51,.46,.29,alloy,0,8);
      post(0,0,-.52,-.46,.326,.32,lava,11,8);
      const up=rot(.49-.055*v,Y,Z),across=rot(-.35-.035*v,X,Y);
      ring([0,0,0],.781,.073,alloy,0,X,up,32);
      ring([0,0,0],.754,.044,gold,0,X,up,32);
      ring([0,0,0],.625,.024,lava,13,across,Z);
      ring([0,0,0],.671,.047,0xda9041,13,across,Z);
      for(let j=0;j<8;j++){
        const d=rot(j*PI/4,X,up);
        jewel(add([0,0,0],d,.784),.087,.128,j%2?gold:lava,j%2?0:11);
        jewel(add([0,0,0],rot(j*PI/4,across,Z),.676),.057,.097,0xffb236,13);
      }
      jewel([0,0,0],.285,.49,0xff661c,14);
      jewel([0,0,.13],.167,.405,0xffeb9f,14);
      for(let j=0;j<4;j++){
        const p=add([0,0,0],rot(j*PI/2),.319);
        jewel(p,.063,.168,0xffc055,13);
      }
      gleam([0,.01,0],.86,17);
      frame([6.41,.12,3.67],.72);
      pylon(-.23,0,-.63,1.09,.37);
      pylon(.28,.21,-.76,.71,.27);
      jewel([-.23,1.18,0],.14,.28,lava,11);
    }
    if(region===0)lighthouse();
    else if(region===1)quarry();
    else if(region===2)grove();
    else core();
  }
  function landmarks(stage,low,points,tones,motion){
    if(!Number.isInteger(stage)||stage<1||stage>20)return;
    const data=view??=decode();
    if(!data)return;
    const region=Math.floor((stage-1)/5),v=(stage-1)%5;
    const u16=i=>data.getUint16(i,true);
    const pos=i=>data.getInt16(i,true)/4096;
    let first=4;
    for(let k=0;k<region;k++)first+=4+u16(first)*7+u16(first+2)*10;
    const vertices=first+4,faces=vertices+u16(first)*7,end=faces+u16(first+2)*10;

    // Set the outward side of the rock just beyond the level landing. Do
    // not wrap a triangle across the corner, even on the two low headlands.
    function place(sx,sz,swap,small,along,depth,size,height,slope,mirror,light){
      for(let f=faces;f<end;f+=10){
        const tag=data.getUint8(f+9),kind=tag&3,group=tag>>2;
        if(group>>1!==small||low&&(group&1))continue;
        const r=data.getUint8(f+6),g=data.getUint8(f+7),b=data.getUint8(f+8);
        for(let j=0;j<6;j+=2){
          const p=vertices+7*u16(f+j);
          const u=pos(p)*size*mirror,w=pos(p+2)*size;
          const a=Math.max(2.38,along+u-w*slope);
          const y=pos(p+4)*height-.038;
          // Low promontories can fit entirely beyond the pick plane.
          // Fan their crowns outward at bake time so a foreground leaf
          // or crystal tip never hits the tactical clipping plane on orbit.
          const profile=small?5.19+1.54*Math.max(0,y):5.08;
          const d=Math.max(profile,depth+w+u*slope);
          points.push(sx*(swap?a:d),y,sz*(swap?d:a));
          const k=(kind>=2?1:light*data.getUint8(p+6)/218)/255;
          tones.push(Math.min(1,r*k),Math.min(1,g*k),Math.min(1,b*k));
          motion.push(kind);
        }
      }
    }

    // Alternate the outward slope, bank and aspect while keeping tall
    // silhouettes off the combat log in the opening camera position.
    const side=v===3||v===1?-1:1,tilt=[.13,-.21,.19,-.09,.08][v];
    const stretch=[1.03,.94,1.075,.96,1.04][v];
    const height=[.98,.88,.94,1.02,1][v];
    place(-1,1,false,0,4.61+.087*v,5.81,stretch,height,tilt,side,.97);
    place(1,-1,true,1,4.91-.13*v,5.71,1.29,1.03,.18,-side,.96);
    place(1,-1,false,1,4.14+.08*v,5.64,.86,.81,-.17,side,.9);
    place(-1,-1,v===3,1,4.73,5.64,.96,.69,tilt,1,.91);
    place(1,1,v!==2,1,4.77,5.58,1.08,.6,-tilt,-1,.85);
    if(!low&&v>1)place(-1,1,true,1,4.63,5.54,.91,.63,-.06,side,.91);
    district(region,v,low,points,tones,motion);
    return true;
  }
  // All moving parts use the same clock as baked wind, including its
  // reduced-motion freeze. Transform rigid assemblies around their axle
  // in world space before calculating the pick-plane silhouette.
  landmarks.vertex=source=>source.replace('if(drift==1.){',`
      if(drift>7.99){
        if(drift>14.99){
          vec2 uv=2.*paint.xy-1.;
          vec3 eye=normalize(vec3(parallax.x,1.,parallax.y));
          vec3 right=normalize(vec3(parallax.y,0.,-parallax.x));
          vec3 up=cross(eye,right);
          p+=paint.z*(right*uv.x+up*uv.y+eye*.51);
          if(drift>=18.){
            float a=(drift-18.)*68.;
            p+=vec3(.18*cos(a+clock*1.18),.16*sin(a+clock*1.53),.19*cos(a-clock*.86));
          }
        }else if(drift<8.5){
          vec3 pivot=vec3(${hub.join(',')});
          vec3 right=vec3(.70710678,0.,-.70710678);
          vec3 rel=p-pivot;
          vec2 xy=vec2(dot(rel,right),rel.y);
          float a=.68*clock,c=cos(a),s=sin(a);
          vec2 delta=mat2(c,s,-s,c)*xy-xy;
          p+=right*delta.x+vec3(0.,delta.y,0.);
        }else if(drift<9.5){
          p.y+=.51*sin(clock*.77);
        }else if(drift<10.99){
          float a=(drift-10.)*68.;
          p+=vec3(.18*cos(a+clock*1.18),.16*sin(a+clock*1.53),.19*cos(a-clock*.86));
        }else if(drift>12.5&&drift<13.5){
          vec3 pivot=vec3(${spire.join(',')});
          float a=-clock*.88,c=cos(a),s=sin(a);
          p.xz=pivot.xz+mat2(c,s,-s,c)*(p.xz-pivot.xz);
        }else if(drift>13.5){
          p.y+=.066*sin(clock*1.72);
        }
      }else if(drift==1.){`);
  landmarks.fragment=source=>source.replace('if(kind<.5){',`
      if(kind>7.99){
        if(kind>14.99){
          vec2 uv=pigment.xy*2.-1.;
          float d=dot(uv,uv);
          if(d>=1.)discard;
          float light=1.-sqrt(d);
          float pulse=.88+.12*cos(clock*1.77);
          c=kind<15.5?vec3(.31,1.,.96):kind<16.5?vec3(1.,.84,.51):
            kind<17.5?vec3(1.,.43,.09):vec3(.87,1.,.43);
          if(kind>=18.)pulse=.57+.43*sin(clock*2.6+(kind-8.)*131.);
          opacity=light*light*pulse*.75;
          if(kind<15.5){
            float ray=.5+.5*cos(clock*1.34);
            opacity+=.31*ray*light*(1.-smoothstep(.0,.068,abs(uv.y)));
          }
        }else if(kind<9.5){
          float glint=sin(clock*1.28+world.y*4.4+world.x*2.3);
          c*=1.05+.17*pow(max(0.,glint),6.);
        }else if(kind<10.99){
          float flash=.5+.5*sin(clock*2.6+kind*131.);
          c+=vec3(.16,.22,.06)*flash;
          opacity=.21+.79*flash;
        }else if(kind<11.5){
          c+=vec3(.21,.19,.12)*(.72+.28*cos(clock*1.62+world.y*2.6));
        }else if(kind<12.5){
          opacity=.43+.18*cos(clock*2.);
        }else if(kind<13.5){
          c+=vec3(.25,.16,.06)*max(0.,sin(world.x*4.-clock*2.));
        }else{
          c+=vec3(.41,.30,.11)*(.45+.55*sin(world.y*6.-clock*2.4));
        }
      }else if(kind<.5){`);
  return landmarks;

})();
