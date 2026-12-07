// Presentation follows the field clock. These weakly owned records are never consulted by combat or the LAB.
const SignatureFX=(()=>{
  const tau=2*Math.PI;
  const clamp=n=>Math.max(0,Math.min(1,n));
  const smooth=n=>{const t=clamp(n);return t*t*(3-2*t)};
  const mix=(a,b,t)=>a+(b-a)*t;
  // A pose is torso lean, weapon shoulder, wrist, off hand and knees. Angles are in radians.
  const profiles=new Map();
  function define(id,ink,edge,recovery,tail,wind,follow){
    profiles.set(id,{ink,edge,recovery,tail,wind,follow,rank:id[0]==='S'?3:id[0]==='F'?2:1});
  }
  define('C01','#ffb447','#fffaab',.48,.82,[-.26,-1.04,-.5,-.34,.63],[.36,.90,.76,.24,.54]);
  define('FA02','#89e3a5','#e2ffc1',.70,1.10,[-.20,-.58,-.77,-.85,.54],[.28,.75,.34,.70,.74]);
  define('SU01','#62d9ff','#fff3b5',.74,1.43,[-.17,-.91,-.73,.25,.22],[-.10,-1.08,-.21,.64,.18]);
  define('C02','#e9a45c','#fff1b0',.45,.93,[-.20,-.62,-.34,-.66,.42],[.28,.78,.55,.69,.78]);
  define('C03','#8bdeed','#f7fbbf',.31,.56,[.29,-.45,.60,.48,.82],[.45,.44,-.44,-.67,.38]);
  define('C09','#78cede','#edfff6',.22,.34,[.12,-.61,.68,-.52,.88],[.34,-.41,.64,-.42,.53]);
  define('C04','#ff9e71','#fff2c7',.34,.66,[-.21,-.60,.66,-.54,.50],[.42,.67,-.66,.52,.28]);
  define('C05','#b18aff','#e1d9ff',.43,.76,[-.11,-.32,-.63,-.48,.25],[.13,.49,-.64,-.28,.33]);
  define('C06','#67e9bc','#e7ffdc',.42,.80,[.14,-.40,-.47,-.50,.44],[.08,.24,-.69,-.41,.30]);
  define('C07','#66cde7','#e2ffff',.52,.79,[-.10,-.34,-.51,-.37,.51],[-.12,-.67,.22,-.81,.41]);
  define('C08','#70e1b1','#fff7b5',.39,.70,[-.14,-.44,-.45,.43,.23],[.15,.36,-.25,-.57,.22]);
  define('FU01','#73cafa','#e2ffff',.43,.67,[-.12,-.30,-.35,.57,.19],[.14,.46,-.67,.31,.28]);
  define('FU02','#73cad5','#ceffc1',.56,.82,[-.18,-.38,.42,-.38,.64],[.16,.37,.29,.41,.80]);
  define('FB01','#cc8d55','#ffdaa2',.64,.85,[.19,-.63,.54,.13,.49],[-.42,-.84,.88,-.49,.76]);
  define('FB02','#ff8a47','#ffdb86',.58,1.14,[-.32,-1.11,-.44,-.36,.49],[.43,.96,-.57,.53,.35]);
  define('FA01','#7ce2a3','#d9ffc4',.59,.87,[.10,-.49,-.28,-.84,.64],[-.19,-.76,.28,-.54,.22]);
  define('SU02','#72d8eb','#e7fbff',.69,.96,[-.12,-.79,-.45,.49,.36],[.09,-.54,-.67,-.84,.20]);
  define('SB01','#fc8147','#ffed9a',.67,1.03,[.22,-.64,.59,-.36,.78],[-.27,-.78,-.52,-.71,.42]);
  define('SB02','#e5a554','#fff2ad',.55,1.05,[.27,-.35,.34,-.48,.89],[.11,.58,-.34,.48,.63]);
  define('SA01','#be8ddf','#bcffd5',.71,.98,[.21,.52,-.54,.58,.36],[-.32,-.66,.62,-.72,.42]);
  define('SA02','#70d9c4','#e6c8ff',.68,1.05,[-.18,-.76,.31,.60,.42],[.17,.58,-.49,-.74,.29]);
  // Base art scale, camera recoil in CSS pixels, decay in seconds, field magnification.
  // Tile footprints and travel endpoints stay in projected world coordinates.
  const direction={
    C01:[1.85,3.2,.23,1.85], C02:[1.75,3.8,.32,1.9], C03:[1.55,0,0,2.15], C04:[1.65,1.8,.19,1.9],
    C05:[1.70,0,0,2], C06:[1.65,0,0,1.85], C07:[1.75,0,0,1.9], C08:[1.65,0,0,2.1], C09:[1,0,0,2.25],
    FU01:[2.15,0,0,1.85], FU02:[2.05,0,0,1.9], FB01:[2.12,1.8,.21,1.85], FB02:[2.55,4.7,.35,1.8],
    FA01:[2.18,0,0,1.75], FA02:[2.35,3.6,.34,1.75], SU01:[3.1,6.2,.44,1.55], SU02:[2.52,0,0,1.65],
    SB01:[2.60,2.2,.24,1.8], SB02:[2.63,4.2,.32,1.85], SA01:[2.55,0,0,1.85], SA02:[2.58,3.5,.29,1.7]
  };
  function magnification(e,id){
    if(e.reduced)return 1;
    return Math.min(direction[id][3],e.preview?1.5:Infinity);
  }
  function peak(item){
    if(['SU01','FB02','SB02','C02'].includes(item.id))return item.phase==='impact';
    return item.phase==='release';
  }
  const scenes=new WeakMap(),poses=new WeakMap(),states=new WeakMap(),receipts=new WeakMap();
  const root='./territos/v17/vfx/';
  const sheets=new Map(),cells=new Map();
  function load(name){
    if(!sheets.has(name)){const im=new Image();im.decoding='async';im.src=root+name+'.webp';sheets.set(name,im)}
    return sheets.get(name);
  }
  function ready(){return Promise.all(['props','eruption','roots','bloom','orbital'].map(n=>load(n).decode()))}
  function sceneData(scene){
    let data=scenes.get(scene);
    if(!data){data={effects:[],clock:scene.elapsed};scenes.set(scene,data)}
    return data;
  }
  const alive=u=>u&&(u.id?u.live:u.hp>0);
  const location=u=>({x:u.x,y:u.y});
  const visible=(s,side,phase)=>s.effect!=='trap'||!side||phase==='impact';
  function retain(scene,item){
    const effects=sceneData(scene).effects;
    if(effects.length>=48){
      const old=effects.findIndex(c=>c.at+c.life<=scene.elapsed||c.rank<=item.rank);
      if(old<0)return;effects.splice(old,1);
    }
    effects.push(item);
  }
  function observe(scene,cue,s,u,t,instant=false){
    const p=profiles.get(s.id);if(!p)return false;
    if(!visible(s,u.side,cue.phase))return true;
    const {phase,at}=cue;
    if(instant&&phase==='cast')return true;
    if(phase==='release'&&s.effect==='swap'){transfers.set(u,at);transfers.set(t,at)}
    if(phase==='release'&&s.effect==='evac')transfers.set(t,at);
    if(phase!=='impact'){
      const previous=poses.get(u);
      const overlap=previous&&previous.span>0&&at<=previous.cue.at+previous.span+.051&&(previous.cue.id!==s.id||previous.blendFrom);
      const blendFrom=overlap?sampleAngles(previous,Math.min(at,previous.cue.at+previous.span)):null;
      poses.set(u,{cue,p,span:phase==='cast'?s.castTime:p.recovery,aim:location(t),blendFrom});
    }
    const life=phase==='cast'?s.castTime:p.tail*(s.id==='SU01'?1.35:1.12);
    const cells=phase==='impact'&&s.radius&&s.effect!=='grove'?attackCells(cue,s.radius):null;
    retain(scene,{cue,u,t,phase,id:s.id,at,life,rank:p.rank,cells});
    if(phase==='release'&&(s.effect==='push'||s.effect==='pull'))recoils.set(t,{at,id:s.id});
    if(!(instant&&phase==='cast')&&!(s.effect==='burst'&&phase==='release')&&!(s.effect==='grove'&&phase==='impact'))
      audio('cin/'+s.id+'/'+(s.effect==='evade'?u.faction+'/'+(u.role==='수호'?'heavy':'light'):phase),phase==='cast'?u:t);
    return true;
  }
  function note(scene,id,phase,from,to,amount=0){
    const p=profiles.get(id);if(!p)return;
    const cue={src:location(from),...location(to),side:to.side||0};
    retain(scene,{id,phase,at:scene.elapsed,life:phase==='end'?.52:.60,rank:p.rank,cue,amount});
  }
  function applied(effect){states.set(effect,{start:state.elapsed,max:effect.strength,ended:false})}
  function response(scene,id,owner,from,amount){
    if(amount<=0)return;
    const last=receipts.get(owner)||{};
    if((id==='C07'||id==='FU02')&&scene.elapsed-(last[id]?.at??-1)>.08){note(scene,id,'contact',from,owner,amount);audio('cin/'+id+'/contact',owner)}
    last[id]={at:scene.elapsed,src:location(from),amount};receipts.set(owner,last);
  }
  function heal(scene,id,from,to,amount){if(amount>0){note(scene,id,'heal',from,to,amount);audio('cin/'+id+'/heal',to)}}
  // A confirmed hit is distinct from the cast/release animation. Area attacks
  // already have a single zone-impact event; never duplicate that event per victim.
  function directHit(scene,id,from,to,amount){if(amount>0&&(id==='C01'||id==='SA01'))audio('cin/'+id+'/impact',to)}
  function endZone(scene,z){
    if(!visible(z.s,z.source.side,'end'))return;
    if(['wall','grove','trap'].includes(z.effect)){note(scene,z.s.id,'end',z,z);audio('cin/'+z.s.id+'/end',z)}
  }
  function clock(scene){
    const d=scenes.get(scene);if(!d)return;
    let count=0;for(const item of d.effects)if(scene.elapsed-item.at<item.life+.08)d.effects[count++]=item;
    d.effects.length=count;
    for(const u of [...scene.captains,...scene.troops]){
      if(!alive(u)||!u.activeEffects)continue;
      for(const [kind,st] of Object.entries(u.activeEffects)){
        const record=states.get(st);if(!record||record.ended||SeasonActives.active(st,scene)&&!(kind==='shield'&&st.strength<=0))continue;
        record.ended=true;note(scene,st.id,'end',u,u);audio('cin/'+st.id+'/end',u);
      }
    }
  }
  // Sample the previous pose on the same field clock. Skill-to-skill transitions
  // blend from that pose instead of restarting from a neutral silhouette.
  function sampleAngles(m,time){
    if(!m||m.cue.id==='C09'||m.span<=0)return null;
    const age=time-m.cue.at;if(age<0||age>m.span)return null;
    const v=clamp(age/m.span),cast=m.cue.phase==='cast',p=m.p;
    const contact=cast?smooth(v):smooth(Math.min(1,v/.17));
    const settle=cast?1:1-smooth((v-.24)/.76);
    const blend=smooth(age/.12);
    return p.wind.map((a,i)=>{
      const next=(cast?a*contact:mix(a,p.follow[i],contact)*settle)*(i===4?1.12:1.38);
      return m.blendFrom?mix(m.blendFrom[i],next,blend):next;
    });
  }
  function pose(u,time,e){
    if(!alive(u))return;
    const recoil=recoils.get(u);
    if(recoil&&time>=recoil.at&&time-recoil.at<.28){
      const k=Math.sin((time-recoil.at)/.28*Math.PI)*(e.reduced?.28:1),dir=recoil.id==='C04'?1:-1;
      return {angles:[-.29*k*dir,.28*k,-.32*k,.30*k,.58*k],face:0};
    }
    const m=poses.get(u);if(!m||m.span<=0)return;
    const age=time-m.cue.at;if(age<0||age>m.span)return;
    const v=clamp(age/m.span),cast=m.cue.phase==='cast',p=m.p;
    if(m.cue.id==='C09'){
      const {src,heading}=m.cue,dx=m.aim.x-src.x,dy=m.aim.y-src.y;
      const a=e.point(src.x,src.y),b=e.point(src.x+heading.x,src.y+heading.y),dir=Math.sign(b.x-a.x)||1;
      const forward=dx*heading.x+dy*heading.y,travel=Math.sin(v*Math.PI),heavy=u.role==='수호';
      const lean=forward<0?-.36:forward>0?.43:.52*Math.sign((e.point(m.aim.x,m.aim.y).x-a.x)*dir);
      const k=e.reduced?.32:1;
      return {face:dir,evading:true,angles:[lean*travel*k,-.7*travel*k,.78*travel*k,-.6*travel*k,(heavy?.94:.68)*Math.sin(Math.PI*Math.sqrt(v))*k]};
    }
    const amount=e.reduced?.38:1;
    return {angles:sampleAngles(m,time).map(a=>a*amount),id:m.cue.id,recovery:!cast,
      face:Math.sign(e.point(m.aim.x,m.aim.y).x-e.point(m.cue.src.x,m.cue.src.y).x)};
  }
  // Drawing helpers operate in miniature art pixels, after reprojection for the current camera.
  function sprite(g,i,x,y,w,h=w,angle=0){
    const im=load('props');if(!im.complete||!im.naturalWidth)return;
    const size=im.naturalWidth/4;
    g.save();g.translate(x,y);if(angle)g.rotate(angle);g.imageSmoothingEnabled=false;
    const part=motionCutout(cells,'p'+i,im,(i%4)*size,Math.floor(i/4)*size,size,size,160);
    g.drawImage(part,-w/2,-h/2,w,h);g.restore();
  }
  function flipbook(g,name,f,x,y,w,h){
    const im=load(name);if(!im.complete||!im.naturalWidth)return false;
    const cell=im.width/8,count=im.height/cell*8,index=Math.min(count-1,Math.floor(clamp(f)*count));
    g.imageSmoothingEnabled=false;const part=motionCutout(cells,name+index,im,index%8*cell,Math.floor(index/8)*cell,cell,cell,160);g.drawImage(part,x-w/2,y-h,w,h);return true;
  }
  function path(g,pts,ink,width=1,fill=false){
    g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));
    if(fill){g.closePath();g.fillStyle=ink;g.fill()}else{g.lineJoin='round';g.lineCap='round';g.strokeStyle=ink;g.lineWidth=width;g.stroke()}
  }
  function ring(g,x,y,rx,ry,ink,width=1,start=0,finish=tau){
    g.beginPath();g.ellipse(x,y,Math.max(.1,rx),Math.max(.1,ry),0,start,finish);g.strokeStyle=ink;g.lineWidth=width;g.stroke();
  }
  const halos=new Map();
  function light(g,x,y,r,color,alpha){
    if(alpha<=0||r<=0)return;
    let tile=halos.get(color);
    if(!tile){
      tile=document.createElement('canvas');tile.width=tile.height=96;
      const pen=tile.getContext('2d'),glow=pen.createRadialGradient(48,48,0,48,48,48);
      glow.addColorStop(0,color);glow.addColorStop(.38,color+'a8');glow.addColorStop(1,color+'00');
      pen.fillStyle=glow;pen.fillRect(0,0,96,96);halos.set(color,tile);
    }
    g.save();g.globalAlpha*=clamp(alpha);g.drawImage(tile,x-r,y-r*.49,r*2,r*.98);g.restore();
  }
  function debris(g,f,count,reach,ink,edge,up=25){
    if(globalThis.CORIUM_VIEW?.particles===false)return;
    const n=globalThis.CORIUM_VIEW?.quality==='low'?Math.ceil(count/3):count;
    g.save();g.globalAlpha*=1-smooth((f-.50)/.50);
    for(let i=0;i<n;i++){
      const a=i*2.39996,d=reach*(.38+(i*37%71)/100)*f;
      const x=Math.cos(a)*d,y=Math.sin(a)*d*.48-up*(.55+i%4*.16)*4*f*(1-f);
      if(i%3===0){
        const dx=Math.cos(a+f*4)*3,dy=Math.sin(a+f*4)*3;
        path(g,[[x-dx,y-dy],[x-dy*.52,y+dx*.52],[x+dx*1.5,y+dy*1.5],[x+dy*.27,y-dx*.27]],ink,1,true);
        path(g,[[x-dx,y-dy],[x-dy*.52,y+dx*.52]],edge,.7);
      }else{
        g.fillStyle=ink;g.fillRect(Math.round(x),Math.round(y),2,i%2?1:2);
      }
    }g.restore();
  }
  function reticle(g,x,y,r,f,ink){
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2+.36;ring(g,x,y,r,r*.48,ink,2,a,a+.68);
      path(g,[[x+Math.cos(a)*r*.82,y+Math.sin(a)*r*.40],[x+Math.cos(a)*(r+3+4*f),y+Math.sin(a)*(r+3+4*f)*.48]],ink,1.5);
    }
  }
  // Positions here are relative to the destination, with the emitter at (sx, sy).
  function chain(g,sx,sy,tx,ty,taut){
    const dx=tx-sx,dy=ty-sy,len=Math.hypot(dx,dy),n=Math.min(29,Math.max(1,Math.ceil(len/7)));
    for(let i=0;i<n;i++){
      const k=(i+.5)/n;
      sprite(g,3,sx+k*dx,sy+k*dy+Math.sin(k*Math.PI)*5*(1-taut),9,i%2?4:7,Math.atan2(dy,dx));
    }
    sprite(g,2,tx,ty,21,16,Math.atan2(dy,dx));
  }
  function stream(g,sx,sy,tx,ty,f,color,reverse=false){
    for(let i=0;i<3;i++){
      const pts=[];
      for(let j=0;j<=14;j++){
        const k=j/14,w=Math.sin(k*Math.PI),y=mix(sy,ty,k)+w*Math.sin(k*7-f*10+i*2)*6;
        pts.push([mix(sx,tx,k),y]);
      }
      path(g,pts,color,i===0?2:1);
      const k=(f*1.9+i/3)%1,pos=pts[Math.round((reverse?1-k:k)*14)];
      g.fillStyle='#fffad8';g.fillRect(pos[0]-1,pos[1]-2,3,3);
    }
  }
  function braces(g,x,y,r,ink){
    for(const sign of [-1,1])path(g,[[x+sign*(r-5),y-18],[x+sign*r,y-14],[x+sign*r,y-5],[x+sign*(r-5),y-2]],ink,2);
  }
  function spark(g,x,y,r,ink){
    path(g,[[x-r,y],[x-2,y-2],[x,y-r],[x+2,y-2],[x+r,y],[x+2,y+2],[x,y+r],[x-2,y+2]],ink,1,true);
  }
  function recovery(g,f,amount,ink){
    g.font='bold 9px system-ui';g.textAlign='center';g.lineWidth=2;g.strokeStyle='#102924';
    g.fillStyle=ink;const msg='+'+Number(amount.toFixed(1)),y=-39-f*14;g.strokeText(msg,0,y);g.fillText(msg,0,y);
  }
  // Taper both ends at the projected feet, including when the camera orbits.
  function wake(g,sx,sy,progress,width,ink,edge){
    const length=Math.hypot(sx,sy);
    if(!length||!progress)return;
    const nx=-sy/length,ny=sx/length;
    const head=1-progress,tail=1-Math.max(0,progress-.76),mid=mix(tail,head,.64);
    const spread=width*Math.sin(Math.PI*(tail-head)/2);
    for(const side of [-1,1]){
      const wing=side*spread;
      path(g,[[sx*tail,sy*tail],[sx*mid+nx*wing,sy*mid+ny*wing],
        [sx*head,sy*head],[sx*mid+nx*wing*.54,sy*mid+ny*wing*.54]],ink,1,true);
    }
    path(g,[[sx*mid,sy*mid],[sx*head,sy*head]],edge,1.4);
  }
  function drawEvent(g,e,item,time){
    const {cue,id,phase}=item,p=profiles.get(id),age=time-item.at;
    if(age<0||age>=item.life)return;
    const a=e.point(cue.src.x,cue.src.y),b=e.point(cue.x,cue.y),s=e.scale,canvas=g.canvas;
    const gain=magnification(e,id),size=direction[id][0]*(e.preview?.82:1)*gain;
    const unitScale=s*size;
    const sx=(a.x-b.x)/unitScale,sy=(a.y-b.y)/unitScale,arrival=cue.arrival?e.point(cue.arrival.x,cue.arrival.y):b;
    const pad=100*unitScale;
    if(Math.max(a.x,b.x,arrival.x)<-pad||Math.min(a.x,b.x,arrival.x)>canvas.width+pad||
      Math.max(a.y,b.y,arrival.y)<-pad||(id!=='SU01'&&Math.min(a.y,b.y,arrival.y)>canvas.height+pad))return;
    const ex=(arrival.x-b.x)/unitScale,ey=(arrival.y-b.y)/unitScale;
    const f=clamp(age/item.life),{ink,edge}=p,cast=phase==='cast';
    g.save();g.translate(b.x,b.y);g.scale(unitScale,unitScale);g.globalAlpha*=1-smooth((f-.67)/.33);
    if(phase==='contact'){
      const sign=sx<0?-1:1;
      if(id==='C07'){ring(g,sign*12,-18,3+9*f,3+13*f,edge,1.8);spark(g,sign*16,-19,6*(1-f),ink)}
      else braces(g,sign*3,-2,14+3*f,edge);
    }else if(phase==='heal'){
      if(sx||sy)stream(g,sx,sy-18/gain,0,-22/gain,f,ink);
      light(g,0,0,21,edge,.5*(1-f));g.save();g.scale(1/size,1/size);recovery(g,f,item.amount,edge);g.restore();
    }else if(phase==='end'){
      if(id==='FA02'||id==='FA01'){
        const wall=id==='FA02';flipbook(g,wall?'roots':'bloom',1-f,0,4,wall?73:49,(wall?64:48)*(1-f*.62));
        debris(g,f,9,31,ink,edge,12);
      }else if(id==='C05'){for(const d of [-1,1])sprite(g,3,d*(5+f*13),-4+f*4,9,5,d*f)}
      else{ring(g,0,-5,12+f*12,5+f*4,ink,1);debris(g,f,6,22,ink,edge,14)}
    }else if(cast){
      const reach=5+10*smooth(f);
      if(id==='FB01')chain(g,sx,sy-22/gain,mix(sx,0,smooth(f)),mix(sy-22/gain,-17/gain,smooth(f)),f);
      else if(id==='SU01'){reticle(g,0,0,36-f*10,f,ink);braces(g,sx,sy-16,reach,edge)}
      else if(id==='C01'){g.translate(sx,sy-19/gain);g.scale(sx>0?-1:1,1);sprite(g,0,5,-9,reach*1.6,reach*2.3,-1.15+.65*f)}
      else if(id==='FB02'||id==='SB02'||id==='FA01'){sprite(g,{FB02:4,SB02:5,FA01:8}[id],sx+5,sy-13-reach*.4,reach+4)}
      else if(id==='SA01'||id==='SA02'){spark(g,sx,sy-22,reach*.64,ink);ring(g,0,0,reach,reach*.45,edge)}
      else{light(g,sx,sy-6,reach+8,ink,.36);braces(g,sx,sy-7,reach,ink)}
    }else{
      switch(id){
        case 'C01':{
          const sweep=smooth(age/.24),sign=sx>0?-1:1;
          light(g,0,-7,44,ink,.67*(1-f));g.save();g.scale(sign,1);
          sprite(g,0,-3+8*sweep,-25+12*sweep,55+21*sweep,64,-.82+1.7*sweep);g.restore();
          g.save();g.scale(sign,1);
          for(let i=0;i<3;i++){
            g.globalAlpha*=.62;g.strokeStyle=i?ink:edge;g.lineWidth=4-i;
            g.beginPath();g.moveTo(-30+i*3,-61+sweep*9);g.quadraticCurveTo(21,-62,35-sweep*8,-11-i*4);g.stroke();
          }g.restore();
          ring(g,0,1,9+25*f,3+10*f,ink,1.4*(1-f));spark(g,0,-16,15*(1-sweep),edge);debris(g,f,15,43,ink,edge,27);break;
        }
        case 'C02':
          if(phase==='impact')for(let j=0;j<6;j++){
            const ang=j*tau/6,travel=15+f*43;
            sprite(g,1,Math.cos(ang)*travel,Math.sin(ang)*travel*.48-5,18+17*Math.sin(f*Math.PI),11+15*(1-f),Math.cos(ang)*.13);
          }
          if(phase==='impact'){for(const lag of [0,.16,.32]){const k=f-lag;if(k>0)ring(g,0,1,12+48*k,6+24*k,ink,2*(1-k))}debris(g,f,11,48,ink,edge,18)}break;
        case 'C09':{
          if(!alive(item.u))break;
          const faction=item.u.faction,palette={union:['#68bddf','#c8f2ff'],black_comet:['#d19a64','#ffdca1'],astra:['#88cf82','#d1f2a4']}[faction];
          const progress=smooth(age/.19),sign=pose(item.u,time,e)?.face||1;
          g.save();g.translate(sx,sy);ring(g,0,0,6+9*f,3+4*f,palette[0],1.7*(1-f));g.restore();
          if(!e.reduced){
            wake(g,sx,sy,progress,7,palette[0]+'c6',palette[1]);
            for(const lag of [.48,.22]){
              const k=Math.max(0,progress-lag);
              g.save();g.globalAlpha*=.27*(1-f);FigureArt.draw(g,{x:sx*(1-k),y:sy*(1-k),unit:item.u,faction,scale:1/size,time:item.at,facing:sign,groundShadow:false,pose:{knee:.7,signature:[.22,-.6,.68,-.4,.75]}});g.restore();
            }
          }
          if(age>.13&&age<.33){
            const k=clamp((age-.13)/.20);
            ring(g,0,1,5+13*k,2+5*k,palette[1],1.9*(1-k));
            if(!e.reduced){
              const radius=10+23*smooth(k),heading=Math.atan2(-sy,-sx);
              g.save();g.globalAlpha*=1-k;
              light(g,0,1,radius,palette[0],.6);
              for(const side of [-1,1]){
                const arc=heading+side*Math.PI/2;
                ring(g,0,1,radius,radius*.46,palette[0],2.8,arc-.85,arc+.85);
              }
              g.restore();
              debris(g,k,faction==='black_comet'?8:5,24,palette[0],palette[1],faction==='astra'?14:7);
            }
          }
          break;
        }
        case 'C03':{
          if(!e.reduced)wake(g,sx,sy,smooth(age/.25),9,ink+'ba',edge);
          if(!e.reduced&&globalThis.CORIUM_VIEW?.particles!==false){
            for(const k of [.15,.42,.69]){
              g.save();g.globalAlpha*=.24*(1-f);const progress=mix(k,1,smooth(f));
              FigureArt.draw(g,{x:sx*(1-progress),y:sy*(1-progress),unit:item.u,faction:item.u.faction,scale:1/size,time:item.at,
                facing:sx>0?-1:1,groundShadow:false,pose:{walk:.8,phase:k,knee:.48}});g.restore();
            }
          }
          debris(g,f,9,23,ink,edge,11);break;
        }
        case 'C04':{
          const k=smooth(age/.28);
          for(const d of [-5,3,9])path(g,[[0,d],[ex*k,ey*k+d]],d===3?edge:ink,1.8);
          ring(g,ex*k,ey*k-12,6+8*(1-f),10,ink,2);break;
        }
        case 'C05':for(let i=0;i<5;i++)sprite(g,3,Math.cos(i*1.26+f*2)*(13-f*4),-6+Math.sin(i*1.26)*4,10,6,i*.6);break;
        case 'C06':stream(g,sx,sy-20/gain,0,-15/gain,f,ink);spark(g,0,-15/gain-8*f,9*(1-f),edge);break;
        case 'C07':for(let i=0;i<4;i++){const ang=i*tau/4; spark(g,Math.cos(ang)*(28-12*f),-16+Math.sin(ang)*(22-10*f),5*(1-f),edge)}break;
        case 'C08':for(let i=0;i<3;i++){const y=-11-f*19-i*5;path(g,[[4,y+3],[9,y],[14,y+3]],i===1?edge:ink,2)}break;
        case 'FU01':reticle(g,0,-15,24-9*smooth(f),f,ink);path(g,[[-16,-31+24*f],[16,-31+24*f]],edge,1);break;
        case 'FU02':reticle(g,sx,sy,18+21*f,f,ink);break;
        case 'FB01':{
          const k=smooth(age/.28),retract=smooth((age-.25)/.38);
          chain(g,sx,sy-20/gain,mix(ex*k,sx,retract),mix(ey*k-15/gain,sy-20/gain,retract),1-retract);break;
        }
        case 'FB02':
          if(phase==='release'){if(age<.29){const k=smooth(age/.29);sprite(g,4,sx*(1-k),mix(sy-22/gain,-5,k)-29*4*k*(1-k),20,21,k*3)}break}
          flipbook(g,'eruption',f,0,9,85,88);light(g,0,1,54,ink,.70*(1-f));debris(g,f,17,57,ink,edge,36);break;
        case 'FA01':
          if(phase==='release'){const k=smooth(age/.33);if(k<1)sprite(g,8,sx*(1-k),mix(sy-23/gain,-4,k)-30*4*k*(1-k),16,19,k*.6)}
          else{ring(g,0,1,8+32*f,4+16*f,ink,1.8);light(g,0,0,31,ink,.4*(1-f))}break;
        case 'FA02':debris(g,f,12,40,'#916448',edge,21);break;
        case 'SU01':
          if(phase==='impact'){
            const beam=1-smooth(age/.46);light(g,0,1,83,ink,.85*(1-f));
            if(beam>0){
              const h=Math.max(90,(b.y+12)/unitScale),wide=10+17*beam;
              g.save();g.globalAlpha*=beam;
              for(const [breadth,tint] of [[1.33,'#68c9ff36'],[.87,'#70cfff96'],[.47,'#c9fcffdc'],[.17,'#fff9e3']]){
                const r=breadth*wide;
                path(g,[[-r*.65,-h],[r*1.08,-h],[r,0],[0,4],[-r,0]],tint,1,true);
              }
              for(const d of [-1,1])path(g,[[d*wide*1.3,-h],[d*wide*.78,-h*.61],[d*wide*1.18,-h*.38],[d*wide*.65,-1]],edge,1.5);
              g.restore();
            }
            flipbook(g,'orbital',f,0,7,96,94);
            for(const lag of [.12,.28])if(f>lag){const k=f-lag;ring(g,0,1,9+58*k,4+27*k,ink,1.5*(1-k))}
            ring(g,0,2,14+68*f,7+32*f,edge,2.4*(1-f)+.4);
            debris(g,f,24,70,ink,edge,46);
          }break;
        case 'SU02':{
          const k=smooth(age/.28);
          for(const [x,y] of [[0,0],[ex,ey]]){braces(g,x,y-3,17+4*f,edge);ring(g,x,y,15+4*f,6+2*f,ink,2)}
          const x=ex*k,y=ey*k-36-10*Math.sin(Math.PI*k);
          path(g,[[x-9,y],[x-3,y-4],[x+8,y-3],[x+11,y],[x+4,y+3],[x-7,y+3]],ink,1,true);
          path(g,[[x-8,y+2],[ex*k-6,ey*k-18],[ex*k+6,ey*k-18],[x+8,y+2]],edge,1);break;
        }
        case 'SB01':sprite(g,15,-10,-18,30,40,-.38);debris(g,f,12,31,ink,edge,20);break;
        case 'SB02':
          if(phase==='impact'){flipbook(g,'eruption',f,0,7,70,75);debris(g,f,14,40,ink,edge,28)}
          break;
        case 'SA01':stream(g,0,-19/size,sx,sy-20/size,f,ink);stream(g,0,-15/size,sx,sy-14/size,f+.17,edge);sprite(g,14,0,-15,22*(1-f));break;
        case 'SA02':
          for(const [x,y] of [[sx,sy],[0,0]]){
            ring(g,x,y,20-6*f,8-2*f,ink,2);sprite(g,14,x,y-13,31,35);
            for(let j=0;j<5;j++){const dx=Math.sin(f*8+j*2.1)*10;path(g,[[x+dx-4,y-9-j*5],[x+dx+4,y-9-j*5]],j%2?edge:ink,2)}
          }break;
      }
    }
    g.restore();
  }
  // Keep cue ownership, life, visibility and sound in the original presentation clock.
  // The native renderer receives only copies of the resolved visual facts.
  const visualPoint=q=>Object.freeze({x:q.x,y:q.y});
  function visualEvents(scene,time){
    return Object.freeze((scenes.get(scene)?.effects||[]).filter(v=>time>=v.at&&time<v.at+v.life).map(v=>Object.freeze({
      id:v.id,phase:v.phase,at:v.at,life:v.life,rank:v.rank,amount:v.amount||0,faction:v.u?.faction||null,
      cue:Object.freeze({...visualPoint(v.cue),src:visualPoint(v.cue.src),arrival:v.cue.arrival?visualPoint(v.cue.arrival):null}),
      cells:v.cells?Object.freeze(v.cells.map(visualPoint)):null
    })));
  }
  function visualZones(scene){
    return Object.freeze((scene.zones||[]).filter(z=>visible(z.s,z.source.side,'zone')).map(z=>Object.freeze({
      ...visualPoint(z),id:z.s.id,effect:z.effect,side:z.source.side,until:z.until,duration:z.s.duration,
      ...(z.createdAt!=null?{createdAt:z.createdAt,expiresRound:z.expiresRound}:{}),
      cells:Object.freeze(attackCells(z,z.s.radius).map(visualPoint))
    })));
  }
  function drawEvents(g,e,scene,time){
    if(globalThis.CoriumPixi?.isRecording(g)&&globalThis.CoriumPixi.drawVfx(g,'skills',e,visualEvents(scene,time),time))return;
    const events=scenes.get(scene)?.effects||[];
    let key,energy=0;
    for(const event of events){
      const age=time-event.at;if(!peak(event)||age<0||age>=event.life)continue;
      const score=(1-age/event.life)**2*event.rank;
      if(score>energy){key=event;energy=score}
    }
    if(key&&energy>.12){
      const radius=1.1+key.rank*.58,ink=profiles.get(key.id).ink;
      const reflect=(x,y,height)=>{
        const strength=1-Math.hypot(x-key.cue.x,y-key.cue.y)/radius;
        if(strength<=0)return;
        const q=e.point(x,y);
        light(g,q.x,q.y-height*e.scale,16*e.scale,ink,Math.min(e.reduced?.13:.42,strength*energy*.29));
      };
      for(const u of scene.captains)if(u.live)reflect(u.x,u.y,21);
      for(const [x,y] of scene.mines||[])reflect(x,y,32);
      for(const [x,y] of scene.obstacles||[])reflect(x,y,12);
    }
    for(const item of events)drawEvent(g,e,item,time);
  }
  function field(g,e,scene,time,objects){
    if(globalThis.CoriumPixi?.isRecording(g)){
      const zones=visualZones(scene),events=visualEvents(scene,time);
      globalThis.CoriumPixi.drawVfx(g,'field',e,{zones,events},time);
      for(const z of zones){
        if(z.effect==='orbital')continue;
        const q=e.point(z.x,z.y);
        objects.push({depth:q.y+.01,draw(){globalThis.CoriumPixi.drawVfx(g,'zone',e,z,time)}});
      }
      return;
    }
    const events=scenes.get(scene)?.effects||[];
    let dim=0;
    for(const z of scene.zones||[])if(z.effect==='orbital')dim=Math.max(dim,.14*clamp(1-(z.until-time)/z.s.duration));
    for(const ev of events){
      const age=time-ev.at;if(!peak(ev)||age<0||age>=ev.life)continue;
      const at=e.point(ev.cue.x,ev.cue.y),k=(1-age/ev.life)**2,p=profiles.get(ev.id);
      if(ev.id==='SU01')dim=Math.max(dim,.23*k);
      light(g,at.x,at.y,(27+direction[ev.id][0]*19)*Math.sqrt(magnification(e,ev.id))*e.scale,p.ink,k*(e.reduced?.19:.54));
    }
    if(dim&&!e.reduced){g.save();g.fillStyle='rgba(8,18,35,'+dim+')';g.fillRect(0,0,g.canvas.width,g.canvas.height);g.restore()}
    for(const event of scenes.get(scene)?.effects||[]){
      const age=time-event.at;if(!event.cells||age<0||age>=.32)continue;
      g.save();g.globalAlpha*=.52*(1-age/.32);const ink=profiles.get(event.id).ink;
      for(const tile of event.cells){
        if(!e.preview||tile.x>=1&&tile.x<=5&&tile.y>=3&&tile.y<=7)TerritosWorld.tileLine(g,e,tile.x,tile.y,ink,ink+'52');
      }
      g.restore();
    }
    for(const z of scene.zones||[]){
      if(!visible(z.s,z.source.side,'zone'))continue;
      const p=profiles.get(z.s.id),q=e.point(z.x,z.y),age=time-(z.createdAt??(z.until-z.s.duration)),f=clamp(age/z.s.duration);
      const propScale=e.scale*Math.sqrt(magnification(e,z.s.id));
      const fill=z.source.side?'#e2855730':'#78c8b326';
      for(const tile of attackCells(z,z.s.radius)){
        if(e.preview&&(tile.x<1||tile.x>5||tile.y<3||tile.y>7))continue;
        TerritosWorld.tileLine(g,e,tile.x,tile.y,p.ink+'85',fill);
      }
      if(z.effect==='orbital'){
        g.save();g.translate(q.x,q.y);g.scale(propScale,propScale);
        reticle(g,0,0,60-30*f,f,p.ink);
        for(const d of [-1,1])path(g,[[d*(48-21*f),0],[d*(23-9*f),-9],[d*3,-55-45*f]],p.ink+'99',1.7);
        light(g,0,2,65,p.ink,.20+.18*f);ring(g,0,0,23,11,p.edge,2,-Math.PI/2,-Math.PI/2+tau*Math.max(.01,f));
        light(g,0,0,33,p.ink,.16+.28*f);g.restore();continue;
      }
      objects.push({depth:q.y+.01,draw(){
        g.save();g.translate(q.x,q.y);g.scale(propScale,propScale);
        switch(z.effect){
          case 'wall': flipbook(g,'roots',e.reduced?1:age/.65,0,9,129,157);break;
          case 'grove':if(age>.15){flipbook(g,'bloom',e.reduced?1:(age-.15)/.72,0,5,102,116);light(g,0,1,23,p.ink,.19)}break;
          case 'bomb':if(age>=.29){sprite(g,4,0,-13,37,39);spark(g,6,-15,2+f*2,p.edge)}break;
          case 'trap':{const k=e.reduced?1:smooth(age/.35);sprite(g,5,0,-4,18+20*k,10+13*k);g.fillStyle=f>.05?'#ffbe72':'#6f4e2d';g.fillRect(-1,-9,3,2);break}
        }
        g.restore();
      }});
    }
  }
  function statusArt(g,e,u,time,foot,trooper){
    if(!u.activeEffects)return;
    if(globalThis.CoriumPixi?.isRecording(g)){
      const responses=receipts.get(u)||{},items=[];
      for(const [kind,st] of Object.entries(u.activeEffects)){
        if(!SeasonActives.active(st,e.state,time)||kind==='shield'&&st.strength<=0||!profiles.has(st.id))continue;
        const hit=responses[st.id],flare=hit?1-clamp((time-hit.at)/.27):0;
        items.push(Object.freeze({kind,id:st.id,point:visualPoint(foot),trooper,flare}));
      }
      if(items.length)globalThis.CoriumPixi.drawVfx(g,'status',e,items,time);
      return;
    }
    const scale=e.scale*(trooper?.68:1),aura=e.reduced?1:e.preview?1.3:1.55,responses=receipts.get(u)||{};
    g.save();g.translate(foot.x,foot.y);g.scale(scale,scale);
    // Expand around torso height so the shield and status marks stay attached.
    g.translate(0,-16);g.scale(aura,aura);g.translate(0,16);
    for(const [kind,st] of Object.entries(u.activeEffects)){
      if(!SeasonActives.active(st,e.state,time)||kind==='shield'&&st.strength<=0)continue;
      const p=profiles.get(st.id);if(!p)continue;
      const age=time-(states.get(st)?.start??time),phase=e.reduced?0:age;
      const hit=responses[st.id],flare=hit?1-clamp((time-hit.at)/.27):0;
      switch(kind){
        case 'shield':{
          g.save();g.globalAlpha*=.42+flare*.38;sprite(g,12,0,-16,47,48);g.restore();
          if(st.strength<(states.get(st)?.max||1)*.45)path(g,[[4,-37],[1,-31],[6,-27],[3,-20]],p.edge,1.4);
          if(flare){const dir=Math.sign(e.point(hit.src.x,hit.src.y).x-foot.x)||1;spark(g,dir*16,-17,8*flare,p.edge)}
          break;
        }
        case 'mark':reticle(g,0,-24,11+4*flare,.2,p.ink);if(flare)spark(g,0,-25,9*flare,p.edge);break;
        case 'cover':braces(g,0,0,14+2*flare,flare?p.edge:p.ink);break;
        case 'bind':for(let i=0;i<6;i++){const a=tau*i/6;sprite(g,3,Math.cos(a)*9,-4+Math.sin(a)*3,8,5,a*.55)}break;
        case 'boost':{
          const engine=st.id==='SB01',dir=u.strike?Math.sign(e.point(u.strike.tx,u.strike.ty).x-foot.x)||1:u.side?-1:1;
          const firing=1-clamp((time-(u.strike?.at??-100))/.23);
          if(engine)sprite(g,15,-dir*8,-17,16+7*firing,21+3*Math.sin(phase*9),-.4*dir);
          spark(g,dir*(engine?12:9),-22,3+5*firing+Math.sin(phase*4)*.6,p.edge);break;
        }
      }
    }
    g.restore();
  }
  function opacity(u,time,e){
    const at=transfers.get(u);if(at==null||e.reduced)return 1;
    const k=clamp((time-at)/.28);return 1-.77*Math.sin(k*Math.PI);
  }
  function camera(scene,time){
    let amplitude=0,age=0;
    for(const item of scenes.get(scene)?.effects||[]){
      if(!peak(item))continue;
      const [,power,span]=direction[item.id],dt=time-item.at;
      if(!power||dt<0||dt>=span)continue;
      const strength=power*(1-dt/span)**1.6;
      if(strength>amplitude){amplitude=strength;age=dt}
    }
    return {x:amplitude*Math.sin(age*97),y:amplitude*Math.sin(age*133)*.7};
  }
  const transfers=new WeakMap(),recoils=new WeakMap();
  return {ready,observe,applied,clock,response,heal,directHit,endZone,pose,opacity,field,drawEvents,statusArt,camera};
})();
