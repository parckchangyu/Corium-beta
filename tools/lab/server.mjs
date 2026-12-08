import http from 'node:http';
import path from 'node:path';

import {fileURLToPath} from 'node:url';
import {randomUUID,randomBytes,scryptSync,timingSafeEqual} from 'node:crypto';
import {spawn} from 'node:child_process';
import {copyFileSync,readFileSync,writeFileSync,existsSync,mkdirSync,renameSync,rmSync,statSync,openSync,closeSync,createReadStream} from 'node:fs';
import {hashValue,readFactions} from './sim.mjs';
import {readLiveSummary} from './live-data.mjs';
import {LabStore,catalog,check,stats,json} from './store.mjs';
import {stageRelease,publishRelease,runReleaseChecks} from '../release.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const home=path.resolve(process.env.CORIUM_LAB_DIR||path.join(root,'.corium-lab'));
const dist=path.join(root,'dist'),assets=path.join(root,'tools/lab/admin');
const bind=process.env.CORIUM_BIND||'127.0.0.1',port=Number(process.env.PORT||3100);
const origin=process.env.CORIUM_HTTPS_ORIGIN;
if(origin && (new URL(origin).protocol!=='https:' || new URL(origin).origin!==origin))throw Error('CORIUM_HTTPS_ORIGIN에는 HTTPS 원점을 지정하세요.');
if(!origin&&!['127.0.0.1','::1','localhost'].includes(bind))throw Error('외부 접속에는 HTTPS 역방향 프록시가 필요합니다.');
const revisionFile=path.join(root,'infra-revision');
const revision=existsSync(revisionFile)?readFileSync(revisionFile,'utf8').trim():process.env.RENDER_GIT_COMMIT||'local';
const playerOnly=process.env.CORIUM_PLAYER_ONLY==='1';
const external=json(path.join(root,'tools/lab/public-baseline.json'));
const store=new LabStore(home,dist,external),sessions=new Map(),attempts=new Map();
const jobDir=id=>path.join(home,'jobs',id);
function atomic(file,data){const tmp=file+'.'+randomUUID();writeFileSync(tmp,JSON.stringify(data),{mode:0o600});renameSync(tmp,file)}
const passwordFile=path.join(home,'admin-password');
let password;
if(playerOnly){
  password=process.env.CORIUM_PLAY_PASSWORD;
  if(!password||password.length<12||password.length>256)throw Error('BETA 플레이 암호는 12~256자로 설정하세요.');
  const snapshot=json(path.join(root,'infra/beta/balance.json'));
  const original=catalog(readFileSync(path.join(dist,'territos/captains.js'),'utf8')).units;
  const id=store.snap(snapshot.units||original,snapshot.economy);
  check(id===snapshot.version,'BETA 밸런스 해시가 일치하지 않습니다.');
  store.write({...store.get(),beta:id});
}else{
  if(!existsSync(passwordFile))writeFileSync(passwordFile,randomBytes(24).toString('base64url')+'\n',{mode:0o600,flag:'wx'});
  password=readFileSync(passwordFile,'utf8').trim();
}
const salt=randomBytes(16),passHash=scryptSync(password,salt,32);
const pages={remote:process.env.CORIUM_PUBLIC_REMOTE||'',branch:process.env.CORIUM_PUBLIC_BRANCH||'',publicUrl:process.env.CORIUM_PUBLIC_URL||''};
const pagesReady=Boolean(pages.remote&&pages.branch&&pages.publicUrl);
const publicStore=path.join(home,'releases');
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.webmanifest':'application/manifest+json','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.mp3':'audio/mpeg','.m4a':'audio/mp4','.ogg':'audio/ogg','.wav':'audio/wav','.mp4':'video/mp4','.zip':'application/zip'};
function reply(res,code,msg,type='application/json',headers={}){
  res.writeHead(code,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin',...headers});
  res.end(type==='application/json'?JSON.stringify(msg):msg);
}
function serve(res,base,rel){
  const file=path.resolve(base,rel);check(file.startsWith(base+path.sep)&&!rel.split('/').some(x=>x.startsWith('.')),'경로 오류',404);
  check(existsSync(file)&&statSync(file).isFile(),'파일을 찾을 수 없습니다.',404);
  const ext=path.extname(file),size=statSync(file).size;
  const headers={'Content-Type':types[ext]||'application/octet-stream','Content-Length':size,
    'X-Content-Type-Options':'nosniff','Cache-Control':'no-cache'};
  const req=res.req;
  let slice;
  if(ext==='.m4a'){
    headers['Accept-Ranges']='bytes';
    const range=req.headers['if-range']?null:/^bytes=(\d*)-(\d*)$/.exec(req.headers.range||'');
    if(range&&(range[1]||range[2])){
      const start=range[1]?Number(range[1]):Math.max(0,size-Number(range[2]));
      const end=range[1]&&range[2]?Math.min(size-1,Number(range[2])):size-1;
      if(start>end||start>=size){
        res.writeHead(416,{...headers,'Content-Range':'bytes */'+size,'Content-Length':0});res.end();return;
      }
      slice={start,end};
      headers['Content-Length']=end-start+1;headers['Content-Range']=`bytes ${start}-${end}/${size}`;
    }
  }
  res.writeHead(slice?206:200,headers);
  if(req.method==='HEAD'){res.end();return}
  const stream=createReadStream(file,slice);
  res.on('close',()=>stream.destroy());
  stream.on('error',()=>res.destroy()).pipe(res);
}
async function input(req){let size=0;const chunks=[];for await(const buf of req){size+=buf.length;check(size<256000,'요청 용량 초과',413);chunks.push(buf)}try{return JSON.parse(Buffer.concat(chunks).toString()||'{}')}catch{throw Object.assign(Error('잘못된 JSON'),{status:400})}}
function logged(req){
  const token=(req.headers.cookie||'').match(/(?:^|; *)corium_admin=([\w-]+)/)?.[1];
  return token&&(sessions.get(token)||0)>Date.now();
}
function authForm(res){return reply(res,200,readFileSync(path.join(assets,'login.html')),'text/html; charset=utf-8')}
function mini(rows){return rows.map(u=>Object.fromEntries(['id','name','role','faction',...stats].map(k=>[k,u[k]])))}
function jobStatus(row){
  const dir=jobDir(row.id),p=json(path.join(dir,'progress.json'),{}),s=json(path.join(dir,'control.json'),{});
  return {id:row.id,created:row.created,mode:row.mode||row.spec.mode,...p,
    status:['completed','error','failed'].includes(p.status)?p.status:s.desired==='pause'?(p.status==='paused'?'paused':'중단 요청'):p.status||'queued'};
}
let catalogBuild,cachedFactions;
function activeFleets(){
  if(catalogBuild!==store.build.id){cachedFactions=readFactions(store.build.dir);catalogBuild=store.build.id}
  return cachedFactions;
}
function labEconomy(id){
  const current=store.economy(id)||store.defaultEconomy;
  return {...current,tactics:{...store.defaultEconomy.tactics,...current.tactics},trooperCombat:{...store.defaultEconomy.trooperCombat,attackPercent:100,...current.trooperCombat},deliveryHealPercent:current.deliveryHealPercent??store.defaultEconomy.deliveryHealPercent,mineCrowdingPercent:current.mineCrowdingPercent??store.defaultEconomy.mineCrowdingPercent,factions:current.factions||store.defaultEconomy.factions};
}
function state(){
  const s=store.get(),history=store.db.prepare('SELECT * FROM history ORDER BY n DESC LIMIT 100').all();
  const jobs=store.db.prepare("SELECT id,created,json_extract(spec,'$.mode') mode FROM jobs ORDER BY created DESC LIMIT 100").all().map(jobStatus);
  const snapshots=store.db.prepare("SELECT h.* FROM history h JOIN snaps s ON s.id=h.version WHERE h.n IN (SELECT MAX(n) FROM history WHERE kind='저장' GROUP BY version UNION SELECT MIN(n) FROM history GROUP BY version) ORDER BY h.n DESC").all();
  return {...s,snapshots,factions:activeFleets(),labEconomy:labEconomy(s.lab),labRows:mini(store.units(s.lab)),betaRows:mini(store.units(s.beta)),baseRows:mini(store.units(s.anchor)),
    jobs,history,external:external?{commit:external.commit,engineVersion:external.engineVersion,balanceVersion:external.balanceVersion,sourceUrl:external.sourceUrl,compatibility:external.compatibility?.status,reason:external.compatibility?.reason}:null,
    pagesReady,pagesTarget:pages.publicUrl,releases:store.db.prepare('SELECT doc FROM releases ORDER BY rowid DESC').all().map(r=>JSON.parse(r.doc)),playUrl:playUrl(s)};
}
function playUrl(s){return '/b/'+s.build+'/'+s.beta+'/'}
const processes=new Map();
function processAlive(pid,id){if(!Number.isSafeInteger(pid))return false;try{process.kill(pid,0);if(process.platform==='linux')return readFileSync('/proc/'+pid+'/cmdline','utf8').split('\0').includes(jobDir(id));return true}catch{return false}}
function runnerFor(dir){
  const pinned=path.join(dir,'runner','worker.mjs');
  if(existsSync(pinned))return pinned;
  const fingerprint=json(path.join(dir,'fingerprint.json'));
  if(fingerprint){
    const {engineDir,...spec}=json(path.join(dir,'spec.json'));
    const archive=path.join(root,'tools/lab/archive/v053');
    const oldKey=hashValue([hashValue(spec),spec.engineVersion,...['sim.mjs','worker.mjs'].map(file=>readFileSync(path.join(archive,file),'utf8'))]);
    if(fingerprint===oldKey)return path.join(archive,'worker.mjs');
  }
  return path.join(root,'tools/lab/worker.mjs');
}
function schedule(){
  const rows=store.db.prepare('SELECT id FROM jobs ORDER BY created').all();
  let active=0;const wait=[];
  for(const {id} of rows){const dir=jobDir(id),file=path.join(dir,'control.json'),s=json(file,{});
    if(processes.has(id)||processAlive(s.pid,id)){active++;continue}
    const p=json(path.join(dir,'progress.json'),{});
    if(['completed','failed','error'].includes(p.status)||s.desired==='pause')continue;
    wait.push([id,dir,file,s]);
  }
  for(const [id,dir,file,s] of wait.slice(0,Math.max(0,2-active))){
    const fd=openSync(path.join(dir,'worker.log'),'a',0o600);
    const child=spawn(process.execPath,['--max-old-space-size=320',runnerFor(dir),dir],{stdio:['ignore',fd,fd],env:{PATH:process.env.PATH},detached:true});
    closeSync(fd);processes.set(id,child);atomic(file,{...s,pid:child.pid,desired:'run'});child.unref();
    child.once('exit',code=>{processes.delete(id);const status=json(path.join(dir,'progress.json'),{}),ctl=json(file,{});
      if(code!==0&&!['paused','completed','failed','error'].includes(status.status))atomic(path.join(dir,'progress.json'),{...status,status:'error',reason:'워커 종료 '+code});
      atomic(file,{...ctl,pid:null});
    });
  }
}
function startJob(p){
  check(['simulate','optimize'].includes(p.mode)&&Number.isInteger(p.pairs)&&p.pairs>=1&&p.pairs<=5000&&Number.isInteger(p.seed)&&p.seed>=0&&p.seed<=2147483647,'실험 범위를 확인하세요.');
  check(p.stage==null||(Number.isInteger(p.stage)&&p.stage>=1&&p.stage<=20),'스테이지 범위를 확인하세요.');
  const id=randomUUID(),dir=jobDir(id);mkdirSync(dir,{recursive:true,mode:0o700});
  try{store.transaction(()=>{
    const s=store.get();check(s.rev===p.rev,'LAB 버전 충돌',409);
    const spec={factionIds:activeFleets().map(p=>p.id),mirrors:true,mode:p.mode,pairs:p.pairs,seed:p.seed,commandSeconds:30,stage:p.stage??null,units:store.units(s.lab),economy:store.economy(s.lab)||store.defaultEconomy,baseline:store.units(s.anchor),rules:s.rules,
      engineDir:store.build.dir,engineVersion:s.engine,balanceVersion:s.lab,buildVersion:s.build};
    const runner=path.join(dir,'runner');mkdirSync(runner,{mode:0o700});
    for(const name of ['sim.mjs','worker.mjs','elite-observer.mjs'])copyFileSync(path.join(root,'tools/lab',name),path.join(runner,name));
    atomic(path.join(dir,'spec.json'),spec);atomic(path.join(dir,'control.json'),{desired:'run'});
    store.db.prepare('INSERT INTO jobs VALUES(?,?,?,?)').run(id,JSON.stringify({mode:p.mode,balanceVersion:s.lab,engineVersion:s.engine,buildVersion:s.build,pairs:p.pairs,seed:p.seed,commandSeconds:30}),s.epoch,new Date().toISOString());
  })}catch(e){rmSync(dir,{recursive:true,force:true});throw e}
  schedule();return {id};
}
function controlJob(p){
  store.job(p.id);const dir=jobDir(p.id),file=path.join(dir,'control.json'),ctl=json(file,{}),pfile=path.join(dir,'progress.json'),info=json(pfile,{});
  check(!['completed'].includes(info.status),'이미 완료된 작업',409);
  if(p.command==='pause'){atomic(file,{...ctl,desired:'pause'});writeFileSync(path.join(dir,'pause'),'');if(!processAlive(ctl.pid,p.id))atomic(pfile,{...info,status:'paused'})}
  else if(p.command==='resume'){check(!processAlive(ctl.pid,p.id),'워커가 체크포인트를 저장하고 있습니다.',409);rmSync(path.join(dir,'pause'),{force:true});atomic(file,{desired:'run'});atomic(pfile,{...info,status:'queued'});schedule()}
  else check(false,'지원하지 않는 작업');return {id:p.id};
}
function compare(from,to){
  const a=store.units(from),b=store.units(to);
  const changes=b.flatMap((u,i)=>stats.filter(k=>a[i][k]!==u[k]).map(k=>({id:u.id,name:u.name,stat:k,from:a[i][k],to:u[k]})));
  const x=store.economy(from)||store.defaultEconomy,y=store.economy(to)||store.defaultEconomy;
  function row(name,stat,old,value){if(old!==value)changes.push({name,stat,from:old,to:value})}
  for(const [k,label] of Object.entries({hpPerLevel:'전투 강화당 체력',contactDamage:'엘리트 접촉 기본 위력',attackPercent:'트루퍼 공격 배율(%)',eliteDamageTakenPercent:'엘리트에게 받는 피해(%)'})){
    const fallback=k==='attackPercent'?100:store.defaultEconomy.trooperCombat[k];
    row('트루퍼',label,x.trooperCombat?.[k]??fallback,y.trooperCombat?.[k]??fallback);
  }
  row('트루퍼','생산 비용',x.recruitCost,y.recruitCost);
  row('트루퍼','납품 회복률(%)',x.deliveryHealPercent??store.defaultEconomy.deliveryHealPercent,y.deliveryHealPercent??store.defaultEconomy.deliveryHealPercent);
  row('광산','추가 트루퍼당 소요 시간 증가(%)',x.mineCrowdingPercent??store.defaultEconomy.mineCrowdingPercent,y.mineCrowdingPercent??store.defaultEconomy.mineCrowdingPercent);
  y.capacity.forEach((v,i)=>row('캐리어 Lv.'+(i+1),'수용량',x.capacity[i],v));
  y.expansionCost.forEach((v,i)=>row('캐리어 Lv.'+(i+1),'확장 비용',x.expansionCost[i],v));
  for(const [id,params] of Object.entries(y.factions||{}))for(const [k,v] of Object.entries(params))row(id,k,x.factions?.[id]?.[k],v);
  return changes;
}
async function approval(p){
  const s=store.get();
  check(s.rev===p.rev&&s.validation?.build===s.build&&s.validation.version===s.beta,'모바일 검증을 먼저 완료하세요.',409);
  check(p.build===s.build&&p.version===s.beta,'승인 대상 불일치',409);
  await runReleaseChecks(root);
  const still=archiveFingerprint();check(still===s.build,'테스트 중 코드가 변경됐습니다. 서버를 재시작하세요.',409);
  const release=await stageRelease({distDir:store.build.dir,storeDir:publicStore,engineVersion:s.engine,balanceVersion:s.beta,units:store.units(s.beta),economy:store.economy(s.beta)||store.defaultEconomy});
  store.change(p.rev,'공개 후보 승인',v=>{check(v.validation?.build===v.build&&v.validation.version===v.beta,'검증 만료',409);v.approval={id:release.id,build:v.build,engineVersion:v.engine,balanceVersion:v.beta,at:new Date().toISOString()}});
  return {id:release.id};
}
import {archiveBuild} from './store.mjs';
function archiveFingerprint(){return archiveBuild(dist,home).id}
let publishing=false;
async function publish(p,rollback=false){
  check(pagesReady,'전용 GitHub Pages 배포 대상과 서버 측 자격 증명이 필요합니다.',409);
  let release,expectedHead;
  store.change(p.rev,rollback?'롤백 시작':'공개 배포 시작',s=>{
    if(rollback){const row=store.db.prepare('SELECT doc FROM releases WHERE id=?').get(p.id);check(row&&s.public?.id!==p.id,'이전 승인된 안정판을 선택하세요.',409);release=JSON.parse(row.doc)}
    else{release=s.approval;check(release&&p.id===release.id&&s.validation?.build===s.build&&release.build===s.build&&release.balanceVersion===s.beta&&archiveFingerprint()===s.build,'승인이 만료되었습니다.',409)}
    expectedHead=s.public?.head??process.env.CORIUM_PUBLIC_BOOTSTRAP_HEAD??(pages.remote.replace(/\.git$/,'')===external?.repository&&pages.branch===external?.sourceBranch?external.commit:null);s.operation={id:p.id,release,rollback,expectedHead,at:new Date().toISOString()};
  });
  publishing=true;
  try{
    const result=await publishRelease({storeDir:publicStore,id:p.id,expectedHead,...pages});
    store.transaction(()=>{const s=store.get(),record={...release,head:result.head,url:result.url,at:new Date().toISOString()};s.public=record;s.operation=null;s.approval=null;s.rev++;store.write(s);store.db.prepare('INSERT OR REPLACE INTO releases VALUES(?,?)').run(p.id,JSON.stringify(record));store.log(rollback?'공개 롤백 확인':'공개 배포 확인',record.balanceVersion,p.id)});
    return {id:p.id,head:result.head};
   }catch(e){store.transaction(()=>{const s=store.get();s.rev++;s.approval=null;store.write(s);store.log('배포 결과 확인 필요',s.beta,p.id)});throw e}finally{publishing=false}
}

async function reconcile(p){
 check(!publishing,'배포가 진행 중입니다.',409);const s=store.get(),op=s.operation;check(s.rev===p.rev&&op&&pagesReady,'복구할 배포가 없습니다.',409);
 const {inspectLive}=await import('../release.mjs');
 const found=await inspectLive({storeDir:publicStore,id:op.id,expectedHead:op.expectedHead,...pages});
 store.transaction(()=>{const latest=store.get();check(latest.rev===s.rev&&latest.operation?.id===op.id,'복구 대상이 변경됐습니다.',409);
   if(found.outcome==='published'){const record={...op.release,head:found.head,url:found.url,at:new Date().toISOString()};latest.public=record;store.db.prepare('INSERT OR REPLACE INTO releases VALUES(?,?)').run(op.id,JSON.stringify(record))}
   latest.operation=null;latest.approval=null;latest.rev++;store.write(latest);store.log('중단된 배포 확인',latest.beta,found.outcome)});
 return found;
}
const server=http.createServer(async(req,res)=>{
 try{
  const u=new URL(req.url,'http://localhost'),route=decodeURIComponent(u.pathname);
  if(req.method==='POST'){
    const requestOrigin=req.headers.origin,allowed=origin||'http://'+req.headers.host;
    check(req.headers['x-corium-action']==='1'&&(!requestOrigin||requestOrigin===allowed),'다른 출처에서 변경할 수 없습니다.',403);
    check(/^application\/json(?:;|$)/.test(req.headers['content-type']||''),'JSON 요청만 허용',415);
  }
  if(req.method==='GET'||req.method==='HEAD'){
    if(route==='/healthz')return reply(res,200,{ok:true,revision});
    if(route==='/sw.js')return serve(res,path.join(root,'infra/beta'),'sw.js');
    if(/^\/identity\/(manifest\.webmanifest|icon-(180|192|512)\.png)$/.test(route))return serve(res,path.join(dist,'assets/identity/beta'),route.slice(10));
  }
  if(route==='/login'&&req.method==='GET')return authForm(res);
  if(route==='/login'&&req.method==='POST'){
    const key=req.socket.remoteAddress,t=Date.now(),a=attempts.get(key)||{n:0,until:t+60000};
    if(a.until<t){a.n=0;a.until=t+60000}check(a.n<10,'잠시 후 다시 시도하세요.',429);attempts.set(key,a);a.n++;
    const p=await input(req);check(typeof p.password==='string'&&p.password.length<=256&&timingSafeEqual(scryptSync(p.password,salt,32),passHash),'관리자 암호를 확인하세요.',401);
    const token=randomBytes(32).toString('base64url');sessions.set(token,t+12*3600000);attempts.delete(key);
    return reply(res,200,{ok:true},'application/json',{'Set-Cookie':'corium_admin='+token+'; Path=/; HttpOnly; SameSite=Strict; Max-Age=43200'+(process.env.CORIUM_HTTPS_ORIGIN?'; Secure':'')});
  }
  if(!logged(req)){if(route.startsWith('/api/'))return reply(res,401,{error:'관리자 로그인 필요'});return reply(res,302,'','text/plain',{Location:'/login?next='+(route.startsWith('/lab')?'lab':route==='/playtest/transfer.html'?'transfer':'game')})}
  if(playerOnly){
    const readRoute=['/','/game','/api/live','/playtest/transfer.html'].includes(route)||route.startsWith(playUrl(store.get()));
    check((req.method==='GET'||req.method==='HEAD')&&readRoute,'경로 없음',404);
  }
  if(route.startsWith('/api/')){
    const action=route.slice(5);
    if(req.method==='GET'){
      if(action==='state')return reply(res,200,state());
      if(action==='human-data')return reply(res,200,await readLiveSummary({source:u.searchParams.get('source')||'live',mode:u.searchParams.get('mode')||null,balance:u.searchParams.get('balance')||null,since:u.searchParams.get('since')||null}));
      if(action==='live'){const s=store.get();return reply(res,200,{build:s.build,balanceVersion:s.beta,playUrl:playUrl(s)})}
      if(action==='compare')return reply(res,200,compare(u.searchParams.get('from'),u.searchParams.get('to')));
      if(action==='job'){const j=store.job(u.searchParams.get('id')),r=json(path.join(jobDir(j.id),'results.json'));if(r?.candidate)r.candidate=mini(r.candidate);return reply(res,200,{...jobStatus(j),result:r})}
    }else if(req.method==='POST'){
      const p=await input(req);let result;
      if(action==='reconcile')result=await reconcile(p);else if(action==='job')result=startJob(p);else if(action==='job-control')result=controlJob(p);else if(action==='approve')result=await approval(p);
      else if(action==='publish'||action==='rollback')result=await publish(p,action==='rollback');
      else{store.action(action,p);result={ok:true}}
      return reply(res,200,result);
    }
    return reply(res,404,{error:'경로 없음'});
  }
  check(req.method==='GET'||req.method==='HEAD','허용되지 않는 요청',405);
  if(route==='/'||route==='/game')return reply(res,302,'','text/plain',{Location:playUrl(store.get())});
  if(route==='/kit')return serve(res,path.join(home,'exports'),'CORIUM-v1.241-Studio.zip');
  if(route==='/lab'||route==='/lab/')return serve(res,assets,'index.html');
  if(route.startsWith('/ops/'))return serve(res,assets,route.slice(5));
  if(route.startsWith('/playtest/'))return serve(res,path.join(dist,'playtest'),route.slice(10)||'index.html');
  const m=route.match(/^\/b\/([0-9a-f]{64})\/([0-9a-f]{64})\/(.*)$/);check(m,'경로 없음',404);
  const [,build,version,file]=m,base=path.join(home,'builds',build);check(existsSync(base),'빌드 없음',404);
  if(!file||file==='index.html')return reply(res,200,readFileSync(path.join(base,'index.html'),'utf8').replaceAll('./assets/identity/beta/','/identity/').replace('<html lang="ko">',playerOnly?'<html lang="ko" data-player-only>':'<html lang="ko">'),'text/html; charset=utf-8');
  if(file==='territos/captains.js'){
    const data=store.units(version),source=catalog(readFileSync(path.join(base,file),'utf8')),engine=build===store.build.id?store.build.engine:json(path.join(home,'engines.json'),{})[build];
    return reply(res,200,'globalThis.CORIUM_RELEASE='+JSON.stringify({engineVersion:engine,balanceVersion:version,buildVersion:build,economy:store.economy(version)})+';\nconst UNITS='+JSON.stringify(data)+';'+source.suffix,'text/javascript; charset=utf-8');
  }
  return serve(res,base,file);
 }catch(e){if(res.headersSent){res.destroy();return}const status=e.status||500;if(!e.status)console.error(e.message);reply(res,status,{error:status===500?'서버 작업이 실패했습니다. 운영 로그를 확인하세요.':e.message})}
});
atomic(path.join(home,'engines.json'),{...json(path.join(home,'engines.json'),{}),[store.build.id]:store.build.engine});
server.listen(port,bind,()=>{
  console.log('CORIUM BETA port '+server.address().port+' · '+(playerOnly?'플레이 서버':'관리자 암호 파일 '+passwordFile));
  if(!playerOnly)schedule();
});
if(!playerOnly){
  const timer=setInterval(()=>{try{schedule()}catch(e){console.error(e.message)}},2500);
  timer.unref();
}
