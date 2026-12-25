;
// Online play borrows the existing camera, command dock, touch interactions
// and field renderer. Only a projected room snapshot can advance this match.
globalThis.FriendField=(()=>{
  let scene=null,previous=null,received=0,offset=0,ended=false,panel=null;
  let present=null;
  const active=()=>!!scene&&state===scene;
  function send(op){
    if(!active()||ended||!canManageField()||scene.winner!==null)return false;
    if(scene.phase==='command'&&scene.ready[0]&&op.type!=='ready'){
      rejectAction('준비를 취소한 뒤 명령을 내리세요');
      return false;
    }
    return FriendLink.act(op);
  }
  function order(u,type,extra){
    return !!u?.live&&!u.side&&state.captains.includes(u)&&send({type,id:u.id,deployment:u.deployment,...extra});
  }
  function target(t){
    const cell=tilePosition(t);
    if(t.side!==0&&t.side!==1)return cell;
    const side=t.side^FriendLink.room().seat;
    return t.id?{...cell,side,id:t.id}:{...cell,side,serial:t.serial};
  }
  function skill(u,t,id,retarget=false){
    // Send only the intent. The authoritative board may already have changed.
    if(FieldAbilities.isAutomatic(id))return !retarget&&scene?.phase==='action'&&FieldAbilities.status(u,id).name==='READY'&&
      order(u,'skill',{skill:id});
    const spec=FieldAbilities.skillFor(u,id);
    const at=spec.target==='tile'||spec.target==='area'?tilePosition(t):target(t);
    return order(u,'skill',{skill:id,target:at,retarget});
  }
  function sail(site){
    const cancel=state.events.some(e=>e.side===0&&e.type==='carrier'&&e.site===site);
    if(send(cancel?{type:'cancel',key:'sail'}:{type:'sail',index:site}))hidePanels();
  }
  // Interpolate the art alone between packets. Bound extrapolation so a
  // broken connection cannot play a hypothetical sequence of future ticks.
  function interpolate(now){
    if(active()&&now-received>350&&shots.length)shots=[];
    return active()&&!ended?Math.min(.15,offset+Math.max(0,now-received)/1000):0;
  }

  // Keep GLB actors, held gestures and selected units stable while replacing
  // authoritative data. Resolve aliases before copying, including Map keys.
  function reconcile(next){
    const bindings=new Map([[next,scene]]),seen=new Set();
    function keep(fresh,old){
      if(fresh&&old)bindings.set(fresh,old);
    }
    function rows(key,identity){
      if(!scene[key]?.length||!next[key]?.length)return;
      const old=new Map(scene[key].map(row=>[identity(row),row]));
      for(const fresh of next[key]){
        const row=old.get(identity(fresh));if(!row)continue;
        old.delete(identity(fresh));keep(fresh,row);
        if(key==='captains'||key==='troops'){
          globalThis.CoriumVitals?.remote(scene,next,row,fresh);
          if(fresh.route?.length&&fresh.route.length===row.route?.length&&
            fresh.route.every((p,i)=>!dist(p,row.route[i])))fresh.route.forEach((p,i)=>keep(p,row.route[i]));
          for(const name of ['strike','impact','windup']){
            const a=fresh[name],b=row[name];
            if(a?.at!=null&&a.at===b?.at)keep(a,b);
          }
          for(const [name,fx] of Object.entries(fresh.activeEffects||{})){
            const prev=row.activeEffects?.[name];
            if(prev&&fx&&fx.id===prev.id&&fx.until===prev.until&&fx.expiresRound===prev.expiresRound)keep(fx,prev);
          }
        }
      }
    }
    rows('captains',u=>u.deployment);
    rows('troops',u=>u.side+'/'+u.serial);
    // A removed trooper still appears as a damage receipt key for one impact.
    for(const [u,hit] of next.damageCues||[]){
      if(!u.id&&u.hp<=0&&!bindings.has(u)&&hit.at>scene.elapsed)
        globalThis.CoriumVitals?.add(scene,u,-((hit.amount||0)+(hit.sacrifice||0)),hit.at);
    }
    rows('fallen',u=>[u.side,u.id,u.serial,u.x,u.y,u.at].join('/'));
    for(const name of ['zones','skillCues','passiveCues','ultimateCues','deliveryCues']){
      rows(name,q=>[q.effect,q.id,q.phase,q.side,q.caster,q.x,q.y,q.at??q.createdAt,q.until,q.source?.deployment].join('/'));
    }
    keep(next.environment,scene.environment);
    for(const side of [0,1])keep(next.mineSelection[side],scene.mineSelection[side]);
    function visit(src){
      if(!src||typeof src!=='object')return src;
      const dest=bindings.get(src)??src;
      if(seen.has(src))return dest;
      seen.add(src);
      if(src instanceof Map){
        const pairs=[...src];dest.clear();
        for(const [a,b] of pairs)dest.set(visit(a),visit(b));
      }else if(src instanceof Set){
        const members=[...src];dest.clear();
        for(const v of members)dest.add(visit(v));
      }else{
        if(src!==dest){
          if(Array.isArray(src))dest.length=src.length;
          else for(const k of Object.keys(dest))if(!Object.hasOwn(src,k))delete dest[k];
        }
        for(const [k,v] of Object.entries(src)){
          if(k!=='__proto__')dest[k]=visit(v);
        }
      }
      return dest;
    }
    visit(next);
  }
  const orders=u=>[...(u?.commands||[]),!!u?.ultimatePlan,u?.isSquadCaptain,u?.live].join('|');
  const leg=s=>s.events.find(e=>e.type==='carrier'&&!e.side)?.site;
  const series=r=>r?.bestOf===3?r.score[r.seat]+' : '+r.score[1-r.seat]:'';
  function connection(late){
    if(late&&active()&&!ended)$('fieldName').textContent='친선전 · 연결 지연';
    // Each accepted snapshot restores the normal header through labels().
  }
  function labels(){
    $('fieldName').textContent=(series(FriendLink.room())||'친선전')+' · '+(scene.phase==='command'?
      (scene.ready[1]?'상대 준비 완료':'상대 준비 중'):sectorFor(scene.stageId).name);
    $('pauseBtn').textContent='실시간 진행 중';
    $('pauseBtn').disabled=true;
    $('lobbyBtn').textContent='기권하기';
  }
  function receive(next,resuming=false){
    if(next?.matchMode!=='friend'||ended)return;
    const now=performance.now();
    if(!active()){
      previous={name:$('fieldName').textContent,lobby:$('lobbyBtn').textContent,pause:$('pauseBtn').textContent,
        disabled:$('pauseBtn').disabled};
      BattleCinema.finish();
      scene=state=next;
      closeToken();hidePanels();resetBattleCamera();
      present=friendEffects();
      frameRemainder=0;lastSlots='';particles=[];shots=present(scene,true);
      received=now;offset=0;
      $('main').classList.add('hide');
      $('battleTools').hidden=true;$('tacticsMenu').setAttribute('aria-expanded','false');
      globalThis.CoriumThree?.prefetchElites?.([...next.squadIds[0],...next.captains.map(u=>u.id)]);
      updateHUD();labels();FieldMusic.update();
      return;
    }
    if(next.elapsed<scene.elapsed)return;
    const silent=resuming||now-received>500||document.hidden;
    const phase=next.phase!==scene.phase||next.round!==scene.round;
    const ready=scene.ready[0]!==next.ready[0],hand=scene.hand.join()!==next.hand.join()||
      scene.handExchanges?.[0]!==next.handExchanges?.[0];
    const oldOrders=orders(selection),selectedMode=selection?.mode,skillId=selection?.targetSkillId;
    const routes=scene.mineSelection[0].join(),sailTo=leg(scene);
    const deployed=next.captains.find(u=>!u.side&&u.live&&!scene.captains.some(v=>v.deployment===u.deployment));
    if(next.elapsed!==scene.elapsed||phase){
      offset=phase?0:Math.max(0,scene.elapsed+interpolate(now)-next.elapsed);
      received=now;
    }
    reconcile(next);
    shots=present(scene,silent);
    if(selection?.live&&!phase&&!ready){
      selection.mode=selectedMode;selection.targetSkillId=skillId;
    }
    if(selection&&!selection.live||deployed&&drawer)hidePanels();
    else if(phase||ready)phasePanels();
    else if(selection&&popup==='captain'&&oldOrders!==orders(selection))renderCaptain();
    else if(drawer&&hand)renderDrawer();
    else if(popup==='carrier'&&routes!==scene.mineSelection[0].join())renderCarrier();
    if(deployed)toast(deployed.name+' 출격');
    else if(!phase&&sailTo!==leg(scene))toast(leg(scene)==null?'이동 예약 취소':'부두 '+'ABCD'[leg(scene)]+' 이동 예약');
    updateHUD();labels();
  }

  // Keep surrender separate from the campaign's exit-and-save path. Neither
  // a disconnect nor a surrender ever settles a campaign award locally.
  function closePanel(){
    if(panel){panel.close();panel.remove();panel=null}
  }
  function sheet(label,headline,note,buttons){
    closePanel();
    const dialog=panel=document.createElement('dialog');
    dialog.id='friendBattleSheet';
    dialog.setAttribute('aria-labelledby','friendHeadline');
    dialog.innerHTML='<style>'+
      '#friendBattleSheet{box-sizing:border-box;width:min(376px,92vw);max-height:94dvh;margin:auto;padding:clamp(14px,5vh,24px);border:1px solid #a1efeb61;border-radius:10px;background:linear-gradient(115deg,#11303cf2,#061824ed);color:#eef7ff;box-shadow:0 14px 40px #0009,inset 0 1px #dcffff40;text-align:left}'+
      '#friendBattleSheet::backdrop{background:#03121fb3}'+
      '#friendBattleSheet small{display:block;font-weight:700;color:#8be4e2;font-size:12px}'+
      '#friendBattleSheet h2{margin:6px 0;font-size:23px;line-height:1.3;color:#fff}'+
      '#friendBattleSheet p{margin:6px 0 12px;font-size:14px;line-height:1.45;white-space:pre-line;color:#cee0ec}'+
      '#friendBattleSheet .flVote:not(:empty){margin:0 0 12px;color:#8be4e2;font-size:13px;font-weight:700}'+
      '#friendBattleSheet footer{display:flex;gap:8px}'+
      '#friendBattleSheet button{flex:1;min-height:42px;border-radius:6px;background:#d4f47c;color:#122329;border:1px solid #d4f47c;font-size:15px;font-weight:800}'+
      '#friendBattleSheet button.secondary{background:#1637478c;color:#cef3f6;border-color:#a1efeb61}'+
      '#friendBattleSheet button.danger{background:transparent;border-color:#d28476;color:#ffb7a8}'+
      '</style><small></small><h2 id="friendHeadline"></h2><p></p><div class="flVote" role="status"></div><footer></footer>';
    dialog.querySelector('small').textContent=label;
    dialog.querySelector('h2').textContent=headline;
    dialog.querySelector('p').textContent=note;
    for(const [text,action,danger] of buttons){
      const button=document.createElement('button');button.type='button';button.textContent=text;
      if(danger)button.className='danger';
      button.onclick=async()=>{
        if(button.disabled)return;
        button.disabled=true;
        try{await action()}
        catch{if(dialog===panel)dialog.querySelector('.flVote').textContent='연결 확인 후 재시도'}
        finally{button.disabled=false}
      };
      dialog.querySelector('footer').append(button);
    }
    dialog.addEventListener('cancel',event=>{event.preventDefault();if(!ended)closePanel()});
    document.body.append(dialog);dialog.showModal();
  }
  function surrender(){
    if(!active()||ended)return;
    $('battleTools').hidden=true;$('tacticsMenu').setAttribute('aria-expanded','false');
    sheet('친선전 · '+scene.round+'라운드','기권할까요?',
      '기권 시 패배 · 전투 진행 중',[
        ['계속 전투',closePanel],
        ['기권하기',async()=>{await FriendLink.surrender();if(!ended)closePanel()},true]
      ]);
  }
  function updateResult(){
    if(!ended||!panel)return;
    const button=panel.querySelector('[data-rematch]');
    if(!button)return;
    const r=FriendLink.room(),mine=r?.votes?.[r.seat],other=r?.votes?.[1-r.seat];
    const action=r?.bestOf!==3?'재대결':r.score.includes(2)?'새 시리즈':'다음 경기';
    const waiting=FriendLink.waiting();
    panel.querySelector('.flVote').textContent=!r?.votes?'재대결 종료':waiting?'재연결 중':
      mine?'상대 수락 대기 중':other?'상대가 요청했어요':'같은 편성 · 양쪽 수락 시 시작';
    if(!r?.votes){button.remove();return}
    button.disabled=waiting;
    button.textContent=mine?'요청 취소':other?action+' 수락':action;
  }
  function outcome(winner,reason,endReason){
    if(reason!=='battle')return ({surrender:'기권으로 종료',forfeit:'기권으로 종료',disconnect:'연결 종료',
      timeout:'시간 초과',expired:'초대 만료',void:'경기 취소'})[reason];
    return ({
      'carrier-destroyed':winner===0?'적 캐리어 격침':'아군 캐리어 격침',
      'both-carriers-lost':'캐리어 동시 격침',
      'ore-goal':winner===0?'코리움 목표 달성':'상대 코리움 목표 달성',
      'simultaneous-equal-goal':'목표 동시 달성 · 동점',
      'round-score':'라운드 종료 · 코리움 판정',
      'round-score-tie':'라운드 종료 · 동점'
    })[endReason];
  }
  function result({winner,reason,endReason,corium}){
    if(ended)return;
    ended=true;
    if(active())shots=[];
    if(active()){hidePanels();closeToken();$('battleTools').hidden=true}
    const title=winner===0?'승리':winner===1?'패배':winner===2?'무승부':'경기 무효';
    const details=outcome(winner,reason,endReason??scene?.endReason);
    const totals=corium??scene?.corium;
    const score=totals&&winner!=null?'코리움  '+totals.map(v=>Math.floor(v).toLocaleString('ko-KR')).join('  /  '):'';
    const r=FriendLink.room(),tally=series(r);
    if(active()&&tally)$('fieldName').textContent='친선전 · '+tally;
    const note=[details,tally&&'나  '+tally+'  상대',score,'랭킹·보상 제외'].filter(Boolean).join('\n');
    const buttons=[['친선전 로비',()=>FriendLink.leave()]];
    if(r?.votes)buttons.push(['재대결',()=>FriendLink.rematch(!FriendLink.room()?.votes?.[r.seat])]);
    const label=tally?'친선전 · 3판 2선승':'친선전'+(scene?' · '+scene.round+'라운드':'');
    sheet(label,(tally&&r.score.includes(2)?'시리즈 ':'')+title,note,buttons);
    if(r?.votes){
      panel.querySelector('footer button').classList.add('secondary');
      panel.querySelector('footer button:last-child').dataset.rematch='';
      updateResult();
    }
  }
  function reset(){
    closePanel();
    if(active()){
      closeToken();hidePanels();state=null;selection=null;particles=[];shots=[];frameRemainder=0;
      $('fieldName').textContent=previous.name;$('lobbyBtn').textContent=previous.lobby;
      $('pauseBtn').textContent=previous.pause;$('pauseBtn').disabled=previous.disabled;
      $('toast').classList.remove('show');FieldMusic.update();
    }
    scene=previous=present=null;ended=false;offset=received=0;
  }
  document.addEventListener('click',event=>{
    if(!active())return;
    const button=event.target.closest?.('#readyBtn,#pauseBtn,#lobbyBtn');
    if(!button)return;
    event.preventDefault();event.stopImmediatePropagation();
    if(button.id==='readyBtn'&&canToggleReady())send({type:'ready'});
    if(button.id==='lobbyBtn')surrender();
  },true);
  return {receive,result,updateResult,reset,connection,active,send,order,skill,target,sail,interpolate,surrender};
})();
