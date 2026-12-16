// Passable miniatures follow the same relief as moving feet. The stage seed
// never advances the game's RNG. Only visible, rooted plants can be pressed.
const {sin,cos,PI,hypot,round}=Math,turn=2*PI;
const clays=[0xa7543e,0xb37054,0x945445,0xad6041,0x935c4d];
const basalt=[0x494357,0x544659,0x645c74,0x4c4054];
const centerGap=(x,y)=>hypot(x-round(x),y-round(y));
const alive=u=>!u.hidden&&u.live!==false&&(!('hp' in u)||u.hp>0);

export function scatter(T,group,stage,h,state){
  const region=Math.floor((stage-1)/5),forest=region===2,hot=region===3;
  const pos=[],colors=[],shade=[],alpha=[],plants=[],weights=[];
  let seed=(0x97b8af2+stage*11777)>>>0;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const pick=items=>items[Math.floor(rand()*items.length)];
  const palette=new Map(),point=(x,y,z)=>[x-3.5,h(x,y)+z,y-3.5];
  function tri(a,b,c,color,k=1){
    if(!palette.has(color))palette.set(color,new T.Color(color));
    const p=palette.get(color);
    for(const v of [a,b,c]){
      pos.push(v[0],v[1],v[2]);colors.push(p.r*k,p.g*k,p.b*k);
      weights.push(v[3]||0);
    }
  }
  function shadow(x,y,w,d=w){
    const edge=t=>point(x+w*cos(t),y+d*sin(t),.008);
    const p=point(x,y,.012);
    for(let j=0;j<7;j++){
      shade.push(...p,...edge(j*turn/7),...edge((j+1)*turn/7));
      alpha.push(.017,.012,.023,.63,.017,.012,.023,0,.017,.012,.023,0);
    }
  }
  // A faceted cap with a narrow band on one exposed face. No buried base.
  function plate(x,y,r,s,base,lift,face,lip,side,jagged=true,n=5){
    const a=rand()*turn,crown=point(x,y,base+lift*1.11);
    const rows=[];
    for(let j=0;j<n;j++){
      const t=a+turn*j/n,w=jagged?.78+.22*rand():1,u=cos(t)*w*r,v=sin(t)*w*s;
      const top=base+lift*(.84+.09*cos(t));
      rows.push([point(x+u,y+v,base),point(x+u*.81,y+v*.81,top)]);
    }
    for(let j=0;j<n;j++){
      const [a0,a1]=rows[j],[b0,b1]=rows[(j+1)%n],k=.77+.23*cos(a+j*turn/n+.31);
      tri(a0,b0,b1,side,k);tri(a0,b1,a1,j===0||!jagged?lip:side,k);
      tri(a1,b1,crown,face,.78+.26*k);
    }
  }
  // A leaf is pinned at its root. Folded faces and small side leaflets
  // deliberately share their deformation weights along the midrib.
  function frond(x,y,dir,len,high){
    const u=cos(dir)*len,v=sin(dir)*len,w=forest?.11:.139;
    const leaf=(f,b,z)=>[...point(x+u*f-v*b,y+v*f+u*b,z),f*f];
    const root=leaf(0,0,.003),bend=leaf(.56,0,.80*high),tip=leaf(1,0,high);
    for(const sign of [-1,1]){
      const side=leaf(.47,sign*w,.51*high);
      tri(root,side,bend,forest?0x255746:0x557633);
      tri(bend,side,tip,forest?0x51aa81:0xbccd77,sign===1?.81:1.07);
      if(forest)for(let j=0;j<3;j++){
        const a=.27+.18*j;
        tri(leaf(a,0,high*(a+.12)),leaf(a+.17,sign*(.33-.05*j),high*(a+.07)),
          leaf(a+.22,0,high*(a+.24)),j===2?0x9ad890:sign===1?0x478d74:0x68af7a);
      }
    }
  }
  function tuft(x,y,heading,size){
    const first=pos.length,count=4+Math.floor((forest?4:8)*rand());
    shadow(x,y,.234*size,.205*size);
    for(let j=0;j<count;j++){
      const height=(.105+.087*rand())*size;
      frond(x,y,heading+j*2.4,(.111+.104*rand())*size,height);
    }
    plants.push({x,y,first,end:pos.length,phase:.53*x+.24*y});
  }
  function shells(x,y,dir){
    const count=rand()<.58?2:1;
    for(let m=0;m<count;m++){
      const sx=x+.144*cos(dir+m*.76),sy=y+.144*sin(dir+m*.76);
      const r=m?.069:.112,origin=point(sx,sy,.014);
      shadow(sx,sy,r,r*.91);
      const fan=(k,f)=>point(sx+r*f*cos(dir+k),sy+r*f*sin(dir+k),f<1?r*.61:.026);
      for(let j=-4;j<4;j++){
        const a=.34*j,b=a+.34,mid=fan((a+b)/2,.65);
        tri(origin,fan(a,1),mid,0xffe2b0);
        tri(origin,mid,fan(b,1),m?0xc99572:0xdcb88c);
        tri(fan(a,1),fan(b,1),mid,0xffeacd);
      }
    }
  }
  // The ridges of the five arms curve independently, catching a thin
  // strip of sunlight above the darker, sand-coloured underside.
  function seaStar(x,y,dir){
    const radius=.157+.025*rand(),core=point(x,y,.057);
    const edge=(a,r,z)=>point(x+r*cos(a),y+r*sin(a),z);
    const orange=pick([0xee8655,0xd76f42,0xe88b49]);
    shadow(x,y,radius*1.14);
    for(let j=0;j<5;j++){
      const a=dir+j*turn/5,r=radius*(.85+.15*rand());
      const ridge=edge(a,r*.57,.045),tip=edge(a+.23*rand()-.115,r,.014);
      for(const sign of [-1,1]){
        const notch=edge(a+sign*PI/5,radius*.34,.025);
        const bend=edge(a+sign*.23,r*.56,.018);
        const heel=edge(a+sign*.24,r*.58,.002);
        tri(core,notch,ridge,sign>0?0xffb972:orange);
        tri(notch,bend,ridge,orange);
        tri(ridge,bend,tip,sign>0?0xffb268:0xca5637);
        tri(heel,bend,tip,0x913c32);
        tri(notch,bend,heel,0x913c32);
      }
      tri(edge(a-.15,r*.39,.053),edge(a+.15,r*.39,.053),ridge,0xffdea3);
    }
  }
  function seaGlass(x,y,dir){
    for(let j=0;j<3;j++){
      const a=dir+.94*j,w=.093-.017*j;
      const u=x+.17*cos(a),v=y+.17*sin(a);
      shadow(u,v,w*1.24);
      plate(u,v,w,w*.81,-.006,w*.92,j===1?0x8cdcc1:0x54bfb7,0xd9ffd5,0x21665e);
    }
  }
  function mushrooms(x,y,dir){
    const count=1+Math.floor(rand()*3);
    for(let j=0;j<count;j++){
      const a=dir+.82*j,dx=x+.164*cos(a),dy=y+.16*sin(a);
      const w=j===0?.09:.053,z=j===0?.098:.058;
      shadow(dx,dy,w*1.26);
      plate(dx,dy,.028,.028,0,z,0xbebcae,0xddd4af,0x928b8c,false,4);
      plate(dx,dy,w,w*.94,z-.016,w*.64,j===0?0xc687cf:0xb4a5e4,0xf6d9f7,0x76578b,false,7);
    }
  }

  // Joined bent stems and fluted petals move as a single rooted plant.
  // Motion weights are shared at both ends of every joint.
  function bluebells(x,y,dir){
    const first=pos.length,flowers=rand()<.45?3:2;
    for(let j=0;j<flowers;j++){
      const theta=dir+.96*j,dx=cos(theta),dy=sin(theta);
      const reach=j===0?.155:.182,high=j===0?.156:.096+.029*rand();
      const r=j===0?.087:.058;
      const at=(a,b,z,w)=>[...point(x+dx*a-dy*b,y+dy*a+dx*b,z),w];
      const stalk=[at(.02,0,0,0),at(reach*.69,0,high*.47,.32),at(reach,0,high,.86)];
      for(const side of [-1,1]){
        const knee=at(reach*.69,side*.021,high*.47,.32);
        tri(stalk[0],knee,stalk[1],0x31756c);
        tri(stalk[1],knee,stalk[2],0x92dca8);
        tri(stalk[0],knee,at(reach*.79,side*.064,high*.62,.49),0x479c82);
      }
      const petal=(a,k,z)=>at(reach+r*k*cos(a),r*k*sin(a),high+r*z,.86);
      const center=petal(0,0,.28);
      for(let n=0;n<5;n++){
        const a=n*turn/5;
        const outer=petal(a,1,.47),left=petal(a-PI/5,.55,.17),right=petal(a+PI/5,.55,.17);
        tri(stalk[2],left,outer,0x4584bc);
        tri(stalk[2],outer,right,0x6dcfee);
        tri(center,left,outer,0x9af6eb);
        tri(center,outer,right,0x68bff5);
      }
      tri(petal(0,.31,.51),petal(2,.32,.51),petal(4,.32,.51),0xf6ffd9);
    }
    plants.push({x,y,first,end:pos.length,phase:.53*x+.24*y});
  }

  // A vein of pyrite cleaves into low, bevelled cubes. In the basin
  // the same cooling front fractures into dark blades of volcanic glass.
  function outcrop(x,y,dir){
    const count=3+Math.floor(rand()*2);
    const seam=hot?0xff913a:0xf5cd77;
    shadow(x,y,.263,.235);
    const ground=hot?0xa33524:0x663832;
    plate(x,y,.233,.165,-.009,.045,ground,seam,ground,true,7);
    for(let j=0;j<count;j++){
      const a=dir+j*2.4,dx=cos(a),dy=sin(a),len=j===0?1:.53+rand()*.34;
      const reach=j===0?.048:.124,high=(hot?.18:.139)*len;
      const width=(hot?.064:.085)*len;
      const at=(d,w,z)=>point(x+dx*(reach+d)-dy*w,y+dy*(reach+d)+dx*w,z);
      if(hot){
        const toe=at(-.061,0,-.005),outer=at(.072,0,.022);
        const tip=at(.101*len,0,high),ridge=at(.019*len,0,high*.93);
        for(const side of [-1,1]){
          const flank=at(.002,side*width,.031),edge=at(.021,side*width*.53,high*.7);
          tri(toe,flank,ridge,side<0?0x59283b:0x242034);
          tri(flank,edge,ridge,0x211b33);
          tri(outer,flank,edge,side<0?0xff912d:0xcf3522);
          tri(outer,edge,tip,side<0?0x3d344d:0x15182a);
          tri(ridge,edge,tip,side<0?0x9685a3:0x595779);
        }
        tri(at(.023,-.036,.058),at(.044,.033,.057),at(.122*len,0,.035),seam);
        tri(at(.031,-.021,.06),at(.04,.016,.06),at(.109*len,0,.042),0xffce58);
      }else{
        const quartz=j===1||j===3;
        const face=quartz?0xe1c099:0xe3b35e,lip=quartz?0xffe5cb:0xffe388;
        const ring=(k,f)=>Array.from({length:4},(_,i)=>{
          const a=PI/4+i*PI/2,u=cos(a)*k*width,v=sin(a)*k*width;
          return at(u+f*.029,v,high*f-.012+.34*u-.21*v);
        });
        const foot=ring(1,0),cut=ring(1,.84),top=ring(.77,1);
        for(let n=0;n<4;n++){
          const b=(n+1)%4,side=quartz?0xbb8770:0xa36a34;
          const light=.66+.29*cos(n*PI/2+a);
          tri(foot[n],foot[b],cut[n],side,light);
          tri(foot[b],cut[b],cut[n],side,light);
          tri(cut[n],cut[b],top[n],lip,light+.34);
          tri(cut[b],top[b],top[n],lip,light+.34);
        }
        tri(top[0],top[1],top[2],face);tri(top[2],top[3],top[0],face,.87);
      }
    }
  }

  // Keep the whole footprint clear of active work faces, occupied terrain
  // and all four carrier approaches, even on an unoccupied side.
  const forbidden=[...(state?.mines||[]),...(state?.mineFaces||[]).flat(),...(state?.obstacles||[]),
    ...(state?.environment?.rocks||[])].filter(Boolean);
  function clear(x,y,r){
    const a=Math.abs(x-3.5),b=Math.abs(y-3.5);
    if(Math.max(a,b)+r>3.5)return false;
    if(Math.max(a,b)+r>2.86&&Math.min(a,b)-r<2.25)return false;
    if(centerGap(x,y)<.265+r)return false;
    return !forbidden.some(p=>hypot((p.x??p[0])-x,(p.y??p[1])-y)<.71+r);
  }
  // Lenses erode into a sequence of narrowing plates; small shards are
  // triangular chips rather than another set of full stone models.
  function mineral(x,y,dir){
    const thick=rand()>.38,count=thick?7:4,len=thick?.74:.43,pal=hot?basalt:clays;
    for(let j=0;j<count;j++){
      const t=j/(count-1),u=(t-.5)*len,v=.076*sin(6*t+dir)+.07*(rand()-.5);
      const xx=x+u*cos(dir)-v*sin(dir),yy=y+u*sin(dir)+v*cos(dir);
      const size=(.52+.48*sin(PI*t))*(.6+.4*rand())*(thick?1:.72);
      const r=size*.167,q=size*.11;
      if(!clear(xx,yy,r))continue;
      const tall=.102*size;
      const accent=hot?0xf2723a:0xf2b26e,side=hot?0x32293c:0x6f392c;
      shadow(xx,yy,r*1.22,q*1.28);
      plate(xx,yy,r,q,-.009,tall,pick(pal),j%2?accent:pick(pal),side);
      if(hot&&j%2){
        const a=point(xx-r*.71,yy+q*.2,tall*.86),b=point(xx,yy-q*.14,tall*1.11);
        const c=point(xx,yy+q*.14,tall*1.11),d=point(xx+r*.73,yy+q*.17,tall*.89);
        tri(a,b,c,0xbc452a);tri(b,c,d,0xe16b31);
      }
      for(let m=0;m<3;m++){
        const ox=xx+(rand()-.5)*.38,oy=yy+(rand()-.5)*.34,z=.022+.042*rand();
        if(!clear(ox,oy,z))continue;
        const a=point(ox-z,oy,.005),b=point(ox,oy-z,.003);
        const c=point(ox+z,oy+z*.4,.002),d=point(ox,oy+.27*z,z*.85);
        tri(a,b,d,m===1?accent:pick(pal));tri(b,c,d,pick(pal));tri(c,a,d,side);
      }
    }
  }

  // Interior seam candidates are offset along ridges rather than pinned
  // to every corner. A separate seed per anchor keeps unaffected shapes
  // stable when a falling rock changes the local exclusion mask.
  const anchors=[],used=[];
  for(let j=0;j<7;j++)for(let i=0;i<7;i++)for(let k=0;k<4;k++){
    const offset=(rand()-.5)*.67,wobble=(rand()-.5)*.115;
    const x=i+.5+(k%2?wobble:offset),y=j+.5+(k%2?offset:wobble);
    const priority=rand()-.11*Math.min(1,Math.abs(h(x,y))*6);
    if(clear(x,y,.268))anchors.push({x,y,priority,seed});
  }
  anchors.sort((a,b)=>a.priority-b.priority);
  const organic=region===0||forest,limit=(organic?12:10)+(stage-1)%3;
  for(const sep of [1.29,.9]){
    for(const p of anchors){
      if(used.length>=limit)break;
      const {x,y}=p;
      if(used.some(q=>hypot(q.x-x,q.y-y)<sep))continue;
      used.push(p);seed=p.seed;
      const dir=rand()*turn;
      if(organic){
        const detail=rand();
        const shore=Math.max(Math.abs(x-3.5),Math.abs(y-3.5))>1.87;
        if(!forest&&shore&&detail>.51){
          seaStar(x+.072*cos(dir),y+.072*sin(dir),dir);
          tuft(x-.15*cos(dir),y-.15*sin(dir),dir+PI,.52);
        }else{
          tuft(x,y,dir,.71+rand()*.29);
          if(detail<.51)(forest?mushrooms:shells)(x,y,dir);
          if(forest&&detail>.6)bluebells(x,y,dir);
          if(!forest&&(detail<.36||detail>.65))seaGlass(x,y,dir+PI*.81);
        }
        const tx=x+.325*cos(dir+PI),ty=y+.325*sin(dir+PI);
        if(rand()<.69&&clear(tx,ty,.17))tuft(tx,ty,dir+.5,.54);
      }else{
        mineral(x,y,dir);
        if(rand()<(hot?.73:.59))outcrop(x,y,dir);
      }
    }
  }
  function batch(points,rgb,contact){
    if(!points.length)return null;
    const geo=new T.BufferGeometry(),attr=new T.Float32BufferAttribute(points,3);
    if(!contact&&plants.length)attr.setUsage(T.DynamicDrawUsage);
    geo.setAttribute('position',attr);
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,contact?4:3));
    const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false,
      transparent:contact,depthWrite:!contact});
    mat.forceSinglePass=true;
    const mesh=new T.Mesh(geo,mat);
    mesh.name=contact?'Low cover / contact':'Low cover / passable';
    mesh.userData.ownGeometry=mesh.userData.ownMaterial=true;
    group.add(mesh);
    return attr;
  }
  const geometry=batch(pos,colors,false);
  batch(shade,alpha,true);
  const rest=plants.length?geometry.array.slice():null;
  let stamp=-Infinity;
  function step(current,time,reduced,low,actorsByUnit){
    if(!rest)return;
    if(reduced){
      if(stamp!==-Infinity){geometry.array.set(rest);geometry.needsUpdate=true;stamp=-Infinity}
      return;
    }
    const fps=low?10:18,t=Math.floor(time*fps)/fps;
    if(t===stamp||(current.pause&&stamp!==-Infinity))return;
    stamp=t;
    const dst=geometry.array;
    for(const p of plants){
      let pressure=0,dx=0,dz=0;
      const near=(x,y)=>{
        const a=p.x-x,b=p.y-y,q=Math.max(0,1-(a*a+b*b)/.174);
        if(q>pressure){pressure=q;dx=a;dz=b}
      };
      if(actorsByUnit){
        for(const [u,row] of actorsByUnit){
          if(!alive(u)||!row.g.visible||row.appearance)continue;
          near(row.g.position.x+3.5,row.g.position.z+3.5);
        }
      }else{
        for(const u of current.captains||[])if(alive(u))near(u.x,u.y);
        for(const u of current.troops||[])if(alive(u))near(u.x,u.y);
      }
      const phase=.93*t-p.phase+.38*sin(.47*t);
      const wind=.012+.013*sin(phase)+.004*sin(2.71*phase+1);
      const bx=wind*(1-pressure)+dx*pressure*.205,bz=.44*wind*(1-pressure)+dz*pressure*.205;
      for(let i=p.first;i<p.end;i+=3){
        const k=weights[i/3];
        dst[i]=rest[i]+bx*k;dst[i+1]=rest[i+1]-.056*pressure*k;dst[i+2]=rest[i+2]+bz*k;
      }
    }
    geometry.needsUpdate=true;
  }
  return {step,clusters:used.length,tufts:plants.length};
}
