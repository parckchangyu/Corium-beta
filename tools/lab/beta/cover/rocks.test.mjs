// Exercise both packaged engines. No duplicate miniature combat implementation.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import vm from 'node:vm';
import {seeded} from '../../sim.mjs';

const read=file=>readFileSync(join(process.env.CORIUM_PLAYER,file),'utf8');
const factions=[...read('index.html').matchAll(/src="\.\/(territos\/factions\/[a-z0-9_]+\.js)/g)].map(m=>m[1]);
const player=['territos/captains.js',...factions,'territos/v17/season.js','territos/v17/environment.js',
  'territos/v17/combat-art.js','territos/battle-v15.js'].map(read).join('\n;\n');
function runtime(worker){
  const el={classList:{add(){},remove(){}},style:{},addEventListener(){},getContext(){return {}}};
  const code=worker?read('campaign-study.js'):'function updateHUD(){}function renderMenu(){}function uiSound(){}\n'+player;
  const scope={window:{},self:{},performance:{now:()=>0},setTimeout(){},document:{getElementById:()=>el},assert,seeded};
  return vm.runInNewContext('(function(){\n'+code+'\nreturn ('+fixture.toString()+')()})()',scope);
}
function fixture(){
  const startMatch=(n,site=0)=>{
    stage=n;mute=true;Math.random=seeded(n*99+site);prefFaction='union';deck=SQUAD_STARTERS.union.slice();
    const launch=typeof startBase==='function'?startBase:start;
    launch({mode:'campaign',campaignMission:true,sites:[site,(site+2)%4],enemyDeck:SQUAD_STARTERS.astra.slice(),environmentSeed:776,skillSides:[]});
    return state;
  };
  function layout(){
    const original=[2,2,2,2,2,0,0,0,0,0,3,5,6,2,7,4,6,5,7,2];
    assert.equal(globalThis.CORIUM_RELEASE.economy.environment.rockfall.hits,1);
    for(let n=1;n<=20;n++)for(let site=0;site<4;site++){
      const s=startMatch(n,site),env=s.environment,count=original[n-1]+([2,3,4,5,6,7,8,9,10,11,16,20].includes(n)?2:0);
      assert.equal(env.rocks.length,count);
      assert.equal(env.durability,1);
      const rockCheck=()=>{
        const forbidden=[...[0,1,2,3].flatMap(border),...s.mineFaces.flat(),...s.troops].map(cellKey);
        assert.ok(RegionEnvironment.connected(s.mines,s.obstacles));
        assert.equal(new Set([...s.mines,...s.obstacles].map(p=>p.join())).size,3+s.obstacles.length);
        for(const r of env.rocks){
          assert.ok(!forbidden.includes(cellKey(r)),n+' site '+site+' rock at '+cellKey(r));
          assert.equal(r.hp,1);assert.equal(r.maxHP,1);
        }
      };
      rockCheck();
      if(n>=6&&n<=10){
        s.round=env.rules.period;RegionEnvironment.begin();rockCheck();
        assert.equal(env.rocks.filter(r=>r.at!=null).length,1);
      }
    }
  }
  function strike(side,fall){
    const s=startMatch(fall?6:1),env=s.environment;
    s.troops=[];
    if(fall){s.round=env.rules.period;RegionEnvironment.begin()}
    const r=env.rocks.find(v=>(v.at!=null)===fall);
    assert.ok(r);
    const at=neighbors(r.x,r.y).find(p=>valid(p.x,p.y)&&!inHomeBerth({side},p));
    const u=makeCaptain('U06',side,at.x,at.y);
    s.captains=[u];u.commands=[];u.spd=250;
    const rev=env.revision;
    const old=oreDistance('dock0',border(0));
    assert.equal(old[cellKey(r)],-1);
    assert.ok(planAttack(u,r));assert.equal(u.order.structure,'rock');
    assert.equal(r.hp,1);
    s.phase='action';
    const hits=[];
    engagement(hits,[u],0);assert.ok(RegionEnvironment.rockAt(r));
    engagement(hits,[u],10);
    assert.equal(r.hp,0);
    assert.equal(u.attackClosed,true);assert.equal(u.order.remaining,0);
    assert.equal(RegionEnvironment.rockAt(r),undefined);
    assert.ok(valid(r.x,r.y)&&lineOfSight(u,r));
    assert.ok(oreDistance('dock0',border(0))[cellKey(r)]>=0);
    engagement(hits,[u],11);RegionEnvironment.hitRock(r);
    assert.equal(u.shotsFired,1);assert.equal(hits.length,0);
    assert.equal(env.revision,rev+1);assert.equal(env.cues.filter(c=>c.type==='break').length,1);
    if(s.missionStats)assert.equal(s.missionStats.rocks,side?0:1);
  }
  return {layout,strike};
}
for(const worker of [false,true]){
  const e=runtime(worker),prefix=worker?'worker':'player';
  test(prefix+' · authored and falling rocks respect all docks, crew and mine faces',()=>e.layout());
  for(const fall of [false,true])test(prefix+' · one hit opens '+(fall?'a fallen rock':'original cover')+' without spending a second shot',()=>{
    for(const side of [0,1])e.strike(side,fall);
  });
}
