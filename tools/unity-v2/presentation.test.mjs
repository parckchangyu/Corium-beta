import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../../unity/Corium/Assets/WebGLTemplates/Corium/CoriumGame.js',import.meta.url),'utf8');
test('Feedback is bounded and repeatable. Rendering it never applies an extra hit',()=>{
  function run(muted){
    const box={};
    runInNewContext(muted?source.replace('if(!state||!a||!Number.isFinite(a.x)','if(true||!state||!a||!Number.isFinite(a.x)'):source,box);
    const g=box.CoriumGame;
    g.Start(JSON.stringify({stage:4,seed:25,faction:'union'}));
    assert.ok(g.Order(JSON.stringify({type:'corps',role:'fire',action:'buy'})));
    const seen=new Map();
    for(let n=0;n<360;n++){
      g.Tick(.2);
      const s=JSON.parse(g.Snapshot());
      assert.ok(s.signals.length<=96);
      for(const e of s.signals){
        assert.ok(e.at>=s.clock-.361&&e.at<=s.clock+.001);
        assert.ok([e.x,e.y,e.tx,e.ty].every(Number.isFinite));
        if(seen.has(e.seq))assert.deepEqual(e,seen.get(e.seq));
        seen.set(e.seq,e);
      }
    }
    const result=JSON.parse(g.Snapshot());
    delete result.signals;
    assert.equal([...seen.values()].some(e=>e.kind==='hit'),!muted);
    return result;
  }
  assert.deepEqual(run(false),run(true));
});
