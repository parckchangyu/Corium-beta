import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import vm from 'node:vm';
import {installOrderValidation} from '../tools/lab/beta/order-validation.mjs';

const files=new Map();
const read=path=>files.get(path)??readFileSync(new URL('../dist/'+path,import.meta.url),'utf8');
await installOrderValidation(read,(path,src)=>files.set(path,src));
const engine=['captains','factions/registry','factions/abilities','factions/actives','factions/roles',
  'factions/union','factions/black_comet','factions/astra','v17/season','v17/environment','v17/combat-art','battle-v15']
  .map(name=>read('territos/'+name+'.js')).join('\n;\n');

function fixture(){
  const elements=new Map();
  function getElementById(id){
    if(!elements.has(id))elements.set(id,{style:{},classList:{add(){},remove(){}},getContext(){return{}},addEventListener(){}});
    return elements.get(id);
  }
  const ctx=vm.createContext({window:{},document:{getElementById},setTimeout(){},performance:{now:()=>0},
    LandscapeGate:{blocked:()=>false},updateSlots(){},updateHUD(){},uiSound(){}});
  const run=source=>vm.runInContext(source,ctx);
  run(engine);
  run(`mute=true;start({sites:[0,2]});
    state.troops=[];
    const a=makeCaptain('U01',0,3,6),b=makeCaptain('U02',0,4,6),enemy=makeCaptain('A01',1,3,1);
    state.captains=[a,b,enemy];
    for(const cp of state.captains){
      if(!planMove(cp,{x:cp.x,y:cp.side?0:7})||!planWithdraw(cp))throw Error('withdrawal setup');
    }
    // Simplify projection only. The real ready button, tap handler, command
    // revalidation and phase change operate on the same reservations.
    const project=(x,y)=>({x:x*100,y:y*100});
    viewEnv=()=>({scale:1,point:project,gridPoint:project,pick:(x,y)=>({x:x/100,y:y/100})});
    onCarrierHull=()=>false;
    function tapBerth(site){
      popup='carrier';
      const cells=border(site);
      handleTap(cells.reduce((n,p)=>n+p.x*25,0),cells.reduce((n,p)=>n+p.y*25,0));
    }
  `);
  return run;
}

test('BETA ready locks the carrier destination and preserves every queued withdrawal until unready',()=>{
  const r=fixture();
  r("$('readyBtn').onclick();tapBerth(1)");
  assert.ok(r('state.ready[0]&&!state.ready[1]&&canManageField()&&!canPlanCarrier()'));
  assert.ok(r("!state.events.length&&state.captains.every(cp=>cp.commands.join()==='move,withdraw')"));
  r("$('readyBtn').onclick();tapBerth(1)");
  assert.ok(r("canPlanCarrier()&&state.events.length===1&&state.events[0].site===1"));
  assert.ok(r("a.commands.join()==='move'&&b.commands.join()==='move'&&enemy.commands.join()==='move,withdraw'"));
  const feedback=r("$('toast').textContent");
  assert.match(feedback,/부두 B.*철수 예약 취소/);
  assert.ok(feedback.includes(r('a.name'))&&feedback.includes(r('b.name'))&&!feedback.includes(r('enemy.name')));
  r("$('readyBtn').onclick();tapBerth(3);phaseAction()");
  assert.ok(r("state.site[0]===1&&!canPlanCarrier()"));
});

test('BETA carrier planning pauses during settlement or pause, then accepts only the latest editable destination',()=>{
  const r=fixture();
  for(const flag of ['pause','settlingCommand']){
    r('state.'+flag+'=true;tapBerth(1)');
    assert.ok(r("!canPlanCarrier()&&!state.events.length&&a.commands.includes('withdraw')"));
    r('state.'+flag+'=false');
  }
  r("tapBerth(1);tapBerth(3)");
  assert.ok(r("state.events.length===1&&state.events[0].site===3&&$('toast').textContent==='부두 D 이동 예약'"));
});
