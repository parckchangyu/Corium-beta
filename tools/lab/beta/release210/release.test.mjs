import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {runInNewContext} from 'node:vm';
import test from 'node:test';
import {actionPacing} from './display.mjs';

const read=file=>readFileSync(join(process.env.CORIUM_PLAYER,file),'utf8');
function routes(source){
  const a=source.indexOf('const TrainingRoutes='),b=source.indexOf('const SEASON_COUNT=',a);
  assert(a>=0&&b>a);
  return JSON.parse(runInNewContext(source.slice(a,b)+'JSON.stringify({SQUAD_STARTERS,TrainingStarters,SeasonRoutes})'));
}
test('183 · the packaged campaign worker and live player agree on all starters and boss rewards',()=>{
  const worker=read('campaign-study.js'),live=routes(read('territos/v17/season.js'));
  assert.deepEqual(routes(worker),live);
  assert.equal(Object.keys(live.SQUAD_STARTERS).length,4);
  for(const [faction,ids] of Object.entries(live.SQUAD_STARTERS)){
    assert.equal(new Set(ids).size,5);
    assert.notDeepEqual(ids,live.TrainingStarters[faction]);
    assert(!live.SeasonRoutes[faction].boss.some(id=>ids.includes(id)));
  }
  assert(worker.includes('campaignMission:options.campaignDifficulty===true'));
});

test('209 · pauses, handoffs, suspended tabs and tutorial holds do not skew the two action windows',()=>{
  const pacing=actionPacing(),s={phase:'action',round:1};
  let time=0;
  const sample=(step,n)=>{while(n--)pacing.push(s,time+=step)};
  sample(20,121);assert.equal(pacing.read().count,120);
  assert.equal(pacing.read().first,null);
  s.phase='command';sample(100,200);s.phase='action';s.round++;
  sample(600,1);sample(1500,2);pacing.interrupt();sample(600,1);
  s.matchMode='tutorial';sample(40,60);s.matchMode='campaign';
  s.pause=true;sample(60,80);s.pause=false;sample(90,1);
  assert.equal(pacing.read().count,120);
  sample(40,112);sample(60,8);
  assert.deepEqual(pacing.read(),{window:120,count:240,first:20,recent:60,fps:24,slow:8});
  sample(25,100000);
  assert.deepEqual(pacing.read(),{window:120,count:100240,first:20,recent:25,fps:40,slow:0});
  pacing.reset();assert.equal(pacing.read(),null);
});
const commander=read('territos/commander.js');
test('209 · action readings follow the rendered player and reset on a new match',()=>{
  let time=0;
  const ctx={document:{title:'BETA',hidden:false},performance:{now:()=>time},innerWidth:568,innerHeight:320};
  runInNewContext(commander.slice(0,commander.indexOf('const MobileDisplay=')),ctx);
  const diag=ctx.CoriumDisplayReport,match={phase:'action',round:1};
  for(let i=0;i<260;i++){time+=25;diag.frame(match)}
  assert.match(diag.details(),/교전 120프레임 · 40 FPS/);
  assert.match(diag.details(),/초반 25ms → 최근 25ms/);
  diag.frame({...match});
  assert.equal(diag.read().action,null);
});
test('210 · turning off the local preset restores independent limits, without mutating the account',()=>{
  const store=new Map(),account=Object.freeze({fps:60,quality:'auto',particles:true});
  const md=runInNewContext(commander.slice(commander.indexOf('const MobileDisplay='),commander.indexOf('const EliteGrowth='))+'MobileDisplay',
    {localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)}});
  const settings=md.settings(account);
  md.endurance(settings,true);md.endurance(settings,true);
  assert.equal(settings.fps,30);assert.equal(settings.quality,'low');
  assert(md.save('endurance',true));assert.equal(store.size,1);
  assert.deepEqual(JSON.parse([...store.values()][0]),{endurance:true});
  const restored=md.settings(account);assert(restored.endurance&&restored.fps===30);
  md.endurance(restored,false);assert.equal(restored.fps,60);assert.equal(restored.quality,'auto');
  md.save('fps',30);
  const limited=md.settings(account);
  md.endurance(limited,false);assert.equal(limited.fps,30);assert.equal(limited.quality,'auto');
  assert(!md.save('endurance',1));assert.equal(account.fps,60);
});

test('187 · convoy briefings match the pressure and raid windows in all four regions',()=>{
  const ui=read('territos/v17/shell.js');
  const part=(a,b)=>ui.slice(ui.indexOf(a),ui.indexOf(b,ui.indexOf(a)));
  const missions=runInNewContext(part('const CampaignMissions=', 'function launchCampaign()')+'CampaignMissions');
  assert.equal((part('function storyBrief(zone)','function missionStrip(').match(/6R [^']+9R 기습 대비/g)||[]).length,4);
  for(const stage of [2,7,12,17]){
    const plan=missions.plan(stage,'astra');
    assert.match(plan.hint,/6라운드.*9라운드/);
    assert.equal(new Set(plan.deck).size,5);
  }
  assert.match(missions.plan(5,'astra').hint,/7라운드부터/);
});

test('210 · a death or retreat across a command boundary must never be queried for orders',()=>{
  const renderer=read('territos/v17/three-renderer.js');
  const hudSource=renderer.slice(renderer.indexOf('function buildUnitHud('),renderer.indexOf('function bodyHit('));
  const game=read('territos/battle-v15.js');
  const orders=game.slice(game.indexOf('function hasFieldOrder('),game.indexOf('function attackDistance('));
  const live={id:'U01',side:0,live:true,route:[{x:2,y:1}]};
  const dead={id:live.id,side:0,at:30},boarder={id:'U04',side:0,boardAt:30},miner={side:0};
  const exit=name=>({exit:{name,at:30},g:{visible:true}});
  const i={actorsByUnit:new Map([[dead,exit('death')],[boarder,exit('retreat')],[miner,exit('death')],
    [live,{g:{visible:true}}]]),w:568,h:320,camera:{}};
  const build=runInNewContext(orders+hudSource+';buildUnitHud',{
    T:{Matrix4:class{multiplyMatrices(){return this}}},
    actorScreenBounds:()=>({left:40,right:60,top:80,bottom:120}),
    protectFaces(){},placeCommandIcons(){}});
  for(const phase of ['action','command']){
    build(i,{scale:1},{phase,round:13},30.1,false);
    assert.deepEqual([...i.unitHud.keys()],[live]);
    const command=i.unitHud.get(live).icons.find(x=>x.kind==='command');
    assert.equal(command?.text,phase==='command'?'✓':undefined);
  }
});
