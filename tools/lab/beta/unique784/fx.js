 if(key[0]==='P'&&key.length===4){
   const guide=c.glyph,sign=c.side?-1:1;
   if(cast){
     if(reduced){ring(b,.34,accent,.65);return}
     const radius=.49-.29*q;
     for(let i=0;i<3;i++){
       const d=i*TAU/3+t*sign;
       line(spoke(b,radius,.04,d),spoke(b,radius+.12,.04,d),.025,accent);
     }
     if(a.distanceTo(b)>.65)line(a,b,.011,accent,.42);
     return;
   }
   const list=c.points||[c],compact=low||air<.7;
   let prior=a;
   for(const [i,p] of list.entries()){
     const at=point(p.x,p.y,.11),tip=off(at,0,.28);
     const phase=clamp((t-(c.shape==='chain'?i*.14:0))*1.5),rise=Math.sin(phase*Math.PI);
     if(!phase)continue;
     const origin=c.shape==='chain'?prior:a;
     prior=tip;
     if(reduced){ring(at,.36,guide==='heal'?mint:accent,.7);continue}
     const dir=Math.atan2(tip.z-origin.z,tip.x-origin.x);
     if(guide==='heal'||guide==='boost'||guide==='shield'){
       if(i<3)line(origin,tip,.014,accent,.48);
       const hue=guide==='heal'?mint:guide==='boost'?gold:accent;
       ring(at,.27+.17*q,hue,.6);
       const n=guide==='shield'?6:3;
       for(let j=0;j<n;j++){
         const d=j*TAU/n+phase*.48;
         const anchor=spoke(at,.31,.04+phase*.36,d);
         if(guide==='shield'){
           line(anchor,spoke(at,.31,.04+phase*.36,d+TAU/n),.024,hue);
           if(!compact)line(anchor,off(anchor,0,.24*rise),.012,hue,.66);
         }else{
           line(anchor,off(anchor,0,.15),.023,hue);
           line(off(anchor,-.06,.07),off(anchor,.06,.07),.019,hue);
         }
       }
     }else if(guide==='bind'){
       for(let j=0;j<4;j++){
         const d=j*TAU/4+phase*.62;
         line(spoke(at,.42,0,d),spoke(at,.19,.58*rise,d+.84),.032,accent);
       }
       ring(at,.39-.16*rise,accent,.82);
     }else if(guide==='slash'||guide==='dash'){
       const cuts=key==='PA07'?3:key==='PU06'?2:1;
       for(let k=0;k<cuts;k++){
         const u=clamp(phase*cuts-k);if(!u||u===1)continue;
         const swing=(k%2?-1:1)*sign;
         const blade=f=>spoke(tip,.42,.33-f*.56,dir+swing*(f-.5)*3);
         for(let j=0;j<4;j++)line(blade(u-j*.055),blade(u-(j+1)*.055),.04-j*.007,j?accent:white);
       }
       if(guide==='dash')line(origin,tip,.046,accent,.8*rise);
     }else if(guide==='pull'||guide==='push'){
       line(origin,tip,guide==='pull'?.028:.017,accent);
       const dest=p.end?point(p.end.x,p.end.y,.32):tip;
       const wavefront=tip.clone().lerp(dest,q);
       for(const side of [-1,1])line(wavefront,spoke(wavefront,.29,0,dir+side*2.42+(guide==='pull'?Math.PI:0)),.038,white);
       if(!p.end)ring(at,.45*q,red,.8,true);
     }else{
       const shot=origin.clone().lerp(tip,clamp(phase*3));
       line(origin,shot,guide==='shot'?.025:.038,accent,.88);
       dot(shot,.09);
       if(guide==='drain')dot(tip.clone().lerp(origin,phase),.096,red);
       if(phase>.22)ring(at,.12+phase*.38,accent,.75);
     }
     if(!compact&&i<3)dot(off(tip,0,.23*rise),.055,accent);
   }
   return;
 }
