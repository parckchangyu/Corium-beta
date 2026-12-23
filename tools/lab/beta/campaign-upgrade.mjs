import {readFile} from 'node:fs/promises';
const local=name=>readFile(new URL(name,import.meta.url),'utf8');

// Keep the ordinary difficulty roll, movement costs and order validators.
// The fallback scorer handles a blocked exit or an exhausted garrison.
export function installDockDefense(s,one){
  s=one(s,'  for(const path of movementRoutes(cp,false).values()){',`  const routes=movementRoutes(cp,false);
  if(plan?.dockWatch)chosen=StoryOrders.coverDock(cp,plan.dockWatch,routes);
  for(const path of chosen?[]:routes.values()){`);
  // The optional ally-cover adapter must not replace a reserved dock shot
  // with a stationary guard. Older simulation fixtures omit that adapter.
  if(s.includes('function holdForAlly('))
    s=one(s,"  if(!raid&&chosen.attack?.kind!=='carrier'&&","  if(!plan?.dockWatch&&!raid&&chosen.attack?.kind!=='carrier'&&");
  return one(s,"  if(chosen.attack?.kind==='carrier'){planHullAttack(cp);return}",`  if(chosen.attack?.kind==='cover'){planAttack(cp,chosen.attack.to);return}
  if(chosen.attack?.kind==='carrier'){planHullAttack(cp);return}`);
}

// The planner is shared with the what-if worker. The counters below are
// transient and opt-in for real campaign launches, never part of a save.
export async function installCampaignUpgrade(patch,one){
  function battle(s){
    s=installDockDefense(s,one);
    const change=(a,b)=>{s=one(s,a,b)};
    change('    if(inHomeBerth(cp,at)){\n      if(score>best)',`    if(inHomeBerth(cp,at)){
      // In a prolonged losing standoff, assess the same approach cost on
      // the dock as in the field. No funds, actions or damage are changed.
      if(plan?.breakout&&opponents.length){
        const foe=opponents.slice().sort((a,b)=>attackDistance(a,at)-attackDistance(b,at)||a.curhp-b.curhp||a.id.localeCompare(b.id))[0];
        if(!basicAttackInRange(at,foe,range)||!basicAttackSight(at,foe,false,null,cp)){
          const steps=approach.get(foe)[key];
          score-=Math.max(1,steps<0?64:steps)*1.3;
        }
      }
      if(score>best)`);
    // Give the featured marksman a real deployment opportunity. No opening
    // hand manipulation, special draw or free reinforcement.
    change('    const spot=border(state.site[1]).find(p=>deploymentCell(1,p));',`    if(profile.mission&&state.matchMode==='campaign'&&!state.rival){
      const featured=id=>Number(unitById(id).role==='저격'&&!active().some(u=>u.role==='저격'))*2+
        Number(state.round>=8&&id===state.squadIds[1][0]);
      affordable.sort((a,b)=>featured(b)-featured(a));
    }
    const spot=border(state.site[1]).find(p=>deploymentCell(1,p));`);
    change('  state.coriumSpent=[0,0];state.plundered=[0,0];',`  state.coriumSpent=[0,0];state.plundered=[0,0];
  if(scenario.campaignMission&&state.matchMode==='campaign'&&!scenario.rival){
    state.missionStats={front:0,safe:0,sails:0,guard:0,predictions:0,rocks:0,resonance:new Set(),convoy:0,origins:new Set()};
  }`);
    change('    state.site[e.side]=e.site;',`    if(state.missionStats&&e.side===0&&e.site!==from)state.missionStats.sails++;
    state.site[e.side]=e.site;`);
    change('    RegionEnvironment.finish();',`    if(state.missionStats){
      const allies=state.captains.filter(u=>u.live&&u.side===0);
      const front=allies.filter(u=>!inHomeBerth(u)).length;
      state.missionStats.front=Math.max(state.missionStats.front,front);
      if(front&&state.environment.warning&&!allies.some(u=>RegionEnvironment.inside(u)))state.missionStats.safe++;
    }
    RegionEnvironment.finish();`);
    change('      t.carry=coriumMineYield(t.mine);',`      t.carry=coriumMineYield(t.mine);
      if(state.missionStats&&t.side===0&&state.environment.kind==='vein'&&t.mine===state.environment.current)state.missionStats.resonance.add(t.mine);`);
    change('        if(t.cargoOrigin===0)state.richDeposits[t.side]+=t.carry;',`        if(t.cargoOrigin===0)state.richDeposits[t.side]+=t.carry;
        if(state.missionStats&&t.side===0&&Number.isInteger(t.cargoOrigin))state.missionStats.origins.add(t.cargoOrigin);`);
    change('      if(hit.source.id&&hit.source.side!==target.side)hit.source.damageDealt=',`      if(state.missionStats&&actual>0&&hit.source.side===0&&target.side===1){
        if(hit.result==='intercept')state.missionStats.guard++;
        if(hit.result==='predicted'&&target.id&&!hit.spread)state.missionStats.predictions++;
      }
      if(hit.source.id&&hit.source.side!==target.side)hit.source.damageDealt=`);
    change('    if(source.id&&target.id&&source.side!==target.side)source.eliteKills=',`    if(state.missionStats&&source.side===0&&target.side===1&&!target.id&&target.carry>0)state.missionStats.convoy++;
    if(source.id&&target.id&&source.side!==target.side)source.eliteKills=`);
    change('        RegionEnvironment.hitRock(outcome.rock);',`        RegionEnvironment.hitRock(outcome.rock);
        if(state.missionStats&&cp.side===0&&outcome.rock.hp<=0)state.missionStats.rocks++;`);
    return s;
  }
  for(const file of ['territos/battle-v15.js','campaign-study.js'])await patch(file,battle);
  const [missions,css]=await Promise.all([local('campaign-missions.js'),local('campaign-missions.css')]);
  await patch('territos/v17/shell.js',s=>{
    s=one(s,'function launchCampaign(){',missions+'\nfunction launchCampaign(){');
    return one(s,'<table class="matchTotals">','${CampaignMissions.result(state)}<table class="matchTotals">');
  });
  await patch('beta-portal.css',s=>s+'\n'+css);
}
