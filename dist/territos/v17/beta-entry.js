// Owner portal and transfer are removed by the PUBLIC packager.
(()=>{
 const bookmark='corium-territos-fieldtest.airylinen8.chatgpt.site',operating='https://a6ee8d48b1308191accefa1246ea49da--3000--preview.chatgpt.site';
 const archived=location.hostname===bookmark,managed=location.pathname.startsWith('/b/');
 if(!archived&&!managed)return;
 const anchor=document.createElement('a');anchor.textContent='BALANCE LAB';anchor.href=(archived?operating:'')+'/lab/';anchor.style.cssText='font:700 11px/1.3 system-ui;color:#e0f6ba;white-space:nowrap;text-decoration:none;padding:8px 4px';document.querySelector('.mastEnd')?.prepend(anchor);
 const fields=['faction','deck','stage','unlocked','credits','owned','presets','activePreset','sound'];
 const safeIds=(v,f,max=20)=>Array.isArray(v)?[...new Set(v)].filter(id=>UNITS.some(u=>u.id===id&&u.faction===f)).slice(0,max):[];
 function progress(data){
   const f=['union','black_comet','astra'];const clamp=(v,min,max)=>Math.min(max,Math.max(min,Number.isFinite(v)?Math.floor(v):min));const next=SESSION_DEFAULT();
   next.faction=f.includes(data.faction)?data.faction:'union';next.unlocked=clamp(data.unlocked,1,10);next.stage=clamp(data.stage,1,next.unlocked);next.credits=clamp(data.credits,0,100000000);next.activePreset=clamp(data.activePreset,1,3);next.sound=data.sound!==false;
   for(const faction of f){next.owned[faction]=safeIds(data.owned?.[faction]||next.owned[faction],faction);for(const slot of [1,2,3]){const key=faction+'|'+slot;if(Array.isArray(data.presets?.[key]))next.presets[key]=safeIds(data.presets[key],faction,8).filter(id=>next.owned[faction].includes(id))}}
   next.deck=safeIds(data.deck,next.faction,8).filter(id=>next.owned[next.faction].includes(id));return Object.fromEntries(fields.map(k=>[k,next[k]]));
 }
 if(archived){
   const launch=()=>{
     storeProfile();const now=JSON.stringify(progress(profileData));let send=now!==JSON.stringify(progress(SESSION_DEFAULT()));
     try{send=send&&localStorage.getItem('corium_transferred_v030')!==now;if(send)localStorage.setItem('corium_transferred_v030',now)}catch{}
     let music='';
     try{
       const pref=localStorage.getItem('corium_music_v17');
       if((pref==='on'||pref==='off')&&localStorage.getItem('corium_music_transferred')!==pref){
         music='&music='+pref;localStorage.setItem('corium_music_transferred',pref);
       }
     }catch{}
     location.assign(operating+'/game'+(send?'#formation='+encodeURIComponent(now):'#mission')+music)
   };
   document.addEventListener('click',e=>{if(e.target.closest('#homeStart,#planetMission,#menuStages,#go')){e.preventDefault();e.stopImmediatePropagation();launch()}},true);return;
 }
 const handoff=location.hash.match(/^(#mission|#formation=.*)&music=(on|off)$/);
 if(handoff){
   FieldMusic.setEnabled(handoff[2]==='on');history.replaceState(null,'',location.pathname+handoff[1]);
 }
 if(location.hash.startsWith('#formation=')){
   try{const incoming=progress(JSON.parse(decodeURIComponent(location.hash.slice(11))));const existing=progress(profileData),starter=progress(SESSION_DEFAULT());
     if(JSON.stringify(existing)===JSON.stringify(starter)||JSON.stringify(existing)===JSON.stringify(incoming)||confirm('이 기기의 운영 BETA 편성에 이전 지휘소의 진행 기록을 적용할까요?')){
       Object.assign(profileData,incoming);profileDb[activeProfile].data=profileData;loadProfile(activeProfile);storeProfile();renderMenu()
     }
   }catch{toast('이전 편성 정보를 읽을 수 없습니다.')}finally{history.replaceState(null,'',location.pathname+location.search);showMenu('stages')}
 }
 // Resolve the current snapshot just before departure. Running fights keep their original URL and data.
 let pass=false;
 document.addEventListener('click',async e=>{const go=e.target.closest('#go');if(!go||pass)return;e.preventDefault();e.stopImmediatePropagation();
   try{const r=await fetch('/api/live',{cache:'no-store'});if(!r.ok)throw Error();const live=await r.json();if(location.pathname!==live.playUrl){storeProfile();location.assign(live.playUrl+'#mission');return}pass=true;go.click()}catch{toast('BETA 서버 연결을 확인하세요.')}finally{pass=false}
 },true);
 if(location.hash==='#mission'){history.replaceState(null,'',location.pathname);showMenu('stages')}
})();
