// Consume public, resolved events only. No plans, targets queued for later,
// hidden enemy traps, hand contents, storage writes or simulated outcomes.
globalThis.CoriumFeed=(()=>{
  const limit=240,liveRows=32,pageRows=64;
  let panel,list,latest,fold,roundTag,book,folded=false,following=true,queued=[],frameId=0;
  const side=n=>n?'적군':'아군';
  const n=value=>Math.max(1,Math.round(value));
  const title=u=>u?.name||(u?.id&&unitById(u.id)?.name)||'트루퍼';
  const closeToEnd=()=>list.scrollHeight-list.scrollTop-list.clientHeight<5;
  function follow(){
    following=true;latest.hidden=true;
    if(queued.length||list.childElementCount>liveRows)schedule();
    else list.scrollTop=list.scrollHeight;
  }
  function mount(){
    if(panel?.isConnected)return;
    panel=document.createElement('aside');
    panel.id='battleFeed';panel.setAttribute('aria-label','전투 로그');
    panel.innerHTML='<header><button type="button" data-feed-fold aria-controls="battleFeedRows" aria-expanded="true" aria-label="전투 로그 접기">전투 로그 <i>›</i></button><span data-feed-round role="img"></span><button type="button" data-feed-latest hidden>최신 ↓</button></header><div id="battleFeedRows" role="log" aria-live="off" aria-label="라운드별 전투 기록" tabindex="0"></div>';
    list=panel.lastElementChild;fold=panel.querySelector('[data-feed-fold]');latest=panel.querySelector('[data-feed-latest]');
    roundTag=panel.querySelector('[data-feed-round]');
    list.onscroll=()=>{
      if(!book||folded)return;
      if(closeToEnd()){
        if(!following)follow();
        return;
      }
      const firstRead=following;
      following=false;latest.hidden=false;
      // Keep the reader's landmark fixed when adding an older page above it.
      const end=book.history.length-list.childElementCount;
      if(end>0&&(firstRead||list.scrollTop<list.clientHeight*2)){
        const y=list.scrollTop,height=list.scrollHeight;
        list.prepend(rows(book.history.slice(Math.max(0,end-pageRows),end)));
        list.scrollTop=y+list.scrollHeight-height;
      }
    };
    latest.onclick=follow;
    fold.onclick=()=>{
      folded=!folded;panel.classList.toggle('folded',folded);
      fold.setAttribute('aria-expanded',String(!folded));
      fold.setAttribute('aria-label',folded?'전투 로그 펼치기':'전투 로그 접기');
      if(!folded&&following)follow();
    };
    document.getElementById('app').append(panel);
  }
  function reset(){
    if(frameId)cancelAnimationFrame(frameId);
    book=null;queued=[];frameId=0;following=true;
    if(panel){panel.hidden=true;list.replaceChildren();latest.hidden=true}
  }
  function schedule(){
    if(following&&!folded&&!frameId)frameId=requestAnimationFrame(flush);
  }
  function rows(entries){
    const fragment=document.createDocumentFragment();
    for(const [kind,team,text] of entries){
      const row=document.createElement(kind==='round'?'h4':'div');
      row.className=kind;
      if(team===0||team===1){
        row.dataset.team=String(team);
        row.setAttribute('aria-label',side(team)+' · '+text);
      }
      row.textContent=text;
      fragment.append(row);
    }
    return fragment;
  }
  function flush(){
    frameId=0;
    if(!book||!following||folded)return;
    // Keep the whole history as data. Laying out older, offscreen rows on
    // every hit is costly, especially with the mobile command dock open.
    const history=book.history;
    history.push(...queued);
    if(history.length>limit)history.splice(0,history.length-limit);
    if(queued.length>=liveRows||list.childElementCount>liveRows){
      list.replaceChildren(rows(history.slice(-liveRows)));
    }else{
      while(list.childElementCount+queued.length>liveRows)list.firstElementChild.remove();
      list.append(rows(queued));
    }
    queued=[];
    list.scrollTop=list.scrollHeight;
  }
  function add(kind,team,text){
    if(queued.length>=limit)queued.shift();
    queued.push([kind,team,text]);schedule();
  }
  function once(key,at){
    if(at==null||book.seen.get(key)===at)return false;
    book.seen.set(key,at);
    if(book.seen.size>768){
      for(const [k,t] of book.seen)if(book.time-t>3)book.seen.delete(k);
      while(book.seen.size>768)book.seen.delete(book.seen.keys().next().value);
    }
    return true;
  }
  function observe(s){
    if(typeof document==='undefined'||globalThis.CORIUM_SKILL_PREVIEW)return;
    if(!s?.deposits||!s.captains||!['campaign','arena','friend','duel'].includes(s.matchMode)){
      if(book)reset();return;
    }
    if(s.settlingCommand)return;
    const remote=s.matchMode==='friend'||s.matchMode==='duel';
    const identity=remote?(typeof FriendLink!=='undefined'?FriendLink.room()?.code:null)||s.matchMode:s;
    if(!book||book.identity!==identity||s.round<book.round||s.elapsed+.001<book.time){
      reset();mount();panel.hidden=false;
      book={identity,round:0,time:0,seen:new Map(),deposits:s.deposits.slice(),units:new Map(),history:[],hull:[]};
    }
    book.time=s.elapsed;
    if(s.round!==book.round){
      book.round=s.round;
      roundTag.textContent='R'+String(s.round).padStart(2,'0');
      roundTag.setAttribute('aria-label','현재 '+s.round+' 라운드');
      add('round',null,s.round+' 라운드');
    }
    // Deployment serials survive a remote snapshot replacing every object.
    for(const u of s.captains){
      if(!u.id||u.deployment==null)continue;
      if(!book.units.has(u.deployment)){
        book.units.set(u.deployment,{name:title(u),side:u.side});
        if(u.live)add('launch',u.side,title(u)+' 출격');
      }
    }
    for(const cue of s.environment?.cues||[]){
      const message={fall:'낙석 발생',break:'바위 파괴',pulse:'핵 맥동',bloom:'광맥 활성화'}[cue.type];
      if(message&&once('land/'+cue.type+'/'+cue.x+'/'+cue.y,cue.at))add('land',null,message);
    }
    for(const cue of s.skillCues||[]){
      const secret=cue.id==='FA05'||cue.id==='SB02'||cue.effect==='snare'||cue.effect==='trap';
      if(cue.phase!==(secret&&cue.side?'impact':'release'))continue;
      const u=book.units.get(cue.caster);
      if(!u||!once('skill/'+cue.caster+'/'+cue.id+'/'+cue.phase+'/'+cue.at,cue.at))continue;
      const name=SeasonActives.entries.get(cue.id)?.rule.name;
      if(name)add('skill',cue.side,u.name+' · '+name);
    }
    for(const cue of s.ultimateCues||[]){
      const u=book.units.get(cue.caster),name=CaptainOrders.specials[cue.faction]?.name;
      if(u&&name&&once('special/'+cue.caster,cue.at))add('skill',cue.side,u.name+' · '+name);
    }
    for(const [target,receipt] of s.damageCues||[]){
      const who=target.id?'e'+target.deployment:'t'+target.side+'/'+target.serial;
      for(const [kind,hit] of Object.entries(receipt.contacts||{})){
        const source=book.units.get(hit.serial);
        if(!source||!(hit.loss>0)||!once('hit/'+hit.serial+'/'+who+'/'+kind,receipt.at))continue;
        const result={predicted:' 적중',graze:' 스침',intercept:' 경계'}[kind]||'';
        add('hit',source.side,source.name+' → '+title(target)+result+' −'+n(hit.loss));
      }
      if(!target.id&&target.hp<=0&&once('loss/'+who,target.removedAt))add('loss',target.side,side(target.side)+' 트루퍼 전사');
    }
    // Removed deployments remain in the simulation for the entire battle.
    // Their lifetime must outlast the short-lived contact deduplication map.
    for(const u of s.captains){
      const record=book.units.get(u.deployment);
      if(!record||record.departed)continue;
      if(u.evadedAt!=null&&record.evadedAt!==u.evadedAt){
        record.evadedAt=u.evadedAt;add('avoid',u.side,record.name+' 회피');
      }
      const killed=u.curhp<=0;
      if(!u.live&&(killed?u.removedAt:u.boardAt)!=null){
        record.departed=true;
        add(killed?'loss':'launch',u.side,record.name+(killed?' 전사':' 철수'));
      }
    }
    for(let i=0;i<2;i++){
      const delta=s.deposits[i]-book.deposits[i];book.deposits[i]=s.deposits[i];
      if(delta>0)add('cargo',i,side(i)+' 입고 +'+n(delta));
      const hull=s.hullHits?.[i];
      if(hull?.amount>0&&hull.at!=null&&book.hull[i]!==hull.serial){
        book.hull[i]=hull.serial;
        add('loss',i,side(i)+' 캐리어 −'+n(hull.amount));
      }
    }
  }
  return Object.freeze({observe,reset});
})();
