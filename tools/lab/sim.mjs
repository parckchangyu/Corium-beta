import {existsSync,readFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {installEliteObserver} from './elite-observer.mjs';

export const shippedDist=fileURLToPath(new URL('../../dist/',import.meta.url));
const registryFiles=['territos/factions/registry.js','territos/factions/abilities.js','territos/factions/actives.js','territos/factions/roles.js', 'territos/factions/union.js', 'territos/factions/black_comet.js', 'territos/factions/astra.js'];
function installedRegistry(dir){
  const html=path.join(dir,'index.html');
  if(existsSync(html))return [...readFileSync(html,'utf8').matchAll(/<script src="\.\/(territos\/factions\/[a-z0-9_]+\.js)(?:\?[^"]*)?"><\/script>/g)].map(m=>m[1]);
  return registryFiles.filter(f=>existsSync(path.join(dir,f)));
}
export function readFactions(dir=shippedDist){
  const roster=readRoster(dir), modules=installedRegistry(dir);
  if(!modules.length)return [...new Set(roster.map(u=>u.faction))].map(id=>({id,elites:roster.filter(u=>u.faction===id).map(u=>u.id)}));
  const code=modules.map(f=>readFileSync(path.join(dir,f),'utf8')).join('\n');
  return JSON.parse(vm.runInNewContext(code+`;JSON.stringify(FactionRegistry.active().map(f=>({...f,
    roleAbilities:typeof RolePassives==='undefined'?{}:Object.fromEntries([...RolePassives.byRole].map(([role,p])=>[role,p.id])),
    abilityNames:typeof FieldAbilities==='undefined'?{}:Object.fromEntries(UNITS.filter(u=>u.faction===f.id)
      .flatMap(u=>[...FieldAbilities.list(u),...FieldAbilities.activeList(u)].map(p=>[p.id,p.name])))
  })))`,{UNITS:roster}));
}
const oldEngineFiles=['territos/v17/season.js','territos/v17/environment.js','territos/v17/combat-art.js','territos/battle-v15.js'];
export const engineFiles=[...registryFiles,...oldEngineFiles];
const filesFor=dir=>[...installedRegistry(dir),...oldEngineFiles.filter(f=>!f.endsWith('/environment.js')||existsSync(path.join(dir,f)))];
export function hashValue(value){return createHash('sha256').update(JSON.stringify(value)).digest('hex')}
export function readRoster(dir=shippedDist){
  return JSON.parse(vm.runInNewContext(readFileSync(path.join(dir,'territos/captains.js'),'utf8')+';JSON.stringify(UNITS)'));
}
export function readDeckSize(dir=shippedDist){
  const source=readFileSync(path.join(dir,'territos/v17/season.js'),'utf8');
  return vm.runInNewContext(source+";typeof DECK_SIZE==='number'?DECK_SIZE:8");
}
const currentDeckSize=readDeckSize();
export function scenarioDeckSize(spec){
  if(spec.deckSize!=null)return spec.deckSize;
  const version=/^1\.(\d{2,3})$/.exec(String(spec.engineVersion));
  if(!version)return currentDeckSize;
  const build=Number(version[1]);
  if(build<44)return 8;
  return build<126?6:5;
}
export function readEconomy(dir=shippedDist){
  const source=readFileSync(path.join(dir,'territos/v17/season.js'),'utf8');
  const economy=JSON.parse(vm.runInNewContext(installedRegistry(dir).map(f=>readFileSync(path.join(dir,f),'utf8')).join('\n')+'\n'+source+';JSON.stringify(defaultTrooperEconomy())',{UNITS:readRoster(dir)}));
  if(installedRegistry(dir).length){
    const packages=readFactions(dir);
    economy.factions=Object.fromEntries(packages.map(p=>[p.id,p.balance]));
    economy.strategies=Object.fromEntries(packages.map(p=>[p.id,p.ai]));
  }
  return economy;
}
export function engineSignature(dir=shippedDist){
  const hash=createHash('sha256');
  for(const file of filesFor(dir)) hash.update(file).update('\0').update(readFileSync(path.join(dir,file))).update('\0');
  return hash.digest('hex');
}
function keyedSeed(...keys){
  const bytes=createHash('sha256').update(JSON.stringify(keys)).digest();
  return bytes.readUInt32LE(0);
}
export function seeded(seed){
  return ()=>{
    let n=seed+=0x6D2B79F5;
    n=Math.imul(n^n>>>15,n|1);
    n^=n+Math.imul(n^n>>>7,n|61);
    return ((n^n>>>14)>>>0)/4294967296;
  };
}
export function matchupsFor(ids,mirrors=true){
  const rows=[];
  for(let gap=1;gap<=Math.floor(ids.length/2);gap++)for(let i=0;i<(gap*2===ids.length?gap:ids.length);i++)rows.push([ids[i],ids[(i+gap)%ids.length]]);
  if(mirrors)for(const id of ids)rows.push([id,id]);
  return rows;
}
export function scenarioFor(spec,pair,leg,partition='train'){
  if(!['train','holdout'].includes(partition)||![0,1].includes(leg))throw Error('Invalid paired scenario');
  const seed=keyedSeed(partition,spec.seed,pair);
  const random=seeded(seed);
  const ids=spec.factionIds||[...new Set(spec.units.map(u=>u.faction))];
  const rows=matchupsFor(ids,spec.mirrors===true);
  const matchup=rows[pair%rows.length];
  const stageCount=spec.stageCount??(Number(spec.engineVersion)<1.43?10:20);
  const stage=spec.stage??(1+Math.floor(random()*stageCount));
  const site=Math.floor(random()*4);
  const firstSide=Math.floor(random()*2);
  const teams=leg?[...matchup].reverse():matchup.slice();
  const contestants=teams.map((team,i)=>teams[0]===teams[1]?team+'/'+(leg?1-i:i):team);
  const decks=teams.map((team,i)=>{
    const pool=spec.units.filter(u=>u.faction===team).map(u=>u.id);
    const choose=seeded(keyedSeed(seed,contestants[i],'deck'));
    for(let i=pool.length-1;i>0;i--){const j=Math.floor(choose()*(i+1));[pool[j],pool[i]]=[pool[i],pool[j]]}
    return pool.slice(0,scenarioDeckSize(spec));
  });
  return {key:partition+'-'+pair+'-'+leg,partition,pair,leg,seed,stage,stageCount,teams,matchup,decks,sites:[site,(site+2)%4],firstSide,
    ...(spec.economy?{economy:spec.economy}:{}),deckSeeds:contestants.map(team=>keyedSeed(seed,team,'shuffle')),
    policy:spec.policy||((Math.floor(pair/ids.length)%4===3)?'campaign-ai':'interdiction'),
    commandSeconds:spec.commandSeconds??30,maxSeconds:spec.maxSeconds??4550,engineVersion:spec.engineVersion||'1.236',balanceVersion:spec.balanceVersion||'shipped'};
}

// This controller is injected, unchanged, into the native browser entry point by the parity test.
// Only player input selection and time are supplied here. deployment, AI planning, routing,
// tick, combat, ore production and all victory thresholds come from the actual release.
export function driveMatch(options) {
  let study,originalAIplan,allowPlanning=false;
  const originalRandom=Math.random;
  Math.random=seeded(options.seed);
  try{
    mute=true;prefFaction=options.teams[0];deck=options.decks[0].slice(0,typeof DECK_SIZE==='number'?DECK_SIZE:8);stage=options.stage;
    study=options.eliteStudy&&typeof settleHits==='function'&&typeof FieldAbilities!=='undefined'?installEliteObserver():null;
    const launch=typeof startBase==='function'?startBase:start;
    launch({environmentSeed:options.seed,skillSides:[0,1],teams:options.teams,economy:options.economy,campaignDifficulty:options.campaignDifficulty??false,tacticalStudy:options.tacticalStudy,enemyDeck:options.decks[1],sites:options.sites,openingFunds:[300,300],deckRandom:options.deckSeeds.map(seeded)});
    if(options.studyOpening){
      // Controlled three-unit lineup. Keep the normal hand/library partition and pay live costs.
      for(const side of [0,1]){
        const hand=side?state.enemyHand:state.hand,library=side?state.enemyLibrary:state.library;
        state.corium[side]=1500;
        for(const id of options.decks[side].slice(0,3)){
          const berth=border(state.site[side]).find(cell=>deploymentCell(side,cell));
          if(!berth||state.captains.filter(c=>c.side===side&&c.live).length>=3)break;
          if(!hand.includes(id)){
            const at=library.indexOf(id);if(at<0)continue;
            library.splice(at,1);hand.push(id);
          }
          if(!deployElite(side,id,berth))throw Error('Invalid study opening '+id);
        }
      }
    }
    // Keep the real engine's command clock and all continuous mining/combat ticks.
    // Only the LAB controller's decision timing changes; live players still ready early.
    const requested=options.commandSeconds??30;
    if(!Number.isInteger(requested)||requested<4||requested>30)throw Error('Invalid LAB command duration');
    const commandSeconds=Math.min(CFG.command??30,requested);
    const commandThreshold=commandSeconds===4?26.05:(CFG.command??30)-commandSeconds+BATTLE_STEP+1e-8;
    if(commandSeconds>4){
      originalAIplan=AIplan;
      AIplan=function(...args){if(allowPlanning)return originalAIplan(...args)};
    }
    const commandWindows={completed:0,minSeconds:null,maxSeconds:null};
    let commandTicks=0;
    const snapshots=[];
    function checkpoint(tickIndex){
      const summary=[tickIndex,state.phase,state.round,state.left,state.elapsed,state.winner,state.corium,state.site,state.spawns,
        state.upgrades,state.hand,state.enemyHand,state.library,state.enemyLibrary,state.ready,
        state.captains.map(u=>[u.id,u.side,u.x,u.y,u.curhp,u.live,u.order?.kind,u.order?.target?.id,u.order?.to,u.guard,...(u.route?[u.route,u.walkIndex,u.shotsFired]:[])]),
        state.troops.map(t=>[t.side,t.x,t.y,t.hp,t.carry,t.mine,t.progress,t.move,t.mode]),state.events];
      if(state.environment)summary.push(state.environment.seed,state.environment.current,state.environment.warning,state.environment.rocks.map(r=>[r.x,r.y,r.hp]),state.carrierHP);
      if(state.mineNextSide)summary.push(state.mineNextSide,state.troops.filter(t=>t.mode==='waiting').map(t=>[t.side,t.serial,t.waitAt]),
        state.captains.map(c=>[c.walkSlots,c.order?.target?.serial]));
      if(state.mineWorkers)summary.push(state.captains.map(c=>[c.walkSlots,c.order?.target?.serial]));
      if(state.nextStep!=null&&state.captains.some(c=>c.motion))summary.push(state.nextStep,state.repairing,
        state.captains.map(c=>{const m=c.motion;return m&&[m.start,m.goal,m.path,m.actual,m.remaining,m.status,m.arrived,
          m.adjusted,m.failure,[...m.banned],m.replans,m.waits,c.waitLeft,c.waitSince,c.attackClosed]}));
      if(state.captains.some(c=>c.counterAttackers))summary.push(state.captains.map(c=>[c.counterFocus?.serial,
        [...(c.counterAttackers||[])].map(t=>t.serial).sort((a,b)=>a-b),c.lastCounterAt]));
      if(state.withdrawals?.some(side=>Object.keys(side).length))summary.push(state.withdrawals);
      if(state.redeployRound?.some(locks=>Object.keys(locks).length))summary.push(state.redeployRound);
      if(state.economy?.tactics)summary.push(state.captains.map(c=>[c.order,c.intercepts,[...(c.watch||[])].map(FieldAbilities.key)]));
      if(state.captains.some(c=>c.nextGuardAt!=null))summary.push(state.captains.map(c=>[c.nextGuardAt,c.guardFocus&&FieldAbilities.key(c.guardFocus)]));
      if(state.cooldowns)summary.push(state.teams,state.cooldowns,state.passiveMetrics,state.captains.map(u=>[u.lastResonance,u.teamBonus]));
      if(state.skillMetrics)summary.push(state.skillMetrics,state.zones.map(z=>[z.s.id,z.x,z.y,z.until,...(z.expiresRound!=null?[z.expiresRound,z.createdAt]:[])]),state.captains.map(u=>u.activeEffects));
      if(typeof currentCommand==='function')summary.push(state.captains.map(u=>[
        u.commands,u.actionIndex,u.actionAt,u.skillStarted,
        Object.entries(u.skillTargets||{}).map(([key,t])=>[key,t.x,t.y,t.deployment??t.serial])
      ]));
      const bytes=JSON.stringify(summary);let hash=2166136261;
      for(let i=0;i<bytes.length;i++)hash=Math.imul(hash^bytes.charCodeAt(i),16777619);
      snapshots.push([tickIndex,(hash>>>0).toString(16).padStart(8,'0')]);
    }
    // Controlled economic trials use identical spending policies except for buying elites.
    // Each decision uses the live prices, capacity, legal berths and existing tactical AI.
    function economicOrders(side,policy){
      if(state.ready[side])return;
      const crew=()=>activeTroops(side).length,up=state.upgrades[side];
      const elites=()=>state.captains.filter(c=>c.live&&c.side===side);
      const funds=()=>state.corium[side],recruit=state.economy.recruitCost;
      if(crew()<2)produceTrooper(side);
      if(policy==='combined'){
        const hand=side?state.enemyHand:state.hand;
        const available=hand.filter(id=>canRedeploy(side,id)).sort((a,b)=>(typeof deployCost==='function'?deployCost(side,a)-deployCost(side,b):unitById(a).cost-unitById(b).cost)||a.localeCompare(b));
        const berth=border(state.site[side]).find(p=>deploymentCell(side,p));
        if(elites().length<2&&available.length&&berth)deployElite(side,available[0],berth);
        for(const cp of elites().sort((a,b)=>a.id.localeCompare(b.id)))orderEliteAI(cp,true);
        if(!elites().length&&available.length){state.ready[side]=true;return}
      }
      const investment=options.investments?.[side]??options.investment;
      if(investment==='bank'){
        // A lean opening stops spending once ore starts to accumulate.
        if(crew()<3||state.round<=3&&crew()<5)produceTrooper(side);
        if(state.round<=6&&up[1]<2&&funds()>=troopUpgradePrice(side,1)+recruit)applyTrooperUpgrade(side,1);
        if(state.round<=5&&up[0]<1&&funds()>=troopUpgradePrice(side,0)+recruit)applyTrooperUpgrade(side,0);
        state.ready[side]=true;return;
      }
      const military=investment==='combat',maxCrew=military?8:10;
      if(funds()<CFG.goal*.70){
        if(crew()<Math.min(5,troopCapacity(side)))produceTrooper(side);
        const levels=military?[4,2]:[2,4];
        const preference=military?[0,1]:[1,0];
        for(const i of preference)if(up[i]<levels[i]&&funds()>=troopUpgradePrice(side,i)+recruit)applyTrooperUpgrade(side,i);
        if(crew()>=troopCapacity(side)&&crew()<maxCrew&&funds()>=(troopUpgradePrice(side,2)??Infinity)+recruit)applyTrooperUpgrade(side,2);
        if(crew()<maxCrew)produceTrooper(side);
      }
      state.ready[side]=true;
    }
    function pickOrders(side){
      const policy=options.policies?.[side]??options.policy;
      if(options.commanders&&options.commanders[side]!=='campaign'){economicOrders(side,options.commanders[side]);return}
      if(typeof orderEliteAI==='function'){
        AIplan(side,policy!=='campaign-ai');return;
      }
      AIplan(side);
      if(policy==='campaign-ai')return;
      // Supply interdiction is a second scripted play style, issuing the same legal orders as a touch user.
      const friend=state.captains.filter(c=>c.live&&c.side===side),foes=state.captains.filter(c=>c.live&&c.side!==side);
      for(const c of friend){
        const foe=foes.slice().sort((a,b)=>dist(c,a)-dist(c,b))[0];
        if(foe&&dist(c,foe)<=c.rng){c.order={kind:'attack',target:foe,move:null};continue}
        const miner=state.troops.filter(t=>t.hp>0&&t.side!==side&&(typeof findGuardTarget==='function'?attackDistance(c,t)===1:typeof guardEntries==='function'?dist(c,t)===1:dist(c,t)<=c.rng))
          .sort((a,b)=>b.carry-a.carry||a.hp-b.hp)[0];
        if(miner){c.order=typeof findGuardTarget==='function'||typeof guardEntries==='function'?{kind:'guard'}:{kind:'guard',to:{x:miner.x,y:miner.y}};continue}
        const mine=state.mines[(friend.indexOf(c)+state.round)%state.mines.length];
        const goal=foe||neighbors(...mine).filter(p=>valid(p.x,p.y)).sort((a,b)=>dist(c,a)-dist(c,b))[0];
        if(!goal)continue;
        let to={x:c.x,y:c.y};
        for(let step=0;step<c.mov;step++){
          const next=shortest(to,goal);
          if(!next||state.captains.some(u=>u.live&&u.x===next.x&&u.y===next.y))break;
          to=next;
          if(foe&&dist(to,foe)<=c.rng)break;
        }
        if(dist(c,to)>0)c.order={kind:'move',to};
      }
    }
    const scriptedGuardian=state.captains.some(u=>u.boss);
    checkpoint(0);
    const maxTicks=Math.ceil(options.maxSeconds/BATTLE_STEP);
    let ticks=0;
    while(state.winner===null && ticks<maxTicks){
      const wasCommand=state.phase==='command';
      if(wasCommand&&state.left<=commandThreshold){
        allowPlanning=true;
        try{pickOrders(options.firstSide);pickOrders(1-options.firstSide)}finally{allowPlanning=false}
      }
      tick(BATTLE_STEP);ticks++;
      if(wasCommand){
        commandTicks++;
        if(state.phase==='action'){
          const seconds=Math.round(commandTicks*BATTLE_STEP*1000)/1000;
          commandWindows.completed++;
          commandWindows.minSeconds=commandWindows.minSeconds==null?seconds:Math.min(commandWindows.minSeconds,seconds);
          commandWindows.maxSeconds=commandWindows.maxSeconds==null?seconds:Math.max(commandWindows.maxSeconds,seconds);
          commandTicks=0;
        }
      }
      if(ticks===120||ticks===600)checkpoint(ticks);
    }
    checkpoint(ticks);
    const reached=state.corium.map(n=>n>=CFG.goal);
    const timeout=state.winner===null||(!state.endReason&&!reached[0]&&!reached[1]);
    const draw=state.winner===2||(!state.endReason&&!timeout&&reached[0]&&reached[1]&&state.corium[0]===state.corium[1]);
    const outcome=timeout?'timeout':draw?'draw':state.winner===0?'win':'loss';
    return {commandSeconds,commandWindows,outcome,scriptedGuardian,winner:timeout||draw?null:state.winner,engineWinner:state.winner,
      reason:state.endReason||(state.winner===null?'time-budget':timeout?'round-limit':draw?'simultaneous-equal-goal':'ore-goal'),
      ...(options.commanders?{investment:state.upgrades.map(a=>a.slice()),crewBought:state.spawns.map(n=>n-3),
        eliteCounts:[0,1].map(side=>state.captains.filter(c=>c.side===side&&!c.boss).length)}:{}),
      ...(state.carrierHP?{carrierHP:state.carrierHP.slice()}:{}),
      ...(state.skillMetrics?{skills:state.skillMetrics}:{}),
      ...(study?{study:study.result()}:{}),
      snapshots,round:state.round,seconds:ticks*BATTLE_STEP,corium:state.corium.slice(),deployed:state.captains.map(c=>c.id),
      ...(state.tacticalStats?{tactics:state.tacticalStats}:{}),
      ...(state.passiveMetrics?{passives:state.passiveMetrics,
        survival:state.captains.map(c=>({id:c.id,role:c.role,seconds:(c.removedAt??state.elapsed)-c.deployedAt})),
        deposits:state.deposits||[0,0],lostCargo:state.lostCargo||0}:{}),
      engineVersion:state.engineVersion,balanceVersion:state.balanceVersion};
  }finally{if(originalAIplan)AIplan=originalAIplan;study?.restore();Math.random=originalRandom}
}
const compiled=new Map();
function simulator(dir){
  const code=filesFor(dir).map(file=>readFileSync(path.join(dir,file),'utf8')).join('\n;\n');
  // Archived engine directories are immutable. Key by source bytes as well for local development.
  const key=createHash('sha256').update(code).digest('hex');
  if(!compiled.has(key)){
    const body=`(function(input){const UNITS=JSON.parse(input.units);
      function renderMenu(){} function updateHUD(){} function uiSound(){}
      const globalThis={CORIUM_RELEASE:input.release};
      ${seeded.toString()}
      ${installEliteObserver.toString()}
      ${code}
      return (${driveMatch.toString()})(input.scenario);
    })`;
    const el={classList:{add(){},remove(){}},addEventListener(){},getContext(){return {}},style:{}};
    const host=vm.createContext({document:{getElementById:()=>el},performance:{now:()=>0},setTimeout(){},window:{}});
    compiled.set(key,new vm.Script(body,{filename:'corium-pinned-engine.js'}).runInContext(host));
  }
  return compiled.get(key);
}
export function simulate({units,scenario,engineDir=shippedDist}){
  const run=simulator(engineDir);
  const data=run({units:JSON.stringify(units),release:{engineVersion:scenario.engineVersion,balanceVersion:scenario.balanceVersion},
    scenario:JSON.parse(JSON.stringify(scenario))});
  return {key:scenario.key,pair:scenario.pair,leg:scenario.leg,partition:scenario.partition,seed:scenario.seed,stage:scenario.stage,stageCount:scenario.stageCount,
    teams:scenario.teams,matchup:scenario.matchup,sites:scenario.sites,firstSide:scenario.firstSide,policy:scenario.policy,
    ...JSON.parse(JSON.stringify(data))};
}
function wilson(wins,n){
  if(!n)return null;
  const z=1.959963984540054,p=wins/n,d=1+z*z/n;
  const mid=(p+z*z/(2*n))/d,margin=z*Math.sqrt(p*(1-p)/n+z*z/(4*n*n))/d;
  return [Math.max(0,mid-margin),Math.min(1,mid+margin)];
}
const reverseOutcome={win:'loss',loss:'win',draw:'draw',error:'error',timeout:'timeout'};
const countField={win:'wins',loss:'losses',draw:'draws',timeout:'timeouts',error:'errors'};
function addGroup(map,key,outcome){
  const group=map[key]??={n:0,wins:0,losses:0,draws:0,timeouts:0,errors:0};
  group.n++;
  group[countField[outcome]]++;
}
function reportGroups(raw){
  return Object.fromEntries(Object.entries(raw).map(([name,g])=>{
    const n=g.wins+g.losses;
    return [name,{...g,winRate:n?g.wins/n:null,ci95:wilson(g.wins,n)}];
  }));
}
export function matchTally(){
  const counts={win:0,loss:0,draw:0,timeout:0,error:0};
  const groups={},boss={},seats={},first={},stages={},policies={},units={},duelUnits={},paired={};
  const pending=new Map();
  let matches=0,measured=0,seconds=0,gap=0,lostCargo=0;
  const fieldUnits={};
  const skills={},passives={},lifetimes={},economy={},byFaction={},byLength={};
  function add(r){
    matches++;
    counts[r.outcome]++;
    const key=r.matchup.join('/'),back=reverseOutcome[r.outcome];
    const mirror=r.matchup[0]===r.matchup[1];
    const result=(mirror?r.leg===0:r.teams[0]===r.matchup[0])?r.outcome:back;
    const bossStage=r.scriptedGuardian??(r.stage===(r.stageCount??(r.carrierHP?20:10)));
    for(const u of r.study?.units||[]){
      if(u.boss)continue;
      const v=fieldUnits[u.id]??={n:0,seconds:0,dealt:0,taken:0,crew:0,elites:0,cargo:0,healing:0,protection:0,stolen:0};
      v.n++;v.seconds+=u.alive;
      for(const k of ['dealt','taken','crew','elites','cargo'])v[k]+=u[k];
      const effects=u.abilities;
      for(const k of ['resonance','medic','workshop','root'])v.healing+=effects[k]?.[1]||0;
      for(const k of ['brace','screen','shell'])v.protection+=effects[k]?.[1]||0;
      v.protection+=u.linkArmor||0;v.stolen+=effects.plunder?.[1]||0;
    }
    for(const [id,metrics] of Object.entries(r.skills||{})){
      const totals=skills[id]??={};
      for(const [key,n] of Object.entries(metrics))totals[key]=(totals[key]||0)+n;
    }
    if(r.passives){
      measured++;seconds+=r.seconds;gap+=Math.abs(r.corium[1]-r.corium[0]);lostCargo+=r.lostCargo;
      for(const [k,v] of Object.entries(r.passives)){
        const p=passives[k]??={count:0,total:0,roles:{}};
        p.count+=v.count;p.total+=v.total;
        for(const [role,values] of Object.entries(v.roles)){const x=p.roles[role]??={count:0,total:0};x.count+=values.count;x.total+=values.total}
      }
      for(const u of r.survival){const x=lifetimes[u.id]??={n:0,seconds:0};x.n++;x.seconds+=u.seconds}
      for(let side=0;side<2;side++){
        const id=r.teams[side],x=economy[id]??={n:0,balance:0,deposits:0};x.n++;x.balance+=r.corium[side];x.deposits+=r.deposits[side];
        if(!bossStage){addGroup(byFaction,id,side===0?r.outcome:back);addGroup(byLength,id+'/'+(r.seconds<600?'early':'long'),side===0?r.outcome:back)}
      }
    }
    // Historical matches with a free scripted defender are kept in their own comparison.
    addGroup(bossStage?boss:groups,key,result);
    addGroup(stages,r.stage,r.outcome);
    addGroup(policies,r.policy,r.outcome);
    for(const side of [0,1]){
      addGroup(seats,r.sites[side],side===0?r.outcome:back);
      addGroup(first,side===r.firstSide?'first':'second',side===0?r.outcome:back);
    }
    for(const id of new Set(r.deployed||[])){
      units[id]=(units[id]||0)+1;
      if(!bossStage)duelUnits[id]=(duelUnits[id]||0)+1;
    }
    if(bossStage)return;
    const pairKey=r.partition+'/'+r.pair;
    const score={win:1,draw:.5,loss:0}[result];
    if(!pending.has(pairKey)){pending.set(pairKey,score);return}
    const other=pending.get(pairKey);
    pending.delete(pairKey);
    if(score===undefined||other===undefined)return;
    const g=paired[key]??={n:0,sum:0};
    g.n++;g.sum+=(other+score)/2;
  }
  function report(){
    const matchups=reportGroups(groups);
    for(const [key,g] of Object.entries(matchups)){
      const scores=paired[key]||{n:0,sum:0};
      g.pairs=scores.n;
      g.pairedRate=g.pairs?scores.sum/g.pairs:null;
      // Two mirrored games share a scenario. Hoeffding bounds treat each pair as one sample.
      const margin=g.pairs?Math.sqrt(Math.log(40)/(2*g.pairs)):1;
      g.pairedCI95=g.pairs?[Math.max(0,g.pairedRate-margin),Math.min(1,g.pairedRate+margin)]:null;
    }
    const observed=Object.entries(matchups).filter(([key,g])=>g.pairs&&key.split('/')[0]!==key.split('/')[1]).map(([,g])=>g);
    const imbalance=observed.length?observed.reduce((n,g)=>n+Math.abs(g.pairedRate-.5),0)/observed.length:null;
    return {telemetry:{fieldUnits,matches:measured,meanSeconds:measured?seconds/measured:null,meanGap:measured?gap/measured:null,lostCargo,skills,passives,lifetimes,economy,byFaction:reportGroups(byFaction),byLength:reportGroups(byLength)},matches,counts:{...counts},matchups,bossMatchups:reportGroups(boss),byStage:reportGroups(stages),byPolicy:reportGroups(policies),
      bySite:reportGroups(seats),byInitiative:reportGroups(first),deployed:{...units},duelDeployed:{...duelUnits},imbalance};
  }
  return {add,report};
}
export function summarize(rows){
  const tally=matchTally();for(const row of rows)tally.add(row);return tally.report();
}
