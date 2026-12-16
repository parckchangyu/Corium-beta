// The original formation still owns its shape, scars, fall and hit response.
// Bake additions once in that mesh's local space, never into the tile data.
export function dressObstacle(T,g,e,p,ground){
  const body=g.userData.rock?.body??g.getObjectByName('Coastal sandstone cover');
  if(!body||body.getObjectByName('Obstacle / weathering'))return;
  const area=Math.floor((e.stage-1)/5),coast=area===0,iron=area===1,wood=area===2,core=area===3;
  const {cos,sin,min,max,abs,PI}=Math,turn=2*PI;
  let seed=e.stage*9209+p.x*137+p.y*1327;
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const az=turn*rand(),floor=ground(p.x,p.y);
  const bed=(x,z)=>ground(p.x+x,p.y+z)-floor;
  const rgb=new T.Color(),positions=[],colors=[];
  function tri(a,b,c,tone,gain=1){
    rgb.setHex(tone).multiplyScalar(gain);
    positions.push(...a,...b,...c);
    for(let i=0;i<3;i++)colors.push(rgb.r,rgb.g,rgb.b);
  }
  function quad(a,b,c,d,tone,gain=1){
    tri(a,b,c,tone,gain);tri(a,c,d,tone,gain*.93);
  }
  const mix=(a,b,u)=>a.map((v,i)=>v+(b[i]-v)*u);
  // Follow the sculpted floor at the bottom of each slab. Preserve the
  // fracture lines on fallen rocks with the same deformation as the parent.
  const skin=body.geometry.getAttribute('position');
  function seat(geo){
    const v=geo.getAttribute('position');
    for(let k=0;k<v.count;k++){
      const y=v.getY(k),u=max(0,min(1,(.245-y)/.22));
      if(u>0)v.setY(k,y+bed(v.getX(k),v.getZ(k))*u*u*(3-2*u));
    }
    v.needsUpdate=true;
    if(geo.getAttribute('normal'))geo.computeVertexNormals();
    geo.computeBoundingSphere();geo.computeBoundingBox();
  }
  seat(body.geometry);
  if(g.userData.rock?.scars)seat(g.userData.rock.scars.geometry);

  // Small buried facets under the model. None of the footing can extend
  // beyond the blocked cell, even on a sloped shoulder.
  const [dark,base,edge,tip]=[
    [0x453933,0x80715b,0xb9a17c,0xefdaa3],
    [0x441f2a,0x853c2c,0xb16343,0xf0ae6c],
    [0x251e2a,0x483232,0x586a3d,0x91bc68],
    [0x22192e,0x433343,0x5d566c,0x9a8286]
  ][area];
  const steps=14,ring=[];
  for(let j=0;j<steps;j++){
    const a=az+turn*(j+.22*rand())/steps,u=cos(a),v=sin(a),reach=.366+.096*rand();
    const point=(r,y)=>[r*u,bed(r*u,r*v)+y,r*v];
    ring.push([point(.17,.134),point(reach*.79,.052+.034*rand()),point(reach,.011*rand()),point(reach*1.022,-.046)]);
  }
  for(let j=0;j<steps;j++){
    const a=ring[j],b=ring[(j+1)%steps],shade=.61+.24*rand()-.13*cos(az+turn*j/steps);
    quad(a[0],a[1],b[1],b[0],dark,shade);
    tri(a[1],a[2],b[1],rand()<.28?edge:base,shade);
    tri(b[1],a[2],b[2],base,shade*.82);
    quad(a[2],a[3],b[3],b[2],dark,shade);
  }

  // Section the original faces with a gently tilted mineral layer. The
  // top and bottom of the seam follow exactly the facets being crossed.
  const stone=(x,y,z)=>core?x*.82+z*.41+.12*y+.015*sin(31*y):y+.073*x-.121*z+.009*sin(z*21);
  const seamLevel=core?-.053+.14*rand():(iron?.23:.25)+.064*rand();
  const xyz=k=>[skin.getX(k),skin.getY(k),skin.getZ(k)];
  const faces=[];
  for(let j=0;j<skin.count;j+=3){
    const a=xyz(j),b=xyz(j+1),c=xyz(j+2);
    faces.push([a,b,c]);
    if(wood||max(a[1],b[1],c[1])<.15)continue;
    const side=[a,b,c].map(q=>stone(...q)-seamLevel),cuts=[];
    for(let k=0;k<3;k++){
      const l=(k+1)%3;
      if((side[k]<0)===(side[l]<0))continue;
      const f=faces[faces.length-1];
      cuts.push(mix(f[k],f[l],side[k]/(side[k]-side[l])));
    }
    if(cuts.length!==2||cuts.some(q=>Math.hypot(q[0],q[2])>.445))continue;
    const [u,v]=cuts;
    if(core&&min(u[1],v[1])<.26)continue;
    const on=(q,w)=>[q[0]*1.026+(core?w:0),q[1]+.005+(core?0:w),q[2]*1.026];
    const width=core?.011:iron?.021:.016;
    quad(on(u,-width),on(u,0),on(v,0),on(v,-width),dark,.85);
    quad(on(u,0),on(u,width),on(v,width),on(v,0),
      core?0xe46239:iron?0xf3bd78:0xe0ca9f,.66+.39*rand());
  }

  // Sample the actual triangular roof for clusters of lichen, oxide,
  // moss and cooled vesicles. A nearly vertical face must not catch them.
  function roof(x,z){
    let y=-1;
    for(const [a,b,c] of faces){
      const bx=b[0]-a[0],bz=b[2]-a[2],cx=c[0]-a[0],cz=c[2]-a[2],det=bx*cz-bz*cx;
      if(abs(det)<1e-7)continue;
      const u=((x-a[0])*cz-(z-a[2])*cx)/det,v=(bx*(z-a[2])-bz*(x-a[0]))/det;
      if(u>=0&&v>=0&&u+v<=1)y=max(y,a[1]+u*(b[1]-a[1])+v*(c[1]-a[1]));
    }
    return y;
  }
  function chip(x,y,z,w,d,h,col,rim,n=5){
    const at=a=>[x+w*cos(a),y+.006*sin(a),z+d*sin(a)];
    const top=[x-.17*w,y+h,z-.1*d];
    for(let j=0;j<n;j++){
      const a=az+turn*j/n,b=az+turn*(j+1)/n,u=at(a),v=at(b);
      const lo=q=>[q[0],q[1]-.021,q[2]];
      const light=.79-.16*cos(a)+.16*rand();
      tri(top,u,v,col,light);
      quad(u,v,lo(v),lo(u),rim,light);
    }
  }
  for(let j=0;j<(wood?3:2);j++){
    const a=az+j*2.17,r=.061+.101*rand();
    for(let k=0;k<6;k++){
      const x=cos(a)*r+.14*(rand()-.5),z=sin(a)*r+.12*(rand()-.5);
      const y=roof(x,z),size=.013+.029*rand();
      if(y<.166||abs(roof(x+.01,z)-y)>.026||abs(roof(x,z+.01)-y)>.026)continue;
      const coat=wood?rand()<.4?0xb4c568:0x708c45:coast?rand()<.35?0xb5b86c:0x797a4b:
        iron?rand()<.33?0xf1cb85:0xa55639:k===0?0xbc6946:0x352e43;
      chip(x,y+.006,z,size,size*.74,.007+size*.25,coat,wood?0x415737:dark);
    }
  }

  for(let k=0;k<4;k++){
    const a=az+k*2.4+.14*rand(),u=cos(a),v=sin(a);
    function point(r,y,w=0){
      const x=r*u-w*v,z=r*v+w*u;
      return [x,y+bed(x,z),z];
    }
    if(wood){
      // Tapered buttresses wrap the existing angular stump.
      const angle=(k%2?1:-1)*.076;
      const root=[[.104,.245,.054,0],[.23,.134,.066,angle],[.32,.084,.043,angle*.55],[.458,-.004,.014,-angle*.64]]
        .map(([r,h,w,o])=>[point(r,-.032,o-w),point(r,h,o),point(r,-.032,o+w)]);
      for(let j=1;j<root.length;j++){
        const l=root[j-1],r=root[j];
        quad(l[0],l[1],r[1],r[0],0x4d302c);
        quad(l[1],l[2],r[2],r[1],0x874930);
        const s=j===2?.29:.13;
        const cap=q=>[q[0],q[1]+.005,q[2]];
        quad(cap(l[1]),cap(mix(l[1],l[2],s)),cap(mix(r[1],r[2],s)),cap(r[1]),j===2?0x93a454:0xba8558);
      }
      // A pair of bracket fungi grown out of the trunk.
      if(k%2===0)for(let j=0;j<2;j++){
        const rise=.175+.073*j+.051*rand(),offset=.059*j;
        const q=(t,drop)=>point(.156+(.144-.02*j)*cos(t),rise-drop-.018*cos(t),offset+.093*sin(t));
        for(let m=0;m<6;m++){
          const b=-PI/2+PI*m/6,c=b+PI/6;
          tri(point(.124,rise+.016,offset),q(b,0),q(c,0),j?0x9375b4:0x775183,.83+.18*rand());
          quad(q(b,0),q(c,0),q(c,.019),q(b,.019),0xdabcde);
        }
      }
    }else if(coast){
      // Bleached short dune grass and salt crusts on the sheltered side.
      if(k!==1)for(let j=0;j<6;j++){
        const w=(j-2.5)*.024,h=.094+.121*rand();
        const foot=point(.312,.028,w*.42),bow=point(.37,h*.7,w),end=point(.409,h,w*1.48);
        tri(foot,point(.345,h*.44,w-.022),bow,0x52613e);
        tri(foot,bow,point(.367,h*.52,w+.027),0x91a05b);
        tri(point(.345,h*.44,w-.022),end,point(.367,h*.52,w+.027),j%3?0xb3bd63:0xf1d397);
      }
      for(let j=0;j<3;j++){
        const [x,,z]=point(.369,0,.082*(rand()-.5));
        chip(x,bed(x,z)+.049,z,.027,.023,.018,0xe8cc9b,base);
      }
    }else{
      // Splintered oxide sheets and clinker. Blunt caps keep the mining
      // crystal silhouettes unique even when displayed without colour.
      const size=.098+.072*rand();
      for(let j=0;j<3;j++){
        const r=.246+.058*j,w=.085-.013*j,h=size*(1-j*.27),t=.061*j;
        const left=point(r,h,t-w),right=point(r+.022,h*.89,t+w),back=point(r-.074,h*1.19,t);
        const nose=point(r+.071,h*.75,t);
        tri(left,right,back,edge);tri(right,left,nose,core?base:tip,.82);
        for(const [l,b] of [[left,nose],[nose,right]]){
          const flat=q=>[q[0],bed(q[0],q[2])-.026,q[2]];
          const band=q=>mix(q,flat(q),.14);
          quad(l,b,band(b),band(l),core&&j===0?0xd25532:edge,.92);
          quad(band(l),band(b),flat(b),flat(l),j%2?base:dark);
        }
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false});
  const detail=new T.Mesh(geo,mat);
  detail.name='Obstacle / weathering';
  detail.userData.ownGeometry=detail.userData.ownMaterial=true;
  body.add(detail);
}
