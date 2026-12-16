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

test('queued skills see past their caster’s vacated tile but not a different elite, terrain or a blocked landing',()=>{
  const r=fixture();
  r(`const actor=makeCaptain('U04',0,3,5),victim=makeCaptain('A02',1,3,4);
    state.captains=[actor,victim];
    const aim=()=>FieldAbilities.orderSkill(0,actor,victim,'C05');
    const reset=()=>cancelCommand(actor,'skill/C05');`);
  assert.ok(r("planMove(actor,{x:3,y:6})&&planAttack(actor,victim,victim)&&aim()"));
  r("reset();cancelCommand(actor,'attack');actor.x=4;actor.y=6;cancelCommand(actor,'move');planMove(actor,{x:3,y:6})");
  for(const side of [0,1]){
    r(`state.captains.push(makeCaptain('U02',${side},3,5))`);
    assert.ok(r("!aim()&&!planAttack(actor,victim,victim)"));
    r('state.captains.pop()');
  }
  r('state.wallCells.add(cellKey({x:3,y:5}))');
  assert.ok(r('!aim()'));
  r("state.wallCells.clear();state.troops=[{side:1,hp:35,x:3,y:5}]");
  assert.ok(r('aim()'));
  r(`const runner=makeCaptain('U06',0,3,5);
    state.captains=[runner];const dash=()=>FieldAbilities.orderSkill(0,runner,{x:3,y:4},'C03')`);
  assert.ok(r('planMove(runner,{x:3,y:6})&&!dash()'));
  r('state.troops=[]');
  assert.ok(r("dash()&&runner.commands.join()==='move,skill/C03'"));
  r('phaseAction();for(let i=0;i<30&&state.phase==="action";i++)tick(.05)');
  assert.ok(r('runner.x===3&&runner.y===4&&state.skillMetrics.C03.casts===1'));
});

test('changing berth removes only newly locked orders and reports each affected name and action',()=>{
  const r=fixture();
  r(`const shooter=makeCaptain('U04',0,7,3),guard=makeCaptain('U01',0,7,2),binder=makeCaptain('U08',0,7,4),
      foe=makeCaptain('A02',1,6,3);
    state.captains=[shooter,guard,binder,foe];
    const bind=()=>FieldAbilities.orderSkill(0,binder,foe,'C05');
    const attack=()=>planAttack(shooter,foe,foe);`);
  assert.ok(r('attack()&&planGuard(guard)&&bind()&&planGuard(foe)'));
  r('tapBerth(1)');
  const notice=r("$('toast').textContent");
  for(const label of ['부두 B','예약 취소','공격','경계','속박',r('shooter.name'),r('guard.name'),r('binder.name')])assert.ok(notice.includes(label),notice);
  assert.ok(r(`!shooter.order&&!guard.order&&!binder.skillTargets['skill/C05']&&
    ![shooter,guard,binder].some(hasFieldOrder)&&foe.order.kind==='guard'`));
  assert.ok(r("!attack()&&!planGuard(guard)&&!bind()&&FieldAbilities.status(binder,'C05',true).name==='BASE LOCKED'"));
  assert.ok(r('!attackPreview(shooter).cells.length&&!guardPreview(guard).length&&!berthProtection(shooter)'));
  r('tapBerth(3)');
  assert.ok(r('attack()&&planGuard(guard)&&bind()'));
});

test('the berth check applies to the order slot, not the starting cell or the last move',()=>{
  const r=fixture();
  r(`const exiting=makeCaptain('U04',0,7,3),entering=makeCaptain('U08',0,6,2),foe=makeCaptain('A02',1,5,3);
    state.captains=[exiting,entering,foe];`);
  assert.ok(r(`planMove(exiting,{x:6,y:3})&&planAttack(exiting,foe,foe)&&FieldAbilities.orderSkill(0,exiting,foe,'C05')`));
  assert.ok(r("planMove(entering,{x:7,y:2})&&FieldAbilities.orderSkill(0,entering,foe,'C05')"));
  r('tapBerth(1)');
  assert.ok(r(`exiting.commands.join()==='move,attack,skill/C05'&&entering.commands.join()==='move'`));
  assert.ok(r("!$('toast').textContent.includes(exiting.name)"));
  assert.equal(r("cancelCommand(exiting,'move').join()"),'attack,skill/C05');
  assert.ok(r('!hasFieldOrder(exiting)&&canQueueWithdraw(entering)'));
  r(`const old=makeCaptain('U04',0,3,7);state.captains=[old,foe];foe.x=3;foe.y=6;`);
  assert.ok(r('berthProtection(old)&&planAttack(old,foe,foe)'));
  r("phaseAction();tick(.05)");
  assert.ok(r('old.shotsFired>0&&foe.curhp<foe.hp'));
});

test('a future berth cannot be walled off or used as the source of an evacuation',()=>{
  const r=fixture();
  r(`const builder=makeCaptain('A01',0,6,3),medic=makeCaptain('U17',0,6,4),ally=makeCaptain('U01',0,7,4);
    state.captains=[builder,medic,ally];
    const wall=()=>FieldAbilities.orderSkill(0,builder,{x:7,y:3},'FA02');
    const rescue=()=>FieldAbilities.orderSkill(0,medic,ally,'SU02');`);
  assert.ok(r('wall()&&rescue()'));
  r('tapBerth(1)');
  assert.ok(r('!hasFieldOrder(builder)&&!hasFieldOrder(medic)&&!wall()&&!rescue()'));
  assert.match(r("$('toast').textContent"),/뿌리 장벽.*긴급 후송.*예약 취소/);
  r('tapBerth(3)');
  assert.ok(r('wall()&&rescue()'));
});
