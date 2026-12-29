(()=>{
  const embedded=window!==parent;
  // No URL or cross-origin message can supply a match or an account.
  let host=window;
  try{if(embedded&&parent.location.origin===location.origin)host=parent}catch{}
  window.CoriumOpen=mode=>{
    if(mode!=='hq'&&mode!=='friends')return;
    if(host!==window&&typeof host.CoriumOpen==='function')host.CoriumOpen(mode);
    else location.assign('../?mode='+mode);
  };
  if(host!==window&&new URLSearchParams(location.search).has('seat')){
    if(typeof host.CoriumTakeSeat==='function'&&host.CoriumTakeSeat(window)){
      window.CoriumOnline=true;
      window.CoriumSurrender=()=>host.CoriumForfeit(window);
      const started=setInterval(()=>{
        if(window.coriumView==='battle'&&window.coriumOnlineCapable){
          clearInterval(started);host.CoriumReadySeat(window);
        }
      },90);
    }
  }
  const wait=setInterval(()=>{
    const line=document.querySelector('main p[role="status"]');
    if(!line){clearInterval(wait);return}
    if(/오류|읽을 수 없/.test(line.textContent)){
      clearInterval(wait);
      const btn=document.createElement('button');btn.textContent='본부로 이동';
      btn.onclick=()=>window.CoriumOpen('hq');
      line.after(btn);
    }
  },650);
})();
