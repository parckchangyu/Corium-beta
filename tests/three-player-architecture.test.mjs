import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Script,runInNewContext} from 'node:vm';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('canonical Three.js world and skill preview are maintained as direct native sources',()=>{
  const world=read('dist/territos/three-player/world.js');
  const demo=read('dist/territos/three-player/skill-demo.js');
  for(const [name,source] of [['world',world],['skill-demo',demo]]) {
    assert.doesNotThrow(()=>new Script(source,{filename:name+'.js'}));
    assert.match(source,/CoriumThree\.begin\(/);
  }
  assert.match(world,/CoriumThree\?\.surfaceAPI/);
  assert.match(demo,/corium-three-ready/);
  const build=read('tools/build-three-pages.mjs');
  assert.match(build,/cp\('dist\/territos\/three-player\/world\.js',asset\('territos\/v16\/world\.js'\)\)/);
  assert.match(build,/cp\('dist\/territos\/three-player\/skill-demo\.js',asset\('territos\/v17\/skill-demo\.js'\)\)/);
  assert.doesNotMatch(build,/patch\('territos\/(?:v16\/world|v17\/skill-demo)\.js'/);
  assert.match(build,/--renderer=three/);
});
test('Three.js skips the legacy atlas while legacy PUBLIC and BETA remain available',()=>{
  const beta=read('tools/build-beta-pages.mjs');
  assert.match(beta,/process\.argv\[3\]\|\|'--renderer=pixi'/);
  assert.match(beta,/renderer==='--renderer=pixi'&&sourceHTML\.includes\(masterScript\)/);
  const workflow=read('.github/workflows/pages-player.yml');
  assert.match(workflow,/publish-beta:\s*needs: build\s*if: github\.ref == 'refs\/heads\/main'/);
});

test('legacy and Three worlds expose equivalent carrier hit testing; Three uses its actual native hull',()=>{
  const legacy=read('dist/territos/v16/world.js');
  const native=read('dist/territos/three-player/world.js');
  const ctx={TerrainRelief:{perimeter:()=>null}};
  const load=(s,extra={})=>runInNewContext(s+';TerritosWorld',{...ctx,...extra});
  const e={state:{site:[0,2]},time:0,reduced:false,rotation:0,stage:1,scale:1,plane:(x,y)=>({x:42*x,y:23*y})};
  for(const world of [load(legacy),load(native)])for(let turn=0;turn<4;turn++)for(let side=0;side<2;side++){
    e.rotation=turn;
    const p=world.pose(e,side);
    for(let x=-140;x<=140;x+=10)for(let y=-100;y<=100;y+=10){
      const sx=p.x+x,sy=p.y+y,dx=(sx-p.x)/e.scale,dy=((sy-p.y)/e.scale+14+p.lift)*42/23;
      const co=Math.cos(p.yaw),si=Math.sin(p.yaw);
      const expected=Math.abs((dx*co+dy*si)/Math.SQRT2)<96&&Math.abs((-dx*si+dy*co)/Math.SQRT2)<23;
      assert.equal(world.carrierHit(e,sx,sy,side),expected);
    }
  }
  const calls=[];
  const world=load(native,{CoriumThree:{
    carrierVisual:(env,side,p)=>({...p,visual:{side,hull:[{x:1,y:1},{x:2,y:1},{x:2,y:2}]}}),
    carrierHit:(p,x,y)=>{calls.push([p.visual.side,x,y]);return x===42}
  }});
  assert.equal(world.carrierHit(e,42,8,1),true);
  assert.equal(world.carrierHit(e,43,8,1),false);
  assert.deepEqual(calls,[[1,42,8],[1,43,8]]);
  const battle=read('dist/territos/battle-v15.js');
  assert.match(battle,/return TerritosWorld\.carrierHit\(viewEnv\(\),x,y,side\);/);
  assert.doesNotMatch(read('tools/build-three-pages.mjs'),/patch\('territos\/battle-v15\.js'/);
});
