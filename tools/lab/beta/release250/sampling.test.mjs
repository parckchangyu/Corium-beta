import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

// Keep study.mjs self-contained so an archived worker can run from a snapshot.
const source=readFileSync(new URL('study.mjs',import.meta.url),'utf8');
const siteFor=runInNewContext(source.slice(source.indexOf('function siteFor('),source.indexOf('function match('))+'siteFor');

test('220 · one million games preserve complete site rotations and balance the last 160 pairs',()=>{
  const sites=[0,0,0,0],lineups=Array.from({length:80},()=>[0,0,0,0]);
  let moved=0;
  for(let pair=0;pair<500000;pair++){
    const site=siteFor(pair,1000000);
    assert.ok(Number.isInteger(site)&&site>=0&&site<4);
    if(site!==Math.floor(pair/80)%4){
      assert.ok(pair>=499840);
      moved++;
    }
    sites[site]+=2;
    lineups[pair%80][site]++;
  }
  assert.equal(moved,80);
  assert.deepEqual(sites,[250000,250000,250000,250000]);
  for(const bins of lineups)assert.deepEqual(bins.sort(),[1562,1562,1563,1563]);
});
