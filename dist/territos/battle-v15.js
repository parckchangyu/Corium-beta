const $=id=>document.getElementById(id); const c=$('stage'); let ctx=c.getContext('2d'); const FACTIONS={union:{n:'연합국',color:'#59cce9',obj:'군번줄',kind:'tag'},black_comet:{n:'블랙코멧',color:'#e97e70',obj:'해적주화',kind:'coin'},astra:{n:'아스트라',color:'#a4e69d',obj:'나뭇잎',kind:'leaf'}};
const BATTLE_STEP=.05;
const CFG={command:30,action:15,goal:5000,counterRate:.30}; let saved={};try{saved={}}catch{}let prefFaction=saved.faction||'union',deck=Array.isArray(saved.deck)?saved.deck:UNITS.filter(u=>u.faction==='union').slice(0,8).map(u=>u.id),stage=saved.stage||1,unlocked=saved.unlocked||1,sound=saved.sound??true;const unitById=id=>UNITS.find(u=>u.id===id); let save=()=>{};
const rand=(x)=>{let n=Math.sin(x*113.7+stage*17.6)*43758.545;return n-Math.floor(n)};function blocked(x,y){return state.obstacles.some(p=>p[0]===x&&p[1]===y)||state.mines.some(p=>p[0]===x&&p[1]===y)};const valid=(x,y)=>x>=0&&x<8&&y>=0&&y<8&&!blocked(x,y);const dist=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);const border=(site)=>{let out=[];for(let i=2;i<=5;i++){if(site===0)out.push({x:i,y:7});if(site===1)out.push({x:7,y:i});if(site===2)out.push({x:i,y:0});if(site===3)out.push({x:0,y:i})}return out};let W=0,H=0,DPR=1,scale=1,cam=defaultBattleCamera(),pointer={active:false,from:null,moved:false},state,selection=null,selectedTag=null,popup='',drawer=false,mute= !sound,last=performance.now(),particles=[],shots=[],fx=[],floaters=[],menu='stages';
function toast(s){$('toast').textContent=s;$('toast').classList.add('show');setTimeout(()=>$('toast').classList.remove('show'),1600)}function audio(kind,pan=0){if(!mute)FieldSound.play(kind,pan)}
function rejectAction(message){uiSound('error');toast(message)}
function statsFor(id){let u=unitById(id);return {...u}}function makeCaptain(id,side,x,y){let u=statsFor(id);return {...u,side,x,y,curhp:u.hp,order:null,guard:null,counterReady:new WeakMap(),live:true,anim:0,displayhp:u.hp,dodge:0,actionTick:0,cool:0}}function start(scenario = {}){if(deck.length!==8||deck.some(id=>unitById(id)?.faction!==prefFaction)){toast('동일 세력 8기를 편성해야 시작할 수 있습니다');return}frameRemainder=0;lastSlots='';particles=[];shots=[]; $('pauseBtn').textContent='Ⅱ'; let settings=makeStage(stage);state={engineVersion:globalThis.CORIUM_RELEASE?.engineVersion || '0.32',balanceVersion:globalThis.CORIUM_RELEASE?.balanceVersion || 'shipped',round:1,phase:'command',left:30,corium:scenario.openingFunds?.slice() || [300,300],captains:[],troops:[],mineWork:[],mines:settings.mines,obstacles:settings.obstacles,site:scenario.sites?.slice() || [0,2],spawns:[0,0],hand:[],library:deck.slice(),enemyLibrary:scenario.enemyDeck?.slice() || UNITS.filter(u=>u.faction===['union','black_comet','astra'][(stage+1)%3]).slice(0,8).map(u=>u.id),used:[],enemyHand:[],upgrades:[[0,0,0],[0,0,0]],mineSelection:[[true,true,true],[true,true,true]],ready:[false,false],carrierOrder:[null,null],time:0,elapsed:0,fallen:[],economy:JSON.parse(JSON.stringify(scenario.economy||globalThis.CORIUM_RELEASE?.economy||defaultTrooperEconomy())),winner:null,events:[],killCount:0};shuffle(state.library,scenario.deckRandom?.[0]);shuffle(state.enemyLibrary,scenario.deckRandom?.[1]);
  if(stage===1){
    for(const [side,pile] of [state.library,state.enemyLibrary].entries()){
      const affordable=id=>unitById(id).cost<=state.corium[side];
      if(pile.slice(0,2).some(affordable))continue;
      const next=pile.findIndex(affordable);
      if(next>=2)[pile[1],pile[next]]=[pile[next],pile[1]];
    }
  }
  for(let n=0;n<2;n++){draw(0);draw(1)}if(stage===10){
    const boss=makeCaptain('A01',1,4,3);
    boss.hp=Math.round(boss.hp*1.65);boss.curhp=boss.hp;boss.displayhp=boss.hp;boss.boss=true;
    boss.guard=true;state.captains.push(boss);
    state.enemyLibrary=state.enemyLibrary.filter(id=>id!==boss.id);
    if(state.enemyHand.includes(boss.id)){state.enemyHand=state.enemyHand.filter(id=>id!==boss.id);draw(1)}
  }
  for(let side=0;side<2;side++){for(let i=0;i<3;i++)spawnTrooper(side,i===0)}$('main').classList.add('hide');selection=null;drawer=false;hidePanels();cam=defaultBattleCamera();$('readyBtn').disabled=false;audio('deploy');updateHUD();}
function makeStage(n){return seasonMap(n)}
function shuffle(a,random=Math.random){for(let i=a.length-1;i>0;i--){let j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}}function draw(side){let hand=side===0?state.hand:state.enemyHand,lib=side===0?state.library:state.enemyLibrary;if(hand.length<3&&lib.length)hand.push(lib.shift())};
function activeTroops(side){return state.troops.filter(t=>t.side===side&&t.hp>0)}
function troopCapacity(side){return state.economy.capacity[state.upgrades[side][2]]}
function spawnTrooper(side,foreman=false){
  const living=activeTroops(side);
  if(living.length>=troopCapacity(side))return false;
  const berths=border(state.site[side]).filter(p=>valid(p.x,p.y));
  if(!berths.length)return false;
  const serial=state.spawns[side]++,tile=berths[serial%berths.length];
  const lanes=new Set(living.map(t=>t.lane));
  let lane=0;while(lanes.has(lane))lane++;
  const maxhp=110+state.upgrades[side][0]*12;
  state.troops.push({side,foreman,...tile,ix:tile.x,iy:tile.y,lane,variant:(serial+1)%7,hp:maxhp,maxhp,
    carry:0,progress:0,mode:'to',mine:serial%3,move:0,hit:0});
  return true;
}
function produceTrooper(side){
  if(!canManageField()||state.corium[side]<state.economy.recruitCost||!spawnTrooper(side))return false;
  state.corium[side]-=state.economy.recruitCost;
  return true;
}
function cssPortrait(id){return PortraitArt.style(id)}
function hidePanels(){if(selection)selection.mode=null;selection=null;drawer=false;$('drawer').classList.remove('open');$('modal').classList.remove('open');popup='';selectedTag=null}function showDrawer(){if(!canManageField())return;hidePanels();drawer=true;selection=null;uiSound('open');$('drawer').classList.add('open');renderDrawer()}
let lastSlots='';
function canManageField(){
  return !!state && !state.pause && (state.phase==='command'||state.phase==='action');
}
function enqueue(side,id,t){
  if(!canManageField())return false;
  const hand=side===0?state.hand:state.enemyHand;
  if(!hand.includes(id))return false;
  const waiting=state.events.filter(e=>e.type==='deploy');
  if(state.captains.filter(c=>c.live&&c.side===side).length+waiting.filter(e=>e.side===side).length>=3)return false;
  const u=unitById(id);
  if(state.corium[side]<u.cost||!border(state.site[side]).some(p=>p.x===t.x&&p.y===t.y))return false;
  if(state.captains.some(c=>c.live&&c.x===t.x&&c.y===t.y)||waiting.some(e=>e.x===t.x&&e.y===t.y))return false;
  state.corium[side]-=u.cost;
  hand.splice(hand.indexOf(id),1);
  state.events.push({type:'deploy',side,id,x:t.x,y:t.y,cost:u.cost});
  if(side===0){hidePanels();uiSound('confirm');toast(u.name+' · 다음 액션 시작 시 출격');updateHUD()}
  return true;
}
function cancelDeployment(side,event){
  if(!canManageField()||event?.type!=='deploy'||event.side!==side||!state.events.includes(event))return false;
  state.events.splice(state.events.indexOf(event),1);
  state.corium[side]+=event.cost;
  const hand=side===0?state.hand:state.enemyHand, library=side===0?state.library:state.enemyLibrary;
  if(hand.length>=3)library.unshift(hand.pop());
  hand.push(event.id);
  return true;
}
function shuffleFieldHand(){
  if(!canManageField()||!state.hand.length)return false;
  if(state.corium[0]<50){rejectAction('코리움 부족');return false}
  const n=state.hand.length;state.corium[0]-=50;
  state.library.push(...state.hand);state.hand=[];shuffle(state.library);
  for(let i=0;i<n;i++)draw(0);
  uiSound('confirm');updateHUD();return true;
}
function troopUpgradePrice(side,index){
  const level=state.upgrades[side][index];
  if(index===2)return state.economy.expansionCost[level]??null;
  if((index!==0&&index!==1)||level>=10)return null;
  return Math.round(100*1.35**level/10)*10;
}
function applyTrooperUpgrade(side,index){
  const cost=troopUpgradePrice(side,index);
  if(!canManageField()||cost==null||state.corium[side]<cost)return false;
  state.corium[side]-=cost;state.upgrades[side][index]++;
  if(index===0)for(const troop of state.troops){
    if(troop.side===side&&troop.hp>0){troop.maxhp+=12;troop.hp+=12}
  }
  return true;
}
// The campaign always calls the commander for side 1. Mirrored lab matches use the same planner for both seats.
function AIplan(side=1) {
  if(state.ready[side])return;
  const alive=state.captains.filter(c=>c.live&&c.side===side);
  const hand=()=>side===0?state.hand:state.enemyHand;
  const pending=()=>state.events.filter(e=>e.type==='deploy'&&e.side===side).length;
  const crew=activeTroops(side).length,recruit=state.economy.recruitCost;
  if(crew<2)produceTrooper(side);
  while(alive.length+pending()<Math.min(3,1+Math.floor(stage/3))&&hand().length){
    const id=hand().find(key=>unitById(key).cost<=state.corium[side]);
    const spot=border(state.site[side]).find(p=>!state.events.some(e=>e.type==='deploy'&&e.x===p.x&&e.y===p.y)&&!state.captains.some(c=>c.live&&c.x===p.x&&c.y===p.y));
    if(!id||!spot||!enqueue(side,id,spot))break;
  }
  for(const cp of alive){
    const opponents=state.captains.filter(c=>c.live&&c.side!==side);
    if(opponents.length){
      const target=opponents.sort((a,b)=>dist(cp,a)-dist(cp,b))[0];
      cp.order={kind:'attack',target,move:null};
    }else{
      const mine=state.mines[Math.floor(Math.random()*3)],goal={x:mine[0],y:mine[1]};
      const options=neighbors(cp.x,cp.y).filter(p=>valid(p.x,p.y)&&!state.captains.some(c=>c.live&&c.x===p.x&&c.y===p.y));
      options.sort((a,b)=>dist(a,goal)-dist(b,goal));
      if(options[0])cp.order={kind:'move',to:options[0]};
    }
  }
  const escorts=alive.length+pending(),count=activeTroops(side).length;
  const reserve=escorts?recruit:Math.max(recruit,Math.min(...hand().map(id=>unitById(id).cost),300));
  const budget=()=>state.corium[side]-reserve;
  if(count>=troopCapacity(side)&&budget()>=(troopUpgradePrice(side,2)??Infinity)+recruit){
    applyTrooperUpgrade(side,2);
  }
  if(count<troopCapacity(side)&&budget()>=recruit)produceTrooper(side);
  if(escorts&&count>=3){
    const threatened=state.captains.some(c=>c.live&&c.side!==side&&activeTroops(side).some(t=>dist(c,t)<=2));
    const index=threatened||state.upgrades[side][1]>state.upgrades[side][0]?0:1;
    const price=troopUpgradePrice(side,index);
    if(price!=null&&budget()>=price+recruit&&state.upgrades[side][index]<1+Math.floor(stage/2))applyTrooperUpgrade(side,index);
  }
  state.ready[side]=true;
}
function phaseAction(){
  state.phase='action';state.left=15;state.ready=[false,false];
  for(const e of state.events){
    if(e.type==='deploy'){
      state.captains.push(makeCaptain(e.id,e.side,e.x,e.y));vfx('deploy',e.x,e.y,e.side);
    }else if(e.type==='carrier')state.site[e.side]=e.site;
  }
  state.events=[];
  for(const cp of state.captains){
    if(!cp.live||!cp.order)continue;
    const guarding=cp.order.kind==='guard';
    if(!guarding)cp.guardSeen=null;
    cp.guard=guarding;
  }
  const paths=new Map();
  const watched=state.captains.some(c=>c.live&&c.guard);
  for(const cp of state.captains){
    if(!cp.live)continue;
    if(cp.order?.kind==='withdraw'){
      state[cp.side===0?'hand':'enemyHand'].push(cp.id);cp.live=false;vfx('withdraw',cp.x,cp.y,cp.side);audio('withdraw');
    }
    const to=cp.order?.kind==='move'&&cp.order.to;
    if(to&&valid(to.x,to.y)&&dist(cp,to)<=cp.mov&&!state.captains.some(o=>o!==cp&&o.live&&o.x===to.x&&o.y===to.y)){
      if(watched){
        let at=cp;
        const crossed=[];
        for(let i=0;i<cp.mov;i++){
          at=shortest(at,to);
          if(!at||dist(at,to)===0)break;
          crossed.push(at);
        }
        if(at&&dist(at,to)===0)paths.set(cp,crossed);
      }
      cp.stepAt=state.elapsed;cp.sx=cp.x;cp.sy=cp.y;cp.x=to.x;cp.y=to.y;cp.anim=0;cp.moving=true;
    }
    cp.actionTick=0;cp.cool=0;
  }
  guardEntries(paths);
  state.time=0;hidePanels();audio('deploy');updateHUD();
}
function commandStart(){state.round++;state.phase='command';state.left=30;state.ready=[false,false];state.carrierOrder=[null,null];draw(0);draw(1);for(let cp of state.captains){cp.order=null;cp.moving=false}hidePanels();toast(`ROUND ${state.round} · 커맨드`);updateHUD()}
function end(){state.winner=state.corium[0]>=CFG.goal?0:1;state.phase='ended';if(state.winner===0&&stage===unlocked&&unlocked<10){unlocked=stage+1;save()}hidePanels();$('main').classList.remove('hide');menu='result';renderMenu();audio('win')}
function neighbors(x,y){return [{x:x+1,y},{x:x-1,y},{x,y:y+1},{x,y:y-1}]};function shortest(from,to){if(from.x===to.x&&from.y===to.y)return null;let q=[from],visited=new Set([`${from.x},${from.y}`]),parents={};for(let i=0;i<q.length;i++){let v=q[i];for(let n of neighbors(v.x,v.y)){let k=`${n.x},${n.y}`;if(!valid(n.x,n.y)||visited.has(k))continue;visited.add(k);parents[k]=v;if(n.x===to.x&&n.y===to.y){let step=n;while(parents[`${step.x},${step.y}`]&&!(parents[`${step.x},${step.y}`].x===from.x&&parents[`${step.x},${step.y}`].y===from.y))step=parents[`${step.x},${step.y}`];return step}q.push(n)}}return null}
// Mines and terrain are fixed for a match. A reverse distance field routes every
// miner to the nearest reachable loading face or berth, independent of friendly traffic.
const orePaths=new WeakMap();
function oreDistance(key,goals){
  let fields=orePaths.get(state);if(!fields){fields=new Map();orePaths.set(state,fields)}
  if(fields.has(key))return fields.get(key);
  const d=new Int16Array(64).fill(-1),queue=[];
  for(const p of goals)if(valid(p.x,p.y)){d[p.y*8+p.x]=0;queue.push(p)}
  for(let i=0;i<queue.length;i++){
    const p=queue[i],distance=d[p.y*8+p.x]+1;
    for(const n of neighbors(p.x,p.y)){
      const k=n.y*8+n.x;
      if(valid(n.x,n.y)&&d[k]===-1){d[k]=distance;queue.push(n)}
    }
  }
  fields.set(key,d);return d;
}
function canHoldTrooperContact(t){
  // A foreman at the survival floor yields the lane so opponents can finish their routes.
  return t.hp>(t.foreman?1:0);
}
function damageTrooper(t,amount){
  if(t.hp>0)t.hp=Math.max(t.foreman?1:0,t.hp-amount);
}
function troopStep(t,dt,eliteHits){
  if(t.hp<=0)return;
  t.workRate=0;
  const docks=border(state.site[t.side]),routes=state.mineSelection[t.side];
  if(t.mode!=='back'&&!routes[t.mine%3]){
    const open=routes.map((on,i)=>on?i:-1).filter(i=>i>=0);
    if(!open.length)return;
    t.mine=open[t.variant%open.length];t.mode='to';t.progress=0;
  }
  const mine=state.mines[t.mine],pan=(t.x-3.5)/6;
  if(t.mode==='mining'){
    const attacker=state.troops.find(e=>e.side!==t.side&&canHoldTrooperContact(e)&&dist(e,t)===1);
    if(attacker){troopAttack(t,attacker);return}
    const old=t.progress;
    t.workRate=(1+state.upgrades[t.side][1]*.12)*(stage>=7&&stage<=9&&t.mine===(state.round-1)%3?1.4:1);
    t.progress+=dt*t.workRate;
    const contact=CombatArt.miningContactPhase;
    if(Math.floor(CombatArt.miningCycles(t.progress,t.variant)-contact)>Math.floor(CombatArt.miningCycles(old,t.variant)-contact)){
      t.chippedAt=state.elapsed;
      audio('mineHit',pan);
    }
    if(t.progress>=5){
      t.carry=stage>=4&&stage<=6?15:10;t.progress=0;t.mode='back';t.loadedAt=state.elapsed;
      t.haulStarted=false;audio('pickup',pan);vfx('mine',t.x,t.y,t.side);
    }
    return;
  }
  t.move+=dt;
  const speed=stage>=4&&stage<=6&&t.carry>0 ? .90 : .72;
  if(t.move<speed)return;
  t.move-=speed;
  const returning=t.mode==='back';
  const distances=returning?oreDistance('dock'+state.site[t.side],docks):oreDistance('mine'+t.mine,neighbors(...mine));
  const current=distances[t.y*8+t.x];
  if(current===0){
    if(returning){
      if(t.carry>0){
        state.corium[t.side]+=t.carry;t.unloadedAt=state.elapsed;
        if(t.hp<t.maxhp)t.healedAt=state.elapsed;
        t.hp=t.maxhp;audio('deposit',pan);vfx('cash',t.x,t.y,t.side);
      }
      t.carry=0;t.mode='to';t.progress=0;
    }else t.mode='mining';
    return;
  }
  if(current<1)return;
  const next=neighbors(t.x,t.y).find(p=>p.x>=0&&p.x<8&&p.y>=0&&p.y<8&&distances[p.y*8+p.x]===current-1);
  if(!next)return;
  const opponent=state.troops.find(e=>e.side!==t.side&&canHoldTrooperContact(e)&&e.x===next.x&&e.y===next.y);
  if(opponent){troopAttack(t,opponent);return}
  const holder=state.captains.find(e=>e.side!==t.side&&e.live&&e.x===next.x&&e.y===next.y);
  if(holder){
    if(!eliteHits.has(holder))eliteHits.set(holder,[]);
    eliteHits.get(holder).push(t);return;
  }
  if(t.carry>0&&!t.haulStarted){t.haulStarted=true;audio('haul',pan)}
  t.stepDuration=speed;t.stepAt=state.elapsed;t.ix=t.x;t.iy=t.y;t.x=next.x;t.y=next.y;t.hit=.12;
}
function factionOf(unit) {
  return unit.faction || (unit.side ? ['union','black_comet','astra'][(stage+1)%3] : prefFaction);
}
function animateStrike(source,target,counter=false) {
  const now=state.elapsed, kind=source.attack_type || '사격';
  if(!source.id && now-source.strike?.at<.09)return;
  const duration=kind==='근접' ? .31 : source.id ? .26 : .19;
  const a=CombatArt.position(source,now),b=CombatArt.position(target,now);
  source.strike={at:now,tx:b.x,ty:b.y,duration,melee:kind==='근접'};
  target.impact={at:now,sx:a.x,sy:a.y};
  if(shots.length>=96)shots.shift();
  shots.push({x:a.x,y:a.y,tx:b.x,ty:b.y,side:source.side,faction:factionOf(source),
    lane:source.id?null:(source.lane??source.variant),targetLane:target.id?null:(target.lane??target.variant),
    life:duration,duration,kind,counter});
  vfx('hit',b.x,b.y,source.side);
}
function leaveBody(unit,source) {
  if(unit.fell)return;
  unit.fell=true;
  const pos=CombatArt.position(unit,state.elapsed),from=CombatArt.position(source,state.elapsed);
  state.fallen.push({x:pos.x,y:pos.y,sx:from.x,sy:from.y,at:state.elapsed,
    duration:unit.id?4.2:3.2,hold:unit.id?2.05:1.4,id:unit.id,side:unit.side,
    role:unit.role,attack_type:unit.attack_type,faction:factionOf(unit),boss:unit.boss,
    variant:unit.variant,lane:unit.id?null:(unit.lane??unit.variant)});
  vfx('death',pos.x,pos.y,unit.side);
  audio('fall',(pos.x-3.5)/6);
}
function troopAttack(t,enemy){
  const dmg=(18+state.upgrades[t.side][0]*2)*(1-Math.min(.65,state.upgrades[enemy.side][0]*.02));
  damageTrooper(enemy,dmg);
  animateStrike(t,enemy);
  audio('rifle',(t.x-3.5)/6);
  if(enemy.hp===0){
    if(t.carry===0&&enemy.carry>0&&t.side!==enemy.side){state.corium[t.side]+=enemy.carry;vfx('cash',enemy.x,enemy.y,t.side)}
    leaveBody(enemy,t);
  }
}
function strikeTrooper(elite, trooper, power, counter = false) {
  const armor = Math.min(.6, state.upgrades[trooper.side][0] * .02);
  damageTrooper(trooper,power*(1-armor));
  animateStrike(elite,trooper,counter);
  if(trooper.hp===0)leaveBody(trooper,elite);
  if (trooper.hp === 0 && trooper.carry > 0) {
    state.corium[elite.side] += trooper.carry;
    trooper.carry = 0;
    vfx('cash', trooper.x, trooper.y, elite.side);
  }
  audio(elite.attack_type === '근접' ? 'slash' : 'shot',(elite.x-3.5)/6);
}
function resolveTrooperHits(eliteHits) {
  for (const [elite, attackers] of eliteHits) {
    // Take both sides of the exchange from the same tick, including lethal hits.
    const living = attackers.filter(trooper => trooper.hp > 0);
    if (!living.length) continue;
    for (const trooper of living) {
      animateStrike(trooper,elite);
      if (dist(elite,trooper) > elite.rng || state.elapsed < (elite.counterReady.get(trooper) ?? 0)) continue;
      elite.counterReady.set(trooper, state.elapsed + 100 / elite.spd);
      elite.counterUntil = state.elapsed + .50;
      elite.counterTarget = {x:trooper.x, y:trooper.y};
      strikeTrooper(elite, trooper, elite.atk * CFG.counterRate, true);
    }
    elite.curhp = Math.max(0, elite.curhp - 16 * living.length * (1 - elite.defense));
    elite.displayhp = elite.curhp;
    elite.dodge = .18;
    if (elite.curhp === 0) {
      elite.live = false;
      leaveBody(elite,living[0]);
    }
    audio('hit');
  }
}
let effectSeed=8542;
function effectRandom(){
  effectSeed=(Math.imul(effectSeed,1664525)+1013904223)>>>0;
  return effectSeed/4294967296;
}
const particlePalette={
  hit:['#fff4c7','#ffc16a','#ed7844'],death:['#62544c','#96867a','#c0ac8c'],
  mine:['#fbd6ff','#d797fa','#bc69cf'],cash:['#e9b5ff','#fff1cf'],withdraw:['#cce5e8','#8fafc3']
};
function vfx(type,x,y,side=0){
  const tones=particlePalette[type]||(side?['#ffac7e','#ffe9ac']:['#84e5db','#e6fbdb']);
  const count=type==='deploy'?20:type==='death'?11:type==='hit'?5:8;
  if(particles.length+count>240)particles.splice(0,particles.length+count-240);
  for(let i=0;i<count;i++){
    const angle=effectRandom()*Math.PI*2,speed=7+effectRandom()*(type==='deploy'?27:19);
    const max=(type==='hit'?.16:.34)+effectRandom()*.29;
    particles.push({type,x,y,life:max,max,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed*.48,
      lift:8+effectRandom()*25,height:type==='hit'?16:2,size:1+effectRandom()*(type==='death'?3:1.8),
      color:tones[i%tones.length],ring:i===0});
  }
}
function battleTick(dt){
  state.time+=dt;
  for(const cp of state.captains){
    if(!cp.live)continue;
    cp.anim+=dt;cp.cool+=dt;
    const target=cp.order?.target;
    if(cp.order?.kind==='attack'&&target?.live&&dist(cp,target)<=cp.rng&&cp.cool>=.42){
      cp.cool=0;
      const damage=cp.atk*(1-target.defense)/Math.max(1,Math.floor(15/.42));
      target.curhp=Math.max(0,target.curhp-damage);target.displayhp=target.curhp;target.dodge=.12;
      animateStrike(cp,target);
      if(target.curhp===0){target.live=false;leaveBody(target,cp)}
      audio(cp.attack_type==='근접'?'slash':'shot',(cp.x-3.5)/5);
    }
  }
}
// Each enemy can trigger one interception per entry into the four cardinal cells.
function guardEntries(paths){
  for(const cp of state.captains){
    if(!cp.live||!cp.guard)continue;
    const last=cp.guardSeen||new Set(),inside=new Set();
    for(const group of [state.troops,state.captains])for(const foe of group){
      const elite=!!foe.id;
      if(foe.side===cp.side||(elite?!foe.live:foe.hp<=0))continue;
      const adjacent=dist(cp,foe)===1;
      if(adjacent)inside.add(foe);
      if(last.has(foe)||(!adjacent&&!paths?.get(foe)?.some(tile=>dist(cp,tile)===1)))continue;
      if(elite){
        foe.curhp=Math.max(0,foe.curhp-cp.atk*(1-foe.defense));foe.displayhp=foe.curhp;foe.dodge=.18;
        animateStrike(cp,foe);
        if(!foe.curhp){foe.live=false;leaveBody(foe,cp)}
        audio(cp.attack_type==='근접'?'slash':'shot',(cp.x-3.5)/6);
      }else strikeTrooper(cp,foe,cp.atk);
    }
    cp.guardSeen=inside;
  }
}
function tick(dt){if(!state||state.winner!==null||state.pause)return;dt=Math.min(dt,BATTLE_STEP);state.elapsed+=dt;state.left-=dt;state.fallen=state.fallen.filter(body=>state.elapsed-body.at<body.duration);
  for (const elite of state.captains) elite.dodge = Math.max(0, elite.dodge - dt);
  const eliteHits = new Map();
  for (const trooper of state.troops) troopStep(trooper, dt, eliteHits);
  guardEntries();
  resolveTrooperHits(eliteHits);
  state.troops=state.troops.filter(t=>t.hp>0);if(state.phase==='command'){if(state.left<26&&!state.ready[1])AIplan();if((state.ready[0]&&state.ready[1])||state.left<=0)phaseAction()}else if(state.phase==='action'){battleTick(dt);if(state.left<=0)commandStart()}for(let p of particles)p.life-=dt;particles=particles.filter(p=>p.life>0);for(let sh of shots)sh.life-=dt;shots=shots.filter(sh=>sh.life>0);if(state.corium.some(v=>v>=CFG.goal)){end();return}if(state.round>100){end();return}updateHUD()}
function resize() {
  const width = c.clientWidth, height = c.clientHeight;
  if (!width || !height) return false;
  if (!ctx) ctx = c.getContext('2d');
  if (!ctx || ctx.isContextLost?.()) return false;
  const ratio = Math.min(1.75, devicePixelRatio || 1);
  if (width !== W || height !== H || ratio !== DPR) {
    W = width; H = height; DPR = ratio;
    c.width = Math.round(W * DPR);
    c.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  return true;
}
c.addEventListener('contextrestored', () => { W = 0; resize(); });
// A null zoom tracks the default framing when the mobile viewport changes size.
function defaultBattleCamera() { return {zoom:null, dx:0, dy:0}; }
function currentZoom() { return Math.max(TerritosWorld.camera(W,H).defaultZoom,cam.zoom??0); }
function clampPan() {
  const margin = currentZoom() - 1;
  const x = W * .42 * margin, y = H * .50 * margin;
  cam.dx = Math.max(-x, Math.min(x, cam.dx));
  cam.dy = Math.max(-y, Math.min(y, cam.dy));
}
function setZoom(value) {
  if(value<=currentZoom())return;
  cam.zoom = Math.min(2.25,value);
  clampPan();
}
function viewEnv(){return TerritosWorld.envFor(W,H,state,stage,false,cam)}
function worldPoint(x,y){return viewEnv().point(x,y)}
function localPoint(x,y){
  const view=viewEnv(), origin=view.point(0,0), ex=view.point(1,0),ey=view.point(0,1);
  const ax=ex.x-origin.x,ay=ex.y-origin.y,bx=ey.x-origin.x,by=ey.y-origin.y,det=ax*by-ay*bx;
  const dx=x-origin.x,dy=y-origin.y;
  return {x:Math.round((dx*by-dy*bx)/det),y:Math.round((ax*dy-ay*dx)/det)};
}
function onCarrierHull(x,y) {
  const e=viewEnv(),p=TerritosWorld.pose(e,0),dx=(x-p.x)/e.scale,dy=(y-p.y)/e.scale+14;
  return Math.abs(dx)<96 && Math.abs(dy-p.axis*dx*23/42)<25;
}
let lastScenePaint=0,frameRemainder=0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.max(0, (now - last) / 1000);
  last = now;
  if (document.hidden || LandscapeGate.blocked()) { frameRemainder=0; return; }
  const showcase = !state || !$('main').classList.contains('hide');
  if (showcase && menu !== 'stages') { frameRemainder=0; return; }
  // A rotation can reveal the canvas after the last browser resize event.
  if (!resize()) { frameRemainder=0; return; }
  if (showcase || state.winner!==null) frameRemainder=0;
  else if(!state.pause){
    // Rendering is independent of battle time. Ignore long gaps from a suspended mobile tab.
    frameRemainder+=dt>.25?0:dt;
    while(frameRemainder+1e-9>=BATTLE_STEP){
      frameRemainder=Math.max(0,frameRemainder-BATTLE_STEP);tick(BATTLE_STEP);
    }
  }
  if ((!showcase && !state.pause) || now-lastScenePaint>=80) {
    TerritosWorld.render(ctx, W, H, state, stage, cam, showcase ? now/1000 : state.elapsed+frameRemainder, showcase);
    lastScenePaint = now;
  }
}
function pixel(x,y){let r=c.getBoundingClientRect();return{x:x-r.left,y:y-r.top}}function handleTap(x,y) {
  if (!state || LandscapeGate.blocked() || state.winner!==null) return;
  const env=viewEnv();
  const body=state.captains.filter(cp=>cp.live).map(cp=>{const at=CombatArt.position(cp,state.elapsed+frameRemainder);return {cp,p:env.point(at.x,at.y)}})
    .sort((a,b)=>b.p.y-a.p.y).find(({p})=>{
      const dx=(x-p.x)/(17*env.scale),dy=(y-p.y+19*env.scale)/(23*env.scale);
      return dx*dx+dy*dy<=1;
    })?.cp;
  if (!selectedTag && !selection?.mode && !body && onCarrierHull(x,y)) { showCarrier(); return; }
  const tile=localPoint(x,y);
  if (selectedTag) {
    if (!enqueue(0,selectedTag,tile)) rejectAction('출격할 수 없는 칸입니다. 비용과 강조된 부두를 확인하세요.');
    return;
  }
  if (popup==='carrier' && state.phase==='command') {
    for (let site=0;site<4;site++) {
      if (site===state.site[0] || site===state.site[1] || Math.abs(site-state.site[0])===2) continue;
      const marks=border(site).map(p=>worldPoint(p.x,p.y));
      const mid=marks.reduce((sum,p)=>({x:sum.x+p.x/4,y:sum.y+p.y/4}),{x:0,y:0});
      if (Math.hypot(mid.x-x,mid.y-y)<Math.max(20,22*viewEnv().scale)) {
        state.events=state.events.filter(event=>event.type!=='carrier'||event.side!==0);
        state.events.push({type:'carrier',side:0,site});hidePanels();uiSound('confirm');toast('부두 '+ 'ABCD'[site]+' 이동 예약');return;
      }
    }
  }
  const cp=body||state.captains.find(e=>e.live&&e.x===tile.x&&e.y===tile.y);
  if (selection?.mode && state.phase==='command' && selection.side===0) {
    if (cp?.side===1 && selection.mode==='move') selection.order={kind:'attack',target:cp};
    else if (selection.mode==='move' && !cp && valid(tile.x,tile.y) && dist(selection,tile)<=selection.mov) selection.order={kind:'move',to:tile};
    else { rejectAction('강조된 범위에서 대상을 선택하세요.');return; }
    hidePanels();uiSound('confirm');toast('명령 예약 완료');return;
  }
  if (cp) {showCaptain(cp);return}
  hidePanels();
}
let down=null;c.addEventListener('pointerdown',e=>{c.setPointerCapture(e.pointerId);down={x:e.offsetX,y:e.offsetY,cx:cam.dx,cy:cam.dy,moved:false};pointer.active=true});c.addEventListener('pointermove',e=>{if(!down)return;let dx=e.offsetX-down.x,dy=e.offsetY-down.y;if(Math.hypot(dx,dy)>8)down.moved=true;if(down.moved&&currentZoom()>1.01){cam.dx=down.cx+dx;cam.dy=down.cy+dy;clampPan()}});c.addEventListener('pointerup',e=>{if(down&&!down.moved)handleTap(e.offsetX,e.offsetY);down=null;pointer.active=false});
c.addEventListener('wheel',e=>{
  e.preventDefault();
  if(e.deltaY<0)setZoom(currentZoom()+.14);
},{passive:false});
let pinch=null;
const fingerGap=t=>Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY);
c.addEventListener('touchstart',e=>{
  if(e.touches.length===2){pinch={gap:fingerGap(e.touches),zoom:currentZoom()};down=null}
});
c.addEventListener('touchmove',e=>{
  if(e.touches.length===2&&pinch?.gap){
    setZoom(pinch.zoom*fingerGap(e.touches)/pinch.gap);down=null;
  }
});
for(const event of ['touchend','touchcancel'])c.addEventListener(event,()=>{pinch=null});
$('zoomIn').onclick=()=>setZoom(currentZoom()+.18);
$('homeCam').onclick=()=>{cam=defaultBattleCamera();toast('기본 시점으로 복귀')};$('pauseBtn').onclick=()=>{if(!state)return;if(state.pause){state.pause=false;$('pauseBtn').textContent='Ⅱ'}else{state.pause=true;$('pauseBtn').textContent='▶'}updateHUD()};$('readyBtn').onclick=()=>{if(state.phase!=='command')return;state.ready[0]=!state.ready[0];uiSound(state.ready[0]?'confirm':'close');updateHUD()};$('drawerClose').onclick=hidePanels;$('shuffleBtn').onclick=()=>{if(shuffleFieldHand())renderDrawer()};

function showMenu(which){menu=which;$('main').classList.remove('hide');renderMenu()}$('menuPlay').onclick=()=>{if(!state||state.winner!==null)showMenu('stages');else $('main').classList.add('hide')};$('menuDeck').onclick=()=>showMenu('deck');$('menuStages').onclick=()=>showMenu('stages');$('menuSettings').onclick=()=>showMenu('settings');


$('lobbyBtn').onclick = () => {
  if (state && state.winner === null && confirm('진행 중인 작전을 종료하고 로비로 돌아갈까?')) {
    hidePanels();
    state = null;
    selection = null;
    particles = [];
    shots = [];
    showMenu('home');
  }
};
