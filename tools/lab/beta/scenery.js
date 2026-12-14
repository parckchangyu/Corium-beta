// Only the visible menu owns a decoder. The original art and text masks stay
// in place until a matching movie actually starts, including on iOS Low Power.
function bindScenery(main,clips){
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const connection=navigator.connection;
  let current='',layer,unlocked=false;
  function soundLevel(){
    const clip=layer;
    if(!clip||!unlocked)return;
    const volume=Math.max(0,Math.min(1,(globalThis.CORIUM_VIEW?.sfxVolume??100)/100));
    if(mute||volume===0||document.hidden){clip.muted=true;return}
    try{clip.volume=volume}catch{}
    if(!clip.muted&&!clip.paused)return;
    clip.muted=false;
    clip.play().catch(()=>{
      if(layer!==clip)return;
      clip.muted=true;clip.play().catch(()=>{});
    });
  }
  for(const event of ['click','keydown','touchend']){
    window.addEventListener(event,()=>{unlocked=true;soundLevel()},{capture:true,passive:true});
  }
  function update(){
    const {screen,region}=main.dataset;
    const id=screen==='home'?'orbit':screen==='stages'?region:'';
    const key=!document.hidden&&!main.classList.contains('hide')&&!reduce.matches&&!globalThis.CORIUM_VIEW?.reduceMotion&&!connection?.saveData&&!matchMedia('(orientation:portrait)').matches?id:'';
    if(current===key){soundLevel();return}
    current=key;
    if(layer){
      const old=layer;layer=null;old.remove();
      if(old.tagName==='VIDEO'){old.pause();old.removeAttribute('src');old.load()}
    }
    if(!key)return;
    const src=clips[key];
    if(!src)return;
    const clip=document.createElement('video');layer=clip;
    clip.loop=true;clip.muted=true;clip.defaultMuted=true;clip.playsInline=true;
    clip.className='coriumScenery';clip.setAttribute('aria-hidden','true');
    clip.onplaying=()=>clip.classList.add('visible');
    const fallback=()=>{if(layer===clip){clip.remove();layer=null}};
    clip.onerror=fallback;
    main.prepend(clip);clip.src=src;
    clip.play().then(soundLevel).catch(fallback);
  }
  new MutationObserver(update).observe(main,{attributes:true,attributeFilter:['data-screen','data-region','class']});
  document.addEventListener('visibilitychange',update);
  window.addEventListener('resize',update);
  window.addEventListener('pageshow',update);
  reduce.addEventListener('change',update);
  connection?.addEventListener('change',update);
  update();
}
