// Geometry is in the same world coordinates as the docks. Only the projected bake is cached.
const CoastalIsland = (() => {
  const TAU=Math.PI*2;
  const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
  function noise(n){const v=Math.sin(n*12.9898+78.233)*43758.5453;return v-Math.floor(v)}
  function coast(i) {
    const t=TAU*i/128,c=Math.cos(t),s=Math.sin(t),j=i%128;
    const base=4.03/Math.pow(Math.abs(c)**5+Math.abs(s)**5,.2);
    const rise=.35*Math.sin(3*t+.7)+.28*Math.sin(7*t-.8)+.14*Math.cos(13*t)+.13*(noise(j)-.5);
    const radius=Math.max(3.66/Math.max(Math.abs(c),Math.abs(s)),base+rise);
    const beach=Math.max(0,Math.sin(3*t+.8)+.35*Math.cos(5*t));
    return {at:(d)=>[3.5+c*(radius+d),3.5+s*(radius+d)],sand:.12+.52*beach,depth:18+6*Math.cos(t*4-.2)};
  }
  const rim=Array.from({length:128},(_,i)=>coast(i));
  function surf(g,e,time){
    const s=e.scale;
    g.save();g.lineCap='round';
    for(let i=0;i<128;i+=3){
      const a=rim[i],b=rim[(i+1)%128],phase=(time*.39+noise(i+6))%1;
      const drift=.10+.24*(1-phase),length=.44+.36*noise(i);
      const p=e.point(...a.at(.23+a.sand+drift)),q=e.point(...b.at(.23+b.sand+drift*.85));
      p.y+=(a.depth+1.2)*s;q.y+=(b.depth+1.2)*s;
      g.globalAlpha=Math.sin(Math.PI*phase)*(.27+.24*noise(i+12));
      g.strokeStyle='#d5eee1';g.lineWidth=Math.max(.7,s*(.8+.5*phase));
      g.beginPath();g.moveTo(p.x,p.y);g.quadraticCurveTo((p.x+q.x)*.5,(p.y+q.y)*.5+.8*s,p.x+(q.x-p.x)*length,p.y+(q.y-p.y)*length);g.stroke();
    }
    g.restore();
  }
  let cliffAtlas;
  function strata(){
    if(cliffAtlas)return cliffAtlas;
    const atlas=document.createElement('canvas');atlas.width=16*24;atlas.height=8*32;
    const g=atlas.getContext('2d'),bands=['#a89979','#877a62','#726b5a','#646457','#747263','#56625c'];
    for(let i=0;i<128;i++){
      const x=i%16*24,y=Math.floor(i/16)*32;
      g.save();g.translate(x,y);g.beginPath();g.rect(0,0,24,32);g.clip();
      g.fillStyle='#776f5d';g.fillRect(0,0,24,32);
      const h=(n,k)=>k===0?0:k===6?32:32*(k+.42*Math.sin(k*2+n*.37)+.34*(noise(n+19*k)-.5))/6;
      for(let k=0;k<6;k++){
        g.beginPath();g.moveTo(0,h(i,k));g.lineTo(24,h(i+1,k));g.lineTo(24,h(i+1,k+1));g.lineTo(0,h(i,k+1));g.closePath();
        g.fillStyle=bands[k];g.fill();g.fillStyle='rgba(38,50,47,'+.28*noise(i*27+k)+')';g.fill();
        const f=noise(i*71+k);g.strokeStyle='#494b4670';g.lineWidth=1;g.beginPath();
        g.moveTo(f*24,h(i,k));g.lineTo(f*24+1,h(i,k+1));g.stroke();
      }
      g.restore();
    }
    cliffAtlas=atlas;return atlas;
  }
  function facet(g,texture,i,a,b,d,w,h){
    g.save();g.transform((b.x-a.x)/w,(b.y-a.y)/w,(d.x-a.x)/h,(d.y-a.y)/h,a.x,a.y);
    g.drawImage(texture,(i%16)*w,Math.floor(i/16)*h,w,h,0,0,w+.15,h+.15);g.restore();
  }
  function draw(g,pt,texture,orbit=false,pass='all',deckOverlay){
    function path(points){g.beginPath();points.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y));g.closePath()}
    function fill(points,color){path(points);g.fillStyle=color;g.fill()}
    function line(a,b,color,width){
      g.lineWidth=width;g.strokeStyle=color;g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke();
    }
    const layer=(spread,z)=>rim.map((r,i)=>pt(...r.at(spread(r,i)),z(r,i)));
    const high=layer(()=>0,()=>0),toe=layer(r=>.10+r.sand*.35,r=>-r.depth);
    const sand=layer(r=>.23+r.sand,r=>-r.depth-1);
    if(pass==='all'||pass==='bed'){
      // Submerged ledges tint the animated water through translucent bands.
      for(let band=12;band>=0;band--){
        const width=.045+band*.045;
        fill(layer((r,i)=>.23+r.sand+width*(.70+noise(i+4)*.78),r=>-r.depth-2),'rgba(90,181,159,.051)');
      }
      fill(sand,'#c2aa7c');
      for(let i=0;i<128;i++){
        const j=(i+1)%128, r=rim[i];
        fill([toe[i],toe[j],sand[j],sand[i]],['#c4b087','#d3bf91','#c6af85','#d0b789'][Math.floor(noise(i+2)*4)]);
        const a=sand[i],b=sand[j];
        for(let surf=0;surf<8;surf++){
          const t=surf/8, wave=noise(i*17+surf)*1.7, near=mix(a,b,t),next=mix(a,b,t+.09);
          near.y+=wave;next.y+=wave*.7;
          if(noise(i*9+surf)>.2)line(near,next,'#dde5d0ac',.8+noise(i+surf)*.9);
        }
        for(let k=0;k<72;k++){
          const h=noise(i*19+k),v=noise(i*37+k);
          const p=mix(mix(toe[i],toe[j],h),mix(a,b,h),v);
          g.fillStyle=k%3?'#897d664b':'#eadab79e';g.fillRect(p.x,p.y,1+noise(i+k)*1.8,.85);
        }
        // An occasional isolated block in the shallows instead of a continuous perimeter wall.
        if(noise(i*4+9)>.77){
          const n=pt(...r.at(r.sand+.39+noise(i)*.18),-r.depth);
          const w=2+noise(i*3)*6,h=w*.48;
          fill([{x:n.x-w,y:n.y},{x:n.x-w*.6,y:n.y-h},{x:n.x+w*.3,y:n.y-h*1.4},{x:n.x+w,y:n.y},{x:n.x+w*.2,y:n.y+h*.58}],'#657573');
          line({x:n.x-w*.6,y:n.y-h},{x:n.x+w*.25,y:n.y-h*1.4},'#aaad8c',1.1);
        }
      }
    }
    if(pass==='bed')return;
    if(pass==='all'||pass==='wall'){
      // Directional bedding and small fractures break each exposed cliff face into rock strata.
      const bands=['#a89979','#877a62','#726b5a','#646457','#747263','#56625c'];
      for(let i=0;i<128;i++){
        const j=(i+1)%128,a=high[i],b=high[j],c=toe[i],d=toe[j];
        if(a.x<b.x)continue;
        fill([a,b,d,c],'#776f5d');
        if(orbit){facet(g,strata(),i,a,b,c,24,32);continue}
        for(let k=0;k<6;k++){
          const h=(n,band)=>band===0?0:band===6?1:(band+.42*Math.sin(band*2+n*.37)+.34*(noise(n+19*band)-.5))/6;
          const p=mix(a,c,h(i,k)),q=mix(b,d,h(j,k)),u=mix(b,d,h(j,k+1)),v=mix(a,c,h(i,k+1));
          fill([p,q,u,v],bands[k]);g.fillStyle='rgba(38,50,47,'+(.28*noise(i*27+k))+')';g.fill();
          if(k===1||k===4)line(p,mix(p,q,.4+noise(i+k)*.55),'#d1b88a7d',.95);
          const f=noise(i*71+k);line(mix(p,q,f),mix(v,u,Math.min(1,f+.10)),'#494b4670',.75);
        }
      }
    }
    if(pass==='wall')return;
    g.save();path(high);g.clip();g.fillStyle='#97885e';g.fill();
    if(texture.complete&&texture.naturalWidth){
      const a=pt(-2,-2),b=pt(9,-2),c=pt(-2,9);
      g.save();g.transform((b.x-a.x)/768,(b.y-a.y)/768,(c.x-a.x)/768,(c.y-a.y)/768,a.x,a.y);
      g.drawImage(texture,0,0,768,768);g.restore();
    }
    if(deckOverlay)deckOverlay();
    // Short survey marks let the ground read as one island while preserving tactical cell spacing.
    for(let x=-.5;x<8;x++)for(let y=-.5;y<8;y++){
      const p=pt(x,y);line(p,pt(x+.11,y),'#dfd6ab80',1);line(p,pt(x,y+.11),'#e1d6ab80',1);
    }
    const rail=[[2.75,7.55],[2.75,6.65],[2.92,6.1],[3.35,5.74],[3.83,5.36]];
    for(let i=1;i<rail.length;i++){
      const [x,y]=rail[i-1],[u,v]=rail[i],len=Math.hypot(u-x,v-y),nx=-(v-y)/len,ny=(u-x)/len;
      const at=(t,w)=>pt(x+(u-x)*t+nx*w,y+(v-y)*t+ny*w);
      for(let k=0;k<Math.ceil(len*6);k++)line(at(k/(len*6),-.15),at(k/(len*6),.15),'#584c3a',2.7);
      for(const w of [-.103,.103]){line(at(0,w),at(1,w),'#514c40',2);line(at(0,w),at(1,w),'#aa9b7c',.8)}
    }
    g.restore();
    for(let i=0;i<128;i++){
      const j=(i+1)%128;
      if(high[i].x>high[j].x&&noise(i*23)>.25)line(high[i],mix(high[i],high[j],.55),'#c6b593b0',1.5);
    }
  }
  return {draw,surf};
})();
