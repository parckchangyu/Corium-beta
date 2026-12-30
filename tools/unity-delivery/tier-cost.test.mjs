// CORIUM_PLAYER=path/to/assembled/site node --test tier-cost.test.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import test from 'node:test';
import {Script} from 'node:vm';

const read=file=>readFileSync(join(process.env.CORIUM_PLAYER||'.',file),'utf8');
const battle=new Script(read('campaign-study.js')+`
  mute=true;stage=1;prefFaction=teams[0];deck=SQUAD_STARTERS[teams[0]].slice();Math.random=seeded(43);
  const launchMatch=typeof startBase==='function'?startBase:start;
  launchMatch({mode:'friend',teams,campaignDifficulty:false,skillSides:[],
    enemyDeck:SQUAD_STARTERS[teams[1]].slice(),environmentSeed:43,deckRandom:[seeded(3),seeded(4)]});
  if(phase==='action')phaseAction();
  ({s:state,crew:TrooperCorps})
`);
const roles=['mining','guard','rush','fire','control','support','sniper'];
const factions=['union','astra','black_comet','monarch'];

for(const phase of ['command','action'])test(phase+' squad upgrades cost exactly 500 and 1000 for every faction, role and seat',()=>{
  for(const first of [0,1,2,3]){
    const teams=[factions[first],factions[(first+1)%factions.length]];
    const {s,crew}=battle.runInNewContext({self:{},performance,teams,phase,setTimeout(){},clearTimeout(){}});
    assert.equal(s.phase,phase);
    assert.deepEqual([...crew.roles],roles);
    for(const side of [0,1])for(const role of roles){
      const name=[phase,teams[side],side,role].join(' ');
      const info=()=>crew.info(side,role);
      const upgrade=()=>crew.apply(side,role,'tier');
      const snapshot=()=>[info().tier,info().tierCost,...s.corium,...s.coriumSpent];
      const spent=s.coriumSpent[side],other=1-side;
      const rival=[s.corium[other],s.coriumSpent[other],crew.info(other,role).tier];
      for(const [tier,price] of [[1,500],[2,1000]]){
        assert.equal(info().tier,tier,name);
        assert.equal(info().tierCost,price,name);
        s.corium[side]=price-1;
        const before=snapshot();
        assert.equal(upgrade(),false,name);
        assert.deepEqual(snapshot(),before,name);
        s.corium[side]=price;
        const paid=s.coriumSpent[side];
        assert.ok(upgrade(),name);
        assert.equal(s.corium[side],0,name);
        assert.equal(s.coriumSpent[side],paid+price,name);
        assert.equal(info().tier,tier+1,name);
      }
      assert.equal(s.coriumSpent[side]-spent,1500,name);
      assert.equal(info().tierCost,null,name);
      s.corium[side]=3000;
      const capped=snapshot();
      assert.equal(upgrade(),false,name);
      assert.deepEqual(snapshot(),capped,name);
      assert.deepEqual([s.corium[other],s.coriumSpent[other],crew.info(other,role).tier],rival,name);
    }
  }
});

test('friendly authority ignores spoofed discounts and Unity reports the same prices for all factions',async()=>{
  const {createEngine}=await import('../lab/beta/friends/engine.mjs');
  const players=[0,1].map(()=>({faction:'union',captain:'U06',
    squad:['U06','U04','U10','U17','U14'].map(id=>({id,level:1}))}));
  const engine=createEngine({source:read('campaign-study.js'),stage:1,seed:42,players});
  const s=engine.state(),op={type:'corps',action:'tier',role:'mining',cost:1,price:1};
  for(const price of [500,1000])for(const side of [0,1]){
    s.corium[side]=price-1;
    assert.equal(engine.act(side,op),false);
    assert.equal(s.corium[side],price-1);
    s.corium[side]++;
    assert.ok(engine.act(side,op));
    assert.equal(s.corium[side],0);
  }
  const realm={structuredClone};
  new Script(read('unity-beta/battle.js')).runInNewContext(realm);
  for(const faction of factions){
    const game=realm.CoriumGame;
    const frame=JSON.parse(game.Start(JSON.stringify({stage:1,faction,seed:17})));
    assert.equal(frame.corps.length,roles.length);
    assert.ok(frame.corps.every(r=>r.tier===1&&r.tierCost===500));
  }
});

test('account player and training use the same release prices and actual worker revision',async()=>{
  const {createHash}=await import('node:crypto');
  const rev=createHash('sha256').update(read('campaign-study.js')).digest('hex').slice(0,18);
  const portal=read('beta-portal.js');
  assert.ok(portal.includes("new Worker('./campaign-study.js?v='+build+'&rev="+rev+"')"));
  assert.equal(portal.split('h.start({funds:750});showCarrier()').length,2);
  assert.ok(read('territos/v17/expedition.js').includes('2단계는 500, 3단계는 1,000'));
  assert.ok(read('territos/battle-v15.js').includes('tierCost:[null,500,1000,null][tier]'));
});
