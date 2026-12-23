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
const makeEngine=compileFunction(`
function renderMenu(){}function updateHUD(){}function uiSound(){}function showOutcomePopup(){}
${source}
return {teams:Object.keys(SQUAD_STARTERS),simulate:${simulate.toString()}};
`,['Math','seeded','document','performance','window','setTimeout']);
const engine=makeEngine(Object.create(Math),seeded,{getElementById:()=>element},{now:()=>0},{},()=>{});
const teams=values.teams==='all'?engine.teams:values.teams.split(',');
const stages=values.stages==='first'?[1,6,11,16]:values.stages==='all'?Array.from({length:20},(_,i)=>i+1):values.stages.split(',').map(Number);
const orders=values.orders.split(','),count=Number(values.seeds);
if(!Number.isInteger(count)||count<1||teams.some(t=>!engine.teams.includes(t))||
   stages.some(n=>!Number.isInteger(n)||n<1||n>20)||orders.some(o=>!['idle','active','skip'].includes(o)))
  throw Error('Expected a positive --seeds count, known --teams, --stages 1 to 20, and --orders idle,active,skip');
if(!values.raw)console.log('team,stage,order,seeds,wins,draws,losses,objective,enemySniper');
for(const team of teams)for(const n of stages)for(const order of orders){
  let wins=0,draws=0,losses=0,objective=0,snipers=0;
  for(let seed=1;seed<=count;seed++){
    const row=engine.simulate(team,n,seed,order);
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
  const enemyDeck=CampaignMissions?CampaignMissions.plan(n,enemy).deck:SQUAD_STARTERS[enemy].slice();
  start({mode:'campaign',teams:[team,enemy],enemyDeck,campaignMission:!!CampaignMissions});
  const site=state.site[0],hand=state.hand.slice();
  // The first two cards and the first open berth are used before tick 1.
  // Ties in price retain opening hand order. No rerolls or extra funds.
  const id=order==='skip'?null:hand.slice().sort((a,b)=>deployCost(0,a)-deployCost(0,b))[0];
  if(id&&!deployElite(0,id,border(site).find(p=>deploymentCell(0,p))))
    throw Error('Cannot deploy '+id+' on '+team+' stage '+n+' seed '+seed);
  if(order==='active')setMineRoute(0,0,true);
  const cp=state.captains.find(u=>u.side===0);
  let ordered=0,moves=0,attacks=0,guards=0;
  function advance(){
    if(!cp.live)return;
    // Keep the initial small mine. Head for the closest central work tile.
    const steps=buildOreDistances(state.mineFaces[0]);
    const distance=path=>steps[cellKey(path.at(-1)??cp)];
    const route=[...movementRoutes(cp,false).values()].filter(p=>distance(p)>=0)
      .sort((a,b)=>distance(a)-distance(b)||a.length-b.length)[0];
    const moving=route?.length>0&&distance(route)<steps[cellKey(cp)]&&planMove(cp,route.at(-1));
    if(moving)moves++;
    const target=[...state.captains,...state.troops].find(e=>e.side===1&&targetAlive(e)&&!baseImmune(e)&&canReserveAttack(cp,attackOrigin(cp),e,false));
    if(target&&planAttack(cp,target,target)){attacks++;return}
    if(!moving&&planGuard(cp))guards++;
  }
  while(state.winner===null){
    if(state.phase==='command'&&state.round>ordered){
      if(!canToggleReady())throw Error('Ready unavailable at round '+state.round);
      if(order==='active')advance();
      state.ready[0]=true;ordered=state.round;
    }
    tick(BATTLE_STEP);
  }
  return {team,stage:n,order,seed,site,deck,hand,id,enemy,enemyDeck,moves,attacks,guards,
    winner:state.winner,round:state.round,score:state.corium,reason:state.endReason,
    objective:CampaignMissions?.progress(state).done,enemySniper:state.captains.some(u=>u.side===1&&u.role==='저격')};
}
