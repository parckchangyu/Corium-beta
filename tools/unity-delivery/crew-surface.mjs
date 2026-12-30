// A drill or shield can hang as low as a boot. Partition the lower mesh by
// connectivity, then carry one signed phase over each entire sole. Fused
// legs retain a continuous envelope. Only the biped shader reads this mask.
function soles(pos,neighbors,bottom,top){
  const count=neighbors.length;
  let min=Infinity,max=-Infinity;
  const seen=new Uint8Array(count),height=new Float32Array(count);
  for(let i=0;i<count;i++){
    min=Math.min(min,pos[i*3]);max=Math.max(max,pos[i*3]);
    height[i]=(pos[i*3+1]-bottom)/(top-bottom);
  }
  if(!(max>min))throw Error('Empty crew width');
  const phase=new Float32Array(count);
  const components=[];
  for(let i=0;i<count;i++){
    // glTFast mirrors the local X axis.
    const x=.5-(pos[3*i]-min)/(max-min);
    phase[i]=Math.max(-1,Math.min(1,x/(.26+.06*Math.min(1,height[i]*3))));
    if(seen[i]||height[i]>.255)continue;
    const group=[i];
    seen[i]=1;
    let floor=1,high=0,axis=0;
    for(let j=0;j<group.length;j++){
      const a=group[j];
      floor=Math.min(floor,height[a]);high=Math.max(high,height[a]);
      axis+=pos[3*a];
      for(const b of neighbors[a])if(!seen[b]&&height[b]<=.255){seen[b]=1;group.push(b)}
    }
    if(group.length>18&&floor<.075&&high>.19)
      components.push({group,axis:axis/group.length});
  }
  components.sort((a,b)=>b.group.length-a.group.length);
  const [first,second,tool]=components;
  // A merged apron/leg surface cannot safely be treated as a single boot.
  if(!second||first.group.length>1.95*second.group.length||Math.abs(first.axis-second.axis)<.18*(max-min)||
      (tool&&tool.group.length>.82*second.group.length))return phase;
  // Keep the assignment constant to the top of the component. The shader
  // eases its contribution to zero just below this boundary. A graph blur
  // here would stretch the shortest triangles differently on each model.
  const firstSide=first.axis<second.axis?1:-1;
  for(const c of components){
    const side=c===first?firstSide:c===second?-firstSide:0;
    for(const a of c.group)phase[a]=side;
  }
  return phase;
}

// Bake a miniature's creases, edge wear and contact lighting once, in object
// space. The same values must follow a fold through a camera orbit or a stride.
// Work on a temporary welded graph so a UV island never becomes a hard edge.
// The original vertex order, bind positions, UVs and topology stay untouched.
export function finishCrewSurface(p,n,indices){
  const keys=new Map(),links=new Uint32Array(p.length/3),neighbors=[];
  const pos=new Float64Array(p.length),normal=new Float64Array(p.length);
  const area=new Float64Array(p.length/3),faces=new Float64Array(p.length);
  let bottom=Infinity,top=-Infinity;
  for(let i=0;i<p.length;i+=3){
    const key=p[i]+','+p[i+1]+','+p[i+2];
    let j=keys.get(key);
    if(j===undefined){
      j=keys.size;
      keys.set(key,j);
      neighbors.push(new Set());
      pos.set(p.subarray(i,i+3),3*j);
      bottom=Math.min(bottom,p[i+1]);top=Math.max(top,p[i+1]);
    }
    links[i/3]=j;
    for(let k=0;k<3;k++)normal[3*j+k]+=n[i+k];
  }
  const count=keys.size;
  if(!(top>bottom))throw Error('Empty crew bounds');
  for(let i=0;i<indices.length;i+=3){
    const a=3*links[indices[i]],b=3*links[indices[i+1]],c=3*links[indices[i+2]];
    const x=pos[b]-pos[a],y=pos[b+1]-pos[a+1],z=pos[b+2]-pos[a+2];
    const u=pos[c]-pos[a],v=pos[c+1]-pos[a+1],w=pos[c+2]-pos[a+2];
    const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u;
    const share=Math.hypot(nx,ny,nz)/6;
    if(!share)continue;
    for(let k=0;k<3;k++){
      const j=links[indices[i+k]];
      neighbors[j].add(links[indices[i+(k+1)%3]]);
      neighbors[j].add(links[indices[i+(k+2)%3]]);
      area[j]+=share;
      faces[3*j]+=nx;faces[3*j+1]+=ny;faces[3*j+2]+=nz;
    }
  }
  // A small area-weighted correction accounts for the final fitted silhouette.
  // Keep the original normal at a folded or nearly degenerate triangle.
  for(let i=0;i<3*count;i+=3){
    const scale=Math.hypot(normal[i],normal[i+1],normal[i+2]);
    const length=Math.hypot(faces[i],faces[i+1],faces[i+2]);
    if(!scale&&!length)throw Error('Invalid crew normal');
    const dot=normal[i]*faces[i]+normal[i+1]*faces[i+1]+normal[i+2]*faces[i+2];
    const t=!scale ? 1 : dot>.4*scale*length ? .27 : 0;
    for(let k=i;k<i+3;k++)normal[k]=normal[k]*(1-t)/(scale||1)+faces[k]*t/(length||1);
    const inv=1/Math.hypot(normal[i],normal[i+1],normal[i+2]);
    for(let k=i;k<i+3;k++)normal[k]*=inv;
  }
  const light=new Float64Array(count),bend=new Float64Array(count);
  const radius=.32*(top-bottom),radius2=radius*radius;
  for(let a=0;a<count;a++){
    const i=3*a,x=pos[i],y=pos[i+1],z=pos[i+2],nx=normal[i],ny=normal[i+1],nz=normal[i+2];
    let turn=0;
    for(const b of neighbors[a]){
      const j=3*b,dx=pos[j]-x,dy=pos[j+1]-y,dz=pos[j+2]-z;
      const delta=(normal[j]-nx)*dx+(normal[j+1]-ny)*dy+(normal[j+2]-nz)*dz;
      turn+=delta/Math.hypot(dx,dy,dz);
    }
    bend[a]=turn/Math.max(1,neighbors[a].size);
    // Diffuse form factor of each nearby pair of facing surface elements.
    // Accumulate both directions together and bound close contacts by the
    // projected disk area to keep tightly folded tool grips from going black.
    for(let b=a+1;b<count;b++){
      const j=3*b,dx=pos[j]-x,dy=pos[j+1]-y,dz=pos[j+2]-z;
      const d=dx*dx+dy*dy+dz*dz;
      if(d>=radius2)continue;
      const da=nx*dx+ny*dy+nz*dz;
      if(da<=0)continue;
      const db=-(normal[j]*dx+normal[j+1]*dy+normal[j+2]*dz);
      if(db<=0)continue;
      const fade=1-d/radius2,amount=da*db/d*fade*fade;
      light[a]+=amount*area[b]/(Math.PI*d+area[b]);
      light[b]+=amount*area[a]/(Math.PI*d+area[a]);
    }
  }
  const phase=soles(pos,neighbors,bottom,top);
  const data=Buffer.alloc(links.length*4);
  const byte=x=>Math.round(255*Math.max(0,Math.min(1,x)));
  for(let i=0;i<links.length;i++){
    const j=links[i];
    n.set(normal.subarray(j*3,j*3+3),i*3);
    data[i*4]=byte(1/(1+2.3*light[j]));
    data[i*4+1]=byte((bend[j]-.08)*1.85);
    data[i*4+2]=byte((-bend[j]-.022)*2.65);
    data[i*4+3]=128+Math.round(127*phase[j]);
  }
  return data;
}
