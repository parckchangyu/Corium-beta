'use strict';
const $=id=>document.getElementById(id);
const returnMode=new URLSearchParams(location.search).get('next');
const returnPaths={game:'/launch',ai:'/ai',friend:'/friend'};
const returnPath=Object.hasOwn(returnPaths,returnMode)?returnPaths[returnMode]:null;
let busy=false,currentAccount=null;
const message=text=>{$('status').textContent=text};
function buttons(disabled){for(const id of ['login','signup','reload','logout','saveSquad','squadFaction','squadSlot'])$(id).disabled=disabled}
function signedOut(){currentAccount=null;$('squadSeats').replaceChildren();$('account').hidden=true;$('auth').hidden=false;$('password').value='';$('identifier').textContent='';$('name').textContent='';$('roster').replaceChildren()}
async function json(url,options={}){
 const r=await fetch(url,{...options,cache:'no-store',credentials:'same-origin',redirect:'error',referrerPolicy:'same-origin',signal:AbortSignal.timeout(20000)});
 const data=await r.json().catch(()=>({}));
 if(!r.ok){const e=new Error('request_failed');e.status=r.status;e.code=data.error;throw e}
 return data;
}
function session(action,body){
 const run=()=>json('/v1/session/'+action,{method:'POST',headers:body?{'Content-Type':'application/json'}:undefined,body:body?JSON.stringify(body):undefined});
 // Serialize token rotation across tabs when Web Locks is available.
 return navigator.locks?.request?navigator.locks.request('corium-beta-session',run):run();
}
function showAccount(data){
 currentAccount=data;
 if(returnPath){location.replace(returnPath);return}
 $('name').textContent=data.profile.display_name;
 $('identifier').textContent='Player ID: '+data.profile.user_id;
 $('credits').textContent=String(data.wallet?.credits??0);
 $('elites').textContent=String(data.elites.length)+'/60';
 $('clears').textContent=String(data.campaign.filter(x=>x.clears>0).length);
 $('roster').replaceChildren(...data.elites.slice().sort((a,b)=>a.elite_id.localeCompare(b.elite_id)).map(x=>{const li=document.createElement('li');li.textContent=x.elite_id+' Lv.'+x.level;return li}));
 renderSquad();$('auth').hidden=true;$('account').hidden=false;message('클라우드 계정 연결 성공 · 자동 로그인 유지');
}
function renderSquad(){
 if(!currentAccount)return;
 const faction=$('squadFaction').value,slot=Number($('squadSlot').value);
 const prefix={union:'U',black_comet:'B',astra:'A'}[faction];
 const pool=currentAccount.elites.filter(e=>e.elite_id.startsWith(prefix)).sort((a,b)=>a.elite_id.localeCompare(b.elite_id));
 const saved=currentAccount.members.filter(e=>e.faction===faction&&e.slot===slot).sort((a,b)=>a.position-b.position);
 $('squadSeats').replaceChildren(...Array.from({length:5},(_,i)=>{
  const wrap=document.createElement('div'),label=document.createElement('label'),select=document.createElement('select');
  select.id='seat'+i;label.htmlFor=select.id;label.textContent=i===0?'캡틴':'엘리트 '+(i+1);
  select.add(new Option('미편성',''));for(const e of pool)select.add(new Option(e.elite_id+' · Lv.'+e.level,e.elite_id));
  select.value=saved[i]?.elite_id||'';wrap.append(label,select);return wrap;
 }));
}
$('squadFaction').addEventListener('change',renderSquad);$('squadSlot').addEventListener('change',renderSquad);
$('saveSquad').addEventListener('click',()=>task(async()=>{
 if(!currentAccount)return;
 const faction=$('squadFaction').value,slot=Number($('squadSlot').value),elites=Array.from({length:5},(_,i)=>$('seat'+i).value).filter(Boolean);
 if(new Set(elites).size!==elites.length){message('같은 엘리트를 두 번 편성할 수 없습니다.');return}
 const revision=currentAccount.squads.find(s=>s.faction===faction&&s.slot===slot)?.revision??0;
 try{const result=await session('save-squad',{expectedUserId:currentAccount.profile.user_id,faction,slot,revision,elites});showAccount(result.account);message('클라우드 편성 저장 완료')}
 catch(e){if(e.status===409){await restore();message('다른 기기의 변경 또는 계정 전환을 감지했습니다. 최신 편성을 불러왔으니 확인 후 다시 저장하세요.')}else if(e.status===401){signedOut();message('다시 로그인하세요.')}else throw e}
}));
function errorText(e){
 if(e.code==='invalid_squad')return '편성할 수 없는 엘리트가 포함되어 있습니다.';
 if(e.status===429)return '요청이 너무 많습니다. 잠시 후 다시 시도하세요.';
 if(e.code==='email_not_confirmed')return '이메일 인증을 완료한 뒤 다시 로그인하세요.';
 if(e.status===400||e.status===401)return '이메일·비밀번호 또는 인증 상태를 확인하세요.';
 return '연결 오류가 발생했습니다. 로그인 기록은 유지됩니다. 다시 시도하거나 새로고침하세요.';
}
async function task(fn){if(busy)return;busy=true;buttons(true);try{await fn()}catch(e){message(errorText(e))}finally{buttons(false);busy=false}}
async function restore(){
 try{const data=await session('restore');showAccount(data.account)}
 catch(e){if(e.status===401){signedOut();message('로그인 또는 회원가입을 시작하세요.')}else throw e}
}
async function credentials(signup){
 if(!$('auth').reportValidity())return;
 const email=$('email').value.trim(),password=$('password').value;$('password').value='';
 await task(async()=>{
  message(signup?'회원가입 요청 중':'로그인 확인 중');
  const data=await session(signup?'signup':'login',{email,password});
  if(data.confirmationRequired){signedOut();message('가입 요청이 접수되었습니다. 인증 이메일 확인 후 로그인하세요.');return}
  showAccount(data.account);
 });
}
$('auth').addEventListener('submit',e=>{e.preventDefault();credentials(false)});
$('signup').addEventListener('click',()=>credentials(true));
$('reload').addEventListener('click',()=>task(restore));
$('logout').addEventListener('click',()=>task(async()=>{
 const data=await session('logout');signedOut();
 message(data.serverRevoked?'로그아웃되었습니다.':'이 기기에서 로그아웃했습니다. 서버 세션 종료는 확인되지 않았습니다.');
}));
(async()=>{
 if(location.hash)history.replaceState(null,'',location.pathname+location.search);
 try{await json('/readyz');await restore()}
 catch{message('계정 서버에 연결할 수 없습니다. 잠시 후 새로고침하세요. 로그인 화면은 연결 확인 후 표시됩니다.')}
})();
