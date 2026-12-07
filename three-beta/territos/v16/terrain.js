const TerrainArt = (() => {
  const root='./territos/v16/';
  const load=name=>{const image=new Image();image.src=root+name;return image};
  const outcrops=load('outcrops.png'),boulders=load('../v17/terrain/ferric-rocks.png');
  const litMinerals=load('../v17/terrain/minerals.png');
  const region=stage=>sectorFor(stage).terrain;
  const ready=image=>image.complete&&image.naturalWidth>0;
  function polygon(g,points,color){
    g.beginPath();points.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y));
    g.closePath();g.fillStyle=color;g.fill();
  }
  const floorPatterns=new WeakMap();
  function ocean(g,w,h,time,stage,e){
    if(globalThis.CoriumCoastalMaster?.drawBackground(g,w,h,time,e))return;
    if(globalThis.CoriumPixi?.drawBackground(g,w,h,time,stage,e))return;
    const {style,id,rings}=Landform.mesh(stage),source=DistrictArt.kit(stage).floor;
    g.fillStyle=style.floor;g.fillRect(0,0,w,h);
    if(!ready(source))return;
    // Distant illustrated scenery is non-colliding. A single crop moves gently with
    // the camera, while the board and its authored cliff faces remain in world space.
    if(source.coriumScenic){
      const n=source.naturalWidth,m=source.naturalHeight,fit=Math.max(w/n,h/m)*1.12;
      const sw=w/fit,sh=h/fit,turn=(e.rotation||0)*Math.PI/2;
      const sx=(n-sw)*(.5+.34*Math.sin(turn)),sy=(m-sh)*(.5+.19*Math.cos(turn));
      g.save();g.imageSmoothingEnabled=false;
      g.drawImage(source,sx,sy,sw,sh,0,0,w,h);
      g.fillStyle=id==='quarry'?'rgba(38,25,39,.30)':id==='grove'?'rgba(11,32,38,.32)':'rgba(22,17,39,.29)';
      g.fillRect(0,0,w,h);g.restore();return;
    }
    if(!floorPatterns.has(source)){
      // Authored coastal water uses a continuous repeat without mirror seams.
      if(id==='quay')floorPatterns.set(source,g.createPattern(source,'repeat'));
      else {
      // Preserve the existing distant terrain fallback for the other sectors.
      const n=source.naturalWidth,tile=document.createElement('canvas');tile.width=tile.height=n*2;
      const ctx=tile.getContext('2d');
      for(let x=0;x<2;x++)for(let y=0;y<2;y++){
        ctx.setTransform(x?-1:1,0,0,y?-1:1,x*2*n,y*2*n);ctx.drawImage(source,0,0,n,n);
      }
      floorPatterns.set(source,g.createPattern(tile,'repeat'));
      }
    }
    const p=e.plane(-6,-6),b=e.plane(12,-6),c=e.plane(-6,12),n=source.naturalWidth;
    const ax=(b.x-p.x)/n,ay=(b.y-p.y)/n,bx=(c.x-p.x)/n,by=(c.y-p.y)/n;
    p.y+=style.depth*e.scale;
    const scroll=id==='quay'&&!e.reduced?time*6:0;
    g.save();g.imageSmoothingEnabled=false;
    g.beginPath();g.rect(0,0,w,h);
    g.transform(ax,ay,bx,by,p.x+scroll*ax,p.y+scroll*ay);
    g.fillStyle=floorPatterns.get(source);g.fill();g.restore();
    // Only this diffuse atmosphere is screen-space.
    g.fillStyle=id==='quay'?'rgba(16,61,75,.05)':id==='core'?'rgba(51,44,66,.27)':
        id==='grove'?'rgba(55,76,70,.27)':'rgba(95,67,57,.30)';g.fillRect(0,0,w,h);
    // Project the island's footprint onto the lower floor. The contact shade turns with the coast.
    const toe=rings[3].map(v=>e.plane(v.x,v.y));
    g.save();g.translate(0,style.depth*e.scale);
    for(const offset of [10,5,2]){
      g.beginPath();toe.forEach((p,i)=>{
        const x=p.x+offset*e.scale,y=p.y+offset*.7*e.scale;
        if(i)g.lineTo(x,y);else g.moveTo(x,y);
      });
      g.closePath();g.fillStyle='rgba(12,18,25,.12)';g.fill();
    }
    g.restore();
  }
  // Paint the exact 8×8 tactical picking plane independently of the rotating terrain cache.
  function grid(g,e){
    if(globalThis.CoriumCoastalMaster?.drawGrid(g,e))return;
    if(globalThis.CoriumPixi?.drawGrid(g,e))return;
    if(typeof e.gridPoint!=='function')return;
    const id=region(e.stage);g.save();g.lineWidth=Math.max(.65,.92*e.scale);
    g.strokeStyle=id==='quay'?'rgba(77,49,48,.43)':id==='quarry'?'rgba(65,27,32,.45)':id==='grove'?'rgba(21,32,26,.46)':'rgba(179,148,204,.24)';
    g.beginPath();for(let y=0;y<8;y++)for(let x=0;x<8;x++){
      for(const [a,b] of e.gridSegments(x,y)){g.moveTo(a.x,a.y);g.lineTo(b.x,b.y)}
    }g.stroke();g.restore();
  }
  let cachedStage,loadedStamp;
  const bases=new Map();
  // Warm upcoming 3D views outside the animation thread; never keep a whole orbit in RAM.
  const orbitViews=new Map(),jobs=new Set();
  let worker,workerScene,workerReady=false,serial=0;
  const keyOf=n=>(n%128+128)%128;
  function trimOrbit(limit){
    while(orbitViews.size>limit){
      const key=orbitViews.keys().next().value;
      for(const {canvas} of orbitViews.get(key))if(canvas.close)canvas.close();else canvas.width=canvas.height=1;
      orbitViews.delete(key);
    }
  }
  function prepareWorker(stage,kit){
    if(worker===false||workerScene===stage||typeof Worker==='undefined'||typeof OffscreenCanvas==='undefined'||typeof createImageBitmap==='undefined'||!DistrictArt.ready(stage))return;
    workerScene=stage;workerReady=false;jobs.clear();
    const token=++serial;
    if(!worker){
      try{worker=new Worker('./territos/v17/orbit-worker.js?v=1.203&art=5')}catch{worker=false;return}
      worker.onerror=()=>{worker?.terminate();worker=false;workerReady=false;jobs.clear()};
      worker.onmessage=({data})=>{
        if(data.token!==serial){for(const p of data.parts||[])p.canvas.close();return}
        if(data.ready){workerReady=true;return}
        jobs.delete(data.key);
        if(!data.parts)return;
        if(!orbitViews.has(data.key))orbitViews.set(data.key,data.parts);
        else for(const p of data.parts)p.canvas.close();
        trimOrbit(7);
      };
    }
    Promise.all([kit.edge,DistrictArt.ground(stage),DistrictArt.relief(stage)].map(im=>createImageBitmap(im))).then(images=>{
      if(token!==serial||!worker){images.forEach(im=>im.close());return}
      worker.postMessage({token,stage,region:kit.id,images},images);
    }).catch(()=>{if(token===serial)workerScene=null});
  }
  function requestViews(sample,dir){
    if(!workerReady||!worker)return;
    for(const offset of [0,1,2,3]){
      const key=keyOf(sample+dir*offset*2);
      if(jobs.size>=4||jobs.has(key)||orbitViews.has(key))continue;
      jobs.add(key);worker.postMessage({key,token:serial});
    }
  }
  function orbitBase(g,e,center,scale,stage,kit){
    const sample=Math.round(e.rotation*16)*2,key=keyOf(sample),dir=-Math.sign(e.state.voyages?.[0]?.delta||1);
    requestViews(sample,dir);
    let source=sample,parts=orbitViews.get(key);
    // Reproject the nearest warm layers while a fresh mesh is being baked.
    if(!parts&&workerReady)for(const gap of [1,-1,2,-2,3,-3,4,-4]){
      const near=orbitViews.get(keyOf(sample+gap));
      if(near){source=sample+gap;parts=near;break}
    }
    if(!parts){
      parts=Landform.orbitView(stage,kit,sample/32,()=>document.createElement('canvas'));
      orbitViews.set(key,parts);trimOrbit(7);
    }
    const residual=(e.rotation-source/32)*Math.PI/2,c=Math.cos(residual),s=Math.sin(residual);
    for(const part of parts){
      g.save();g.imageSmoothingEnabled=false;g.translate(center.x,center.y-part.z*scale);g.scale(scale,scale);
      g.transform(c,-s*23/42,s*42/23,c,0,0);g.drawImage(part.canvas,part.x,part.y+part.z);g.restore();
    }
  }
  function base(g,e){
    if(globalThis.CoriumCoastalMaster?.drawBase(g,e))return;
    if(globalThis.CoriumPixi?.drawBase(g,e))return;
    const {stage,rotation=0,scale}=e,center=e.plane(3.5,3.5),kit=DistrictArt.kit(stage);
    const stamp=DistrictArt.stamp(stage);
    if(cachedStage!==stage||loadedStamp!==stamp){
      for(const {canvas} of bases.values())canvas.width=canvas.height=1;
      trimOrbit(0);jobs.clear();workerReady=false;workerScene=null;++serial;
      bases.clear();cachedStage=stage;loadedStamp=stamp;
    }
    if(!e.surface)prepareWorker(stage,kit);
    const turn=Math.round(rotation),key=(turn%4+4)%4;
    if(Math.abs(rotation-turn)<=1e-6){requestViews(turn*32,-1);requestViews(turn*32,1)}
    const origin=TerritosWorld.anglePoint;
    if(Math.abs(rotation-turn)>1e-6){
      if(e.surface){
        // A flat-layer orbit approximation would detach the sloping surface
        // from actors. Only on the emergency path, draw this exact heading.
        g.save();g.translate(center.x,center.y);g.scale(scale,scale);
        Landform.draw(g,(x,y,z=0)=>{const p=origin(x,y,rotation);return {x:p.x,y:p.y-z}},stage,kit,1);
        g.restore();return;
      }
      orbitBase(g,e,center,scale,stage,kit);return;
    }
    if(!bases.has(key)){
      const points=Landform.mesh(stage).rings.flat().map(v=>{const p=origin(v.x,v.y,key);return {x:p.x,y:p.y-v.z}});
      const x=Math.floor(Math.min(...points.map(p=>p.x)))-48,y=Math.floor(Math.min(...points.map(p=>p.y)))-58;
      const width=Math.ceil(Math.max(...points.map(p=>p.x))-x)+48,height=Math.ceil(Math.max(...points.map(p=>p.y))-y)+32;
      const canvas=document.createElement('canvas'),density=1.5;
      canvas.width=Math.ceil(width*density);canvas.height=Math.ceil(height*density);
      const ctx=canvas.getContext('2d');ctx.scale(density,density);ctx.translate(-x,-y);
      Landform.draw(ctx,(a,b,z=0)=>{const p=origin(a,b,key);return {x:p.x,y:p.y-z}},stage,kit,density);
      bases.set(key,{canvas,x,y,width:canvas.width/density,height:canvas.height/density});
    }
    const bake=bases.get(key);
    g.save();g.imageSmoothingEnabled=false;
    g.drawImage(bake.canvas,center.x+bake.x*scale,center.y+bake.y*scale,bake.width*scale,bake.height*scale);g.restore();
  }
  // Crown pixels of the three 156×144 mineral atlas frames, relative to the tile anchor.
  const mineralTips=[[-8,-49],[8,-49],[-4,-58]];
  const mineralFrame=(x,y)=>(x*17+y*13)%3;
  const mineralScale=env=>env.scale*(env.stage===SEASON_COUNT?1.35:1.13);
  function mineCrown(env,x,y) {
    const master=globalThis.CoriumCoastalMaster?.crown(env,x,y);if(master)return master;
    const crown=DistrictArt.crown(env,x,y);if(crown)return crown;
    const p=env.point(x,y),size=mineralScale(env),[dx,dy]=mineralTips[mineralFrame(x,y)];
    return {x:p.x+dx*size,y:p.y+dy*size};
  }
  function prop(g,env,x,y,kind,time,resonant=false,rock=null) {
    if(globalThis.CoriumCoastalMaster?.drawProp(g,env,x,y,kind,time,resonant,rock))return;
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
  return Object.freeze({ocean,base,grid,prop,mineCrown,decorations:DistrictArt.decorations,ambient:DistrictArt.ambient});
})();
