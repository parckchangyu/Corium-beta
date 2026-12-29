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
  const cycle=(t,n=1,dt=.05)=>{
    for(let i=0;i<n;i++){
      s.elapsed+=dt;
      const hits=[];
      troopStep(t,dt,null,hits);corps.retaliation(hits);settleHits(hits);
    }
  };
  const position=(t,x,y)=>Object.assign(t,{x,y,ix:x,iy:y,move:0});
  assert.equal(s.boardSize,10);assert.equal(s.mines.length,5);assert.equal(s.troops.length,2);
  for(const side of [0,1]){
    const [m]=role('mining',side);
    assert.equal(m.members.length,3);assert.equal(m.hp,105);
    assert.equal(m.members.every(v=>v.hp===35),true);assert.ok(inHomeBerth(m));
  }
  if(id==='opening'){
    const m=role('mining')[0];
    assert.equal(send('mining','target',5,true),false);
    assert.equal(send('fire','target',6,true),false);
    assert.equal(send('garbage','buy'),false);
    assert.equal(send('fire','target',0,'true'),false);
    assert.equal(send('fire','target',-1,true),false);
    const price=corps.info(0,'fire').cost;
    s.corium[0]=price-1;
    assert.equal(send('fire','buy'),false);
    s.corium[0]++;
    s.ready[0]=true;assert.equal(send('fire','buy'),false);
    s.ready[0]=false;s.phase='action';assert.equal(send('fire','buy'),false);s.phase='command';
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
    assert.ok(send('guard','target',5,true));
    assert.ok(send('guard','buy'));
    const squad=role('guard')[0];
    assert.equal(squad.mine,5);
    assert.ok(send('guard','target',0,true));
    assert.equal(squad.mine,0);
    corps.hurt(squad,squad.hp/2);
    assert.ok(send('guard','recall'));
    assert.ok(send('guard','target',5,false));
    assert.ok(send('guard','target',5,true));
    assert.equal(squad.mine,null);
    cycle(squad,85);
    assert.equal(squad.mine,5);
    assert.equal(squad.hp,squad.maxhp);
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
      for(let i=0;i<(r==='mining'?5:6);i++)if(!corps.info(side,r).targets[i])
        assert.ok(corps.apply(side,r,'target',i,true));
      const counts=corps.info(side,r).assigned.slice(0,r==='mining'?5:6);
      assert.ok(Math.max(...counts)-Math.min(...counts)<=1);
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
    const startMine=first.mine;
    send('rush','target',0,true);send('rush','target',5,true);
    const nonempty=()=>corps.info(0,'rush').assigned.filter(Boolean).sort();
    assert.deepEqual(nonempty(),[1,2,2]);
    position(first,5,6);
    corps.hurt(first,80);corps.hurt(second,54);corps.hurt(third,53);
    assert.equal(first.members.filter(m=>m.hp>0).length,1);
    assert.equal(corps.info(0,'rush').returnable,2);
    assert.ok(send('rush','recall'));assert.ok(first.repairing&&second.repairing&&!third.repairing);
    assert.equal(nonempty().reduce((a,b)=>a+b,0),3);assert.equal(first.mine,null);
    const before=third.hp;
    send('rush','target',0,false);send('rush','target',startMine,false);
    assert.equal(first.mine,null);
    cycle(first,1);assert.equal(first.hp,28);
    for(let i=0;i<500&&first.mode!=='repair';i++)cycle(first);
    assert.equal(first.mode,'repair');assert.ok(first.hp<first.maxhp);
    cycle(first,180);
    assert.equal(third.hp,before);assert.equal(first.repairing,false);
    assert.equal(first.hp,first.maxhp);assert.equal(first.mine,5);
    assert.equal(first.members.every(m=>m.hp===m.maxhp),true);
    assert.deepEqual(nonempty(),[4]);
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
    send('rush','target',t.mine,false);send('rush','target',5,true);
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
  single:'A lone squad honors the last selected target, including after a purchase or repair',
  priority:'Role-specific elite and squad targeting, common caps and faction properties',
  full:'Seven full formations per side with 140 separate squads and 420 troops',
  upgrade:'All seven separate reinforcement caps and three scale levels, wounds remain proportional',
  recall:'Five squads split 2/2/1, only half-HP squads return and rejoin current objectives independently',
  combat:'Individual volleys and wounds, living-only aid, slowing, mining noncombatants, paid replacement',
  carrier:'Carrier counterfire reaches squads and elites via shared hit resolution',
  fallen:'Fatal weapon and map hits remove the elite through match end, voluntary withdrawal remains legal'
}))test(name,()=>run(id));
for(const [stage,team,enemy] of [[1,'union','astra'],[6,'black_comet','monarch'],[11,'astra','union'],[16,'monarch','black_comet']])
  test('Paid, bounded two-sided squad AI on region '+stage,()=>run('smoke',stage,team,enemy));
