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
    if(other){other.amount+=event.amount;return}
    if(event.icon)feed.icon=event;
    if(event.kind==='special'||event.kind==='steelwing'){
      feed.current=null;q.unshift(event);
    }else if(event.icon)q.unshift(event);
    else q.push(event);
    if(q.length>6)q.splice(1,1);
  }
  function strike(hit,amount){
    const u=hit.target;
    if(!hit.source.id||!u.id||amount<=0)return;
    if(hit.steelwing){
      push(u,{at:state.elapsed,kind:'steelwing',text:'체력 −'+Math.round(hit.steelwingRate*100)+'%'});
      return;
    }
    const kind=!hit.spread&&['predicted','graze','intercept'].includes(hit.result)?hit.result:'hit';
    push(u,{at:state.elapsed,kind,amount});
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
      seen.evade=u.evadedAt;push(u,{at:u.evadedAt,kind:'miss',text:tacticalLabel.evade});
    }
    if(!u.live)return;
    const trait=state.passiveCues.findLast(c=>c.unit===u&&c.type!=='workshop'&&visible(c,1.1));
    if(trait)once('trait',trait,trait.label||({cooperation:'협동',plunder:'약탈',resonance:'공명',succession:'계승'})[trait.type],'skill-'+trait.type);
    const cast=state.skillCues.findLast(c=>c.caster===u.deployment&&c.side===u.side&&c.label&&
      !(c.side&&c.effect==='trap')&&visible(c,1.45));
    if(cast)once('activeSkill',cast,cast.label,SeasonActives.entries.get(cast.id)?.rule.icon);
    const order=state.ultimateCues?.findLast(c=>c.side===u.side&&c.caster===u.deployment&&visible(c,2));
    if(order){
      const special=CaptainOrders.specials[order.faction];
      once('special',order,special.name,special.icon);
    }
  }
  function readout(row,u){
    const box=row.querySelector('.slotReadout'),feed=u&&stream(u);
    if(feed){
      const q=feed.queue;
      while(q.length&&!visible(q[0],1.8))q.shift();
      if(!u.live&&q.length){
        const last=q.find(e=>e.kind==='steelwing')||q.findLast(e=>e.amount&&e.kind!=='gain');
        if(last){feed.current=null;q.splice(0,q.length,last)}
      }
      const duration=q.length ? .28 : (feed.current?.icon||feed.current?.kind==='gain' ? 1.1 : .58);
      if(!feed.current||state.elapsed-feed.since>=duration){
        feed.current=q.shift();feed.since=state.elapsed;
      }
    }
    const e=feed?.current;
    if(box.event===e)return;
    box.event=e;box.replaceChildren();
    if(!e)return;
    const label=document.createElement('em');label.className=e.kind;
    label.textContent=e.text||(e.kind==='gain'?'회복 +':tacticalLabel[e.kind]+' −')+number(e.amount);
    box.append(label);
  }
  function mount(left){
    left.innerHTML=['아군','적군'].map((label,side)=>
      `<section class="deployedSide" data-side="${side}" aria-label="${label} 출격 목록">
      <small>${label}</small>`+[0,1,2].map(i=>
        `<div class="slotWrap"><button type="button" ${side?'data-enemy-slot':'data-slot'}="${i}"></button>
        <div class="slotDetails"><div class="slotEffects"></div><div class="slotReadout"></div></div></div>`).join('')+'</section>').join('');
  }
  function portrait(row,u,side,index){
    const b=row.firstElementChild,icons=row.querySelector('.slotEffects'),mine=!side;
    const effects=u?.live?slotConditions(u).filter(e=>mine||!['board','ultimate'].includes(e.id)&&
      (e.id!=='overwatch'||state.phase==='action')):[];
    const cue=u&&stream(u).icon;
    const symbol=visible(cue,1.45)&&!effects.some(e=>e.icon===cue.icon)?cue.icon:'';
    const mark=mine&&u?.live?CaptainHUD.mark(u):'';
    const health=!u?'empty':u.curhp<=u.hp*.1?'critical':u.curhp<=u.hp*.5?'warning':'healthy';
    const key=[u?.deployment,u?.id,u?.live,health,mark,symbol,u===selection,...effects.map(e=>e.id+e.name)].join('|');
    if(b.dataset.content===key)return;
    b.dataset.content=key;
    b.className=u?'filled'+(selection===u?' active':''):'';
    b.dataset.slotHealth=health;
    b.disabled=u?!u.live:!mine;
    b.setAttribute('aria-label',(mine?'아군 ':'적군 ')+(u?[u.name,u.live?'선택':'전사',
      health==='critical'?'위급':health==='warning'?'주의':'',...effects.map(e=>e.name),
      mark==='✓'?'명령 예약됨':mark].filter(Boolean).join(' · '):'빈 출격 슬롯 '+(index+1)));
    if(u)b.setAttribute('aria-pressed',String(selection===u));else b.removeAttribute('aria-pressed');
    b.innerHTML=u?`<img src="${PortraitArt.url(u.id)}" alt="">${mine?'<i class="orderMark">'+mark+'</i>':''}`:mine?'<b>＋</b>':'';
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
        if(state.phase==='command'&&state.ready[0])rejectAction('준비를 취소한 뒤 출격하세요');
        else showDrawer();
      }
    };
  }
  function update(){
    const left=$('left');
    if(slotState!==state||!left.querySelector('.deployedSide')){slotState=state;mount(left)}
    for(const side of [0,1]){
      const units=state.captains.filter(u=>u.side===side&&(u.live||u.curhp<=0&&visible(state.damageCues.get(u),.58)));
      // Keep a final blow at the same position unless a new deployment needs the slot.
      const list=units.length>3?units.filter(u=>u.live):units;
      const rows=left.children[side].querySelectorAll('.slotWrap');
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
  commandDock('적 캐리어','강화 현황',['전투','채굴','수용량'].map((name,i)=>
    `<div class="enemyLevel"><small>${name}</small><strong></strong><meter min="0" aria-label="${name} 강화"></meter></div>`).join(''));
  const modal=$('modal');modal.classList.add('enemyCarrier');
  modal.insertAdjacentHTML('beforeend','<button class="cmdClose" aria-label="적 캐리어 정보 닫기">×</button>');
  modal.lastElementChild.onclick=hidePanels;syncEnemyCarrier();
}
function syncEnemyCarrier(){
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
