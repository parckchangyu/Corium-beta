import {CONFIG,CAPTAINS,MAP,SITES,gates,distance} from './config.js';
import {factionCaptains} from './catalog.js';
import {getStage} from './campaign.js';

const BASE_AI = Object.freeze({
  captainCap: 3, upgradeCap: 5, upgradeReserve: 80, economySeconds: 4, planSeconds: 1.2,
  focusMines: true, guard: true, interceptCargo: true, retreatRatio: .27,
  assessTargets: false, relocateEvery: 6,
});
const EPS=1e-7, DIRS=[[0,-1],[-1,0],[1,0],[0,1]];
const key=p=>`${p.x},${p.y}`, same=(a,b)=>a.x===b.x&&a.y===b.y;
const ok=()=>({ok:true}), no=reason=>({ok:false,reason});
/** Deterministic game simulation. No DOM, timers, network, or wall clock dependencies. */
export class Game {
  constructor({seed=42,ai=true,config={},map=MAP,decks=[],stageId}={}) {
    const stage = stageId === undefined ? null : getStage(stageId);
    if(stageId !== undefined && !stage)throw new RangeError('테리토스 작전 번호는 1부터 10까지입니다.');
    if(!Array.isArray(decks)||decks.length>2)throw new RangeError('두 팀의 덱을 확인하세요.');
    this.aiPolicy = stage?.ai ?? BASE_AI;
    this.config={...CONFIG,goal:stage?.goal??CONFIG.goal,...config,deckSize:CONFIG.deckSize,upgradeBase:{...CONFIG.upgradeBase,...config.upgradeBase}};
    this.map=JSON.parse(JSON.stringify(map)); this.ai=ai; this._randomState=(seed>>>0)||1;
    this._accumulator=0;this._id=0;this._eventId=0;this._tick=0;this._cache=new Map();
    this._blocked=new Set([...this.map.mines,...this.map.obstacles].map(key));
    this.state={phase:'ready',turn:0,timeLeft:this.config.commandSeconds,elapsed:0,actionElapsed:0,actionStartedAt:null,paused:false,winner:null,stageId:stage?.id??null,players:[this._player(0,decks[0],'union'),this._player(2,decks[1],stage?.enemyFaction??'blackcomet')],units:[],events:[],log:[],seed,config:this.config,map:this.map};
  }
  _rng(){let a=this._randomState+=0x6D2B79F5;a=Math.imul(a^(a>>>15),a|1);a^=a+Math.imul(a^(a>>>7),a|61);return ((a^(a>>>14))>>>0)/4294967296;}
  _shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(this._rng()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
  _player(site, selected, defaultFaction) {
    const size=this.config.deckSize;
    let roster=selected;
    if(roster===undefined){
      const pool=factionCaptains(defaultFaction).map(c=>c.id);
      roster=(site===0?pool:this._shuffle(pool)).slice(0,size);
    }
    if(!Array.isArray(roster)||roster.length!==size||new Set(roster).size!==size)throw new RangeError(`덱에는 서로 다른 캡틴 ${size}명이 필요합니다.`);
    const faction=CAPTAINS.find(c=>c.id===roster[0])?.faction;
    if(!faction||![...roster].every(id=>CAPTAINS.some(c=>c.id===id&&c.faction===faction)))throw new RangeError('같은 진영의 등록된 캡틴만 편성할 수 있습니다.');
    const all=this._shuffle([...roster]);
    return {site,faction,roster:[...roster],ready:false,move:null,transit:null,money:this.config.startMoney,reserved:0,levels:{combat:0,mining:0,capacity:0},hand:all.slice(0,this.config.initialHand),deck:all.slice(this.config.initialHand),dead:[],production:0,assignment:[true,true,true],deployments:[],assignCursor:0,withdrawReserved:0,stats:{looted:0,mined:0,spent:0,kills:0,losses:0},aiNext:0};}
  snapshot(){return JSON.parse(JSON.stringify(this.state));}
  getCaptain(id){const u=this.state.units.find(v=>v.id===id);return CAPTAINS.find(v=>v.id===(u?.captainId||id))||null;}
  units(team,kind){return this.state.units.filter(u=>u.hp>0&&(team===undefined||u.team===team)&&(!kind||u.kind===kind));}
  at(x,y){return this.units().filter(u=>u.x===x&&u.y===y);}
  valid(x,y){return Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&x<this.map.size&&y>=0&&y<this.map.size&&!this._blocked.has(`${x},${y}`);}
  capacity(team){return this.config.trooperCapacity+this.state.players[team].levels.capacity*this.config.capacityPerLevel;}
  productionPeriod(team){return this.config.productionSeconds/(1+this.state.players[team].levels.capacity*.1);}
  miningPeriod(team){return this.config.miningSeconds/(1+this.state.players[team].levels.mining*.1);}
  available(team){const p=this.state.players[team];return Math.max(0,p.money-p.reserved);}
  upgradeCost(team,k){const p=this.state.players[team];if(!Object.hasOwn(p.levels,k))return Infinity;return Math.round(this.config.upgradeBase[k]*this.config.upgradeMultiplier**p.levels[k]/10)*10;}
  trooperStats(team){const l=this.state.players[team].levels.combat;return {hp:100*(1+.1*l),atk:20*(1+.1*l),def:Math.min(this.config.maxDefense,l*2),rng:1,spd:100};}
  _emit(type,data={}){this.state.events.push({id:++this._eventId,t:this.state.elapsed,type,...data});if(this.state.events.length>80)this.state.events.splice(0,this.state.events.length-80);}
  _log(text,team){this.state.log.push({t:this.state.elapsed,text,team});if(this.state.log.length>60)this.state.log.shift();}
  _active(){return this.state.phase==='command'||this.state.phase==='action';}
  _command(team){return this.state.phase==='command'&&!this.state.paused&&this.state.players[team]?.ready===false;}
  setReady(team,value=true){
    const p=this.state.players[team];
    if(!p||typeof value!=='boolean'||this.state.phase!=='command'||this.state.paused)return no('커맨드 페이즈에서 준비 상태를 변경하세요.');
    p.ready=value;
    return ok();
  }
  _cap(team,id){return this.units(team,'captain').find(u=>u.id===id);}
  _path(a,b,blockCaptains=false,ignoreId=null){
    if(!b||!this.valid(b.x,b.y)||a.x<0)return null;
    if(same(a,b))return [];
    const cacheKey=!blockCaptains?`${key(a)}>${key(b)}`:null;
    if(cacheKey&&this._cache.has(cacheKey))return this._cache.get(cacheKey).map(v=>({...v}));
    const blocked=blockCaptains?new Set(this.units(undefined,'captain').filter(u=>u.id!==ignoreId).map(key)):new Set();
    const queue=[{x:a.x,y:a.y,path:[]}],seen=new Set([key(a)]);
    for(let q=0;q<queue.length;q++){const n=queue[q];for(const [dx,dy] of DIRS){const v={x:n.x+dx,y:n.y+dy},k=key(v);if(!this.valid(v.x,v.y)||seen.has(k)||blocked.has(k))continue;const route=[...n.path,v];if(same(v,b)){if(cacheKey)this._cache.set(cacheKey,route);return route.map(p=>({...p}));}seen.add(k);queue.push({...v,path:route});}}
    return null;
  }
  path(a,b,blockCaptains=false,ignoreId=null){return this._path(a,b,blockCaptains,ignoreId);}
  reachable(id){const u=this.units(undefined,'captain').find(v=>v.id===id);if(!u)return [];const c=this.getCaptain(u.captainId),result=[];for(let y=0;y<this.map.size;y++)for(let x=0;x<this.map.size;x++){const r=this._path(u,{x,y},true,u.id);if(r&&r.length<=c.mov)result.push({x,y});}return result;}
  attackPositions(id,targetId){const u=this.units(undefined,'captain').find(v=>v.id===id),e=this.units(undefined,'captain').find(v=>v.id===targetId);if(!u||!e||u.team===e.team)return [];const c=this.getCaptain(u.captainId);return this.reachable(id).filter(v=>distance(v,e)<=c.rng);}
  start(){
    if(this.state.phase!=='ready')return no('이미 시작한 경기입니다.');
    for(let team=0;team<2;team++)for(let n=0;n<this.config.trooperInitial;n++)this._spawn(team);
    this.state.turn=1;this.state.phase='command';this.state.timeLeft=this.config.commandSeconds;
    this._emit('phase',{phase:'command'});this._log('작전 시작');
    return ok();
  }
  setPaused(v){this.state.paused=!!v;return ok();}
  _handOccupancy(team){const p=this.state.players[team];return p.hand.length+p.deployments.length+p.withdrawReserved;}
  _draw(team){const p=this.state.players[team];if(this._handOccupancy(team)>=this.config.handLimit||!p.deck.length)return false;const captainId=p.deck.shift();p.hand.push(captainId);this._emit('draw',{team,captainId});return true;}
  orderMove(team,id,x,y){
    if(!this._command(team))return no('커맨드 페이즈에 명령할 수 있습니다.');
    const u=this._cap(team,id);if(!u)return no('출격한 아군 캡틴을 선택하세요.');
    const route=this._path(u,{x,y},true,id),c=this.getCaptain(u.captainId);
    if(!route||route.length>c.mov)return no('이동 범위를 벗어났거나 경로가 막혀 있습니다.');
    if(u.order?.type==='withdraw')this.state.players[team].withdrawReserved--;
    u.order={type:'move',dest:{x,y},path:route.map(v=>({...v}))};return ok();
  }
  orderAttack(team,id,targetId,from){
    if(!this._command(team))return no('커맨드 페이즈에 명령할 수 있습니다.');
    const u=this._cap(team,id),e=this.units(undefined,'captain').find(v=>v.id===targetId);if(!u||!e||u.team===e.team)return no('적 캡틴만 공격 대상으로 지정할 수 있습니다.');
    const dest=from||u.order?.dest||{x:u.x,y:u.y},route=this._path(u,dest,true,id),c=this.getCaptain(u.captainId);
    if(!route||route.length>c.mov||distance(dest,e)>c.rng)return no('선택한 공격 위치에서 사거리가 닿지 않습니다.');
    if(u.order?.type==='withdraw')this.state.players[team].withdrawReserved--;
    u.order={type:'attack',dest:{...dest},targetId,path:route.map(v=>({...v}))};return ok();
  }
  orderGuard(team,id,x,y,from){
    if(!this._command(team))return no('커맨드 페이즈에 명령할 수 있습니다.');
    const u=this._cap(team,id);
    if(!u||!this.valid(x,y))return no('아군 캡틴과 이동 가능한 감시 타일을 선택하세요.');
    const dest=from||u.order?.dest||u, route=this._path(u,dest,true,id), c=this.getCaptain(u.captainId);
    if(!route||route.length>c.mov||distance(dest,{x,y})>c.rng)return no('선택한 위치에서 감시 타일에 사거리가 닿지 않습니다.');
    this.cancelOrder(team,id);
    u.order={type:'guard',dest:{x:dest.x,y:dest.y},target:{x,y},path:route};
    return ok();
  }
  orderHold(team,id){
    const result=this.cancelOrder(team,id);
    if(result.ok)this._cap(team,id).order={type:'hold'};
    return result;
  }
  cancelOrder(team,id){if(!this._command(team))return no('커맨드 페이즈에 취소할 수 있습니다.');const u=this._cap(team,id);if(!u)return no('캡틴을 찾을 수 없습니다.');if(u.order?.type==='withdraw')this.state.players[team].withdrawReserved--;u.order=null;return ok();}
  canDeploy(team,captainId,x,y){
    if(!this._command(team))return false;const p=this.state.players[team],c=this.getCaptain(captainId);
    if(!c||!p.hand.includes(captainId)||p.move!==null||p.transit||this.available(team)<c.cost||this.units(team,'captain').length+p.deployments.length>=3)return false;
    const tiles=(x===undefined)?gates(p.site):[{x,y}];return tiles.some(g=>gates(p.site).some(a=>same(a,g))&&this.valid(g.x,g.y)&&!this.at(g.x,g.y).some(v=>v.kind==='captain'||v.team!==team)&&!p.deployments.some(d=>same(d,g)));
  }
  queueDeploy(team,captainId,x,y){if(!this.canDeploy(team,captainId,x,y))return no('자원·슬롯·출입 구역 또는 캐리어 이동 명령을 확인하세요.');const p=this.state.players[team],c=this.getCaptain(captainId);p.hand.splice(p.hand.indexOf(captainId),1);p.deployments.push({captainId,x,y,cost:c.cost});p.reserved+=c.cost;return ok();}
  cancelDeploy(team,captainId){if(!this._command(team))return no('커맨드 페이즈에 취소할 수 있습니다.');const p=this.state.players[team],i=p.deployments.findIndex(d=>d.captainId===captainId);if(i<0)return no('출격 예약을 찾을 수 없습니다.');const d=p.deployments.splice(i,1)[0];p.reserved=Math.max(0,p.reserved-d.cost);p.hand.push(captainId);return ok();}
  canWithdraw(team,id){const p=this.state.players[team],u=this._cap(team,id);return !!(this._command(team)&&u&&p.move===null&&!p.transit&&gates(p.site).some(g=>same(g,u))&&(u.order?.type==='withdraw'||this._handOccupancy(team)<this.config.handLimit));}
  queueWithdraw(team,id){if(!this.canWithdraw(team,id))return no('출입 구역에 있어야 하며 손패에 빈칸이 필요합니다.');const u=this._cap(team,id);if(u.order?.type==='withdraw')return ok();u.order={type:'withdraw',dest:{x:u.x,y:u.y}};this.state.players[team].withdrawReserved++;return ok();}
  queueCarrier(team,site){
    if(!this._command(team))return no('커맨드 페이즈에 이동을 예약하세요.');const p=this.state.players[team],enemy=this.state.players[1-team];
    if(p.move===site){p.move=null;return ok();}
    if(!Number.isInteger(site)||site<0||site>3||site===enemy.site||((site-p.site+4)%4!==1&&(site-p.site+4)%4!==3)||p.transit)return no('인접한 빈 SITE로만 이동할 수 있습니다.');
    if(p.deployments.length||this.units(team,'captain').some(u=>u.order?.type==='withdraw'))return no('출격·철수 예약을 먼저 취소하세요.');p.move=site;return ok();
  }
  setMines(team,assignment){if(!this._command(team))return no('광산 배정은 커맨드 페이즈에 변경합니다.');if(!Array.isArray(assignment)||assignment.length!==this.map.mines.length)return no('광산 배정을 확인하세요.');this.state.players[team].assignment=assignment.map(Boolean);return ok();}
  upgrade(team,k){
    if(!this._active()||this.state.paused||(this.state.phase==='command'&&!this._command(team)))return no('지금은 강화할 수 없습니다.');const p=this.state.players[team];if(!Object.hasOwn(p.levels,k))return no('강화 항목을 확인하세요.');if(p.levels[k]>=this.config.maxUpgrade)return no('최대 강화 단계입니다.');
    const cost=this.upgradeCost(team,k);if(this.available(team)<cost)return no('코리움이 부족합니다.');p.money-=cost;p.stats.spent+=cost;p.levels[k]++;
    if(k==='combat')for(const u of this.units(team,'trooper')){const ratio=u.hp/u.maxHp;u.maxHp=this.trooperStats(team).hp;u.hp=u.maxHp*ratio;}
    this._emit('upgrade',{team,key:k,level:p.levels[k]});this._log(`${team?'상대':'아군'} 트루퍼 ${ {combat:'전투',mining:'채굴',capacity:'생산'}[k]} ${p.levels[k]}강`,team);return ok();
  }
  shuffleHand(team){
    if(!this._command(team))return no('준비를 해제한 뒤 커맨드 페이즈에서 셔플하세요.');
    const p=this.state.players[team],count=p.hand.length,cost=this.config.rerollCost;
    if(!count||!p.deck.length)return no('셔플할 손패와 덱의 독태그가 필요합니다.');
    if(this.available(team)<cost)return no('코리움이 부족합니다.');
    p.deck.push(...p.hand.splice(0,count));
    this._shuffle(p.deck);
    p.money-=cost;
    p.stats.spent+=cost;
    for(let i=0;i<count;i++)this._draw(team);
    return ok();
  }
  _spawn(team){const stat=this.trooperStats(team);const u={id:`t${++this._id}`,team,kind:'trooper',x:-1,y:-1,hp:stat.hp,maxHp:stat.hp,order:null,carry:0,progress:0,status:'idle',mine:null,goal:null,route:[],routeKind:null,cooldown:0,moveAt:0};this.state.units.push(u);return u;}
  _mineTiles(index){const m=this.map.mines[index];if(!m)return [];return DIRS.map(([dx,dy])=>({x:m.x+dx,y:m.y+dy})).filter(v=>this.valid(v.x,v.y));}
  _closestRoute(u,choices){let best=null;for(const g of choices){const route=this._path(u,g);if(route&&(best===null||route.length<best.route.length))best={goal:{...g},route};}return best;}
  _friendlyCount(team,g,exclude){return this.at(g.x,g.y).filter(u=>u.kind==='trooper'&&u.team===team&&u.id!==exclude).length;}
  _chooseMineGoal(u){const choices=this._mineTiles(u.mine),open=choices.filter(g=>this._friendlyCount(u.team,g,u.id)<3);return this._closestRoute(u,open.length?open:choices);}
  _launch(u){
    const p=this.state.players[u.team];if(p.transit)return;
    const assigned=p.assignment.flatMap((v,i)=>v?[i]:[]);if(!assigned.length)return;
    const mine=assigned[p.assignCursor%assigned.length];
    let best=null;
    for(const g of gates(p.site)){if(this._friendlyCount(u.team,g)>=3||this.at(g.x,g.y).some(v=>v.team!==u.team))continue;const route=this._closestRoute(g,this._mineTiles(mine));if(route&&(!best||route.route.length<best.route.length))best={gate:g,...route};}
    if(!best)return;
    p.assignCursor++;Object.assign(u,best.gate,{mine,goal:best.goal,route:best.route,routeKind:'outbound',carry:0,progress:0,status:'moving',prevX:best.gate.x,prevY:best.gate.y,lastMove:this.state.elapsed,launchAt:this.state.elapsed,moveAt:this.state.elapsed+this.config.troopMoveSeconds});
    this._emit('launch',{team:u.team,unitId:u.id,kind:'trooper',site:p.site,to:{...best.gate},duration:.45});
  }
  _setReturn(u){const p=this.state.players[u.team],r=this._closestRoute(u,gates(p.transit?.to??p.site));u.goal=r?.goal||null;u.route=r?.route||[];u.routeKind='returning';u.status='returning';}
  _refreshRoute(u){if(u.carry){this._setReturn(u);return;}const r=this._chooseMineGoal(u);u.goal=r?.goal||null;u.route=r?.route||[];u.routeKind='outbound';}
  _trooperTarget(u,next){
    // Captains may enter the troop layer. Sharing that route tile is an actual
    // blockage, unlike a captain simply standing beside the route.
    const coLocated=this.at(u.x,u.y).filter(v=>v.team!==u.team);
    if(coLocated.length)return coLocated.sort((a,b)=>(a.kind==='captain')-(b.kind==='captain')||a.hp-b.hp||a.id.localeCompare(b.id))[0];
    if(next){const blocked=this.at(next.x,next.y).filter(v=>v.team!==u.team);const troops=blocked.filter(v=>v.kind==='trooper');if(troops.length)return troops.sort((a,b)=>a.hp-b.hp||a.id.localeCompare(b.id))[0];const cap=blocked.find(v=>v.kind==='captain');if(cap)return cap;}
    // At a mining location, opposing miners on the same mine form the front line.
    if(!u.carry&&u.goal&&same(u,u.goal)){const enemy=this.units(1-u.team,'trooper').filter(v=>v.x>=0&&distance(u,v)===1&&(v.mine===u.mine||same(v.route?.[0]||{x:-9,y:-9},u)));if(enemy.length)return enemy.sort((a,b)=>a.hp-b.hp||a.id.localeCompare(b.id))[0];}
    return null;
  }
  _troopers(dt,hits){
    const now=this.state.elapsed, movers=[];
    for(const u of this.units(undefined,'trooper')){
      u.cooldown=Math.max(0,(u.cooldown||0)-dt);
      if(u.x<0){this._launch(u);continue;}
      if(!u.goal|| (u.carry&&u.returnSite!==(this.state.players[u.team].transit?.to??this.state.players[u.team].site))){this._refreshRoute(u);u.returnSite=this.state.players[u.team].transit?.to??this.state.players[u.team].site;}
      if(!u.carry&&u.goal&&!same(u,u.goal)&&this._friendlyCount(u.team,u.goal,u.id)>=3)this._refreshRoute(u);
      // Static path remains deterministic; enemy units never cause avoidance.
      if(u.goal&&(!u.route?.length)&&!same(u,u.goal)){const r=this._path(u,u.goal);u.route=r||[];}
      const next=u.route?.[0],enemy=this._trooperTarget(u,next);
      if(enemy){
        u.status='fighting';u.moveAt=now+this.config.troopMoveSeconds;
        if(u.cooldown<=EPS){const st=this.trooperStats(u.team);hits.push({source:u,target:enemy,amount:st.atk});u.cooldown=this.config.troopAttackSeconds;this._emit('shot',{from:{x:u.x,y:u.y},to:{x:enemy.x,y:enemy.y},team:u.team,unitId:u.id,kind:'trooper',targetId:enemy.id});
          if(enemy.kind==='captain'){const c=this.getCaptain(enemy.captainId);enemy.counters??={};if(distance(enemy,u)<=c.rng&&(enemy.counters[u.id]||0)<=now+EPS){hits.push({source:enemy,target:u,amount:c.atk*this.config.counterRate,counter:true});enemy.counters[u.id]=now+100/c.spd;this._emit('shot',{from:{x:enemy.x,y:enemy.y},to:{x:u.x,y:u.y},team:enemy.team,unitId:enemy.id,kind:'captain',captainId:enemy.captainId,targetId:u.id,counter:true});}}
        }
        continue;
      }
      if(u.goal&&same(u,u.goal)){
        if(u.carry){const p=this.state.players[u.team];u.status=p.transit?'waiting':'returning';if(!p.transit&&gates(p.site).some(g=>same(g,u))){p.money+=u.carry;p.stats.mined+=u.carry;this._emit('deposit',{team:u.team,amount:u.carry,unitId:u.id,kind:'trooper',site:p.site,from:{x:u.x,y:u.y},to:{x:u.x,y:u.y},duration:.5});u.hp=u.maxHp;Object.assign(u,{x:-1,y:-1,carry:0,progress:0,status:'idle',goal:null,route:[],mine:null});}}
        else {u.status='mining';u.progress=Math.min(1,u.progress+dt/this.miningPeriod(u.team));if(u.progress>=1-EPS){u.carry=this.config.carry;u.progress=0;this._setReturn(u);u.moveAt=now+this.config.troopMoveSeconds;}}
      }else if(next){u.status=u.carry?'returning':'moving';if(now+EPS>=u.moveAt)movers.push({u,to:next});}
      else u.status='waiting';
    }
    this._resolveTrooperMoves(movers);
  }
  _resolveTrooperMoves(movers){
    const now=this.state.elapsed,candidates=movers.filter(m=>!this.at(m.to.x,m.to.y).some(v=>v.team!==m.u.team));
    // A seeded, tile-local tie break grants one side first entry. Making both
    // troop groups wait forever would deadlock their deliberately fixed routes.
    // This does not change the separate captain rule (both captains stop).
    const destTeams=new Map();for(const m of candidates){const k=key(m.to);if(!destTeams.has(k))destTeams.set(k,new Set());destTeams.get(k).add(m.u.team);}
    const remaining=new Set(candidates.filter(m=>destTeams.get(key(m.to)).size===1||m.u.team===((this.state.seed+this._tick+m.to.x*11+m.to.y*7)&1))),chosen=[];
    const occupancy=new Map();for(const u of this.units(undefined,'trooper').filter(v=>v.x>=0))occupancy.set(`${u.team}:${key(u)}`,(occupancy.get(`${u.team}:${key(u)}`)||0)+1);
    const fromKey=m=>`${m.u.team}:${key(m.u)}`,toKey=m=>`${m.u.team}:${key(m.to)}`;
    // Preserve complete reciprocal exchanges and longer traffic cycles first.
    // Pruning incoming moves by id can delete one leg of a full depot exchange,
    // then delete the other leg and permanently deadlock every feeder route.
    while(remaining.size){
      const byFrom=new Map();for(const m of remaining){const k=fromKey(m);if(!byFrom.has(k))byFrom.set(k,[]);byFrom.get(k).push(m);}
      const seen=new Set(),stack=new Map(),trail=[];let cycle=null;
      const visit=k=>{seen.add(k);stack.set(k,trail.length);for(const m of byFrom.get(k)||[]){const to=toKey(m);if(stack.has(to)){cycle=[...trail.slice(stack.get(to)),m];return true;}if(!seen.has(to)){trail.push(m);if(visit(to))return true;trail.pop();}}stack.delete(k);return false;};
      for(const k of byFrom.keys())if(!seen.has(k)&&visit(k))break;
      if(!cycle)break;
      for(const m of cycle){remaining.delete(m);chosen.push(m);}
    }
    // A cycle has zero net occupancy. Remaining paths may advance into real
    // vacancies; each accepted move passes its free slot back to its origin.
    let progressed=true;while(progressed){progressed=false;for(const m of remaining){const to=toKey(m);if((occupancy.get(to)||0)>=3)continue;occupancy.set(to,(occupancy.get(to)||0)+1);const from=fromKey(m);occupancy.set(from,(occupancy.get(from)||0)-1);remaining.delete(m);chosen.push(m);progressed=true;}}
    const accepted=new Set(chosen.map(m=>m.u.id));
    for(const m of chosen){m.u.prevX=m.u.x;m.u.prevY=m.u.y;Object.assign(m.u,m.to);m.u.route.shift();m.u.moveAt=now+this.config.troopMoveSeconds;m.u.lastMove=now;}
    for(const m of movers)if(!accepted.has(m.u.id)){m.u.status='waiting';m.u.moveAt=now+this.config.tickSeconds;}
  }
  _beginAction(){
    this.state.phase='action';this.state.timeLeft=0;const s=this.state;s.actionStartedAt=s.elapsed;s.actionElapsed=0;
    const [a,b]=s.players;
    if(a.move!==null&&a.move===b.move){this._log('캐리어 이동 충돌 · 양측 모두 기존 SITE에 정박합니다.');a.move=null;b.move=null;}
    for(let team=0;team<2;team++){
      const p=s.players[team];
      if(p.move!==null){const from=p.site,to=p.move;p.transit={from,to,remaining:this.config.carrierSeconds,total:this.config.carrierSeconds};p.move=null;this._emit('move',{team,carrier:true,fromSite:from,toSite:to});for(const u of this.units(team,'trooper').filter(u=>u.carry)){this._setReturn(u);u.returnSite=to;}}
      for(const d of p.deployments){p.reserved=Math.max(0,p.reserved-d.cost);if(!p.transit&&!this.at(d.x,d.y).some(u=>u.kind==='captain'||u.team!==team)&&this.units(team,'captain').length<3&&p.money>=d.cost){const c=this.getCaptain(d.captainId);p.money-=d.cost;p.stats.spent+=d.cost;const u={id:`c${++this._id}`,team,kind:'captain',captainId:c.id,x:d.x,y:d.y,hp:c.hp,maxHp:c.hp,order:null,carry:0,progress:0,status:'idle',bornTurn:s.turn,counters:{}};s.units.push(u);this._emit('deploy',{team,unitId:u.id,kind:'captain',captainId:c.id,site:p.site,to:{x:u.x,y:u.y},duration:.75});this._log(`${team?'상대':'아군'} ${c.name} 출격`,team);}else{p.hand.push(d.captainId);this._log('출격 구역이 막혀 예약을 취소했습니다.',team);}}
      p.deployments=[];
    }
    for(const u of this.units(undefined,'captain')){
      if(!u.order)continue;u.guard=null;u.status='idle';if(u.order.type==='hold')continue;const c=this.getCaptain(u.captainId);
      if(u.order.type==='withdraw'){u.exec={stage:'withdraw',at:s.elapsed+100/c.spd,left:0,done:false};continue;}
      const route=this._path(u,u.order.dest,true,u.id);
      u.exec={stage:'initial',route:route||[],left:c.mov,at:s.elapsed+this.config.captainMoveBase*100/c.spd,done:false};
      if(!route?.length)this._scheduleAttack(u,s.elapsed);
    }
    this._emit('phase',{phase:'action'});this._log('액션 페이즈 · 명령 동시 실행');
  }
  _scheduleAttack(u,now){
    const a=u.exec,c=this.getCaptain(u.captainId);if(u.order?.type==='guard'){
      const tile=u.order.target;
      a.done=true;
      if(distance(u,tile)<=c.rng){
        u.guard={...tile,nextAt:now};u.status='guarding';
        this._emit('guard',{unitId:u.id,kind:u.kind,captainId:u.captainId,team:u.team,from:{x:u.x,y:u.y},to:{...tile}});
      }else u.status='idle';
      return;
    }
    if(u.order?.type!=='attack'){a.done=true;u.status='idle';return;}
    const target=this.units(1-u.team,'captain').find(v=>v.id===u.order.targetId);
    if(!target){a.done=true;u.status='idle';return;}
    if(distance(u,target)<=c.rng){a.stage='hit';a.at=now+this.config.captainAttackBase*100/c.spd;u.status='attacking';
      this._emit('engage',{unitId:u.id,kind:u.kind,captainId:u.captainId,team:u.team,targetId:target.id,from:{x:u.x,y:u.y},to:{x:target.x,y:target.y},duration:a.at-now,fireAt:a.at});
      return;}
    if(a.left<=0){a.done=true;u.status='idle';return;}
    const choices=[];for(let y=0;y<this.map.size;y++)for(let x=0;x<this.map.size;x++)if(this.valid(x,y)&&distance({x,y},target)<=c.rng){const path=this._path(u,{x,y},true,u.id);if(path?.length)choices.push(path);}
    choices.sort((a,b)=>a.length-b.length||a[0].y-b[0].y||a[0].x-b[0].x);
    if(!choices.length){a.done=true;u.status='idle';return;}
    a.stage='chase';a.route=choices[0];a.at=now+this.config.captainMoveBase*100/c.spd;u.status='moving';
  }
  _captains(hits){
    const now=this.state.elapsed,intents=[],reconsider=new Set();
    for(const u of this.units(undefined,'captain')){const a=u.exec;if(!a||a.done||now+EPS<a.at)continue;
      if(a.stage==='withdraw'){u.withdrawReady=true;a.done=true;continue;}
      if(a.stage==='hit'){const e=this.units(1-u.team,'captain').find(v=>v.id===u.order?.targetId),c=this.getCaptain(u.captainId);if(!e){a.done=true;continue;}if(distance(u,e)<=c.rng){hits.push({source:u,target:e,amount:c.atk});this._emit('shot',{from:{x:u.x,y:u.y},to:{x:e.x,y:e.y},team:u.team,unitId:u.id,kind:'captain',captainId:u.captainId,targetId:e.id});a.done=true;u.status='idle';}else reconsider.add(u);continue;}
      if(a.left<=0||!a.route?.length){reconsider.add(u);continue;}
      if(a.stage==='chase'){const e=this.units(1-u.team,'captain').find(v=>v.id===u.order?.targetId);if(!e){a.done=true;continue;}if(distance(u,e)<=this.getCaptain(u.captainId).rng){reconsider.add(u);continue;}const choices=this._chasePath(u,e);if(!choices){a.done=true;continue;}a.route=choices;}
      intents.push({u,to:a.route[0]});
    }
    // Resolve destination conflicts as one batch, with no player-order advantage.
    const destinations=new Map();for(const m of intents){const k=key(m.to);if(!destinations.has(k))destinations.set(k,[]);destinations.get(k).push(m);}
    const occupiedBefore=new Map(this.units(undefined,'captain').map(v=>[key(v),v.id]));
    for(const m of intents){const a=m.u.exec,c=this.getCaptain(m.u.captainId),occupied=occupiedBefore.has(key(m.to))&&occupiedBefore.get(key(m.to))!==m.u.id;
      if(destinations.get(key(m.to)).length>1||occupied){a.left=0;a.route=[];reconsider.add(m.u);continue;}
      m.u.prevX=m.u.x;m.u.prevY=m.u.y;Object.assign(m.u,m.to);m.u.lastMove=now;a.left--;a.route.shift();m.u.status='moving';this._emit('move',{team:m.u.team,unitId:m.u.id,kind:'captain',captainId:m.u.captainId,from:{x:m.u.prevX,y:m.u.prevY},to:m.to,duration:this.config.captainMoveBase*100/c.spd});
      if(a.stage==='initial'&&a.route.length)a.at=now+this.config.captainMoveBase*100/c.spd;else reconsider.add(m.u);
    }
    // New attack windups use the same post-movement board for every captain.
    for(const u of reconsider)this._scheduleAttack(u,now);
  }
  _guardShots(hits){
    const now=this.state.elapsed;
    for(const u of this.units(undefined,'captain')){
      const tile=u.guard;
      if(!tile||tile.nextAt>now+EPS)continue;
      const target=this.at(tile.x,tile.y).filter(v=>v.team!==u.team&&v.kind==='trooper')
        .sort((a,b)=>a.hp-b.hp||a.id.localeCompare(b.id))[0];
      if(!target)continue;
      const c=this.getCaptain(u.captainId);
      tile.nextAt=now+this.config.captainAttackBase*100/c.spd;
      hits.push({source:u,target,amount:c.atk,guard:true});
      this._emit('shot',{unitId:u.id,captainId:c.id,team:u.team,kind:u.kind,targetId:target.id,guard:true,from:{x:u.x,y:u.y},to:{x:tile.x,y:tile.y}});
    }
  }
  _finishWithdrawals(){
    // A hit that completes at the same instant as withdrawal is resolved first.
    // Only a survivor reaches the carrier; no temporary heal or invulnerability.
    for(const u of this.units(undefined,'captain').filter(v=>v.withdrawReady)){
      const p=this.state.players[u.team];p.withdrawReserved=Math.max(0,p.withdrawReserved-1);u.withdrawReady=false;
      if(!p.transit&&gates(p.site).some(g=>same(g,u))&&p.hand.length<this.config.handLimit){p.hand.push(u.captainId);u.withdrawn=true;this._emit('withdraw',{team:u.team,unitId:u.id,kind:'captain',captainId:u.captainId,site:p.site,from:{x:u.x,y:u.y},to:{x:u.x,y:u.y},duration:.65});this._log(`${this.getCaptain(u.captainId).name} 철수 · 체력 완전 회복`,u.team);}
    }
    this.state.units=this.state.units.filter(u=>!u.withdrawn);
  }
  _chasePath(u,e){const choices=[],c=this.getCaptain(u.captainId);for(let y=0;y<this.map.size;y++)for(let x=0;x<this.map.size;x++)if(this.valid(x,y)&&distance({x,y},e)<=c.rng){const route=this._path(u,{x,y},true,u.id);if(route?.length)choices.push(route);}choices.sort((a,b)=>a.length-b.length);return choices[0]||null;}
  _applyHits(hits){
    const living=new Set(this.units().map(u=>u.id)), contributions=new Map();
    for(const h of hits){
      if(!living.has(h.source.id)||!living.has(h.target.id)||h.source.team===h.target.team)continue;
      const def=h.target.kind==='captain'?this.getCaptain(h.target.captainId).def:this.trooperStats(h.target.team).def;
      if(!contributions.has(h.target.id))contributions.set(h.target.id,new Map());
      const sources=contributions.get(h.target.id);
      const entry=sources.get(h.source.id)||{source:h.source,amount:0,guard:false,counter:false};
      entry.amount+=h.amount*(1-Math.min(this.config.maxDefense,def)/100);
      entry.guard||=!!h.guard;entry.counter||=!!h.counter;sources.set(h.source.id,entry);
    }
    const credit=new Map();
    for(const u of this.state.units){
      const entries=contributions.get(u.id);
      if(!entries)continue;
      const ranked=[...entries.values()].sort((a,b)=>b.amount-a.amount||a.source.id.localeCompare(b.source.id));
      const amount=ranked.reduce((n,entry)=>n+entry.amount,0);
      const {source,guard,counter}=ranked[0];
      u.hp-=amount;u.lastHit=this.state.elapsed;
      this._emit('hit',{unitId:u.id,targetId:u.id,kind:u.kind,team:u.team,sourceId:source.id,amount,guard,counter,to:{x:u.x,y:u.y}});
      credit.set(u.id,ranked[0]);
    }
    for(const u of this.state.units.filter(v=>v.hp<=EPS)){
      const {source,guard,counter}=credit.get(u.id)||{};
      const p=this.state.players[u.team],winner=source&&this.state.players[source.team];
      p.stats.losses++;if(winner)winner.stats.kills++;
      if(u.kind==='trooper'&&u.carry>0&&source?.kind==='captain'){
        winner.money+=u.carry;winner.stats.looted+=u.carry;
        this._emit('loot',{team:source.team,unitId:source.id,captainId:source.captainId,kind:source.kind,targetId:u.id,guard,counter,amount:u.carry,from:{x:u.x,y:u.y},to:{x:source.x,y:source.y}});
        u.carry=0;
      }
      if(u.kind==='captain'){if(!p.dead.includes(u.captainId))p.dead.push(u.captainId);if(u.order?.type==='withdraw')p.withdrawReserved=Math.max(0,p.withdrawReserved-1);this._log(`${this.getCaptain(u.captainId).name} 전사 · 이번 경기에서 영구 제외`,u.team);}
      this._emit('death',{team:u.team,unitId:u.id,kind:u.kind,captainId:u.captainId,from:{x:u.x,y:u.y},to:{x:u.x,y:u.y},carryLost:u.carry||0,duration:.9,unit:{kind:u.kind,captainId:u.captainId,team:u.team,x:u.x,y:u.y,carry:u.carry||0}});
    }
    this.state.units=this.state.units.filter(u=>u.hp>EPS);
  }
  _endAction(){this.state.phase='command';this.state.turn++;this.state.timeLeft=this.config.commandSeconds;for(const u of this.units(undefined,'captain')){u.order=null;u.exec=null;u.status=u.guard?'guarding':'idle';}for(let team=0;team<2;team++){this.state.players[team].ready=false;this._draw(team);}this._emit('phase',{phase:'command'});this._log(`커맨드 ${this.state.turn} · 독태그 드로우`);}
  _checkWin(){const winners=this.state.players.flatMap((p,i)=>p.money>=this.config.goal?[i]:[]);if(!winners.length)return;this.state.winner=winners.length===2?'draw':winners[0];this.state.phase='ended';this.state.paused=false;this._log(winners.length===2?'동시 목표 달성 · 무승부':`${winners[0]?'상대':'아군'} 코리움 목표 달성 · 작전 종료`);}
  _tickOnce(dt){
    const s=this.state;s.elapsed+=dt;this._tick++;
    for(let team=0;team<2;team++){const p=s.players[team];if(p.transit){p.transit.remaining=Math.max(0,p.transit.remaining-dt);if(p.transit.remaining<=EPS){p.site=p.transit.to;p.transit=null;this._log(`${team?'상대':'아군'} 캐리어 ${SITES[p.site]} SITE 정박`,team);}continue;}
      if(this.units(team,'trooper').length<this.capacity(team)){p.production+=dt;const period=this.productionPeriod(team);if(p.production+EPS>=period){p.production-=period;const count=Math.min(this.config.productionBatch,this.capacity(team)-this.units(team,'trooper').length);for(let i=0;i<count;i++)this._spawn(team);}}
      else p.production=Math.min(p.production,this.productionPeriod(team));
    }
    const hits=[];
    this._troopers(dt,hits);
    if(s.phase==='action'){s.actionElapsed=s.elapsed-s.actionStartedAt;this._captains(hits);}
    this._guardShots(hits);
    this._applyHits(hits);this._finishWithdrawals();this._checkWin();
    // All same-tick deposits share one victory check, before a new action phase
    // can charge reserved deployments or a new command can start AI spending.
    if(s.phase==='ended')return;
    if(s.phase==='command'){
      s.timeLeft=Math.max(0,s.timeLeft-dt);
      if(this.ai&&!s.players[1].ready&&this.config.commandSeconds-s.timeLeft+EPS>=Math.min(this.aiPolicy.planSeconds,this.config.commandSeconds)){
        this._planAI();
        this.setReady(1);
      }
      if(s.timeLeft<=EPS||s.players.every(p=>p.ready))this._beginAction();
    }
    if(s.phase==='action'&&s.actionElapsed+EPS>=this.config.actionMinSeconds&&!this.units(undefined,'captain').some(u=>u.exec&&!u.exec.done)&&!s.players.some(p=>p.transit))this._endAction();
    if(this.ai&&s.phase==='action')this._economyAI();
  }
  step(dt){if(!Number.isFinite(dt)||dt<0)throw new Error('dt must be a finite nonnegative number');if(!this._active()||this.state.paused)return;this._accumulator+=dt;const step=this.config.tickSeconds;while(this._accumulator+EPS>=step&&this._active()&&!this.state.paused){this._accumulator-=step;this._tickOnce(step);}if(Math.abs(this._accumulator)<EPS)this._accumulator=0;}
  _planAI(){
    if(!this._command(1))return;
    const team=1,p=this.state.players[team],now=this.state.elapsed;
    // Read only public positions, statistics and AI's own deck/commands.
    const mineCost=this.map.mines.map((m,i)=>({i,cost:Math.min(...gates(p.site).map(g=>distance(g,m)))})).sort((a,b)=>a.cost-b.cost);
    const policy=this.aiPolicy;
    p.assignment=this.map.mines.map((_,i)=>!policy.focusMines||mineCost.slice(0,2).some(m=>m.i===i));
    for(const u of this.units(team,'captain')){
      const c=this.getCaptain(u.captainId);
      if(u.hp/u.maxHp<policy.retreatRatio){
        if(this.canWithdraw(team,u.id)){this.queueWithdraw(team,u.id);continue;}
        const routes=gates(p.site).map(g=>this._path(u,g,true,u.id)).filter(Boolean).sort((a,b)=>a.length-b.length);
        const dest=routes[0]?.slice(0,c.mov).at(-1);
        if(dest){this.orderMove(team,u.id,dest.x,dest.y);continue;}
      }
      const enemies=this.units(0,'captain');
      const targetScore=e=>{
        const target=this.getCaptain(e.captainId);
        const damage=c.atk*(1-target.def/100);
        return (damage>=e.hp?1000:0)+target.atk*target.spd/e.hp-distance(u,e);
      };
      enemies.sort((a,b)=>policy.assessTargets
        ? targetScore(b)-targetScore(a)
        : distance(u,a)-distance(u,b)||a.hp-b.hp);
      const reach=this.reachable(u.id).sort((a,b)=>distance(u,a)-distance(u,b));
      const target=enemies.find(e=>reach.some(pos=>distance(pos,e)<=c.rng));
      if(target){
        const positions=reach.filter(pos=>distance(pos,target)<=c.rng);
        positions.sort((a,b)=>distance(u,a)-distance(u,b)||distance(a,this.map.mines[1])-distance(b,this.map.mines[1]));
        this.orderAttack(team,u.id,target.id,positions[0]);
        continue;
      }
      const traffic=this.units(0,'trooper').filter(v=>v.x>=0).sort((a,b)=>
        (policy.interceptCargo?b.carry-a.carry:0)||distance(u,a)-distance(u,b)||a.id.localeCompare(b.id));
      const guardTarget=policy.guard&&traffic.find(v=>reach.some(pos=>distance(pos,v)<=c.rng));
      if(guardTarget){
        if(!u.guard||!same(u.guard,guardTarget))this.orderGuard(team,u.id,guardTarget.x,guardTarget.y,reach.find(pos=>distance(pos,guardTarget)<=c.rng));
        continue;
      }
      const goal=traffic[0]||enemies[0]||this._mineTiles(mineCost[0].i)[0];
      reach.sort((a,b)=>distance(a,goal)-distance(b,goal)||distance(u,a)-distance(u,b));
      if(reach.length&&!same(u,reach[0]))this.orderMove(team,u.id,reach[0].x,reach[0].y);
    }
    const affordable=p.hand.filter(id=>this.getCaptain(id).cost<=this.available(team)).sort((a,b)=>this.getCaptain(a).cost-this.getCaptain(b).cost);
    for(const id of affordable){if(this.units(team,'captain').length+p.deployments.length>=policy.captainCap)break;const gate=gates(p.site).find(g=>this.canDeploy(team,id,g.x,g.y));if(gate)this.queueDeploy(team,id,gate.x,gate.y);}
    // Relocate occasionally only when unable to deploy or withdraw and a supply route is heavily threatened.
    if(!p.deployments.length&&!this.units(team,'captain').some(u=>u.order?.type==='withdraw')&&policy.relocateEvery&&this.state.turn>2&&this.state.turn%policy.relocateEvery===0){const options=[(p.site+1)%4,(p.site+3)%4].filter(v=>v!==this.state.players[0].site);if(options.length){const threat=site=>this.units(0,'captain').reduce((sum,c)=>sum+Math.max(0,5-Math.min(...gates(site).map(g=>distance(g,c)))),0);options.sort((a,b)=>threat(a)-threat(b));if(threat(options[0])+1<threat(p.site))this.queueCarrier(team,options[0]);}}
    p.aiNext=now+Math.min(3,policy.economySeconds);
  }
  _economyAI(){const p=this.state.players[1];if(this.state.elapsed<p.aiNext)return;p.aiNext=this.state.elapsed+this.aiPolicy.economySeconds;
    const money=this.available(1);if(p.money>this.config.goal*.65)return;
    const desired=[['capacity',2],['combat',2],['mining',3],['capacity',4],['combat',4],['mining',5]];
    for(const [k,n] of desired){if(p.levels[k]<Math.min(n,this.config.maxUpgrade,this.aiPolicy.upgradeCap)){if(money>=this.upgradeCost(1,k)+this.aiPolicy.upgradeReserve)this.upgrade(1,k);break;}}
  }
}
