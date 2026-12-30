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
       state&&(view.elapsed<state.elapsed||view.round<state.round||
         view.round===state.round&&view.phase==='command'&&(state.phase==='action'||view.left>state.left+1e-8))||!Number.isInteger(view.stageId)||view.stageId<1||view.stageId>20||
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

  function present(previous,effects){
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
      // Prefer the actual final contacts. Older projections can omit
      // those fields, so also age a cached soldier rather than holding
      // the last rendered pre-death pose for the whole command.
      const members=Array.isArray(b.members)&&b.members.length?b.members.filter(Boolean):
        effects&&last.members?last.members.map(effects.unit):last.members;
      const u={...last,live:false,hp:b.id?last.hp:0,members,
        impact:b.lastHit||(effects?effects.cue(last.impact):last.impact)};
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

  // The original window owns the entire session, including the clock and
  // camera. Only the presentation data is read. In particular, never walk
  // or clone account data, UI callbacks, textures or the private enemy deck.
  let sourceView=null,fieldId=0,paint='{}';
  function BindField(view,paintedAt,camera,newId,effects){
    if(!view||!finite(view.elapsed)||!Array.isArray(view.captains)||!Array.isArray(view.troops)||
       !Array.isArray(view.teams)||view.teams.length!==2||!view.teams.every(t=>factions.includes(t))||
       !Array.isArray(view.site)||!Array.isArray(view.mines))return false;
    const size=view.boardSize??10;
    if(size!==10)return false;
    const mode=view.matchMode||'campaign',side=view.viewSide===1?1:0;
    const time=finite(paintedAt)?paintedAt:view.elapsed;
    const changed=!state||state.matchMode!==mode||state.stageId!==(view.stageId||1)||
      state.boardSize!==size||view.elapsed<state.elapsed||state.round>view.round||
      (sourceView!==view&&mode!=='friend');
    const previous=changed?-Infinity:state.elapsed;
    if(changed){
      fieldId=newId();known.clear();fieldSignals.length=0;
    }
    sourceView=view;
    stage=view.stageId||1;prefFaction=view.teams[side];
    const units=new Map();
    const valid=u=>point(u)&&(u.side===0||u.side===1);
    function officer(u){
      const v={...(effects?.unit(u)??u),commands:list(u.commands),route:list(u.route)};
      units.set(u,v);
      return v;
    }
    function troop(t){
      if(effects)t=effects.unit(t);
      // Scripted exercises still use individual miners.
      // A single actor keeps the same HP, cargo and event timestamps.
      const members=Array.isArray(t.members)?t.members.filter(Boolean):[{
        index:0,hp:t.hp,maxhp:t.maxhp,progress:t.progress,impact:t.impact,
        strike:t.strike,chippedAt:t.chippedAt,fellAt:t.fellAt
      }];
      return {...t,serial:t.serial??t.lane,role:t.role||'mining',tier:t.tier||1,members};
    }
    // Use the same presentation-only cue ages as the WebGL and HUD layers.
    // Keep the original view identity, elapsed time and movement timestamps.
    const display=effects?.scene(view,true)??view;
    state={fieldPresentation:true,matchMode:mode,stageId:stage,boardSize:size,teams:view.teams,
      elapsed:view.elapsed,time:view.time||0,round:view.round,phase:view.phase,winner:view.winner,
      mines:view.mines,site:view.site,carrierHP:view.carrierHP,carrierMaxHP:view.carrierMaxHP,
      corium:view.corium,ready:view.ready,voyages:view.voyages||[],hullHits:display.hullHits,
      economy:view.economy,energyCombat:view.energyCombat,
      captains:view.captains.filter(valid).map(officer),boarders:list(view.boarders).filter(valid).map(officer),
      troops:view.troops.filter(valid).map(troop),fallen:list(display.fallen).filter(point),
      events:list(view.events),skillCues:list(display.skillCues),ultimateCues:list(display.ultimateCues)};
    state.castQueue=list(view.castQueue).filter(Boolean).map(q=>({...q,unit:units.get(q.unit)}));
    present(previous,effects);
    const actors=[];
    for(const u of state.captains)if(u.live)actors.push(actor(u,time));
    for(const t of state.troops)if(t.hp>0)actors.push(actor(t,time));
    for(const u of state.boarders)if(time-u.boardAt<1.04)actors.push(actor(u,time));
    for(const body of state.fallen){
      const u=fallenActors.get(body);
      if(u&&time-body.at<1.2)actors.push(actor(u,time,body));
    }
    // The tactical layer owns weapon trails, hit receipts and ability effects.
    // Elite joints carry the weapon motion. Trooper arms, jaws and slides use
    // their own Unity shader, which still needs each confirmed attack clock.
    // Do not emit a second generic muzzle flash for a bow, a stave or a blade.
    if(camera?.authored){
      for(const actor of actors){
        actor.attackAt=-100;
        for(const member of actor.members||[]){
          if(camera.reduced||member.healing||member.melee&&!['guard','rush'].includes(actor.role))
            member.attackAt=-100;
        }
      }
    }
    // Freeze a complete frame now. A parent may advance or even replace
    // the scene before the next Unity update. No live references escape.
    const nativeClock=camera?.authored&&effects?.nativeClock;
    const clock=nativeClock?nativeClock(view.elapsed):view.elapsed;
    const signals=fieldSignals.filter(e=>(effects?.stamp(e.at)??e.at)>=view.elapsed-.36&&
      (!camera?.authored||['deploy','ultimate','fall','chip'].includes(e.kind)));
    // BattleEffects rejects signals older than .3 s in its own clock.
    // Project only fresh signals into that domain and keep their sequence
    // numbers, so a repeated frame cannot fire an ultimate twice.
    if(clock>view.elapsed&&view.phase==='action'){
      for(let i=0;i<signals.length;i++){
        const e=signals[i];
        if(!effects.offset(e.at))signals[i]={...e,at:nativeClock(e.at)};
      }
    }
    paint=JSON.stringify({fieldId,stage,boardSize:size,matchMode:mode,viewSide:side,paused:!!view.pause,
      camera:camera??null,captain:view.squadIds?.[side]?.[0]||'',round:view.round,goal:CFG.goal,
      winner:view.winner??-1,time,clock,left:Math.max(0,view.left||0),
      phase:view.phase,reason:view.endReason||'',houses:[home(0,time),home(1,time)],
      mines:cells(view.mines),obstacles:cells(list(view.obstacles)),workFaces:cells(list(view.mineFaces).flat()),
      actors,signals,hand:[],corps:[],canExchange:false});
    return true;
  }
  const field={BindField,Lobby,Snapshot:()=>paint,Tick(){},Order:()=>false,
    Preview:()=>'{"move":[],"attack":[],"path":[]}'};
  function RemoteTick(seconds){
    // Interpolate art only. Neither decision clocks nor combat advance here.
    if(finite(seconds)&&seconds>0&&state.phase==='action'&&state.winner==null&&!state.pause)
      frameRemainder=Math.min(.15,frameRemainder+seconds);
  }
  function RemoteOrder(json){
    const op=parseObject(json);
    if(!op||!canManageField()||state.winner!=null||op.round!=null&&op.round!==state.round||
       op.phase&&op.phase!==state.phase)return false;
    const plan=state.phase==='command';
    if(plan&&state.ready[0]&&op.type!=='ready')return false;
    const pass=(type,fields={})=>!!send({type,round:state.round,phase:state.phase,...fields});
    const {x=-1,y=-1}=op.target??op;
    const cell=inBounds(x,y)?{x,y}:null;
    const {id,index,role,action,key}=op;
    switch(op.type){
      case 'ready':{
        const cancel=op.cancel??false;
        return plan&&typeof cancel==='boolean'&&state.ready[0]===cancel&&pass('ready',{cancel});
      }
      case 'corps':
        if(!roleRuntime.includes(role)||!['buy','target','cap','tier','recall'].includes(action)||
           !plan&&state.phase!=='action')return false;
        return pass('corps',{role,action,index,on:op.on});
      case 'shuffle':return plan&&handEligible(0)&&pass('shuffle',{drawCount:state.handExchanges[0]});
      case 'deploy':{
        const p=x===-1&&y===-1?boardingCell(0):cell;
        return !!p&&state.hand.includes(id)&&deploymentCell(0,p)&&pass('deploy',{id,x:p.x,y:p.y});
      }
      case 'squad':return Number.isInteger(index)&&index>=-1&&index<=4&&Number.isInteger(op.serial)&&
        state.troops.some(t=>!t.side&&t.serial===op.serial&&t.hp>0)&&pass('squad',{index,serial:op.serial});
      case 'sail':return Number.isInteger(index)&&pass('sail',{index});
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
  return {field,BindRemote,Tick:RemoteTick,Order:RemoteOrder,Snapshot,Lobby,Preview};
}

export function attachRemote(source){
  function once(old,next){
    const i=source.indexOf(old);
    if(i<0||i!==source.lastIndexOf(old))throw Error('Unexpected Unity bridge: '+old.slice(0,52));
    source=source.slice(0,i)+next+source.slice(i+old.length);
  }
  if(source.includes('function sailDuringAction(')){
    once('function sail(side,site){', "function sail(side,site){\n  if(state.phase==='action')return sailDuringAction(side,site);");
  }
  once('return {Start,Tick,Order,Snapshot,Lobby,Preview};',remoteReader.toString()+
    '\nreturn {Start,Tick,Order,Snapshot,Lobby,Preview,remote:remoteReader()};');
  once('return JSON.stringify({stage:state.stageId,round:state.round,',
    "return JSON.stringify({captain:state.matchMode==='friend'?state.squadIds[0][0]:undefined,stage:state.stageId,round:state.round,");
  once('skills:elite?abilities(u):[]','skills:elite&&!state.fieldPresentation?abilities(u):[]');
  for(const name of ['atk','defense','mov','rng']){
    const stat="FieldAbilities.stat(u,'"+name+"')";
    once('Math.'+(name==='atk'||name==='defense'?'round':'floor')+'('+stat,
      'Math.'+(name==='atk'||name==='defense'?'round':'floor')+'((state.fieldPresentation?u.'+name+':'+stat+')');
  }
  once('let current=fresh();','let current=fresh(),local=current,nextFieldId=0;');
  once('    Start(configJson){',`    BindField(view,paintedAt,camera,effects){
      if(view==null){current=local;return true;}
      const field=current.BindField?current:fresh().remote.field;
      if(!field.BindField(view,paintedAt,camera,()=>++nextFieldId,effects))return false;
      current=field;return true;
    },
    BindRemote(view,act){
      if(view==null){current=local;return true;}
      const reader=current.BindRemote?current:fresh().remote;
      if(!reader.BindRemote(view,act))return false;
      current=reader;return true;
    },
    Start(configJson){
      if(current!==local)return current.Snapshot();`);
  once('      current=next;','      current=local=next;');
  return source;
}
