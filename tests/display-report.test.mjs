import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const code=readFileSync(new URL('../tools/lab/beta/display-report.js',import.meta.url),'utf8');
function create(){
  const events={},ctx={time:0,document:{hidden:false,addEventListener:(k,v)=>events[k]=v},
    performance:{now:()=>ctx.time,getEntriesByType:()=>[{transferSize:300},{transferSize:0}]}};
  runInNewContext(code,ctx);
  return {ctx,events,meter:ctx.CoriumDisplayReport};
}
test('First actual order is timed only for this trial and not for the AI',()=>{
  const {ctx,events,meter}=create(),match={phase:'command'};
  events.click({target:{closest:name=>name==='#guestConvoy'}});
  ctx.time=1050;meter.frame(match);
  ctx.time=2080;meter.accepted(match,1);
  assert.equal(meter.read().firstOrder,null);
  ctx.time=2100;meter.accepted(match,0);
  ctx.time=2121;meter.frame(match);
  const r=meter.read();
  assert.deepEqual([r.preloadBytes,r.firstFrame,r.firstOrder,r.orderToDraw],[300,1050,2100,21]);
  meter.frame({phase:'command'});
  assert.equal(meter.read().firstOrder,null);
  assert.equal(meter.read().intervals,0);
});
test('Windowed frame intervals exclude background time and report CPU submission separately',()=>{
  const {ctx,events,meter}=create(),match={phase:'action'};
  for(let i=0;i<721;i++){
    ctx.time+=i<120?70:16.7;
    meter.frame(match,[0,1,5,7,8,11,14]);
  }
  ctx.document.hidden=true;events.visibilitychange();
  ctx.time+=40000;ctx.document.hidden=false;events.visibilitychange();meter.frame(match);
  const r=meter.read();
  assert.deepEqual([r.window,r.intervals,r.p95,r.median,r.over50],[600,720,16.7,16.7,119]);
  assert.equal(r.submitCPU,14);
  assert.equal(r.passesCPU.actors,3);
  assert.match(meter.label(),/600프레임/);
});
