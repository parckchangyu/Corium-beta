// Same-origin account preview. Refresh token is never exposed to JavaScript.
const COOKIE='__Host-corium-refresh';
const cookie=(value,age=31536000)=>COOKIE+'='+encodeURIComponent(value)+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+age;
const clear=()=>cookie('',0);
const validToken=s=>typeof s==='string'&&s.length>0&&s.length<=3000&&/^[A-Za-z0-9._~-]+$/.test(s);
function readCookie(req){
 const raw=(req.headers.cookie||'').split(';').map(s=>s.trim()).filter(s=>s.startsWith(COOKIE+'='));
 if(raw.length!==1)return null;
 try{const v=decodeURIComponent(raw[0].slice(COOKIE.length+1));return validToken(v)?v:null}catch{return null}
}
async function readBody(req){
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||''))throw Object.assign(new Error(),{status:400});
 let size=0;const chunks=[];
 for await(const chunk of req){size+=chunk.length;if(size>4096)throw Object.assign(new Error(),{status:413});chunks.push(chunk)}
 try{return JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{throw Object.assign(new Error(),{status:400})}
}
export async function handleSession({req,headers,respond,c,fetchImpl,isConfigured,loadAccount,onGameAuthorize,onLogout}){
 const action=req.url.slice('/v1/session/'.length);
 if(!['login','signup','restore','logout','save-squad','game-authorize'].includes(action)||req.method!=='POST')return respond(404,{error:'not_found'});
 if(!c.appOrigin||req.headers.origin!==c.appOrigin)return respond(403,{error:'origin_not_allowed'});
 if(action!=='logout'&&!isConfigured)return respond(503,{error:'database_credentials_missing'});
 const old=readCookie(req);
 async function auth(path,body,access){
  let r;
  const h={apikey:c.publishable,'Content-Type':'application/json',Accept:'application/json'};
  if(access)h.Authorization='Bearer '+access;
  try{r=await fetchImpl(c.url+'/auth/v1/'+path,{method:'POST',headers:h,body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(8000),redirect:'error'})}
  catch{throw Object.assign(new Error(),{status:503})}
  const data=r.status===204?{}:await r.json().catch(()=>({}));
  if(!r.ok)throw Object.assign(new Error(),{status:r.status===429?429:[400,401,403,422].includes(r.status)?401:503,code:data.error_code||data.code});
  return data;
 }
 const refresh=()=>auth('token?grant_type=refresh_token',{refresh_token:old});
 if(action==='logout'){
  headers['Set-Cookie']=clear();onLogout?.();
  if(!old)return respond(200,{signedOut:true,serverRevoked:true});
  try{const data=await refresh();if(!validToken(data.access_token))throw new Error();await auth('logout?scope=local',undefined,data.access_token);return respond(200,{signedOut:true,serverRevoked:true})}
  catch(e){return respond(200,{signedOut:true,serverRevoked:e.status===401})}
 }
 try{
  let data,mutation;
  if(action==='save-squad'){
   const b=await readBody(req);
   if(!b||Object.keys(b).sort().join(',')!=='elites,expectedUserId,faction,revision,slot'||typeof b.expectedUserId!=='string'||!['union','black_comet','astra'].includes(b.faction)||!Number.isInteger(b.slot)||b.slot<1||b.slot>3||!Number.isSafeInteger(b.revision)||b.revision<0||b.revision>2147483646||!Array.isArray(b.elites)||b.elites.length>5||new Set(b.elites).size!==b.elites.length||b.elites.some(e=>typeof e!=='string'||! /^[UBA][0-9]{2}$/.test(e)))return respond(400,{error:'invalid_squad'});
   mutation=b;
  }
  if(action==='restore'||action==='save-squad'||action==='game-authorize'){
   if(!old){headers['Set-Cookie']=clear();return respond(401,{error:'authentication_required'})}
   data=await refresh();
  }else{
   const body=await readBody(req);
   if(!body||typeof body.email!=='string'||typeof body.password!=='string'||body.email.length>254||body.password.length<8||body.password.length>128||!body.email.includes('@'))return respond(400,{error:'invalid_credentials'});
   data=await auth(action==='login'?'token?grant_type=password':'signup',{email:body.email.trim(),password:body.password});
   if(action==='signup'&&!data.access_token){headers['Set-Cookie']=clear();onLogout?.();return respond(200,{confirmationRequired:true})}
  }
  if(!validToken(data.access_token)||!validToken(data.refresh_token))return respond(503,{error:'invalid_session_response'});
  // Set the rotated refresh token even if the account query temporarily fails.
  headers['Set-Cookie']=cookie(data.refresh_token);
  if(action==='login'||action==='signup')onLogout?.();
  if(action==='game-authorize')return respond(200,await onGameAuthorize(data.access_token));
  const account=await loadAccount(data.access_token,mutation);
  return respond(200,{account});
 }catch(e){
  if((action==='restore'||action==='save-squad'||action==='game-authorize')&&e.status===401)headers['Set-Cookie']=clear();
  const status=[400,401,409,413,429,503].includes(e.status)?e.status:503;
  const error=status===409?(e.message==='account_changed'?'account_changed':'revision_conflict'):e.message==='invalid_squad'?'invalid_squad':e.code==='email_not_confirmed'?'email_not_confirmed':status===401?'invalid_session':status===429?'rate_limit':status===503?'upstream_unavailable':'invalid_request';
  return respond(status,{error});
 }
}
