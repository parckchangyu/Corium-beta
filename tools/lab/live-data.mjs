// Administrator-only reader. The Supabase key is never returned to the browser.
export async function readLiveSummary({source='live',mode=null,balance=null,since=null}={},env=process.env,fetchImpl=fetch){
 const error=(message,status)=>Object.assign(new Error(message),{status});
 if(!['live','simulation','qa'].includes(source)||mode!==null&&!['campaign','ai_battle','friend_match','simulation'].includes(mode)||balance!==null&&!/^[0-9a-f]{64}$/.test(balance)||since!==null&&(!/^\d{4}-\d{2}-\d{2}$/.test(since)||!Number.isFinite(Date.parse(since))))throw error('조회 필터를 확인하세요.',400);
 const url=env.SUPABASE_URL,secret=env.SUPABASE_SECRET_KEY;
 try{const u=new URL(url);if(u.protocol!=='https:'||u.origin!==url||!u.hostname.endsWith('.supabase.co')||!secret?.startsWith('sb_secret_'))throw Error()}
 catch{throw error('연구소 서버에 Supabase 연결 설정이 필요합니다.',503)}
 let r;try{r=await fetchImpl(url+'/rest/v1/rpc/corium_lab_summary',{method:'POST',headers:{apikey:secret,'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({p_source:source,p_mode:mode,p_balance:balance,p_since:since===null?null:new Date(since+'T00:00:00Z').toISOString()}),redirect:'error',signal:AbortSignal.timeout(12000)})}
 catch{throw error('실전 데이터 서버 연결에 실패했습니다.',503)}
 if(!r.ok)throw error('실전 데이터 조회에 실패했습니다.',503);
 const result=await r.json();
 if(result?.source!==source||!['groups','factions','units','maps','commands'].every(k=>Array.isArray(result[k])))throw error('연구 데이터 형식 오류',503);
 return result;
}
