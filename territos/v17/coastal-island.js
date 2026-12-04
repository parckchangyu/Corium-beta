// All rings share world-space vertices. Height is measured in native projection pixels.
const Landform = (() => {
  const sides=4, divisions=16, count=sides*divisions;
  const styles={
    quay:{depth:16,flare:.53,ground:'#a79970',rock:'#a19174',floor:'#22535a',mist:'#7ca99e'},
    quarry:{depth:152,flare:1.36,ground:'#916347',rock:'#814c3c',floor:'#51403c',mist:'#947668'},
    grove:{depth:124,flare:1.10,ground:'#646a42',rock:'#655b46',floor:'#344c44',mist:'#587269'},
    core:{depth:170,flare:1.32,ground:'#514b58',rock:'#504453',floor:'#393448',mist:'#62566c'}
  };
  let cached;
  function mesh(stage){
    if(cached?.stage===stage)return cached;
    const id=sectorFor(stage).terrain,style=styles[id];
    const rings=[[],[],[],[]];
    for(let i=0;i<count;i++){
      const side=Math.floor(i/divisions),t=i%divisions/divisions,v=8*t-4;
      const [x,y]=[[v,-4],[4,v],[-v,4],[-4,-v]][side];
      const a=i*2*Math.PI/count,seed=stage*.93;
      const wave=Math.sin(7*a+seed)*.5+Math.cos(11*a-seed)*.31+Math.sin(19*a+seed)*.19;
      const shore=.10+(.5+.5*wave)*(.15+.49*Math.sin(t*2*Math.PI)**2);
      const ridge=.56+.23*Math.cos(5*a-seed)+.18*Math.sin(9*a+seed);
      const shift=[shore,shore+.05+.15*ridge,shore+.09+style.flare*ridge*.53,shore+.16+style.flare*(.54+ridge)];
      const z=[0,-style.depth*(.18+.09*ridge),-style.depth*(.56+.09*wave),-style.depth];
      shift.forEach((d,j)=>rings[j].push({x:3.5+x*(1+d/4),y:3.5+y*(1+d/4),z:z[j]}));
    }
    cached={stage,id,style,rings};return cached;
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
      // Accumulating fine, translucent contours gives a soft water-depth gradient.
      for(let n=28;n>=1;n--){
        const points=shore.map((v,i)=>{
          const d=n*.006*(.70+.28*Math.sin(i*.69)+.13*Math.cos(i*.31));
          return {x:(v.x+(v.x-3.5)*d+3)*384/13,y:(v.y+(v.y-3.5)*d+3)*384/13};
        });
        fill(brush,points,'rgba(119,213,173,.017)');
      }
      sandbar={stage:e.stage,image};
    }
    const a=e.point(-3,-3),b=e.point(10,-3),c=e.point(-3,10);
    g.save();g.transform((b.x-a.x)/384,(b.y-a.y)/384,(c.x-a.x)/384,(c.y-a.y)/384,a.x,a.y+style.depth*e.scale);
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
      stroke(g,p,q,'rgba(224,239,218,'+(.08+.32*Math.sin(phase*Math.PI))+')',Math.max(.6,1.05*e.scale));
    }
  }
  // Clip in texture space once per stage. The two pre-masked triangles can then
  // follow an oblique, tapered quad without a separate canvas clip per draw call.
  const cuts=[0,64,169,256];
  let tiles;
  function faceTextures(land,wall){
    if(!wall)return null;
    if(tiles?.land===land)return tiles.images;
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
          if(k>0){ctx.globalAlpha=id==='quay'&&k===2?.76:.10*k;ctx.fillStyle=id==='quay'?'#d8c299':style.mist;ctx.fillRect(x,y,32,h)}
          ctx.restore();
        }
      }
    }
    tiles={land,images};return images;
  }
  function patch(g,images,i,k,a,b,c,d){
    const y=cuts[k],h=cuts[k+1]-y;
    for(let half=0;half<2;half++){
      const dx=half?d.x-c.x:b.x-a.x,dy=half?d.y-c.y:b.y-a.y;
      const ex=half?d.x-b.x:c.x-a.x,ey=half?d.y-b.y:c.y-a.y;
      g.save();g.transform(dx/32,dy/32,ex/h,ey/h,half?b.x+c.x-d.x:a.x,half?b.y+c.y-d.y:a.y);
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
  function docks(g,pt,id){
    const wood=id==='quay'||id==='grove',deck=wood?'#937a56':'#737471';
    for(let side=0;side<4;side++){
      const p=(t,d,z=0)=>{
        const [x,y]=[[t,7.5+d],[7.5+d,7-t],[7-t,-.5-d],[-.5-d,t]][side];
        return pt(x,y,z);
      };
      // One narrow landing spans the four base cells, with a short central gangway.
      const strips=[[1.53,5.47,-.02,.26],[3.18,3.82,.20,.83]];
      for(const [l,r,near,far] of strips){
        fill(g,[p(l,near),p(r,near),p(r,far),p(l,far)],deck);
        for(let x=l+.04;x<r;x+=wood?.16:.46)stroke(g,p(x,near),p(x,far),'#403a327c',1.05);
        stroke(g,p(l,far),p(r,far),'#bcad87',1.1);
      }
      for(const t of [1.58,5.42]){
        stroke(g,p(t,.20,-5),p(t,.20,4),wood?'#63553c':'#494f50',2.5);
        stroke(g,p(t,.20,4),p(t+.035,.20,4),'#d4c69a',1.7);
      }
    }
  }
  function dressing(g,pt,stage,id){
    // Local visual-only arithmetic gives fixed offsets outside each tile's foot area.
    for(let n=0;n<8;n++){
      const i=(n*17+stage*13)%64,x=i%8+.34,y=(i>>3)-.32;
      const a=pt(x,y),b=pt(x+.13,y),c=pt(x+.13,y+.09),d=pt(x,y+.09);
      if(id==='quay'&&n%3===0){
        const cap=[a,b,c,d].map(p=>({x:p.x,y:p.y-2.4}));
        fill(g,[a,b,c,d],'#554937');fill(g,[...cap],'#a48457');
        stroke(g,cap[1],cap[2],'#685537',1);
      }else if(id==='grove'){
        for(let f=0;f<3;f++)stroke(g,a,{x:a.x-2+f*1.6,y:a.y-2.9+f%2},'#839054',.9);
      }else stroke(g,a,b,id==='core'?'#897c90':'#90816b',1);
    }
  }
  function draw(g,pt,stage,kit){
    const land=mesh(stage),wall=kit.edge.naturalWidth?kit.edge:null;
    const rim=faces(g,pt,land,wall);
    g.save();path(g,rim);g.clip();g.fillStyle=land.style.ground;g.fill();
    DistrictArt.surface(g,pt,stage);
    g.restore();
    // Survey marks lie on the 64 legal cells, inside the natural silhouette.
    for(let i=0;i<=8;i++)for(let j=0;j<=8;j++){
      const x=i-.5,y=j-.5,p=pt(x,y);
      const dx=i===8?-.095:.095,dy=j===8?-.095:.095;
      stroke(g,p,pt(x+dx,y),'#e8ddc46b',.95);
      stroke(g,p,pt(x,y+dy),'#e8ddc46b',.95);
    }
    docks(g,pt,land.id);dressing(g,pt,stage,land.id);
  }
  return {mesh,draw,shallows,foam};
})();
