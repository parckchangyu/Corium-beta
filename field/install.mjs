import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';

// Inject identical policies in the match engine and its fixed snapshot. All
// public-board reads are made at planning time. No extra ticks or resources.
function doctrine(){
  function regular260(){
    return state.matchMode==='campaign'&&!state.rival&&(storyBattle()||!state.campaignDifficulty);
  }
  function watch260(side){
    if(!regular260())return false;
    // A two-cell patrol is helpful against a committed raid. Recalling
    // a healthy raiding party to chase a distant miner exposes both lanes.
    const hostile=state.teams[1-side]==='monarch'&&state.round<=12;
    const weak=state.carrierHP[side]<=state.carrierMaxHP*.70;
    return state.teams[side]==='black_comet'&&(storyBattle()||weak)||hostile&&storyBattle();
  }
  function bank260(side){
    if(!regular260()||state.teams[side]!=='union'||state.round<16||activeTroops(side).length<4)return false;
    const amount=state.corium[side];
    if(storyBattle()&&activeTroops(side).length<6&&amount<CFG.goal*.52)return false;
    return amount>=CFG.goal*.52||amount>=CFG.goal*.30&&amount+6*state.deposits[side]/(state.round-1)>=CFG.goal;
  }
  function role260(side,id,field,guard){
    const u=unitById(id),same=field.filter(a=>a.role===u.role).length;
    const ranged=u.rng>1&&!field.some(a=>a.rng>1);
    const cover=u.role==='수호'||u.role==='제어';
    const breakLine=state.captains.some(a=>a.live&&a.side!==side&&a.role==='지원');
    return (guard&&cover?3:0)+(guard&&ranged?1:0)+(breakLine&&ranged?1:0)
      +(field.length&&ranged?.65:0)-(same?.8:0)-(u.role==='지원'&&!field.length?.6:0);
  }
  function trade260(side){
    if(state.phase!=='command'||!handEligible(side))return;
    const hand=side?state.enemyHand:state.hand,pile=side?state.enemyLibrary:state.library;
    const cash=state.corium[side],fee=handPrice(side);
    const field=state.captains.filter(u=>u.live&&u.side===side);
    if(field.length>=3||!border(state.site[side]).some(t=>deploymentCell(side,t)))return;
    const own=id=>canRedeploy(side,id)&&deployCost(side,id)<=cash;
    const guard=!!dockAlarm(side);
    const cover=id=>['수호','제어'].includes(unitById(id).role);
    const need=guard&&!field.some(u=>cover(u.id))&&!hand.some(id=>own(id)&&cover(id));
    if(hand.some(own)&&!need)return;
    // A paid exchange must expose a usable reserve and leave a recruit's
    // price untouched. At most one paid exchange per battle, never on spec.
    if(fee&&(state.handExchanges[side]>=2||!guard||state.corium[side]>=CFG.goal*.8||bank260(side)))return;
    if(pile.some(id=>own(id)&&(!need||cover(id))&&deployCost(side,id)+fee+(fee?state.economy.recruitCost:0)<=cash))
      swapFullHand(side);
  }
  // Arrival of the second escort, earliest supply interdiction, cap on
  // aim accuracy. The first lesson and the second mission retain their clocks.
  const pacing260=[
    [0,15,.53],[0,10,.60],[10,9,.68],[8,8,.76],[5,7,.87],
    [0,14,.53],[0,9,.60],[9,8,.70],[6,7,.80],[5,7,.86],
    [0,13,.49],[0,9,.58],[10,8,.66],[6,7,.77],[4,7,.88],
    [0,12,.53],[0,8,.60],[11,8,.64],[5,7,.82],[4,6,.90]
  ];
  function pace260(plan){
    if(!storyBattle()||!plan.profile.mission)return plan;
    const step=pacing260[state.stageId-1];
    if(!step)return plan;
    const [second,cut,accuracy]=step,m=plan.profile.mission;
    if(m>1&&plan.mode!=='defend'&&watch260(1)){
      const alarm=dockAlarm(1);
      if(alarm){
        plan.mode='defend';plan.dockWatch=alarm.threats;
        plan.profile.escorts=Math.max(plan.profile.escorts,alarm.slots);
      }
    }
    if(plan.mode==='defend')return plan;
    plan.profile.accuracy=accuracy;
    if(second&&state.round<second)plan.profile.escorts=Math.min(plan.profile.escorts,1);
    // Leave room to withdraw before a second burst in the regional final.
    if(m===5&&state.round<cut&&plan.mode==='raid'&&state.captains.some(c=>c.side===0&&c.live))plan.mode='contest';
    const freight=activeTroops(0).filter(t=>t.carry>0&&!inHomeBerth(t));
    const ahead=state.corium[0]-state.corium[1]>=CFG.goal*.09;
    const support=state.captains.some(c=>c.live&&c.side===0&&c.role==='지원');
    // When a support formation has established a public economy lead,
    // contest its convoy and supply a fourth miner instead of chasing tanks.
    if(m>1&&support&&ahead&&state.round>=cut&&activeTroops(0).length>=4)
      plan.profile.crew=Math.max(4,plan.profile.crew);
    if(state.round>=cut&&m>1&&freight.length&&(ahead||support&&freight.length>=2)&&
      plan.mode!=='raid'&&plan.mode!=='bank'&&(state.round-cut)%5<2){
      const lane=plan.route.find(l=>l.cargo>0);
      if(lane){plan.mode='contest';plan.target=lane.i;plan.pressure=true;plan.freight260=true}
    }
    return plan;
  }
}
export function adapt260(source){
  if(source.includes('function pace260('))return source;
  function patch(needle,value){
    if(source.split(needle).length!==2)throw Error('Strategy anchor '+needle);
    source=source.replace(needle,()=>value);
  }
  const helpers=String(doctrine);
  patch('function storyBudget(side){',helpers.slice(helpers.indexOf('{')+1,-1)+'\nfunction storyBudget(side){');
  patch('const bank=balance>=CFG.goal*.8','const bank=bank260(side)||balance>=CFG.goal*.8');
  patch('const plan=StoryOrders.orders(assessCampaign()),','const plan=pace260(StoryOrders.orders(assessCampaign())),');
  patch('const slots=austere?Math.min(planned,1):planned;',`const slots=austere?Math.min(planned,1):plan.profile.mission===5&&storyBattle()&&mode!=='defend'&&state.round<pacing260[state.stageId-1][0]?Math.min(1,planned):planned;`);
  patch('while(active().length<slots&&','if(storyBattle()&&!save&&active().length<slots)trade260(1);\n  while(active().length<slots&&');
  patch('affordable.sort((a,b)=>featured(b)-featured(a)||affinity(b)-affinity(a));',`const priority=id=>featured(id)*2+affinity(id)+(storyBattle()&&(mode==='defend'||profile.mission>=3&&active().length)?role260(1,id,active(),mode==='defend'):0);
      affordable.sort((a,b)=>priority(b)-priority(a));`);
  patch('if(gap>1&&!canFire)continue;',`if(gap>(watch260(side)?2:1)&&!canFire)continue;`);
  patch("if(!landed&&!(fleet==='monarch'", "if(!landed&&!(watch260(side)&&threats.length)&&!(fleet==='monarch'");
  patch('roll(17)>campaignProfile().accuracy', 'roll(17)>(storyBattle()&&plan?.profile?.mission?plan.profile.accuracy:campaignProfile().accuracy)');
  patch('if(state.round===1&&state.phase===\'command\'&&!handPrice(side)', `if(regular260()){
    if(!campaignSeat(side)){
      if(!storyBattle()&&state.round===1&&!handPrice(side)&&handEligible(side)&&
         !(side?state.enemyHand:state.hand).some(id=>deployCost(side,id)<=state.corium[side]))swapFullHand(side);
      else trade260(side);
    }
  }else if(state.round===1&&state.phase==='command'&&!handPrice(side)`);
  patch('const bank=policy?.bank||state.round>=20','const bank=policy?.bank||bank260(side)||state.round>=20');
  patch('if(policy&&(alarm||policy.overextended)){',`if(regular260()&&!policy&&alarm&&state.carrierHP[side]<state.carrierMaxHP*.55){
      const rank=key=>role260(side,key,alive(),alarm);
      id=hand.filter(legal).sort((a,b)=>rank(b)-rank(a))[0];
    }else if(policy&&(alarm||policy.overextended)){`);
  patch('if(m===2)return convoyOrders250(plan,index);',`if(plan.freight260&&index>0)return {...plan,mode:'escort',target:null,pressure:false,intercept:false};
      if(m===2)return convoyOrders250(plan,index);`);
  return source;
}
export async function installStrategy260(root){
  for(const name of ['campaign-study.js','territos/battle-v15.js']){
    const file=join(root,name);
    await writeFile(file,adapt260(await readFile(file,'utf8')));
  }
}
