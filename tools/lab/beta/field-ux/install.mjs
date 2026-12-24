import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import assert from 'node:assert/strict';

const source=name=>readFile(new URL(name,import.meta.url),'utf8');

// All observations stay client-side. The same engine can run with no DOM, no
// observer, and the same simulation / server inputs, outputs, and save format.
export async function installFieldUX(output){
  const patches=new Map();
  async function patch(file,build){
    const path=join(output,file);
    let body=await readFile(path,'utf8');
    function replace(anchor,next){
      assert.equal(body.split(anchor).length,2,file+' field UX anchor: '+anchor);
      body=body.replace(anchor,()=>next);
    }
    build(replace,(anchor,add)=>replace(anchor,anchor+add));
    patches.set(path,body);
  }
  const watch='globalThis.CoriumFieldUX?.';
  const hp='globalThis.CoriumVitals?.add';
  await patch('territos/v17/environment.js',(_,after)=>{
    after('damageReceipt(u).amount+=before-u[key];',hp+'(state,u,u[key]-before);');
  });
  await patch('territos/factions/astra.js',(_,after)=>{
    after('u.curhp+=amount;',hp+'(state,u,amount);');
  });
  await patch('territos/battle-v15.js',(_,after)=>{
    after('const lost=hpBefore-(target.id?target.curhp:target.hp);',hp+'(state,target,-lost);');
    after('t.hp+=recovered;',hp+'(state,t,recovered);');
    after('t.unloadedAt=state.elapsed;',watch+'delivered(state,t);');
    after('source.eliteKills=(source.eliteKills||0)+1;',`
    if(source.id&&!target.id&&source.side!==target.side&&target.carry)${watch}credit(state,source,'stopped',target.carry);`);
    after('if(cp.order.result===result)return;',`
  if(result==='miss')${watch}struggle(state,cp,'06');`);
    after('function planGuard(cp){\n  if(!canPlan(cp)||inOrderBerth(cp))return false;',`
  if(cp.commands?.some(k=>k!=='guard'))${watch}struggle(state,cp,'07');`);
    after('if(!cp.skillStarted)cp.skillStarted=FieldAbilities.request(cp.side,cp,cp.skillTargets[cmd],id);',`
      if(!cp.skillStarted)${watch}struggle(state,cp,'08B');`);
  });
  await patch('territos/factions/actives.js',(_,after)=>{
    after('if(t.id)t.curhp+=n;else t.hp+=n;',hp+'(state,t,n);');
    after('row(s).healing+=n;',`if(u!==t&&u.side===t.side)${watch}credit(state,u,'healed',n);`);
    after("cue.label='구조 성공';",watch+"credit(state,u,'rescued',1);");
    after("cue.label='약탈 +'+n;",watch+"credit(state,u,'stopped',n);");
  });
  await patch('territos/factions/abilities.js',(_,after)=>{
    after('if(t.id)t.curhp+=actual;else t.hp+=actual;',`${hp}(state,t,actual);if(u!==t&&u.side===t.side)${watch}credit(state,u,'healed',actual);`);
    after('const s=skillFor(unit,id);if(s?.effect)SeasonActives.row(s).failed++;',watch+"struggle(state,unit,'08B');");
  });
  await patch('territos/factions/roles.js',(_,after)=>{
    after('target.curhp+=actual;',hp+'(state,target,actual);'+watch+"credit(state,u,'healed',actual);");
  });
  await patch('territos/v17/tactics.js',(replace,after)=>{
    after('label.textContent=e.text||(e.kind===\'gain\'?\'회복 +\':tacticalLabel[e.kind]+\' −\')+number(e.amount);',watch+'mark(label,e);');
    after('pointer.preview=point(g,e);',watch+'track(e);');
    after('delete cancel.dataset.drag;',watch+'end();');
    // Rebuild all slot references only on a new match or when the host was
    // emptied. Updates on the same scene no longer query 15 subtrees per frame.
    after('let slotState,inspectedEffect=null;', '\nlet fieldSlots;');
    replace("  }\n  function portrait(row,u,side,index){",`
    fieldSlots=Array.from(left.children,side=>Array.from(side.querySelectorAll('.slotWrap'),row=>({
      row,icons:row.querySelector('.slotEffects'),box:row.querySelector('.slotReadout')
    })));
  }
  function portrait({row,icons},u,side,index){`);
    replace("const b=row.firstElementChild,icons=row.querySelector('.slotEffects'),mine=!side;","const b=row.firstElementChild,mine=!side;");
    replace("const box=row.querySelector('.slotReadout'),feed=u&&stream(u);","const {box}=row,feed=u&&stream(u);");
    replace("slotState!==state||!left.querySelector('.deployedSide')","slotState!==state||!fieldSlots||fieldSlots[0][0].row.parentElement!==left.firstElementChild");
    replace("const rows=left.children[side].querySelectorAll('.slotWrap');","const rows=fieldSlots[side];");
  });
  await patch('territos/v16/world.js',(_,after)=>{
    after('fieldSignals.draw(g,e,current,time,selection,w,h);','globalThis.CoriumVitals.draw(g,e,current,time,w,h);');
    after('if(cancel.dataset.forecast!==tone)cancel.dataset.forecast=tone;',`
    if(dragging)${watch}forecast(text,tone,landmarks,c);`);
  });
  await patch('beta-portal.js',(replace,after)=>{
    after('function cleanField(){',watch+'clearArrival();');
    replace("${trial?'체험 종료':'훈련 목록'}","${trial?'체험 종료':previousExit?'결과로':'훈련 목록'}");
    replace("s.previousExit?icon('mine')+'첫 작전 체험'","s.id==='00'?icon('mine')+'첫 작전 체험'");
    replace("const buttons=saving?'':end?`<button data-exit>훈련 목록","const buttons=saving?'':end&&s.previousExit&&!['00','D1','D2'].includes(s.id)?'<button data-exit>전투 결과로</button>':end?`<button data-exit>훈련 목록");
  });
  await patch('territos/v17/shell.js',(replace,after)=>{
    replace('</small></span></th>${[r.dealt,r.taken,r.blocked,r.kills]',"</small>${globalThis.CoriumFieldUX?.role(state,report.sides[side].side,r.id)||''}</span></th>${[r.dealt,r.taken,r.blocked,r.kills]");
    after('globalThis.CoriumReview?.bind(pane,state);','\n  '+watch+'debrief(pane,state);');
    replace('<p>${comments[id]||u.specialty}</p>', '<p class="fieldMatch">${globalThis.CoriumFieldUX?.recruitHint(u,presetDeck(team,team===prefFaction?activePreset:1))||comments[id]||u.specialty}</p>');
    after("await SupplyReveal.open([item],team);\n            if(current())renderMenu();\n          }finally{supplyPending=false}",
      "\n          if(current())"+watch+"offer(item.id);");
    replace('async function formation(id){','async function formation(id,compare=false){');
    after("focus?.scrollIntoView({block:'nearest',inline:'nearest'});\n    focus?.focus({preventScroll:true});",
      "\n    if(compare&&focus?.getAttribute('aria-haspopup')==='dialog')return focus.click();");
  });
  const shell=join(output,'territos/v17/shell.js'),style=join(output,'beta-portal.css');
  patches.set(shell,await source('player.js')+'\n'+patches.get(shell));
  const world=join(output,'territos/v16/world.js');
  patches.set(world,await source('vitals.js')+'\n'+patches.get(world));
  patches.set(style,await readFile(style,'utf8')+'\n'+await source('player.css'));
  for(const [path,body] of patches)await writeFile(path,body);
}
