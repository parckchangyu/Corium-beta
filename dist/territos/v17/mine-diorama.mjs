// Ores keep their own picking meshes and animated material. Split each planar
// hexagonal face into growth bands without moving its corners or its cap.
function bandedPrism(T,original){
  const a=original.getAttribute('position');
  if(original.index||a.count!==108)return null;
  const xyz=[],rgb=[],col=new T.Color();
  const read=i=>new T.Vector3().fromBufferAttribute(a,i);
  function vertex(p,tint,k){
    xyz.push(p.x,p.y,p.z);
    col.setHex(tint).multiplyScalar(k);rgb.push(col.r,col.g,col.b);
  }
  const cut=[.38,.56,.46,.51,.41,.48];
  for(let i=0;i<6;i++){
    const j=i*18,n=(i+1)%6,k=[.64,.89,.47,.81,.54,1][i];
    const [foot,waist,other,rim,right,edge,tip,base]=[0,1,2,7,5,11,13,15].map(d=>read(j+d));
    const band=(p,q,r,s,bottom,top,gain)=>{
      vertex(p,bottom,gain);vertex(r,top,gain);vertex(q,bottom,gain);
      vertex(q,bottom,gain);vertex(r,top,gain);vertex(s,top,gain);
    };
    band(foot,other,waist,right,0x281131,0x7540b4,k);
    let u=waist,v=right;
    for(const [level,bottom,top,gain] of [
      [0,0x7138af,0x994ed3,1],[.078,0xbb76ec,0xf6d4ff,1.2],
      [.15,0x6a30ac,0x7e40cb,.92],[1,0x9c5add,0xd29aff,1]
    ]){
      const l=waist.clone().lerp(rim,level===1?1:cut[i]+level);
      const r=right.clone().lerp(edge,level===1?1:cut[n]+level);
      const p=u.clone().lerp(v,.115),q=l.clone().lerp(r,.115);
      // One narrow reflective face along a natural crystal edge.
      if(i%2===0){
        band(u,p,l,q,0xae66ed,0xfbeaff,k*1.26);
        band(p,v,q,r,bottom,top,gain*k);
      }else band(u,v,l,r,bottom,top,gain*k);
      u=l;v=r;
    }
    vertex(rim,0xe9c8ff,k);vertex(tip,0xfffaff,1.18);vertex(edge,0xc596f8,k);
    vertex(base,0x361751,1);vertex(foot,0x361751,1);vertex(other,0x361751,1);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  geo.computeVertexNormals();
  return geo;
}

// Undercut, rock, sunlit edge, cap and secondary chips in sRGB.
const beds=[
  [0x4e3940,0x91634f,0xe7bf80,0xbf9365,0xf4d4a2],
  [0x412535,0x7a3a32,0xd87a4e,0xb95735,0xf4ab60],
  [0x21283b,0x354348,0x488373,0x659660,0x99c974],
  [0x211b31,0x49394d,0xb85239,0x635367,0xdb6b40]
];

export function dressMine(T,g,e,p,ground){
  if(!e.master||e.preview||!beds[Math.floor((e.stage-1)/5)])return;
  const ore=g.children.filter(o=>o.userData.vein);
  const crystal=ore.length&&bandedPrism(T,ore[0].geometry);
  if(crystal)for(const o of ore){
    o.geometry=crystal;
    // Shared within this deposit only. freeObject deduplicates these references.
    o.userData.ownGeometry=true;
  }

  const region=Math.floor((e.stage-1)/5),big=!!p.rich,size=big?1:.71;
  const [soil,side,edge,cap,chip]=beds[region];
  let seed=e.stage*107+p.x*293+p.y*499;
  const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  const {sin,cos,PI}=Math,origin=ground(p.x,p.y),xyz=[],rgb=[],color=new T.Color();
  function point(angle,r,h){
    const x=cos(angle)*r*size,z=sin(angle)*r*size;
    return [x,ground(p.x+x,p.y+z)-origin+h*size,z];
  }
  function tri(a,b,c,tint,gain){
    xyz.push(...a,...b,...c);
    color.setHex(tint).multiplyScalar(gain);
    for(let j=0;j<3;j++)rgb.push(color.r,color.g,color.b);
  }
  function strip(a,b,c,d,tint,gain){
    tri(a,b,c,tint,gain);tri(c,b,d,tint,gain);
  }
  // A buried wedge of country rock spans the gap between the original
  // crystal cluster and the actual slope. Break the outer edge into scree.
  const count=big?12:9,arc=2*PI/count,start=rand()*2*PI;
  for(let i=0;i<count;i++){
    const angle=start+arc*(i+.14*rand()),sweep=arc*(.74+rand()*.23);
    const sun=.83-.24*cos(angle+.66),radius=.36+.085*rand();
    const h=.074+.067*rand(),tip=rand()*.035;
    const cols=[];
    for(let j=0;j<=2;j++){
      const a=angle+sweep*j/2,r=radius+(j===1?.027:-.014*rand());
      const top=h+tip*(j-1)*.5;
      cols.push([
        point(a,r,-.048),point(a,r-.006,.019),point(a,r-.028,top*.66),
        point(a,r-.046,top*.83),point(a,r-.076,top),point(a,.11,.125)
      ]);
    }
    const vein=(i+(big?0:1))%3===0;
    for(let j=0;j<2;j++){
      const a=cols[j],b=cols[j+1],k=sun*(.86+.19*rand());
      strip(a[0],a[1],b[0],b[1],soil,k*.76);
      strip(a[1],a[2],b[1],b[2],side,k);
      strip(a[2],a[3],b[2],b[3],vein?0xb460ec:edge,vein?1.12:k);
      strip(a[3],a[4],b[3],b[4],cap,k);
      strip(a[4],a[5],b[4],b[5],cap,k+.22);
    }
    // A few loose offcuts catch the light below the chipped rim.
    if(radius<.408){
      const a=angle+sweep*.34,foot=point(a,.452,-.016);
      const u=point(a-.09,.429,.022),v=point(a+.095,.451,.012);
      const w=point(a,.396,.013),top=point(a,.428,.041+rand()*.026);
      tri(u,v,top,chip,sun);tri(v,w,top,cap,1);tri(w,u,top,edge,.94);
      tri(u,foot,v,side,.88);tri(v,foot,w,soil,1);tri(w,foot,u,side,.72);
    }
    if(region===2&&i%2===0){
      for(let j=-1;j<=1;j++){
        const a=angle+.22,r=.36+.028*rand(),tilt=j*.18;
        const root=point(a,r,.025),peak=point(a+tilt,r+.067,.156+.08*rand());
        const bend=point(a+tilt*.46,r+.051,.147);
        tri(root,point(a+tilt*.5-.095,r+.058,.103),bend,0x428c65,.87);
        tri(root,bend,point(a+tilt*.5+.095,r+.038,.111),0x68ac77,1);
        tri(point(a+tilt*.5-.095,r+.058,.103),peak,bend,0x84c783,1);
        tri(bend,peak,point(a+tilt*.5+.095,r+.038,.111),0xb2d789,1);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  const mat=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false,side:T.DoubleSide});
  const mesh=new T.Mesh(geo,mat);
  mesh.name=['Sandstone ore bed','Banded hematite ore bed','Mossy ore bed','Basalt ore bed'][region];
  mesh.userData.ownGeometry=mesh.userData.ownMaterial=true;
  g.add(mesh);
}
