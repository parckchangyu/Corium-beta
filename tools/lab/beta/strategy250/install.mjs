import assert from 'node:assert/strict';

// One policy for the packaged field and the independent campaign runner.
// The latter buys and directs the player seat through AIplan. No player
// click, starter, hand, reward, combat stat or initial resource is changed.
const tactics=`
function campaignRole250(role,faction,mode,field){
  // Only visible allies and the AI's own affordable hand affect deployment.
  if(mode==='defend'&&role==='수호')return 3;
  const has=key=>field.some(u=>u.role===key);
  if(faction==='union')return Number(role===(has('수호')?'화력':'수호'));
  if(faction==='black_comet')return Number(role===(mode==='raid'?'돌격':'제어'));
  if(faction==='astra')return Number(role==='지원'&&field.length>0&&!has('지원'));
  if(faction==='monarch')return Number(role==='돌격'&&!has('돌격'));
  return 0;
}
function convoyOrders250(plan,index){
  // R6–8: intercept exposed cargo. R9–11: one scout can make a raid.
  // The next six-round cycle requires a new public trigger. A local guard
  // stays with the convoy even when the other unit takes the opening.
  const r=state.round;
  if(plan.mode==='defend')return plan;
  if(!index&&r>=9&&plan.mode==='raid'&&(r-9)%6<3)return plan;
  if(!index&&r>=6&&plan.pressure&&(r-6)%6<3)return {...plan,mode:'contest'};
  return {...plan,mode:'escort',target:null,pressure:false,intercept:false};
}
`;

export async function installStrategy250(read,write){
  const output=new Map();
  for(const file of ['territos/battle-v15.js','campaign-study.js']){
    let body=await read(file);
    function patch(before,after){
      assert.equal(body.split(before).length,2,file+' 250 strategy anchor '+before);
      body=body.replace(before,()=>after);
    }
    patch('function storyBudget(side){',tactics+'function storyBudget(side){');
    patch('const first=mission===2?regions[state.environment.kind].scout:step.first;',
      'const first=mission===2?(storyBattle()?4:regions[state.environment.kind].scout):step.first;');
    patch('if(state.round>=(storyBattle()?9:5)&&crew.length>=5)plan.profile.escorts=2;',
      'if(state.round>=(storyBattle()?18:5)&&crew.length>=5)plan.profile.escorts=2;');
    patch('if(state.round>=raidAt+4)plan.profile.escorts=2;',
      'if(state.round>=raidAt+4&&(!storyBattle()||mission!==2))plan.profile.escorts=2;');
    patch('function forUnit(plan,index){',`function forUnit(plan,index){
    if(storyBattle()){
      const m=plan.profile.mission;
      if(m===2)return convoyOrders250(plan,index);
      // Introduce a second front without doubling mine suppression.
      if(m===3&&index>0&&plan.mode==='contest'&&plan.pressure)
        return {...plan,mode:'escort',target:null,pressure:false,intercept:false};
      // A late probe by one scout is possible on an empty approach. Home
      // defence, active central pressure and the finale's clock take priority.
      if(m===4&&index===0&&plan.mode==='contest'&&!plan.pressure&&
        state.round>=12&&state.round%6<2){
        const dock=border(state.site[0]);
        if(!state.captains.some(u=>u.live&&u.side===0&&dock.some(p=>attackDistance(p,u)<=1)))
          return {...plan,mode:'raid'};
      }
    }`);
    patch('if(!attack||state.carrierHP[1-cp.side]<2*cp.atk){',
      'if(!(plan?.profile?.mission===2&&storyBattle()&&!raid)&&(!attack||state.carrierHP[1-cp.side]<2*cp.atk)){');
    const scoring="if(preference&&attack?.kind!=='carrier')score+=preference(at,attack,exposed);";
    patch(scoring,scoring+`
    if(plan?.mode==='escort'&&allies.length)
      score-=Math.max(0,Math.min(...allies.map(u=>attackDistance(u,at)))-1)*3.7;`);
    patch('const slots=(profile.level===1&&state.round<4?0:profile.escorts)+Number(lastReserve||profile.level===10&&mode===\'raid\');',
      `const planned=(profile.level===1&&state.round<4?0:profile.escorts)+Number(lastReserve||profile.level===10&&mode==='raid');
  // Near insolvency keep one intercepting squad in play and reserve a
  // recruit. Never limit an emergency screen or the finale's raid itself.
  const austere=storyBudget(1)?.overextended&&mode!=='defend'&&mode!=='raid';
  const slots=austere?Math.min(planned,1):planned;`);
    patch('if(!save){\n    const waiting=active().length<slots?hand():[];',
      'if(!save&&!austere){\n    const waiting=active().length<slots?hand():[];');
    patch('affordable.sort((a,b)=>featured(b)-featured(a));',`const affinity=id=>profile.mission>=3&&storyBattle()?
        campaignRole250(unitById(id).role,state.teams[1],mode,active()):0;
      affordable.sort((a,b)=>featured(b)-featured(a)||affinity(b)-affinity(a));`);
    // The reference pilot used to predict the adjacent dock even for a
    // stationary rifle already in firing range. Aim where it actually stands.
    patch('threats.push({x:enemy.x,y:enemy.y,hp:enemy.curhp,aim,aboard:gap===0,canFire});',
      `const firing=storyBattle()&&canFire;
    threats.push({x:enemy.x,y:enemy.y,hp:enemy.curhp,aim:firing?tilePosition(enemy):aim,aboard:gap===0,canFire,firing});`);
    patch('const id=hand.find(key=>canRedeploy(side,key)&&deployCost(side,key)<=state.corium[side]);',`const legal=key=>canRedeploy(side,key)&&deployCost(side,key)<=state.corium[side];
    let id=hand.find(legal);
    if(policy&&(alarm||policy.overextended)){
      const score=key=>campaignRole250(unitById(key).role,state.teams[side],alarm?'defend':'contest',alive())
        -deployCost(side,key)/(alarm?500:150);
      id=hand.filter(legal).sort((a,b)=>score(b)-score(a))[0];
    }`);
    output.set(file,body);
  }
  const shell='territos/v17/shell.js';
  let ui=await read(shell);
  for(const [old,next] of [
    ['적 기지를 압박해 수비를 끌어내고 중앙을 차지하세요','중앙을 압박하고 12R부터 기지 옆을 지키세요'],
    ['바위로 길이 좁아지면 수송대를 두 길로 나누세요','수송대를 나누고 12R부터 빈 기지를 경계하세요'],
    ['적이 공명을 따라올 때 빈 수송로를 노리세요','공명을 쫓아도 12R부터 기지에 한 기를 남기세요'],
    ['맥동을 피해 우회하는 적의 수송로를 끊으세요','우회로를 끊고 12R부터 기지 측면을 지키세요']
  ]){
    assert.equal(ui.split(old).length,2,'fourth mission briefing: '+old);
    ui=ui.replace(old,next);
  }
  output.set(shell,ui);
  for(const [name,body] of output)await write(name,body);
}
