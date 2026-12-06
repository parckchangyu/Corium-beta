// CORIUM BETA v1.200 — native PixiJS VFX. Visuals only; time and targets are supplied by the combat presentation.
// No Canvas drawing, image baking, randomness, timers, or state mutations.
globalThis.CoriumPixiVfx=(()=>{
  const TAU=Math.PI*2,clamp=v=>Math.max(0,Math.min(1,v)),ease=v=>{v=clamp(v);return v*v*(3-2*v)};
  const mix=(a,b,t)=>a+(b-a)*t;
  const palette={
    C01:[0xffb447,0xfffaab,'cleave'], C02:[0xe9a45c,0xfff1b0,'shockwave'],
    C03:[0x8bdeed,0xf7fbbf,'dash'], C04:[0xff9e71,0xfff2c7,'knockback'],
    C05:[0xb18aff,0xe1d9ff,'bind'], C06:[0x67e9bc,0xe7ffdc,'heal'],
    C07:[0x66cde7,0xe2ffff,'barrier'], C08:[0x70e1b1,0xfff7b5,'boost'],
    C09:[0x78cede,0xedfff6,'evade'], FU01:[0x73cafa,0xe2ffff,'mark'],
    FU02:[0x73cad5,0xceffc1,'cover'], FB01:[0xcc8d55,0xffdaa2,'hook'],
    FB02:[0xff8a47,0xffdb86,'bomb'], FA01:[0x7ce2a3,0xd9ffc4,'grove'],
    FA02:[0x89e3a5,0xe2ffc1,'root'], SU01:[0x62d9ff,0xfff3b5,'orbital'],
    SU02:[0x72d8eb,0xe9fbff,'evac'], SB01:[0xfc8147,0xffed9a,'overdrive'],
    SB02:[0xe5a554,0xfff2ad,'trap'], SA01:[0xbe8ddf,0xbcffd5,'drain'],
    SA02:[0x70d9c4,0xe6c8ff,'swap']
  };
  const profiles=Object.freeze(Object.fromEntries(Object.entries(palette).map(([id,v])=>[id,Object.freeze({ink:v[0],edge:v[1],style:v[2]})])));
  const fleets={union:[0x77dafb,0xe4f8ff],black_comet:[0xff9455,0xfff0a5],astra:[0x7ee4b5,0xf3ffd0]};
  const passiveColors={cooperation:0x94e7ff,plunder:0xeeb6ff,resonance:0x8af4be,sacrifice:0xb5e9ff,pursuit:0xffde9f,splash:0xffad78,suppression:0xfbc578,aid:0xb3ffd0,screen:0x96e1e8,brace:0xa6d4ed,shell:0xc5e7ff,linked:0x92ddfd,drill:0xffc879,charge:0xffab70,sight:0xd0eafa,cargo:0xe5bcff,finish:0xffac9c,lone:0xffdcba,mine:0xdcacff,rage:0xffc2a1,medic:0xa1ffd7,workshop:0xffe1ab,root:0xa7f6aa};
  const seed=(n,i=0)=>{const a=Math.sin(n*127.1+i*311.7)*43758.5453;return a-Math.floor(a)};
  const color=v=>typeof v==='number'?v:typeof v==='string'&&/^#[0-9a-f]{6}/i.test(v)?parseInt(v.slice(1,7),16):0xe9f6ff;
  const pos=(e,p)=>e.point(p.x,p.y);
  const between=(a,b,t)=>({x:mix(a.x,b.x,t),y:mix(a.y,b.y,t)});
  const offset=(p,x,y)=>({x:p.x+x,y:p.y+y});
  const statsEmpty=()=>({vfxLayers:0,vfxParticles:0,vfxDraws:0,vfxSkills:[],vfxPasses:[]});
  function create(P){
    const layers=[],pool=[];let used=0,count=0,limit=900,draws=0,skills=new Set(),passes=new Set(),decor=true;
    function reset(view={}){
      for(let i=0;i<used;i++){const l=layers[i];if(l.batch?.particleChildren.length)l.batch.removeParticles(0,l.batch.particleChildren.length)}
      used=0;count=0;draws=0;skills=new Set();passes=new Set();
      decor=view.particles!==false&&!view.reduceMotion;limit=view.quality==='low'?320:900;
    }
    function layer(){
      let l=layers[used++];
      if(!l){const root=new P.Container(),light=new P.Graphics(),ink=new P.Graphics();light.blendMode='add';root.addChild(light,ink);l={root,light,ink,batch:null};layers.push(l)}
      l.root.setFromMatrix(new P.Matrix());l.root.alpha=1;l.light.clear();l.ink.clear();if(l.batch)l.batch.visible=false;return l;
    }
    function particle(l,p,ink,w,h,alpha,angle=0){
      if(!decor||count>=limit||!Number.isFinite(p.x+p.y+w+h+alpha+angle)||w<=0||h<=0||alpha<=0)return;
      if(!l.batch){l.batch=new P.ParticleContainer({texture:P.Texture.WHITE,dynamicProperties:{position:true,rotation:true,vertex:true,color:true}});l.root.addChild(l.batch)}
      l.batch.visible=true;
      const t=P.Texture.WHITE;let q=pool[count];if(!q){q=new P.Particle({texture:t,anchorX:.5,anchorY:.5});pool.push(q)}
      count++;q.x=p.x;q.y=p.y;q.anchorX=.5;q.anchorY=.5;q.scaleX=w/t.width;q.scaleY=h/t.height;
      q.rotation=angle;q.tint=ink;q.alpha=clamp(alpha);l.batch.addParticle(q);
    }
    function painter(l,e){
      const g=l.ink,gl=l.light,s=e.scale;
      const line=(points,ink,w=1,a=1)=>{if(points.length<2||a<=0||!points.every(p=>Number.isFinite(p.x+p.y)))return;g.moveTo(points[0].x,points[0].y);for(const p of points.slice(1))g.lineTo(p.x,p.y);g.stroke({color:ink,width:Math.max(.6,w*s),alpha:clamp(a),cap:'round',join:'round'});draws++};
      const poly=(points,ink,a=1)=>{if(a<=0||points.length<3)return;g.poly(points.flatMap(p=>[p.x,p.y])).fill({color:ink,alpha:clamp(a)});draws++};
      const ring=(p,r,ink,a=1,w=1.5,ratio=.53)=>{if(r<=0||a<=0)return;g.ellipse(p.x,p.y,r*s,r*s*ratio).stroke({color:ink,width:Math.max(.7,w*s),alpha:clamp(a)});draws++};
      const arc=(p,r,a,b,ink,w=2,alpha=1,ratio=.72)=>{if(r<=0||alpha<=0)return;const points=[];for(let i=0;i<=18;i++){const t=mix(a,b,i/18);points.push(offset(p,Math.cos(t)*r*s,Math.sin(t)*r*s*ratio))}line(points,ink,w,alpha)};
      const glow=(p,r,ink,a)=>{if(a<=0)return;for(const k of [1,.75,.5,.26])gl.ellipse(p.x,p.y,r*s*k,r*s*k*.65).fill({color:ink,alpha:clamp(a*.11)});draws+=4};
      const spark=(p,r,ink,a)=>{if(a<=0)return;const q=r*s;poly([offset(p,0,-q),offset(p,q*.23,-q*.2),offset(p,q*.72,0),offset(p,q*.23,q*.2),offset(p,0,q),offset(p,-q*.23,q*.2),offset(p,-q*.72,0),offset(p,-q*.23,-q*.2)],ink,a)};
      const burst=(p,t,ink,edge,n,r,seedKey=1,up=18)=>{if(e.reduced)return;for(let i=0;i<n;i++){const a=seed(seedKey,i)*TAU,d=(.25+seed(i+11,seedKey)*.75)*r*ease(t)*s;
        const x=p.x+Math.cos(a)*d,y=p.y+Math.sin(a)*d*.54-up*s*Math.sin(t*Math.PI)*( .5+seed(i,7)*.7);
        const z=(1.8+seed(i+3,seedKey)*2.6)*s*Math.max(.35,1-t*.65);particle(l,{x,y},i%3?ink:edge,z*(i%3?1:2.3),z,Math.min(1,(1-t)*2.4),a);
      }};
      const beam=(a,b,ink,edge,w,alpha)=>{line([a,b],ink,w*2.6,alpha*.20);line([a,b],ink,w,alpha*.9);line([a,b],edge,w*.33,alpha);glow(b,w*3,ink,alpha)};
      const reticle=(p,r,ink,edge,a,spin=0)=>{ring(p,r,ink,a,1.6,.82);for(let i=0;i<4;i++){const t=i*TAU/4+spin,dx=Math.cos(t),dy=Math.sin(t);line([offset(p,dx*r*s*.75,dy*r*s*.61),offset(p,dx*r*s*1.28,dy*r*s*1.04)],edge,1.8,a)}};
      const shield=(p,r,ink,edge,a)=>{const points=Array.from({length:6},(_,i)=>offset(p,Math.cos(i*TAU/6-Math.PI/2)*r*s,Math.sin(i*TAU/6-Math.PI/2)*r*s*1.10));poly(points,ink,.10*a);line([...points,points[0]],edge,1.8,a);glow(p,r,ink,a*.46)};
      const cross=(p,r,ink,a)=>{const k=r*s;line([offset(p,-k,0),offset(p,k,0)],ink,3,a);line([offset(p,0,-k),offset(p,0,k)],ink,3,a)};
      const diamond=(p,r,ink,a)=>{const k=r*s;poly([offset(p,0,-k),offset(p,k*.65,0),offset(p,0,k),offset(p,-k*.65,0)],ink,a)};
      const roots=(p,t,ink,edge,a)=>{for(let j=0;j<7;j++){const dx=(j-3)*5*s,r=(22+9*Math.cos(j*1.7))*s*ease(t);const q=[offset(p,dx*1.9,2*s),offset(p,dx*.6,-r*.34),offset(p,dx*1.15,-r*.70),offset(p,dx*.55,-r)];line(q,0x503c30,6,a);line(q,ink,3.4,a);line([q[2],q[3]],edge,1.1,a);diamond(q[3],2.5,edge,a)}};
      const tile=(p,ink,a)=>{if(e.preview&&(p.x<1||p.x>5||p.y<3||p.y>7))return;const q=e.tileOutline?e.tileOutline(p.x,p.y):[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]].map(([x,y])=>e.gridPoint(p.x+x,p.y+y));poly(q,ink,a*.12);line([...q,q[0]],ink,1.2,a)};
      return {line,poly,ring,arc,glow,spark,burst,beam,reticle,shield,cross,diamond,roots,tile,particle:(...args)=>particle(l,...args)};
    }
    function event(p,e,item,time){
      const rule=profiles[item.id],age=time-item.at;if(!rule||item.life<=0||age<0||age>=item.life)return;
      const t=clamp(age/item.life),f=ease(t),fade=1-ease((t-.52)/.48),{ink,edge,style}=rule;
      const a=pos(e,item.cue.src),b=pos(e,item.cue),arrival=pos(e,item.cue.arrival||item.cue),s=e.scale;
      const body=offset(b,0,-21*s),origin=offset(a,0,-20*s),rank=item.rank||1;
      const size=e.reduced?1:rank===3?1.55:rank===2?1.2:1;
      const k=(item.at*1000+item.id.charCodeAt(1)*19)|0;
      if(item.phase==='cast'){
        const q=style==='orbital'?b:origin;
        p.glow(q,14+16*f,ink,.6);p.reticle(q,16+9*(1-f),ink,edge,.8,f*.35);
        p.arc(q,21,-Math.PI/2,-Math.PI/2+TAU*Math.max(.02,f),edge,2.4,.94,.68);skills.add(item.id);return;
      }
      if(item.phase==='heal'){p.beam(origin,body,ink,edge,2,fade*.7);p.cross(offset(body,0,-19*f*s),6,edge,fade);p.burst(b,t,ink,edge,12,25,k,35);skills.add(item.id);return}
      if(item.phase==='contact'){p.shield(body,14+5*f,ink,edge,fade);p.spark(body,9*(1-t),edge,fade);skills.add(item.id);return}
      if(item.phase==='end'){p.ring(b,11+24*f,ink,fade);p.burst(b,t,ink,edge,15,34,k,12);skills.add(item.id);return}
      const impact=item.phase==='impact';
      if(!impact&&['shockwave','orbital','trap'].includes(style))return;
      if(style==='grove'&&impact){p.ring(b,12+24*f,ink,fade);p.burst(b,t,ink,edge,12,28,k,32);skills.add(item.id);return}
      skills.add(item.id);
      switch(style){
        case 'cleave':{const angle=Math.atan2(b.y-a.y,b.x-a.x);p.arc(body,35*size,angle-1.9,angle-1.6+2.5*Math.min(1,f*3),ink,9,fade*.65);p.arc(body,34*size,angle-1.9,angle-1.6+2.5*Math.min(1,f*3),edge,2.8,fade);p.spark(body,15*(1-t),edge,fade);p.burst(b,t,ink,edge,28,43,k);break}
        case 'shockwave':for(let j=0;j<3;j++){const u=clamp(t-j*.12);if(u>0)p.ring(b,9+55*u, j===1?edge:ink,fade*(1-u),3.4-j*.6)}p.glow(b,40,ink,fade*.9);p.burst(b,t,ink,edge,34,57,k,14);break;
        case 'dash':case 'evade':{const c=style==='evade'?(fleets[item.faction]||[ink,edge]):[ink,edge],q=between(a,b,Math.min(1,t*2.7));for(let j=0;j<5;j++){const u=clamp(t*3-j*.15),from=between(a,b,Math.max(0,u-.35)),to=between(a,b,u);p.line([offset(from,0,(-7-j*3)*s),offset(to,0,(-7-j*3)*s)],j%2?c[1]:c[0],2.5-j*.25,fade*.8)}p.ring(q,8+19*f,c[1],fade,2);p.burst(b,t,c[0],c[1],style==='evade'?12:20,32,k,7);break}
        case 'knockback':{const q=between(b,arrival,Math.min(1,f*2));p.beam(body,offset(q,0,-20*s),ink,edge,3,fade);p.ring(q,10+18*t,edge,fade,2.2);p.burst(b,t,ink,edge,18,32,k);break}
        case 'bind':for(let j=0;j<3;j++)p.arc(offset(body,0,(j-1)*9*s),18, t*TAU+j, t*TAU+j+Math.PI*1.7, j===1?edge:ink,3.2,fade,.37);p.glow(body,23,ink,fade*.8);break;
        case 'heal':p.beam(origin,body,ink,edge,2.5,fade*.65);for(let j=0;j<3;j++)p.cross(offset(body,(j-1)*10*s,-(9+f*20+j*5)*s),4,edge,fade);p.burst(b,t,ink,edge,16,24,k,35);break;
        case 'barrier':p.shield(body,21+6*f,ink,edge,fade);p.ring(b,22,ink,fade);p.burst(b,t,ink,edge,14,28,k);break;
        case 'boost':case 'overdrive':for(let j=0;j<3;j++){const y=-(18+j*9+f*20)*s;p.line([offset(b,-10*s,y+5*s),offset(b,0,y),offset(b,10*s,y+5*s)],j%2?edge:ink,2.8,fade)}p.glow(body,27*size,ink,fade);p.burst(b,t,ink,edge,style==='overdrive'?34:16,40*size,k,35);break;
        case 'mark':p.reticle(body,22-8*f,ink,edge,fade);p.line([offset(body,-15*s,(-14+28*f)*s),offset(body,15*s,(-14+28*f)*s)],edge,1.4,fade);break;
        case 'cover':p.ring(a,38+8*f,ink,fade,3);for(let j=0;j<4;j++)p.arc(a,38,TAU*j/4+.14,TAU*j/4+.93,edge,3,fade);break;
        case 'hook':{const q=between(origin,offset(arrival,0,-13*s),Math.min(1,t*2.5));const d=Math.hypot(q.x-origin.x,q.y-origin.y),n=Math.max(1,Math.ceil(d/(7*s)));for(let j=0;j<=Math.min(30,n);j++){const u=j/Math.max(1,Math.min(30,n)),r=between(origin,q,u);p.ring(r,4,j%2?edge:ink,fade,2,.65)}p.arc(q,9,0,Math.PI*1.5,edge,3,fade,.9);break}
        case 'bomb':case 'trap':if(!impact){const u=Math.min(1,t*3),q=between(origin,b,u);q.y-=26*s*4*u*(1-u);p.diamond(q,7,ink,fade);p.spark(offset(q,0,-5*s),5,edge,fade);break}
          p.glow(b,49*size,ink,fade);for(let j=0;j<5;j++){const an=j*2.4,r=(7+30*f)*s;p.glow(offset(b,Math.cos(an)*r,Math.sin(an)*r*.5-20*s*(1-t)),22*size,ink,fade)}p.ring(b,14+43*f,edge,fade,3);p.burst(b,t,ink,edge,64,72*size,k,30);break;
        case 'grove':{const u=Math.min(1,t*3),q=between(origin,b,u);q.y-=32*s*4*u*(1-u);p.diamond(q,8,ink,fade);p.glow(q,13,ink,fade);p.burst(q,t,ink,edge,16,25,k,25);break}
        case 'root':p.roots(b,Math.min(1,t*3),ink,edge,fade);p.burst(b,t,0x99724e,edge,24,37,k);break;
        case 'orbital':{const z=1-ease(age/.48),w=(10+22*z)*size*s;if(z>0){p.poly([offset(b,-w,-Math.max(400,b.y+40)),offset(b,w,-Math.max(400,b.y+40)),offset(b,w*.64,0),offset(b,-w*.64,0)],ink,z*.31);p.poly([offset(b,-w*.27,-Math.max(400,b.y+40)),offset(b,w*.27,-Math.max(400,b.y+40)),offset(b,w*.19,0),offset(b,-w*.19,0)],edge,z*.94)}p.glow(b,65*size,ink,fade);for(let j=0;j<3;j++)p.ring(b,14+62*clamp(t-j*.12),j%2?ink:edge,fade*(1-j*.20),3.6-j*.5);p.burst(b,t,ink,edge,100,100,k,45);break}
        case 'evac':case 'swap':{const ends=style==='swap'?[a,b]:[b,arrival];for(const q of ends){p.ring(q,19+9*f,ink,fade,2.7);p.arc(offset(q,0,-17*s),20,TAU*t,TAU*t+Math.PI*1.7,edge,2.2,fade,1);p.burst(q,t,ink,edge,22,30,k,45)}p.beam(offset(ends[0],0,-15*s),offset(ends[1],0,-15*s),ink,edge,style==='swap'?2:3,fade*.8);break}
        case 'drain':{const q=between(body,origin,f);p.beam(body,q,ink,edge,3,fade);for(let j=0;j<4;j++){const r=between(body,origin,clamp(f+j*.12));p.diamond(r,4,ink,fade)}p.burst(a,t,ink,edge,16,25,k,28);break}
      }
    }
    function field(p,e,data,time){
      for(const item of data.events||[]){const age=time-item.at,rule=profiles[item.id];if(!rule||age<0||age>=item.life)continue;
        if(item.cells&&age<.32)for(const tile of item.cells)p.tile(tile,rule.ink,.72*(1-age/.32));
        if(item.phase==='impact'||item.phase==='release'&&!['SU01','FB02','SB02','C02'].includes(item.id))p.glow(pos(e,item.cue),24+(item.rank||1)*15,rule.ink,(1-age/item.life)*.55);
      }
      for(const z of data.zones||[]){const rule=profiles[z.id];if(!rule||z.effect==='trap'&&z.side!==0)continue;for(const q of z.cells||[])p.tile(q,rule.ink,.55);
        if(z.effect==='orbital'){const q=pos(e,z),f=clamp(1-(z.until-time)/Math.max(.01,z.duration));p.reticle(q,43-16*f,rule.ink,rule.edge,.95,f*TAU*.5);p.ring(q,26,rule.ink,.7,2);p.glow(q,38,rule.ink,.22+.32*f)}
      }
    }
    function zone(p,e,z,time){const rule=profiles[z.id];if(!rule||z.effect==='trap'&&z.side!==0)return;const q=pos(e,z),s=e.scale,age=time-(z.createdAt??(z.until-z.duration)),f=e.reduced?1:ease(age/.38);
      if(z.effect==='wall')p.roots(q,f,rule.ink,rule.edge,1);
      else if(z.effect==='grove'){p.ring(q,27,rule.ink,.65,2);p.glow(q,32,rule.ink,.38);for(let j=0;j<6;j++){const a=j*TAU/6,q2=offset(q,Math.cos(a)*19*s,Math.sin(a)*8*s-8*s);p.line([q2,offset(q2,3*s,-15*f*s)],rule.ink,2,.9);p.diamond(offset(q2,3*s,-15*f*s),4,rule.edge,.9)}}
      else if(z.effect==='bomb'||z.effect==='trap'){p.diamond(offset(q,0,-6*s),z.effect==='bomb'?9:6,0x624334,1);p.ring(q,12,rule.ink,.86,2);p.spark(offset(q,0,-8*s),3+(e.reduced?0:2*Math.sin(age*10)),rule.edge,.9)}
    }
    function status(p,e,items,time){for(const item of items){const rule=profiles[item.id];if(!rule)continue;const q=item.point,s=e.scale*(item.trooper?.7:1),b=offset(q,0,-20*s),f=item.flare||0;
      if(item.kind==='shield')p.shield(b,(18+3*f)*(item.trooper?.7:1),rule.ink,rule.edge,.48+.45*f);
      if(item.kind==='mark')p.reticle(b,12+4*f,rule.ink,rule.edge,.88);
      if(item.kind==='cover')p.arc(q,17,Math.PI*.18,Math.PI*.82,rule.edge,3,.82);
      if(item.kind==='bind')for(let j=0;j<3;j++)p.arc(offset(q,0,-j*5*s),12, j*.8, j*.8+Math.PI*1.5,rule.ink,2,.8,.48);
      if(item.kind==='boost'){p.spark(offset(b,8*s,-3*s),5,rule.edge,.9);p.glow(b,15,rule.ink,.5)}
    }}
    function combat(p,e,data,time){
      const s=e.scale,sub=data.subtick||0;
      for(const sh of data.shots||[]){const t=clamp(1-(sh.life-sub)/Math.max(.01,sh.duration));if(t>=1)continue;
        const [ink,edge]=sh.result==='predicted'?[0xffbf5c,0xfff5c6]:fleets[sh.faction]||fleets.union;
        const type=typeof EliteWeapons!=='undefined'?EliteWeapons.type(sh.eliteId):null,weapon=typeof EliteWeapons!=='undefined'?EliteWeapons.types[type]:null;
        const foot=(x,y,lane)=>typeof CombatArt!=='undefined'?CombatArt.foot(e,x,y,lane):e.point(x,y);
        const a=foot(sh.x,sh.y,sh.lane),b=foot(sh.tx,sh.ty,sh.targetLane);
        a.x+=Math.sign(b.x-a.x)*(weapon?.[6]||0)*s;a.y-=(weapon?.[5]||(sh.lane==null?26:12))*s;b.y-=(sh.targetLane==null?25:11)*s;
        const fade=Math.min(1,(1-t)*2.7),weight=(sh.lane==null?1:.56)*(sh.result==='graze'?.55:sh.result==='intercept'?.66:1);
        if(sh.kind==='근접'){const angle=Math.atan2(b.y-a.y,b.x-a.x);p.arc(b,23*weight,angle-1.7,angle-1.5+2.7*Math.min(1,t*2.5),ink,6*weight,fade*.75);p.arc(b,23*weight,angle-1.7,angle-1.5+2.7*Math.min(1,t*2.5),edge,2*weight,fade)}
        else{const travel=sh.lane==null?1:clamp(t/.63),from=between(a,b,sh.lane==null?clamp(t*2):Math.max(0,travel-.33)),to=between(a,b,travel);p.beam(from,to,ink,edge,(type==='cannon'?5:3.2)*weight,fade);if(t<.35)p.spark(a,10*(1-t/.35)*weight,edge,fade)}
        if(t>.32||sh.lane==null){const f=sh.lane==null?t:clamp((t-.32)/.68);p.ring(b,3+12*f,edge,(1-f)*.8,1.8,.82);p.burst(b,f,ink,edge,sh.result==='predicted'?12:5,19,sh.x*21+sh.ty,10)}
      }
      const angle=(e.rotation||0)*Math.PI/2,c=Math.cos(angle),sn=Math.sin(angle);
      for(const v of data.particles||[]){const t=clamp(1-(v.life-sub)/Math.max(.01,v.max));if(t>=1)continue;
        const q=typeof CombatArt!=='undefined'?CombatArt.foot(e,v.x,v.y,v.lane):e.point(v.x,v.y);
        const vx=v.vx*c+v.vy*sn*42/23,vy=v.vy*c-v.vx*sn*23/42,z=v.lift*t-20*t*t;
        const xy=offset(q,vx*t*s,(vy*t-z-v.height)*s),alpha=Math.min(1,(1-t)*2),ink=color(v.color);
        if(v.type==='deploy'&&v.ring)p.ring(q,5+28*t,ink,alpha,2-t);
        else if(!e.reduced)p.particle(xy,ink,Math.max(1,v.size*s*(v.type==='hit'?2.2:1)),Math.max(1,v.size*s),alpha,Math.atan2(vy-v.lift+40*t,vx));
      }
    }
    function passive(p,e,cues,time){for(const c of cues||[]){const t=(time-c.at)/1.1;if(t<0||t>=1)continue;const q=pos(e,c),owner=pos(e,c.owner||c),ink=passiveColors[c.type]||0x9bffc0,a=Math.min(1,(1-t)*3),s=e.scale;
      if(['aid','medic'].includes(c.type))p.cross(offset(q,0,-(17+t*12)*s),5,ink,a);
      else if(['sacrifice','screen','brace','shell'].includes(c.type)){p.shield(offset(owner,0,-15*s),13,ink,ink,a);if(c.protectedAt)p.beam(pos(e,c.protectedAt),owner,ink,ink,1.8,a*.7)}
      else if(['linked','sight','suppression'].includes(c.type))p.reticle(offset(q,0,-14*s),13,ink,ink,a,t);
      else if(['root','resonance'].includes(c.type))p.roots(q,.5+t*.5,ink,ink,a);
      else if(['plunder','cargo','mine'].includes(c.type)){for(let i=0;i<3;i++)p.diamond(offset(between(q,owner,t),(i-1)*6*s,-(12+i*4)*s),3,ink,a)}
      else{p.ring(q,9+17*t,ink,a,2);p.burst(q,t,ink,0xf4f9ed,10,24,c.at*1000,16)}
    }}
    function region(p,e,data,time){const cues=data.cues||[],s=e.scale;for(const c of cues){const t=(time-c.at-(c.type==='fall'&&!e.reduced?.32:0))/.78;if(t<0||t>=1)continue;
      const pulse=c.type==='pulse',vein=c.type==='bloom'||c.type==='ebb',d=pulse?(c.size-1)/2:0,q=e.gridPoint(c.x+d,c.y+d),ink=pulse?0xffa8db:vein?0x9bffd4:0xd6ab81;
      p.ring(q,pulse?24+65*t:vein?12+22*t:6+19*t,ink,1-t,3);p.glow(q,pulse?48:26,ink,(1-t)*.6);p.burst(q,t,ink,0xffefcb,pulse?36:18,pulse?67:30,c.at*1000,18);
      if(pulse){for(let y=0;y<c.size;y++)for(let x=0;x<c.size;x++)p.tile({x:c.x+x,y:c.y+y},ink,(1-t)*.7)}
      if(c.type==='bloom'){const old=cues.find(v=>v.type==='ebb'&&v.at===c.at);if(old)p.beam(pos(e,old),q,ink,0xe1fff0,2,(1-t)*.8)}
    }
      for(const h of data.carriers||[]){const q=h.point,hit=h.hit,age=time-(hit?.at??-10);if(h.integrity<.3&&!e.reduced)for(let i=0;i<4;i++){const t=(time*.6+i*.25)%1;p.particle(offset(q,(i*4+Math.sin(t*5)*5)*s,-(19+35*t)*s),0x8d8277,(3+7*t)*s,(3+7*t)*s,(1-t)*.35)}
        if(h.integrity===0&&data.ended){const t=clamp((time-data.elapsed)/.8);p.glow(q,45,0xffa05c,1-t);p.burst(q,t,0xffa05c,0xffecc3,65,70,h.side,30)}
        if(h.target||age>=0&&age<.42)p.ring(offset(q,0,-13*s),26,0xffb37e,h.target?.9:1-age/.42,2,.39);
        if(hit&&age>=0&&age<.42)p.beam(offset(pos(e,hit.from),0,-16*s),offset(q,0,-13*s),0xffa36d,0xffedb2,2,(1-age/.42)*.85)
      }
    }
    function mine(p,e,d,time,ground){
      const q=d.point,s=e.scale,ink=d.resonant?0x70efb3:0xbd72f5,edge=d.resonant?0xbbffdb:0xffdafc;
      const beat=e.reduced?.5:(1+Math.sin(time*2.3+d.seed))*.5;
      if(ground){p.glow(offset(q,0,-2*s),28,ink,.35+.22*beat);
        if(d.resonant){p.ring(q,28+4*beat,edge,.52+.24*beat,2.2);for(let j=0;j<5;j++){const a=j*TAU/5+d.seed,r=(31+3*beat)*s;p.line([offset(q,Math.cos(a)*r,Math.sin(a)*r*.52),offset(q,Math.cos(a+.4)*r*.6,Math.sin(a+.4)*r*.30),offset(q,Math.cos(a+.7)*4*s,Math.sin(a+.7)*2*s)],ink,1.6,.78)}}
      }else{p.spark(offset(q,d.size*.065,-d.size*.78),2.8,edge,.45+.3*beat);
        if(!e.reduced)for(let i=0;i<6;i++){const t=(time*.27+i/6+d.seed*.013)%1,a=i*2.4+d.seed*.1;p.particle(offset(q,Math.sin(a+t)*d.size*.24,-d.size*(.22+t*.60)),i%2?edge:ink,2*s,3*s,Math.sin(t*Math.PI)*.8,a)}
      }
    }
    function ambient(p,e,d,time){
      if(e.reduced||!decor)return;
      const s=e.scale,ink=color(d.light),n=globalThis.CORIUM_VIEW?.quality==='low'?4:9;
      for(let i=0;i<n;i++){const t=(time*(.085+i%3*.017)+i*.618+e.stage*.23)%1,a=i*2.4+e.stage*.31,off=e.point(3.5+Math.cos(a)*(4.25+t*.22),3.5+Math.sin(a)*4.6),wave=Math.sin(Math.PI*t);
        if(d.kind==='harbor'){p.arc(offset(off,0,12*s),7+17*t,.2,2.82,ink,1.2,.28*wave,.35);p.particle(offset(off,0,9*s),0xc3f1ee,2.5*s,1.2*s,.4*wave)}
        else if(d.kind==='dust'){p.glow(offset(off,t*16*s,0),14+13*t,ink,.24*wave);p.particle(offset(off,t*23*s,t*7*s),ink,(2+2*t)*s,1.5*s,.44*wave)}
        else if(d.kind==='spores'){const q=e.point(.5+i*19%7,.3+i*11%7);p.particle(offset(q,Math.sin(t*6+i)*3*s,-(4+t*16)*s),i%2?0xb9db8b:0x7ba775,2.7*s,1.7*s,.75*wave,a);p.particle(offset(off,0,-8*t*s),ink,3*s,2*s,.34*wave,a)}
        else{const q=offset(off,Math.sin(time*.5+i)*2*s,-(5+t*11)*s);p.diamond(q,2.4,ink,.35*wave);p.particle(q,ink,1.2*s,3.8*s,.4*wave,a)}
      }
    }
    function local(p,e,kind,d,time){
      const fleet=fleets[d.faction]||fleets.union,ink=fleet[0],edge=fleet[1];
      if(kind==='hud-shade'){
        const rect=(x,y,w,h,c,a)=>p.poly([{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}],c,a);
        const strips=32;
        for(let i=0;i<strips;i++){
          const t=i/strips,alpha=1-(i+.5)/strips;
          rect(d.w*.17*t,0,d.w*.17/strips,d.h,0x061720,alpha*85/255);
          rect(0,d.h*.19*t,d.w,d.h*.19/strips,0x051320,alpha*184/255);
          rect(0,d.h-d.h*.15*(t+1/strips),d.w,d.h*.15/strips,0x071922,alpha*122/255);
        }
      }else if(kind==='outcome-glow'){
        const q={x:d.x,y:d.y},steps=16;
        // Nested polygons approximate the previous linear radial opacity falloff.
        for(let i=0;i<steps;i++){
          const r=d.r*(1-i/steps),a=d.alpha/steps;
          const pts=Array.from({length:32},(_,j)=>({x:q.x+r*Math.cos(j*TAU/32),y:q.y+r*Math.sin(j*TAU/32)}));
          p.poly(pts,d.color,a/(1-a*i));
        }
      }else if(kind==='ship-wake'){
        if(d.reduced||!decor)return;
        for(const q of d.items){const t=q.f,w=Math.sin(t*Math.PI);if(d.overSea)p.arc(q,4+20*t,.1,2.85,0xb9eeee,1.45,(.11+.17*d.thrust)*w,.4);else p.particle(offset(q,-(5+26*d.thrust)*t,6*t),0xdbc8ae,3+t*3,1.7,.4*w);
          if(d.worn>.35)p.particle(offset(q,t*11,-37-21*t),0x383b43,6+t*11,6+t*11,.2*d.worn*w)}
      }else if(kind==='ship-plume'){
        for(const q of d.items){const len=Math.max(1,q.length);for(const [k,w,a] of [[1,4,.24],[.72,2.8,.55],[.35,1.2,.94]])p.poly([offset(q,-w,0),offset(q,w,0),offset(q,w*.45,len*k),offset(q,-w*.45,len*k)],k===.35?edge:ink,a);
          if(!d.reduced)p.particle(offset(q,0,len+2),edge,1.4,2.5,.65)}
      }else if(kind==='ship-flare'){for(const q of d.items){p.glow(q,8,ink,.75);p.spark(q,2.8,edge,.95)}}
      else if(kind==='ship-fragments'){for(const q of d.items){const a=1-q.t*q.t;const k=q.crystal?0xb966eb:ink;p.particle(q,k,4.8,6,a,q.angle);p.particle(offset(q,1,-1),q.crystal?0xf9d0ff:edge,1.8,3,a,q.angle)}}
      else if(kind==='ship-sink'){for(const q of d.items){p.glow(q,q.r,0xff9652,1-q.f);p.spark(q,q.r*.48,0xffe8b0,1-q.f);p.burst(q,q.f,0xffa05c,0xffedba,18,q.r*2.4,q.seed,18)}}
      else if(kind==='mining-chips'){const t=d.age/.27;for(let i=0;i<6;i++){const q={x:(i-2.5)*4*t,y:-Math.sin(Math.PI*t)*(3+i*1.4)+t*t*2};p.particle(q,i%2?0xffe6ff:0xd6a2f0,1.8+i%2,1.5,1-t*t,i*.7)}}
      else if(kind==='ore-transfer'){p.diamond({x:0,y:0},5,0xbd76e9,1);p.spark({x:0,y:-2},2.6,0xffe1fc,1)}
      else if(kind==='death-fragments'){if(!d.reduced)p.burst({x:d.direction*d.t*6,y:0},d.t,ink,edge,d.elite?14:6,d.elite?26:13,d.seed,24)}
    }
    function draw(kind,e,data,time){
      if(used>=96)throw Error('Native VFX layer budget exceeded');
      const prior=draws+count,l=layer(),p=painter(l,e);
      switch(kind){case 'combat':combat(p,e,data,time);break;case 'skills':for(const item of data)event(p,e,item,time);break;case 'field':field(p,e,data,time);break;case 'zone':zone(p,e,data,time);break;case 'status':status(p,e,data,time);break;case 'passive':passive(p,e,data,time);break;case 'region':region(p,e,data,time);break;case 'mine-ground':mine(p,e,data,time,true);break;case 'mine-spark':mine(p,e,data,time,false);break;case 'ambient':ambient(p,e,data,time);break;case 'hud-shade':case 'outcome-glow':case 'ship-wake':case 'ship-plume':case 'ship-flare':case 'ship-fragments':case 'ship-sink':case 'mining-chips':case 'ore-transfer':case 'death-fragments':local(p,e,kind,data,time);break;default:throw Error('Unknown native VFX pass '+kind)}
      if(draws+count===prior){used--;return null}passes.add(kind);return l.root;
    }
    function stats(){return {...statsEmpty(),vfxLayers:used,vfxParticles:count,vfxDraws:draws,vfxSkills:[...skills],vfxPasses:[...passes]}}
    function destroy(){for(const l of layers){if(l.batch?.particleChildren.length)l.batch.removeParticles(0,l.batch.particleChildren.length);l.root.destroy({children:true,texture:false,textureSource:false})}layers.length=pool.length=0}
    reset();return Object.freeze({reset,draw,stats,destroy});
  }
  return Object.freeze({profiles,create});
})();
