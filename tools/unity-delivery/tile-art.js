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
    g.lineJoin='bevel';g.lineCap='round';
    // Distinct ground by stage. Keep optical mass at the shoulders of
    // the board and let the inherited surface show through the centre.
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const u=x+.5,v=y+.5;
      const edge=min(u,v,n-u,n-v);
      const frontage=edge<1&&min(abs(u-n*.5),abs(v-n*.5))<2;
      const amount=frontage?.24:edge<1?.82:edge<2?.60:.34;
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
      for(let j=0;j<11;j++){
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
        (.56+.44*next())*(d>2?.48:.86));
    }
    g.lineCap='round';
    seed=veins;
    for(let corner=0;corner<4;corner++){
      const x=corner===1||corner===2?n:0,y=corner>=2?n:0;
      const direction=Math.atan2(n/2-y,n/2-x);
      for(const arm of [-1,1]){
        if(arm===1&&next()<(coast?.6:wood?.32:.24))continue;
        const a=direction+arm*(.06+.44*next());
        const length=(.64+.55*next())*(wood?1.16:coast?.84:1);
        const ux=x+(x?-1:1)*(arm<0?.07:next()*.77);
        const uy=y+(y?-1:1)*(arm>0?.07:next()*.77);
        seam(ux,uy,a,floor(n*length),coast?.156:iron?.091:wood?.135:.145,false);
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
    for(const p of s.mines||[])hole(p[0],p[1],.62,.12);
    for(const p of s.obstacles||[])hole(p[0],p[1],.66,.19);
    function cover(list,elite){
      if(!list)return;
      for(const u of list){
        if(u.hidden||(elite?u.live===false:u.hp<=0))continue;
        const p=typeof CombatArt!=='undefined'&&CombatArt.position?CombatArt.position(u,e.time):u;
        hole(p.x,p.y,elite?.79:.84,elite?.34:.26);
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
      fade.addColorStop(0,'#000');fade.addColorStop(.65,'#000');fade.addColorStop(1,'#0000');
      brush.fillStyle=fade;brush.fillRect(0,0,96,96);
    }
    for(let i=0;i<j;i+=3){
      const r=holes[i+2];g.drawImage(cache.brush,holes[i]-r,holes[i+1]-r,r*2,r*2);
    }
  }

  function draw(g,e,style){
    if(!g||!e?.plane||e.preview||!e.stage)return;
    const n=e.boardSize||10,stage=e.stage;
    const unit=globalThis.CORIUM_VIEW?.quality==='low'?56:112;
    if(!atlas||atlas.stage!==stage||atlas.n!==n||atlas.unit!==unit)atlas=relief(stage,n,unit);
    if(!atlas)return;
    clearActors(atlas,e);
    const p=e.plane(-.5,-.5),a=e.plane(.5,-.5),b=e.plane(-.5,.5);
    g.save();
    try{
      g.transform(a.x-p.x,a.y-p.y,b.x-p.x,b.y-p.y,p.x,p.y);
      g.globalAlpha*=style?.mode==='targeting'?.50:style?.mode==='action'?.76:.88;
      g.imageSmoothingEnabled=true;
      g.drawImage(atlas.sheet,0,0,n,n);
    }finally{g.restore()}
  }
  return Object.freeze({draw});
})();
