'use strict';
(()=>{
 const id=document.documentElement.dataset.onlinePlayer;
 const link=document.getElementById('onlineAccount');
 const label=document.getElementById('onlineCreditLabel');
 if(!id||!link||!label)return;
 link.textContent='온라인 계정 · 확인 중';
 const refresh=async()=>{
  try{
   const r=await fetch('/v1/game/account',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({expectedUserId:id}),cache:'no-store',signal:AbortSignal.timeout(10000)});
   if(r.status===401||r.status===409){location.replace('/launch');return}
   if(!r.ok)throw Error();
   const a=await r.json();if(a.profile?.user_id!==id){location.replace('/launch');return}
   link.textContent='클라우드 ◇'+a.wallet.credits;
   link.title='클라우드 계정 · 보유 엘리트 '+a.elites.length+' / 60 · 계정 관리';
  }catch{link.textContent='온라인 연결 확인';link.title='계정 및 서버 연결 상태 확인'}
 };
 refresh();
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
 window.addEventListener('pageshow',e=>{if(e.persisted)refresh()});
})();
