// Unity owns the camera, world, models, lighting, animation and depth buffer.
// This adapter only positions HTML hit targets and draws the 2D command HUD.
;globalThis.CoriumStage=(()=>{
  const {sin,cos,PI,max,min,abs,hypot}=Math,rad=PI/180;
  const unitHeight=42*Math.SQRT2*Math.sqrt(1-(23/42)**2);
  const slots=[[],[[.246,.246],[-.251,.135],[.181,-.249]],[[-.246,.110],[.246,-.110]],[[0,0]]];
  const extent={union:[3.05,1.733,1.242],black_comet:[3.096,1.387,1.793],astra:[3.02,1.13,1.048],monarch:[3.18,2.096,.719]};
  const cache=new WeakMap();
  const beds=new WeakMap();
  let last,failed='',sequence=0;
  // Match Battlefield.Height on the native field. The parent samples the
  // same 97×97 bed for health bars, hit targets, muzzle and impact anchors.
  // Only height is returned in CSS pixels at scale 1. The picking plane
  // stays flat through zoom, pan, carrier travel and fractional orbit.
  function surface(stage,size=10){
    if(size!==10)return null;
    const bed=globalThis.document?.getElementById('corium-match')?.contentWindow?.coriumTerrainBed;
    if(!bed||bed.stage!==stage||bed.samples!==97||bed.heights?.length!==97*97)return null;
    if(beds.has(bed))return beds.get(bed);
    const q=bed.heights,n=bed.samples;
    const ease=t=>{t=max(0,min(1,(t-.15)/.7));return t*t*(3-2*t)};
    function standingHeight(x,y){
      if(!(x>-.5&&y>-.5&&x<9.5&&y<9.5))return 0;
      const u=(x+.5)*9.6,v=(y+.5)*9.6;
      if(stage<=5){
        const a=u/12-.5,b=v/12-.5;
        if(a<=0||b<=0||a>=7||b>=7)return 0;
        const i=Math.floor(a),j=Math.floor(b),k=6+12*i+(6+12*j)*n,next=k+12*n;
        const fx=ease(a-i),fy=ease(b-j);
        return unitHeight*((q[k]*(1-fx)+q[k+12]*fx)*(1-fy)+(q[next]*(1-fx)+q[next+12]*fx)*fy);
      }
      const i=min(n-2,Math.floor(u)),j=min(n-2,Math.floor(v)),a=u-i,b=v-j,k=j*n+i;
      return unitHeight*(a+b<=1?(1-a-b)*q[k]+a*q[k+1]+b*q[k+n]:
        (a+b-1)*q[k+n+1]+(1-a)*q[k+n]+(1-b)*q[k+1]);
    }
    const data={standingHeight,tileHeight:()=>0};
    beds.set(bed,data);
    return data;
  }
  function hull(points){
    const sorted=points.slice().sort((a,b)=>a.x-b.x||a.y-b.y);
    function half(list){
      const path=[];
      for(const p of list){
        while(path.length>=2){
          const b=path.at(-1),a=path.at(-2);
          if((b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x)>1e-7)break;
          path.pop();
        }
        path.push(p);
      }
      path.pop();return path;
    }
    return [...half(sorted),...half(sorted.reverse())];
  }
  function carrierVisual(e,side,p){
    if(e.preview||!e.state)return p;
    let row=cache.get(e);
    if(!row)cache.set(e,row=[]);
    if(row[side])return row[side];
    const faction=e.state.teams[side],mid=((e.boardSize||10)-1)*.5;
    const [length,width,height]=extent[faction]||extent.union;
    const nx=p.wx-mid,nz=p.wy-mid,l=hypot(nx,nz)||1;
    const a=Math.atan2(nx,nz)+PI/2,c=cos(a),s=sin(a),turn=(e.rotation||0)*PI/2;
    const origin=e.plane(p.wx,p.wy),offset=(p.x-origin.x)/(84*e.scale);
    const fall=e.state.carrierHP?.[side]<=0?min(1,max(0,(e.time-e.state.elapsed)/1.15)):0;
    const lift=max(.39,(origin.y-p.y)/e.scale/unitHeight-min(height*.5,e.stage>5?.45:.18))+
      (p.lift||0)/unitHeight+(e.reduced?0:.024*sin(1.62*e.time+side))-.48*fall;
    const startX=nx+offset*(cos(turn)+sin(turn)),startZ=nz+offset*(sin(turn)-cos(turn));
    const gap=(e.boardSize||10)*.5+.12;
    const ground=[],screen=[];
    let pushX=0,pushZ=0;
    for(const along of [-.49,.49])for(const across of [-.48,.48])for(const top of [0,.78]){
      const dx=along*length*s+across*width*c,dz=along*length*c-across*width*s;
      const drop=-(lift+top*height)*unitHeight/46;
      const x=startX+dx+drop*(cos(turn)-sin(turn)),z=startZ+dz+drop*(cos(turn)+sin(turn));
      ground.push({x,z});
      pushX=max(pushX,gap-x*Math.sign(nx));
      pushZ=max(pushZ,gap-z*Math.sign(nz));
    }
    const push=min(abs(nx)<.001?Infinity:pushX*l/abs(nx),abs(nz)<.001?Infinity:pushZ*l/abs(nz));
    const x=startX+nx*push/l,z=startZ+nz*push/l;
    for(const v of ground){
      v.x+=x-startX;v.z+=z-startZ;
      screen.push(e.plane(v.x+mid,v.z+mid));
    }
    const at=e.plane(x+mid,z+mid);
    const clearance=max(min(...ground.map(v=>Math.sign(nx)*v.x)),min(...ground.map(v=>Math.sign(nz)*v.z)))-(e.boardSize||10)*.5;
    const visual={x,y:lift,z,hull:hull(screen),scale:faction==='black_comet'?1.2:1,
      rotation:[fall*.22,a,p.roll||0],clearance,push,footprint:ground,side,faction};
    return row[side]={...p,x:at.x,y:at.y-(lift+height*.32)*unitHeight*e.scale,
      wx:x+mid,wy:z+mid,logicalWx:p.wx,logicalWy:p.wy,visual};
  }
  function carrierHit(p,x,y){
    const h=p?.visual?.hull;
    return !!h?.length&&h.every((a,j)=>{const b=h[(j+1)%h.length];return (b.x-a.x)*(y-a.y)>=(b.y-a.y)*(x-a.x)-.001});
  }
  // An elite can share a berth with its own miners. Give the two silhouettes
  // opposite sides of the projected cell. Work from displayed centres so the
  // wedge opens during approach and closes gradually on the first stride.
  // No commands, logical coordinates, reservations or target cells are moved.
  function makeRoom(i,e,view,t,list){
    const crews=new Map();
    if(e.preview||!view.troops.length||!view.captains.length)return crews;
    const turn=(e.rotation||0)*PI/2,c=cos(turn),s=sin(turn);
    const nx=c+s,ny=s-c;
    for(const u of view.captains){
      if(!u.live||u.hidden)continue;
      const pose=list.find(v=>v.member===-1&&v.side===u.side&&v.id===u.id);
      if(!pose)continue;
      const at=pose.ingress>0?u:pose;
      let strongest=0;
      for(const crew of view.troops){
        if(!(crew.hp>0)||crew.hidden||crew.side!==u.side||!Number.isFinite(crew.serial??crew.lane))continue;
        const centre=CombatArt.position(crew,t);
        const distance=hypot(centre.x-at.x,centre.y-at.y);
        if(!(distance<.82))continue;
        const k=min(1,(.82-distance)/.76),weight=k*k*(3-2*k);
        strongest=max(strongest,weight);
        // Keep every boot centre inside the original cell at rest, even
        // with the camera half way between two cardinal directions.
        const f=pose.ingress>0?min(1,pose.ingress/.24):1;
        const spread=weight*f*f*(3-2*f);
        if(spread>(crews.get(crew)?.spread??0)){
          const shift=(u.side?1:-1)*min(.214,.233/max(abs(nx),abs(ny)))*spread;
          crews.set(crew,{spread,x:centre.x+nx*shift,y:centre.y+ny*shift});
        }
      }
      if(strongest>0){
        const shift=(u.side?-1:1)*.315*strongest;
        pose.slotX=nx*shift;pose.slotY=ny*shift;
        pose.x+=pose.slotX;pose.y+=pose.slotY;
      }
    }
    if(crews.size)i.crewOffsets=Array.from(crews,([u,p])=>({
      side:u.side,serial:u.serial??u.lane,x:p.x,y:p.y
    }));
    return crews;
  }
  function poses(i,e,view,t,air){
    const list=CoriumNativePoses(view,t,air,e.reduced,e);
    i.crewOffsets=undefined;
    const crews=makeRoom(i,e,view,t,list);
    if(!e.preview)for(const side of [0,1]){
      const p=TerritosWorld.pose(e,side),v=p.visual;
      if(v)list.push({side,serial:0,member:-2,x:p.wx,y:p.wy,
        lift:v.y,yaw:v.rotation[1]/rad,pitch:v.rotation[0]/rad,roll:v.rotation[2]/rad});
    }
    i.contacts=list.slice();i.members=new Map();i.hud=new Map();
    for(const u of [...view.captains,...view.troops]){
      if(u.id?!u.live:!(u.hp>0))continue;
      const pos=u.id?list.find(v=>v.side===u.side&&v.id===u.id):crews.get(u)||CombatArt.position(u,t);
      if(!pos)continue;
      const pt=e.point(pos.x,pos.y),scale=e.scale;
      const foot=pt.y-(u.id?pos.lift||0:0)*unitHeight*scale;
      const top=foot-(u.id?(u.faction==='astra'?52:45):[0,45,59,69][u.tier||1])*scale;
      const width=(u.id?28:15)*scale,height=max(2.1,3*scale);
      const icons=[];
      if(u.id&&view.squadIds?.[u.side]?.[0]===u.id)
        icons.push({text:'♛',size:13*scale,color:'#ffdc82',x:pt.x-7*scale,y:top-10*scale});
      if(u.id&&!u.side&&view.phase==='command'&&u.commands?.length)
        icons.push({text:'✓',size:12*scale,color:'#88ffe4',x:pt.x+7*scale,y:top-10*scale});
      const bar={x:pt.x-width/2,y:top,width,height};
      const body={left:pt.x-15*scale,right:pt.x+15*scale,top:top+height+1,bottom:foot+3*scale};
      i.hud.set(u,{bar,body,rect:body,x:pt.x,headY:body.top+5*scale,headRadius:5*scale,icons});
      if(u.id&&pos.ingress)i.hud.get(u).ingressAlpha=globalThis.CoriumIngress?.hud(view,u);
      if(u.id)continue;
      // Native member transforms own gait, recoil, death, and support.
      // Only the projected squad formation is needed for HUD selection.
      const dots=[];
      for(const m of u.members||[{hp:u.hp,index:0}]){
        if(!(m?.hp>0))continue;
        const o=slots[u.tier||1]?.[m.index]||[0,0],sign=u.side?-1:1;
        const x=pos.x+sign*o[0],y=pos.y+sign*o[1];
        dots.push({...e.point(x,y),index:m.index});
        i.contacts.push({side:u.side,serial:u.serial,member:m.index,x,y,scale:1,lift:0});
      }
      i.members.set(u,dots);
    }
    i.poses=list;return list;
  }
  const surfaceAPI={
    modeFor:()=>true,resolveRotation:(_,r)=>r,surface,
    regularGrid(point,unproject,size){
      const tileOutline=(x,y)=>[point(x-.5,y-.5),point(x+.5,y-.5),point(x+.5,y+.5),point(x-.5,y+.5)];
      return {tileOutline,segments:(x,y)=>{const a=tileOutline(x,y);return a.map((p,j)=>[p,a[(j+1)%4]])},
        pick:(x,y)=>{const p=unproject(x,y),u=Math.round(p.x),v=Math.round(p.y);
          return u>=0&&v>=0&&u<size&&v<size?{x:u,y:v}:{x:-1,y:-1}}};
    }
  };
  function begin(input,w,h,ratio,e,view,t,showcase,shots){
    if(!input||!view||!(w>0&&h>0))return null;
    const g=input.getContext('2d',{alpha:true});if(!g)return null;
    if(input.width!==Math.round(w*ratio))input.width=Math.round(w*ratio);
    if(input.height!==Math.round(h*ratio))input.height=Math.round(h*ratio);
    g.setTransform(ratio,0,0,ratio,0,0);g.clearRect(0,0,w,h);
    const i=last={canvas:input,input,w,h,e,view,active:false,stagePresented:false,frames:++sequence};
    try{
      if(!e.plane)e={...e,plane:e.gridPoint||e.point};
      // Skill exhibits supply a standalone, flat projection. Their grid
      // still uses that projection while bodies share the terrain datum.
      if(e.preview&&!e.surface){
        const bed=surface(e.stage,e.boardSize),plane=e.plane;
        if(bed)e={...e,surface:bed,point:(x,y)=>{
          const p=plane(x,y);return {x:p.x,y:p.y-bed.standingHeight(x,y)*e.scale};
        }};
      }
      i.e=e;
      if(!window.CoriumPaintStage(i,e,view,t,w,h))return null;
      i.active=true;i.stagePresented=true;
      if(!e.preview&&!showcase){
        const mode=e.gridMode==='targeting'?'targeting':view.phase==='action'?'action':'idle';
        window.CoriumStraightGrid(g,e,{mode,outer:.23,inner:mode==='targeting'?.14:.042});
      }
      if(!e.preview&&!showcase)globalThis.CoriumIngress?.draw(g,e,view,i);
      globalThis.CoriumSkillFX?.draw(g,e,view,t,shots,i);
      if(!e.preview&&!showcase)globalThis.CoriumSquadInspector?.frame(i,e,view,g);
      return g;
    }catch(err){
      if(!failed)console.error('Unity presentation',err);
      failed=err.message||String(err);return null;
    }
  }
  // Destination rings stay on the tactical plane, including a fractional
  // orbit. Only local plans enter this lookup. No duplicate 3D body is made.
  function destination(g,p,scale,u,focused){
    if(!last||u.side||!u.live)return;
    const r=15*scale;
    const ring=last.destinations??=new Map();
    ring.set(u,{x:p.x,y:p.y,r});
    g.save();g.translate(p.x,p.y);
    g.scale(scale,scale);
    const edge=focused?'#e7ff9a':'#8ef9e6';
    g.fillStyle='rgba(9,36,46,.75)';g.strokeStyle=edge;g.lineWidth=1.55;
    g.beginPath();g.ellipse(0,0,15,8,0,0,2*PI);g.fill();g.stroke();
    g.beginPath();g.moveTo(-5,0);g.lineTo(-1,3.2);g.lineTo(6,-3);g.lineWidth=2.25;g.stroke();
    g.restore();
  }
  function ghostHit(x,y,owners){
    let best=null,d=Infinity;
    for(const u of owners){
      const p=last?.destinations?.get(u);
      if(!p||u.side||!u.live)continue;
      const r=hypot(x-p.x,(y-p.y)*1.6);
      if(r<d&&r<=max(12,p.r)){best=u;d=r}
    }
    return best;
  }
  function bodyHit(canvas,view,x,y){
    if(last?.input!==canvas||last.view!==view||!last.active)return null;
    let best=null,depth=-Infinity;
    for(const u of view.captains){
      const h=last.hud.get(u);
      if(!h||!u.live||h.body.bottom<=depth)continue;
      const m=h.headRadius*1.35,at=min(h.body.bottom-m,max(h.headY,y));
      if(hypot(x-h.x,y-at)<=m){depth=h.body.bottom;best=u}
    }
    return best;
  }
  function release(input){if(!input||last?.input===input){window.CoriumReleaseStage?.();last=null;failed=''}}
  function fieldAvailability(input,s){
    if(failed||window.CoriumStageError?.(s))return 'failed';
    if(last?.view!==s||last.input!==input)return 'ready';
    if(last.active)return 'painted';
    return window.CoriumStageWait?.(s)==='pending'?'loading':'ready';
  }
  function state(){
    const w=document.getElementById('corium-match')?.contentWindow;
    const err=failed||w?.coriumStageFailed||window.CoriumStageError?.(last?.view);
    return {mode:err?'failed':'unity',loadState:err?'failed':'ready',reason:failed,frames:last?.frames||0,
      stage:last?.e.stage,boardSize:last?.e.boardSize,externalElites:{},loaded:w?.coriumLoaded,expected:w?.coriumExpected};
  }
  function actorInfo(){
    if(!last?.active)return [];
    return [...last.hud.keys()].map(u=>({id:u.id,side:u.side,role:u.role,visible:true,awaitingExternal:false}));
  }
  queueMicrotask(()=>globalThis.dispatchEvent(new Event('corium-unity-ready')));
  return {poses,begin,state,destination,ghostHit,bodyHit,actorInfo,surfaceAPI,carrierVisual,carrierHit,fieldAvailability,release,
    graphicsFailure:()=>!!failed,dispose:()=>release(),retryField:()=>release(),
    gridInfo:()=>last&&({columns:10,rows:10,cells:100,overlaySegments:22}),
    projected:(x,y,z=0)=>{if(!last)return null;const p=last.e.plane(x,y);
      return {x:p.x,y:p.y-z*last.e.scale*unitHeight}},
    unitHud:u=>last?.hud?.get(u)??null,
    unitHudInfo:()=>[...(last?.hud||[])].map(([u,h])=>({id:u.id,side:u.side,...h}))};
})();
