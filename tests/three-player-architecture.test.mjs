import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';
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
