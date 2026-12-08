'use strict';
const $=id=>document.getElementById(id);
let config,token=null,busy=false;
const message=text=>{$('status').textContent=text};
function buttons(disabled){for(const id of ['login','signup','reload','logout'])$(id).disabled=disabled;}
function showSignedOut(){token=null;$('account').hidden=true;$('auth').hidden=false;$('password').value='';$('identifier').textContent='';$('name').textContent='';$('roster').replaceChildren();}
async function json(url,options){
 const response=await fetch(url,{...options,cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(20000)});
 const data=await response.json().catch(()=>({}));
 if(!response.ok){const e=new Error('request_failed');e.status=response.status;e.code=data.error_code||data.code||data.error;throw e}
 return data;
}
function auth(path,body,accessToken){
 const headers={apikey:config.publishable,'Content-Type':'application/json'};
 if(accessToken)headers.Authorization='Bearer '+accessToken;
 return json(config.url+'/auth/v1/'+path,{method:'POST',headers,body:body===undefined?undefined:JSON.stringify(body)});
}
async function account(bootstrap){
 const data=await json(bootstrap?'/v1/account/bootstrap':'/v1/account',{method:bootstrap?'POST':'GET',headers:{Authorization:'Bearer '+token}});
 $('name').textContent=data.profile.display_name;
 $('identifier').textContent='Player ID: '+data.profile.user_id;
 $('credits').textContent=String(data.wallet?.credits??0);
 $('elites').textContent=String(data.elites.length)+'/60';
 $('clears').textContent=String(data.campaign.filter(x=>x.clears>0).length);
 const items=data.elites.slice().sort((a,b)=>a.elite_id.localeCompare(b.elite_id)).map(x=>{const li=document.createElement('li');li.textContent=x.elite_id+' Lv.'+x.level;return li});
 $('roster').replaceChildren(...items);$('auth').hidden=true;$('account').hidden=false;message('클라우드 계정 조회 성공');
}
function errorText(e){
 if(e.status===429)return '요청이 너무 많습니다. 잠시 후 다시 시도하세요.';
 if(e.code==='email_not_confirmed')return '이메일 인증을 완료한 뒤 다시 로그인하세요.';
 if(e.status===400||e.status===401)return '로그인 또는 인증 요청에 실패했습니다. 이메일·비밀번호와 인증 상태를 확인하세요.';
 if(e.status===503)return '서버 또는 데이터베이스 연결을 확인 중입니다.';
 return '연결 오류가 발생했습니다. 다시 시도하세요.';
}
async function task(fn){if(busy)return;busy=true;buttons(true);try{await fn()}catch(e){if(e.status===401&&token)showSignedOut();message(errorText(e))}finally{buttons(false);busy=false}}
async function credentials(signup){
 if(!$('auth').reportValidity())return;
 const email=$('email').value.trim(),password=$('password').value;
 $('password').value='';
 await task(async()=>{
   message(signup?'회원가입 요청 중':'로그인 확인 중');
   const data=await auth(signup?'signup':'token?grant_type=password',{email,password});
   if(!data.access_token){message('가입 요청이 접수되었습니다. 인증 이메일 확인 후 다시 로그인하세요.');return}
   token=data.access_token;
   try{await account(true)}catch(e){showSignedOut();throw e}
 });
}
$('auth').addEventListener('submit',e=>{e.preventDefault();credentials(false)});
$('signup').addEventListener('click',()=>credentials(true));
$('reload').addEventListener('click',()=>task(()=>account(false)));
$('logout').addEventListener('click',()=>task(async()=>{
 const old=token;showSignedOut();
 try{if(old)await auth('logout?scope=local',undefined,old);message('로그아웃되었습니다.')}catch{message('이 페이지에서 로그아웃했습니다. 서버 세션 종료는 확인되지 않았습니다.')}
}));
(async()=>{
 // This isolated preview uses fresh password sign-in, never consumes URL tokens.
 if(location.hash||location.search)history.replaceState(null,'',location.pathname);
 try{config=await json('/v1/public-config');await json('/readyz');showSignedOut();message('서버 연결 완료. 로그인 또는 회원가입을 시작하세요.')}
 catch{message('계정 서버 준비 중입니다. 운영자가 DB 연결을 마친 후 새로고침하세요.')}
})();
