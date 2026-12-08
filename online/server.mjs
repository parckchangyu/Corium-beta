import http from 'node:http';
import {pathToFileURL} from 'node:url';
import {readFileSync} from 'node:fs';
import {handleSession} from './session.mjs';
import {createAiManager} from './ai-manager.mjs';
import {createFriendManager} from './friend-manager.mjs';
import {createArchiveStore} from './match-archive.mjs';
import {createGameGateway} from './game-gateway.mjs';
import {servePlayer,playerAvailable} from './player-delivery.mjs';
import {PIN} from './player-transform.mjs';
const assets=new Map([['/account',['account.html','text/html; charset=utf-8']],['/account.css',['account.css','text/css; charset=utf-8']],['/account.js',['account.js','text/javascript; charset=utf-8']],['/ai',['ai.html','text/html; charset=utf-8']],['/ai.js',['ai.js','text/javascript; charset=utf-8']],['/ai.css',['ai.css','text/css; charset=utf-8']],['/friend',['friend.html','text/html; charset=utf-8']],['/friend.js',['friend.js','text/javascript; charset=utf-8']],['/launch',['launch.html','text/html; charset=utf-8']],['/launch.js',['launch.js','text/javascript; charset=utf-8']],['/online-menu.js',['online-menu.js','text/javascript; charset=utf-8']],['/online-skill-preview.js',['online-skill-preview.js','text/javascript; charset=utf-8']],['/online-menu.css',['online-menu.css','text/css; charset=utf-8']],['/online.webmanifest',['online.webmanifest','application/manifest+json']]]);
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

class ApiError extends Error{constructor(status,code){super(code);this.status=status}}
export function configuration(env=process.env){return {url:env.SUPABASE_URL||'',publishable:env.SUPABASE_PUBLISHABLE_KEY||'',secret:env.SUPABASE_SECRET_KEY||'',origin:env.CORIUM_ALLOWED_ORIGIN||'',appOrigin:env.RENDER_EXTERNAL_URL||env.CORIUM_PUBLIC_ORIGIN||''}}
export function publicConfigured(c){try{const u=new URL(c.url);return u.protocol==='https:'&&u.hostname.endsWith('.supabase.co')&&u.origin===c.url&&c.publishable.startsWith('sb_publishable_')}catch{return false}}
export function configured(c){return publicConfigured(c)&&c.secret.startsWith('sb_secret_')}
export function createApp(c,fetchImpl=fetch){
 async function call(path,{token,privileged=false,method='GET',body}={}){
   const headers={apikey:privileged?c.secret:c.publishable,Accept:'application/json'};
   if(token)headers.Authorization='Bearer '+token;
   if(body!==undefined)headers['Content-Type']='application/json';
   let r;try{r=await fetchImpl(c.url+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(8000),redirect:'error'})}catch{throw new ApiError(503,'upstream_unavailable')}
   if(!r.ok){if(path==='/auth/v1/user'&&[400,401,403].includes(r.status))throw new ApiError(401,'invalid_session');throw new ApiError(503,'upstream_unavailable')}
   try{return await r.json()}catch{throw new ApiError(503,'invalid_upstream_response')}
 }
 async function authenticate(req){
   const token=/^Bearer ([^\s]+)$/.exec(req.headers.authorization||'')?.[1];
   if(!token||token.length>8192)throw new ApiError(401,'authentication_required');
   const user=await call('/auth/v1/user',{token});
   if(!UUID.test(user?.id||'')||user.is_anonymous===true)throw new ApiError(401,'invalid_session');
   return {id:user.id,token};
 }
 async function readAccount(user){
   const data=await call('/rest/v1/rpc/corium_account_snapshot',{token:user.token,method:'POST',body:{}});
   if(!data?.profile)throw new ApiError(404,'account_not_initialized');
   if(data.profile.user_id!==user.id||data.wallet?.user_id!==user.id||!['elites','squads','members','campaign','archive'].every(k=>Array.isArray(data[k])&&data[k].every(r=>r.user_id===user.id)))throw new ApiError(503,'invalid_account_response');
   return data;
 }
 const archiveStore=configured(c)?createArchiveStore({url:c.url,secret:c.secret},fetchImpl):null;
 const snapshot=JSON.parse(readFileSync(new URL('../infra/beta/balance.json',import.meta.url),'utf8'));
 if(snapshot.version!==PIN.balance)throw Error('online balance pin mismatch');
 const ai=createAiManager({archiveStore,economy:snapshot.economy});
 const friends=createFriendManager({archiveStore,economy:snapshot.economy,otherBusy:uid=>ai.busy(uid),settleRewards:async id=>call('/rest/v1/rpc/corium_settle_friend_rewards',{privileged:true,method:'POST',body:{p_match_id:id}})});
 const gateway=createGameGateway({manager:ai,friends,readAccount});
 const server=http.createServer(async(req,res)=>{
   const origin=req.headers.origin;
   const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Vary':'Origin'};
   const respond=(status,data)=>{res.writeHead(status,headers);res.end(JSON.stringify(data))};
   try{
     if(origin&&(origin===c.origin||origin===c.appOrigin)){headers['Access-Control-Allow-Origin']=origin;headers['Access-Control-Allow-Methods']='GET, POST, OPTIONS';headers['Access-Control-Allow-Headers']='Authorization, Content-Type'}
     else if(origin&&req.url!=='/healthz'&&req.url!=='/readyz')return respond(403,{error:'origin_not_allowed'});
     if(req.method==='OPTIONS'&&origin&&(origin===c.origin||origin===c.appOrigin)){res.writeHead(204,headers);return res.end()}
     const pathname=req.url.split('?')[0];
     if(servePlayer(req,res,gateway.identity(req)))return;
     if(req.method==='GET'&&pathname==='/v1/player-build')return respond(200,{available:playerAvailable(),...PIN});
     if(req.method==='GET'&&(pathname==='/'||assets.has(pathname))){
       const [file,type]=assets.get(pathname==='/'?'/launch':pathname);
       const connect=publicConfigured(c)?' '+c.url:'';
       const assetHeaders={...headers,'Content-Type':type,'Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; manifest-src 'self'; connect-src 'self'"+connect+"; form-action 'none'; base-uri 'none'; frame-ancestors 'none'"};
       res.writeHead(200,assetHeaders);return res.end(readFileSync(new URL(file,import.meta.url)));
     }
     if(req.method==='GET'&&req.url==='/v1/public-config'){
       if(!publicConfigured(c))return respond(503,{error:'public_config_missing'});
       return respond(200,{url:c.url,publishable:c.publishable});
     }
     if(req.method==='GET'&&req.url==='/healthz')return respond(200,{service:'corium-online-beta',status:'alive',stage:'foundation'});
     if(req.method==='GET'&&req.url==='/readyz'){
       if(!configured(c))return respond(503,{ready:false,reason:'database_credentials_missing'});
       const rows=await call('/rest/v1/elite_catalog?select=elite_id&limit=1',{privileged:true});
       if(!Array.isArray(rows)||!rows.length)throw new ApiError(503,'catalog_unavailable');
       return respond(200,{ready:true,database:'reachable'});
     }
     if(req.url.startsWith('/v1/ai/')||req.url.startsWith('/v1/friend/')||req.url==='/v1/game/account'){if(!configured(c))return respond(503,{error:'database_credentials_missing'});return await gateway.handle(req,headers,respond,c)}
     if(req.url.startsWith('/v1/session/')){
       return await handleSession({req,headers,respond,c,fetchImpl,isConfigured:configured(c),onGameAuthorize:async token=>gateway.authorize(req,headers,await authenticate({headers:{authorization:'Bearer '+token}})),onLogout:()=>gateway.revoke(req,headers),loadAccount:async (token,mutation)=>{
         const user=await authenticate({headers:{authorization:'Bearer '+token}});
         await call('/rest/v1/rpc/corium_initialize_player',{privileged:true,method:'POST',body:{p_user_id:user.id,p_display_name:'Commander-'+user.id.slice(0,8)}});
         if(mutation){
           if(mutation.expectedUserId!==user.id)throw new ApiError(409,'account_changed');
           const result=await call('/rest/v1/rpc/corium_save_squad',{privileged:true,method:'POST',body:{p_user_id:user.id,p_faction:mutation.faction,p_slot:mutation.slot,p_expected_revision:mutation.revision,p_elite_ids:mutation.elites}});
           if(!result?.ok)throw new ApiError(result?.error==='revision_conflict'?409:400,result?.error==='revision_conflict'?'revision_conflict':'invalid_squad');
         }
         return readAccount(user);
       }});
     }
     const bootstrap=req.method==='POST'&&req.url==='/v1/account/bootstrap',read=req.method==='GET'&&req.url==='/v1/account';
     if(!bootstrap&&!read)return respond(404,{error:'not_found'});
     if(!configured(c))return respond(503,{error:'database_credentials_missing'});
     if(bootstrap&&(req.headers['transfer-encoding']||Number(req.headers['content-length']||0)!==0))return respond(400,{error:'body_not_allowed'});
     const user=await authenticate(req);
     if(bootstrap)await call('/rest/v1/rpc/corium_initialize_player',{privileged:true,method:'POST',body:{p_user_id:user.id,p_display_name:'Commander-'+user.id.slice(0,8)}});
     return respond(200,await readAccount(user));
   }catch(e){return respond(e instanceof ApiError?e.status:500,{error:e instanceof ApiError?e.message:'internal_error'})}
 });
 const timer=setInterval(()=>{ai.sweep();friends.sweep()},50);timer.unref();server.on('close',()=>clearInterval(timer));
 return server;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const server=createApp(configuration());server.requestTimeout=15000;server.headersTimeout=10000;
 server.listen(Number(process.env.PORT||10000),'0.0.0.0',()=>console.log('CORIUM online foundation listening'));
}
