import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const read=name=>readFileSync(new URL('../dist/'+name,import.meta.url),'utf8');
const feedback=read('territos/v17/feedback.js');
const battle=read('territos/battle-v15.js');
const frameSource=battle.slice(battle.indexOf('let lastScenePaint='),battle.indexOf('function pixel(x,y)'));
const inputSource=battle.slice(battle.indexOf('function canManageField(){'),battle.indexOf('function isBaseCell('));

function fixture(reduced=false){
  const sounds=[],animations=[],paints=[],elements=new Map();
  const el=id=>{
    if(!elements.has(id))elements.set(id,{
      classList:{contains:()=>true},dataset:{},
      animate(frames,options){animations.push({id,frames,options});return {cancel(){}}}
    });
    return elements.get(id);
  };
  const ctx=vm.createContext({
    document:{hidden:false,getElementById:el},window:{matchMedia:()=>({matches:reduced})},
    audio:kind=>sounds.push(kind),requestAnimationFrame(){},
    LandscapeGate:{blocked:()=>false},TerritosWorld:{render(...args){paints.push(args[6])}},
    resize:()=>true,PresentationBridge:{sync(){}},$:el,c:{},W:844,H:390,DPR:1,
    stage:1,cam:{},menu:'stages',last:0,BATTLE_STEP:.05,
    state:{round:1,phase:'command',pause:false,winner:null,elapsed:0,carrierHP:[100,100]},
    tick:null
  });
  vm.runInContext(feedback+'\n'+inputSource+'\n'+frameSource,ctx);
  vm.runInContext("tick=dt=>{state.elapsed+=dt;if(state.elapsed<.051)state.phase='action';}",ctx);
  const run=expr=>vm.runInContext(expr,ctx);
  return {run,sounds,animations,paints};
}

test('phase cue does not drop battle ticks, discard fractional time or block input',()=>{
  const {run,sounds,animations,paints}=fixture();
  run('frame(120)');
  assert.ok(Math.abs(run('state.elapsed')-.1)<1e-9);
  assert.ok(Math.abs(run('frameRemainder')-.02)<1e-9);
  assert.ok(Math.abs(paints.at(-1)-.12)<1e-9);
  assert.equal(run('canManageField()'),true);
  assert.deepEqual(sounds,['phaseDown','phaseUp']);
  assert.equal(animations.length,4);
  run('frame(160)');
  assert.ok(Math.abs(run('state.elapsed')-.15)<1e-9);
  assert.equal(sounds.length,2);
  run("state.round=2;state.phase='command';frame(180)");
  assert.equal(sounds.at(-1),'phaseDown');
  assert.equal(run('canManageField()'),true);
});

test('pause, resume and match changes do not duplicate phase cues',()=>{
  const {run,sounds}=fixture();
  run('frame(120);state.pause=true;frame(180)');
  assert.ok(Math.abs(run('state.elapsed')-.1)<1e-9);
  assert.equal(run('canManageField()'),false);
  run('state.pause=false;frame(220)');
  assert.equal(sounds.length,2);
  run("state.winner=0;state.phase='ended';frame(260)");
  assert.equal(run('canManageField()'),false);
  assert.equal(sounds.length,2);
  run("state={round:1,phase:'command',pause:false,winner:null,elapsed:1,carrierHP:[100,100]};frame(300)");
  assert.equal(sounds.length,3);
  assert.equal(sounds.at(-1),'phaseDown');
});

test('reduced motion retains audible cues and continuous clock without UI animations',()=>{
  const {run,sounds,animations}=fixture(true);
  run('frame(120)');
  assert.equal(animations.length,0);
  assert.deepEqual(sounds,['phaseDown','phaseUp']);
  assert.ok(Math.abs(run('state.elapsed')-.1)<1e-9);
  assert.equal(run('canManageField()'),true);
});

test('no phase interstitial covers the battlefield; HUD owns phase colors and announcement',()=>{
  const html=read('index.html'),css=read('territos/v17/command.css'),hud=read('territos/v17/tactics.js');
  assert.ok(!html.includes('id="phaseIntro"'));
  assert.ok(!css.includes('#phaseIntro'));
  assert.match(html,/id="phaseLabel" role="status" aria-live="polite"/);
  assert.match(css,/#hud\[data-phase=command\]/);
  assert.match(css,/#hud\[data-phase=action\]/);
  assert.ok(hud.includes("dataset.phase=action?'action':'command'"));
});

test('the result reel snaps both final totals and hull health before controls or the popup appear',()=>{
  const hud=read('territos/v17/tactics.js');
  const scores=hud.slice(hud.indexOf('const scoreMatch=[]'),hud.indexOf('function updateHUD(){'));
  for(const reduced of [false,true]){
    const {run}=fixture(reduced);
    run(scores+`
      const CFG={goal:3500};
      const performance={now:()=>0};
      function cancelAnimationFrame(){}
      function line(){
        return {style:{setProperty(){}},setAttribute(){},querySelector(){return {}},
          firstElementChild:{style:{setProperty(){}}},lastElementChild:{style:{setProperty(){}}}};
      }
      const rows=[0,1].map(side=>{
        const score=$('score'+side),ore=line(),hull=line();
        score.querySelector=sel=>sel==='.oreRead'?ore:hull;
        return {ore,hull};
      });
      Object.assign(state,{corium:[3480,1400],carrierHP:[800,35],carrierMaxHP:800});
      updateScoreReadouts();
      state.corium[0]=3490;updateScoreReadouts();
      state.corium[0]=3500;state.carrierHP[1]=0;state.phase='ended';state.endReason='carrier-destroyed';
      document.body={classList:{add(){}},dataset:{}};
      $('cinemaSkip').focus=()=>{};
      $('cinemaSkip').querySelector=()=>({});
      let done=false;
      BattleCinema.begin('result',()=>done=true);
    `);
    assert.equal(run('rows[0].ore.firstElementChild.textContent'),'3,500');
    assert.equal(run('rows[1].ore.firstElementChild.textContent'),'1,400');
    assert.equal(run('rows[1].hull.firstElementChild.textContent'),'캐리어 0');
    assert.equal(run('done'),reduced);
  }
});
