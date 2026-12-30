// The Corium exports have a common 15-joint, metre-high rest rig. Some
// auto-painted weights crossed the gap between a hanging weapon, a coat
// and a boot. A Euclidean blur would cross that same gap. Work on welded
// triangle neighbours, keeping the original mesh and UV splits intact.
export function repairEliteSkin(p,idx,bind,joints,weights,id){
  const count=p.length/3;
  if(bind.length!==15*16||joints.length!==count*4||weights.length!==count*4)
    throw Error('Expected Corium elite skin');
  const unique=new Map(),vertex=new Uint32Array(count),points=[];
  for(let i=0;i<count;i++){
    const k=i*3,x=p[k],y=p[k+1],z=p[k+2],key=x+','+y+','+z;
    if(!unique.has(key)){
      const w=new Float64Array(15);
      for(let j=i*4;j<i*4+4;j++)w[joints[j]]+=weights[j];
      unique.set(key,points.length);
      points.push({x,y,z,w,links:[],seen:false});
    }
    vertex[i]=unique.get(key);
  }
  for(let i=0;i<idx.length;i+=3)for(let j=0;j<3;j++){
    const a=points[vertex[idx[i+j]]],b=points[vertex[idx[i+(j+1)%3]]];
    if(a===b||a.links.includes(b))continue;
    a.links.push(b);b.links.push(a);
  }

  // At the belt, separate branches hanging from the two hands from the
  // continuous torso, skirt and legs. A fused weapon is ambiguous. Leave
  // that side alone unless we can positively identify its own branch.
  const belt=-bind[13]+.088,groups=[];
  for(const first of points){
    if(first.seen||first.y>=belt)continue;
    const part=[first],mass=new Float64Array(15);
    first.seen=true;
    for(const v of part){
      for(let k=0;k<15;k++)mass[k]+=v.w[k];
      for(const u of v.links)if(!u.seen&&u.y<belt){
        u.seen=true;
        part.push(u);
      }
    }
    groups.push({part,mass});
  }
  const arm=(w,k)=>w[k]+w[k+1]+w[k+2];
  for(const k of [3,6]){
    const grip=(k+2)*16+12;
    const hands=groups.filter(({part,mass})=>part.length>=60&&arm(mass,k)>.6*part.length&&
      part.some(v=>Math.hypot(v.x+bind[grip],v.y+bind[grip+1],v.z+bind[grip+2])<.14));
    if(!hands.length)continue;
    for(const {part,mass} of groups){
      const held=hands.some(h=>h.part===part);
      if(!held&&(arm(mass,9)+arm(mass,12)<240||arm(mass,k)>.18*part.length))continue;
      for(const v of part){
        const w=v.w;
        const stray=held?w[0]+arm(w,9)+arm(w,12):arm(w,k);
        if(stray<.0001)continue;
        const taper=Math.min(1,(belt-v.y)/.086);
        // Keep authored ratios within the correct chain. Do not touch
        // the chest/shoulder seam where the branches meet the trunk.
        v.original??=w.slice();
        v.taper=taper;
        if(held){
          w[0]=0;
          w.fill(0,9);
        }else w.fill(0,k,k+3);
      }
    }
  }

  // B16 holds the rod in front of his left fist. The back seam of the
  // sleeve was bound to that fist, including points behind the shoulder.
  // Return it gradually to the upper arm, leaving the grip untouched.
  if(id==='B16')for(const v of points){
    if(v.x<=0||v.z>=0.02||v.y<.49||!v.w[8])continue;
    const t=Math.min(1,(0.02-v.z)/0.122);
    const cuff=Math.min(1,(v.y-.49)/.054);
    const move=v.w[8]*t*t*(3-2*t)*cuff*cuff*(3-2*cuff);
    v.original??=v.w.slice();
    v.taper=1;
    v.w[8]-=move;
    v.w[6]+=move;
  }
  // Fill completely misassigned islands inward from valid surface
  // weights. A round reads only already resolved neighbours, making
  // the result independent of triangle visitation order.
  const dirty=points.filter(v=>v.original);
  let holes=[];
  for(const v of dirty){
    const total=v.w.reduce((a,b)=>a+b);
    if(total<.05){v.empty=true;holes.push(v)}
    else for(let j=0;j<15;j++)v.w[j]/=total;
  }
  while(holes.length){
    const remaining=[];
    for(const v of holes){
      const source=v.links.filter(u=>!u.empty&&u.y<belt);
      if(!source.length){remaining.push(v);continue}
      v.w.fill(0);
      for(const u of source)for(let j=0;j<15;j++)v.w[j]+=u.w[j]/source.length;
    }
    if(remaining.length===holes.length)break;
    for(const v of holes)if(v.w.some(w=>w>.06))v.empty=false;
    holes=remaining;
  }
  for(const v of dirty){
    if(v.empty){v.w=v.original;continue}
    const w=v.w;
    for(let j=0;j<15;j++)w[j]=v.original[j]+v.taper*(w[j]-v.original[j]);
  }
  softenSeams(points,bind);
  // Keep four normalized influences. Write the same result to every
  // occurrence of a corrected point, including split texture seams.
  for(const v of points){
    if(!v.original)continue;
    const w=v.w;
    // Keep the authored weights at the outer edge of the repair.
    // Half the L1 distance is the mass moving to other bones.
    let transfer=0;
    for(let j=0;j<15;j++)transfer+=Math.abs(w[j]-v.original[j]);
    if(transfer<0.005)continue;
    const top=Array.from(w.keys()).sort((a,b)=>w[b]-w[a]).slice(0,4);
    const sum=top.reduce((s,j)=>s+w[j],0);
    v.top=top;
    for(const j of top)w[j]/=sum;
  }
  for(let i=0;i<count;i++){
    const {top,w}=points[vertex[i]];
    if(!top)continue;
    for(let j=0;j<4;j++){
      joints[i*4+j]=top[j];
      weights[i*4+j]=w[top[j]];
    }
  }
  return points.reduce((n,v)=>n+!!v.top,0);
}

// Abrupt patches at the cuff or hem can still pull an edge many times
// its rest length. For a rotation at joint j, *all* its descendants move
// together. Estimate differential travel at an edge's midpoint from that
// subtree's weight difference and its lever arm. Only soften outliers.
function softenSeams(points,bind){
  const parent=[-1,0,1,1,3,4,1,6,7,0,9,10,0,12,13];
  const d=new Float64Array(15);
  for(let pass=0;pass<5;pass++){
    const changed=[];
    for(const a of points)for(const b of a.links){
      if(a.x>b.x||a.x===b.x&&(a.y>b.y||a.y===b.y&&a.z>=b.z))continue;
      let difference=0;
      for(let j=0;j<15;j++){
        d[j]=a.w[j]-b.w[j];
        difference+=Math.abs(d[j]);
      }
      if(difference<.15)continue;
      const x=(a.x+b.x)*.5,y=(a.y+b.y)*.5,z=(a.z+b.z)*.5;
      let energy=0;
      for(let j=14;j>0;j--)if(d[j]){
        const k=j*16+12;
        energy+=d[j]*d[j]*((x+bind[k])**2+(y+bind[k+1])**2+(z+bind[k+2])**2);
        d[parent[j]]+=d[j];
      }
      const limit=.040+.65*Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
      if(energy<limit*limit)continue;
      const amount=.5*(1-limit/Math.sqrt(energy));
      for(const v of [a,b]){
        const u=v===a?b:a;
        if(!v.change){
          v.change=new Float64Array(15);
          v.n=0;
          changed.push(v);
        }
        v.n++;
        for(let j=0;j<15;j++)v.change[j]+=amount*(u.w[j]-v.w[j]);
      }
    }
    if(!changed.length)break;
    for(const v of changed){
      v.original??=v.w.slice();
      for(let j=0;j<15;j++)v.w[j]+=v.change[j]/v.n;
      v.change=null;
    }
  }
}
