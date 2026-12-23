// A receipt is immutable input. Neither advancing, skipping nor reopening the
// unit dossier performs another draw or modifies the account.
globalThis.SupplyReveal=(()=>{
  const clips=new Map();
  let current=null;
  function preload(){
    if(!globalThis.Howl||globalThis.Howler?.noAudio||clips.size)return;
    for(const name of ['open','new','shards','summary','tap']){
      clips.set(name,new Howl({src:['./assets/audio/supply/'+name+'.mp3'],preload:true,pool:1}));
    }
  }
  function cue(name){
    if(mute||audioUnavailable())return;
    const gain=(globalThis.CORIUM_VIEW?.sfxVolume??100)/100;
    if(!gain)return;
    preload();
    const clip=clips.get(name);if(!clip)return;
    clip.stop();clip.volume(gain);clip.play();
  }
  function silence(){for(const clip of clips.values())clip.stop()}
  function pause(){if(current&&(mute||audioUnavailable()))silence()}
  function preview(id){preload();return SupplyChest.preview(id)}
  function badge(item){
    if(item.duplicate)return '조각 +'+item.fragments;
    return item.practice?'마스터 체험':'신규 영입';
  }
  function tile(item,index){
    const u=unitById(item.id),team=FactionRegistry.get(u.faction);
    const kind=item.duplicate?'shards':item.practice?'practice':'new';
    return `<button class="supplyTile" data-result="${kind}" type="button" data-detail="${item.id}"
        style="--arrival:${index*45}ms;--house:${team.color}" aria-label="${badge(item)} · ${u.name} 상세 보기">
      <strong>${badge(item)}</strong>${RankInsignia.token(u)}
      <span class="recruitName">${u.name}</span>
      <small>${team.n} · ${u.role}</small>
    </button>`;
  }
  function totals(items){
    let recruits=0,fragments=0,practice=0;
    for(const item of items){
      if(item.duplicate)fragments+=item.fragments;
      else if(item.practice)practice++;
      else recruits++;
    }
    return [recruits&&'신규 영입 '+recruits+'명',practice&&'마스터 체험 '+practice+'명',
      fragments&&'조각 +'+fragments].filter(Boolean).join(' · ');
  }

  function open(items,id='mixed'){
    if(current)return current;
    if(![1,10].includes(items?.length))return Promise.resolve();
    const many=items.length===10,reduced=Feedback.reduced();
    const title=items[0].chosen?'선택 영입':Supply.title(id);
    const dialog=document.createElement('dialog');
    dialog.id='supplyReveal';
    dialog.setAttribute('aria-labelledby','supplyTitle');
    dialog.style.setProperty('--alloy',SupplyChest.tone(id));
    if(reduced)dialog.classList.add('still');
    dialog.innerHTML=`<section class="supplyReceipt">
      <header><span></span><h2 id="supplyTitle">${title}</h2><span class="supplyCount"></span></header>
      <div class="supplyStage" aria-live="polite" aria-atomic="true"></div>
      <footer><button type="button" data-skip>건너뛰기</button><button type="button" data-arrival hidden></button><button type="button" data-next hidden>다음</button></footer>
    </section>`;
    const receipt=dialog.querySelector('section'),panel=dialog.querySelector('.supplyStage');
    const next=dialog.querySelector('[data-next]'),skip=dialog.querySelector('[data-skip]');
    const heading=dialog.querySelector('h2'),count=dialog.querySelector('.supplyCount');
    let index=-1,frame,resolve;
    current=new Promise(done=>{resolve=done});
    document.body.append(dialog);
    dialog.showModal();
    // Load all fronts while the lid rises, even when a drop contains repeats.
    for(const key of new Set(items.map(item=>item.id))){
      const art=new Image();art.src=tokenUrl(unitById(key));
    }
    // Keep the normal flip, skill and story views accessible from every token.
    // The existing inspector lives outside the modal, so mount it inside until
    // the user acknowledges the full receipt.
    const inspector=document.getElementById('recruitOverlay');
    const home=inspector.parentNode,anchor=inspector.nextSibling;
    dialog.append(inspector);
    const inspection=new MutationObserver(()=>{
      if(inspector.getAttribute('aria-hidden')==='true'&&receipt.inert){
        receipt.inert=false;
        receipt.querySelector('[data-inspected]')?.focus({preventScroll:true});
      }
    });
    inspection.observe(inspector,{attributes:true,attributeFilter:['aria-hidden']});
    function finish(guide=true){
      cancelAnimationFrame(frame);silence();
      inspection.disconnect();
      document.removeEventListener('visibilitychange',pause);
      window.removeEventListener('resize',pause);
      window.removeEventListener('pagehide',silence);
      home.insertBefore(inspector,anchor?.parentNode===home?anchor:null);
      dialog.onclose=null;
      dialog.close();dialog.remove();current=null;resolve();
      if(guide)globalThis.TrainingProfile?.duplicate?.(items);
    }
    function present(summary){
      cancelAnimationFrame(frame);
      for(const clip of ['open','new','shards'])clips.get(clip)?.stop();
      dialog.dataset.phase=summary?'summary':'token';
      heading.textContent=summary?'보급 결과':title;
      count.textContent=summary?totals(items):(index+1)+' / '+items.length;
      panel.inert=false;
      if(!summary&&index===0&&panel.querySelector('.landing')){
        panel.querySelector('canvas').remove();
      }else{
        panel.innerHTML=summary?items.map(tile).join(''):tile(items[index],0);
      }
      const arrival=receipt.querySelector('[data-arrival]');
      const item=!summary&&items[index];
      arrival.hidden=!item||item.practice||typeof ExpeditionProgress==='undefined';
      if(!arrival.hidden){
        arrival.textContent=item.duplicate?'성장 보기':'편성하기';
        arrival.onclick=()=>{
          finish(false);
          if(item.duplicate)Expedition.openElite(item.id,()=>showMenu('shop'));
          else ExpeditionProgress.formation(item.id);
        };
      }
      next.hidden=false;skip.hidden=summary||!many;
      const last=index===items.length-1;
      next.textContent=summary||!many?'확인':last?'결과 보기':'다음';
      if(last)skip.hidden=true;
      next.focus({preventScroll:true});
      cue(summary?'summary':items[index].duplicate?'shards':'new');
    }
    function advance(){
      if(dialog.dataset.phase==='summary'||!many){finish();return}
      index++;present(index===items.length);
    }
    function skipAhead(){
      index=0;present(many);
    }
    dialog.onclose=finish;
    next.onclick=advance;skip.onclick=skipAhead;
    receipt.onclick=e=>{
      // Prevent the generic menu click sound from doubling the crate cues.
      e.stopPropagation();
      const detail=e.target.closest('[data-detail]');
      if(detail){
        receipt.querySelector('[data-inspected]')?.removeAttribute('data-inspected');
        detail.dataset.inspected='';
        inspectToken(detail.dataset.detail);
        receipt.inert=true;
      }
      else if(e.target.closest('button'))cue('tap');
    };
    dialog.onkeydown=e=>{
      e.stopPropagation();
      if(e.repeat&&['Enter',' ','Escape'].includes(e.key))e.preventDefault();
    };
    dialog.oncancel=e=>{
      e.preventDefault();
      if(inspector.classList.contains('open'))return closeToken();
      if(dialog.dataset.phase==='summary'||(!many&&index===0))finish();
      else skipAhead();
    };
    document.addEventListener('visibilitychange',pause);
    window.addEventListener('resize',pause);
    window.addEventListener('pagehide',silence);

    if(reduced){index=0;present(false);return current}
    dialog.dataset.phase='opening';
    count.textContent=items.length+'회';
    panel.inert=true;
    panel.innerHTML=`<canvas width="242" height="208" aria-label="보급 상자 개봉 중"></canvas>`;
    const chest=panel.querySelector('canvas'),start=performance.now();
    cue('open');
    function tick(now){
      const elapsed=(now-start)/1000;
      if(elapsed>=1.8){index=0;present(false);return}
      SupplyChest.paint(chest,id,elapsed);
      if(elapsed>=1.54&&!panel.querySelector('.landing')){
        panel.insertAdjacentHTML('beforeend',tile(items[0],0));
        panel.lastElementChild.classList.add('landing');
      }
      frame=requestAnimationFrame(tick);
    }
    tick(start);
    return current;
  }
  return Object.freeze({open,preview,tone:SupplyChest.tone,get busy(){return !!current}});
})();
