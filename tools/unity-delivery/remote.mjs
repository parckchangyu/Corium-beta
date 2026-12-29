// Installed at packaging time inside CoriumGame.fresh(), never on the server.
// Keep the local simulation in its own closure. Remote mode only projects the
// server's already redacted seat, where side 0 always means this player.
function remoteReader(){
  let send=null;
  const finite=Number.isFinite;
  const list=a=>Array.isArray(a)?a:[];
  const point=p=>p&&finite(p.x)&&finite(p.y);
  const key=u=>u.side+'/'+(u.id?'e'+u.id:'t'+u.serial);
  const known=new Map();

  // The web player normally has structuredClone. Headless JS realms and
  // older browsers may lack it. The wire codec allows only these four types.
  function copy(view){
    if(typeof structuredClone==='function')return structuredClone(view);
    const seen=new Map();
    function read(v){
      if(!v||typeof v!=='object')return v;
      if(seen.has(v))return seen.get(v);
      const tag=Object.prototype.toString.call(v);
      const n=tag==='[object Set]'?new Set():tag==='[object Map]'?new Map():Array.isArray(v)?[]:{};
      seen.set(v,n);
      if(n instanceof Map)for(const [k,x] of v)n.set(read(k),read(x));
      else if(n instanceof Set)for(const x of v)n.add(read(x));
      else for(const k of Object.keys(v))if(k!=='__proto__')n[k]=read(v[k]);
      return n;
    }
    return read(view);
  }

  function cleanPacket(view){
    if(view?.matchMode!=='friend'||view.boardSize!==10||!finite(view.elapsed)||view.elapsed<0||
       state&&view.elapsed<state.elapsed||!Number.isInteger(view.stageId)||view.stageId<1||view.stageId>20||
       !Array.isArray(view.teams)||view.teams.length!==2||!view.teams.every(t=>factions.includes(t))||
       !view.corps?.[0]||!view.squadIds?.[0]?.length||!Array.isArray(view.hand)||
       !Array.isArray(view.troops)||!Array.isArray(view.captains)||!Array.isArray(view.mineFaces))return null;
    // Clone in this realm: aliases, Map keys, Sets and cycles must survive.
    // Keep a separate copy so the presenter's lookups cannot change the lobby.
    const s=copy(view);
    const actorOK=u=>point(u)&&(u.side===0||u.side===1)&&finite(u.hp);
    const eliteOK=u=>actorOK(u)&&Number.isInteger(u.deployment)&&u.id&&
      unitById(u.id)?.faction===s.teams[u.side]&&finite(u.curhp);
    s.captains=s.captains.filter(eliteOK);
    s.boarders=list(s.boarders).filter(eliteOK);
    s.troops=s.troops.filter(u=>actorOK(u)&&!u.id&&Number.isInteger(u.serial)&&roleRuntime.includes(u.role)&&
      [1,2,3].includes(u.tier)&&finite(u.maxhp));
    s.fallen=list(s.fallen).filter(b=>point(b)&&finite(b.at));
    for(const k of ['castQueue','ultimateCues','skillCues','events'])s[k]=list(s[k]).filter(Boolean);
    for(const u of [...s.captains,...s.boarders,...s.troops]){
      if(u.id){
        const stats=unitById(u.id);
        u.role=stats.role;
        for(const name of ['atk','mov','rng','defense'])if(!finite(u[name]))u[name]=stats[name]??0;
        u.commands=list(u.commands);u.route=list(u.route).filter(point);
        if(!finite(u.sx)||!finite(u.sy)){u.sx=u.x;u.sy=u.y}
      }else{
        u.members=list(u.members).filter(m=>m&&Number.isInteger(m.index)&&m.index>=0&&m.index<4-u.tier&&finite(m.hp));
        if(!finite(u.ix)||!finite(u.iy)){u.ix=u.x;u.iy=u.y}
      }
    }
    return s;
  }

  function present(previous){
    const now=state.elapsed;
    // Suppress old one-shots when first joining, resuming or receiving an
    // acknowledgement with the same clock. Unity plays member fire itself.
    const since=now-previous<=.5?previous:now;
    function show(kind,u,cue,to){
      if(!finite(cue?.at)||cue.at<=since||cue.at>now||now-cue.at>.3||!point(u))return;
      emitField(kind,u,point(to)?to:u,u.side);
      fieldSignals[fieldSignals.length-1].at=cue.at;
    }
    const keep=new Set();
    for(const u of [...state.captains,...state.troops]){
      const id=key(u);
      known.set(id,u);keep.add(id);
      const hit=u.impact;
      if(hit&&hit.loss!==0)show(['graze','intercept','predicted'].includes(hit.result)?hit.result:'hit',
        u,hit,{x:hit.sx,y:hit.sy});
      if(u.id){
        const r=u.strike;
        if(r)show(['miss','evade','blocked'].includes(r.result)?r.result:r.melee?'slash':'shot',
          u,r,{x:r.tx,y:r.ty});
        if(u.energyPulse)show('skill',u,u.energyPulse,u.energyPulse);
      }else if(u.role==='support'){
        for(const m of u.members)if(m.strike&&[...state.troops,...state.captains].some(v=>
          u.side===v.side&&v.healedAt===m.strike.at&&v.x===m.strike.tx&&v.y===m.strike.ty))
          aidStrokes.add(m.strike);
      }
    }
    for(const c of state.skillCues)if(c.id==='C09'&&c.phase==='release'){
      const u=state.captains.find(a=>a.side===c.side&&a.deployment===c.caster);
      if(u)u.evadedAt=c.at;
    }
    for(const c of state.ultimateCues){
      const u=state.captains.find(a=>a.side===c.side&&a.deployment===c.caster);
      if(u)show('ultimate',u,c,c);
    }
    for(const side of [0,1]){
      const h=state.hullHits?.[side];
      if(h)show('hull',{...home(side,now),side},h,h.from);
    }
    for(const b of state.fallen)if(now-b.at<1.2){
      const id=key(b),last=known.get(id);
      if(!last)continue;
      keep.add(id);
      const u={...last,live:false,hp:b.id?last.hp:0,members:last.members,
        impact:b.lastHit||last.impact};
      fallenActors.set(b,u);
      show('fall',u,b,{x:b.sx,y:b.sy});
    }
    for(const id of known.keys())if(!keep.has(id))known.delete(id);
  }

  function BindRemote(view,act){
    if(typeof act!=='function')return false;
    const s=cleanPacket(view);
    if(!s)return false;
    const previous=state?.elapsed??-Infinity;
    const phase=state?.round!==s.round||state?.phase!==s.phase;
    frameRemainder=phase?0:Math.max(0,previous+frameRemainder-s.elapsed);
    state=s;stage=s.stageId;prefFaction=s.teams[0];deck=s.squadIds[0].slice();send=act;
    present(previous);
    return true;
  }
  function RemoteTick(seconds){
    // Interpolate art only. Neither decision clocks nor combat advance here.
    if(finite(seconds)&&seconds>0&&state.winner==null&&!state.pause)
      frameRemainder=Math.min(.15,frameRemainder+seconds);
  }
  function RemoteOrder(json){
    const op=parseObject(json);
    if(!op||!canManageField()||state.winner!=null||op.round!=null&&op.round!==state.round||
       op.phase&&op.phase!==state.phase)return false;
    const plan=state.phase==='command';
    if(plan&&state.ready[0])return false;
    const pass=(type,fields={})=>!!send({type,round:state.round,phase:state.phase,...fields});
    const {x=-1,y=-1}=op.target??op;
    const cell=inBounds(x,y)?{x,y}:null;
    const {id,index,role,action,key}=op;
    switch(op.type){
      case 'ready':return false; // online command timers are shared
      case 'corps':
        if(!roleRuntime.includes(role)||!['buy','target','cap','tier','recall'].includes(action)||
           !plan&&action!=='buy')return false;
        return pass('corps',{role,action,index,on:op.on});
      case 'shuffle':return plan&&handEligible(0)&&pass('shuffle',{drawCount:state.handExchanges[0]});
      case 'deploy':{
        const p=x===-1&&y===-1?boardingCell(0):cell;
        return !!p&&state.hand.includes(id)&&deploymentCell(0,p)&&pass('deploy',{id,x:p.x,y:p.y});
      }
      case 'sail':return plan&&Number.isInteger(index)&&pass('sail',{index});
      case 'cancel':if(key==='sail')return plan&&pass('cancel',{key});break;
    }
    const u=state.captains.find(a=>a.side===0&&a.live&&a.id===id);
    if(!u||waitingForCommand(u)||op.deployment!=null&&op.deployment!==u.deployment)return false;
    const who={id,deployment:u.deployment};
    const command=op.type==='skill'?(op.skill==='C09'?'evade':op.skill):op.type;
    switch(command){
      case 'evade':case 'pursue':return !plan&&pass(command,who);
      case 'move':case 'attack':return plan&&!!cell&&pass(command,{...who,...cell});
      case 'guard':case 'hull':return plan&&pass(command,who);
      case 'cancel':return plan&&pass('cancel',{...who,key});
      case 'withdraw':return pass(command,{...who,queued:!!op.queued});
      case 'ultimate':return pass(command,{...who,...cell});
      default:return false;
    }
  }
  return {BindRemote,Tick:RemoteTick,Order:RemoteOrder,Snapshot,Lobby,Preview};
}

export function attachRemote(source){
  function once(old,next){
    const i=source.indexOf(old);
    if(i<0||i!==source.lastIndexOf(old))throw Error('Unexpected Unity bridge: '+old.slice(0,52));
    source=source.slice(0,i)+next+source.slice(i+old.length);
  }
  once('return {Start,Tick,Order,Snapshot,Lobby,Preview};',remoteReader.toString()+
    '\nreturn {Start,Tick,Order,Snapshot,Lobby,Preview,remote:remoteReader()};');
  once('return JSON.stringify({stage:state.stageId,round:state.round,',
    "return JSON.stringify({captain:state.matchMode==='friend'?state.squadIds[0][0]:undefined,stage:state.stageId,round:state.round,");
  once('let current=fresh();','let current=fresh(),local=current;');
  once('    Start(configJson){',`    BindRemote(view,act){
      if(view==null){current=local;return true;}
      const reader=current===local?fresh().remote:current;
      if(!reader.BindRemote(view,act))return false;
      current=reader;return true;
    },
    Start(configJson){
      if(current!==local)return current.Snapshot();`);
  once('      current=next;','      current=local=next;');
  return source;
}
