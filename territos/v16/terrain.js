const TerrainArt = (() => {
  const root='./territos/v16/';
  const load=name=>{const image=new Image();image.src=root+name;return image};
  const currents=load('../v17/terrain/current.webp'), outcrops=load('outcrops.png');
  const boulders=load('../v17/terrain/ferric-rocks.png');
  const litMinerals=load('../v17/terrain/minerals.png');
  const region=stage=>sectorFor(stage).terrain;
  const themes={
    quay:{ground:'#114463',cliff:['#657772','#465c5b','#34494e'],rim:'#baaa88',lamp:'#92ece3'},
    quarry:{ground:'#493a31',cliff:['#a17659','#795545','#503b39'],rim:'#bc9373',lamp:'#fec791'},
    grove:{ground:'#273d36',cliff:['#72816b','#53634d','#394a3c'],rim:'#a9a77e',lamp:'#c0e59c'},
    core:{ground:'#302c3d',cliff:['#737187','#57546c','#3d3b4f'],rim:'#ada4b7',lamp:'#e4b5ff'}
  };
  function themeFor(id){
    const theme=themes[id];
    if(!theme.deck){
      theme.deck=load('../v17/terrain/'+(id==='quay'?'island-ground':id+'-deck')+'.webp');
      if(id!=='quay')theme.surround=load('../v17/terrain/regions/'+id+'-horizon.webp');
    }
    return theme;
  }

  const bases=new Map();
  let cachedDistrict;
  const ready=image=>image.complete && image.naturalWidth>0;
  function polygon(g,points,color) {
    g.beginPath();for(const [i,p] of points.entries()){if(i)g.lineTo(p.x,p.y);else g.moveTo(p.x,p.y)}
    g.closePath();g.fillStyle=color;g.fill();
  }
  // Sea animation has eight source frames. Composite the tiled water and its lighting once
  // at viewport scale, then cross-fade two frames. Total backing area stays below 12 MiB.
  let backdrop;
  function ocean(g,w,h,time,stage=1) {
    const id=region(stage),theme=themeFor(id),source=theme.surround||currents;
    if(!ready(source)){g.fillStyle=theme.ground;g.fillRect(0,0,w,h);return}
    if(!backdrop||backdrop.w!==w||backdrop.h!==h||backdrop.id!==id)backdrop={w,h,id,frames:[]};
    const frames=backdrop.frames,sea=!theme.surround;
    function layer(index){
      if(frames[index])return frames[index];
      const density=Math.min(1,Math.sqrt(3*1024*1024/((sea?8:1)*w*h)));
      const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.floor(w*density));canvas.height=Math.max(1,Math.floor(h*density));
      const brush=canvas.getContext('2d',{alpha:false});
      brush.scale(canvas.width/w,canvas.height/h);
      brush.fillStyle=theme.ground;brush.fillRect(0,0,w,h);
      if(sea){
        const fw=832,fh=496,fit=Math.max(w/1220,h/800,.54),sw=Math.ceil(fw*fit),sh=Math.ceil(fh*fit);
        for(let y=-Math.floor(sh*.22);y<h;y+=sh)for(let x=-Math.floor(sw*.17);x<w;x+=sw){
          brush.drawImage(source,index%4*fw,Math.floor(index/4)*fh,fw,fh,x,y,sw,sh);
        }
      }else{
        const fit=Math.max(w/source.naturalWidth,h/source.naturalHeight),sw=source.naturalWidth*fit,sh=source.naturalHeight*fit;
        brush.drawImage(source,(w-sw)/2,(h-sh)/2,sw,sh);
      }
      const shade=sea?brush.createRadialGradient(w*.55,h*.42,h*.15,w*.55,h*.42,w*.70):brush.createRadialGradient(w*.56,h*.43,h*.13,w*.56,h*.45,w*.77);
      if(sea){shade.addColorStop(0,'rgba(7,69,90,.03)');shade.addColorStop(.68,'rgba(7,30,52,.09)');shade.addColorStop(1,'rgba(4,16,33,.39)')}
      else{shade.addColorStop(0,'rgba(11,21,26,0)');shade.addColorStop(1,'rgba(7,17,26,.64)')}
      brush.fillStyle=shade;brush.fillRect(0,0,w,h);
      frames[index]=canvas;return canvas;
    }
    const phase=sea?time*3.2:0,index=Math.floor(phase)%8;
    g.drawImage(layer(index),0,0,w,h);
    if(sea){
      g.save();g.globalAlpha=phase%1;g.drawImage(layer((index+1)%8),0,0,w,h);g.restore();
    }
  }
  function paint(g,pt,id,stage,orbit=false,pass='all'){
    const theme=themeFor(id);
    function face(x,y,w,h,z,color) {
      polygon(g,[[x,y],[x+w,y],[x+w,y+h],[x,y+h]].map(([a,b])=>pt(a,b,z)),color);
    }
    function block(x,y,w,h,z,depth,top,left,right) {
      const vertices=[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
      for(let i=0;i<4;i++){
        const a=pt(...vertices[i],z),b=pt(...vertices[(i+1)%4],z);
        if(a.x<=b.x)continue;
        polygon(g,[a,b,{x:b.x,y:b.y+depth},{x:a.x,y:a.y+depth}],b.y>a.y?left:right);
      }
      face(x,y,w,h,z,top);
    }
    // Foundation shadow extends into the water; the quay has exposed piles and side panels.
    const corners=[[-.5,-.5],[7.5,-.5],[7.5,7.5],[-.5,7.5]];
    if(pass!=='props'){
      if(id==='quay'){
        CoastalIsland.draw(g,pt,theme.deck,orbit,pass==='deck'?'land':'all',()=>DistrictArt.surface(g,pt,stage));
      }else{
        if(pass!=='deck'){
          const hull=corners.map(([x,y])=>pt(x,y,-20));
          g.save();g.shadowColor='#052237ba';g.shadowBlur=10;g.shadowOffsetX=8;g.shadowOffsetY=9;polygon(g,hull,'#164753');g.restore();
          // Foundation sits clear of the surface. Footings sit lower than the fenders.
          block(-.5,-.5,8,8,-1,25,theme.rim,theme.cliff[1],theme.cliff[2]);
          for(let i=0;i<4;i++){
            const a=corners[i],b=corners[(i+1)%4],pa=pt(...a),pb=pt(...b);
            if(pa.x<=pb.x)continue;
            const side=(t,z,dx=0)=>({x:pa.x+(pb.x-pa.x)*t+dx,y:pa.y+(pb.y-pa.y)*t+z});
            for(let j=0;j<52;j++){
              const t=j/52,k=(j+1)/52,rough=2+2*Math.sin(j*2.7+i);
              polygon(g,[side(t,12),side(k,12),side(k,24+rough),side(t,25+rough)],theme.cliff[(j+i)%3]);
              polygon(g,[side(t,23+rough),side(k,20+rough),side(k,25+rough),side(t,27+rough)],theme.cliff[2]);
            }
            if(id==='core')for(let j=1;j<16;j+=2) {
              const t=j/16,k=t+.012;
              polygon(g,[side(t,2,-1),side(k,2,1),side(k,20,1),side(t,21,-1)],'#2e4449');
              polygon(g,[side(t,8,-1),side(k,8,1),side(k,11,1),side(t,11,-1)],'#8c9488');
            }
          }
          for(let i=0;i<4;i++){
            const a=corners[i],b=corners[(i+1)%4],pa=pt(...a),pb=pt(...b);
            if(pa.x<=pb.x)continue;
            for(let j=0;j<32;j++){
              const t=j/32, e=(j+.95)/32, v={x:pa.x+(pb.x-pa.x)*t,y:pa.y+(pb.y-pa.y)*t},end={x:pa.x+(pb.x-pa.x)*e,y:pa.y+(pb.y-pa.y)*e};
              const hue=theme.cliff[(j%4===3)?0:j%3];
              polygon(g,[{x:v.x,y:v.y+2},{x:end.x,y:end.y+2},{x:end.x,y:end.y+12},{x:v.x,y:v.y+12}],hue);
              g.fillStyle='#333f3d';g.fillRect(v.x,v.y+5,2,3);
            }
          }
        }
        if(pass==='foundation'){DistrictArt.borders(g,pt,stage,pass);return}
        const p=pt(-.5,-.5),u=pt(7.5,-.5),v=pt(-.5,7.5);
        g.save();g.transform((u.x-p.x)/640,(u.y-p.y)/640,(v.x-p.x)/640,(v.y-p.y)/640,p.x,p.y);
        if(!DistrictArt.ground(stage).naturalWidth&&ready(theme.deck))g.drawImage(theme.deck,0,0,640,640);
        g.restore();DistrictArt.surface(g,pt,stage);
      }
      for(let edge=0;edge<4;edge++) {
        function xy(t,d){return [[t,7.5+d],[7.5+d,7-t],[7-t,-.5-d],[-.5-d,t]][edge]}
        function strip(a,b,d,e,z,color){polygon(g,[xy(a,d),xy(b,d),xy(b,e),xy(a,e)].map(([x,y])=>pt(x,y,z)),color)}
        if(id==='quay'){
          // Twin timber fingers project out of the natural shoreline at each mooring.
          for(const post of [2.45,4.62]){
            strip(post-.18,post+.27,-.38,1.00,-6,'#554b3d');
            for(const d of [.38,.90]){
              const [x,y]=xy(post+.23,d);block(x-.035,y-.035,.07,.07,1.2,23,'#ad9b73','#665b49','#4b5249');
            }
            strip(post-.22,post+.30,-.40,1.02,0,'#574b39');
            for(let k=0;k<19;k++){
              const d=-.39+k*.072;
              strip(post-.22,post+.30,d,d+.061,1.2,['#948464','#b09a73','#a18e69','#82765d'][k%4]);
              strip(post-.17,post-.14,d+.02,d+.035,1.6,'#544d3e');
            }
            for(const delta of [-.17,.23]){
              const [x,y]=xy(post+delta,.92);block(x-.035,y-.035,.07,.07,4,5,'#c6b68b','#726b58','#504f44');
            }
          }
          continue;
        }
        strip(1.43,5.57,0,.48,-5,'#172e38');strip(1.43,5.57,.015,.48,.2,'#92a59d');
        strip(1.46,5.54,.035,.455,1.2,'#2a434a');
        for(let bay=0;bay<4;bay++){
          const n=1.5+bay;
          strip(n+.018,n+.985,.056,.428,1.3,bay%2?'#344d52':'#3c5356');
          strip(n+.05,n+.96,.36,.375,1.6,'#718580');
          strip(n+.08,n+.92,.095,.105,1.7,'#91a09a');
          for(let k=0;k<9;k++){
            const m=n+.08+k*.098;strip(m,m+.033,.315,.34,1.9,'#c1b99a');
            strip(m,m+.027,.135,.161,1.9,'#789096');
          }
          strip(n+.19,n+.25,.18,.29,1.6,'#273e45');strip(n+.75,n+.81,.18,.29,1.6,'#273e45');
        }
        for(const k of [1.46,5.38]){
          const [x,y]=xy(k,.25);block(x-.05,y-.05,.10,.10,5,5,'#c3bfa2','#65716b','#37494c');
        }
      }
      DistrictArt.borders(g,pt,stage,pass);
    }
    if(pass==='deck')return;
    // Pier hardware sits outside the eight-by-eight movement grid.
    function line(a,b,c,w=1){
      g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke();
    }
    function crane(x,y,dir) {
      block(x-.13,y-.13,.26,.26,2,5,'#88938a','#63736f','#415154');
      block(x-.09,y-.09,.18,.18,6,5,'#c9ad71','#857954','#5a5949');
      const a=pt(x,y,6),b=pt(x-.04*dir,y,27),end=pt(x+.46*dir,y,31);
      line(a,b,'#293b40',4.8);line(a,b,'#d1ac6e',2.4);
      line(b,end,'#334249',2.9);line({x:b.x,y:b.y-1},{x:end.x,y:end.y-1},'#dbb680',1.8);
      line(a,end,'#66726b',.9);
      line({x:b.x+dir*.4,y:b.y-8},end,'#3b4b4d',.85);
      line(b,{x:b.x+dir*.4,y:b.y-8},'#a69d82',1.3);
      line(end,{x:end.x,y:end.y+10},'#39474a',.9);
      line({x:end.x,y:end.y+9},{x:end.x-dir*2,y:end.y+11},'#c2b28f',1.6);
    }
    const equipment=[
      {x:.19,y:-.45,dir:1}, {x:7.48,y:6.74,dir:-1}
    ];
    for(const {x,y,dir} of equipment) {
      if(id==='quay'||id==='quarry')crane(x,y,dir);
      else {
        block(x-.1,y-.12,.2,.24,3,5,theme.cliff[0],theme.cliff[1],theme.cliff[2]);
        const from=pt(x,y,3),to=pt(x+.05*dir,y,19);
        line(from,to,theme.cliff[2],3);line(from,to,theme.lamp,1);
      }
    }
    if(id==='quay'){
      function crate(x,y,dx,dy,z,h,metal) {
        const [light,wall,shadow,rail]=metal;
        block(x,y,dx,dy,z+h,h,light,wall,shadow);
        for(let offset=.045;offset<dx-.02;offset+=.055) {
          const t=(offset/dx);
          const v=pt(x+offset,y+dy,z+h);
          const w=pt(x+offset,y+dy,z+1);
          const f=pt(x+offset,y,z+h);
          line(v,w,t<.5?shadow:wall,1.2);
          line(f,v,rail,.8);
        }
        for(const a of [.045,dx-.065]){
          block(x+a,y-.008,.016,dy+.018,z+h+.45,.6,rail,rail,shadow);
        }
        const corners=[[x,y],[x+dx,y],[x+dx,y+dy],[x,y+dy]];
        for(let j=0;j<4;j++){
          const a=corners[j],b=corners[(j+1)%4],pa=pt(...a,z+h),pb=pt(...b,z+h);
          if(pa.x<=pb.x)continue;
          const edge=(t,d)=>({x:pa.x+(pb.x-pa.x)*t,y:pa.y+(pb.y-pa.y)*t+d});
          line(edge(0,.4),edge(1,.4),rail,.87);line(edge(0,h-.8),edge(1,h-.8),shadow,.95);
          for(let k=1;k<8;k++){
            const t=k/8;
            line(edge(t,1.4),edge(t,h-1.3),shadow,.78);
            line(edge(t+.024,1.7),edge(t+.024,h-1.5),rail,.58);
          }
          line(edge(.68,h*.48),edge(.82,h*.48),'#cbc4aa',1.3);
        }
        const top=pt(x+.055,y+.035,z+h+.6),corner=pt(x+.055,y+dy-.035,z+h+.6);
        line(top,corner,'#bcb69e',.68);
      }
      const rust=['#b47755','#9a6047','#62493d','#c49368'];
      const slate=['#718b91','#506d74','#364951','#94a19a'];
      const khaki=['#a39976','#817957','#545b4d','#bbb294'];
      const bays=[
        {x:-.32,y:.16,dx:.53,dy:1.19,turn:true,color:slate},
        {x:5.93,y:-.50,dx:1.26,dy:.52,turn:false,color:khaki},
        {x:7.10,y:6.03,dx:.57,dy:1.23,turn:true,color:rust}
      ];
      bays.sort((a,b)=>pt(a.x,a.y).y-pt(b.x,b.y).y);
      for(const bay of bays){
        const {x,y,dx,dy,turn,color}=bay;
        block(x,y,dx,dy,1.5,3,'#827f69','#69685a','#555a53');
        const cx=x+.06,cy=y+.08, cw=turn?.39:.59,cd=turn?.60:.34;
        const shadow=pt(cx,cy,0);
        const far=pt(cx+cw,cy+cd,0);
        g.fillStyle='#23373865';g.beginPath();g.ellipse((shadow.x+far.x)/2+3,(shadow.y+far.y)/2+2,16,6,0,0,Math.PI*2);g.fill();
        crate(cx,cy,cw,cd,1.1,8.3,color);
        if(turn){
          crate(cx,cy+.66,.38,.34,1.1,4.5,khaki);
          crate(cx+.07,cy+.07,.26,.31,9.6,3.8,rust);
        }else{
          crate(cx+.66,cy,.40,.33,1.1,6.4,slate);
        }
        const p=pt(cx,cy+.11,6),q=pt(cx,cy+.23,6);
        line(p,q,'#e5d5a6',1.55);
      }
      // Survey umbilicals are flat markings and never cover a unit's center.
      for(const [x,y,sign] of [[-.33,.30,1],[7.33,6.90,-1]]){
        const verts=[[0,0],[.08,.17],[.04,.28],[.1,.38],[.18,.43],[.2,.53],[.11,.62]].map(([a,b])=>pt(x+sign*a,y+sign*b,.6));
        for(let i=1;i<verts.length;i++)line(verts[i-1],verts[i],'#263b3de6',2.3);
        for(let i=2;i<verts.length;i++)line(verts[i-1],verts[i],'#ac9670',.8);
      }
      // Hydrographic spar buoys stand below deck height, beyond the mooring bays.
      for(const [x,y] of [[-.98,6.8],[7.92,.7],[-.64,-.9]]){
        const at=pt(x,y,-22),sz=3.2;
        g.strokeStyle='#89bbc18c';g.lineWidth=.85;g.beginPath();g.ellipse(at.x+1,at.y+2,6,2.3,0,.3,5.6);g.stroke();
        polygon(g,[{x:at.x-sz,y:at.y},{x:at.x,y:at.y-4},{x:at.x+sz,y:at.y},{x:at.x,y:at.y+1.6}],'#ba8353');
        line({x:at.x,y:at.y-1},{x:at.x,y:at.y-9},'#696e64',1.5);
        g.fillStyle='#f8e0a5';g.fillRect(at.x-1,at.y-10,2,1.4);
      }
    }
  }
  function bake(rotation,id,stage){
    const c=document.createElement('canvas'),width=id==='quay'?1020:854,height=id==='quay'?650:530,raster=1.6;
    c.width=Math.ceil(width*raster);c.height=Math.ceil(height*raster);
    const g=c.getContext('2d');g.scale(raster,raster);
    const pt=(x,y,z=0)=>{const p=TerritosWorld.anglePoint(x,y,rotation);return {x:width/2+p.x,y:height/2+p.y-z}};
    paint(g,pt,id,stage);return c;
  }
  // The sand bed and the surveyed walking surface are two separate horizontal
  // materials. Vertical shore facets, lights, cranes and cargo still project in 3D.
  const surfaces=new Map();
  function plane(g,pt,id,stage,layer,z){
    const size=960,span=12,key=stage+'|'+layer,loaded=4*Number(ready(themes[id].deck))+DistrictArt.stamp(stage);
    let item=surfaces.get(key);
    if(!item||item.loaded!==loaded){
      const image=document.createElement('canvas');image.width=image.height=size;
      const brush=image.getContext('2d'),pixel=(x,y)=>({x:(x+2.5)*size/span,y:(y+2.5)*size/span});
      if(layer==='bed')CoastalIsland.draw(brush,pixel,themes[id].deck,false,'bed');
      else paint(brush,pixel,id,stage,false,'deck');
      item={image,loaded};surfaces.set(key,item);
    }
    const a=pt(-2.5,-2.5,z),b=pt(9.5,-2.5,z),c=pt(-2.5,9.5,z);
    g.save();g.transform((b.x-a.x)/size,(b.y-a.y)/size,(c.x-a.x)/size,(c.y-a.y)/size,a.x,a.y);
    g.drawImage(item.image,0,0);g.restore();
  }
  function base(g,env) {
    const {point,scale,rotation=0}=env;
    const id=region(env.stage),key=((Math.round(rotation)%4)+4)%4;
    const stage=env.stage;themeFor(id);
    if(cachedDistrict!==stage){bases.clear();surfaces.clear();cachedDistrict=stage}
    if(Math.abs(rotation-Math.round(rotation))>1e-6){
      const mid=point(3.5,3.5);g.save();g.translate(mid.x,mid.y);g.scale(scale,scale);
      const rad=rotation*Math.PI/2,co=Math.cos(rad),si=Math.sin(rad);
      const ax=(co+si)*42,bx=(si-co)*42,ay=(co-si)*23,by=(co+si)*23;
      const pt=(x,y,z=0)=>({x:ax*(x-3.5)+bx*(y-3.5),y:ay*(x-3.5)+by*(y-3.5)-z});
      if(id==='quay'){
        plane(g,pt,id,stage,'bed',-21);
        CoastalIsland.draw(g,pt,themes[id].deck,true,'wall');
      }else paint(g,pt,id,stage,true,'foundation');
      plane(g,pt,id,stage,'deck',0);
      paint(g,pt,id,stage,true,'props');
      g.restore();return;
    }
    const loaded=4*Number(ready(themes[id].deck))+DistrictArt.stamp(stage);
    if(!bases.has(key)||bases.get(key).loaded!==loaded)bases.set(key,{canvas:bake(rotation,id,stage),loaded});
    const c=bases.get(key).canvas, center=point(3.5,3.5);
    g.save();g.imageSmoothingEnabled=true;g.drawImage(c,center.x-c.width/3.2*scale,center.y-c.height/3.2*scale,c.width/1.6*scale,c.height/1.6*scale);g.restore();
  }
  // Crown pixels of the three 156×144 mineral atlas frames, relative to the tile anchor.
  const mineralTips=[[-8,-49],[8,-49],[-4,-58]];
  const mineralFrame=(x,y)=>(x*17+y*13)%3;
  const mineralScale=env=>env.scale*(env.stage===SEASON_COUNT?1.35:1.13);
  function mineCrown(env,x,y) {
    const crown=DistrictArt.crown(env,x,y);if(crown)return crown;
    const p=env.point(x,y),size=mineralScale(env),[dx,dy]=mineralTips[mineralFrame(x,y)];
    return {x:p.x+dx*size,y:p.y+dy*size};
  }
  function prop(g,env,x,y,kind,time,resonant=false,rock=null) {
    if(DistrictArt.prop(g,env,x,y,kind,time,resonant,rock))return;
    if(!ready(outcrops))return;
    const p=env.point(x,y),s=env.scale, seed=(x*17+y*13+env.stage*3);
    const mine=kind==='mine',id=region(env.stage);
    const index=mine?mineralFrame(x,y):id==='grove'?3+seed%3:id==='quarry'||id==='core'?6+seed%2:(seed%4<2?3+seed%3:6+seed%2);
    if(!mine&&id==='quarry'&&ready(boulders)){
      const size=s*.96;
      g.save();g.imageSmoothingEnabled=false;
      g.drawImage(boulders,seed%3*156,0,156,144,p.x-75*size,p.y-107*size,156*size,144*size);
      g.restore();return;
    }
    if(!mine&&id==='quay'){
      const h=(seed%3===0?22:15)*s;
      const corners=[[-.38,-.28],[.38,-.28],[.38,.28],[-.38,.28]].map(([dx,dy])=>env.point(x+dx,y+dy));
      const top=corners.map(q=>({x:q.x,y:q.y-h}));
      g.save();
      const colors=seed%2?['#42575a','#2c3e43','#778786']:['#8b6145','#674838','#b08661'];
      for(let i=0;i<4;i++){
        const j=(i+1)%4,a=corners[i],b=corners[j];
        if(b.x>=a.x)continue;
        polygon(g,[a,b,top[j],top[i]],colors[i%2]);
        g.strokeStyle='#202e3488';g.lineWidth=1.3*s;
        for(let k=1;k<8;k++){const f=k/8,px=a.x+(b.x-a.x)*f,py=a.y+(b.y-a.y)*f;g.beginPath();g.moveTo(px,py-s);g.lineTo(px,py-h+s);g.stroke()}
      }
      polygon(g,top,colors[2]);
      g.strokeStyle='#dfc1a199';g.lineWidth=s;
      for(const i of [0,1,2,3]){const a=top[i],b=top[(i+1)%4];g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke()}
      g.restore();return;
    }
    if(mine){
      g.save();g.translate(p.x,p.y);g.scale(s,s*.50);
      const glow=g.createRadialGradient(0,0,1,0,0,45);
      glow.addColorStop(0,'rgba(255,175,255,.84)');glow.addColorStop(.40,'rgba(225,79,250,.50)');glow.addColorStop(1,'rgba(174,62,224,0)');
      g.globalAlpha=.82+.16*Math.sin(time*1.7+seed);g.fillStyle=glow;g.fillRect(-45,-45,90,90);g.restore();
    }
    if(resonant){
      g.save();g.translate(p.x,p.y);g.scale(s,s*.54);
      for(let k=0;k<2;k++){
        const wave=(time*.48+k*.5)%1;
        g.lineWidth=1.8;g.strokeStyle='rgba(169,255,214,'+(.16+.61*(1-wave))+')';
        g.beginPath();g.arc(0,0,24+wave*14,0,Math.PI*2);g.stroke();
      }
      g.restore();
    }
    if(mine){
      // The survey cage labels the deposit and leaves the neighboring path clear.
      const diamond=[[-.38,0],[0,-.38],[.38,0],[0,.38]].map(([a,b])=>env.point(x+a-b,y+a+b));
      g.strokeStyle='#aa8797';g.lineWidth=1.1*s;
      for(let i=0;i<4;i++) {
        const q=diamond[i],next=diamond[(i+1)%4];
        g.beginPath();g.moveTo(q.x,q.y-1.5*s);g.lineTo(q.x+(next.x-q.x)*.19,q.y+(next.y-q.y)*.19-1.5*s);g.stroke();
        g.fillStyle='#dcb9ff';g.fillRect(q.x-s,q.y-2*s,2*s,1.7*s);
      }
    }
    const size=mine?mineralScale(env):s*.96;
    g.save();g.imageSmoothingEnabled=false;
    g.drawImage(mine && ready(litMinerals) ? litMinerals : outcrops,index%4*156,Math.floor(index/4)*144,156,144,p.x-75*size,p.y-107*size,156*size,144*size);
    if(mine){
      for(let k=0;k<4;k++){
        const phase=(time*.26+k/4+seed*.17)%1;
        g.globalAlpha=Math.sin(Math.PI*phase)*.76;g.fillStyle='#ffddff';
        g.fillRect(p.x+(Math.sin(seed+k*23+phase*2)*13)*s,p.y-(18+phase*34)*s,1.8*s,1.8*s);
      }
    }
    if(resonant){
      g.globalAlpha=1;g.textAlign='center';g.textBaseline='bottom';
      g.font='bold '+Math.max(10,11*s)+'px system-ui';g.lineJoin='round';
      g.strokeStyle='#153a35';g.lineWidth=Math.max(2,3*s);g.fillStyle='#c6ffde';
      const label='×'+env.state.environment.rules.multiplier;
      const stream=(time*.8)%1;
      g.strokeStyle='#bcffdf';g.beginPath();g.moveTo(p.x-7*s,p.y-(8+stream*17)*s);g.lineTo(p.x-2*s,p.y-(14+stream*17)*s);g.stroke();
      g.strokeStyle='#153a35';g.strokeText(label,p.x+18*s,p.y-42*s);g.fillText(label,p.x+18*s,p.y-42*s);
    }
    g.restore();
  }
  return Object.freeze({ocean,base,prop,mineCrown,ambient:DistrictArt.ambient});
})();
