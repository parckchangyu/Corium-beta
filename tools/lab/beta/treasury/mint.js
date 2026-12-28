// Build-only material pass. All positions are in the 448px coordinate system
// of the four approved token backs. The three depth planes share one light.
;(()=>{
  const size=448,pi=Math.PI,tau=pi*2,clamp=x=>Math.min(1,Math.max(0,x));
  const surface=()=>{
    const c=document.createElement('canvas');c.width=c.height=size;
    return c.getContext('2d',{willReadFrequently:true});
  };
  const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
  const mix=(a,b,n)=>a.map((v,i)=>v+(b[i]-v)*n);
  const blend=(a,b,n)=>'#'+mix(rgb(a),rgb(b),n).map(v=>Math.round(v).toString(16).padStart(2,'0')).join('');
  const load=async src=>{
    const im=new Image();
    im.src='territos/v17/tokens/'+src+'.webp';await im.decode();return im;
  };
  const encode=c=>c.canvas.toDataURL('image/webp',.948).split(',')[1];
  const team={
    U:['union','#51d4ff','#124889',224,240,383],
    B:['black_comet','#ff773e','#891d1c',224,221,365],
    A:['astra','#86fba3','#036445',224,208,344],
    M:['monarch','#ffd468','#163e89',224,195,367]
  };
  const silver=['#0c1722','#384862','#708292','#c5d5de','#fffcf3'];
  const gold=['#250f0b','#774222','#db9241','#ffe199','#fffbe1'];
  const rose=['#230e16','#6d1e26','#dc4931','#ffad51','#fff5bb'];
  const moon=['#13122d','#423678','#959adc','#94f6ff','#fffdf5'];
  const violet=['#140e20','#58337e','#9353c5','#e9b4ff','#fff3f8'];
  function theme(f,r){
    const [name,light,dark,x,y,foot]=team[f];

    const azure=['#071830','#094a92','#1aaaea','#80eeff','#effdff'];
    const stones=[null,silver,azure,violet,gold,rose,moon];
    const core=stones[r],metal=[null,silver,azure,violet,gold,rose,moon][r];
    const inner=[null,'#293749','#0b5091','#502576','#79350d','#9d1c18','#31167a'][r];
    const beam=[null,'#e2e9ee','#58d6ff','#e0a8ff','#ffc551','#ff6523','#56f5f9'][r];
    return {r,f,name,x,y,foot,metal,core,inner,beam,light,dark};
  }
  function stops(gradient,colors){
    colors.forEach((c,i)=>gradient.addColorStop(i/(colors.length-1),c));return gradient;
  }
  function glow(c,x,y,r,color,alpha=1){
    c.save();c.globalAlpha=alpha;
    c.fillStyle=stops(c.createRadialGradient(x,y,0,x,y,r),[color,color+'55',color+'00']);
    c.fillRect(x-r,y-r,2*r,2*r);c.restore();
  }
  function shape(c,p,fill,edge,w=1){
    const path=typeof p==='string'?new Path2D(p):p;
    if(fill){c.fillStyle=fill;c.fill(path)}
    if(edge&&w){c.strokeStyle=edge;c.lineWidth=w;c.stroke(path)}
  }
  function arc(x,y,r,a=0,b=tau){
    const p=new Path2D();p.arc(x,y,r,a,b);return p;
  }
  function line(c,x,y,u,v,color,w=1){
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.strokeStyle=color;c.lineWidth=w;c.stroke();
  }
  function mirror(c,fn){
    for(const dir of [1,-1]){c.save();c.translate(224,0);c.scale(dir,1);fn(dir);c.restore()}
  }
  function alloy(c,p,x,y,w,h){
    return stops(c.createLinearGradient(x,y,x+w,y+h),[p[1],p[3],p[4],p[2],p[1],p[3],p[4],p[2],p[1],p[3]]);
  }
  function sparkle(c,x,y,s,tone){
    glow(c,x,y,s*1.8,tone,.64);c.save();c.translate(x,y);c.scale(s,s);
    shape(c,'M0 -1.65 Q.09 -.16 1 0 Q.09 .09 0 1.65 Q-.09 .09 -1 0 Q-.09 -.16 0 -1.65','#fffde9');
    c.restore();
  }
  function bevel(c,path,color,w,x=64,y=60,s=304){
    shape(c,path,null,'#130e1ddd',w+4);
    shape(c,path,null,alloy(c,color,x,y,s*.64,s),w);
    shape(c,path,null,color[4]+'81',1);
  }
  function gem(c,x,y,s,p,m,angle=0){
    c.save();c.translate(x,y);c.rotate(angle);c.scale(s,s);
    const mount='M0 -1.24 L1 0 0 1.24 -1 0Z';
    shape(c,mount,alloy(c,m,-1,-1,1.5,2),m[0],.13);
    shape(c,'M0 -1 L.79 0 0 1 -.79 0Z',p[1],m[0],.1);
    shape(c,'M0 -1 L-.79 0 -.26 -.12Z',p[4]);shape(c,'M0 -1 L.79 0 .26 -.12Z',p[2]);
    shape(c,'M0 -1 L.26 -.12 0 .48 -.26 -.12Z',p[3]);
    shape(c,'M0 .48 L.79 0 0 1 -.79 0Z',p[2]);shape(c,'M0 .48 L.79 0 0 1Z',p[3]);
    shape(c,'M0 -1 L-.26 -.12 .26 -.12Z','#ffffffa9');c.restore();
  }
  // Preserve the chain, knurling, veins, repoussé and worn edges of the dies.
  // Only the light response changes, so chased details survive at hand scale.
  function forged(back,t){
    const {f,r,metal,core}=t,c=surface();
    if(f!=='M'){c.translate(size,0);c.scale(-1,1)}
    c.drawImage(back,0,0,size,size);c.resetTransform();
    const a=c.getImageData(0,0,size,size),d=a.data;
    const lut=p=>Array.from({length:256},(_,i)=>{
      const v=i*3.999/255,k=Math.floor(v);return mix(rgb(p[k]),rgb(p[k+1]),v-k);
    });
    const mm=lut(metal),cc=lut(core);
    for(let i=0;i<d.length;i+=4){
      if(!d[i+3])continue;
      const x=i/4%size,y=Math.floor(i/4/size),v=(d[i]*.28+d[i+1]*.59+d[i+2]*.13);
      const shine=Math.sin((x*.65+y)*.033)*.085+.06*Math.cos((x*.32-y)*.048);
      const q=Math.round(255*clamp(v*(f==='A'?1.86:f==='B'?1.13:1.05)/255+shine*(v/145)+.015));
      const k=f==='A'?.39:f==='B'?.21:.11;
      for(let n=0;n<3;n++){
        const nf=mm[q][n]*(1-k)+cc[q][n]*k;
        const weight=r===1?.88:r===2?.65:r===3?.64:r===4?.87:.94;
        d[i+n]=nf*weight+d[i+n]*(1-weight);
      }
    }
    c.putImageData(a,0,0);return c.canvas;
  }
  // One die, two faces: the portrait and the reverse inscription occupy
  // the same recess. A closed contour keeps all enamel inside the metal.
  function contour(t){
    const {f,r}=t,span=136+8*r;
    if(f==='B')return arc(224,222,span+14);
    if(f==='A')return new Path2D('M224 24 C270 92 412 109 396 238 Q385 340 224 404 Q63 340 52 238 C36 109 178 92 224 24Z');
    if(f==='M')return new Path2D('M224 28 Q310 70 399 67 L387 232 Q377 335 224 414 Q71 335 61 232 L49 67 Q138 70 224 28Z');
    const x=224-span,z=224+span,k=32+2*r;
    return new Path2D('M'+(x+k)+' 54H'+(z-k)+'L'+z+' '+(54+k)+'V346L'+(z-46)+' 392H'+(x+46)+'L'+x+' 346V'+(54+k)+'Z');
  }

  function wing(base,t){
    const {metal:m,r,beam,inner,f}=t,die=contour(t);
    const cy=f==='A'?211:223;
    base.save();base.clip(die);
    base.fillStyle=stops(base.createLinearGradient(45,44,300,377),[m[0],inner,m[0],'#07101c']);
    base.fillRect(0,0,448,448);
    glow(base,194,155,191,beam,.57);
    // Guilloché engraving, cut on a radial lathe.
    base.save();base.translate(224,cy);
    const rays=32+8*r;
    for(let i=0;i<rays;i++){
      base.rotate(tau/rays);
      shape(base,'M0 0L-1 -200L7 -206Z',i%3?beam+'1a':beam+'32');
      if(r>=3)shape(base,'M0 -52Q49 -106 0 -198Q-49 -106 0 -52',null,m[3]+'55',.95);
    }
    for(let j=0;j<20;j++)shape(base,arc(0,0,69+j*4.4),null,m[4]+(j%5?'29':'96'),j%5?.6:1.5);
    base.restore();
    if(r>=4){
      const prism=stops(base.createLinearGradient(79,150,360,283),r===6?
        ['#53f9bd','#5f87ff','#fc84ff','#fee19d','#65fff9','#8053ee']:[m[0],m[2],m[4],m[1],beam]);
      base.globalCompositeOperation='screen';
      for(let j=-90;j<560;j+=9){
        base.globalAlpha=(j%4===0?.32:.11);
        line(base,j,0,j-225,448,prism,j%4===0?6:2);
      }
    }
    base.restore();
    if(r>=3){
      // Different engravings remain legible even on a monochrome display.
      base.save();base.translate(224,cy);
      if(r===3){
        for(let j=0;j<3;j++){base.rotate(pi/3);shape(base,'M0 -136L118 68H-118Z',null,'#fff6',2)}
      }else if(r===4){
        for(let j=0;j<36;j++){
          base.rotate(pi/18);line(base,0,-118,0,j%3?-132:-152,'#fff2c4a1',j%3?2:4);
        }
      }else if(r===5){
        for(let j=0;j<12;j++){
          base.rotate(pi/6);
          shape(base,'M-24 -133L14 -164L31 -125L7 -144Z','#ffb652ac','#fff2bf8a',1);
        }
      }else{
        for(let j=0;j<3;j++){
          base.rotate(pi/3);
          const orbit=new Path2D();orbit.ellipse(0,0,84,169,0,0,tau);
          shape(base,orbit,null,['#94fff5','#ffe0a5','#ffbefd'][j],2);
          sparkle(base,0,169,6,beam);sparkle(base,0,-169,6,beam);
        }
      }
      base.restore();
    }
  }

  function insignia(trim,t){
    const {r,f,metal:m,core:p,beam}=t,die=contour(t);
    const w=11+2*r;
    trim.lineJoin='round';
    bevel(trim,die,m,w);
    trim.save();trim.clip(die);
    shape(trim,die,null,m[0],w+9);
    shape(trim,die,null,alloy(trim,m,48,38,258,380),w+5);
    shape(trim,die,null,p[1],w-2);
    shape(trim,die,null,beam,w-7);
    shape(trim,die,null,m[0],w-10);
    trim.restore();
    // Faction-specific edge cuts. Past rare, three-dimensional blades
    // grow from the rim, with the left and right tips lit independently.
    const x=f==='B'?150+r*8:f==='M'?166:f==='A'?164:136+r*8;
    mirror(trim,dir=>{
      const material=alloy(trim,m,-14,80,190*dir,288);
      if(f==='U'){
        for(const y of [121,271]){
          trim.save();trim.translate(x,y);
          shape(trim,'M-9 -12L8 -3V57L-9 66Z',material,m[0],2);
          for(let k=0;k<4;k++)line(trim,-5,5+k*12,4,1+k*12,m[0],4);
          trim.restore();
        }
      }else if(f==='B'){
        trim.save();trim.translate(0,222);trim.rotate(-pi/2);
        for(let j=0;j<48;j++){
          trim.rotate(pi/48);line(trim,x-6,0,x+5,0,j%3?m[1]:m[4],j%3?2:4);
        }
        trim.restore();
      }else if(f==='M'){
        shape(trim,'M89 65L165 83L155 151L140 99Z',material,m[0],2);
        gem(trim,149,91,8,p,m);
      }else{
        for(let j=0;j<4;j++){
          trim.save();trim.translate(90+18*j,107+16*j);trim.rotate(-.82);
          shape(trim,'M0 -28Q-18 -3 0 24Q11 4 0 -28',material,m[0],1.5);
          trim.restore();
        }
      }
      if(r>=3){
        const n=r-2;
        for(let j=n-1;j>=0;j--){
          const start=135+31*j,end=start-(42+14*n)+11*j;
          const tip=Math.min(216,x+13+n*5-j*2);
          const root=x-23-j*4;
          const blade='M'+root+' '+(start+110)+'L'+(root+8)+' '+start+'L'+tip+' '+end+'L'+(tip-5)+' '+(start+28)+'Z';
          shape(trim,blade,material,m[0],3);
          shape(trim,'M'+(root+5)+' '+(start+80)+'L'+(root+14)+' '+(start+6)+'L'+(tip-4)+' '+(end+13)+'Z',p[1],m[4],1);
          line(trim,root+11,start+45,tip-6,end+21,beam,2);
        }
      }
      if(r>=2){
        const h=f==='A'?363:f==='B'?351+5*r:366;
        trim.save();trim.translate(0,h);
        shape(trim,'M0 23L72 0L139 -56L101 -3L44 29L0 36Z',material,m[0],3);
        shape(trim,'M17 23L77 2L123 -39L89 0Z',p[1],m[4],1);
        for(let j=0;j<r;j++)gem(trim,24+13*j,24-4*j-(j>3?(j-3)*3:0),5.6,p,m,.38);
        trim.restore();
      }
    });
    const y=f==='A'?383:f==='B'?371+r*5:386;
    gem(trim,224,y,12+1.8*r,p,m);
    if(r>=4){
      const top=Math.max(39,f==='B'?222-x:f==='A'?39:52);
      mirror(trim,()=>shape(trim,'M0 '+(top+14)+'l38 10 58 -27 -40 4 -18 -16 -21 12 -17 -21Z',
        alloy(trim,m,0,top-18,58,35),m[0],2));
      if(r>=5)mirror(trim,()=>{
        const x=r===6?117:94;
        trim.save();trim.translate(0,top);
        shape(trim,'M34 18L'+x+' -14L'+(x-22)+' 19L50 28Z',alloy(trim,m,50,-4,86,49),m[0],2);
        gem(trim,x-29,8,8,p,m);
        trim.restore();
      });
      gem(trim,224,top,16,p,m);
      sparkle(trim,224-x+4,171,9,m[4]);
      if(r===6)sparkle(trim,242,y-5,11,'#bffaff');
    }
  }
  function drum(back,t){
    const base=surface(),trim=surface();
    wing(base,t);
    base.save();base.clip(contour(t));base.globalAlpha=.34;
    base.globalCompositeOperation='soft-light';base.drawImage(forged(back,t),0,0);base.restore();
    insignia(trim,t);
    return [base,trim];
  }
  function cast(c,img,t){
    const {f,r,foot,core,metal,beam}=t;
    const pane=surface(),raised=r>=3;
    const widths={U:[0,256,264,302,318,335,339],B:[0,277,286,309,320,328,340],
      A:[0,247,271,305,335,342,356],M:[0,288,310,311,320,327,340]};
    const w=widths[f][r],y=(f==='A'?370:foot)-w+(raised?26:3);
    pane.imageSmoothingQuality='high';pane.drawImage(img,(448-w)/2,y,w,w);
    const pixels=pane.getImageData(0,0,size,size),d=pixels.data;
    const alloy=(r===2?core:metal).map(rgb),rim=rgb(beam),warm=rgb('#ffce89');
    const grade=[0,.35,.67,.87,.94,.94,.98][r];
    const lut=Array.from({length:256},(_,i)=>{
      const v=clamp(i/208)*3.999,k=Math.floor(v);return mix(alloy[k],alloy[k+1],v-k);
    });
    const raw=new Uint8ClampedArray(d);
    for(let i=0;i<d.length;i+=4){
      if(!d[i+3])continue;
      const x=i/4%size,v=Math.floor(i/4/size);
      const lum=Math.round(d[i]*.29+d[i+1]*.59+d[i+2]*.12);
      const edge=raw[i-4-4*size+3]||0;
      const lit=clamp(1-edge/255);
      const shade=clamp(1-(raw[i+3+size*8+8]||0)/255);
      const light=r>=3?clamp(.24+(x>224?.12:.02)+lum/720):.07;
      const glint=r===6?clamp((x+v*.62-253)/121):0;
      for(let k=0;k<3;k++){
        const native=(d[i+k]-lum)*1.15+lum*1.13;
        let value=native*grade+lut[lum][k]*(1-grade);
        if(raised)value+=.08*rim[k]*clamp(.86-lum/188)+glint*[14,-2,14][k];
        d[i+k]=value+((r>=4?warm:rim)[k]*lit+rim[k]*shade)*light;
      }
      if(f==='A'||f==='M')d[i+3]*=clamp((foot+(f==='A'?41:10)-v)/32);
    }
    pane.putImageData(pixels,0,0);
    c.save();c.clip(contour(t));
    if(raised){c.shadowBlur=11;c.shadowColor='#050512f0';c.shadowOffsetX=3;c.shadowOffsetY=6}
    c.drawImage(pane.canvas,0,0);c.restore();
  }
  const seen=new Set();
  globalThis.mintToken=async id=>{
    const f=id[0],files={},first=!seen.has(f);
    const img=await load('relief/'+id),back=first?await load(team[f][0]+'-back'):null;
    for(let r=1;r<=6;r++){
      const t=theme(f,r),hero=surface();
      if(first){
        const [base,trim]=drum(back,t);
        files[f+r+'-die.webp']=encode(base);files[f+r+'-trim.webp']=encode(trim);
      }
      cast(hero,img,t);
      files[id+'-'+r+'.webp']=encode(hero);
    }
    seen.add(f);return files;
  };
})();
