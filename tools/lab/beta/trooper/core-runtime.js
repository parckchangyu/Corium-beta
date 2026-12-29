// Each squad is one pathing and targeting participant. Individual soldiers
// keep independent wounds, attack clocks and mining cycles inside that squad.
// No wall clock, RNG, DOM or presentation data participates in these decisions.
const TrooperCorps=globalThis.TrooperCorps=(()=>{
  const specs={
    mining:  ['채굴',35,0,0,40,1.00],
    guard:   ['수호',48,3,1,55,1.10],
    rush:    ['돌격',36,6,1,50,.79],
    fire:    ['화력',30,5,2,55,1.00],
    control: ['제어',32,4,2,60,1.02],
    support: ['지원',28,3,2,65,1.00],
    sniper:  ['저격',25,7,3,70,1.07]
  };
  const roles=Object.freeze(Object.keys(specs));
  const labels=Object.freeze(Object.fromEntries(roles.map(r=>[r,specs[r][0]])));
  const key=u=>u.id?roles.find(r=>labels[r]===u.role):u.role;
  const capacity=[1,3,6,10];
  // Tuning is per member. All houses share one reinforcement schedule.
  const profiles={
    union:{guard:{durability:1.12},fire:{cadence:.92}},
    black_comet:{rush:{pace:.91},control:{cadence:.91},guard:{durability:.94}},
    astra:{support:{durability:1.10},guard:{durability:1.06},mining:{work:1.07}},
    monarch:{rush:{durability:1.06},sniper:{cadence:.92},control:{pace:.94}}
  };
  const profile=(side,role)=>profiles[state.teams[side]]?.[role]||{};
  function stats(side,role,tier){
    const [label,health,attack,range,cost,speed]=specs[role],team=state.teams[side];
    const rate=team==='union'?.90:team==='astra'?1.08:1;
    const price=n=>n==null?null:Math.round(n*rate);
    const power=[0,1,1.90,4.50][tier],size=4-tier;
    const unit=profile(side,role);
    const hp=Math.round(health*power*(unit.durability??1)),atk=Math.round(attack*power*(team==='black_comet'?1.17:1));
    return {role,tier,label,range,size,hp,atk,pace:speed*(team==='monarch'?.85:1)*(unit.pace??1),
      cadence:(role==='sniper'?3.4:role==='control'?2.7:2.35)*(unit.cadence??1),work:unit.work??1,
      cost:price(cost*[0,1,1.22,1.52][tier]),tierCost:price([null,115,215,null][tier])};
  }
  const eligible=t=>!t.repairing&&t.hp>0&&t.hp*2<=t.maxhp;
  const list=(side,role)=>state.troops.filter(t=>t.side===side&&t.hp>0&&t.role===role);
  function info(side,role){
    if(!roles.includes(role))return null;
    const record=state?.corps?.[side]?.[role];if(!record)return null;
    const {tier,level,targets}=record,assigned=targets.map(()=>0);
    const rows=list(side,role);let returnable=0,repairing=0;
    for(const t of rows){
      if(eligible(t))returnable++;
      if(t.repairing)repairing++;
      else if(t.mine!=null)assigned[t.mine]++;
    }
    return {...stats(side,role,tier),level,cap:capacity[level],capCost:[70,140,240,null][level],
      count:rows.length,targets:targets.slice(),assigned,returnable,repairing};
  }
  function init(){
    const set=state.mineSelection;
    state.corps=[0,1].map(side=>Object.fromEntries(roles.map(role=>[role,{
      tier:1,level:0,targets:[...set[side].map(on=>role==='mining'&&on),false]
    }])));
    for(const side of [0,1])spawn(side,'mining',true);
  }
  function members(t,stat){
    // Changing scale keeps the exact remaining health fraction of this squad.
    // Increasing the cap never changes any existing squad.
    const ratio=t.maxhp?t.hp/t.maxhp:1;
    t.tier=stat.tier;t.rng=stat.range;t.pace=stat.pace;t.cadence=stat.cadence;t.extraction=stat.work;
    t.attack_type=t.rng===1?'근접':'사격';
    t.maxhp=stat.hp*stat.size;
    const left=Math.min(t.maxhp,Math.max(1,t.maxhp*ratio));
    t.members=Array.from({length:stat.size},(_,index)=>({
      index,hp:Math.min(stat.hp,Math.max(0,left-index*stat.hp)),maxhp:stat.hp,
      atk:stat.atk,nextAt:state.elapsed+.14+index*.19,progress:0
    }));
    t.hp=left;
  }
  function spawn(side,role,opening=false){
    const stat=info(side,role);
    if(!stat||stat.count>=stat.cap||state.carrierHP[side]<=0)return false;
    const berth=border(state.site[side]).filter(p=>valid(p.x,p.y));
    if(!berth.length)return false;
    const siblings=activeTroops(side),lanes=new Set(siblings.map(t=>t.lane));
    let lane=0;while(lanes.has(lane))lane++;
    const preferred=state.corps[side][role].preferred;
    const target=stat.targets[preferred]?preferred:stat.targets.findIndex(Boolean);
    const steps=target<0?null:distances(side,target);
    const cost=p=>siblings.filter(t=>!dist(t,p)).length*3+(steps?steps[cellKey(p)]:0);
    berth.sort((a,b)=>cost(a)-cost(b));
    const p=berth[0],serial=state.spawns[side]++;
    const t={side,role,faction:state.teams[side],serial,lane,foreman:false,variant:(serial+1)%7,
      x:p.x,y:p.y,ix:p.x,iy:p.y,carry:0,progress:0,mode:'to',mine:null,move:0,hit:0,repairing:false};
    if(!opening)t.crewSpawnAt=state.elapsed;
    members(t,stat);
    // Launch from the berth on the next simulation step, keeping normal travel time.
    if(!opening&&state.phase==='action')t.move=speed(t);
    state.troops.push(t);allocate(side,role);
    return true;
  }
  const carrier=()=>state.mines.length;
  function destinations(side,index){
    if(index===carrier())return border(state.site[1-side]);
    return state.mineFaces[index]||[];
  }
  function distances(side,index){
    const end=index===carrier()?'dock'+state.site[1-side]:'access'+index;
    return oreDistance(end,destinations(side,index));
  }
  function resetWork(t){
    t.progress=0;t.workRate=0;t.face=null;delete t.chippedAt;
    for(const m of t.members){m.progress=0;delete m.chippedAt}
    if(!t.repairing)t.mode=t.carry?'back':'to';
  }
  function allocate(side,role){
    const {targets:slots,preferred}=state.corps[side][role];
    state.nextFrontAt=0;
    if(role!=='mining'){
      // Batch new orders at the next simulation step, even during setup.
      for(const t of list(side,role))if(!t.repairing&&t.mine==null)t.mine=0;
      return;
    }
    state.mineSelection[side]=slots.slice(0,carrier());
    const choices=slots.flatMap((on,i)=>on?[i]:[]);
    const rows=list(side,role).filter(t=>!t.repairing);
    // Preserve work and accepted orders wherever possible. Distribute the
    // remainder to already busy objectives, then prefer the shorter route.
    const groups=choices.map(i=>({i,rows:rows.filter(t=>t.mine===i),d:distances(side,i)}));
    const idle=rows.filter(t=>!choices.includes(t.mine));
    const nearest=g=>Math.min(...rows.map(t=>g.d[cellKey(t)]<0?Infinity:g.d[cellKey(t)]));
    // If the player has selected more locations than squads, include the
    // newest objective first, even when the first squad is still in repair.
    const requested=g=>Number(groups.length>rows.length&&g.i===preferred);
    groups.sort((a,b)=>requested(b)-requested(a)||b.rows.length-a.rows.length||nearest(a)-nearest(b)||a.i-b.i);
    const free=[];
    for(const [rank,g] of groups.entries()){
      const quota=Math.floor(rows.length/groups.length)+Number(rank<rows.length%groups.length);
      g.rows.sort((a,b)=>Number(b.mode==='mining')-Number(a.mode==='mining')||
        b.progress-a.progress||g.d[cellKey(a)]-g.d[cellKey(b)]||a.serial-b.serial);
      idle.push(...g.rows.slice(quota));
      for(let n=g.rows.length;n<quota;n++)free.push(g);
    }
    for(const t of idle){
      const step=g=>g.d[cellKey(t)]<0?Infinity:g.d[cellKey(t)];
      free.sort((a,b)=>step(a)-step(b)||a.i-b.i);
      const index=free.shift()?.i??null;
      if(t.mine===index)continue;
      t.mine=index;resetWork(t);
    }
  }
  function canOrder(side,action){
    return state.phase==='command'?!state.ready[side]:state.phase==='action'&&action==='buy';
  }
  function apply(side,role,action,index,on){
    if(!state?.corps||!(side===0||side===1)||!roles.includes(role)||state.winner!=null||
       !canOrder(side,action)||state.pause||state.settlingCommand||state.carrierHP[side]<=0)return false;
    const record=state.corps[side][role],data=info(side,role);
    if(action==='target'){
      if(role!=='mining'||!Number.isInteger(index)||index<0||index>=carrier()||
         typeof on!=='boolean'||record.targets[index]===on)return false;
      record.targets[index]=on;
      if(on)record.preferred=index;
      else if(record.preferred===index)delete record.preferred;
      allocate(side,role);return true;
    }
    if(action==='recall'){
      if(!data.returnable)return false;
      for(const t of list(side,role))if(eligible(t)){
        t.repairing=true;t.mine=null;t.mode='return';t.move=0;resetWork(t);forgetPost(t);state.nextFrontAt=0;
      }
      // Other squads keep their current positions and accepted destinations.
      return true;
    }
    const cost=action==='buy'?data.cost:action==='tier'?data.tierCost:action==='cap'?data.capCost:null;
    if(cost==null||!(state.corium[side]>=cost))return false;
    if(action==='buy'){
      if(!spawn(side,role))return false;
    }else if(action==='cap')record.level++;
    else{
      record.tier++;
      const next=stats(side,role,record.tier);
      for(const t of list(side,role)){
        members(t,next);
        resetWork(t);
      }
    }
    spendCorium(side,cost,action==='buy'?0:3);
    return true;
  }
  function order(side,role,action,index,on){
    if(!canManageField()||!canOrder(side,action))return false;
    if(action==='target'&&role!=='mining')return false;
    if(state.matchMode==='friend'&&typeof FriendField!=='undefined')
      return !side&&FriendField.send({type:'corps',role,action,...(action==='target'?{index,on}:{})});
    return apply(side,role,action,index,on);
  }
  function missing(t){
    return t.members.reduce((total,m)=>total+(m.hp>0?m.maxhp-m.hp:0),0);
  }
  function heal(t,amount,repair=false){
    let rest=amount;
    // Treat wounds first. Rebuild empty positions only at the dock.
    for(const m of t.members){
      if(rest<=0)break;
      if(!(m.hp>0))continue;
      const n=Math.min(rest,m.maxhp-m.hp);
      m.hp+=n;rest-=n;
    }
    if(repair)for(const m of t.members){
      if(rest<=0)break;
      if(m.hp>0)continue;
      m.hp=Math.min(rest,m.maxhp);rest-=m.hp;
      m.nextAt=state.elapsed+.22*m.index;delete m.fellAt;delete m.impact;delete m.strike;
    }
    t.hp=t.members.reduce((n,m)=>n+m.hp,0);
    if(amount>rest)t.healedAt=state.elapsed;
    return amount-rest;
  }
  function hurt(t,total,source){
    if(!t.members){t.hp=Math.max(0,t.hp-total);return}
    let rest=total;
    for(const m of t.members){
      if(rest<=0)break;
      if(!m.hp)continue;
      const loss=Math.min(m.hp,rest);
      m.hp-=loss;rest-=loss;
      if(source)m.impact={at:state.elapsed,sx:source.x,sy:source.y};
      if(m.hp<=1e-8){m.hp=0;m.fellAt=state.elapsed;m.progress=0}
    }
    t.hp=t.members.reduce((n,m)=>n+m.hp,0);
  }
  function perish(u){
    u.live=u.moving=false;u.route=[];u.commands=[];u.order=u.windup=u.ultimatePlan=u.guardFocus=null;
    state.formationDirty=true;
    state.castQueue=state.castQueue.filter(c=>c.unit!==u&&c.target!==u);
    const side=u.side;
    const records=state.eliteLosses??=[[],[]];
    if(!records[side].includes(u.id))records[side].push(u.id);
    for(const pool of side?[state.enemyLibrary,state.enemyHand]:[state.library,state.hand])
      for(let i=pool.length-1;i>=0;i--)if(pool[i]===u.id)pool.splice(i,1);
    delete state.commanders?.[side]?.returns?.[u.id];
  }
  function fallen(side,id){
    return !!state.eliteLosses?.[side]?.includes(id)||
      state.captains.some(cp=>cp.side===side&&cp.id===id&&!cp.live&&cp.curhp<=0);
  }
  function replenish(lost){
    if(!lost.size)return;
    const rolesLost=state.troops.filter(t=>t.hp<=0);
    state.troops=state.troops.filter(t=>t.hp>0);
    for(const side of lost)for(const role of new Set(rolesLost.filter(t=>t.side===side).map(t=>t.role)))
      if(roles.includes(role))allocate(side,role);
    countMineWorkers();
  }
  // These preferences apply to automatic targeting only. A human's fixed
  // attack, guard and pursuit keep their own coordinates and conditions.
  const priorities={
    guard:   ['rush','fire','control','guard','sniper','support','mining'],
    rush:    ['support','sniper','fire','mining','control','rush','guard'],
    fire:    ['guard','rush','fire','control','sniper','support','mining'],
    control: ['rush','guard','fire','sniper','control','support','mining'],
    support: ['rush','fire','guard','sniper','control','support','mining'],
    sniper:  ['support','sniper','fire','control','mining','rush','guard']
  };
  function rank(u,v){
    const order=priorities[key(u)],index=order?.indexOf(key(v))??-1;
    const remaining=v.id?v.curhp/v.hp:v.hp/v.maxhp;
    let score=(index<0?6:index)+(remaining||0)*.45-(v.id?.55:0);
    if(v.carry>0&&(key(u)==='rush'||key(u)==='sniper'))score-=2.55;
    if(key(u)==='guard'&&[...state.troops,...state.captains].some(a=>
      a.side===u.side&&a!==u&&targetAlive(a)&&attackDistance(a,v)<=1))score-=2.2;
    return score;
  }
  function speed(t){
    return troopTime785()*t.pace*(t.slowUntil>state.elapsed?1.5:1);
  }
  function move(t,goals,field){
    const d=field[cellKey(t)];
    if(!(d>0))return;
    const nexts=neighbors(t.x,t.y).filter(p=>valid(p.x,p.y));
    const blockedBy=v=>v.side!==t.side&&targetAlive(v)&&!baseImmune(v);
    const at=p=>state.captains.some(v=>blockedBy(v)&&!dist(p,v))||
        state.troops.some(v=>v.role!=='mining'&&blockedBy(v)&&!dist(p,v));
    const combat=t.role!=='mining'&&!t.repairing;
    const traffic=combat?new Uint8Array(fieldSize()**2):null;
    if(combat){
      // Prefer a clear exit. A second squad can pass through a one-tile
      // choke. A third must find another route or hold its position.
      for(const a of state.troops)if(a!==t&&a.side===t.side&&a.hp>0&&a.role!=='mining')
        traffic[cellKey(a)]++;
      const cost=p=>Number(inHomeBerth(t,p))*6+Number(p.x===t.ix&&p.y===t.iy)*2+
        3*traffic[cellKey(p)];
      nexts.sort((a,b)=>cost(a)-cost(b)||cellKey(a)-cellKey(b));
    }
    const clear=p=>!at(p)&&(!combat||traffic[cellKey(p)]<2);
    let next=nexts.find(p=>field[cellKey(p)]===d-1&&clear(p));
    if(!next){
      const walls=new Set([...state.captains,...state.troops].filter(v=>blockedBy(v)&&v.role!=='mining').map(cellKey));
      if(combat)for(let k=0;k<traffic.length;k++)if(traffic[k]>=2)walls.add(k);
      walls.delete(cellKey(t));
      const alt=buildOreDistances(goals,walls),gap=alt[cellKey(t)];
      if(gap>0)next=nexts.find(p=>alt[cellKey(p)]===gap-1);
    }
    if(!next)return;
    if(t.role==='mining'&&t.mine!=null&&!t.repairing&&!t.carry&&cellKey(next)===t.face&&rivalAtFace(t,next,true))return;
    if(t.carry>0&&!t.haulStarted){t.haulStarted=true;audio('haul',t)}
    Object.assign(t,{stepAt:state.elapsed,stepDuration:speed(t),ix:t.x,iy:t.y,x:next.x,y:next.y,hit:.12});
  }
  function deposit(t){
    if(!(t.carry>0))return;
    const side=t.side,n=t.carry;
    state.deliveryCues.push({at:state.elapsed,x:t.x,y:t.y,lane:t.lane,amount:n});
    if(t.cargoOrigin===0)state.richDeposits[side]+=n;
    if(state.missionStats&&!side&&Number.isInteger(t.cargoOrigin))state.missionStats.origins.add(t.cargoOrigin);
    if(state.tacticalStats){
      const row=state.tacticalStats.sides[side];row.arrivals++;
      if(t.cargoOrigin===0)row.central+=n;
    }
    state.deposits[side]+=n;state.corium[side]+=n;t.unloadedAt=state.elapsed;
    globalThis.CoriumFieldUX?.delivered(state,t);
    if(state.corium[side]>=CFG.goal&&state.corium[side]-n<CFG.goal)t.goalAt=state.elapsed;
    else audio('deposit',t);
    vfx('cash',t.x,t.y,side);t.carry=0;t.cargoOrigin=null;t.face=null;
  }
  function dig(t,dt){
    if(!miningCellAt(t)||miningBlocked(t,t)||rivalAtFace(t,t)){resetWork(t);return}
    const env=state.environment;
    const rate=t.extraction*mineTileFactor(state,t.side,t.mine,t)*(env.kind==='vein'&&env.current===t.mine?env.rules.multiplier:1);
    const live=t.members.filter(m=>m.hp>0);
    t.workRate=rate;t.progress+=dt*rate;
    let ready=0;
    for(const m of live){
      const end=5-(t.members.length-1-m.index)*.18;
      const before=m.progress;
      m.progress=Math.min(end,before+dt*rate);
      if(Math.floor((before+m.index*.19)/.86)<Math.floor((m.progress+m.index*.19)/.86)){
        m.chippedAt=t.chippedAt=state.elapsed;audio('mineHit',t);
      }
      if(m.progress+1e-8>=end)ready++;
    }
    if(ready!==live.length)return;
    const load=coriumMineYield(t.mine)*[0,3,4,5][t.tier];
    t.carry=Math.round(load*ready/t.members.length);t.raided=false;
    if(state.missionStats&&!t.side&&env.kind==='vein'&&t.mine===env.current)state.missionStats.resonance.add(t.mine);
    if(state.tacticalStats){const a=state.tacticalStats.sides[t.side];a.loads++;a.mined+=t.carry}
    t.cargoOrigin=t.mine;resetWork(t);t.face=cellKey(t);t.loadedAt=state.elapsed;t.haulStarted=false;
    audio('pickup',t);vfx('mine',t.x,t.y,t.side);
  }
  function repair(t,dt){
    const n=heal(t,dt*t.maxhp/8,true);
    if(t.hp>=t.maxhp-1e-8){
      for(const m of t.members)m.hp=m.maxhp;
      t.hp=t.maxhp;
      t.repairing=false;t.mode='to';t.move=0;resetWork(t);
      allocate(t.side,t.role);
    }
    return n;
  }
  function recordStrike(t,m,v){
    m.strike={at:state.elapsed,x:t.x,y:t.y,sx:t.x,sy:t.y,tx:v.x,ty:v.y,duration:t.rng===1?.31:.22,melee:t.rng===1};
  }
  function queue(t,v,raw,hits,extra={}){
    const hit={source:t,target:v,potential:raw,cue:t.rng===1?'slash':'rifle',corps:true,...extra};
    const armor=v.id?FieldAbilities.defenseOnHit(v):v.role==='guard'?.18:0;
    hit.damage=FieldAbilities.impact(t,v,raw*(1-armor),hit);
    hits.push(hit);
  }
  function canReach(t,v){
    return basicAttackInRange(t,v,t.rng)&&(t.role==='sniper'||lineOfSight(t,v,false,null,t,v));
  }
  function fire(t,target,m,hits,hull){
    recordStrike(t,m,target);
    const team=state.teams[t.side];
    const formation=team==='union'&&state.troops.some(v=>v!==t&&v.side===t.side&&v.hp>0&&attackDistance(t,v)<=1);
    const power=m.atk*(formation?1.1:1);
    if(hull){
      animateStrike(t,{...target},false,target);audio('rifle',t);
      damageCarrier(t,1-t.side,power);
      return;
    }
    queue(t,target,power,hits,{bypass:t.role==='sniper'&&!lineOfSight(t,target,false,null,t,target)});
    if(t.role==='fire'){
      const other=state.troops.find(v=>v!==target&&v.hp>0&&v.side!==t.side&&!baseImmune(v)&&
        attackDistance(v,target)<=1&&canReach(t,v));
      if(other)queue(t,other,power*.2,hits);
    }
  }
  function assist(t,m){
    let patient=null,loss=0;
    for(const a of state.troops){
      if(a.side!==t.side||a===t||a.hp<=0||a.repairing||!a.members||!canReach(t,a))continue;
      const n=missing(a);
      if(n>loss){patient=a;loss=n}
    }
    if(!patient)return false;
    const n=heal(patient,m.atk*(state.teams[t.side]==='astra'?1.35:1));
    if(!n)return false;
    recordStrike(t,m,patient);globalThis.CoriumVitals?.add(state,patient,n);
    FieldAbilities.cue('aid',patient,n,t);
    return true;
  }
  function hullAim(t,side){
    const site=dockedSite(state,side);
    if(t.role==='mining'||t.mine!==carrier()||!t.hp||site==null||side===t.side||inHomeBerth(t))return null;
    return hullCells[site].find(p=>basicAttackInRange(t,p,t.rng)&&
      (t.role==='sniper'||lineOfSight(t,p,false,null,t,null,true)));
  }
  function engage(t,hits){
    if(inHomeBerth(t)||t.mine==null)return false;
    let best=null,value=Infinity;
    for(const enemies of state.phase==='action'?[state.captains,state.troops]:[state.troops]){
      for(const v of enemies){
        if(v.side===t.side||!targetAlive(v)||baseImmune(v)||!canReach(t,v))continue;
        const assigned=t.duty==='intercept'&&t.focusKey===focusId(v);
        const score=rank(t,v)+attackDistance(t,v)*.24-(assigned?1.3:0);
        if(score<value){best=v;value=score}
      }
    }
    const aim=!best&&hullAim(t,1-t.side);
    let busy=!!(best||aim);
    const interval=t.cadence;
    // Stagger the first salvo and keep each surviving soldier's cadence
    // independent. Long marches do not build up an instant burst.
    if(!t.engaged){
      for(const m of t.members)m.nextAt=Math.max(m.nextAt,state.elapsed+m.index*.17);
    }
    for(const m of t.members){
      if(m.hp<=0||m.nextAt>state.elapsed+1e-8)continue;
      if(t.role==='support'&&assist(t,m))busy=true;
      else if(best||aim)fire(t,best||aim,m,hits,!!aim);
      else continue;
      m.nextAt=state.elapsed+interval;
    }
    t.engaged=busy;
    return busy;
  }
  // One commander's view per side. Read current public positions only: no
  // enemy orders, hidden route bits, random choices or real-time timers.
  const focusId=v=>v.id?'e'+v.deployment:'t'+v.serial;
  const postCell=k=>({x:k%fieldSize(),y:Math.floor(k/fieldSize())});
  const postField=p=>oreDistance('post'+cellKey(p),[p]);
  function forgetPost(t){
    delete t.post;delete t.duty;delete t.focusKey;
    t.engaged=false;t.scanAt=0;
  }
  function plan(){
    if(!state?.corps)return;
    state.nextFrontAt=state.elapsed+.75;
    state.frontPhase=state.phase;
    const scene=[...state.troops,...state.captains].filter(targetAlive);
    for(const side of [0,1])line(side,scene);
  }
  function line(side,scene){
    const friends=scene.filter(v=>v.side===side&&!v.repairing&&v.returnedRound!==state.round);
    const troops=friends.filter(v=>v.members&&v.role!=='mining');
    if(!troops.length)return;
    const enemies=scene.filter(v=>v.side!==side&&!baseImmune(v)&&(!v.id||state.phase==='action'));
    const allies=friends.filter(v=>(v.id||v.role==='mining')&&!inHomeBerth(v));
    const home=border(state.site[side]),away=border(state.site[1-side]);
    const own=oreDistance('dock'+state.site[side],home),foe=distances(side,carrier());
    const tasks=[],open=new Set(troops),count=troops.length;
    const add=(priority,duty,v=null)=>tasks.push({priority,duty,v,index:tasks.length});
    // Screen each separate danger before sending a second responder. A
    // single raider must never pull the whole formation off its line.
    for(const v of enemies){
      const miner=v.role==='mining',r=v.rng||1;
      const hull=!miner&&home.some(p=>attackDistance(v,p)<=r);
      const danger=!miner&&allies.some(a=>attackDistance(a,v)<=Math.max(2,r));
      const contact=troops.some(t=>attackDistance(t,v)<=t.rng);
      // A distant patrol gets one scout, not the entire line. Units in
      // immediate contact still fire independently of the strategic bid.
      const forward=own[cellKey(v)]<=foe[cellKey(v)]+1;
      add(hull?110:danger?100:contact?76:miner?48:forward?68:57,'intercept',v);
      if((hull||danger)&&count>=4)add(58,'intercept',v);
    }
    for(const a of allies)add(a.id?62:63,'escort',a);
    for(const a of friends)if(a.members&&missing(a)>0&&!inHomeBerth(a))add(86,'aid',a);
    // Keep pressure on an open flank even when no enemy has left the dock.
    for(let i=0;i<Math.max(1,Math.ceil(count/4));i++)add(i?31:50,'push');
    tasks.sort((a,b)=>b.priority-a.priority||a.index-b.index);

    const cells=[],occupied=new Set(scene.map(cellKey));
    const protectedCells=new Set([...state.mineFaces.flat(),...allies].map(cellKey));
    const hostile=new Set(enemies.map(cellKey));
    const reserved=new Set(),density=new Uint8Array(fieldSize()**2);
    for(let k=0;k<density.length;k++){
      const p=postCell(k);
      if(own[k]<1||foe[k]<0||!valid(p.x,p.y))continue;
      cells.push({...p,k});
    }
    const intercepts=[],covered=new Set();
    function assign(t,duty,v){
      const origin=cellKey(t),reach=postField(t),melee=t.rng===1;
      let best=null,cost=Infinity;
      for(const p of cells){
        const k=p.k;
        if(reach[k]<0)continue;
        // Use distinct cells and leave mine faces open whenever possible.
        let n=(reserved.has(k)?180:0)+(hostile.has(k)?90:0)+
          (protectedCells.has(k)?8:0)+(occupied.has(k)&&origin!==k?1.5:0)+
          (t.post===k?-1.8:0)+reach[k]*.42;
        const depth=own[k]-foe[k];
        if(duty==='front'){
          // A band across the actual traversable routes. Melee holds the
          // forward edge while ranged units cover it from one row back.
          n+=Math.abs(depth-(melee?1:-2))*1.8+density[k]*3.4;
        }else if(duty==='push'){
          const gun=melee?0:t.rng-1;
          n+=Math.abs(foe[k]-gun)*4+density[k]*1.3;
          if(foe[k]<=gun&&!hullCells[state.site[1-side]].some(q=>
            basicAttackInRange(p,q,t.rng)&&(t.role==='sniper'||lineOfSight(p,q,false,null,t,null,true))))n+=12;
        }else{
          const d=attackDistance(p,v),escort=duty==='escort';
          const range=escort?1:t.rng;
          n+=Math.abs(d-range)*3+density[k]*.9;
          if(!d)n+=22;
          if(!escort&&(!basicAttackInRange(p,v,range)||
            (t.role!=='sniper'&&!lineOfSight(p,v,false,null,t,v))))n+=20;
          if(escort)n+=(melee?-1:1)*depth*.55;
        }
        if(n<cost){best=p;cost=n}
      }
      if(!best)return;
      open.delete(t);
      reserved.add(best.k);
      for(const p of cells)if(attackDistance(best,p)<=1)density[p.k]++;
      t.post=best.k;t.duty=duty;t.focusKey=v?focusId(v):null;
      // Preserve the legacy numeric sector for the map and carrier checks.
      let sector=0;
      if(duty==='push')sector=carrier();
      else for(let i=1;i<carrier();i++)
        if(distances(side,i)[best.k]<distances(side,sector)[best.k])sector=i;
      t.mine=sector;
      if(v&&duty==='intercept'){
        intercepts.push(v);
        for(const a of allies)if(attackDistance(a,v)<=2)covered.add(a);
      }
    }
    const escortLimit=Math.max(1,Math.floor(count/3));
    let escorts=0,raids=0;
    const patrolLimit=Math.max(1,Math.floor(count/3));
    for(const {duty,v,priority} of tasks){
      if(!open.size)break;
      if(duty==='escort'&&(escorts>=escortLimit||covered.has(v)))continue;
      if(duty==='intercept'&&priority<60&&raids>=patrolLimit)continue;
      if(duty==='push'&&count>=3&&open.size===1)continue;
      if(duty==='intercept'){
        // Adjacent raiders are one skirmish, even if each is a viable mark.
        if(intercepts.filter(a=>!dist(a,v)).length>=(count>=4?2:1))continue;
        if(intercepts.filter(a=>attackDistance(a,v)<=1).length>=Math.ceil(count/2))continue;
      }
      const field=v?postField(v):foe;
      let best=null,cost=Infinity;
      for(const t of open){
        if(t===v||duty==='aid'&&t.role!=='support')continue;
        const d=field[cellKey(t)];
        if(d<0)continue;
        let n=Math.max(0,d-t.rng)*t.pace;
        if(t.duty===duty&&t.focusKey===(v?focusId(v):null))n-=3;
        if(duty==='escort'){
          if(t.role==='guard')n-=4;
          if(t.role==='rush')n+=4;
        }else if(duty==='push'){
          if(t.role==='rush')n-=5;
          if(t.role==='support'||t.role==='guard')n+=3;
        }else if(duty==='intercept'){
          if(t.role==='support'&&count>1)n+=3;
          if(priority>=100&&t.role==='guard')n-=2;
          if(priority<60&&t.role==='rush')n-=4;
          if(v.role==='mining'&&(t.role==='rush'||t.role==='sniper'))n-=3;
          if(canReach(t,v)&&!inHomeBerth(t))n-=4;
        }
        if(n<cost){best=t;cost=n}
      }
      if(!best)continue;
      if(duty==='escort'){
        if(best.role==='rush'&&count===1)continue;
        escorts++;
      }
      assign(best,duty,v);
      if(duty==='intercept'&&priority<60)raids++;
    }
    for(const t of [...open])assign(t,'front',null);
  }
  function step(t,dt,hits){
    if(!(t.hp>0)||t.returnedRound===state.round)return;
    if(t.repairing&&berthProtection(t)){
      deposit(t);t.mode='repair';repair(t,dt);return;
    }
    if(t.repairing)t.mode='return';
    const back=t.repairing||t.carry>0||t.mode==='back';
    if(!back&&t.role!=='mining'&&(state.frontPhase!==state.phase||!(state.nextFrontAt>state.elapsed)||t.post==null))plan();
    if(!back&&t.mine==null)return;
    if(!back&&t.mode==='mining'){dig(t,dt);return}
    const combat=t.role!=='mining'&&!back;
    if(combat){
      if((t.scanAt??0)<=state.elapsed){
        t.scanAt=state.elapsed+.095;
        const busy=engage(t,hits);
        t.mode=busy?'combat':'to';
      }
      if(t.mode==='combat'){
        // Leave a shared tile even while trading blows. Keep moving to
        // cover the assigned ally instead of being pinned by a decoy.
        const outOfPlace=t.post!=null&&t.post!==cellKey(t);
        const stacked=outOfPlace&&state.troops.some(a=>a.side===t.side&&a.hp>0&&
          !dist(a,t)&&a!==t&&(a.role==='mining'||a.serial<t.serial||a.post===cellKey(t)));
        const relief=outOfPlace&&(t.duty==='escort'||t.duty==='aid'||t.duty==='intercept')&&
          attackDistance(t,postCell(t.post))>2;
        if(!stacked&&!relief){t.move=0;return}
      }
    }
    if(SeasonActives.current(t,'bind'))return;
    t.move+=dt;
    if(t.move+1e-8<speed(t))return;
    t.move=Math.max(0,t.move-speed(t));
    if(back){
      const site=state.site[t.side],berths=border(site);
      if(inHomeBerth(t)){
        if(dockedSite(state,t.side)!=null){deposit(t);resetWork(t)}
      }else move(t,berths,oreDistance('dock'+site,berths));
      return;
    }
    if(combat){
      if(t.post!=null){
        const p=postCell(t.post);
        move(t,[p],postField(p));
      }
      return;
    }
    const access=mineDestination(t);
    if(!access)return;
    t.face=cellKey(access);
    if(!dist(t,access)){
      if(miningCellAt(t)&&!miningBlocked(t,t)&&!rivalAtFace(t,t))t.mode='mining';
    }else move(t,[access],oreDistance('face'+t.face,[access]));
  }
  function carrierHit(u,side){
    if(!state.corps||state.carrierHP[side]<=0||u.side===side)return;
    const orders=state.carrierReply??=[null,null];
    if(orders[side])return;
    orders[side]={at:state.elapsed+.23,site:state.site[side],
      deployment:u.id?u.deployment:null,serial:u.id?null:u.serial};
  }
  function retaliation(hits){
    if(!state.carrierReply)return;
    for(const side of [0,1]){
      const reply=state.carrierReply[side];if(!reply||reply.at>state.elapsed)continue;
      state.carrierReply[side]=null;
      if(dockedSite(state,side)!==reply.site||state.carrierHP[side]<=0)continue;
      const target=reply.deployment!=null?state.captains.find(u=>u.live&&u.deployment===reply.deployment):
        state.troops.find(t=>t.side!==side&&t.serial===reply.serial&&t.hp>0);
      if(!target||baseImmune(target)||target.side===side)continue;
      const origin=hullCells[reply.site].slice().sort((a,b)=>dist(a,target)-dist(b,target))[0];
      if(attackDistance(origin,target)>3)continue;
      const gun={...origin,side,serial:-1,variant:0,lane:0,role:'carrier',rng:3,hp:state.carrierHP[side],attack_type:'사격'};
      queue(gun,target,6,hits,{counter:true});
    }
  }
  function ai(side){
    if(!state.corps||state.matchMode==='friend'||state.ready[side])return;
    const round=state.round,enemy=1-side,step=mineDistancesFromDock(side);
    const openings=step.map((n,i)=>({i,n,risk:0,friendly:0,miners:0}));
    for(const unit of [...state.troops,...state.captains]){
      if(!targetAlive(unit)||baseImmune(unit))continue;
      for(const lane of openings){
        if(!state.mineFaces[lane.i].some(p=>attackDistance(p,unit)<=2))continue;
        if(unit.side===side)lane.friendly++;
        else{lane.risk+=unit.id?3:1;if(unit.role==='mining')lane.miners++}
      }
    }
    const value=l=>l.n+(l.i===0?-1:0)+Math.max(0,l.risk-l.friendly)*2-
      (state.environment.kind==='vein'&&state.environment.current===l.i?2:0);
    const lanes=openings.filter(l=>Number.isFinite(l.n)).sort((a,b)=>value(a)-value(b)||a.i-b.i);
    if(!lanes.length)return;
    for(const r of roles)apply(side,r,'recall');
    const bank=state.corium[side]>=CFG.goal*.74;
    let miners=info(side,'mining');
    // Pay from the same account and observe the same cap as the player.
    // Losing the last crew never triggers a free replacement.
    if(!miners.count)apply(side,'mining','buy');
    else if(!bank&&miners.count<Math.min(6,2+Math.floor(round/3))){
      if(miners.cap===miners.count&&state.corium[side]>=miners.capCost+miners.cost)apply(side,'mining','cap');
      apply(side,'mining','buy');
    }
    miners=info(side,'mining');
    const home=lanes.slice(0,Math.max(1,Math.ceil(miners.count/2))).map(x=>x.i);
    const record=state.corps[side].mining,next=record.targets.map((_,i)=>home.includes(i));
    if(next.some((v,i)=>v!==record.targets[i])){
      record.targets=next;allocate(side,'mining');
    }
    if(bank||!miners.count)return;
    const team=state.teams[side],favored={union:'guard',astra:'support',black_comet:'rush',monarch:'rush'}[team];
    const choices=[...new Set([favored,'fire','guard','rush','sniper','support','control'])];
    const limit=Math.min(11,1+Math.floor(round*.75));
    const troops=activeTroops(side).length-miners.count;
    if(troops<limit){
      const candidate=choices.map(r=>info(side,r)).sort((a,b)=>a.count-b.count)[0];
      if(candidate.count===candidate.cap&&state.corium[side]>=candidate.capCost+candidate.cost)
        apply(side,candidate.role,'cap');
      apply(side,candidate.role,'buy');
    }
    if(round>5&&state.corium[side]>280&&round%2===0){
      const r=['mining',...choices].map(r=>info(side,r)).filter(a=>a.count&&a.tier<3).sort((a,b)=>a.tier-b.tier)[0];
      if(r)apply(side,r.role,'tier');
    }
  }
  return Object.freeze({roles,labels,init,info,order,apply,allocate,plan,step,rank,heal,hurt,missing,perish,fallen,replenish,ai,
    hullAim,carrierHit,retaliation});
})();
