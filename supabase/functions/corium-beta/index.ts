// CORIUM beta only. The browser never receives a service key. Every private
// operation resolves the account from Supabase Auth before reading any row.
// @ts-nocheck
import {train,validPatterns,strategyPolicy} from './network.mjs';
const api=Deno.env.get('SUPABASE_URL'), service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'), anon=Deno.env.get('SUPABASE_ANON_KEY');
const enc=new TextEncoder();
async function digest(s){
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
}
class Failure extends Error {constructor(code,status=400){super(code);this.status=status}}
function ensure(value,code='invalid',status=400){if(!value)throw new Failure(code,status)}
async function upstream(path,body,method,key=service,token=key){
  const res=await fetch(api+path,{method:method||(body?'POST':'GET'),headers:{
    apikey:key,authorization:'Bearer '+token,'Content-Type':'application/json',Prefer:'return=representation'
  },body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(12000)});
  if(!res.ok)throw new Failure(path.startsWith('/auth/')?'auth':'database',res.status===409?409:res.status<500&&path.startsWith('/auth/')?401:503);
  return res.status===204?null:await res.json();
}
const db=(p,b,m)=>upstream('/rest/v1/'+p,b,m);
const rpc=(f,b)=>db('rpc/'+f,b);
const auth=(p,b,t)=>upstream('/auth/v1/'+p,b,undefined,anon,t||anon);
const gate=async(k,lim,seconds)=>ensure(await rpc('beta_gate',{k:await digest(k),lim,seconds}),'rate',429);
const uid=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
const team=/^[a-z_]{2,24}$/;
const buildRE=/^[\w.-]{1,80}$/;
const validX=x=>Array.isArray(x)&&x.length===11&&x.every(n=>Number.isFinite(n)&&n>=0&&n<=1);
const safeInt=(n,max=1000000)=>Number.isInteger(n)&&n>=0&&n<=max;
const pack=t=>({access:t.access_token,refresh:t.refresh_token,expires:t.expires_in});
function observation(b){
  ensure(uid.test(b.id)&&buildRE.test(b.build)&&team.test(b.faction)&&team.test(b.enemy)&&
    safeInt(b.stage,999)&&b.stage>0&&safeInt(b.round,99)&&b.round>0&&safeInt(b.seq,10000)&&b.seq>0&&
    ['playing','win','loss','draw','left'].includes(b.status));
  const summary={};
  for(const k of ['ore','hull','elites','crew']){
    const a=b.summary?.[k];ensure(Array.isArray(a)&&a.length===2&&a.every(n=>safeInt(n)));summary[k]=a;
  }
  ensure(Array.isArray(b.summary.deck)&&b.summary.deck.length<=5&&b.summary.deck.every(s=>/^[A-Z][0-9]{2,3}$/.test(s)));
  summary.deck=b.summary.deck;
  const consent=b.consent===true;
  summary.mode=b.summary.mode==='arena'?'arena':'campaign';
  if(consent&&validPatterns(b.summary.patterns))summary.patterns=b.summary.patterns;
  return {id:b.id,build:b.build,stage:b.stage,round:b.round,seq:b.seq,status:b.status,faction:b.faction,
    enemy:b.enemy,consent,summary,...(consent&&validX(b.sample)?{sample:b.sample}:{})};
}
// Only the Auth admin API writes app_metadata. Never infer consent from
// user-editable metadata, an existing session or a previous browser flag.
const agreement='battle-ai-v1';
const receipt=()=>({version:agreement,accepted_at:new Date().toISOString()});
const accepted=user=>user.app_metadata?.corium_beta_ai?.version===agreement;
async function action(b,req){
  const op=b.op;
  if(op==='signup'||op==='login'){
    if(op==='signup')ensure(b.agreement===agreement,'agreement');
    const name=String(b.name||'').trim().toLowerCase();
    ensure(/^[a-z0-9_]{3,20}$/.test(name)&&typeof b.password==='string'&&b.password.length>=8&&enc.encode(b.password).length<=72,'credentials');
    const ip=(req.headers.get('x-forwarded-for')||'local').split(',')[0];
    await gate(op+':'+ip,op==='signup'?12:50,900);
    await gate('auth:'+name,12,600);
    const row=await rpc('corium_login_alias',{p_login_id:name,p_register:op==='signup'});
    ensure(row&&(op==='signup'?!row.user_id:row.user_id),'auth',401);
    const credentials={email:row.alias,password:b.password};
    if(op==='signup'){
      const u=await upstream('/auth/v1/admin/users',{...credentials,email_confirm:true,app_metadata:{corium_beta_ai:receipt()}});
      ensure(await rpc('corium_bind_login',{p_user_id:u.id,p_login_id:name,p_alias:row.alias}),'auth',401);
    }
    const t=await auth('token?grant_type=password',credentials);
    ensure(!row.user_id||t.user.id===row.user_id,'auth',401);
    await rpc('corium_initialize_player',{p_user_id:t.user.id,p_display_name:name});
    return pack(t);
  }
  if(op==='refresh'){
    ensure(typeof b.refresh==='string'&&b.refresh.length<=4096);
    return pack(await auth('token?grant_type=refresh_token',{refresh_token:b.refresh}));
  }
  const token=req.headers.get('authorization')?.replace(/^Bearer /i,'');
  ensure(token&&token.length>40,'auth',401);
  const user=await auth('user',null,token),id=user.id;
  ensure(uid.test(id)&&!user.is_anonymous,'auth',401);
  const [account]=await db('player_login_ids?user_id=eq.'+id+'&select=login_id');
  ensure(account,'auth',401);
  // Only use the session claim from this exact access token AFTER Auth has
  // verified it. Token rotation keeps the login session, a new login does not.
  async function binding(){
    try{
      const base64=token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');
      const {session_id,sub}=JSON.parse(atob(base64));
      if(sub===id&&uid.test(session_id))return await digest('beta-lab:'+id+':'+session_id);
    }catch{}
    return null;
  }
  async function currentGrant(){
    const [row]=await db('beta_lab_access?singleton=eq.true&owner=eq.'+id+'&select=owner,session_hash');
    if(row?.owner!==id||!row.session_hash)return null;
    const tag=await binding();
    return tag&&row.session_hash.startsWith(tag+'.')?row.session_hash:null;
  }
  const revoke=grant=>db('beta_lab_access?singleton=eq.true&owner=eq.'+id+'&session_hash=eq.'+grant,
    {session_hash:null,session_expires:null},'PATCH');
  if(op==='logout'){
    const grant=await currentGrant();
    if(grant)await revoke(grant);
    await auth('logout?scope=local',{},token);return {ok:true};
  }
  if(op==='agree'){
    ensure(b.account===id&&b.agreement===agreement,'agreement');
    if(!accepted(user)){
      await gate('agree:'+id,6,60);
      const updated=await upstream('/auth/v1/admin/users/'+id,{app_metadata:{corium_beta_ai:receipt()}},'PUT');
      ensure(accepted(updated),'agreement',503);
    }
    return {ok:true};
  }
  if(op==='account'){
    if(!accepted(user))return {id,name:account.login_id,learningAccepted:false};
    const [save]=await db('beta_campaign_saves?player=eq.'+id+'&select=revision,progress');
    const grant=await currentGrant();
    return {id,name:account.login_id,learningAccepted:true,revision:save?.revision||0,progress:save?.progress||null,
      ...(grant?{masterKey:await digest(grant)}:{})};
  }
  if(op==='erase'){
    await db('beta_observations?player=eq.'+id,null,'DELETE');return {ok:true};
  }
  ensure(accepted(user),'agreement',403);
  if(op==='save'){
    await gate('save:'+id,90,60);
    ensure(b.account===id&&safeInt(b.revision,2147483646)&&b.progress&&typeof b.progress==='object'&&!Array.isArray(b.progress));
    const progress={};
    for(const k of ['faction','deck','stage','unlocked','credits','owned','presets','activePreset','sound','progressVersion','menuPrefs','journal','growth','rewardBook'])
      if(Object.hasOwn(b.progress,k))progress[k]=b.progress[k];
    ensure(typeof progress.faction==='string'&&team.test(progress.faction)&&Array.isArray(progress.deck)&&progress.deck.length<=5&&
      safeInt(progress.stage,999)&&safeInt(progress.unlocked,999)&&safeInt(progress.credits,1e9));
    const payload={player:id,progress,revision:b.revision+1,updated_at:new Date().toISOString()};
    const result=await db('beta_campaign_saves?select=revision'+(b.revision?'&player=eq.'+id+'&revision=eq.'+b.revision:''),payload,b.revision?'PATCH':'POST');
    ensure(result.length===1,'conflict',409);return {revision:result[0].revision};
  }
  if(op==='report'){
    ensure(b.account===id&&JSON.stringify(b).length<=3500);
    ensure(b.consent===true,'agreement',403);
    await gate('report:'+id,90,60);
    return {stored:await rpc('beta_ingest',{p:id,r:observation(b)})};
  }
  async function policy(zone){
    const [studies,recent]=await Promise.all([
      db('beta_experiments?kind=eq.simulation&build=eq.'+b.build+'&order=created_at.desc&limit=1&select=data->strategies'),
      db('beta_observations?select=player,stage,summary,status,consent,seen_at&build=eq.'+b.build+'&consent=is.true&status=in.(win,loss)&seen_at=gte.'+encodeURIComponent(new Date(Date.now()-2592000000).toISOString())+'&order=seen_at.desc&limit=1000')
    ]);
    ensure(studies[0]?.strategies?.length,'missing',409);
    return strategyPolicy(studies[0].strategies,recent,zone);
  }
  if(op==='policy'){
    ensure(typeof b.build==='string'&&buildRE.test(b.build)&&safeInt(b.zone,3));
    await gate('policy:'+id,12,60);
    const {weights,source}=await policy(b.zone);
    return {weights,source};
  }
  await gate('lab:'+id,100,60);
  if(op==='open'){
    await gate('unlock:'+id,10,600);
    const [admin]=await db('beta_lab_access?singleton=eq.true&owner=eq.'+id+'&select=owner,pin_hash');
    ensure(admin?.owner===id,'denied',403);
    const tag=await binding();
    ensure(tag,'denied',403);
    ensure(typeof b.pin==='string'&&b.pin.length<=64&&await digest(b.pin)===admin.pin_hash,'locked',403);
    // No separate timer. A fresh grant supersedes the previous login.
    const grant=tag+'.'+crypto.randomUUID();
    const rows=await db('beta_lab_access?select=singleton&singleton=eq.true&owner=eq.'+id,
      {session_hash:grant,session_expires:null},'PATCH');
    ensure(rows.length===1,'denied',403);return {key:await digest(grant)};
  }
  const grant=await currentGrant();
  ensure(grant&&typeof b.key==='string'&&b.key===await digest(grant),'denied',403);
  if(op==='close'){await revoke(grant);return {ok:true}}
  if(op==='check')return {ok:true};
  if(op==='activity'){
    const rows=await db('beta_observations?select=player,build,stage,round,summary,faction,enemy,status,seen_at,started_at,consent&order=seen_at.desc&limit=80');
    const ids=[...new Set(rows.map(r=>r.player))];
    const names=ids.length?await db('player_login_ids?select=user_id,login_id&user_id=in.('+ids.join(',')+')'):[];
    const map=new Map(names.map(r=>[r.user_id,r.login_id]));
    return {now:Date.now(),rows:rows.map(({player,...r})=>({...r,name:map.get(player)||'—'}))};
  }
  ensure(typeof b.build==='string'&&buildRE.test(b.build));
  const latest=async k=>(await db('beta_experiments?kind=eq.'+k+'&build=eq.'+b.build+'&order=created_at.desc&limit=1&select=data,created_at'))[0];
  if(op==='policyStats')return (await policy(0)).audit;
  if(op==='stats'){
    const [sim,patch,model]=await Promise.all(['simulation','patch','network'].map(latest));
    return {sim:sim?.data.stats,patch:patch?.data,model:model?.data.report,when:model?.created_at};
  }
  if(op==='patch'){
    const d=b.data;
    ensure(/^[A-Z]\d{2,3}$/.test(d.unit)&&['hp','atk'].includes(d.stat)&&[5,10,-5,-10].includes(d.percent)&&safeInt(d.stage,999)&&JSON.stringify(d).length<=4000);
    await db('beta_experiments',{build:b.build,kind:'patch',data:d});return {ok:true};
  }
  if(op==='train'){
    await gate('training:'+id,6,600);
    const lab=await latest('simulation');
    ensure(lab?.data?.rows?.length>=30,'missing',409);
    const games=await db('beta_observations?select=player,sample,status&build=eq.'+b.build+'&consent=is.true&status=in.(win,loss)&sample=not.is.null&order=seen_at.desc&limit=1000');
    const samples=games.filter(r=>validX(r.sample)).map(r=>({group:r.player,x:r.sample,y:Number(r.status==='win')}));
    const data=train(lab.data.rows,samples);
    await db('beta_experiments',{build:b.build,kind:'network',data});
    return data.report;
  }
  throw new Failure('invalid');
}
Deno.serve(async req=>{
  const origin=req.headers.get('origin');
  const headers={'Access-Control-Allow-Origin':'https://parckchangyu.github.io','Access-Control-Allow-Headers':'content-type, authorization, apikey',
    'Access-Control-Allow-Methods':'POST, OPTIONS','Content-Type':'application/json','Cache-Control':'no-store','Vary':'Origin'};
  function reply(data,status=200){return new Response(JSON.stringify(data),{status,headers})}
  if(origin&&origin!==headers['Access-Control-Allow-Origin'])return reply({error:'origin'},403);
  if(req.method==='OPTIONS')return reply({ok:true});
  try{
    ensure(req.method==='POST'&&req.headers.get('content-type')?.startsWith('application/json'));
    const reader=req.body?.getReader();ensure(reader);
    let size=0,body='';const decoder=new TextDecoder();
    while(true){const {value,done}=await reader.read();if(done)break;
      size+=value.byteLength;ensure(size<=1500000,'large',413);body+=decoder.decode(value,{stream:true})}
    let data;try{data=JSON.parse(body+decoder.decode())}catch{throw new Failure('invalid')}
    ensure(data&&typeof data.op==='string');
    return reply(await action(data,req));
  }catch(e){return e instanceof Failure?reply({error:e.message},e.status):reply({error:'offline'},503)}
});
