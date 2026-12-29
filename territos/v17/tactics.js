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

// Classic menu scripts must be usable before Three loads. The packager
// supplies the same insignia(id) lookup that the miniature shader uses.
const RankInsignia=(()=>{
  const trim=Object.freeze({
 U:[0x75b8fd,0x77c8ed,0x6c9acf,0x89a8cf,0x8bb6ec,0x6edbe0,0x98b9ef,0x90c1da,0x94e3ff,0x82aac9,0x91d9fa,0xbdbde6,0x82c6dd,0x8cb7d9,0x6eaede,0xa3cfe3,0x75dace,0x86a4de,0xc0d8f3,0x74c2d9],
 B:[0xff935c,0xe76d46,0xf4a551,0xe88256,0xdf774b,0xff6233,0xec705b,0xe5896b,0xffb471,0xce6043,0xff9862,0xe35a3b,0xf28e62,0xff6c47,0xe98448,0xff9555,0xf1ad66,0xe5906c,0xed6448,0xfbba70],
 A:[0x99ead1,0x77e8cd,0x92d5ad,0x6ed98d,0x8add93,0x8fc8df,0x8ad795,0xc0e799,0x56dfca,0x8fe1c6,0xcfe79c,0x78e9da,0x85cbb8,0x9ee6b3,0x78dbc2,0x68d4bb,0x7ddba6,0x8fdbc8,0x7bdaca,0xc4d99b],
 M:[0xcad7ff,0xb9d3ff,0xa9c0f1,0xc6d3e4,0xaabddd,0xcddfff,0xc2b4f9,0xbec8e8,0xbecbff,0xacc0e6,0xd2d6ef,0xadbbfb,0xc3ccff,0xdbdff8,0xc7bdf5,0xa4c6ef,0xd2d0fc,0xacc4ea,0xa5c9ec,0xd2c9fa]
});
function insignia(id){return trim[id[0]]?.[Number(id.slice(1))-1]}
  function pin(id,promoted){
    if(promoted!==true)return '';
    const enamel=insignia(id);
    if(enamel==null)return '';
    const color='#'+enamel.toString(16).padStart(6,'0');
    return '<i class="rankClasp" role="img" aria-label="승급" style="--enamel:'+color+'"></i>';
  }
  function promoted(id){
    return profileData.growth?.[id]?.promoted===true;
  }
  function portrait(id,image){
    if(!promoted(id))return image;
    return '<i class="rankPortrait">'+image+pin(id,true)+'</i>';
  }
  // Only menu previews use the account. Field tokens get their own side's
  // immutable deployment snapshot, even if both sides picked the same ID.
  function token(u,options){
    return tokenFront({...u,promoted:promoted(u.id)},true,options?.preview);
  }
  return {pin,portrait,token};
})();

const overlay=$('recruitOverlay');
let returnFocus, fieldInspection=false;
function closeToken(){
  if(!overlay.classList.contains('open')||overlay.dataset.life==='closing')return;
  uiSound('close');fieldInspection=false;
  const restore=returnFocus;
  overlay.setAttribute('aria-hidden','true');$('app').inert=false;
  if(restore?.isConnected)restore.focus({preventScroll:true});
  Feedback.leave(overlay,()=>{overlay.classList.remove('open');overlay.replaceChildren()});
}
function displayAttackSpeed(speed){return (speed/10).toFixed(1)}
// Use the already-loaded face itself as the optical mask.
;(()=>{
  if(typeof document==='undefined'||!document.addEventListener)return;
  const reduced=()=>document.documentElement.classList.contains('reduceFx')||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const active=new WeakSet();
  function inspect(art){
    const tilt=e=>{
      if(reduced())return;
      const b=art.getBoundingClientRect(),unit=n=>Math.max(-1,Math.min(1,n));
      const x=unit((e.clientX-b.left)*2/b.width-1),y=unit((e.clientY-b.top)*2/b.height-1);
      art.style.setProperty('--tilt-x',x);
      art.style.setProperty('--tilt-y',y);
      art.style.setProperty('--tilt','rotateY('+x*18+'deg) rotateX('+y*-12+'deg)');
      art.style.setProperty('--shine',(50-x*44)+'%');
      art.dataset.inspect='';
    };
    const rest=()=>{
      for(const key of ['--tilt-x','--tilt-y','--tilt','--shine'])art.style.removeProperty(key);
      delete art.dataset.inspect;
    };
    for(const event of ['pointermove','pointerdown'])art.addEventListener(event,tilt,{passive:true});
    for(const event of ['pointerleave','pointercancel','pointerup'])art.addEventListener(event,rest,{passive:true});
  }
  document.addEventListener('load',e=>{
    const img=e.target;
    if(!img.matches?.('.tokenFront>img,.tokenReverse>img')||!img.isConnected)return;
    const token=img.parentElement,art=token.closest('.artifactArt');
    if(art&&!active.has(art)){active.add(art);inspect(art)}
    const r=Number(token.dataset.coat),src=img.currentSrc||img.src;
    if(!(r>=1&&r<=6)||!src.includes('/regalia/')||img.naturalWidth!==448)return;
    token.style.setProperty('--foil','url("'+src+'")');
    token.dataset.minted='';
  },true);
})();

// The original image stays in place as a fallback and preserves hit geometry.
function vaultEtch(coat){
  return '<i class="tokenInlay'+(coat>=4?' vaultEtch':'')+'" aria-hidden="true"></i>';
}
// Resolve the actual image before inserting the DOM. A promoted face has no
// intermediate common request, even after a cold load or a quick flip.
function vaultFace785(u,coat,back=false){
  const base=tokenUrl(u,back);
  if(!coat)return base;
  const name=back?u.id[0]+coat+'-back':u.id+'-'+coat;
  return base.slice(0,base.lastIndexOf('/')+1)+'regalia/'+name+'.webp?v=1785-prism';
}

function tokenFinish(u,personal,preview){
  const basic=typeof state!=='undefined'&&state?.matchMode==='friend'&&globalThis.FriendLink?.room()?.rule==='equal';

  const coat=personal&&!basic&&(Number.isInteger(preview)&&preview>=0&&preview<TreasuryBook.finishes.length
    ?preview:TreasuryBook.unlocked(profileData,u.id));
  return {basic,coat};
}
function tokenFront(u,personal=false,preview){
  const {basic,coat}=tokenFinish(u,personal,preview);
  if(basic&&u.promoted)u={...u,promoted:false};
  const foil=coat?'data-coat="'+coat+'" style="--cut:url('+vaultFace785(u,coat)+')"':'';

  return `<span class="tokenFront" ${foil} ${u.promoted?'data-promoted':''} data-material="${u.faction}"><img draggable="false" alt="" src="${vaultFace785(u,coat)}">${coat?vaultEtch(coat):''}${basic?'':RankInsignia.pin(u.id,u.promoted)}</span>`;
}
function isOnboardCaptain(id){return state.commanders[0].id===id}
function captainBadge(id){
  return isOnboardCaptain(id)?'<span class="onboardCaptain" aria-hidden="true">'+icon('crown')+'</span>':'';
}
function handToken(u,index){
  const cost=deployCost(0,u.id),waiting=!canRedeploy(0,u.id);
  const angle=(index-(state.hand.length-1)/2)*7;
  return `<div class="inHand" style="--angle:${angle}deg">
    <button type="button" class="handToken" data-deploy="${u.id}" data-waiting="${waiting}" aria-haspopup="dialog"
      aria-label="${isOnboardCaptain(u.id)?"캡틴 · ":""}${u.name}, 출격 비용 ${cost} 코리움. 탭하여 자세히 보기${waiting?', 다음 커맨드부터 출격':', 전장으로 끌어서 출격'}">
      ${tokenFront(u,true)}
      <span class="handCaption"><span class="handName">${captainBadge(u.id)}${u.name}</span><span class="handCost"><i aria-hidden="true"></i>${cost}</span></span>
      ${waiting?'<span class="redeployWait">다음 커맨드</span>':''}
    </button></div>`;
}
function tokenBack(u,selected=null,personal=false,preview){
  const {coat}=tokenFinish(u,personal,preview);
  const plate=coat?'data-coat="'+coat+'" data-reverse="'+u.id+'"':'';
  const reverseLayers=coat?vaultEtch(coat):'';
  const caption=coat?u.id+' · '+TreasuryBook.finishes[coat]:u.id;
  const value=k=>u[k];
  const stats=[['체력',u.hp],['공격',Number(value('atk').toFixed(2))],['방어',Number((100*value('defense')).toFixed(2))+'%'],['사거리',value('rng')],['이동',value('mov')],['공속',displayAttackSpeed(value('spd'))]];
  const mark=(s,key,kind)=>`<button data-skill="${key}" data-kind="${kind}" aria-pressed="${selected===key}" aria-label="${s.name||key}">${icon(s.icon||'spark')}</button>`;
  const {passive,active}=SkillCatalog.unitSkills(u);
  const marks=passive.map(s=>mark(s,'passive-'+s.id,'passive')).join('')+
    active.map(s=>mark(s,s.id,'active')).join('');
  return `<div class="tokenReverse" ${plate} data-material="${u.faction}"><img alt="${FactionRegistry.get(u.faction).token} 뒷면" src="${vaultFace785(u,coat,true)}">${reverseLayers}<div class="engraving"><b class="etchedID">${caption}</b><div class="etchedStats">${stats.map(([k,v])=>`<span><small>${k}</small><b>${v}</b></span>`).join('')}</div>${Number.isInteger(preview)?'':'<div class="skillMarks">'+marks+'</div>'}</div></div>`;
}
function inspectToken(id,acquisition=null,side=0){
  let back=false;
  const onField=!acquisition&&$('main').classList.contains('hide');
  const u=onField?statsFor(id,side):EliteGrowth.stats(unitById(id),EliteGrowth.status(profileData,id));
  let skill=null;
  const faction=FactionRegistry.get(u.faction);
  const materialCue=faction.audio.flip;
  uiSound(acquisition?(acquisition.items[acquisition.index].duplicate?'refund':'found'): 'open');
  if(!overlay.classList.contains('open')||overlay.dataset.life==='closing')returnFocus=document.activeElement;
  fieldInspection=$('main').classList.contains('hide');
  const opening=!overlay.classList.contains('open')||overlay.dataset.life==='closing';
  overlay.removeAttribute('aria-hidden');overlay.classList.add('open');$('app').inert=true;
  if(opening)Feedback.open(overlay);
  function paint(flip=false){
    const seen=acquisition?.items[acquisition.index],more=acquisition&&acquisition.index+1<acquisition.items.length;
    overlay.innerHTML=`<section class="artifactInspect" role="dialog" aria-modal="true" aria-label="${u.name} · ${faction.n} · ${u.role}" style="--signal:${faction.color}">
    <div class="artifactLight"></div><div class="artifactArt ${flip?'turning':''}">${back?tokenBack(u,skill,!onField||side===0):tokenFront(u,!onField||side===0)}</div>
    <div class="artifactRead"><div class="sectionCode">${acquisition?'SUPPLY DROP':'ELITE ARCHIVE'} &nbsp;/&nbsp; ${u.id}</div><h2>${u.name}</h2><p class="materialLine">${faction.n} <i></i> ${u.role}</p>
    ${!back?`<p class="eliteStory">${descriptionLines(EliteStories[u.id].join('\n'))}</p>`:''}
    ${back&&!skill?`<dl class="tokenFacts">
      <dt>특징</dt><dd><b>${u.specialty}</b> · ${descriptionLines(u.tactics)}</dd>
      <dt>약점</dt><dd>${descriptionLines(u.weakness)}</dd>
      <dt>획득 경로</dt><dd>${descriptionLines(RewardUI.routeLabel(u))}</dd>
    </dl>`:''}

    ${skill?`<div class="skillNote">${skill.startsWith('passive-')?passiveRows(u,skill.slice(8)):activeDescription(u,skill)}</div>`:''}
    ${seen?`<p class="found">${seen.duplicate?'조각 +'+seen.fragments:seen.practice?'마스터 체험 · 미보유':'신규 엘리트 확보'} · ${acquisition.index+1}/${acquisition.items.length}</p>`:''}
    <div class="artifactControls"><button id="flipToken">${icon('flip')} 뒤집기</button>${acquisition?`<button id="nextToken">${more?'다음 엘리트':'확인'}</button>`:''}</div></div>
    <button id="inspectClose" class="closeInspect" aria-label="${acquisition?'모집 결과 닫기':'상세 닫기'}">${icon('cancel')}</button></section>`;
    $('flipToken').onclick=()=>{
      const art=overlay.querySelector('.artifactArt');
      uiSound(materialCue);
      Feedback.play(art,[{transform:'perspective(700px) rotateY(0)'},{transform:'perspective(700px) rotateY(86deg)'}],92,()=>{
        if(!art.isConnected||overlay.dataset.life==='closing')return;
        back=!back;skill=null;paint(true);$('flipToken').focus({preventScroll:true});
      });
    };
    $('inspectClose').onclick=()=>{closeToken();if(acquisition)renderMenu()};
    if(acquisition)$('nextToken').onclick=()=>{if(more)showReveal(acquisition.items,acquisition.index+1);else{closeToken();renderMenu()}};
    overlay.querySelectorAll('[data-skill]').forEach(b=>b.onclick=()=>{skill=skill===b.dataset.skill?null:b.dataset.skill;uiSound(skill?'skill':'close');paint();overlay.querySelector('[data-skill="'+b.dataset.skill+'"]').focus({preventScroll:true})});
  }
  paint();
  if(acquisition){
    const art=overlay.querySelector('.artifactArt'),first=acquisition.index===0;
    const tilt={union:-7,black_comet:14,astra:-13}[u.faction]||0;
    Feedback.play(art,[{opacity:0,translate:'0 16px',scale:'.78',rotate:tilt+'deg'},
      {opacity:1,scale:'1.035',offset:.73},{scale:'1',rotate:'0deg'}],first?460:215,undefined,first?85:0);
    Feedback.play(overlay.querySelector('.artifactRead'),[{opacity:0,translate:'0 5px'},{opacity:1,translate:'0 0'}],180,undefined,first?290:55);
    if(acquisition.items.length>1){
      $('inspectClose').setAttribute('aria-label','남은 모집 연출 건너뛰기');
      $('inspectClose').title='건너뛰기';
    }
  }
  $('flipToken').focus({preventScroll:true});
}
overlay.addEventListener('click',event=>{
  if(event.target===overlay&&overlay.classList.contains('open'))$('inspectClose').click();
});
function showReveal(items,index){inspectToken(items[index].id,{items,index})}
let tokenGesture=null;
function cancelTokenGesture(returnToHand=false){
  const held=tokenGesture;
  if(!held)return;
  tokenGesture=null;
  if(held.preview){
    const preview=held.preview;
    if(returnToHand===true&&held.button.isConnected){
      const rect=held.button.getBoundingClientRect();
      Feedback.play(preview,[{transform:preview.style.transform,opacity:1},
        {transform:'translate3d('+(rect.left+rect.width/2)+'px,'+rect.bottom+'px,0)',opacity:0}],155,()=>preview.remove());
    }else preview.remove();
    $('app').classList.remove('draggingToken');
    selectedTag=null;
  }
  if(held.button.hasPointerCapture(held.pointerId))held.button.releasePointerCapture(held.pointerId);
}
window.addEventListener('blur',cancelTokenGesture);
window.addEventListener('pagehide',cancelTokenGesture);
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelTokenGesture()});
window.addEventListener('resize',()=>{if(LandscapeGate.blocked()){cancelTokenGesture();if(selection?.targetSkillId==='C09')hidePanels()}});
function syncHandButton(){
  const btn=$('shuffleBtn'),cost=handPrice();
  const label='손패 교환 · '+(cost?'◆'+cost:'무료');
  if(btn.textContent!==label){
    btn.textContent=label;
    btn.setAttribute('aria-label','손패 전체 교환, '+(cost?cost+' 코리움':'무료'));
    btn.dataset.free=String(cost===0);
  }
  btn.disabled=!handEligible();
}
function renderDrawer(){
  cancelTokenGesture();
  const tray=$('drawer');
  tray.querySelector('.handInstruction')?.remove();
  if(state.hand.length)tray.insertAdjacentHTML('beforeend','<div class="handInstruction">끌어서 출격 · 탭하면 상세</div>');
  syncHandButton();
  $('tags').innerHTML=state.hand.map((id,i)=>handToken(statsFor(id,0),i)).join('')||'<p>다음 라운드에 엘리트가 대기합니다</p>';
  $('tags').querySelectorAll('[data-deploy]').forEach(b=>{
    let dragged=false;
    b.onclick=()=>{
      if(dragged){dragged=false;return}
      if(drawer&&!tokenGesture){
        b.focus({preventScroll:true});
        inspectToken(b.dataset.deploy);
      }
    };
    b.onkeydown=e=>{if(e.key==='Enter'||e.key===' ')dragged=false};
    b.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0||tokenGesture)return;
      dragged=false;
      tokenGesture={button:b,pointerId:e.pointerId,x:e.clientX,y:e.clientY,preview:null};
      b.setPointerCapture(e.pointerId);
    };
    b.onpointermove=e=>{
      const held=tokenGesture;
      if(held?.button!==b||held.pointerId!==e.pointerId)return;
      if(!held.preview){
        if(dragged)return;
        if(Math.hypot(e.clientX-held.x,e.clientY-held.y)<12)return;
        dragged=true;
        const id=b.dataset.deploy;
        if(!canDeployNow(0)||!state.hand.includes(id))return;
        if(!canRedeploy(0,id)){rejectAction('다음 라운드 출격');return}
        if(state.corium[0]<deployCost(0,id)){rejectAction('출격할 코리움이 부족합니다');return}
        selectedTag=id;$('toast').classList.remove('show');uiSound('select');
        held.preview=document.createElement('div');
        held.preview.className='heldToken';held.preview.setAttribute('aria-hidden','true');
        held.preview.append(b.querySelector('.tokenFront').cloneNode(true));
        $('app').append(held.preview);$('app').classList.add('draggingToken');
      }
      held.preview.style.transform=`translate3d(${e.clientX}px,${e.clientY}px,0)`;
      const at=pixel(e.clientX,e.clientY);
      held.preview.classList.toggle('overBerth',!!deploymentCell(0,localPoint(at.x,at.y)));
    };
    b.onlostpointercapture=b.onpointercancel=e=>{
      if(tokenGesture?.button===b&&tokenGesture.pointerId===e.pointerId)cancelTokenGesture(true);
    };
    b.onpointerup=e=>{
      if(tokenGesture?.button!==b||tokenGesture.pointerId!==e.pointerId)return;
      const dropping=Boolean(tokenGesture.preview);
      const at=pixel(e.clientX,e.clientY),inside=at.x>=0&&at.y>=0&&at.x<W&&at.y<H;
      const target=inside?localPoint(at.x,at.y):null;
      const validDrop=dropping&&drawer&&canManageField()&&!LandscapeGate.blocked()&&target&&deploymentCell(0,target);
      cancelTokenGesture(dropping&&!validDrop);
      if(!dropping||!drawer||!canManageField()||LandscapeGate.blocked()||!inside)return;
      if(!deployElite(0,b.dataset.deploy,target))rejectAction('강조된 출격 칸에 놓으세요 출격 비용 ◆'+deployCost(0,b.dataset.deploy));
    };
  });
}
function syncManifest(){
  for(const button of $('modal').querySelectorAll('.manifestList [data-unit]')){
    const id=button.dataset.unit,dead=manifestFallen(0,id);
    if(button.dataset.fallen===String(dead))continue;
    button.dataset.fallen=String(dead);
    button.setAttribute('aria-label',(isOnboardCaptain(id)?'캡틴 · ':'')+unitById(id).name+(dead?' · 전사':''));
  }
}
function showManifest(){
  hidePanels();uiSound('open');popup='manifest';const m=$('modal');m.className='open manifest';Feedback.open(m);
  m.innerHTML=`<div class="manifestHeader"><h3>탑승 명단</h3><button data-close aria-label="명단 닫기">×</button></div><div class="manifestList">${state.squadIds[0].map(id=>`<button data-unit="${id}"><img src="${PortraitArt.url(id)}" alt=""><b>${captainBadge(id)}${unitById(id).name}</b></button>`).join('')}</div>`;
  syncManifest();
  m.querySelector('[data-close]').onclick=hidePanels;m.querySelectorAll('[data-unit]').forEach(b=>b.onclick=()=>inspectToken(b.dataset.unit));
}
// Read-only battle surfaces. No targeting, cooldown or simulation RNG calls.
const EnergyHUD=(()=>{
  const active=()=>globalThis.CoriumEnergy?.enabled()===true;
  const amount=u=>Math.max(0,Math.min(100,Math.floor(CoriumEnergy.value(u))));
  function pulse(u){
    const p=u.energyPulse;
    return p&&state.phase==='action'&&p.at<=state.elapsed&&state.elapsed-p.at<.65?p:null;
  }
  function condition(u){
    if(CoriumEnergy.stunned(u))return '기절';
    if(CoriumEnergy.casting(u))return '시전 중';
    if(pulse(u))return '발동';
    return amount(u)===100?'준비':'자동';
  }
  function chip(u){
    const id=CoriumEnergy.skill(u),s=id&&FieldAbilities.skillFor(u,id);
    if(!s)return '';
    // Using the existing info route keeps the auto skill out of the drag,
    // reservation, tap-to-cast and controller focus paths.
    return '<button type="button" data-energy-skill="'+id+'" data-info-elite="active/'+id+'" aria-label="'+s.name+' · 스킬 정보">'+
      '<i class="commandDial" aria-hidden="true">'+icon(s.icon||'spark')+(SeasonActives.entries.get(id)?.rule.hasIntrinsic?'':'<em class="energyRemaining" hidden></em>')+'</i>'+'<span>'+s.name+'</span></button>';
  }
  function ring(button,left,total,label,suffix=''){
    const dial=button.querySelector('.commandDial em');
    const text=left+suffix,arc=Math.round(360*left/Math.max(1,total))+'deg';
    if(dial.textContent!==text)dial.textContent=text;
    if(dial.hidden)dial.hidden=false;
    if(dial.style.getPropertyValue('--arc')!==arc)dial.style.setProperty('--arc',arc);
    if(!button.hasAttribute('data-ring'))button.setAttribute('data-ring','');
    if(button.getAttribute('aria-label')!==label)button.setAttribute('aria-label',label);
  }
  function sync(u,m){
    const skill=m.querySelector('[data-energy-skill]');
    if(skill?.querySelector('em')){
      const n=amount(u),left=100-n;
      skill.dataset.energy=String(n);
      skill.dataset.conditionState=condition(u);
      ring(skill,left,100,skill.querySelector('span').textContent+' · 충전까지 '+left+'%','%');
    }
    const move=m.querySelector('[data-mode=move]');
    if(move){
      const max=Math.max(0,Math.floor(FieldAbilities.stat(u,'mov')));
      const locked=u.commands?.some(k=>['guard','attack','withdraw'].includes(k));
      const left=state.phase!=='action'?max:locked?0:Math.max(0,u.autoMoveLeft??0);
      ring(move,left,max,'이동 · 남은 이동 '+left+'칸');
    }
  }
  function detail(s){
    const extra=CoriumEnergy.detail(s.id);
    const lead=s.brief||s.description;
    return [lead,extra].filter(Boolean).join(' · ');
  }
  function orderLine(dock,u,scene){
    let line=dock.querySelector('.orderStrip');
    const planning=scene.phase==='command';
    const keys=u.commands||[],key=keys[0],goal=u.order;
    if(!planning||!u.live||u.side||u.mode||scene.winner!=null||!key&&!inOrderBerth(u)){
      line?.remove();return;
    }
    let label,kind=key||'move';
    if(goal?.siegeRound!=null)label='이동 후 포격';
    else if(key==='guard')label='경계 · 인접 8칸 방어';
    else if(key==='attack'){
      if(goal?.structure==='carrier')label='캐리어 공격';
      else if(goal?.structure==='rock')label='바위 공격';
      else{
        const bonus=scene.economy.tactics.predicted;
        label='공격 · '+(!goal?.occupied&&bonus>1?'엘리트 적중 시 '+bonus+'배':
          goal?.to&&foeAt(u,goal.to)?'지정 칸 고정':'적 진입 대기');
      }
    }else if(keys.includes('withdraw'))label='기지 도착 후 철수';
    else if(inOrderBerth(u,u.route?.at(-1)||u))
      label=key==='move'?'기지로 이동':'기지 대기 · 전장으로 이동하세요';
    else label='이동 '+(u.route?.length||0)+'칸';
    const signature=kind+'|'+label;
    if(line?.dataset.sequence===signature)return;
    const doc=dock.ownerDocument;
    if(!line){
      line=doc.createElement('div');line.className='orderStrip singleOrder';
      line.setAttribute('role','status');line.setAttribute('aria-atomic','true');
      line.append(doc.createElement('span'));dock.append(line);
    }
    line.firstChild.dataset.step=kind;line.firstChild.textContent=label;
    line.dataset.sequence=signature;
    line.setAttribute('aria-label',(planning&&key?'명령 예약 · ':'')+label);
  }
  function aimLabel(u,move){
    const replacing=u.commands?.length?'확정 시 교체 · ':'';
    return replacing+(move?'이동할 칸 선택':'공격할 칸 고정 · 빈칸은 진입 대기')+'　×';
  }
  function plate(g,u,b){
    const xp=Math.min(9,Math.max(0,(u.battleLevel||1)-1));
    const h=Math.max(2,Math.min(3,b.height*.62)),y=b.y+b.height+1.5;
    g.fillStyle='#071327';g.fillRect(b.x-1.5,y,b.width+3,h+1);
    if(!xp)return;
    g.fillStyle=xp===9?'#ffda70':'#9b8bff';
    for(let i=0;i<xp;i++){
      const x=b.x+b.width*i/9;
      g.fillRect(x,y,b.width/9-Math.min(.65,b.width/36),h);
    }
  }
  function signs(g,u,b,t,e){
    if(state.phase!=='action')return;
    const p=pulse(u);
    // A public cast receipt is the only position we show. Never advertise
    // an enemy's hidden orders, trap sites or predicted future location.
    if(p&&!u.side&&u===selection&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&
       p.id!=='FA05'&&p.id!=='SB02'&&(p.x!==u.x||p.y!==u.y)){
      const q=e.point(p.x,p.y),r=Math.max(8,Math.min(18,14*e.scale));
      g.save();g.translate(q.x,q.y);g.scale(1,.56);
      g.strokeStyle='#a7edff';g.lineWidth=2.6;
      g.globalAlpha*=e.reduced ? .9 : 1-(state.elapsed-p.at)/.65;
      for(let i=0;i<4;i++){
        g.beginPath();g.arc(0,0,r,i*Math.PI/2-.38,i*Math.PI/2+.38);g.stroke();
      }
      g.restore();
    }
    if(!CoriumEnergy.stunned(u))return;
    const cx=b.x+b.width/2,cy=b.y-8;
    const orbit=Math.min(13,b.width*.35),size=Math.min(4.5,orbit*.41);
    g.save();g.strokeStyle='#352007';g.lineWidth=1.7;g.fillStyle='#ffe573';
    for(let j=0;j<3;j++){
      const a=j*Math.PI*2/3+(e.reduced ? .4 : t*4.6);
      const x=cx+orbit*Math.cos(a),y=cy+2.7*Math.sin(a);
      g.beginPath();
      for(let k=0;k<10;k++){
        const angle=k*Math.PI/5-Math.PI/2,r=size*(k%2 ? .47 : 1);
        const px=x+Math.cos(angle)*r,py=y+Math.sin(angle)*r;
        if(!k)g.moveTo(px,py);else g.lineTo(px,py);
      }
      g.closePath();g.stroke();g.fill();
    }
    g.restore();
  }
  return {active,chip,ring,sync,detail,plate,signs,condition,orderLine,aimLabel};
})();

function slotConditions(u){
  const effects=[];
  CaptainHUD.effects(u,effects);
  if(EnergyHUD.active()&&CoriumEnergy.stunned(u))
    effects.unshift({id:'stun',name:'기절',debuff:true,icon:'spark',detail:'일시적으로 행동할 수 없습니다'});
  const fuse=state.zones?.find(z=>z.effect==='fuse'&&z.host===u);
  if(fuse)effects.push({id:'FB05',name:'도화선',icon:'skill-FB05',debuff:true,
    detail:'혼자 있으면 피해 절반 · 폭발까지 '+Math.max(0,fuse.until-state.elapsed).toFixed(1)+'초'});
  // Overwatch stays active until cancellation or the round ends; firing has no shot cap.
  if(u.live&&(state.phase==='action'||!u.side&&state.phase==='command')&&u.order?.kind==='guard'){
    effects.push({id:'overwatch',name:'경계',icon:'guard',detail:(state.phase==='command'?'예약됨 · ':'')+(EnergyHUD.active()?'경계 중 방어력 적용 · 주변 8칸 · 기본 타격의 30% · 시작부터 인접한 적도 공격':'경계 중에만 방어력 적용 · 이번 액션 종료까지 연속 경계 · 주변 8칸 · 기본 타격의 30% · 횟수 제한 없음')});
  }
  if(u.teamBonus>0)effects.push({id:'cooperation',name:'협동',icon:'skill-cooperation',detail:'인접한 아군 효과로 공격력 · 방어력 '+Math.round(u.teamBonus*100)+'% 증가'});
  if(berthProtection(u))effects.push({id:'berth',name:'기지 보호',icon:'guard',detail:'정박한 캐리어의 베이스에서 받는 공격 피해 50% 감소'});
  if(u.suppressedRound===state.round||u.suppressedRound===state.round+1||u.suppressionActive===state.round)
    effects.push({id:'suppression',name:'제압',icon:'skill-suppression',debuff:true,detail:RolePassives.get('제어').describe()});
  for(const kind of Object.keys(u.activeEffects||{})){
    const active=SeasonActives.current(u,kind);if(!active||kind==='shield'&&active.strength<=0)continue;
    const rule=SeasonActives.entries.get(active.id)?.rule;if(!rule)continue;
    const percent=Math.round(active.strength*100)+'%';
    const detail={shield:'남은 보호막 '+Math.ceil(active.strength),boost:'공격력 '+percent+' 증가',cover:'받는 피해 '+percent+' 감소',mark:'받는 피해 '+percent+' 증가',weaken:'공격력 '+percent+' 감소',bind:'이동 불가',flash:'실명 · 기본 공격과 경계 차단'}[kind]||rule.description;
    effects.push({id:active.id,name:rule.name,icon:rule.icon,detail:detail+' · '+(active.expiresRound!=null?(active.expiresRound===state.round+1?'이번 턴 종료까지':(active.expiresRound-state.round)+'턴 남음'):Math.ceil(active.until-state.elapsed)+'초 남음'),debuff:['mark','bind','flash','weaken'].includes(kind)});
  }
  return effects;
}
let slotState,inspectedEffect=null;
let fieldSlots;
function closeSlotEffect(){
  $('slotEffectInfo')?.remove();inspectedEffect=null;
}
function refreshSlotEffect(){
  if(!inspectedEffect)return;
  const {unit,id}=inspectedEffect;
  const effect=unit.live&&state.captains.includes(unit)&&slotConditions(unit).find(s=>s.id===id);
  const anchor=$('left').querySelector('[data-owner="'+unit.deployment+'"][data-condition="'+id+'"]');
  if(!anchor||!effect){closeSlotEffect();return}
  const box=$('slotEffectInfo'),rect=anchor.getBoundingClientRect();
  const text=effect.name+' · '+descriptionLines(effect.detail);if(box.textContent!==text)box.textContent=text;
  const right=anchor.parentElement.getBoundingClientRect().right;
  box.style.left=Math.min(innerWidth-box.offsetWidth-5,right+5)+'px';
  box.style.top=Math.max(5,Math.min(innerHeight-box.offsetHeight-5,rect.top))+'px';
}
function inspectSlotEffect(unit,id){
  const same=inspectedEffect?.unit===unit&&inspectedEffect.id===id;closeSlotEffect();if(same)return;
  const box=document.createElement('aside');box.id='slotEffectInfo';box.setAttribute('role','status');
  $('app').append(box);inspectedEffect={unit,id};refreshSlotEffect();uiSound('open');
}
document.addEventListener('pointerdown',e=>{if(inspectedEffect&&!e.target.closest('[data-condition],#slotEffectInfo'))closeSlotEffect()},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&inspectedEffect)closeSlotEffect()});

// Presentation only. Key by the deployed object, even in a mirror match or after recall.
// A trooper never owns a portrait, and a hit on one never generates a readout.
const DeploymentHUD=(()=>{
  const streams=new WeakMap();
  const visible=(event,life)=>event&&state.elapsed>=event.at&&state.elapsed-event.at<life;
  const number=n=>Math.max(1,Math.round(n));
  function stream(u){
    if(!streams.has(u))streams.set(u,{queue:[],seen:{}});
    return streams.get(u);
  }
  function push(u,event){
    const feed=stream(u),q=feed.queue;
    // Coalesce simultaneous damage of one kind only. Never net healing against it.
    const other=event.amount&&q.find(e=>e.at===event.at&&e.kind===event.kind);
    if(other){other.amount+=event.amount;if(event.opening)other.opening=true;return}
    if(event.icon)feed.icon=event;
    if(event.opening||event.kind==='special'||event.kind==='steelwing'){
      feed.current=null;q.unshift(event);
    }else if(event.icon)q.unshift(event);
    else q.push(event);
    if(q.length>6)q.splice(1,1);
  }
  function strike(hit,amount,presentation){
    const u=hit.target;
    if(!hit.source.id||!u.id||amount<=0)return;
    if(hit.steelwing){
      push(u,{at:state.elapsed,kind:'steelwing',text:'체력 −'+Math.round(hit.steelwingRate*100)+'%'});
      return;
    }
    const kind=presentation==='relock'?'relock':!hit.spread&&['predicted','graze','intercept'].includes(hit.result)?hit.result:'hit';
    push(u,{at:state.elapsed,kind,amount,opening:presentation==='opening'});
  }
  function heal(u,amount){
    if(u.id&&amount>0)push(u,{at:state.elapsed,kind:'gain',amount});
  }
  // A remote snapshot can contain several simultaneous impacts. Only the
  // public, settled subtotals have a known outcome. Avoid guessing from HP.
  function remote(u,receipt,healed,at){
    const seen=stream(u).seen;
    if(receipt?.parts&&(seen.impactAt==null||receipt.at>seen.impactAt)){
      seen.impactAt=receipt.at;
      for(const kind of ['intercept','graze','hit','predicted']){
        const amount=receipt.parts[kind];
        if(Number.isFinite(amount)&&amount>0)push(u,{at:receipt.at,kind,amount});
      }
    }
    if(healed>0&&Number.isFinite(healed)&&seen.gainAt!==at){
      seen.gainAt=at;
      push(u,{at,kind:'gain',amount:healed});
    }
  }
  function cues(u){
    const feed=stream(u),seen=feed.seen;
    function once(kind,event,text,symbol){
      if(!text||seen[kind]===event)return;
      // Friendly snapshots clone the same short-lived feedback object.
      if(kind==='miss'&&seen.miss?.at===event.at&&seen.miss?.text===text)return;
      seen[kind]=event;
      push(u,{at:event.at,kind,text,icon:symbol});
    }
    if(visible(u.feedback,1.2))once('miss',u.feedback,u.feedback.text);
    if(u.evadedAt!=null&&state.elapsed-u.evadedAt<.58&&seen.evade!==u.evadedAt){
      seen.evade=u.evadedAt;push(u,{at:u.evadedAt,kind:'evade',text:tacticalLabel.evade+' −0'});
    }
    if(!u.live)return;
    const trait=state.passiveCues.findLast(c=>c.unit===u&&c.type!=='workshop'&&visible(c,1.1));
    if(trait)once('trait',trait,trait.label||({cooperation:'협동',plunder:'약탈',resonance:'공명',succession:'계승'})[trait.type],'skill-'+trait.type);
    const cast=state.skillCues.findLast(c=>c.caster===u.deployment&&c.side===u.side&&c.label&&
      !(c.side&&(c.effect==='trap'||c.effect==='snare'&&c.phase!=='impact'))&&visible(c,1.45));
    if(cast)once('activeSkill',cast,cast.label,SeasonActives.entries.get(cast.id)?.rule.icon);
    const order=state.ultimateCues?.findLast(c=>c.side===u.side&&c.caster===u.deployment&&visible(c,2));
    if(order){
      const special=CaptainOrders.specials[order.faction];
      once('special',order,special.name,special.icon);
    }
  }
  function readout(row,u){
    const {box}=row,feed=u&&stream(u);
    if(feed){
      const q=feed.queue;
      while(q.length&&!visible(q[0],1.8))q.shift();
      if(state.matchMode==='tutorial'&&q.length){
        const i=q.findIndex(e=>e.kind==='evade'||e.kind==='relock');
        if(i!==-1){feed.current=q.splice(i,1)[0];feed.since=state.elapsed}
      }
      if(!u.live&&q.length){
        const last=q.find(e=>e.kind==='steelwing')||q.findLast(e=>e.amount&&e.kind!=='gain');
        if(last){feed.current=null;q.splice(0,q.length,last)}
      }
      const duration=q.length ? .28 : (feed.current?.icon||feed.current?.kind==='gain' ? 1.1 : .58);
      if(!feed.current||state.elapsed-feed.since>=duration){
        feed.current=q.shift();feed.since=state.elapsed;
      }
    }
    let e=feed?.current;
    if(!e&&u?.live&&u===selection&&u.faction==='union'&&!u.side&&u.route?.length&&state.phase==='command'){
      const nearby=(p,future)=>state.captains.filter(a=>a!==u&&a.live&&!a.side&&formationNeighbors(p,
        future&&a.commands?.includes('move')&&a.route.length?a.route.at(-1):a)).length;
      const before=nearby(u,false),after=nearby(u.route.at(-1),true);
      if(before!==after){
        const text='협동 '+before+' → '+after;
        e=box.event?.text===text?box.event:{kind:'trait',text};
      }
    }
    if(box.event===e)return;
    box.event=e;box.replaceChildren();
    if(!e)return;
    const label=document.createElement('em');label.className=e.kind;
    if(e.opening&&!Feedback.reduced())label.dataset.opening='true';
    label.textContent=e.text||(e.kind==='gain'?'회복 +':tacticalLabel[e.kind]+' −')+number(e.amount);globalThis.CoriumFieldUX?.mark(label,e);
    box.append(label);
  }
  function mount(left){
    left.innerHTML=['아군','적군'].map((label,side)=>
      `<section class="deployedSide" data-side="${side}" aria-label="${label} 출격 목록">
      <small>${label}</small>`+[0,1,2].map(i=>
        `<div class="slotWrap"><button type="button" ${side?'data-enemy-slot':'data-slot'}="${i}"></button>
        <div class="slotDetails"><div class="slotEffects"></div><div class="slotReadout"></div></div></div>`).join('')+'</section>').join('');

    fieldSlots=Array.from(left.children,side=>Array.from(side.querySelectorAll('.slotWrap'),row=>({
      row,icons:row.querySelector('.slotEffects'),box:row.querySelector('.slotReadout')
    })));
  }
  function portrait({row,icons},u,side,index){
    const b=row.firstElementChild,mine=!side;
    const effects=u?.live?slotConditions(u).filter(e=>mine||!['board','ultimate'].includes(e.id)&&
      (e.id!=='overwatch'||state.phase==='action')):[];
    const cue=u&&stream(u).icon;
    const symbol=visible(cue,1.45)&&!effects.some(e=>e.icon===cue.icon)?cue.icon:'';
    const mark=mine&&u?.live?CaptainHUD.mark(u):'';
    const health=!u?'empty':u.curhp<=u.hp*.1?'critical':u.curhp<=u.hp*.5?'warning':'healthy';
    const royalInk=u?.live&&u.faction==='monarch'?["#39f2da","#ffcb51","#c68aff"][u.royalTint??Succession.tint(u)]:null;
    const key=[state.phase,u?.deployment,u?.id,u?.live,health,mark,symbol,royalInk,u===selection,...effects.map(e=>e.id+e.name)].join('|');
    if(b.dataset.content===key)return;
    b.dataset.content=key;
    b.className=u?'filled'+(selection===u?' active':''):'';
    b.dataset.slotHealth=health;
    b.dataset.alert=health==='critical'?'!!':health==='warning'?'!':'';
    b.toggleAttribute('data-royal-dot',!!royalInk);
    if(royalInk)b.style.setProperty('--royal-ink',royalInk);
    else b.style.removeProperty('--royal-ink');
    b.disabled=u?!u.live:!mine||!canDeployNow(0);
    b.setAttribute('aria-label',(mine?'아군 ':'적군 ')+(u?[u.name,u.live?'선택':'전사',
      health==='critical'?'위급':health==='warning'?'주의':'',...effects.map(e=>e.name),
      mark==='✓'?'명령 예약됨':mark].filter(Boolean).join(' · '):'빈 출격 슬롯 '+(index+1)));
    if(u)b.setAttribute('aria-pressed',String(selection===u));else b.removeAttribute('aria-pressed');
    b.innerHTML=u?(b.dataset.alert?'<i class="rosterAlert" aria-hidden="true">'+b.dataset.alert+'</i>':'')+`<img src="${PortraitArt.url(u.id)}" alt="">${mine?'<i class="orderMark" aria-hidden="true" data-waiting="'+(mark==='미지정')+'">'+(mark==='미지정'?'○':mark)+'</i>':''}`:mine?'<b>＋</b>':'';
    icons.replaceChildren(...effects.map(e=>{
      const button=document.createElement('button');button.type='button';button.dataset.condition=e.id;
      button.dataset.owner=u.deployment;button.className=e.debuff?'negative':'positive';
      button.setAttribute('aria-label',u.name+' · '+e.name);button.innerHTML=icon(e.icon);
      button.onclick=()=>inspectSlotEffect(u,e.id);return button;
    }));
    if(symbol){
      const glyph=document.createElement('i');
      glyph.setAttribute('aria-hidden','true');glyph.innerHTML=icon(symbol);icons.prepend(glyph);
    }
    b.onclick=()=>{
      if(u?.live)showCaptain(u);
      else if(!u&&mine){
        if(canDeployNow(0))showDrawer();
      }
    };
  }
  function update(){
    const left=$('left');
    if(slotState!==state||!fieldSlots||fieldSlots[0][0].row.parentElement!==left.firstElementChild){slotState=state;mount(left)}
    for(const side of [0,1]){
      const units=state.captains.filter(u=>u.side===side&&(u.live||u.curhp<=0&&visible(state.damageCues.get(u),.58)));
      // Keep a final blow at the same position unless a new deployment needs the slot.
      const list=units.length>3?units.filter(u=>u.live):units;
      const rows=fieldSlots[side];
      for(let i=0;i<rows.length;i++){
        const row=rows[i],u=list[i];
        if(u)cues(u);
        portrait(row,u,side,i);readout(row,u);
      }
    }
    refreshSlotEffect();
  }
  return {strike,heal,remote,update};
})();
function updateSlots(){DeploymentHUD.update()}

// Kept separate from the player's carrier menu so this panel cannot place orders.
function inspectEnemyCarrier(){
  hidePanels();uiSound('open');popup='enemyCarrier';
  if(state.corps)return CorpsDock.build(true);
  commandDock('적 캐리어','강화 현황',['전투','채굴','수용량'].map((name,i)=>
    `<div class="enemyLevel"><small>${name}</small><strong></strong><meter min="0" aria-label="${name} 강화"></meter></div>`).join(''));
  const modal=$('modal');modal.classList.add('enemyCarrier');
  modal.insertAdjacentHTML('beforeend','<button class="cmdClose" aria-label="적 캐리어 정보 닫기">×</button>');
  modal.lastElementChild.onclick=hidePanels;syncEnemyCarrier();
}
function syncEnemyCarrier(){
  if(state.corps)return CorpsDock.sync(true);
  const up=state.upgrades[1],modal=$('modal'),key=up.join('|');
  if(modal.dataset.enemyLevels===key&&modal.querySelector('meter[value]'))return;
  modal.dataset.enemyLevels=key;
  modal.querySelectorAll('.enemyLevel').forEach((box,i)=>{
    const limit=CFG.carrierMaxLevel-1;
    if(i===2)box.querySelector('small').textContent='수용량 · '+troopCapacity(1)+'기';
    box.querySelector('strong').textContent='Lv.'+(up[i]+1)+' / '+CFG.carrierMaxLevel;
    const bar=box.querySelector('meter');bar.max=limit;bar.value=up[i];
    bar.setAttribute('aria-valuetext','레벨 '+(up[i]+1)+' / '+(limit+1));
  });
}

const baseHidePanels=hidePanels;
hidePanels=function(){closeSlotEffect();closeEliteInfo();cancelTokenGesture();if(drawer||popup||selectedTag||selection?.mode||!$('battleTools').hidden)uiSound('close');const m=$('modal'),out=m.classList.contains('open')&&popup;const classes=m.className,hadSelection=!!selection;baseHidePanels();if(hadSelection&&state)updateSlots();if(out){m.className=classes;Feedback.leave(m,()=>{m.className='';m.replaceChildren()})}else if(m.dataset.life!=='closing')m.className='';$('aimCancel').hidden=true;$('battleTools').hidden=true;$('tacticsMenu').setAttribute('aria-expanded','false');if(fieldInspection)closeToken()};

let lastHud='',defenseHintMatch;
const scoreMatch=[];
function updateScoreReadouts(final=false){
  for(const side of [0,1]){
    const ore=Math.floor(state.corium[side]),fraction=Math.max(0,Math.min(1,ore/CFG.goal));
    const amount=ore.toLocaleString('ko-KR'),goal=CFG.goal.toLocaleString('ko-KR');
    const score=$('score'+side),fresh=scoreMatch[side]!==state;
    if(fresh){
      score.innerHTML=`<span class="oreRead" role="img"><b></b><small class="oreGoal"></small><i class="resourceGem"></i></span><span class="hullRead" title="캐리어 내구도"><span></span><i></i></span>`;
      scoreMatch[side]=state;
    }
    const oreRead=score.querySelector('.oreRead'),num=oreRead.firstElementChild;
    if(final||fresh||score.dataset.ore!==String(ore)){
      oreRead.querySelector('.oreGoal').textContent='/ '+goal;
      const prev=Number(score.dataset.ore);score.dataset.ore=String(ore);
      oreRead.setAttribute('aria-label',`코리움 ${amount}, 목표 ${goal}`);
      num.style.setProperty('--ore-progress',Math.round(fraction*fraction*100)+'%');Feedback.amount(num,ore,final||fresh);
      if(!final&&!fresh&&ore<prev)Feedback.delta(score,ore-prev);
    }
    const hp=Math.ceil(state.carrierHP[side]);
    if(fresh||score.dataset.hp!==String(hp)){
      const was=Number(score.dataset.hp);score.dataset.hp=String(hp);
      const hull=score.querySelector('.hullRead');hull.firstElementChild.textContent='캐리어 '+hp.toLocaleString('ko-KR');
      hull.lastElementChild.style.setProperty('--hp',hp/state.carrierMaxHP*100+'%');
      if(!final&&!fresh&&hp<was)Feedback.play(hull,[{color:'#ffe3ae'},{color:'inherit'}],350);
    }
  }
}
function updateHUD(){
  globalThis.CoriumFeed.observe(state);
  globalThis.DockWatch?.refresh(state);
  if(!state||state.settlingCommand)return;if(selection&&!selection.live)hidePanels();updateSlots();
  const action=state.phase==='action';
  // The internal action budget is a safety estimate. Only count down a guaranteed window.
  // A response countdown is meaningful only when no finite orders remain.
  const executing=action&&!EnergyHUD.active()&&state.captains.some(u=>u.live&&currentCommand(u)&&currentCommand(u)!=='guard');
  const windowSeconds=action?(EnergyHUD.active()?CFG.action:executing?0:state.responseWindow||state.actionMinimum||0):CFG.command;
  const left=action?Math.max(0,windowSeconds-state.time):state.left;
  const remaining=Math.ceil(Math.max(0,left-1e-8));
  if(drawer)syncHandButton();
  if(popup==='carrier')syncCarrier();
  if(popup==='enemyCarrier')syncEnemyCarrier();
  if(popup==='manifest')syncManifest();
  if(popup==='captain')syncCaptain();
  const section=action?(state.captains.some(u=>u.live&&currentCommand(u)==='move')?1:2):0;
  const readyEnabled=canToggleReady();
  const key=[readyEnabled,stage,...state.carrierHP.map(Math.ceil),section,state.round,state.phase,remaining,CFG.goal,...state.corium,...state.ready,state.pause].join('|');
  $('timefill').style.width=100*Math.min(1,Math.max(0,left)/(windowSeconds||1))+'%';
  if(key===lastHud&&scoreMatch[0]===state)return;lastHud=key;
  FieldMusic.update();
  if(!action&&!['tutorial','friend'].includes(state.matchMode)&&state.phase==='command'&&state.round===2&&defenseHintMatch!==state&&undefendedCampaignDock()){
    defenseHintMatch=state;
    toast('다음 라운드부터 적이 빈 기지를 노립니다 · 엘리트를 출격시키세요');
  }
  const region=$('regionStatus');
  region.textContent=RegionEnvironment.status(state.environment,state.round);region.hidden=!region.textContent;
  updateScoreReadouts();
  for(const side of [0,1]){
    const el=$('score'+side),at=state.lastPlunder[side];
    if(!Feedback.reduced()&&at!=null&&el.dataset.plunder!==String(at)&&state.elapsed-at<.25){
      el.dataset.plunder=String(at);el.animate?.([{color:'#e9b8ff',transform:'scale(1.045)'},{transform:'scale(1)'}],{duration:280});
    }
  }
  const live=action&&!remaining&&!EnergyHUD.active();
  const clock=state.matchMode==='tutorial'&&!action?'제한 없음':live?'진행 중':'00:'+padded(remaining);
  if($('timerText').textContent!==clock)$('timerText').textContent=clock;
  $('hud').dataset.clock=live?'live':action?'response':'plan';
  const phaseName=action?(EnergyHUD.active()||live?'액션':state.actionMinimum?'경계':'스킬 대응'):'커맨드';
  const phaseText=state.matchMode==='tutorial'?(action?'액션':'커맨드'):`R${padded(state.round)}/${CFG.roundLimit} · ${state.pause?'일시정지':phaseName}`;
  if($('phaseLabel').textContent!==phaseText)$('phaseLabel').textContent=phaseText;
  const phaseStep=action?(section===1?'move':'attack'):'command';
  $('hud').dataset.step=phaseStep;
  $('hud').dataset.phase=action?'action':'command';

  const pause=$('pauseBtn'),pauseLabel=state.pause?'재개':'일시정지';
  if(pause.textContent!==pauseLabel)pause.textContent=pauseLabel;
  pause.setAttribute('aria-pressed',String(!!state.pause));
};
// Mounted inside the original command dock, sharing its close, phase,
// keyboard and hand callbacks. A snapshot never owns simulation state.
const CorpsDock=(()=>{
  const art={
    mining:'M3 5q9-5 17 5L16 9 6 20l-2-2L15 8Q9 5 3 5Z',
    guard:'M12 2 3 6v5q0 7 9 11 9-4 9-11V6ZM12 6v12',
    rush:'M2 5h6l7 7-7 7H2l7-7ZM13 5l7 7-7 7',
    fire:'M12 2q6 7 3 10 4-1 3-5c9 12-4 18-11 13q-7-5 0-14l1 6Q12 8 12 2Z',
    control:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5m8-8 5 5-5 5-5-5Z',
    support:'M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z',
    sniper:'M12 1v7m0 8v7M1 12h7m8 0h7M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0M12 11v2',
    mine:'M3 9 8 3h8l5 6-9 12ZM3 9h18M8 3l4 18 4-18',
    ship:'M2 13l10-4 10 4-4 6H6ZM6 11V6h12v5M12 6V2M5 22h14',
    recall:'M5 8h9a6 6 0 0 1 0 12H9M10 3 5 8l5 5',
    more:'M4 14l8-8 8 8M4 20l8-8 8 8'
  };
  const glyph=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+art[k]+'"/></svg>';
  const names={ops:'채굴',buy:'생산',up:'업그레이드',sail:'이동'};
  const size=['','소형','중형','대형'];
  const cost=n=>n==null?'최대':'◆ '+n;
  const txt=(n,v)=>{if(n.textContent!==String(v))n.textContent=v};
  const duties={escort:'호위',intercept:'요격',front:'전선',aid:'지원',push:'진격'};
  function orders(r){
    if(!r.count)return '생산하면 자동으로 전장에 합류합니다';
    if(r.repairing===r.count)return '정비 후 자동으로 복귀합니다';
    const counts={};
    for(const t of state.troops){
      if(t.side!==0||t.role!==r.role||t.hp<=0||t.repairing||!duties[t.duty])continue;
      counts[t.duty]=(counts[t.duty]||0)+1;
    }
    return Object.keys(duties).filter(k=>counts[k]).map(k=>duties[k]+' '+counts[k]).join(' · ')||'전황에 따라 이동합니다';
  }
  const voyage=()=>state.events.find(e=>e.type==='carrier'&&e.side===0)?.site;
  const adjacent=site=>Number.isInteger(site)&&site>=0&&site<4&&!state.site.includes(site)&&Math.abs(site-state.site[0])%2===1;
  function sail(site){
    if(!canPlanCarrier()||!adjacent(site))return;
    const cancel=voyage()===site;
    if(state.matchMode==='friend'){
      FriendField.send(cancel?{type:'cancel',key:'sail'}:{type:'sail',index:site});
      return;
    }
    state.events=state.events.filter(e=>e.type!=='carrier'||e.side!==0);
    if(!cancel)state.events.push({type:'carrier',side:0,site});
    const cancelled=[];
    for(const cp of state.captains){
      if(!cp.live||cp.side!==0)continue;
      const labels=reviewBerthOrders(cp);
      if(labels.length)cancelled.push(cp.name+' '+labels.join('·'));
    }
    updateSlots();uiSound('confirm');sync();
    const message='정박지 '+'ABCD'[site]+(cancel?' 이동 취소':' 이동 예약');
    if(cancelled.length)toast(message+' · '+cancelled.join(', ')+' 예약 취소','error');
    else toast(message);
  }
  let role='mining',owner,key='';
  function build(enemy=false){
    const m=$('modal'),side=enemy?1:0;
    if(owner!==state||!m.classList.contains('open')||m.dataset.life==='closing'){owner=state;role='mining'}
    commandDock('','','');
    m.classList.add('carrierDock','corpsDock');
    if(enemy)m.classList.add('corpsRead');
    const tabs=Object.entries(names).map(([id,n])=>'<button data-carrier-page="'+id+'">'+n+'</button>').join('');
    const rows=TrooperCorps.roles.map(r=>
      '<button data-corps-role="'+r+'"><span class="troopArt">'+glyph(r)+'<img alt="" draggable="false" hidden></span>'+
      '<span class="troopLabel"><b>'+TrooperCorps.labels[r]+'</b><small></small></span><i></i></button>').join('');
    m.innerHTML='<div class="squadPanel"><div class="squadBar">'+
      '<div class="squadTitle">'+glyph('ship')+'<b>'+(enemy?'적 캐리어':'캐리어')+'</b><small data-berth></small></div>'+
      (enemy?'<b class="enemyTitle">병과별 규모 · 분대 수</b>':'<div class="squadTabs" role="group" aria-label="캐리어 명령">'+tabs+'</div>')+
      '<span class="squadBank" data-balance></span>'+
      (enemy?'':'<button data-hand>손패</button>')+
      '<button class="cmdClose" aria-label="캐리어 명령 닫기">×</button></div>'+
      '<div class="squadStrip" role="group" aria-label="병과">'+rows+'</div>'+
      (enemy?'':'<div class="squadTools"></div><div class="squadNote" role="status"></div>')+'</div>';
    const panel=m.querySelector('.squadPanel');
    for(const img of panel.querySelectorAll('img')){
      img.onload=()=>{img.hidden=false;img.previousElementSibling.style.display='none'};
      img.onerror=()=>{img.hidden=true;img.previousElementSibling.style.display=''};
    }
    panel.onclick=e=>{
      const b=e.target.closest('button');if(!b||b.disabled)return;
      if(b.classList.contains('cmdClose'))return hidePanels();
      if(enemy)return;
      if(b.hasAttribute('data-hand'))return showDrawer();
      if(b.hasAttribute('data-sail'))return sail(Number(b.dataset.sail));
      if(b.dataset.carrierPage||b.dataset.corpsRole){
        if(b.dataset.carrierPage)carrierPage=b.dataset.carrierPage;
        if(b.dataset.corpsRole)role=b.dataset.corpsRole;
        uiSound('open');sync();return;
      }
      const action=b.dataset.corpsAction,index=Number(b.dataset.target);
      if(!action)return;
      const chosen=action==='target'?'mining':role;
      const on=action==='target'?!state.corps[0][chosen].targets[index]:undefined;
      if(!TrooperCorps.order(0,chosen,action,index,on))return rejectAction('현재 명령을 확인하세요');
      Feedback.confirm(b);
      uiSound(action==='buy'?'produce':action==='target'||action==='recall'?'route':'upgrade');
      if(state.matchMode!=='friend')updateHUD();
    };
    key='';sync(enemy);
  }
  function layout(n){
    n.dataset.page=carrierPage;
    if(carrierPage==='ops'){
      n.innerHTML=state.mines.map((_,i)=>
        '<button data-corps-action="target" data-target="'+i+'" data-mine="'+i+'"><b>'+glyph('mine')+(i+1)+'번 '+(i?'소형':'대형')+'</b><small data-assigned></small></button>').join('');
    }else if(carrierPage==='sail'){
      n.innerHTML=[...'ABCD'].map((letter,i)=>
        '<button data-sail="'+i+'"><b>'+letter+'</b><small></small></button>').join('');
    }else if(carrierPage==='up'){
      n.innerHTML=['cap','tier'].map(action=>'<button data-corps-action="'+action+'">'+glyph('more')+
        '<span><b>'+(action==='cap'?'분대 증원':'규모 강화')+'</b><small></small></span><em></em></button>').join('');
    }else{
      n.innerHTML='<div class="squadFacts"><b></b><small></small></div>'+
        '<button data-corps-action="buy" data-recruit><b></b><em></em></button>'+
        '<button data-corps-action="recall"><b>'+glyph('recall')+'귀환</b><small></small></button>';
    }
  }
  function sync(enemy=false){
    const m=$('modal'),side=enemy?1:0;
    if(!m.classList.contains('corpsDock'))return build(enemy);
    const data=TrooperCorps.roles.map(k=>TrooperCorps.info(side,k));
    const r=data.find(x=>x.role===(carrierPage==='ops'?'mining':role)),bank=Math.floor(state.corium[side]),vein=state.environment.kind==='vein'?state.environment:null;
    const live=canManageField()&&state.phase==='command'&&!state.ready[side];
    const deploy=canDeployNow(side);
    const manual=r.role==='mining',status=!enemy&&!manual&&carrierPage==='buy'?orders(r):'';
    const route=voyage();
    const next=[enemy,role,carrierPage,...state.site,route,state.phase,live,deploy,bank,vein?.current,vein?.next,status,
      ...data.map(d=>[d.tier,d.level,d.count,d.returnable,d.repairing].join('/')),...r.targets,...r.assigned].join('|');
    if(next===key)return;
    key=next;
    txt(m.querySelector('[data-berth]'),'ABCD'[state.site[side]]);
    const funds=m.querySelector('[data-balance]');txt(funds,'◆ '+bank.toLocaleString('ko-KR'));
    funds.setAttribute('aria-label','보유 코리움 '+bank);
    const strip=m.querySelector('.squadStrip');
    strip.hidden=!enemy&&!['buy','up'].includes(carrierPage);
    if(!strip.hidden)for(const d of data){
      const b=m.querySelector('[data-corps-role="'+d.role+'"]');
      if(enemy)b.disabled=true;
      else b.setAttribute('aria-pressed',String(role===d.role));
      b.setAttribute('aria-label',d.label+' '+size[d.tier]+' · '+d.count+' / '+d.cap+'분대'+
        (d.repairing?' · 귀환·정비 '+d.repairing+'분대':''));
      txt(b.querySelector('small'),d.count+' / '+d.cap);
      txt(b.querySelector('i'),size[d.tier][0]);
      b.dataset.tier=d.tier;
      const img=b.querySelector('img'),url='./assets/three/squads/'+state.teams[side]+'-'+d.role+'-'+d.tier+'.webp?rev=1796';
      if(img.getAttribute('src')!==url)img.src=url;
    }
    if(enemy)return;
    for(const b of m.querySelectorAll('[data-carrier-page]'))b.setAttribute('aria-pressed',String(b.dataset.carrierPage===carrierPage));
    m.querySelector('[data-hand]').disabled=!deploy;
    const n=m.querySelector('.squadTools');
    if(n.dataset.page!==carrierPage)layout(n);
    const label=r.label+' '+size[r.tier],count=r.size+'기',note=m.querySelector('.squadNote');
    let detail='';
    if(carrierPage==='ops'){
      for(const b of n.querySelectorAll('[data-target]')){
        const i=Number(b.dataset.target),assigned=r.assigned[i];
        b.disabled=!live;b.setAttribute('aria-pressed',String(r.targets[i]));
        const phase=vein?.current===i?'공명 ':vein?.next===i?'다음 ':'';
        txt(b.querySelector('small'),phase+assigned+'분대');
        b.setAttribute('aria-label',coriumMineName(i)+' · '+phase+assigned+'분대');
      }
      const goals=r.targets.filter(Boolean).length;
      detail='채굴 '+r.count+' / '+r.cap+'분대　·　'+(!goals?'채굴할 광산을 선택하세요':
        goals>r.count-r.repairing?'분대가 부족하면 마지막 선택을 우선합니다':'선택한 광산에 자동 분배합니다');
    }else if(carrierPage==='sail'){
      for(const b of n.querySelectorAll('[data-sail]')){
        const i=Number(b.dataset.sail),pending=route===i,valid=adjacent(i);
        b.disabled=!live||!valid;
        b.setAttribute('aria-pressed',String(pending));
        b.dataset.berthState=pending?'pending':i===state.site[0]?'home':i===state.site[1]?'enemy':valid?'open':'far';
        txt(b.querySelector('small'),{home:'현재 위치',enemy:'적 캐리어',far:'이동 불가',open:'이동 예약',pending:'예약 취소'}[b.dataset.berthState]);
      }
      detail=route==null?'이웃한 빈 정박지를 선택하세요':'정박지 '+'ABCD'[route]+' 이동 예약　·　다시 누르면 취소합니다';
    }else if(carrierPage==='up'){
      const cap=n.querySelector('[data-corps-action="cap"]'),tier=n.querySelector('[data-corps-action="tier"]');
      txt(cap.querySelector('small'),r.capCost==null?'최대 10분대':r.cap+' → '+[3,6,10][r.level]+'분대');
      txt(tier.querySelector('small'),r.tierCost==null?'대형 1기':size[r.tier]+' '+count+' → '+size[r.tier+1]+' '+(r.size-1)+'기');
      for(const [b,p] of [[cap,r.capCost],[tier,r.tierCost]]){
        txt(b.querySelector('em'),cost(p));b.disabled=!live||p==null||bank<p;
        b.classList.toggle('lack',p!=null&&bank<p);
      }
      detail=r.label+' 병과만 적용　·　증원은 최대 분대 수, 강화는 분대당 전력을 높입니다';
    }else{
      txt(n.querySelector('.squadFacts b'),label+'　·　1분대 '+count);
      txt(n.querySelector('.squadFacts small'),'1기 체력 '+r.hp+(r.range?'　공격 '+r.atk+'　사거리 '+r.range:'　채굴·운반 전용'));
      const b=n.querySelector('[data-recruit]');
      txt(b.querySelector('b'),'1분대 생산');txt(b.querySelector('em'),cost(r.cost));
      b.disabled=!deploy||r.count>=r.cap||bank<r.cost;b.classList.toggle('lack',bank<r.cost);
      const back=n.querySelector('[data-corps-action="recall"]');
      back.disabled=!live||!r.returnable;
      txt(back.querySelector('small'),r.returnable+'분대 · 체력 50% 이하');
      back.setAttribute('aria-label','아군 캐리어로 귀환 · 체력 50% 이하 '+r.returnable+'분대');
      detail=bank<r.cost&&r.count<r.cap?'코리움 '+(r.cost-bank)+' 부족':
        !manual?'AI 자동 교전　·　'+status:r.count>=r.cap?
        (r.capCost==null?'최대 분대 수에 도달했습니다':'정원 도달　·　업그레이드에서 분대를 증원하세요'):
        r.targets.some(Boolean)?'생산 후 선택한 광산으로 이동합니다':'광산을 선택할 때까지 대기합니다';
      if(r.repairing)detail+='　·　정비 '+r.repairing+'분대';
      if(!live&&deploy)detail+='　·　귀환은 커맨드에서';
    }
    txt(note,live||carrierPage==='buy'&&deploy?detail:deploy?'액션 중에는 생산과 손패 출격만 가능합니다':state.ready[0]?'준비를 취소하면 명령할 수 있습니다':'현재 명령할 수 없습니다');
  }
  return {build,sync,sail};
})();

let carrierPage='ops',carrierReadout='';
function showCarrier(){
  if(!state)return;
  hidePanels();uiSound('open');popup='carrier';carrierPage='ops';renderCarrier();
}
function commandDock(identity,summary,actions){
  const m=$('modal'),opening=!m.classList.contains('open')||m.dataset.life==='closing';m.className='open actionDock';if(opening)Feedback.open(m);
  m.innerHTML=`<div class="commandName"><small>${summary}</small><strong>${identity}</strong></div><div class="commandActions">${actions}</div>`;
}
function renderCarrier(){
  if(popup!=='carrier')return;
  if(state.corps)return CorpsDock.build();
  const routes=state.mineSelection[0],ops=carrierPage==='ops';
  const tabs='<div class="carrierTabs">'+[['ops','운용'],['up','강화']].map(([id,name])=>
    `<button data-carrier-page="${id}" aria-pressed="${id===carrierPage}">${name}</button>`).join('')+'</div>';
  const recruit='<button data-recruit><b>트루퍼 생산</b><small></small></button>';
  const routeButtons=routes.map((v,i)=>
    `<button data-mine="${i}" aria-pressed="${v}" aria-describedby="mineRouteHint"><b>${i+1}</b><small data-assigned></small></button>`).join('');
  const routeHint='<small id="mineRouteHint">경로 변경 시 채굴 재시작</small>';
  const tools=ops?recruit+'<div class="mineRoutes">'+routeButtons+routeHint+'</div><button data-hand>손패</button>':
    ['전투','채굴','수용량'].map((name,i)=>`<button data-up="${i}"><b>${name} <span></span></b><small></small><em></em></button>`).join('');
  commandDock('캐리어','정박지 '+ 'ABCD'[state.site[0]],tabs+'<div class="carrierTray">'+tools+'</div>');
  const modal=$('modal');modal.classList.add('carrierDock');
  modal.insertAdjacentHTML('beforeend','<button class="cmdClose" aria-label="캐리어 명령 닫기">×</button>');
  modal.lastElementChild.onclick=hidePanels;
  modal.querySelector('.commandName').insertAdjacentHTML('beforeend','<small data-crew></small>');
  for(const button of modal.querySelectorAll('[data-carrier-page]'))button.onclick=()=>{
    carrierPage=button.dataset.carrierPage;uiSound('open');renderCarrier();
  };
  if(ops){
    modal.querySelector('[data-hand]').onclick=showDrawer;
    modal.querySelector('[data-recruit]').onclick=()=>{
      if(!produceTrooper(0))return rejectAction('정원·비용 확인');
      if(state.matchMode==='friend')return true;
      Feedback.confirm(modal.querySelector('[data-recruit]'));uiSound('produce');toast('트루퍼 1기 출격');updateHUD();
    };
    for(const button of modal.querySelectorAll('[data-mine]'))button.onclick=()=>{
      const i=Number(button.dataset.mine);setMineRoute(0,i,!routes[i]);Feedback.confirm(button);uiSound('route');button.setAttribute('aria-pressed',String(routes[i]));syncCarrier();
    };
  }else for(const button of modal.querySelectorAll('[data-up]'))button.onclick=()=>{
    const index=Number(button.dataset.up);
    if(!applyTrooperUpgrade(0,index))return rejectAction('강화 비용·레벨 확인');
      if(state.matchMode==='friend')return true;
    Feedback.confirm(button);uiSound('upgrade');toast(['전투 강화 완료','채굴 강화 완료','캐리어 수용량 확장'][index]);updateHUD();
  };
  carrierReadout='';syncCarrier();
}
function syncCarrier(){
  if(state.corps)return CorpsDock.sync();
  const modal=$('modal'),count=activeTroops(0).length,cap=troopCapacity(0),money=state.corium[0],up=state.upgrades[0];
  const assigned=carrierPage==='ops'?state.mines.map(()=>0):[];
  if(assigned.length)for(const t of state.troops)if(!t.side&&t.hp>0&&t.mine!=null)assigned[t.mine]++;
  const loads=assigned.map((_,i)=>mineLoad(state,0,i));
  const vein=storyBattle()&&state.environment.kind==='vein'?state.environment:null;
  const key=[state.phase,carrierPage,vein?.current,vein?.next,count,cap,money,...up,...assigned,...loads.map(l=>l.loss),state.pause].join('|');
  if(key===carrierReadout)return;
  carrierReadout=key;
  modal.querySelector('[data-crew]').textContent=`트루퍼 ${count}/${cap} · Lv.${1+up[2]}`;
  const cost=state.economy.recruitCost,recruit=modal.querySelector('[data-recruit]');
  if(recruit){
    for(const button of modal.querySelectorAll('[data-mine]')){
      const i=Number(button.dataset.mine);
      const load=loads[i];
      const phase=vein?.current===i?'공명':vein?.next===i?'다음':'';
      const title=button.querySelector('b');
      title.textContent=(phase?phase+' ':'')+(i+1);
      title.classList.toggle('routePhase301',!!phase);
      button.querySelector('[data-assigned]').textContent=assigned[i]+'기';
      button.classList.toggle('congested',load.loss>0);
      button.title=load.loss?'혼잡한 칸의 채굴 속도 −'+load.loss+'% · 다른 광산도 선택해 분산하세요':'한 칸에서 3기까지 정상 속도로 채굴합니다';
      button.disabled=!canManageField();
      button.setAttribute('aria-label',(phase?phase+' · ':'')+`${coriumMineName(i)} 경로 · ${coriumMineYield(i)} 코리움 · ${load.capacity}칸 · 배정 ${assigned[i]}기 · 감속 ${load.loss}%`);
    }
    modal.querySelector('[data-hand]').disabled=state.phase!=='command';
    recruit.disabled=state.phase!=='command'||!canManageField()||count>=cap||money<cost;
    recruit.querySelector('small').textContent=`◇${cost}`+(count>=cap?' · 정원':money<cost?' · 자원 부족':'');
    return;
  }
  for(const button of modal.querySelectorAll('[data-up]')){
    const i=Number(button.dataset.up),price=troopUpgradePrice(0,i);
    button.disabled=!canManageField()||price==null||money<price;
    button.querySelector('span').textContent='Lv.'+(up[i]+1)+'/'+CFG.carrierMaxLevel;
    button.querySelector('small').textContent=price==null?'최대 레벨':i===2?`${cap} → ${state.economy.capacity[up[2]+1]}기`:i===1?'채굴 속도 +12%p':`HP +${state.economy.trooperCombat.hpPerLevel} · 트루퍼전 공격 +${trooperAttackPower(2)} · 방어 +2%p`;
    button.querySelector('em').textContent=price==null?'':`◇${price}`+(money<price?' · 부족':'');
  }
}
function focusPendingElite(randomFirst=false){
  const pending=state.captains.filter(u=>u.side===0&&u.live&&!hasFieldOrder(u));
  if(!pending.length){hidePanels();return}
  // UI selection has its own entropy and never consumes the simulation RNG.
  const index=randomFirst&&pending.length>1?Math.floor(crypto.getRandomValues(new Uint32Array(1))[0]/4294967296*pending.length):0;
  Feedback.order(pending[index],'focus');showCaptain(pending[index]);
}
function showCaptain(cp){hidePanels();uiSound('open');selection=cp;popup='captain';renderCaptain();updateSlots()}
let eliteInfo='',eliteInfoKey='',eliteAnchor;
function commandSkillState(u,id,status){
  const name=status.name;
  if(name==='COOLDOWN')return status.remaining?status.remaining+'R 후 사용':'액션 대기';
  if(u.side)return '적군';
  if(name==='QUEUED')return FieldAbilities.skillFor(u,id)?.target==='self'?'예약됨 · 탭해 취소':'끌어 변경 · 탭 취소';
  if(name==='CASTING')return '시전 중';
  if(name==='BASE LOCKED')return '베이스 밖에서 사용';
  if(name==='PHASE LOCKED'){
    if(EnergyHUD.active()&&CoriumEnergy.stunned(u))return '기절 중';
    if(FieldAbilities.isAutomatic(id)&&state.phase!=='action')return '액션 전용';
    if(RolePassives.suppressed(u))return '제압 중';
    if(SeasonActives.current(u,'bind'))return '속박 중';
    return '사용 대기';
  }
  if(name==='READY'&&FieldAbilities.isAutomatic(id))return id==='C09'?'탭해 긴급 회피':'탭하면 자동 시전';
  if(name==='READY')return state.phase==='command'?'탭·끌어 예약':'탭·끌어 시전';
  return '';
}
function activeDescription(u,id){
  const s=FieldAbilities.skillFor(u,id);
  if(!s)return '';
  const live=u.live&&state?.captains?.includes(u);
  const status=live?FieldAbilities.status(u,id,!u.side&&state.phase==='command'):null;
  const auto=id!=='C09'&&(!live||EnergyHUD.active());
  const note=auto?(live&&state.phase==='action'?'자동 · '+EnergyHUD.condition(u).replace('자동','충전 중'):'자동 시전'):status&&commandSkillState(u,id,status);
  const bonus={mark:'피해 +',cover:'피해 −',boost:'공격력 +',overdrive:'공격력 +'}[s.effect];
  const delayed=['flash','fuse','orbital','bomb','bell'].includes(s.effect);
  const stats=[
    s.range?'사거리 '+(s.effect==='rescue'?'2~':'')+s.range:'',s.radius?'반경 '+s.radius:'',
    s.power?(bonus?bonus+Number((s.power*100).toFixed(2))+'%':'공격력 ×'+s.power):'',
    s.id==='FM01'?'밟을 때까지':s.duration?(delayed?'발동 ':'')+s.duration+(s.durationUnit==='turn'?'턴':'초'):'',
    auto?'에너지 100':('재사용 '+s.cooldownRounds+'R')
  ].filter(Boolean).map(v=>'<span>'+v+'</span>').join('');
  const label=note||(FieldAbilities.isAutomatic(id)?'액션 전용':s.category);
  return '<div class="battleSkill"><div><b>'+s.name+'</b><span>'+(label||'')+'</span></div>'+
    '<p>'+(auto?EnergyHUD.detail(s):s.brief||s.description)+'</p><small>'+stats+'</small></div>';
}
function instantTap(cp,button,id){
  if(cp!==selection||popup!=='captain'||!canManageField()||state.phase!=='action')return;
  const focused=document.activeElement===button;
  const cancel=$('aimCancel');
  cp.mode=null;cp.targetSkillId=null;pointer.preview=null;
  cancel.hidden=true;
  delete cancel.dataset.skill;
  delete cancel.dataset.drag;
  delete cancel.dataset.forecast;
  if(!FieldAbilities.playerSkill(0,cp,null,id)){
    rejectAction(id==='C09'?'회피할 빈칸 없음':'대상 없음');
    return;
  }
  finishTargeting(cp);
  if(focused)$('modal').querySelector('[data-skills="'+id+'"]')?.focus({preventScroll:true});
}
function skillAimLabel(s){
  if(FieldAbilities.isAutomatic(s.id))return s.name+' · 자동 시전';
  const target={
    dash:'직선 빈칸',breakthrough:'다른 아군의 표식',
    oath:'호위할 아군',swap:'교대할 아군',evac:'후송할 아군',relay:'다른 아군 기사',
    crossfire:'사거리 겹친 적',bloom:'정화할 아군',pull:'끌어올 적',push:'밀어낼 적'
  }[s.effect]||{tile:'빈칸',enemy:'적',ally:'아군',area:'중심 칸'}[s.target]||'대상';
  return s.name+' · '+target+' 선택';
}
function passiveRows(u,passiveId=null){
  return FieldAbilities.list(u).filter(p=>!passiveId||p.id===passiveId).map(p=>`<div class="passiveRow">${icon(p.icon)}<div><b><small class="passiveLayer">${{faction:'세력',role:'병과',personal:'개인'}[p.scope]}</small> ${p.name}</b><p>${descriptionLines(p.describe(FieldAbilities.settings(u),u))}</p></div></div>`).join('');
}
function closeEliteInfo(){
  $('elitePopover')?.remove();
  eliteAnchor?.setAttribute('aria-expanded','false');
  eliteAnchor?.removeAttribute('aria-describedby');
  eliteInfo='';eliteInfoKey='';eliteAnchor=null;
}
function infoContent(cp){
  if(eliteInfo==='ultimate')return CaptainHUD.info(cp);
  if(eliteInfo==='passive')return passiveRows(cp);
  if(eliteInfo.startsWith('active/')){
    const id=eliteInfo.slice(7);
    if(id==='P'+cp.id){
      const s=FieldAbilities.skillFor(cp,id);
      if(s)return '<div class="battleSkill"><div><b>'+s.name+'</b></div><p>'+s.description+'</p>'+
        (cp.battleLevel?'<p>스킬 '+(1+Math.floor((cp.battleLevel-1)/3))+'단계 · 위력 +'+(15*Math.floor((cp.battleLevel-1)/3))+'% · '+(cp.battleLevel===10?'최대 강화':'Lv.'+(4+3*Math.floor((cp.battleLevel-1)/3))+'에 강화')+'</p>':'')+'</div>';
    }
    return activeDescription(cp,id)+(id!=='C09'&&EnergyHUD.active()?
      '<p class="energyHint">액션 중 시간·공격·피격으로 충전<br>100이 되면 조건을 만족할 때 자동 발동</p>':'');
  }
  const rows=[['hp','체력'],['atk','공격력'],['defense','경계 시 방어력'],['mov','이동력'],['rng','사거리'],['spd','공속']];
  return rows.map(([key,label])=>{
    const initial=key==='hp'?cp.baseHealth785:key==='atk'?cp.baseAttack785:cp[key];
    const current=key==='hp'?cp.hp:FieldAbilities.stat(cp,key);
    const format=n=>key==='spd'?displayAttackSpeed(n):Number((n*(key==='defense'?100:1)).toFixed(2));
    const base=format(initial??cp[key]);
    const diff=Number((Number(format(current))-Number(base)).toFixed(2));
    const value=base+(key==='defense'?'%':'');
    const delta=diff?'<em class="'+(diff>0?'buff':'debuff')+'">'+(diff>0?'+':'')+diff+(key==='defense'?'%':'')+'</em>':'';
    return '<div class="statLine"><span>'+label+'</span><b>'+value+delta+'</b></div>';
  }).join('');
}
function placeEliteInfo(){
  const el=$('elitePopover');if(!el||!eliteAnchor)return;
  const anchor=eliteAnchor.getBoundingClientRect(),box=el.getBoundingClientRect();
  el.style.left=Math.max(6,Math.min(innerWidth-box.width-6,anchor.left+anchor.width/2-box.width/2))+'px';
  const gap=Math.max(8,Math.min(32/3,innerHeight*.065/3));
  const ceiling=$('modal').getBoundingClientRect().top-gap;
  el.style.top=Math.max(5,ceiling-box.height)+'px';
}
function openEliteInfo(kind,anchor){
  closeEliteInfo();
  eliteInfo=kind;eliteAnchor=anchor;anchor.setAttribute('aria-expanded','true');
  const box=document.createElement('section');box.id='elitePopover';box.setAttribute('aria-label',anchor.getAttribute('aria-label'));
  if(!kind.startsWith('active/')){box.setAttribute('role','tooltip');anchor.setAttribute('aria-describedby',box.id)}
  $('app').append(box);syncCaptain();Feedback.play(box,[{opacity:.82,translate:'0 3px'},{opacity:1,translate:'0 0'}],120);uiSound('open');
}
function dismissEliteInfo(event){
  if(!eliteInfo||event.target.closest('#elitePopover,[data-info-elite]'))return;
  if(eliteInfo.startsWith('active/')&&event.target.closest('[data-skills]'))return;
  closeEliteInfo();
}
document.addEventListener('pointerdown',dismissEliteInfo,true);
document.addEventListener('click',dismissEliteInfo,true);
document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&eliteAnchor?.hasAttribute('data-info-elite')){
    event.stopImmediatePropagation();closeEliteInfo();
  }
},true);
window.addEventListener('resize',()=>LandscapeGate.blocked()?closeEliteInfo():placeEliteInfo());
function bindEliteInfo(button){
  const kind=button.dataset.infoElite,active=eliteInfo===kind;
  button.setAttribute('aria-expanded',String(active));
  if(active){
    // The command dock is rebuilt when the phase changes. Keep the same panel.
    eliteAnchor=button;button.setAttribute('aria-describedby','elitePopover');
    placeEliteInfo();
  }
  button.onclick=()=>eliteInfo===kind?closeEliteInfo():openEliteInfo(kind,button);
}
function orderStrip(dock,unit,scene,resolveSkill){
  let strip=dock.querySelector('.orderStrip');
  const keys=scene.phase==='command'&&scene.winner==null&&scene.matchMode!=='tutorial'&&
    unit.live&&unit.side===0&&!unit.mode?unit.commands:null;
  if(!keys?.length){
    strip?.remove();
    return;
  }
  const steps=unit.route?.length||0;
  const signature=[unit.id,steps,unit.order?.structure||'',...keys].join('|');
  if(strip?.dataset.sequence===signature)return;
  const doc=dock.ownerDocument;
  if(!strip){
    strip=doc.createElement('div');
    strip.className='orderStrip';
    strip.setAttribute('role','status');
    strip.setAttribute('aria-atomic','true');
    dock.append(strip);
  }
  const fragments=[],words=[];
  for(const key of keys){
    let label,kind=key;
    if(key==='guard')label='경계';
    else if(key==='move')label=steps?'이동 '+steps+'칸':'제자리';
    else if(key==='withdraw')label='철수';
    else if(key==='attack')label=unit.order?.structure==='carrier'?'캐리어 공격':
      unit.order?.structure==='rock'?'바위 공격':'공격';
    else if(key.startsWith('skill/')){
      label=resolveSkill(unit,key.slice(6))?.name||'스킬';kind='skill';
    }else continue;
    if(words.length){
      const arrow=doc.createElement('i');
      arrow.setAttribute('aria-hidden','true');arrow.textContent='→';fragments.push(arrow);
    }
    const node=doc.createElement('span');
    node.dataset.step=kind;node.textContent=label;fragments.push(node);words.push(label);
  }
  if(!words.length){strip.remove();return}
  strip.replaceChildren(...fragments);strip.dataset.sequence=signature;
  strip.setAttribute('aria-label','예약 순서 '+words.join(', '));
}
// Commands have their own controls: no skill reservation or drag-to-aim.
const ActionDock786=(()=>{
  function buttons(u){
    if(u.side||state.phase!=='action')return '';
    return [['evade','긴급 회피','skill-C09'],['pursue','추격','pursue786']]
      .map(([key,label,symbol])=>'<button type="button" data-action-command="'+key+'" aria-label="'+label+'">'+
        CaptainHUD.dial(symbol,'commandRemaining')+'<span>'+label+'</span></button>').join('');
  }
  function sync(u,panel){
    for(const b of panel.querySelectorAll('[data-action-command]')){
      const evade=b.dataset.actionCommand==='evade';
      const status=evade?FieldAbilities.status(u,'C09'):null;
      const left=evade?(status.remaining||0):pursuitLeft786(u);
      const ready=evade?status.name==='READY':canPursue786(u);
      const label=left?left+'라운드 후 사용':evade?commandSkillState(u,'C09',status):
        ready?'공격하던 적 추격 · 재사용 3라운드':
        !u.autoShotsLeft?'공격 소진':!u.autoMoveLeft?'이동력 소진':
        !pursuitTarget786(u)?'추격할 대상 없음':'지금은 이동 불가';
      const next=left?'COOLDOWN':ready?'READY':'LOCKED';
      if(b.dataset.status!==next)b.dataset.status=next;
      b.disabled=!ready;
      if(b.title!==label){b.title=label;b.setAttribute('aria-description',label)}
      const em=b.querySelector('em'),n=left?String(left):'';
      if(em.textContent!==n)em.textContent=n;
      if(em.hidden!==!left)em.hidden=!left;
      if(left)b.style.setProperty('--charge',120*(3-left)+'deg');
      b.classList.toggle('pursuing',!evade&&!!u.chase786&&u.autoShotsLeft>0);
    }
  }
  function bind(panel){
    for(const button of panel.querySelectorAll('[data-action-command]')){
      button.onclick=()=>{
        const u=selection;
        if(!u?.live||u.side||popup!=='captain'||state.phase!=='action'||!canManageField()||button.disabled)return;
        closeEliteInfo();
        if(button.dataset.actionCommand==='evade')return instantTap(u,button,'C09');
        if(!pursue786(u)){sync(u,panel);return}
        if(state.matchMode!=='friend')finishTargeting(u);
      };
    }
  }
  return {buttons,sync,bind};
})();

function syncCaptain(){
  const cp=selection;
  if(!cp?.live){hidePanels();return}
  const m=$('modal'),rank=m.querySelector('[data-battle-level]');if(!rank)return;
  const value='Lv. '+(cp.battleLevel||1);
  if(rank.textContent!==value)rank.textContent=value;
  const first=state.phase==='action'?(cp.actionIndex||0):0;
  for(const button of m.querySelectorAll('[data-mode],[data-skills]')){
    const key=button.dataset.mode||'skill/'+button.dataset.skills;
    const index=cp.side===0?(cp.commands?.indexOf(key,first)??-1):-1;
    const label=button.dataset.baseLabel??=(button.getAttribute('aria-label')||{move:'이동',attack:'공격',guard:'경계'}[key]||key);
    const order=EnergyHUD.active()||index<0||key==='guard'?'':String(index-first+1);
    if(key==='guard'||EnergyHUD.active()&&button.dataset.mode)button.setAttribute('aria-pressed',String(index>=0));
    button.classList.toggle('executing',state.phase==='action'&&index===first&&cp.actionAt!=null);
    if((button.dataset.order||'')!==order){
      if(order)button.dataset.order=order;else delete button.dataset.order;
      button.setAttribute('aria-label',order?order+'번째 '+label:label);
    }
  }
  m.querySelector('.commandActions')?.toggleAttribute('data-action',state.phase==='action');
  CaptainHUD.sync(cp,m);
  if(EnergyHUD.active()){EnergyHUD.sync(cp,m);ActionDock786.sync(cp,m)}
  if(EnergyHUD.active())EnergyHUD.orderLine(m,cp,state);
  else orderStrip(m,cp,state,(unit,id)=>FieldAbilities.skillFor(unit,id));
  if(!cp.side){
    for(const mode of ['attack','guard']){
      const button=m.querySelector('[data-mode="'+mode+'"]');
      if(!button)continue;
      const locked=inOrderBerth(cp,mode==='attack'?attackOrigin(cp):cp);
      button.disabled=!canPlan(cp)||locked&&!button.dataset.clear;
      button.title=button.dataset.clear?'예약 취소':locked?'기지 밖에서 공격 가능':'';
    }
  }
  for(const btn of m.querySelectorAll('[data-skills]')){
    const s=FieldAbilities.status(cp,btn.dataset.skills,cp.side===0&&state.phase==='command');
    if(btn.dataset.status==='COOLDOWN'&&s.name==='READY'){Feedback.confirm(btn);audio('recharge')}
    if(btn.dataset.status!==s.name){
      btn.dataset.status=s.name;
      if(s.name==='CASTING')Feedback.confirm(btn);
    }
    if(s.name==='COOLDOWN')btn.style.setProperty('--charge',s.progress*360+'deg');
    const badge=btn.querySelector('em'),remaining=String(s.remaining??'');
    if(badge.textContent!==remaining)badge.textContent=remaining;
    const note=commandSkillState(cp,btn.dataset.skills,s);
    if(btn.getAttribute('aria-description')!==note){
      btn.setAttribute('aria-description',note);
      btn.title=note;
    }
  }
  if(eliteInfo){
    const key=[eliteInfo,state.phase,state.round,eliteAnchor?.dataset.status,eliteAnchor?.dataset.conditionState,cp.curhp,cp.hp,FieldAbilities.stat(cp,'atk'),FieldAbilities.stat(cp,'defense'),FieldAbilities.stat(cp,'mov'),FieldAbilities.stat(cp,'rng'),FieldAbilities.stat(cp,'spd'),cp.personalPassives?.join('/')].join('|');
    if(key!==eliteInfoKey){eliteInfoKey=key;$('elitePopover').innerHTML=infoContent(cp);placeEliteInfo()}
  }
}
function renderCaptain(){
  if(popup!=='captain'||!selection)return;
  if(!eliteAnchor?.hasAttribute('data-info-elite'))closeEliteInfo();
  const cp=selection,editable=cp.side===0&&canPlan(cp);
  const actions='<button data-info-elite="stats" aria-label="상세 스탯">'+icon('stats')+'<span>스탯</span></button><button data-info-elite="passive" aria-label="보유 패시브">'+icon(FieldAbilities.list(cp)[0]?.icon||'guard')+'<span>특성</span></button>'+
    ['move','attack','guard'].map((mode,i)=>`<button data-mode="${mode}" ${editable?'':'disabled'}>${mode==='attack'?CaptainHUD.dial('strike','strikeRemaining'):icon(mode)}<span>${['이동','공격','경계'][i]}</span></button>`).join('')+
    (EnergyHUD.active()?ActionDock786.buttons(cp)+EnergyHUD.chip(cp):'')+
    FieldAbilities.activeList(cp).filter(s=>!EnergyHUD.active()&&state.matchMode!=='tutorial').map(s=>`<button data-skills="${s.id}" aria-label="${s.name||s.id}"><i>${icon(s.icon||'spark')}<em></em></i><span>${s.name||s.id}</span></button>`).join('')+
    CaptainHUD.action(cp);
  commandDock(cp.name,CaptainHUD.identity(cp),actions);
  const modal=$('modal');modal.classList.add('eliteDock');modal.classList.toggle('enemyDock',!!cp.side);
  modal.querySelector('.commandName').insertAdjacentHTML('beforebegin',`<button type="button" class="commandPortrait" aria-haspopup="dialog" aria-label="${cp.name} 토큰 살펴보기"><img alt="" draggable="false" src="${PortraitArt.url(cp.id)}"></button>`);
  if(EnergyHUD.active()){
    const attack=modal.querySelector('[data-mode=attack]');
    attack.querySelector('span').textContent=cp.order?.siegeRound!=null||!cp.side&&siegeOrigin785(cp)?'포격':'공격';
    attack.setAttribute('aria-label','공격');
    attack.setAttribute('aria-description',attack.querySelector('span').textContent==='포격'?'도착 후 적 캐리어 포격':'지정 칸만 공격 · 빈칸은 적 진입 대기');
    const move=modal.querySelector('[data-mode=move]');
    move.innerHTML=CaptainHUD.dial('move','moveRemaining')+'<span>이동</span>';
    move.setAttribute('aria-label','이동');
    move.setAttribute('aria-description','이동 후 적에게 접근해 공격');
  }
  const portrait=modal.querySelector('.commandPortrait');
  // A phase change rebuilds the dock while its token dialog can still be open.
  if(fieldInspection&&returnFocus?.matches('.commandPortrait'))returnFocus=portrait;
  portrait.onclick=()=>{
    closeEliteInfo();
    portrait.focus({preventScroll:true});
    inspectToken(cp.id,null,cp.side);
  };
  modal.querySelector('.commandName').insertAdjacentHTML('beforeend','<small data-battle-level></small>');
  modal.querySelectorAll('[data-info-elite]').forEach(bindEliteInfo);
  CaptainHUD.bind(cp,modal);
  ActionDock786.bind(modal);
  for(const button of modal.querySelectorAll('[data-skills]'))button.onclick=()=>{
    const id=button.dataset.skills,s=FieldAbilities.skillFor(cp,id);
    if(!cp.side&&canPlan(cp)&&cp.commands?.includes('skill/'+id)){
      CaptainHUD.cancel(cp,'skill/'+id);finishTargeting(cp);return;
    }
    if(cp.side||!['READY','TARGETING'].includes(FieldAbilities.status(cp,id,state.phase==='command').name)){
      if(eliteInfo==='active/'+id)closeEliteInfo();else openEliteInfo('active/'+id,button);
      return;
    }
    closeEliteInfo();
    if(FieldAbilities.isAutomatic(id))return instantTap(cp,button,id);
    if(s.target==='self'){if(FieldAbilities.playerSkill(0,cp,cp,id))finishTargeting(cp);
      else if(s.effect==='sap')rejectAction(cp.curhp<=cp.hp*.10?'체력 10% 초과 필요':'2칸 내 부상 아군 없음');
      else if(s.effect==='overdrive')rejectAction('체력 12% 초과 필요');
      else rejectAction('지금은 시전 불가')}
    else{
      const aiming=cp.mode==='skill'&&cp.targetSkillId===id;
      cp.mode=aiming?null:'skill';cp.targetSkillId=aiming?null:id;
      if(!aiming){modal.className='';popup=''}
      delete $('aimCancel').dataset.forecast;$('aimCancel').dataset.skill=id;$('aimCancel').hidden=!cp.mode;$('aimCancel').textContent=skillAimLabel(s);pointer.preview=null;if(cp.mode)uiSound('select');
    }
  };
  for(const b of modal.querySelectorAll('[data-mode]')){
    const move=b.dataset.mode==='move',guard=b.dataset.mode==='guard';
    const ordered=move?(cp.route.length||cp.holdOrdered):cp.order?.kind===(guard?'guard':'attack');
    if(editable&&ordered){
      b.title='예약 취소';b.dataset.clear=b.dataset.mode;
      b.setAttribute('aria-description','다시 탭해 예약 취소');
    }
    b.onclick=()=>{
      if(!editable||!canPlan(cp))return;
      if(ordered){CaptainHUD.cancel(cp,b.dataset.mode);renderCaptain();updateSlots();uiSound('confirm');return}
      if(!move&&!guard&&EnergyHUD.active()&&siegeOrigin785(cp)){
        if(planHullAttack(cp))finishTargeting(cp);
        return;
      }
      if(guard){planGuard(cp);renderCaptain();updateSlots();Feedback.confirm(modal.querySelector('[data-mode=guard]'));uiSound('guardOrder');return}
      closeEliteInfo();pointer.preview=null;cp.mode=b.dataset.mode;modal.className='';popup='';uiSound('select');
      const cancel=$('aimCancel');delete cancel.dataset.skill;cancel.dataset.intent=b.dataset.mode;
      cancel.hidden=false;cancel.textContent=EnergyHUD.active()?EnergyHUD.aimLabel(cp,move):move?'이동할 칸 선택　×':'공격 대상·칸 선택　×';
    };
  }
  syncCaptain();
}
(function skillGestures(){
  let contact=null,suppress=null;
  const surface=document.documentElement;
  const cancel=$('aimCancel');
  const available=g=>state===g.scene&&state.round===g.round&&state.phase===g.phase&&state.winner===null&&
    !state.pause&&!state.settlingCommand&&!LandscapeGate.blocked()&&g.unit===selection&&g.unit.live&&
    g.unit.deployment===g.deployment&&!g.unit.side&&state.captains.includes(g.unit)&&$('main').classList.contains('hide')&&
    (!g.planning||canPlan(g.unit));
  const owns=g=>g.unit===selection&&g.unit.mode==='skill'&&g.unit.targetSkillId===g.id;

  function end(g,restore=true){
    contact=null;
    if(!g?.dragging)return;
    pointer.preview=null;
    delete cancel.dataset.drag;globalThis.CoriumFieldUX?.end();
    delete cancel.dataset.forecast;
    if(surface.hasPointerCapture?.(g.pointer))surface.releasePointerCapture(g.pointer);
    if(!owns(g))return;
    g.unit.mode=null;g.unit.targetSkillId=null;
    cancel.hidden=true;
    if(restore&&state===g.scene&&g.unit.live&&state.winner===null&&$('main').classList.contains('hide')){
      popup='captain';renderCaptain();updateSlots();
    }
  }
  function clear(){end(contact)}
  function press(e){
    if(contact&&e.pointerId!==contact.pointer){
      suppress=contact.button;clear();
      // The second finger must never click the field itself.
      if(e.pointerType==='touch'){e.preventDefault();e.stopPropagation()}
      return;
    }
    suppress=null;
    const b=e.target.closest?.('#modal.open.eliteDock [data-skills]');
    if(!b||!e.isPrimary||e.button!==0||!selection?.live||selection.side||!state||
        state.matchMode==='tutorial'||!canManageField())return;
    const unit=selection,id=b.dataset.skills,skill=FieldAbilities.skillFor(unit,id);
    const planning=state.phase==='command';
    const status=FieldAbilities.status(unit,id,planning).name;
    if(!skill||!['READY','QUEUED'].includes(status)||skill.target==='self'&&status==='QUEUED')return;
    contact={button:b,scene:state,pressedAt:e.timeStamp,pointer:e.pointerId,x:e.clientX,y:e.clientY,unit,id,skill,planning,
      phase:state.phase,round:state.round,deployment:unit.deployment,editing:status==='QUEUED',dragging:false};
  }
  function point(g,e){
    if(Math.hypot(e.clientX-g.x,e.clientY-g.y)<18)return null;
    const at=document.elementFromPoint(e.clientX,e.clientY);
    if(!at||at.closest?.('button,dialog,#modal,#left,#hud,#drawer,#battleFeed'))return null;
    const {x,y}=pixel(e.clientX,e.clientY);
    if(x<0||x>=W||y<0||y>=H)return null;
    if(g.skill.target==='self'){
      const p=g.planning?plannedOrigin(g.unit,'skill/'+g.id):g.unit;
      return !dist(p,localPoint(x,y))||fieldBodyAt(x,y)===g.unit?g.unit:null;
    }
    return previewPoint(x,y);
  }
  function move(e){
    const g=contact;
    if(!g||g.pointer!==e.pointerId)return;
    if(!available(g)){suppress=g.button;clear();return}
    if(!g.dragging){
      if(Math.hypot(e.clientX-g.x,e.clientY-g.y)<=9)return;
      suppress=g.button;
      if(FieldAbilities.isAutomatic(g.id))return clear();
      if(!g.button.isConnected||popup!=='captain')return clear();
      const status=FieldAbilities.status(g.unit,g.id,g.planning).name;
      if(status!==(g.editing?'QUEUED':'READY'))return clear();
      try{surface.setPointerCapture(e.pointerId)}catch{return clear()}
      g.dragging=true;
      closeEliteInfo();
      g.unit.mode='skill';g.unit.targetSkillId=g.id;
      $('modal').className='';popup='';
      cancel.dataset.skill=g.id;cancel.dataset.drag=g.editing?'edit':'cast';
      cancel.textContent=skillAimLabel(g.skill);cancel.hidden=false;
      uiSound('select');
    }
    if(!owns(g))return clear();
    pointer.preview=point(g,e);globalThis.CoriumFieldUX?.track(e);
    e.preventDefault();
  }
  function release(e){
    const g=contact;
    if(!g||g.pointer!==e.pointerId)return;
    if(!g.dragging){
      contact=null;
      if(e.pointerType==='touch'&&FieldAbilities.isAutomatic(g.id)&&e.timeStamp-g.pressedAt<410){
        suppress=g.button;
        e.preventDefault();
        if(available(g)&&g.button.isConnected&&popup==='captain'&&
          Math.hypot(e.clientX-g.x,e.clientY-g.y)<=9)g.button.click();
      }
      return;
    }
    e.preventDefault();e.stopPropagation();
    if(!available(g)||!owns(g))return clear();
    const tile=point(g,e);
    const t=tile&&SeasonActives.targetAt(g.unit,g.skill,tile,tile.focus);
    if(!t||!FieldAbilities.canAim(0,g.unit,t,g.id,g.planning))return clear();
    // Clear ownership before the game can rebuild the dock or end the battle.
    end(g,false);
    let removed=null;
    const ok=g.editing?(removed=FieldAbilities.retarget(g.unit,t,g.id))!==null:
      FieldAbilities.playerSkill(0,g.unit,t,g.id);
    if(state===g.scene&&state.winner===null&&g.unit.live){
      if(ok)finishTargeting(g.unit);
      else showCaptain(g.unit);
      if(removed?.length)toast('연결된 명령 '+removed.length+'개 취소','error');
      else if(ok&&g.editing)toast(g.skill.name+' · 예약 변경');
    }
  }
  document.addEventListener('pointerdown',press,true);
  document.addEventListener('pointermove',move,{capture:true,passive:false});
  document.addEventListener('pointerup',release,{capture:true,passive:false});
  document.addEventListener('click',e=>{
    if(suppress&&e.detail&&(e.target.closest?.('[data-skills]')===suppress||!suppress.isConnected)){
      e.preventDefault();e.stopImmediatePropagation();suppress=null;
    }
  },true);
  for(const type of ['pointercancel','lostpointercapture'])document.addEventListener(type,e=>{
    if(e.pointerId===contact?.pointer&&(type==='pointercancel'||e.target===surface))clear();
  },true);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clear()});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&contact?.dragging){e.stopImmediatePropagation();clear()}},true);
  window.addEventListener('blur',clear);
  window.addEventListener('pagehide',clear);
  window.addEventListener('resize',clear);
})();
$('drawerClose').onclick=hidePanels;$('manifestBtn').onclick=showManifest;
$('aimCancel').setAttribute('aria-description','조준 취소');
$('aimCancel').onclick=()=>{if(selection?.live&&selection.mode)finishTargeting(selection);else hidePanels()};
function syncBattleAudioLabels(){
  for(const [id,label,on] of [['soundBtn','게임음',!mute],['musicBtn','배경음',FieldMusic.enabled]]){
    $(id).setAttribute('aria-pressed',String(on));$(id).textContent=label+(on?' 켜짐':' 꺼짐');
  }
}
$('soundBtn').onclick=()=>{mute=!mute;sound=!mute;save();syncSoundPreference();syncBattleAudioLabels()};
$('musicBtn').onclick=()=>{FieldMusic.toggle();syncBattleAudioLabels()};
const grainTools=$('terrainGrainTools');
function syncBattleGrainTools(){
  if(!grainTools?.querySelectorAll)return;
  const view=null; // native 3D geometry replaces baked coastal grain sizes
  const beta=document.documentElement.hasAttribute('data-beta-pages')||document.querySelector('.version')?.textContent.includes('BETA')||location.pathname.startsWith('/b/');
  grainTools.hidden=!(beta&&view?.available&&state&&state.stageId>=1&&state.stageId<=5&&$('main').classList.contains('hide'));
  if(grainTools.hidden)return;
  for(const button of grainTools.querySelectorAll('[data-grain]')){
    const grain=Number(button.dataset.grain);
    button.setAttribute('aria-pressed',String(grain===view.active));
    button.dataset.pending=String(view.pending&&grain===view.requested);
  }
  $('terrainGrainStatus').textContent=view.error||(view.pending?'적용 중 · '+view.requested+'px':'192px 타일 · '+view.active+'px 적용');
}
if(grainTools?.querySelectorAll){
  for(const button of grainTools.querySelectorAll('[data-grain]'))button.onclick=()=>{
    if(globalThis.CoriumPixi?.setCoastalGrain?.(Number(button.dataset.grain)))uiSound('confirm');
    syncBattleGrainTools();
  };
  globalThis.addEventListener('corium-grain',syncBattleGrainTools);
}
$('tacticsMenu').innerHTML=icon('menu');
$('tacticsMenu').onclick=()=>{syncBattleAudioLabels();syncBattleGrainTools();const tools=$('battleTools');tools.hidden=!tools.hidden;uiSound(tools.hidden?'close':'open');$('tacticsMenu').setAttribute('aria-expanded',String(!tools.hidden))};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!LandscapeGate.blocked()){if(tokenGesture){cancelTokenGesture();return}if(overlay.classList.contains('open')){$('inspectClose').click();return}if($('main').classList.contains('hide'))hidePanels();else if(menu!=='home'){showMenu('home');uiSound('close')}}});
showMenu('home');
requestAnimationFrame(frame);

;
// Input and drawing stay outside the deterministic combat worker.
const CaptainHUD=(()=>{
  const mark=u=>u.side===0&&state.phase==='command'?(hasFieldOrder(u)?'✓':EnergyHUD.active()?'':'미지정'):'';
  const identity=u=>waitingForCommand(u)?'다음 커맨드':(u.side?'적군':'아군')+' · '+u.role;
  const special=u=>CaptainOrders.specials[u.faction];
  function cancel(u,key){
    const dropped=cancelCommand(u,key);
    if(EnergyHUD.active()&&state.matchMode!=='friend'){
      const label={move:'이동',attack:'공격',guard:'경계'}[key];
      if(label){toast(label+' 예약 취소');return}
    }
    if(!dropped.length)return;
    const labels=dropped.map(k=>k==='attack'?'공격':k==='move'?'이동':FieldAbilities.skillFor(u,k.slice(6))?.name||'스킬');
    toast(labels.join(' · ')+' 예약 취소','error');
  }
  function effects(u,out){
    if(!u.side&&u.commands?.slice(state.phase==='command'?0:u.actionIndex).includes('withdraw'))
      out.push({id:'board',name:'철수',icon:'withdraw',detail:'도착 후 철수 예약됨'});
    // The speed bonus is a faction passive, outside SeasonActives.current().
    const lead=CoriumLead.active(u);
    if(lead)out.push({id:'lead',name:lead[0],icon:'crown',detail:lead[1]+' · '+state.commanders[u.side].leadUntil+'R까지'});
    const inherited=u.faction==='monarch'?Succession.speed(u):0;
    if(inherited>0)out.push({id:'succession',name:'계승',icon:'skill-succession',
      detail:'속도 +'+inherited+' · 이번 액션 종료까지'});
    const rounds=CaptainOrders.remaining(u);
    if(rounds)out.push({id:'reign',name:'M00.EXE · '+rounds+'R',icon:'skill-monarch',detail:'체력 · 기본 공격력 · 기본 방어력 +200%'});
    if(!u.side&&u.ultimatePlan)out.push({id:'ultimate',name:special(u).name,icon:special(u).icon,detail:'액션 시작 시 발동'});
  }
  function info(u){
    const s=special(u),lead=CoriumLead.describe(u.id);
    return '<strong>'+lead.name+'</strong><p>'+lead.text+'</p>'+`<strong>${s.name}</strong><p>${descriptionLines(s.text)}</p><small>출격한 캡틴 · ${CaptainOrders.unlock}라운드부터 전투당 1회</small>`;
  }
  function dial(symbol,kind){
    return `<i class="commandDial" aria-hidden="true">${icon(symbol)}<em class="${kind}" hidden></em></i>`;
  }
  function countdown(button,left,total,description){
    const counter=button.querySelector('.commandDial em');
    const text=left>0?String(left):'';
    if(counter.textContent!==text){
      counter.textContent=text;
      counter.hidden=!text;
      button.toggleAttribute('data-counting',!!text);
    }
    if(text){
      const angle=(360*(1-left/total)).toFixed(2)+'deg';
      if(counter.style.getPropertyValue('--charge')!==angle)counter.style.setProperty('--charge',angle);
    }
    if(button.getAttribute('aria-label')!==description)button.setAttribute('aria-label',description);
  }
  function strikes(u,modal){
    const button=modal.querySelector('[data-mode="attack"]');
    if(!button)return;
    const order=u.order;
    const first=u.actionIndex??0,slot=u.commands?.indexOf('attack')??-1;
    const visible=state.phase==='action'&&order?.kind==='attack'&&!u.attackClosed&&
      (u.side?slot===first:slot>=first);
    const total=visible?(order.structure==='rock'?1:order.budget):0;
    const left=visible?Math.max(0,Math.min(total-u.shotsFired,order.remaining??total)):0;
    const seq=button.dataset.order;
    if(EnergyHUD.active()){
      const action=state.phase==='action',manual=u.commands?.includes('attack');
      const budget=u.motion?.fireBudget??u.autoShotsLeft??0;
      const count=!action?attackCount(u):manual?left:
        u.commands?.includes('withdraw')?0:Math.max(0,u.autoShotsLeft??left);
      EnergyHUD.ring(button,count,action&&manual?total:action?budget:count,
        (button.querySelector('span')?.textContent||'공격')+' · 남은 타격 '+count+'회');
      return;
    }
    countdown(button,left,total,left?'공격 · 남은 타격 '+left+'회':seq?seq+'번째 공격':'공격');
  }
  function action(u){
    if(!u.live||!CaptainOrders.owner(u))return '';
    const s=special(u);
    return `<button type="button" data-ultimate="${u.faction}" aria-label="${s.name}" title="${descriptionLines(s.text)}">${dial(s.icon,'ultimateCount')}<span>${s.name}</span></button>`;
  }
  function sync(u,modal){
    strikes(u,modal);
    const tag=modal.querySelector('.commandName small'),caption=identity(u);
    if(tag&&tag.textContent!==caption)tag.textContent=caption;
    const b=modal.querySelector('[data-ultimate]');if(!b)return;
    const r=CaptainOrders.owner(u),left=Math.max(0,CaptainOrders.unlock-state.round);
    const status=r.spent?'spent':left?'locked':!u.side&&u.ultimatePlan?'queued':!u.side&&CaptainOrders.available(u)?'ready':'idle';
    const disabled=!!u.side||!CaptainOrders.available(u);
    if(b.dataset.status===status&&b.dataset.wait===String(left)&&b.disabled===disabled)return;
    b.dataset.status=status;b.dataset.wait=left;b.disabled=disabled;
    b.setAttribute('aria-pressed',String(status==='queued'));
    const note={locked:left+'라운드 후 사용 가능',queued:'예약',spent:'사용 완료'}[status];
    countdown(b,status==='locked'?left:0,CaptainOrders.unlock-1,
      ['특수 명령',special(u).name,note].filter(Boolean).join(' · '));
  }
  function bind(u,modal){
    const b=modal.querySelector('[data-ultimate]');if(!b)return;
    b.onclick=()=>{
      if(u.side||!CaptainOrders.available(u)){
        if(eliteInfo==='ultimate')closeEliteInfo();else openEliteInfo('ultimate',b);
        return;
      }
      closeEliteInfo();
      if(u.faction==='union'&&!u.ultimatePlan){
        u.mode='ultimate';u.targetSkillId=null;modal.className='';popup='';pointer.preview=null;
        const cancel=$('aimCancel');delete cancel.dataset.skill;delete cancel.dataset.intent;cancel.hidden=false;
        cancel.textContent='스틸윙 · 폭격 지점 선택　×';uiSound('select');return;
      }
      target(u,null);
    };
  }
  function target(u,tile){
    if(!CaptainOrders.available(u)){hidePanels();return}
    if(!CaptainOrders.issue(u,tile)){rejectAction('V자 3칸 필요');return}
    finishTargeting(u);updateHUD();
  }
  function pick(x,y){
    if(!canManageField()||state.winner!==null||selectedTag||selection?.mode||popup==='carrier'||LandscapeGate.blocked())return null;
    const body=fieldBodyAt(x,y),tile=localPoint(x,y);
    const ghost=!body&&plannedUnitAt(x,y,tile);
    const u=body||ghost||state.captains.find(v=>v.live&&!v.side&&!dist(v,tile));
    if(!u||u.side||!(ghost?canQueueWithdraw(u):canWithdraw(u)))return null;
    return {u,ghost:!!ghost,end:ghost?u.route.at(-1):null,phase:state.phase,round:state.round,x,y,over:false};
  }
  function drag(d,x,y){
    d.x=x;d.y=y;d.over=onCarrierHull(x,y);
  }
  function drop(d,x,y){
    const {u,ghost,end,phase,round}=d;
    if(!canManageField()||u.side||phase!==state.phase||round!==state.round||state.winner!==null||!onCarrierHull(x,y))return;
    if(ghost){
      if(u.route.at(-1)!==end||!canQueueWithdraw(u))return;
      if(u.commands.includes('withdraw')){cancelCommand(u,'withdraw');toast('철수 예약 취소')}
      else if(planWithdraw(u))toast(u.name+' · 도착 후 철수');
      else return;
      if(popup==='captain'&&selection===u)renderCaptain();
    }else{
      if(!withdrawElite(0,u))return;
      hidePanels();toast(u.name+' 철수');
    }
    updateHUD();uiSound('confirm');
  }
  function paint(g,e,scene,time,tileLine,pose){
    if(!scene.commanders||scene!==state)return;
    const s=e.scale,clock=scene.elapsed;
    const label=(x,y,text,color)=>{
      g.font='bold '+Math.max(11,Math.min(16,12*s))+'px system-ui';
      g.textAlign='center';g.textBaseline='middle';g.lineWidth=4;g.strokeStyle='#07131e';
      g.strokeText(text,x,y);g.fillStyle=color;g.fillText(text,x,y);
    };
    g.save();
    const d=down?.moved&&down.board;
    if(d&&d.u.live&&d.phase===scene.phase&&d.round===scene.round){
      const ship=pose(e,0),p=d.end||d.u,start=e.point(p.x,p.y);
      const color=d.over?'#e4ff88':'#9af3f5';
      g.lineWidth=2;g.strokeStyle=color;g.setLineDash([5,4]);g.beginPath();g.moveTo(start.x,start.y);g.lineTo(d.x,d.y);g.stroke();
      g.beginPath();g.ellipse(ship.x,ship.y-8*s,64*s,25*s,0,0,Math.PI*2);g.stroke();g.setLineDash([]);
      label(ship.x,ship.y-42*s,d.ghost?(d.u.commands.includes('withdraw')?'철수 취소':'도착 후 철수'):'철수',color);
    }
    function zone(tiles,armed){
      for(const p of tiles||[])tileLine(g,e,p.x,p.y,armed?'#ff8869':'#ffe8a9',armed?'#f1513688':'#fec75540');
    }
    if(selection?.mode==='ultimate')zone(CaptainOrders.wing(0,pointer.preview),false);
    for(const u of scene.captains)if(u.live&&!u.side&&u.ultimatePlan)zone(u.ultimatePlan.tiles,false);
    for(const strike of scene.wings){
      if(!globalThis.CoriumDirection)zone(strike.tiles,true);
    }
    for(const cue of scene.ultimateCues){
      const age=clock-cue.at,color=cue.side?'#ffb49b':'#ccffac';
      const t=age-(cue.faction==='union'?2:0);
      if(t<0||t>.72)continue;
      g.save();g.globalAlpha=1-t/.72;g.strokeStyle=cue.faction==='union'?'#ffad61':color;
      for(const q of cue.tiles.length?cue.tiles:[cue]){
        const v=e.gridPoint(q.x,q.y),r=(e.reduced?16:8+t*30)*s;
        g.lineWidth=2.5;g.beginPath();g.ellipse(v.x,v.y,r,r*.48,0,0,2*Math.PI);g.stroke();
      }
      g.restore();
    }
    g.restore();
  }
  return {mark,identity,cancel,effects,info,dial,action,sync,bind,target,pick,drag,drop,paint};
})();
