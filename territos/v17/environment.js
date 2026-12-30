// Match-owned terrain, deterministic on both seats and in the headless runner.
function coastCover(){
  const n=state.stageId,env=state.environment;
  if(!env||!(n>=1&&n<=5)||state.matchMode==='tutorial')return;
  const start=seasonMap(n).obstacles;
  const laid=([x,y])=>start.some(([a,b])=>a===x&&b===y);
  const tiles=state.obstacles.filter(laid);
  const rocks=env.rocks.filter(r=>r.at==null&&r.hp>0&&tiles.some(([x,y])=>r.x===x&&r.y===y));
  const kept=tiles.filter(([x,y])=>rocks.some(r=>r.x===x&&r.y===y));
  // A resumed board can carry a stale regional cue from a previous map.
  env.cues=env.cues.filter(e=>e.type!=='fall');
  env.kind='none';
  if(kept.length===state.obstacles.length&&rocks.length===env.rocks.length)return;
  state.obstacles=kept;env.rocks=rocks;env.revision++;
  orePaths.delete(state);
}
const RegionEnvironment=(()=>{
  function create(stage,seed,economy,obstacles=[]){
    const kind=sectorFor(stage).mechanic,rules={...regionRules[kind],...economy.environment?.[kind]};
    const durability=1;
    if(kind==='rockfall')rules.hits=durability;
    const rocks=obstacles.map(([x,y])=>({x,y,hp:durability,maxHP:durability}));
    return {kind,rules,seed:seed>>>0,roundSeen:0,resolved:0,rocks,durability,order:Array.from({length:state?.mines?.length||3},(_,i)=>i),
      current:null,next:null,warning:null,revision:0,cues:[]};
  }
  function pick(env,length){
    env.seed=(Math.imul(env.seed,1664525)+1013904223)>>>0;
    return Math.floor(env.seed/4294967296*length);
  }
  function cue(env,type,position){
    env.cues=env.cues.filter(c=>state.elapsed-c.at<1.2);
    env.cues.push({type,at:state.elapsed,...position});
    const sound={fall:'rockfall',break:'rockBreak',bloom:'vein',pulse:'corePulse'}[type];
    if(sound)audio(sound,position);
  }
  function connected(mines,obstacles,n=fieldSize()){
    const blocked=new Set([...mines,...obstacles].map(([x,y])=>y*n+x));
    let first=0;while(first<n*n&&blocked.has(first))first++;
    if(first===n*n)return false;
    const open=[first],seen=new Set(open);
    for(let i=0;i<open.length;i++){
      for(const {x,y} of neighbors(open[i]%n,Math.floor(open[i]/n))){
        const key=y*n+x;
        if(x<0||x>=n||y<0||y>=n||blocked.has(key)||seen.has(key))continue;
        open.push(key);seen.add(key);
      }
    }
    return seen.size===n*n-blocked.size&&mines.every(([a,b])=>neighbors(a,b).some(({x,y})=>x>=0&&x<n&&y>=0&&y<n&&seen.has(y*n+x)));
  }
  function drop(env){
    if(!(state.stageId>=6&&state.stageId<=10)||env.kind!=='rockfall')return false;
    if(env.rocks.filter(r=>r.at!=null).length>=env.rules.max)return false;
    const reserved=new Set([0,1,2,3].flatMap(border).map(cellKey));
    for(const cells of state.mineFaces||[])for(const p of cells)reserved.add(cellKey(p));
    for(const u of [...state.troops,...state.captains])if(targetAlive(u))reserved.add(cellKey(u));
    for(const k of state.wallCells)reserved.add(k);
    const n=fieldSize(),walls=Array.from(state.wallCells,k=>[k%n,Math.floor(k/n)]);
    const choices=[];
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      if(valid(x,y)&&!reserved.has(y*n+x))choices.push([x,y]);
    }
    while(choices.length){
      const [tile]=choices.splice(pick(env,choices.length),1);
      if(!connected(state.mines,[...state.obstacles,...walls,tile]))continue;
      const [x,y]=tile;
      env.rocks.push({x,y,hp:env.durability,maxHP:env.durability,at:state.elapsed});
      state.obstacles.push(tile);env.revision++;orePaths.delete(state);cue(env,'fall',{x,y});return true;
    }
    return false;
  }
  function begin(){
    coastCover();
    const env=state.environment,r=state.round;
    if(env.roundSeen===r)return;
    env.roundSeen=r;
    const rule=env.rules;
    if(env.kind==='rockfall'&&r%rule.period===0){
      for(let i=0;i<rule.count;i++)if(!drop(env))break;
    }else if(env.kind==='vein'){
      if(r===1)for(let i=env.order.length-1;i>0;i--){const j=pick(env,i+1);[env.order[i],env.order[j]]=[env.order[j],env.order[i]]}
      const i=Math.floor((r-1)/rule.period)%env.order.length;
      if(env.current!==env.order[i]){
        if(env.current!=null){const [x,y]=state.mines[env.current];cue(env,'ebb',{x,y})}
        env.current=env.order[i];env.next=env.order[(i+1)%env.order.length];
        const [x,y]=state.mines[env.current];cue(env,'bloom',{x,y});
      }
    }else if(env.kind==='pulse'&&r%rule.period===0){
      const size=rule.size;
      env.warning={x:pick(env,fieldSize()+1-size),y:pick(env,fieldSize()+1-size),size};
    }
  }
  function inside(p,area=state.environment.warning){
    return area&&p.x>=area.x&&p.y>=area.y&&p.x<area.x+area.size&&p.y<area.y+area.size;
  }
  function finish(){
    const env=state.environment,area=env.warning;
    if(!area||env.resolved===state.round)return;
    env.resolved=state.round;env.warning=null;cue(env,'pulse',area);
    const center={x:area.x+(area.size-1)/2,y:area.y+(area.size-1)/2},lost=new Set();
    for(const u of [...state.captains,...state.troops]){
      if(!targetAlive(u)||!inside(u,area))continue;
      const key=u.id?'curhp':'hp',before=u[key];
      if(u.members)TrooperCorps.hurt(u,env.rules.damage,center);else u[key]=Math.max(0,before-env.rules.damage);
      if(before===u[key])continue;
      u.impact={at:state.elapsed,sx:center.x,sy:center.y};
      damageReceipt(u).amount+=before-u[key];globalThis.CoriumVitals?.add(state,u,u[key]-before);
      if(u.id)u.damageTaken=(u.damageTaken||0)+before-u[key];
      if(u[key]>0)continue;
      if(u.id){u.live=false;state.formationDirty=true}else{state.lostCargo+=u.carry;u.carry=0;lost.add(u.side)}
      u.removedAt=state.elapsed;leaveBody(u,center);
      if(state.report)state.report[u.side?'kills':'losses']++;
    }
    replenishCrew(lost);
    state.troops=state.troops.filter(u=>u.hp>0);
  }
  const rockAt=p=>state.environment?.rocks.find(r=>r.x===p.x&&r.y===p.y);
  function hitRock(rock){
    if(rock.hp<=0)return;
    rock.hp--;rock.hitAt=state.elapsed;
    if(rock.hp>0)return;
    const env=state.environment;
    env.rocks=env.rocks.filter(r=>r!==rock);
    state.obstacles=state.obstacles.filter(([x,y])=>x!==rock.x||y!==rock.y);
    env.revision++;orePaths.delete(state);cue(env,'break',tilePosition(rock));
  }
  function status(env,round){
    const period=env.rules.period,until=period-round%period;
    if(env.kind==='rockfall')return '낙석 · '+until+'라운드 후';
    if(env.kind==='vein')return '공명 '+(env.current+1)+' · 다음 '+(env.next+1)+' / '+(period-(round-1)%period)+'라운드 후';
    if(env.kind==='pulse')return env.warning?'맥동 경보 · 액션 종료 시':'맥동 · '+until+'라운드 후';
    return '';
  }
  return {create,begin,finish,inside,connected,rockAt,hitRock,status};
})();
