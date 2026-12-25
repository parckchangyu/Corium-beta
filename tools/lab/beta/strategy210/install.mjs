import assert from 'node:assert/strict';

// Both branches of this policy issue normal paid orders. The reference pilot
// only participates in automated campaign runs. Handlers for taps and manual
// purchases, equal-seat LAB games, rivals and training never use the policy.
const policy=`
function storyBattle(){
  return state.matchMode==='campaign'&&state.campaignDifficulty&&!!state.missionStats&&!state.rival;
}
function storyBudget(side){
  if(!storyBattle())return null;
  const balance=state.corium[side],income=state.deposits[side]/Math.max(1,state.round-1);
  // Never count carried ore as a deposit. Bank when four average rounds could
  // close the game, and keep paying for emergency cover at a threatened dock.
  const bank=balance>=CFG.goal*.8||balance>=CFG.goal*.6&&balance+income*4>=CFG.goal;
  const grow=!bank&&state.round<=19&&balance<CFG.goal*.65;
  const overextended=state.round>=12&&balance<state.corium[1-side]&&state.deposits[side]<state.coriumSpent[side]+CFG.goal*.25;
  return {bank,grow:grow&&!overextended,crew:overextended?7:grow?13:11,overextended};
}
`;
export async function installStrategy210(read,write){
  const patches=new Map();
  for(const file of ['territos/battle-v15.js','campaign-study.js']){
    let body=await read(file);
    function patch(before,after){
      assert.equal(body.split(before).length,2,file+' strategy anchor: '+before);
      body=body.replace(before,()=>after);
    }
    const orders='function campaignOrders(interdict){';
    patch(orders,policy+orders);
    patch("const save=mode==='bank';",
      "const save=mode==='bank'||(mode!=='defend'&&storyBudget(1)?.bank);");
    patch('const slots=Math.min(3,1+Math.floor(level/3)),crewGoal=15;',
      'const policy=storyBudget(side);\n  const slots=Math.min(3,1+Math.floor(level/3)),crewGoal=policy?.crew??15;');
    patch('const bank=state.round>=20&&state.corium[side]>=1100;',
      'const bank=policy?.bank||state.round>=20&&state.corium[side]>=1100;');
    patch('if(!bank&&count<crewGoal&&count>=troopCapacity(side)',
      'if(!bank&&(!policy||policy.grow)&&count<crewGoal&&count>=troopCapacity(side)');
    patch('if(count<Math.min(troopCapacity(side),crewGoal)&&budget()>=recruit)',
      'if((!policy||count<3||(!policy.bank&&(!bank||count<7)))&&count<Math.min(troopCapacity(side),crewGoal)&&budget()>=recruit)');
    patch('if(!bank&&escorts&&count>=3){','if(!bank&&(!policy||policy.grow)&&escorts&&count>=3){');
    // Let the escort lesson play out before sending a second interceptor.
    patch('if(state.round>=5&&crew.length>=5)plan.profile.escorts=2;',
      'if(state.round>=(storyBattle()?9:5)&&crew.length>=5)plan.profile.escorts=2;');
    // A shooter with a clear line to the hull is a real threat even when the
    // berth itself is empty. Focus its occupied tile over predicting a landing.
    patch('if(gap>2)continue;\n      threats.push({x:u.x,y:u.y,hp:u.curhp,aim,aboard:gap===0});',
      `const firing=mission>1&&!!carrierAim(u,1,u);
      if(gap>2&&!firing)continue;
      threats.push({x:u.x,y:u.y,hp:u.curhp,aim:firing?tilePosition(u):aim,aboard:gap===0,firing});`);
    patch('const landed=threats.filter(t=>t.aboard).length;',
      'const landed=threats.filter(t=>t.aboard||t.firing&&state.carrierHP[1]<state.carrierMaxHP).length;');
    patch('const score=(ready?18:0)+(t.aboard?13:0)',
      'const score=(ready?18:0)+(t.firing?16:t.aboard?13:0)');
    patch('if(campaignSeat(cp.side)&&roll(17)>campaignProfile().accuracy){',
      'const hullUnderFire=storyBattle()&&state.carrierHP[1]<state.carrierMaxHP&&plan?.dockWatch?.some(u=>u.firing);\n  if(campaignSeat(cp.side)&&!hullUnderFire&&roll(17)>campaignProfile().accuracy){');
    patch('if(mission===2)scoutConvoy(plan,raidAt);',
      'if(mission===2&&(!storyBattle()||state.round>=6))scoutConvoy(plan,raidAt);');
    patch('const raidAt=mission===1?10:7;',
      'const raidAt=mission===1?10:storyBattle()?9:7;');
    patch('if(m<2||plan.mode===', 'if(m<2||m===2&&storyBattle()&&round<6||plan.mode===');
    patch('for(const [i,r] of risk.entries())setMineRoute(side,i,r<=safest+1);',
      `if(storyBudget(side)?.overextended){
      // When stuck in a losing reinvestment loop, keep a short lane instead of
      // distributing the whole crew across all three mines under pressure.
      const steps=mineDistancesFromDock(side);
      const nearest=steps.indexOf(Math.min(...steps.slice(1)),1);
      const open=risk.map((r,i)=>Number.isFinite(steps[i])&&(i===nearest||r<=safest+1&&i===0));
      if(!open.some(Boolean))open[risk.indexOf(safest)]=true;
      for(const [i,on] of open.entries())setMineRoute(side,i,on);
    }else for(const [i,r] of risk.entries())setMineRoute(side,i,r<=safest+1);`);
    patch('From round seven, an exposed group','After the opening, an exposed group');
    patches.set(file,body);
  }
  for(const [file,body] of patches)await write(file,body);
}
