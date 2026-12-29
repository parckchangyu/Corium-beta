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
