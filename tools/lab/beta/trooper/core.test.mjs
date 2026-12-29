// Execute the exact production worker. No DOM or network dependencies.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
const code=readFileSync(join(process.env.CORIUM_PLAYER,'campaign-study.js'),'utf8');
function exercise(id,stageId=1,team='union',enemy='astra'){
  mute=true;stage=stageId;Math.random=seeded(stageId);
  prefFaction=team;deck=SQUAD_STARTERS[team].slice();
  const corps=globalThis.TrooperCorps;
  const launch=()=>start({mode:'campaign',teams:[team,enemy],sites:[0,2],enemyDeck:SQUAD_STARTERS[enemy].slice()});
  launch();
  const s=state,role=(r,i=0)=>s.troops.filter(t=>t.role===r&&t.side===i);
  const send=(r,a,x,on)=>corps.order(0,r,a,x,on);
  const combat=corps.roles.filter(r=>r!=='mining');
  const cycle=(squads,n=1,dt=.05)=>{
    for(let i=0;i<n;i++){
      s.elapsed+=dt;
      const hits=[];
      for(const t of Array.isArray(squads)?squads:[squads])troopStep(t,dt,null,hits);
      corps.retaliation(hits);settleHits(hits);
    }
  };
  const position=(t,x,y)=>Object.assign(t,{x,y,ix:x,iy:y,move:0});
  assert.equal(s.boardSize,10);assert.equal(s.mines.length,3);assert.equal(s.troops.length,2);
  for(const side of [0,1]){
    const [m]=role('mining',side);
    assert.equal(m.members.length,3);assert.equal(m.hp,105);
    assert.equal(m.members.every(v=>v.hp===35),true);assert.ok(inHomeBerth(m));
  }
  if(id==='reinforce'){
    s.corium=[1200,1200];s.round=11;
    const leader=s.squadIds[0][0];
    if(!s.hand.includes(leader)){
      const i=s.library.indexOf(leader);assert.ok(i>=0);
      [s.hand[0],s.library[i]]=[s.library[i],s.hand[0]];
    }
    const before=s.hand.find(id=>id!==leader);
    assert.ok(deployElite(0,before,{x:3,y:9}));
    const veteran=s.captains.at(-1);
    phaseAction();
    assert.equal(canWithdraw(veteran),true);
    for(const action of ['cap','tier','recall','target'])assert.equal(send('mining',action,0,true),false);
    assert.equal(send('fire','buy'),true);
    const fresh=role('fire')[0],paid=s.corium[0];
    assert.ok(deployElite(0,leader,{x:5,y:9}));
    const officer=s.captains.at(-1),charge=officer.energy;
    assert.equal(s.corium[0],paid-deployCost(0,leader));
    assert.equal(deployElite(0,leader,{x:4,y:9}),false);
    assert.ok(waitingForCommand(officer));
    assert.equal(canWithdraw(officer),false);
    assert.equal(canPursue786(officer),false);
    assert.equal(CaptainOrders.available(officer),false);
    assert.equal(FieldAbilities.status(officer,'C09').name,'PHASE LOCKED');
    assert.equal(FieldAbilities.playerSkill(0,officer,null,'C09'),false);
    tick(BATTLE_STEP);
    assert.ok(fresh.stepAt!=null,'New squad takes a step immediately');
    for(let i=0;i<12;i++)tick(BATTLE_STEP);
    assert.equal(officer.energy,charge);
    assert.equal(officer.shotsFired,0);
    assert.deepEqual([officer.x,officer.y],[5,9]);
    assert.equal(s.phase,'action');
    for(let i=0;i<Math.ceil(CFG.action/BATTLE_STEP)&&s.phase==='action';i++)tick(BATTLE_STEP);
    assert.equal(s.phase,'command');
    assert.equal(waitingForCommand(officer),false);
    assert.ok(canPlan(officer)&&CaptainOrders.available(officer));
    assert.ok(planMove(officer,{x:5,y:8}));
    return;
  }
  if(id==='opening'){
    const m=role('mining')[0];
    assert.equal(send('mining','target',3,true),false);
    assert.equal(send('fire','target',6,true),false);
    assert.equal(send('garbage','buy'),false);
    assert.equal(send('mining','target',0,'true'),false);
    assert.equal(send('mining','target',-1,true),false);
    const price=corps.info(0,'fire').cost;
    s.corium[0]=price-1;
    assert.equal(send('fire','buy'),false);
    s.corium[0]++;
    s.ready[0]=true;assert.equal(send('fire','buy'),false);
    s.ready[0]=false;s.phase='action';assert.equal(send('fire','cap'),false);s.phase='command';
    assert.equal(send('fire','buy'),true);assert.equal(s.corium[0],0);
    assert.equal(s.coriumSpent[0],price);
    const f=role('fire')[0];assert.equal(f.hp,90);assert.equal(f.members[0].atk,5);
    assert.equal(send('fire','buy'),false);
    for(let i=0;i<740&&m.mode!=='mining';i++)cycle(m);
    assert.equal(m.mode,'mining');cycle(m,17);
    assert.ok(new Set(m.members.map(v=>v.chippedAt)).size>1);
    for(let i=0;i<740&&!m.carry;i++)cycle(m);
    assert.equal(m.carry,30);
    const original=m.mine;
    corps.hurt(m,75,f);assert.equal(m.hp,30);
    for(let i=0;i<740&&!s.deposits[0];i++)cycle(m);
    assert.equal(s.deposits[0],30);assert.equal(m.mine,original);assert.equal(m.hp,30);
    assert.equal(m.repairing,false);
    for(let i=0;i<740&&!m.carry;i++)cycle(m);
    assert.equal(m.carry,10);
    return;
  }
  if(id==='smoke'){
    for(let i=0;i<5500&&s.round<8&&s.winner==null;i++){
      if(s.phase==='command'&&!s.ready[0])AIplan(0);
      tick(BATTLE_STEP);
    }
    assert.ok(s.spawns[1]>1);assert.ok(s.coriumSpent[1]>0);
    for(const t of s.troops){
      assert.ok(t.hp>0&&t.hp<=t.maxhp+1e-6);
      assert.ok(Math.abs(t.hp-t.members.reduce((a,m)=>a+m.hp,0))<1e-6);
      assert.ok(valid(t.x,t.y)||s.obstacles.some(([x,y])=>x===t.x&&y===t.y));
    }
    for(const side of [0,1]){
      assert.ok(s.corium[side]>=0);
      for(const r of corps.roles)assert.ok(role(r,side).length<=corps.info(side,r).cap);
      const dead=s.eliteLosses?.[side]||[];
      for(const id of dead)assert.equal(canRedeploy(side,id),false);
    }
    return;
  }
  s.corium=[100000,100000];
  if(id==='single'){
    const squad=role('mining')[0];
    assert.ok(send('mining','target',1,true));
    assert.equal(squad.mine,1);
    assert.ok(send('mining','target',0,true));
    assert.equal(squad.mine,0);
    corps.hurt(squad,squad.hp/2);
    assert.ok(send('mining','recall'));
    assert.ok(send('mining','target',1,false));
    assert.ok(send('mining','target',1,true));
    assert.equal(squad.mine,null);
    cycle(squad,85);
    assert.equal(squad.mine,1);
    assert.equal(squad.hp,squad.maxhp);
    for(const i of [0,1,2])assert.ok(send('mining','target',i,false));
    assert.equal(squad.mine,null);
    const [enemy]=role('mining',1);
    corps.hurt(enemy,enemy.hp);corps.replenish(new Set([1]));
    assert.ok(corps.apply(1,'mining','target',2,true));
    assert.ok(corps.apply(1,'mining','buy'));
    assert.equal(role('mining',1)[0].mine,2);
    for(const i of [0,1,2])assert.ok(send('mining','target',i,true));
    assert.ok(send('mining','cap'));assert.ok(send('mining','cap'));
    for(let n=0;n<4;n++)assert.ok(send('mining','buy'));
    assert.deepEqual(corps.info(0,'mining').assigned.filter(Boolean).sort(),[1,2,2]);
    return;
  }
  if(id==='automatic'){
    assert.equal(combat.length,6);
    for(const side of [0,1]){
      const [miner]=role('mining',side);
      assert.ok(corps.apply(side,'mining','target',miner.mine,false));
      assert.equal(miner.mine,null);
      for(const r of combat){
        assert.ok(corps.apply(side,r,'buy'));
        const record=structuredClone(s.corps[side][r]);
        for(let index=0;index<=s.mines.length;index++)for(const on of [true,false]){
          assert.equal(corps.apply(side,r,'target',index,on),false);
          if(!side)assert.equal(send(r,'target',index,on),false);
        }
        assert.deepEqual(s.corps[side][r],record);
      }
    }
    const funds=s.corium.slice(),fighters=s.troops.filter(t=>t.role!=='mining');
    const leftHome=new Set();
    for(let i=0;i<100;i++){
      cycle(fighters);
      for(const t of fighters)if(!inHomeBerth(t))leftHome.add(t);
    }
    assert.equal(fighters.length,12);
    for(const t of fighters){
      assert.ok(Number.isInteger(t.mine)&&t.mine>=0&&t.mine<=s.mines.length);
      assert.ok(leftHome.has(t),t.role+' must leave home even without any mining routes');
    }
    assert.deepEqual(s.corium,funds);
    assert.ok(s.mineSelection.every(slots=>!slots.some(Boolean)));
    assert.ok(s.troops.filter(t=>t.role==='mining').every(t=>t.mine==null));
    return;
  }
  if(id==='traffic'){
    for(const side of [0,1]){
      const [miner]=role('mining',side);
      assert.ok(corps.apply(side,'mining','target',miner.mine,false));
      for(const r of combat)assert.ok(corps.apply(side,r,'buy'));
    }
    const army=s.troops.filter(t=>t.role!=='mining'),left=new Set();
    for(let n=0;n<300;n++){
      cycle(army);
      const load=new Map();
      for(const t of army){
        if(t.hp<=0||inHomeBerth(t))continue;
        left.add(t);
        const key=t.side+'/'+cellKey(t);
        load.set(key,(load.get(key)||0)+1);
        assert.ok(load.get(key)<=2,'stage '+stageId+' clump at '+key+' tick '+n);
      }
    }
    assert.equal(left.size,12,'stage '+stageId+' stuck on the dock');
    for(const side of [0,1])assert.ok(army.some(t=>t.side===side&&t.members.some(m=>m.strike)));
    return;
  }
  if(id==='line'){
    for(const r of combat)assert.ok(send(r,'buy'));
    const fighters=combat.map(r=>role(r)[0]);
    const [miner]=role('mining');
    const {mine}=miner;
    cycle(fighters,130);
    // A single friendly mine must not become the sole rally point of the army.
    assert.equal(miner.mine,mine);
    assert.ok(new Set(fighters.map(t=>t.post)).size>=4);
    assert.ok(new Set(fighters.map(cellKey)).size>=4);
    assert.ok(new Set(fighters.map(t=>t.x)).size>=3);
    for(const t of fighters){
      assert.ok(Number.isInteger(t.post)&&valid(t.post%s.boardSize,Math.floor(t.post/s.boardSize)));
      assert.ok(!inHomeBerth(t));
    }
    return;
  }
  if(id==='defense'){
    // Hold the protected units and the raiders still to isolate the squad AI.
    // The front line must split between opposite flanks, not follow one raider.
    const [miner]=role('mining');
    const face=s.mineFaces[miner.mine][0];
    position(miner,face.x,face.y);miner.mode='mining';miner.face=cellKey(face);
    const elite=makeCaptain(deck[0],0,1,5);
    elite.commands=['guard'];
    s.captains.push(elite);
    for(const r of combat)assert.ok(send(r,'buy'));
    const fighters=combat.map(r=>role(r)[0]);
    assert.ok(corps.apply(1,'rush','cap'));
    for(let n=0;n<2;n++)assert.ok(corps.apply(1,'rush','buy'));
    const [east,west]=role('rush',1);
    s.phase='action';
    cycle(fighters,65); // Raiders leave protected berths after the initial orders.
    position(east,face.x+1,face.y);position(west,1,6);
    assert.ok(attackDistance(east,west)>4);
    for(let i=0;i<240&&(east.hp===east.maxhp||west.hp===west.maxhp);i++)cycle(fighters);
    assert.ok(east.hp<east.maxhp,'intercept the enemy beside the miner');
    assert.ok(west.hp<west.maxhp,'intercept the enemy beside the elite');
    assert.ok(fighters.some(t=>attackDistance(t,west)<=t.rng));
    assert.equal(miner.mode,'mining');
    assert.equal(miner.face,cellKey(face));
    assert.deepEqual(elite.commands,['guard']);
    for(const raider of [east,west])if(raider.hp>0)corps.hurt(raider,raider.hp);
    corps.replenish(new Set([1]));
    cycle(fighters,35);
    assert.ok(!fighters.some(t=>t.duty==='intercept'),'return to the line when both raiders are gone');
    assert.ok(fighters.some(t=>t.duty==='escort'));
    return;
  }
  if(id==='phases'){
    assert.ok(send('guard','buy'));
    const guard=position(role('guard')[0],3,3);
    const enemy=makeCaptain(s.squadIds[1][0],1,3,4);
    s.captains.push(enemy);
    cycle(guard,14);
    assert.equal(s.phase,'command');assert.equal(enemy.curhp,enemy.hp);
    s.phase='action';cycle(guard,12);
    assert.ok(enemy.curhp<enemy.hp,'elites become valid targets in action');
    return;
  }
  if(id==='screen'){
    for(const r of combat)assert.ok(send(r,'buy'));
    const fighters=combat.map(r=>role(r)[0]);
    const [miner]=role('mining'),face=s.mineFaces[miner.mine][0];
    position(miner,face.x,face.y);miner.mode='mining';miner.face=cellKey(face);
    corps.hurt(miner,15);
    assert.ok(corps.apply(1,'rush','buy'));
    position(role('rush',1)[0],face.x+1,face.y);
    cycle(fighters);
    const intercept=fighters.filter(t=>t.duty==='intercept');
    assert.ok(intercept.length>0&&intercept.length<=2,'one threat cannot pull in the entire team');
    assert.equal(role('support')[0].duty,'aid');
    assert.ok(fighters.some(t=>t.duty==='front'||t.duty==='push'));
    cycle(fighters,100);
    assert.ok(miner.hp>miner.maxhp-15,'support must reach and heal the wounded miner');
    return;
  }
  if(id==='priority'){
    s.obstacles=[];s.wallCells.clear();
    assert.ok(send('sniper','buy'));
    assert.ok(corps.apply(1,'guard','buy'));
    assert.ok(corps.apply(1,'support','buy'));
    const sniper=position(role('sniper')[0],3,3);
    const guard=position(role('guard',1)[0],2,3),support=position(role('support',1)[0],3,4);
    const officer=makeCaptain(deck[0],0,3,3);
    s.captains.push(officer);
    officer.role='저격';
    assert.equal(freeTarget305(officer,officer,3),support);
    officer.role='화력';
    assert.equal(freeTarget305(officer,officer,2),guard);
    cycle(sniper,20);
    assert.equal(guard.hp,guard.maxhp);
    assert.ok(support.hp<support.maxhp);
    assert.equal(sniper.members.every(m=>m.strike.tx===support.x&&m.strike.ty===support.y),true);
    const [team]=s.teams;
    const compare=(faction)=>{s.teams[0]=faction;return corps.info(0,'fire')};
    const union=compare('union'),comet=compare('black_comet'),monarch=compare('monarch'),astra=compare('astra');
    assert.ok(union.cost<comet.cost&&comet.atk>monarch.atk&&monarch.pace<astra.pace);
    assert.equal(new Set([union.cap,comet.cap,monarch.cap,astra.cap]).size,1);
    const stats=(f,r)=>{s.teams[0]=f;return corps.info(0,r)};
    assert.ok(stats('union','guard').hp>stats('black_comet','guard').hp);
    assert.ok(stats('union','fire').cadence<stats('monarch','fire').cadence);
    assert.ok(stats('black_comet','control').cadence<stats('union','control').cadence);
    assert.ok(stats('astra','mining').work>stats('union','mining').work);
    assert.ok(stats('monarch','sniper').cadence<stats('astra','sniper').cadence);
    s.teams[0]=team;
    return;
  }
  if(id==='full'){
    for(const side of [0,1])for(const r of corps.roles){
      for(let n=0;n<3;n++)assert.ok(corps.apply(side,r,'cap'));
      while(role(r,side).length<10)assert.ok(corps.apply(side,r,'buy'));
      if(r==='mining'){
        for(let i=0;i<s.mines.length;i++)if(!corps.info(side,r).targets[i])
          assert.ok(corps.apply(side,r,'target',i,true));
        assert.deepEqual(corps.info(side,r).assigned.slice(0,s.mines.length).sort(),[3,3,4]);
      }
    }
    assert.equal(s.troops.length,140);
    assert.equal(s.troops.flatMap(t=>t.members).length,420);
    s.corium=[100,100];
    for(let i=0;i<200;i++)tick(BATTLE_STEP);
    for(const t of s.troops){
      assert.equal(t.hp,t.members.reduce((sum,m)=>sum+m.hp,0));
      assert.ok(t.hp>0&&t.hp<=t.maxhp);
    }
    return;
  }
  if(id==='upgrade'){
    for(const r of corps.roles){
      if(r!=='mining')assert.ok(send(r,'buy'));
      for(const cap of [1,3,6,10]){
        if(cap>1)assert.ok(send(r,'cap'));
        assert.equal(corps.info(0,r).cap,cap);
        while(role(r).length<cap)assert.ok(send(r,'buy'));
        assert.equal(send(r,'buy'),false);
      }
      const ore=s.corium[0];
      assert.equal(send(r,'cap'),false);assert.equal(s.corium[0],ore);
      const first=role(r)[0];corps.hurt(first,first.hp/2);
      for(const tier of [2,3]){
        assert.ok(send(r,'tier'));
        assert.equal(corps.info(0,r).tier,tier);
        for(const t of role(r)){
          assert.equal(t.tier,tier);assert.equal(t.members.length,4-tier);
          assert.equal(t.hp,t===first?t.maxhp/2:t.maxhp);
        }
      }
      const after=s.corium[0];assert.equal(send(r,'tier'),false);assert.equal(after,s.corium[0]);
    }
    assert.equal(role('mining').length,10);
    assert.equal(s.troops.filter(u=>!u.side).length,70);
    return;
  }
  if(id==='recall'){
    send('rush','cap');send('rush','cap');
    for(let i=0;i<5;i++)assert.ok(send('rush','buy'));
    const first=role('rush')[0],second=role('rush')[1],third=role('rush')[2];
    const assigned=()=>corps.info(0,'rush').assigned.reduce((a,b)=>a+b,0);
    cycle(role('rush'),2);assert.equal(assigned(),5);
    position(first,5,6);
    corps.hurt(first,80);corps.hurt(second,54);corps.hurt(third,53);
    assert.equal(first.members.filter(m=>m.hp>0).length,1);
    assert.equal(corps.info(0,'rush').returnable,2);
    assert.ok(send('rush','recall'));assert.ok(first.repairing&&second.repairing&&!third.repairing);
    assert.equal(assigned(),3);assert.equal(first.mine,null);
    const before=third.hp;
    assert.equal(send('rush','target',0,false),false);
    assert.ok(send('mining','target',0,true));
    assert.equal(first.mine,null);
    cycle(first,1);assert.equal(first.hp,28);
    for(let i=0;i<500&&first.mode!=='repair';i++)cycle(first);
    assert.equal(first.mode,'repair');assert.ok(first.hp<first.maxhp);
    cycle(first,180);
    assert.equal(third.hp,before);assert.equal(first.repairing,false);
    assert.equal(first.hp,first.maxhp);assert.ok(Number.isInteger(first.mine));
    assert.ok(Number.isInteger(first.post));assert.equal(second.mine,null);
    assert.equal(first.members.every(m=>m.hp===m.maxhp),true);
    assert.equal(assigned(),4);
    return;
  }
  if(id==='combat'){
    send('fire','buy');send('support','buy');send('control','buy');
    const f=position(role('fire')[0],3,3),victim=position(role('mining',1)[0],3,4);
    s.obstacles=[];s.wallCells.clear();
    const support=position(role('support')[0],2,3),control=position(role('control')[0],4,3);
    cycle(f,16);
    assert.equal(new Set(f.members.map(m=>m.strike?.at)).size,3);
    assert.equal(victim.hp,105-5*1.1*3);
    cycle(control,9);assert.ok(victim.slowUntil>s.elapsed);
    corps.hurt(f,75);
    assert.equal(f.members.filter(m=>m.hp>0).length,1);
    cycle(support,70);
    assert.equal(f.members.filter(m=>m.hp>0).length,1);
    assert.ok(f.hp>15&&f.hp<=30);
    const hp=f.hp;
    for(let i=0;i<10;i++)cycle(victim);
    assert.equal(f.hp,hp);assert.ok(!victim.strike);
    const killer=makeCaptain(deck[0],0,3,5);
    s.captains.push(killer);
    queueHit(null,killer,victim,10000,'shot');
    assert.equal(role('mining',1).length,0);
    assert.ok(!s.troops.includes(victim));
    assert.ok(s.fallen.some(v=>v.members&&v.side===1&&v.members.every(m=>!m.hp)));
    assert.ok(corps.apply(1,'mining','buy'));
    assert.equal(role('mining',1).length,1);
    assert.notEqual(role('mining',1)[0].serial,victim.serial);
    return;
  }
  if(id==='carrier'){
    send('rush','buy');const t=role('rush')[0];
    assert.equal(send('rush','target',5,true),false);
    position(t,4,0);
    const original=t.hp;
    cycle(t,22);assert.equal(s.carrierHP[1],s.carrierMaxHP-18);
    assert.ok(t.hp<original);assert.ok(t.members.some(m=>m.impact));
    const next=makeCaptain(deck[0],0,4,0);s.captains.push(next);
    const hp=next.curhp;s.phase='action';damageCarrier(next,1,10);
    s.elapsed+=.3;const hits=[];corps.retaliation(hits);settleHits(hits);
    assert.ok(next.curhp<hp);
    return;
  }
  if(id==='fallen'){
    for(const side of [0,1]){
      const tile={x:3,y:side?0:9},hand=side?s.enemyHand:s.hand,pile=side?s.enemyLibrary:s.library;
      const id=hand[0];assert.ok(deployElite(side,id,tile));
      const u=s.captains.at(-1);position(u,4,3);u.curhp=1;
      if(!side){
        const attacker=makeCaptain(s.squadIds[1][0],1,3,3);queueHit(null,attacker,u,9999,'shot');
      }else{
        Object.assign(s.environment,{warning:{x:4,y:3,size:1},rules:{damage:99}});
        RegionEnvironment.finish();
      }
      assert.ok(!u.live&&!s.boarders.includes(u)&&manifestFallen(side,id));
      assert.ok(!hand.includes(id)&&!pile.includes(id));
      assert.ok(!canRedeploy(side,id));
      assert.equal(s.eliteLosses[side].length,1);
      leaveBody(u,u);assert.equal(s.eliteLosses[side].length,1);
      hand.push(id);s.round++;
      assert.equal(deployElite(side,id,tile),false);hand.pop();
      const survivor=hand[0];assert.ok(deployElite(side,survivor,tile));
      const cp=s.captains.at(-1);assert.ok(withdrawElite(side,cp));
      assert.ok(!canRedeploy(side,survivor));
      s.round++;assert.ok(canRedeploy(side,survivor));assert.ok(deployElite(side,survivor,tile));
    }
    launch();assert.equal(state.eliteLosses,undefined);
    for(const roster of state.squadIds)for(const id of roster)assert.ok(canRedeploy(0,id));
  }
}
const run=new Function('self','globalThis','Math','setTimeout','performance','assert',
  code+';return ('+exercise.toString()+')')({}, {},Object.create(Math),()=>{},{now:()=>0},assert);
for(const [id,name] of Object.entries({
  opening:'Opening, mining, surviving members, no automatic depot repair and invalid orders',
  reinforce:'Action reinforcements launch squads now and lock only new elites until the next command',
  single:'The manually routed miner honors the newest choice after a purchase or repair',
  automatic:'Both sides auto-deploy all six combat roles independently of mining, reject manual orders and never auto-spend',
  line:'Fighters form a spread-out front despite having just one friendly mining route',
  defense:'Split the force to intercept hostile troopers threatening an allied miner and elite at once',
  screen:'A single raider draws limited interceptors, support treats wounded workers, others hold the line or push',
  phases:'Automatic fire on enemy elites respects the command / action boundary',
  priority:'Role-specific elite and squad targeting, common caps and faction properties',
  full:'Seven full formations per side with 140 separate squads and 420 troops',
  upgrade:'All seven separate reinforcement caps and three scale levels, wounds remain proportional',
  recall:'Only half-HP fighters return and independently resume automatic deployment after repair',
  combat:'Individual volleys and wounds, living-only aid, slowing, mining noncombatants, paid replacement',
  carrier:'Carrier counterfire reaches squads and elites via shared hit resolution',
  fallen:'Fatal weapon and map hits remove the elite through match end, voluntary withdrawal remains legal'
}))test(name,()=>run(id));
for(const [stage,team,enemy] of [[1,'union','astra'],[6,'black_comet','monarch'],[11,'astra','union'],[16,'monarch','black_comet']])
  test('Paid, bounded two-sided squad AI on region '+stage,()=>run('smoke',stage,team,enemy));

test('All 20 maps release both lines, fight and avoid columns piling up in a chokepoint',()=>{
  for(let i=1;i<=20;i++)run('traffic',i);
});
