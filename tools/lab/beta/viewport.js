// Installed iOS can deliver a portrait-sized status bar before the first
// landscape layout. Leave browser tabs, text entry and user zoom alone.
(()=>{
  if(!navigator.standalone&&!matchMedia('(display-mode: standalone)').matches&&
    !matchMedia('(display-mode: fullscreen)').matches)return;
  const app=document.getElementById('app'),vp=window.visualViewport;
  const meta=document.querySelector('meta[name=viewport]');
  if(!app||!meta)return;
  const original=meta.content;
  app.dataset.installed='';
  let frame,after,settled,resetting=false,retried=false;
  function repair(){
    if(document.hidden||innerHeight>=innerWidth||document.activeElement?.matches('input,textarea,select,[contenteditable]')||
       vp&&Math.abs(vp.scale-1)>.01)return;
    if(scrollY||scrollX||vp?.offsetTop||vp?.offsetLeft)window.scrollTo(0,0);
    const h=Math.round(vp?.height||innerHeight);
    if(h>0&&h<=innerHeight+1&&(!vp||Math.abs(vp.width-innerWidth)<2)){
      const value=h+'px';
      if(app.style.getPropertyValue('--play-height')!==value)app.style.setProperty('--play-height',value);
    }
    // A shorter viewport with no scroll offset can be outside the DOM.
    // Ask WebKit to renegotiate edge-to-edge once after rotation has settled.
    // Never stretch the canvas past the region that actually accepts touches.
    const short=Math.min(screen.width,screen.height),long=Math.max(screen.width,screen.height);
    if(!retried&&!resetting&&navigator.standalone&&Math.abs(innerWidth-long)<3&&
       short-h>=18&&short-h<=82&&Math.abs(h-innerHeight)<2&&original.includes('viewport-fit=cover')){
      retried=resetting=true;
      meta.content=original.replace('viewport-fit=cover','viewport-fit=auto');
      requestAnimationFrame(()=>{
        meta.content=original;
        resetting=false;
        schedule();
      });
    }
  }
  function schedule(){
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(repair);
    clearTimeout(after);clearTimeout(settled);
    after=setTimeout(repair,180);settled=setTimeout(repair,800);
  }
  function resume(){retried=false;schedule()}
  for(const name of ['pageshow','orientationchange'])window.addEventListener(name,resume);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)resume()});
  document.addEventListener('focusout',schedule);
  window.addEventListener('resize',schedule);
  vp?.addEventListener('resize',schedule);
  vp?.addEventListener('scroll',schedule);
  schedule();
})();
