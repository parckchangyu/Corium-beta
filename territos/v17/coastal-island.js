// All rings share world-space vertices. Height is measured in native projection pixels.
const Landform = (() => {
  const sides=4, divisions=16, count=sides*divisions;
  const styles={
    quay:{depth:56,flare:.36,ground:'#d79b6a',rock:'#6f5660',floor:'#063845',mist:'#7fc1bd'},
    quarry:{depth:152,flare:.84,ground:'#b95e45',rock:'#843c39',floor:'#392934',mist:'#794c50'},
    grove:{depth:124,flare:.75,ground:'#58623a',rock:'#5e4938',floor:'#173e3b',mist:'#43654e'},
    core:{depth:170,flare:.80,ground:'#53415f',rock:'#45304f',floor:'#201c36',mist:'#554066'}
  };
  let cached;
  function mesh(stage){
    if(cached?.stage===stage)return cached;
    const id=sectorFor(stage).terrain,style=styles[id];
    // The tactical board is a flat plane; retain raw relief data for legacy picking but
    // align the visible plateau with the exact active unit and tile projection.
    const topLift=TerrainRelief.forStage(stage).max/2,span=style.depth+topLift;
    const rings=[[],[],[],[]];
    for(let i=0;i<count;i++){
      const side=Math.floor(i/divisions),t=i%divisions/divisions,v=8*t-4;
      const [x,y]=[[v,-4],[4,v],[-v,4],[-4,-v]][side];
      const a=i*2*Math.PI/count,seed=stage*.93;
      const wave=Math.sin(7*a+seed)*.5+Math.cos(11*a-seed)*.31+Math.sin(19*a+seed)*.19;
      const shore=.10+(.5+.5*wave)*(.15+.49*Math.sin(t*2*Math.PI)**2);
      const ridge=.56+.23*Math.cos(5*a-seed)+.18*Math.sin(9*a+seed);
      const shift=[shore,shore+.05+.15*ridge,shore+.09+style.flare*ridge*.53,shore+.16+style.flare*(.54+ridge)];
      const z=[topLift,topLift-span*(.18+.09*ridge),topLift-span*(.56+.09*wave),-style.depth];
      shift.forEach((d,j)=>rings[j].push({x:3.5+x*(1+d/4),y:3.5+y*(1+d/4),z:z[j]}));
    }
    cached={stage,id,style,rings,topLift};return cached;
  }
  function path(g,points){
    g.beginPath();g.moveTo(points[0].x,points[0].y);
    for(let i=1;i<points.length;i++)g.lineTo(points[i].x,points[i].y);
    g.closePath();
  }
  function fill(g,points,color){path(g,points);g.fillStyle=color;g.fill()}
  function stroke(g,a,b,color,width){
    g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.lineWidth=width;g.strokeStyle=color;g.stroke();
  }
  function project(pt,v){return pt(v.x,v.y,v.z)}
  let sandbar;
  function shallows(g,e){
    const {rings,style}=mesh(e.stage);
    if(sandbar?.stage!==e.stage){
      const image=document.createElement('canvas');image.width=image.height=384;
      const brush=image.getContext('2d'),shore=rings[3];
      // Distinct shallow-water bands rather than a soft photographic gradient.
      for(const n of [28,21,14,7]){
        const points=shore.map((v,i)=>{
          const d=n*.006*(.70+.28*Math.sin(i*.69)+.13*Math.cos(i*.31));
          return {x:(v.x+(v.x-3.5)*d+3)*384/13,y:(v.y+(v.y-3.5)*d+3)*384/13};
        });
        fill(brush,points,'rgba(74,173,175,.10)');
      }
      sandbar={stage:e.stage,image};
    }
    const a=e.point(-3,-3),b=e.point(10,-3),c=e.point(-3,10);
    g.save();g.imageSmoothingEnabled=false;g.transform((b.x-a.x)/384,(b.y-a.y)/384,(c.x-a.x)/384,(c.y-a.y)/384,a.x,a.y+style.depth*e.scale);
    g.drawImage(sandbar.image,0,0);g.restore();
  }
  function foam(g,e,time){
    const {rings}=mesh(e.stage);
    for(let i=0;i<count;i+=2){
      const j=(i+1)%count,a=rings[3][i],b=rings[3][j];
      const phase=(time*.36+i*.387)%1;
      const p=e.point(a.x+(a.x-3.5)*.035*phase,a.y+(a.y-3.5)*.035*phase);
      const q=e.point(b.x+(b.x-3.5)*.035*phase,b.y+(b.y-3.5)*.035*phase);
      p.y-=a.z*e.scale;q.y-=b.z*e.scale;
      stroke(g,p,q,'rgba(85,185,191,'+(.20+.35*Math.sin(phase*Math.PI))+')',Math.max(1,2*e.scale));
      if(i%4!==0)stroke(g,p,q,'rgba(211,250,240,'+(.20+.45*Math.sin(phase*Math.PI))+')',Math.max(.7,e.scale));
    }
  }
  // Clip in texture space once per stage. The two pre-masked triangles can then
  // follow an oblique, tapered quad without a separate canvas clip per draw call.
  const cuts=[0,64,169,256];
  let tiles;
  function faceTextures(land,wall){
    if(!wall)return null;
    if(tiles?.land===land&&tiles.wall===wall)return tiles.images;
    const images=[0,1].map(()=>{
      const canvas=document.createElement('canvas');canvas.width=count*32;canvas.height=256;return canvas;
    });
    const {rings,style,id}=land;
    for(let half=0;half<2;half++){
      const ctx=images[half].getContext('2d');
      for(let i=0;i<count;i++){
        const v=rings[0][i],u=rings[0][(i+1)%count],dx=u.x-v.x,dy=u.y-v.y;
        const shade=.05+.22*(.5+.5*(dx-dy)/(Math.hypot(dx,dy)*Math.SQRT2));
        for(let k=0;k<3;k++){
          const x=i*32,y=cuts[k],h=cuts[k+1]-y;
          ctx.save();ctx.beginPath();
          if(half){ctx.moveTo(x+32,y+h);ctx.lineTo(x-.7,y+h);ctx.lineTo(x+32,y-1)}
          else{ctx.moveTo(x,y);ctx.lineTo(x+32,y);ctx.lineTo(x,y+h)}
          ctx.closePath();ctx.clip();
          ctx.drawImage(wall,(i%divisions)*32,y,32,h,x,y,32,h);
          ctx.fillStyle='rgba(30,23,27,'+shade+')';ctx.fillRect(x,y,32,h);
          if(k>0){ctx.globalAlpha=.045*k;ctx.fillStyle=id==='quay'?'#a897a2':style.mist;ctx.fillRect(x,y,32,h)}
          ctx.restore();
        }
      }
    }
    tiles={land,wall,images};return images;
  }
  function patch(g,images,i,k,a,b,c,d){
    const y=cuts[k],h=cuts[k+1]-y;
    for(let half=0;half<2;half++){
      const dx=half?d.x-c.x:b.x-a.x,dy=half?d.y-c.y:b.y-a.y;
      const ex=half?d.x-b.x:c.x-a.x,ey=half?d.y-b.y:c.y-a.y;
      g.save();g.imageSmoothingEnabled=false;g.transform(dx/32,dy/32,ex/h,ey/h,half?b.x+c.x-d.x:a.x,half?b.y+c.y-d.y:a.y);
      g.drawImage(images[half],i*32,y,32,h,0,0,32,h);g.restore();
    }
  }
  function faces(g,pt,land,wall){
    const {rings,style,id}=land,tiers=rings.map(row=>row.map(v=>project(pt,v)));
    const textures=faceTextures(land,wall);
    // Inner top ring runs clockwise on the projected ground plane. A segment
    // running right to left exposes its outward face in this camera.
    for(let k=2;k>=0;k--){
      const outer=tiers[k+1],inner=tiers[k];
      for(let i=0;i<count;i++){
        const j=(i+1)%count,a=inner[i],b=inner[j],c=outer[i],d=outer[j];
        if(b.x>a.x&&d.x>c.x)continue;
        const shape=[a,b,d,c];
        fill(g,shape,style.rock);
        if(textures)patch(g,textures,i,k,a,b,c,d);
      }
    }
    return tiers[0];
  }
  function docks(g,pt,id,atlas,topLift){
    const timber=id==='quay'||id==='grove';
    for(let side=0;side<4;side++){
      const point=(t,d,z=0)=>{
        const [x,y]=[[t,7.5+d],[7.5+d,7-t],[7-t,-.5-d],[-.5-d,t]][side];
        const rampLift=topLift*Math.max(0,Math.min(1,(.83-d)/(.83-.26)));
        return pt(x,y,z+rampLift);
      };
      for(const [l,r,near,far] of [[1.53,5.47,-.02,.26],[3.18,3.82,.20,.83]]){
        const a=point(l,near),b=point(r,near),c=point(l,far),d=point(r,far);
        const base=timber?'#55452f':'#43434c';
        fill(g,[c,d,point(r,far,-3.5),point(l,far,-3.5)],base);
        fill(g,[b,d,point(r,far,-3.5),point(r,near,-3.5)],base);
        fill(g,[a,b,d,c],timber?'#978462':'#79777b');
        if(atlas){
          // The texture has a consistent world scale on the long landing and short ramp.
          const sw=Math.min(512,Math.round((r-l)*122)),sh=Math.min(128,Math.round((far-near)*135));
          g.save();g.imageSmoothingEnabled=false;
          g.transform((b.x-a.x)/sw,(b.y-a.y)/sw,(c.x-a.x)/sh,(c.y-a.y)/sh,a.x,a.y);
          g.drawImage(atlas,side*6,256,Math.min(512-side*6,sw),sh,0,0,sw,sh);g.restore();
        }
        stroke(g,c,d,timber?'#ba9c76':'#a2a6a6',.8);
      }
      for(const t of [1.58,5.42])stroke(g,point(t,.20,-5),point(t,.20,4),timber?'#60523d':'#555a5c',2.2);
    }
  }
  // Keep every upright silhouette off the playable tile centers and outside carrier lanes.
  const rimAccents=[[.22,-.43],[1.18,-.49],[6.63,-.46],[7.46,.72],[7.52,6.55],
    [6.65,7.49],[1.03,7.48],[-.48,6.66],[-.47,1.10],[-.42,.28]];
  function dressing(g,pt,stage,atlas){
    if(!atlas)return;
    const items=rimAccents.map(([x,y],i)=>{
      const u=(i+stage)%4,shift=((i*17+stage*7)%9-4)*.022;
      return {p:pt(x+shift,y-shift),u,size:(u<2?12:23)+(stage+i)%7};
    }).sort((a,b)=>a.p.y-b.p.y);
    g.save();g.imageSmoothingEnabled=false;
    for(const {p,u,size} of items){
      g.drawImage(atlas,128*u,384,128,128,p.x-size/2,p.y-size*125/128,size,size);
    }
    g.restore();
  }
  function draw(g,pt,stage,kit,density=1,layer='all'){
    const land=mesh(stage),wall=kit.edge.naturalWidth?kit.edge:null;
    const rim=layer==='surface'||layer==='dress'?land.rings[0].map(v=>project(pt,v)):faces(g,pt,land,wall);
    if(layer==='cliffs')return;
    if(layer!=='dress'){
    g.save();path(g,rim);g.clip();g.fillStyle=land.style.ground;g.fill();
    // One authored, undistorted world-space surface at the tactical plane.
    DistrictArt.surface(g,(x,y)=>pt(x,y,land.topLift),stage);
    g.restore();
    }
    if(layer==='surface')return;
    const surface=(x,y)=>pt(x,y,land.topLift);
    // Tactical grid is drawn in world.js on the exact selection plane, not baked here.
    if(land.id!=='quay')docks(g,pt,land.id,wall,land.topLift);
    dressing(g,surface,stage,wall);
  }
  function orbitView(stage,kit,heading,makeCanvas){
    const a=heading*Math.PI/2,co=Math.cos(a),sn=Math.sin(a);
    const project=(x,y,z=0)=>{const u=x-3.5,v=y-3.5;
      return {x:42*(u*(co+sn)+v*(sn-co)),y:23*(u*(co-sn)+v*(co+sn))-z}};
    const land=mesh(stage),coords=land.rings.flat().map(v=>project(v.x,v.y,v.z));
    const x=Math.floor(Math.min(...coords.map(p=>p.x)))-36,y=Math.floor(Math.min(...coords.map(p=>p.y)))-55;
    const w=Math.ceil(Math.max(...coords.map(p=>p.x))-x)+36,h=Math.ceil(Math.max(...coords.map(p=>p.y))-y)+29;
    return [['cliffs',(land.topLift-land.style.depth)*.5],['surface',land.topLift],['dress',land.topLift]].map(([layer,z])=>{
      const canvas=makeCanvas();canvas.width=w;canvas.height=h;
      const ctx=canvas.getContext('2d');ctx.translate(-x,-y);draw(ctx,project,stage,kit,1,layer);
      return {canvas,x,y,z};
    });
  }
  return {mesh,draw,shallows,foam,orbitView};
})();
