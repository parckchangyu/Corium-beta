// Short-lived, host-only game authorization. Supabase credentials never reach the game UI.
import {randomBytes,createHash} from 'node:crypto';
const COOKIE='__Host-corium-game';
const cookie=(v,age=900)=>COOKIE+'='+v+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+age;
const hash=s=>createHash('sha256').update(s).digest('hex');
const rawCookie=req=>{const matches=(req.headers.cookie||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith(COOKIE+'='));const v=matches.length===1?matches[0].slice(COOKIE.length+1):'';return /^[a-f0-9]{64}$/.test(v)?v:null};
const err=(status,message)=>Object.assign(new Error(message),{status});
export function createGameGateway({manager,readAccount,clock=Date.now}){
 const tickets=new Map();
 const remove=req=>{const v=rawCookie(req);if(v)tickets.delete(hash(v))};
 const clean=()=>{for(const [k,v] of tickets)if(v.expires<=clock())tickets.delete(k)};
 function authorize(req,headers,user){
  clean();remove(req);if(tickets.size>=64)throw err(429,'server_capacity');
  const token=randomBytes(32).toString('hex');tickets.set(hash(token),{user,expires:clock()+900000});
  headers['Set-Cookie']=[...(Array.isArray(headers['Set-Cookie'])?headers['Set-Cookie']:headers['Set-Cookie']?[headers['Set-Cookie']]:[]),cookie(token)];
  return {authorized:true};
 }
 function revoke(req,headers){
  remove(req);
  headers['Set-Cookie']=[...(Array.isArray(headers['Set-Cookie'])?headers['Set-Cookie']:headers['Set-Cookie']?[headers['Set-Cookie']]:[]),cookie('',0)];
 }
 async function body(req){
  if(!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||''))throw err(400,'json_required');
  let size=0;const chunks=[];for await(const c of req){size+=c.length;if(size>4096)throw err(413,'request_too_large');chunks.push(c)}
  try{const b=JSON.parse(Buffer.concat(chunks).toString());if(!b||typeof b!=='object'||Array.isArray(b))throw Error();return b}catch{throw err(400,'invalid_request')}
 }
 async function handle(req,headers,respond,c){
  if(req.method!=='POST'||!c.appOrigin||req.headers.origin!==c.appOrigin)return respond(403,{error:'origin_not_allowed'});
  clean();const raw=rawCookie(req),ticket=raw&&tickets.get(hash(raw));
  if(!ticket)return respond(401,{error:'game_authorization_required'});
  try{
   const b=await body(req),uid=ticket.user.id;
   if(req.url==='/v1/ai/start'){
    if(Object.keys(b).some(k=>!['faction','slot','difficulty','stage'].includes(k)))throw err(400,'invalid_ai_options');
    return respond(200,manager.start(uid,b,await readAccount(ticket.user)));
   }
   if(req.url==='/v1/ai/state'){if(Object.keys(b).some(k=>k!=='id'))throw err(400,'invalid_request');return respond(200,manager.state(uid,b.id??null))}
   if(req.url==='/v1/ai/command'){
    if(Object.keys(b).sort().join(',')!=='command,id,seq'||typeof b.id!=='string'||!Number.isSafeInteger(b.seq))throw err(400,'invalid_request');
    return respond(200,manager.command(uid,b.id,b.seq,b.command));
   }
   if(req.url==='/v1/ai/leave')return respond(200,manager.leave(uid,b.id));
   return respond(404,{error:'not_found'});
  }catch(e){return respond([400,401,403,404,409,413,429,503].includes(e.status)?e.status:500,{error:e.status?e.message:'game_error'})}
 }
 return {authorize,revoke,handle};
}
