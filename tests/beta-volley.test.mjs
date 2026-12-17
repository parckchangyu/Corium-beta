import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {movement,abilities,actives,one} from '../tools/monarch/rules.mjs';
import {battle,activate,plunder} from '../tools/monarch/battle.mjs';
import {tune} from '../tools/monarch/balance.mjs';
import {integrate} from '../tools/lab/beta/integrate.mjs';
import {installCaptain} from '../tools/lab/beta/captain.mjs';
import {installFieldUpdate} from '../tools/lab/beta/field-update.mjs';
import {installMineLayout} from '../tools/lab/beta/mine-layout.mjs';
import {installOrderValidation} from '../tools/lab/beta/order-validation.mjs';
import {installSniperRules} from '../tools/lab/beta/sniper-rules.mjs';
import {installBattleRead} from '../tools/art/battle-read.mjs';

// Apply the production rule adapters in memory. The worker is packaged
// before the browser-only receipt and sound hooks are installed.
const file=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const output=new Map(),read=p=>output.get(p)??file('dist/'+p),write=(p,s)=>output.set(p,s);
const patch=(p,fn)=>write(p,fn(read(p)));
write('territos/factions/monarch.js',activate(file('tools/monarch/monarch.js')));
patch('territos/battle-v15.js',s=>battle(movement(s)));
patch('territos/factions/abilities.js',abilities);
patch('territos/factions/actives.js',actives);
patch('territos/factions/black_comet.js',plunder);
for(const fn of [integrate,installCaptain,installFieldUpdate,installMineLayout,installOrderValidation,installSniperRules])
  await fn(read,write,p=>file('tools/lab/beta/'+p));
const bundle=()=>['captains','factions/registry','factions/abilities','factions/actives','factions/roles',
  'factions/union','factions/black_comet','factions/astra','factions/monarch',
  'v17/season','v17/environment','v17/combat-art','battle-v15'].map(n=>read('territos/'+n+'.js')).join('\n;\n');
const worker=bundle();
await installBattleRead(patch,one);
const player=bundle();
function fixture(src){
  const el={classList:{add(){},remove(){}},addEventListener(){},getContext(){return {}},style:{}};
  const ctx=vm.createContext({document:{getElementById:()=>el},window:{},performance:{now:()=>0},
    tune,updateHUD(){},uiSound(){},setTimeout(){},clearTimeout(){}});
  const run=code=>vm.runInContext(code,ctx);
  run(src);
  run(`tune(UNITS,{snipers:true});mute=true;
    let a,b;
    function reset(id='U10',x=4,y=3){
      start({mode:'duel',sites:[0,2],skillSides:[]});
      state.troops=[];state.mines=[];state.obstacles=[];
      a=makeCaptain(id,0,2,3);b=makeCaptain('B01',1,x,y);
      state.captains=[a,b];
      Object.assign(a,{atk:50,spd:50,personalPassives:[],activeSkills:['C09']});
      Object.assign(b,{defense:0,personalPassives:[]});
    }
    function aim(p=b){if(!planAttack(a,p))throw Error('bad aim');phaseAction()}
    function fire(){
      const h=[];state.elapsed+=2;state.time=a.shotsFired*2;
      advanceQueuedCommand(a,h,[],[]);settleHits(h);return a.order.result;
    }
    reset();`);
  return run;
}

for(const [name,src] of Object.entries({worker,player})){
  test(name+' checks the current attack footprint, sight and original deployment on each strike',()=>{
    const r=fixture(src);
    r('aim();b.x=3;b.y=4');
    assert.equal(r('fire()'),'graze');
    assert.equal(r('b.hp-b.curhp'),5);
    assert.ok(r('a.order.to.x===4&&a.order.to.y===3&&a.strike.tx===3&&a.strike.ty===4'));
    assert.equal(r('b.x=1;b.y=1;fire()'),'graze');
    assert.equal(r('b.hp-b.curhp'),10);
    assert.equal(r('state.obstacles=[[2,2]];fire()'),'blocked');
    assert.ok(r('a.attackClosed&&!a.order.remaining&&b.hp-b.curhp===10'));
    assert.equal(r("reset('U09');aim();b.y=4;fire()"),'evade'); // range 3 is axial
    assert.equal(r('reset();aim();state.captains.push(makeCaptain("U04",0,3,3));fire()'),'blocked');
    assert.ok(r("reset();aim();b.x=3;b.deployment++;fire();a.attackClosed&&!a.feedback&&!a.shotsFired"));
  });
  test(name+' snipers bypass cover on each basic shot without damaging the screen',()=>{
    const r=fixture(src);
    assert.ok(r(`reset('U09',5,3);state.obstacles=[[3,3]];
      const front=makeCaptain('B01',1,4,3);state.captains.push(front);
      !lineOfSight(a,b)&&attackPreview(a).cells.some(p=>!dist(p,b))&&!attackPreview(a).cells.some(p=>p.x===3&&p.y===3)`));
    assert.equal(r('aim();fire()'),'hit');
    assert.ok(r('state.passiveMetrics.ricochet.count===1&&front.curhp===front.hp&&b.hp-b.curhp===10'));
    assert.ok(r('fire();state.passiveMetrics.ricochet.count===1&&front.curhp===front.hp'));
    assert.ok(r('state.obstacles=[];front.y=4;fire();lineOfSight(a,b)&&b.hp-b.curhp===30'));
    assert.equal(r("reset('U09',5,3);aim();state.captains.push(makeCaptain('U04',0,3,3));b.x=4;fire()"),'graze');
    assert.equal(r('state.passiveMetrics.ricochet.count'),1);
    assert.equal(r('b.hp-b.curhp'),r('5*(1+cooperationBonus(a))'));
    assert.equal(r("reset('U09',5,4);state.obstacles=[[3,3]];aim({x:5,y:3});b.y=3;fire()"),'predicted');
    assert.ok(r('state.passiveMetrics.ricochet.count===1&&b.hp-b.curhp===20'));
    assert.ok(r("reset('U10');state.obstacles=[[3,3]];!planAttack(a,b)"));
  });
  test(name+' evades once, consumes the volley clock, then follows the original target after C09',()=>{
    const r=fixture(src);
    assert.equal(r("reset('U01',3,3);aim();fire()"),'hit');
    assert.equal(r('const first=a.strike;b.x=4;fire()'),'evade');
    assert.ok(r('const at=b.evadedAt;fire();at===b.evadedAt&&a.strike===first&&!a.windup&&a.order.remaining===2&&a.order.followWindow'));
    assert.ok(r("FieldAbilities.playerSkill(0,a,{x:3,y:3},'C09')&&a.order.to.x===4&&!a.order.followWindow"));
    assert.equal(r('fire();fire()'),'hit');
    assert.equal(r('b.hp-b.curhp'),30);
    assert.ok(r('!a.order.remaining&&a.shotsFired===5'));
    if(name==='player')assert.equal(r("BattleRead.get(a).kind"),'relock');
  });
  test(name+' misses only an empty prediction, never a kill, and preserves the chain passive',()=>{
    const r=fixture(src);
    assert.equal(r('aim({x:4,y:4});fire()'),'miss');
    assert.ok(r("a.feedback.text==='불발'&&a.attackClosed&&b.hp===b.curhp"));
    assert.equal(r('reset();aim({x:4,y:4});b.y=4;b.curhp=1;fire();fire()'),'predicted');
    assert.ok(r('a.attackClosed&&!a.feedback&&!a.order.remaining'));
    assert.equal(r('reset();aim();b.curhp=1;fire();fire()'),'hit');
    assert.ok(r('a.attackClosed&&!a.feedback&&a.shotsFired===1'));
    assert.equal(r("RolePassives.get('돌격').name"),'연쇄');
    assert.ok(r(`reset('U06',3,3);const other=makeCaptain('B06',1,2,4);
      state.captains.push(other);aim();b.curhp=1;fire();fire();
      !b.live&&a.pursuitMark===other&&other.curhp<other.hp&&!a.feedback`));
  });
  test(name+' guard replaces either sequence and still reacts throughout its ordinary window',()=>{
    const r=fixture(src);
    for(const setup of ['planMove(a,p)&&planAttack(a,b)','planAttack(a,b)&&planMove(a,p)']){
      assert.ok(r(`reset();{const p={x:3,y:3};${setup}&&planGuard(a)}`));
      assert.ok(r("a.commands.join()==='guard'&&!a.route.length&&guardPreview(a).length===8"));
      assert.ok(r('b.x=3;phaseAction();for(let i=0;i<90;i++)tick(.05);a.intercepts>1&&state.phase==="action"'));
    }
  });
}
