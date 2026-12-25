// These functions are embedded in the matching player closures by install.mjs.
// Keep them free of module state. No new globals, network or profile fields.
export function readyFilter290(unit,hasUnit,status) {
  if(!hasUnit(unit))return false;
  const g=status(unit);
  return !!g.ready||g.level===g.maxLevel&&!g.promoted;
}

// A single ten-pull may include the original recruit AND their shards. Keep
// recruits and practice items intact. Only combine shards with identical IDs.
export function groupShards290(items) {
  const groups=new Map(),visible=[];
  for(const item of items){
    if(!item.duplicate||item.practice){visible.push(item);continue}
    let row=groups.get(item.id);
    if(!row){
      row={...item,fragments:0,count290:0};
      groups.set(item.id,row);
      visible.push(row);
    }
    row.fragments+=item.fragments;row.count290++;
  }
  return visible;
}

export function previewSeat290(ids,outgoing,incoming) {
  // A drag from the reserve never changes the captain. The existing captain
  // picker and deliberate selections inside the compare dialog remain valid.
  const seat=ids.indexOf(outgoing);
  return seat>0&&incoming&&!ids.includes(incoming)?seat:-1;
}

export function reserveDrag290(button,roster,preview) {
  let suppress=false;
  button.classList.add('reserveGrip');
  button.setAttribute('aria-description','탭해 비교 · 탑승석으로 끌어 교체 미리 보기');
  button.addEventListener('click',e=>{
    if(!suppress||e.detail===0)return;
    e.preventDefault();e.stopImmediatePropagation();suppress=false;
  },true);
  button.addEventListener('pointerdown',event=>{
    if(!event.isPrimary||event.button!==0||button.disabled||!button.setPointerCapture)return;
    suppress=false;
    const {pointerId,clientX:x,clientY:y}=event,from=button.dataset.pick;
    const original=roster.slice();
    const grid=pane.querySelector('.boardedGrid');
    let target=null,dragging=false;
    const abort=new AbortController(),options={signal:abort.signal};
    const valid=()=>button.isConnected&&grid.isConnected&&original.join('|')===deck.join('|')&&
      !LandscapeGate.blocked()&&!document.hidden&&!document.querySelector('dialog[open]');
    function move(e){
      if(e.pointerId!==pointerId)return;
      if(!valid())return cancel();
      if(!dragging&&Math.hypot(e.clientX-x,e.clientY-y)<7)return;
      dragging=suppress=true;
      button.classList.add('lifting');
      grid.classList.add('pickingSeat');
      const tile=document.elementFromPoint(e.clientX,e.clientY)?.closest('.crewTile.aboard');
      const next=tile&&grid.contains(tile)&&!tile.classList.contains('captainSeat')?tile:null;
      if(next!==target){
        target?.classList.remove('dropSeat');
        target=next;target?.classList.add('dropSeat');
      }
    }
    function cancel(){
      abort.abort();
      button.classList.remove('lifting');
      grid.classList.remove('pickingSeat');
      target?.classList.remove('dropSeat');
      if(button.hasPointerCapture(pointerId))button.releasePointerCapture(pointerId);
    }
    function end(e){
      if(e.pointerId!==pointerId)return;
      if(dragging)move(e);
      const to=target?.querySelector('[data-unit]')?.dataset.unit;
      const seat=previewSeat290(original,to,from);
      const allowed=dragging&&!abort.signal.aborted&&valid()&&seat>0;
      cancel();
      if(allowed)preview(from,seat);
    }
    button.setPointerCapture(pointerId);
    // A detached control loses capture at document level. Finish cleanup
    // there too if changing a preset replaced the bench under a finger.
    window.addEventListener('pointermove',move,options);
    window.addEventListener('pointerup',end,options);
    button.addEventListener('lostpointercapture',cancel,options);
    window.addEventListener('pointercancel',cancel,options);
    window.addEventListener('blur',cancel,options);
    window.addEventListener('resize',cancel,options);
    document.addEventListener('visibilitychange',cancel,options);
  });
}

// Keep the result route responsible for reward handling and existing retry
// checks. Only offer the shortcut for a recorded campaign, including AI.
export function resultShortcut290(layer,match) {
  layer.querySelector('[data-quick-review]')?.remove();
  if(match?.matchMode!=='campaign'||match.winner==null||!match.fieldRecord?.rounds?.length)return;
  const review=document.createElement('button');
  review.type='button';review.dataset.quickReview='';
  review.setAttribute('aria-haspopup','dialog');
  review.textContent='전투 복기 ›';
  review.onclick=event=>{
    event.stopPropagation();
    if(match!==state||!layer.open||LandscapeGate.blocked())return;
    openBattleReport();
    if(match===state&&menu==='result'&&!document.querySelector('dialog[open]'))$('viewRounds')?.click();
  };
  layer.append(review);
  // Drop the old match and its film as soon as the outcome closes.
  layer.addEventListener('close',()=>review.remove(),{once:true});
}
