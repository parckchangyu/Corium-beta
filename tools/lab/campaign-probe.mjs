// Deterministic sanity check against a local Three BETA player build.
// node tools/lab/campaign-probe.mjs --player build/three-beta --seeds 32
// node tools/lab/campaign-probe.mjs --teams union --stages all --orders idle,active,skip
// The output is CSV. Use --raw for one JSON line per match. All statistics
// describe the fixed policies below, not human win rates or a difficulty score.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {parseArgs} from 'node:util';
import {compileFunction} from 'node:vm';
import {seeded} from './sim.mjs';

const {values}=parseArgs({options:{
  player:{type:'string',default:'build/three-beta'},
  teams:{type:'string',default:'all'},
  stages:{type:'string',default:'first'},
  orders:{type:'string',default:'idle,active'},
  seeds:{type:'string',default:'32'},
  from:{type:'string',default:'1'},
  study:{type:'string',default:'base'},
  raw:{type:'boolean',default:false}
}});
const read=p=>readFileSync(join(values.player,p),'utf8');
const html=read('index.html'),shell=read('territos/v17/shell.js');
const files=Array.from(html.matchAll(/src="\.\/(territos\/(?:factions\/\w+|captains|v17\/(?:season|environment|combat-art)|battle-v15)\.js)/g),m=>m[1]);
const startAt=shell.indexOf('const CampaignMissions=');
const endAt=shell.indexOf('function launchCampaign(){');
if(!files.includes('territos/battle-v15.js')||endAt<0||startAt>=endAt)throw Error('Expected a built Three BETA campaign');
if(startAt<0&&!shell.includes('enemyDeck:CampaignRewards.starters[enemy].slice()'))throw Error('Unknown opponent rules');
// Load the roster, environment, combat and opponent table from the SAME
// supplied build. The fallback mirrors v1.519 before per-stage decks.
const source=files.map(read).concat(startAt<0?'const CampaignMissions=null;':shell.slice(startAt,endAt)).join('\n;\n');
const element={classList:{add(){},remove(){}},addEventListener(){},getContext(){return {}},style:{}};
// Use the packaged growth formula, never a LAB estimate. The optional
// studies perturb one input without drawing a single additional random number.
const study=values.study;
if(!['base','level10','hand','foe','sentry'].includes(study))throw Error('Unknown study '+study);
const commander=study==='level10'?read('territos/commander.js'):'';
const growth=commander.match(/const EliteGrowth=\(\(\)=>\{[\s\S]*?\n\}\)\(\);/)?.[0];
if(study==='level10'&&!growth)throw Error('Expected EliteGrowth in commander');
const makeEngine=compileFunction(`
function renderMenu(){}function updateHUD(){}function uiSound(){}function showOutcomePopup(){}
${source}
${growth||""}
${captainCounter.toString()}
return {teams:Object.keys(SQUAD_STARTERS),simulate:${simulate.toString()}};
`,['Math','seeded','document','performance','window','setTimeout','study']);
const engine=makeEngine(Object.create(Math),seeded,{getElementById:()=>element},{now:()=>0},{},()=>{},study);
const teams=values.teams==='all'?engine.teams:values.teams.split(',');
const stages=values.stages==='first'?[1,6,11,16]:values.stages==='all'?Array.from({length:20},(_,i)=>i+1):values.stages.split(',').map(Number);
const orders=values.orders.split(','),count=Number(values.seeds),from=Number(values.from);
const strategies=['idle','active','skip','escort','raiders','mixed','convoy','industry','counter','skills','dual','troopers'];
if(!Number.isSafeInteger(from)||from<1||!Number.isSafeInteger(count)||count<1||!Number.isSafeInteger(from+count)||
   teams.some(t=>!engine.teams.includes(t))||
   stages.some(n=>!Number.isInteger(n)||n<1||n>20)||orders.some(o=>!strategies.includes(o)))
  throw Error('Expected positive --from and --seeds, known --teams, --stages 1 to 20, and --orders '+strategies.join(','));
if(!values.raw)console.log('team,stage,order,seeds,wins,draws,losses,objective,enemySniper');
for(const team of teams)for(const n of stages)for(const order of orders){
  let wins=0,draws=0,losses=0,objective=0,snipers=0;
  for(let seed=from;seed<from+count;seed++){
    const row=engine.simulate(team,n,seed,order);
    row.study=study;
    if(values.raw)console.log(JSON.stringify(row));
    if(row.winner===0)wins++;else if(row.winner===1)losses++;else draws++;
    if(row.objective)objective++;
    if(row.enemySniper)snipers++;
  }
  if(!values.raw)console.log([team,n,order,count,wins,draws,losses,startAt<0?'':objective,snipers].join(','));
}

// This function is compiled inside the battle engine's lexical scope.
function simulate(team,n,seed,order){
  stage=n;Math.random=seeded(seed);prefFaction=team;mute=true;deck=SQUAD_STARTERS[team].slice();
  const enemy=seasonOpponent(team,n);
  const enemyDeck=study==='foe'?SQUAD_STARTERS[enemy].slice():CampaignMissions?CampaignMissions.plan(n,enemy).deck:SQUAD_STARTERS[enemy].slice();
  const eliteStats=study==='level10'?[EliteGrowth.squad({growth:Object.fromEntries(deck.map(id=>[id,{level:10,tier:1}]))},deck)]:undefined;
  start({mode:'campaign',teams:[team,enemy],enemyDeck,campaignMission:!!CampaignMissions,eliteStats});
  if(study==='hand') [state.hand[1],state.library[0]]=[state.library[0],state.hand[1]];
  const site=state.site[0],hand=state.hand.slice();
  // The first two cards and the first open berth are used before tick 1.
  // Ties in price retain opening hand order. No rerolls or extra funds.
  const cheapest=cards=>cards.filter(id=>canRedeploy(0,id)&&deployCost(0,id)<=state.corium[0])
    .sort((a,b)=>deployCost(0,a)-deployCost(0,b))[0];
  if(['counter','skills','dual','troopers'].includes(order)){
    return captainCounter({team,n,seed,order,site,hand,enemy,enemyDeck},cheapest);
  }
  const id=order==='skip'?null:cheapest(hand);
  if(order!=='skip'&&!id)throw Error('No affordable card on '+team+' stage '+n+' seed '+seed);
  if(id&&!deployElite(0,id,border(site).find(p=>deploymentCell(0,p))))
    throw Error('Cannot deploy '+id+' on '+team+' stage '+n+' seed '+seed);
  const commands=!['idle','skip'].includes(order);
  const small=state.mineSelection[0].findIndex(Boolean),far=small===1?2:1;
  if(commands)setMineRoute(0,0,true);
  const deployed=id?[{id,round:1}]:[];
  const limit=['raiders','mixed'].includes(order)?3:order==='convoy'?2:1;
  let ordered=0,moves=0,attacks=0,guards=0;
  function advance(cp,index){
    if(!cp.live)return;
    const raid=order==='raiders'||order==='mixed'&&index<2;
    const mine=order==='escort'?small:order==='convoy'&&index===1?far:0;
    const steps=buildOreDistances(raid?border(state.site[1]):state.mineFaces[mine]);
    const distance=path=>steps[cellKey(path.at(-1)??cp)];
    const route=[...movementRoutes(cp,false).values()].filter(p=>distance(p)>=0)
      .sort((a,b)=>distance(a)-distance(b)||a.length-b.length)[0];
    const moving=route?.length>0&&distance(route)<steps[cellKey(cp)]&&planMove(cp,route.at(-1));
    if(moving)moves++;
    if(raid&&planHullAttack(cp)){attacks++;return}
    const target=[...state.captains,...state.troops].find(e=>e.side===1&&targetAlive(e)&&!baseImmune(e)&&canReserveAttack(cp,attackOrigin(cp),e,false));
    if(target&&planAttack(cp,target,target)){attacks++;return}
    if(!moving&&planGuard(cp))guards++;
  }
  while(state.winner===null){
    if(state.phase==='command'&&state.round>ordered){
      if(!canToggleReady())throw Error('Ready unavailable at round '+state.round);
      // An economic opening pays the ordinary expansion, hiring, speed and
      // deployment costs. Never order a hull strike in this policy.
      const industry=order==='industry';
      if(industry){
        if(!state.upgrades[0][2])applyTrooperUpgrade(0,2);
        if(activeTroops(0).length<troopCapacity(0))produceTrooper(0);
        if(state.round>=6&&state.upgrades[0][1]<2)applyTrooperUpgrade(0,1);
      }
      const replace=industry&&state.round<16&&state.captains.filter(u=>u.live&&u.side===0).length<3;
      if(replace||deployed.length<limit){
        const next=cheapest(state.hand);
        const berth=border(state.site[0]).find(t=>deploymentCell(0,t));
        if(next&&berth&&deployElite(0,next,berth))deployed.push({id:next,round:state.round});
      }
      if(commands)state.captains.filter(u=>u.side===0).forEach(advance);
      state.ready[0]=true;ordered=state.round;
    }
    tick(BATTLE_STEP);
  }
  return {team,stage:n,order,seed,site,deck,hand,id,enemy,enemyDeck,moves,attacks,guards,deployed,
    spent:state.coriumSpent,deposits:state.deposits,rich:state.richDeposits,hp:state.carrierHP,
    winner:state.winner,round:state.round,score:state.corium,reason:state.endReason,
    objective:CampaignMissions?.progress(state).done,enemySniper:state.captains.some(u=>u.side===1&&u.role==='저격')};
}

// Reserve an ordinary deployment slot for the captain. Tests of this strategy
// must include every run, even when the captain does not reach the hand in time.
function captainCounter({team,n,seed,order,site,hand,enemy,enemyDeck},cheapest){
  const captain=deck[0],small=state.mineSelection[0].findIndex(Boolean),far=small===1?2:1;
  const deployed=[],skillOrders=[];
  const opening={r11:false,firstDelivery:null,firstDeliveryRound:null,emptyRounds:[],captainCost:null,captainInHand:null,bank:null};
  let delivery=0;
  let ordered=0,moves=0,attacks=0,guards=0,issued=0;
  const units=()=>state.captains.filter(u=>u.live&&u.side===0);
  const home=border(site);
  const enemies=()=>state.captains.filter(u=>u.side===1&&u.live);
  const distanceToHome=u=>Math.min(...home.map(p=>dist(p,u)));
  const threaten=()=>enemies().filter(u=>distanceToHome(u)<=2).sort((a,b)=>distanceToHome(a)-distanceToHome(b)||a.curhp-b.curhp);
  function deploy(id){
    const berth=border(state.site[0]).find(t=>deploymentCell(0,t));
    if(id&&berth&&deployElite(0,id,berth)){
      deployed.push({id,round:state.round,pos:[berth.x,berth.y]});return true;
    }
    return false;
  }
  setMineRoute(0,0,true);
  function supply(){
    const r=state.round;
    if(r>=11&&!state.commanders[0].spent&&!units().some(u=>u.id===captain))deploy(captain);
    if(!state.upgrades[0][2])applyTrooperUpgrade(0,2);
    if(activeTroops(0).length<troopCapacity(0))produceTrooper(0);
    if(state.round>=6&&state.upgrades[0][1]<2)applyTrooperUpgrade(0,1);
    const count=units().length;
    const limit=r<11?2:3;
    const reserve=r>=8&&r<11?deployCost(0,captain):0;
    if(count<limit&&r<17){
      const cards=state.hand.filter(id=>id!==captain&&state.corium[0]-deployCost(0,id)>=reserve);
      const id=cheapest(cards);
      if(id)deploy(id);
    }
  }
  function issue(){
    const lead=units().find(u=>u.id===captain);
    if(lead&&CaptainOrders.available(lead)){
      let tile=threaten()[0]||enemies()[0]||border(state.site[1])[1];
      if(team==='union'){
        let best=-Infinity;
        for(let x=0;x<8;x++)for(let y=0;y<8;y++){
          const cells=CaptainOrders.wing(0,{x,y});if(!cells)continue;
          const contained=u=>cells.some(p=>!dist(p,u));
          const score=enemies().filter(contained).reduce((n,u)=>n+u.curhp,0)-units().filter(contained).reduce((n,u)=>n+u.curhp*2,0);
          if(score>best){tile={x,y};best=score}
        }
      }
      if(CaptainOrders.issue(lead,tile))issued++;
    }
  }
  function advance(cp,index){
    const r=state.round,raid=r>=11&&order!=='troopers'&&!(study==='sentry'&&index===0);
    const mine=index===1&&order==='dual'?far:index===0&&['counter','skills'].includes(order)?small:0;
    const close=threaten(),protect=close.length&&!raid&&order!=='dual';
    const options=protect?neighbors(close[0].x,close[0].y).filter(p=>valid(p.x,p.y)&&!inHomeBerth(cp,p)):state.mineFaces[mine];
    const steps=buildOreDistances(raid?border(state.site[1]):options);
    const distance=path=>steps[cellKey(path.at(-1)??cp)];
    const route=[...movementRoutes(cp,false).values()].filter(p=>distance(p)>=0)
      .sort((a,b)=>distance(a)-distance(b)||a.length-b.length)[0];
    const moving=route?.length>0&&distance(route)<steps[cellKey(cp)]&&planMove(cp,route.at(-1));
    if(moving)moves++;
    let skilled=false;
    if(order==='skills'){
      for(const base of FieldAbilities.activeList(cp)){
        if(skilled)break;
        const id=base.id;
        const targets=['C07','C08','FU02'].includes(id)?[cp]:['C01','C04','C05','FU01','FB02'].includes(id)?[...close,...enemies()]:
          ['FA01','FM01'].includes(id)?[attackOrigin(cp)]:[];
        for(const t of targets){
          if(FieldAbilities.valid(0,cp,t,id,true)&&FieldAbilities.playerSkill(0,cp,t,id)){
            skillOrders.push([r,cp.id,id]);skilled=true;break;
          }
        }
      }
    }
    if(raid&&planHullAttack(cp)){attacks++;return}
    const target=[...close,...enemies().sort((a,b)=>a.curhp-b.curhp),...state.troops].find(e=>e.side===1&&targetAlive(e)&&!baseImmune(e)&&canReserveAttack(cp,attackOrigin(cp),e,false));
    if(target&&planAttack(cp,target,target)){attacks++;return}
    if(!moving&&!skilled&&planGuard(cp))guards++;
  }
  while(state.winner===null){
    if(state.phase==='command'&&state.round>ordered){
      if(!canToggleReady())throw Error('Ready unavailable at round '+state.round);
      if(state.round>=2&&state.round<=11){
        if(state.deposits[0]===delivery)opening.emptyRounds.push(state.round-1);
        delivery=state.deposits[0];
      }
      if(state.round===11)Object.assign(opening,{r11:true,bank:state.corium[0],captainCost:deployCost(0,captain),captainInHand:state.hand.includes(captain)});
      supply();issue();units().forEach(advance);
      state.ready[0]=true;ordered=state.round;
    }
    tick(BATTLE_STEP);
    if(opening.firstDelivery===null&&state.deposits[0]>0){
      opening.firstDelivery=Number(state.elapsed.toFixed(3));
      opening.firstDeliveryRound=state.round;
    }
  }
  return {team,stage:n,order,seed,site,deck,hand,opening,enemy,enemyDeck,moves,attacks,guards,deployed,
    spent:state.coriumSpent,deposits:state.deposits,rich:state.richDeposits,hp:state.carrierHP,
    winner:state.winner,round:state.round,score:state.corium,reason:state.endReason,
    issued,skillOrders,commander:state.commanders[0],upgrades:state.upgrades[0],objective:CampaignMissions?.progress(state).done,enemySniper:state.captains.some(u=>u.side===1&&u.role==='저격')};
}
