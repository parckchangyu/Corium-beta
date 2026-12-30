// Only the root in board coordinates crosses the frame boundary. Unity
// samples its own skeletons and motion banks. Never read a queued command,
// private target, or the other seat's intended destination for facing.
;globalThis.CoriumNativePoses=(()=>{
  const history=new WeakMap(),rad=Math.PI/180,deg=1/rad;
  const clamp=t=>Math.min(1,Math.max(0,t));
  const ease=t=>{t=clamp(t);return t*t*(3-2*t)};
  const valid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
  const heading=(x,y,fallback)=>Math.abs(x)+Math.abs(y)>.001?Math.atan2(x,y)*deg:fallback;
  const turn=(a,b,t)=>a+Math.atan2(Math.sin((b-a)*rad),Math.cos((b-a)*rad))*deg*t;
  function berth(view,side,environment){
    if(environment&&!environment.preview&&typeof TerritosWorld!=='undefined'){
      const hull=TerritosWorld.pose(environment,side);
      if(Number.isFinite(hull?.wx)&&Number.isFinite(hull?.wy))return {x:hull.wx,y:hull.wy};
    }
    const n=view.boardSize||10,mid=(n-1)*.5,site=view.site?.[side]??(side?2:0);
    return {x:site===1?n:site===3?-1:mid,y:site===0?n:site===2?-1:mid};
  }
  // Each launch has a fixed origin, even if the carrier leaves this berth.
  function arrive(p,origin,age,faction){
    const f=clamp(age/.58),arc=Math.sin(Math.PI*f),angle=p.yaw*rad;
    let lateral=0,ahead=0;
    p.scale=1;
    if(faction==='union'){
      const fall=f<.61?1-1.59*f*f:.408361*(1-(f-.61)/.39)**1.72;
      p.lift=1.68*fall;lateral=-.12*arc;ahead=-.51*(1-ease(f));
      p.roll=.15*Math.sin(f*Math.PI*2)*arc*deg;
    }else if(faction==='black_comet'){
      const remain=1-.87*ease(f*1.16)-.13*ease((f-.60)/.40);
      p.x+=(origin.x-p.x)*remain;p.y+=(origin.y-p.y)*remain;
      p.lift=.53*(arc+remain);lateral=.19*arc;
      p.roll=.21*Math.sin(f*Math.PI*2)*arc*deg;
    }else if(faction==='astra'){
      p.scale=Math.max(.001,ease((f-.30)/.43));
      p.lift=.19*(1-ease((f-.64)/.36));
    }else if(faction==='monarch')p.lift=1.67*(1-clamp(age/.38)**1.84);
    p.x+=lateral*Math.cos(angle)+ahead*Math.sin(angle);
    p.y+=ahead*Math.cos(angle)-lateral*Math.sin(angle);
  }
  const exits={union:[.22,1,.81,.61],black_comet:[.27,1,.86,.36],
    astra:[.24,.86,.18,.22],monarch:[.39,.98,.47,.42]};
  function depart(p,port,age,faction,reduced){
    const f=clamp(age/.58),[start,end,stow,arc]=exits[faction]||exits.union;
    const k=reduced?0:ease((f-start)/(end-start));
    p.x+=(port.x-p.x)*k;p.y+=(port.y-p.y)*k;
    p.lift=reduced?0:arc*Math.sin(Math.PI*f)+.16*k;
    p.scale=Math.max(.001,1-ease((f-stow)/(1-stow)));
  }
  function nearest(u,scene){
    let best=null,limit=Math.min(5,Math.max(1.55,u.rng||0)+.5)**2;
    for(const targets of [scene.captains,scene.troops]){
      if(!targets)continue;
      for(const v of targets){
        if(!valid(v)||v.side===u.side||v.live===false||(v.curhp??v.hp??1)<=0)continue;
        const d=(v.x-u.x)**2+(v.y-u.y)**2;
        if(d>.001&&d<limit){limit=d;best=v}
      }
    }
    return best;
  }
  return function nativePoses(view,time,air=0,reduced=false,environment){
    if(!view||!Number.isFinite(time))return [];
    const plan=view.phase==='command',effects=globalThis.CoriumEffects?.forScene(view);
    const age=e=>e==null?Infinity:effects?effects.age(e,time):time-(e.at??e);
    const tail=plan?(globalThis.CoriumPoseClock?.frame(view)??effects?.offset(view.elapsed)??0):0;
    const before=history.get(view);
    const prior=before&&time>=before.time&&(view.round??0)>=before.round?before:null;
    const dt=prior?Math.max(0,plan?air-prior.air:time-prior.time):0;
    const rows=[],next=new Map(),ports=[];
    const ingress=globalThis.CoriumIngress?.begin(view,time,air,reduced,environment);
    function add(u,exit){
      if(!valid(u)||!u.id||!exit&&u.live===false)return;
      const id=u.side+'/'+u.id,last=prior?.actors.get(id);
      const serial=u.deployment??u.serial??last?.serial;
      if(!Number.isFinite(serial)||exit&&next.get(id)?.serial===serial)return;
      const prev=last?.serial===serial?last:null;
      const finish=exit==='death'?age(u):exit?age(u.boardAt):0;
      if(exit&&(finish<0||finish>=(exit==='death'?1.2:1.04)))return;
      const pos=exit||u.stepAt==null?u:CombatArt.position(u,time+tail);
      const faction=u.faction||view.teams?.[u.side];
      const port=ports[u.side]??=berth(view,u.side,environment),landing=time-(u.entryAt??-10);
      const origin=prev&&prev.entry===u.entryAt?prev.origin:port;
      const outbound=heading(u.x-origin.x,u.y-origin.y,u.side?0:180);
      const p={side:u.side,id:u.id,serial,member:-1,x:pos.x,y:pos.y,
        yaw:prev?.yaw??outbound,lift:0,roll:0,scale:0,contact:1};
      const state={serial,origin,entry:u.entryAt,yaw:p.yaw};
      if(!exit)ingress?.(u,p,origin,outbound,faction);
      if(exit==='death'){
        p.contact=1-ease((finish-.87)/.33);
      }else if(exit){
        depart(p,port,finish,u.recalledAt===u.boardAt?'astra':faction,reduced);
        p.contact=p.scale;
      }else if(!p.ingress&&!plan&&!u.awaitLaunch&&landing>=0&&landing<.58&&u.stepAt==null&&!u.strike&&!u.impact){
        p.yaw=outbound;
        if(reduced)p.scale=1;
        else arrive(p,origin,landing,faction);
        p.contact=p.scale;
      }else if(!(p.ingress>0)){
        // A committed attack takes the aim exactly on contact. Before
        // that, interpolate from one latched angle across the plant.
        const strike=u.strike,wind=u.windup,ago=age(strike);
        const winding=!plan&&wind&&wind.at>(strike?.at??-1)&&time>=wind.at&&
          time-wind.at<(wind.duration??.18)+.05;
        const firing=ago>=0&&ago<.45&&!(pos.moving&&u.stepAt>strike.at);
        const cue=view.skillCues?.findLast(c=>c?.phase==='release'&&c.side===u.side&&
          c.caster===serial&&c.effect!=='trap'&&valid(c)&&c.at<=time&&age(c)<.32&&
          (!firing||c.at>=strike.at)&&(!winding||c.at>=wind.at)&&(c.src?.x!==c.x||c.src?.y!==c.y));
        const aim=cue||(winding?wind:firing?strike:null);
        let target=p.yaw,hold=false;
        if(aim){
          target=heading((aim.tx??aim.x)-pos.x,(aim.ty??aim.y)-pos.y,p.yaw);
          if(winding&&aim===wind){
            state.pivotAt=wind.at;
            state.from=prev?.pivotAt===wind.at?prev.from:p.yaw;
            const span=Math.min(.15,.78*Math.max(.001,wind.duration??.18));
            target=turn(state.from,target,ease((time-wind.at)/span));
          }
        }else if(pos.moving){
          target=heading(u.x-u.sx,u.y-u.sy,p.yaw);
          state.stepAt=u.stepAt;
          state.from=prev?.stepAt===u.stepAt?prev.from:p.yaw;
          target=turn(state.from,target,ease((pos.progress??1)/.32));
        }else if(!plan&&!u.awaitLaunch&&landing>=1.26){
          const v=nearest(u,view);
          if(v)target=heading(v.x-pos.x,v.y-pos.y,p.yaw);
          hold=true;
        }
        p.yaw=prev&&(view.pause||dt===0&&prior.plan===plan)?prev.yaw:
          hold&&prev&&!reduced&&dt<.25?turn(prev.yaw,target,1-Math.exp(-dt*14)):target;
      }
      state.yaw=p.yaw;
      if(!exit||!next.has(id))next.set(id,state);
      rows.push(p);
    }
    for(const u of view.captains||[])add(u,null);
    for(const u of view.boarders||[])add(u,'retreat');
    for(const u of view.fallen||[])add(u,'death');
    history.set(view,{time,air,actors:next,plan,round:view.round??0});
    return rows;
  };
})();
