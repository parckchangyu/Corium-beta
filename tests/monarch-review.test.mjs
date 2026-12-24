import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {movement,abilities,actives} from '../tools/monarch/rules.mjs';
import {version,books,catalog,sourceFile} from '../tools/monarch/stage.mjs';

import {demo} from '../tools/monarch/demo.mjs';
import {tune} from '../tools/monarch/balance.mjs';
import {playFiles} from '../tools/monarch/battle.mjs';
function review(play=false){
 const el=()=>({style:{},classList:{add(){},remove(){}},clientWidth:844,clientHeight:390,addEventListener(){},getContext:()=>({setTransform(){}})});
 const store={getItem(){return null},setItem(){}};
 const ctx=vm.createContext({performance,atob,structuredClone,localStorage:store,sessionStorage:store,document:{getElementById:el,addEventListener(){}},window:{addEventListener(){}},devicePixelRatio:1,requestAnimationFrame(){},setTimeout(){}});
 const run=s=>vm.runInContext(s,ctx),load=(file,transform=x=>x)=>run(transform(readFileSync(new URL('../dist/territos/'+file+'.js',import.meta.url),'utf8')));
 load('captains');load('factions/registry');load('factions/abilities',abilities);load('factions/actives',actives);
 const adapt=path=>src=>play&&playFiles[path+'.js']?playFiles[path+'.js'](src):src;
 for(const file of ['roles','union','black_comet','astra'])load('factions/'+file,adapt('factions/'+file));
 run(adapt('factions/monarch')(readFileSync(sourceFile,'utf8')));
 if(play)tune(run('UNITS'));
 for(const file of ['season','rewards','environment','combat-art','sound'])load('v17/'+file,adapt('v17/'+file));
 load('battle-v15',src=>adapt('battle-v15')(movement(src)));load('legacy');load('commander',adapt('commander'));
 load('v17/expedition',src=>adapt('v17/expedition')(books(src)));load('v17/skill-catalog',catalog);
 run(`function updateHUD(){} function renderMenu(){} mute=true;
 stage=1;start();state.phase='action';state.round=1;state.troops=[];state.captains=[];
 state.site=[0,2];state.mines=[];state.obstacles=[];state.report={moved:0,blocked:0,loot:0,losses:0,kills:0};
 function knight(id,x,y,side=0){const u=makeCaptain(id,side,x,y);state.captains.push(u);u.order={};return u}
 function travel(u,...cells){
   u.route=cells.map(([x,y])=>({x,y}));u.motion=motionPlan(u);u.walkSlots=[];
   for(const cell of cells){state.elapsed+=.4;stepElites([u])}
 }
 function use(u,id,t){
   if(!FieldAbilities.request(u.side,u,t,id))return false;
   state.elapsed+=.4;const hits=[];FieldAbilities.flush(hits);settleHits(hits);
   return state.skillMetrics[id]?.casts===1;
 }
 const speed=u=>FieldAbilities.stat(u,'spd');`);
 return run;
}
test('range calibration respects the holder range and never boosts adjacent hits',()=>{
 const r=review(true);
 const rows=r(`UNITS.filter(u=>u.personalPassives.includes('sight')).map(u=>{
   const source=knight(u.id,1,4);
   const damage=d=>FieldAbilities.impact(source,{side:1,hp:500,x:1+d,y:4},100);
   return [u.id,u.rng,damage(1),damage(2),damage(3)];
 })`);
 for(const [id,range,adjacent,second,third] of rows){
   const short=id==='U11';
   assert.equal(range,short?2:3,id);
   assert.equal(adjacent,100,id);
   assert.equal(second,short?118:100,id);
   assert.equal(third,short?100:118,id);
 }
 assert.ok(rows.some(([id])=>id==='U11'));
});

test('v1.400 review books expose 80 elites, 23 actives and 24 passives without admitting new recruits',()=>{
 const r=review();
 assert.equal(version,'1.400');
 assert.equal(r('FactionRegistry.active().length'),3);
 assert.equal(r('SkillCatalog.publicUnits().length'),80);
 const units=r('SkillCatalog.publicUnits()'),skills=r('SkillCatalog.entries()');
 assert.deepEqual(['수호','돌격','화력','제어','지원'].map(role=>units.filter(u=>u.faction==='monarch'&&u.role===role).length),[4,7,2,5,2]);
 assert.equal(skills.filter(s=>s.kind==='active').length,23);
 assert.equal(skills.filter(s=>s.kind==='passive').length,24);
 assert.equal(skills.find(s=>s.id==='succession').holders.length,20);
 assert.equal(units.filter(u=>u.activeSkills.length===2).length,48);
 assert.equal(units.filter(u=>u.activeSkills.length===3).length,32);
 assert.equal(units.filter(u=>u.faction==='monarch').reduce((sum,u)=>sum+u.cost,0),4300);
 const exclusive=skills.filter(s=>s.kind==='active'&&s.factionId);
 assert.equal(exclusive.length,16);assert.ok(exclusive.every(s=>s.holders.length===2&&s.holders.every(u=>u.faction===s.factionId)));
 assert.equal(new Set(exclusive.flatMap(s=>s.holders.map(u=>u.id))).size,32);
 for(const u of units){
   assert.equal(u.activeSkills[0],'C09');
   assert.equal(u.activeSkills.filter(id=>/^C0[134578]$/.test(id)).length,1);
   assert.ok(skills.some(s=>s.role===u.role&&s.holders.some(h=>h.id===u.id)));
 }
 assert.equal(r("SkillCatalog.searchUnits(UNITS,'계승').length"),20);
 assert.equal(r("SkillCatalog.filter(SkillCatalog.entries(),{kind:'active',faction:'monarch',query:'서약의 방패'})[0].holders.length"),2);
});
test('skill book uses faction and class order, with Evasive Step first among common skills',()=>{
 const r=review(true);
 r("const bookSkills=SkillCatalog.entries(),bookList=(kind,filter={})=>SkillCatalog.filter(bookSkills,{kind,...filter})");
 const passive=r("bookList('passive')"),active=r("bookList('active')");
 assert.deepEqual(Array.from(passive.slice(0,9),s=>s.name),['협동','약탈','공명','계승','희생','추격','확산','제압','구호']);
 assert.ok(passive.slice(9).every(s=>s.scope==='personal'));
 assert.equal(active[0].id,'C09');
 assert.ok(active.slice(0,7).every(s=>!s.factionId));
 assert.deepEqual(Array.from(active.slice(7),s=>s.factionId),['union','black_comet','astra','monarch'].flatMap(f=>Array(4).fill(f)));
 assert.deepEqual(Array.from(r("bookList('passive',{category:'병과',faction:'astra'})"),s=>s.role),['수호','돌격','화력','제어','지원']);
 assert.deepEqual(Array.from(r("bookList('passive',{query:'거머리'})"),s=>s.name).slice(0,2),['약탈','제압']);
});
test('unit display puts passives first and preserves assignment order without mutating the loadout',()=>{
 const r=review(true);
 const results=r(`SkillCatalog.publicUnits().map(u=>{
    const sample={...u,activeSkills:u.activeSkills.slice().reverse()};
    const original=sample.activeSkills.slice();
    const {passive,active}=SkillCatalog.unitSkills(sample);
    return {id:u.id,scope:passive.map(s=>s.scope),names:[...passive,...active].map(s=>s.name),
      active:active.map(s=>s.id),source:u.activeSkills,unchanged:original.join()===sample.activeSkills.join()};
 })`);
 assert.equal(results.length,80);
 for(const row of results){
   assert.ok(row.unchanged,row.id);
   assert.deepEqual(Array.from(row.scope.slice(0,2)),['faction','role'],row.id);
   assert.ok(row.scope.slice(2).every(k=>k==='personal'),row.id);
   assert.deepEqual(Array.from(row.active),Array.from(row.source),row.id);
 }
 assert.deepEqual(Array.from(results.find(u=>u.id==='B13').names),['약탈','제압','화물 사냥','충격 분산','긴급 회피','넉백','고철 갈고리']);
});
test('all held skills auto-play twice inside an isolated preview with real field effects',()=>{
 const run=review(true);
 run(`globalThis.addEventListener=()=>{};globalThis.cancelAnimationFrame=()=>{};
   globalThis.frameElement={isConnected:true};globalThis.matchMedia=()=>({matches:false});
   globalThis.EliteMotion={preload:()=>null};globalThis.FigureArt={preloadCrew:()=>null};
   globalThis.nextPaint=null;requestAnimationFrame=cb=>{nextPaint=cb;return 1};c.clientWidth=0;`);
 const src=readFileSync(new URL('../dist/territos/v17/skill-demo.js',import.meta.url),'utf8');
 run(demo(src.slice(src.indexOf('globalThis.SkillDemo='))));
 const checked=run(`(()=>{
   const checked=[];
   for(const {id,name,kind,template,holders} of SkillCatalog.entries())for(const {id:holder} of holders){
     let phase,cycle,message,clock=1000;
     const require=(ok,what)=>{if(!ok)throw Error([id,holder,phase,cycle,what,message].join(' / '))};
     SkillDemo.mount({id,name,kind,template,holder,preferences:{},sound(){},
       landscape:{matches:true,addEventListener(){}},onStatus:(p,m,c)=>{phase=p;message=m;cycle=c}});
     for(const pass of [1,2]){
       for(let n=0;n<130&&!(cycle===pass&&phase==='done');n++)nextPaint(clock+=110);
       require(cycle===pass&&phase==='done','automatic cycle');
       const [u,v]=state.captains;
       if(kind==='active')require(state.skillMetrics[id]?.casts===1,'one cast');
       else require(state.passiveCues.some(c=>c.type===id&&c.unit===u&&c.amount>0),'passive owner');
       if(id==='cooperation')require(v.motion.actual.length===2&&u.teamBonus===FieldAbilities.settings(u).perAlly,'formation');
       if(id==='plunder')require(state.troops[0].hp===0&&state.plundered[0]===40*FieldAbilities.settings(u).cargoRate&&state.corium[0]===state.plundered[0],'kill reward');
       if(id==='resonance')require(u.curhp>u.initialHP,'healing');
       if(id==='succession')require(state.round===2&&v.motion.actual.length===2&&u.motion.actual.length===1&&!Succession.active(u,u)&&Succession.speed(u)===FieldAbilities.settings(u).inherit,'prior round trail');
     }
     checked.push(id);
   }
   return checked;
 })()`);
 assert.equal(new Set(checked).size,47);
 assert.equal(checked.length,run('SkillCatalog.entries().reduce((n,s)=>n+s.holders.length,0)'));
});

test('accepted steps, turn boundary, previous trail ownership and volley conservation',()=>{
 const r=review();
 r("const a=knight('M05',1,4);a.order={kind:'attack',budget:attackCount(a)};const total=volleyPower(a,a.order.budget)*a.order.budget;travel(a,[2,4],[3,4])");
 assert.equal(r('speed(a)-a.spd'),10);
 assert.equal(r('a.order.budget'),r('attackCount(a)'));
 assert.ok(r('Math.abs(total-volleyPower(a,a.order.budget)*a.order.budget)<1e-9'));
 assert.equal(r("FieldAbilities.emit('actionEnd',a);speed(a)-a.spd"),0);
 r("state.round++;const b=knight('M06',1,4);const e=knight('M07',2,3,1)");
 assert.equal(r('Succession.active(e,{x:2,y:4})'),false);
 assert.equal(r('Succession.active(a,{x:2,y:4})'),false);
 r('travel(b,[2,4],[2,5])');
 assert.equal(r('speed(b)-b.spd'),20);
 assert.equal(r('state.round++;Succession.active(e,{x:3,y:4})'),false);
 assert.equal(r("Succession.active(knight('M08',4,5),{x:3,y:4})"),true);
 assert.equal(r("state.royalMarks.some(m=>m.owner===a.id&&m.x===2&&m.y===4)"),false);
 assert.equal(r('speed(b)-b.spd'),0);
});
test('standard enables only allies, a bound or obstructed knight cannot break through',()=>{
 const r=review();
 r("const a=knight('M02',4,3),b=knight('M05',1,4),p={x:4,y:4}");
 assert.ok(r("use(a,'FM01',p)"));
 assert.equal(r('Succession.active(a,p)'),false);
 assert.equal(r("b.activeEffects={bind:{until:8}};FieldAbilities.valid(0,b,p,'FM02')"),false);
 assert.equal(r("b.activeEffects={};state.obstacles=[[2,4]];FieldAbilities.valid(0,b,p,'FM02')"),false);
 assert.ok(r("state.obstacles=[];use(b,'FM02',p)"));
 assert.equal(r('b.x'),4);assert.equal(r('speed(b)-b.spd'),20);
 assert.equal(r("FieldAbilities.status(b,'FM02').name"),'COOLDOWN');
 assert.equal(r("state.round++;Succession.active(b,p)"),false);
});
test('oath protects another elite, inheritance increases absorption once and a volley in progress stays fixed',()=>{
 const r=review();
 r("const a=knight('M01',1,4),b=knight('M06',2,4);b.order={kind:'attack',budget:attackCount(b)};b.shotsFired=1;const n=b.order.budget");
 assert.equal(r("FieldAbilities.valid(0,a,a,'SM01')"),false);
 assert.ok(r("Succession.mark(a,{x:3,y:4},0);travel(b,[3,4]);use(a,'SM01',b)"));
 assert.equal(r('b.order.budget'),r('n'));
 assert.equal(r("SeasonActives.current(b,'shield').strength"),r('a.atk*.75*1.5'));
});
test('bell resolves on the field clock and rewards hitting the center, never damaging allies',()=>{
 const r=review();
 r("const a=knight('M15',1,4),b=knight('U06',3,4,1),edge=knight('U06',4,4,1),d=knight('M06',3,5);const hits=[]");
 assert.ok(r("use(a,'SM02',{x:3,y:4})"));
 assert.equal(r("SeasonActives.tickZones(hits);hits.length"),0);
 assert.equal(r("state.elapsed+=1.01;SeasonActives.tickZones(hits);hits.length"),2);
 assert.ok(r("Math.abs(hits.find(h=>h.target===b).potential/hits.find(h=>h.target===edge).potential-1.5)<1e-9"));
 assert.equal(r("hits.some(h=>h.target===d)"),false);
});
test('forced arrival inherits a friendly mark without leaving a stride, blocked requests spend no cooldown',()=>{
 const r=review();
 r("const a=knight('M05',1,3);a.route=[{x:2,y:3},{x:3,y:3}];a.motion=motionPlan(a);const b=knight('U01',1,4,1)");
 assert.equal(r('speed(a)-a.spd'),0);
 assert.equal(r("use(a,'FM02',{x:3,y:3})"),false);
 assert.equal(r("FieldAbilities.status(a,'FM02').name"),'READY');
 r("Succession.mark(knight('M02',5,4),{x:1,y:2},0)");
 assert.equal(r("use(b,'C04',a)"),true);
 assert.equal(r("a.y"),2);
 assert.equal(r("speed(a)-a.spd"),20);
 assert.equal(r("Succession.active(a,a)"),false);
 assert.equal(r("state.royalMarks.some(m=>m.owner===a.id)"),false);
});
test('repeat steps and a later inherited record cannot exceed +20 or refill spent volleys',()=>{
 const r=review();
 r("const a=knight('M05',1,4),giver=knight('M02',2,3);Succession.mark(giver,{x:4,y:4},0);travel(a,[2,4],[3,4],[4,4],[5,4])");
 assert.equal(r("speed(a)-a.spd"),20);
 assert.equal(r("state.passiveMetrics.succession.total"),20);
 assert.equal(r("FieldAbilities.emit('actionEnd',a);speed(a)-a.spd"),0);
});

test('four-faction local playtest has 5 starters, 4 campaign and 11 supply units per faction',()=>{
 const r=review(true);
 assert.equal(r('FactionRegistry.active().length'),4);
 assert.equal(r('reviewFactions().length'),4);
 assert.equal(r('SkillCatalog.publicUnits().length'),80);
 assert.equal(r('CampaignRewards.policy.size'),80);
 assert.equal(r('Supply.pools()[0].units.length'),44);
 assert.ok(r('PROFILE_DB.startsWith("corium_trial1400_")'));
 assert.equal(r('FactionRegistry.validate()'),undefined);
 for(const f of r('FactionRegistry.active().map(f=>f.id)')){
   assert.equal(r(`SQUAD_STARTERS.${f}.length`),5);
   assert.equal(r(`new Set(SQUAD_STARTERS.${f}.map(unitById).map(u=>u.role)).size`),5);
   assert.equal(r(`Supply.pools().find(p=>p.id==='${f}').units.length`),11);
   assert.equal(r(`FactionRegistry.roster('${f}').filter(u=>CampaignRewards.policy.get(u.id).kind==='campaign').length`),4);
 }
});
test('four campaigns pay exactly one own-faction elite per region and recover independently',()=>{
 const r=review(true);
 r(`let d=profileShape(SESSION_DEFAULT());
 function pay(f,n,id){return CampaignRewards.settle(d,{mode:'campaign',faction:f,id:(id??(f+'-'+n)).replaceAll('_','-'),stageId:n,seasonId:'s1',epoch:d.rewardBook.epoch,version:CampaignRewards.version})}`);
 assert.equal(r("pay('monarch',5)"),null);
 assert.equal(r("pay('invalid',1)"),null);
 for(const f of ['monarch','black_comet','union','astra']){
   assert.equal(r(`CampaignRewards.progress(d,'${f}').limit`),1);
   for(let n=1;n<=20;n++){
     const receipt=r(`pay('${f}',${n})`);
     assert.ok(receipt.first);
     assert.equal(receipt.members.length,n%5===0?1:0);
     if(n%5===0)assert.equal(r(`unitById('${receipt.members[0].id}').faction`),f);
     r('d=profileShape(JSON.parse(JSON.stringify(d)))');
   }
   assert.equal(r(`d.owned.${f}.length`),9);
   const credits=r('d.credits');
   assert.equal(r(`pay('${f}',20).members.length`),1);
   assert.equal(r('d.credits'),credits);
   assert.equal(r(`pay('${f}',20,'${f}-repeat').members.length`),0);
 }
 assert.equal(r('Object.keys(d.rewardBook.first).length'),80);
 assert.equal(r('d.owned.monarch.includes("M20")'),true);
});
test('real start, deployment and relay AI work on either side using three-faction release settings',()=>{
 const r=review(true);
 r(`globalThis.CORIUM_RELEASE={economy:{...defaultTrooperEconomy(),strategies:{union:{},astra:{},black_comet:{}},factions:{}}};
    function launch(f,n){
      prefFaction=f;stage=n;deck=SQUAD_STARTERS[f].slice();start({mode:'campaign'});
      const side=f==='monarch'?0:1,id=(side?state.enemyHand:state.hand)[0],spot=border(state.site[side]).find(p=>deploymentCell(side,p));
      if(!deployElite(side,id,spot))return false;
      const u=state.captains.find(c=>c.side===side);
      orderEliteAI(u);
      return u.faction==='monarch'&&state.factionBalance.monarch.inherit===20&&state.attempt.faction===f;
    }`);
 assert.ok(r("launch('union',5)"));
 assert.ok(r("launch('monarch',1)"));
});
test('resonance and two adjacent aid casters heal 10% once, limited by missing HP',()=>{
 const r=review(true);
 r(`const target=knight('A02',3,3),helpers=[knight('A08',4,3),knight('A20',2,3)];
 target.curhp=target.hp*.50;
 const finishTurn=()=>[target,...helpers].forEach(c=>FieldAbilities.emit('actionEnd',c));
 finishTurn();finishTurn();`);
 assert.ok(r('Math.abs(target.curhp/target.hp-.60)<1e-6'));
 assert.equal(r('state.passiveMetrics.aid.count'),2);
 r('state.round++;target.curhp=target.hp-1;finishTurn()');
 assert.equal(r('target.curhp'),r('target.hp'));
});
test('stage 1 retains the introductory campaign limit and permits full LAB formations',()=>{
 const r=review(true);
 r(`function auto(assisted,round=1){
    stage=1;start({teams:['union','monarch'],openingFunds:[1600,1600],campaignDifficulty:assisted});
    state.round=round;draw(1);AIplan(1);
    return state.captains.filter(u=>u.side===1).length;
 }`);
 assert.equal(r('auto(true)'),0);
 assert.equal(r('auto(true,4)'),1);
 assert.equal(r('auto(false)'),3);
});
test('the candidate keeps distinct prices and asymmetric class and skill distributions',()=>{
 const r=review(true);
 const rosters={union:[187.75,6,3,5,3,3],black_comet:[176.25,2,6,4,6,2],astra:[233.25,4,2,4,4,6],monarch:[229.25,4,7,2,5,2]};
 for(const [id,[avg,...roles]] of Object.entries(rosters)){
   const rows=r(`FactionRegistry.roster('${id}')`);
   assert.equal(rows.length,20);
   assert.deepEqual(['수호','돌격','화력','제어','지원'].map(k=>rows.filter(u=>u.role===k).length),roles);
   assert.equal(rows.reduce((n,u)=>n+u.cost,0),avg*20);
   assert.ok(rows.every(u=>u.activeSkills.includes('C09')&&u.activeSkills.filter(k=>/^C/.test(k)).length===2&&u.activeSkills.length<=3));
   assert.equal(rows.filter(u=>u.activeSkills.length===3).length,8);
 }
});
test('salvage on an empty trooper and 80% plunder on a carrier load are mutually exclusive',()=>{
 const r=review(true);
 r("const captain=knight('B03',2,2);const loot=v=>FieldAbilities.emit('kill',captain,v);state.corium[0]=0");
 r("loot({side:1,carry:0});loot({side:1,carry:10})");
 assert.equal(r("state.corium[0]"),11);
 r("loot({side:0,carry:10});loot({side:1,foreman:true,carry:10});loot({id:'U14',side:1,carry:10})");
 assert.equal(r("state.corium[0]"),11);
 assert.ok(r("SkillCatalog.entries().find(x=>x.id==='plunder').description.includes('3코리움')"));
});

test('Monarch generations stay consistent between the codex and playable roster',()=>{
  const roster=play=>Array.from(review(play)('SkillCatalog.publicUnits()')).filter(u=>u.faction==='monarch');
  const units=roster(true);
  assert.deepEqual(units.map(u=>[u.id,u.name,u.memory]),roster(false).map(u=>[u.id,u.name,u.memory]));
  const names=Object.fromEntries(units.map(u=>[u.id,u.name]));
  assert.equal(names.M16,'초대 니벨');
  assert.equal(names.M09,'제17대 트리스');
  assert.match(units.find(u=>u.id==='M09').memory,/열여섯/);
  const labels=units.map(u=>u.name.split(' ')[0]);
  assert.equal(labels.filter(t=>/^제[2-5]대$/.test(t)).length,14);
  for(const t of ['초대','제6대','제7대','제8대','제9대','제17대'])assert.equal(labels.filter(k=>k===t).length,1);
});
