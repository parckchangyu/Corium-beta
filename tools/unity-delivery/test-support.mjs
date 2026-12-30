import assert from 'node:assert/strict';

// Advance the real simulation to the last playable 50 ms. Never inject a
// pending attack, as that would hide a premature phase change on idle boards.
export function beforeActionEnd(engine){
  const s=engine.state(),round=s.round;
  assert.equal(s.phase,'action');
  engine.step(29.95-s.time);
  assert.deepEqual([s.phase,s.round,s.winner],['action',round,null]);
  assert.ok(Math.abs(s.time-29.95)<1e-7&&Math.abs(s.left-.05)<1e-7);
}
