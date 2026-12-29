 if(key[0]==='P'&&key.length===4){
   const guide=c.glyph,sign=c.side?-1:1;
   const tier=c.tier785||0,serial=Number(key.slice(2));
   if(cast){
     if(reduced){ring(b,.34,accent,.65);return}
     const radius=.49-.29*q;
     ring(a,.13+.18*(1-q),accent,.67);
     dot(a,.06+.09*q,white);
     if(tier>=2)ring(b,.56-.34*q,tier===3?gold:accent,.72,true);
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
     const support=['heal','boost','shield'].includes(guide);
     const chroma=support?(guide==='heal'?mint:guide==='boost'?gold:accent):accent;
     const angle=dir+serial*2.39996,span=.44+.045*tier;
     const sweep=(fn,w,hue,opacity=1)=>{
       if(!compact&&particles&&ribbon)ribbon(fn,w*air,hue,alpha*opacity*air);
       else line(fn(0),fn(1),w*.45,hue,opacity);
     };
     // One focal burst per cast. Secondary chain links keep their own contact spark.
     const beat=clamp(phase*1.32),blast=1-(1-beat)**3;
     if(i===0&&beat<1){
       const sparkColor=tier===3?gold:white;
       const n=compact?3:5+2*tier;
       for(let j=0;j<n;j++){
         const d=angle+j*TAU/n,flight=.62+.31*Math.sin(j*23.3+serial);
         const mote=f=>spoke(at,span*flight*(.35+f*1.28),
           .09+(support?.87*f:.42*(1-f)+Math.sin(f*Math.PI)*flight*.38),d+(support?f*1.2:0));
         const head=mote(blast);
         line(mote(Math.max(0,blast-.18*(1-beat))),head,.025*(1-beat),j%2?chroma:sparkColor,1-beat);
         if(!compact)dot(head,.056*(1-beat),j%2?chroma:sparkColor);
       }
       ring(at,span*(.4+blast),chroma,.89*(1-beat));
       if(tier>=1)ring(at,span*(.2+.75*blast),sparkColor,.63*(1-beat));
       if(tier>=2&&!compact){
         // Split coronas rise around supports and rake along the strike direction on hits.
         for(const turn of [-1,1]){
           const edge=f=>spoke(at,span*(.86+.35*blast),
             .08+(support?.64*beat:.34*f),angle+turn*(f*1.92+q*2.4));
           sweep(edge,.073*(1-beat),chroma,.88);
         }
       }
       if(tier===3){
         const flare=off(tip,0,.16),length=.69*(1-beat)**2;
         line(off(flare,0,-.28),off(flare,0,length*2.5),.065*(1-beat),gold,.95);
         line(spoke(flare,length,0,dir),spoke(flare,length,0,dir+Math.PI),.042*(1-beat),white);
         dot(flare,.22*(1-beat));
       }
     }
     if(c.shape==='chain'&&phase<.8){
       const route=f=>{
         const zig=Math.sin(Math.PI*f)*(.1+.02*tier)*Math.sin(phase*23+f*22+serial);
         return spoke(origin.clone().lerp(tip,f),zig,.12*Math.sin(Math.PI*f),dir+Math.PI/2);
       };
       sweep(route,.082+.013*tier,accent,.78);
       for(let j=0;j<5;j++)line(route(j/5),route((j+1)/5),.018,white);
       dot(tip,.13*rise,white);
     }
     if(guide==='heal'||guide==='boost'||guide==='shield'){
       if(i<3)line(origin,tip,.014,accent,.48);
       const hue=guide==='heal'?mint:guide==='boost'?gold:accent;
       ring(at,.27+.17*q,hue,.6);
       if(i===0&&!compact){
         for(let k=0;k<2;k++){
           const stem=f=>spoke(at,.28+.14*Math.sin(f*Math.PI),.05+.74*f,angle+k*Math.PI+phase*3.8-2.2*f);
           sweep(stem,.055+.008*tier,hue,.85);
           dot(stem(phase),.08,white);
         }
       }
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
       ring(off(at,0,.5*rise),.22+.1*(1-rise),white,.66);
     }else if(guide==='slash'||guide==='dash'){
       const cuts=key==='PA07'?3:key==='PU06'?2:1;
       for(let k=0;k<cuts;k++){
         const u=clamp(phase*cuts-k);if(!u||u===1)continue;
         const swing=(k%2?-1:1)*sign;
         const blade=f=>spoke(tip,.42,.33-f*.56,dir+swing*(f-.5)*3);
         sweep(f=>blade(u-(1-f)*.35),.12+tier*.019,accent,.93);
         if(tier>=1&&!compact)sweep(f=>off(blade(u-(1-f)*.38),0,-.09),.042,tier===3?gold:white,.72);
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
       if(phase<.5&&c.shape!=='chain'){
         const tracer=f=>origin.clone().lerp(tip,clamp(phase*3-(1-f)*.47));
         sweep(tracer,.079+tier*.023,accent);
         line(tracer(0),shot,.027,white);
         if(tier>=1)for(const side of [-1,1])
           line(spoke(tracer(0),.075*side,.014,dir+Math.PI/2),shot,.017,tier===3?gold:accent);
       }
       dot(shot,.09+.014*tier);
       if(guide==='drain')dot(tip.clone().lerp(origin,phase),.096,red);
       if(phase>.22)ring(at,.12+phase*.38,accent,.75);
     }
     if(!compact&&i<3)dot(off(tip,0,.23*rise),.055,accent);
   }
   return;
 }
