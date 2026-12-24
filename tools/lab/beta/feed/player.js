// Consume public, resolved events only. No plans, targets queued for later,
// hidden enemy traps, hand contents, storage writes or simulated outcomes.
globalThis.CoriumFeed=(()=>{
  const limit=240,liveRows=32,pageRows=64;
  const channels=['all','combat','resource'];
  let panel,list,latest,fold,roundTag,tabs,book,channel='all',folded=false,following=true,queued=[],frameId=0;
  const side=n=>n?'적군':'아군';
  const n=value=>Math.max(1,Math.round(value));
  const title=u=>u?.name||(u?.id&&unitById(u.id)?.name)||'트루퍼';
  const closeToEnd=()=>list.scrollHeight-list.scrollTop-list.clientHeight<5;
  function showRound(value=book?.round){
    if(!value)return;
    const reading=value!==book.round;
    const text='R'+String(value).padStart(2,'0');
    if(roundTag.textContent!==text)roundTag.textContent=text;
    roundTag.toggleAttribute('data-history',reading);
    const label=(reading?value+' 라운드 기록 · ':'')+'현재 '+book.round+' 라운드';
    if(roundTag.getAttribute('aria-label')!==label)roundTag.setAttribute('aria-label',label);
  }
  function visibleRow(){
    // offsetParent is the fixed scrolling viewport (position:relative).
    let lo=0,hi=list.childElementCount;
    const y=list.scrollTop;
    while(lo<hi){
      const mid=(lo+hi)>>1,el=list.children[mid];
      if(el.offsetTop+el.offsetHeight<=y)lo=mid+1;
      else hi=mid;
    }
    return list.children[lo];
  }
  // Keep the first visible entry, not just a scroll offset. A busy channel
  // can lose entries from the top while another tab is open.
  function remember(){
    if(following||folded||!list.firstElementChild){book.anchors.delete(channel);return}
    const node=visibleRow();
    if(node)book.anchors.set(channel,{entry:node.record,dy:node.offsetTop-list.scrollTop});
  }
  function restore(){
    const anchor=book.anchors.get(channel),history=book.history[channel];
    if(!anchor){
      list.replaceChildren(rows(history.slice(-liveRows)));
      follow();
      return;
    }
    // If the 240-row window passed this landmark, start at the oldest
    // remaining entry rather than jumping silently to the live end.
    const index=history.indexOf(anchor.entry),base=Math.max(0,index-pageRows);
    list.replaceChildren(rows(history.slice(base)));
    const node=list.children[Math.max(0,index-base)];
    list.scrollTop=0;
    if(index>=0)list.scrollTop=node.offsetTop-anchor.dy;
    following=closeToEnd();latest.hidden=following;
    if(following)follow();else showRound(node.record[3]);
  }
  function follow(){
    following=true;latest.hidden=true;
    showRound();
    if(queued.length||list.childElementCount>liveRows)schedule();
    else list.scrollTop=list.scrollHeight;
  }
  function choose(next){
    if(!channels.includes(next)||channel===next)return;
    // The reader may be holding an older page. Commit incoming rows before
    // leaving it so a tab change never drops them or appends them twice.
    if(frameId)cancelAnimationFrame(frameId);
    frameId=0;
    if(book){remember();commit()}
    channel=next;
    for(const button of tabs.children){
      const active=button.dataset.feedTab===channel;
      button.setAttribute('aria-selected',String(active));button.tabIndex=active?0:-1;
    }
    list.parentNode.setAttribute('aria-labelledby','feed-'+channel);
    if(!book)return;
    restore();
  }
  function mount(){
    if(panel?.isConnected)return;
    panel=document.createElement('aside');
    panel.id='battleFeed';panel.setAttribute('aria-label','로그');
    panel.innerHTML=`<header><button type="button" data-feed-fold aria-controls="feedTabs feedBody" aria-expanded="true" aria-label="로그 접기">로그 <i>›</i></button><span data-feed-round role="img"></span><button type="button" data-feed-latest hidden>최신 ↓</button></header>
      <div id="feedTabs" role="tablist" aria-label="로그 분류">
        ${channels.map((key,i)=>`<button type="button" role="tab" id="feed-${key}" data-feed-tab="${key}" aria-controls="feedBody" aria-selected="${!i}" tabindex="${i?-1:0}">${['전체','전투','자원'][i]}</button>`).join('')}
      </div>
      <div id="feedBody" role="tabpanel" aria-labelledby="feed-all"><div id="battleFeedRows" role="log" aria-live="off" aria-label="라운드별 기록" tabindex="0"></div></div>`;
    list=panel.querySelector('#battleFeedRows');fold=panel.querySelector('[data-feed-fold]');latest=panel.querySelector('[data-feed-latest]');
    roundTag=panel.querySelector('[data-feed-round]');
    tabs=panel.querySelector('#feedTabs');
    tabs.onclick=e=>choose(e.target.dataset.feedTab);
    tabs.onkeydown=e=>{
      const index=channels.indexOf(channel),count=channels.length;
      const to={ArrowLeft:(index+count-1)%count,ArrowRight:(index+1)%count,Home:0,End:count-1}[e.key];
      if(!Number.isInteger(to))return;
      e.preventDefault();e.stopPropagation();choose(channels[to]);tabs.children[to].focus({preventScroll:true});
    };
    list.onscroll=()=>{
      if(!book||folded)return;
      if(closeToEnd()){
        if(!following)follow();
        return;
      }
      const firstRead=following;
      following=false;latest.hidden=false;
      // Keep the reader's landmark fixed when adding an older page above it.
      const history=book.history[channel],end=history.length-list.childElementCount;
      if(end>0&&(firstRead||list.scrollTop<list.clientHeight*2)){
        const y=list.scrollTop,height=list.scrollHeight;
        list.prepend(rows(history.slice(Math.max(0,end-pageRows),end)));
        list.scrollTop=y+list.scrollHeight-height;
      }
      showRound(visibleRow()?.record[3]);
    };
    latest.onclick=follow;
    fold.onclick=()=>{
      folded=!folded;panel.classList.toggle('folded',folded);
      fold.setAttribute('aria-expanded',String(!folded));
      fold.setAttribute('aria-label',folded?'로그 펼치기':'로그 접기');
      if(folded)showRound();
      else if(following)follow();
      else showRound(visibleRow()?.record[3]);
    };
    document.getElementById('app').append(panel);
  }
  function reset(){
    if(frameId)cancelAnimationFrame(frameId);
    book=null;queued=[];frameId=0;following=true;
    if(panel){panel.hidden=true;list.replaceChildren();latest.hidden=true;choose('all')}
  }
  function schedule(){
    if(following&&!folded&&!frameId)frameId=requestAnimationFrame(flush);
  }
  function rows(entries){
    const fragment=document.createDocumentFragment();
    for(const entry of entries){
      const [kind,team,text]=entry;
      const row=document.createElement(kind==='round'?'h4':'div');
      row.record=entry;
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
  function commit(){
    const history=book.history[channel],incoming=queued;
    history.push(...incoming);queued=[];
    if(history.length>limit)history.splice(0,history.length-limit);
    return incoming;
  }
  function flush(){
    frameId=0;
    if(!book||!following||folded)return;
    // Keep the whole history as data. Laying out older, offscreen rows on
    // every hit is costly, especially with the mobile command dock open.
    const history=book.history[channel],incoming=commit();
    if(incoming.length>=liveRows||list.childElementCount>liveRows){
      list.replaceChildren(rows(history.slice(-liveRows)));
    }else{
      while(list.childElementCount+incoming.length>liveRows)list.firstElementChild.remove();
      list.append(rows(incoming));
    }
    list.scrollTop=list.scrollHeight;
  }
  function add(kind,team,text,category='combat'){
    const entry=[kind,team,text,book.round];
    // Share entries. A burst of hits must not erase the resource history,
    // wake its DOM or move its scroll position while it is being read.
    for(const name of channels){
      if(name!=='all'&&name!==category&&kind!=='round')continue;
      const log=name===channel?queued:book.history[name];
      if(log.length>=limit)log.shift();
      log.push(entry);
      if(name===channel)schedule();
    }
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
  function change(ledger,key,value){
    if(!Number.isFinite(value))return 0;
    const before=ledger[key];
    ledger[key]=value;
    return before==null?0:value-before;
  }
  function resources(s){
    // A load is in transit, not spendable ore. In ordinary matches the
    // per-side mining totals are optional, so remember each public pickup.
    for(const t of s.troops||[]){
      if(!(t.carry>0)||t.loadedAt==null||t.serial==null)continue;
      const ledger=book.ledgers[t.side];
      if(ledger.loaded.get(t.serial)===t.loadedAt)continue;
      ledger.loaded.set(t.serial,t.loadedAt);
      ledger.cargo+=t.carry;
    }
    for(let i=0;i<2;i++){
      const ledger=book.ledgers[i],mined=s.tacticalStats?.sides?.[i]?.mined;
      const load=Number.isFinite(mined)?change(ledger,'mined',mined):ledger.cargo;
      ledger.cargo=0;
      const deposit=change(ledger,'deposit',s.deposits[i]);
      const spent=change(ledger,'spent',s.coriumSpent?.[i]);
      const loot=change(ledger,'loot',s.plundered?.[i]);
      const balance=change(ledger,'balance',s.corium?.[i]);
      if(load>0)add('mining',i,side(i)+' 채굴 '+n(load),'resource');
      if(deposit>0)add('cargo',i,side(i)+' 입고 +'+n(deposit),'resource');
      if(spent>0)add('spend',i,side(i)+' 지출 −'+n(spent),'resource');
      if(loot>0)add('cargo',i,side(i)+' 약탈 +'+n(loot),'resource');
      // Only report the part of a balance change not already attributed
      // above. A server snapshot may settle several causes at the same time.
      const rest=balance-deposit+spent-loot;
      if(balance&&Math.abs(rest)>.001)add('ore',i,side(i)+' 코리움 '+(rest>0?'+':'−')+n(Math.abs(rest)),'resource');
    }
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
      book={identity,round:0,time:0,seen:new Map(),units:new Map(),hull:[],anchors:new Map(),
        ledgers:[0,1].map(()=>({cargo:0,loaded:new Map()})),history:{all:[],combat:[],resource:[]}};
    }
    book.time=s.elapsed;
    if(s.round!==book.round){
      book.round=s.round;
      showRound(following||folded?s.round:visibleRow()?.record[3]);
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
      if(message&&once('land/'+cue.type+'/'+cue.x+'/'+cue.y,cue.at))add('land',null,message,cue.type==='bloom'?'resource':'combat');
    }
    for(const cue of s.skillCues||[]){
      const secret=cue.id==='FA05'||cue.id==='SB02'||cue.effect==='snare'||cue.effect==='trap';
      if(cue.phase!==(secret&&cue.side?'impact':'release'))continue;
      const u=book.units.get(cue.caster);
      if(!u||!once('skill/'+cue.caster+'/'+cue.id+'/'+cue.phase+'/'+cue.at,cue.at))continue;
      const rule=SeasonActives.entries.get(cue.id)?.rule;
      // Only followUp writes the resolved chain label. A forecast, an expired
      // mark or an untriggered trap must never be reported as a success.
      const linked=rule?.chainName&&cue.label===rule.chainName;
      if(rule)add(linked?'chain':'skill',cue.side,u.name+' · '+(linked?rule.chainName:rule.name));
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
      // Damage and healing can land in the same frame. Reconcile with the
      // engine's damage counter, excluding re-deployment and max-HP changes.
      const taken=u.damageTaken||0;
      if(u.live&&record.live&&u.hp===record.max&&taken>=record.taken){
        const healed=u.curhp-record.hp+taken-record.taken;
        if(healed>1e-6&&healed<=u.hp)add('heal',u.side,record.name+' 회복 +'+n(healed));
      }
      record.max=u.hp;record.hp=u.curhp;record.taken=taken;record.live=u.live;
      if(u.evadedAt!=null&&record.evadedAt!==u.evadedAt){
        record.evadedAt=u.evadedAt;add('avoid',u.side,record.name+' 회피');
      }
      const killed=u.curhp<=0;
      if(!u.live&&(killed?u.removedAt:u.boardAt)!=null){
        record.departed=true;
        add(killed?'loss':'launch',u.side,record.name+(killed?' 전사':' 철수'));
      }
    }
    resources(s);
    for(let i=0;i<2;i++){
      const hull=s.hullHits?.[i];
      if(!(hull?.amount>0)||hull.at==null||book.hull[i]===hull.serial)continue;
      let total=hull.amount;
      // A network snapshot may cover multiple hull hits. Each impact has
      // its own serial, even when all attackers fire on the same tick.
      if(s.hullImpacts?.[i]?.length){
        const last=book.hull[i]??0;
        for(const h of s.hullImpacts[i])
          if(h.serial>last&&h.serial<hull.serial&&h.amount>0)total+=h.amount;
      }
      book.hull[i]=hull.serial;
      add('loss',i,side(i)+' 캐리어 −'+n(total));
    }
  }
  return Object.freeze({observe,reset});
})();
