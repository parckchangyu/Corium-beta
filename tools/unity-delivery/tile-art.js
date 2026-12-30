// Paint a single continuous sheet in map space. Silhouette cutouts are
// composited on a private surface, never erased from the live HUD canvas.
;globalThis.CoriumTileArt=(()=>{
  'use strict';
  const {floor,sin,cos,round,abs,min,max,PI}=Math;
  const banks=[
    // Salt-dark basalt, wet slate, sea glass and shell sand.
    ['#192b2f','#344944','#6d7e68','#b4b88e','#ffe8aa','#2d898a','#a6ecda'],
    // Ironstone, hematite, oxidized flakes and fresh ochre cuts.
    ['#48232c','#7e3931','#ae5842','#e79658','#ffdaa0','#703b42','#ffd184'],
    // Damp undergrowth, old bark and bifurcated fronds.
    ['#0c252a','#14433c','#237458','#81b75e','#d5ed88','#38635a','#7fdbaf'],
    // Obsidian, mica chips, hot basalt fractures and a cooling crust.
    ['#16152f','#2a2242','#433653','#74618b','#bda7be','#f5552b','#ffb957']
  ];
  let atlas=null;
  function buffer(width){
    const c=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(width,width):
      globalThis.document?.createElement?.('canvas');
    if(c&&c.width!==width)c.width=width;
    if(c&&c.height!==width)c.height=width;
    return c;
  }
  // Continuous painted ground. Index by three-dimensional geography (district,
  // stage, local position), never by tile ID. Broad pools of light define the
  // routes. Fine strata and broken edges live in the same space as the props.
  const strata=[
    ['#1d4c58','#357674','#689784','#99b481','#c2c89a','#d4c99a','#f3dda3'],
    ['#522e41','#7e423d','#aa5841','#c7764e','#d89060','#e4a473','#ffcc87'],
    ['#123847','#18564f','#337759','#5c905d','#8da965','#aaad76','#ded390'],
    ['#2c1e3b','#44314d','#51405d','#625676','#736d88','#938292','#ba8893']
  ];
  function paintBed(g,size,stage,region){
    if(!g.createImageData)return;
    const variant=(stage-1)%5;
    const ramp=strata[region].map(c=>[1,3,5].map(k=>parseInt(c.slice(k,k+2),16)));
    const tint=[[1.02,1,.98],[.88,.99,1.11],[.96,1.07,.98],[1.08,.94,.89],[.97,.92,1.11]][variant];
    // Generate once at the viewed texel density. The larger atlas carries
    // native-resolution cut edges and fine highlights for close inspection.
    const dim=min(size,600),b=dim===size?g:buffer(dim)?.getContext('2d');
    if(!b)return;
    const pixels=b.createImageData(dim,dim),dst=pixels.data;
    const N=128,values=new Float32Array(N*N);
    let seed=stage*97531;
    for(let i=0;i<values.length;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      values[i]=seed/2147483648-1;
    }
    function field(x,y){
      const u=floor(x),v=floor(y),s=x-u,t=y-v;
      const a=(v&127)*N,b=((v+1)&127)*N,j=u&127,k=(u+1)&127;
      return (values[a+j]*(1-s)+values[a+k]*s)*(1-t)+(values[b+j]*(1-s)+values[b+k]*s)*t;
    }
    const angle=variant*.46-.89,co=cos(angle),si=sin(angle);
    let i=0;
    for(let row=0;row<dim;row++)for(let col=0;col<dim;col++){
      const x=10*(col+.5)/dim-5,y=10*(row+.5)/dim-5;
      const u=co*x-si*y,v=si*x+co*y;
      const low=field(u*.63+7,v*.72),med=field(u*1.7,v*2.7),grain=field(u*9,v*13);
      const warp=.31*med+.54*low+.095*grain;
      const stone=field(u*2.4+warp,v*5.1+.51*low);
      const side=max(abs(x),abs(y)),corner=min(abs(x),abs(y));
      const inner=1-min(1,max(0,(corner+.68*side-4.41+warp)*.33));
      const edge=min(1,(5-side)*4.25);
      const path=abs(v+.55*low+.21*med+.30*stone);
      const light=.57*field(.4*x+10,.47*y+6)+.22*med;
      let tone=1.13+inner*2.43+.36*stone+.16*grain+light-.14*x-.075*y;
      if(region===0){
        // Shallow, glassy pockets give way to meadow and sunlit sandstone.
        tone+=min(1,max(0,1.15-path*.76))*.87+.41*low;
        tone+=max(0,side-3.75)*.46*inner;
        if(corner>2.4&&tone<2.22)tone-=.46;
      }else if(region===1){
        const bed=v*2.21+warp+u*.38;
        tone+=.45*low+.24*(bed-floor(bed))+.39*min(1,path*.45);
      }else if(region===2){
        const patches=field(u*1.1+.53*grain,v*1.7+.6*med);
        tone+=.63*patches+.49*low+max(0,1-path*.7)*1.23-.26;
      }else{
        tone+=.51*low-.36*abs(stone)+.25*field(u*3.77,v*2.15);
      }
      const stepped=min(5.999,max(0,tone*.57+round(3*tone)*.143));
      const a=floor(stepped),t=stepped-a;
      const lightEdge=grain*.021+.022*field(x*36,y*41);
      for(let k=0;k<3;k++)
        dst[i++]=(ramp[a][k]*(1-t)+ramp[a+1][k]*t)*(tint[k]+lightEdge);
      dst[i++]=round(255*(.62+.36*edge));
    }
    b.putImageData(pixels,0,0);
    if(b!==g)g.drawImage(b.canvas,0,0,size,size);
  }
  function relief(stage,n,unit){
    const region=min(3,max(0,floor((stage-1)/5))),ink=banks[region];
    const coast=region===0,iron=region===1,wood=region===2,core=region===3;
    const size=n*unit,stone=buffer(size),sheet=buffer(size);
    const g=stone?.getContext('2d'),mask=sheet?.getContext('2d');
    if(!g||!mask)return;
    let seed=stage*731+n*193;
    function next(){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      return seed/4294967296;
    }
    const noise=()=>2*next()-1;
    const pt=(x,y)=>[round(x*unit),round(y*unit)];
    const offset=(p,u,v)=>[p[0]+u,p[1]+v];
    function facet(points,c,a){
      g.globalAlpha=a;g.fillStyle=ink[c];g.beginPath();
      g.moveTo(...points[0]);
      for(let j=1;j<points.length;j++)g.lineTo(...points[j]);
      g.closePath();g.fill();
    }
    function cut(points,c,a,w){
      g.globalAlpha=a;g.strokeStyle=ink[c];g.lineWidth=w*unit;g.beginPath();
      g.moveTo(...points[0]);
      for(let j=1;j<points.length;j++)g.lineTo(...points[j]);
      g.stroke();
    }
    function glow(x,y,size,c,a){
      const r=size*unit,dx=x*unit,dy=y*unit;
      const ramp=g.createRadialGradient(dx,dy,0,dx,dy,r);
      ramp.addColorStop(0,ink[c]);ramp.addColorStop(1,ink[c]+'00');
      g.globalAlpha=a;g.fillStyle=ramp;
      g.fillRect(dx-r,dy-r,2*r,2*r);
    }
    function shard(x,y,r,theta,amount){
      const a=r*cos(theta),b=r*sin(theta),depth=.31+.37*next();
      const drift=.17+.5*next();
      const point=(u,v)=>pt(x+a*u-b*v*depth,y+b*u+a*v*depth);
      const top=[point(-1,-.24),point(-drift,-.57-next()*.47),point(.53,-.44-next()*.37),
        point(1,.14),point(drift,.36+next()*.44),point(-.45-next()*.4,.58)];
      const level=max(1,round(unit*r*.33));
      const front=top.map(p=>offset(p,0,level));
      facet(front,0,amount*.92);
      facet([top[3],front[3],front[4],top[4]],1,amount);
      facet(top,2,amount);
      facet([top[0],top[1],top[2],point(.23,-.12)],3,amount*.96);
      cut(top.slice(0,3),4,.86*amount,min(.039,.18*r));
    }
    function stem(x,y,r,angle,amp){
      const a=r*cos(angle),b=r*sin(angle);
      const leaf=(u,v)=>pt(x+a*u-b*v,y+b*u+a*v);
      const root=leaf(0,0),end=leaf(1,-.26),elbow=leaf(.64,-.04);
      cut([root,elbow,end],1,.84*amp,.024);
      for(let j=1;j<=4;j++)for(const sign of [-1,1]){
        const t=.16*j,reach=sign*(.47-.38*t)*(.78+next()*.42);
        const heel=leaf(t,-.11*t),tip=leaf(t+.24,reach-.06);
        const spine=leaf(t+.19,reach*.63);
        facet([heel,spine,tip,leaf(t+.065,reach*.61)],1,amp);
        facet([heel,spine,tip,leaf(t+.21,reach*.31)],j===4?4:3,.9*amp);
      }
      cut([root,elbow,end],6,.65*amp,.014);
    }
    function pool(x,y,r,angle){
      const a=cos(angle),b=sin(angle);
      const ptAt=(u,v)=>pt(x+(u*a-v*b)*r,y+(u*b+v*a)*r);
      const floor=[ptAt(-1,0),ptAt(-.55,-.37),ptAt(.2,-.49),ptAt(.98,-.23),
        ptAt(.87,.19),ptAt(.11,.37),ptAt(-.4,.34)];
      facet(floor,1,.55);
      facet(floor.slice(1),5,.50);
      cut(floor.slice(3),6,.63,.037);
      for(let j=0;j<6;j++){
        const u=noise()*.54,v=noise()*.25;
        cut([ptAt(u,v),ptAt(u+.06+.22*next(),v-.03)],j<4?6:4,.77,.023);
      }
    }
    // Independent strata cross cell boundaries. Fractures and rivulets
    // branch inwards from the corners, never across the carrier frontages.
    function seam(x,y,angle,count,radius,side){
      let a=angle;
      const chain=[pt(x,y)],links=[];
      for(let k=0;k<count;k++){
        a=angle+noise()*(iron?.58:wood?.52:.81);
        const run=(.20+next()*.29)*(side?.72:1);
        x+=cos(a)*run;y+=sin(a)*run;
        if(x<0||y<0||x>n||y>n)break;
        chain.push(pt(x,y));links.push([x,y,a]);
      }
      if(chain.length<2)return;
      const dim=side?.64:1;
      // A broad fracture fades into hairline tributaries. Overlapping
      // round joins keep the banks connected when the width changes.
      function taper(color,alpha,w,offsetY=0){
        const rise=offsetY?chain.map(q=>offset(q,0,offsetY)):chain;
        for(let k=1;k<rise.length;k++){
          const width=radius*w*(1.10-.94*k/rise.length);
          cut([rise[k-1],rise[k]],color,alpha*dim,width);
        }
      }
      taper(0,.23,2.8);
      taper(wood?3:4,.39,.64,-max(1,round(radius*unit*.68)));
      taper(0,.72,1);
      if(core){
        taper(5,.92,.73);
        taper(6,.89,.31);
      }else if(wood||coast)taper(wood?2:5,.87,.58);
      for(let j=0;j<links.length;j++){
        const [mx,my,t]=links[j],sign=next()<.5?-1:1;
        if(core&&!side&&j%2===0)glow(mx,my,.34,5,.37);
        if(!side&&j%4===2)seam(mx,my,t+sign*(.7+next()*.62),3+floor(4*next()),radius*.48,true);
        if(side)continue;
        const dx=mx-sin(t)*sign*.21,dy=my+cos(t)*sign*.21;
        if(wood)stem(dx,dy,.21+next()*.29,t+sign,.95);
        else if(j%2===1)shard(dx,dy,.11+next()*.16,t,.70);
        if(coast&&j%5===1)pool(mx,my,.32+next()*.29,t);
      }
    }
    // Break up the low-frequency baked paint with small, flat planes.
    // All contours share the local grain, including their lit upper lip.
    // No repeating tile outline. The silhouette mask below clips the
    // complete relief under troops, ore and tactical markers.
    function outcrop(x,y,angle,amount){
      const a=cos(angle),b=sin(angle),span=.19+.42*next();
      const deep=(wood?.21:iron?.29:.35)*span;
      const project=(s,t)=>pt(x+s*a*span-t*b*deep,y+s*b*span+t*a*deep);
      const ridge=[project(-1,.03),project(-.61,-.41),project(-.16,-.19),
        project(.15,-.53),project(.63,-.31),project(1,-.57)];
      facet([...ridge,project(.32,.72),project(-.56,.36)],1,.21*amount);
      facet([ridge[2],ridge[3],ridge[4],project(.51,.16)],3,.39*amount);
      const start=next()<.5?0:1,edge=ridge.slice(start,start+4);
      const shadow=edge.map(p=>offset(p,0,max(1,round(unit*.016))));
      cut(shadow,0,.67*amount,.022);
      cut(edge,core?6:4,.68*amount,.014);
      const branches=1+floor(next()*3);
      for(let j=0;j<branches;j++){
        const q=.34*noise(),v=.43+j*.31,run=.18+next()*.39;
        const line=[project(q-run,v+.21),project(q,v),project(q+run*.43,v+.12)];
        cut(line,wood?2:0,.57*amount,.012);
        if(!j)cut([line[1],line[2],project(q+run*.84,v-.12)],wood?3:4,.72*amount,.013);
      }
    }
    // Natural bedding follows an offset fracture network. Cut the cells by
    // neighbouring half-planes, then lose selected edges under sand and moss.
    function flagstones(){
      const spacing=core?.88:wood?.69:iron?.81:.76;
      const m=Math.ceil(n/spacing)+3,nodes=[];
      for(let j=0;j<m;j++)for(let k=0;k<m;k++)
        nodes.push([(k-1+.38*noise())*spacing,(j-1+.34*noise())*spacing]);
      for(let j=1;j<m-1;j++)for(let k=1;k<m-1;k++){
        const index=j*m+k,[x,y]=nodes[index],r=spacing*1.6;
        let pts=[[-r,-r],[r,-r],[r,r],[-r,r]];
        for(let v=max(0,j-2);v<=min(m-1,j+2);v++)for(let u=max(0,k-2);u<=min(m-1,k+2);u++){
          const q=v*m+u;if(q===index)continue;
          const dx=nodes[q][0]-x,dy=nodes[q][1]-y,d=(dx*dx+dy*dy)/2;
          const nextPts=[];
          for(let n=0;n<pts.length;n++){
            const a=pts[n],b=pts[(n+1)%pts.length],da=a[0]*dx+a[1]*dy-d,db=b[0]*dx+b[1]*dy-d;
            if(da<=0)nextPts.push(a);
            if((da<=0)!==(db<=0)){
              const p=da/(da-db);
              nextPts.push([a[0]+p*(b[0]-a[0]),a[1]+p*(b[1]-a[1])]);
            }
          }
          pts=nextPts;
        }
        const near=min(x,y,n-x,n-y),corner=Math.max(min(x,n-x),min(y,n-y))<2.1;
        const fade=(near<1.6?.93:.60)*(corner?1.2:1);
        if(next()<(wood?.63:coast?.35:iron?.17:.11))continue;
        const depth=wood?.22:coast?.34:.46;
        const opacity=fade*(.52+.48*next())*depth;
        const edge=pts.map(([a,b])=>pt(x+a*.973,y+b*.973));
        facet(edge,next()<.48?0:4,opacity*.31);
        for(let s=0;s<edge.length;s++){
          const a=edge[s],b=edge[(s+1)%edge.length];
          const t=pt(x,y);
          const mix=(p,q,f)=>[p[0]+f*(q[0]-p[0]),p[1]+f*(q[1]-p[1])];
          const start=mix(a,b,next()*.18),end=mix(a,b,.69+.31*next());
          if(s===2||next()<.14)facet([a,b,t],1,opacity*.22);
          if(next()<.33)continue;
          const top=(a[0]-b[0])+(b[1]-a[1])*.54<0;
          facet([start,end,mix(end,t,.04+.20*next()),mix(start,t,.06)],top?4:0,opacity*.62);
          cut([start,end],0,opacity,.022);
          if(top)cut([mix(start,t,.074),mix(end,t,.074)],4,opacity*1.28,.018);
        }
      }
    }
    paintBed(g,size,stage,region);
    flagstones();
    g.lineJoin='bevel';g.lineCap='round';
    // Distinct ground by stage. Keep optical mass at the shoulders of
    // the board and let the inherited surface show through the centre.
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const u=x+.5,v=y+.5;
      const edge=min(u,v,n-u,n-v);
      const frontage=edge<1&&min(abs(u-n*.5),abs(v-n*.5))<2;
      const amount=frontage?.17:edge<1?.64:edge<2?.49:.21;
      const a=region*.63+stage*.22+sin(x*.71+y*.43)*.87;
      const cx=u+.39*noise(),cy=v+.39*noise();
      glow(cx,cy,.34+next()*.38,next()<.61?1:3,.115*amount);
      // Low, irregular bedding planes. No rectangular paving or board bevel.
      const count=floor(next()*(wood?3:4));
      for(let k=0;k<count;k++){
        const dx=cx+noise()*.24,dy=cy+noise()*.23;
        if(wood)stem(dx,dy,.19+next()*.24,a+1.2*k,amount);
        else shard(dx,dy,.08+next()*(iron?.23:.16),a+.57*noise(),amount*(k===0?.93:.68));
      }
      for(let j=0;j<6;j++){
        const dx=cx+noise()*.42,dy=cy+noise()*.42;
        const w=1+floor(next()*.046*unit);
        const [sx,sy]=pt(dx,dy);
        g.globalAlpha=.76*amount;g.fillStyle=ink[0];g.fillRect(sx,sy+1,w+1,2);
        g.fillStyle=ink[j<7?3:j<10?4:6];g.fillRect(sx,sy,w,1+floor(w/2));
      }
    }
    // A second pass keeps the existing seeded veins and props in place.
    const veins=seed;
    g.lineCap='butt';
    for(let k=0;k<n*n;k++){
      const x=next()*n,y=next()*n,d=min(x,n-x,y,n-y);
      if(d<1&&min(abs(x-n*.5),abs(y-n*.5))<2.1)continue;
      outcrop(x,y,region*.63+stage*.22+.29*noise()+.74*sin(x*.71+y*.43),
        (.56+.44*next())*(d>2?.24:.51));
    }
    g.lineCap='round';
    seed=veins;
    for(let corner=0;corner<4;corner++){
      const x=corner===1||corner===2?n:0,y=corner>=2?n:0;
      const direction=Math.atan2(n/2-y,n/2-x);
      for(const arm of [-1,1]){
        if(arm===1&&next()<(coast?.6:wood?.32:.24))continue;
        const a=direction+arm*(.06+.44*next());
        const length=(.47+.41*next())*(wood?1.16:coast?.84:1);
        const ux=x+(x?-1:1)*(arm<0?.07:next()*.77);
        const uy=y+(y?-1:1)*(arm>0?.07:next()*.77);
        seam(ux,uy,a,floor(n*length),coast?.136:iron?.093:wood?.115:.128,false);
      }
      for(let j=0;j<6;j++){
        const dx=x+(x?-1:1)*(.11+next()*1.25),dy=y+(y?-1:1)*(.13+next()*1.14);
        if(wood)stem(dx,dy,.27+.25*next(),direction+noise()*.91,1);
        else shard(dx,dy,.12+.23*next(),direction+noise(),.86);
      }
    }
    // Along exposed sides, leave a broken, raking lip of gravel and grass.
    for(let side=0;side<4;side++)for(let j=0;j<n*5;j++){
      const s=(j+next())/5;
      if(abs(s-n*.5)<2.2||next()<.28)continue;
      const w=.04+.15*next();
      const x=side===0?w:side===1?n-w:s,y=side===2?w:side===3?n-w:s;
      if(wood)stem(x,y,.27+next()*.23,side*1.39+noise(),.82);
      else shard(x,y,.08+.16*next(),(side<2?PI/2:0)+noise()*.25,.72);
    }
    // Raking shadows at the shoulders, sun-flecks and narrow mineral glints.
    // Match the day in each district, keeping the four landing approaches bare.
    for(let corner=0;corner<4;corner++){
      const sx=corner&1?1:-1,sy=corner&2?1:-1;
      const root=[sx>0?0:n,sy>0?0:n];
      const local=(x,y)=>pt(root[0]+x*sx,root[1]+y*sy);
      for(let j=0;j<13;j++){
        const u=next()*2.66,v=next()*.64;
        const bank=(a,b)=>j%2?local(a,b):local(b,a);
        const reach=1.1-.28*u+next()*.27;
        const q=[bank(u-.42,v-.72),bank(u+.26,v-.55),bank(u+.32,v+reach*.21),
          bank(u+.04,v+reach*.77),bank(u-.21,v+reach),bank(u-.41,v+reach*.23)];
        facet(q,0,.09+next()*.105);
        if(wood||coast){
          for(let m=0;m<6;m++){
            const x=u+noise()*.38,y=v+.72*next();
            const w=.05+.11*next();
            const a=bank(x,y),b=bank(x+w,y-.034),c=bank(x+w*1.27,y+w*.31);
            facet([a,b,c,bank(x+.03,y+w*.34)],3,.32+next()*.43);
            cut([b,c],4,.62,.021);
          }
        }else if(core){
          const line=[bank(u-.28,v-.21),bank(u-.09,v+.12),bank(u+.08,v+.21),bank(u+.19,v+.58)];
          cut(line,5,.29,.11);cut(line,5,.72,.039);cut(line.slice(0,3),6,.95,.021);
        }
      }
    }
    return {stone,sheet,mask,stage,n,unit,holes:[],token:[]};
  }

  function clearActors(cache,e){
    const {mask:g,stone,unit,n}=cache;
    const s=e.state||{},holes=cache.holes,token=cache.token;
    const a=(e.rotation||0)*PI/2,x=cos(a)-sin(a),y=cos(a)+sin(a);
    let j=0,dirty=false;
    const write=k=>{if(token[j]!==k)dirty=true;holes[j++]=k};
    function hole(u,v,r,h){
      if(!Number.isFinite(u)||!Number.isFinite(v))return;
      write(round((u+.5-x*h)*unit));write(round((v+.5-y*h)*unit));write(round(r*unit));
    }
    for(const p of s.mines||[]){
      hole(p[0],p[1],.59,.14);
      if(s.mineFaces)hole(p[0],p[1],.51,.46);
    }
    for(const row of s.mineFaces||[])for(const p of row)hole(p.x,p.y,.68,.02);
    for(const p of s.obstacles||[]){
      hole(p[0],p[1],.60,.15);
      if(s.mineFaces)hole(p[0],p[1],.41,.37);
    }
    function cover(list,elite){
      if(!list)return;
      for(const u of list){
        if(u.hidden||(elite?u.live===false:u.hp<=0))continue;
        const p=typeof CombatArt!=='undefined'&&CombatArt.position?CombatArt.position(u,e.time):u;
        hole(p.x,p.y,elite?.74:.82,elite?.32:.21);
        // Include the actual animated head and the width of a platoon, even
        // on elevated ground and while turning or striking.
        const body=globalThis.CoriumThree?.unitHud?.(u)?.body;
        if(body&&e.scale>0){
          const center=e.plane(p.x,p.y),w=(body.right-body.left)/(84*e.scale);
          const r=min(1.03,max(elite?.56:.65,w+.26));
          const tx=(body.left+body.right-2*center.x)/(168*e.scale);
          const h=min(1,max(0,(center.y-body.top)/(46*e.scale)-.21));
          hole(p.x+tx*y,p.y-tx*x,r,h);
          if(h>.48)hole(p.x+tx*y,p.y-tx*x,r,h*.53);
        }
      }
    }
    cover(s.captains,true);cover(s.troops,false);
    if(!dirty&&j===token.length&&cache.ready)return;
    holes.length=j;cache.holes=token;cache.token=holes;cache.ready=true;
    g.globalCompositeOperation='copy';
    g.drawImage(stone,0,0);
    if(!j)return;
    g.globalCompositeOperation='destination-out';
    if(!cache.brush){
      const dot=cache.brush=buffer(96),brush=dot.getContext('2d');
      const fade=brush.createRadialGradient(48,48,0,48,48,48);
      fade.addColorStop(0,'#000');fade.addColorStop(.58,'#000');fade.addColorStop(1,'#0000');
      brush.fillStyle=fade;brush.fillRect(0,0,96,96);
    }
    for(let i=0;i<j;i+=3){
      const r=holes[i+2];g.drawImage(cache.brush,holes[i]-r,holes[i+1]-r,r*2,r*2);
    }
  }

  function surface(stage,n=10){
    if(!Number.isInteger(stage)||stage<1||stage>20)return;
    const unit=globalThis.CORIUM_VIEW?.quality==='low'?56:112;
    if(!atlas||atlas.stage!==stage||atlas.n!==n||atlas.unit!==unit)atlas=relief(stage,n,unit);
    return atlas?.stone;
  }
  function draw(g,e,style){
    if(!g||!e?.plane||e.preview||!e.stage)return;
    const n=e.boardSize||10;
    if(!surface(e.stage,n))return;
    clearActors(atlas,e);
    const p=e.plane(-.5,-.5),a=e.plane(.5,-.5),b=e.plane(-.5,.5);
    g.save();
    try{
      g.transform(a.x-p.x,a.y-p.y,b.x-p.x,b.y-p.y,p.x,p.y);
      g.globalAlpha*=style?.mode==='targeting'?.27:style?.mode==='action'?.34:.41;
      g.imageSmoothingEnabled=true;
      g.drawImage(atlas.sheet,0,0,n,n);
    }finally{g.restore()}
  }
  return Object.freeze({draw,surface});
})();
