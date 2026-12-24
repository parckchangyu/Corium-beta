// Install the same decisions in the local match, study worker and room host.
// Resolve from current positions only. Do not read hidden enemy orders.
function isAutomatic(id){return id==='C09'||id==='C01'||id==='FA03'||id==='FB04'||id==='SA01'}
function evadeTarget(u){
  if(!u?.live||state.phase!=='action')return null;
  const cells=SeasonActives.evasionCells(u).filter(p=>valid(u.side,u,p,'C09'));
  if(!cells.length)return null;
  // Troopers attack other troopers only. Their bodies still occupy cells.
  const foes=state.captains.filter(v=>v.live&&v.side!==u.side&&!inHomeBerth(v))
    .map(v=>({v,range:stat(v,'rng')}));
  let best=null,margin=-Infinity,risk=Infinity;
  for(const p of cells){
    let gap=8,exposed=false;
    for(const {v,range} of foes){
      // Ignore the departing unit as a screen, including on sniper rays.
      if(basicAttackInRange(v,p,range)&&basicAttackSight(v,p,false,null,v,u)){
        exposed=true;break;
      }
      gap=Math.min(gap,attackDistance(v,p)-range);
    }
    if(exposed)continue;
    const danger=SeasonActives.evadeDanger(u,p,[]);
    if(danger<risk||danger===risk&&gap>margin){best=p;risk=danger;margin=gap}
  }
  // The caller elected to spend the skill. If every exit is exposed,
  // sample the full legal set exactly once using the match's own RNG.
  return best||cells[Math.floor(Math.random()*cells.length)];
}
// Same read-only impact calculation as a skill forecast. Never settle a
// speculative hit or spend a shield to find a drain target.
function drainValue(u,v,raw,hp){
  const strength=k=>SeasonActives.current(v,k)?.strength||0;
  const armor=v.id?defenseOnHit(v):Math.min(.6,state.upgrades[v.side][0]*.02);
  const power=raw*(1-armor)*(v.id?1:state.economy.trooperCombat.eliteDamageTakenPercent/100);
  let loss=impact(u,v,power,null,true);
  if(v.id&&berthProtection(v))loss*=.5;
  loss*=1+strength('mark');
  loss*=1-strength('cover');
  return recoveryAmount(u,Math.max(0,Math.min(hp,loss-strength('shield')))*.5);
}
function quickTarget(u,id){
  if(!u?.live||state.phase!=='action'||!isAutomatic(id))return null;
  if(id==='C09')return evadeTarget(u);
  const skill=skillFor(u,id);
  if(!skill||!['READY','TARGETING'].includes(status(u,id).name))return null;
  const power=stat(u,'atk')*skill.power;
  let pick=null,top=-1,least=Infinity;
  for(const v of [...state.captains,...state.troops]){
    if(!valid(u.side,u,v,id))continue;
    const hp=v.id?v.curhp:v.hp;
    const rank=id==='FB04'?Math.min(power,SeasonActives.current(v,'shield')?.strength||0):
      id==='SA01'?drainValue(u,v,power,hp):id==='C01'?Number(!!v.id):
      Number(!!(SeasonActives.current(v,'bind')||SeasonActives.current(v,'mark')));
    const health=id==='FA03'?hp/Math.max(1,v.id?v.hp:v.maxhp):hp;
    if(rank>top||rank===top&&health<least){pick=v;top=rank;least=health}
  }
  return pick;
}
export async function installDodgeRules(patch,one){
  function abilities(s){
    const anchor='  function playerSkill(side,u,target,id){';
    s=one(s,anchor,[isAutomatic,evadeTarget,drainValue,quickTarget].map(f=>f.toString()).join('\n')+'\n'+anchor+`
    if(isAutomatic(id)){
      if(side!==u?.side||state.phase!=='action')return false;
      target=quickTarget(u,id);
      if(!target)return false;
    }`);
    s=one(s,'  function request(side,u,target,id){',`  function request(side,u,target,id){
    if(isAutomatic(id))return playerSkill(side,u,null,id);`);
    s=one(s,"    if(s.effect==='evade')return playerSkill(side,u,target,s.id);",'');
    s=one(s,"if(s.effect==='evade'&&(planning||state.phase!=='action'||SeasonActives.current(u,'bind')))",
      "if(isAutomatic(s.id)&&(planning||state.phase!=='action'||s.effect==='evade'&&SeasonActives.current(u,'bind')))");
    return one(s,'return {definitions,hasPassive:', 'return {isAutomatic,evadeTarget,quickTarget,definitions,hasPassive:');
  }
  function actives(s){
    s=one(s,'ai,targetAt,evasionCells};','ai,targetAt,evasionCells,evadeDanger};');
    s=one(s,"if(best&&risk-lowest>=1)FieldAbilities.playerSkill(u.side,u,best,'C09');",
      "if(best&&risk-lowest>=1)FieldAbilities.playerSkill(u.side,u,null,'C09');");
    s=one(s,'      if(u.commandComplete)continue;',`      if(u.commandComplete&&(state.phase!=='action'||
        !u.activeSkills.some(id=>id!=='C09'&&FieldAbilities.isAutomatic(id))))continue;`);
    const check="        if(FieldAbilities.status(u,base.id,true).name!=='READY')continue;";
    return one(s,check,`        if(FieldAbilities.isAutomatic(base.id)){
          if(base.id!=='C09'&&state.phase==='action'&&FieldAbilities.playerSkill(u.side,u,null,base.id))break;
          continue;
        }
        if(u.commandComplete)continue;
`+check);
  }
  await patch('territos/factions/abilities.js',abilities);
  await patch('territos/factions/actives.js',actives);
  await patch('campaign-study.js',s=>actives(abilities(s)));
}
