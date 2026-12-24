import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {installSkills,installWave5Skills,skills} from './skills.mjs';
import {appendRoster,candidate,units as roster} from './roster.mjs';

const player=process.env.CORIUM_PLAYER;
assert.ok(player,'Set CORIUM_PLAYER to a BETA 1.631 packaged directory');
const read=path=>readFileSync(player+'/'+path,'utf8');
// Use the same append-only roster and worker patch as the paired matches.
const original=read('campaign-study.js');
const worker=candidate(original);
function fixture(){
  FactionRegistry.validate();
  function setup(id,side){
    mute=true;stage=1;Math.random=seeded(972);
    const home=unitById(id).faction,away=home==='union'?'astra':'union';
    const teams=side?[away,home]:[home,away];
    prefFaction=teams[0];deck=SQUAD_STARTERS[prefFaction].slice();
    start({teams,sites:[0,2],enemyDeck:SQUAD_STARTERS[teams[1]].slice(),environmentSeed:32,skillSides:[]});
    state.captains=[];state.troops=[];state.mines=[];state.obstacles=[];
    state.wallCells.clear();state.environment.rocks=[];state.phase='action';state.royalMarks=[];
    const make=(id,team,x,y)=>{
      const unit=makeCaptain(id,team,x,y);
      state.captains.push(unit);return unit;
    };
    const u=make(id,side,3,4);
    const ally=make(id[0]+'01',side,3,3);
    const enemy=make(away==='union'?'U01':'A01',1-side,4,4);
    const rear=make(away==='union'?'U02':'A02',1-side,5,4);
    for(const v of [enemy,rear]){
      v.hp=v.curhp=1400;
      v.personalPassives=[];
    }
    return {s:state,u,ally,enemy,rear,make};
  }
  return {setup,FieldAbilities,SeasonActives,Succession,settleHits,unitById};
}
const engine=new Function('self','globalThis','Math','setTimeout','clearTimeout',worker+'\nreturn ('+fixture.toString()+')();')(
  {},{},Object.create(Math),()=>{},()=>{}
);
const {setup,FieldAbilities:F,SeasonActives:S,Succession:R,settleHits,unitById}=engine;
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-7,actual+' != '+expected);
const shield=u=>S.current(u,'shield')?.strength||0;

test('worker and field hook the same definitions exactly once',async()=>{
  const files=new Map();
  await installWave5Skills((path,apply)=>{
    const built=apply(read(path));files.set(path,built);
    new Function(built);
    assert.throws(()=>apply(built),/already installed/);
  });
  assert.equal(files.size,3);
  assert.ok(files.get('campaign-study.js').includes('wave5Activation'));
  assert.ok(files.get('territos/factions/abilities.js').includes('wave5Instant'));
  assert.ok(files.get('territos/factions/actives.js').includes('wave5Activation'));
});

test('8 unique skills, 2 per faction, 2 assigned elites each and 1 common-only per faction',()=>{
  assert.equal(new Set(skills.map(s=>s.id)).size,8);
  assert.equal(new Set(skills.flatMap(s=>s.recipients)).size,16);
  for(const faction of ['union','black_comet','astra','monarch']){
    const pair=skills.filter(s=>s.faction===faction),units=roster.filter(r=>r.faction===faction);
    assert.equal(units.length,5);
    assert.equal(pair.length,2);
    assert.equal(pair.filter(s=>s.automatic).length,1);
    assert.equal(units.filter(r=>r.skills.every(id=>id.startsWith('C'))).length,1);
    for(const skill of pair){
      assert.equal(skill.recipients.length,2);
      assert.deepEqual(units.filter(r=>r.skills.includes(skill.id)).map(r=>r.id).sort(),skill.recipients);
      assert.equal(F.isAutomatic(skill.id),skill.automatic);
      const rule=S.entries.get(skill.id).rule;
      assert.equal(rule.name,skill.name);
      assert.equal(rule.faction,skill.faction);
      assert.equal(rule.description,skill.description);
      for(const r of units)assert.equal(!!F.skillFor(unitById(r.id),skill.id),skill.recipients.includes(r.id));
    }
  }
});

for(const {id,automatic,recipients} of skills)test(id+' casts for both holders and seats, respects cooldown and target policy',()=>{
  for(const holder of recipients)for(const side of [0,1])for(const queued of [false,true]){
    const {s,u,ally,enemy,rear}=setup(holder,side);
    const rule=F.skillFor(u,id),label=[id,holder,side,queued].join('/');
    const target=id==='FM07'?{x:1,y:4}:id==='FM06'?u:rule.target==='ally'?ally:enemy;
    ally.curhp=ally.hp-2;
    if(id==='FB06')enemy.curhp=enemy.hp/2;
    if(id==='FB07')for(const v of [ally,enemy,rear])v.activeEffects={boost:{id:'C08',strength:.4,until:6}};
    if(id==='FM06')R.mark(ally,{x:2,y:3},0);
    const atk=F.stat(u,'atk'),before=enemy.curhp,full=rear.curhp;
    assert.equal(F.playerSkill(1-side,u,target,id),false,label);
    assert.equal(F.playerSkill(side,ally,target,id),false,label);
    if(automatic){
      s.phase='command';
      assert.equal(F.playerSkill(side,u,target,id),false,label);
      assert.equal(F.orderSkill(side,u,target,id),false,label);
      assert.equal(s.castQueue.length,0);
      s.phase='action';
      assert.equal(F.quickTarget(u,id),target,label);
      // A client-supplied alternate target never overrides automatic selection.
      assert.ok(F.playerSkill(side,u,queued?rear:null,id),label);
    }else if(queued){
      s.phase='command';
      assert.ok(F.playerSkill(side,u,target,id),label);
      assert.ok(u.commands.includes('skill/'+id),label);
      s.phase='action';
      assert.ok(F.request(side,u,u.skillTargets['skill/'+id],id),label);
      assert.equal(s.skillMetrics[id]?.casts||0,0);
      s.elapsed=rule.castTime+.01;
      const hits=[];F.flush(hits);settleHits(hits);
    }else assert.ok(F.playerSkill(side,u,target,id),label);
    assert.equal(s.skillMetrics[id].casts,1,label);
    assert.equal(F.status(u,id).remaining,rule.cooldownRounds,label);
    assert.ok(!F.playerSkill(side,u,target,id),label);
    assert.equal(s.skillMetrics[id].casts,1,label);
    switch(id){
      case 'FU06':
        near(shield(u),atk*rule.power);near(shield(ally),shield(u));assert.equal(shield(enemy),0);break;
      case 'FU07':
        assert.ok(before>enemy.curhp);near(full-rear.curhp,(before-enemy.curhp)*.6);break;
      case 'FB06':
        near(before-enemy.curhp,atk*rule.power*1.5);assert.equal(full,rear.curhp);break;
      case 'FB07':
        assert.ok(enemy.curhp<before&&rear.curhp<full);
        assert.ok(!S.current(enemy,'boost')&&!S.current(rear,'boost')&&S.current(ally,'boost'));break;
      case 'FA06':
        assert.equal(ally.curhp,ally.hp);assert.equal(s.skillMetrics[id].healing,2);
        near(shield(ally),F.recoveryAmount(ally,atk*rule.power,true)-2);break;
      case 'FA07':
        for(const v of [enemy,rear])near(S.current(v,'bind').until,s.elapsed+2);
        assert.ok(!S.current(ally,'bind'));break;
      case 'FM06':
        near(shield(u),atk*rule.power);assert.equal(s.royalMarks.length,1);break;
      case 'FM07':
        assert.deepEqual(s.royalMarks.map(m=>[m.owner,m.side,m.round,m.x,m.y]),[[holder,side,s.round,2,4],[holder,side,s.round,1,4]]);
        assert.ok(!R.active(u,target)&&R.active(ally,target));
        s.round+=4;Object.assign(ally,target);R.enter(ally,1);
        assert.equal(s.royalMarks.length,1);assert.equal(R.speed(ally),F.settings(ally).inherit);break;
    }
  }
});

test('failed automatic casts leave no cooldown or queue and are locked by faction',()=>{
  for(const {id,recipients} of skills.filter(s=>s.automatic)){
    const {u,enemy,rear,s}=setup(recipients[0],0);
    enemy.live=false;rear.live=false;
    assert.equal(F.playerSkill(0,u,null,id),false);
    assert.equal(F.status(u,id).name,'READY');assert.equal(s.castQueue.length,0);
    if(id==='FM06')R.mark(u,{x:2,y:3},0);
    if(id==='FB06')enemy.live=true;
    if(id==='FU06')s.captains[1].curhp-=10;
    u.curhp-=5;
    assert.ok(F.quickTarget(u,id));
    u.faction=u.faction==='union'?'monarch':'union';
    assert.equal(F.playerSkill(0,u,null,id),false);
  }
});

test('automatic casts rank by remaining HP fraction, not raw HP, and do not accept a manual override',()=>{
  for(const id of ['FU06','FA06','FB06']){
    const {u,enemy,ally,make}=setup(id[1]+'22',0);
    const first=id==='FB06'?enemy:ally;
    const second=make(id==='FB06'?'U03':id[1]+'05',first.side,2,4);
    first.hp=100;first.curhp=70;
    second.hp=800;second.curhp=200;
    assert.equal(F.quickTarget(u,id),second);
    assert.ok(F.playerSkill(0,u,first,id));
    assert.equal(first.curhp,70);assert.equal(shield(first),0);
    if(id==='FU06')assert.ok(shield(second)>0);
    if(id==='FA06')assert.ok(second.curhp>200);
    if(id==='FB06')assert.ok(second.curhp<200);
  }
});

test('seedling ward scales overflow with incoming healing and expires normally',()=>{
  const {u,s}=setup('A21',0);u.curhp-=3;u.healingReceived=.5;
  const expected=F.stat(u,'atk')*F.skillFor(u,'FA06').power*.5-3;
  assert.ok(F.playerSkill(0,u,null,'FA06'));
  near(shield(u),expected);assert.equal(u.curhp,u.hp);
  s.elapsed+=4;assert.equal(shield(u),0);
});

test('aimed attack rejects allies, distant enemies and screened shots',()=>{
  for(const {id,recipients} of skills.filter(s=>!s.automatic&&s.id!=='FM07')){
    const {u,enemy,rear,ally}=setup(recipients[0],0);
    assert.ok(!F.playerSkill(0,u,ally,id));
    assert.ok(!F.playerSkill(0,u,rear,id));
    Object.assign(u,{x:0,y:4});Object.assign(enemy,{x:6,y:4});rear.live=false;
    assert.ok(!F.playerSkill(0,u,enemy,id));
  }
});

test('thorn knot chooses one low-HP neighbor and preserves a longer bind',()=>{
  const {u,enemy,rear,make}=setup('A23',0),low=make('U03',1,5,3);
  low.curhp=1;low.activeEffects={bind:{id:'C05',until:5,strength:0}};
  assert.ok(F.playerSkill(0,u,enemy,'FA07'));
  assert.equal(S.current(low,'bind').until,5);assert.ok(!S.current(rear,'bind'));
});

test('royal bastion counts only usable distinct friendly cells, capped at two, without consuming',()=>{
  const {u,s,enemy,ally}=setup('M21',0);
  R.mark(enemy,{x:2,y:3},0);R.mark(ally,{x:2,y:4},1);
  assert.equal(F.playerSkill(0,u,null,'FM06'),false);
  R.mark(u,{x:2,y:3},0);R.mark(ally,{x:2,y:3},0);
  R.mark(ally,{x:2,y:5},0);R.mark(u,{x:3,y:5},0);
  const before=structuredClone(s.royalMarks);
  assert.ok(F.playerSkill(0,u,null,'FM06'));
  near(shield(u),F.stat(u,'atk')*F.skillFor(u,'FM06').power*2);
  assert.deepEqual(s.royalMarks,before);
});

test('royal road requires two clear orthogonal cells and revalidates at release',()=>{
  const {u,s,ally}=setup('M23',0);
  for(const p of [{x:3,y:2},{x:2,y:4},{x:1,y:2},{x:5,y:4}])assert.ok(!F.playerSkill(0,u,p,'FM07'));
  const target={x:1,y:4};
  assert.ok(F.request(0,u,target,'FM07'));
  Object.assign(ally,{x:2,y:4});
  s.elapsed=1;F.flush([]);
  assert.deepEqual(s.royalMarks,[]);
  assert.equal(F.status(u,'FM07').name,'READY');
});

function checkCasts(api,skills){
  const results=[];
  const {FieldAbilities:F,SeasonActives:S,Succession:R}=api;
  for(const {id,recipients,automatic} of skills)for(const holder of recipients)for(const side of [0,1]){
    const {s,u,ally,enemy,rear}=api.setup(holder,side);
    ally.curhp-=4;
    if(id==='FM06')R.mark(ally,{x:2,y:3},0);
    if(id==='FB06')enemy.curhp=enemy.hp/2;
    if(id==='FB07')rear.activeEffects={boost:{id:'C08',strength:.4,until:6}};
    const target=automatic?null:id==='FM07'?{x:1,y:4}:enemy;
    if(!F.playerSkill(side,u,target,id))throw Error('Failed '+id+' for '+holder+' on '+side);
    results.push({
      id,holder,side,cd:F.status(u,id).remaining,marks:s.royalMarks.map(m=>[m.x,m.y,m.side,m.owner,m.tint]),
      units:[u,ally,enemy,rear].map(v=>[v.curhp,S.current(v,'shield')?.strength||0,S.current(v,'bind')?.until||0,!!S.current(v,'boost')])
    });
  }
  return results;
}

const browserPath=process.env.CORIUM_CHROMIUM||process.env.CHROME_BIN;
test('offline Chromium field combat matches the worker for all 16 recipients in both seats',
  {skip:!browserPath},async()=>{
    const {createRequire}=await import('node:module');
    const {chromium}=createRequire(import.meta.url)('playwright');
    const browser=await chromium.launch({headless:true,executablePath:browserPath,args:['--host-resolver-rules=MAP * ~NOTFOUND']});
    try{
      const page=await browser.newPage({offline:true});
      await page.route('**/*',route=>route.abort());
      const html=read('index.html');
      await page.setContent(html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,''));
      const factions=[...html.matchAll(/src="\.\/(territos\/factions\/[a-z0-9_]+\.js)/g)].map(m=>m[1]);
      const modules=['territos/captains.js',...factions,'territos/v17/season.js','territos/v17/environment.js',
        'territos/v17/combat-art.js','territos/battle-v15.js'];
      const field=appendRoster(modules.map(path=>/\/(abilities|actives)\.js$/.test(path)?installSkills(read(path)):read(path))
        .join('\n;\n'));
      const code=['function updateHUD(){}function renderMenu(){}function uiSound(){}',
        original.slice(original.indexOf('function seeded('),original.indexOf('function driveMatch(')),field,
        'return ('+checkCasts.toString()+')(('+fixture.toString()+')(),'+JSON.stringify(skills)+');'].join('\n;\n');
      const result=await page.evaluate(code=>new Function(code)(),code);
      assert.deepEqual(result,checkCasts(engine,skills));
    }finally{await browser.close()}
  });
