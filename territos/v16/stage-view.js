// Local hooks supply settled HP, never damage before mitigation or overheal.
// Keep transient ink outside the simulation, the save and the network packet.
globalThis.CoriumVitals=(()=>{
  const scenes=new WeakMap(),life=.88;
  function add(scene,u,amount,at=scene.elapsed){
    if(!Number.isFinite(amount)||Math.abs(amount)<1e-6||globalThis.CORIUM_SKILL_PREVIEW)return;
    let active=scenes.get(scene);
    if(!active)scenes.set(scene,active=new Map());
    let pair=active.get(u);
    if(!pair)active.set(u,pair=[null,null]);
    const lane=amount>0?1:0,last=pair[lane];
    // A simultaneous volley uses one number. Never net healing against a hit.
    if(last&&at>=last.at&&at-last.at<.12)amount+=last.amount;
    pair[lane]={at,amount,text:(lane?'+':'-')+Math.max(1,Math.round(Math.abs(amount)))};
  }
  // Remote play never runs local settlement. Compare consecutive public
  // frames only, before reconcile updates the existing actor in place.
  function remote(scene,next,u,v){
    if(next.elapsed<scene.elapsed||next.elapsed-scene.elapsed>life)return;
    const elite=!!v.id,at=next.elapsed;
    const before=elite?u.curhp:u.hp,now=elite?v.curhp:v.hp;
    if(!Number.isFinite(before)||!Number.isFinite(now))return;
    const hit=next.damageCues?.get(v);
    const loss=elite?(v.damageTaken||0)-(u.damageTaken||0):
      hit&&hit.at>scene.elapsed?(hit.amount||0)+(hit.sacrifice||0):0;
    if(loss>0)add(scene,u,-loss,at);
    // Stat upgrades, transformation and recall are not healing.
    const gained=(elite?u.hp===v.hp&&v.live:u.maxhp===v.maxhp&&now>0)?now-before+loss:0;
    const healed=gained>1e-6?gained:0;
    if(healed)add(scene,u,healed,at);
    // The old object survives reconciliation. Its portrait queue is keyed by
    // that object, while the server receipt belongs to the new snapshot.
    if(elite&&(loss>0||healed)&&typeof DeploymentHUD!=='undefined'){
      const receipt=loss>0&&hit?.at>=scene.elapsed&&hit.at<=at?hit:null;
      DeploymentHUD.remote(u,receipt,healed,at);
    }
  }
  function draw(g,e,scene,time,w,h){
    const active=scenes.get(scene);
    if(!active?.size)return;
    const size=Math.max(9,Math.min(12,Math.round(h*.026))),taken=[];
    const hud=u=>globalThis.CoriumStage?.unitHud?.(u);
    function reserve(u){
      const b=hud(u)?.bar;
      if(b)taken.push([b.x-2,b.y-2,b.x+b.width+2,b.y+b.height+(u.id?5:2)]);
    }
    for(const u of scene.captains)if(u.live)reserve(u);
    for(const u of scene.troops)if(u.hp>0)reserve(u);
    g.save();
    g.font='800 '+size+'px system-ui';g.textAlign='left';g.textBaseline='middle';
    g.strokeStyle='#06111df2';g.lineWidth=2.4;g.lineJoin='round';
    for(const [u,pair] of active){
      const native=hud(u);
      for(let lane=0;lane<2;lane++){
        const event=pair[lane];
        if(!event)continue;
        const age=globalThis.CoriumEffects.forScene(scene).age(event,time);
        if(age>=life||age<-.01){pair[lane]=null;continue}
        if(native?.hidden)continue;
        let bar=native?.bar;
        if(!bar){
          // A fatal impact removes the model's bar in the same frame.
          const p=scene.damageCues?.get(u)||u;
          const point=e.point(p.x,p.y);
          bar={x:point.x-8,y:point.y-(u.id?42:20)*e.scale,width:16,height:3};
        }
        const width=event.width??=Math.ceil(g.measureText(event.text).width);
        const lift=e.reduced?0:Math.min(7,age*11);
        const mid=bar.y+bar.height/2-lift;
        let x,y;
        for(let i=0;i<8;i++){
          x=Math.round(i%2?bar.x-width-5:bar.x+bar.width+5);
          y=Math.round(mid+[0,-1,1,-2][i>>1]*(size+3));
          if(x<2||x+width>w-2||y<size||y>h-size)continue;
          if(!taken.some(([l,t,r,b])=>x<r+1&&x+width+1>l&&y-size*.5<b&&y+size*.5>t))break;
        }
        x=Math.min(w-width-2,Math.max(2,x));y=Math.min(h-size,Math.max(size,y));
        taken.push([x,y-size*.6,x+width,y+size*.6]);
        g.globalAlpha=Math.min(1,(life-age)/.24);
        g.fillStyle=lane?'#78ff9a':'#ff6969';
        g.strokeText(event.text,x,y);g.fillText(event.text,x,y);
      }
      if(!pair[0]&&!pair[1])active.delete(u);
    }
    g.restore();
  }
  return Object.freeze({add,remote,draw});
})();

const TerritosWorld = (() => {
function createFieldSignals(landing){
  const focus=new WeakMap();
  let info={};
  function inspect(s,e,x,y){
    if(s.environment?.kind!=='none'||s.phase==='ended')return;
    let worker,nearest=1;
    for(const t of s.troops){
      if(t.side||t.hp<=0)continue;
      const hud=globalThis.CoriumStage?.unitHud?.(t);
      if(hud?.hidden)continue;
      const pos=CombatArt.position(t,e.time),p=CombatArt.foot(e,pos.x,pos.y,t.lane);
      const dx=(x-p.x)/Math.max(10,11*e.scale),dy=(y-p.y+11*e.scale)/Math.max(13,15*e.scale);
      const score=dx*dx+dy*dy;
      if(score<=nearest){nearest=score;worker=t}
    }
    if(worker)focus.set(s,{worker});
  }

  // Project a frozen public board, rechecking contact and the same next-step
  // detour as troopStep. A detour can return to a previous cell so stop at
  // cycles. Do not advance work, orePath caches or simulation time.
  function haul(s,t){
    if(t.mode!=='back'||t.returnedRound===s.round||t.activeEffects?.bind?.until>s.elapsed)return [];
    const goals=border(s.site[t.side]),field=buildOreDistances(goals),seen=new Set();
    const rivals=s.troops.filter(u=>u.side!==t.side&&canHoldTrooperContact(u));
    const blocked=new Set(s.captains.filter(u=>u.live&&u.side!==t.side).map(cellKey));
    const route=[];let at=t,detour;
    while(field[cellKey(at)]>0&&!seen.has(cellKey(at))){
      if(rivals.some(u=>trooperCanReach(at,u)))break;
      seen.add(cellKey(at));
      const step=d=>neighbors(at.x,at.y).find(p=>p.x>=0&&p.y>=0&&p.x<fieldSize(s)&&p.y<fieldSize(s)&&d[cellKey(p)]===d[cellKey(at)]-1);
      let next=step(field);
      if(next&&blocked.has(cellKey(next))){
        detour??=buildOreDistances(goals,blocked);
        next=detour[cellKey(at)]>0?step(detour):null;
      }
      if(!next||seen.has(cellKey(next)))break;
      route.push(next);at=next;
    }
    return route;
  }

  function draw(g,e,s,time,selected,w,h){
    info={};
    const env=s.environment;
    if(!env||s.phase==='ended')return;
    const k=Math.max(.77,Math.min(1.52,e.scale)),tau=2*Math.PI;
    const mix=(p,q,r)=>({x:p.x+(q.x-p.x)*r,y:p.y+(q.y-p.y)*r});
    g.save();g.lineJoin=g.lineCap='round';
    function ink(color,width){
      g.strokeStyle='#141c26cb';g.lineWidth=width*k+1.7;g.stroke();
      g.strokeStyle=color;g.lineWidth=width*k;g.stroke();
    }
    function path(points){
      points.forEach((p,i)=>g[i?'lineTo':'moveTo'](p.x,p.y));
    }
    const low=globalThis.CORIUM_VIEW?.quality==='low';
    const still=e.reduced||low||globalThis.CORIUM_VIEW?.particles===false;
    const inspected=focus.get(s);
    if(inspected){
      const t=inspected.worker;
      if(selected||selectedTag||popup||!s.troops.includes(t)||t.hp<=0||env.kind!=='none')focus.delete(s);
      else{
        // Refresh on actual blocker or depot changes, never every render.
        const key=[env.revision,s.site[t.side],s.round,t.mode,cellKey(t),t.activeEffects?.bind?.until>s.elapsed,
          ...s.troops.filter(u=>u.side&&u.hp>0).map(cellKey),'-',...s.captains.filter(u=>u.side&&u.live).map(cellKey),
          '-',...s.wallCells].join('/');
        if(key!==inspected.key){inspected.route=haul(s,t);inspected.key=key}
        const route=inspected.route,pos=CombatArt.position(t,time),p=CombatArt.foot(e,pos.x,pos.y,t.lane);
        const points=route.map(v=>e.gridPoint(v.x,v.y));
        const cargo=t.mode==='back',color=cargo?'#f2c9ff':'#9df8e4';
        if(points.length){
          g.save();g.setLineDash([5*k,4*k]);g.lineDashOffset=still?0:-time*18*k;
          g.beginPath();path([p,...points]);ink(color,2);g.restore();
          const q=points.at(-1);g.beginPath();g.ellipse(q.x,q.y,5*k,3*k,0,0,tau);ink(color,1.8);
        }
        g.beginPath();g.ellipse(p.x,p.y,13*k,6.8*k,0,0,tau);ink(color,1.7);
        const label=cargo?'귀환 중 · 미입고 '+t.carry:t.mode==='mining'?'채굴 중':t.mine==null?'대기 중':'광산 이동 중';
        const hud=globalThis.CoriumStage?.unitHud?.(t)?.bar;
        const size=Math.max(11,Math.round(k*12));
        g.font='700 '+size+'px system-ui';g.textBaseline='middle';g.textAlign='center';
        const half=g.measureText(label).width/2+7,bx=Math.min(w-half-6,Math.max(half+6,p.x));
        let by=(hud?.y??p.y-33*e.scale)-21*k;
        if(by<52)by=Math.min(h-32,p.y+24*k);
        g.beginPath();g.roundRect(bx-half,by-size*.9,half*2,size*1.8,5*k);
        g.fillStyle='#0b1b2af2';g.fill();g.strokeStyle=color;g.lineWidth=1;g.stroke();
        g.fillStyle=color;g.fillText(label,bx,by+.4);
        info.haul={label,route};
      }
    }
    if(env.kind==='vein'){
      for(const idx of [env.next,env.current]){
        const tile=s.mines[idx];if(idx==null||!tile)continue;
        const active=idx===env.current,[x,y]=tile,edges=e.tileOutline(x,y);
        const glow=still?.55:(1+Math.sin(3*time))*.5;
        g.save();g.beginPath();path(edges);g.closePath();
        if(active){
          g.fillStyle='rgba(81,255,197,'+(.065+glow*.09)+')';g.fill();
          ink('#92ffd6',1.7+glow*.82);
          info.resonant=idx;
        }else{
          g.setLineDash([5*k,4*k]);ink('#e3c3ff',1.25);
          info.next=idx;
        }
        g.restore();
      }
    }
    if(env.kind==='rockfall'){
      const falling=info.falling=[];
      for(const rock of env.rocks){
        if(rock.hp<=0||rock.at==null||time<rock.at||time-rock.at>=landing)continue;
        const {x,y}=rock,edges=e.tileOutline(x,y),center=e.gridPoint(x,y);
        falling.push(cellKey(rock));
        g.beginPath();
        for(let j=0;j<4;j++){
          const a=edges[j],b=edges[(j+1)%4];
          path([a,mix(a,b,.38),mix(mix(a,b,.52),center,.27),mix(a,b,.6),b]);
        }
        ink('#ffbf6d',2.6);
        // The engine has already reserved this cell. Telegraph that fact
        // before the physical drop without revealing future random picks.
        const a=still?1:Math.min(1,(time-rock.at)/landing);
        g.beginPath();
        for(const p of edges){
          const outer=mix(center,p,.59-.18*a),inner=mix(center,p,.28-.10*a);
          path([outer,inner]);
        }
        ink('#ffe0a3',2.1);
      }
    }

    // Use the very route the 3D ghost and command renderer are presenting.
    // Never infer hazards from a seed or include undisclosed enemy traps.
    const zone=env.warning;
    if(zone){
      const route=selected?.live&&!selected.side&&(selected.mode==='move'||!selected.mode)
        ?e.plannedMoves.get(selected):null;
      const danger=info.exposed=[];
      const late=s.phase==='action'&&s.left<=2;
      const shade=late&&!still?.5+.5*Math.sin(time*7):.65;
      const lo=zone.x,top=zone.y,end=lo+zone.size,bottom=top+zone.size;
      for(let y=top;y<bottom;y++)for(let x=lo;x<end;x++){
        const crossed=route?.some(p=>p.x===x&&p.y===y);
        if(!crossed&&!late&&!still)continue;
        const corners=e.tileOutline(x,y),center=e.gridPoint(x,y);
        const edges=[y===top,x===end-1,y===bottom-1,x===lo];
        g.beginPath();
        for(let j=0;j<4;j++){
          if(!edges[j]&&!crossed)continue;
          const a=corners[j],b=corners[(j+1)%4];
          path([mix(a,b,.04),mix(a,b,.96)]);
          if(still||crossed)for(const d of [.26,.72]){
            const from=mix(a,b,d);
            path([from,mix(from,center,.19)]);
          }
        }
        ink(crossed?'#ffe291':'#ffa475',crossed?2.6:late?1.75+shade:1.3);
        if(!crossed)continue;
        danger.push(x+y*fieldSize(s));
        const stop=route.at(-1);
        if(x===stop.x&&y===stop.y){
          info.exposedEnd=cellKey(stop);
          // Only a unit still here at the end of action takes the pulse.
          // Ring the destination and use simple slashes for transit cells.
          g.beginPath();g.ellipse(center.x,center.y,12*k,8*k,0,0,tau);
          ink('#ff9867',1.9);
        }
        // Two compact slash cuts leave the destination icon and path visible.
        g.beginPath();
        for(const n of [-1,1]){
          const x=center.x+n*4*k,y=center.y;
          g.moveTo(x-2*k,y+5*k);g.lineTo(x+2*k,y-5*k);
        }
        ink('#ffdb7a',2.7);
      }
    }
    // These circles read the actual remaining status. An existing, longer
    // bind or a propagated mark is never drawn with a fresh two-second timer.
    for(const u of s.captains){
      if(!u.live||!u.activeEffects)continue;
      const {mark,bind}=u.activeEffects;
      for(const status of [mark,bind]){
        if(!status||!(status.until>time)||status===bind&&status.id!=='FB01')continue;
        const root=status===bind,remain=status.until-time;
        const at=CombatArt.position(u,time),p=CombatArt.foot(e,at.x,at.y,u.lane);
        const radius=(root?15:19)*k;
        g.beginPath();g.ellipse(p.x,p.y,radius,radius*.55,0,-Math.PI/2,-Math.PI/2+tau*Math.min(1,remain/2));
        ink(root?'#ffb465':'#92ebff',1.8);
        (info.timers??=[]).push({kind:root?'bind':'mark',id:u.id,remain});
      }
    }
    g.restore();
  }
  return {draw,inspect,clear:s=>focus.delete(s),info:()=>info};
}
  const fieldSignals=createFieldSignals(0.74);
  const teamColors=['#6ce1e8','#ff8f70'];
  let displayKey, displayScene;
  function anglePoint(x,y,turn) {
    const angle=turn*Math.PI/2,c=Math.cos(angle),s=Math.sin(angle),u=x-(fieldSize()-1)/2,v=y-(fieldSize()-1)/2;
    return {x:(u*(c+s)+v*(s-c))*42,y:(u*(c-s)+v*(c+s))*23};
  }
  const clamp=t=>Math.max(0,Math.min(1,t));
  const ease=t=>{t=clamp(t);return t*t*t*(10+t*(-15+6*t))};
  const motionPreference=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null;
  function transit(scene,side,time,reduced){
    const leg=scene.voyages?.[side],site=scene.site[side];
    if(!leg||reduced)return {site,power:0,lift:0,roll:0};
    const t=clamp((time-leg.at)/1.2);
    if(t>=1)return {site,power:0,lift:0,roll:0};
    const progress=ease((t-.09)/.82),pulse=Math.sin(Math.PI*t);
    return {site:leg.from+leg.delta*progress,power:pulse,lift:9*pulse*pulse,roll:.035*Math.sin(2*Math.PI*t)*leg.delta};
  }
  function camera(w,h,showcase=false,n=fieldSize()) {
    if(n===10&&!showcase){
      const compact=h<535,top=compact?30:47,bottom=compact?15:26;
      const left=Math.min(w*.105,compact?63:96),right=compact?13:25;
      const fit=Math.max(.10,Math.min((w-left-right)/844,(h-top-bottom)/514));
      const x=w*.5+(left-right)*.30,y=(top+h-bottom)*.5-fit*7;
      return {x,y,wideX:x,wideY:y,scale:fit/1.10,defaultZoom:1.14,introZoom:.96};
    }
    if(showcase){
      const compact=h<530, left=w*(compact ? .33 : .35);
      const scale=Math.max(.15,Math.min((w-left)*.96/960,h*.91/520));
      return {x:left+(w-left)*.5,y:h*.5-43*scale,scale};
    }
    const top=h<535?34:55,bottom=h<535?30:48,left=w<900?60:110,right=w<900?9:23;
    // Keep the old wide framing for the launch reel only. Interactive play
    // starts at the close view (reference 2), with further zoom-in allowed.
    const scale=Math.max(.15,Math.min((w-left-right)/960,(h-top-bottom)/520));
    // A small downward bias keeps the opponent's carrier clear of the HUD.
    // Start a little lower, then settle a few pixels further down with the zoom.
    const center=(top+h-bottom)*.5,wideDrop=Math.min(8,h*.014),closeDrop=Math.min(22,h*.035);
    return {x:w*.5,y:center-32*scale+closeDrop,wideX:(left+w-right)*.5,wideY:center-50*scale+wideDrop,scale,defaultZoom:1.42,introZoom:1};
  }
  function launchProgress(sequence,reduced=false){
    return sequence?.kind==='launch'&&!reduced?ease((sequence.age-.55)/Math.max(.1,sequence.span-.55)):1;
  }
  function presentationZoom(fit,requested,sequence,reduced=false){
    const target=Math.max(fit.defaultZoom,Number.isFinite(requested)?requested:0),progress=launchProgress(sequence,reduced);
    return progress===1?target:fit.introZoom+(target-fit.introZoom)*progress;
  }
  function presentationCenter(fit,sequence,reduced=false){
    const progress=launchProgress(sequence,reduced);
    return progress===1?{x:fit.x,y:fit.y}:{x:fit.wideX+(fit.x-fit.wideX)*progress,y:fit.wideY+(fit.y-fit.wideY)*progress};
  }
function ultimatePan(scene,time,center,rotation,scale,w,h){
  if(scene?.phase!=='action'||scene.winner!=null||scene.matchMode==='tutorial'||
     !scene.ultimateCues?.length||globalThis.CORIUM_SKILL_PREVIEW)return;
  const ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
  const inside=p=>p?.x>=0&&p.x<fieldSize(scene)&&p.y>=0&&p.y<fieldSize(scene);
  let x=0,y=0,total=0;
  for(const cue of scene.ultimateCues){
    const age=time-cue.at,wing=cue.faction==='union',gate=cue.faction==='astra';
    const end=wing?2.69:1.38;
    if(!(age>0&&age<end)||!inside(cue))continue;
    const peak=wing?1.8:gate?.65:cue.faction==='monarch'?.49:.37;
    const beat=ease(age/peak)*(1-ease((age-peak)/(end-peak)));
    let a=cue.x,b=cue.y;
    if(wing||gate){
      if(!cue.tiles?.length)continue;
      let dx=0,dy=0,n=0;
      for(const tile of cue.tiles){
        const t=gate?tile.to:tile;
        if(inside(t)){dx+=t.x;dy+=t.y;n++}
      }
      if(!n)continue;
      const r=wing?ease(age/1.38):ease(age/.85);
      a+=(dx/n-a)*r;b+=(dy/n-b)*r;
    }else if(cue.faction==='black_comet'){
      if(inside(cue.bank)){
        const r=ease((age-.24)/.92);
        a=cue.bank.x+(a-cue.bank.x)*r;b=cue.bank.y+(b-cue.bank.y)*r;
      }
    }else if(cue.faction!=='monarch')continue;
    x+=(a-(fieldSize(scene)-1)/2)*beat;y+=(b-(fieldSize(scene)-1)/2)*beat;total+=beat;
  }
  if(!total)return;
  const angle=rotation*Math.PI/2,c=Math.cos(angle),s=Math.sin(angle);
  const k=scale/Math.max(1,total);
  const dx=-5*k*(x*(c+s)+y*(s-c)),dy=-3.7*k*(x*(c-s)+y*(c+s));
  const length=Math.hypot(dx,dy);
  const limit=Math.min(15,w*.021,h*.033);
  const gain=limit/Math.max(length,limit,.001);
  center.x+=dx*gain;center.y+=dy*gain;
}
  function envFor(w,h,scene,number,showcase,cam,time=scene.elapsed||0) {
    const boardSize=fieldSize(scene),mid=(boardSize-1)/2;
    const fit=camera(w,h,showcase,boardSize),leg=scene.voyages?.[0],age=leg?time-leg.at:Infinity;
    let rotation=(4-scene.site[0])%4;
    const reduced=!!motionPreference?.matches||!!globalThis.CORIUM_VIEW?.reduceMotion;
    if(!showcase&&leg&&age>=0&&age<1.2&&!reduced)rotation=-leg.from-leg.delta*ease((age-.07)/1.08);
    const sequence=!showcase&&typeof BattleCinema!=='undefined'&&BattleCinema.at(scene);
    const zoom=showcase?1:presentationZoom(fit,cam.zoom,sequence,reduced);
    const scale=fit.scale*zoom;
    // Snap just the shared projection origin to the backing pixel grid. Do not
    // round each tile vertex or quantize the smooth pinch/rotation independently.
    const density=Number.isFinite(cam.pixelRatio)&&cam.pixelRatio>0?cam.pixelRatio:1;
    const snap=v=>Math.round(v*density)/density;
    // Keep the wide launch framing, then settle on a centered battlefield.
    // Rendering, units and tactical picking all share this projection.
    const center=presentationCenter(fit,sequence,reduced);
    if(!reduced&&sequence?.kind==='launch'){
      const u=launchProgress(sequence),arc=fit.scale*Math.sin(Math.PI*u)**2;
      const [x,y]=[[18,-8],[-30,9],[25,11],[0,-24]][Math.floor((number-1)/5)]||[0,0];
      center.x+=x*arc;center.y+=y*arc;
    }
    const relief=TerrainRelief.forStage(number),masterAPI=globalThis.CoriumStage?.surfaceAPI;
    rotation=masterAPI?.resolveRotation(number,rotation,scene,time,reduced,showcase)??rotation;
    if(!showcase&&Number.isFinite(cam.orbit))rotation+=cam.orbit;
    if(!showcase&&!reduced&&!sequence&&age>=1.2)ultimatePan(scene,time,center,rotation,scale,w,h);
    const ox=snap(center.x+(showcase?0:cam.dx)),oy=snap(center.y+(showcase?0:cam.dy));
    const a=rotation*Math.PI/2,c=Math.cos(a),s=Math.sin(a);
    const master=!!masterAPI?.modeFor(number,rotation,scene,time,reduced,showcase);
    const surface=master?masterAPI.surface(number,boardSize):TerrainRelief.visualSurface?.(number)||null;
    function plane(x,y){
      const u=x-mid,v=y-mid;
      return {x:ox+42*scale*(u*(c+s)+v*(s-c)),y:oy+23*scale*(u*(c-s)+v*(c+s))};
    }
    function atHeight(x,y,z){const p=plane(x,y);p.y-=z*scale;return p}
    function point(x,y){return atHeight(x,y,surface?surface.standingHeight(x,y):relief.height(x,y))}
    const gridLift=relief.max*scale/2;
    function gridPoint(x,y){return master?plane(x,y):atHeight(x,y,surface?surface.tileHeight(x,y):gridLift/scale)}
    function gridPath(x1,y1,x2,y2){return [gridPoint(x1,y1),gridPoint(x2,y2)]}
    function tileOutline(x,y){
      if(master)return masterAPI.regularGrid(plane,unproject,boardSize).tileOutline(x,y);
      const z=surface?surface.tileHeight(x,y):gridLift/scale;
      return [[x-.5,y-.5],[x+.5,y-.5],[x+.5,y+.5],[x-.5,y+.5]].map(([u,v])=>atHeight(u,v,z));
    }
    // Draw only visible portions of a rigid top edge. Higher neighbour tops
    // can cover a lower corner in screen space; they must not receive the
    // lower tile's grid lines. Clip in world XY using the inverse view ray.
    function gridSegments(x,y){
      if(master)return masterAPI.regularGrid(plane,unproject,boardSize).segments(x,y);
      const corners=[[x-.5,y-.5],[x+.5,y-.5],[x+.5,y+.5],[x-.5,y+.5]],z=surface?surface.tileHeight(x,y):gridLift/scale;
      const result=[];
      for(let i=0;i<4;i++){
        const A=corners[i],B=corners[(i+1)%4],dx=B[0]-A[0],dy=B[1]-A[1];
        let intervals=[[0,1]];
        if(surface)for(let ny=Math.max(0,y-1);ny<=Math.min(boardSize-1,y+1);ny++)for(let nx=Math.max(0,x-1);nx<=Math.min(boardSize-1,x+1);nx++){
          const dz=surface.tileHeight(nx,ny)-z;if(dz<=0)continue;
          const sx=A[0]+(c-s)*dz/46,sy=A[1]+(c+s)*dz/46;
          let lo=0,hi=1;
          for(const [v,d,mid] of [[sx,dx,nx],[sy,dy,ny]]){
            if(Math.abs(d)<1e-9){if(v<=mid-.5+1e-8||v>=mid+.5-1e-8){lo=1;hi=0}}
            else{const p=(mid-.5-v)/d,q=(mid+.5-v)/d;lo=Math.max(lo,Math.min(p,q));hi=Math.min(hi,Math.max(p,q))}
          }
          if(hi-lo<1e-8)continue;
          intervals=intervals.flatMap(([l,h])=>{
            if(hi<=l||lo>=h)return [[l,h]];
            return [...(lo>l?[[l,Math.min(lo,h)]]:[]),...(hi<h?[[Math.max(hi,l),h]]:[])];
          });
        }
        for(const [l,h] of intervals)if(h-l>1e-8)result.push([atHeight(A[0]+dx*l,A[1]+dy*l,z),atHeight(A[0]+dx*h,A[1]+dy*h,z)]);
      }
      return result;
    }
    function unproject(x,y){
      const vx=(x-ox)/(42*scale),vy=(y-oy)/(23*scale);
      return {x:mid+((c+s)*vx+(c-s)*vy)/2,y:mid+((s-c)*vx+(c+s)*vy)/2};
    }
    function pickGrid(x,y){
      if(master)return masterAPI.regularGrid(plane,unproject,boardSize).pick(x,y);
      if(surface){
        // Frontmost actual top along the orthographic ray wins. Each candidate
        // is a translated rigid square; visible lower edges never steal taps.
        let hit=null;
        for(const z of surface.levels){
          const p=unproject(x,y+z*scale),i=Math.floor(p.x+.5),j=Math.floor(p.y+.5);
          if(i>=0&&i<boardSize&&j>=0&&j<boardSize&&surface.tileHeight(i,j)===z){hit={x:i,y:j,z};break}
        }
        // A visible riser belongs to its upper tile, never an exterior cell.
        const inside=(p,a,b)=>p>=Math.min(a,b)-1e-8&&p<=Math.max(a,b)+1e-8;
        for(const f of surface.edges){
          const h=plane(...f.high),l=plane(...f.low);if(l.y<=h.y)continue;
          const A=plane(...f.a),B=plane(...f.b);if(Math.abs(B.x-A.x)<1e-8||!inside(x,A.x,B.x))continue;
          const t=(x-A.x)/(B.x-A.x),lineY=A.y+(B.y-A.y)*t,z=(lineY-y)/scale;
          if(inside(z,f.bottom,f.top)&&(!hit||z>hit.z))hit={x:f.high[0],y:f.high[1],z};
        }
        if(hit)return {x:hit.x,y:hit.y};
        const p=unproject(x,y+surface.base*scale);
        const i=Math.round(p.x),j=Math.round(p.y);
        // No top or riser at this pixel: do not select a hidden logical cell.
        return i>=0&&i<boardSize&&j>=0&&j<boardSize?{x:-1,y:-1}:{x:i,y:j};
      }
      const tile=unproject(x,y+gridLift);
      return {x:Math.round(tile.x)||0,y:Math.round(tile.y)||0};
    }
    function pick(x,y){
      if(surface)return pickGrid(x,y);
      const {x:groundX,y:groundY}=unproject(x,y);
      const dx=(c-s)/46,dy=(c+s)/46;
      // Test the nearest raised surface along the view ray, including its exposed face.
      let hit={x:Math.round(groundX),y:Math.round(groundY)},found=false,best=.39;
      for(let z=relief.max+1;z>=0;z--){
        const u=groundX+z*dx,v=groundY+z*dy;
        const i=Math.round(u)||0,j=Math.round(v)||0;
        // A tap on a tile centre is unambiguous even at a steep terrace lip.
        const foot=point(i,j),d=Math.hypot((foot.x-x)/(42*scale),(foot.y-y)/(23*scale));
        if(d<best){best=d;hit={x:i,y:j};found=true}
        if(!found&&relief.height(u,v)>=z-.5){hit={x:i,y:j};found=true}
      }
      return hit;
    }

    if(!showcase && !globalThis.CORIUM_SKILL_PREVIEW){
      const flat=(x,y)=>{
        const p=unproject(x,y),a=Math.floor(p.x+.5),b=Math.floor(p.y+.5);
        return a<0||b<0||a>=boardSize||b>=boardSize?{x:-1,y:-1}:{x:a,y:b};
      };
      const outline=(x,y)=>[plane(x-.5,y-.5),plane(x+.5,y-.5),plane(x+.5,y+.5),plane(x-.5,y+.5)];
      return {boardSize,scale,zoom,rotation,time,reduced,sequence,stage:number,state:scene,surface,master,plane,point,
        gridPoint:plane,pick:flat,pickGrid:flat,tileOutline:outline,
        gridPath:(a,b,c,d)=>[plane(a,b),plane(c,d)],
        gridSegments:(x,y)=>{const p=outline(x,y);return p.map((a,k)=>[a,p[(k+1)%4]])}};
    }
    return {boardSize,scale,zoom,rotation,time,reduced,sequence,stage:number,state:scene,surface,master,plane,point,pick,gridPoint,pickGrid,gridPath,tileOutline,gridSegments};
  }
  // Logical pieces, their hitboxes and their overlays need one projection even on a tall terrace.
  function tacticalView(terrain){return {...terrain,point:terrain.surface?terrain.point:terrain.gridPoint,pick:terrain.pickGrid}}
  function pose(env,side) {
    const travel=transit(env.state,side,env.time,env.reduced),a=travel.site*Math.PI/2;
    // A rounded-square flight path keeps the ship outside the shore even halfway around a corner.
    const outer=TerrainRelief.perimeter?.(env.stage),sn=Math.sin(a),cs=Math.cos(a);
    // The settled XY berth is unchanged. In transit, clear the decorative
    // corner ridges vertically, without changing the logical route or time.
    const mid=(fieldSize(env.state)-1)/2,radius=(mid+1.65)/(Math.abs(sn)**5+Math.abs(cs)**5)**.2;
    const wx=mid+radius*sn,wy=mid+radius*cs,at=env.plane(wx,wy);
    const yaw=Math.PI/4-(travel.site+env.rotation)*Math.PI/2;
    const entering=env.sequence?.kind==='launch'?1-ease((env.sequence.age-.15)/1.3):0;
    at.x+=(side?1:-1)*89*entering*env.scale;
    const clearance=outer?outer.peak*Math.min(1,travel.power*1.65):0,datum=outer?outer.base:0;
    const fixed=null; // 3D native world anchors, no baked view atlas
    const shown=fixed?{x:fixed.x+(side?1:-1)*89*entering*env.scale,y:fixed.y-22*entering*env.scale}:{x:at.x,y:at.y-(datum+16+22*entering)*env.scale};
    const p={...shown,wx,wy,yaw,axis:Math.sin(yaw)*Math.cos(yaw)>=0?1:-1,
      face:Math.cos(yaw)>=0?1:-1,lift:travel.lift+clearance,roll:travel.roll,thrust:travel.power,reduced:env.reduced,siteGround:!!outer};
    return globalThis.CoriumStage?.carrierVisual(env,side,p)??p;
  }
  function hatchPoint(e,side) {
    const h=pose(e,side),s=e.scale;
    if(h.visual)return {x:h.x,y:h.y-5*s}; // adjusted native hull center, no legacy sprite lift
    const faction=e.state.teams[side];
    const {bob,lean}=ShipArt.floating(FactionRegistry.get(faction).carrier.art,side,e.time,h.lift,h.roll,h.reduced);
    const dx=-5*Math.SQRT2*Math.cos(h.yaw),dy=-5*Math.SQRT2*Math.sin(h.yaw)*23/42-21;
    const co=Math.cos(lean),si=Math.sin(lean);
    return {x:h.x+(dx*co-dy*si)*s,y:h.y+(bob+dx*si+dy*co)*s};
  }
  function passagePoint(e,u,time,outbound,age){
    const door=hatchPoint(e,u.side),foot=e.point(u.x,u.y),t=outbound?clamp(age/.58):1-clamp((age-.08)/.58);
    const entry=outbound&&globalThis.CoriumStage?.surfaceAPI?.passage?.(u);
    if(entry)return {...entry,t,depth:entry.y,knee:0,walk:0,dir:Math.sign(foot.x-door.x)||1};
    const f=ease(t),lift=Math.sin(Math.PI*t)*8*e.scale;
    return {x:door.x+(foot.x-door.x)*f,y:door.y+(foot.y-door.y)*f-lift,t,depth:door.y+(foot.y-door.y)*f,
      knee:Math.sin(Math.PI*clamp((t-.65)/.35))*.92,walk:Math.sin(Math.PI*t),dir:Math.sign((foot.x-door.x)*(outbound?1:-1))||1};
  }
  const returnedTokens=new Map();
  function returnToken(g,e,u,now){
    const age=globalThis.CoriumEffects.forScene(e.state).age(u.boardAt,now)-.62;if(age<0||age>.39||u.side||e.reduced)return;
    let im=returnedTokens.get(u.id);
    if(!im){im=new Image();im.src='./territos/v17/tokens/'+u.id+'.webp?v='+(u.id[0]==='M'?1423:1419);returnedTokens.set(u.id,im)}
    if(!im.complete||!im.naturalWidth)return;
    const slot=$('tags').querySelector('[data-deploy="'+u.id+'"]'),fallback=$('left').querySelector('button:not(.filled)')||$('left');
    const target=(drawer&&slot?slot:fallback).getBoundingClientRect(),canvas=g.canvas.getBoundingClientRect();
    const start=hatchPoint(e,0),t=clamp(age/.39),f=ease(t);
    const x=start.x+(target.x+target.width*.5-canvas.x-start.x)*f,y=start.y+(target.y+target.height*.5-canvas.y-start.y)*f;
    const size=(16+12*Math.sin(t*Math.PI))*e.scale;
    g.save();g.globalAlpha=Math.min(1,t*9,(1-t)*7);g.drawImage(im,x-size/2,y-size/2-14*Math.sin(t*Math.PI),size,size);g.restore();
  }
  function tableau(number, own, enemy) {
    const key=[number,own,enemy].join('/');
    if(displayScene && key===displayKey)return displayScene;
    displayKey=key;
    const pick=(f,i)=>{const ids=FactionRegistry.get(f).elites;return ids[i%ids.length]};
    const line=makeStage(number), used=new Set([...line.mines,...line.obstacles].map(p=>p.join('/')));
    const reserve=(x,y)=>{for(let radius=0;radius<line.boardSize;radius++)for(let i=0;i<line.boardSize;i++)for(let j=0;j<line.boardSize;j++)
      if(Math.abs(x-i)+Math.abs(y-j)===radius&&!used.has(i+'/'+j)){used.add(i+'/'+j);return {x:i,y:j}}};
    const captains=[[pick(own,0),0,3,5],[pick(own,9),0,2,6],[pick(enemy,8),1,5,2],[pick(enemy,2),1,6,2]].map(([id,side,x,y])=>({...unitById(id),...reserve(x+1,y+1),side,live:true,curhp:unitById(id).hp}));
    const troops=[[1,5,0],[2,5,0],[4,5,0],[4,1,1],[5,1,1],[5,3,1]].map(([x,y,side],i)=>({...reserve(x+1,y+1),side,foreman:i===0||i===3,variant:i,hp:100,carry:i===2,move:0,mode:'to'}));
    displayScene={...line,teams:[own,enemy],site:[0,2],captains,troops,events:[]};
    return displayScene;
  }
function predictionBrackets(g,e,tile){
  const points=e.tileOutline(tile.x,tile.y);
  const mid=e.gridPoint(tile.x,tile.y);
  const inner=points.map(p=>({x:mid.x+.91*(p.x-mid.x),y:mid.y+.91*(p.y-mid.y)}));
  g.save();g.lineCap='square';g.lineJoin='bevel';g.beginPath();
  for(let i=0;i<4;i++){
    const v=inner[i],a=inner[(i+3)%4],b=inner[(i+1)%4];
    g.moveTo(v.x+(a.x-v.x)*.26,v.y+(a.y-v.y)*.26);
    g.lineTo(v.x,v.y);g.lineTo(v.x+(b.x-v.x)*.26,v.y+(b.y-v.y)*.26);
  }
  const w=Math.min(3.5,Math.max(1.8,2.15*e.scale));
  g.lineWidth=w+1.6;g.strokeStyle='#372a1cac';g.stroke();
  g.lineWidth=w;g.strokeStyle='#ffdc88';g.stroke();g.restore();
}
  function tileLine(g,e,x,y,color,fill) {
    const corners=e.tileOutline?e.tileOutline(x,y):[e.gridPoint(x-.5,y-.5),e.gridPoint(x+.5,y-.5),
      e.gridPoint(x+.5,y+.5),e.gridPoint(x-.5,y+.5)];
    g.beginPath();corners.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y));g.closePath();
    if(fill){g.fillStyle=fill;g.fill()}g.strokeStyle=color;g.lineWidth=Math.max(1.1,1.3*e.scale);g.stroke();
  }
  function rockChips(g,p,tip,scale,dir,age){
    if(!(age>=0&&age<.27))return;
    const t=age/.27;
    g.save();g.translate(p.x+tip.x,p.y+tip.y);g.scale(scale*dir,scale);g.globalAlpha=1-t*t;
    if(globalThis.CoriumPixi?.drawLocalVfx(g,'mining-chips',{age},age)){g.restore();return}
    for(let i=0;i<3;i++){
      const x=(i-1)*7*t,y=-Math.sin(Math.PI*t)*(3+i*1.8)+t*t*2;
      g.fillStyle=['#d6a2f0','#ffe6ff','#9a86b9'][i];
      g.fillRect(x,y,i===1?2.6:1.5,1.5);
    }
    g.restore();
  }
  function transferOre(g,e,p,side,age){
    if(!(age>=0&&age<.42))return;
    const t=age/.42,s=e.scale*CombatArt.troopSize,ship=hatchPoint(e,side);
    const f=ease(t);
    g.save();g.translate(p.x+f*(ship.x-p.x),p.y-10*s*(1-t)+f*(ship.y-p.y)-9*s*Math.sin(t*Math.PI));
    g.scale(s,s);g.globalAlpha=1-t*t;
    if(globalThis.CoriumPixi?.drawLocalVfx(g,'ore-transfer',{age},age)){g.restore();return}
    g.fillStyle='#b469cb';g.beginPath();g.moveTo(-4,0);g.lineTo(0,-5);g.lineTo(4,-1);g.lineTo(0,4);g.closePath();g.fill();
    g.fillStyle='#ffe1fc';g.fillRect(0,-3,2,3);g.restore();
  }
  // The native actor provides a projected animated silhouette and one shared
  // layout for health, commander status, and feedback. No legacy sprite offset.
  function drawNativeUnitHud(g,u,h,time,trooper,e){
    if(Number.isFinite(h.ingressAlpha)){
      if(h.ingressAlpha<=0)return;
      g.save();g.globalAlpha*=h.ingressAlpha;
      try{paintDeployedHud(g,u,h,time,trooper,e)}finally{g.restore()}
      return;
    }
    // Keep the pack's climb and summoning circle clear for a fraction
    // of a second. Real damage, targeting and selection stay readable.
    if(!trooper&&!e.reduced&&!e.preview&&u.live!==false&&u.curhp>=u.hp&&
       !u.impact&&!u.strike&&u.stepAt==null&&!(typeof selection!=='undefined'&&selection===u)){
      const age=time-u.entryAt,land=u.faction==='monarch'?.38:u.faction==='black_comet'?.88:.58;
      if(age>=0&&age<land+.14){
        if(age<land)return;
        g.save();g.globalAlpha*=Math.min(1,(age-land)/.14);
        try{paintDeployedHud(g,u,h,time,trooper,e)}finally{g.restore()}
        return;
      }
    }
    paintDeployedHud(g,u,h,time,trooper,e);
  }
  function paintDeployedHud(g,u,h,time,trooper,e){
    if(h.hidden)return;
    g.save();g.lineJoin='round';g.lineCap='round';
    const b=h.bar;
    if(b){
      const ratio=v=>Math.max(0,Math.min(1,Number(v)||0));
      const hp=trooper?ratio(u.hp/u.maxhp):ratio(u.curhp/u.hp);
      const energy=!trooper&&typeof EnergyHUD!=='undefined'&&EnergyHUD.active();
      function drawBar(){
        g.fillStyle='#11212beb';g.fillRect(b.x-1.5,b.y-1.5,b.width+3,b.height+3);
        if(!trooper){g.fillStyle='#e2e9b7';g.fillRect(b.x,b.y,b.width*ratio((u.displayhp??u.curhp)/u.hp),b.height)}
        g.fillStyle=u.side?'#ff5361':'#50df79';g.fillRect(b.x,b.y,b.width*hp,b.height);
        if(!trooper&&typeof selection!=='undefined'&&u===selection&&u.faction==='astra'&&
           u.live&&!u.side&&state?.phase==='command'&&u.lastResonance!==state.round){
          const amount=FieldAbilities.recoveryAmount(u,u.hp*FieldAbilities.settings(u).healRate);
          if(amount>0){
            g.fillStyle='#b3f5a6';g.fillRect(b.x+b.width*hp,b.y,b.width*ratio(amount/u.hp),b.height);
          }
        }
        if(energy)EnergyHUD.plate(g,u,b);
      }
      if(!h.faceBands)drawBar();
      else{
        const right=Math.ceil(b.x+b.width+1.5);
        let left=Math.floor(b.x-1.5);
        function segment(to,alpha){
          if(to<=left)return;
          g.save();g.beginPath();g.rect(left,b.y-2,to-left,b.height+(energy?7:4));g.clip();
          g.globalAlpha*=alpha;drawBar();g.restore();left=to;
        }
        for(const [from,to] of h.faceBands){
          segment(from,1);
          segment(Math.min(right,to),.26);
        }
        segment(right,1);
      }
      if(energy)EnergyHUD.signs(g,u,b,time,e);
    }
    for(const a of h.icons){
      g.save();g.translate(a.x,a.y);g.strokeStyle='#17252d';g.fillStyle=a.color;
      if(a.kind==='crown'){
        const k=a.size/13;g.scale(k,k);g.beginPath();g.moveTo(-5,-3);g.lineTo(-2,0);g.lineTo(0,-4);g.lineTo(2,0);g.lineTo(5,-3);g.lineTo(4,3);g.lineTo(-4,3);g.closePath();g.lineWidth=2;g.stroke();g.fill();
      }else if(a.kind==='foreman'){
        const k=a.size/13;g.scale(k,k);g.beginPath();for(const y of [-2,2]){g.moveTo(-4,y+2);g.lineTo(0,y-2);g.lineTo(4,y+2)}g.lineWidth=3;g.stroke();g.strokeStyle=a.color;g.lineWidth=1.6;g.stroke();
      }else{
        g.font='bold '+a.size+'px system-ui';g.textAlign='center';g.textBaseline='middle';g.lineWidth=2.7;g.strokeText(a.text,0,0);g.fillText(a.text,0,0);
      }
      g.restore();
    }
    g.restore();
  }
  function stampUnit(g,e,u,time,trooper,showcase,ownFaction,enemyFaction) {
    const now=time, pose=showcase?u:CombatArt.position(u,now);
    const moving=!showcase && pose.moving;
    let dir=u.side?-1:1;
    if(moving || (!showcase && u.stepAt!=null))dir=e.point(u.x,u.y).x>=e.point(trooper?u.ix:u.sx,trooper?u.iy:u.sy).x?1:-1;
    if(!moving&&u.strike&&u.strike.at>=(u.stepAt??-Infinity)){
      const dx=e.point(u.strike.tx,u.strike.ty).x-e.point(u.x,u.y).x;
      if(Math.abs(dx)>.01)dir=Math.sign(dx);
    }
    const scale=e.scale*(trooper?CombatArt.troopSize:1),base=CombatArt.foot(e,pose.x,pose.y,trooper?(u.lane??u.variant):null);
    const entryAge=time-u.entryAt;
    const passage=!trooper&&!showcase&&!e.reduced&&entryAge>=0&&entryAge<.58&&!u.strike&&!u.impact&&u.stepAt==null?passagePoint(e,u,time,true,entryAge):null;
    let p=passage||base;
    if(trooper&&e.sequence?.kind==='launch'){
      const door=hatchPoint(e,u.side),fraction=ease((e.sequence.age-.75-(u.variant||0)*.09)/.78);
      p={x:door.x+(base.x-door.x)*fraction,y:door.y+(base.y-door.y)*fraction};
    }
    return {depth:passage?Math.max(TerritosWorld.pose(e,u.side).y+.1,p.y):p.y,draw(){
      if(!showcase && !trooper){
        const mine=u.side===0, active=u===selection;
        g.save();g.strokeStyle=active?'#fff0aa':teamColors[u.side];g.lineWidth=(active?2.4:1.2)*scale;
        g.globalAlpha=active?1:.78;g.beginPath();g.ellipse(p.x,p.y+1.7*scale,15*scale,6*scale,0,0,Math.PI*2);g.stroke();
        // A pair of bars belongs to the expedition, a downward chevron to its opponent.
        g.fillStyle=mine?'#d2fffa':'#ffb6a3';
        if(mine) {
          for(const dx of [-4,1])g.fillRect(p.x+dx*scale,p.y+6*scale,3*scale,2*scale);
        }else{
          g.beginPath();g.moveTo(p.x-4*scale,p.y+5*scale);g.lineTo(p.x+4*scale,p.y+5*scale);g.lineTo(p.x,p.y+9*scale);g.fill();
        }
        g.restore();
      }
      if(!showcase && trooper){
        g.save();g.strokeStyle=teamColors[u.side];g.lineWidth=Math.max(1,1.65*scale);
        g.beginPath();
        if(u.side===0)g.ellipse(p.x,p.y+1.5*scale,8.5*scale,3.4*scale,0,.2,Math.PI-.2);
        else {g.moveTo(p.x-6*scale,p.y+1.5*scale);g.lineTo(p.x,p.y+5*scale);g.lineTo(p.x+6*scale,p.y+1.5*scale)}
        g.stroke();g.restore();
      }
      if(!trooper&&u.suppressedRound!=null&&u.suppressedRound>=state.round){
        g.save();g.strokeStyle='#f6ac64';g.lineWidth=Math.max(1,2*scale);
        g.beginPath();g.moveTo(p.x+8*scale,p.y-37*scale);g.lineTo(p.x+11*scale,p.y-34*scale);g.lineTo(p.x+14*scale,p.y-37*scale);g.stroke();g.restore();
      }
      const target=!trooper&&!moving&&e.state.phase==='action'&&(u.commands?.[u.actionIndex||0]==='attack'||u.order?.autoAdvance&&!u.order.freeDone) ? (u.pursuitAim?.to||u.order?.to) : null;
      if(target)dir=e.point(target.x,target.y).x>p.x?1:-1;
      const working=trooper&&!showcase&&u.mode==='mining'&&e.state.mineSelection[u.side][u.mine];
      if(working){
        const ore=e.state.mines[u.mine];
        dir=e.point(ore[0],ore[1]).x>p.x?1:-1;
      }
      const motion=showcase?null:CombatArt.motion(u,e,now);
      const displaced=motion&&(motion.dx||motion.dy||motion.tilt);
      if(displaced){
        g.save();g.translate(p.x+motion.dx,p.y+motion.dy);g.rotate(motion.tilt);g.translate(-p.x,-p.y);
      }
      if(motion?.facing)dir=motion.facing;
      const faction=FactionRegistry.get(u.faction||(u.side?enemyFaction:ownFaction)).trooper.art;
      const mining=working&&!motion?.facing;
      const progress=moving?pose.progress:1;
      const settle=moving?0:clamp(1-(now-(u.stepAt??-100)-(u.stepDuration||0))/.16);
      if(passage)dir=passage.dir;
      const actorPose=CombatArt.bodyPose(u,now,moving,progress,settle,dir,moving?pose.travel:1);
      const ore=working?e.state.mines[u.mine]:null;
      actorPose.heading16=CombatArt.visualHeading(u,e,{moving,target:ore?{x:ore[0],y:ore[1]}:target,defaultFacing:dir,showcase});
      actorPose.reduced=e.reduced;
      if(trooper)actorPose.idleOffset=(u.serial||0)*.381966;
      if(e.reduced)actorPose.turn=0;else dir=actorPose.facing;
      if(!showcase&&!trooper){
        actorPose.guard=u.order?.kind==='guard'&&(e.state.phase==='command'||currentCommand(u)==='guard');
        const skillPose=typeof SignatureFX!=='undefined'&&SignatureFX.pose(u,time,e);
        if(skillPose){
          const link=u.commandTransition;
          const follow=skillPose.recovery&&link?.from==='skill/'+skillPose.id&&time>=link.at;
          const blend=follow?1-ease(clamp((time-link.at)/.18)):1;
          actorPose.signature=skillPose.angles.map(a=>a*blend);actorPose.signatureBlend=blend;
          if(skillPose.evading){actorPose.walk=0;actorPose.phase=0}
          if(skillPose.face&&!moving&&blend>.5)dir=skillPose.face;
        }
      }
      if(passage){actorPose.knee=passage.knee;actorPose.walk=passage.walk;actorPose.phase=entryAge*2}
      if(passage&&passage.t<.24){g.save();g.beginPath();g.rect(p.x-50*scale,p.y-70*scale,100*scale,70*scale-(1-passage.t/.24)*50*scale);g.clip()}
      const opacity=!showcase&&typeof SignatureFX!=='undefined'?SignatureFX.opacity(u,time,e):1;
      if(opacity<1){g.save();g.globalAlpha*=opacity}
      const drawFigure=!showcase&&!trooper&&u===selection?FigureArt.drawSelected:FigureArt.draw;
      drawFigure(g,{...p,pose:actorPose,scale,unit:trooper?null:u,faction,
        trooper,foreman:u.foreman,facing:dir,time:showcase?time:now,moving,firing:!!motion?.facing,variant:u.variant||0,side:u.side,hit:!showcase && now-u.impact?.at<.10,carrying:u.carry||0,
        mining,miningPhase:mining?CombatArt.miningCycles(u.progress+(now-e.state.elapsed)*(u.workRate||0),u.variant)%1:0,
        stridePhase:moving?actorPose.phase%1:0,
        loadPhase:u.loadedAt==null?1:Math.min(1,(now-u.loadedAt)/.38)});
      if(opacity<1)g.restore();
      if(passage&&passage.t<.24)g.restore();
      if(mining&&now-u.chippedAt<.27)rockChips(g,p,FigureArt.miningContact(faction,dir,scale),scale,dir,now-u.chippedAt);
      if(trooper&&!showcase&&now-u.unloadedAt<.42)transferOre(g,e,p,u.side,now-u.unloadedAt);
      if(displaced)g.restore();
      if(!showcase&&typeof SignatureFX!=='undefined')SignatureFX.statusArt(g,e,u,now,p,trooper);
    },drawOverlay(){
      if(!showcase){const native=globalThis.CoriumStage?.unitHud?.(u);if(native){drawNativeUnitHud(g,u,native,now,trooper,e);return;}}
      if(!showcase && !trooper){
        const width=25*scale, height=Math.max(2,2.8*scale);
        const ypos=p.y-(u.faction==='astra'?53:47)*scale;
        g.fillStyle='#1a292ee8';g.fillRect(p.x-width/2-1,ypos-1,width+2,height+2);
        g.fillStyle='#e2e9b7';g.fillRect(p.x-width/2,ypos,width*Math.max(0,(u.displayhp??u.curhp)/u.hp),height);
        g.fillStyle=u.side?'#ff5361':'#50df79';g.fillRect(p.x-width/2,ypos,width*Math.max(0,u.curhp/u.hp),height);
        if(e.state.squadIds?.[u.side]?.[0]===u.id){
          g.save();
          g.translate(p.x-width/2-8*scale,ypos+height/2);
          g.scale(scale,scale);
          g.beginPath();g.moveTo(-5,-3);g.lineTo(-2,0);g.lineTo(0,-4);g.lineTo(2,0);
          g.lineTo(5,-3);g.lineTo(4,3);g.lineTo(-4,3);g.closePath();
          g.strokeStyle='#20242a';g.lineWidth=1.8;g.lineJoin='round';g.stroke();
          g.fillStyle='#ffce6c';g.fill();g.restore();
        }
      }
      if(trooper&&!showcase){
        const width=15*scale,height=Math.max(1.8,2.2*scale);
        const top=p.y-(29+(u.variant%3===0?3:0))*scale;
        if(u.foreman){
          const x=p.x;
          g.save();g.lineJoin='round';g.beginPath();
          for(const dy of [-2.5,1]){
            const y=top+(dy-5)*scale;g.moveTo(x-2.6*scale,y+1.4*scale);
            g.lineTo(x,y-scale);g.lineTo(x+2.6*scale,y+1.4*scale);
          }
          g.strokeStyle='#263035';g.lineWidth=3.2*scale;g.stroke();
          g.strokeStyle='#ffe1a0';g.lineWidth=1.5*scale;g.stroke();g.restore();
        }
        const recovery=now-u.healedAt;
        if(recovery>=0&&recovery<.65){
          g.save();g.globalAlpha=1-recovery/.65;g.fillStyle='#a8ffd6';
          const y=top-4*scale-recovery*9*scale;
          g.fillRect(p.x-3*scale,y,6*scale,2*scale);g.fillRect(p.x-scale,y-2*scale,2*scale,6*scale);
          g.restore();
        }
        g.fillStyle='#101b23';g.fillRect(p.x-width/2-1,top-1,width+2,height+2);
        g.fillStyle=u.side?'#ff5361':'#50df79';g.fillRect(p.x-width/2,top,width*Math.max(0,Math.min(1,u.hp/u.maxhp)),height);
      }
    }};
  }
  // These three strips reproduce the fixed HUD shading without a full-screen CSS repaint.
  let hudEdges;
function edgeLight(g,e,s,time,w,h){
  if(s.phase!=='action'||e.preview||e.sequence||e.reduced||
      globalThis.CORIUM_VIEW?.particles===false||globalThis.CORIUM_VIEW?.quality==='low')return;
  let event,side,hull=false;
  for(let j=0;j<2;j++){
    const hit=s.hullHits?.[j];
    if(hit?.amount>0&&hit.at<=time&&time-hit.at<.32&&(!event||event.at<hit.at)){
      event=hit;side=j;hull=true;
    }
  }
  if(s.damageCues?.size)for(const [u,hit] of s.damageCues){
    if(!u.id||!(hit.amount>0)||(!hit.critical&&u.live!==false)||
        hit.at>time||time-hit.at>=.32||event&&event.at>=hit.at)continue;
    event=hit;side=u.side;hull=false;
  }
  if(!event)return;
  const p=hull?pose(e,side):e.point(event.x,event.y);
  const dx=p.x-w*.5,dy=p.y-h*.5;
  const stretch=Math.max(Math.abs(dx)/w,Math.abs(dy)/h);
  if(!(stretch>.04&&stretch<.58))return;
  const x=w*.5+dx*.5/stretch,y=h*.5+dy*.5/stretch;
  const t=(time-event.at)/.32,r=Math.min(w,h)*(.24+.12*t);
  const ramp=g.createRadialGradient(x,y,0,x,y,r);
  ramp.addColorStop(0,side?'#ffda84':'#ff8161');
  ramp.addColorStop(1,side?'#ffda8400':'#ff816100');
  g.save();
  g.globalAlpha=(hull?.34:.25)*Math.min(1,t*9)*(1-t)**2;
  g.fillStyle=ramp;g.fillRect(x-r,y-r,r*2,r*2);
  g.restore();
}
  function shadeEdges(g,w,h){
    if(globalThis.CoriumPixi?.drawLocalVfx(g,'hud-shade',{w,h},0))return;
    if(!hudEdges){
      hudEdges=['#06172055','#051320b8','#0719227a'].map((color,i)=>{
        const image=document.createElement('canvas');
        image.width=i===0?256:1;image.height=i===0?1:256;
        const brush=image.getContext('2d');
        const ramp=brush.createLinearGradient(0,i===2?256:0,i===0?256:0,i===1?256:0);
        ramp.addColorStop(0,color);ramp.addColorStop(1,color.slice(0,7)+'00');
        brush.fillStyle=ramp;brush.fillRect(0,0,image.width,image.height);return image;
      });
    }
    g.drawImage(hudEdges[0],0,0,w*.17,h);
    g.drawImage(hudEdges[1],0,0,w,h*.19);
    g.drawImage(hudEdges[2],0,h*.85,w,h*.15);
  }
  const linkCache=new WeakMap();
  function formationArt(g,e,scene,time){
    let links=linkCache.get(scene);
    if(!links){links=new Map();linkCache.set(scene,links)}
    for(const link of links.values())link.visible=false;
    for(const a of scene.captains){
      if(!a.live||!a.teamBonus)continue;
      for(const b of scene.captains){
        if(a===b||!b.live||b.side!==a.side||!formationNeighbors(a,b)||b.teamBonus&&a.id>b.id)continue;
        const key=a.side+'/'+(a.id<b.id?a.id+b.id:b.id+a.id);
        let link=links.get(key);
        if(!link){link={a,b,opacity:0,at:time};links.set(key,link)}
        link.visible=true;
      }
    }
    for(const [key,link] of links){
      const step=Math.min(1,Math.max(0,time-link.at)*6);link.at=time;
      link.opacity=e.reduced?Number(link.visible):clamp(link.opacity+(link.visible?step:-step));
      if(!link.visible&&!link.opacity){links.delete(key);continue}
      const at=CombatArt.position(link.a,time),bt=CombatArt.position(link.b,time),p=e.point(at.x,at.y),q=e.point(bt.x,bt.y);
      g.save();g.strokeStyle='#85dfff';g.fillStyle='#6cd4ff';g.globalAlpha=link.opacity*.28;g.lineWidth=1.2*e.scale;
      g.beginPath();g.moveTo(p.x,p.y);g.lineTo(q.x,q.y);g.stroke();
      for(const foot of [p,q]){g.beginPath();g.ellipse(foot.x,foot.y,8*e.scale,3*e.scale,0,0,2*Math.PI);g.fill()}
      g.restore();
    }
  }
  function commandMarks(g,e,scene,time){
    const s=e.scale;
    for(const u of scene.captains){
      const cue=typeof Feedback!=='undefined'&&Feedback.orders?.get(u);
      if(!cue||!u.live)continue;
      const t=(time-cue.at)/.5;if(t<0||t>=1)continue;
      const pos=CombatArt.position(u,time),p=e.point(pos.x,pos.y);
      g.save();g.translate(p.x,p.y);g.scale(s,s);g.globalAlpha=1-t;
      g.lineWidth=cue.kind==='dispatch'?2.8:1.7;g.strokeStyle=cue.kind==='cancel'?'#b2b8c0':cue.kind==='complete'?'#acf6d3':'#faf1a6';
      const r=e.reduced?14:cue.kind==='focus'?23-10*t:12+10*t;
      for(let j=0;j<4;j++){g.beginPath();g.ellipse(0,1,r,r*.41,0,j*Math.PI*.5+.08,j*Math.PI*.5+1.18);g.stroke()}
      g.restore();
    }
    if(scene.phase!=='command')return;
    g.save();g.textAlign='center';g.lineJoin='round';g.lineWidth=3;
    g.font='bold '+Math.max(13,15*s)+'px system-ui';
    for(const cp of scene.captains){
      if(!cp.live||cp.side!==0||globalThis.CoriumStage?.unitHud?.(cp))continue;
      const age=time-cp.entryAt,pos=CombatArt.position(cp,time);
      const p=!e.reduced&&age>=0&&age<.58&&!cp.strike&&!cp.impact&&cp.stepAt==null
        ?passagePoint(e,cp,time,true,age):e.point(pos.x,pos.y);
      const ordered=hasFieldOrder(cp),mark=cp.order?.kind==='guard'?'⛨':ordered?'✓':'!',y=p.y-(cp.faction==='astra'?63:57)*s;
      g.strokeStyle='#15252b';g.fillStyle=ordered?'#9bf2cf':'#ffbd66';
      g.strokeText(mark,p.x,y);g.fillText(mark,p.x,y);
    }
    g.restore();
  }
  function deliveryArt(g,e,cues,time){
    if(!cues?.length)return;
    const s=e.scale;
    g.save();g.font='bold '+Math.max(10,11*s)+'px system-ui';g.textAlign='center';g.lineJoin='round';
    g.lineWidth=Math.max(2,2.4*s);g.strokeStyle='#2b1737';g.fillStyle='#f8d1ff';
    for(const cue of cues){
      const t=(time-cue.at)/DELIVERY_CUE_SECONDS;
      if(t<0||t>=1)continue;
      const p=CombatArt.foot(e,cue.x,cue.y,cue.lane),label='+'+cue.amount;
      const y=p.y-(33+(e.reduced?0:9*t)+((cue.lane??0)%3)*3)*s;
      g.globalAlpha=Math.min(1,(1-t)*2.5);
      g.strokeText(label,p.x,y);g.fillText(label,p.x,y);
    }
    g.restore();
  }
  function skillArt(g,e,current,time){
    if(typeof SignatureFX!=='undefined'){SignatureFX.drawEvents(g,e,current,time);return}
    for(const z of current.zones||[]){
      if(z.effect==='trap'&&z.source.side!==0)continue;
      const friendly=z.source.side===0,ink=friendly?'#a9eaca':'#ff9e83';
      for(const p of attackCells(z,z.s.radius))tileLine(g,e,p.x,p.y,ink+'bb',ink+'20');
      const p=e.gridPoint(z.x,z.y),k=e.scale;
      g.save();g.strokeStyle=ink;g.lineWidth=2*k;g.beginPath();
      if(z.effect==='wall'){for(const dx of [-10,-3,5,11]){g.moveTo(p.x+dx*k,p.y);g.quadraticCurveTo(p.x+(dx-4)*k,p.y-12*k,p.x+dx*k,p.y-(16+Math.abs(dx))*k)}}
      else {g.ellipse(p.x,p.y,12*k,6*k,0,0,2*Math.PI)}
      g.stroke();g.restore();
    }
    for(const cue of current.skillCues||[])CombatArt.drawSkill(g,e,cue,time);
  }
  function regionEffects(g,e,current,time){
    if(globalThis.CoriumPixi?.isRecording(g)){
      const carriers=[0,1].map(side=>({side,point:pose(e,side),hit:current.hullHits[side],
        integrity:current.carrierHP[side]/current.carrierMaxHP,
        target:!!(selection?.live&&!selection.side&&selection.mode==='attack'&&side===1&&carrierAim(selection,1))}));
      if(globalThis.CoriumPixi.drawVfx(g,'region',e,{cues:current.environment?.cues||[],carriers,ended:current.phase==='ended',elapsed:current.elapsed},time))return;
    }
    const s=e.scale;g.save();
    for(const c of current.environment?.cues||[]){
      const age=time-c.at,fall=c.type==='fall',t=(age-(fall&&!e.reduced ? .32 : 0))/.78;
      if(t<0||t>=1)continue;
      const pulse=c.type==='pulse',vein=c.type==='bloom'||c.type==='ebb';
      const offset=pulse?(c.size-1)/2:0,p=pulse?e.gridPoint(c.x+offset,c.y+offset):e.point(c.x,c.y);
      g.globalAlpha=(1-t)*.86;g.strokeStyle=pulse?'#ffc3df':vein?'#9bffd4':'#d6ab81';g.lineWidth=(1.4+2*(1-t))*s;
      const r=(pulse?24+65*t:vein?12+22*t:6+19*t)*s;
      g.beginPath();g.ellipse(p.x,p.y,r,r*.52,0,0,Math.PI*2);g.stroke();
      if(pulse){
        for(let wave=0;wave<2;wave++){
          const reach=.18+t*(1.2+wave*.28),cx=c.x+offset,cy=c.y+offset;
          const points=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([dx,dy])=>e.gridPoint(cx+reach*dx,cy+reach*dy));
          g.beginPath();points.forEach((q,i)=>i?g.lineTo(q.x,q.y):g.moveTo(q.x,q.y));g.closePath();
          g.globalAlpha=(1-t)*(.52-wave*.17);g.lineWidth=(2.3-wave*.65)*s;g.stroke();
        }
      }
      if(c.type==='bloom'&&!e.reduced){
        const old=current.environment.cues.find(other=>other.type==='ebb'&&other.at===c.at);
        if(old){
          const from=e.point(old.x,old.y),arc=12*s*Math.sin(t*Math.PI);
          g.strokeStyle='#b2ffe2';g.lineWidth=2*s;g.beginPath();
          for(let j=0;j<=8;j++){
            const f=Math.max(0,t-(8-j)*.022),x=from.x+(p.x-from.x)*f,y=from.y+(p.y-from.y)*f-Math.sin(f*Math.PI)*arc;
            if(j)g.lineTo(x,y);else g.moveTo(x,y);
          }
          g.stroke();
        }
      }
      if(!pulse&&!vein&&!e.reduced&&globalThis.CORIUM_VIEW?.particles!==false){
        for(let k=0;k<8;k++){const a=k*2.4,dx=Math.cos(a)*r,dy=Math.sin(a)*r*.45-14*s*Math.sin(t*Math.PI);
          g.fillStyle=k%2?'#b78e72':'#ead1ab';g.fillRect(p.x+dx,p.y+dy,2.5*s,2*s)}
      }
    }
    for(const side of [0,1]){
      const p=pose(e,side),hit=current.hullHits[side],age=time-(hit?.at??-10);
      const target=selection?.live&&!selection.side&&selection.mode==='attack'&&side===1&&carrierAim(selection,1);
      const integrity=current.carrierHP[side]/current.carrierMaxHP;
      if(integrity<.3&&!e.reduced&&globalThis.CORIUM_VIEW?.particles!==false){
        for(let i=0;i<3;i++){
          const t=(time*.62+i/3)%1;g.globalAlpha=(1-t)*.46;g.fillStyle=i%2?'#928879':'#5f6262';
          const n=(2+3*t)*s;g.fillRect(p.x+(Math.sin(t*3+i)*3+5*i)*s,p.y-(18+22*t)*s,n,n);
        }
      }
      if(integrity===0&&current.phase==='ended'){
        const t=clamp((time-current.elapsed)/.8);g.globalAlpha=(1-t)*.95;
        g.fillStyle='#ffcc88';
        for(let i=0;i<10;i++){const angle=i*2.4,r=(5+38*t)*s;
          g.fillRect(p.x+r*Math.cos(angle),p.y-14*s+r*.65*Math.sin(angle),3*s,3*s)}
      }
      if(!target&&age>.42)continue;
      g.globalAlpha=target ? .9 : Math.max(0,1-age/.42);
      g.strokeStyle='#ffb37e';g.lineWidth=Math.max(1.5,2*s);g.beginPath();
      if(target&&p.visual?.hull?.length){
        const points=p.visual.hull;
        const left=Math.min(...points.map(q=>q.x)),right=Math.max(...points.map(q=>q.x));
        const top=Math.min(...points.map(q=>q.y)),bottom=Math.max(...points.map(q=>q.y));
        const d=Math.min(9*s,(bottom-top)*.22);
        for(const x of [left,right])for(const y of [top,bottom]){
          g.moveTo(x+(x===left?d:-d),y);g.lineTo(x,y);g.lineTo(x,y+(y===top?d:-d));
        }
      }else g.ellipse(p.x,p.y,26*s,10*s,0,0,Math.PI*2);
      g.stroke();
      if(hit&&age<.42){
        const from=e.point(hit.from.x,hit.from.y);g.beginPath();g.moveTo(from.x,from.y-16*s);g.lineTo(p.x,p.y-13*s);g.stroke();
      }
    }
    g.restore();
  }
  function skillLabels(g,e,current,time,width,height,captions){
    const used=[],size=Math.max(12,Math.min(17,14*e.scale));
    g.save();g.textAlign='center';g.textBaseline='middle';g.font='bold '+size+'px system-ui';g.lineWidth=3.5;g.lineJoin='round';
    for(const cue of current.skillCues){
      const age=time-cue.at;if(cue.side&&cue.effect==='trap')continue;if(!cue.label||age<0||age>=1.45)continue;
      const caster=current.captains.find(u=>u.deployment===cue.caster);
      const at=caster?CombatArt.position(caster,time):cue.src,p=e.point(at.x,at.y);
      const half=g.measureText(cue.label).width/2+5;
      let x=Math.max(half,Math.min(width-half,p.x)),step=size+4;
      const base=Math.max(step,Math.min(height-step,p.y-82*e.scale-(e.reduced?0:4*Math.min(age,1))));
      let y=base;
      for(let lane=0;lane<=used.length*2+2;lane++){
        const candidate=base+(lane%2?1:-1)*Math.ceil(lane/2)*step;
        if(candidate<size||candidate>height-size)continue;
        if(used.every(b=>Math.abs(x-b.x)>=half+b.half||Math.abs(candidate-b.y)>=step-1)){y=candidate;break}
      }
      if(captions)({x,y}=captions.place(cue,x,y,half*2,size+2));
      used.push({x,y,half});g.globalAlpha=Math.min(1,(1.45-age)/.35);g.strokeStyle='#0a1824';
      g.fillStyle=cue.side?'#ffb394':'#c5f7ff';g.strokeText(cue.label,x,y);g.fillText(cue.label,x,y);
    }
    g.restore();
  }
  const passiveDirection={
    cooperation:['network','#94e7ff','owner'],plunder:['cargo','#eeb6ff','return'],resonance:['sap','#8af4be','owner'],
    sacrifice:['shield','#b5e9ff','owner'],pursuit:['turn','#ffde9f','target'],splash:['shards','#ffad78','target'],
    suppression:['locks','#fbc578','target'],aid:['cross','#b3ffd0','target'],
    screen:['screen','#96e1e8','target'],brace:['plates','#a6d4ed','owner'],shell:['shell','#c5e7ff','owner'],
    linked:['sight','#92ddfd','target'],drill:['teeth','#ffc879','target'],charge:['drive','#ffab70','target'],
    sight:['scope','#d0eafa','target'],cargo:['crate','#e5bcff','target'],finish:['cut','#ffac9c','target'],
    lone:['focus','#ffdcba','owner'],mine:['crystal','#dcacff','owner'],rage:['flare','#ffc2a1','owner'],
    medic:['pulse','#a1ffd7','target'],workshop:['wrench','#ffe1ab','target'],root:['roots','#a7f6aa','owner']
  };
  function passiveSignal(g,e,c,source,target,t){
    const art=passiveDirection[c.type];if(!art)return;
    const [mark,color,anchor]=art,k=e.reduced?.5:t,s=e.scale;
    const q=anchor==='target'?target:anchor==='return'?{x:target.x+(source.x-target.x)*k,y:target.y+(source.y-target.y)*k}:source;
    g.save();g.globalAlpha*=Math.min(1,(1-t)*3);g.translate(q.x,q.y);g.scale(s,s);
    const gain=e.reduced?1:e.preview?1.45:1.8;
    g.translate(0,-15);g.scale(gain,gain);g.translate(0,15);
    g.strokeStyle=color;g.fillStyle=color;g.lineWidth=1.65;g.lineJoin='round';
    const line=(...v)=>{g.beginPath();g.moveTo(v[0],v[1]);for(let i=2;i<v.length;i+=2)g.lineTo(v[i],v[i+1]);g.stroke()};
    const ring=(x,y,w,h)=>{g.beginPath();g.ellipse(x,y,w,h,0,0,Math.PI*2);g.stroke()};
    const r=8+k*8;
    switch(mark){
      case 'network':for(const d of [-1,1]){line(0,-5,d*12,-11,d*14,-16);g.fillRect(d*14-1,-17,3,3)}break;
      case 'cargo':case 'crystal':for(let j=0;j<(mark==='cargo'?3:1);j++){const x=(j-1)*4,y=-9-k*15-j*3;line(x,y-4,x+3,y,x,y+4,x-3,y,x,y-4)}break;
      case 'sap':case 'roots':for(const d of [-1,1]){line(d*r,1,d*6,-4,d*3,-12,0,-16-k*10);if(mark==='roots')line(d*15,3,d*9,-2,d*12,-5)}break;
      case 'shield':line(-10,-24,0,-27,10,-24,9,-14,0,-7,-9,-14,-10,-24);break;
      case 'turn':case 'drive':for(const d of [-1,1])line(-d*r,-7,d*2,-15,d*8,-15,d*5,-19);break;
      case 'shards':case 'teeth':case 'flare':for(let j=0;j<(mark==='teeth'?5:3);j++){const a=j*2.4,kx=Math.cos(a)*r,ky=Math.sin(a)*r;line(kx*.4,-16+ky*.4,kx,-16+ky,mark==='flare'?kx*.3:kx+2,-18+ky)}break;
      case 'locks':for(const d of [-1,1])line(d*r,-9,d*r,-2,d*4,0);break;
      case 'cross':case 'pulse':line(-5,-17-k*8,5,-17-k*8);line(0,-22-k*8,0,-12-k*8);if(mark==='pulse')ring(0,-11,r,4);break;
      case 'screen':line(-r,-5,-r,-22,0,-29,r,-22,r,-5);break;
      case 'plates':case 'shell':for(let j=0;j<3;j++){const y=-22+j*5;line(-8-j*k,y,mark==='shell'?1:6,y+3,10+j*k,y-2)}break;
      case 'sight':case 'scope':ring(0,-18,r*.64,r*.64);line(-r,-18,-4,-18);line(4,-18,r,-18);if(mark==='scope')line(0,-18-r,0,-22);break;
      case 'crate':line(-7,-10,-7,-18,0,-21,7,-18,7,-10,0,-7,-7,-10);line(0,-15,0,-7);break;
      case 'cut':line(-r,-5,r,-29);line(-6,-7,8,-24);break;
      case 'focus':for(const d of [-1,1])line(d*r,-26,d*(r-4),-26,d*(r-6),-22);break;
      case 'wrench':line(-7,-7,3,-17,2,-22,6,-24,5,-20,9,-18,12,-21,12,-16,7,-13,-5,-5);break;
    }
    g.restore();
  }
  function passiveLabels(g,e,cues,time,captions){
    const s=e.scale;
    for(const c of cues){
      const age=time-c.at;if(age<0||age>=1.1)continue;
      const t=age/1.1,p=e.point(c.x,c.y),at=CombatArt.position(c.unit,time),q=e.point(at.x,at.y);
      if(q.x<0||q.x>g.canvas.clientWidth||q.y<0||q.y>g.canvas.clientHeight)continue;
      const role=RolePassives.get(c.unit.role),isRole=role&&role.id===c.type;
      if(isRole&&c.type==='sacrifice')continue;
      const label=isRole?(c.type==='aid'?'+'+Math.round(c.amount):role.name):c.type==='cooperation'?'협동 +'+Number((100*c.amount).toFixed(2))+'%':c.label||((c.type==='plunder'?'◆ +':'+')+Math.round(c.amount));
      const place=isRole?p:q,y=place.y-(isRole?42+6*t:39+9*t)*s;
      const secondary=captions&&!e.reduced&&isRole&&c.type!=='aid';
      const opacity=secondary?.87*Math.min(1,(.82-age)/.4):Math.min(1,(1-t)*3);
      if(opacity<=0)continue;
      g.save();g.globalAlpha=opacity;g.font='bold '+Math.max(10,11*s)+'px system-ui';g.textAlign='center';g.lineWidth=3*s;g.strokeStyle='#102637';
      const mid=Math.max(10,11*s)*.38;
      const spot=captions?.place(c,place.x,y-mid,g.measureText(label).width,Math.max(10,11*s)+2);
      const px=spot?.x??place.x,py=spot?spot.y+mid:y;
      g.fillStyle=passiveDirection[c.type]?.[1]||'#b9f4ff';g.strokeText(label,px,py);g.fillText(label,px,py);g.restore();
    }
  }
  function passiveArt(g,e,cues,time){
    if(globalThis.CoriumPixi?.isRecording(g)){
      const visual=cues.map(c=>({x:c.x,y:c.y,type:c.type,at:c.at,owner:CombatArt.position(c.unit,time),protectedAt:c.protectedAt}));
      if(globalThis.CoriumPixi.drawVfx(g,'passive',e,visual,time)){passiveLabels(g,e,cues,time);return}
    }
    for(const c of cues){
      const t=clamp((time-c.at)/1.1),p=e.point(c.x,c.y),at=CombatArt.position(c.unit,time),q=e.point(at.x,at.y);
      if(q.x<0||q.x>g.canvas.clientWidth||q.y<0||q.y>g.canvas.clientHeight)continue;
      passiveSignal(g,e,c,q,p,t);
      const loot=c.type==='plunder',s=e.scale;
      const role=RolePassives.get(c.unit.role);
      if(role&&role.id===c.type){
        const pigment={sacrifice:'#a5dbff',pursuit:'#ffd397',splash:'#ffb088',suppression:'#f7b35e',aid:'#a4f2b5'}[c.type];
        g.save();g.globalAlpha=Math.min(1,(1-t)*3);g.strokeStyle=pigment;g.fillStyle=pigment;g.lineWidth=1.6*s;
        if(c.type==='sacrifice'){
          if(c.protectedAt){
            const start=e.point(c.protectedAt.x,c.protectedAt.y),f=e.reduced?1:Math.min(1,t*4);
            g.beginPath();g.moveTo(start.x,start.y-12*s);g.lineTo(start.x+(q.x-start.x)*f,start.y+(q.y-start.y)*f-12*s);g.stroke();
          }
          g.beginPath();g.ellipse(q.x,q.y-10*s,(7+5*t)*s,(4+3*t)*s,0,0,Math.PI*2);g.stroke();
          g.restore();continue;
        }
        g.beginPath();g.moveTo(q.x,q.y-15*s);g.lineTo(p.x,p.y-15*s);g.stroke();
        g.beginPath();g.ellipse(p.x,p.y-10*s,(7+5*t)*s,(4+3*t)*s,0,0,Math.PI*2);g.stroke();
        g.textAlign='center';g.font='bold '+Math.max(10,11*s)+'px system-ui';
        g.fillText(c.type==='aid'?'+'+Math.round(c.amount):role.name,p.x,p.y-(42+6*t)*s);g.restore();continue;
      }
      if(c.type==='cooperation'){
        g.save();g.globalAlpha=Math.min(1,(1-t)*4);
        const pulse=e.reduced?0:t*8;
        g.strokeStyle='#8ceaff';g.lineWidth=1.5*s;g.beginPath();
        g.ellipse(q.x,q.y,(11+pulse)*s,(4+pulse*.4)*s,0,0,Math.PI*2);g.stroke();
        g.font='bold '+Math.max(10,11*s)+'px system-ui';g.textAlign='center';
        const label='협동 +'+Number((100*c.amount).toFixed(2))+'%',y=q.y-(43+pulse)*s;
        g.lineWidth=3*s;g.strokeStyle='#102637';g.strokeText(label,q.x,y);
        g.fillStyle='#b9f4ff';g.fillText(label,q.x,y);g.restore();continue;
      }
      g.save();g.globalAlpha=Math.min(1,(1-t)*4);g.fillStyle=loot?'#e3a7ff':'#9bffc0';
      for(let i=0;i<4;i++){
        const a=i*Math.PI*.5+t*4,r=(1-t)*12*s;
        const x=p.x+(q.x-p.x)*t+Math.cos(a)*r,y=p.y+(q.y-p.y)*t-12*s+Math.sin(a)*r*.6;
        g.beginPath();g.moveTo(x,y-3*s);g.lineTo(x+2*s,y);g.lineTo(x,y+3*s);g.lineTo(x-2*s,y);g.fill();
      }
      g.font='bold '+Math.max(10,11*s)+'px system-ui';g.textAlign='center';
      g.fillText(c.label||((loot?'◆ +':'+')+Math.round(c.amount)),q.x,q.y-(39+9*t)*s);g.restore();
    }
  }
  // Project only friendly commands. Never consult an opponent's queued path.
function royalCells(scene,walker){
  const tiles=new Map();
  const priority=m=>m.kind==='standard'?3:m.follow||m.kind&&m.kind!=='move'?2:1;
  for(const m of scene.royalMarks||[]){
    if(!(m.round<=scene.round)||!Number.isInteger(m.x)||!Number.isInteger(m.y)||
        m.x<0||m.x>=fieldSize(scene)||m.y<0||m.y>=fieldSize(scene))continue;
    if(walker&&(m.side!==walker.side||m.owner===walker.id))continue;
    const k=m.side*fieldSize(scene)**2+m.y*fieldSize(scene)+m.x,old=tiles.get(k);
    if(!old||priority(m)>priority(old))tiles.set(k,m);
  }
  return tiles;
}
  const royalInk=["#39f2da","#ffcb51","#c68aff"];
  function companyHints(g,e,scene,u){
    if(!u?.live||u.side||scene.phase!=='command'||scene!==state||scene.matchMode==='tutorial')return;
    const faction=u.faction;
    if(faction==='monarch'&&u.mode==='move'){
      const routes=moveHighlights(u).routes;
      for(const m of royalCells(scene,u).values()){
        if(!routes.has(cellKey(m)))continue;
        const ink=royalInk[m.tint]||royalInk[0];
        tileLine(g,e,m.x,m.y,ink,ink+'29');
        const p=e.gridPoint(m.x,m.y),k=4.2*e.scale;
        g.save();g.strokeStyle=ink;g.lineWidth=1.7;
        for(const y of [-.5,.35]){
          g.beginPath();g.moveTo(p.x-k,p.y+k*y);g.lineTo(p.x,p.y+k*(y-.55));
          g.lineTo(p.x+k,p.y+k*y);g.stroke();
        }
        g.restore();
      }
    }
    if(faction==='union'&&e.plannedMoves.has(u)&&(!u.mode||u.mode==='move')){
      const to=e.plannedMoves.get(u).at(-1),a=e.gridPoint(to.x,to.y);
      g.save();g.strokeStyle='#baf8ed';g.lineWidth=1.65;g.setLineDash([3,3]);
      for(const ally of scene.captains){
        if(ally===u||!ally.live||ally.side!==u.side)continue;
        const at=e.plannedMoves.get(ally)?.at(-1)||ally;
        if(!formationNeighbors(at,to))continue;
        const b=e.gridPoint(at.x,at.y);
        g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke();
      }
      g.restore();
    }
    if(faction==='black_comet'&&u.mode==='attack'){
      const from=attackOrigin(u),range=FieldAbilities.stat(u,'rng');
      for(const t of scene.troops){
        if(!t.carry||t.hp<=0||t.side===u.side||!basicAttackInRange(from,t,range)||!basicAttackSight(from,t,false,null,u,t))continue;
        const p=e.gridPoint(t.x,t.y),k=Math.max(3,e.scale*4);
        g.save();g.translate(p.x+k*1.8,p.y);g.rotate(Math.PI/4);
        g.fillStyle='#efb5ff';g.strokeStyle='#382046';g.lineWidth=1.5;
        g.fillRect(-k,-k,2*k,2*k);g.strokeRect(-k,-k,2*k,2*k);g.restore();
      }
    }
  }

  let moveOverlay;
  function moveHighlights(unit){
    const marks=state.captains.filter(cp=>cp.live).map(cp=>[cp.side,cp.id,cellKey(cp),cp.side===unit.side?cp.route.length:0].join('/'));
    const key=[state.site[unit.side],cellKey(plannedOrigin(unit,'move')),state.environment.revision,FieldAbilities.stat(unit,'mov'),...marks].join('|');
    if(moveOverlay?.unit!==unit||moveOverlay.key!==key){
      const routes=movementRoutes(unit);
      moveOverlay={unit,key,routes};
    }
    return moveOverlay;
  }
  // One shared movement preview for route lines and the native 3D ghost.
  // A saved command never contributes to the available-range tile fills.
function orderChevron(g,a,b,s,attack){
  const dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy);
  if(!(length>10&&s>0))return;
  const size=Math.min(length*.19,6.5,Math.max(3.1,4.2*s));
  const at=attack?.57:.5;
  g.save();g.translate(a.x+at*dx,a.y+at*dy);g.rotate(Math.atan2(dy,dx));
  g.setLineDash([]);g.lineJoin='round';g.lineCap='round';g.globalAlpha=.98;
  g.beginPath();g.moveTo(-size*.58,-size*.81);g.lineTo(size*.61,0);g.lineTo(-size*.58,size*.81);
  g.strokeStyle='#081c26';g.lineWidth=Math.max(3.2,size*.98);g.stroke();
  g.strokeStyle=attack?'#ffb38a':'#e5f5b4';g.lineWidth=Math.max(1.8,size*.52);g.stroke();
  g.restore();
}
  function plannedMoveVisuals(scene,showcase){
    const routes=new Map();if(showcase||scene.phase!=='command')return routes;
    const preview=scene===state&&selection?.live&&!selection.side&&selection.mode==='move'&&pointer.preview
      ?moveHighlights(selection).routes.get(cellKey(pointer.preview)):null;
    for(const cp of scene.captains){
      if(!cp.live||cp.side!==0)continue;
      if(cp===selection&&cp.mode==='attack'&&globalThis.CoriumEnergy?.enabled())continue;
      const route=cp===selection&&preview?preview:cp.commands?.includes('move')?cp.route:[];
      if(route?.length)routes.set(cp,route);
    }
    return routes;
  }
  const damageColors={hit:'#FF5252',intercept:'#65D9FF',graze:'#FFE066',predicted:'#FF87CF'};
  let commandVisualReport=null;
  function outcomeArt(g,e){
    const reel=e.sequence;if(reel?.kind!=='result'||e.reduced)return;
    const scene=e.state,t=reel.age,s=e.scale;
    g.save();
    for(const side of [0,1]){
      const sunk=scene.carrierHP[side]<=0,ore=scene.endReason?.includes('goal')&&(scene.winner===side||scene.winner===2);
      const fallen=scene.captains.find(u=>u.side===side&&u.isSquadCaptain&&u.fell);
      if(!sunk&&!ore&&!fallen)continue;
      const anchor=sunk||ore?pose(e,side):e.point(fallen.x,fallen.y),count=sunk?3:1;
      for(let i=0;i<count;i++){
        const age=t-i*.18;if(age<0||age>.67)continue;
        const f=age/.67,dx=sunk?(i-1)*33*s:0,x=anchor.x+dx,y=anchor.y-(sunk?11+i*4:4)*s;
        const r=(sunk?32:ore?43:18)*s,ink=sunk?'255,165,99':ore?'223,153,255':'255,212,132';
        const color=sunk?0xffa563:ore?0xdf99ff:0xffd484;
        if(!globalThis.CoriumPixi?.drawLocalVfx(g,'outcome-glow',{x,y,r,color,alpha:.65*(1-f)},t)){
          const glow=g.createRadialGradient(x,y,0,x,y,r);
          glow.addColorStop(0,'rgba('+ink+','+(.65*(1-f))+')');glow.addColorStop(1,'rgba('+ink+',0)');
          g.fillStyle=glow;g.fillRect(x-r,y-r,2*r,2*r);
        }
        g.strokeStyle='rgba('+ink+','+(.85*(1-f))+')';g.lineWidth=(sunk?2.4:1.8)*s;
        g.beginPath();g.ellipse(x,y,r*(.2+f),r*.36*(.2+f),0,0,2*Math.PI);g.stroke();
        if(sunk)for(let n=0;n<6;n++){
          const a=(n*2.4+i)*1.16,v=(13+n*4)*s;
          g.fillStyle=n%2?'#edc590':'#564943';g.globalAlpha=1-f;
          g.fillRect(x+Math.cos(a)*v*f,y+Math.sin(a)*v*.32*f-Math.sin(f*Math.PI)*v,3*s,2*s);
        }
        g.globalAlpha=1;
      }
    }
    g.restore();
  }
  function render(input,w,h,scene,number,cam,time,showcase,resolution) {
    if(!(w>1&&h>1))return;
    const ratio=resolution??1;
    const presentation=!showcase&&scene?globalThis.PresentationBridge?.sync(scene,number):null;
    if(!showcase&&scene)globalThis.CoriumDirection?.advance(scene,time,!!motionPreference?.matches||!!globalThis.CORIUM_VIEW?.reduceMotion,typeof BattleCinema!=="undefined"&&!!BattleCinema.at(scene));
    paintWorld(input,w,h,scene,number,cam,time,showcase,presentation,ratio);
  }
  function forecastSkill(u,origin,t,s){
  const A=SeasonActives,F=FieldAbilities,fx=s.effect;
  const int=n=>Math.round(n);
  const health=v=>v.id?v.curhp:v.hp;
  const strength=(v,key)=>A.current(v,key)?.strength||0;
  const shield=v=>strength(v,'shield');
  const source=origin===u?u:{...u,...tilePosition(origin),planningUnit:u};
  // Evaluate ordinary modifiers on the real roster member, including the
  // commander bonus. Only Union formation needs the projected neighbors.
  function projected(v,stat){
    const body=v.planningUnit||v;
    const n=stat==='atk'?F.stat(body,stat):F.defenseOnHit(body);
    if(!n||body.faction!=='union'||!dist(body,v))return n;
    const rules=F.settings(body);
    const adjacent=state.captains.filter(c=>c!==body&&c.live&&c.side===v.side&&formationNeighbors(c,v));
    const delta=Math.min(adjacent.length*rules.perAlly,rules.maxBonus)-cooperationBonus(body);
    return stat==='atk'?n+body.atk*delta*(1+strength(body,'boost')):Math.min(1,n+body.defense*delta);
  }
  const atk=projected(source,'atk'),raw=atk*s.power;
  const follow=A.chainTarget(source,t,s);
  const chain=follow?s.chainName:'';
  const center=fx==='backstep'?source:fx==='cover'||fx==='sap'?origin:tilePosition(t);
  const area=s.radius?[...state.captains,...state.troops].map(v=>v===u?source:v).filter(v=>targetAlive(v)&&
    attackDistance(center,v)<=s.radius&&lineOfSight(center,v)):[];
  const friends=area.filter(v=>v.side===u.side);
  const enemies=area.filter(v=>v.side!==u.side&&
    (fx==='flash'?v.id:!baseImmune(v)&&(fx!=='fuse'||v.id)));
  const stolen=fx==='strip'?Math.min(raw,shield(t)):0;
  const damage=(v,multiplier=1,actor=source,power=raw)=>{
    if(baseImmune(v))return 0;
    const armor=v.id?projected(v,'defense'):Math.min(.6,state.upgrades[v.side][0]*.02);
    const base=power*multiplier*(1-armor)*(v.id?1:state.economy.trooperCombat.eliteDamageTakenPercent/100);
    let amount=F.impact(actor,v,base,null,true);
    if(v.id&&berthProtection(v))amount*=.5;
    amount*=(1+strength(v,'mark'))*(1-strength(v,'cover'));
    return Math.min(health(v),Math.max(0,amount-Math.max(0,shield(v)-stolen)));
  };
  const hpLoss=n=>'예상 피해 '+int(n);
  const links=[],go=(a,b,dual=false)=>{if(b&&dist(a,b))links.push({a,b,dual})};
  let effect='';
  switch(fx){
    case 'push':case 'pull':{
      const arrival=A.shiftCell(source,t,fx==='pull');
      go(t,arrival);
      effect=fx==='push'?'1칸 밀기':'1칸 당기기';
      if(follow){
        const moved=Object.assign(Object.create(t),tilePosition(arrival),{planningUnit:t});
        const blast=F.stat(follow.source,'atk')*follow.s.power;
        effect=hpLoss(damage(moved,1,follow.source,blast));
      }
      break;
    }
    case 'evac':go(t,A.dock(t));effect='베이스 후송';break;
    case 'swap':
      go(origin,t,true);
      effect=follow?'회복 '+int(F.recoveryAmount(t,F.stat(follow.source,'atk')*follow.s.power)):'자리 교환';
      break;
    case 'rescue':
      go(t,A.landing(fx,source,t));
      effect=(A.current(t,'bind')?'속박 해제':'1칸 구조')+' · 보호막 '+int(Math.max(raw,shield(t)));break;
    case 'heist':
      go(origin,A.landing(fx,source,t));
      effect=(t.id?hpLoss(damage(t)):'약탈 +'+t.carry)+' · 1칸 후퇴';break;
    case 'crossfire':{
      const marked=!!A.current(t,'mark');
      const other=A.spotter(source,t);
      if(other)go(other,t);
      effect=hpLoss(damage(t,marked?1.5:1))+(marked&&!chain?' · 표식 ×1.5':'');
      break;
    }
    case 'damage':effect=hpLoss(damage(t));break;
    case 'cleave':effect=hpLoss(damage(t,Succession.speed(u)?1.5:1))+' · 기동 기록';break;
    case 'strip':effect=hpLoss(damage(t))+(stolen?' · 탈취 '+int(stolen):'');break;
    case 'drain':{
      const n=damage(t);
      effect=hpLoss(n)+' · 회복 '+int(F.recoveryAmount(u,n/2));break;
    }
    case 'bloom':effect=(A.current(t,'bind')||A.current(t,'mark')?'정화 · ':'')+'회복 '+int(F.recoveryAmount(t,raw));break;
    case 'sap':{
      const group=A.patients(source,s);
      for(const v of group)go(origin,v);
      effect='내 HP −'+int(u.hp*.1)+' · 총 회복 '+int(group.reduce((n,v)=>n+F.recoveryAmount(v,raw),0));break;
    }
    case 'shield':effect='보호막 '+int(Math.max(raw,shield(u)))+' · '+s.duration+'초';break;
    case 'oath':effect='보호막 '+int(raw*(Succession.speed(t)?1.5:1))+' · 반격 1회';break;
    case 'boost':effect='공격력 +'+int(s.power*100)+'% · 이번 라운드';break;
    case 'overdrive':effect='내 HP −'+int(u.hp*.12)+' · 공격력 +'+int(s.power*100)+'%';break;
    case 'cover':effect='아군 '+friends.length+'기 · 피해 −'+int(100*s.power)+'%';break;
    case 'mark':effect='피해 +'+int(s.power*100)+'% · '+s.duration+'초';break;
    case 'bind':effect='이동 봉쇄 '+s.duration+'초';break;
    case 'relay':effect='계승 속도 +'+(F.settings(t).inherit-Succession.speed(t));break;
    case 'standard':effect='후속 기사 계승';break;
    case 'wall':effect='통행 차단 '+s.duration+'라운드';break;
    case 'snare':effect='속박 3초 · 피해 흡수';break;
    case 'trap':effect='지뢰 설치 · '+s.duration+'초';break;
    case 'grove':
      effect='아군 '+friends.length+'기 · 매초 최대 '+int(raw)+' 회복';break;
    case 'flash':effect='적 '+enemies.length+'기 · '+s.duration+'초 뒤 실명';break;
    case 'evade':case 'dash':case 'breakthrough':
      go(origin,t);
      effect=fx==='evade'?'즉시 회피':attackDistance(origin,t)+'칸 '+(fx==='dash'?'돌진':'돌파 · 계승');
      if(follow?.enemy)effect=hpLoss(damage(follow.enemy,.5,{...u,...tilePosition(t),planningUnit:u},atk));
      break;
    case 'backstep':case 'bell':case 'bomb':case 'orbital':case 'fuse':{
      if(fx==='backstep')go(origin,t);
      const n=enemies.reduce((a,v)=>a+damage(v,fx==='bell'&&!dist(center,v)?1.5:fx==='fuse'&&enemies.length===1?0.5:1),0);
      effect='적 '+enemies.length+'기 · '+hpLoss(n);
      if(fx==='fuse'&&enemies.length===1)effect='단독 · '+hpLoss(n);
      break;
    }
    default:effect=s.brief||s.name;
  }
  const extra=fx==='crossfire'?follow:follow?.enemy;
  return {effect,links,chain,center,extra};
}
  function drawSkillAim(g,e,skill,unit,origin,planning,aim,available){
  const f=FieldAbilities,a=SeasonActives,cancel=$('aimCancel'),fx=skill.effect;
  const dragging=cancel.dataset.drag,editing=dragging==='edit';
  const target=aim&&a.targetAt(unit,skill,aim,aim.focus);
  const valid=target&&f.canAim(unit.side,unit,target,skill.id,planning);
  const direct=skill.target==='ally'||skill.target==='enemy';
  const single=!aim&&!dragging&&direct&&available.length===1;
  const focus=valid?target:single?available[0]:null;
  const k=Math.max(.72,Math.min(1.34,e.scale));
  const project=p=>e.gridPoint(p.x,p.y);
  const landmarks=dragging?[project(origin)]:null;
  function arrow(a,b,color,offset=0,dashed=false){
    const from=project(a),to=project(b);
    if(landmarks&&landmarks.length<8)landmarks.push(from,to);
    const len=Math.hypot(to.x-from.x,to.y-from.y),width=4.6*k;
    if(len<width*2)return;
    g.save();g.translate(from.x,from.y);g.rotate(Math.atan2(to.y-from.y,to.x-from.x));
    g.translate(0,offset);g.lineCap='round';g.lineJoin='round';
    const tip=len-3*k;
    g.beginPath();g.moveTo(4*k,0);g.lineTo(tip-width*1.1,0);
    if(dashed)g.setLineDash([4*k,4*k]);
    g.strokeStyle='#0c2435bd';g.lineWidth=4*k;g.stroke();
    g.strokeStyle=color;g.lineWidth=1.9*k;g.stroke();
    g.setLineDash([]);g.fillStyle=color;g.beginPath();
    g.moveTo(tip,0);g.lineTo(tip-width*2,width);g.lineTo(tip-width*1.6,0);
    g.lineTo(tip-width*2,-width);g.closePath();g.fill();g.restore();
  }
  function area(center){
    for(const p of attackCells(center,skill.radius)){
      tileLine(g,e,p.x,p.y,'#ffc47d','#ffab5030');
    }
  }
  let text=skillAimLabel(skill),tone='';
  if(fx==='backstep'){
    area(origin);
    // Keep the projected succession tile distinct from the escape destination.
    tileLine(g,e,origin.x,origin.y,'#8fe9ee','#7fe8ef55');
    text=skill.name+' · 출발 칸에 계승 표식';
  }
  if(focus){
    const view=forecastSkill(unit,origin,focus,skill);
    tone=view.chain?'combo':'valid';
    const ink=view.chain?'#fff1a0':'#dbffa4';
    const main=skill.target==='self'?origin:focus;
    if(skill.radius&&fx!=='backstep')area(view.center);
    tileLine(g,e,main.x,main.y,ink,'#d2ff7135');
    if(!['dash','evade','swap','breakthrough','backstep'].includes(fx)&&dist(origin,main))
      arrow(origin,main,ink,0,true);
    for(const {a,b,dual} of view.links){
      tileLine(g,e,b.x,b.y,'#83eaff','#78eefa45');
      arrow(a,b,'#aff9ff',dual?4*k:0);
      if(dual)arrow(b,a,ink,4*k);
    }
    if(view.extra){
      tileLine(g,e,view.extra.x,view.extra.y,'#ffe397','#ffb23957');
      arrow(main,view.extra,'#ffe397');
    }
    if(landmarks)landmarks.push(project(main));
    const name=dragging&&direct&&(focus.name||(focus.id?unitById(focus.id)?.name:'트루퍼'));
    text=(editing?'예약 변경':skill.name)+(name?' · '+name:'')+' · '+view.effect;
    if(fx==='backstep')text+=' · 출발 칸에서 다른 기사 계승';
    if(view.chain)text+=' · '+view.chain;
  }else if(!available.length){
    text=skill.name+' · '+({heist:'대상 또는 퇴로 없음',rescue:'구조 경로 없음',sap:'체력·부상 아군 확인',
      overdrive:'체력 12% 초과 필요',breakthrough:'돌파 경로 없음',crossfire:'겹치는 사거리 없음'}[fx]||'유효 대상 없음');
  }else if(dragging&&(!aim||!valid)){
    text=(editing?'예약 유지':skill.name)+' · '+(skill.target==='self'?'자신에게 놓기':'밝은 칸에 놓기');
  }else if(['rescue','heist','pull','push'].includes(fx)){
    // With several candidates, show the separate legal landings before touch.
    for(const t of available){
      const p=fx==='rescue'||fx==='heist'?a.landing(fx,origin,t):a.shiftCell(origin,t,fx==='pull');
      tileLine(g,e,p.x,p.y,'#7ae6eb','#71e8ee29');
      arrow(fx==='heist'?origin:t,p,'#8ce9f2');
    }
  }
  if(!cancel.hidden&&cancel.dataset.skill===skill.id){
    if(cancel.textContent!==text)cancel.textContent=text;
    if(cancel.dataset.forecast!==tone)cancel.dataset.forecast=tone;
    if(dragging)globalThis.CoriumFieldUX?.forecast(text,tone,landmarks,c);
  }
}
  function paintWorld(input,w,h,scene,number,cam,time,showcase,presentation=null,ratio=1) {
    const gate=showcase && $('authGate');
    const atLogin=Boolean(gate && !gate.classList.contains('hidden'));
    const own=showcase?(atLogin?'union':prefFaction):scene.teams[0], enemy=showcase?(atLogin?'black_comet':campaignFaction(number)):scene.teams[1];
    const current=showcase?tableau(number,own,enemy):scene, projectFinale=view=>envFor(w,h,current,number,showcase,view,time), base=projectFinale(cam),
      terrain=base.sequence?.kind==="result"?BattleFinale.focus(base,w,h,current,cam,projectFinale,pose):base, s=terrain.scale;
    const e=tacticalView(terrain);
    e.plannedMoves=plannedMoveVisuals(current,showcase);
    commandVisualReport={moveLines:[],attackLines:[],guardCells:[],destinationTileFills:0,attackTileFills:0,rangeMode:!showcase&&selection?.live&&selection.side===0?selection.mode||(current.phase==='command'&&selection.order?.kind==='guard'?'guard':null):null};
    e.gridMode=!showcase&&(selectedTag||commandVisualReport.rangeMode)?"targeting":"idle";
    e.mineOpacity=(selection?.mode||selectedTag)?0.38:popup==="carrier"?1:0.82;
    const g=globalThis.CoriumStage.begin(input,w,h,ratio,e,current,time,showcase,showcase?[]:shots);
    if(!g)return;
    // 2D overlay only: planning marks, paths, numerical labels and UI.
    if(!showcase){
      for(const side of [0,1]){
        if(e.groundMarks)break;
        const at=dockedSite(current,side);
        if(at==null)continue;
        const focus=!!selectedTag||popup==='carrier';const edge=focus?(side?'#ff9e7ca1':'#78dfd3c9'):(side?'#ff9e7c45':'#78dfd350'),wash=focus?(side?'#ec8a682d':'#50c4bb37'):(side?'#ec8a6809':'#50c4bb0b');
        for(const tile of border(at))tileLine(g,e,tile.x,tile.y,edge,wash);
      }

      if(selectedTag&&!e.groundMarks)for(const v of border(current.site[0])){
        if(deploymentCell(0,v))tileLine(g,e,v.x,v.y,'#97eee0','#589e913c');
      }
      const zone=current.environment?.warning;
      if(zone){
        const progress=current.phase==='action'?Math.min(1,.42+current.time/14):.24*clamp(1-current.left/CFG.command);
        const charge=.10+.17*progress,glow=e.reduced?0:.045*(1+Math.sin(time*(3+5*progress)));
        // A multi-cell hazard follows each rigid top, not a warped outer path.
        for(let y=zone.y;y<zone.y+zone.size;y++)for(let x=zone.x;x<zone.x+zone.size;x++){
          tileLine(g,e,x,y,'#ffa17c','rgba(251,100,77,'+(charge+glow)+')');
          const p=e.gridPoint(x,y);g.save();g.strokeStyle='#ffd7a7';g.lineWidth=1.7*s;g.beginPath();
          g.moveTo(p.x-3*s,p.y+2*s);g.lineTo(p.x,p.y-3*s);g.lineTo(p.x+3*s,p.y+2*s);g.stroke();g.restore();
        }
      }
      const planning=current.phase==='command'&&selection?.live&&!selection.side;
      if(selection?.mode==='skill'&&!FieldAbilities.isAutomatic(selection.targetSkillId)){
        const skill=FieldAbilities.skillFor(selection,selection.targetSkillId);
        const origin=planning?plannedOrigin(selection,'skill/'+skill.id):selection;
        const available=[],cells=attackCells(origin,skill.range);
        for(const p of cells){
          const target=SeasonActives.targetAt(selection,skill,p);
          const usable=target&&FieldAbilities.canAim(selection.side,selection,target,skill.id,planning);
          if(usable)available.push(target);
          tileLine(g,e,p.x,p.y,usable?'#bff1a3':'#8394a35c',usable?'#a5ce7940':'#7393ba0f');
        }
        const aim=pointer.preview;
        drawSkillAim(g,e,skill,selection,origin,planning,aim,available);
      }else if(planning&&selection.mode==='move'){
        const {routes}=moveHighlights(selection);
        for(const path of routes.values())if(path.length){
          const to=path.at(-1);tileLine(g,e,to.x,to.y,'#6cc2ffce','#348dff49');
        }
        for(const [x,y] of [...current.mines,...current.obstacles]){
          if(dist(selection,{x,y})<=FieldAbilities.stat(selection,'mov'))tileLine(g,e,x,y,'#b37f7975','#73362b21');
        }
      }else if(planning&&selection.mode==='attack'){
        const {origin,cells,rocks}=attackPreview(selection);
        const cursor=globalThis.CoriumEnergy?.enabled()?pointer.preview:null;
        for(const rock of rocks)tileLine(g,e,rock.x,rock.y,'#ffe4ad','#ffc16b57');
        for(const {x,y} of cells){
          if(x!==origin.x||y!==origin.y)tileLine(g,e,x,y,'#ffad69ce','#f37c3638');
        }
        if(cursor&&[...cells,...rocks].some(p=>p.x===cursor.x&&p.y===cursor.y)&&
           (cursor.x!==origin.x||cursor.y!==origin.y))predictionBrackets(g,e,cursor);
      }else if(planning&&selection.order?.kind==='guard'&&!selection.mode){
        // Only the current selection owns a range overlay. A saved guard
        // command on another elite is represented by its status icon alone.
        for(const tile of guardPreview(selection)){
          tileLine(g,e,tile.x,tile.y,'#82e8a8','#46ba803b');
          commandVisualReport.guardCells.push({x:tile.x,y:tile.y});
        }
      }
      globalThis.CoriumIntel?.ranges(g,e,current,tileLine);
      globalThis.DockWatch?.draw(g,e,current);
      companyHints(g,e,current,selection);
      if(current.phase==='command')for(const cp of current.captains){
        if(!cp.live||cp.side!==0)continue;
        const route=e.plannedMoves.get(cp)||[],origin=route.at(-1)||cp,focused=cp===selection;
        if(route.length)commandVisualReport.moveLines.push({id:cp.id,side:cp.side,from:{x:cp.x,y:cp.y},to:{x:origin.x,y:origin.y},segments:route.length,focused});
        let previous=cp;
        for(const tile of route){
          const a=e.gridPoint(previous.x,previous.y),b=e.gridPoint(tile.x,tile.y);
          const angle=Math.atan2(b.y-a.y,b.x-a.x);
          g.save();g.strokeStyle=focused?'#e5f5b4':'#a9c9b7';g.globalAlpha=focused?.96:.60;g.lineWidth=Math.max(1,1.45*s);
          g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke();
          if(focused&&current.matchMode!=='tutorial'){
            g.restore();orderChevron(g,a,b,s,false);
            previous=tile;continue;
          }
          g.translate((a.x+b.x)/2,(a.y+b.y)/2);g.rotate(angle);
          g.beginPath();g.moveTo(-3*s,-3*s);g.lineTo(s,0);g.lineTo(-3*s,3*s);g.stroke();g.restore();
          previous=tile;
        }
        if(route.length){
          for(const tile of route){
            const end=cellKey(tile)===cellKey(origin);
            const overlap=current.captains.some(other=>other!==cp&&other.live&&other.side===cp.side&&other.route.some(t=>cellKey(t)===cellKey(tile)));
            if(overlap){
              const p=e.gridPoint(tile.x,tile.y);g.save();g.textAlign='center';g.fillStyle='#ffcf78';
              g.strokeStyle='#342923';g.lineWidth=3*s;g.font='bold '+Math.max(10,12*s)+'px system-ui';
              g.strokeText('!',p.x+8*s,p.y-(end?5:2)*s);g.fillText('!',p.x+8*s,p.y-(end?5:2)*s);g.restore();
            }
          }
          // No reserved destination tile border/fill. Native uses the actual
          // approved miniature as a translucent ghost; the legacy player can
          // still render its own existing illustration.
          const p=e.point(origin.x,origin.y);
          globalThis.CoriumStage.destination(g,p,s,cp,focused);
        }
        if(focused&&cp.mode==='move'&&globalThis.CoriumEnergy?.enabled())continue;
        const target=cp.order?.kind==='attack'?cp.order.to:null;
        if(!target)continue;
        const from=attackOrigin(cp);
        const hull=cp.order.structure==='carrier';
        if(hull?!carrierAim(cp,cp.order.side,from):!basicAttackSight(from,target,cp.order.structure==='rock',null,cp))continue;
        const a=e.gridPoint(from.x,from.y),b=hull?pose(e,cp.order.side):e.gridPoint(target.x,target.y);
        commandVisualReport.attackLines.push({id:cp.id,side:cp.side,from:{x:from.x,y:from.y},to:{x:target.x,y:target.y},focused});
        g.save();g.strokeStyle='#ffac83';g.globalAlpha=focused?.96:.62;g.setLineDash([4*s,3*s]);g.lineWidth=Math.max(1,1.45*s);
        g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke();g.restore();
        if(focused&&current.matchMode!=='tutorial')orderChevron(g,a,b,s,true);
      }
    }
    if(!showcase){
      g.save();g.lineWidth=Math.max(1.2,1.8*s);g.strokeStyle='#ffd09c';
      for(const u of current.captains){
        if(u.side||!u.live||u.order?.kind!=='attack'||!u.order.to||u.attackClosed&&current.phase==='action')continue;
        if(u===selection&&u.mode==='move'&&globalThis.CoriumEnergy?.enabled())continue;
        let aim=u.pursuitAim?.to||u.order.to;
        if(current.phase==='action'&&currentCommand(u)==='attack'){
          const outcome=resolveTile(u);
          if(outcome.result==='graze')aim=outcome.target;
          if(outcome.result==='blocked'||outcome.result==='evade'||outcome.result==='spent')continue;
        }else if(u.order.structure==='carrier'){
          if(!carrierAim(u,u.order.side))continue;
        }else if(!basicAttackSight(attackOrigin(u),aim,u.order.structure==='rock',null,u))continue;
        if((globalThis.CoriumEnergy?.enabled()&&!u.order.autoAdvance&&!u.order.structure)||
           typeof BattleRead!=='undefined'&&BattleRead.waiting(u)){
          predictionBrackets(g,e,aim);continue;
        }
        const p=u.order.structure==='carrier'?pose(e,u.order.side):e.gridPoint(aim.x,aim.y),r=6*s;
        g.beginPath();g.ellipse(p.x,p.y,r,r*.54,0,0,Math.PI*2);
        for(const sign of [-1,1]){
          g.moveTo(p.x+sign*r*.7,p.y);g.lineTo(p.x+sign*r*1.5,p.y);
          g.moveTo(p.x,p.y+sign*r*.4);g.lineTo(p.x,p.y+sign*r*.9);
        }
        g.stroke();
      }
      g.restore();
    }
    // Existing overlay calculations are retained, but their legacy sprite draw methods are never called.
    const objects=[...current.captains.filter(u=>u.live).map(u=>stampUnit(g,e,u,time,false,showcase,own,enemy)),...current.troops.filter(u=>u.hp>0).map(u=>stampUnit(g,e,u,time,true,showcase,own,enemy))];
    if(!showcase)formationArt(g,e,current,time);
    if(!showcase){
      if(popup==='carrier' && (!state.corps||carrierPage==='sail') && canPlanCarrier())for(let site=0;site<4;site++){
        if(current.site.includes(site)||Math.abs(site-current.site[0])===2)continue;
        const cells=border(site),a=e.gridPoint(cells[0].x,cells[0].y),b=e.gridPoint(cells[3].x,cells[3].y);
        const x=(a.x+b.x)/2,y=(a.y+b.y)/2;
        g.save();g.translate(x,y);g.scale(s,s);g.strokeStyle='#e4f5dd';
        g.lineWidth=1.5;g.fillStyle='#17363cda';g.beginPath();g.arc(0,0,10,0,Math.PI*2);g.fill();g.stroke();
        g.textAlign='center';g.textBaseline='middle';g.fillStyle='#f3f6e7';g.font='bold 12px system-ui';g.fillText('ABCD'[site],0,.3);g.restore();
      }
      for(const cp of current.boarders||[])returnToken(g,e,cp,time); // UI token transition
      for(const object of objects)object.drawOverlay?.();

      edgeLight(g,e,current,time,w,h);
      commandMarks(g,e,current,time);
      globalThis.CoriumIntel?.shipments(g,e,current,w,h);
      fieldSignals.draw(g,e,current,time,selection,w,h);globalThis.CoriumVitals.draw(g,e,current,time,w,h);
      if(typeof CaptainHUD!=='undefined')CaptainHUD.paint(g,e,current,time,tileLine,pose);
      // Environment effects are native 3D meshes in CoriumStage.


      g.globalAlpha=1;shadeEdges(g,w,h);
    }
  }
  return {fieldSignals,tacticalView,stampUnit,skillArt,passiveArt,tileLine,camera,presentationZoom,presentationCenter,anglePoint,envFor,pose,hatchPoint,passagePoint,render,commandVisualInfo:()=>commandVisualReport};
})();
