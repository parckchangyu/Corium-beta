// CORIUM / battle overlay. The battle owns all contact times, receipts and
// target tiles. Drawing the same packet twice does not advance any emitter.
;globalThis.CoriumSkillFX=(()=>{
  'use strict';
  const PI=Math.PI,TAU=2*PI,{sin,cos,min,max,abs,floor,hypot,round}=Math;
  const clamp=n=>max(0,min(1,n)),out=n=>1-(1-clamp(n))**3;
  const valid=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y);
  const mix=(a,b,q)=>({x:a.x+(b.x-a.x)*q,y:a.y+(b.y-a.y)*q});
  const offset=(p,x,y)=>({x:p.x+x,y:p.y+y});
  const ray=(p,a,r,aspect=1)=>offset(p,cos(a)*r,sin(a)*r*aspect);
  const heading=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
  const ink='#101630',white='#fffee4',mint='#78ffc0',gold='#ffda66',rose='#ff608c',arcBlue='#78ddff';
  const colors={
    U:['#4de0ff','#2568df','#e2ffff'],B:['#ff9144','#bd2a4c','#fff1a6'],
    A:['#72f7a0','#039f8a','#e7ffc4'],M:['#ffda68','#9f5fee','#fffac1']
  };
  const teams={union:'U',black_comet:'B',astra:'A',monarch:'M'};
  const dust=[
    ['#d8c189','#ffedc2','#594531'], // Shell grit
    ['#af613d','#ffc577','#592c36'], // Ironstone
    ['#84ac45','#d1fda9','#174635'], // Leaves
    ['#be4b29','#ffbf5b','#352543']  // Clinker
  ];
  const tintCache=new Map();
  function tracer(spec,fallback){
    if(!spec?.tint)return fallback;
    if(!tintCache.has(spec.tint))tintCache.set(spec.tint,'#'+spec.tint.toString(16).padStart(6,'0'));
    return tintCache.get(spec.tint);
  }
  const flightTime=kind=>kind==='lob'?.065:kind==='bow'||kind==='spell'?.045:0;
  // Pixel silhouettes use lit edges, shaded metal and a one-pixel border.
  // They appear on the performer, never on an unconfirmed victim.
  const sprites={
    cross:['   ###   ','   #@#   ','   #@#   ','###@@@###','#@@@@@@@#','###@@@###','   #@#   ','   #@#   ','   ###   '],
    plate:['    @    ','  @@#@@  ','@@#####@@','@###+##+@','@###+##+@',' @##+#+@ ',' @+##++@ ','  @+++@  ','   @+@   ','    @    '],
    thunder:['     @@ ','    @#@ ','   @#@  ','  @##@  ',' @####@@',' @@@##@ ','   @#@  ','  @#@   ','  @@    '],
    pennant:[' @#   @@',' @@@@@#@',' @####+@',' @+###++',' @ @@@++',' @    @@',' @      ',' @      ',' +      '],
    crown:['     @     ','@    #    @','@#  @#@  #@','@##@###@##@',' @###@###@ ',' @+#@@@#+@ ',' @+++#+++@ ','  @@@@@@@  '],
    leaf:['      @@','    @@#@','  @@##+@',' @###@+@',' @##@++@',' @#@++@ ',' @@@@+  ','@       '],
    skull:['  @@@@@  ',' @#####@ ','@#######@','@#++#++#@','@#++#++#@',' @##+##@ ','  @###@  ','  @+@+@  '],
    wing:['@@        ','+@@@      ',' +##@@   @','  +###@@@#','@@++++###+',' +###++##+','  +++###+ ','    @#++  ','     +    '],
    chain:['     @@@ ','    @###@','   @#@ +@','   @+ @@ ','  @@ @@  ',' @@ +@   ','@+ @#@   ','@###@    ',' @@@     '],
    star:['    @    ','    #    ','  @ # @  ','   @@@   ','@##@@@##@','   @@@   ','  @ # @  ','    #    ','    @    ']
  };
  const stamps=new Map();
  function stamp(name,tint,shade){
    const key=name+tint+shade;
    if(stamps.has(key))return stamps.get(key);
    if(!globalThis.document)return null;
    const data=sprites[name],im=document.createElement('canvas');
    im.width=data[0].length+2;im.height=data.length+2;
    const g=im.getContext('2d');
    for(let pass=0;pass<2;pass++)data.forEach((line,y)=>{
      for(let x=0;x<line.length;x++)if(line[x]!==' '){
        g.fillStyle=!pass?ink:line[x]==='@'?white:line[x]==='#'?tint:shade;
        if(pass)g.fillRect(x+1,y+1,1,1);else g.fillRect(x,y,3,3);
      }
    });
    stamps.set(key,im);return im;
  }
  function brush(g,e,compact){
    const s=e.scale||1,unit=1/s,alpha=g.globalAlpha;
    const snap=v=>round(v*s)*unit;
    function tint(c,a=1){g.fillStyle=c;g.globalAlpha=alpha*clamp(a)}
    function pixel(p,size,c,a=1){
      if(size<=0||a<=0)return;
      const d=max(unit,snap(size));tint(c,a);g.fillRect(snap(p.x-d/2),snap(p.y-d/2),d,d);
    }
    function poly(path,c,a=1){
      if(a<=.01)return;
      tint(c,a);g.beginPath();g.moveTo(snap(path[0].x),snap(path[0].y));
      for(let i=1;i<path.length;i++)g.lineTo(snap(path[i].x),snap(path[i].y));
      g.closePath();g.fill();
    }
    function line(p,q,w,c,a=1){
      if(a<=.01)return;
      g.strokeStyle=c;g.globalAlpha=alpha*clamp(a);g.lineWidth=max(unit,w);
      g.beginPath();g.moveTo(snap(p.x),snap(p.y));g.lineTo(snap(q.x),snap(q.y));g.stroke();
    }
    function glow(p,r,c,a){
      if(compact||r<=0||a<=.01)return;
      const v=g.createRadialGradient(p.x,p.y,0,p.x,p.y,r);
      v.addColorStop(0,c);v.addColorStop(1,c+'00');
      tint(v,a);g.fillRect(p.x-r,p.y-r,2*r,2*r);
    }
    // Only the solid pixel stamps are snapped. The sub-pixel edge of a
    // trail should keep travelling between sprite texels during playback.
    function ribbon(path,from,to,n,w,col,a){
      if(a<.015||to<=from||w<.05)return;
      tint(col,a);g.beginPath();
      const inner=[];
      let p=path(from);
      g.moveTo(p.x,p.y);
      for(let j=1;j<=n;j++){
        const f=j/n,k=from+(to-from)*f,z=path(k);
        const dx=z.x-p.x,dy=z.y-p.y;
        const radius=w*f*(1-.61*f*f)/(hypot(dx,dy)||1);
        g.lineTo(z.x-dy*radius,z.y+dx*radius);
        inner.push(z.x+dy*radius,z.y-dx*radius);
        p=z;
      }
      for(let i=inner.length-2;i>=0;i-=2)g.lineTo(inner[i],inner[i+1]);
      g.closePath();g.fill();
    }
    // A single tapered facet. Use the continuous edge of the projection
    // for fast, thin strokes; snapping both ends erases small units' wakes.
    function facet(tail,tip,width,bend,c,a){
      if(a<.017||width<.16)return;
      const dx=tip.x-tail.x,dy=tip.y-tail.y,len=hypot(dx,dy);
      if(len<.65)return;
      const nx=-dy/len,ny=dx/len;
      tint(c,a);g.beginPath();g.moveTo(tail.x,tail.y);
      const corner=(t,w)=>{
        const z=bend*4*t*(1-t)+w;
        g.lineTo(tail.x+dx*t+nx*z,tail.y+dy*t+ny*z);
      };
      corner(.34,.55*width);corner(.74,width);g.lineTo(tip.x,tip.y);
      corner(.74,-.46*width);corner(.34,-.27*width);g.closePath();g.fill();
    }
    function ground(p,r,c,a){
      if(compact||a<=.01||r<1)return;
      // Compress a local pool of reflected light to the pitch of the floor.
      g.save();
      try{
        g.scale(1,.54);
        glow({x:p.x,y:p.y/.54},r,c,a);
      }finally{g.restore()}
    }
    function mark(p,name,c,d,a,size=1.7){
      const im=stamp(name,c,d);if(!im||a<.025)return;
      const k=max(1,round(size*s))/s;
      g.globalAlpha=alpha*clamp(a);
      g.drawImage(im,snap(p.x-im.width*k/2),snap(p.y-im.height*k/2),im.width*k,im.height*k);
    }
    // A beveled stroke with a dark outside key and a lit inner facet.
    function cut(p,q,w,c,a=1){
      if(a<=.01||w<=0)return;
      const n=heading(p,q)+PI/2,h=mix(p,q,.36),l=ray(h,n,w),r=ray(h,n,-w);
      poly([p,ray(h,n,w+1.35),q,ray(h,n,-w-1.35)],ink,.76*a);
      poly([p,l,q,r],c,a);poly([p,h,mix(q,h,.12),r],white,.96*a);
    }
    function halo(p,r,c,a=1,aspect=.50,begin=0,span=TAU,w=1.4,n=20){
      if(a<=.01||r<=0)return;
      g.globalAlpha=alpha*clamp(a);g.strokeStyle=c;g.lineWidth=max(unit,w);g.beginPath();
      for(let i=0;i<=n;i++){
        const v=ray(p,begin+span*i/n,r,aspect);
        if(!i)g.moveTo(snap(v.x),snap(v.y));else g.lineTo(snap(v.x),snap(v.y));
      }
      g.stroke();
    }
    function crescent(p,angle,r,w,c,a,span=2.12,h=.85){
      const band=(amount,bias,tone,opacity)=>{
        const points=[];
        for(let j=0;j<=14;j++)points.push(ray(p,angle+span*(j/14-.5),r+bias,h));
        for(let j=13;j>0;j--)points.push(ray(p,angle+span*(j/14-.5),r+bias-amount*sin(PI*j/14),h));
        poly(points,tone,opacity);
      };
      if(!compact)band(w+3,1.5,ink,.78*a);band(w,0,c,a);band(w*.38,0,white,a);
    }
    // Connect samples along the signed path of the cutting edge. Taper both
    // colour and width at the end of the ribbon rather than rotating a decal.
    function trail(p,heading,hand,reach,age,col,light){
      if(compact||age>.92)return;
      const sweep=out(age*1.14),travel=hand*(.39+.75*sweep);
      const alpha=(1-age)**1.6,edge=[],inside=[];
      for(let j=0;j<=9;j++){
        const t=j/9,angle=heading-travel*(1-t);
        const r=reach*(.76+.24*t),width=7.6*t*(1-age);
        edge.push(ray(p,angle,r,.89));
        inside.push(ray(p,angle,r-width,.89));
      }
      poly(edge.concat(inside.reverse()),col,.46*alpha);
      poly([edge[6],edge[8],edge[9],inside[0],inside[2]],light,.72*alpha);
    }
    function sparks(p,angle,t,c,a,seed,count=7,spread=TAU,length=26){
      if(compact)count=min(3,count);
      if(t>=1||a<.015)return;
      for(let j=0;j<count;j++){
        const f=(j+.5)/count,d=angle+(f-.5)*spread+.18*sin(seed+j*9.71);
        const r=(.55+.40*abs(sin(12.91*j+seed)))*length;
        const u=clamp(t*(1.06+.19*cos(seed+j*4.17)));
        const flight=z=>offset(ray(p,d,(.14+.98*z*(1.74-.74*z))*r),0,14*z*z-5*z);
        const head=flight(u),tail=flight(max(0,u-.21*(1-u)));
        const col=j%3?c:white;
        if(!compact){
          const normal=heading(tail,head)+PI/2;
          poly([tail,ray(head,normal,1.7*(1-u)),ray(head,normal,-1.7*(1-u))],c,.88*a);
        }
        pixel(head,(j%3?2.9:4.1)*(1-.72*u),col,a*(1-u*u));
      }
    }
    return {pixel,poly,line,glow,mark,cut,halo,crescent,sparks,trail,ribbon,ground,facet};
  }
  // The grip is available after the actor matrix update. Only follow the
  // live wrist during anticipation. Fired rounds have immutable endpoints.
  function wrist(env,actor,hand,fallback){
    const i=env.renderer;
    const rig=i?.actorsByUnit?.get(actor)?.external;
    const bones=rig?.polish?.nodes||rig?.joints;
    const joint=bones?.get(hand===-1?'right_hand':'left_hand');
    if(!joint?.matrixWorld||!joint.position?.clone||!i.camera)return fallback;
    const v=joint.position.clone().setFromMatrixPosition(joint.matrixWorld).project(i.camera);
    const p={x:(1+v.x)*i.w/(2*env.scale),y:(1-v.y)*i.h/(2*env.scale)};
    return valid(p)&&hypot(p.x-fallback.x,p.y-fallback.y)<35?p:fallback;
  }
  // Each faction stores energy differently. None of these gestures paint a
  // target or expose a planned attack. A cancelled cast simply loses charge.
  function charge(env,p,spec,q,active){
    if(env.compact||q<=0||q>=1||!spec)return;
    const {glow,poly,line,halo,pixel}=env.art;
    const [hot,edge,light]=colors[spec.id[0]],c=tracer(spec,hot);
    const strength=active?1:.74,k=q*q*(3-2*q);
    const fade=strength*(.32+.65*k)*out(q*6);
    const r=4.4+(1-k)*(active?12:8);
    const phase=spec.period*2+spec.hand*k;
    glow(p,(7+10*k)*strength,c,.46*fade);
    if(spec.faction==='union'){
      // Twin induction rails slide into the breech.
      for(const side of [-1,1]){
        const at=offset(p,side*r*.67,0);
        line(offset(at,0,-6),offset(at,0,6),3.5,edge,.79*fade);
        line(offset(at,0,-5),offset(at,0,5),1.6,light,fade);
      }
    }else if(spec.faction==='black_comet'){
      for(let i=0;i<5;i++){
        const angle=phase+2.4*i,step=(q*.96+i*.42)%1;
        const mote=ray(p,angle,(.23+step)*(4+r*.61));
        line(mote,ray(mote,angle,3+4*step),2,i%2?c:gold,fade*(1-step));
      }
    }else if(spec.faction==='astra'){
      for(let i=0;i<3;i++){
        const d=phase+TAU*i/3,base=ray(p,d,r*.42);
        poly([base,ray(p,d+.39,r),ray(p,d+.28,r*1.4),ray(p,d-.06,r)],i===1?light:c,fade);
      }
    }else{
      for(let i=0;i<3;i++)halo(p,r,i===1?edge:c,fade,.81,phase+i*TAU/3,1.23,2.5,4);
    }
    pixel(p,2.5+3*k,light,fade);
  }
  // A physical hit displaces a small fan of local material. Every airborne
  // fragment and its short shadow share one trajectory in the contact plane.
  function scatter(env,foot,angle,q,seed,force){
    if(env.compact||q<=0||q>=1)return;
    const {ground,poly,line}=env.art;
    const [mid,light,shade]=dust[env.region],leaves=env.region===2;
    const a=sin(PI*q)**.72;
    ground(foot,(9+15*out(q))*force,shade,.36*a);
    for(let j=0;j<5;j++){
      const u=clamp(q*(1.03+.16*sin(seed+j*2.11))-.038*j);
      if(!u||u>=1)continue;
      const axis=angle+(j-2)*.76+.38*cos(seed+j*1.1);
      const speed=force*(16+6*sin(j*5.09+seed));
      const floor=ray(foot,axis,speed*u*(1.67-.67*u)+3,.54);
      const h=force*(34+12*cos(seed*1.3+j))*u*(1-u);
      const tip=offset(floor,leaves?sin(u*6+j)*2:0,-h);
      const spin=u*(j%2?4.31:-6.03)+seed*3+j;
      const w=(leaves?3.3:2.5)*force*(1-u*.47);
      line(offset(floor,-w,0),offset(floor,w,0),1.3,shade,.6*a/(1+.1*h));
      const b=ray(tip,spin,-w),t=ray(tip,spin,w*1.3);
      poly([b,ray(tip,spin-1.5,w*.63),t,ray(tip,spin+1.25,w*.51)],mid,.93*a);
      if(j%2===0)line(b,t,1,light,.77*a);
    }
  }
  // One signature per skill, never one per victim. These are open, broken
  // silhouettes in the wake of the release, not extra target/range markers.
  function signatureWake(env,base,family,hot,edge,light,d,hand,q,seed,glyph){
    if(q<=.035||q>=.96)return;
    const {facet,line,poly}=env.art;
    const u=(q-.035)/.925,b=out(u),lift=sin(PI*u);
    const fade=out(6*u)*(1-u*u)*.85;
    const gentle=glyph==='heal'||glyph==='shield'||glyph==='boost';
    const size=gentle?.82:glyph==='burst'?1.17:1;
    const turn=d+hand*(seed*.28+.67*b);
    if(family==='U'){
      // Two counter-sliding rail pairs, cut from light reflected off the bed.
      for(const sign of [-1,1]){
        const angle=d+sign*PI/2;
        const rail=ray(base,angle,(12+12*b)*size,.50);
        const heel=ray(rail,d,-(5+12*b)*size,.50),toe=ray(rail,d,(12-6*u)*size,.50);
        facet(heel,toe,3.4*(1-u),sign*.85,edge,fade);
        facet(mix(heel,toe,.28),toe,1.6*(1-u),sign*.55,light,fade);
        const tab=ray(toe,angle,3.5,.50);
        line(tab,ray(tab,d,-5,.50),1.75,hot,fade);
      }
    }else if(family==='B'){
      // Pressure exhaust breaks into short curling ribbons and cooling cinders.
      for(let j=0;j<4;j++){
        const dir=d+(j%2?1:-1)*(.63+j*.37)+.18*cos(seed+j);
        const r=(9+14*b+4*sin(seed+j*11))*size;
        const tail=offset(ray(base,dir,r*.69,.54),0,-lift*6);
        const tip=offset(ray(base,dir,r,.54),hand*5*u,-lift*(14+8*cos(seed+j)));
        facet(tail,tip,3.1*(1-u),hand*(j%2?3:-3),j%2?hot:edge,.82*fade);
        facet(mix(tail,tip,.56),tip,1.47*(1-u),hand,light,fade);
      }
    }else if(family==='A'){
      // Curl away from the stem on a sloping helix. Each leaf has two faces.
      for(let j=0;j<4;j++){
        const angle=turn+j*PI*.5;
        const r=(12+12*b+2*sin(seed+j))*size;
        const stalk=offset(ray(base,angle,r,.54),0,-lift*(4+j*3));
        const tip=offset(ray(base,angle+.46*hand,r+2,.54),0,-lift*(10+j*3));
        const spin=hand*3.7*cos(angle+2*u);
        facet(stalk,tip,4*(1-u),spin,hot,.86*fade);
        facet(stalk,tip,1.3*(1-u),spin-.4,light,fade);
      }
    }else{
      // Faceted brass shutters hinge up and reveal their violet undersides.
      for(let j=0;j<4;j++){
        const angle=turn+j*PI*.5,r=(15+9*b)*size;
        const pivot=ray(base,angle,r,.51);
        const tip=offset(ray(base,angle,r+6*lift,.51),0,-lift*9);
        const left=ray(pivot,angle+PI/2,4*lift,.52);
        const right=ray(pivot,angle-PI/2,4*lift,.52);
        poly([left,tip,right,pivot],j%2?edge:hot,fade);
        line(left,tip,1.6,light,.91*fade);
      }
    }
  }
  // Cast reticles bind to committed skill cues. A cancelled wind-up fades
  // without ever entering the release path. Chain and blast links follow
  // the original targets, not the current occupants of their old squares.
  function signature(c,view,t,env,echo){
    const {art,project,compact,reduced}=env;
    const {pixel,poly,line,glow,mark,cut,halo,crescent,sparks}=art;
    const id=c.id.slice(1),family=id[0],spec=globalThis.CoriumChoreography?.[id];
    const [hot,edge,light]=colors[family];
    const shape=c.shape||spec?.shape,src=valid(c.src)?c.src:c;
    const side=c.side?-1:1,seed=Number(id.slice(1)),start=project(src,21);
    const cast=c.phase==='cast';
    if(cast){
      const span=c.castSpan||c.castTime||spec?.castTime||(spec?.glyph==='shot'?.32:.25);
      if(t>=span)return;
      // Pin the footprint to the ordered cell. Only the weapon and sight
      // marks close in. A shield or healing cast should not look like fire.
      const target=project(c,4),q=reduced?1:t/span,r=24-10*out(q);
      const glyph=c.glyph||spec?.glyph,heal=glyph==='heal',guard=glyph==='shield';
      const tone=heal?mint:hot;
      halo(target,15,tone,.79,.54,0,TAU,2.2,8);
      if(heal||guard){
        mark(offset(target,0,-16),heal?'cross':'plate',tone,edge,.84,1.75);
        if(!reduced)halo(target,r,tone,.67,.54,0,TAU,2.2,8);
      }else if(glyph==='shot'||glyph==='burst'){
        const sight=project(c,17);
        for(let j=0;j<4;j++){
          const d=j*PI/2;
          line(ray(sight,d,r*.55),ray(sight,d,r*.55+6),3,tone,.9);
        }
      }else if(glyph==='dash'||glyph==='pull'||glyph==='push'){
        const d=heading(project(src,4),target)+(glyph==='pull'?PI:0);
        const tip=ray(target,d,15-r,.54);
        for(const sign of [-1,1])line(tip,ray(tip,d+sign*2.39,16,.65),3,light,.9);
      }else if(glyph==='slash'){
        const d=heading(start,project(c,17)),hand=spec?.hand||side;
        crescent(start,d-hand*(.28+.84*q),18,4.5,tone,.87,.94,.92);
      }else{
        for(let j=0;j<4;j++){
          const d=(j+.5)*PI/2;
          cut(ray(target,d,r+6,.58),ray(target,d,r-3,.58),2.5,tone,.89);
        }
      }
      if(!compact&&spec){
        const actor=view.captains?.find(v=>v.id===id&&v.side===c.side&&v.deployment===c.caster&&!v.hidden);
        charge(env,wrist(env,actor,spec.hand,start),spec,q,true);
        art.ground(project(src,1),9+12*q,tone,.18*q);
      }else if(!reduced)pixel(start,5,light,.82);
      return;
    }
    const list=c.points?.length?c.points:[c];
    let previous=start;
    for(let index=0;index<list.length;index++){
      const item=list[index];if(!valid(item))continue;
      const anchor=shape==='chain'?previous:shape==='blast'&&index&&valid(list[0])?project(list[0],17):start;
      const p=previous=project(item,17),base=project(item,3);
      const age=t-(shape==='chain'?index*.073:0);
      if(age<0||age>=.62)continue;
      const q=age/.62,b=out(q),wave=sin(PI*q),a=1-q*q;
      const dist=hypot(p.x-anchor.x,p.y-anchor.y)*env.skillScale;
      const d=dist>2?heading(anchor,p):side>0?-.88:2.26;
      const simple=compact||index>0;
      if(reduced){halo(base,16,hot,.82*a,.52,0,TAU,2,8);pixel(p,4,light,a);continue}
      if(index>0&&(compact||index>4)){
        halo(base,13+6*b,hot,a,.52,0,TAU,1.8,6);
        if(shape==='chain')cut(anchor,p,2,hot,a);
        pixel(offset(p,0,-8*b),5,light,a);
        continue;
      }
      const burst=(color=hot,strength=1,spread=TAU)=>{
        const k=clamp(q*1.85);
        if(k>=1)return;
        const intensity=1-k,sz=(8+10*intensity)*strength;
        glow(p,sz*1.4,color,.60*intensity);
        cut(ray(p,d,-sz*.43),ray(p,d,sz),sz*.25,color,intensity);
        cut(ray(p,d+PI/2,-sz*.8),ray(p,d+PI/2,sz*.78),sz*.16,white,intensity);
        sparks(p,d,k,color,intensity,seed,simple?4:9,spread,28*strength);
      };
      function link(color=hot,style='straight',width=2.8,from=anchor,to=p){
        if(hypot(to.x-from.x,to.y-from.y)*env.skillScale<7)return;
        const k=clamp(q*1.87),fade=1-k*k;
        if(!fade)return;
        const axis=heading(from,to),len=hypot(to.x-from.x,to.y-from.y);
        const path=f=>{
          const z=mix(from,to,f),w=sin(f*PI);
          if(style==='spark')return ray(z,axis+PI/2,w*(6+len*.025)*sin(34*f+seed+q*19)*(.93-.48*k));
          if(style==='hook')return ray(z,axis+PI/2,w*(9+len*.025)*side*(1-k));
          if(style==='lob')return offset(z,0,-w*min(33,11+len*.28));
          if(style==='drain')return ray(z,axis+PI/2,side*w*(6+len*.036)*sin(PI*f*.8+k*3.5));
          return z;
        };
        const rt=style==='drain',count=style==='spark'?14:style==='straight'?1:10;
        const advance=k*(1.56-.56*k),head=path(rt?1-advance:advance);
        if(count===1){
          // Keep the narrow hot core and let a longer, dimmer wake
          // retract behind it. Parallel salvos share the same budget.
          if(!simple&&from===anchor&&to===p)
            art.ribbon(path,k*.49,1,4,width*3.7,edge,.38*fade);
          cut(path(k*.72),to,width,color,fade);
        }
        else if(!simple){
          const route=rt?f=>path(1-f):path;
          art.ribbon(route,0,1,count,width*1.86,edge,.56*fade);
          art.ribbon(route,0,1,count,width*.68,color,fade);
          art.ribbon(route,max(0,advance-.46),advance,6,width*1.54,light,fade);
          glow(head,8,color,.39*fade);
        }else art.ribbon(path,0,1,count,width*1.5,light,fade);
        pixel(head,6,color,fade);pixel(head,3,white,fade);
      }
      const glyph=(name,col=hot,at=p)=>mark(offset(at,0,-8-12*b),name,col,edge,a,1.8);
      const pulse=(color=hot,size=24,at=base)=>{
        halo(at,7+size*b,edge,a*.83,.54,0,TAU,3.2,16);
        halo(at,6+size*b,color,a,.54,0,TAU,1.55,16);
      };
      const block=(count=5,col=hot,at=p)=>{
        // Two visible faces per plate; leave the centre clear for the model.
        const origin=offset(at,0,13),r=17+3*b;
        for(let j=0;j<count;j++){
          const u=(j+.04)*TAU/count-.5*PI,v=(j+.96)*TAU/count-.5*PI;
          const l=ray(origin,u,r,.53),rgt=ray(origin,v,r,.53);
          const h=7+15*out(q*3)-3*q,t1=offset(l,0,-h),t2=offset(rgt,0,-h);
          poly([l,rgt,t2,t1],col,(j<count/2?.13:.22)*a);
          line(t1,t2,3,edge,a);line(t1,t2,1.3,light,a);line(t1,l,1.45,col,.84*a);
          pixel(t1,3,col,a);
        }
      };
      const chevrons=(at=p,col=hot,angle=-PI/2,n=2)=>{
        for(let j=0;j<n;j++){
          const tip=ray(at,angle,9+j*7+11*b);
          for(const sign of [-1,1]){
            const end=ray(tip,angle+sign*2.2,12-2*j);
            line(tip,end,4,edge,a);line(tip,end,2,col,a);
          }
        }
      };
      const cleave=(angle=d,r=24,delay=0,col=hot,span=2.5)=>{
        const k=(q-delay)*1.75;
        if(k<0||k>=1)return;
        const advance=angle+side*(out(k)-.42)*1.54;
        crescent(ray(p,angle,-r*.66),advance,r,8*(1-k*.72),col,1-k*k,span,.91);
        if(!simple){
          const pivot=ray(p,angle,-r*.66);
          const wake=f=>ray(pivot,advance-side*(.19+span*(.64-.86*f)),r+2+6*out(k),.91);
          art.ribbon(wake,.34*k,1,11,4*(1-k),light,.86*(1-k));
        }
      };
      const rupture=(n=7,col=hot)=>{
        pulse(col,22);
        if(!simple)scatter(env,base,d,q,seed,1.24);
        for(let j=0;j<n;j++){
          const u=j*TAU/n+.15*seed;
          const m=ray(base,u,12*b,.54),tip=ray(m,u+.38,18*b,.54);
          line(base,m,3,ink,a);line(m,tip,3,ink,a);line(offset(m,0,-1),offset(tip,0,-1),1.5,col,a);
          pixel(offset(tip,0,-9*wave),4,edge,a);
        }
      };
      const lock=(r=19,col=hot)=>{
        const size=r+6-7*b;
        for(let j=0;j<4;j++){
          const u=j*PI/2+q*.52;
          halo(p,size,col,a,1,u-.44,.88,2.2,5);
          line(ray(p,u,size-4),ray(p,u,size+5),1.7,light,a);
        }
        pixel(p,4,col,a);
      };
      const bind=(n=4,col=hot)=>{
        const r=21-10*b;
        halo(base,r,col,a,.54,0,TAU,2.5,8);
        for(let j=0;j<n;j++){
          const u=j*TAU/n+side*.53*b;
          const l=ray(base,u,19,.49),tip=offset(ray(base,u+.51,r,.56),0,-(10+12*wave));
          cut(l,tip,3.2,col,a);
        }
        halo(offset(base,0,-10*wave),r+2,light,a,.49,0,TAU,1.55,8);
      };
      const leaves=(n,at=base,col=hot)=>{
        for(let j=0;j<n;j++){
          const u=j*TAU/n+1.34*b,r=15+5*cos(seed+j),x=offset(ray(at,u,r,.63),0,-22*b);
          cut(x,ray(x,u+.76,11),3,col,a);
        }
      };
      const bolts=(n=3,width=7)=>{
        for(let j=0;j<n;j++){
          const off=(j-(n-1)/2)*width;
          const start=ray(anchor,d+PI/2,off*.35),to=ray(p,d+PI/2,off);
          link(j%2?light:hot,'straight',2.25,start,to);
        }
      };
      const flare=(at=p,col=hot)=>{
        const r=11+12*(1-q);
        cut(offset(at,0,-r*1.4),offset(at,0,r),3.3,col,a);
        cut(offset(at,-r*.76,0),offset(at,r*.76,0),2.5,light,a);
      };
      const ring=(r,col=hot,n=6,at=p)=>{
        halo(at,r,edge,a*.8,.93,q,TAU,3.3,n);halo(at,r,col,a,.93,q,TAU,1.6,n);
      };
      const detour=(col=hot)=>{
        if(index||!valid(c.arrival))return;
        const end=project(c.arrival,12);
        for(const h of [-5,1,6])cut(offset(start,0,h),offset(end,0,h),2,col,.72*a);
      };
      if(!simple){
        const tint=tracer(spec,hot),flash=(1-q)**3;
        glow(p,22,tint,.25*flash);
        art.ground(base,14+17*b,hot,.38*flash);
        if(c.phase==='release')signatureWake(env,base,family,hot,edge,light,d,
          spec?.hand||side,q,seed,c.glyph||spec?.glyph);
        // The caster vents the charge as the skill is released. Only the
        // original owner gets the light, never a second chain recipient.
        if(c.phase==='release'&&dist>20&&q<.28){
          const first=1-q/.28;
          glow(start,8+8*first,tint,.53*first);
          halo(project(src,1),9+15*(1-first),tint,.67*first,.52,d+.7,4.78,1.6,11);
        }
      }
      switch(id){
        // Union: ceramic plates, mass drivers and medical radio.
        case 'U01':block(6);glyph('plate');break;
        case 'U02':detour();link();block(4);break;
        case 'U03':cleave(d,29);chevrons(p,light,d,1);break;
        case 'U04':block(8);pulse(white);break;
        case 'U05':rupture(5,gold);burst(gold,1.35);break;
        case 'U06':cleave(d-.85);cleave(d+.86,26,.18,light);break;
        case 'U07':rupture(9);flare();break;
        case 'U08':cut(ray(p,d,-31),ray(p,d,15+17*b),5.5,hot,a);bind(2);break;
        case 'U09':link(white,'straight',1.6);lock(16);flare(p,gold);break;
        case 'U10':bolts(2,9);cleave(d+PI/3,18);cleave(d-PI/3,18);break;
        case 'U11':bolts(4);sparks(p,d,q,hot,a,seed,9,1.55);break;
        case 'U12':link(light,'straight',5);cut(p,ray(p,d,19*b),4,gold,a);burst(hot,.9,1.1);break;
        case 'U13':detour();link(gold);burst(hot,.86);break;
        case 'U14':block(5);ring(12+3*b,light,6);break;
        case 'U15':for(let j=0;j<3;j++)halo(p,8+j*6,hot,a,.9,-2.22,1.51,2,8);cut(offset(p,-11,-8),offset(p,13,11),3,rose,a);break;
        case 'U16':bind(4);rupture(4,gold);break;
        case 'U17':link(mint);pulse(mint);glyph('cross',mint);break;
        case 'U18':chevrons(p,hot,d);burst(light,1,1.7);if(!index)block(5,hot,start);break;
        case 'U19':block(4,mint);glyph('cross');break;
        case 'U20':chevrons(p,gold);glyph('pennant');break;
        // Black Comet: ratchets, pressure valves, improvised arc coils.
        case 'B01':block(8);ring(12,light,4);glyph('chain',gold);break;
        case 'B02':detour();cleave(d+.32,26);link(gold,'drain');break;
        case 'B03':for(let j=-1;j<=1;j++)halo(offset(p,j*9,-b*(12+abs(j)*8)),5+6*b,light,a*.8,1,j,4.55,3,10);pulse();break;
        case 'B04':link(arcBlue,'spark');glyph('thunder',arcBlue);burst(gold,.86);break;
        case 'B05':burst(gold,1.28);for(let j=0;j<5;j++)ring(3,hot,4,ray(p,j*TAU/5,11+15*b));break;
        case 'B06':cleave(d-1,23);cleave(d+1,23,0,gold);glyph('skull');break;
        case 'B07':link(hot,'hook');chevrons(p,light,d+PI,1);break;
        case 'B08':detour(gold);sparks(p,d+PI,q,gold,a,seed,13,1.36,43);burst(hot,1.34);break;
        case 'B09':link(gold,'straight',3);burst(white,.71,2.1);break;
        case 'B10':bolts(5,6);sparks(p,d,q,gold,a,seed,8,2);break;
        case 'B11':if(!index)link(gold,'lob',4);rupture(6);burst(gold,1.18);break;
        case 'B12':link(arcBlue,'spark',3.3);ring(9+6*b,arcBlue,7);break;
        case 'B13':link(hot,'hook');bind(3);glyph('chain');break;
        case 'B14':bind(6);lock(14,rose);break;
        case 'B15':link(rose,'drain',3);for(let j=0;j<3;j++)halo(p,10+5*j,hot,a,.67,d+1.96,2.41,2);break;
        case 'B16':cut(ray(p,d,-23),ray(p,d,27*b),5,gold,a);lock(12,rose);break;
        case 'B17':link(mint,'spark',1.6);sparks(p,-PI/2,q,gold,a,seed,8,1.9);glyph('cross',mint);break;
        case 'B18':bind(5);glyph('skull',rose);break;
        case 'B19':for(let j=-2;j<=2;j++)cut(offset(p,-14+j*2,j*5),offset(p,15+j*2,j*5),1.9,j%2?arcBlue:rose,a);chevrons(p,hot,d,1);break;
        case 'B20':link(gold,'spark');block(4);glyph('thunder');break;
        // Astra: interlocking boughs, refraction and botanical growth.
        case 'A01':bind(5);leaves(5);if(!index)block(6,hot,start);break;
        case 'A02':cleave(d,31,0,mint,PI);leaves(4);break;
        case 'A03':block(5);leaves(3);glyph('leaf');break;
        case 'A04':rupture(6);burst(gold);leaves(3);break;
        case 'A05':cleave(d+.26,25);if(echo)cleave(d-.54,28,.25,light);break;
        case 'A06':bind(3);for(let j=-1;j<=1;j++)cut(ray(base,d+j*.55,-9),ray(base,d+j*.55,20*b),4,hot,a);break;
        case 'A07':for(let j=0;j<3;j++){
          const k=(q-j*.19)*3;if(k<0||k>=1)continue;
          const at=ray(p,d+PI/2,(j-1)*8);cut(ray(at,d,-19),ray(at,d,8),5,j===2?gold:hot,1-k*k);
          sparks(at,d,k,hot,1-k,seed+j,5,1.92);
        }break;
        case 'A08':crescent(base,PI/2,25,6,mint,a,PI,.54);glyph('cross',gold);break;
        case 'A09':link(light,'lob',2.8);flare();cut(ray(p,d,-15),ray(p,d,11),4,gold,a);break;
        case 'A10':if(!index)link(gold,'lob',4);leaves(7);lock(16,gold);break;
        case 'A11':link(mint,'hook');ring(12,light,8);crescent(p,d+5*b,16,4,hot,a,PI);break;
        case 'A12':link(hot,'straight',3);link(gold,'drain',1.4);leaves(3);break;
        case 'A13':bind(7);pulse();leaves(3);break;
        case 'A14':for(let j=0;j<3;j++)ring(12+j*3,[hot,arcBlue,gold][j],3,offset(p,j*2-2,-j*2));break;
        case 'A15':for(let j=0;j<3;j++)halo(base,34-17*b-j*6,j===1?light:hot,a,.51,0,TAU,1.65);chevrons(p,hot,d+PI,1);break;
        case 'A16':lock(18,gold);glyph('star');break;
        case 'A17':pulse(mint,27);pulse(white,17);glyph('cross',mint);break;
        case 'A18':block(6);for(let j=0;j<2;j++)crescent(p,j*PI+3*b,21,4,mint,a,2.37);break;
        case 'A19':leaves(6);for(let j=0;j<3;j++)mark(ray(base,j*TAU/3+b,18,.58),'star',mint,edge,a,1.1);break;
        case 'A20':for(let j=0;j<3;j++)halo(offset(p,0,-b*20+j*7),16-j*3,j===1?gold:hot,a,.47,0,TAU,1.8);glyph('leaf',gold);break;
        // Monarch: hinged wings, laurel facets and radial siege apertures.
        case 'M01':detour();block(5);glyph('crown');break;
        case 'M02':for(const s of [-1,1])mark(offset(p,10*s,-13-9*b),'pennant',s<0?hot:edge,edge,a);pulse();break;
        case 'M03':block(6);for(const s of [-1,1])for(let j=0;j<3;j++)cut(offset(p,s*9,j*4),offset(p,s*(28-4*j),-16+7*j),3.6,hot,a);break;
        case 'M04':for(const s of [-1,1])cut(offset(p,s*11,11),offset(p,s*11,-26*b),3.6,s<0?edge:hot,a);glyph('thunder');break;
        case 'M05':detour();cut(ray(p,d,-26),ray(p,d,22*b),6,gold,a);chevrons(p,hot,d);break;
        case 'M06':detour();cleave(d-.92,30);crescent(p,d+.67,20,3,edge,a);break;
        case 'M07':detour();for(let j=0;j<2;j++)crescent(p,j*PI+5*b,28,7,hot,a,2.91,.61);break;
        case 'M08':ring(25,hot,4);cleave(d+.76,28,0,light);break;
        case 'M09':detour();burst(gold,1.26,2.7);if(!index)block(4,hot,valid(c.arrival)?project(c.arrival,17):start);break;
        case 'M10':for(let j=0;j<3;j++)crescent(ray(p,d,-14),d,13+j*8+6*b,4.7,j===1?light:hot,a,1.93);break;
        case 'M11':detour(edge);cleave(d-.31,32,0,gold,3.65);break;
        case 'M12':detour();link(white);lock(18);ring(11,edge,8);break;
        case 'M13':link(hot,'straight',4.8,ray(anchor,d-PI/2,6),p);
          if(q>=.15)link(light,'straight',2.1,ray(anchor,d+PI/2,6),p);burst(gold,.9);break;
        case 'M14':for(const sign of [-1,1])cut(ray(p,d+PI/2,sign*19),p,4,gold,a);bind(4,edge);break;
        case 'M15':for(let j=0;j<4;j++)chevrons(p,j%2?hot:light,d+j*PI/2,1);pulse();break;
        case 'M16':lock(21);bind(4);glyph('chain');break;
        case 'M17':for(let j=0;j<3;j++)crescent(p,j*TAU/3-2*b,21,7,edge,a,1.97);link(hot,'drain');break;
        case 'M18':link(edge,'drain',3);ring(14,hot,6);cut(offset(p,-15,14),offset(p,15,-14),4,gold,a);break;
        case 'M19':link(mint,'lob',2);glyph('cross',mint);crescent(p,b*TAU,22,4,gold,a,4.22,.52);break;
        case 'M20':block(8);glyph('wing',gold);pulse(edge);break;
      }
      if(valid(item.end)){
        const end=project(item.end,12);
        line(p,end,1.4,hot,.57*a);chevrons(end,light,heading(p,end),1);
      }
    }
  }

  // Physical strikes use the same attackFitting hand and six-take stance as
  // the rig. No centre-to-target gun line is ever used by a melee family.
  // Project the member's actual firing shoulder. The group tile may be
  // half a cell away from the gun, especially while turning or in traffic.
  function shoulder(i,u,m,scale){
    const n=i?.actorsByUnit?.get(u)?.platoon?.find(v=>v.index===m.index);
    if(!n?.pivot.visible||!n.deck?.matrixWorld||!n.h)return;
    const p=n.deck.position.clone().set(0,n.h*.62,0).applyMatrix4(n.deck.matrixWorld).project(i.camera);
    return {x:(1+p.x)*i.w/(2*scale),y:(1-p.y)*i.h/(2*scale)};
  }
  // The plane of a parry and the glancing tangent are shared with the
  // incoming weapon. Both use the public contact, never a live actor pose.
  function surface(p,d,result){
    if(result==='intercept')return ray(p,d,-14);
    if(result==='graze')return ray(p,d+PI/2,11);
    return p;
  }
  // Thin off-axis vapour follows the tracer. No extra projectile, flash,
  // or extension beyond either end, including when shooting into a block.
  function slipstream(art,path,d,gain,family,hand,phase,shadow,col,light){
    if(phase>=.82)return;
    const u=phase/.82,fade=1-u*u;
    const start=.035+.43*out(u),end=.93-.15*u;
    for(const sign of [-1,1]){
      const dir=sign*hand;
      const at=(f,h)=>ray(path(f),d+PI/2,dir*h*gain);
      const k=sign>0?1:.71;
      const begin=at(start,1.8+2*u),tip=at(end*k,2+u);
      const lift=family==='A'?4.6:family==='B'?2.8:family==='M'?1.7:.45;
      const bend=dir*lift*gain*fade;
      art.facet(begin,tip,2.7*gain*k*fade,bend,shadow,.5*fade);
      art.facet(at(start+.06,2.3+u),tip,1.24*gain*k*fade,bend,sign===1?light:col,.84*fade);
    }
  }
  function attack(event,age,id,role,team,env,heal=false,member,contact){
    const {art,project,reduced,compact}=env;
    const {pixel,line,cut,halo,sparks,crescent,glow}=art;
    const spec=globalThis.CoriumChoreography?.[id],take=event.take||0;
    const n=id&&globalThis.CoriumAttackPose?globalThis.CoriumAttackPose(id,event.deployment,take):take%6;
    const hand=spec?.hands?.[n]??spec?.hand??(take%2?1:-1);
    const melee=spec?.melee??(event.melee===true||event.kind==='근접'||event.rng===1||role==='guard'||role==='rush');
    const kind=spec?.kinds?.[n]||spec?.kind||(melee?role==='guard'?'shield':'close':role==='fire'?'lob':role==='sniper'?'aim':'shot');
    const from={x:event.sx??event.x,y:event.sy??event.y},to=contact||{x:event.tx,y:event.ty};
    if(!valid(from)||!valid(to))return;
    const origin=member??project(from,id?21:role==='carrier'?22:14),p=project(to,id?17:14);
    const d=heading(origin,p),r=hypot(p.x-origin.x,p.y-origin.y);
    const family=id?.[0]||teams[team]||'U';
    const [base,shadow,light]=colors[family]||colors.U;
    const col=heal?mint:base,span=event.duration||(melee?.31:.25),q=age/span,a=1-q*q;
    if(!(q>=0&&q<1))return;
    const src=ray(ray(origin,d,min(id?11:6,r*.25)),d+PI/2,hand*(id?4:2));
    const gain=reduced?1.16:env.crowded?1.14:compact?1.28:id?1.46:1.3;
    if(event.result==='blocked'){
      // Interrupted at the grip. Do not draw a projectile past the cover.
      line(ray(src,d+PI/2,-5*gain),ray(src,d+PI/2,5*gain),2.6*gain,arcBlue,a);return;
    }
    const miss=event.result==='miss'||event.result==='evade';
    const result=contact?.result??event.result;
    const axis=id?heading(project(from,17),p):d;
    const target=miss?ray(p,d+PI/2,hand*11):surface(p,axis,result);
    if(reduced){pixel(src,5,col,a);if(!miss&&!contact)pixel(target,4,light,a);return}
    if(heal){
      const h=mix(src,target,out(q));line(src,h,1.8*gain,mint,a);pixel(h,5*gain,white,a);return;
    }
    if(melee){
      const k=(id?1:.72)*gain,at=ray(target,d,-7*k);
      if(result==='intercept'||result==='graze'){
        // A stopped blade recoils. Only the amber tangent continues on a
        // graze. Never run a full crescent through a guarded body.
        const stop=result==='intercept',u=clamp(age/.18);
        const edge=f=>ray(ray(target,axis,(-22*(1-f)-(stop?9:0)*out(u))*k),
          axis+PI/2,hand*(1-f)*(kind==='sweep'?13:4)*k);
        art.ribbon(edge,u*.65,1,5,6*k,col,1-u);
        if(!compact)art.ribbon(edge,u*.65,1,5,1.9*k,light,1-u);
        return;
      }
      if(!compact&&id&&kind!=='shield'&&kind!=='pole'&&kind!=='thrust'&&kind!=='slam'){
        const swing=d+hand*(out(q)-.49)*(kind==='sweep'?1.67:.9);
        art.trail(ray(at,d,-10*k),swing,hand,(kind==='sweep'?24:17)*k,q,col,light);
      }
      if(kind==='sweep'){
        const turn=d+hand*(out(q)-.49)*1.67;
        const pivot=ray(at,d,-10*k),width=(1-.72*q)*k;
        if(spec?.weapon==='claw'){
          for(const sign of [-1,1])crescent(pivot,turn+sign*(1-q)*.25,(20+sign*2)*k,3.5*width,col,a,1.7,.91);
        }else{
          // The leading edge is already at contact on the hit frame.
          // Pull the tail through it as the wrist turns into recovery.
          const u=clamp(q*1.22),lead=out(u)*1.46;
          const blade=f=>ray(pivot,d+hand*(lead-(1-f)*(1.36-.79*u)),(18+6*f)*k,.94);
          const n=compact?5:10;
          art.ribbon(blade,0,1,n,10*width,ink,.65*(1-u));
          art.ribbon(blade,0,1,n,7*width,col,1-u*u);
          art.ribbon(blade,.17,1,n,2.5*width,light,1-u*u);
        }
      }else if(kind==='pole'||kind==='thrust'){
        cut(ray(target,d,-23*k),ray(target,d,9*k*(1-q)),3.6*k,col,a);
      }else if(kind==='slam'){
        cut(offset(at,0,-19*k*(1-q)),ray(at,d,8*k),6*k,col,a);
        halo(offset(at,0,11),(9+15*out(q))*k,col,a,.51,0,TAU,2.2*k,10);
      }else if(kind==='shield'){
        crescent(ray(at,d,-7*k),d,12*k+7*out(q)*gain,6*k,col,a,1.86);
      }else{
        cut(ray(at,d+.36*hand,-12*k),ray(at,d,8*k),4.3*k,col,a);
      }
      if(!compact&&!miss&&q<.81){
        // Form the negative edge of a cut, including close-range squad weapons.
        const u=q/.81,force=(1-u*u)*k;
        const across=kind==='sweep'||kind==='close';
        const dir=kind==='slam'?PI/2:d;
        for(const sign of [-1,1]){
          const bend=hand*(across?8:2)*force;
          const side=sign*(across?6:4)*k;
          const h=ray(ray(at,dir,-(13-7*u)*k),dir+PI/2,side);
          const z=ray(ray(at,dir,(3+8*out(u))*k),dir+PI/2,side*1.4);
          art.facet(h,z,2.65*force,bend,sign===hand?light:col,.83*(1-u));
        }
      }
      // Debris only comes from the resolved receipt. A blade passing an
      // empty cell or deflecting off guard cannot emit a second hit.
      return;
    }
    // Direct fire lands on the stamped simulation tick. An after-trace
    // closes behind it. Arrows, orbs and shells get a brief visible arc.
    // Squad damage and its audio are stamped on discharge. Show the
    // ballistic after-trace immediately; only elite shells have flight time.
    const delay=id?flightTime(kind):0,arc=delay>0;
    const t=arc?clamp(age/delay):1,advance=arc?t*(1.24-.24*t):1;
    const tail=arc?max(0,advance-.62*(1-q)):out(q*1.34);
    const height=kind==='lob'?min(27,r*.31):kind==='bow'?6:0;
    const path=f=>{
      const z=mix(src,target,f);
      if(kind==='spell')return ray(z,d+PI/2,hand*5*sin(f*PI));
      return offset(z,0,-4*height*f*(1-f));
    };
    const tip=path(advance),basePos=path(tail);
    const metal=tracer(spec,light);
    if(!compact&&!miss&&r>32&&kind!=='lob'&&!arc){
      slipstream(art,path,d,gain,family,hand,q,shadow,col,light);
    }
    if(!compact&&!id&&kind==='lob'&&!miss&&q<.76){
      const fade=1-q/.76;
      art.ribbon(path,tail,advance,8,7.4*gain,shadow,.65*fade);
      art.ribbon(path,tail,advance,8,4.7*gain,col,.94*fade);
    }
    if(!compact&&id&&arc){
      const part=mix(project(from,0),project(to,0),advance);
      if(t<1)art.ground(part,6*gain,ink,.29*(1-.61*sin(t*PI)));
      art.ribbon(path,tail,advance,7,(kind==='spell'?9:6)*gain,col,.46*a);
      if(kind==='spell')glow(tip,10*gain,metal,.62*a);
    }
    if(!compact&&id&&!arc&&!miss){
      const vent=clamp((q-.18)/.82);
      if(vent>0&&vent<1){
        // Venting steam drifts up from the muzzle after the flash. A
        // spent case tumbles on a separate parabola over the shoulder.
        const plume=f=>offset(ray(src,d,3+11*f),hand*sin(f*4+take)*3,-15*f*f);
        art.ribbon(plume,vent*.73,vent,5,6+6*vent,'#d9e9f5',.32*sin(vent*PI));
        if(spec&&(spec.weapon==='rifle'||spec.weapon==='heavy'||spec.weapon==='dual')){
          const eject=offset(ray(src,d+hand*2.16,17*vent),0,14*vent*vent-27*vent*(1-vent));
          line(eject,ray(eject,d+9*vent,3),1.48,gold,1-vent*vent);
        }
      }
    }
    if(!compact&&!((member||id)&&env.native)&&q<.41&&kind!=='bow'&&kind!=='spell'){
      const flame=1-q/.41,radius=(id?14:10)*flame*gain;
      glow(src,radius*1.35,col,.56*flame);
      art.poly([ray(src,d,-1),ray(src,d+.62,radius*.49),ray(src,d,radius),
        ray(src,d-.55,radius*.42)],light,.85*flame);
      cut(ray(src,d+PI/2,-5*gain*flame),ray(src,d+PI/2,5*gain*flame),2.2*gain*flame,white,flame);
    }
    if(!compact&&env.native&&(member||id)&&kind!=='bow'&&kind!=='spell'&&q<.48){
      // The Unity muzzle mesh owns the ignition. Strip two jets off its
      // flanks and leave the core transparent, even in a three-rifle salvo.
      const u=q/.48,f=1-u*u;
      for(const sign of [-1,1]){
        const theta=d+sign*(.43+.31*u);
        const z=ray(src,theta,min(r*.48,(8+10*out(u))*gain));
        art.facet(ray(src,theta,3+3*u),z,2.7*gain*f,sign*1.55,sign===hand?light:col,.89*f);
      }
    }
    if(kind==='aim'){
      const fade=(1-q)**1.8;
      const pinch=out(q*.82);
      line(path(pinch),target,3.5*gain,shadow,.63*fade);line(path(pinch),target,1.5*gain,light,.96*fade);
      if(!compact&&id&&q<.58&&r>38){
        const jet=f=>ray(path(f),d+PI/2,hand*3.4*sin(f*TAU)*sin(PI*f)*(1-q));
        art.ribbon(jet,pinch*.72,1,8,3.8*gain,metal,.66*fade);
      }
    }else if(kind==='spell'){
      for(let j=1;j<=4;j++)pixel(path(max(0,advance-j*.087)),(5-j)*gain,j%2?col:white,a*.8);
      halo(tip,5*gain,col,a,.81,0,TAU,1.5*gain,6);
    }else if(kind==='lob'){
      art.ribbon(path,tail,advance,6,3.1*gain,metal,a);
      if(t<1)pixel(tip,7*gain,shadow,a);
    }else if(kind==='bow'){
      const direction=heading(path(max(0,advance-.12)),tip);
      art.ribbon(path,tail,advance,6,2.5*gain,col,a);
      if(t<1)for(const sign of [-1,1])line(tip,ray(tip,direction+PI+sign*.43,8*gain),1.5*gain,light,a);
    }else{
      if(tail<.995){
        if(!compact&&id&&r>38)art.ribbon(path,tail*.74,1,4,9*gain,shadow,.36*a);
        cut(basePos,tip,(id?2.05:1.45)*gain,col,a);
      }
      // Offset tracer strips within a single stamped salvo. They meet at
      // the same receipt; no extra target flashes, damage or action clocks.
      const salvo=spec?.salvo||1,spacing=salvo===3?.055:.074;
      if(!compact)for(let j=1;j<salvo;j++){
        const u=(age-spacing*j)/(spec.weapon==='heavy'?.15:.095);
        if(u<0||u>=1)continue;
        const track=f=>ray(path(f),d+PI/2,(j===1?-hand:hand)*20*f*(1-f));
        cut(track(clamp(u*1.48-.48)),track(clamp(u*1.48+.07)),2.05*gain,gold,1-u*u);
      }
    }
    if(arc?t<1:!miss&&!contact)pixel(tip,(id?4:3)*gain,white,a*(1-q));
  }
  const echoByCue=new WeakMap();
  function isolated(c,state){
    if(typeof c.echo==='boolean')return c.echo;
    if(echoByCue.has(c))return echoByCue.get(c);
    const target=c.points?.[0]||c;
    // resolve784 uses the Chebyshev neighbourhood of the victim. Include
    // occupied diagonals and same-cell allies. Sample once, never re-evaluate
    // after a subsequent move while the echo is finishing.
    // A casualty is removed before the frame is painted. The battle keeps
    // its logical tile in the same-tick receipt until the contact fades.
    const candidates=new Set([...(state.captains||[]),...(state.troops||[])]);
    const hitAt=new Set();
    if(state.damageCues?.[Symbol.iterator])for(const [u,receipt] of state.damageCues){
      if(u&&receipt?.at===c.at){candidates.add(u);hitAt.add(u)}
    }
    const nearby=[...candidates].filter(u=>
      u.side!==c.side&&!u.hidden&&(hitAt.has(u)||(u.id?u.live:u.hp>0))&&
      max(abs(u.x-target.x),abs(u.y-target.y))<=1);
    const victim=nearby.find(u=>target.x===u.x&&target.y===u.y);
    const wall=(x,y)=>state.wallCells?.has?.(y*(state.boardSize||10)+x)||
      state.obstacles?.some(p=>p[0]===x&&p[1]===y)||state.mines?.some(p=>p[0]===x&&p[1]===y);
    const solo=!!victim&&!nearby.some(u=>u!==victim&&!(u.x!==target.x&&u.y!==target.y&&
      wall(u.x,target.y)&&wall(target.x,u.y)));
    echoByCue.set(c,solo);return solo;
  }
  const hitStyle={
    graze:[gold,.245],intercept:[arcBlue,.255],predicted:['#ff81b5',.46],hit:['#ff775e',.295]
  };
  function receipt(data,where,t,env,hull=false){
    if(!(t>=0&&t<.46)||!valid(where)||data.loss===0)return;
    const {project,art,reduced,compact}=env,{glow,cut,halo,crescent,sparks,pixel,line}=art;
    const key=data.result;
    if(key==='evade'||key==='miss')return;
    const [col,span]=Object.hasOwn(hitStyle,key)?hitStyle[key]:hitStyle.hit;
    const spec=globalThis.CoriumChoreography?.[data.weaponId];
    const take=spec&&globalThis.CoriumAttackPose?globalThis.CoriumAttackPose(data.weaponId,data.serial,data.stroke||0):0;
    const kind=spec?.kinds?.[take]||spec?.kind;
    const wait=reduced?0:flightTime(kind);
    const progress=(t-wait)/min(.46-wait,span);
    if(progress<0||progress>=1-1e-9)return;
    // Compress only the first few milliseconds of a predicted impact,
    // then let the shards outrun the fading centre. Never pause the game.
    const q=key==='predicted'&&!reduced?progress*progress*(2-progress):progress;
    const p=project(where,hull?22:17),a=(1-q)**.67;
    const src=valid(data.from)?data.from:{x:data.sx,y:data.sy};
    const d=valid(src)?heading(project(src,17),p):-.53;
    if(reduced){
      // Still, small and legible without color: notch, slash, diamond, cross.
      if(key==='intercept'||key==='blocked'){
        for(const side of [-1,1])line(offset(p,0,4),offset(p,side*7,-4),2.5,arcBlue,a);
      }else if(key==='graze')line(offset(p,-7,4),offset(p,7,-4),2.5,col,a);
      else if(key==='predicted'){halo(p,9,col,a,1,0,TAU,2.5,4);pixel(p,4,white,a)}
      else for(const side of [-1,1])line(offset(p,-5,side*5),offset(p,5,-side*5),2.5,col,a);
      return;
    }
    const gain=env.crowded?1.16:compact?1.32:1.5;
    if(key==='intercept'||key==='blocked'){
      const front=surface(p,d,'intercept'),u=out(q),height=(13+7*u)*gain;
      const vertex=(x,y)=>ray(ray(front,d,x),d+PI/2,y);
      const apex=vertex(3*u,0),back=vertex(13+u,0);
      glow(front,(19-6*q)*gain,arcBlue,.66*a);
      for(const side of [-1,1]){
        const wing=vertex(6+5*u,side*height),rim=vertex(2+3*u,side*height*.63);
        art.poly([apex,rim,wing,back],side<0?'#358fff':'#064c9c',.58*a);
        line(apex,rim,4*gain,arcBlue,a);line(rim,wing,2.4*gain,arcBlue,a);
        if(!compact)line(apex,rim,2.4,white,a);
      }
      // The deflected glints return toward the attacker.
      sparks(front,d+PI,q,arcBlue,a,3,5,2.44,24*gain);return;
    }
    if(key==='graze'){
      const at=surface(p,d,key),u=out(q);
      const slip=f=>ray(ray(at,d,(-13+42*f)*gain),d+PI/2,7*f*f*gain);
      const head=.54+.46*u;
      art.ribbon(slip,q*.76,head,6,7*(1-q)*gain,ink,.7*a);
      art.ribbon(slip,q*.81,head,6,4.8*(1-q)*gain,gold,a);
      if(!compact)art.ribbon(slip,q*.95,head,6,2*(1-q)*gain,white,a);
      sparks(at,d+.28,q,gold,a,1,3,.82,26*gain);return;
    }
    const crit=key==='predicted',size=(crit?20:hull?18:16)*(1-.72*q)*gain;
    const hand=spec?.hands?.[take]??1;
    const heavy=kind==='slam'||kind==='shield'||kind==='lob';
    const piercing=kind==='pole'||kind==='thrust'||kind==='bow'||kind==='aim'||kind==='shot';
    const axis=kind==='sweep'?d+hand*1.12:kind==='slam'?PI/2:d;
    const seed=(data.take||0)+take*7+where.x*1.137+where.y*1.81;
    // A directional chip fan falls away from the receipt. Critical strikes
    // leave a second thin hot edge during the decay, never a second flash.
    if(!compact&&(heavy||crit||hull)){
      const foot=project(where,1),heat=1-out(q);
      art.ground(foot,19+23*out(q),crit?rose:col,.49*a);
      if(!hull)scatter(env,foot,d,q,seed,crit?1.64:1.26);
      const blast=heavy?-PI/2:axis;
      for(let j=0;j<5;j++){
        const angle=blast+(j-2)*.61+.18*sin(seed+j);
        const length=13+12*abs(cos(j*4.7+seed));
        const pos=offset(ray(foot,angle,length*out(q)),0,-32*q*(1-q)+10*q*q);
        const spin=angle+q*(j%2?5:-4),size=(1.2+1.32*abs(sin(j+seed)))*a;
        art.poly([ray(pos,spin,size*1.9),ray(pos,spin+2.4,size),ray(pos,spin-1.8,size)],
          j%2?ink:col,.8*a);
      }
      if(crit){
        const edge=axis+hand*1.06;
        cut(ray(p,edge,-22*heat),ray(p,edge,24+13*q),2.7*a,gold,a);
        // A single hot fracture separates into four bent edges, revealing
        // the recipient through the opening instead of covering the body.
        const lift=out(q),radius=9+27*lift;
        for(let j=0;j<4;j++){
          const bearing=d+PI*.5*j+hand*.37*lift;
          const centre=ray(p,bearing,radius,.79);
          const l=ray(p,bearing-.53*(1-q),radius*.69,.79),r=ray(p,bearing+.53*(1-q),radius*.69,.79);
          art.poly([l,centre,r,ray(p,bearing,radius-6*a,.79)],rose,.91*a);
          line(l,centre,2,white,heat);
        }
        glow(p,24*heat,white,.41*heat);
      }
    }
    glow(p,size*1.29,col,.54*a);
    if(heavy){
      const floor=offset(p,0,7),r=(6+14*out(q))*gain;
      for(const side of [-1,1])halo(floor,r,col,a,.48,side*PI/2-1,2,2.5*gain*(1-q),8);
      cut(ray(p,axis,-size*.55),ray(p,axis,size*.78),size*.33,col,a);
    }else if(kind==='sweep'||piercing){
      cut(ray(p,axis,-size*.74),ray(p,axis,size*1.34),size*.19,col,a);
      if(!compact)cut(ray(p,axis+1.55,-size*.5),ray(p,axis+1.55,size*.51),size*.11,white,a);
    }else if(kind==='spell'){
      for(const side of [-1,1])crescent(p,d+side*PI/2,(6+10*out(q))*gain,3*gain,col,a,1.75,1);
    }else{
      for(const angle of [d+.63,d-.83])cut(ray(p,angle,-size*.85),ray(p,angle,size),size*.2,col,a);
    }
    if(hull||crit&&compact)halo(p,(7+17*out(q))*gain,crit?gold:col,a,.76,d+q*.7,TAU,2.1*gain,8);
    // A hot diamond opens for three ticks, then leaves room for the
    // victim's recoil and separating chips. No second impact on the tracer.
    const hot=clamp(1-(t-wait)/.14),radius=(piercing?10:7)*hot*gain;
    if(!compact&&!heavy&&!crit&&!hull){
      // Two short slivers separate along the weapon axis. The centre
      // clears while the edges keep moving through the normal hit tail.
      const u=out(q);
      for(const side of [-1,1]){
        const drift=axis+side*(piercing?.31:.72);
        const edge=f=>ray(p,drift+side*.18*f,5+19*u+13*f);
        art.ribbon(edge,.68*q,1,4,4.6*(1-q),col,.86*a);
      }
    }
    if(!compact&&q>.012&&q<.9){
      // A broken pressure front skims the surface and separates as the
      // flash dies. Keep the body, health bar and hit symbol unobscured.
      const foot=project(where,hull?12:2);
      const lift=out(q),force=crit?1.42:heavy||hull?1.23:1;
      const r=(7+20*lift)*force,fade=out(8*q)*(1-(q/.9)**2);
      const spray=crit?gold:col;
      if(!(heavy||crit||hull))art.ground(foot,r*.91,spray,.32*fade);
      for(const sign of [-1,1]){
        const drift=axis+sign*(.77+.27*q),far=ray(foot,drift,r,.52);
        const heel=ray(foot,drift+sign*.83,r*.8,.52);
        art.facet(heel,far,4.1*force*fade,-sign*1.64,ink,.58*fade);
        art.facet(heel,far,2.35*force*fade,-sign*1.82,spray,fade);
        const shard=ray(p,axis+sign*(piercing?.29:.61),r*1.19,.9);
        art.facet(mix(p,shard,.42+.5*q),shard,2.3*force*fade,sign,white,.92*fade);
      }
    }
    if(hot>0)art.poly([ray(p,axis,-radius),ray(p,axis+PI/2,radius*.61),
      ray(p,axis,radius*1.35),ray(p,axis-PI/2,radius*.61)],white,hot);
    sparks(p,heavy?-PI/2:axis,q,crit?gold:col,a,seed,crit?9:heavy?7:5,
      piercing?1.16:heavy?2.96:kind==='sweep'?2.23:4.9,(crit?30:heavy?24:19)*gain);
  }
  const validSkill=/^P[UBAM](0[1-9]|1[0-9]|20)$/;
  function draw(g,e,view,time,shots=[],renderer){
    if(!g||!e?.point||!view||!Number.isFinite(time))return;
    const clock=globalThis.CoriumEffects?.forScene(view);
    const since=cue=>clock?clock.age(cue,time):cue==null?Infinity:time-(cue.at??cue);
    const caps=view.captains||[],troops=view.troops||[],cues=view.skillCues||[];
    const scale=e.scale||1,options=globalThis.CORIUM_VIEW;
    const reduced=!!e.reduced;
    // Reserve space for silhouettes in a volley. Count only live visual
    // records; planned orders and stale command receipts never scale FX.
    let pressure=0;
    for(const c of cues){
      if(pressure>=8)break;
      const age=since(c);
      if(c&&age>=0&&age<.62&&validSkill.test(c.id))
        pressure+=c.phase==='cast'?1:2+min(3,(c.points?.length||1)-1);
    }
    if(view.damageCues?.size&&view.damageCues.entries)for(const [u,r] of view.damageCues.entries()){
      if(pressure>=8)break;
      const age=since(r);
      if(u&&!u.hidden&&age>=0&&age<.3)pressure++;
    }
    // Remote snapshots can omit shots entirely. Count actual member
    // discharges too; held commands and stale strikes add no pressure.
    if(pressure<8)for(const unit of troops){
      if(!unit||unit.hidden)continue;
      for(const m of unit.members||[]){
        if(!m?.strike)continue;
        const age=since(m.strike);
        if(age>=0&&age<m.strike.duration)pressure++;
      }
      if(pressure>=8)break;
    }
    const crowded=pressure>=8||shots?.length>12;
    const compact=crowded||reduced||options?.particles===false||options?.quality==='low';
    const project=(p,h)=>{const v=e.point(p.x,p.y);return {x:v.x/scale,y:v.y/scale-h}};
    const region=min(3,max(0,floor(((e.stage||view.stageId||1)-1)/5)));
    const env={art:brush(g,e,compact),project,compact,reduced,crowded,native:!!renderer?.stagePresented,renderer,scale,region};
    // Magnify local strokes, never the gap between world positions. All
    // link endpoints, chain jumps, movement arrows and ground lights stay
    // anchored to the projections in the original camera. Cast footprints
    // keep their original radii, independent of the release artwork.
    const skillScale=reduced?1.16:crowded?1.2:compact?1.36:1.52;
    const release=cues.length?{...env,skillScale,art:brush(g,{scale:scale*skillScale},compact),
      project(p,h){
        const v=e.point(p.x,p.y);
        return {x:v.x/(scale*skillScale),y:(v.y/scale-h)/skillScale};
      }}:null;
    g.save();
    try{
      g.scale(scale,scale);g.imageSmoothingEnabled=false;g.lineCap='butt';g.lineJoin='bevel';
      const issued=new Map(),received=new Set(),repaired=new Set();
      const team=u=>u.faction||view.teams?.[u.side];
      const lane=u=>u.side+'/'+u.lane;
      // Local receipts may carry only the attacker's deployment serial.
      // Recover the actual weapon and take from the same public strike.
      // Empty tiles, skill casts and later attacks cannot claim its flash.
      const impacts=[],direct=new Map();
      const recipient=u=>u.deployment!=null?'elite/'+u.deployment:
        !u.id&&u.lane!=null?'troop/'+lane(u):u;
      function collect(hit,where,age){
        const owner=hit.serial!=null&&caps.find(v=>v.deployment===hit.serial&&
          !v.hidden&&v.strike?.at===hit.at&&v.strike&&v.strike.at>=(v.entryAt??0));
        if(owner){
          const r=owner.strike;
          if(!hit.weaponId)hit={...hit,weaponId:owner.id,stroke:r.take};
          // A splash shares this serial and timestamp. Only route the
          // weapon to its own primary victim, never through bystanders.
          if(valid(where)&&hit.loss!==0&&(!r.result||r.result===hit.result)){
            const prev=direct.get(r),dist=p=>max(abs(r.tx-p.x),abs(r.ty-p.y));
            if(dist(where)<1&&(!prev||dist(where)<dist(prev)))
              direct.set(r,{x:where.x,y:where.y,result:hit.result});
          }
        }
        impacts.push({hit,where,age});
      }
      if(view.damageCues?.[Symbol.iterator])for(const [u,r] of view.damageCues){
        const age=since(r);
        if(!u||u.hidden||!(age>=0&&age<.46)||!(r.amount>0||r.sacrifice>0||r.protected))continue;
        received.add(recipient(u));
        const contacts=r.contacts?Object.values(r.contacts):[];
        if(contacts.length)for(const hit of contacts)collect(hit,valid(hit)?hit:r,age);
        else collect(u.impact?.at===r.at?u.impact:r,valid(r)?r:u,age);
      }
      for(const list of [caps,troops])for(const u of list){
        const h=u?.impact;
        // A bare marker may also be produced by an unsuccessful shot.
        if(!h||u.hidden||received.has(recipient(u))||h.at<(u.entryAt??0)||h.loss===0||
            !(h.loss>0||Object.hasOwn(hitStyle,h.result)))continue;
        const age=since(h);
        if(age>=0&&age<.46)collect(h,valid(h)?h:u,age);
      }
      // shots.life is decremented once in the birth tick. Match that
      // 50 ms skew to the owner's lane rather than rounding a target/time
      // key, which double-painted one squad and swallowed nearby volleys.
      const sameShot=(shot,r,age)=>r&&abs((view.elapsed??time)-r.at-age)<.051&&
        r.tx===shot.tx&&r.ty===shot.ty;
      for(const troop of troops){
        if(troop.hidden)continue;
        for(const m of troop.members||[]){
          const r=m.strike,age=since(r);
          if(!r||!(age>=0&&age<r.duration))continue;
          const aid=troop.role==='support'&&troops.some(v=>v.side===troop.side&&v.healedAt===r.at&&v.x===r.tx&&v.y===r.ty);
          const shot=!aid&&troop.strike?.at===r.at?troop.strike:r;
          if(!aid&&troop.lane!=null){
            const key=lane(troop);
            if(!issued.has(key))issued.set(key,[]);
            issued.get(key).push(shot);
          }
          attack(shot,age,null,troop.role,team(troop),env,aid,shoulder(renderer,troop,m,scale));
        }
      }
      // The renderer supplies shots with remaining lifetime. The network
      // snapshot can omit that array, but still carries the public strike.
      for(const shot of shots||[]){
        if(!shot||!(shot.duration>0&&shot.life>0))continue;
        const age=shot.duration-shot.life;if(age<-.0001)continue;
        if(shot.eliteId){
          const u=caps.find(v=>v.id===shot.eliteId&&v.side===shot.side&&
            (shot.deployment==null||shot.deployment===v.deployment));
          if(u?.hidden)continue;
          if(sameShot(shot,u?.strike,age))continue;
        }else if(!shot.counter&&issued.get(lane(shot))?.some(r=>sameShot(shot,r,age)))continue;
        const visibleAge=age+(clock?.offset(shot)||0);
        if(visibleAge<shot.duration)
          attack(shot,max(0,visibleAge),shot.eliteId,shot.counter?'carrier':null,shot.faction,env);
      }
      for(const u of caps){
        if(!compact&&view.phase==='action'&&!u.hidden&&u.live!==false&&u.windup&&valid(u)){
          const spec=globalThis.CoriumChoreography?.[u.id],beat=u.windup;
          const age=since(beat);
          if(spec&&age>=0&&age<beat.duration&&u.strike?.at!==beat.at){
            const q=age/beat.duration;
            const hand=spec.hand;
            const ready=wrist(env,u,hand,offset(project(u,19),hand*7,0));
            charge(env,ready,spec,q,false);
          }
        }
        const r=u.strike;
        if(!r||u.hidden||r.at<(u.entryAt??0))continue;
        const age=since(r);
        if(age>=0&&age<(r.duration||.31))attack({...r,deployment:u.deployment},age,u.id,u.role,team(u),env,false,null,direct.get(r));
      }
      for(const c of cues){
        if(!c||!validSkill.test(c.id)||!valid(c)||!['release','impact','cast'].includes(c.phase))continue;
        const age=since(c);if(!(age>=0&&age<.85))continue;
        if(c.phase==='cast'&&cues.some(v=>v?.phase==='release'&&v.id===c.id&&v.side===c.side&&v.caster===c.caster&&v.at>=c.at&&v.at<=time))continue;
        if(c.phase==='cast')signature(c,view,age,env,false);
        else{
          g.save();
          try{
            g.scale(skillScale,skillScale);
            signature(c,view,age,release,c.id==='PA05'&&c.phase==='release'&&isolated(c,view));
          }finally{g.restore()}
        }
        if(c.phase==='release'&&(c.glyph==='heal'||globalThis.CoriumChoreography?.[c.id.slice(1)]?.glyph==='heal')){
          for(const target of c.points||[c])if(valid(target))repaired.add(c.side+'/'+target.x+'/'+target.y+'/'+c.at);
        }
      }
      for(const {hit,where,age} of impacts)receipt(hit,where,age,env);
      for(const list of [caps,troops])for(const u of list){
        if(!u||u.hidden)continue;
        const age=since(u.healedAt);
        if(age>=0&&age<.58&&valid(u)&&!repaired.has(u.side+'/'+u.x+'/'+u.y+'/'+u.healedAt)){
          const q=age/.58,p=project(u,18+(reduced?0:17*out(q)));
          env.art.mark(p,'cross',mint,'#148776',1-q*q,1.45);
          if(!reduced)env.art.halo(project(u,3),10+9*out(q),mint,1-q,.5,0,TAU,1.65,12);
        }
      }
      for(const side of [0,1]){
        const hit=view.hullHits?.[side],age=since(hit),site=view.site?.[side];
        if(!(age>=0&&age<.42&&hit.amount>0)||!Number.isInteger(site))continue;
        const mid=((view.boardSize||e.boardSize||10)-1)/2;
        const p={x:mid+[0,1,0,-1][site]*(mid+.92),y:mid+[1,0,-1,0][site]*(mid+.92)};
        // Snap along the contacted face, keeping the flash on the hull.
        if(valid(hit.from)){
          const axis=site%2?'y':'x';p[axis]=max(mid-1.18,min(mid+1.18,hit.from[axis]));
        }
        receipt(hit,p,age,env,true);
      }
    }finally{g.restore()}
  }
  return Object.freeze({draw,active:true});
})();
