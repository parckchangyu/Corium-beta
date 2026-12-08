'use strict';
const $=id=>document.getElementById(id),names={union:'연합국',black_comet:'블랙코멧',astra:'아스트라'},levels={easy:'쉬움',normal:'보통',hard:'어려움'};
let current=null,selected=null,busy=false,stopped=false,seat=0;
let initialCode=location.hash.slice(1);
try{if(/^[a-f0-9]{24}$/.test(initialCode))sessionStorage.setItem('corium-beta-invite',initialCode);else initialCode=sessionStorage.getItem('corium-beta-invite')||''}catch{}
if(/^[a-f0-9]{24}$/.test(initialCode))$('code').value=initialCode;
if(location.hash)history.replaceState(null,'',location.pathname);
function options(){return {faction:$('faction').value,slot:Number($('slot').value)}}
const notice=s=>{$('notice').textContent=s};
async function post(path,body={}){
 const r=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(12000)});
 const data=await r.json().catch(()=>({}));if(!r.ok){const e=Error(data.error||'connection_error');e.status=r.status;throw e}return data;
}
async function authorize(){const fn=()=>post('/v1/session/game-authorize');return navigator.locks?.request?navigator.locks.request('corium-beta-session',fn):fn()}
async function api(action,b){try{return await post('/v1/friend/'+action,b)}catch(e){if(e.status===401){await authorize();return post('/v1/friend/'+action,b)}throw e}}
const refreshOptions=(el,items)=>{const old=el.value;el.replaceChildren(...items.map(([name,value])=>new Option(name,value)));if(items.some(x=>String(x[1])===old))el.value=old};
function show(data){
 current=data;
 if(data.state==='none'||data.state==='closed'||data.state==='aborted'&&!data.view){
  $('battle').hidden=true;$('lobby').hidden=true;$('setup').hidden=false;return
 }
 seat=data.seat;
 if(data.state==='waiting'||data.state==='lobby'){
  $('battle').hidden=true;$('lobby').hidden=false;$('setup').hidden=true;
  $('lobbyPlayers').replaceChildren(...data.players.map((p,i)=>{const e=document.createElement('p');e.textContent=p?(i===seat?'나: ':'친구: ')+p.name+' / '+names[p.faction]+' / '+p.growth.map(x=>x.id+' Lv.'+x.level+' T'+x.tier).join(', ')+' / '+(p.ready?'준비 완료':'대기'):'친구 참가 대기 중';return e}));
  $('inviteText').textContent=data.invite?'초대 코드: '+data.invite:'';
  $('share').hidden=!data.invite;$('lobbyReady').disabled=data.state!=='lobby';$('lobbyReady').textContent=data.players[seat].ready?'준비 취소':'준비 완료';
  return;
 }
 const v=data.view;$('setup').hidden=data.state==='running'||data.state==='completed'&&data.archive!=='saved';$('lobby').hidden=true;$('battle').hidden=false;
 if(!v.elites.some(u=>u.side===seat&&u.serial===selected))selected=null;
 $('meta').textContent=names[v.teams[seat]]+' vs '+names[v.teams[1-seat]]+' · 전장 '+v.stage+'\nROUND '+v.round+' / '+v.phase+' '+Math.ceil(v.left)+'초\n코리움 '+v.corium[seat]+' : '+v.corium[1-seat]+' · 캐리어 '+Math.ceil(v.carrierHP[seat])+' : '+Math.ceil(v.carrierHP[1-seat]);
 const mine=(x,y)=>v.mines.some(p=>p[0]===x&&p[1]===y),rock=(x,y)=>v.obstacles.some(p=>p[0]===x&&p[1]===y);
 const dock=(site,x,y)=>site===0?y===7&&x>=2&&x<=5:site===1?x===7&&y>=2&&y<=5:site===2?y===0&&x>=2&&x<=5:x===0&&y>=2&&y<=5;
 const nodes=[];
 for(let y=0;y<8;y++)for(let x=0;x<8;x++){const b=document.createElement('button'),e=v.elites.find(u=>u.x===x&&u.y===y),troops=v.troopers.filter(u=>u.x===x&&u.y===y);b.type='button';b.textContent=e?e.id+'\n'+Math.ceil(e.hp):mine(x,y)?'광산':rock(x,y)?'■':troops.length?'T'+troops.length:'';b.className=e?(e.side===seat?'home':'enemy')+(e.serial===selected?' selected':''):mine(x,y)?'mine':rock(x,y)?'rock':'';if(dock(v.sites[seat],x,y))b.classList.add('dock-own');if(dock(v.sites[1-seat],x,y))b.classList.add('dock-enemy');b.setAttribute('aria-label',x+','+y+' '+b.textContent+(dock(v.sites[seat],x,y)?' 아군 정박지':''));b.disabled=data.state!=='running';b.onclick=()=>cell(x,y,e,troops);nodes.push(b)}
 $('board').replaceChildren(...nodes);
 refreshOptions($('deploy'),[['출격 선택',''],...v.hand.map(id=>[id,id])]);
 const own=v.elites.find(u=>u.serial===selected&&u.side===seat);
 refreshOptions($('skill'),(own?.skills||[]).map(s=>[s.name||s.id,s.id]));
 $('selection').textContent=own?'선택: '+own.id:'아군 엘리트를 선택하거나 출격할 토큰을 선택하세요.';
 for(const id of ['guard','hull','withdraw','produce','ready','leave'])$(id).disabled=data.state!=='running';
 $('ready').textContent=v.ready[seat]?'준비 취소':'준비 완료';
 $('result').textContent=data.state==='completed'?(v.winner===seat?'승리':v.winner===2?'무승부':'패배')+' · 기록 '+data.archive+' · 보상 '+data.reward+' / '+(data.rewardCredits??0)+' 크레딧':data.state==='aborted'?'중단: '+data.reason:'';
}
async function task(fn){if(busy)return;busy=true;try{await fn()}catch(e){notice(e.message==='growth_policy_unavailable'?'육성 공식 연결이 필요합니다.':e.status===401?'계정 페이지에서 로그인해 주세요.':e.message==='database_credentials_missing'?'서버 DB 인증키 설정이 필요합니다.':'요청 실패: '+e.message)}finally{busy=false}}
async function command(c){if(!current||current.state!=='running')return;await task(async()=>{const d=await api('command',{id:current.id,seq:current.view.nextSeq,round:current.view.round,phase:current.view.phase,command:c});show(d);notice(d.command.ok?'명령 수락':'명령 거부: '+d.command.error)})}
function cell(x,y,e,troops){const mode=$('mode').value,unit=selected;if(e?.side===seat&&mode!=='skill'){selected=e.serial;show(current);return}
 if(mode==='deploy'){const eliteId=$('deploy').value;if(eliteId)command({type:'deploy',eliteId,cell:{x,y}});return}
 if(!unit)return;
 if(mode==='skill'){const own=current.view.elites.find(u=>u.serial===unit),s=own?.skills?.find(s=>s.id===$('skill').value);if(!s)return;const c={type:'skill',unit,skill:s.id};if(s.target==='area'||s.target==='tile')c.cell={x,y};else if(s.target!=='self'){const t=e||troops.find(t=>!t.foreman&&(t.side===seat)===(s.target==='ally'));if(!t)return;c.target=e?{kind:'elite',serial:e.serial}:{kind:'trooper',seat:t.side,serial:t.serial}}command(c);return}
 command({type:mode,unit,cell:{x,y}});
}
for(const [id,type] of [['guard','guard'],['hull','attack-carrier'],['withdraw','withdraw']])$(id).onclick=()=>{if(selected)command({type,unit:selected})};
$('produce').onclick=()=>command({type:'produce'});$('ready').onclick=()=>command({type:'ready',value:!current.view.ready[seat]});$('leave').onclick=()=>task(async()=>{if(confirm('진행 중인 대전을 종료할까요?')){show(await api('leave',{id:current.id}));notice('대전 종료')}});
$('setup').onsubmit=e=>{e.preventDefault();task(async()=>{show(await api('create',{...options(),stage:$('stage').value?Number($('stage').value):null}));notice('초대방 생성')})};
$('join').onclick=()=>task(async()=>{show(await api('join',{...options(),code:$('code').value.trim().toLowerCase()}));try{sessionStorage.removeItem('corium-beta-invite')}catch{}notice('친구 방 참가')});
$('share').onclick=()=>task(async()=>{if(current?.invite){const link=location.origin+'/friend#'+current.invite;try{await navigator.clipboard.writeText(link);notice('초대 링크를 복사했습니다.')}catch{ $('inviteText').textContent=link;notice('링크를 길게 눌러 복사하세요.')}}});
$('lobbyReady').onclick=()=>task(async()=>{const p=current.players[seat];show(await api('ready',{id:current.id,value:!p.ready,faction:p.faction,slot:p.slot}));notice('준비 상태 업데이트')});
$('lobbyLeave').onclick=()=>task(async()=>{await api('leave',{id:current.id});show({state:'none'});notice('방에서 나왔습니다.')});
for(let i=1;i<=20;i++)$('stage').add(new Option('스테이지 '+i,i));
async function poll(){if(stopped)return;if(!busy&&current&&current.id&&(['waiting','lobby','running'].includes(current.state)||current.state==='completed'&&(current.archive!=='saved'||current.reward==='pending')))await task(async()=>show(await api('state',{id:current.id})));setTimeout(poll,300)}
window.addEventListener('pagehide',()=>{stopped=true});window.addEventListener('pageshow',e=>{if(e.persisted){stopped=false;poll()}});
(async()=>{await task(async()=>{try{await authorize()}catch(e){if(e.status===401){location.replace('/account?next=friend');return}throw e}show(await api('state',{}));notice('계정 연결 완료 · 방 만들기 또는 초대 코드 참가')});poll()})();
