import test from 'node:test';
import assert from 'node:assert/strict';
import './choreography.js';
import './skill-fx.js';

// A recording canvas is sufficient to check the same public packet with
// different cameras and graphics settings. No DOM or GPU is used by the suite.
const render=(scene,t,shots=[],reduced=false,renderer)=>{
  const ops=[];
  const g={globalAlpha:1,createRadialGradient:()=>({addColorStop(){}})};
  for(const op of ['fillRect','stroke','lineTo','moveTo','closePath','fill','beginPath','save','restore','scale']){
    g[op]=(...v)=>{
      if(!Number.isFinite(g.globalAlpha)||!v.every(Number.isFinite))throw Error(op+' nonfinite');
      if(op==='stroke'||op==='fill'||op==='fillRect'||op==='lineTo'||op==='moveTo')
        ops.push([op,...v]);
    };
  }
  const view={scale:1,reduced,point:(x,y)=>({x:90+44*x,y:100+22*y})};
  CoriumSkillFX.draw(g,view,scene,t,shots,renderer);
  return ops;
};
const shot={side:0,lane:4,x:1,y:1,tx:3,ty:1,life:.14,duration:.19,kind:'사격'};
const strike={sx:1,sy:1,tx:3,ty:1,at:1,duration:.22};
const unit={side:0,lane:4,role:'fire',strike,members:[{strike}]};

test('the same salvo is painted once even when the shot clock advances a tick early',()=>{
  const scene={elapsed:1,troops:[unit]};
  const a=render(scene,1.025);
  assert.ok(a.length);
  assert.deepEqual(a,render(scene,1.025,[shot]));
  assert.ok(render(scene,1.025,[{...shot,lane:5}]).length>a.length);
  assert.ok(render(scene,1.025,[{...shot,counter:true}]).length>a.length);
  const captain={side:0,id:'U09',deployment:7,strike};
  const e={captains:[captain],elapsed:1};
  const scoped={...shot,eliteId:'U09',deployment:7};
  assert.deepEqual(render(e,1.025),render(e,1.025,[scoped]));
});

test('every elite cast and release stays finite and repeatable, with no projectile for a melee stance',()=>{
  for(const fit of Object.values(CoriumChoreography)){
    const cue={side:0,id:fit.skill,at:1,x:4,y:1,src:{x:0,y:1},points:[{x:4,y:1}]};
    for(const phase of ['cast','release']){
      const scene={skillCues:[{...cue,phase}]};
      const before=structuredClone(scene);
      for(const reduced of [true,false]){
        const t=phase==='cast'?1.035:1.18;
        const ops=render(scene,t,[],reduced);
        assert.ok(ops.length,fit.id+' '+phase);
        assert.deepEqual(ops,render(scene,t,[],reduced));
        assert.equal(render(scene,2,[],reduced).length,0);
      }
      assert.deepEqual(scene,before);
    }
    if(fit.melee)for(let take=0;take<6;take++){
      // Force a bad ranged tag on a spread target. The weapon wins.
      const ops=render({},1,[{...shot,eliteId:fit.id,tx:8,take}]);
      assert.ok(ops.length,fit.id);
      assert.ok(!ops.some(([op,x])=>op==='lineTo'&&x<300),fit.id);
    }
  }
});

test('confirmed contacts follow weapon, outcome and lifetime, with distinct reduced motion silhouettes',()=>{
  const draw=(weaponId,result='hit',age=.09,reduced=false)=>{
    const contact={at:1,weaponId,sx:1,sy:1,x:2,y:1,loss:3,result};
    return render({damageCues:new Map([[{},{amount:3,at:1,contacts:{[result]:contact}}]])},1+age,[],reduced);
  };
  assert.notDeepEqual(draw('U06'),draw('U07'));
  assert.notDeepEqual(draw('U01'),draw('U09'));
  assert.equal(draw('U11','hit',.01).length,0);
  assert.ok(draw('U11','hit',.085).length);
  assert.equal(draw('U06','hit',.61).length,0);
  for(const key of ['miss','evade'])assert.equal(draw('U09',key).length,0);
  const still=['graze','intercept','predicted','hit'].map(key=>JSON.stringify(draw('U06',key,.055,true)));
  assert.equal(new Set(still).size,4);
  const stop=render({},1,[{...shot,eliteId:'U09',result:'blocked'}]);
  assert.ok(!stop.some(([_,x])=>x>170));
});

test('a same-tick casualty prevents a false PA05 isolation echo and an explicit flag wins',()=>{
  const cue={side:0,id:'PA05',at:1,phase:'release',x:2,y:1,src:{x:1,y:1}};
  const victim={side:1,x:2,y:1,hp:12},fallen={side:1,x:2,y:2,hp:0};
  const scene={troops:[victim],damageCues:new Map([[fallen,{at:1}]])};
  const draw=c=>render({...scene,skillCues:[c]},1.22);
  assert.deepEqual(draw(cue),draw({...cue,echo:false}));
  assert.ok(draw({...cue,echo:true}).length>draw(cue).length);
  scene.damageCues.clear();
  assert.deepEqual(draw(cue),draw({...cue,echo:false}));
  assert.deepEqual(draw({...cue}),draw({...cue,echo:true}));
});

test('independent member shots begin at distinct projected positions, using one native muzzle flash',()=>{
  const u={...unit,role:'sniper',members:[{index:0,strike}]},s={troops:[u],elapsed:1};
  const platoon=[0,1].map(index=>({
    index,h:.6,pivot:{visible:true},deck:{matrixWorld:{},position:{clone:()=>({
      set(){return this},applyMatrix4(){return this},project(){return {x:-.4+.19*index,y:.15}}
    })}}
  }));
  const renderer={stagePresented:true,actorsByUnit:new Map([[u,{platoon}]]),w:400,h:200};
  const shot=()=>render(s,1.01,[],false,renderer);
  const a=shot();u.members[0].index=1;const b=shot();
  assert.notDeepEqual(a,b);
  renderer.stagePresented=false;
  assert.ok(shot().length>b.length);
});
