// Snapshot selection and local save transfer are specific to the BETA server.
(async()=>{
 const pages=document.documentElement.hasAttribute('data-beta-pages');
 if(!pages&&!location.pathname.startsWith('/b/'))return;
 if('serviceWorker' in navigator)navigator.serviceWorker.register(pages?'./sw.js':'/sw.js').catch(()=>{});
 const playerOnly=pages||document.documentElement.hasAttribute('data-player-only');
 const anchor=document.createElement('a');anchor.textContent=playerOnly?'기록 이전':'BALANCE LAB';anchor.href=pages?'./transfer.html':playerOnly?'/playtest/transfer.html':'/lab/';anchor.style.cssText='font:700 11px/1.3 system-ui;color:#e0f6ba;white-space:nowrap;text-decoration:none;padding:8px 4px';document.querySelector('.mastEnd')?.prepend(anchor);
 const fields=['faction','deck','stage','unlocked','credits','owned','presets','activePreset','sound','progressVersion','menuPrefs','journal','growth','rewardBook'];
 function progress(data){
   const selected=Object.fromEntries(fields.filter(k=>Object.hasOwn(data,k)).map(k=>[k,data[k]]));
   const next=profileShape(selected);
   next.activePreset=[1,2,3].includes(next.activePreset)?next.activePreset:1;
   return Object.fromEntries(fields.map(k=>[k,next[k]]));
 }
 const handoff=location.hash.match(/^(#mission|#formation=.*)&music=(on|off)$/);
 if(handoff){
   FieldMusic.setEnabled(handoff[2]==='on');history.replaceState(null,'',location.pathname+handoff[1]);
 }
 if(location.hash.startsWith('#formation=')){
   try{const encoded=location.hash.slice(11);const incoming=progress(JSON.parse(encoded==='file'?sessionStorage.getItem(PROFILE_DB+'-import'):decodeURIComponent(encoded)));const existing=progress(profileData),starter=progress(SESSION_DEFAULT());
     if(JSON.stringify(existing)===JSON.stringify(starter)||JSON.stringify(existing)===JSON.stringify(incoming)||confirm('이 기기의 운영 BETA 편성에 이전 지휘소의 진행 기록을 적용할까요?')){
       if(!await replaceCurrentProfile(incoming))throw Error('save');sessionStorage.removeItem(PROFILE_DB+'-import');renderMenu()
     }
   }catch{toast('이전 편성 정보를 읽을 수 없습니다')}finally{history.replaceState(null,'',location.pathname+location.search);showMenu('stages')}
 }
 if(pages)return;
 // Resolve the current snapshot just before departure. Running fights keep their original URL and data.
 let pass=false;
 document.addEventListener('click',async e=>{const go=e.target.closest('#go');if(!go||pass)return;e.preventDefault();e.stopImmediatePropagation();
   try{const r=await fetch('/api/live',{cache:'no-store'});if(!r.ok)throw Error();const live=await r.json();if(location.pathname!==live.playUrl){storeProfile();location.assign(live.playUrl+'#mission');return}pass=true;go.click()}catch{toast('BETA 서버 연결을 확인하세요')}finally{pass=false}
 },true);
 if(location.hash==='#mission'){history.replaceState(null,'',location.pathname);showMenu('stages')}
})();
