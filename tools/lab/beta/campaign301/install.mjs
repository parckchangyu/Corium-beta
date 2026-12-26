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
  // React to visible recovery in the last command window, not to faction,
  // the enemy roster, or a support role alone. A fresh threat to the berth
  // takes precedence over further recruitment or an offensive cargo order.
  src=once(src,"if(m>1&&plan.mode!=='defend'&&watch260(1)){",
    `const recovering301=m===4&&state.round>=cut&&state.captains.some(c=>
      c.live&&c.side===0&&!inHomeBerth(c)&&Number.isFinite(c.healedAt)&&
      c.healedAt<=state.elapsed&&state.elapsed-c.healedAt<=CFG.command+10);
    if(recovering301&&plan.mode!=='defend'){
      const home=border(state.site[1]);
      const nearby=state.captains.filter(c=>c.live&&c.side===0&&!inHomeBerth(c)&&
        home.some(p=>attackDistance(c,p)<=1));
      if(nearby.length){
        plan.mode='defend';
        plan.dockWatch=nearby.map(c=>({...tilePosition(c),aim:tilePosition(c),hp:c.curhp,
          aboard:home.some(p=>!dist(c,p)),firing:!!carrierAim(c,1,c)}));
        plan.profile.escorts=Math.max(2,plan.profile.escorts);
      }
    }
    if(m>1&&plan.mode!=='defend'&&watch260(1)){`);
  src=once(src,'if(state.round>=cut&&m>1&&freight.length',
    `if(recovering301&&state.round<=20&&activeTroops(0).length>=4&&
       plan.mode!=='bank'&&plan.mode!=='raid')plan.profile.crew=Math.max(6,plan.profile.crew);
    if(state.round>=cut&&m>1&&freight.length`);
  src=once(src,'const lane=plan.route.find(l=>l.cargo>0);',
    `const lane=recovering301?exposedLane301(plan.route,freight):plan.route.find(l=>l.cargo>0);
      if(recovering301&&lane)plan.intercept=true;`);
  return src;
}
export async function installCampaign301(root){
  for(const name of ['campaign-study.js','territos/battle-v15.js']){
    const file=join(root,name);
    await writeFile(file,adapt301(await readFile(file,'utf8')));
  }
  const ui=join(root,'territos/v17/tactics.js');
  await writeFile(ui,carrier301(await readFile(ui,'utf8')));
  const css=join(root,'beta-portal.css');
  await writeFile(css,(await readFile(css,'utf8'))+'\n#app .carrierDock .mineRoutes [data-mine] .routePhase301{font:700 11px/1.2 system-ui;white-space:nowrap}\n');
  const shell=join(root,'territos/v17/shell.js');
  let menu=await readFile(shell,'utf8');
  menu=once(menu,'공명 광산에 적이 몰리면 다른 광산을 확보하세요','공명 광산이 바뀌어도 가까운 수송로는 유지하세요');
  menu=once(menu,'6R 공명이 옮겨 가도 중앙 호위 · 9R 기습 대비','6R 중앙 호위 · 9R 기습 대비 · 트루퍼 충원');
  await writeFile(shell,menu);
}

// Existing route buttons also identify the two mines indicated by the
// resonance forecast. Recompute on a rotation even if assignments are equal.
function carrier301(source){
  source=once(source,'const key=[carrierPage,count,cap,money,',
    `const vein=storyBattle()&&state.environment.kind==='vein'?state.environment:null;
  const key=[carrierPage,vein?.current,vein?.next,count,cap,money,`);
  source=once(source,'const load=loads[i];',
    `const load=loads[i];
      const phase=vein?.current===i?'공명':vein?.next===i?'다음':'';
      const title=button.querySelector('b');
      title.textContent=(phase?phase+' ':'')+(i+1);
      title.classList.toggle('routePhase301',!!phase);`);
  source=once(source,"button.setAttribute('aria-label',`\${coriumMineName(i)} 경로",
    "button.setAttribute('aria-label',(phase?phase+' · ':'')+`\${coriumMineName(i)} 경로");
  return source;
}
