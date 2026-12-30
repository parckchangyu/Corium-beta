import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {runInNewContext} from 'node:vm';

const read=file=>readFileSync(join(process.env.CORIUM_PLAYER||'.',file),'utf8');
const portal=read('beta-portal.js'),worker=read('campaign-study.js');
function part(src,start,finish){
  const a=src.indexOf(start),b=src.indexOf(finish,a+start.length);
  assert.ok(a>=0&&b>a,start);
  return src.slice(a,b);
}
const api=runInNewContext(worker+`
  mute=true;
  Math.random=seeded(55);
  const train={
    start({mapId=1,environmentSeed=7,deck:cards=TrainingStarters.union,enemyDeck=TrainingStarters.black_comet,funds=200}={}){
      stage=mapId;prefFaction='union';deck=cards.slice();
      start({mode:'tutorial',sites:[0,2],skillSides:[],environmentSeed,enemyDeck,
        deckRandom:[()=>.999,()=>.999],openingFunds:Array.isArray(funds)?funds:[funds,funds]});
      state.ready[1]=true;
      return state;
    },
    spawn(id,x,y,side=0){
      if(!valid(x,y))throw Error('Blocked spawn '+[id,x,y]);
      const u=makeCaptain(id,side,x,y);state.captains.push(u);return u;
    },
    note(text){throw Error(text)},ship(){},goto(){}
  };
  ${part(portal,'globalThis.BasicTraining=function(h){','globalThis.TacticsTraining=function(h){')}
  ${part(portal,'globalThis.AdvancedTraining=function(h){','globalThis.TrainingMock=')}
  ${part(portal,'globalThis.DockTrials=function(h){','globalThis.Training=')}
  ${part(portal,'globalThis.FirstConvoy=function(h){','globalThis.DockWatch=')}
  ;({train,get state(){return state},seasonMap,valid,fieldSize,border,deployElite,phaseAction,tick,
    course:{...BasicTraining(train),...AdvancedTraining(train),...DockTrials(train),...DistrictTrials(train),...FirstConvoy(train)}})
`,{self:{},setTimeout(){},clearTimeout(){},performance:{now:()=>0},
    renderDrawer(){},showCaptain(){},updateSlots(){},practiceSquad(){},BattleCinema:{finish(){}}},
  {contextCodeGeneration:{strings:false,wasm:false}});
const pos=p=>[p.x,p.y];

test('all 20 campaign and lesson plans agree across the account window and worker',()=>{
  const map=runInNewContext(read('territos/v17/season.js')+'\n;seasonMap');
  const size=runInNewContext(part(read('territos/battle-v15.js'),'function fieldSize(','function makeStage(')+';fieldSize');
  assert.equal(size({matchMode:'tutorial'}),10);
  assert.equal(api.fieldSize({matchMode:'tutorial'}),10);
  for(let n=1;n<=20;n++){
    for(const training of [false,true]){
      const plan=map(n,training);
      assert.equal(plan.boardSize,10);
      assert.equal(JSON.stringify(api.seasonMap(n,training)),JSON.stringify(plan));
    }
    const s=api.train.start({mapId:n});
    assert.equal(s.boardSize,10);
    assert.equal(s.mines.length,3);
    assert.equal(s.mineFaces.flat().length,4);
    for(const p of s.mineFaces.flat())assert.ok(api.valid(p.x,p.y),'work face '+[n,p.x,p.y]);
    for(let side=0;side<4;side++){
      const edge=api.border(side);
      assert.equal(edge.length,4);
      for(const p of edge){
        assert.ok(api.valid(p.x,p.y));
        assert.equal(side%2?p.x:p.y,side<2?9:0);
      }
    }
    for(const t of s.troops)assert.equal(t.y,t.side?0:9);
  }
});

test('deployment marks, restored move drill and both docking trials use legal targets',()=>{
  const {course}=api;
  for(const [id,index,hero] of [['03',7,'U10'],['10A',1,'U01']]){
    const step=course[id][index];
    if(id==='03')course[id][6].restore();else step.enter();
    const p=step.tiles[0];
    assert.deepEqual(pos(p),[4,9]);
    if(step.berth)assert.ok(step.berth(p)&&!step.berth({x:4,y:7}));
    assert.ok(api.deployElite(0,hero,p));
    assert.ok(step.done());
  }
  const move=course['04'];
  move[7].restore();
  api.state.energyCombat=true;
  move[8].tiles()[0].click();
  assert.ok(move[8].done());
  api.phaseAction();
  for(let i=0;i<80&&!move[10].done();i++)api.tick(.05);
  assert.ok(move[10].done());
  const dock=course.D1;
  dock[0].enter();
  assert.deepEqual(pos(dock[0].tiles[0]),[4,9]);
  assert.equal(api.state.captains[1].order.structure,'carrier');
  dock[3].enter();
  assert.ok(api.state.obstacles.some(([x,y])=>x===6&&y===4));
  dock[3].choices[1][1]();
  assert.deepEqual(pos(api.state.captains[0].order.to),[6,2]);
});

test('guest delivery and regional challenges still offer a reachable objective',()=>{
  const guest=api.course['00'];
  for(let option=0;option<3;option++){
    guest[0].enter();
    assert.deepEqual(pos(api.state.troops[0]),[4,8]);
    assert.deepEqual(pos(guest[1].tiles[0]),[4,7]);
    assert.notEqual(guest[1].choices[option][1](),false);
    guest[3].enter();
    for(let i=0;i<200&&!guest[3].done();i++)api.tick(.05);
    assert.ok(guest[3].done());
    assert.equal(api.state.deposits[0],option?20:0);
  }
  const district=api.course.D2;
  for(const start of [0,3,6])for(const option of [0,1]){
    const step=district[start];
    step.enter();
    assert.equal(api.state.boardSize,10);
    const marks=step.tiles();
    for(const p of marks)assert.ok(p.x>=0&&p.x<10&&p.y>=0&&p.y<10);
    assert.notEqual(step.choices[option][1](),false);
    if(start===6&&option===1){
      const t=api.state.captains[0].route.at(-1);
      assert.deepEqual(pos(t),pos(marks[1]));
    }
    const playback=district[start+1];
    playback.enter();
    for(let i=0;i<650&&!playback.done();i++)api.tick(.05);
    assert.ok(playback.done(),'stalled district trial '+[start,option]);
    if(start===3)assert.equal(api.state.troops.filter(t=>t.unloadedAt!=null).length,option?3:0);
  }
});

test('landscape play enlarges the board without losing the far and near cell tips',()=>{
  const world=read('territos/v16/stage-view.js');
  const envFor=runInNewContext(`
    ${part(world,'const clamp=t=>Math.max(0,Math.min(1,t));','function tacticalView(')}
    ;envFor`,{fieldSize:api.fieldSize,TerrainRelief:{forStage(){return {max:0}}}});
  const s=api.train.start();
  for(const [w,h] of [[568,320],[844,390],[915,412],[1280,720],[1024,768]]){
    for(let orbit=0;orbit<4;orbit++){
      const e=envFor(w,h,s,1,false,{dx:0,dy:0,orbit,zoom:1.1});
      const corners=[-.5,9.5].flatMap(x=>[-.5,9.5].map(y=>e.plane(x,y)));
      const xs=corners.map(p=>p.x),ys=corners.map(p=>p.y);
      const width=Math.max(...xs)-Math.min(...xs);
      const compact=h<535;
      // Compare directly with the released 2.004 framing.
      const previous=840*Math.min((w-Math.min(w*.105,compact?63:96)-(compact?13:25))/844,(h-(compact?45:73))/514);
      assert.ok(width>previous*1.035&&width<previous*1.038);
      if(w===844)assert.ok(width>583&&width<586);
      assert.ok(Math.min(...xs)>0&&Math.max(...xs)<w);
      assert.ok(Math.min(...ys)>(compact?35:58)&&Math.max(...ys)<h-20);
      for(const x of [0,9])for(const y of [0,9]){
        const p=e.plane(x,y);
        assert.deepEqual(pos(e.pick(p.x,p.y)),[x,y]);
      }
    }
  }
});

test('all 100 projected cells map back to the same movement and attack targets during orbit',()=>{
  const world=read('territos/v16/stage-view.js');
  const envFor=runInNewContext(`
    ${part(world,'const clamp=t=>Math.max(0,Math.min(1,t));','function tacticalView(')}
    ;envFor`,{fieldSize:api.fieldSize,TerrainRelief:{forStage(){return {max:0}}}});
  const s=api.train.start();
  for(const orbit of [0,.42,1,2,3])for(const zoom of [1.1,2.6]){
    const e=envFor(844,390,s,1,false,{dx:12,dy:-14,orbit,zoom});
    assert.equal(e.boardSize,10);
    for(let x=0;x<10;x++)for(let y=0;y<10;y++){
      const p=e.gridPoint(x,y);
      for(const pick of [e.pick,e.pickGrid])assert.deepEqual(pos(pick(p.x,p.y)),[x,y]);
    }
    for(const [x,y] of [[-1,4],[10,4],[5,-1],[5,10]]){
      const p=e.plane(x,y);
      assert.deepEqual(pos(e.pickGrid(p.x,p.y)),[-1,-1]);
    }
  }
});

test('the skill book plays all 80 personal skills, passives and captain demos on a full field',()=>{
  const demo=read('territos/v17/skill-demo.js');
  assert.match(read('territos/v17/skill-book.js'),/aria-label="10×10 스킬 시연 전장"/);
  const renderer=read('territos/v17/stage-renderer.js');
  assert.doesNotMatch(renderer,/preview\?8:|preview\?\{x:1,y:3,n:5\}/);
  // Use the real catalog, actors and simulation. Replace animation callbacks
  // with fixed steps so each entry runs through the end of its own sequence.
  const book=runInNewContext(worker+`
    mute=true; Math.random=seeded(84);
    const Expedition={available:()=>[{id:'s1'}]};
    ${read('territos/v17/skill-catalog.js')}
    ${part(demo,'const FieldSound=',"  document.addEventListener('visibilitychange',resume);")}
    return {run(entry){
      spec={...entry,holder:entry.holders[0].id,onStatus(){}};
      phase='playing';
      if(!scenario())throw Error('Cannot prepare '+spec.id);
      for(const u of all())u.initialHP=hp(u);
      for(let i=0;i<600&&phase==='playing';i++){
        step();
        for(const p of [...all(),target].filter(Boolean)){
          if(!(p.x>=0&&p.x<10&&p.y>=0&&p.y<10))throw Error('Off-field target in '+spec.id);
        }
      }
      return {phase,attempted,metrics:state.skillMetrics[spec.id],
        size:state.boardSize,fallback:fieldSize({}),rocks:state.obstacles.length,
        large:projection(630,302).project,phone:projection(365,172).project};
    }};
    })();
    ;({entries:[...SkillCatalog.entries(),...SkillCatalog.ultimates()],run:SkillDemo.run})
  `,{self:{},setTimeout(){},clearTimeout(){},performance:{now:()=>0},structuredClone,
      CORIUM_SKILL_PREVIEW:true},{contextCodeGeneration:{strings:false,wasm:false}});
  assert.equal(book.entries.filter(s=>s.kind==='active').length,80);
  assert.equal(book.entries.filter(s=>s.kind==='passive').length,10);
  assert.equal(book.entries.filter(s=>s.kind==='ultimate').length,4);
  for(const entry of book.entries){
    const r=book.run(entry);
    assert.equal(r.phase,'done',entry.id);
    assert.ok(r.attempted,entry.id);
    assert.equal(r.size,10);
    assert.equal(r.fallback,10);
    assert.equal(r.rocks,entry.id==='ricochet'?1:0);
    if(entry.kind==='active'){
      assert.equal(r.metrics.casts,1,entry.id);
      assert.equal(r.metrics.failed,0,entry.id);
    }
    for(const x of [-.5,9.5])for(const y of [-.5,9.5]){
      const p=r.large(x,y);
      assert.ok(p.x>0&&p.x<630&&p.y>0&&p.y<302,entry.id);
    }
    if(entry.id==='astra')for(const x of [3,4,5,6]){
      const p=r.phone(x,9);
      assert.ok(p.x>0&&p.x<365&&p.y>0&&p.y<172);
    }
  }
});
