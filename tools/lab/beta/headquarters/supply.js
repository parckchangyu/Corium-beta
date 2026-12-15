let lastSupplyOffset=0;
function shopScreen(){
  const pools=Supply.pools();
  pane.innerHTML=`<div class="supplyBay">
    <header><h2>보급고</h2>
      <div class="supplyScroll" hidden><button type="button" aria-label="이전 상품">‹</button><button type="button" aria-label="다음 상품">›</button></div>
    </header>
    ${pools.length?`<div class="packs" tabindex="0" role="region" aria-label="모집 상품">
    ${pools.map(({id,name,unitCost,units,art})=>`<section>
      <div class="packArt"><img draggable="false" src="${id==='mixed'?'./territos/v17/hq/supply-crate.webp':tokenUrl(unitById(art[0]))}" alt=""></div>
      <h3>${name}</h3><small>${id==='mixed'?'전체 세력':'지정 세력'} · ${units.length}명</small>
      <button type="button" data-pack="${id}" data-count="1">1회 · ${profileData.master?'무료':'◇ '+unitCost}</button>
      <button type="button" data-pack="${id}" data-count="10">10회 · ${profileData.master?'무료':'◇ '+unitCost*10}</button>
    </section>`).join('')}</div>`:'<p>모집할 수 있는 엘리트가 없습니다</p>'}
  </div>`;
  RewardUI.returnButton();
  const track=pane.querySelector('.packs');
  if(!track)return;
  const controls=pane.querySelector('.supplyScroll'),[prev,next]=controls.children;
  const sync=()=>{
    const max=track.scrollWidth-track.clientWidth;
    controls.hidden=max<2;
    prev.disabled=track.scrollLeft<2;
    next.disabled=track.scrollLeft>=max-2;
    lastSupplyOffset=track.scrollLeft;
  };
  const step=delta=>track.scrollBy({left:delta*(track.children[1].offsetLeft-track.children[0].offsetLeft),behavior:Feedback.reduced()?'instant':'smooth'});
  prev.onclick=()=>step(-1);next.onclick=()=>step(1);
  track.addEventListener('scroll',sync,{passive:true});
  track.addEventListener('wheel',e=>{
    if(!e.ctrlKey&&Math.abs(e.deltaY)>Math.abs(e.deltaX)){
      e.preventDefault();track.scrollLeft+=e.deltaY*(e.deltaMode?40:1);
    }
  },{passive:false});
  track.onkeydown=e=>{
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();step(e.key==='ArrowRight'?1:-1)}
  };
  track.scrollLeft=lastSupplyOffset;sync();
  new ResizeObserver(()=>{if(track.isConnected)sync()}).observe(track);
  track.querySelectorAll('[data-pack]').forEach(b=>b.onclick=()=>packOffer(b.dataset.pack,+b.dataset.count));
}
