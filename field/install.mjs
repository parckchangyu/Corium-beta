import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';

function once(src,anchor,value){
  if(src.split(anchor).length!==2)throw Error('301 campaign anchor '+anchor);
  return src.replace(anchor,()=>value);
}

// A loaded trooper can be on the road between mines. Assign it to at most
// one nearby work face, by distance then mine number. Never read its orders.
function exposedLane301(route,freight){
  const totals=new Map();
  for(const t of freight){
    if(t.carry<=0||baseImmune(t))continue;
    let index=-1,near=2;
    for(const {i} of route){
      const gap=Math.min(...state.mineFaces[i].map(p=>attackDistance(t,p)));
      if(gap<near||gap===near&&i<index){index=i;near=gap}
    }
    if(index>=0)totals.set(index,(totals.get(index)||0)+t.carry);
  }
  let best=null,amount=0;
  for(const lane of route){
    const load=totals.get(lane.i)||0;
    if(load>amount){best=lane;amount=load}
  }
  return best;
}
export function adapt301(src){
  if(src.includes('function exposedLane301('))return src;
  // Only the automatic pilot of the starter deck uses this extra check.
  // The usual late-game budget, recruit price and capacity still apply.
  src=once(src,'const amount=state.corium[side];\n    if(storyBattle()&&activeTroops',
    `if(side===0&&storyBattle()&&state.stageId>=11&&state.stageId<=13&&
       state.environment.kind==='vein'&&activeTroops(side).length<8)return false;
    const amount=state.corium[side];
    if(storyBattle()&&activeTroops`);
  src=once(src,'function pace260(plan){',exposedLane301.toString()+'\n  function pace260(plan){');
  // On each regional fourth mission a visible support convoy can outgrow
  // the garrison. Reinvest using the normal paid economy, then stop at R21.
  src=once(src,'if(state.round>=cut&&m>1&&freight.length',
    `if(m===4&&state.round>=cut&&state.round<=20&&support&&activeTroops(0).length>=5&&
       plan.mode!=='bank'&&plan.mode!=='raid')plan.profile.crew=Math.max(6,plan.profile.crew);
    if(state.round>=cut&&m>1&&freight.length`);
  src=once(src,'const lane=plan.route.find(l=>l.cargo>0);',
    `const lane=m===4?exposedLane301(plan.route,freight):plan.route.find(l=>l.cargo>0);
      if(m===4&&lane)plan.intercept=true;`);
  return src;
}
export async function installCampaign301(root){
  for(const name of ['campaign-study.js','territos/battle-v15.js']){
    const file=join(root,name);
    await writeFile(file,adapt301(await readFile(file,'utf8')));
  }
}
