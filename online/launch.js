'use strict';
const status=document.getElementById('status'),retry=document.getElementById('retry');
async function start(){retry.hidden=true;status.textContent='서버 및 로그인 상태 확인 중';
 try{
  const build=await fetch('/v1/player-build',{cache:'no-store'}).then(r=>r.json());
  if(!build.available){status.textContent='온라인 Three.js 빌드가 아직 준비되지 않았습니다.';retry.hidden=false;return}
  const f=()=>fetch('/v1/session/game-authorize',{method:'POST',credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(20000)});
  const r=await (navigator.locks?.request?navigator.locks.request('corium-beta-session',f):f());
  if(r.status===401){location.replace('/account?next=game');return}
  if(!r.ok){status.textContent='온라인 서버 인증 및 DB 설정을 확인하세요.';retry.hidden=false;return}
  location.replace('/game/');
 }catch{status.textContent='온라인 서버에 연결할 수 없습니다.';retry.hidden=false}
}
retry.onclick=start;start();
