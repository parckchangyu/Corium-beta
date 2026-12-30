import assert from 'node:assert/strict';
import {test} from 'node:test';
import {shoals} from './shoals.mjs';
import {readFileSync} from 'node:fs';

test('Every reef, tuft and animated breaker clears both the 100 cells and the four deployment lanes',()=>{
  for(let stage=1;stage<=20;stage++){
    let count=Infinity;
    for(const low of [false,true]){
      const m={points:[],tones:[],motion:[]};
      shoals(m,stage,low);
      assert.ok(m.motion.length<count && m.motion.includes(5.55));
      count=m.motion.length;
      assert.equal(m.motion.length%3,0);
      assert.equal(m.tones.length,m.points.length);
      assert.ok(m.tones.every(x=>x>=0&&x<=1));
      for(let i=0;i<m.points.length;i+=3){
        const x=Math.abs(m.points[i]),z=Math.abs(m.points[i+2]);
        assert.ok(Math.min(x,z)>2.10);
        assert.ok(Math.max(x,z)>5.02&&Math.max(x,z)<8);
      }
      assert.equal(m.motion.includes(4),stage<=5);
    }
  }
});
test('Native composite never snaps silhouettes to coarser cells at larger viewport heights',()=>{
  const read=name=>readFileSync(new URL('../../unity/Corium/Assets/Corium/Runtime/'+name,import.meta.url),'utf8');
  const composite=read('Resources/Corium/BattlePixels.shader');
  assert.doesNotMatch(composite+read('BattlePixels.cs'),/_Pitch|floor\(i\.uv|src\.height\s*\//);
  assert.match(composite,/tex2D\(_MainTex,uv\)/);
  assert.match(composite,/abs\(_MainTex_TexelSize\.xy\)/);
});
