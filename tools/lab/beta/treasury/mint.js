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
    const clan=['#08141e',dark,blend(dark,light,.52),light,'#f6ffff'];
    const stones=[null,silver,clan,violet,clan,rose,moon];
    const core=stones[r],metal=[null,silver,clan,silver,gold,rose,moon][r];
    const inner=[null,'#293749',dark,'#502576','#79350d','#9d1c18','#31167a'][r];
    const beam=[null,'#e2e9ee',light,'#e0a8ff','#ffc551','#ff6523','#56f5f9'][r];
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
  const outlines={
    U:'M173 114H290L319 143V350L287 382H161L129 350V143L151 124Q166 138 182 122Z',
    B:arc(224,222,141),
    M:'M224 40Q284 74 381 82L369 221Q364 322 224 403Q84 322 79 221L67 82Q164 74 224 40Z',
    A:'M224 38Q259 85 303 120C401 201 372 307 222 354C130 329 55 254 117 148Q171 101 224 38Z'
  };
  function sky(c,t){
    const {f,x,y,r,inner,beam,metal,core}=t;
    if(r===1){c.save();c.globalCompositeOperation='source-atop';glow(c,x-60,y-70,138,beam,.21);c.restore();return}
    const boundary=typeof outlines[f]==='string'?new Path2D(outlines[f]):outlines[f];
    let seed=r*41+f.charCodeAt(0)*991;
    const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
    c.save();c.clip(boundary);
    const cy=y-30;
    const fill=c.createRadialGradient(x-24,cy-16,6,x,cy,179);
    c.fillStyle=stops(fill,[beam,inner,'#060e1d']);c.fillRect(0,0,size,size);
    if(r===6){
      for(const [dx,dy,d,col] of [[-72,-66,91,'#23d7e3'],[84,6,150,'#5359ea'],[-85,60,93,'#b02cc3']])glow(c,x+dx,cy+dy,d,col,.66);
      c.save();c.translate(x,cy);c.rotate(-.7);
      for(let i=0;i<9;i++){
        const yy=i*7-32;
        shape(c,'M-220 '+(yy+20)+'Q -100 '+(yy-50)+' 220 '+(yy+30),null,'#d3e9ff22',rand()*3);
      }
      c.restore();
    }else{
      const count=r===2?38:r===3?20:r===4?58:32;
      c.save();c.translate(x,cy);
      for(let i=0;i<count;i++){
        c.rotate(tau/count);
        shape(c,'M0 0L-3 -212H'+(r===4?6:14)+'Z',i%2===0?metal[3]+'30':'#050e2443');
        if(r===5)line(c,0,-62,1,-201,'#ffd69677',rand()*2.6);
      }
      c.restore();
    }
    if(r>=3){
      const radius=r===5?96:r===6?106:91;
      for(const delta of [0,5,18]){
        shape(c,arc(x,cy,radius+delta),null,(r>=4?metal:core)[3]+(delta?'8b':'df'),delta===5?3:1.5);
      }
      if(r===5)glow(c,x,cy,124,'#ffb623',.86);
      c.save();c.translate(x,cy);
      for(let i=0;i<60;i++){
        c.rotate(pi/30);line(c,0,-radius-8,0,-radius-(i%5?11:16),metal[3]+'ad',i%5?1:2.4);
      }
      c.restore();
    }
    for(let i=0;i<(r===6?230:60);i++){
      const px=x+rand()*326-163,py=cy+rand()*325-155;
      if(r>2&&i%16===0)sparkle(c,px,py,2+rand()*5,beam);
      else shape(c,arc(px,py,rand()*1.4),i%3?metal[4]+'a9':beam);
    }
    c.restore();
  }
  // A folded leaf, armour fin or compass point defined by root and tip.
  // The split along its spine gives both sides different specular planes.
  function quill(c,root,tip,width,m,accent,round=false){
    const [x,y]=root,dx=tip[0]-x,dy=tip[1]-y,L=Math.hypot(dx,dy);
    c.save();c.translate(x,y);c.rotate(Math.atan2(dy,dx));
    const upper=round?'M0 0 Q'+L*.28+' '+(-width*1.3)+' '+L+' 0':
      'M0 0 L'+L*.27+' '+(-width*.61)+' '+L*.84+' '+(-width*.34)+' '+L+' 0';
    const lower=round?' Q'+L*.46+' '+width*1.16+' 0 0Z':
      ' L'+L*.7+' '+width*.4+' '+L*.18+' '+width*.54+'Z';
    shape(c,upper+lower,stops(c.createLinearGradient(0,0,L,0),[m[0],m[2],m[1],m[3]]),m[0],4);
    shape(c,upper+'Z',stops(c.createLinearGradient(0,0,L,0),[m[1],m[3],m[4],m[2],m[4]]));
    shape(c,upper+lower,null,m[3],1.5);
    const a=L*.24,b=L*.75;
    shape(c,'M'+a+' 0L'+(a+width*.5)+' '+(-width*.28)+' '+b+' 0 '+(a+width*.33)+' '+width*.26+'Z',accent[1]);
    line(c,a+4,0,L*.85,0,accent[3],2);
    line(c,a+width*.46,-width*.14,L*.57,-1,accent[4],1);
    c.restore();
  }
  function wing(c,t){
    const {r,metal:m,core:p,f}=t;
    if(r<3)return;
    const count=r===3?1:r===4?3:r===5?3:5;
    const cool=r===6?gold:m;
    mirror(c,()=>{
      // Strata remain attached to the shoulder of each individual die.
      if(f==='U'){
        for(let i=count-1;i>=0;i--){
          const dx=r===3?151:r===4?199:r===5?203:215;
          quill(c,[96,247+i*17],[dx-i*11,(r===3?212:r===4?146:r===5?110:68)+i*48],57-i*4,i===count-1?cool:m,p);
        }
        if(r>=5){
          quill(c,[111,229],[150,r===6?49:90],25,cool,p);
          quill(c,[99,317],[158,302],19,m,p);
        }
      }else if(f==='B'){
        if(r>=4)for(let i=0;i<4;i++){
          if(r===4&&(i===1||i===2))continue;
          const a=pi*((r===4?.25:.16)+i*(r===4?.5:.68)/3),l=(r===4?211:r===5?220:225)-(i%2?6:0);
          quill(c,[Math.sin(a)*159,223-Math.cos(a)*159],[Math.sin(a)*l,223-Math.cos(a)*l],34,m,p);
        }
      }else if(f==='A'){
        for(let i=count-1;i>=0;i--){
          const end=r===3?[151,100]:[109+35*i-(i>2?21*(i-2):0), (r===4?59:24)+i*i*13+i*25];
          quill(c,[56+i*11,230+i*18],end,64-i*3,i===0?cool:m,p,true);
          if(r>=4)gem(c,end[0]-2,end[1]+5,6,p,cool);
        }
      }else{
        if(r>=4)quill(c,[151,252],[211,r===4?89:46],39,m,p);
        for(let i=0;i<count-1;i++){
          quill(c,[119-i*8,299+i*10],[207-i*6,161+i*42],39,i%2?cool:m,p);
        }
      }
    });
  }
  function crown(c,t){
    const {r,metal:m,core:p,f}=t;
    if(r<2)return;
    if(f==='B'){
      // Navigation dial set into the original knurled rim.
      c.save();c.translate(224,222);
      for(let i=0;i<72;i++){
        c.rotate(tau/72);
        const notch=i%6===5;
        line(c,0,-150,0,notch?-173:-158,m[0],notch?5:3);
        line(c,1,-150,1,notch?-173:-158,m[3],notch?3:1.5);
      }
      for(const radius of [147,172,182])bevel(c,arc(0,0,radius),m,radius===147?5:2,-122,-130,235);
      if(r>=3)for(let i=0;i<4;i++){
        c.rotate(pi/2);
        quill(c,[0,-145],[0,-210],43,m,p);
        gem(c,0,-167,r>=5?15:10,p,m);
      }
      c.restore();
      return;
    }
    if(f==='U'){
      bevel(c,'M117 165V133L156 94H294L332 132V167',m,r>=4?9:5);
      if(r>=3){
        for(const yy of [113,124,135])shape(c,'M192 '+(yy-15)+'l32 12 32 -12v7l-32 13 -32 -13Z',
          alloy(c,m,186,yy,75,8),m[0],1.5);
      }
      if(r>=4)mirror(c,()=>{
        quill(c,[78,111],[122,57],24,m,p);gem(c,84,102,8,p,m);
      });
      return;
    }
    if(f==='M'){
      bevel(c,'M51 70 Q153 55 224 19Q295 55 397 70',m,5);
      if(r>=3){
        mirror(c,()=>{
          const z=r===3?59:r===4?88:124;
          quill(c,[0,68],[z,26],30,m,p);
          if(r>=5)quill(c,[37,61],[80,12],21,gold,p);
        });
        gem(c,224,41,26,p,r===6?gold:m);
      }
    }else if(r>=3){
      mirror(c,()=>{
        quill(c,[57,108],[r>=5?94:83,r>=5?27:53],36,m,p,true);
        gem(c,73,66,9,p,m);
      });
      if(r>=4)sparkle(c,224,23,8,t.beam);
    }
  }
  function surround(c,t){
    const {f,r,metal:m,core:p,foot}=t;
    if(r===1){
      if(f==='A')mirror(c,()=>shape(c,'M1 359Q123 301 163 214Q128 313 1 359Z',m[3]));
      else bevel(c,outlines[f],m,3);
      return;
    }
    if(f==='A'){
      mirror(c,()=>{
        const stem='M0 356 Q150 313 169 207';
        bevel(c,stem,m,6,4,216,155);
        for(let i=0;i<4;i++){
          const a=.27*i;
          quill(c,[11+125*a,353-75*a-34*a*a],[60+125*a,357-92*a-78*a*a],18,m,p,true);
        }
      });
      return;
    }
    const lower={
      U:'M120 162V354L158 393H290L328 354V162',
      M:'M59 81L69 225Q78 342 224 417Q370 342 379 225L389 81',
      B:arc(224,222,142,-.21,pi+.21)
    };
    bevel(c,lower[f],m,r===2?5:10);
    if(r>=3&&f!=='B'){
      mirror(c,()=>{
        if(f==='U'){
          for(let i=0;i<3;i++){
            const y=269+i*19;
            shape(c,'M99 '+y+'l14 -8v10l-14 8Z',p[3],m[0],1.5);
          }
          quill(c,[65,383],[122,317],28,m,p);
        }else{
          for(let i=0;i<3;i++)gem(c,164-i*6,141+i*50,8,p,m);
          quill(c,[55,374],[154,288],31,m,p,true);
        }
      });
    }
  }
  function insignia(c,t){
    const {f,r,foot,metal:m,core:p,beam}=t;
    if(r<2)return;
    const y=foot+(f==='A'?3:f==='M'?5:f==='B'?8:0);
    const jewel=r===6?gold:m;
    if(r>=3)mirror(c,()=>{
      const n=Math.max(1,r-2);
      for(let i=0;i<n;i++){
        const x=19+i*21,v=i*8+i*i*2;
        if(f==='A')quill(c,[x-10,y-v+5],[x+32,y-v-41],25,m,p,true);
        else if(f==='M')quill(c,[x-10,y-v+3],[x+29,y-v-39],18,i%2?m:jewel,p,true);
        else if(f==='B')quill(c,[x-10,y-v+10],[x+31,y-v-30],19,m,p);
        else quill(c,[x-10,y-i*4+3],[x+21,y-i*5-27],21,m,p);
      }
      if(r>=4){
        const tip=f==='A'?171:f==='U'?128:f==='B'?121:126;
        const yy=f==='M'?y-91:f==='U'?y-37:y-75;
        const rail='M5 '+(y+18)+' Q'+(tip*.5)+' '+(y+9)+' '+tip+' '+yy;
        bevel(c,rail,jewel,4,0,y-90,140);
      }
    });
    if(r>=4)glow(c,224,y,48,beam,.48);
    if(r===6){
      c.save();c.translate(224,y);
      for(let i=0;i<8;i++){
        c.rotate(pi/4);
        quill(c,[0,-5],[0,i%2?-38:-26],15,jewel,p);
      }
      c.restore();
    }
    gem(c,224,y,r===2?11:r===3?15:r===6?21:23,p,jewel);
    if(r>=4)sparkle(c,217,y-8,8,'#fff4be');
  }
  function cast(c,img,t){
    const {f,r,foot,core,metal,beam}=t;
    const pane=surface(),raised=r>=3;
    const widths={U:[0,256,264,302,318,335,339],B:[0,277,286,309,320,328,340],
      A:[0,247,271,305,335,342,356],M:[0,288,310,311,320,327,340]};
    const w=widths[f][r],y=foot-w+(raised?26:3);
    pane.imageSmoothingQuality='high';pane.drawImage(img,(448-w)/2,y,w,w);
    const pixels=pane.getImageData(0,0,size,size),d=pixels.data;
    const alloy=(r===2?core:metal).map(rgb),rim=rgb(beam),warm=rgb('#ffce89');
    const grade=[0,0,.32,.96,.89,.8,.95][r];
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
      if(f==='A'||f==='M')d[i+3]*=clamp((foot+10-v)/32);
    }
    pane.putImageData(pixels,0,0);
    const windowPaths={
      U:'M91 0H357V244L331 284V358L290 394H157L117 358V284L91 244Z',
      B:'M82 0H366V223A142 142 0 0 1 82 223Z',
      A:'M83 0H365V222Q356 302 224 359Q109 311 83 220Z',
      M:'M70 0H378V214Q368 330 224 397Q80 330 70 214Z'
    };
    c.save();c.clip(raised?new Path2D(windowPaths[f]):
      typeof outlines[f]==='string'?new Path2D(outlines[f]):outlines[f]);
    if(raised){c.shadowBlur=11;c.shadowColor='#050512f0';c.shadowOffsetX=3;c.shadowOffsetY=6}
    c.drawImage(pane.canvas,0,0);c.restore();
  }
  function drum(back,t){
    const {r,f}=t;
    const base=surface(),trim=surface();
    for(const c of [base,trim]){
      c.lineJoin='round';c.lineCap='round';
    }
    if(r>=5){
      const radii={U:[153,141,189],B:[213,205,221],A:[171,155,201],M:[192,181,211]};
      const [outer,inner,cy]=radii[f];
      if(r===6){
        for(const radius of [inner,outer]){
          const wheel=arc(224,cy,radius);
          shape(base,wheel,null,'#101634',5);
          shape(base,wheel,null,alloy(base,gold,94,55,260,218),2.6);
        }
        base.save();base.translate(224,cy);
        for(let i=0;i<72;i++){
          base.rotate(pi/36);
          line(base,0,-inner-2,0,-outer+2,i%3?'#edc89791':'#fffde1',i%6?1.2:3);
          if(i%6===0)gem(base,0,-outer,7,moon,gold);
        }
        base.restore();
      }else{
        const eclipse=arc(224,cy,inner);
        shape(base,eclipse,null,'#421520',11);shape(base,eclipse,null,'#e35421',6);
        shape(base,eclipse,null,'#fff29f',2);
        base.save();base.translate(224,cy);
        for(let i=0;i<36;i++){
          base.rotate(pi/18);
          if((i===35||i===17)&&f==='B')continue;
          const reach=Math.min(218,inner+(i%2?9:23));
          quill(base,[0,-inner+7],[0,-reach],13,t.metal,gold);
        }
        base.restore();
      }
    }
    wing(base,t);
    const die=forged(back,t);
    const shrink=f==='B'&&r>=4?.91:f==='M'&&r>=4?.97:1;
    base.save();base.translate(224,224);base.scale(shrink,shrink);base.translate(-224,-224);
    base.drawImage(die,0,0);
    base.restore();
    sky(base,t);
    crown(base,t);
    if(f==='B'&&r>=2)bevel(base,arc(224,222,142,pi+.21,tau-.21),t.metal,r===2?5:10);
    surround(trim,t);
    insignia(trim,t);
    if(r===6){
      const sx={U:86,B:68,A:75,M:60}[f];
      mirror(trim,()=>{
        const px=224-sx;
        sparkle(trim,px,136,14,'#8ffffa');sparkle(trim,px-18,108,5,'#fffbc5');
        sparkle(trim,px+7,156,3,'#bd8ffc');
      });
    }
    if(r>=4){
      const [x,y]={U:[116,164],A:[104,256],B:[105,135],M:[67,176]}[f];
      sparkle(trim,x,y,r===6?13:8,t.metal[4]);
      sparkle(trim,448-x,y+68,5,t.beam);
    }
    return [base,trim];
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
