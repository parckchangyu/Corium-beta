import {sculptureData} from './sculptures.mjs';

// The four cross-sections belong to the exterior mesh only. Each has a
// complete buried foot. In local coordinates z always points away from
// the board. Keeping y below (z-4)*tan(elevation) protects every camera yaw.
const {sin,cos,PI}=Math;
const beds=[
  // Foot, shadow, exposed band, lip, upper face, inclusion.
  [0x284852,0x51443e,0x8b7258,0xb49b71,0xc5ac80,0xd4c9a3],
  [0x482932,0x642f2a,0x994333,0xb86540,0xc77752,0xe59460],
  [0x24283d,0x292f41,0x473745,0x493b50,0x2b5e57,0x4b8272],
  [0x692637,0x3c2539,0x442d43,0x574457,0x453b54,0xee632f]
];

export function mountRim(T,group,stage,{profile,uniforms}){
  const id=Math.floor((stage-1)/5),palette=beds[id],tint=profile?.tint??[1,1,1];
  const pos=[],paint=[],cache=new Map();
  let sx,sz,seed;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  function face(a,b,c,hex,k=1){
    if(!cache.has(hex))cache.set(hex,new T.Color(hex));
    const q=cache.get(hex);
    for(const [x,y,z] of [a,b,c]){
      // Respect the splayed berth buffer on approach, not just at its lip.
      const margin=Math.max(2.86,.56*z+.035),offset=x-margin;
      const u=offset>.32?x:margin+.32*Math.exp((offset-.32)/.32);
      pos.push(u*sx,Math.min(y,(z-4.025)*.61),z*sz);
      paint.push(q.r*k*tint[0],q.g*k*tint[1],q.b*k*tint[2]);
    }
  }
  function wall(a,b,c,d,color,k){
    face(a,b,c,color,k);face(c,d,a,color,k);
  }
  // Crack lines continue down the whole section. Successive erosion bands
  // share their seam, alternating recessed stone and exposed ledges.
  function rock(x,z,h,w,d,colors,tiers,cap,rotation,amount=7){
    const foot=id===0?-1.145:-.08;
    const hull=[];
    for(let j=0;j<amount;j++){
      const a=2*PI*j/amount+rotation,r=.79+.28*random();
      hull.push([w*r*cos(a),d*r*sin(a),random()-.5,
        .72+.23*cos(a+.72)*sx+.10*sin(a-.73)*sz+.1*random()]);
    }
    const lean=.035+.12*random(),cut=(random()-.5)*.21;
    let last;
    for(const [m,r,c] of tiers){
      const tier=h-m*Math.min(1,(h-foot-.056)/tiers[1][0]);
      const ring=hull.map(([u,v,f])=>[x+u*r+lean*m,
        c==null?foot:tier+cut*u+.067*f,z+v*r+.026*f]);
      if(last)for(let j=0;j<amount;j++){
        const n=(j+1)%amount;
        wall(last[j],last[n],ring[n],ring[j],colors[c],hull[j][3]);
      }
      last=ring;
    }
    const crown=[x,h+.027,z];
    for(let j=0;j<amount;j++)face(last[j],last[(j+1)%amount],crown,cap,.88+.20*random());
  }
  // Small folded leaves with a ridge on the upper surface.
  function spray(x,h,z,size,grass=false){
    const phase=random()*PI;
    for(let j=0;j<(grass?8:6);j++){
      const a=phase+j*2.4,r=size*(.54+.55*random());
      const u=cos(a)*r,v=sin(a)*r;
      const p=[x,h-.03,z],mid=[x+u*.43,h+r*.69,z+v*.43],
        tip=[x+u,h+r*(grass?1.12:.29),z+v];
      for(const side of [-1,1]){
        const w=side*(grass?.106:.244);
        const shoulder=[mid[0]+v*w,mid[1]-.13*r,mid[2]-u*w];
        face(p,mid,shoulder,grass?0x686739:0x1e4a48,1+side*.14);
        face(shoulder,mid,tip,grass?0xa3a557:0x5c9b80,1+side*.17);
      }
    }
  }
  function coast(k){
    // Sandstone stacks with a dark waterline and pale, washed shell beds.
    const count=[4,3,6,4][k],first=3.53+random()*.32;
    for(let j=0;j<count;j++){
      const f=j/(count-1),x=first+1.36*f,z=5.41+.37*f+.09*sin(5*f+k);
      const w=.229+random()*.24,h=.04+.42*sin(f*PI)+.30*random()-(k===2?.14:0);
      rock(x,z,h,w,.36+.15*random(),palette,[
        [.80,1.26],[.74,1.13,0],[.44,.91,1],[.41,1.04,2],[.23,.94,2],
        [.191,.93,5],[.13,.97,2],[.044,.96,3],[0,.74,3]],j%3?palette[4]:0xb09a71,.14+f,8);
      if(j%2===1)spray(x,h,z,.13+.10*random(),true);
      if(j%2===0){
        // Short fan of splinters at the toe, each submerged below sea level.
        for(let l=0;l<3;l++){
          const u=x+.195*l-.15,v=z+.28+.147*l,r=.16+.084*random();
          rock(u,v,-.56-l*.167,r,r*1.21,palette,[[.35,1.49],[.136,.93,0],[0,.71,2]],0x8a8569,l,5);
        }
      }
    }
  }
  function iron(k){
    const count=[5,6,4,7][k],length=[1.38,1.58,.88,1.86][k],first=3.23+.12*random();
    const peak=[.25,.39,.32,.19][k]+random()*.068;
    for(let j=0;j<count;j++){
      const t=j/(count-1),x=first+length*t,z=4.72+.175*sin(5*t+k)+[.17,.5,.33,-.21][k]*t;
      const h=.079+peak*(.09+.73*sin(PI*t)+.45*random());
      const w=.13+.18*random()+.075*sin(PI*t)+.16*sin(PI*t);
      rock(x,z,h,w,w*(.64+.31*random()),palette,[
        [.43,1.09],[.29,1.1,0],[.246,.87,1],[.191,.99,2],[.14,.91,3],[.106,.88,1],
        [.08,.98,5],[.025,.94,2],[0,.73,3]],j%2?palette[4]:0xab5641,.36+t,7);
      // A second run of detached flakes breaks the silhouette at the foot.
      for(let m=0;m<3;m++){
        const a=x-.21+.19*m,b=Math.max(4.34,z+(m===2?1:-1)*(w*.62+.2*random())),r=.079+.15*random();
        rock(a,b,.048+.37*h*random(),r,r*.87,palette,[[.2,1.14],[.069,.89,1],[0,.73,3]],
          m%2?0x92503e:0xbc684b,random(),5);
      }
    }
  }
  function root(points,width){
    let last;
    for(const [x,h,z,r] of points){
      const ring=[];
      for(let i=0;i<6;i++){
        const a=i*PI/3;
        ring.push([x+width*r*cos(a),h+width*r*sin(a),z]);
      }
      if(last)for(let j=0;j<6;j++){
        const n=(j+1)%6;
        wall(last[j],last[n],ring[n],ring[j],[0x35313b,0x5c544a,0x41403d,0x252637,0x202332,0x292734][j]);
      }
      last=ring;
    }
  }
  // Leaning pollard. Forks start below the crown and share its heartwood.
  function tree(x,z,h,sign){
    function limb(points){
      let last;
      for(const [u,y,v,r] of points){
        const ring=Array.from({length:7},(_,i)=>{
          const a=i*2*PI/7;
          return [x+u*sign+r*cos(a),y+.31*r*sin(3*a),z+v+r*sin(a)];
        });
        if(last)for(let i=0;i<7;i++){
          const n=(i+1)%7;
          wall(last[i],last[n],ring[n],ring[i],i%3?0x433b3e:0x29313a,.88+.38*cos(i*.9)*sx);
        }
        last=ring;
      }
      for(let i=1;i<6;i++)face(last[0],last[i],last[i+1],0x9a8062);
    }
    limb([[0,h-.23,0,.29],[-.11,.82,.09,.157],[.05,1.01,.19,.128],[.02,1.18,.18,.085]]);
    limb([[-.1,.75,.1,.119],[.21,.99,.24,.094],[.49,1.17,.39,.057]]);
    limb([[-.08,.79,.08,.105],[-.31,.884,.036,.078],[-.49,1.03,.2,.043]]);
    // Individual overlapping lobes with recessed blue undersides.
    function leaves(u,y,v,w,d,b){
      const cx=x+u*sign,cz=z+v,tip=[cx+w*.18,y+b,cz+.08];
      const rim=[],inner=[];
      for(let i=0;i<9;i++){
        const a=2*PI*i/9,r=.78+.35*random(),dx=w*r*cos(a),dz=d*r*sin(a);
        rim.push([cx+dx,y-.09*random(),cz+dz]);
        inner.push([cx+dx*.65,y+b*(.4+.42*random()),cz+dz*.62]);
      }
      for(let i=0;i<9;i++){
        const n=(i+1)%9,k=.71+.32*random()+.21*cos(i*.698)*sx;
        face([cx,y-.15,cz],rim[i],rim[n],0x16383d,k);
        wall(rim[i],rim[n],inner[n],inner[i],0x23605b,k);
        face(inner[i],inner[n],tip,i%3?0x488871:0x669975,k);
      }
    }
    leaves(.47,1.18,.41,.59,.4,.2);
    leaves(-.42,1.04,.18,.41,.34,.18);
    leaves(.12,1.29,.48,.43,.41,.186);
    leaves(.28,1.13,.034,.355,.23,.14);
    spray(x-.14*sign,.78,z+.03,.23);
  }
  function forest(k){
    // Moss-covered crags, overhanging roots and violet shelf fungi.
    const wooded=k===0||k===2;
    const x=(wooded?4.28:3.65)+random()*.26,z=(wooded?6.02:5.55)+random()*.14;
    const h=wooded?.65+random()*.085:.43+random()*.2;
    if(wooded)tree(x,z,h,k===0?1:-1);
    for(let j=0;j<4;j++){
      const f=j/3,u=x-.51+.39*j,v=z-.52+.37*sin(PI*f)+.11*random();
      const y=h*(.28+.38*sin(PI*f));
      rock(u,v,y,.46,.48,palette,[
        [.48,1.2],[.17,1.06,0],[.12,.87,2],[.093,1.04,1],[.047,1.09,4],[0,.82,5]],
        j%2?0x366e63:0x275348,f*PI);
      spray(u,y,v,.21+random()*.20);
    }
    rock(x,z,h,.52,.57,palette,[[.9,1.22],[.37,.86,1],[.19,1.04,2],[.085,.93,3],
      [.04,1.04,4],[0,.85,5]],0x386d62,.39,9);
    for(let j=0;j<3;j++){
      const u=x+(j-1)*.21,sign=j===0?-1:1;
      root([[u,h-.085,z,.99],[u+.13*sign,h*.87,z-.16,1],
        [u+.14*sign,h*.56,z-.45,.88],[u+.22*sign,h*.27,z-.77,.65],
        [u+.4*sign,.057,z-1.02,.47],[u+.35*sign,-.09,z-1.32,.14]],.069+.039*random());
      spray(u,h-.031,z+.05*sign,.21+.20*random());
    }
    for(let j=0;j<3;j++){
      const r=.17-j*.029,v=z+.36+.025*j,u=x+.091*j;
      const p=[u,h-.18-.105*j,v-.12];
      for(let l=0;l<7;l++){
        const leaf=(a,d)=>[u+r*d*cos(a),p[1]+d*.024,v+r*d*sin(a)];
        const a=l*PI/7,b=a+PI/7;
        face(p,leaf(a,.82),leaf(b,.82),0x97679d,.86+l*.043);
        wall(leaf(a,.82),leaf(b,.82),leaf(b,1),leaf(a,1),0xd799dc);
      }
    }
    for(let j=0;j<8;j++){
      const u=x-.85+.23*j,v=z-.81-.26*random(),r=.117+.18*random();
      rock(u,v,.096+.62*r,r,r*.86,palette,[[.32,1.19],[.102,1,0],[.045,.91,1],[0,.75,4]],
        j%3?0x325652:0x38404d,random(),6);
      if(j%3===1)spray(u,.096+.62*r,v,.18);
    }
  }
  function vents(k){
    // Broken fans of cooled lava and incandescent seams. The cap dimensions
    // vary with the cooling front instead of forming a regular hex lattice.
    const count=[8,5,6,9][k],crest=[.43,.68,.28,.32][k]+random()*.085;
    for(let j=0;j<count;j++){
      const t=j/(count-1),x=3.24+[1.62,.95,1.34,1.82][k]*t,z=4.83+[.56,.67,.12,-.36][k]*t+.21*sin(PI*t);
      const h=.126+crest*(.57*sin(PI*t)+.47*random());
      const w=.13+.18*random()+.075*sin(PI*t),spin=.21+random()*.24;
      rock(x,z,h,w,w*1.12,palette,[
        [.68,1.14],[.32,.95,0],[.23,.93,1],[.218,1,5],[.106,.99,2],[.044,.92,1],
        [.024,.99,3],[0,.85,3]],j%2?palette[4]:0x513d50,spin,6);
      for(const a of [-1,1]){
        const b=.104+.37*h*random(),c=Math.max(4.32,z+a*(w+.15*random())),v=.088+random()*.128;
        rock(x+.22*random(),c,b,v,v,palette,[[.38,1.08],[.15,.96,1],[.128,.95,5],[.046,1,2],[0,.82,3]],
          0x372f45,spin,6);
      }
    }
  }
  for(let k=0;k<4;k++){
    sx=k===0||k===3?1:-1;sz=k<2?-1:1;
    seed=0xa5fcbe3+k*0x52db47+stage*0xb32c8d;
    [coast,iron,forest,vents][id](k);
  }
  // The rim and the corner sculptures share a draw and a depth pass.
  const detail=sculptureData(stage),start=pos.length/3;
  const geo=new T.BufferGeometry();
  function combined(first,next){
    const a=new Float32Array(first.length+next.length);
    a.set(first);a.set(next,first.length);
    return new T.BufferAttribute(a,3);
  }
  const motion=new Float32Array((start+detail.light.length)*2);
  for(let j=0;j<detail.light.length;j++){
    const glow=detail.light[j];
    motion[(start+j)*2]=glow;
    motion[(start+j)*2+1]=detail.moving[j];
    for(let k=0;k<3;k++)detail.rgb[3*j+k]*=tint[k]*(1-glow)+glow;
  }
  geo.setAttribute('position',combined(pos,detail.xyz));
  geo.setAttribute('pigment',combined(paint,detail.rgb));
  geo.setAttribute('motion',new T.BufferAttribute(motion,2));
  const mat=new T.ShaderMaterial({
    side:T.DoubleSide,toneMapped:false,uniforms:{clock:uniforms.climateTime},
    vertexShader:`attribute vec3 pigment; attribute vec2 motion;
      uniform float clock;
      varying vec3 rgb,model;
      void main(){
        model=position;
        vec3 p=position;
        if(motion.y==1.){
          // Rigid rotation in the brass drum's plane. The axle, cable and
          // trusses are stationary, even when the world camera is moving.
          const vec3 centre=vec3(-3.62,.492,5.70);
          const vec3 across=vec3(-.70710678,0.,.70710678);
          vec2 uv=vec2(dot(p-centre,across),p.y-centre.y);
          float angle=clock*.42;
          vec2 shift=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*uv-uv;
          p+=across*shift.x;p.y+=shift.y;
        }else if(motion.y==2.){
          float flex=smoothstep(.0,.56,length(p.xz-vec2(3.76,-5.48)));
          p.y+=.033*flex*sin(clock*1.48+p.z*1.22);
        }
        if(motion.y>0.){
          p.x=sign(p.x)*max(abs(p.x),max(2.865,.56*abs(p.z)+.04));
          p.y=min(p.y,(abs(p.z)-4.03)*.61);
        }
        rgb=pigment;
        if(motion.x>0.){
          float power=motion.y==3.?1.23+.71*sin(clock*4.+model.y*16.):1.54+.34*sin(clock*1.93+p.x*.7+p.z*1.1);
          rgb*=mix(1.,power,motion.x);
        }
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`varying vec3 rgb,model;
      void main(){
        vec3 g=floor(model*vec3(39.,48.,39.));
        float coarse=fract(dot(floor(g*.35),vec3(.531,.29,.771)));
        float fine=fract(dot(g,vec3(.319,.647,.8)));
        gl_FragColor=vec4(rgb*(.72+.29*coarse+.31*fine+.14*step(.947,fine)),1.);
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(geo,mat);
  mesh.name=['Salt-weathered shelves','Ochre strata','Rootbound ledges','Cooling columns'][id];
  mesh.userData.ownGeometry=mesh.userData.ownMaterial=true;
  group.add(mesh);
}
