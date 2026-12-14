// Presentation only. Key by the deployed object, even in a mirror match or after recall.
// A trooper never owns a portrait, and a hit on one never generates a readout.
const DeploymentHUD=(()=>{
  const outgoing=new WeakMap(),recovery=new WeakMap();
  const number=n=>Math.max(1,Math.round(n));
  const visible=(event,life)=>event&&state.elapsed>=event.at&&state.elapsed-event.at<life;
  function strike(hit,amount){
    const u=hit.source;
    if(!u.id||!hit.target.id||u.side===hit.target.side||amount<=0)return;
    let event=outgoing.get(u);
    if(event?.at!==state.elapsed){
      event={at:state.elapsed,parts:new Map()};outgoing.set(u,event);
    }
    const kind=hit.spread?'hit':hit.result||'hit';
    event.parts.set(kind,(event.parts.get(kind)||0)+amount);
  }
  function heal(u,n){
    if(!u.id||n<=0)return;
    const previous=recovery.get(u);
    recovery.set(u,{at:state.elapsed,amount:n+(previous?.at===state.elapsed?previous.amount:0)});
  }
  function passive(c){
    const role=RolePassives.get(c.unit.role);
    if(c.type==='cooperation')return '협동 +'+Number((c.amount*100).toFixed(2))+'%';
    if(c.type==='plunder')return '약탈 +'+Math.round(c.amount);
    if(c.type==='resonance')return '공명';
    if(c.type==='succession')return '계승 +'+c.amount;
    return c.label||(role?.id===c.type?role.name:'');
  }
  function message(box,kind,text,stamp){
    const key=text?kind+'|'+text+'|'+stamp:'';
    if(box.dataset.key===key)return;
    box.dataset.key=key;box.replaceChildren();
    if(!text)return;
    const label=document.createElement('em');
    label.className=kind;label.textContent=text;box.append(label);
  }
  function readout(row,u){
    const [skill,numbers]=row.querySelector('.slotReadout').children;
    const [result,loss,gain]=numbers.children;
    const attack=outgoing.get(u),hp=state.damageCues.get(u),restored=recovery.get(u);
    const order=state.ultimateCues?.find(c=>c.side===u.side&&CaptainOrders.owner(u)&&visible(c,2));
    const cast=state.skillCues.findLast(c=>c.caster===u.deployment&&c.side===u.side&&c.label&&
      !(c.side&&c.effect==='trap')&&visible(c,1.45));
    const trait=state.passiveCues.findLast(c=>c.unit===u&&c.type!=='workshop'&&visible(c,1.1));
    const note=visible(u.feedback,1.2)?u.feedback:null;
    const cue=order||cast||trait;
    message(skill,order?'special':cast?'activeSkill':'trait',
      order?CaptainOrders.specials[order.faction].name+' · '+order.detail:cast?.label||(trait?passive(trait):''),cue?.at);
    const dealt=visible(attack,.58)&&(!note||attack.at>note.at);
    const parts=dealt?[...attack.parts].map(([type,n])=>(tacticalLabel[type]||'타격')+' '+number(n)):[];
    message(result,dealt?(attack.parts.has('predicted')?'critical':'strike'):'miss',
      dealt?parts.join(' · '):note?.text,dealt?attack.at:note?.at);
    const total=hp&&(hp.amount+(hp.sacrifice||0));
    message(loss,'loss',visible(hp,.58)?(total?'−'+number(total):hp.protected?'0':''):'',hp?.at);
    message(gain,'gain',visible(restored,1.1)?'+'+number(restored.amount):'',restored?.at);
  }
  function mount(left){
    left.innerHTML=['아군','적군'].map((label,side)=>
      `<section class="deployedSide" data-side="${side}" aria-label="${label} 출격 목록">
      <small>${label}</small>`+[0,1,2].map(i=>
        `<div class="slotWrap"><button type="button" ${side?'data-enemy-slot':'data-slot'}="${i}"></button>
        <div class="slotDetails"><div class="slotEffects"></div><div class="slotReadout">
        <div></div><div class="slotNumbers"><div></div><div></div><div></div></div></div></div></div>`).join('')+'</section>').join('');
  }
  function portrait(row,u,side,index){
    const b=row.firstElementChild,icons=row.querySelector('.slotEffects'),mine=!side;
    const effects=mine&&u?.live?slotConditions(u):[];
    const mark=mine&&u?.live?CaptainHUD.mark(u):'';
    const health=!u?'empty':u.curhp<=u.hp*.1?'critical':u.curhp<=u.hp*.5?'warning':'healthy';
    const key=[u?.deployment,u?.id,u?.live,health,mark,u===selection,...effects.map(e=>e.id+e.name)].join('|');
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
        const row=rows[i],u=list[i];portrait(row,u,side,i);
        if(u)readout(row,u);
        else for(const label of row.querySelectorAll('.slotReadout em'))message(label.parentElement,'','');
      }
    }
    refreshSlotEffect();
  }
  return {strike,heal,update};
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
    const limit=i===2?state.economy.expansionCost.length:10;
    box.querySelector('strong').textContent='Lv.'+(up[i]+1)+(i===2?' · '+troopCapacity(1)+'기':' / '+(limit+1));
    const bar=box.querySelector('meter');bar.max=limit;bar.value=up[i];
    bar.setAttribute('aria-valuetext','레벨 '+(up[i]+1)+' / '+(limit+1));
  });
}
