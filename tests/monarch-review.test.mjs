import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {movement,abilities,actives} from '../tools/monarch/rules.mjs';
import {version,books,catalog,sourceFile} from '../tools/monarch/stage.mjs';

function review(){
 const el=()=>({style:{},classList:{add(){},remove(){}},clientWidth:844,clientHeight:390,addEventListener(){},getContext:()=>({setTransform(){}})});
 const store={getItem(){return null},setItem(){}};
 const ctx=vm.createContext({performance,atob,structuredClone,localStorage:store,sessionStorage:store,document:{getElementById:el,addEventListener(){}},window:{addEventListener(){}},devicePixelRatio:1,requestAnimationFrame(){},setTimeout(){}});
 const run=s=>vm.runInContext(s,ctx),load=(file,transform=x=>x)=>run(transform(readFileSync(new URL('../dist/territos/'+file+'.js',import.meta.url),'utf8')));
 load('captains');load('factions/registry');load('factions/abilities',abilities);load('factions/actives',actives);
 for(const file of ['roles','union','black_comet','astra'])load('factions/'+file);
 run(readFileSync(sourceFile,'utf8'));
 for(const file of ['season','rewards','environment','combat-art','sound'])load('v17/'+file);
 load('battle-v15',movement);load('legacy');load('commander');
 load('v17/expedition',books);load('v17/skill-catalog',catalog);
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
 assert.equal(r("Succession.active(knight('M08',4,5),{x:3,y:4})"),false);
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
test('planned routes and forced displacement are not voluntary strides, blocked requests spend no cooldown',()=>{
 const r=review();
 r("const a=knight('M05',1,3);a.route=[{x:2,y:3},{x:3,y:3}];a.motion=motionPlan(a);const b=knight('U01',1,4,1)");
 assert.equal(r('speed(a)-a.spd'),0);
 assert.equal(r("use(a,'FM02',{x:3,y:3})"),false);
 assert.equal(r("FieldAbilities.status(a,'FM02').name"),'READY');
 r("Succession.mark(knight('M02',5,4),{x:1,y:2},0)");
 assert.equal(r("use(b,'C04',a)"),true);
 assert.equal(r("a.y"),2);
 assert.equal(r("speed(a)-a.spd"),0);
 assert.equal(r("state.royalMarks.some(m=>m.owner===a.id)"),false);
});
test('repeat steps and a later inherited record cannot exceed +20 or refill spent volleys',()=>{
 const r=review();
 r("const a=knight('M05',1,4),giver=knight('M02',2,3);Succession.mark(giver,{x:4,y:4},0);travel(a,[2,4],[3,4],[4,4],[5,4])");
 assert.equal(r("speed(a)-a.spd"),20);
 assert.equal(r("state.passiveMetrics.succession.total"),20);
 assert.equal(r("FieldAbilities.emit('actionEnd',a);speed(a)-a.spd"),0);
});
