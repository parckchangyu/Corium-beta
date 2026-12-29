import {createServer} from 'node:http';
import {WebSocketServer} from 'ws';
import {readFileSync} from 'node:fs';
import {createHash,randomBytes,randomInt} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {createEngine,isValidSquad} from './engine.mjs';
import {project} from './view.mjs';

// The cloud can still hold the pre-migration value when a player opens
// the lobby before making their first save. Compare the same token tier
// on both sides without changing the account or rejecting old clients.
const growth=new Function(readFileSync(new URL('../elite-growth.js',import.meta.url),'utf8')+';return EliteGrowth')();
const tokenTier=level=>growth.clean({level,tier:1}).level;

const token=()=>randomBytes(24).toString('base64url');
const alphabet='ABCDEFGHJKMNPQRSTUVWXYZ23456789';
// Public invitations identify a room. They never authorize resuming a seat.
export function allocateRoomCode(rooms){
  let code;
  do{
    code=Array.from({length:8},()=>alphabet[randomInt(alphabet.length)]).join('');
  }while(rooms.has(code));
  return code;
}
export function normalizeRoomCode(input){
  if(typeof input!=='string')return null;
  const code=input.trim();
  // Preserve case, hyphens and underscores in existing base64url links.
  if(/^[a-zA-Z0-9_-]{16}$/.test(code))return code;
  const short=code.replace(/[\s-]/g,'');
  return /^[A-HJKMNP-Z2-9]{8}$/i.test(short)?short.toUpperCase():null;
}
const send=(ws,m)=>{if(ws?.readyState===1)ws.send(JSON.stringify(m))};
const connected=p=>p?.ws?.readyState===1;
class Fault extends Error {}
const check=(valid,message='요청을 확인하세요')=>{if(!valid)throw new Fault(message)};
const settings=(m,current=1)=>{
  check(Number.isInteger(m.stage)&&m.stage>=1&&m.stage<=20&&['owned','equal'].includes(m.rule));
  const bestOf=m.bestOf===undefined?current:m.bestOf;
  check(bestOf===1||bestOf===3,'경기 방식 확인');
  return {stage:m.stage,rule:m.rule,bestOf};
};
async function profile(access){
  check(typeof access==='string'&&access.length>20&&access.length<6144,'다시 로그인하세요');
  const response=await fetch('https://xydkckvtcemvgrparqjk.supabase.co/functions/v1/corium-beta',{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(12000),
    headers:{'Content-Type':'application/json',Authorization:'Bearer '+access},body:'{"op":"account"}'
  });
  check(response.ok,'로그인을 확인하세요');
  const {id,progress:p,learningAccepted}=await response.json();
  check(id&&learningAccepted&&p?.rewardBook?.training?.claimed&&p.rewardBook.training.completed?.length===19&&
    ['union','black_comet','astra','monarch'].includes(p.rewardBook.commission),'훈련 수료 후 입장 가능');
  // The local save remains authoritative for growth only after cloud sync.
  const roster=new Map();
  for(const list of Object.values(p.owned||{}))for(const id of list)roster.set(id,p.growth?.[id]?.level||1);
  return {id,roster};
}
export function host({source,local=false,authenticate=profile,grace=60000,expiry=900000}){
  isValidSquad(source,null); // compile the bundled engine before serving a health check
  // Identify the exact public simulation worker serving this health probe.
  const engineDigest=createHash('sha256').update(source).digest('hex');
  const server=createServer((req,res)=>{
    res.setHeader('cache-control','no-store');
    if(req.url==='/healthz'&&req.method==='GET'){
      res.writeHead(200,{'Content-Type':'application/json','X-Corium-Engine':engineDigest});res.end('{"ok":true,"game":"corium","protocol":1}');
    }else{res.writeHead(404);res.end()}
  });
  const sockets=new WebSocketServer({server,path:'/play',maxPayload:8192,perMessageDeflate:{threshold:512},
    verifyClient:({origin})=>sockets.clients.size<96&&(local?/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(origin):
      origin==='https://parckchangyu.github.io')});
  const rooms=new Map();
  function describe(r,seat){
    // Score and votes use room seats, like ready. Only battle views and
    // the winner in a result packet are relative to the receiving player.
    return {code:r.code,stage:r.stage,rule:r.rule,revision:r.rev,seat,status:r.status,
      bestOf:r.bestOf,match:r.match,score:r.score,votes:r.votes,
      occupied:r.slots.map(Boolean),connected:r.slots.map(connected),ready:r.slots.map(p=>!!p?.player)};
  }
  function notice(r,sender,req){
    r.slots.forEach((p,i)=>{
      if(p?.ws)send(p.ws,{type:'room',room:describe(r,i),seq:p.seq,
        ...(p.ws===sender?{req,token:p.token}:{})});
    });
  }
  function view(r,i){
    const ws=r.slots[i]?.ws;
    if(ws?.readyState===1&&ws.bufferedAmount<128*1024)send(ws,{type:'state',match:r.match,data:project(r.game.state(),i)});
  }
  function result(r,i){
    const {winner,reason,endReason,corium}=r.end;
    send(r.slots[i]?.ws,{type:'result',match:r.match,winner:winner===0||winner===1?winner^i:winner,reason,
      endReason,corium:corium&&[corium[i],corium[i^1]]});
  }
  function finish(r,winner,reason){
    if(r.end)return;
    // Retain only public end-of-battle facts. A returning player may have
    // missed the final snapshot, even though both seats received the result.
    const final=r.game?.state();
    r.status='finished';r.end={winner,reason,endReason:reason==='battle'?final?.endReason:undefined,
      corium:final?.corium.slice()};r.expires=Date.now()+120000;
    if(winner===0||winner===1)r.score[winner]++;
    r.votes=reason==='battle'||reason==='surrender'?[false,false]:null;
    r.game=null;notice(r);
    for(let i=0;i<2;i++)result(r,i);
  }
  function start(r,ws,req){
    // Keep the two validated squads, levels and rules. Only the transient
    // battle is replaced. A draw in a first-to-two series gives no point.
    if(r.bestOf===1||r.score.includes(2))r.score=[0,0];
    r.match++;r.end=r.votes=null;
    try{
      r.game=createEngine({source,stage:r.stage,seed:randomInt(1,2147483647),players:r.slots.map(s=>s.player)});
    }catch{send(ws,{type:'error',req,message:'전장 준비 실패'});finish(r,null,'void');return}
    r.status='playing';r.expires=Date.now()+100*60*1000;r.last=performance.now();r.next=r.last+80;
    notice(r,ws,req);view(r,0);view(r,1);
  }
  function stopRematch(r){
    if(r.votes){r.votes=null;notice(r)}
  }
  function drop(r){
    stopRematch(r);
    for(const p of r.slots)if(p?.ws)p.ws.room=null;
    rooms.delete(r.code);
  }
  function exit(ws){
    const r=ws.room,i=ws.seat;
    if(!r||r.slots[i]?.ws!==ws)return;
    if(r.status==='playing')finish(r,1-i,'surrender');
    if(!i&&r.status==='lobby'){finish(r,null,'expired');drop(r);return}
    r.slots[i]=null;ws.room=null;
    stopRematch(r);
    if(!r.slots.some(Boolean))return drop(r);
    if(r.status==='lobby'){r.rev++;r.slots[0].player=null;notice(r)}
  }
  function attach(ws,r,i,p,req){
    const old=p.ws;
    if(old&&old!==ws){old.room=null;old.close(4001)}
    if(r.votes)r.votes[i]=false;
    r.slots[i]=p;p.ws=ws;p.lost=0;ws.room=r;ws.seat=i;
    notice(r,ws,req);
    if(r.game)view(r,i);
    if(r.end)result(r,i);
  }
  function live(code){
    const r=rooms.get(normalizeRoomCode(code));
    check(r&&r.expires>Date.now(),'만료된 초대');
    return r;
  }
  async function handle(ws,m){
    check(m&&typeof m.type==='string'&&Number.isSafeInteger(m.req));
    const {req,type}=m;
    if(type==='leave'){exit(ws);return send(ws,{type:'ok',req})}
    if(!ws.room){
      if(type==='preview'){
        const r=live(m.code);
        check(r.status==='lobby','입장 마감');
        return send(ws,{type:'room',req,room:describe(r,null),seq:0});
      }
      if(type==='resume'){
        const r=live(m.code);
        const i=r.slots.findIndex(p=>p&&p.token===m.token);
        check(i>=0,'재접속 불가');
        return attach(ws,r,i,r.slots[i],req);
      }
      check(type==='create'||type==='join','방을 확인하세요');
      check(++ws.logins<=8,'잠시 후 재시도');
      const account=await authenticate(m.access);
      if(ws.readyState!==1)return;
      for(const other of rooms.values())if(!other.end)
        check(!other.slots.some(p=>p?.account.id===account.id),'참가 중인 방이 있어요');
      const p={account,seq:0,token:token()};
      // A player opening another room explicitly gives up a pending rematch.
      const leaveResults=()=>{
        for(const other of rooms.values())if(other.votes&&other.slots.some(s=>s?.account.id===account.id))stopRematch(other);
      };
      if(type==='create'){
        check(rooms.size<36,'서버 혼잡');
        const r={...settings(m),code:allocateRoomCode(rooms),rev:1,status:'lobby',slots:[null,null],expires:Date.now()+expiry,
          match:0,score:[0,0],votes:null};
        leaveResults();
        rooms.set(r.code,r);return attach(ws,r,0,p,req);
      }
      const r=live(m.code);
      check(r.status==='lobby'&&!r.slots[1],'입장 마감');leaveResults();return attach(ws,r,1,p,req);
    }
    const r=ws.room,i=ws.seat,p=r.slots[i];
    check(p?.ws===ws,'재접속 필요');
    if(r.status==='lobby'){
      if(type==='rules'){
        check(i===0);Object.assign(r,settings(m,r.bestOf));r.rev++;
        for(const s of r.slots)if(s)s.player=null;
      }else if(type==='unready')p.player=null;
      else{
        check(r.slots.every(s=>!s||connected(s)),'상대 재접속 중');
        check(type==='ready'&&m.revision===r.rev&&!p.player,'준비 상태를 확인하세요');
        check(isValidSquad(source,m.player),'편성 오류');
        const {faction,captain,squad}=m.player;
        p.player={faction,captain,squad:squad.map(({id,level})=>{
          const owned=p.account.roster?.get(id)??(local?level:0);
          check(Number.isInteger(owned)&&owned>=1&&owned<=30,'미보유 대원');
          check(r.rule==='equal'||tokenTier(owned)===tokenTier(level),'토큰 등급 동기화 후 재입장');
          return {id,level:r.rule==='equal'?1:owned};
        })};
        if(r.slots.every(s=>connected(s)&&s.player))return start(r,ws,req);
      }
      notice(r,ws,req);
      return;
    }
    if(type==='rematch'){
      check(r.votes&&m.match===r.match&&Date.now()<r.expires&&typeof m.accept==='boolean','재대결 종료');
      r.votes[i]=m.accept;
      if(r.votes.every(Boolean)&&r.slots.every(s=>s?.ws?.readyState===1))return start(r,ws,req);
      return notice(r,ws,req);
    }
    check(r.game,'대전 종료');
    check(m.match===r.match||r.match===1&&m.match===undefined,'지난 경기');
    if(type==='surrender'){send(ws,{type:'ok',req});return finish(r,i^1,'surrender')}
    check(type==='act'&&m.op&&Number.isSafeInteger(m.seq)&&m.seq>p.seq,'이미 처리된 명령');
    p.seq=m.seq;
    const s=r.game.state();
    check(m.op.round===s.round&&m.op.phase===s.phase,'지난 명령');
    check(r.game.act(i,m.op),'명령 불가');
    send(ws,{type:'ok',req});view(r,i);
  }
  sockets.on('connection',ws=>{
    ws.alive=true;ws.logins=0;ws.started=Date.now();ws.until=0;ws.limit=0;
    ws.on('pong',()=>{ws.alive=true});
    ws.on('error',()=>ws.terminate());
    ws.on('close',()=>{
      const r=ws.room,p=r?.slots[ws.seat];
      if(p?.ws===ws){
        p.ws=null;p.lost=Date.now();
        if(r.status==='lobby'){
          // Keep both seats reserved, but invalidate any in-flight Ready.
          r.rev++;
          for(const seat of r.slots)if(seat)seat.player=null;
          notice(r);
        }
        // An absent player must confirm again before another battle begins.
        if(r.votes?.[ws.seat]){r.votes[ws.seat]=false;notice(r)}
      }
    });
    let chain=Promise.resolve();
    ws.on('message',(raw,binary)=>{
      const now=Date.now();
      if(now>=ws.until){ws.limit=0;ws.until=now+1000}
      if(binary||++ws.limit>36)return ws.close(1008);
      let m;try{m=JSON.parse(raw)}catch{return ws.close(1007)}
      chain=chain.then(()=>ws.readyState===1&&handle(ws,m)).catch(e=>
        send(ws,{type:'error',req:m?.req,message:e instanceof Fault?e.message:'일시 오류 · 다시 시도'}));
    });
  });
  const pulse=setInterval(()=>{
    const now=Date.now(),time=performance.now();
    for(const r of rooms.values()){
      try{
        if(r.end){
          if(now>=r.expires)drop(r);
          else if(r.votes&&r.slots.some(p=>p?.lost&&now-p.lost>=grace))stopRematch(r);
          continue;
        }
        if(now>=r.expires){finish(r,null,'expired');continue}
        const dead=r.slots.map(p=>p?.lost&&now-p.lost>=grace);
        if(dead.some(Boolean)){
          const opponent=dead[0]?1:0;
          if(r.status==='lobby'&&dead[1]&&!dead[0]){
            r.slots[1]=null;r.slots[0].player=null;r.rev++;notice(r);continue;
          }
          finish(r,r.game&&r.slots[opponent]?.ws?opponent:null,r.game?'disconnect':'expired');continue;
        }
        if(!r.game)continue;
        const dt=(time-r.last)/1000;r.last=time;
        if(dt>5){finish(r,null,'void');continue}
        const {round,phase}=r.game.state();
        r.game.step(dt);
        const s=r.game.state();
        if(s.winner!==null){view(r,0);view(r,1);finish(r,s.winner,'battle');continue}
        if(time>=r.next||round!==s.round||phase!==s.phase){r.next=time+(s.phase==='command'?150:75);view(r,0);view(r,1)}
      }catch{finish(r,null,'void')}
    }
  },25);
  const ping=setInterval(()=>{
    for(const ws of sockets.clients){
      if(!ws.alive||!ws.room&&Date.now()-ws.started>300000){ws.terminate();continue}
      ws.alive=false;ws.ping();
    }
  },20000);
  const close=()=>{
    clearInterval(pulse);clearInterval(ping);
    for(const r of rooms.values())finish(r,null,'void');
    for(const ws of sockets.clients)ws.close(1001);
    sockets.close();server.close();
  };
  return {server,close};
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
  const local=process.argv.includes('--local')&&!process.env.RENDER;
  const source=readFileSync(resolve(process.env.CORIUM_PLAYER||'.','campaign-study.js'),'utf8');
  const app=host({source,local,...(local?{authenticate:async access=>{
    check(/^local-[a-zA-Z0-9_-]{1,100}$/.test(access));return {id:access};
  }}:{})});
  app.server.listen(Number(process.env.PORT||10000),local?'127.0.0.1':'0.0.0.0',()=>console.log('CORIUM friendly ready'));
  process.once('SIGTERM',app.close);process.once('SIGINT',app.close);
}
