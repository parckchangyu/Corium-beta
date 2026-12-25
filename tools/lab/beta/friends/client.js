;
// One room per active profile in this tab. Only resume capabilities are
// stored. Account access is requested just before authenticated operations.
globalThis.FriendLink=(()=>{
  const endpoint=__FRIEND_ENDPOINT__;
  const local=['127.0.0.1','localhost'].includes(location.hostname)&&!location.search.includes('portal');
  const key=name=>'corium:friends:v1:'+name;
  const allowed=()=>!!(endpoint&&activeProfile&&profileData&&typeof WebSocket==='function'&&
    !(typeof inAcademy==='function'&&inAcademy())&&
    (local||endpoint.startsWith('wss:')&&activeProfile.startsWith(':beta:')&&globalThis.CoriumFriendReady?.()));
  const saved=profile=>{
    try{
      const item=JSON.parse(sessionStorage.getItem(key(profile)));
      if(item&&typeof item.code==='string'&&typeof item.token==='string'&&item.token)return item;
    }catch{}
    return null;
  };
  function store(value){
    if(!owner)return;
    try{
      if(value)sessionStorage.setItem(key(owner),JSON.stringify(value));
      else sessionStorage.removeItem(key(owner));
    }catch{/* Current-tab play still works when storage is disabled. */}
  }
  const guestID=local?'local-'+crypto.randomUUID():null;
  let owner=null,room=null,invite='',resume=null,ws=null,connect=null,retry=null;
  let sequence=0,counter=0,attempts=0,waiting=false,finished=false,leaving=false;
  let resuming=false,restoring=null;
  let latest=null,openedHash='',initialized=false,warming=null;
  // Keep packet age separate from the interpolation clock. Two accepted
  // orders can produce snapshots at the exact same simulation tick.
  let seenAt=0,elapsed=0,watchAt=0;
  const delayed=()=>!!latest&&!finished&&!leaving&&
    (waiting||resuming||performance.now()-seenAt>=1250);
  function watch(){
    if(!latest||finished||leaving||!FriendField.active())return;
    if(document.hidden){watchAt=0;return}
    const late=delayed();
    FriendField.connection?.(late);
    // Open sockets can go silent after a mobile network change. Reuse the
    // seat handshake, without submitting any unacknowledged operations.
    // A throttled timer alone is not evidence of a stalled link. Require
    // consecutive foreground polls, allowing queued snapshots to run first.
    const now=performance.now(),previous=watchAt;
    watchAt=late?now:0;
    if(late&&!waiting&&resume&&ws?.readyState===WebSocket.OPEN&&
       now-seenAt>=8000&&previous>0&&now-previous>=350&&now-previous<=2100){
      watchAt=0;
      ws.close();
    }
  }
  const pending=new Map();
  function problem(message){
    if(FriendField.active())toast(message,'error');
    else CoriumLobby.error(message);
  }
  function refresh(){
    CoriumLobby.refresh();
    const button=$('friends');
    if(button)button.hidden=!allowed();
  }
  function settle(req,err,value){
    const op=pending.get(req);
    if(!op)return;
    pending.delete(req);clearTimeout(op.timer);
    if(err)op.reject(Error(err));else op.resolve(value);
  }
  const quitPending=()=>{for(const req of pending.keys())settle(req,'연결 끊김')};
  function lobby(){
    if(!allowed()||state&&state.winner===null&&state.matchMode!=='friend')return;
    showMenu('stages');
    Expedition.friendsScreen();
  }
  function dismissInvite(){
    invite='';
    if(location.hash===openedHash&&openedHash.startsWith('#friend=')){
      history.replaceState(history.state,'',location.pathname+location.search);
      openedHash='';
    }
  }
  function clear(remove){
    cancelStart();
    clearTimeout(retry);retry=null;
    const old=ws;ws=connect=null;
    old?.close();quitPending();
    if(remove){
      store(null);
      if(location.hash.startsWith('#friend='))history.replaceState(history.state,'',location.pathname+location.search);
    }
    FriendField.reset();globalThis.CoriumFeed?.reset?.();
    latest=resume=room=null;invite='';waiting=leaving=finished=resuming=false;
    attempts=sequence=0;restoring=null;watchAt=0;
    refresh();
  }
  function schedule(){
    if(retry||leaving||!resume||!allowed()||owner!==activeProfile)return;
    const delay=Math.min(4000,500*2**Math.min(3,attempts++));
    retry=setTimeout(()=>{retry=null;restore()},delay);
  }
  function receive(msg){
    if(msg.type==='error'){
      const text=typeof msg.message==='string'?msg.message:'요청 실패';
      const request=pending.get(msg.req);
      if(request?.type==='resume'){
        waiting=false;
        resume=null;store(null);
        if(finished&&room){
          room={...room,votes:null};FriendField.updateResult();
        }else if(FriendField.active()){
          finished=true;
          FriendField.result({winner:null,reason:'expired'});
        }else{room=null;dismissInvite();refresh()}
      }
      problem(text);settle(msg.req,text);return;
    }
    if(msg.type==='room'){
      const r=msg.room;
      if(!r||typeof r.code!=='string'||!Array.isArray(r.ready)||!Array.isArray(r.occupied))return;
      if(room&&room.code===r.code&&room.match!==r.match&&(finished||latest)){
        FriendField.reset();globalThis.CoriumFeed?.reset?.();
        latest=null;finished=false;
      }
      room=r;invite=r.code;
      if(typeof msg.token==='string'&&msg.token&&r.seat!=null){
        resume={code:r.code,token:msg.token};store(resume);
      }
      if(Number.isSafeInteger(msg.seq))sequence=Math.max(sequence,msg.seq);
      if(waiting&&attempts&&FriendField.active())toast('재연결 완료');
      attempts=0;waiting=false;
      if(finished){
        if(!r.votes){store(null);resume=null}
        FriendField.updateResult();
      }
      refresh();
    }else if(msg.type==='state'){
      if(!room||room.seat==null||finished||leaving||msg.match!=null&&msg.match!==room.match)return;
      if(state&&state.winner===null&&state.matchMode!=='friend')return;
      const next=FriendCodec.decode(msg.data);
      if(next?.matchMode!=='friend'||!Number.isInteger(next.round)||
        !['command','action','ended'].includes(next.phase)||!Number.isFinite(next.elapsed))return;
      if(latest&&(next.elapsed<elapsed||next.round<latest.round||
        next.round===latest.round&&latest.phase==='action'&&next.phase==='command'))return;
      if(!latest)globalThis.CoriumFeed?.reset?.();
      seenAt=performance.now();watchAt=0;elapsed=next.elapsed;
      latest={phase:next.phase,round:next.round};
      if(room.status!=='playing'){room={...room,status:'playing'};refresh()}
      const silent=resuming;
      resuming=false;
      FriendField.receive(next,silent);
      globalThis.CoriumFeed?.observe?.(state);
    }else if(msg.type==='result'){
      if(leaving||finished||!room||msg.match!=null&&msg.match!==room.match)return;
      finished=true;
      clearTimeout(retry);retry=null;
      if(!room.votes){store(null);resume=null}
      room={...room,status:'finished'};refresh();
      if(room.seat!=null)FriendField.result(msg);
      else problem('종료된 친선전입니다.');
    }else if(msg.type!=='ok')return;
    settle(msg.req,null,msg);
  }
  function open(){
    if(!allowed()||owner!==activeProfile)return Promise.reject(Error('로그인이 필요합니다.'));
    if(ws?.readyState===WebSocket.OPEN)return Promise.resolve(ws);
    if(connect)return connect;
    const socket=ws=new WebSocket(endpoint);
    connect=new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>socket.close(),15000);
      socket.onopen=()=>{
        clearTimeout(timer);
        if(ws!==socket||owner!==activeProfile){socket.close();reject(Error('계정 변경'));return}
        connect=null;resolve(socket);
      };
      socket.onmessage=event=>{
        if(ws!==socket||owner!==activeProfile||!allowed())return;
        let message;
        try{message=JSON.parse(event.data)}catch{return}
        if(message&&typeof message==='object')receive(message);
      };
      socket.onclose=event=>{
        clearTimeout(timer);reject(Error('연결 종료'));
        if(ws!==socket)return;
        ws=connect=null;quitPending();
        if(leaving||owner!==activeProfile||warming||finished&&!resume)return;
        // A second tab explicitly resumed this seat. Do not fight the new
        // connection by repeatedly reclaiming the same player.
        if(event?.code===4001){
          clear(true);lobby();problem('다른 창에서 접속 중');return;
        }
        if(resume){
          waiting=true;
          if(finished)FriendField.updateResult();
          refresh();
          if(FriendField.active())toast('재연결 중','error');
          schedule();
        }else if(room||invite)problem('친선전 연결을 확인해 주세요.');
      };
    });
    return connect;
  }
  function cancelStart(){
    const job=warming;
    if(!job)return;
    warming=null;
    job.wake?.();
    const old=ws;ws=connect=null;old?.close();
    if(job.type==='preview')dismissInvite();
    refresh();
  }
  // A free host may sleep. Retry only the opening handshake, never the
  // request itself. Once sent, a lost acknowledgement is ambiguous.
  async function handshake(job){
    const deadline=Date.now()+75000;
    for(;;){
      try{return await open()}
      catch(err){
        if(job!==warming||owner!==activeProfile||!allowed()||Date.now()>=deadline||job.attempt>=12)throw err;
        const delay=Math.min(8000,1000*2**job.attempt++);
        refresh();
        await new Promise(resolve=>{
          const timer=setTimeout(resolve,delay);
          job.wake=()=>{clearTimeout(timer);resolve()};
        });
        job.wake=null;
        if(job!==warming)throw Error('연결 취소');
      }
    }
  }
  // Never replay an input after reconnect. The room responds to resume with
  // a fresh projection and its last accepted command sequence.
  function transmit(socket,type,data){
    return new Promise((resolve,reject)=>{
      if(ws!==socket||socket.readyState!==WebSocket.OPEN||owner!==activeProfile){
        reject(Error('연결 종료'));return;
      }
      const req=++counter;
      const timer=setTimeout(()=>{
        settle(req,'응답 시간 초과');
        if(ws===socket&&type!=='leave')socket.close();
      },12000);
      pending.set(req,{resolve,reject,timer,type});
      try{socket.send(JSON.stringify({type,req,...data}))}
      catch{settle(req,'연결 종료')}
    });
  }
  async function request(type,data={}){
    if(!allowed())throw Error('로그인이 필요합니다.');
    if(!owner)owner=activeProfile;
    if(owner!==activeProfile)throw Error('계정을 확인해 주세요.');
    if(warming||waiting&&type!=='resume')throw Error('연결 중');
    const identity=owner,first=['create','join','preview'].includes(type);
    const job=first?{type,attempt:1}:null;
    if(job){warming=job;refresh()}
    try{
      if(type==='create'||type==='join'){
        const access=local?guestID:await globalThis.CoriumFriendAccess();
        if(job!==warming||owner!==identity||!allowed())throw Error('연결 취소');
        data={...data,access};
      }
      const socket=await (job?handshake(job):open());
      if(job&&job!==warming||identity!==owner||identity!==activeProfile||!allowed())throw Error('연결 취소');
      return transmit(socket,type,data);
    }finally{
      if(job&&warming===job){warming=null;refresh()}
    }
  }
  async function restore(){
    if(!resume||leaving||owner!==activeProfile)return;
    resuming=true;
    waiting=true;
    refresh();
    if(restoring)return;
    const seat=resume;
    restoring=seat;
    try{await request('resume',seat)}
    catch{if(resume===seat)schedule()}
    finally{if(restoring===seat)restoring=null}
  }
  function act(op){
    if(!latest||finished||leaving||!allowed()||waiting||resuming||ws?.readyState!==WebSocket.OPEN){
      problem('재연결 대기 중');return false;
    }
    if(delayed()||latest.phase==='ended'){
      problem('전장 동기화 중');return false;
    }
    transmit(ws,'act',{match:room.match,op:{...op,...latest},seq:++sequence}).catch(()=>{});
    return true;
  }
  async function leave(){
    if(leaving)return;
    if(FriendField.active()&&!finished){FriendField.surrender();return}
    leaving=true;
    try{
      if(ws?.readyState===WebSocket.OPEN&&room?.seat!=null)await transmit(ws,'leave',{});
    }catch{/* An expired room can always be dismissed. */}
    clear(true);lobby();
  }
  function visit(){
    if(owner&&owner!==activeProfile){
      clear(false);owner=null;openedHash='';initialized=false;
    }
    if(!allowed()){
      if($('friends'))$('friends').hidden=true;
      return;
    }
    if(!owner)owner=activeProfile;
    if($('friends')?.hidden)$('friends').hidden=false;
    if(document.getElementById('coriumBoot')||document.querySelector('dialog[open]')||
       state&&state.winner===null||FriendField.active()||leaving)return;
    if(!initialized){
      initialized=true;resume=saved(owner);
      if(resume){
        invite=resume.code;openedHash=location.hash;
        lobby();restore();return;
      }
    }
    const hash=location.hash;
    if(!hash.startsWith('#friend=')||hash===openedHash||resume)return;
    if(ws||warming)clear(false);
    openedHash=hash;
    let code;
    try{code=decodeURIComponent(hash.slice(8)).trim()}catch{code=''}
    if(!/^[a-zA-Z0-9_-]{3,80}$/.test(code)){
      dismissInvite();lobby();problem('초대 링크를 확인해 주세요.');return;
    }
    const profile=owner;
    invite=code;lobby();
    request('preview',{code}).catch(err=>{
      // Expired links and failed handshakes must return to code entry. An
      // earlier preview cannot clear a newer invite or a different profile.
      if(room||resume||owner!==profile||invite!==code||openedHash!==hash)return;
      dismissInvite();refresh();
      problem(['만료된 초대','입장 마감'].includes(err.message)?err.message:'초대 링크·연결 확인');
    });
  }
  // A ready player can be matched at any instant. Do not load a solo
  // campaign over a live room while the other seat is confirming its squad.
  document.addEventListener('click',event=>{
    if(!event.target.closest?.('#go')||room?.seat==null||!room.ready[room.seat])return;
    event.preventDefault();event.stopImmediatePropagation();
    toast('친선전 준비 취소 필요','error');
  },true);
  window.addEventListener('hashchange',visit);
  function foreground(){
    if(document.hidden||!resume||owner!==activeProfile||!allowed()||leaving||warming)return;
    if(!ws&&!restoring){
      clearTimeout(retry);retry=null;restore();
    }else if(ws?.readyState===WebSocket.OPEN)watch();
  }
  window.addEventListener('online',foreground);
  window.addEventListener('pageshow',foreground);
  document.addEventListener('visibilitychange',()=>{watchAt=0;foreground()});
  setInterval(()=>{visit();watch()},700);
  setTimeout(visit,0);
  return Object.freeze({
    available:allowed,room:()=>room,code:()=>invite,
    starting:()=>warming?.attempt||0,cancelStart,waiting:()=>waiting,
    create:({stage,rule,bestOf})=>request('create',{stage,rule,bestOf}),join:code=>request('join',{code}),
    rules:({stage,rule,bestOf})=>request('rules',{stage,rule,bestOf}),
    ready:player=>request('ready',{player,revision:room?.revision}),
    unready:()=>request('unready'),act,
    surrender:()=>waiting||ws?.readyState!==WebSocket.OPEN?
      Promise.reject(Error('연결 확인')):request('surrender',{match:room?.match}),
    rematch:accept=>!finished||waiting||!room?.votes||ws?.readyState!==WebSocket.OPEN?
      Promise.reject(Error('재대결 종료')):request('rematch',{match:room.match,accept}),leave
  });
})();
